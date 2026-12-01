#!/usr/bin/env python3
"""config/gas/gas_submit.py and packages/gas_submit.yaml, checked offline.

    python HomeAssistant/tools/test_gas_submit.py

MeterCam is a local HTTP server on a free port that answers
/last_accepted.jpg the way the real one does (the frame, plus X-Value and
X-At-Epoch). Nothing leaves the machine.
"""
import http.server
import importlib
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
sys.path.insert(0, str(CONFIG / "gas"))
TMP = Path(tempfile.mkdtemp())
os.environ["GAS_SECRETS"] = str(TMP / "secrets.yaml")
os.environ["GAS_WWW"] = str(TMP / "www")
os.environ["GAS_STATE"] = str(TMP / ".state.json")
os.environ.pop("METERCAM_URL", None)
import gas_submit as gs  # noqa: E402

PKG = load_package(CONFIG / "packages" / "gas_submit.yaml")
ASK = find(PKG["automation"], "id", "gas_submit_monthly")
ASK_WHEN = ASK["condition"][0]["value_template"]
HANDLER = find(PKG["automation"], "id", "gas_submit_button")

FAILED = []


def check(label, got, want):
    ok = got == want
    if not ok:
        FAILED.append(label)
    print("  %-4s %-62s %r%s" % ("ok" if ok else "FAIL", label, got,
                                 "" if ok else "  want %r" % (want,)))


def run(*argv, now=None):
    buf = io.StringIO()
    with redirect_stdout(buf):
        gs.main(list(argv), now=now)
    return json.loads(buf.getvalue())


print("where MeterCam is")
check("no metercam_url anywhere: a clear failure, no guessed address",
      run("prepare"), {"ok": False, "error": "metercam_url is not set in secrets.yaml"})
(TMP / "secrets.yaml").write_text('gasbot_token: "x"\nmetercam_url: "http://192.0.2.8:8770/"\n',
                                  encoding="utf-8")
check("from secrets.yaml, trailing slash dropped", gs.config(),
      {"metercam": "http://192.0.2.8:8770", "metercam_token": None})
os.environ["METERCAM_URL"] = "http://192.0.2.9:8770"
check("METERCAM_URL wins over secrets.yaml", gs.config(),
      {"metercam": "http://192.0.2.9:8770", "metercam_token": None})
os.environ.pop("METERCAM_URL")

print("the month a reading is for")
for day, want in [(datetime(2026, 11, 1), "2026-10"), (datetime(2026, 11, 5), "2026-10"),
                  (datetime(2027, 1, 3), "2026-12")]:
    check("%s -> %s" % (day.date(), want), gs.period(day), want)


class FakeMeterCam(http.server.BaseHTTPRequestHandler):
    value = "2290.47"
    at = time.time() - 600
    token = None  # set: answer 401 without it, as MeterCam with auth on

    def do_GET(self):
        if FakeMeterCam.token and self.headers.get("X-Auth-Token") != FakeMeterCam.token:
            self.send_response(401)
            self.end_headers()
            return
        if not self.path.startswith("/last_accepted.jpg"):
            self.send_response(404)
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("X-Value", FakeMeterCam.value)
        self.send_header("X-At-Epoch", str(FakeMeterCam.at))
        self.end_headers()
        self.wfile.write(b"\xff\xd8 fake jpeg \xff\xd9")

    def log_message(self, *a):
        pass


server = http.server.HTTPServer(("127.0.0.1", 0), FakeMeterCam)
threading.Thread(target=server.serve_forever, daemon=True).start()
(TMP / "secrets.yaml").write_text('metercam_url: "http://127.0.0.1:%d"\n' % server.server_port,
                                  encoding="utf-8")
importlib.reload(gs)

print("prepare, against a fake MeterCam")
nov2 = datetime(2026, 11, 2, 21, 0, tzinfo=KYIV)
p = run("prepare", now=nov2)
check("ok", p["ok"], True)
check("the camera's value, and rounded down", (p["value_raw"], p["value_floor"]), (2290.47, 2290))
check("ten minutes old is not stale", p["camera_stale"], False)
check("the photo is saved under www, with a random name",
      p["image"].startswith("/local/gas_meter/") and len(list((TMP / "www").glob("*.jpg"))) == 1,
      True)
