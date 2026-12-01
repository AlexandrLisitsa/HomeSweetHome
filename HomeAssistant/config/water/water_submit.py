"""The monthly cold-water reading: manual or MeterCam photo, window and state.

    python3 /config/water/water_submit.py prepare          # photo (if ready), window, state
    python3 /config/water/water_submit.py record 2875      # remember it was sent
    python3 /config/water/water_submit.py cache 2861 28.10.2026
    python3 /config/water/water_submit.py error <msg>

Prints one JSON object on stdout and always exits 0, so Home Assistant's
shell_command hands the answer to the script (response_variable) instead of
swallowing it as a failed command.

The web cabinet half is NOT here: packages/water_submit.yaml calls MeterBots'
/water/web/status and /water/web/submit (dneprvoda.com.ua, whole m³). Unlike
gas, cold water supports manual entry until the bathroom camera (WaterMeter/)
starts publishing frames, so a missing camera or 404 is never a failure here.

Dniprovodokanal asks for readings by the 28th of each month. This household
opens reminders on the 25th..28th for the current month.
"""
import argparse
import json
import math
import os
import re
import secrets as pysecrets
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

KYIV = ZoneInfo("Europe/Kyiv")
HERE = Path(__file__).resolve().parent
SECRETS_PATH = Path(os.environ.get("WATER_SECRETS") or HERE.parent / "secrets.yaml")
WWW_DIR = Path(os.environ.get("WATER_WWW") or HERE.parent / "www" / "water_meter")
STATE_PATH = Path(os.environ.get("WATER_STATE") or HERE / ".state.json")
PHOTO_KEEP_DAYS = 92
# Official Dniprovodokanal deadline is the 28th of each month.
WINDOW_DAYS = range(25, 29)
STALE_S = 6 * 3600
# Matches MeterBots/service/waterweb.py's MAX_STEP_M3 = 100.
MAX_ABOVE_PREV = 100


class Fail(Exception):
    """A failure worth a sentence in the notification."""


def _secrets_path():
    return Path(os.environ.get("WATER_SECRETS") or SECRETS_PATH)


def _www_dir():
    return Path(os.environ.get("WATER_WWW") or WWW_DIR)


def _state_path():
    return Path(os.environ.get("WATER_STATE") or STATE_PATH)


def read_secrets(*keys):
    """Flat scalars from secrets.yaml; a line scan, like dtek_poll.py."""
    try:
        text = _secrets_path().read_text(encoding="utf-8")
    except OSError:
        return {}
    out = {}
    for line in text.splitlines():
        m = re.match(r'^([A-Za-z0-9_]+):\s*(.*?)\s*$', line)
        if not m or m.group(1) not in keys:
            continue
        value = m.group(2)
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        out[m.group(1)] = value
    return out


def config():
    sec = read_secrets("metercam_url", "metercam_token")
    url = os.environ.get("METERCAM_URL") or sec.get("metercam_url")
    return {
        "metercam": url.rstrip("/") if url else None,
        "metercam_token": sec.get("metercam_token") or None,
    }


def window_open(today):
    return today.day in WINDOW_DAYS


def days_left(today):
    return (28 - today.day) if window_open(today) else None


def period(today):
    """The month a water reading is for: filed 25th..28th for the current month."""
    return "%04d-%02d" % (today.year, today.month)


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


def fetch_photo(base, token=None):
    """Fetch MeterCam's last accepted cold-water frame if available, else None."""
    if not base:
        return None
    req = urllib.request.Request(base + "/last_accepted.jpg?meter=water")
    if token:
        req.add_header("X-Auth-Token", token)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            blob = resp.read()
            value = float(resp.headers["X-Value"])
            at_epoch = float(resp.headers.get("X-At-Epoch") or time.time())
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            # Camera is not installed or has not accepted a frame yet: manual mode.
            return None
        raise Fail("MeterCam answered %s for water" % exc.code)
    except (urllib.error.URLError, OSError, TypeError, ValueError, KeyError) as exc:
        raise Fail("MeterCam water frame error: %s" % exc)
    taken = datetime.fromtimestamp(at_epoch, KYIV)
    www = _www_dir()
    www.mkdir(parents=True, exist_ok=True)
    name = "%s-%s.jpg" % (taken.strftime("%Y-%m-%d-%H-%M"), pysecrets.token_hex(8))
    (www / name).write_bytes(blob)
    cutoff = time.time() - PHOTO_KEEP_DAYS * 86400
    for old in www.glob("*.jpg"):
        try:
            if old.stat().st_mtime < cutoff:
                old.unlink()
        except OSError:
            pass
    return {
        "value_raw": value,
        "taken_at": taken.strftime("%Y-%m-%d %H-%M"),
        "age_s": round(time.time() - at_epoch),
        "image": "/local/water_meter/" + name,
    }


