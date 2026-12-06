#!/bin/sh
# DTEK monitor -- the box side of the bundle.
#
# Runs inside the Home Assistant "Terminal & SSH" or "Advanced SSH & Web
# Terminal" add-on, where /config, the `ha` CLI, jq and SUPERVISOR_TOKEN are
# available. install.ps1 copies the payload over and starts this; it also runs
# on its own:
#
#   sh install.sh               install, or cleanly upgrade an earlier install
#   sh install.sh --clean-cache drop saved DTEK session and map cache too
#   sh install.sh --uninstall   remove everything an install added
#
# What it installs is DTEK/YASNO's outage view + interactive Dnipro/oblast
# map for one address and nothing else: the poller, the daily map queue
# refresher, the portable packages, the card, and one Shutdowns dashboard
# (hero map/clock/pills + bulbs week). No automations, no notify targets,
# nothing that expects an inverter or electricity meter.
#
# EVERY step is logged, with a timestamp, to the console and to
# /config/.dtek-monitor/logs/<mode>-<time>.log, together with the output of
# every command it runs. If something goes wrong, that file is the bug report.
#
# An install over an earlier one (including legacy v2.x bulbs-only bundles)
# backs up and cleanly removes the previous deployment first, then installs
# this version with a single Home Assistant restart.
#
# Test hooks (tools/test_dtek_bundle.py): CONFIG_DIR replaces /config, HA_CLI
# replaces `ha`, HA_API / HA_TOKEN replace the Supervisor's core proxy (empty
# HA_API skips the API wait).
set -u

HERE=$(cd "$(dirname "$0")" && pwd)
CONFIG=${CONFIG_DIR:-/config}
# Advanced SSH & Web Terminal mounts the config at /homeassistant and links
# /config to it; a Supervisor that stops making the link should not matter.
if [ -z "${CONFIG_DIR:-}" ] && [ ! -d "$CONFIG" ] && [ -d /homeassistant ]; then
    CONFIG=/homeassistant
fi

# Root, or nothing works. The official Terminal & SSH logs in as root.
# Advanced SSH logs in as its `ssh.username` (default `hassio`, group wheel,
# NOPASSWD sudo) and only becomes root for an interactive login, through
# `exec sudo -i` in .zprofile -- which a command sent over ssh never runs. So
# when the config is not writable, become root the same way, once.
if [ ! -w "$CONFIG" ] && [ "$(id -u)" -ne 0 ] && [ -z "${DTEK_ELEVATED_FROM:-}" ]; then
    echo "$(date '+%Y-%m-%d %H:%M:%S') $CONFIG is not writable as $(id -un); re-running with sudo"
    if sudo -n true 2>/dev/null; then
        exec sudo -n env DTEK_ELEVATED_FROM="$(id -un)" ${CONFIG_DIR:+CONFIG_DIR="$CONFIG_DIR"} \
            ${HA_CLI:+HA_CLI="$HA_CLI"} ${HA_API+HA_API="$HA_API"} ${HA_TOKEN:+HA_TOKEN="$HA_TOKEN"} \
            sh "$0" "$@"
    fi
    echo "ERROR: $(id -un) cannot write $CONFIG and sudo needs a password or is missing."
    echo "In Advanced SSH & Web Terminal the login user is in the wheel group and"
    echo "sudo works without a password; with another add-on, log in as root."
    exit 1
fi

# The Supervisor token: `ha` and the core API need it. Advanced SSH hands it
# only to root's own login, so a sudo'd run looks for it where the add-on
# keeps it. Which source was used is logged; the value never is.
TOKEN_SOURCE=environment
if [ -z "${SUPERVISOR_TOKEN:-}" ]; then
    TOKEN_SOURCE=none
    for src in /run/s6/container_environment/SUPERVISOR_TOKEN /data/.ssh/environment \
               /etc/profile.d/homeassistant.sh; do
        [ -r "$src" ] || continue
        case "$src" in
            */SUPERVISOR_TOKEN) t=$(cat "$src") ;;
            *) t=$(sed -n 's/^\(export \)\{0,1\}SUPERVISOR_TOKEN=["'\'']\{0,1\}\([^"'\'']*\).*/\2/p' "$src" | head -1) ;;
        esac
        if [ -n "$t" ]; then
            SUPERVISOR_TOKEN=$t
            export SUPERVISOR_TOKEN
            TOKEN_SOURCE=$src
            break
        fi
    done
fi

HA=${HA_CLI:-ha}
API=${HA_API-http://supervisor/core/api}
TOKEN=${HA_TOKEN:-${SUPERVISOR_TOKEN:-}}
MODE=install
CLEAN_CACHE=0
for arg in "$@"; do
    case "$arg" in
        --uninstall) MODE=uninstall ;;
        --clean-cache) CLEAN_CACHE=1 ;;
        *) echo "unknown option: $arg" >&2; exit 1 ;;
    esac
