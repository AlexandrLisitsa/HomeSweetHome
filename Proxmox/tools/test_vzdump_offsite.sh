#!/bin/sh
# Run vzdump-offsite.sh's job-end, job-abort and prune against a stateful fake
# Drive, a fake Proxmox and a fake Home Assistant.
#
#   sh Proxmox/tools/test_vzdump_offsite.sh           # inside Docker (CI)
#   sh Proxmox/tools/test_vzdump_offsite.sh --local   # local sandbox, no Docker
#
# The hook deletes off-site copies, so both its failure paths and its quota
# enforcement are pinned here: every other upload still happens, a folder that
# missed an upload is not pruned or quota-trimmed, pre-upload and post-upload
# trimming respect floors (monthly=1, weekly=2), VM dumps stay local, and the
# household hears about warnings, trims and errors. Nothing touches a real host.
set -eu

mode="${1:-}"
if [ -z "$mode" ]; then
    here=$(cd "$(dirname "$0")" && pwd)
    exec env MSYS_NO_PATHCONV=1 docker run --rm -v "$here:/t:ro" debian:stable-slim \
        sh /t/test_vzdump_offsite.sh --inside
fi
case "$mode" in
    --inside|--local) ;;
    *) echo "usage: $0 [--local]" >&2; exit 2 ;;
esac

here=$(cd "$(dirname "$0")" && pwd)
HOOK="$here/vzdump-offsite.sh"

W=$(mktemp -d)
trap 'rm -rf "$W"' EXIT
BIN="$W/bin"
DUMP="$W/dump"
STATE="$W/state"
LOG="$W/calls.log"
DEFAULTS="$W/defaults"
QUEUE="$W/queue"
FORCE_MONTHLY="$W/force-monthly"
mkdir -p "$BIN" "$DUMP" "$STATE"

export LOG STATE DUMP
export VZDUMP_OFFSITE_PATH="$BIN:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
export VZDUMP_OFFSITE_QUEUE="$QUEUE"
export VZDUMP_OFFSITE_FORCE_MONTHLY="$FORCE_MONTHLY"
export VZDUMP_OFFSITE_DEFAULTS="$DEFAULTS"

# --- fakes --------------------------------------------------------------------
cat > "$BIN/rclone" <<'EOF'
#!/bin/sh
# Stateful fake rclone. Logs every call; FAIL_RE exits 1 on matching args.
args="$*"
echo "rclone $args" >> "$LOG"
if [ -n "${FAIL_RE:-}" ] && echo "$args" | grep -Eq "$FAIL_RE"; then exit 1; fi

while [ "$#" -gt 0 ]; do
    case "$1" in
        --config|--retries|--low-level-retries|--stats) shift 2 ;;
        --stats-one-line) shift ;;
        -*) shift ;;
        *) break ;;
    esac
done

folder_of() {
    f="${1#*:}"
    echo "${f%/}"
}

