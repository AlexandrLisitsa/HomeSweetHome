"""Exercise dtek_poll's schedule maths against fixtures. No network.

    python HomeAssistant/tools/test_dtek_schedule.py

This exists because the code it tests cannot currently be tested any other way.
DTEK suspended stabilisation schedules on 24.07.2026, so the live endpoint has
returned `fact.data: []` ever since -- every schedule path in dtek_poll.py
(now_state, the 24-character day strings, the next_outage_start/next_outage_end
edges) is dead code against production right now and will stay that way until
the schedules come back, probably in the middle of a night in November.

The fixtures below are real: `preset` is the weekly table the site actually
serves, which IS populated, reshaped into the `fact` layout. The handmade days
cover the cases the real table happens not to contain.
"""
import copy
import json
import sys
import tempfile
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "config" / "dtek"))
import dtek_poll as p                                          # noqa: E402

KYIV = p.KYIV
FAILED = []


def check(label, got, want):
    ok = got == want
    if not ok:
        FAILED.append(label)
    print("  %-4s %-46s %r%s" % ("ok" if ok else "FAIL", label, got,
                                 "" if ok else "   want %r" % (want,)))


def midnight(d):
    return int(datetime.combine(d, datetime.min.time(), tzinfo=KYIV).timestamp())


def fact_from(day_map):
    """{date: {queue: {hour: state}}} -> the shape fact.data really has."""
    return {"update": "01.01.2026 00:00",
            "today": midnight(min(day_map)),
            "data": {str(midnight(d)): q for d, q in day_map.items()}}


def entry(queues):
    return {"sub_type": "", "start_date": "", "end_date": "", "type": "",
            "sub_type_reason": queues, "voluntarily": None, "cek": None}


def day(states):
    """24 hour-states given as a 24-item list -> the {hour: state} DTEK sends."""
    return {str(i + 1): s for i, s in enumerate(states)}


def weekly(queue_states):
    """{queue: [7 lists of 24 states]} -> the preset.data shape DTEK sends."""
    return {"sch_names": {q: "queue " + q.replace("GPV", "") for q in queue_states},
            "data": {q: {str(d + 1): day(week[d]) for d in range(7)}
                     for q, week in queue_states.items()}}


def marked(weekday_index):
    """A distinct day per weekday, so a transposed index cannot pass by luck."""
    states = ["yes"] * 24
    states[weekday_index] = "no"        # hour N+1 dark on weekday N
    return states


# --- 1. a handmade day, to pin the arithmetic ------------------------------
# Hours are 1-based and hour N covers wall-clock N-1:00 to N:00, so hour 9 is
# 08:00-09:00. Everything below is stated in wall-clock to keep that honest.
print("\n1. handmade day: dark 08:00-10:00, then 14:30-15:00")
states = ["yes"] * 24
states[8] = "no"        # hour 9  -> 08:00-09:00 dark
states[9] = "no"        # hour 10 -> 09:00-10:00 dark
states[14] = "second"   # hour 15 -> 14:30-15:00 dark
today = date(2026, 6, 10)
fact = fact_from({today: {"GPV3.2": day(states)},
                  today + timedelta(days=1): {"GPV3.2": day(["yes"] * 24)}})
preset = {"sch_names": {"GPV3.2": "Черга 3.2"}}

r = p.resolve(entry(["GPV3.2"]), {}, fact, preset,
              datetime(2026, 6, 10, 7, 15, tzinfo=KYIV))
check("schedule_in_effect", r["schedule_in_effect"], True)
check("today string", r["today"], "yyyyyyyynnyyyysyyyyyyyyy")
check("tomorrow string", r["tomorrow"], "y" * 24)
check("queue_label", r["queue_label"], "Черга 3.2")
check("now_state at 07:15", r["now_state"], "yes")
check("next_outage_start", r["next_outage_start"], "2026-06-10T08:00:00+03:00")
# While the power is on, the pair brackets the coming outage: 08:00-10:00.
check("next_outage_end brackets it", r["next_outage_end"],
      "2026-06-10T10:00:00+03:00")

# Mid-outage: the next dark slot is the one you are sitting in, so an edge
# detector is the only thing that gives a useful answer here.
r = p.resolve(entry(["GPV3.2"]), {}, fact, preset,
              datetime(2026, 6, 10, 8, 40, tzinfo=KYIV))
check("now_state at 08:40", r["now_state"], "no")
check("power back at", r["next_outage_end"], "2026-06-10T10:00:00+03:00")
check("next outage after that", r["next_outage_start"],
      "2026-06-10T14:30:00+03:00")

# The half-hour states are the reason slots are 30 minutes and not 60.
r = p.resolve(entry(["GPV3.2"]), {}, fact, preset,
              datetime(2026, 6, 10, 14, 10, tzinfo=KYIV))
check("second-half state darkens at :30", r["next_outage_start"],
      "2026-06-10T14:30:00+03:00")
check("and lifts on the hour", r["next_outage_end"], "2026-06-10T15:00:00+03:00")

# --- 2. a house fed by two lines -------------------------------------------
print("\n2. two queues: the merge must never promise power")
a = ["yes"] * 24
b = ["yes"] * 24
a[8] = "no"          # line A dark 08:00-09:00
b[9] = "maybe"       # line B might be dark 09:00-10:00
b[14] = "first"      # line B dark 14:00-14:30
fact2 = fact_from({today: {"GPV3.1": day(a), "GPV3.2": day(b)}})
r = p.resolve(entry(["GPV3.1", "GPV3.2"]), {}, fact2, preset,
              datetime(2026, 6, 10, 0, 5, tzinfo=KYIV))
check("multi_line", r["multi_line"], True)
check("queue is not guessed", r["queue"], None)
check("union of both lines", r["today"], "yyyyyyyynmyyyyfyyyyyyyyy")
check("first dark edge", r["next_outage_start"], "2026-06-10T08:00:00+03:00")
check("severity: maybe beats first", p.merge_states(["first", "maybe"]), "maybe")
check("severity: no beats everything", p.merge_states(["maybe", "no"]), "no")
check("severity: yes loses to all", p.merge_states(["yes", "msecond"]), "msecond")
check("unknown states ignored", p.merge_states([None, "yes"]), "yes")
check("nothing known -> None", p.merge_states([None, ""]), None)

# --- 3. schedules not in force (today's live behaviour) --------------------
print("\n3. fact.data empty -- the normal state of the world since 24.07.2026")
r = p.resolve(entry(["GPV3.2"]), {}, {"data": [], "update": "24.07.2026 08:30"},
              preset, datetime(2026, 6, 10, 12, 0, tzinfo=KYIV))
check("schedule_in_effect", r["schedule_in_effect"], False)
for key in ("now_state", "today", "tomorrow", "next_outage_start",
            "next_outage_end"):
    check("%s is null, not invented" % key, r[key], None)
check("queue still known", r["queue"], "3.2")
check("update stamp still surfaced", r["schedule_update"], "24.07.2026 08:30")

# THE one that matters. `week` is built from preset, not fact, so it has to
# survive the early return that nulls everything else. Get this wrong and the
# dashboard ships with its main table permanently blank -- while every test
# that assumes schedules are running still passes.
pw = weekly({"GPV3.2": [marked(i) for i in range(7)]})
r = p.resolve(entry(["GPV3.2"]), {}, {"data": [], "update": "24.07.2026 08:30"},
              pw, datetime(2026, 6, 10, 12, 0, tzinfo=KYIV))
check("schedule_in_effect still false", r["schedule_in_effect"], False)
check("but week IS populated", r["week"] is not None, True)
check("seven days", len(r["week"]), 7)
check("Monday row", r["week"][0], "n" + "y" * 23)
check("Sunday row", r["week"][6], "y" * 6 + "n" + "y" * 17)

# --- 4. an outage record ---------------------------------------------------
print("\n4. current outage record")
e = entry(["GPV3.2"])
e.update(type="2", sub_type="Аварійні відключення",
         start_date="10.06.2026 08:14", end_date="10.06.2026 12:00")
r = p.resolve(e, {}, fact, preset, datetime(2026, 6, 10, 9, 0, tzinfo=KYIV))
check("outage_active", r["outage_active"], True)
check("start parsed to ISO", r["outage_start"], "2026-06-10T08:14:00+03:00")
check("end parsed to ISO", r["outage_end"], "2026-06-10T12:00:00+03:00")
check("status", p.status_for(r), "outage_emergency")
e["type"] = "1"
check("planned repairs", p.status_for(p.resolve(e, {}, fact, preset,
      datetime(2026, 6, 10, 9, 0, tzinfo=KYIV))), "outage_planned")
check("time-first, as DTEK really sends it",
      p.parse_dtek_datetime("11:05 29.09.2026"), "2026-09-29T11:05:00+03:00")
check("unparseable date -> None", p.parse_dtek_datetime("garbage"), None)
check("empty date -> None", p.parse_dtek_datetime(""), None)

# --- 5. DST ----------------------------------------------------------------
# Ukraine moves the clock on the last Sunday of March and October. Building the
# slots by adding timedeltas to midnight would silently shift the whole day by
# an hour on exactly two days a year; combine() on wall-clock does not.
print("\n5. DST boundaries (29 Mar and 25 Oct 2026)")
for d, label in ((date(2026, 3, 29), "spring forward"),
                 (date(2026, 10, 25), "fall back")):
    slots = p.half_hour_slots(d, ["yes"] * 24)
    offsets = sorted({s[0].strftime("%z") for s in slots})
    hours = [s[0].strftime("%H:%M") for s in slots[::2]]
    check("%s: 48 slots" % label, len(slots), 48)
    check("%s: wall clock intact" % label, hours[:3] + hours[-1:],
          ["00:00", "01:00", "02:00", "23:00"])
    check("%s: offset changes mid-day" % label, len(offsets), 2)

