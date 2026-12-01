#!/usr/bin/env python3
"""Cold-water reading (water_submit.py, water_submit.yaml) and unified status
aggregator (meter_readings_status.py), checked offline.

    python HomeAssistant/tools/test_water_submit.py
"""
import http.server
import io
import json
import os
import sys
import tempfile
import threading
import time
from contextlib import redirect_stdout
from datetime import date, datetime, timedelta
from pathlib import Path

from ha_automation_sim import KYIV, House, find, load_package, render

HERE = Path(__file__).resolve().parent
CONFIG = HERE.parent / "config"
for sub in ("electricity", "gas", "water", "meters"):
    sys.path.insert(0, str(CONFIG / sub))

TMP = Path(tempfile.mkdtemp())
os.environ["WATER_SECRETS"] = str(TMP / "secrets.yaml")
os.environ["WATER_WWW"] = str(TMP / "www_water")
os.environ["WATER_STATE"] = str(TMP / "water_state.json")
os.environ["ELECTRICITY_STATE"] = str(TMP / "elec_state.json")
os.environ["GAS_STATE"] = str(TMP / "gas_state.json")
os.environ.pop("METERCAM_URL", None)

import electricity_submit as es  # noqa: E402
import gas_submit as gs          # noqa: E402
import water_submit as ws        # noqa: E402
import meter_readings_status as mrs  # noqa: E402

PKG = load_package(CONFIG / "packages" / "water_submit.yaml")
SEND_WINDOW = PKG["script"]["water_submit_send"]["sequence"][0]["if"][0]["value_template"]
ASK = find(PKG["automation"], "id", "water_submit_monthly")
ASK_WHEN = ASK["condition"][0]["value_template"]
HANDLER = find(PKG["automation"], "id", "water_submit_button")
EDIT = HANDLER["action"][1]["choose"][2]["sequence"][0]["variables"]
SUBMIT_DATA = HANDLER["action"][1]["choose"][1]["sequence"][0]["data"]

FAILED = []


def check(label, got, want):
    ok = got == want
    if not ok:
        FAILED.append(label)
    print("  %-4s %-64s %r%s" % ("ok" if ok else "FAIL", label, got,
                                 "" if ok else "  want %r" % (want,)))


def at(d, hh=21):
    return datetime(d.year, d.month, d.day, hh, 0, tzinfo=KYIV)


def run_ws(*argv, now=None):
    buf = io.StringIO()
    with redirect_stdout(buf):
        ws.main(list(argv), now=now)
    return json.loads(buf.getvalue())


print("window and period (25th..28th)")
for d, open_, per, dleft, urg in [
        (date(2026, 11, 24), False, "2026-11", None, False),
        (date(2026, 11, 25), True, "2026-11", 3, False),
        (date(2026, 11, 27), True, "2026-11", 1, False),
        (date(2026, 11, 28), True, "2026-11", 0, True),
        (date(2026, 11, 29), False, "2026-11", None, False),
        (date(2026, 12, 1), False, "2026-12", None, False)]:
    p = run_ws("prepare", now=at(d))
    check("%s -> open=%s per=%s" % (d, open_, per),
          (p["ok"], p["window_open"], p["period"], p["days_left"], p["urgent"]),
          (True, open_, per, dleft, urg))

print("manual mode when MeterCam is unset or returns 404")
p = run_ws("prepare", now=at(date(2026, 11, 26)))
check("no metercam_url: ok=True, manual mode",
      (p["ok"], p["camera_available"], p["value_floor"]), (True, False, None))


class FakeWaterCam(http.server.BaseHTTPRequestHandler):
    status = 404
    value = "2881.34"
    at_epoch = time.time() - 300

    def do_GET(self):
        if FakeWaterCam.status != 200:
            self.send_response(FakeWaterCam.status)
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("X-Value", FakeWaterCam.value)
        self.send_header("X-At-Epoch", str(FakeWaterCam.at_epoch))
        self.end_headers()
        self.wfile.write(b"\xff\xd8 fake water jpeg \xff\xd9")

    def log_message(self, *a):
        pass


server = http.server.HTTPServer(("127.0.0.1", 0), FakeWaterCam)
threading.Thread(target=server.serve_forever, daemon=True).start()
(TMP / "secrets.yaml").write_text('metercam_url: "http://127.0.0.1:%d"\n' % server.server_port,
                                  encoding="utf-8")

nov26 = at(date(2026, 11, 26))
p = run_ws("prepare", now=nov26)
check("MeterCam 404: ok=True, camera_available=False, no error",
      (p["ok"], p["camera_available"], "camera_error" in p), (True, False, False))

FakeWaterCam.status = 200
p = run_ws("prepare", now=nov26)
check("MeterCam 200: camera_available=True, floored",
      (p["camera_available"], p["value_raw"], p["value_floor"], p["image"].startswith("/local/water_meter/")),
      (True, 2881.34, 2881, True))

