"""Render and shape-check automations.yaml and the IR bridge package.

    python HomeAssistant/tools/check_automations.py

`ha core check` proves this YAML parses. It says nothing about whether an
alert survives a restart, whether two automations fight, or whether a
template picks the right branch -- and every one of those was wrong once
(2026-09-30 review). This pins the fixes:

  * the inverter tariff is set on every start, from the clock
  * the grid alert ignores reconnects and blips, and "restored" only follows it
  * battery-low ignores a reconnect and recovers with hysteresis
  * the leak alarm restarts after a restart and keeps one notification
  * the two kitchen helpers cannot both drive the relay
  * the IR phone charges below 21% on every path, and is re-checked
  * irbridge_send_candidate honours idx 0
  * the weekly MeterBots session check says why whenever it fails
  * the meter-reading sends refuse a second reading in a month, and the
    two monthly asks never start at the same minute
  * the gas camera alert fires after 6 h without an accepted reading
  * every A/C call reports a failure; the meter's tariff switch is verified
  * the gas and cold-water readings take the higher of camera and hand, and
    the water camera alert stays quiet until the camera exists

Same approach as check_dtek_templates.py: just enough of HA's template
environment to render these templates, not an HA emulator.
"""
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

import jinja2
import yaml

KYIV = ZoneInfo("Europe/Kyiv")
CONFIG = Path(__file__).resolve().parents[1] / "config"
FAILED = []


class HaLoader(yaml.SafeLoader):
    """SafeLoader that shrugs at !secret / !include instead of dying."""


HaLoader.add_multi_constructor("!", lambda loader, suffix, node: None)


def check(label, got, want):
    ok = got == want
    if not ok:
        FAILED.append(label)
    print("  %-4s %-58s %r%s" % ("ok" if ok else "FAIL", label, got,
                                 "" if ok else "  want %r" % (want,)))


def render(tpl, now=None, states=None, **context):
    env = jinja2.Environment(undefined=jinja2.StrictUndefined)
    states = states or {}
    env.globals.update(
        now=lambda: now,
        states=lambda e: str(states.get(e, "unknown")),
        is_state=lambda e, v: str(states.get(e, "unknown")) == v)
    env.filters["int"] = lambda v, d=0: int(float(v)) if str(v).replace(
        ".", "", 1).lstrip("-").isdigit() else d
    return env.from_string(tpl).render(**context).strip()


def by_alias(autos, fragment):
    hits = [a for a in autos if fragment in a["alias"]]
    assert len(hits) == 1, (fragment, [a["alias"] for a in hits])
    return hits[0]


def walk(node):
    """Every dict under a node, for structural searches."""
    if isinstance(node, dict):
        yield node
        for v in node.values():
            yield from walk(v)
    elif isinstance(node, list):
        for v in node:
            yield from walk(v)


autos = yaml.load((CONFIG / "automations.yaml").read_text(encoding="utf-8"), HaLoader)

print("\n0. automations.yaml")
check("ids are unique", len({a["id"] for a in autos}), len(autos))

# --- tariff ---------------------------------------------------------------
print("\n1. inverter tariff: set on start, from the clock")
tariff = by_alias(autos, "Auto Switch Day/Night")
check("has a homeassistant start trigger",
      any(t.get("trigger") == "homeassistant" and t.get("event") == "start"
          for t in tariff["triggers"]), True)
option = tariff["actions"][0]["data"]["option"]
for hour, want in ((0, "night"), (6, "night"), (7, "day"), (15, "day"),
                   (22, "day"), (23, "night")):
    check("%02d:05 -> %s" % (hour, want),
          render(option, now=datetime(2026, 9, 30, hour, 5, tzinfo=KYIV)), want)

# --- grid outage / restored --------------------------------------------------
print("\n2. grid outage: once per real outage")
outage = by_alias(autos, "Grid Outage")
trig = outage["triggers"][0]
check("state trigger on grid_down, not the 185-250 V quality check",
      (trig.get("trigger"), trig.get("entity_id")),
      ("state", "binary_sensor.grid_down"))
check("from off (a reconnect is not an outage)", trig.get("from"), "off")
check("to on (on = no mains)", trig.get("to"), "on")
check("held 20 s (a blip is not an outage)", trig.get("for"), {"seconds": 20})
check("waits for the runtime figure first",
      "wait_template" in outage["actions"][0], True)

restored = by_alias(autos, "Power Restored")
cond = restored["conditions"][0]["value_template"]
t0 = datetime(2026, 9, 30, 12, 0, tzinfo=KYIV)
for secs, want in ((5, "False"), (19, "False"), (20, "True"), (3600, "True")):
    trigger = {"from_state": {"last_changed": t0},
               "to_state": {"last_changed": t0 + timedelta(seconds=secs)}}
    check("restored after a %ds outage -> %s" % (secs, want),
          render(cond, trigger=trigger), want)
check("restored follows grid_down too",
      restored["triggers"][0]["entity_id"], ["binary_sensor.grid_down"])
grid_line = restored["actions"][0]["variables"]["grid_line"]
for on_batt, want in (("on", "Grid protection keeps the house on battery"),
                      ("off", "The inverter has switched to grid power.")):
    got = render(grid_line, states={"binary_sensor.house_on_battery": on_batt,
                                    "sensor.powmr_inverter_grid_voltage": "231.4"})
    check("restored, house_on_battery %s -> says %r" % (on_batt, want[:30]),
          want in got and "231 V" in got, True)

print("\n2b. grid out of range: only when protection moved the house")
low_v = by_alias(autos, "Grid Voltage Out of Range")
trig = low_v["triggers"][0]
check("trigger: quality check unsafe, at once (the hold is in the actions)",
      (trig.get("entity_id"), trig.get("from"), trig.get("to"), trig.get("for")),
      ("binary_sensor.powmr_inverter_grid_condition_safe", "off", "on", None))
check("conditions: protection on",
      [(c["entity_id"], c["state"]) for c in low_v["conditions"]],
      [("switch.powmr_inverter_auto_grid_protection", "on")])
acts = low_v["actions"]
check("reads the voltage at the trip, before the hold",
      list(acts[0]["variables"]) + [list(acts[1])],
      ["trip_volts", ["delay"]])
check("held 20 s, still unsafe after it",
      (acts[1]["delay"], acts[2].get("entity_id"), acts[2].get("state")),
      ({"seconds": 20}, "binary_sensor.powmr_inverter_grid_condition_safe", "on"))
check("grid still down 20 s on -> stops (Grid Outage has fired)",
      ("grid_down" in acts[3]["wait_template"], acts[3]["timeout"],
       acts[3]["continue_on_timeout"]),
      (True, "00:00:20", False))