# --- 6. round trip through the encoder -------------------------------------
print("\n6. every state DTEK can send survives encoding")
all_states = ["yes", "no", "maybe", "first", "second", "mfirst", "msecond"]
check("letters are distinct", len(set(p.STATE_LETTER.values())), 7)
check("all seven encode", p.encode_day(all_states + ["yes"] * 17),
      "ynmfsFS" + "y" * 17)
check("unknown state -> ?", p.encode_day(["wat"] + ["yes"] * 23), "?" + "y" * 23)
check("every state has halves", sorted(p.OFF_HALVES), sorted(all_states))
check("every state has severity", sorted(p.SEVERITY), sorted(all_states))

# --- 7. the recurring weekly table -----------------------------------------
print()
print("7. week: shape, weekday order, merge, and the absent-queue cases")
NOW = datetime(2026, 6, 10, 12, 0, tzinfo=KYIV)
pw = weekly({"GPV3.2": [marked(i) for i in range(7)]})
r = p.resolve(entry(["GPV3.2"]), {}, fact, pw, NOW)
check("all rows 24 chars", sorted({len(d) for d in r["week"]}), [24])
check("only known letters", set("".join(r["week"])) <= set("ynmfsFS"), True)
check("Monday first, in order", [d.index("n") for d in r["week"]], list(range(7)))

# Two lines merge pessimistically here too, exactly as the applied table does.
a = [["yes"] * 24 for _ in range(7)]
b = [["yes"] * 24 for _ in range(7)]
a[0][3] = "no"
b[0][5] = "maybe"
r = p.resolve(entry(["GPV3.1", "GPV3.2"]), {}, fact,
              weekly({"GPV3.1": a, "GPV3.2": b}), NOW)
check("union across both lines", r["week"][0], "yyynymyyyyyyyyyyyyyyyyyy")

check("no preset at all -> None",
      p.resolve(entry(["GPV3.2"]), {}, fact, {}, NOW)["week"], None)
check("queue absent from the table -> None",
      p.resolve(entry(["GPV9.9"]), {}, fact, pw, NOW)["week"], None)
check("house has no queue -> None",
      p.resolve(entry([]), {}, fact, pw, NOW)["week"], None)

# --- 8. the real weekly table, reshaped ------------------------------------
print("\n8. the real preset table, reshaped into fact")
cache = Path(__file__).resolve().parents[1] / "config" / "dtek" / ".cache.json"
raw = json.loads(cache.read_text(encoding="utf-8")) if cache.exists() else {}
real = (raw.get("preset") or {}).get("data") or {}
if not real:
    print("  skip  no cached preset -- run dtek_poll.py once first")
else:
    queue = sorted(real)[0]
    d0 = date(2026, 6, 10)                       # a Wednesday -> weekday key 3
    fact3 = fact_from({d0: {queue: real[queue]["3"]},
                       d0 + timedelta(days=1): {queue: real[queue]["4"]}})
    r = p.resolve(entry([queue]), {}, fact3, raw["preset"],
                  datetime(2026, 6, 10, 0, 30, tzinfo=KYIV))
    check("%s today is 24 chars" % queue, len(r["today"]), 24)
    check("no unknown letters", set(r["today"]) <= set("ynmfsFS"), True)
    check("tomorrow is 24 chars", len(r["tomorrow"]), 24)
    check("label resolved", bool(r["queue_label"]), True)
    print("       %s  %s / %s" % (queue, r["today"], r["tomorrow"]))
# --- 9. visibility: whether DTEK is drawing any of this itself -------------
#
# Unlike everything above, this IS testable against production: the flags are
# live and showTablePlan has been false throughout. The case that matters most
# is the one that cannot be observed -- flags absent -- because that is what a
# renamed field looks like, and it must leave the grid alone rather than blank
# it. Every other row here is a failure mode; that row guards the fix itself.
print("\n9. visibility flags")

SHOWN = {"showCurOutageParam": True, "showCurSchedule": True,
         "showTableSchedule": True, "showTablePlan": True,
         "showTableFact": True, "showUserGroup": True}
PRESET = weekly({"GPV3.2": [marked(d) for d in range(7)]})
PRESET["time_zone"] = {str(h): "%02d:00" % (h - 1) for h in range(1, 25)}
# fact.data has been [] since 24.07.2026, so this is production's own shape.
FACT = {"data": [], "update": "24.07.2026 08:30"}


def flags(**over):
    out = dict(SHOWN)
    out.update(over)
    return out


def vis(answer=None, preset=None, queues=("GPV3.2",), **over):
    e = entry(list(queues))
    e.update(over)
    _, week_ok, sched_ok, why = p.visibility(
        SHOWN if answer is None else answer, FACT,
        PRESET if preset is None else preset, list(queues), e)
    return week_ok, sched_ok, why


check("everything on -> shown", vis(), (True, True, None))
check("showTablePlan false -> hidden", vis(flags(showTablePlan=False)),
      (False, True, "plan_off"))
check("showTableSchedule false -> hidden", vis(flags(showTableSchedule=False)),
      (False, True, "table_off"))
# The row that guards the fix: DTEK renames a field, we keep drawing.
check("no flags reported at all -> shown", vis({}), (True, True, None))
check("only showTablePlan reported, false -> hidden",
      vis({"showTablePlan": False}), (False, True, "plan_off"))
# Both empty, so the init() override at discon-schedule.js:48-53 fires and
# takes the day tables down with the grid.
check("empty preset.data -> hidden", vis(preset={"time_zone": {"1": "x"}}),
      (False, False, "empty_preset"))
check("empty preset.time_zone -> hidden, day tables off too",
      vis(preset={"data": PRESET["data"], "sch_names": PRESET["sch_names"],
                  "time_zone": {}}),
      (False, False, "table_off"))
check("house has no queue -> hidden", vis(queues=()), (False, False, "no_queue"))
check("queue not in sch_names -> hidden", vis(queues=("GPV9.9",)),
      (False, True, "unknown_queue"))
check("cek address -> hidden", vis(cek=True), (False, False, "cek"))
check("voluntarily, during an outage -> hidden",
      vis(voluntarily=True, sub_type="Аварійне"), (False, False, "voluntarily"))
check("voluntarily, nothing recorded -> shown", vis(voluntarily=True),
      (True, True, None))
check("emergency without a schedule -> hidden",
      vis(sub_type=p.EMERGENCY_SUB_TYPE), (False, False, "emergency_no_schedule"))
check("a different emergency reason -> shown",
      vis(sub_type="Аварійне відключення"), (True, True, None))
check("showTableFact false -> day tables off, grid still on",
      vis(flags(showTableFact=False)), (True, False, None))

# ...and resolve() must carry all of it into the payload the sensor publishes.
r = p.resolve(entry(["GPV3.2"]),
              flags(showTablePlan=False, updateTimestamp="15:02 03.09.2026"),
              FACT, PRESET, NOW)
check("payload week_in_effect", r["week_in_effect"], False)
check("payload schedule_visible", r["schedule_visible"], True)
check("payload hidden_reason", r["hidden_reason"], "plan_off")
check("payload updated_at", r["updated_at"], "15:02 03.09.2026")
check("payload keeps `week` regardless", len(r["week"] or []), 7)
check("payload flags are the six", sorted(r["dtek_flags"]), sorted(p.FLAG_KEYS))

# --- 10. golden: the emergency outage of 29.09.2026 ------------------------
# Verbatim production answers, captured while DTEK's site showed an emergency
# repair (reason "Аварійні ремонтні роботи"), 11:05 -> by 15:25. The poller published that outage with
# start and end both null, because DTEK writes the time before the date. Every
# assertion below is what the site itself displayed at the time.
print("\n10. golden: emergency outage, 29.09.2026")
GOLDEN = json.loads((Path(__file__).resolve().parent / "fixtures"
                     / "dtek_emergency_20260929.json").read_text(encoding="utf-8"))
ans = GOLDEN["getHomeNum"]
ent = p.house_entry(ans["data"], GOLDEN["_meta"]["house"])
r = p.resolve(ent, ans, GOLDEN["fact"], GOLDEN["preset"],
              datetime(2026, 9, 29, 14, 17, tzinfo=KYIV))
check("house found in the street's answer", ent is not None, True)
check("outage_active", r["outage_active"], True)
check("outage_reason", r["outage_reason"], "Аварійні ремонтні роботи")
check("outage_start", r["outage_start"], "2026-09-29T11:05:00+03:00")
check("outage_end", r["outage_end"], "2026-09-29T15:25:00+03:00")
check("status", p.status_for(r), "outage_emergency")
check("updated_at verbatim", r["updated_at"], "14:17 29.09.2026")
check("queue", r["queue"], "1.1")
check("weekly table withheld", (r["week_in_effect"], r["hidden_reason"]),
      (False, "plan_off"))
check("no stabilisation schedule", r["schedule_in_effect"], False)
check("raw start kept verbatim", r["outage_start_raw"], "11:05 29.09.2026")
check("nothing unreadable in the golden answer", r["warnings"], [])
check("scope: only this building of 288", (r["street_outages"], r["street_houses"]),
      (1, 288))
check("the neighbours have no outage",
      p.resolve(p.house_entry(ans["data"], "house-001"), ans, GOLDEN["fact"],
                GOLDEN["preset"], datetime(2026, 9, 29, 14, 17,
                                           tzinfo=KYIV))["outage_active"], False)

# --- 11. drift: a format DTEK changes must be flagged, not nulled -----------
# The golden answer with the dates rewritten into a third shape, a new outage
# type, and a field nobody has seen. Every one of these is exactly how the
# 29.09.2026 times went missing: parsed to None and published as if normal.
print("\n11. drift warnings")
drift = copy.deepcopy(ans)
de = drift["data"]["1"]
de.update(start_date="2026-09-29T11:05", type="3", new_thing="x")
drift["showSomethingNew"] = True
r = p.resolve(de, drift, GOLDEN["fact"], GOLDEN["preset"],
              datetime(2026, 9, 29, 14, 17, tzinfo=KYIV))