done

STAMP=$(date '+%Y%m%d-%H%M%S')-$$
STATE=$CONFIG/.dtek-monitor
LOGDIR=$STATE/logs
BACKUP=$STATE/backup-$STAMP
mkdir -p "$LOGDIR" || { echo "cannot create $LOGDIR"; exit 1; }
LOG=$LOGDIR/$MODE-$STAMP.log
OUT=$(mktemp)
STEP="start"
CORE_STOPPED=0

DASH_ID=dashboard_dtek
DASH_URL=dashboard-dtek
CARD=dtek-shutdowns-card.js
PKG_MARK="# added by dtek-monitor"

LEGACY_MANAGED="
dtek/dtek_poll.py
dtek/dtek_map_refresh.py
dtek/dtek_map_anchors.json
packages/dtek_shutdowns.yaml
packages/dtek_map_refresh.yaml
www/dtek-shutdowns-card.js
www/card-tip.js
www/dtek-map-data.json
"

log() {
    printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" | tee -a "$LOG"
}

step() {
    STEP=$*
    log "== $STEP"
}

die() {
    log "ERROR: $*"
    exit 1
}

# Run a command, log it and everything it prints, and keep its exit status.
run() {
    log "\$ $*"
    "$@" >"$OUT" 2>&1
    rc=$?
    sed 's/^/    | /' "$OUT" | tee -a "$LOG"
    [ $rc -eq 0 ] || log "  (exit $rc)"
    return $rc
}

# On any failure: say where, put .storage back if it was half-written, and
# never leave Home Assistant stopped.
finish() {
    rc=$?
    if [ $rc -ne 0 ]; then
        log "FAILED during: $STEP (exit $rc)"
        if [ $CORE_STOPPED -eq 1 ]; then
            log "restoring .storage from $BACKUP and starting Home Assistant again"
            for f in lovelace_resources lovelace_dashboards lovelace.$DASH_ID; do
                if [ -f "$BACKUP/.storage/$f" ]; then
                    cp "$BACKUP/.storage/$f" "$CONFIG/.storage/$f"
                elif [ -f "$BACKUP/.storage/$f.absent" ]; then
                    rm -f "$CONFIG/.storage/$f"
                fi
            done
            run "$HA" core start || true
        fi
        log "Nothing else was rolled back. Backups: $BACKUP"
        log "Send this file to whoever gave you the bundle: $LOG"
    else
        log "done. Log: $LOG"
    fi
    rm -f "$OUT"
}
trap finish EXIT

# Copy a file into the backup before it is touched, or note that it did not
# exist, so the restore knows to delete rather than restore it.
backup() {
    rel=$1
    mkdir -p "$(dirname "$BACKUP/$rel")"
    if [ -f "$CONFIG/$rel" ]; then
        cp "$CONFIG/$rel" "$BACKUP/$rel"
        log "  backed up $rel ($(wc -c <"$CONFIG/$rel") bytes)"
    else
        : >"$BACKUP/$rel.absent"
        log "  $rel does not exist yet"
    fi
}

# Write JSON through jq into a temp file, then replace: a jq error never
# leaves a truncated .storage file behind.
jq_write() {
    target=$1
    shift
    if jq "$@" >"$target.tmp" 2>"$OUT"; then
        mv "$target.tmp" "$target"
        log "  wrote $target"
    else
        sed 's/^/    | /' "$OUT" | tee -a "$LOG"
        rm -f "$target.tmp"
        return 1
    fi
}

storage_file() {
    # A fresh Home Assistant has none of these until something is registered.
    f=$CONFIG/.storage/$1
    if [ ! -f "$f" ]; then
        printf '{"version":1,"minor_version":1,"key":"%s","data":{"items":[]}}\n' "$1" >"$f"
        log "  created empty $1"
    fi
}