title = acts[4]["variables"]["title"]
for trip, want in (("2", "⚠️ Grid Voltage Low"), ("180", "⚠️ Grid Voltage Low"),
                   ("252", "⚠️ Grid Voltage High"), ("250", "⚠️ Grid Voltage High"),
                   ("226", "⚠️ Grid Voltage Out of Range")):
    check("tripped at %s V -> %s" % (trip, want), render(title, trip_volts=trip), want)
message = acts[5]["data"]["message"]
check("message: trip voltage, then now",
      render(message, trip_volts="252", volts="248", battery_line="").startswith(
          "Mains went to 252 V, outside 185-250 V (248 V now)."), True)

normal = by_alias(autos, "Grid Voltage Normal")
cond = normal["conditions"][0]["value_template"]
spell = datetime(2026, 10, 31, 16, 0, tzinfo=KYIV)


def normal_fires(low_at, restored_at):
    attrs = {"automation.alert_grid_voltage_out_of_range": low_at,
             "automation.power_restored": restored_at}
    env = jinja2.Environment()
    env.globals["state_attr"] = lambda e, a: attrs.get(e)
    return env.from_string(cond).render(
        trigger={"from_state": {"last_changed": spell}}).strip()


check("alert fired this spell -> fires",
      normal_fires(spell + timedelta(seconds=20), None), "True")
check("alert fired in an earlier spell -> quiet",
      normal_fires(spell - timedelta(hours=1), None), "False")
check("alert never fired -> quiet", normal_fires(None, None), "False")
check("outage inside the spell, Power Restored spoke since -> quiet",
      normal_fires(spell + timedelta(seconds=20), spell + timedelta(minutes=3)), "False")
check("Power Restored older than the alert -> fires",
      normal_fires(spell + timedelta(seconds=20), spell - timedelta(hours=2)), "True")

# --- battery low -----------------------------------------------------------
print("\n3. battery low: crossings, not reconnects")
low = by_alias(autos, "Battery Low")
cond = low["conditions"][0]["value_template"]
for frm, want in (("30", "True"), ("unavailable", "False"), ("unknown", "False")):
    check("from %s -> %s" % (frm, want),
          render(cond, trigger={"from_state": {"state": frm}}), want)
recovered = by_alias(autos, "Battery Recovered")
check("recovers above 25, not at the alarm line",
      recovered["triggers"][0].get("above"), 25)

# --- water leak ------------------------------------------------------------
print("\n4. water leak: survives a restart, one notification")
leak = by_alias(autos, "Water Leak Detected")
kinds = sorted(t.get("trigger") for t in leak["triggers"])
check("wet edge + start + watchdog", kinds, ["homeassistant", "state", "time_pattern"])
check("all gated on the sensor being wet",
      leak["conditions"], [{"condition": "state",
                            "entity_id": "binary_sensor.0xa4c13898ee89fea1_water_leak",
                            "state": "on"}])
check("a running loop swallows the watchdog quietly",
      leak.get("max_exceeded"), "silent")
ids = {d.get("data", {}).get("notification_id") for d in walk(leak["actions"])
       if d.get("action") == "persistent_notification.create"}
check("one persistent notification, replaced not stacked", ids, {"water_leak"})
text = " ".join(str(d.get("data", {}).get("message", "")) for d in walk(leak["actions"]))
check("text matches the 1-minute loop", "every\n            minute" in text
      or "every minute" in text.replace("\n", " ").replace("  ", " "), True)
resolved = by_alias(autos, "Water Leak Resolved")
check("resolved dismisses it",
      any(d.get("action") == "persistent_notification.dismiss"
          for d in walk(resolved["actions"])), True)
offline = by_alias(autos, "Leak Sensor Offline")
check("offline alert after 10 min unavailable",
      (offline["triggers"][0]["to"], offline["triggers"][0]["for"]),
      ("unavailable", {"minutes": 10}))

# --- kitchen ---------------------------------------------------------------
print("\n5. kitchen: force-on alone, the block mode is gone")
force = by_alias(autos, "Force Light On")
check("force-on turns the kitchen light on, ungated",
      [(d.get("action"), d.get("condition")) for d in force["actions"]],
      [("light.turn_on", None)])
check("nothing references the removed block helper",
      any("kitchen_light_block" in p.read_text(encoding="utf-8")
          for p in [CONFIG / "automations.yaml", *(CONFIG / "packages").glob("*.yaml")]), False)

# --- IR blaster charging ---------------------------------------------------
print("\n6. IR blaster: charges below 21% on every path")
charge = by_alias(autos, "IR Blaster: Battery Safe Charge")
belows = sorted({d["below"] for d in walk(charge) if "below" in d})
check("one low threshold everywhere", belows, [21])
check("re-checked on start and hourly",
      sorted(t.get("trigger") for t in charge["triggers"] if t.get("id") == "recheck"),
      ["homeassistant", "time_pattern"])

# --- idx 0 -----------------------------------------------------------------
print("\n7. irbridge_send_candidate: idx 0 is a real index")
pkg = yaml.load((CONFIG / "packages" / "irbridge_package.yaml").read_text(encoding="utf-8"),
                HaLoader)
tpl = pkg["script"]["irbridge_send_candidate"]["sequence"][0]["data"]["idx"]
held = {"input_number.irbridge_candidate": "47.0"}
check("idx 0 is sent as 0", render(tpl, states=held, idx=0), "0")
check("idx 12 is sent as 12", render(tpl, states=held, idx=12), "12")
check("no idx -> the input_number", render(tpl, states=held), "47")
check("empty idx -> the input_number", render(tpl, states=held, idx=""), "47")

# --- MeterBots session -------------------------------------------------------
print("\n8. MeterBots session: weekly, and every failure says why")
pkg = yaml.load((CONFIG / "packages" / "meterbots_session.yaml").read_text(encoding="utf-8"),
                HaLoader)
auto = pkg["automation"][0]
check("Mondays at 12:00",
      (auto["trigger"][0]["at"], auto["condition"][0]["weekday"]), ("12:00:00", "mon"))
call, var_step, notify_step = auto["action"]
check("a MeterBots that is down does not stop the run", call.get("continue_on_error"), True)
ok_tpl, why_tpl = var_step["variables"]["ok"], var_step["variables"]["why"]
cases = [
    ("logged in", {"status": 200, "content": {"ok": True, "authorized": True}}, "True", ""),
    ("logged out", {"status": 200, "content": {"ok": False,
                                               "error": "Telegram session is not logged in"}},
     "False", "Telegram session is not logged in"),
    ("wrong token", {"status": 401, "content": {"error": "unauthorised"}}, "False", "unauthorised"),
    ("not JSON", {"status": 502, "content": "Bad Gateway"}, "False", "MeterBots answered 502"),
]
for label, sess, want_ok, want_why in cases:
    check("%s -> ok %s" % (label, want_ok), render(ok_tpl, sess=sess), want_ok)
    check("%s -> why" % label, render(why_tpl, sess=sess, ok=want_ok == "True"), want_why)