check("unreadable start -> null, raw still there",
      (r["outage_start"], r["outage_start_raw"]), (None, "2026-09-29T11:05"))
check("the end still parses", r["outage_end"], "2026-09-29T15:25:00+03:00")
check("four warnings", len(r["warnings"]), 4)
check("they name the problem", [w.split()[0] for w in r["warnings"]],
      ["unreadable", "unknown", "new", "new"])
check("the outage itself still reads as active", r["outage_active"], True)
check("no street data -> scope unknown", p.street_scope({}), (None, None))

# --- 12. captures ----------------------------------------------------------
print("\n12. automatic captures")
with tempfile.TemporaryDirectory() as tmp:
    p.CAPTURE_DIR = Path(tmp) / "captures"
    p.CAPTURE_DIR.mkdir(parents=True, exist_ok=True)
    for i in range(p.CAPTURE_KEEP):
        (p.CAPTURE_DIR / ("yasno_20261108T%02d0000_EmergencyShutdowns.json" % i)).write_text(
            "{}", encoding="utf-8")

    class _Session:
        fact, preset = GOLDEN["fact"], GOLDEN["preset"]

    payload = dict(r, status="outage_emergency")
    for i in range(p.CAPTURE_KEEP + 3):
        payload["fetched_at"] = "2026-09-29T14:%02d:00+03:00" % i
        p.save_capture(ans, payload, _Session, "1")
    files = sorted(f for f in p.CAPTURE_DIR.glob("*.json")
                   if not f.name.startswith("yasno_"))
    yasno_files = sorted(p.CAPTURE_DIR.glob("yasno_*.json"))
    check("keeps the last %d" % p.CAPTURE_KEEP, len(files), p.CAPTURE_KEEP)
    check("yasno captures survive DTEK rotation", len(yasno_files), p.CAPTURE_KEEP)
    got = json.loads(files[-1].read_text(encoding="utf-8"))
    check("fixture-shaped", sorted(got), ["_meta", "fact", "getHomeNum", "preset"])
    check("the banner rides in _meta", sorted(got["_meta"]["banner"]),
          ["emergency", "scope", "text", "title"])
    check("replays like the fixture",
          p.resolve(p.house_entry(got["getHomeNum"]["data"], got["_meta"]["house"]),
                    got["getHomeNum"], got["fact"], got["preset"],
                    datetime(2026, 9, 29, 14, 17, tzinfo=KYIV))["outage_end"],
          "2026-09-29T15:25:00+03:00")
    check("named by time and status", files[-1].name,
          "20260929T143200_outage_emergency.json")
    check("no session secrets inside",
          any(k in files[-1].read_text(encoding="utf-8").lower()
              for k in ("csrf", "cookie")), False)

# --- 13. windows: the whole schedule, for the change alert -----------------
# dtek_schedule_changed diffs this list between two polls, so the property
# that matters is stability: the same schedule must give the same list at any
# moment it is read, or the alert reports DTEK changing its mind when only the
# clock moved.
print("\n13. windows")
W1 = ["2026-06-10T08:00:00+03:00", "2026-06-10T10:00:00+03:00"]
W2 = ["2026-06-10T14:30:00+03:00", "2026-06-10T15:00:00+03:00"]
for label, at, want in [("before both", datetime(2026, 6, 10, 7, 15, tzinfo=KYIV), [W1, W2]),
                        ("running one keeps its start",
                         datetime(2026, 6, 10, 8, 40, tzinfo=KYIV), [W1, W2]),
                        ("ended exactly now: gone",
                         datetime(2026, 6, 10, 10, 0, tzinfo=KYIV), [W2]),
                        ("all over", datetime(2026, 6, 10, 15, 0, tzinfo=KYIV), [])]:
    check("windows: " + label,
          p.resolve(entry(["GPV3.2"]), {}, fact, preset, at)["windows"], want)

check("no schedule in force -> []",
      p.resolve(entry(["GPV3.2"]), {}, {"data": [], "update": "24.07.2026 08:30"},
                preset, datetime(2026, 6, 10, 12, 0, tzinfo=KYIV))["windows"], [])

# The day this was built for: 18:00-22:00 published overnight, withdrawn at
# 15:34. The first day after the clocks went back, so +02:00.
oct26 = date(2026, 10, 26)
published = ["yes"] * 18 + ["no"] * 4 + ["yes"] * 2     # yyyyyyyyyyyyyyyyyynnnnyy
r = p.resolve(entry(["GPV1.1"]), {}, fact_from({oct26: {"GPV1.1": day(published)}}),
              preset, datetime(2026, 10, 26, 1, 5, tzinfo=KYIV))
check("26.10 as published", r["windows"],
      [["2026-10-26T18:00:00+02:00", "2026-10-26T22:00:00+02:00"]])
r = p.resolve(entry(["GPV1.1"]), {}, fact_from({oct26: {"GPV1.1": day(["yes"] * 24)}}),
              preset, datetime(2026, 10, 26, 15, 41, tzinfo=KYIV))
check("26.10 as republished", r["windows"], [])

# Across midnight it is one window, not two, or tomorrow's publication would
# read as "23:00-00:00 cancelled, 23:00-01:00 new".
late = ["yes"] * 23 + ["no"]
early = ["no"] + ["yes"] * 23
r = p.resolve(entry(["GPV3.2"]), {},
              fact_from({today: {"GPV3.2": day(late)},
                         today + timedelta(days=1): {"GPV3.2": day(early)}}),
              preset, datetime(2026, 6, 10, 12, 0, tzinfo=KYIV))
check("one window across midnight", r["windows"],
      [["2026-06-10T23:00:00+03:00", "2026-06-11T01:00:00+03:00"]])
r = p.resolve(entry(["GPV3.2"]), {}, fact_from({today: {"GPV3.2": day(late)}}),
              preset, datetime(2026, 6, 10, 12, 0, tzinfo=KYIV))
check("dark at the last slot ends where the schedule does", r["windows"],
      [["2026-06-10T23:00:00+03:00", "2026-06-11T00:00:00+03:00"]])

# Fall back: wall clock 02:00-05:00 spans the offset change.
dst = ["yes"] * 2 + ["no"] * 3 + ["yes"] * 19
r = p.resolve(entry(["GPV3.2"]), {}, fact_from({date(2026, 10, 25): {"GPV3.2": day(dst)}}),
              preset, datetime(2026, 10, 25, 0, 30, tzinfo=KYIV))
check("DST day: wall clock, offsets as they fall", r["windows"],
      [["2026-10-25T02:00:00+03:00", "2026-10-25T05:00:00+02:00"]])

# Midnight rollover: at 00:03 DTEK/YASNO drop yesterday. A window already
# running across midnight (23:00-01:00) must keep its real start instead of
# turning into 00:00-01:00 and firing dtek_schedule_changed.
prev_day = date(2026, 12, 24)
new_day = date(2026, 12, 25)
before_midnight = p.resolve(
    entry(["GPV3.2"]), {},
    fact_from({prev_day: {"GPV3.2": day(late)},
               new_day: {"GPV3.2": day(early)}}),
    preset, datetime(2026, 12, 24, 23, 58, tzinfo=KYIV))
check("before midnight: cross-midnight window", before_midnight["windows"],
      [["2026-12-24T23:00:00+02:00", "2026-12-25T01:00:00+02:00"]])
after_midnight = p.resolve(
    entry(["GPV3.2"]), {},
    fact_from({new_day: {"GPV3.2": day(early)}}),
    preset, datetime(2026, 12, 25, 0, 3, tzinfo=KYIV),
    prev_windows=before_midnight["windows"])
check("after midnight rollover: real start preserved", after_midnight["windows"],
      before_midnight["windows"])
# If DTEK genuinely extends the window past midnight, the change stays visible
# with the original start rather than pretending it started at 00:00.
extended = ["no", "no"] + ["yes"] * 22
after_midnight_ext = p.resolve(
    entry(["GPV3.2"]), {},
    fact_from({new_day: {"GPV3.2": day(extended)}}),
    preset, datetime(2026, 12, 25, 0, 3, tzinfo=KYIV),
    prev_windows=before_midnight["windows"])
check("after midnight rollover + extended end", after_midnight_ext["windows"],
      [["2026-12-24T23:00:00+02:00", "2026-12-25T02:00:00+02:00"]])
# A previous outage that ended AT midnight (not running across it) must not
# absorb a brand-new 00:00-01:00 outage on the new day.
after_midnight_new = p.resolve(
    entry(["GPV3.2"]), {},
    fact_from({new_day: {"GPV3.2": day(early)}}),
    preset, datetime(2026, 12, 25, 0, 3, tzinfo=KYIV),
    prev_windows=[["2026-12-24T23:00:00+02:00", "2026-12-25T00:00:00+02:00"]])
check("ended at midnight + new 00:00 window stays new", after_midnight_new["windows"],
      [["2026-12-25T00:00:00+02:00", "2026-12-25T01:00:00+02:00"]])


# --- 14. the announcement banner ------------------------------------------
# Ukrenergo's city-wide emergency outages exist only in the home page's
# #modal-attention popup; on 01.11.2026 every house entry was blank under one.
# The fixtures are those days' modals, verbatim. The flag must be about a
# place that includes us -- city, region, the whole country, or no place named
# -- never about somewhere else.
print("\n14. announcement banner")
FIX = Path(__file__).resolve().parent / "fixtures"
REAL = (FIX / "dtek_banner_20261101.html").read_text(encoding="utf-8")
b = p.parse_banner("<html><body>" + REAL + "</body></html>", "м. Дніпро")
check("title", b["title"], "Шановні клієнти!")
check("one line per paragraph, empty ones dropped", b["text"].split("\n"), [
    "За рішенням Укренерго запроваджено екстрені відключення по місту Дніпро.",
    "Це непередбачені графіками обмеження, тож прогнозувати тривалість "
    "відключень наразі неможливо.",
    "Якщо у вашій оселі є світло – споживайте його свідомо та ощадливо."])
