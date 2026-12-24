#!/usr/bin/env python3
"""The monthly electricity reading's local half and its YAML, checked offline.

    python HomeAssistant/tools/test_electricity_submit.py

config/electricity/electricity_submit.py decides the window and the month a
reading is for; packages/electricity_submit.yaml repeats the window in the
send script and asks on some of its days across staggered time slots. This
renders the YAML's templates for every day of three years and checks they
agree with the script, then checks the button handler and state file.
"""
import io
import json
import os
import sys
import tempfile
from contextlib import redirect_stdout
from datetime import date, datetime, timedelta
from pathlib import Path

from ha_automation_sim import KYIV, House, find, load_package, render

HERE = Path(__file__).resolve().parent
CONFIG = HERE.parent / "config"
sys.path.insert(0, str(CONFIG / "electricity"))
STATE = Path(tempfile.mkdtemp()) / ".state.json"
os.environ["ELECTRICITY_STATE"] = str(STATE)
import electricity_submit as es  # noqa: E402

PKG = load_package(CONFIG / "packages" / "electricity_submit.yaml")
SEND_WINDOW = PKG["script"]["electricity_submit_send"]["sequence"][0]["if"][0]["value_template"]
ASK = find(PKG["automation"], "id", "electricity_submit_monthly")
ASK_WHEN = ASK["condition"][0]["value_template"]
HANDLER = find(PKG["automation"], "id", "electricity_submit_button")
EDIT = HANDLER["action"][1]["choose"][2]["sequence"][0]["variables"]
SUBMIT = HANDLER["action"][1]["choose"][1]["sequence"][0]["data"]

FAILED = []


def check(label, got, want):
    ok = got == want
    if not ok:
        FAILED.append(label)
    print("  %-4s %-64s %r%s" % ("ok" if ok else "FAIL", label, got,
                                 "" if ok else "  want %r" % (want,)))


def at(d, hh=21):
    return datetime(d.year, d.month, d.day, hh, 0, tzinfo=KYIV)


def tpl(template, now, **variables):
    return render(template, House(now), variables)


print("window and period, by the script")
for d, open_, per, dleft, urg in [
        (date(2026, 10, 29), False, "2026-10", None, False),
        (date(2026, 10, 30), True, "2026-10", 4, False),
        (date(2026, 10, 31), True, "2026-10", 3, False),
        (date(2026, 11, 1), True, "2026-10", 2, False),
        (date(2026, 11, 3), True, "2026-10", 0, True),
        (date(2026, 11, 4), False, "2026-11", None, False),
        (date(2026, 4, 28), False, "2026-04", None, False),
        (date(2026, 4, 29), True, "2026-04", 4, False),
        (date(2027, 2, 26), False, "2027-02", None, False),
        (date(2027, 2, 27), True, "2027-02", 4, False),
        (date(2028, 2, 28), True, "2028-02", 4, False),
        (date(2028, 2, 29), True, "2028-02", 3, False),
        (date(2026, 12, 31), True, "2026-12", 3, False),
        (date(2027, 1, 2), True, "2026-12", 1, False)]:
    check("%s: open %s, for %s" % (d, open_, per),
          (es.window_open(at(d)), es.period(at(d)), es.days_left(at(d)), es.cmd_prepare(at(d))["urgent"]),
          (open_, per, dleft, urg))

print("the YAML agrees with the script, every day of 2026-2028")
send_off, ask_off, asks_ev, asks_am, asks_fin = [], [], 0, 0, 0
d = date(2026, 1, 1)
while d < date(2029, 1, 1):
    now = at(d)
    if tpl(SEND_WINDOW, now) != (not es.window_open(now)):
        send_off.append(str(d))
    if tpl(ASK_WHEN, now, trigger={"id": "evening"}):
        asks_ev += 1
        if not es.window_open(now):
            ask_off.append(str(d))
    if tpl(ASK_WHEN, now, trigger={"id": "morning"}):
        asks_am += 1
        if not es.window_open(now):
            ask_off.append("am:" + str(d))
    if tpl(ASK_WHEN, now, trigger={"id": "final"}):
        asks_fin += 1
        if d.day != 3:
            ask_off.append("fin:" + str(d))
    d += timedelta(days=1)