check("no answer at all -> not ok", render(ok_tpl), "False")
check("no answer at all -> why",
      render(why_tpl, ok=False), "MeterBots did not answer, or refused (see the HA log)")
check("only a failure notifies", notify_step["if"][0]["value_template"], "{{ not ok }}")

# --- meter-reading sends ------------------------------------------------------
print("\n9. meter-reading sends: never twice a month, and never both at once")
for kind, pkgfile, script, sub, want_msg in (
        ("electricity", "electricity_submit.yaml", "electricity_submit_send",
         {"ok": True, "already_submitted": True, "submitted": {"day": 38500, "night": 6450}},
         "This month's reading already went in (day 38500, night 6450 kWh)."),
        ("gas", "gas_submit.yaml", "gas_submit_send",
         {"ok": True, "already_submitted": True, "submitted_value": 2262},
         "This month's reading already went in (2262 m³)."),
        ("water", "water_submit.yaml", "water_submit_send",
         {"ok": True, "already_submitted": True, "submitted_value": 2875},
         "This month's reading already went in (2875 m³).")):
    pkg = yaml.load((CONFIG / "packages" / pkgfile).read_text(encoding="utf-8"), HaLoader)
    seq = pkg["script"][script]["sequence"]
    prep = next(i for i, st in enumerate(seq) if st.get("service") == "shell_command.%s_submit_prepare" % kind)
    send = next(i for i, st in enumerate(seq) if str(st.get("service", "")).endswith(("_bot_submit", "_web_submit")))
    check(kind + ": the state is read before anything is sent", prep < send, True)
    guard = seq[prep + 2]["if"][0]["value_template"]
    stop = seq[prep + 2]["then"]
    g = lambda p, **kw: render(guard, p=p, **kw)  # noqa: E731
    check(kind + ": already sent -> stop", g(sub), "True")
    check(kind + ": already sent, force -> send", g(sub, force=True), "False")
    check(kind + ": not sent yet -> send", g({"ok": True, "already_submitted": False}), "False")
    check(kind + ": prepare failed -> send anyway", g({"ok": False}), "False")
    check(kind + ": empty prepare output -> send anyway", g({}), "False")
    msg = render(stop[0]["data"]["message"], p=sub).split(" To send")[0]
    check(kind + ": the stop says what went in", " ".join(msg.split()), want_msg)
    check(kind + ": and stops", stop[-1], {"stop": "already submitted this month"})
    check(kind + ": `force` is a field", "force" in pkg["script"][script]["fields"], True)

asks = {}
for kind, pkgfile, aid in (("gas", "gas_submit.yaml", "gas_submit_monthly"),
                           ("electricity", "electricity_submit.yaml", "electricity_submit_monthly"),
                           ("water", "water_submit.yaml", "water_submit_monthly")):
    pkg = yaml.load((CONFIG / "packages" / pkgfile).read_text(encoding="utf-8"), HaLoader)
    auto = next(a for a in pkg["automation"] if a["id"] == aid)
    asks[kind] = sorted(t["at"] for t in auto["trigger"] if t.get("platform") == "time")
check("gas / electricity / water are staggered 10 minutes apart",
      (asks["gas"], asks["electricity"], asks["water"]),
      (["10:00:00", "18:00:00", "21:00:00"],
       ["10:10:00", "18:10:00", "21:10:00"],
       ["10:20:00", "18:20:00", "21:20:00"]))
all_ask_times = asks["gas"] + asks["electricity"] + asks["water"]
check("no two monthly asks share the same trigger time",
      len(all_ask_times), len(set(all_ask_times)))
# --- gas camera watch ---------------------------------------------------------
print("\n10. gas camera: an alert when nothing has been accepted for hours")
pkg = yaml.load((CONFIG / "packages" / "metercam_watch.yaml").read_text(encoding="utf-8"), HaLoader)
sens = pkg["rest"][0]["sensor"][0]
v = lambda j: render(sens["value_template"], value_json=j)  # noqa: E731
check("an hour-old accept: 60 min", v({"last_accepted_s_ago": {"gas": 3600}}), "60")
check("rounds to whole minutes", v({"last_accepted_s_ago": {"gas": 89}}), "1")
check("no accept yet (key absent): none", v({"last_accepted_s_ago": {}}), "None")
check("an older MeterCam without the field: none", v({"status": "ok"}), "None")
check("polled every 10 minutes", pkg["rest"][0]["scan_interval"], 600)
auto = pkg["automation"][0]
trig = {t["id"]: t for t in auto["trigger"]}
check("stale: above 6 h (360 min)", (trig["stale"]["platform"], trig["stale"]["above"]), ("numeric_state", 360))
check("stale_24h: above 24 h (1440 min)", (trig["stale_24h"]["platform"], trig["stale_24h"]["above"]), ("numeric_state", 1440))
check("down: MeterCam unanswered for an hour", (trig["down"]["to"], trig["down"]["for"]), ("unavailable", "01:00:00"))
notify = auto["action"][1]
msg = notify["data"]["message"]
check("notifies the household", notify["service"], "notify.household")
hours = render(auto["action"][0]["variables"]["hours"], states={"sensor.gas_camera_last_accepted": "397"})
check("hours from the sensor", hours, "6.6")
refusal_var = render(auto["action"][0]["variables"]["refusal"], states={"sensor.gas_camera_last_refusal": "rate: +300"})
check("refusal from the sensor", refusal_var, "rate: +300")
m = render(msg, trigger={"id": "stale"}, hours=hours, refusal="")
check("stale message names the hours", "No accepted gas reading for 6.6 h." in " ".join(m.split()), True)
check("stale message omits refusal when empty", "Last refusal:" in m, False)
m_ref = render(msg, trigger={"id": "stale_24h"}, hours="24.0", refusal="rate: +300")
check("stale_24h includes last refusal", "Last refusal: rate: +300." in " ".join(m_ref.split()), True)
m = render(msg, trigger={"id": "down"}, hours="0", refusal="")
check("down message says MeterCam is silent", m.startswith("MeterCam has not answered for an hour"), True)
ref_sens = next(s for s in pkg["rest"][0]["sensor"] if s["unique_id"] == "metercam_gas_last_refusal")
vr = lambda j: render(ref_sens["value_template"], value_json=j)  # noqa: E731
check("refusal sensor extracts gas reason", vr({"last_refusal": {"gas": "rate: +300"}}), "rate: +300")
check("refusal sensor absent -> None", vr({"status": "ok"}), "None")