check("the button and the script stay out", "Добре" in b["text"] or "isSafari" in b["text"], False)
check("01.11.2026 is our city's emergency", (b["scope"], b["emergency"]), ("city", True))
check("the city without the м. prefix", p.parse_banner(REAL, "Дніпро")["emergency"], True)
check("no modal on the page = no banner", p.parse_banner("<div class='x'>екстрені відключення</div>", "Дніпро"), None)
check("an empty modal = no banner",
      p.parse_banner('<div id="modal-attention"><div class="m-attention__text"><p> </p></div></div>', "Дніпро"), None)
# 03.11.2026: Ukrenergo's order, no place named. Missed before; must alert.
NIGHT = p.parse_banner((FIX / "dtek_banner_20261103.html").read_text(encoding="utf-8"), "м. Дніпро")
check("03.11.2026 first line", NIGHT["text"].split("\n")[0],
      "За наказом НЕК Укренерго введені екстрені відключення електроенергії.")
check("03.11.2026 is country-wide and counts", (NIGHT["scope"], NIGHT["emergency"]), ("country", True))


def said(text, city="м. Дніпро"):
    got = p.parse_banner('<div id="modal-attention"><h6 class="modal__title">Увага</h6>'
                         '<div class="m-attention__text"><p>' + text + "</p></div></div>", city)
    return got["scope"], got["emergency"]


for text, want in [
    ("Діють екстрені відключення у Дніпрі.", ("city", True)),
    ("Екстренні відключення світла в Дніпрі тривають.", ("city", True)),
    ("За розпорядженням НЕК Укренерго в Дніпрі, а також Дніпровському, "
     "Павлоградському, Синельниківському та Самарівському районах впровадженні "
     "екстрені відключення світла. Графіки тут не працюють.", ("city", True)),
    ("Діють екстрені відключення по Дніпропетровській області.", ("region", True)),
    ("На Дніпропетровщині застосовано екстрені відключення.", ("region", True)),
    # Country-wide, or no place named: DTEK's own popup, so it includes us.
    ("Діють екстрені відключення по всій Україні.", ("country", True)),
    ("В Україні запроваджено екстрені відключення.", ("country", True)),
    ("За наказом Укренерго застосовано екстрені відключення.", ("country", True)),
    ("Екстрені відключення по всій Україні.", ("country", False)),
    # Somewhere else named: shown, never flagged.
    ("Екстрені відключення у Києві та Київській області.", ("other", False)),
    ("У Києві діють екстрені відключення.", ("other", False)),
    ("В Харкові запроваджено екстрені відключення.", ("other", False)),
    ("По Київській області застосовано екстрені відключення.", ("other", False)),
    ("Діють екстрені відключення на Одещині.", ("other", False)),
    # DTEK's own name starts with the city's stem and must not count as it.
    ("ДТЕК Дніпровські електромережі: екстрені відключення в Україні.", ("country", False)),
    ("Графіки стабілізаційних відключень у Дніпрі скасовано.", ("city", False)),
    ("Шановні клієнти! Оновлено сайт.", ("country", False)),
    # False positives: the words are there, the outages are not on now.
    ("Щоб уникнути екстрених відключень у Дніпрі, економте світло.", ("city", False)),
    ("Для запобігання екстреним відключенням у Дніпрі вимикайте бойлери.", ("city", False)),
    ("Екстрені відключення у Дніпрі скасовано.", ("city", False)),
    ("Екстрені відключення по місту Дніпро завершено, діють графіки.", ("city", False)),
    ("Вчора в Дніпрі діяли екстрені відключення.", ("city", False)),
    ("У Дніпрі більше не діють екстрені відключення.", ("city", False)),
    ("Можливі екстрені відключення у Дніпрі через атаки.", ("city", False)),
    ("Екстрені відключення у Дніпрі.", ("city", False)),
    # The place is read off the sentence that says it is on: the country here.
    ("Шановні дніпряни! Шановні клієнти Дніпра! Діють екстрені відключення по всій Україні.",
     ("country", True)),
    ("Шановні клієнти Дніпра! У Києві діють екстрені відключення.", ("city", False)),
    # ...but our city named in the sentence that says it is on, with the
    # all-clear about somewhere else in another sentence, still counts.
    ("У Києві екстрені відключення скасовано. У Дніпрі діють екстрені відключення.",
     ("city", True)),
]:
    check(text[:46], said(text), want)


# poll() keeps the last banner when the GET fails, says so in banner_error,
# and never lets it reach `warnings` (that would rotate the real captures out).
class _Fake:
    def __init__(self, *_):
        self.cookies, self.csrf, self.preset, self.fact = {"s": "1"}, "t", GOLDEN["preset"], GOLDEN["fact"]
        self.bootstrapped = True

    def bootstrap(self):
        pass

    def post(self, fields):
        return ans if dict(fields).get("method") == "getHomeNum" else {"result": True}


saved = (p.Session, p.read_secrets, p.fetch_banner, p.save_cache, p.save_capture)
captured = []
with tempfile.TemporaryDirectory() as tmp:
    p.Session, p.save_cache = _Fake, lambda c: None
    p.save_capture = lambda a, payload, s, h: captured.append(payload["banner_text"])
    p.read_secrets = lambda: ("м. Дніпро", "вул. Тестова", "1")
    p.fetch_banner = lambda s, c: p.parse_banner(REAL, c)
    cache = {}
    first = p.poll(cache)
    check("published", (first["banner_emergency"], first["banner_scope"], first["banner_error"]),
          (True, "city", None))
    check("checked_at is the poll's time", first["banner_checked_at"], first["fetched_at"])

    def boom(s, c):
        raise OSError("timed out")
    p.fetch_banner = boom
    second = p.poll(cache)
    check("a failed GET keeps the last banner", second["banner_text"], first["banner_text"])
    check("...and says why", second["banner_error"], "OSError: timed out")
    check("...not in warnings", second["warnings"], first["warnings"])
    check("...and keeps the old checked_at", second["banner_checked_at"], first["banner_checked_at"])

    p.fetch_banner = lambda s, c: None
    third = p.poll(cache)
    check("a page without the modal clears it", (third["banner_text"], third["banner_emergency"]),
          (None, False))
    check("one capture per banner change", [t and t[:12] for t in captured],
          ["За рішенням ", None])
p.Session, p.read_secrets, p.fetch_banner, p.save_cache, p.save_capture = saved


# --- 15. YASNO's per-queue status ----------------------------------------
#
# The real answer of 04.11.2026 (stabilisation schedules, every queue
# ScheduleApplies), then the same answer bent into the cases that matter.

print("\n15. YASNO status")
YASNO = json.loads((FIX / "yasno_planned_20261104.json").read_text(encoding="utf-8"))
Y_DAY = date(2026, 11, 4)


def bent(statuses, day="2026-11-04"):
    data = copy.deepcopy(YASNO)
    for q, s in statuses.items():
        data[q]["today"]["status"] = s
        data[q]["today"]["date"] = day + "T00:00:00+02:00"
    return data


v = p.yasno_verdict(YASNO, ["GPV3.1"], Y_DAY)
check("real answer: no emergency", (v["yasno_emergency"], v["yasno_status_today"],
                                     v["yasno_emergency_queues"], v["yasno_warnings"]),
      (False, "ScheduleApplies", [], []))
check("real answer: tomorrow and updatedOn ride along",
      (v["yasno_status_tomorrow"], v["yasno_updated_on"] is not None), ("WaitingForSchedule", True))
check("our queue in emergency",
      p.yasno_verdict(bent({"3.1": "EmergencyShutdowns"}), ["GPV3.1"], Y_DAY)["yasno_emergency"], True)
check("only another queue in emergency",
      p.yasno_verdict(bent({"5.2": "EmergencyShutdowns"}), ["GPV3.1"], Y_DAY)["yasno_emergency"], False)
check("a two-line house: either line counts",
      p.yasno_verdict(bent({"4.1": "EmergencyShutdowns"}), ["GPV3.1", "GPV4.1"], Y_DAY)["yasno_emergency"], True)
ALL = {q: "EmergencyShutdowns" for q in YASNO}
check("no queue known: every queue in emergency counts",
      p.yasno_verdict(bent(ALL), [], Y_DAY)["yasno_emergency"], True)
check("no queue known: some queues are not enough",
      p.yasno_verdict(bent({"3.1": "EmergencyShutdowns"}), [], Y_DAY)["yasno_emergency"], False)
check("yesterday's emergency is not today's",
      p.yasno_verdict(bent({"3.1": "EmergencyShutdowns"}, day="2026-11-03"), ["GPV3.1"], Y_DAY)["yasno_emergency"], False)
odd = p.yasno_verdict(bent({"3.1": "Blackout"}), ["GPV3.1"], Y_DAY)
check("an unknown status is a warning, not the flag",
      (odd["yasno_emergency"], len(odd["yasno_warnings"])), (False, 1))
check("our queue missing from the answer is a warning",
      len(p.yasno_verdict(YASNO, ["GPV9.9"], Y_DAY)["yasno_warnings"]), 1)
for bad in ({}, [], "<html>"):
    try:
        p.yasno_verdict(bad, ["GPV3.1"], Y_DAY)
        check("%r raises" % (bad,), "no error", "ValueError")
    except ValueError:
        check("%r raises" % (bad,), "ValueError", "ValueError")

