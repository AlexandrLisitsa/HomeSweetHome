#!/bin/sh
# vzdump hook: copy finished LXC backups to Google Drive, encrypted, and apply
# the off-site retention. Runs ON THE PROXMOX HOST, as root, called by vzdump.
#
#   install -m 0755 Proxmox/tools/vzdump-offsite.sh /usr/local/bin/vzdump-offsite.sh
#   then set "Hook script" on the LXC backup job (see docs/backups.md)
#
# vzdump calls it as `vzdump-offsite.sh <phase> [<mode> <vmid>]`, with TARGET,
# VMTYPE and DUMPDIR in the environment. Phases acted on:
#
#   backup-end       remember the finished archive (TARGET), by guest type
#   job-end          enforce quota, upload LXC dumps, prune runs, check Drive %
#   job-abort        clear queue and alert Home Assistant
#   prune            apply count retention and <=80% Drive cap on demand
#   metercam-state   build the MeterCam state tarball into a target dir
#   meterbots-state  build the MeterBots state tarball into a target dir
#
# LXC dumps go to weekly/ every run and also to monthly/ on the month's first
# run (day 1-7: the jobs are weekly, on Sundays). VM dumps stay local (Home
# Assistant backs itself up to Drive daily). A host-config tarball and the
# MeterCam / MeterBots state archives travel alongside the LXCs.
#
# Retention keeps the newest WEEKLY_KEEP (4) runs in weekly/ and MONTHLY_KEEP
# (3) runs in monthly/. Active quota enforcement also caps total Drive usage
# at DRIVE_MAX_PCT (80%), trimming oldest runs before and after upload
# (monthly/ down to MONTHLY_MIN_KEEP=1, then weekly/ down to WEEKLY_MIN_KEEP=2),
# never pruning a folder whose upload failed this run. Failures, aborted jobs,
# quota trims and Drive past DRIVE_WARN_PCT (75%) alert Home Assistant via
# HA_WEBHOOK_URL in /etc/default/vzdump-offsite.
#
# The remote is an rclone crypt remote (REMOTE, default gdrive-crypt:) over a
# Google Drive remote, configured interactively with `rclone config`; its
# passwords live only in /root/.config/rclone/rclone.conf and the household
# password manager.

set -eu

# vzdump runs hooks with no HOME and a minimal PATH; rclone needs both spelled
# out or it can't find its config (and getent).
export PATH="${VZDUMP_OFFSITE_PATH:-/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin}"
export HOME="${HOME:-/root}"
RCLONE_CONFIG="${RCLONE_CONFIG:-/root/.config/rclone/rclone.conf}"

REMOTE="${VZDUMP_OFFSITE_REMOTE:-gdrive-crypt:}"
WEEKLY_KEEP="${WEEKLY_KEEP:-4}"
MONTHLY_KEEP="${MONTHLY_KEEP:-3}"
WEEKLY_MIN_KEEP="${WEEKLY_MIN_KEEP:-2}"
MONTHLY_MIN_KEEP="${MONTHLY_MIN_KEEP:-1}"
QUEUE="${VZDUMP_OFFSITE_QUEUE:-/run/vzdump-offsite.queue}"
FORCE_MONTHLY="${VZDUMP_OFFSITE_FORCE_MONTHLY:-/run/vzdump-offsite.force-monthly}"
DEFAULTS_FILE="${VZDUMP_OFFSITE_DEFAULTS:-/etc/default/vzdump-offsite}"
RCLONE="rclone --config $RCLONE_CONFIG --retries 3 --low-level-retries 10 --stats-one-line --stats 60s"

# Host-local settings, not in git: HA_WEBHOOK_URL=http://<ha-ip>:8123/api/webhook/<id>
HA_WEBHOOK_URL=""
DRIVE_MAX_PCT=80
DRIVE_WARN_PCT=75
[ -r "$DEFAULTS_FILE" ] && . "$DEFAULTS_FILE"

phase="${1:-}"
log() { echo "vzdump-offsite: $*"; }