FakeWaterCam.at_epoch = time.time() - 7 * 3600
check("7 hours old -> stale", run_ws("prepare", now=nov26)["camera_stale"], True)

FakeWaterCam.status = 500
p = run_ws("prepare", now=nov26)
check("MeterCam 500 -> camera_error noted, ok still True",
      (p["ok"], p["camera_available"], "500" in p.get("camera_error", "")), (True, False, True))
server.shutdown()
server.server_close()

print("state file: cache, error, record")
check("cache previous",
      run_ws("cache", "2861", "28.10.2026", now=nov26),
      {"ok": True, "period": "2026-11", "prev": {"value": 2861, "date": "28.10.2026"}})
check("error stored",
      run_ws("error", "Login%20failed", now=nov26),
      {"ok": True, "period": "2026-11", "error": "Login failed"})
check("record decimal stores floor integer",
      run_ws("record", "2875.42", "Listed", now=nov26),
      {"ok": True, "value": 2875, "period": "2026-11"})
p = run_ws("prepare", now=nov26)
check("prepared state after record",
      (p["already_submitted"], p["submitted_value"], p["last_reply"], p["last_error"]),
      (True, 2875, "Listed", None))

print("water_submit.yaml matches water_submit.py across 2026-2028")
send_off, ask_off, ask_ev, ask_am, ask_fin = [], [], 0, 0, 0
d = date(2026, 1, 1)
while d < date(2029, 1, 1):
    now = at(d)
    if render(SEND_WINDOW, House(now)) != (not ws.window_open(now)):
        send_off.append(str(d))
    if render(ASK_WHEN, House(now), {"trigger": {"id": "evening"}}):
        ask_ev += 1
        if not ws.window_open(now):
            ask_off.append(str(d))
    if render(ASK_WHEN, House(now), {"trigger": {"id": "morning"}}):
        ask_am += 1
        if d.day not in (26, 27, 28):
            ask_off.append("am:" + str(d))
    if render(ASK_WHEN, House(now), {"trigger": {"id": "final"}}):
        ask_fin += 1
        if d.day != 28:
            ask_off.append("fin:" + str(d))
    d += timedelta(days=1)
check("send script window == water_submit.window_open", send_off, [])
check("monthly ask only fires inside 25..28", ask_off, [])
check("evening asks 4 times/month", ask_ev, 4 * 36)
check("morning asks 3 times/month", ask_am, 3 * 36)
check("final asks once/month", ask_fin, 36)

print("button handler (decimals, commas, bounds, save_manual)")


def edit(typed, act="WATER_EDIT_2961"):
    h = House(nov26)
    v = {"act": act, "typed": typed.strip().replace(",", ".")}
    v["max_value"] = render(EDIT["max_value"], h, v)
    return render(EDIT["valid"], h, v)


for typed, want in [("2875", True), ("2875.42", True), ("2875,4", True), ("2961", True),
                    ("2961.1", False), ("0", False), ("-5", False), ("2875.1234", False),
                    ("abc", False), ("", False)]:
    check("typed %r -> %s" % (typed, "accepted" if want else "refused"), edit(typed), want)
check("camera submit sets save_manual=False", SUBMIT_DATA["save_manual"], False)
check("button handler has WATER_SNOOZE_2H",
      HANDLER["action"][1]["choose"][3]["conditions"], "{{ act == 'WATER_SNOOZE_2H' }}")

print("meter_readings_status aggregator")
for f in ("water_state.json", "elec_state.json", "gas_state.json"):
    (TMP / f).unlink(missing_ok=True)

check("2026-10-31 -> electricity only",
      mrs.build_status(at(date(2026, 10, 31)))["pending"], ["electricity"])
s_dec1 = mrs.build_status(at(date(2026, 12, 1)))
check("2026-12-01 -> electricity + gas", s_dec1["pending"], ["electricity", "gas"])
s_dec3 = mrs.build_status(at(date(2026, 12, 3)))
check("2026-12-03 -> electricity urgent, days_left 0",
      (s_dec3["electricity"]["urgent"], s_dec3["electricity"]["days_left"]), (True, 0))
s_dec5 = mrs.build_status(at(date(2026, 12, 5)))
check("2026-12-05 -> gas only, urgent",
      (s_dec5["pending"], s_dec5["gas"]["urgent"]), (["gas"], True))
s_dec28 = mrs.build_status(at(date(2026, 12, 28)))
check("2026-12-28 -> water only, urgent, days_left 0",
      (s_dec28["pending"], s_dec28["water"]["urgent"], s_dec28["water"]["days_left"]),
      (["water"], True, 0))
run_ws("record", "2890.5", "OK", now=at(date(2026, 12, 28)))
s_dec28_done = mrs.build_status(at(date(2026, 12, 28)))
check("after water submit -> pending empty",
      (s_dec28_done["pending"], s_dec28_done["pending_count"]), ([], 0))

print("\n%s" % ("FAILED: " + ", ".join(FAILED) if FAILED else "all checks passed"))
sys.exit(1 if FAILED else 0)