# --- no silent failures ---------------------------------------------------------
print("\n11. A/C commands and the meter's tariff switch: a failure is reported")
pkg = yaml.load((CONFIG / "packages" / "irbridge_ac.yaml").read_text(encoding="utf-8"), HaLoader)
seqs = [(a["id"], a["action"]) for a in pkg["automation"]]
seqs += [(k, v["sequence"]) for k, v in pkg["script"].items() if k != "irbridge_ac_command_failed"]
calls = 0
for name, seq in seqs:
    for i, step in enumerate(seq):
        if not str(step.get("service", "")).startswith("rest_command.irbridge_ac"):
            continue
        calls += 1
        nxt = seq[i + 1] if i + 1 < len(seq) else {}
        guarded = (step.get("response_variable") == "resp" and step.get("continue_on_error") is True
                   and "if" in nxt and nxt["then"][0]["service"] == "script.irbridge_ac_command_failed")
        check(name + ": its A/C call is checked", guarded, True)
check("every A/C call in the package is covered (7)", calls, 7)
step = next(a for a in pkg["automation"] if a["id"] == "irbridge_ac_temperature")["action"][1]
cond, why = step["if"][0]["value_template"], step["then"][0]["data"]["why"]
check("200: no report", render(cond, resp={"status": 200, "content": {}}), "False")
check("no answer: reported", render(cond), "True")
check("400: reported", render(cond, resp={"status": 400, "content": {"error": "unknown fan 'x'"}}), "True")
check("why, no answer", render(why), "no answer from the IR phone")
check("why, a refusal with its reason",
      " ".join(render(why, resp={"status": 400, "content": {"error": "unknown fan 'x'"}}).split()),
      "IR phone answered 400: unknown fan 'x'")
check("why, an error page", " ".join(render(why, resp={"status": 502, "content": "Bad Gateway"}).split()),
      "IR phone answered 502")
rep = pkg["script"]["irbridge_ac_command_failed"]
check("one tag, so a burst replaces one notification",
      rep["sequence"][0]["data"]["data"]["tag"], "irbridge-ac-failed")
msg = render(rep["sequence"][0]["data"]["message"], what="Temperature 24 °C", why="no answer from the IR phone")
check("the report says what and why", " ".join(msg.split()).startswith(
      "Temperature 24 °C did not reach the A/C: no answer from the IR phone."), True)

em = yaml.load((CONFIG / "packages" / "electricity_meter.yaml").read_text(encoding="utf-8"), HaLoader)
acts = next(a for a in em["automation"] if a["id"] == "electricity_meter_tariff_switch")["actions"]
retry, final = acts[2], acts[3]
landed = {"select.electricity_meter_tariff": "night", "select.electricity_meter_register": "night"}
half = {"select.electricity_meter_tariff": "night", "select.electricity_meter_register": "day"}
check("both selects on the zone: no retry", render(retry["if"][0]["value_template"], states=landed, zone="night"), "False")
check("one select behind: retry", render(retry["if"][0]["value_template"], states=half, zone="night"), "True")
check("the retry waits 30 s, then switches again",
      (retry["then"][0], retry["then"][1]["action"]), ({"delay": "00:00:30"}, "select.select_option"))
check("still behind after the retry: notify", (render(final["if"][0]["value_template"], states=half, zone="night"),
      final["then"][0]["action"]), ("True", "notify.household"))

# --- meter readings ----------------------------------------------------------------
print("\n12. meter readings: the higher of camera and hand, none when neither")


def template_sensor(package, unique_id):
    pkg = yaml.load((CONFIG / "packages" / package).read_text(encoding="utf-8"), HaLoader)
    return next(s for block in pkg["template"] for s in block.get("sensor", [])
                if s.get("unique_id") == unique_id), pkg


for package, uid, manual, camera, name in (
        ("gas_meter.yaml", "gas_meter_reading", "input_number.gas_meter_manual_reading",
         "input_number.gas_meter_camera_reading", "gas"),
        ("water_meter.yaml", "water_meter_cold_reading", "input_number.water_meter_cold_manual_reading",
         "input_number.water_meter_cold_camera_reading", "water")):
    sens, pkg = template_sensor(package, uid)
    st = lambda m, c: render(sens["state"], states={manual: m, camera: c})  # noqa: E731
    av = lambda m, c: render(sens["availability"], states={manual: m, camera: c})  # noqa: E731
    check(name + ": hand only", (st("233.18", "0.0"), av("233.18", "0.0")), ("233.18", "True"))
    check(name + ": camera only", (st("0.0", "233.19"), av("0.0", "233.19")), ("233.19", "True"))
    check(name + ": camera ahead of the hand", st("233.18", "240.5"), "240.5")
    check(name + ": hand ahead of the camera", st("241.0", "240.5"), "241.0")
    check(name + ": neither yet (both at min 0): none, unavailable",
          (st("0.0", "0.0"), av("0.0", "0.0")), ("None", "False"))
    check(name + ": helpers not loaded yet: none, unavailable",
          (st("unknown", "unavailable"), av("unknown", "unavailable")), ("None", "False"))
    check(name + ": three decimals kept", st("233.1874", "0.0"), "233.187")
    check(name + ": Energy-dashboard shape",
          (sens["state_class"], sens["unit_of_measurement"], sens["device_class"]),
          ("total_increasing", "m³", name))
    helpers = pkg["input_number"]
    for helper in (manual, camera):
        h = helpers[helper.split(".", 1)[1]]
        check(helper + ": min 0, no initial", (h["min"], "initial" in h), (0, False))
check("water keeps its statistics id",
      template_sensor("water_meter.yaml", "water_meter_cold_reading")[0]["name"], "Cold water meter reading")

print("\n13. water camera: an alert after 6 h without an accepted reading, and only then")
pkg = yaml.load((CONFIG / "packages" / "metercam_watch.yaml").read_text(encoding="utf-8"), HaLoader)
check("one /health poll serves both cameras", len(pkg["rest"]), 1)
sensors = {s["unique_id"]: s for s in pkg["rest"][0]["sensor"]}
check("gas sensor still first (section 10 reads [0])",
      pkg["rest"][0]["sensor"][0]["unique_id"], "metercam_gas_last_accepted")