# One line to Home Assistant, best effort: a backup must never fail because
# the alert could not be sent. Quotes and backslashes are dropped rather than
# escaped, so the JSON stays valid whatever the message holds.
alert() {
    log "ALERT: $*"
    [ -n "$HA_WEBHOOK_URL" ] || return 0
    msg=$(printf '%s' "$*" | tr -d '"\\' | tr '\n' ' ')
    curl -s -m 15 -X POST -H 'Content-Type: application/json' \
        -d "{\"message\": \"$msg\"}" "$HA_WEBHOOK_URL" >/dev/null 2>&1 || true
}

# Everything that went wrong this run, for the summary at the end.
FAILED=""
failed() { FAILED="$FAILED; $*"; log "ERROR: $*"; }

# Runs trimmed by the quota cap this invocation, reported once at the end.
TRIMMED=""

# The archive's base name without the compression suffix, e.g.
# vzdump-lxc-101-2026_09_27-03_30_00 for vzdump-lxc-101-2026_09_27-03_30_00.tar.zst,
# so the .log and .notes files next to it travel with it.
base_of() {
    b=$(basename "$1")
    echo "${b%%.*}"
}

# `touch /run/vzdump-offsite.force-monthly` makes the next job count as the
# month's first, to test the monthly paths by hand (vzdump doesn't pass its
# environment to hooks, so a variable wouldn't reach here). job-end removes it.
first_run_of_month() {
    [ -e "$FORCE_MONTHLY" ] || [ "$(date +%-d)" -le 7 ]
}

host_config_tarball() {
    out="$1/pve-host-config-$(date +%Y_%m_%d-%H_%M_%S).tar.zst"
    # /etc/pve holds the guest configs, storage and backup jobs, users and the
    # cluster keys; the rest is what makes this host this host. rclone.conf is
    # left out: it holds the Drive token and the crypt passwords.
    tar --zstd -cf "$out" --ignore-failed-read \
        /etc/pve /etc/network/interfaces /etc/hosts /etc/hostname \
        /etc/vzdump.conf /etc/apt/sources.list.d /usr/local/bin/vzdump-offsite.sh \
        >/dev/null 2>&1
    echo "$out"
}

# MeterCam (LXC 104) is not dumped: ~400 MB a copy for what is mostly a Docker
# image that rebuilds from git, on a Drive with a 15 GB quota.
# What cannot be rebuilt is this, a few MB, carried in the same encrypted
# upload as the LXC dumps:
#
#   .env              the HA token and MeterCam's own token
#   config.json       the meter's ROIs (matched to data/ref)
#   data/ref          the alignment reference frame
#   data/firmware     what the camera is offered over OTA
#   models            the digit models (no licence to re-download from git)
#
# Not data/images: the archived photographs are the bulk and are disposable.
METERCAM_VMID="${METERCAM_VMID:-104}"
METERCAM_DIR="/opt/metercam"
metercam_tarball() {
    out="$1/metercam-state-$(date +%Y_%m_%d-%H_%M_%S).tar.zst"
    pct status "$METERCAM_VMID" 2>/dev/null | grep -q running || return 1
    pct exec "$METERCAM_VMID" -- tar -C "$METERCAM_DIR" -cf - --ignore-failed-read \
        .env config.json docker-compose.yml data/ref data/firmware models \
        2>/dev/null | zstd -q -19 > "$out" || return 1
    # A tar that found nothing still writes a valid, tiny archive.
    [ "$(zstd -dc "$out" | tar -tf - | grep -c -E '^(\./)?\.env$')" -ge 1 ] || return 1
    chmod 600 "$out"
    echo "$out"
}

# MeterBots (LXC 105) is not dumped either, for the same reason: its image
# rebuilds from git. Its state is a few KB, and it is the most sensitive thing
# on the host -- a logged-in Telegram account -- so it only ever travels inside
# this encrypted upload:
#
#   .env              the Telegram api_id/api_hash, the bots' tokens and
#                     account numbers
#   data/telegram     the Telegram session
#
# The session may legitimately be missing (logged out), so only .env is
# required for the archive to count.
METERBOTS_VMID="${METERBOTS_VMID:-105}"
METERBOTS_DIR="/opt/meterbots"
meterbots_tarball() {
    out="$1/meterbots-state-$(date +%Y_%m_%d-%H_%M_%S).tar.zst"
    pct status "$METERBOTS_VMID" 2>/dev/null | grep -q running || return 1
    pct exec "$METERBOTS_VMID" -- tar -C "$METERBOTS_DIR" -cf - --ignore-failed-read \
        .env docker-compose.yml data/telegram \
        2>/dev/null | zstd -q -19 > "$out" || return 1
    [ "$(zstd -dc "$out" | tar -tf - | grep -c -E '^(\./)?\.env$')" -ge 1 ] || return 1
    chmod 600 "$out"
    echo "$out"
}