# apply_yasno: publishes the verdict, keeps it through a failed read, and adds
# its warnings to `warnings` without repeating them.
saved_y = (p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice)
y_caps = []
p.save_yasno_capture = lambda raw, verdict, now, label=None: (
    None if label else y_caps.append(verdict["yasno_status_today"]))
p.fetch_yasno_notice = lambda: ""            # no network; the notice has its own section
NOW = datetime(2026, 11, 4, 12, 0, tzinfo=p.KYIV)
y_cache = {}
p.fetch_yasno = lambda: bent({"3.1": "EmergencyShutdowns"})
on = p.apply_yasno({"queues": ["GPV3.1"], "warnings": []}, y_cache, NOW)
check("published", (on["yasno_emergency"], on["yasno_status_today"], on["yasno_error"]),
      (True, "EmergencyShutdowns", None))
check("checked_at is the read's time", on["yasno_checked_at"], NOW.isoformat())


def y_boom():
    raise OSError("timed out")


p.fetch_yasno = y_boom
later = p.apply_yasno({"queues": ["GPV3.1"], "warnings": []}, y_cache,
                      NOW + timedelta(minutes=5))
check("a failed read keeps the last verdict", later["yasno_emergency"], True)
check("...says why", later["yasno_error"], "OSError: timed out")
check("...and keeps the old checked_at", later["yasno_checked_at"], NOW.isoformat())
p.fetch_yasno = lambda: bent({"3.1": "Blackout"})
w = p.apply_yasno({"queues": ["GPV3.1"], "warnings": ["dtek: x"]}, y_cache, NOW)
check("its warnings join DTEK's", w["warnings"][0] == "dtek: x" and len(w["warnings"]) == 2, True)
check("one capture per status change", y_caps, ["EmergencyShutdowns", "Blackout"])
p.fetch_yasno = lambda: YASNO
cleared = p.apply_yasno({"queues": ["GPV3.1"], "warnings": list(w["warnings"])}, y_cache, NOW)
check("a resolved YASNO warning goes away, DTEK's stays", cleared["warnings"], ["dtek: x"])

# A lasting YASNO warning must not make poll() capture DTEK's answer every run.
saved = (p.Session, p.read_secrets, p.fetch_banner, p.save_cache, p.save_capture)
d_caps = []
p.Session, p.save_cache = _Fake, lambda c: None
p.save_capture = lambda a, payload, s, h: d_caps.append(1)
p.read_secrets = lambda: ("м. Дніпро", "вул. Тестова", "1")
p.fetch_banner = lambda s, c: None
p.fetch_yasno = lambda: bent({"3.1": "Blackout", "3.2": "Blackout"})
d_cache = {}
for _ in range(3):
    p.apply_yasno(p.poll(d_cache), d_cache, NOW)
check("a lasting YASNO warning: one DTEK capture, not one per run", len(d_caps), 1)
p.Session, p.read_secrets, p.fetch_banner, p.save_cache, p.save_capture = saved

# --- 15b. YASNO's notice (settings.startupModalMessage) ---------------------
# 11.11.2026: every queue read ScheduleApplies while this said Dnipro was under
# emergency outages. Judged by banner_emergency(), the banner's own rules.
print("\n15b. YASNO notice")
CITY = "м. Дніпро"
NOTICE_HTML = ("<p>У&nbsp;м.&nbsp;Дніпро&nbsp;застосовуються&nbsp;екстрені&nbsp;"
               "відключення&nbsp;електроенергії.&nbsp;Тут&nbsp;графіки&nbsp;не&nbsp;"
               "діють.</p><p>У&nbsp;Дніпропетровській&nbsp;області&nbsp;діють&nbsp;"
               "графіки&nbsp;стабілізаційних&nbsp;відключень.</p>")
NOTICE = p.yasno_notice_text(NOTICE_HTML)
check("HTML -> one line per paragraph, nbsp gone", NOTICE,
      "У м. Дніпро застосовуються екстрені відключення електроенергії. Тут графіки не діють."
      "\nУ Дніпропетровській області діють графіки стабілізаційних відключень.")
check("tags, <br> and entities", p.yasno_notice_text("<div>a&amp;b<br/>c</div>"), "a&b\nc")
check("empty -> ''", p.yasno_notice_text(""), "")
check("11.11 notice -> city, emergency", p.banner_emergency(NOTICE, CITY), ("city", True))
for label, text in [
        ("region runs schedules only", "У Дніпропетровській області діють графіки "
                                       "стабілізаційних відключень."),
        # Was a flag: the splitter cut after "м.", leaving a placeless sentence.
        ("Kyiv's emergency", "У м. Київ застосовуються екстрені відключення електроенергії."),
        ("Lviv, the banner's wording", "За наказом НЕК Укренерго в м. Львів введені "
                                       "екстрені відключення."),
        ("advice", "Щоб уникнути екстрених відключень, економте електроенергію."),
        ("all-clear", "У м. Дніпро екстрені відключення скасовано.")]:
    check("%s -> no flag" % label, p.banner_emergency(text, CITY)[1], False)

n_caps = []
p.save_yasno_capture = lambda raw, verdict, now, label=None: (
    n_caps.append(label) if label else None)
p.fetch_yasno = lambda: YASNO
p.fetch_yasno_notice = lambda: NOTICE
n_cache = {}
on = p.apply_yasno({"queues": ["GPV1.1"], "warnings": []}, n_cache, NOW, CITY)
check("published", (on["yasno_notice_emergency"], on["yasno_notice_scope"],
                    on["yasno_notice_error"], on["yasno_emergency"]),
      (True, "city", None, False))
check("text and checked_at", (on["yasno_notice_text"], on["yasno_notice_checked_at"]),
      (NOTICE, NOW.isoformat()))
p.fetch_yasno_notice = y_boom
later = p.apply_yasno({"queues": ["GPV1.1"], "warnings": []}, n_cache,
                      NOW + timedelta(minutes=5), CITY)
check("a failed read keeps the notice, says why, old checked_at",
      (later["yasno_notice_emergency"], later["yasno_notice_error"],
       later["yasno_notice_checked_at"]), (True, "OSError: timed out", NOW.isoformat()))
check("...and the queue status still reads fresh on its own",
      later["yasno_checked_at"], (NOW + timedelta(minutes=5)).isoformat())
p.fetch_yasno_notice = lambda: ""
off = p.apply_yasno({"queues": ["GPV1.1"], "warnings": []}, n_cache, NOW, CITY)
check("YASNO shows no notice -> no flag, no text",
      (off["yasno_notice_emergency"], off["yasno_notice_text"]), (False, None))
check("one capture per notice change", n_caps, ["notice", "notice"])


def no_key():
    raise ValueError("YASNO settings carry no startupModalMessage")


p.fetch_yasno_notice = no_key
bad = p.apply_yasno({"queues": ["GPV1.1"], "warnings": []}, n_cache, NOW, CITY)
check("an answer without the key is an error, not 'no notice'",
      bad["yasno_notice_error"].startswith("ValueError"), True)
p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice = saved_y


# --- 16. a non-JSON answer from the AJAX endpoint --------------------------
print("\n16. non-JSON answers")


class _Resp:
    def __init__(self, body, status=200, ctype="text/html; charset=UTF-8"):
        self.body, self.status, self.headers = body, status, {"Content-Type": ctype}

    def read(self):
        return self.body


with tempfile.TemporaryDirectory() as tmp:
    p.CAPTURE_DIR = Path(tmp) / "captures"
    nj_session = p.Session({})
    queue = []
    nj_session._open = lambda req: queue.pop(0)

    queue.append(_Resp(b"<html><head><title>Please wait</title></head></html>"))
    try:
        nj_session.post([("method", "getHomeNum")])
        got = None
    except p.NotJson as exc:
        got = str(exc)
    check("an HTML page names itself", got,
          "DTEK answered 200 text/html, 52 bytes, not JSON: Please wait")
    caps = sorted(p.CAPTURE_DIR.glob("nonjson_*.txt"))
    check("...and its body is kept",
          len(caps) == 1 and caps[0].name.endswith("_getHomeNum.txt"), True)
    check("...behind the error line",
          caps[0].read_bytes().split(b"\n", 1)[1][:6] if caps else None, b"<html>")

    queue.append(_Resp(b"", ctype=None))
    try:
        nj_session.post([("method", "checkDisconUpdate")])
        got = None
    except ValueError as exc:            # still a ValueError, for refresh_schedule()
        got = str(exc)
    check("an empty body says so", got, "DTEK answered 200 no type, 0 bytes, not JSON")

    for i in range(p.NONJSON_KEEP + 3):
        p.save_nonjson_capture(b"x", "m", "e", datetime(2026, 11, 4, 22, i, tzinfo=KYIV))
    check("keeps the last %d" % p.NONJSON_KEEP,
          len(list(p.CAPTURE_DIR.glob("nonjson_*.txt"))), p.NONJSON_KEEP)
    check("...apart from DTEK's own captures", list(p.CAPTURE_DIR.glob("*.json")), [])

    sleeps, saved_sleep = [], p.time.sleep
    p.time.sleep = sleeps.append
    good = json.dumps({"result": True, "data": {"1": entry(["GPV3.1"])}}).encode()
    queue[:] = [_Resp(b"<html></html>"), _Resp(good, ctype="application/json")]
    e, _ = p.fetch_entry(nj_session, "c", "s", "1")
    check("one non-JSON answer: retried and read", e["sub_type_reason"], ["GPV3.1"])
    check("...after the pause", sleeps, [p.RETRY_PAUSE])
    queue[:] = [_Resp(b"<html></html>"), _Resp(b"<html></html>")]
    try:
        p.fetch_entry(nj_session, "c", "s", "1")
        got = None
    except p.NotJson:
        got = "NotJson"
    check("two in a row: the poll fails, no third try", (got, queue), ("NotJson", []))
    p.time.sleep = saved_sleep