ws = sensors["metercam_water_last_accepted"]
v = lambda j: render(ws["value_template"], value_json=j)  # noqa: E731
check("water reads its own age", v({"last_accepted_s_ago": {"gas": 60, "water": 7200}}), "120")
check("before install (no water key): none", v({"last_accepted_s_ago": {"gas": 60}}), "None")
check("an older MeterCam without the field: none", v({"status": "ok"}), "None")
wref = sensors["metercam_water_last_refusal"]
vw = lambda j: render(wref["value_template"], value_json=j)  # noqa: E731
check("water refusal sensor extracts water reason",
      vw({"last_refusal": {"water": "tta: drum 3 unstable"}}), "tta: drum 3 unstable")
check("water refusal sensor absent -> None", vw({"status": "ok"}), "None")
autos = {a["id"]: a for a in pkg["automation"]}
check("gas alert still first (section 10 reads [0])", pkg["automation"][0]["id"], "metercam_gas_stale")
wa = autos["metercam_water_stale"]
check("stale + stale_24h only: MeterCam being down is the gas alert's to say",
      sorted((t["id"], t["platform"], t["entity_id"], t["above"]) for t in wa["trigger"]),
      [("stale", "numeric_state", "sensor.water_camera_last_accepted", 360),
       ("stale_24h", "numeric_state", "sensor.water_camera_last_accepted", 1440)])
notify = wa["action"][1]
check("notifies the household", notify["service"], "notify.household")
check("its own tag, so it never replaces the gas alert",
      (notify["data"]["data"]["tag"], notify["data"]["data"]["tag"] != autos["metercam_gas_stale"]["action"][1]["data"]["data"]["tag"]),
      ("metercam-water-stale", True))
hours = render(wa["action"][0]["variables"]["hours"], states={"sensor.water_camera_last_accepted": "397"})
check("hours from the water sensor", hours, "6.6")
w_refusal = render(wa["action"][0]["variables"]["refusal"], states={"sensor.water_camera_last_refusal": "tta: drum 3 unstable"})
check("water refusal from sensor", w_refusal, "tta: drum 3 unstable")
wm_empty = render(notify["data"]["message"], hours=hours, refusal="")
check("the message names water and the hours",
      "No accepted cold-water reading for 6.6 h." in " ".join(wm_empty.split()),
      True)
check("water message omits refusal when empty", "Last refusal:" in wm_empty, False)
wm_ref = render(notify["data"]["message"], hours="24.0", refusal="tta: drum 3 unstable")
check("water message includes last refusal",
      "Last refusal: tta: drum 3 unstable." in " ".join(wm_ref.split()), True)

print("\n14. P2S filament: a job's grams come off the slots it used, a new spool starts full")
pkg = yaml.load((CONFIG / "packages" / "bambu_printer.yaml").read_text(encoding="utf-8"), HaLoader)
pa = {a["id"]: a for a in pkg["automation"]}
check("ids are unique", len(pa), len(pkg["automation"]))
check("six helpers, all p2s_-prefixed",
      sorted(pkg["input_number"]), ["p2s_filament_a1", "p2s_filament_a2", "p2s_filament_a3",
                                    "p2s_filament_a4", "p2s_filament_ext", "p2s_spool_size"])
check("no initial: the counts survive a restart",
      [k for k, v in pkg["input_number"].items() if "initial" in v], [])
used_a = pa["p2s_filament_used"]
check("only a job that ended counts, never a restart",
      [(t["from"], t["to"]) for t in used_a["trigger"]],
      [(["running", "pause", "prepare"], ["finish", "failed"])])


class _Obj:
    def __init__(self, **kw):
        self.__dict__.update(kw)


def render_p2s(tpl, attrs, progress="0", **context):
    """HA's `states` is both callable and an attribute tree; enough of that here."""
    env = jinja2.Environment(undefined=jinja2.StrictUndefined)

    class States:
        sensor = _Obj(p2s_print_weight=_Obj(attributes=attrs) if attrs is not None else None)

        def __call__(self, e):
            return {"sensor.p2s_print_progress": progress}.get(e, "unknown")

    env.globals.update(states=States())
    return env.from_string(tpl).render(**context).strip()


import ast  # noqa: E402

LIVE = {"state_class": "measurement", "AMS 1 Tray 1": 11.7, "unit_of_measurement": "g",
        "device_class": "weight", "friendly_name": "P2S Print weight"}
uv = used_a["variables"]
done = lambda state: _Obj(to_state=_Obj(state=state))  # noqa: E731
share_f = render_p2s(uv["share"], LIVE, progress="23", trigger=done("finish"))
share_x = render_p2s(uv["share"], LIVE, progress="23", trigger=done("failed"))
check("finished: the whole job", share_f, "1")
check("failed at 23 %: 23 % of it", share_x, "0.23")
used = lambda attrs, share: ast.literal_eval(render_p2s(uv["used"], attrs, share=float(share)))  # noqa: E731
check("the live attributes: 11.7 g off A1", used(LIVE, share_f), {"a1": 11.7})
check("a failed job takes its share", used(LIVE, share_x), {"a1": 2.7})
check("two slots and the external spool",
      used({"AMS 1 Tray 1": 20, "AMS 1 Tray 3": "5.5", "External spool": 8, "friendly_name": "x"}, 1),
      {"a1": 20.0, "a3": 5.5, "ext": 8.0})
check("no sensor: nothing", used(None, 1), {})
branch = used_a["action"][0]
check("no top-level condition: a 0 g job still runs", "condition" in used_a, False)
check("no grams -> the alert branch", [render(branch["if"][0]["value_template"], used=u) for u in ({}, {"a1": 1.6})],
      ["True", "False"])
alert = branch["then"][0]
check("the alert goes to the household", alert["service"], "notify.household")
check("the alert names the job",
      " ".join(render(alert["data"]["message"], states={"sensor.p2s_task_name": "cubes_solid_PLA"}).split()),
      "cubes_solid_PLA reported no filament weight, so the spool count was not reduced. "
      "Tap the slot on the printer card and correct it.")
check("no job name: 'The last print'",
      render(alert["data"]["message"]).startswith("The last print"), True)
setv = branch["else"][0]["repeat"]["sequence"][0]
left = lambda have, took: render(setv["data"]["value"], states={"input_number.p2s_filament_a1": have},  # noqa: E731
                                 repeat={"item": "a1"}, used={"a1": took},
                                 counters=uv["counters"])
check("A1's counter", render(setv["target"]["entity_id"], counters=uv["counters"], repeat={"item": "a1"}),
      "input_number.p2s_filament_a1")
check("984 - 11.7", left("984", 11.7), "972.3")
check("never below zero", left("5", 11.7), "0")
loaded = pa["p2s_spool_loaded"]
check("a slot going from empty to loaded",
      [(t["attribute"], t["from"], t["to"], len(t["entity_id"])) for t in loaded["trigger"]],
      [("empty", True, False, 5)])