cmd="${1:-}"; shift || true
case "$cmd" in
    about)
        free_val="${FREE:-8131510272}"
        [ -f "$STATE/free" ] && free_val=$(cat "$STATE/free")
        printf '{\n\t"total": %s,\n\t"used": 1,\n\t"free": %s\n}\n' "${TOTAL_BYTES:-16106127360}" "$free_val"
        ;;
    mkdir)
        folder=$(folder_of "${1:-}")
        : >> "$STATE/$folder.lsl"
        ;;
    lsl)
        folder=$(folder_of "${1:-}")
        [ -f "$STATE/$folder.lsl" ] || exit 1
        cat "$STATE/$folder.lsl"
        ;;
    copy)
        src="${1:-}"; dst="${2:-}"; shift 2 || true
        inc=""
        while [ "$#" -gt 0 ]; do
            case "$1" in
                --include) inc="${2:-}"; shift 2 ;;
                *) shift ;;
            esac
        done
        folder=$(folder_of "$dst")
        : >> "$STATE/$folder.lsl"
        added=0
        if [ -d "$src" ] && [ -n "$inc" ]; then
            for f in "$src"/$inc; do
                [ -f "$f" ] || continue
                sz=$(stat -c %s "$f" 2>/dev/null || echo 0)
                printf '%10s 2026-12-13 03:30:00.000000000 %s\n' "$sz" "$(basename "$f")" >> "$STATE/$folder.lsl"
                added=$(awk -v a="$added" -v s="$sz" 'BEGIN { printf "%.0f", a + s }')
            done
        elif [ -f "$src" ]; then
            sz=$(stat -c %s "$src" 2>/dev/null || echo 0)
            printf '%10s 2026-12-13 03:30:00.000000000 %s\n' "$sz" "$(basename "$src")" >> "$STATE/$folder.lsl"
            added="$sz"
        fi
        if [ -f "$STATE/free" ] && [ "$added" != "0" ]; then
            awk -v f="$(cat "$STATE/free")" -v a="$added" \
                'BEGIN { r = f - a; if (r < 0) r = 0; printf "%.0f\n", r }' > "$STATE/free"
        fi
        ;;
    delete)
        folder=$(folder_of "${1:-}"); shift || true
        inc=""
        while [ "$#" -gt 0 ]; do
            case "$1" in
                --include) inc="${2:-}"; shift 2 ;;
                --exclude-from) shift 2 ;;
                *) shift ;;
            esac
        done
        lsl="$STATE/$folder.lsl"
        [ -f "$lsl" ] || exit 0
        if [ -n "$inc" ]; then
            needle="${inc#\*}"
            needle="${needle%\*}"
            rm -f "$lsl.tmp"
            freed=$(awk -v n="$needle" -v out="$lsl.tmp" '
                index($4, n) > 0 { s += $1; next }
                { print > out }
                END { printf "%.0f\n", s + 0 }
            ' "$lsl")
            [ -f "$lsl.tmp" ] && mv "$lsl.tmp" "$lsl" || : > "$lsl"
            if [ -f "$STATE/free" ]; then
                awk -v f="$(cat "$STATE/free")" -v d="$freed" \
                    'BEGIN { printf "%.0f\n", f + d }' > "$STATE/free"
            fi
        fi
        ;;
esac
exit 0
EOF

cat > "$BIN/pct" <<'EOF'
#!/bin/sh
# STOPPED: a VMID that is not running.
case "$1" in
    status) [ "$2" = "${STOPPED:-none}" ] && echo "status: stopped" || echo "status: running" ;;
    exec)
        d=$(mktemp -d); : > "$d/.env"; mkdir -p "$d/data/telegram"
        tar -C "$d" -cf - .env data
        rm -rf "$d"
        ;;
esac
EOF

cat > "$BIN/curl" <<'EOF'
#!/bin/sh
echo "curl $*" >> "$LOG"
EOF

cat > "$BIN/zstd" <<'EOF'
#!/bin/sh
# Compression is not under test: pass bytes through.
for a; do case "$a" in -d*c|-dc) shift; exec cat "$@" ;; esac; done
exec cat
EOF

cat > "$BIN/date" <<'EOF'
#!/bin/sh
case "$*" in
    "+%-d") echo "${DAY:-15}"; exit 0 ;;
    "+%Y_%m_%d-%H_%M_%S")
        if [ -n "${FAKE_STAMP:-}" ]; then echo "$FAKE_STAMP"; exit 0; fi
        ;;