def cmd_prepare(cfg=None, today=None):
    today = today or datetime.now(KYIV)
    cfg = cfg if cfg is not None else config()
    per = period(today)
    open_now = window_open(today)
    out = {
        "ok": True,
        "period": per,
        "window_open": open_now,
        "window": "%d..%d" % (WINDOW_DAYS.start, WINDOW_DAYS.stop - 1),
        "days_left": days_left(today),
        "urgent": today.day == 28,
        "deadline_day": 28,
        "camera_available": False,
        "camera_stale": False,
        "value_raw": None,
        "value_floor": None,
        "image": None,
        "taken_at": None,
        "max_above": MAX_ABOVE_PREV,
    }

    photo_meta = None
    try:
        photo = fetch_photo(cfg.get("metercam"), cfg.get("metercam_token"))
        if photo is not None:
            stale = photo["age_s"] > STALE_S
            floor_val = int(math.floor(photo["value_raw"]))
            out.update(photo)
            out["camera_available"] = True
            out["camera_stale"] = stale
            out["value_floor"] = floor_val
            photo_meta = {
                "image": photo["image"],
                "taken_at": photo["taken_at"],
                "value_raw": photo["value_raw"],
                "value_floor": floor_val,
                "age_s": photo["age_s"],
                "stale": stale,
                "error": None,
            }
    except Fail as exc:
        out["camera_error"] = str(exc)
        out["camera_stale"] = True
        photo_meta = {
            "image": None,
            "taken_at": None,
            "value_raw": None,
            "value_floor": None,
            "age_s": None,
            "stale": True,
            "error": str(exc),
        }

    state = load_state()
    state.setdefault("photo", {})[per] = photo_meta
    try:
        save_state(state)
    except OSError:
        pass

    sent = state.get("submitted", {}).get(per)
    out["already_submitted"] = sent is not None
    out["submitted_value"] = sent
    out["cached_prev"] = state.get("prev", {}).get(per)
    out["last_error"] = state.get("errors", {}).get(per)
    out["last_reply"] = state.get("replies", {}).get(per)
    return out


def cmd_record(raw_value, reply="", today=None):
    """The cabinet accepted `raw_value`: remember the month, stop reminders."""
    try:
        val_float = float(str(raw_value).replace(",", "."))
    except ValueError:
        raise Fail("'%s' is not a number" % raw_value)
    if not math.isfinite(val_float) or val_float < 0:
        raise Fail("'%s' is out of range" % raw_value)
    value = int(math.floor(val_float))
    today = today or datetime.now(KYIV)
    per = period(today)
    state = load_state()
    state.setdefault("submitted", {})[per] = value
    state["last"] = {"value": value, "at": today.isoformat(timespec="seconds")}
    clean_reply = urllib.parse.unquote(str(reply or "")).strip()
    if clean_reply:
        state.setdefault("replies", {})[per] = clean_reply
    if isinstance(state.get("errors"), dict):
        state["errors"].pop(per, None)
    save_state(state)
    return {"ok": True, "value": value, "period": per}


def cmd_cache(raw_prev, date_str="", today=None):
    """Cache the previous water reading from dneprvoda.com.ua."""
    try:
        value = int(float(str(raw_prev).replace(",", ".")))
    except ValueError:
        raise Fail("'%s' is not a number" % raw_prev)
    today = today or datetime.now(KYIV)
    per = period(today)
    entry = {
        "value": value,
        "date": urllib.parse.unquote(str(date_str or "")).strip(),
    }
    state = load_state()
    state.setdefault("prev", {})[per] = entry
    if isinstance(state.get("errors"), dict):
        state["errors"].pop(per, None)
    save_state(state)
    return {"ok": True, "period": per, "prev": entry}


def cmd_error(encoded_msg="", today=None):
    """Remember the latest submission error for this period."""
    today = today or datetime.now(KYIV)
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
    try:
        if args.command == "prepare":
            out = cmd_prepare(config(), today=now)
        elif args.command == "record":
            if len(args.values) not in (1, 2):
                raise Fail("record needs a value")
            out = cmd_record(*args.values, today=now)
        elif args.command == "cache":
            if len(args.values) not in (1, 2):
                raise Fail("cache needs a previous value")
            out = cmd_cache(*args.values, today=now)
        else:
            msg = args.values[0] if args.values else ""
            out = cmd_error(msg, today=now)
    except Fail as exc:
        out = {"ok": False, "error": str(exc)}
    except Exception as exc:        # noqa: BLE001 -- the automation needs JSON
        out = {"ok": False, "error": "%s: %s" % (type(exc).__name__, exc)}
    print(json.dumps(out, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