t_now = datetime(2026, 11, 10, 19, 15, 27, tzinfo=KYIV)
empty_for = lambda secs: render(loaded["condition"][0]["value_template"], now=t_now,  # noqa: E731
                                trigger=_Obj(from_state=_Obj(last_changed=t_now - timedelta(seconds=secs))))
check("a reconnect blip (empty 5 s) keeps the count", empty_for(5), "False")
check("a real swap (empty 2 min) resets it", empty_for(120), "True")
check("exactly a minute counts as a swap", empty_for(60), "True")


def render_ha(tpl, now=None, states=None, tree=None, attrs=None, **context):
    """render() plus what the spool and P2S alert tests use: as_timestamp, is_number,
    state_attr, float/int with defaults, and `states.<domain>.<object>`."""
    env = jinja2.Environment(undefined=jinja2.StrictUndefined)
    st = states or {}
    at = attrs or {}

    class States:
        def __call__(self, e):
            return str(st.get(e, "unknown"))

        def __getattr__(self, domain):
            objs = {k.split(".", 1)[1]: v for k, v in (tree or {}).items() if k.startswith(domain + ".")}

            class Domain:  # HA gives None for an entity that does not exist
                def __getattr__(self, name):
                    return objs.get(name)
            return Domain()

    def num(v):
        try:
            float(v)
            return True
        except (TypeError, ValueError):
            return False

    def to_ts(v, default=None):
        if isinstance(v, datetime):
            return v.timestamp()
        if isinstance(v, str):
            try:
                return datetime.fromisoformat(v.replace("Z", "+00:00")).timestamp()
            except ValueError:
                return default
        return default

    env.globals.update(
        now=lambda: now,
        states=States(),
        state_attr=lambda e, k: at.get((e, k)),
        as_timestamp=to_ts,
        is_number=num,
    )
    env.filters["float"] = lambda v, d=0.0: float(v) if num(v) else d
    env.filters["int"] = lambda v, d=0: int(float(v)) if num(v) else d
    return env.from_string(tpl).render(**context).strip()


# The online guard. 11.11.2026, the reset it was written for: the printer came
# online at 20:09:15 and tray 1 read empty from 20:09:15 to 20:09:18.
online_ok = loaded["condition"][1]["value_template"]
t_on = datetime(2026, 11, 11, 20, 9, 15, tzinfo=KYIV)


def guard(online_since, empty_since, loaded_after, state="on"):
    """The online guard when a slot that emptied at `empty_since` reads loaded `loaded_after` later."""
    tree = {"binary_sensor.p2s_online": _Obj(state=state, last_changed=online_since)}
    return render_ha(online_ok, now=empty_since + loaded_after, tree=tree,
                     trigger=_Obj(from_state=_Obj(last_changed=empty_since)))


S_ = lambda s: timedelta(seconds=s)  # noqa: E731
check("11.11 reconnect: empty 3 s as it came online -> kept", guard(t_on, t_on, S_(3)), "False")
check("a slow AMS read, empty 90 s after reconnect -> kept", guard(t_on, t_on, S_(90)), "False")
check("a very slow read, 9 min after reconnect -> kept", guard(t_on, t_on, S_(540)), "False")
check("a swap on a printer online for hours -> reset", guard(t_on - timedelta(hours=3), t_on, S_(120)), "True")
check("online exactly 2 min before -> reset", guard(t_on - S_(120), t_on, S_(90)), "True")
# 12.11.2026: HA restarted at 12:28:49, so online and empty both read "since
# 12:28:49"; three spools went in at 15:43-15:45 and the first guard refused them.
t_restart = datetime(2026, 11, 12, 14, 28, 49, tzinfo=KYIV)
check("12.11: empty 3 h since an HA restart, then loaded -> reset",
      guard(t_restart, t_restart, timedelta(hours=3, minutes=14)), "True")
check("empty 10 min since a reconnect -> reset", guard(t_on, t_on, S_(600)), "True")
check("printer offline -> kept", guard(t_on - timedelta(hours=3), t_on, S_(120), state="off"), "False")
check("no online sensor -> kept",
      render_ha(online_ok, now=t_on + S_(700), trigger=_Obj(from_state=_Obj(last_changed=t_on))), "False")

lv = loaded["action"][0]["variables"]
check("tray 3 resets A3", render_ha(lv["counter"], trigger={"entity_id": "sensor.p2s_ams_1_tray_3"}),
      "input_number.p2s_filament_a3")
check("the external spool resets ext", render_ha(lv["counter"], trigger={"entity_id": "sensor.p2s_external_spool"}),
      "input_number.p2s_filament_ext")
check("slot names", [render_ha(lv["slot"], trigger={"entity_id": e})
                     for e in ("sensor.p2s_ams_1_tray_1", "sensor.p2s_external_spool")], ["A1", "External"])
check("the old count is kept for Undo",
      render_ha(lv["before"], states={"input_number.p2s_filament_a1": "824.8"},
                counter="input_number.p2s_filament_a1"), "824.8")
check("the reset sets the counter to the spool size", loaded["action"][1]["data"]["value"], "{{ full }}")
note = loaded["action"][2]
check("every reset asks on the phone", note["service"], "notify.household")
ctx = dict(slot="A1", full=1000.0, before=824.8, counter="input_number.p2s_filament_a1")
check("the ask says what changed", " ".join(render_ha(note["data"]["message"], **ctx).split()),
      "A1 now counts a full 1000 g spool (it was 824.8 g). Not a new spool? Tap Undo.")
check("its Undo carries counter and old count",
      render_ha(note["data"]["data"]["actions"][0]["action"], **ctx),
      "P2S_SPOOL_UNDO|input_number.p2s_filament_a1|824.8")
check("one notice per slot", render_ha(note["data"]["data"]["tag"], **ctx), "p2s_spool_a1")

print("\n14b. P2S: the Undo button")
undo = pa["p2s_spool_undo"]
check("listens for notification buttons",
      (undo["trigger"][0]["platform"], undo["trigger"][0]["event_type"]), ("event", "mobile_app_notification_action"))
ok_undo = lambda act: render_ha(undo["condition"][0]["value_template"],  # noqa: E731
                                trigger=_Obj(event=_Obj(data={"action": act})))