esac
PATH="/usr/bin:/bin" exec date "$@"
EOF
chmod +x "$BIN"/*

# --- harness ------------------------------------------------------------------
fails=0
n=0
check() {   # check <name> <command...>
    name=$1; shift
    n=$((n + 1))
    if "$@"; then echo "  ok   $name"; else echo "  FAIL $name"; fails=$((fails + 1)); fi
}
has() { grep -Eq -- "$1" "$LOG"; }
hasnt() { ! grep -Eq -- "$1" "$LOG"; }

# seed_remote <used_bytes> <weekly_dates> <monthly_dates> <bytes_per_run>
seed_remote() {
    awk -v t="${TOTAL_BYTES:-16106127360}" -v u="$1" 'BEGIN {
        f = t - u; if (f < 0) f = 0; printf "%.0f\n", f
    }' > "$STATE/free"
    : > "$STATE/weekly.lsl"
    : > "$STATE/monthly.lsl"
    for d in $2; do
        printf '%10s 2026-01-01 03:30:00.000000000 vzdump-lxc-101-%s-03_30_00.tar.zst\n' "$4" "$d" >> "$STATE/weekly.lsl"
    done
    for d in $3; do
        printf '%10s 2026-01-01 03:30:00.000000000 vzdump-lxc-101-%s-03_30_00.tar.zst\n' "$4" "$d" >> "$STATE/monthly.lsl"
    done
}

# Portable run count via sort -u (mawk has no length(array)).
remote_runs() {
    lsl="$STATE/$1.lsl"
    [ -s "$lsl" ] || return 0
    awk 'match($4, /-[0-9][0-9][0-9][0-9]_[0-9][0-9]_[0-9][0-9]-/) {
        print substr($4, RSTART + 1, 10)
    }' "$lsl" | LC_ALL=C sort -u
}

remote_run_count() {
    out=$(remote_runs "$1")
    [ -n "$out" ] && printf '%s\n' "$out" | wc -l | tr -d ' ' || echo 0
}

make_dump() {
    d="$1"; sz="$2"
    rm -f "$DUMP"/*
    for g in 101 102 103; do
        if [ "$sz" -gt 0 ]; then
            truncate -s "$sz" "$DUMP/vzdump-lxc-${g}-${d}-03_30_00.tar.zst"
        else
            : > "$DUMP/vzdump-lxc-${g}-${d}-03_30_00.tar.zst"
        fi
        echo "log" > "$DUMP/vzdump-lxc-${g}-${d}-03_30_00.log"
        echo "notes" > "$DUMP/vzdump-lxc-${g}-${d}-03_30_00.tar.zst.notes"
    done
    : > "$DUMP/vzdump-qemu-100-${d}-04_00_00.vma.zst"
    export FAKE_STAMP="${d}-03_31_00"
    LXC="lxc $DUMP vzdump-lxc-101-${d}-03_30_00
lxc $DUMP vzdump-lxc-102-${d}-03_30_00
lxc $DUMP vzdump-lxc-103-${d}-03_30_00"
    VM="qemu $DUMP vzdump-qemu-100-${d}-04_00_00"
}

run_phase() {
    phase="$1"; shift || true
    : > "$LOG"
    if [ "$#" -gt 0 ]; then
        printf '%s\n' "$@" > "$QUEUE"
    fi
    set +e
    sh "$HOOK" "$phase" > "$W/out.log" 2>&1
    rc=$?
    set -e
}

run() {
    run_phase job-end "$@"
}

echo 'HA_WEBHOOK_URL=http://ha.test/api/webhook/abc' > "$DEFAULTS"
export TOTAL_BYTES=16106127360 FAIL_RE="" STOPPED=none

echo "1. normal weekly run (5 weekly + 4 monthly -> keeps 4 / 3)"
export DAY=15
make_dump 2026_12_13 1000
seed_remote 8000000000 "2026_11_08 2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_09_27 2026_10_04 2026_11_01 2026_12_06" 700000000
run "$LXC"
check "exits 0" [ "$rc" -eq 0 ]
check "every LXC to weekly/" sh -c 'for g in 101 102 103; do grep -q "copy $0 gdrive-crypt:weekly/ --include vzdump-lxc-$g-2026_12_13-03_30_00" "$LOG" || exit 1; done' "$DUMP"
check "host config and both state archives to weekly/" sh -c \
    'for f in pve-host-config metercam-state meterbots-state; do grep -Eq "copy /tmp/[^ ]*/$f-[^ ]* gdrive-crypt:weekly/" "$LOG" || exit 1; done'
check "nothing copied to monthly/ mid-month" hasnt "copy .* gdrive-crypt:monthly/"
check "weekly/ kept at 4 runs" [ "$(remote_run_count weekly)" -eq 4 ]
check "monthly/ kept at 3 runs" [ "$(remote_run_count monthly)" -eq 3 ]
check "oldest weekly runs dropped" sh -c '! grep -q 2026_11_08 "$1" && ! grep -q 2026_11_15 "$1"' - "$STATE/weekly.lsl"
check "oldest monthly run dropped" sh -c '! grep -q 2026_09_27 "$1"' - "$STATE/monthly.lsl"
check "no alert" hasnt "^curl"

echo "2. one LXC upload fails"
export FAIL_RE="copy .* --include vzdump-lxc-102-"
make_dump 2026_12_13 1000
seed_remote 8000000000 "2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_09_27 2026_10_04 2026_11_01 2026_12_06" 700000000
run "$LXC"
check "exits 1, so vzdump marks the job failed" [ "$rc" -eq 1 ]
check "the guest after it is still uploaded" has "--include vzdump-lxc-103-"
check "the state archives are still uploaded" has "meterbots-state-.* gdrive-crypt:weekly/"
check "weekly/ is not pruned" hasnt "delete gdrive-crypt:weekly/"
check "monthly/ (nothing failed there) still pruned to 3" [ "$(remote_run_count monthly)" -eq 3 ]
check "Home Assistant hears which upload failed" has '^curl .*upload vzdump-lxc-102-2026_12_13-03_30_00 -> weekly/'
check "the alert goes to the configured webhook" has "^curl .*http://ha.test/api/webhook/abc"