# List remote backup runs in <dest> grouped by YYYY_MM_DD in filenames,
# outputting "<YYYY_MM_DD>:<bytes>" sorted oldest-first.
list_runs() {
    lr_dest="$1"
    lr_lsl=$($RCLONE lsl "${REMOTE}${lr_dest}/") || return 1
    [ -n "$lr_lsl" ] || return 0
    printf '%s\n' "$lr_lsl" | awk '
        match($4, /-[0-9][0-9][0-9][0-9]_[0-9][0-9]_[0-9][0-9]-/) {
            d = substr($4, RSTART + 1, 10)
            bytes[d] += $1
        }
        END {
            for (d in bytes) {
                printf "%s:%.0f\n", d, bytes[d]
            }
        }' | LC_ALL=C sort
}

delete_run() {
    log "delete $1/ run $2"
    $RCLONE delete "${REMOTE}$1/" --include "*-$2-*"
}

prune_keep() {
    pk_dest="$1"
    pk_keep="$2"
    log "prune $pk_dest/ (keep $pk_keep)"
    # mkdir first: rclone lsl/delete fails on a folder that doesn't exist yet.
    $RCLONE mkdir "${REMOTE}${pk_dest}/" || return 1
    pk_runs=$(list_runs "$pk_dest") || return 1
    [ -n "$pk_runs" ] || return 0
    pk_count=$(printf '%s\n' "$pk_runs" | wc -l | tr -d ' ')
    pk_drop=$((pk_count - pk_keep))
    [ "$pk_drop" -gt 0 ] || return 0
    for pk_entry in $pk_runs; do
        [ "$pk_drop" -gt 0 ] || break
        pk_date="${pk_entry%%:*}"
        delete_run "$pk_dest" "$pk_date" || return 1
        pk_drop=$((pk_drop - 1))
    done
}

DRIVE_TOTAL=""
DRIVE_FREE=""
DRIVE_USED=""
DRIVE_LIMIT_BYTES=""
DRIVE_PCT=""