# --- 17. outage-only getHomeNum answers (26.11.2026) ----------------------
print("\n17. outage-only getHomeNum answers")
OUTAGE_ENTRY = {
    "sub_type": p.EMERGENCY_SUB_TYPE,
    "start_date": "12:39 26.11.2026",
    "end_date": "15:53 26.11.2026",
    "type": "2",
    "sub_type_reason": [],
    "voluntarily": None,
    "cek": None,
}
check("active entries with empty sub_type_reason -> outage-only",
      p.outage_only_street({"10": OUTAGE_ENTRY, "11": OUTAGE_ENTRY}), True)
check("empty dict -> outage-only", p.outage_only_street({}), True)
check("empty list -> outage-only", p.outage_only_street([]), True)
check("inactive entry (even without queues) -> full roster",
      p.outage_only_street({"10": OUTAGE_ENTRY, "11": entry([])}), False)
check("active entries carrying queues -> full roster",
      p.outage_only_street({"10": dict(OUTAGE_ENTRY, sub_type_reason=["GPV3.1"])}), False)
check("None -> False", p.outage_only_street(None), False)


class _OutageOnlySession:
    def __init__(self, payload):
        self.payload = payload
        self.bootstrapped = True

    def post(self, _fields):
        return self.payload

    def bootstrap(self):
        pass


oo_answer = {
    "result": True,
    "data": {"10": OUTAGE_ENTRY, "11": OUTAGE_ENTRY},
    "showCurOutageParam": True,
    "showCurSchedule": True,
    "showTableSchedule": True,
    "showTablePlan": False,
    "showTableFact": True,
    "showUserGroup": False,
    "updateTimestamp": "14:32 26.11.2026",
}
oo_entry, _ = p.fetch_entry(_OutageOnlySession(oo_answer), "м. Дніпро", "вул. Тестова", "1")
check("absent house on outage-only street returns empty entry", oo_entry["sub_type_reason"], [])
fact_with_sched = fact_from({today: {"GPV1.1": day(["yes"] * 10 + ["no"] * 4 + ["yes"] * 10)}})
oo_resolved = p.resolve(oo_entry, oo_answer, fact_with_sched, preset,
                        datetime(2026, 6, 10, 12, 0, tzinfo=KYIV))
check("outage-only absent house status", p.status_for(oo_resolved), "ok")
check("outage-only absent house outage_active", oo_resolved["outage_active"], False)
check("outage-only absent house keeps queues empty", oo_resolved["queues"], [])
check("outage-only absent house does not apply cached/fact schedule",
      oo_resolved["schedule_in_effect"], False)
check("outage-only absent house has no drift warnings", oo_resolved["warnings"], [])

empty_answer = {"result": True, "data": [], "updateTimestamp": "14:32 26.11.2026"}
empty_entry, _ = p.fetch_entry(_OutageOnlySession(empty_answer), "м. Дніпро", "вул. Тестова", "1")
check("absent house when data=[] resolves to ok",
      p.status_for(p.resolve(empty_entry, empty_answer, fact_with_sched, preset,
                             datetime(2026, 6, 10, 12, 0, tzinfo=KYIV))), "ok")

for label, bad_data in [
    ("inactive houses present", {"10": OUTAGE_ENTRY, "11": entry([])}),
    ("sub_type_reason populated", {"10": dict(OUTAGE_ENTRY, sub_type_reason=["GPV1.1"])}),
]:
    try:
        p.fetch_entry(_OutageOnlySession({"result": True, "data": bad_data}),
                      "м. Дніпро", "вул. Тестова", "1")
        got = "no error"
    except RuntimeError as exc:
        got = "no house" in str(exc)
    check("absent house with %s still raises RuntimeError" % label, got, True)


# --- 18. dynamic all_queues (18 queues, 12 queues, YASNO merge) -------------
print("\n18. all_queues across 12 and 18 queues + YASNO merge")
q18_day = {f"GPV{i}.1": day(["yes"] * (i % 12) + ["no"] * 4 + ["yes"] * (20 - (i % 12)))
           for i in range(1, 19)}
q18_day["GPV1001.1"] = day(["no"] * 24)  # CEK queue must stay separate for a DTEK house
fact18 = fact_from({today: q18_day, today + timedelta(days=1): {"GPV14.1": day(["yes"] * 24)}})
r18 = p.resolve(entry(["GPV14.1"]), {}, fact18, {"sch_names": {"GPV14.1": "Черга 14.1"}},
                datetime(2026, 6, 10, 12, 0, tzinfo=KYIV))
check("18 DTEK queues present, CEK excluded", len(r18["all_queues"]), 18)
check("queues sorted numerically (2.1 before 10.1, 14.1 present)",
      [list(r18["all_queues"].keys())[1], list(r18["all_queues"].keys())[9], "14.1" in r18["all_queues"]],
      ["2.1", "10.1", True])
check("14.1 today string populated", len(r18["all_queues"]["14.1"]["t"]), 24)

# YASNO slots -> 24-char string (including half hours)
slot_day = p.yasno_slots_to_day({
    "date": "2026-11-04T00:00:00+02:00",
    "status": "ScheduleApplies",
    "slots": [{"start": 90, "end": 330, "type": "Definite"}],
}, date(2026, 11, 4))
check("YASNO 01:30-05:30 Definite -> s,n,n,n,f", slot_day, "ysnnnf" + "y" * 18)
check("YASNO WaitingForSchedule -> None",
      p.yasno_slots_to_day({"date": "2026-11-04T00:00:00+02:00", "status": "WaitingForSchedule",
                            "slots": [{"start": 0, "end": 60, "type": "Definite"}]},
                           date(2026, 11, 4)), None)

# apply_yasno merges EmergencyShutdowns and slot schedules even when fact.data is empty
y18_raw = {
    f"{i}.1": {
        "today": {"date": "2026-11-26T00:00:00+02:00",
                  "status": "EmergencyShutdowns" if i == 8 else "ScheduleApplies",
                  "slots": [{"start": 600, "end": 960, "type": "Definite"}]},
        "tomorrow": {"date": "2026-11-27T00:00:00+02:00", "status": "WaitingForSchedule", "slots": []},
    }
    for i in range(1, 19)
}
saved_y18 = (p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice)
p.fetch_yasno = lambda: y18_raw
p.save_yasno_capture = lambda raw, verdict, now: None
p.fetch_yasno_notice = lambda: ""
try:
    pl18 = p.resolve(entry(["GPV14.1"]), {}, {"data": [], "update": "24.07.2026 08:30"},
                     {"sch_names": {"GPV14.1": "Черга 14.1"}},
                     datetime(2026, 11, 26, 12, 0, tzinfo=KYIV))
    p.apply_yasno(pl18, {}, datetime(2026, 11, 26, 12, 0, tzinfo=KYIV), "м. Дніпро")
finally:
    p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice = saved_y18
check("apply_yasno populates all 18 queues when fact is empty", len(pl18["all_queues"]), 18)
check("queue 8.1 marked EmergencyShutdowns", pl18["all_queues"]["8.1"].get("y"), "EmergencyShutdowns")
check("queue 14.1 got slot schedule fallback", pl18["all_queues"]["14.1"].get("t"),
      "y" * 10 + "n" * 6 + "y" * 8)
check("serialized all_queues fits well inside HA 16KB limit",
      len(json.dumps(pl18["all_queues"], separators=(",", ":"))) < 12000, True)


# --- 19. YASNO schedule fallback when DTEK is stale + polite DTEK backoff ---
print("\n19. YASNO schedule fallback when DTEK is stale + polite DTEK backoff")
import urllib.error  # noqa: E402

DEC2_NOW = datetime(2026, 12, 2, 16, 21, tzinfo=KYIV)
DEC5_NOW = datetime(2026, 12, 5, 3, 15, tzinfo=KYIV)

stale_payload = {
    "status": "stale",
    "stale": True,
    "error": "HTTPError: HTTP Error 403: Forbidden",
    "fetched_at": DEC2_NOW.isoformat(),
    "queue": "13.1",
    "queues": ["GPV13.1"],
    "cek": False,
    "warnings": [],
    "outage_active": True,
    "outage_type": "2",
    "outage_reason": "Аварійне відключення",
    "outage_start": "2026-12-02T14:00:00+02:00",
    "outage_end": "2026-12-02T18:00:00+02:00",
    "outage_start_raw": "14:00 02.12.2026",
    "outage_end_raw": "18:00 02.12.2026",
    "street_outages": 10,
    "street_houses": 200,
    "schedule_in_effect": True,
    "schedule_visible": True,
    "schedule_update": "02.12.2026 15:23",
    "today": "n" * 24,
    "tomorrow": None,
    "now_state": "no",
    "next_outage_start": None,
    "next_outage_end": "2026-12-02T22:30:00+02:00",
    "windows": [],
    "all_queues": {
        "13.1": {"t": "n" * 24, "w": ["y" * 24] * 7, "y": "ScheduleApplies"},
        "14.1": {"t": "n" * 24, "y": "ScheduleApplies"},
    },
}

dec5_yasno = {
    "1.1": {
        "today": {"date": "2026-12-05T00:00:00+02:00", "status": "ScheduleApplies",
                  "slots": [{"start": 60, "end": 180, "type": "Definite"}]},
        "tomorrow": {"date": "2026-12-06T00:00:00+02:00", "status": "WaitingForSchedule", "slots": []},
    },
    "13.1": {
        "today": {"date": "2026-12-05T00:00:00+02:00", "status": "ScheduleApplies",
                  "slots": [{"start": 480, "end": 690, "type": "Definite"}]},  # 08:00-11:30
        "tomorrow": {"date": "2026-12-06T00:00:00+02:00", "status": "ScheduleApplies",
                     "slots": [{"start": 0, "end": 120, "type": "Definite"}]},  # 00:00-02:00
        "updatedOn": "2026-12-04T20:45:02+00:00",
    },
    "14.1": {
        "today": {"date": "2026-12-05T00:00:00+02:00", "status": "ScheduleApplies",
                  "slots": [{"start": 120, "end": 300, "type": "Definite"}]},
        "tomorrow": {"date": "2026-12-06T00:00:00+02:00", "status": "WaitingForSchedule", "slots": []},
    },
}