check("send script's window == electricity_submit.window_open", send_off, [])
check("the monthly ask only runs inside the window", ask_off, [])
check("evening asks 4 times a month (last day, 1st..3rd)", asks_ev, 4 * 36)
check("morning asks 3 times a month (1st..3rd)", asks_am, 3 * 36)
check("final asks once a month (3rd)", asks_fin, 36)

print("notification options and snooze")
ask_notify = next(s for s in PKG["script"]["electricity_submit_ask"]["sequence"]
                  if s.get("service") == "notify.meter_readings")
ndata = ask_notify["data"]["data"]
check("persistent, high priority, ttl 0",
      (ndata["persistent"], ndata["ttl"], ndata["priority"]), (True, 0, "high"))
check("deep-links to electricity popup",
      ndata["clickAction"], "/dashboard-home?meter_popup=electricity")
check("button handler has ELEC_SNOOZE_2H branch",
      HANDLER["action"][1]["choose"][3]["conditions"], "{{ act == 'ELEC_SNOOZE_2H' }}")

print("the button handler")
act = "ELEC_SUBMIT_38500_6450"
check("submit: day from the action id",
      render(SUBMIT["day"], House(at(date(2026, 11, 1))), {"act": act}), 38500)
check("submit: night from the action id",
      render(SUBMIT["night"], House(at(date(2026, 11, 1))), {"act": act}), 6450)


def edit(typed, act="ELEC_EDIT_38800_6750"):
    v = {"act": act, "typed": typed}
    h = House(at(date(2026, 11, 1)))
    v["bounds"] = render(EDIT["bounds"], h, v)
    v["parts"] = render(EDIT["parts"], h, v)
    return render(EDIT["valid"], h, v)


for typed, want in [("38500 6450", True), ("38500  6450", True), ("38800 6750", True),
                    ("38801 6450", False), ("38500 6751", False), ("38500", False),
                    ("38500,6450", False), ("38500.5 6450", False), ("abc def", False),
                    ("", False), ("38500 6450 1", False), ("-1 6450", False)]:
    check("typed %r -> %s" % (typed, "sent" if want else "refused"), edit(typed), want)
check("no bounds (registers had no value) refuses everything",
      edit("38500 6450", "ELEC_EDIT_0_0"), False)

print("the state file (submit, cache, error)")


def run(*argv, now):
    buf = io.StringIO()
    with redirect_stdout(buf):
        es.main(list(argv), now=now)
    return json.loads(buf.getvalue())


oct31, nov2, nov4 = at(date(2026, 10, 31)), at(date(2026, 11, 2)), at(date(2026, 11, 4))
check("nothing sent yet", run("prepare", now=oct31)["already_submitted"], False)
check("cache previous",
      run("cache", "38108", "6384", "30.09.2026", now=oct31),
      {"ok": True, "period": "2026-10", "prev": {"day": 38108, "night": 6384, "date": "30.09.2026"}})
check("prepare exposes cached_prev",
      run("prepare", now=oct31)["cached_prev"],
      {"day": 38108, "night": 6384, "date": "30.09.2026"})
check("error stored",
      run("error", "Bot%20timed%20out", now=oct31),
      {"ok": True, "period": "2026-10", "error": "Bot timed out"})
check("prepare exposes last_error", run("prepare", now=oct31)["last_error"], "Bot timed out")
check("record", run("record", "38500", "6450", now=oct31),
      {"ok": True, "period": "2026-10", "day": 38500, "night": 6450})
check("record with reply clears error and stores reply",
      run("record", "38500", "6450", "%D0%9F%D1%80%D0%B8%D0%B9%D0%BD%D1%8F%D1%82%D0%BE", now=oct31),
      {"ok": True, "period": "2026-10", "day": 38500, "night": 6450})
p = run("prepare", now=nov2)
check("on the 2nd, October counts as sent, reply saved, error cleared",
      (p["already_submitted"], p["submitted"], p["last_reply"], p["last_error"]),
      (True, {"day": 38500, "night": 6450}, "Прийнято", None))
check("on the 4th, November is a new month", run("prepare", now=nov4)["already_submitted"],
      False)
check("record refuses non-numbers", run("record", "38500", "x", now=oct31)["ok"], False)
check("record needs both values", run("record", "38500", now=oct31)["ok"], False)

print("\n%s" % ("FAILED: " + ", ".join(FAILED) if FAILED else "all checks passed"))
sys.exit(1 if FAILED else 0)
