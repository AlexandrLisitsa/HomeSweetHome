"""The monthly electricity reading: the local half, the window and the memory.

    python3 /config/electricity/electricity_submit.py prepare           # period, window, state
    python3 /config/electricity/electricity_submit.py record 38500 6450  # remember it was sent
    python3 /config/electricity/electricity_submit.py cache 38108 6384 31.10.2026
    python3 /config/electricity/electricity_submit.py error <urlencoded>

Prints one JSON object on stdout and always exits 0, so Home Assistant's
shell_command hands the answer to the script (response_variable) instead of
swallowing it as a failed command. `ok: false` plus `error` is a failure.

The values themselves are not here: they are Home Assistant's own
sensor.electricity_meter_register_day / _night. The Telegram half is not here
either: packages/electricity_submit.yaml calls MeterBots' /yasno/bot/status
and /yasno/bot/submit as rest_commands, because walking the bot takes longer
than shell_command's fixed 60 s.

YASNO takes a reading in the last 2 days of a month and the first 3 of the
next. Either way it is the reading for the month that is ending or has just
ended, and that month is the key in .state.json: one reading per month.
"""
import argparse
import calendar
import json
import os
import sys
import urllib.parse
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

KYIV = ZoneInfo("Europe/Kyiv")
HERE = Path(__file__).resolve().parent
STATE_PATH = Path(os.environ.get("ELECTRICITY_STATE") or HERE / ".state.json")
# YASNO's window: the last LAST_DAYS days of a month, the first FIRST_DAYS of
# the next. packages/electricity_submit.yaml repeats it for the send script.
LAST_DAYS = 2
FIRST_DAYS = 3
MAX_ABOVE = 300


class Fail(Exception):
    """A failure worth a sentence in the notification."""


def _state_path():
    return Path(os.environ.get("ELECTRICITY_STATE") or STATE_PATH)


def window_open(today):
    last = calendar.monthrange(today.year, today.month)[1]
    return today.day <= FIRST_DAYS or today.day > last - LAST_DAYS


def days_left(today):
    """Calendar days left until the 3rd (0 on the last day), or None outside."""
    if today.day <= FIRST_DAYS:
        return FIRST_DAYS - today.day
    last = calendar.monthrange(today.year, today.month)[1]
    if today.day > last - LAST_DAYS:
        return (last - today.day) + FIRST_DAYS
    return None


def period(today):
    """The month a reading is for: this one at its end, the last one at the
    start of the next."""
    if today.day > FIRST_DAYS:
        return "%04d-%02d" % (today.year, today.month)
    y, m = (today.year - 1, 12) if today.month == 1 else (today.year, today.month - 1)
    return "%04d-%02d" % (y, m)


def load_state():
    try:
        return json.loads(_state_path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_state(state):
    path = _state_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".part")
    tmp.write_text(json.dumps(state, indent=1), encoding="utf-8")
    os.replace(tmp, path)


def cmd_prepare(today):
    state = load_state()
    per = period(today)
    sent = state.get("submitted", {}).get(per)
    return {
        "ok": True,
        "period": per,
        "window_open": window_open(today),
        "window": "the last %d days of a month and the first %d of the next"
                  % (LAST_DAYS, FIRST_DAYS),
        "already_submitted": sent is not None,
        "submitted": sent,
        "cached_prev": state.get("prev", {}).get(per),
        "last_error": state.get("errors", {}).get(per),
        "last_reply": state.get("replies", {}).get(per),
        "days_left": days_left(today),
        "urgent": today.day == FIRST_DAYS,
        "deadline_day": FIRST_DAYS,
        "max_above": MAX_ABOVE,
    }


def cmd_record(today, day, night, reply=""):
    """The bot accepted DAY NIGHT: remember the month, stop the reminders."""
    try:
        values = {"day": int(day), "night": int(night)}
    except (TypeError, ValueError):
        raise Fail("'%s %s' is not two whole numbers" % (day, night))
    per = period(today)
    state = load_state()
    state.setdefault("submitted", {})[per] = values
    state["last"] = dict(values, at=today.isoformat(timespec="seconds"))
    clean_reply = urllib.parse.unquote(str(reply or "")).strip()
    if clean_reply:
        state.setdefault("replies", {})[per] = clean_reply
    if isinstance(state.get("errors"), dict):
        state["errors"].pop(per, None)
    save_state(state)
    return {"ok": True, "period": per, **values}


def cmd_cache(today, day, night, date_str=""):
    """Store previous readings from the bot so retries do not re-walk Telegram."""
    try:
        entry = {
            "day": int(day),
            "night": int(night),
            "date": urllib.parse.unquote(str(date_str or "")).strip(),
        }
    except (TypeError, ValueError):
        raise Fail("'%s %s' is not two whole numbers" % (day, night))
    per = period(today)
    state = load_state()
    state.setdefault("prev", {})[per] = entry
    if isinstance(state.get("errors"), dict):
        state["errors"].pop(per, None)
    save_state(state)
    return {"ok": True, "period": per, "prev": entry}


def cmd_error(today, encoded_msg=""):
    """Remember the latest bot failure for this period so the popup shows it."""
    per = period(today)
    msg = urllib.parse.unquote(str(encoded_msg or "")).strip()[:300]
    state = load_state()
    state.setdefault("errors", {})[per] = msg
    save_state(state)
    return {"ok": True, "period": per, "error": msg}


def main(argv=None, now=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("command", choices=("prepare", "record", "cache", "error"))
    ap.add_argument("values", nargs="*")
    args = ap.parse_args(argv)
    today = now or datetime.now(KYIV)
    try:
        if args.command == "prepare":
            out = cmd_prepare(today)
        elif args.command == "record":
            if len(args.values) not in (2, 3):
                raise Fail("record needs DAY and NIGHT")
            out = cmd_record(today, *args.values)
        elif args.command == "cache":
            if len(args.values) not in (2, 3):
                raise Fail("cache needs DAY and NIGHT")
            out = cmd_cache(today, *args.values)
        else:
            msg = args.values[0] if args.values else ""
            out = cmd_error(today, msg)
    except Fail as exc:
        out = {"ok": False, "error": str(exc)}
    except Exception as exc:        # noqa: BLE001 -- the script needs JSON
        out = {"ok": False, "error": "%s: %s" % (type(exc).__name__, exc)}
    print(json.dumps(out, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