drive_quota() {
    DRIVE_TOTAL=""
    DRIVE_FREE=""
    DRIVE_USED=""
    DRIVE_LIMIT_BYTES=""
    DRIVE_PCT=""

    # The Drive is shared with Gmail and Photos, and full means no off-site
    # copies at all from the next run on. Used = total - free: Drive counts
    # Gmail and Photos against the same quota, and rclone files only some of
    # that under "used".
    dq_drive=$(echo "$REMOTE" | sed 's/-crypt:$/:/')
    dq_about=$($RCLONE about "$dq_drive" --json 2>/dev/null | tr -d ' \t\r\n') || return 1
    DRIVE_TOTAL=$(echo "$dq_about" | sed -n 's/.*"total":\([0-9]*\).*/\1/p')
    DRIVE_FREE=$(echo "$dq_about" | sed -n 's/.*"free":\([0-9]*\).*/\1/p')
    [ -n "$DRIVE_TOTAL" ] && [ -n "$DRIVE_FREE" ] || return 1

    dq_stats=$(awk -v t="$DRIVE_TOTAL" -v f="$DRIVE_FREE" -v cap="$DRIVE_MAX_PCT" '
        BEGIN {
            if (t <= 0) exit 1
            u = t - f
            if (u < 0) u = 0
            lim = t * cap / 100
            pct = int(u * 100 / t)
            printf "%.0f %.0f %d\n", u, lim, pct
        }') || return 1
    set -- $dq_stats
    DRIVE_USED="$1"
    DRIVE_LIMIT_BYTES="$2"
    DRIVE_PCT="$3"
}

over_limit() {
    awk -v u="$1" -v e="$2" -v lim="$3" 'BEGIN { exit !(u + e > lim) }'
}

# Trim oldest runs (monthly/ down to MONTHLY_MIN_KEEP, then weekly/ down to
# WEEKLY_MIN_KEEP) whenever Drive usage + extra_bytes exceeds DRIVE_MAX_PCT.
# Freed bytes are tracked locally inside the loop to avoid over-trimming if
# Drive's quota API lags behind deletes.
enforce_quota() {
    eq_extra="${1:-0}"
    eq_skip="${2:-}"
    drive_quota || return 0
    over_limit "$DRIVE_USED" "$eq_extra" "$DRIVE_LIMIT_BYTES" || return 0

    eq_proj="$DRIVE_USED"
    for eq_dest in monthly weekly; do
        case " $eq_skip " in
            *" $eq_dest "*)
                log "not quota-trimming $eq_dest/: an upload to it failed"
                continue
                ;;
        esac
        [ "$eq_dest" = monthly ] && eq_floor="$MONTHLY_MIN_KEEP" || eq_floor="$WEEKLY_MIN_KEEP"
        $RCLONE mkdir "${REMOTE}${eq_dest}/" || { failed "quota list $eq_dest/"; continue; }
        eq_runs=$(list_runs "$eq_dest") || { failed "quota list $eq_dest/"; continue; }
        [ -n "$eq_runs" ] || continue
        eq_rem=$(printf '%s\n' "$eq_runs" | wc -l | tr -d ' ')
        for eq_entry in $eq_runs; do
            over_limit "$eq_proj" "$eq_extra" "$DRIVE_LIMIT_BYTES" || break
            [ "$eq_rem" -gt "$eq_floor" ] || break
            eq_date="${eq_entry%%:*}"
            eq_bytes="${eq_entry#*:}"
            log "quota trim $eq_dest/ run $eq_date (${eq_bytes} B)"
            if delete_run "$eq_dest" "$eq_date"; then
                TRIMMED="$TRIMMED; $eq_dest/$eq_date"
                eq_proj=$(awk -v p="$eq_proj" -v b="$eq_bytes" 'BEGIN { p -= b; if (p < 0) p = 0; printf "%.0f", p }')
                eq_rem=$((eq_rem - 1))
            else
                failed "quota trim $eq_dest/$eq_date"
                break
            fi
        done
    done
}

check_drive_and_alert() {
    drive_quota || return 0
    if [ "$DRIVE_PCT" -gt "$DRIVE_MAX_PCT" ]; then
        alert "Google Drive is ${DRIVE_PCT}% full (above ${DRIVE_MAX_PCT}% limit even after trimming); check Gmail/Photos or HA backup retention"
    elif [ -n "$TRIMMED" ]; then
        alert "Google Drive reached ${DRIVE_MAX_PCT}% limit; trimmed older backup run(s):${TRIMMED#;} (now ${DRIVE_PCT}% used)"
    elif [ "$DRIVE_PCT" -ge "$DRIVE_WARN_PCT" ]; then
        alert "Google Drive is ${DRIVE_PCT}% full (warning at ${DRIVE_WARN_PCT}%, cap ${DRIVE_MAX_PCT}%)"
    fi
}

pending_lxc_bytes() {
    plb_dir="$1"
    plb_bases="$2"
    shift 2
    plb_mult=1
    first_run_of_month && plb_mult=2
    {
        for plb_b in $plb_bases; do
            for plb_f in "$plb_dir"/"$plb_b".*; do
                if [ -f "$plb_f" ]; then
                    stat -c %s "$plb_f" 2>/dev/null || true
                fi
            done
        done
        for plb_f in "$@"; do
            if [ -f "$plb_f" ]; then
                stat -c %s "$plb_f" 2>/dev/null || true
            fi
        done
    } | awk -v m="$plb_mult" '{ s += $1 } END { printf "%.0f\n", (s + 0) * m }'
}

case "$phase" in
metercam-state)
    # By hand: `vzdump-offsite.sh metercam-state /tmp` writes the archive
    # and prints its path, to check what goes off-site without a backup run.
    metercam_tarball "${2:-/tmp}" || { log "ERROR: MeterCam state archive failed"; exit 1; }
    ;;