check("Undo for A1 is accepted", ok_undo("P2S_SPOOL_UNDO|input_number.p2s_filament_a1|824.8"), "True")
check("another helper is refused", ok_undo("P2S_SPOOL_UNDO|input_number.gas_meter_manual_reading|1"), "False")
check("a garbled value is refused", ok_undo("P2S_SPOOL_UNDO|input_number.p2s_filament_a1|lots"), "False")
check("other buttons are not ours", ok_undo("GAS_SUBMIT_123"), "False")
uv2 = undo["action"][0]["variables"]
parts = "P2S_SPOOL_UNDO|input_number.p2s_filament_ext|512.5".split("|")
check("restores the value", render_ha(uv2["value"], parts=parts), "512.5")
check("never above the helper's 3000 g", render_ha(uv2["value"], parts=["", "", "9999"]), "3000")
check("restores that counter", render_ha(uv2["counter"], parts=parts), "input_number.p2s_filament_ext")
check("names the slot", render_ha(uv2["slot"], counter="input_number.p2s_filament_ext"), "External")
check("sets the counter", undo["action"][1]["target"]["entity_id"], "{{ counter }}")

print("\n14c. P2S alerts: elapsed time, pause, print snapshot and HMS code/wiki")
done_msg = pa["p2s_print_finished"]["action"][0]["data"]["message"]
check("done: weight + elapsed in h",
      render_ha(done_msg,
                states={"sensor.p2s_task_name": "Clips", "sensor.p2s_print_weight": "58.1",
                        "sensor.p2s_print_elapsed_time": "2.233"},
                attrs={("sensor.p2s_print_elapsed_time", "unit_of_measurement"): "h"}),
      "Clips is ready on the P2S (58 g · 2 h 14 min).")
check("done: elapsed in min",
      render_ha(done_msg,
                states={"sensor.p2s_task_name": "Clips", "sensor.p2s_print_elapsed_time": "42"},
                attrs={("sensor.p2s_print_elapsed_time", "unit_of_measurement"): "min"}),
      "Clips is ready on the P2S (42 min).")
check("done: weight only when elapsed unknown",
      render_ha(done_msg, states={"sensor.p2s_task_name": "Clips", "sensor.p2s_print_weight": "58.1"}),
      "Clips is ready on the P2S (58 g).")
check("done: neither weight nor elapsed",
      render_ha(done_msg, states={}),
      "The print is ready on the P2S.")

t_alert = datetime(2026, 12, 18, 20, 0, 0, tzinfo=KYIV)
t_start_iso = "2026-12-18T17:00:00+00:00"
t_snap_fresh = "2026-12-18T17:55:00+00:00"
t_snap_stale = "2026-12-18T16:50:00+00:00"
t_snap_30m_ago = "2026-12-18T17:30:00+00:00"
done_img = pa["p2s_print_finished"]["action"][0]["data"]["data"]["image"]
cool_img = pa["p2s_plate_cool"]["action"][2]["data"]["data"]["image"]
fail_img = pa["p2s_print_failed"]["action"][0]["data"]["data"]["image"]
for label, tpl in (("done", done_img), ("cool", cool_img), ("failed", fail_img)):
    check(label + ": fresh snapshot preferred over cover",
          render_ha(tpl, now=t_alert, states={
              "image.p2s_print_snapshot": t_snap_fresh,
              "sensor.p2s_start_time": t_start_iso,
          }),
          "/api/image_proxy/image.p2s_print_snapshot")
    check(label + ": stale snapshot falls back to cover",
          render_ha(tpl, now=t_alert, states={
              "image.p2s_print_snapshot": t_snap_stale,
              "sensor.p2s_start_time": t_start_iso,
          }),
          "/api/image_proxy/image.p2s_cover_image")
    check(label + ": unavailable snapshot falls back to cover",
          render_ha(tpl, now=t_alert, states={
              "image.p2s_print_snapshot": "unavailable",
              "sensor.p2s_start_time": t_start_iso,
          }),
          "/api/image_proxy/image.p2s_cover_image")
check("done: 30m-old snapshot without start_time falls back to cover",
      render_ha(done_img, now=t_alert, states={"image.p2s_print_snapshot": t_snap_30m_ago}),
      "/api/image_proxy/image.p2s_cover_image")
check("cool: 30m-old snapshot without start_time still used",
      render_ha(cool_img, now=t_alert, states={"image.p2s_print_snapshot": t_snap_30m_ago}),
      "/api/image_proxy/image.p2s_print_snapshot")

pause_a = pa["p2s_print_paused"]
check("paused: trigger running -> pause held 5 s",
      (pause_a["trigger"][0]["entity_id"], pause_a["trigger"][0]["from"],
       pause_a["trigger"][0]["to"], pause_a["trigger"][0]["for"]),
      ("sensor.p2s_print_status", "running", "pause", {"seconds": 5}))
pause_msg = pause_a["action"][0]["data"]["message"]
pause_img = pause_a["action"][0]["data"]["data"]["image"]
check("paused: message with layer and stage",
      render_ha(pause_msg, states={
          "sensor.p2s_task_name": "Clips",
          "sensor.p2s_current_layer": "42",
          "sensor.p2s_total_layer_count": "120",
          "sensor.p2s_current_stage": "paused_filament_runout",
      }),
      "Clips paused on the P2S at layer 42 / 120 (filament runout).")
check("paused: message strips paused_user",
      render_ha(pause_msg, states={
          "sensor.p2s_task_name": "Clips",
          "sensor.p2s_current_layer": "10",
          "sensor.p2s_total_layer_count": "50",
          "sensor.p2s_current_stage": "paused_user",
      }),
      "Clips paused on the P2S at layer 10 / 50 (user).")
check("paused: fallback without stage or layers",
      render_ha(pause_msg, states={"sensor.p2s_current_stage": "printing"}),
      "The print paused on the P2S.")
check("paused: shares p2s_print tag and prefers fresh snapshot",
      (pause_a["action"][0]["data"]["data"]["tag"],
       render_ha(pause_img, now=t_alert, states={
           "image.p2s_print_snapshot": t_snap_fresh,
           "sensor.p2s_start_time": t_start_iso,
       })),
      ("p2s_print", "/api/image_proxy/image.p2s_print_snapshot"))

fail_msg = pa["p2s_print_failed"]["action"][0]["data"]["message"]
check("failed: elapsed + error + code",
      render_ha(fail_msg,
                states={"sensor.p2s_task_name": "Clips", "sensor.p2s_print_elapsed_time": "0.55"},
                attrs={("sensor.p2s_print_elapsed_time", "unit_of_measurement"): "h",
                       ("binary_sensor.p2s_print_error", "error"): "Nozzle clogged.",
                       ("binary_sensor.p2s_print_error", "code"): "0300-8006"}),
      "Clips stopped on the P2S after 33 min: Nozzle clogged. (0300-8006)")
check("failed: without elapsed",
      render_ha(fail_msg,
                states={"sensor.p2s_task_name": "Clips"},
                attrs={("binary_sensor.p2s_print_error", "error"): "Stopped."}),
      "Clips stopped on the P2S: Stopped.")