saved_y19 = (p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice)
try:
    fb_cache = {}
    p.fetch_yasno = lambda: dec5_yasno
    p.save_yasno_capture = lambda raw, verdict, now: None
    p.fetch_yasno_notice = lambda: ""

    fb = p.apply_yasno(copy.deepcopy(stale_payload), fb_cache, DEC5_NOW, "м. Дніпро")
    check("fallback sets schedule_source to yasno", fb["schedule_source"], "yasno")
    check("fallback replaces stale Dec 2 today with Dec 5 YASNO",
          fb["today"], "y" * 8 + "nnnf" + "y" * 12)
    check("fallback replaces tomorrow with Dec 6 YASNO", fb["tomorrow"], "nn" + "y" * 22)
    check("fallback computes now_state at 03:15", fb["now_state"], "yes")
    check("fallback computes next_outage_start", fb["next_outage_start"], "2026-12-05T08:00:00+02:00")
    check("fallback computes next_outage_end", fb["next_outage_end"], "2026-12-05T11:30:00+02:00")
    check("fallback updates all_queues[13.1] and keeps weekly w",
          (fb["all_queues"]["13.1"].get("t"), len(fb["all_queues"]["13.1"].get("w") or [])),
          ("y" * 8 + "nnnf" + "y" * 12, 7))
    check("fallback clears Dec 2 DTEK outage_active after >3h", fb["outage_active"], False)
    check("fallback clears outdated DTEK reason", fb["outage_reason"], None)

    # Same-day transient YASNO timeout must keep today's cached Dec 5 YASNO schedule.
    p.fetch_yasno = y_boom
    fb_same_day = p.apply_yasno(copy.deepcopy(stale_payload), fb_cache,
                                DEC5_NOW + timedelta(minutes=10), "м. Дніпро")
    check("same-day YASNO hiccup keeps cached Dec 5 schedule",
          (fb_same_day["schedule_source"], fb_same_day["today"]),
          ("yasno", "y" * 8 + "nnnf" + "y" * 12))

    # Multi-line merge in YASNO fallback (1.1 dark 01-03 + 13.1 dark 08-11:30)
    multi = copy.deepcopy(stale_payload)
    multi["queues"] = ["GPV1.1", "GPV13.1"]
    p.fetch_yasno = lambda: dec5_yasno
    fb_multi = p.apply_yasno(multi, {}, DEC5_NOW, "м. Дніпро")
    check("multi-line YASNO fallback merges both queues",
          fb_multi["today"], "ynnyyyyy" + "nnnf" + "y" * 12)
finally:
    p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice = saved_y19

# Backoff helpers: WAF vs transient errors
b_cache = {}
err_403 = urllib.error.HTTPError(p.SHUTDOWNS_URL, 403, "Forbidden", {}, None)
p.record_dtek_failure(b_cache, err_403, DEC5_NOW)
check("first 403 backs off 15 min", b_cache["dtek_backoff_until"],
      (DEC5_NOW + timedelta(minutes=15)).isoformat())
check("backoff_active true inside window", p.backoff_active(b_cache, "dtek_backoff_until",
      DEC5_NOW + timedelta(minutes=5)), True)
check("backoff_active false after deadline", p.backoff_active(b_cache, "dtek_backoff_until",
      DEC5_NOW + timedelta(minutes=16)), False)
p.record_dtek_failure(b_cache, p.NotJson(200, "text/html", b"<html><title>Incapsula</title></html>"), DEC5_NOW)
check("second WAF error backs off 30 min", b_cache["dtek_backoff_until"],
      (DEC5_NOW + timedelta(minutes=30)).isoformat())
p.clear_dtek_backoff(b_cache)
check("clear_dtek_backoff resets counters",
      (b_cache["dtek_fail_count"], b_cache["dtek_backoff_until"]), (0, None))

t_cache = {}
p.record_dtek_failure(t_cache, OSError("timed out"), DEC5_NOW)
check("first transient timeout does not set backoff", t_cache["dtek_backoff_until"], None)
p.record_dtek_failure(t_cache, OSError("timed out"), DEC5_NOW + timedelta(minutes=5))
check("second transient timeout backs off 15 min", t_cache["dtek_backoff_until"],
      (DEC5_NOW + timedelta(minutes=20)).isoformat())

# Banner WAF 403 backs off GET /ua cleanly
saved_b = (p.Session, p.read_secrets, p.fetch_banner, p.save_cache, p.save_capture)
banner_calls = []
try:
    p.Session, p.save_cache = _Fake, lambda c: None
    p.save_capture = lambda a, payload, s, h: None
    p.read_secrets = lambda: ("м. Дніпро", "вул. Тестова", "1")

    def banner_403(_s, _c):
        banner_calls.append(1)
        raise urllib.error.HTTPError(p.BANNER_URL, 403, "Forbidden", {}, None)

    p.fetch_banner = banner_403
    bc = {}
    p.poll(bc)
    p.poll(bc)
    check("banner 403 skipped during backoff on second poll", len(banner_calls), 1)
finally:
    p.Session, p.read_secrets, p.fetch_banner, p.save_cache, p.save_capture = saved_b

# Cold-start and long-stale YASNO address-to-queue fallback
saved_addr = (p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice, p.fetch_yasno_address_queue)
addr_calls = []
try:
    p.fetch_yasno = lambda: dec5_yasno
    p.save_yasno_capture = lambda raw, verdict, now: None
    p.fetch_yasno_notice = lambda: ""

    def fake_addr_q(city, street, house):
        addr_calls.append((city, street, house))
        return "13.1"

    p.fetch_yasno_address_queue = fake_addr_q

    # 1. Cold start: no last_good (empty payload with stale=True)
    cold_cache = {}
    cold_in = {"status": "error", "stale": True, "error": "HTTPError: HTTP Error 403: Forbidden",
               "fetched_at": None}
    cold_out = p.apply_yasno(cold_in, cold_cache, DEC5_NOW, "м. Дніпро", "вул. Шевченка Тараса", "1")
    check("cold start resolves queue 13.1 and sets address",
          (cold_out.get("address"), cold_out.get("queue"), cold_out.get("queues"),
           cold_out.get("schedule_in_effect"), cold_out.get("schedule_source")),
          ("вул. Шевченка Тараса, 1", "13.1", ["GPV13.1"], True, "yasno"))
    check("cold start populates today & yasno_updated_on for resolved queue",
          (cold_out.get("today"), cold_out.get("yasno_status_today"), cold_out.get("schedule_update")),
          ("y" * 8 + "nnnf" + "y" * 12, "ScheduleApplies", "04.12.2026 22:45"))
    check("cold start called fetch_yasno_address_queue once", len(addr_calls), 1)

    # 2. Long-stale cache (>24h old) with old queue 1.1 and old week/week_in_effect updates to 13.1
    long_stale_payload = copy.deepcopy(stale_payload)
    long_stale_payload["queue"] = "1.1"
    long_stale_payload["queue_code"] = "GPV1.1"
    long_stale_payload["queues"] = ["GPV1.1"]
    long_stale_payload["week"] = ["y" * 24] * 7
    long_stale_payload["week_in_effect"] = True
    long_stale_payload["fetched_at"] = (DEC5_NOW - timedelta(days=10)).isoformat()
    ls_cache = {}
    ls_out = p.apply_yasno(long_stale_payload, ls_cache, DEC5_NOW, "м. Дніпро", "вул. Шевченка Тараса", "1")
    check("long-stale cache updates queue from 1.1 to 13.1 and clears stale week",
          (ls_out.get("queue"), ls_out.get("week"), ls_out.get("week_in_effect"),
           ls_out.get("today"), ls_out.get("schedule_source")),
          ("13.1", None, False, "y" * 8 + "nnnf" + "y" * 12, "yasno"))
    check("long-stale cache called fetch_yasno_address_queue once", len(addr_calls), 2)

    # Second call within 12h uses cache
    ls_out2 = p.apply_yasno(copy.deepcopy(long_stale_payload), ls_cache,
                            DEC5_NOW + timedelta(hours=2), "м. Дніпро", "вул. Шевченка Тараса", "1")
    check("cached address queue avoids extra lookup within 12h",
          (ls_out2.get("queue"), len(addr_calls)), ("13.1", 2))

    # 3. Fresh DTEK (stale=False) never calls fetch_yasno_address_queue
    fresh_payload = copy.deepcopy(stale_payload)
    fresh_payload["stale"] = False
    fresh_payload["queues"] = []
    fresh_payload["fetched_at"] = DEC5_NOW.isoformat()
    p.apply_yasno(fresh_payload, {}, DEC5_NOW, "м. Дніпро", "вул. Шевченка Тараса", "1")
    check("fresh DTEK poll never calls fetch_yasno_address_queue", len(addr_calls), 2)
finally:
    p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice, p.fetch_yasno_address_queue = saved_addr

# Street word-order & prefix matching in fetch_yasno_address_queue
saved_get = p._yasno_addr_get
try:
    def fake_yasno_get(ep, params):
        if ep == "cities":
            return [{"id": 99, "value": "м. Дніпро"}]
        if ep == "streets":
            if params["query"] == "Шевченка":
                return [{"id": 555, "value": "вул. Тараса Шевченка"}]
            return []
        if ep == "houses":
            return [{"id": 777, "value": "1"}]
        if ep == "group":
            return {"group": 13, "subgroup": 1}
        return None
    p._yasno_addr_get = fake_yasno_get
    check("fetch_yasno_address_queue matches reversed street word order",
          p.fetch_yasno_address_queue("м. Дніпро", "вул. Шевченка Тараса", "1"), "13.1")