wait_for_core() {
    if [ -z "$API" ]; then
        log "no API configured (HA_API empty); not waiting for Home Assistant"
        return 0
    fi
    log "waiting for Home Assistant to answer at $API (up to 5 min)"
    i=0
    while [ $i -lt 60 ]; do
        if curl -fsS -m 5 -H "Authorization: Bearer $TOKEN" "$API/" >/dev/null 2>&1; then
            log "  Home Assistant is up after $((i * 5)) s"
            return 0
        fi
        i=$((i + 1))
        sleep 5
    done
    log "  Home Assistant did not answer within 5 min"
    return 1
}

# --- context, logged first so every report starts the same way -------------
step "context"
log "mode: $MODE (clean_cache=$CLEAN_CACHE)"
log "bundle: $(jq -c . "$HERE/bundle.json" 2>/dev/null || echo 'bundle.json missing')"
log "config dir: $CONFIG   payload: $HERE"
log "user: $(id -un 2>/dev/null)   shell: $(readlink /proc/$$/exe 2>/dev/null || echo sh)"
if [ -n "${DTEK_ELEVATED_FROM:-}" ]; then
    log "logged in as $DTEK_ELEVATED_FROM; elevated with sudo"
fi
if [ -L /config ]; then
    log "config dir: /config -> $(readlink /config)   using $CONFIG"
else
    log "config dir: $CONFIG"
fi
log "SUPERVISOR_TOKEN source: $TOKEN_SOURCE"
if [ -d /homeassistant ] && [ -f /etc/sudoers.d/wheel ]; then
    log "add-on: looks like Advanced SSH & Web Terminal"
elif [ -d /homeassistant ] || [ -d /config ]; then
    log "add-on: looks like Terminal & SSH"
fi
log "system: $(uname -a)"
for tool in "$HA" jq curl sha256sum; do
    log "tool $tool: $(command -v "$tool" || echo MISSING)"
done
log "disk free on $CONFIG: $(df -h "$CONFIG" 2>/dev/null | awk 'NR==2 {print $4}')"
run "$HA" core info || log "  (ha core info failed -- continuing, the next steps will say why)"

step "preflight"
[ -d "$CONFIG" ] || die "$CONFIG does not exist -- is this the Terminal & SSH add-on?"
[ -w "$CONFIG" ] || die "$CONFIG is not writable"
command -v jq >/dev/null || die "jq is missing -- use the official Terminal & SSH add-on"
command -v "$HA" >/dev/null || die "the ha CLI is missing -- use the official Terminal & SSH add-on"
[ -f "$CONFIG/configuration.yaml" ] || die "$CONFIG/configuration.yaml is missing"
mkdir -p "$CONFIG/.storage"

CARD_VERSION=
CARD_SHA8=
CITY=
STREET=
HOUSE=
if [ "$MODE" = install ]; then
    for f in bundle.json address.json dtek_poll.py dtek_map_refresh.py dtek_map_anchors.json \
             dtek_shutdowns.yaml dtek_map_refresh.yaml www/$CARD www/dtek-map-data.json dtek-monitor.json; do
        [ -s "$HERE/$f" ] || die "payload is incomplete: $f missing"
    done
    step "verify payload checksums"
    jq -r '.files | to_entries[] | "\(.value)  \(.key)"' "$HERE/bundle.json" >"$HERE/SHA256SUMS"
    (cd "$HERE" && run sha256sum -c SHA256SUMS) || die "payload damaged in transit -- copy it again"
    CARD_VERSION=$(jq -r .card_version "$HERE/bundle.json")
    CARD_SHA8=$(jq -r --arg k "www/$CARD" '.files[$k][0:8] // empty' "$HERE/bundle.json")
    CITY=$(jq -r .city "$HERE/address.json")
    STREET=$(jq -r .street "$HERE/address.json")
    HOUSE=$(jq -r .house "$HERE/address.json")
    log "address: $CITY / $STREET / $HOUSE   card v$CARD_VERSION"
    [ -n "$CITY" ] && [ -n "$STREET" ] && [ -n "$HOUSE" ] || die "address.json is incomplete"
fi

PREV_VERSION=
if [ -f "$STATE/installed.json" ]; then
    PREV_VERSION=$(jq -r '.card_version // empty' "$STATE/installed.json" 2>/dev/null || true)
fi
if [ -z "$PREV_VERSION" ] && [ -f "$CONFIG/www/$CARD" ]; then
    PREV_VERSION=$(sed -n 's/.*const VERSION = "\([^"]*\)".*/\1/p' "$CONFIG/www/$CARD" | head -1)