hms_a = pa["p2s_hms_error"]
hms_vars = hms_a["action"][0]["variables"]
hms_choose = hms_a["action"][1]["choose"]
hms_default = hms_a["action"][1]["default"]
hms_attrs = {
    "Count": 3,
    "1-Severity": "common", "1-Code": "HMS_0300-0100", "1-Error": "Door open.",
    "1-Wiki": "javascript:alert(1)",
    "2-Severity": "fatal", "2-Code": "HMS_0700-0200", "2-Error": "Thermal runaway.",
    "2-Wiki": "https://wiki.bambulab.com/en/x1/troubleshooting/hmscode/0700_0200",
    "3-Severity": "serious", "3-Code": "", "3-Error": "AMS overload.",
    "3-Wiki": "https://wiki.bambulab.com/en/ams/overload",
}
hms_list = ast.literal_eval(render_ha(hms_vars["hms"], trigger=_Obj(to_state=_Obj(attributes=hms_attrs))))
hms_body = render_ha(hms_vars["body"], hms=hms_list)
hms_wiki = render_ha(hms_vars["wiki"], hms=hms_list)
hms_snap_ok = render_ha(hms_vars["snap"], now=t_alert, states={
    "image.p2s_print_snapshot": t_snap_fresh,
    "sensor.p2s_print_status": "running",
    "sensor.p2s_start_time": t_start_iso,
})
check("HMS: sorted fatal -> serious -> common with codes",
      hms_body,
      "Fatal [HMS_0700-0200]: Thermal runaway.\nSerious: AMS overload.\nCommon [HMS_0300-0100]: Door open.")
check("HMS: wiki picks highest-severity valid URL",
      hms_wiki,
      "https://wiki.bambulab.com/en/x1/troubleshooting/hmscode/0700_0200")
check("HMS: rejects javascript: URL when alone",
      render_ha(hms_vars["wiki"], hms=ast.literal_eval(render_ha(
          hms_vars["hms"],
          trigger=_Obj(to_state=_Obj(attributes={
              "Count": 1, "1-Severity": "common", "1-Code": "HMS_1", "1-Error": "Test",
              "1-Wiki": "javascript:alert(1)",
          }))))),
      "")
check("HMS: empty count fallback",
      render_ha(hms_vars["body"], hms=[]),
      "The printer reported a problem. Check its screen.")
check("HMS: snap attached while printing with fresh snapshot",
      hms_snap_ok,
      "/api/image_proxy/image.p2s_print_snapshot")
check("HMS: snap omitted when printer is idle",
      render_ha(hms_vars["snap"], now=t_alert, states={
          "image.p2s_print_snapshot": t_snap_fresh,
          "sensor.p2s_print_status": "idle",
          "sensor.p2s_start_time": t_start_iso,
      }),
      "")
check("HMS: snap omitted when stale",
      render_ha(hms_vars["snap"], now=t_alert, states={
          "image.p2s_print_snapshot": t_snap_stale,
          "sensor.p2s_print_status": "running",
          "sensor.p2s_start_time": t_start_iso,
      }),
      "")
check("HMS: choose branch 1 (wiki + snap)",
      (render_ha(hms_choose[0]["conditions"][0]["value_template"], wiki=hms_wiki, snap=hms_snap_ok),
       hms_choose[0]["sequence"][0]["data"]["data"]["image"],
       hms_choose[0]["sequence"][0]["data"]["data"]["actions"][0]["uri"]),
      ("True", "{{ snap }}", "{{ wiki }}"))
check("HMS: choose branch 2 (wiki only)",
      (render_ha(hms_choose[1]["conditions"][0]["value_template"], wiki=hms_wiki, snap=""),
       "image" in hms_choose[1]["sequence"][0]["data"]["data"],
       hms_choose[1]["sequence"][0]["data"]["data"]["actions"][0]["uri"]),
      ("True", False, "{{ wiki }}"))
check("HMS: choose branch 3 (snap only)",
      (render_ha(hms_choose[2]["conditions"][0]["value_template"], wiki="", snap=hms_snap_ok),
       hms_choose[2]["sequence"][0]["data"]["data"]["image"],
       "actions" in hms_choose[2]["sequence"][0]["data"]["data"]),
      ("True", "{{ snap }}", False))
check("HMS: default branch (neither)",
      ("image" in hms_default[0]["data"]["data"], "actions" in hms_default[0]["data"]["data"]),
      (False, False))

# --- air purifier alerts ---------------------------------------------------
print("\n15. Air purifier: filter-low and fault alerts")
pur_pkg = yaml.load((CONFIG / "packages" / "air_purifier.yaml").read_text(encoding="utf-8"), HaLoader)
pur_autos = pur_pkg["automation"]
pua = {a["id"]: a for a in pur_autos}
check("unique ids in air_purifier package", len(pua), len(pur_autos))
check("both expected automations present", sorted(pua), ["air_purifier_fault", "air_purifier_filter_low"])

fl = pua["air_purifier_filter_low"]
check("filter low thresholds 15 and 5, held 10 min",
      sorted((t["id"], t["below"], t["for"]) for t in fl["trigger"]),
      [("critical", 5, {"minutes": 10}), ("warn", 15, {"minutes": 10})])
fl_cond = fl["condition"][0]["value_template"]
for frm, want in (("15", "True"), ("unavailable", "False"), ("unknown", "False"), ("", "False")):
    check("filter low from %r -> %s" % (frm, want),
          render_ha(fl_cond, trigger=_Obj(from_state=_Obj(state=frm))), want)
check("filter low from None -> False", render_ha(fl_cond, trigger=_Obj(from_state=None)), "False")
check("filter low notifies Air purifier channel",
      (fl["action"][0]["service"], fl["action"][0]["data"]["data"]["channel"]),
      ("notify.household", "Air purifier"))

ff = pua["air_purifier_fault"]
check("fault triggers from 'no faults' held 1 min",
      (ff["trigger"][0]["entity_id"], ff["trigger"][0]["from"], ff["trigger"][0]["for"]),
      ("sensor.air_purifier_fault", "no faults", {"minutes": 1}))
ff_cond = ff["condition"][0]["value_template"]
for to_st, want in (("Motor fault", "True"), ("unavailable", "False"),
                    ("unknown", "False"), ("no faults", "False"), ("", "False")):
    check("fault to %r -> %s" % (to_st, want),
          render_ha(ff_cond, trigger=_Obj(to_state=_Obj(state=to_st))), want)
check("fault notifies Air purifier channel",
      (ff["action"][0]["service"], ff["action"][0]["data"]["data"]["channel"]),
      ("notify.household", "Air purifier"))

print("\n%s" % ("FAILED: " + ", ".join(FAILED) if FAILED else "all checks passed"))
sys.exit(1 if FAILED else 0)