meterbots-state)
    # By hand, the same for MeterBots: `vzdump-offsite.sh meterbots-state /tmp`.
    meterbots_tarball "${2:-/tmp}" || { log "ERROR: MeterBots state archive failed"; exit 1; }
    ;;

job-start)
    : > "$QUEUE"
    ;;

backup-end)
    # TARGET is the archive just written, VMTYPE is lxc or qemu.
    echo "${VMTYPE:-unknown} ${DUMPDIR:-$(dirname "$TARGET")} $(base_of "$TARGET")" >> "$QUEUE"
    ;;

job-end)
    [ -s "$QUEUE" ] || { log "nothing to upload"; exit 0; }

    lxc_bases=$(awk '$1 == "lxc" { print $3 }' "$QUEUE")
    vm_bases=$(awk '$1 == "qemu" { print $3 }' "$QUEUE")
    dumpdir=$(awk 'NR == 1 { print $2 }' "$QUEUE")

    if [ -n "$lxc_bases" ]; then
        tmp=$(mktemp -d)
        trap 'rm -rf "$tmp"' EXIT
        cfg=$(host_config_tarball "$tmp")
        # A failed archive or upload must not cost the others their off-site
        # copy: try everything, then fail the job at the end.
        mcs=$(metercam_tarball "$tmp") || { mcs=""; \
            failed "MeterCam state archive (is LXC $METERCAM_VMID running?)"; }
        mbs=$(meterbots_tarball "$tmp") || { mbs=""; \
            failed "MeterBots state archive (is LXC $METERBOTS_VMID running?)"; }

        pending=$(pending_lxc_bytes "$dumpdir" "$lxc_bases" "$cfg" $mcs $mbs)
        enforce_quota "$pending" ""

        missed=""   # remote folders an upload to failed this run
        for dest in weekly $(first_run_of_month && echo monthly); do
            for b in $lxc_bases; do
                log "copy $b -> $dest/"
                $RCLONE copy "$dumpdir" "${REMOTE}$dest/" --include "$b.*" \
                    || { missed="$missed $dest"; failed "upload $b -> $dest/"; }
            done
            for f in "$cfg" $mcs $mbs; do
                log "copy $(basename "$f") -> $dest/"
                $RCLONE copy "$f" "${REMOTE}$dest/" \
                    || { missed="$missed $dest"; failed "upload $(basename "$f") -> $dest/"; }
            done
        done

        # Both folders are pruned every run, by run count -- except one this run
        # could not fill: that would trade an old copy for nothing.
        for dest in weekly monthly; do
            case " $missed " in
            *" $dest "*) log "not pruning $dest/: an upload to it failed"; continue ;;
            esac
            [ "$dest" = weekly ] && keep="$WEEKLY_KEEP" || keep="$MONTHLY_KEEP"
            prune_keep "$dest" "$keep" || failed "prune $dest/"
        done

        enforce_quota 0 "$missed"
    fi

    if [ -n "$vm_bases" ]; then
        log "VM dumps stay local; skipping off-site upload (HA backs up to Drive daily)"
    fi

    $RCLONE rmdirs "$REMOTE" --leave-root || log "rmdirs failed (empty folders left, harmless)"
    rm -f "$QUEUE" "$FORCE_MONTHLY"

    check_drive_and_alert

    if [ -n "$FAILED" ]; then
        alert "Off-site backup finished with errors:${FAILED#;}"
        exit 1
    fi
    log "done${DRIVE_PCT:+, Drive ${DRIVE_PCT}% used}"
    ;;

prune)
    prune_keep weekly "$WEEKLY_KEEP" || failed "prune weekly/"
    prune_keep monthly "$MONTHLY_KEEP" || failed "prune monthly/"
    enforce_quota 0 ""
    $RCLONE rmdirs "$REMOTE" --leave-root || log "rmdirs failed (empty folders left, harmless)"
    check_drive_and_alert
    if [ -n "$FAILED" ]; then
        alert "Off-site backup prune finished with errors:${FAILED#;}"
        exit 1
    fi
    log "done${DRIVE_PCT:+, Drive ${DRIVE_PCT}% used}"
    ;;

job-abort)
    rm -f "$QUEUE"
    alert "A vzdump backup job was aborted; nothing went off-site this run"
    ;;
esac

exit 0