fi
if [ "$MODE" = install ]; then
    if [ -n "$PREV_VERSION" ]; then
        if [ "$PREV_VERSION" = "$CARD_VERSION" ]; then
            log "install kind: reinstalling v$CARD_VERSION"
        else
            log "install kind: upgrading v$PREV_VERSION -> v$CARD_VERSION"
        fi
    elif [ -f "$CONFIG/dtek/dtek_poll.py" ] || [ -f "$CONFIG/packages/dtek_shutdowns.yaml" ]; then
        log "install kind: upgrading legacy installation -> v$CARD_VERSION"
    else
        log "install kind: fresh install v$CARD_VERSION"
    fi
fi

# The card and what it loads at runtime (card-tip.js, map json, fonts):
# the payload's www/ tree, mirrored into /config/www. The list an install
# wrote is what an uninstall removes, whichever bundle runs the uninstall.
if [ "$MODE" = uninstall ] && [ -f "$STATE/www-files" ]; then
    WWW_FILES=$(cat "$STATE/www-files")
else
    WWW_FILES=$(jq -r '.files | keys[] | select(startswith("www/"))' "$HERE/bundle.json" 2>/dev/null || true)
fi
log "www files: $(echo $WWW_FILES)"

OLD_WWW_FILES=
if [ -f "$STATE/www-files" ]; then
    OLD_WWW_FILES=$(cat "$STATE/www-files")
    [ "$MODE" = install ] && log "previous install's www files: $(echo $OLD_WWW_FILES)"
fi
OLD_MANAGED_FILES=
if [ -f "$STATE/managed-files" ]; then
    OLD_MANAGED_FILES=$(cat "$STATE/managed-files")
fi

step "backup to $BACKUP"
mkdir -p "$BACKUP"
for rel in configuration.yaml secrets.yaml dtek/.cache.json \
           $(printf '%s\n' $LEGACY_MANAGED $WWW_FILES $OLD_WWW_FILES $OLD_MANAGED_FILES | sort -u) \
           .storage/lovelace_resources .storage/lovelace_dashboards .storage/lovelace.$DASH_ID; do
    [ -n "$rel" ] && backup "$rel"
done

# --- uninstall --------------------------------------------------------------
if [ "$MODE" = uninstall ]; then
    step "remove files"
    for rel in $(printf '%s\n' $LEGACY_MANAGED $OLD_MANAGED_FILES $OLD_WWW_FILES $WWW_FILES | sort -u) \
               dtek/.cache.json dtek/.map_refresh_status.json dtek/map_refresh.log dtek/.dtek_map_refresh.lock; do
        [ -n "$rel" ] || continue
        if [ -e "$CONFIG/$rel" ]; then rm -f "$CONFIG/$rel"; log "  removed $rel"; fi
    done
    rm -rf "$CONFIG/dtek/captures" "$CONFIG/dtek/__pycache__"
    rm -f "$STATE/www-files" "$STATE/managed-files" "$STATE/installed.json"
    for dir in dtek www/fonts; do
        rmdir "$CONFIG/$dir" 2>/dev/null && log "  removed empty $dir/"
    done

    step "secrets.yaml"
    if [ -f "$CONFIG/secrets.yaml" ]; then
        sed -i -e '/^dtek_city:/d' -e '/^dtek_street:/d' -e '/^dtek_house:/d' "$CONFIG/secrets.yaml"
        log "  removed dtek_city / dtek_street / dtek_house"
    fi

    step "configuration.yaml"
    if grep -q "$PKG_MARK" "$CONFIG/configuration.yaml"; then
        if [ -z "$(ls -A "$CONFIG/packages" 2>/dev/null)" ]; then
            sed -i "/$PKG_MARK/d" "$CONFIG/configuration.yaml"
            rmdir "$CONFIG/packages" 2>/dev/null
            log "  removed the packages line this installer added"
        else
            log "  packages/ holds other files; leaving the packages line in place"
        fi
    else
        log "  no line of ours in configuration.yaml"
    fi

    step "stop Home Assistant"
    run "$HA" core stop || die "could not stop Home Assistant"
    CORE_STOPPED=1
    step "unregister dashboard and card"
    storage_file lovelace_dashboards
    storage_file lovelace_resources
    jq_write "$CONFIG/.storage/lovelace_dashboards" \
        --arg id "$DASH_ID" --arg url "$DASH_URL" \
        '.data.items |= map(select(.id != $id and .url_path != $url))' \
        "$CONFIG/.storage/lovelace_dashboards" || die "editing lovelace_dashboards failed"
    jq_write "$CONFIG/.storage/lovelace_resources" \
        --arg c "/local/$CARD" '.data.items |= map(select((.url | split("?")[0]) != $c))' \
        "$CONFIG/.storage/lovelace_resources" || die "editing lovelace_resources failed"
    rm -f "$CONFIG/.storage/lovelace.$DASH_ID"
    log "  removed lovelace.$DASH_ID"
    step "start Home Assistant"
    run "$HA" core start || die "Home Assistant did not start"
    CORE_STOPPED=0
    wait_for_core || die "Home Assistant did not come back"
    exit 0