echo "3. the month's first run, monthly/ fails"
export DAY=3 FAIL_RE="copy .*pve-host-config.* gdrive-crypt:monthly/"
make_dump 2027_01_03 1000
seed_remote 8000000000 "2026_12_06 2026_12_13 2026_12_20 2026_12_27" "2026_10_04 2026_11_01 2026_12_06" 700000000
run "$LXC"
check "exits 1" [ "$rc" -eq 1 ]
check "monthly/ gets the guests" has "copy .*--include vzdump-lxc-101-2027_01_03-03_30_00"
check "weekly/ is still pruned to 4" [ "$(remote_run_count weekly)" -eq 4 ]
check "monthly/ is not pruned" hasnt "delete gdrive-crypt:monthly/"

echo "4. the month's first run, all fine"
export DAY=3 FAIL_RE=""
make_dump 2027_01_03 1000
seed_remote 8000000000 "2026_12_06 2026_12_13 2026_12_20 2026_12_27" "2026_10_04 2026_11_01 2026_12_06" 700000000
run "$LXC"
check "exits 0" [ "$rc" -eq 0 ]
check "copied to both weekly/ and monthly/" sh -c 'grep -q "gdrive-crypt:weekly/" "$LOG" && grep -q "gdrive-crypt:monthly/" "$LOG"'
check "weekly/ pruned to 4" [ "$(remote_run_count weekly)" -eq 4 ]
check "monthly/ pruned to 3 (2026_10_04 dropped)" sh -c '[ "$0" -eq 3 ] && ! grep -q 2026_10_04 "$1"' "$(remote_run_count monthly)" "$STATE/monthly.lsl"

echo "5. MeterCam is not running"
export DAY=15 STOPPED=104
make_dump 2026_12_13 1000
seed_remote 8000000000 "2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_10_04 2026_11_01 2026_12_06" 700000000
run "$LXC"
check "exits 1" [ "$rc" -eq 1 ]
check "no MeterCam archive goes up" hasnt "metercam-state"
check "MeterBots' archive and the guests still do" sh -c 'grep -q meterbots-state "$LOG" && grep -q vzdump-lxc-103- "$LOG"'
check "and the alert names it" has '^curl .*MeterCam state archive'
export STOPPED=none

echo "6. VM in queue stays local (day 2 and day 15)"
export DAY=2 FAIL_RE=""
make_dump 2027_01_02 1000
seed_remote 8000000000 "2026_12_06 2026_12_13 2026_12_20 2026_12_27" "2026_10_04 2026_11_01 2026_12_06" 700000000
run "$VM"
check "day 2 exits 0 and skips monthly-vm/" sh -c '[ "$0" -eq 0 ] && ! grep -q monthly-vm "$LOG" && ! grep -q "rclone copy" "$LOG"' "$rc"
export DAY=15
run "$VM"
check "day 15 exits 0 and skips monthly-vm/" sh -c '[ "$0" -eq 0 ] && ! grep -q monthly-vm "$LOG" && ! grep -q "rclone copy" "$LOG"' "$rc"

echo "7. Drive warning zone (77%, under 80% cap)"
export DAY=15 FAIL_RE=""
make_dump 2026_12_13 1000
seed_remote 12410000000 "2026_11_22 2026_11_29 2026_12_06" "2026_10_04 2026_11_01 2026_12_06" 700000000
run "$LXC"
check "exits 0" [ "$rc" -eq 0 ]
check "no quota trim below 80%" sh -c '[ "$0" -eq 3 ] && [ "$1" -eq 4 ] && ! grep -q "rclone .*delete " "$LOG"' "$(remote_run_count monthly)" "$(remote_run_count weekly)"
check "Home Assistant gets 77% warning" has '^curl .*Google Drive is 77% full'

echo "8. pre-upload quota cap enforcement (used + pending > 80%)"
export DAY=15 FAIL_RE=""
make_dump 2026_12_13 250000000
seed_remote 12500000000 "2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_10_04 2026_11_01 2026_12_06" 750000000
run "$LXC"
check "exits 0" [ "$rc" -eq 0 ]
check "oldest monthly run deleted before first copy" sh -c '
    del_line=$(grep -n "delete gdrive-crypt:monthly/ --include \*-2026_10_04-\*" "$LOG" | head -n1 | cut -d: -f1)
    copy_line=$(grep -n "copy .* gdrive-crypt:weekly/" "$LOG" | head -n1 | cut -d: -f1)
    [ -n "$del_line" ] && [ -n "$copy_line" ] && [ "$del_line" -lt "$copy_line" ]