check("photo metadata saved into .state.json",
      gs.load_state().get("photo", {}).get("2026-10", {}).get("value_floor"),
      2290)
FakeMeterCam.at = time.time() - 7 * 3600
check("seven hours old is stale", run("prepare", now=nov2)["camera_stale"], True)

print("MeterCam with auth on")
FakeMeterCam.token = "s3cret"
p = run("prepare", now=nov2)
check("no metercam_token: no value, and the reason says why",
      (p["ok"], p["value_floor"], "401" in p.get("camera_error", "")), (True, None, True))
(TMP / "secrets.yaml").write_text('metercam_url: "http://127.0.0.1:%d"\nmetercam_token: "s3cret"\n'
                                  % server.server_port, encoding="utf-8")
check("metercam_token is read", gs.config()["metercam_token"], "s3cret")
check("with metercam_token: the photo and its value", run("prepare", now=nov2)["value_raw"], 2290.47)
FakeMeterCam.token = None
check("a token MeterCam does not ask for is harmless", run("prepare", now=nov2)["value_raw"], 2290.47)
server.shutdown()
server.server_close()
p = run("prepare", now=nov2)
check("MeterCam down: ok, but no value and a reason",
      (p["ok"], p["value_floor"], "camera_error" in p), (True, None, True))

print("the state file (cache, error, record)")
check("nothing sent yet", run("prepare", now=nov2)["already_submitted"], False)
check("cache previous", run("cache", "2262", now=nov2),
      {"ok": True, "period": "2026-10", "prev": {"value": 2262}})
check("error stored", run("error", "Bot%20down", now=nov2),
      {"ok": True, "period": "2026-10", "error": "Bot down"})
r = run("record", "2290", "%D0%9F%D1%80%D0%B8%D0%B9%D0%BD%D1%8F%D1%82%D0%BE", now=nov2)
check("record", (r["ok"], r["value"]), (True, 2290))
p = run("prepare", now=nov2)
check("now this month counts as sent, cached_prev kept, reply saved, error cleared",
      (p["already_submitted"], p["submitted_value"], p["cached_prev"], p["last_reply"], p["last_error"]),
      (True, 2290, {"value": 2262}, "Прийнято", None))
check("record refuses a non-number", run("record", "abc", now=nov2)["ok"], False)

print("gas_submit.yaml schedule and notification")
ask_ev, ask_am, ask_fin = 0, 0, 0
d = date(2026, 1, 1)
while d < date(2027, 1, 1):
    dt = datetime(d.year, d.month, d.day, 21, 0, tzinfo=KYIV)
    if render(ASK_WHEN, House(dt), {"trigger": {"id": "evening"}}):
        ask_ev += 1
    if render(ASK_WHEN, House(dt), {"trigger": {"id": "morning"}}):
        ask_am += 1
    if render(ASK_WHEN, House(dt), {"trigger": {"id": "final"}}):
        ask_fin += 1
    d += timedelta(days=1)
check("evening asks 5 times/month (1..5)", ask_ev, 5 * 12)
check("morning asks 4 times/month (2..5)", ask_am, 4 * 12)
check("final asks once/month (5)", ask_fin, 12)
ask_notify = next(s for s in PKG["script"]["gas_submit_ask"]["sequence"]
                  if s.get("service") == "notify.meter_readings")
ndata = ask_notify["data"]["data"]
check("persistent, high priority, ttl 0",
      (ndata["persistent"], ndata["ttl"], ndata["priority"]), (True, 0, "high"))
check("button handler has GAS_SNOOZE_2H",
      HANDLER["action"][1]["choose"][3]["conditions"], "{{ act == 'GAS_SNOOZE_2H' }}")

print("\n%s" % ("FAILED: " + ", ".join(FAILED) if FAILED else "all checks passed"))
sys.exit(1 if FAILED else 0)