fi

# --- install ----------------------------------------------------------------
# Clean replacement of any earlier deployment (including legacy v2.x bulbs
# bundles): remove all previous managed files, captures and obsolete www
# assets before copying the new release. Only strictly fresher runtime caches
# on the box survive:
#   * dtek/.cache.json stays when its address matches (or has no address yet),
#     because DTEK's CDN blocks cold page GETs while YASNO fallback/cache keeps
#     working; --clean-cache or a changed address drops it.
#   * www/dtek-map-data.json stays only if its generated_at is newer than the
#     bundle's copy and it has non-empty hromadas.
KEEP_MAP_DATA=0
if [ "$CLEAN_CACHE" -eq 0 ] && [ -f "$CONFIG/www/dtek-map-data.json" ]; then
    bundle_map_gen=$(jq -r '.generated_at // empty' "$HERE/www/dtek-map-data.json" 2>/dev/null || true)
    box_map_gen=$(jq -r 'if (.hromadas | type) == "array" and (.hromadas | length) > 0 then (.generated_at // empty) else empty end' \
        "$CONFIG/www/dtek-map-data.json" 2>/dev/null || true)
    if jq -n -e --arg b "$bundle_map_gen" --arg x "$box_map_gen" \
        '$b != "" and $x != "" and $x > $b' >/dev/null 2>&1; then
        KEEP_MAP_DATA=1
    fi
fi

step "remove the previous install"
removed_any=0
for rel in $(printf '%s\n' $LEGACY_MANAGED $OLD_MANAGED_FILES $OLD_WWW_FILES | sort -u); do
    [ -n "$rel" ] || continue
    if [ "$rel" = "www/dtek-map-data.json" ] && [ "$KEEP_MAP_DATA" -eq 1 ]; then
        log "  kept newer www/dtek-map-data.json (on box: $box_map_gen > bundle: $bundle_map_gen)"
        continue
    fi
    if [ -e "$CONFIG/$rel" ]; then
        rm -f "$CONFIG/$rel"
        log "  removed $rel"
        removed_any=1
    fi
done
for extra in dtek/captures dtek/__pycache__; do
    if [ -d "$CONFIG/$extra" ]; then
        rm -rf "$CONFIG/$extra"
        log "  removed $extra"
        removed_any=1
    fi
done
rm -f "$CONFIG/dtek/.dtek_map_refresh.lock"
if [ "$KEEP_MAP_DATA" -eq 0 ] && [ -f "$CONFIG/dtek/.map_refresh_status.json" ]; then
    rm -f "$CONFIG/dtek/.map_refresh_status.json"
    log "  removed dtek/.map_refresh_status.json"
    removed_any=1
fi
if [ -f "$CONFIG/dtek/.cache.json" ]; then
    if [ "$CLEAN_CACHE" -eq 1 ]; then
        rm -f "$CONFIG/dtek/.cache.json"
        log "  removed dtek/.cache.json (--clean-cache)"
        removed_any=1
    else
        want_addr="$STREET, $HOUSE"
        cached_addr=$(jq -r '.last_good.address // empty' "$CONFIG/dtek/.cache.json" 2>/dev/null || true)
        if [ -n "$cached_addr" ] && [ "$cached_addr" != "$want_addr" ]; then
            rm -f "$CONFIG/dtek/.cache.json"
            log "  removed dtek/.cache.json (saved address '$cached_addr' != '$want_addr')"
            removed_any=1
        else
            log "  kept dtek/.cache.json (the DTEK session)"
        fi
    fi
fi
rm -f "$STATE/www-files" "$STATE/managed-files" "$STATE/installed.json"
if [ "$removed_any" -eq 0 ] && [ ! -f "$CONFIG/dtek/.cache.json" ]; then
    log "  no earlier install found"