'
check "monthly/ trimmed to 2, weekly/ kept at 4" sh -c '[ "$0" -eq 2 ] && [ "$1" -eq 4 ]' "$(remote_run_count monthly)" "$(remote_run_count weekly)"
check "alert reports trimmed monthly run" has '^curl .*reached 80% limit; trimmed older backup run\(s\): monthly/2026_10_04'

echo "9. post-upload quota cap hits floors (monthly=1, weekly=2) and alerts"
export DAY=15 FAIL_RE=""
make_dump 2026_12_13 1000
seed_remote 15700000000 "2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_10_04 2026_11_01 2026_12_06" 500000000
run "$LXC"
check "exits 0" [ "$rc" -eq 0 ]
check "monthly/ trimmed down to floor 1 (2026_12_06 kept)" sh -c '[ "$0" -eq 1 ] && grep -q 2026_12_06 "$1"' "$(remote_run_count monthly)" "$STATE/monthly.lsl"
check "weekly/ trimmed down to floor 2 (12_06 and 12_13 kept)" sh -c '[ "$0" -eq 2 ] && grep -q 2026_12_06 "$1" && grep -q 2026_12_13 "$1"' "$(remote_run_count weekly)" "$STATE/weekly.lsl"
check "critical alert sent when still above 80% after trimming" has '^curl .*above 80% limit even after trimming'

echo "10. prune manual phase"
export DAY=15 FAIL_RE=""
seed_remote 9000000000 "2026_11_08 2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_09_27 2026_10_04 2026_11_01 2026_12_06" 700000000
run_phase prune
check "prune exits 0 under 80%" [ "$rc" -eq 0 ]
check "prune leaves 4 weekly and 3 monthly" sh -c '[ "$0" -eq 4 ] && [ "$1" -eq 3 ]' "$(remote_run_count weekly)" "$(remote_run_count monthly)"
check "no alert under 75%" hasnt "^curl"
seed_remote 13300000000 "2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_10_04 2026_11_01 2026_12_06" 700000000
run_phase prune
check "prune enforces 80% cap too" sh -c '[ "$0" -eq 0 ] && [ "$1" -eq 2 ]' "$rc" "$(remote_run_count monthly)"
check "prune alerts on quota trim" has '^curl .*trimmed older backup run\(s\): monthly/2026_10_04'

echo "11. rclone about fails"
export FAIL_RE=" about "
make_dump 2026_12_13 1000
seed_remote 8000000000 "2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_10_04 2026_11_01 2026_12_06" 700000000
run "$LXC"
check "no Drive figure is not an error" [ "$rc" -eq 0 ]
export FAIL_RE=""

echo "12. no webhook configured"
rm -f "$DEFAULTS"
export FAIL_RE="copy .* --include vzdump-lxc-101-"
make_dump 2026_12_13 1000
seed_remote 8000000000 "2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_10_04 2026_11_01 2026_12_06" 700000000
run "$LXC"
check "still exits 1" [ "$rc" -eq 1 ]
check "and sends nothing" hasnt "^curl"
echo 'HA_WEBHOOK_URL=http://ha.test/api/webhook/abc' > "$DEFAULTS"
export FAIL_RE=""

echo "13. an aborted job"
run_phase job-abort
check "Home Assistant hears it" has '^curl .*aborted'

echo "14. the alert body is one JSON object"
export FAIL_RE='copy .* --include vzdump-lxc-101-'
make_dump 2026_12_13 1000
seed_remote 8000000000 "2026_11_15 2026_11_22 2026_11_29 2026_12_06" "2026_10_04 2026_11_01 2026_12_06" 700000000
run "lxc $DUMP vzdump-lxc-101-2026_12_13-03_30_00"
check "a single {\"message\": ...} with no stray quote" sh -c \
    'grep "^curl" "$LOG" | sed "s/.*-d //; s/ http.*//" | grep -q "^{\"message\": \"[^\"]*\"}$"'
export FAIL_RE=""

echo
echo "$((n - fails)) of $n checks passed"
[ "$fails" -eq 0 ]