finally:
    p._yasno_addr_get = saved_get


# --- 20. DTEK Telegram bot fallback (MeterBots /dtek/bot/state) -------------
print("\n20. DTEK Telegram bot outage overlay and strict outage_end expiry")
saved_bot = p.fetch_dtek_bot
try:
    bot_t0 = datetime(2026, 12, 6, 19, 30, tzinfo=KYIV)
    bot_end = datetime(2026, 12, 6, 23, 6, tzinfo=KYIV)
    bot_resp = {
        "ok": True,
        "bot": "DTEKDniprovskiElektromerezhiBot",
        "listener_connected": True,
        "authorized": True,
        "last_msg_id": 414555,
        "last_event_at": "2026-12-06T19:28:56+02:00",
        "outage_active": True,
        "event_kind": "start",
        "outage_type": "2",
        "outage_reason": "Аварійні ремонтні роботи",
        "outage_start": "2026-12-06T19:28:56+02:00",
        "outage_end": bot_end.isoformat(),
        "outage_start_raw": "19:28 06.12.2026",
        "outage_end_raw": "23:06 06.12.2026",
    }
    p.fetch_dtek_bot = lambda url, tok: dict(bot_resp)

    # 1. Stale website + active bot push -> overlays outage and keeps stale=True
    b_cache = {}
    st_in = copy.deepcopy(stale_payload)
    st_in["outage_active"] = False
    st_in["outage_reason"] = None
    st_in["outage_start"] = None
    st_in["outage_end"] = None
    b_out = p.apply_dtek_bot(copy.deepcopy(st_in), b_cache, bot_t0, "http://192.0.2.10:8770/dtek/bot/state", "tok")
    check("bot overlay activates outage while keeping stale=True",
          (b_out["stale"], b_out["status"], b_out["outage_active"], b_out["outage_source"],
           b_out["outage_reason"], b_out["outage_end"], b_out["bot_connected"]),
          (True, "outage_emergency", True, "dtek_bot",
           "Аварійні ремонтні роботи", bot_end.isoformat(), True))
    check("bot overlay clears website-only street counts",
          (b_out["street_outages"], b_out["street_houses"]), (None, None))

    # 2. Strict expiry at now == outage_end (23:06:00) -> clears to stale / False
    bot_resp["outage_active"] = False
    b_exp = p.apply_dtek_bot(copy.deepcopy(b_out), b_cache, bot_end,
                             "http://192.0.2.10:8770/dtek/bot/state", "tok")
    check("bot outage clears strictly at outage_end",
          (b_exp["status"], b_exp["outage_active"], b_exp["outage_source"],
           b_exp["outage_reason"], b_exp["outage_end"]),
          ("stale", False, None, None, None))

    # 3. Late extension re-activates outage after previous end elapsed
    bot_ext_end = datetime(2026, 12, 7, 1, 0, tzinfo=KYIV)
    bot_resp.update({
        "outage_active": True,
        "event_kind": "extended",
        "outage_end": bot_ext_end.isoformat(),
        "outage_end_raw": "01:00 07.12.2026",
    })
    b_re = p.apply_dtek_bot(copy.deepcopy(b_exp), b_cache, bot_end + timedelta(minutes=15),
                            "http://192.0.2.10:8770/dtek/bot/state", "tok")
    check("late extension re-activates bot outage",
          (b_re["status"], b_re["outage_active"], b_re["outage_end"]),
          ("outage_emergency", True, bot_ext_end.isoformat()))

    # 4. Cached bot outage survives a transient MeterBots fetch failure until outage_end
    def bot_down(_u, _t):
        raise OSError("connection refused")

    p.fetch_dtek_bot = bot_down
    b_hiccup = p.apply_dtek_bot(copy.deepcopy(st_in), b_cache, bot_end + timedelta(minutes=20),
                                "http://192.0.2.10:8770/dtek/bot/state", "tok")
    check("cached bot outage stays active across transient MeterBots error",
          (b_hiccup["outage_active"], b_hiccup["outage_source"], bool(b_hiccup["bot_error"])),
          (True, "dtek_bot", True))
    # ...and still expires strictly at bot_ext_end even if MeterBots is offline
    b_hiccup_exp = p.apply_dtek_bot(copy.deepcopy(b_hiccup), b_cache, bot_ext_end,
                                    "http://192.0.2.10:8770/dtek/bot/state", "tok")
    check("cached bot outage still expires strictly at outage_end",
          (b_hiccup_exp["status"], b_hiccup_exp["outage_active"], b_hiccup_exp["outage_source"]),
          ("stale", False, None))

    # 5. Live website (stale=False) stays authoritative over bot state
    p.fetch_dtek_bot = lambda url, tok: dict(bot_resp)
    live_in = copy.deepcopy(stale_payload)
    live_in["stale"] = False
    live_in["status"] = "ok"
    live_in["outage_active"] = False
    live_in["outage_reason"] = None
    live_in["outage_end"] = None
    b_live = p.apply_dtek_bot(live_in, {}, bot_t0, "http://192.0.2.10:8770/dtek/bot/state", "tok")
    check("live website outage_active=False wins over bot state",
          (b_live["outage_active"], b_live["outage_source"], b_live["bot_connected"]),
          (False, None, True))

    # 6. Unconfigured (portable bundle / no secrets) leaves everything untouched & null,
    #    and clears any prior dtek_bot overlay if bot was unconfigured later.
    b_unconf = p.apply_dtek_bot(copy.deepcopy(st_in), {}, bot_t0, None, None)
    check("unconfigured bot sets neutral null fields",
          (b_unconf["outage_active"], b_unconf["outage_source"],
           b_unconf["bot_connected"], b_unconf["bot_checked_at"], b_unconf["bot_error"]),
          (False, None, None, None, None))
    b_unconf_prev = p.apply_dtek_bot(copy.deepcopy(b_out), {}, bot_t0, None, None)
    check("unconfigured bot clears prior dtek_bot overlay",
          (b_unconf_prev["status"], b_unconf_prev["outage_active"], b_unconf_prev["outage_source"]),
          ("stale", False, None))
finally:
    p.fetch_dtek_bot = saved_bot


# --- 21. YASNO midnight rollover (00:02 lag before `today` flips) -----------
print("\n21. YASNO midnight rollover")
ROLLOVER_NOW = datetime(2026, 12, 10, 0, 2, tzinfo=KYIV)
roll_yasno = {
    f"{i}.1": {
        "today": {
            "date": "2026-12-09T00:00:00+02:00",
            "status": "EmergencyShutdowns",
            "slots": [{"start": 0, "end": 180, "type": "Definite"}],
        },
        "tomorrow": {
            "date": "2026-12-10T00:00:00+02:00",
            "status": "ScheduleApplies",
            "slots": [{"start": 60, "end": 450, "type": "Definite"}] if i == 13 else [],
        },
        "updatedOn": "2026-12-09T20:15:02+00:00",
    }
    for i in range(1, 19)
}
yq_roll = p.yasno_all_queues(roll_yasno, ROLLOVER_NOW.date())
check("yasno_all_queues picks Dec 10 from `tomorrow` block at 00:02",
      (yq_roll["13.1"].get("y"), yq_roll["13.1"].get("t"),
       "m" in yq_roll["13.1"], "yt" in yq_roll["13.1"]),
      ("ScheduleApplies", "ynnnnnnf" + "y" * 16, False, False))

v_roll = p.yasno_verdict(roll_yasno, ["GPV13.1"], ROLLOVER_NOW.date())
check("yasno_verdict uses Dec 10 block and ignores Dec 9 EmergencyShutdowns",
      (v_roll["yasno_emergency"], v_roll["yasno_status_today"], v_roll["yasno_status_tomorrow"]),
      (False, "ScheduleApplies", None))

roll_yasno_emerg = copy.deepcopy(roll_yasno)
roll_yasno_emerg["13.1"]["tomorrow"]["status"] = "EmergencyShutdowns"
v_roll_em = p.yasno_verdict(roll_yasno_emerg, ["GPV13.1"], ROLLOVER_NOW.date())
check("yasno_verdict detects EmergencyShutdowns when Dec 10 block carries it",
      (v_roll_em["yasno_emergency"], v_roll_em["yasno_status_today"]),
      (True, "EmergencyShutdowns"))

saved_y21 = (p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice)
p.fetch_yasno = lambda: roll_yasno
p.save_yasno_capture = lambda raw, verdict, now, label=None: None
p.fetch_yasno_notice = lambda: ""
try:
    roll_in = copy.deepcopy(stale_payload)
    roll_in["fetched_at"] = "2026-12-02T16:21:50+02:00"
    roll_in["today"] = "nnnnfyynnnnnnfyynnnnnnfy"
    roll_in["tomorrow"] = "ynnnnnnf" + "y" * 16
    roll_out = p.apply_yasno(roll_in, {}, ROLLOVER_NOW, "м. Дніпро")
    check("apply_yasno keeps schedule active across 00:02 rollover",
          (roll_out["schedule_in_effect"], roll_out["schedule_source"],
           roll_out["today"], roll_out["tomorrow"],
           roll_out["next_outage_start"], roll_out["next_outage_end"]),
          (True, "yasno", "ynnnnnnf" + "y" * 16, None,
           "2026-12-10T01:00:00+02:00", "2026-12-10T07:30:00+02:00"))
finally:
    p.fetch_yasno, p.save_yasno_capture, p.fetch_yasno_notice = saved_y21


print("\n%s" % ("FAILED: " + ", ".join(FAILED) if FAILED else "all checks passed"))
sys.exit(1 if FAILED else 0)