fi

step "copy files"
mkdir -p "$CONFIG/dtek" "$CONFIG/packages" "$CONFIG/www"
cp "$HERE/dtek_poll.py" "$CONFIG/dtek/dtek_poll.py"
cp "$HERE/dtek_map_refresh.py" "$CONFIG/dtek/dtek_map_refresh.py"
cp "$HERE/dtek_map_anchors.json" "$CONFIG/dtek/dtek_map_anchors.json"
cp "$HERE/dtek_shutdowns.yaml" "$CONFIG/packages/dtek_shutdowns.yaml"
cp "$HERE/dtek_map_refresh.yaml" "$CONFIG/packages/dtek_map_refresh.yaml"
for rel in $WWW_FILES; do
    if [ "$rel" = "www/dtek-map-data.json" ] && [ "$KEEP_MAP_DATA" -eq 1 ]; then
        continue
    fi
    mkdir -p "$(dirname "$CONFIG/$rel")"
    cp "$HERE/$rel" "$CONFIG/$rel"
done
printf '%s\n' $WWW_FILES >"$STATE/www-files"
printf '%s\n' \
    dtek/dtek_poll.py dtek/dtek_map_refresh.py dtek/dtek_map_anchors.json \
    packages/dtek_shutdowns.yaml packages/dtek_map_refresh.yaml \
    $WWW_FILES | sort -u >"$STATE/managed-files"
cp "$HERE/bundle.json" "$STATE/installed.json"
for rel in dtek/dtek_poll.py dtek/dtek_map_refresh.py dtek/dtek_map_anchors.json \
           packages/dtek_shutdowns.yaml packages/dtek_map_refresh.yaml $WWW_FILES; do
    log "  $rel  $(sha256sum "$CONFIG/$rel" | cut -c1-16)"
done

step "secrets.yaml"
touch "$CONFIG/secrets.yaml"
sed -i -e '/^dtek_city:/d' -e '/^dtek_street:/d' -e '/^dtek_house:/d' "$CONFIG/secrets.yaml"
# A JSON string is a valid YAML double-quoted scalar, Cyrillic and all.
{
    printf 'dtek_city: %s\n' "$(jq -n --arg v "$CITY" '$v')"
    printf 'dtek_street: %s\n' "$(jq -n --arg v "$STREET" '$v')"
    printf 'dtek_house: %s\n' "$(jq -n --arg v "$HOUSE" '$v')"
} >>"$CONFIG/secrets.yaml"
log "  dtek_city / dtek_street / dtek_house set"

step "configuration.yaml: packages"
CONF=$CONFIG/configuration.yaml
# What the homeassistant: block says about packages, if anything.
existing=$(awk '
    /^homeassistant:/ { inblk = 1; next }
    inblk && /^[^[:space:]#]/ { inblk = 0 }
    inblk && /^[[:space:]]+packages:/ { sub(/^[[:space:]]+packages:[[:space:]]*/, ""); print; exit }
' "$CONF")
if grep -q '^homeassistant:[[:space:]]*[^[:space:]#]' "$CONF"; then
    die "configuration.yaml has 'homeassistant:' on one line with a value; add 'packages: !include_dir_named packages' to it by hand and run again"
elif [ -n "$existing" ]; then
    case "$existing" in
        "!include_dir_named packages"*) log "  packages are already loaded from packages/" ;;
        *) die "configuration.yaml already loads packages differently ($existing); add packages/dtek_shutdowns.yaml and packages/dtek_map_refresh.yaml to that by hand" ;;
    esac
elif grep -q '^homeassistant:' "$CONF"; then
    # Match the indentation the block already uses, two spaces if it is empty.
    indent=$(awk '/^homeassistant:/ { f = 1; next } f && /^[[:space:]]+[^[:space:]#]/ { match($0, /^[[:space:]]+/); print substr($0, 1, RLENGTH); exit } f && /^[^[:space:]#]/ { exit }' "$CONF")
    [ -n "$indent" ] || indent="  "
    awk -v line="${indent}packages: !include_dir_named packages  $PKG_MARK" '
        { print } /^homeassistant:/ && !done { print line; done = 1 }' "$CONF" >"$CONF.tmp" && mv "$CONF.tmp" "$CONF"
    log "  added packages under the existing homeassistant: block"
