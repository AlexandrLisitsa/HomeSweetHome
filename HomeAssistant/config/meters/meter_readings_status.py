"""Pure local aggregator of monthly meter-reading submission state.

    python3 /config/meters/meter_readings_status.py

Reads the period rules and .state.json files from electricity, gas and water
with zero network I/O, and prints one JSON object for Home Assistant's
sensor.meter_readings_status (and the global popup overlay).
"""
import json
import sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

KYIV = ZoneInfo("Europe/Kyiv")
CONFIG_DIR = Path(__file__).resolve().parent.parent

for _sub in ("electricity", "gas", "water"):
    _dir = str(CONFIG_DIR / _sub)
    if _dir not in sys.path:
        sys.path.insert(0, _dir)

import electricity_submit  # noqa: E402
import gas_submit          # noqa: E402
import water_submit        # noqa: E402


def build_status(now=None):
    """Build the unified status snapshot for Electricity, Gas and Cold Water."""
    today = now or datetime.now(KYIV)

    elec_per = electricity_submit.period(today)
    elec_state = electricity_submit.load_state()
    elec_sent = elec_state.get("submitted", {}).get(elec_per)
    elec_open = electricity_submit.window_open(today)

    gas_per = gas_submit.period(today)
    gas_state = gas_submit.load_state()
    gas_sent = gas_state.get("submitted", {}).get(gas_per)
    gas_open = today.day in gas_submit.WINDOW_DAYS

    water_per = water_submit.period(today)
    water_state = water_submit.load_state()
    water_sent = water_state.get("submitted", {}).get(water_per)
    water_open = water_submit.window_open(today)

    out = {
        "electricity": {
            "period": elec_per,
            "window_open": elec_open,
            "window_label": "Last 2 days – 3rd",
            "deadline_day": 3,
            "days_left": electricity_submit.days_left(today),
            "urgent": today.day == 3,
            "already_submitted": elec_sent is not None,
            "submitted": elec_sent,
            "prev": elec_state.get("prev", {}).get(elec_per),
            "last_error": elec_state.get("errors", {}).get(elec_per),
            "last_reply": elec_state.get("replies", {}).get(elec_per),
            "max_above": electricity_submit.MAX_ABOVE,
        },
        "gas": {
            "period": gas_per,
            "window_open": gas_open,
            "window_label": "1st – 5th",
            "deadline_day": 5,
            "days_left": (5 - today.day) if gas_open else None,
            "urgent": today.day == 5,
            "already_submitted": gas_sent is not None,
            "submitted": gas_sent,
            "prev": gas_state.get("prev", {}).get(gas_per),
            "photo": gas_state.get("photo", {}).get(gas_per),
            "last_error": gas_state.get("errors", {}).get(gas_per),
            "last_reply": gas_state.get("replies", {}).get(gas_per),
            "max_above": gas_submit.MAX_ABOVE_CAMERA,
        },
        "water": {
            "period": water_per,
            "window_open": water_open,
            "window_label": "25th – 28th",
            "deadline_day": 28,
            "days_left": water_submit.days_left(today),
            "urgent": today.day == 28,
            "already_submitted": water_sent is not None,
            "submitted": water_sent,
            "prev": water_state.get("prev", {}).get(water_per),
            "photo": water_state.get("photo", {}).get(water_per),
            "last_error": water_state.get("errors", {}).get(water_per),
            "last_reply": water_state.get("replies", {}).get(water_per),
            "max_above": water_submit.MAX_ABOVE_PREV,
        },
    }
    pending = [
        key for key in ("electricity", "gas", "water")
        if out[key]["window_open"] and not out[key]["already_submitted"]
    ]
    out["pending"] = pending
    out["pending_count"] = len(pending)
    return out


def main(now=None):
    print(json.dumps(build_status(now=now), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