else
    printf '\nhomeassistant:  %s\n  packages: !include_dir_named packages  %s\n' "$PKG_MARK" "$PKG_MARK" >>"$CONF"
    log "  added a homeassistant: block that loads packages/"
fi
log "  homeassistant: block is now:"
awk '/^homeassistant:/ { f = 1; print "    | " $0; next } f && /^[^[:space:]#]/ { exit } f { print "    | " $0 }' "$CONF" | head -8 | tee -a "$LOG"

step "check the configuration"
run "$HA" core check || die "Home Assistant rejects the configuration -- nothing in .storage was touched; restore configuration.yaml from $BACKUP if needed"

step "stop Home Assistant"
run "$HA" core stop || die "could not stop Home Assistant"
CORE_STOPPED=1

step "register the card"
storage_file lovelace_resources
RES=$CONFIG/.storage/lovelace_resources
old_id=$(jq -r --arg c "/local/$CARD" '[.data.items[] | select((.url | split("?")[0]) == $c)][0].id // empty' "$RES")
new_id=${old_id:-$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')}
CARD_VER_TAG=${CARD_VERSION}${CARD_SHA8:+-$CARD_SHA8}
log "  resource id $new_id ($([ -n "$old_id" ] && echo existing || echo new))   v=$CARD_VER_TAG"
jq_write "$RES" --arg c "/local/$CARD" --arg url "/local/$CARD?v=$CARD_VER_TAG" --arg id "$new_id" \
    '.data.items |= (map(select((.url | split("?")[0]) != $c)) + [{id: $id, url: $url, type: "module"}])' \
    "$RES" || die "editing lovelace_resources failed"

step "register the dashboard"
storage_file lovelace_dashboards
jq_write "$CONFIG/.storage/lovelace_dashboards" --arg id "$DASH_ID" --arg url "$DASH_URL" \
    '.data.items |= (map(select(.id != $id and .url_path != $url)) + [{id: $id, url_path: $url,
      title: "Shutdowns", mode: "storage", show_in_sidebar: true, require_admin: false,
      icon: "mdi:transmission-tower-off"}])' \
    "$CONFIG/.storage/lovelace_dashboards" || die "editing lovelace_dashboards failed"
rm -f "$CONFIG/.storage/lovelace.$DASH_ID"
jq_write "$CONFIG/.storage/lovelace.$DASH_ID" --arg key "lovelace.$DASH_ID" \
    '{version: 1, minor_version: 1, key: $key, data: {config: .}}' \
    "$HERE/dtek-monitor.json" || die "writing the dashboard failed"

step "start Home Assistant"
run "$HA" core start || die "Home Assistant did not start"
CORE_STOPPED=0
wait_for_core || die "Home Assistant did not come back -- check Settings > System > Logs"

step "first poll"
if [ -n "$API" ]; then
    i=0
    body=
    st=
    while [ $i -lt 24 ]; do
        body=$(curl -fsS -m 10 -H "Authorization: Bearer $TOKEN" "$API/states/sensor.dtek_shutdowns" 2>/dev/null || true)
        st=$(printf '%s' "$body" | jq -r '.state // empty' 2>/dev/null || true)
        case "$st" in
            ""|unknown|unavailable) i=$((i + 1)); sleep 5 ;;
            *) break ;;
        esac
    done
    if [ -n "$body" ]; then
        printf '%s' "$body" | jq -r '"  status: \(.state)\n  address: \(.attributes.address)\n  queue: \(.attributes.queue)\n  schedule in effect: \(.attributes.schedule_in_effect)\n  schedule source: \(.attributes.schedule_source)\n  error: \(.attributes.error)\n  warnings: \(.attributes.warnings)"' | tee -a "$LOG"
        sched_src=$(printf '%s' "$body" | jq -r '.attributes.schedule_source // empty' 2>/dev/null || true)
        case "$st" in
            ok|outage*) log "  the poller reached DTEK" ;;
            *)
                if [ "$sched_src" = "yasno" ]; then
                    log "  DTEK is unavailable right now; schedule is live via YASNO fallback"
                else
                    log "  WARNING: the poller has not reported ok yet (status '$st'); the Feed tile on the dashboard says why"
                fi
                ;;
        esac
    else
        log "  WARNING: sensor.dtek_shutdowns does not exist -- is packages/dtek_shutdowns.yaml loaded?"
    fi
fi
log "Open the Shutdowns dashboard in the sidebar (/$DASH_URL/shutdowns)."
