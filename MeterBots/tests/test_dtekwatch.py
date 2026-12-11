"""service/dtekwatch.py against the real @DTEKDniprovskiElektromerezhiBot pushes
from 2026-12-05 and 2026-12-06, plus expiry, extension, dedup, catch-up and
webhook retry tests. No Telethon or external network needed.

    python tests/test_dtekwatch.py
"""
import asyncio
import http.server
import json
import os
import pathlib
import sys
import tempfile
import threading
import types
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from service import dtekwatch  # noqa: E402

KYIV = ZoneInfo("Europe/Kyiv")
checks = 0


def check(name, got, want):
    global checks
    checks += 1
    cond = got == want
    print("  %s %s %s" % ("ok  " if cond else "FAIL", name, "" if cond else "got=%r want=%r" % (got, want)))
    if not cond:
        sys.exit(1)


# Real message shapes captured from @DTEKDniprovskiElektromerezhiBot on 05-06.12.2026 (address anonymized).
MSG_DEC5_START = (
    "За адресою м. Дніпро, вул. Тестова, 1 в даний момент відсутня електроенергія.\n"
    "Причина: Аварійні ремонтні роботи.\n"
    "Орієнтовний час відновлення електроенергії – до 20:12 05.12.2026.\n\n"
    "Оберіть потрібний розділ, натиснувши кнопку нижче👇"
)
MSG_DEC5_EXTENDED = (
    "Шановний клієнт! На жаль, для відновлення електропостачання за адресою "
    "м. Дніпро, вул. Тестова, 1 необхідно більше часу. Плануємо завершити "
    "роботи до 00:12 06.12.2026. Дякуємо за розуміння і просимо вибачення за "
    "тимчасові незручності.\n\n"
    "Оберіть потрібний розділ, натиснувши кнопку нижче👇"
)
MSG_DEC6_MORNING = (
    "За адресою м. Дніпро, вул. Тестова, 1 в даний момент відсутня електроенергія.\n"
    "Причина: Аварійні ремонтні роботи.\n"
    "Орієнтовний час відновлення електроенергії – до 13:12 06.12.2026.\n\n"
    "Оберіть потрібний розділ, натиснувши кнопку нижче👇"
)
MSG_DEC6_EVENING = (
    "За адресою м. Дніпро, вул. Тестова, 1 в даний момент відсутня електроенергія.\n"
    "Причина: Аварійні ремонтні роботи.\n"
    "Орієнтовний час відновлення електроенергії – до 23:06 06.12.2026.\n\n"
    "Оберіть потрібний розділ, натиснувши кнопку нижче👇"
)
MSG_PLANNED = (
    "За адресою м. Дніпро, вул. Тестова, 1 в даний момент відсутня електроенергія.\n"
    "Причина: Планові ремонтні роботи.\n"
    "Орієнтовний час відновлення електроенергії – до 17:00 07.12.2026.\n\n"
    "Оберіть потрібний розділ, натиснувши кнопку нижче👇"
)
MSG_NOISE_MENU = "Оберіть потрібний розділ, натиснувши кнопку нижче👇"
MSG_NOISE_METER = (
    "Листопад добігає кінця — саме час передати покази лічильника 🍁\n\n"
    "Передайте дані з 29 листопада по 3 грудня, щоб отримати рахунок від постачальника."
)
MSG_NOISE_HOLIDAY = "З Новим роком ✨\n\nБажаємо, щоб новий рік приніс у ваші домівки мир, світло і тепло."
MSG_CLEARED_REPLY = (
    "За Вашою адресою наразі не зафіксовано відключень. Імовірно, виникла аварійна "
    "ситуація та інформація з'явиться трошки пізніше."
)
MSG_CLEARED_DONE = "Аварійні роботи завершено, електропостачання відновлено."


print("parsing real DTEK bot messages")
t_dec5_start = datetime(2026, 12, 5, 16, 35, 5, tzinfo=KYIV)
p1 = dtekwatch.parse_message(MSG_DEC5_START, t_dec5_start, msg_id=414456)
check("Dec 5 start parsed", p1 is not None and p1["kind"] == "start", True)
check("Dec 5 start strips trailing dot on reason", p1["outage_reason"], "Аварійні ремонтні роботи")
check("Dec 5 start outage_type is 2 (emergency)", p1["outage_type"], "2")
check("Dec 5 start outage_start ISO", p1["outage_start"], "2026-12-05T16:35:05+02:00")
check("Dec 5 start outage_end ISO", p1["outage_end"], "2026-12-05T20:12:00+02:00")
check("Dec 5 start strips menu prompt from raw_text",
      "Оберіть потрібний розділ" not in p1["raw_text"], True)

t_dec5_ext = datetime(2026, 12, 5, 20, 32, 26, tzinfo=KYIV)
p2 = dtekwatch.parse_message(MSG_DEC5_EXTENDED, t_dec5_ext, msg_id=414466)
check("Dec 5 extended parsed (not misclassified as cleared)",
      p2 is not None and p2["kind"] == "extended", True)
check("Dec 5 extended end ISO", p2["outage_end"], "2026-12-06T00:12:00+02:00")

t_dec6_morn = datetime(2026, 12, 6, 9, 32, 58, tzinfo=KYIV)
p3 = dtekwatch.parse_message(MSG_DEC6_MORNING, t_dec6_morn, msg_id=414474)
check("Dec 6 morning start parsed", p3["outage_end"], "2026-12-06T13:12:00+02:00")

t_dec6_eve = datetime(2026, 12, 6, 19, 28, 56, tzinfo=KYIV)
p4 = dtekwatch.parse_message(MSG_DEC6_EVENING, t_dec6_eve, msg_id=414555)
check("Dec 6 evening start parsed", p4["outage_end"], "2026-12-06T23:06:00+02:00")

p_plan = dtekwatch.parse_message(MSG_PLANNED, datetime(2026, 12, 7, 9, 0, tzinfo=KYIV), msg_id=414600)
check("planned works mapped to outage_type 1",
      (p_plan["kind"], p_plan["outage_type"], p_plan["outage_reason"]),
      ("start", "1", "Планові ремонтні роботи"))

for label, raw in [("menu", MSG_NOISE_MENU), ("meter reminder", MSG_NOISE_METER), ("holiday", MSG_NOISE_HOLIDAY)]:
    check("noise ignored: " + label, dtekwatch.parse_message(raw, t_dec6_eve), None)

for label, raw in [("no outages reply", MSG_CLEARED_REPLY), ("works finished", MSG_CLEARED_DONE)]:
    pc = dtekwatch.parse_message(raw, t_dec6_eve)
    check("defensive clear parsed: " + label, pc is not None and pc["kind"] == "cleared", True)


print("store expiry, late extension, dedup, and persistence")
tmp = pathlib.Path(tempfile.mkdtemp())
state_file = tmp / "dtek_bot_state.json"
store = dtekwatch.DtekStore(state_file)

# 1. Start at 16:35 until 20:12
changed, snap = store.apply_message(MSG_DEC5_START, t_dec5_start, 414456, now=t_dec5_start + timedelta(minutes=1))
check("start marks changed=True and active=True",
      (changed, snap["outage_active"], snap["outage_end"]),
      (True, True, "2026-12-05T20:12:00+02:00"))

# 2. Dedup same or older msg_id
changed_dup, _ = store.apply_message(MSG_DEC5_START, t_dec5_start, 414456, now=t_dec5_start + timedelta(minutes=2))
check("duplicate msg_id returns changed=False", changed_dup, False)

# 3. Noise advances last_msg_id without disturbing active outage
changed_noise, snap_noise = store.apply_message(
    MSG_NOISE_HOLIDAY, t_dec5_start + timedelta(minutes=5), 414460, now=t_dec5_start + timedelta(minutes=6))
check("noise leaves active outage intact and advances last_msg_id",
      (changed_noise, snap_noise["outage_active"], snap_noise["last_msg_id"]),
      (False, True, 414460))

# 4. At 20:12:00 exact expiry -> outage_active becomes False
snap_exp = store.snapshot(now=datetime(2026, 12, 5, 20, 12, 0, tzinfo=KYIV), listener_connected=True, authorized=True)
check("expired at exact 20:12:00",
      (snap_exp["outage_active"], snap_exp["outage_reason"], snap_exp["outage_end"]),
      (False, None, None))

# 5. Late extension arriving at 20:32 (20 min AFTER 20:12 expiry!) re-activates until 00:12
#    and inherits original reason + start time from 16:35.
changed_ext, snap_ext = store.apply_message(MSG_DEC5_EXTENDED, t_dec5_ext, 414466, now=t_dec5_ext)
check("late extension re-activates outage and inherits reason/start",
      (changed_ext, snap_ext["outage_active"], snap_ext["event_kind"],
       snap_ext["outage_reason"], snap_ext["outage_start"], snap_ext["outage_end"]),
      (True, True, "extended", "Аварійні ремонтні роботи",
       "2026-12-05T16:35:05+02:00", "2026-12-06T00:12:00+02:00"))

# 6. Early extension (arriving while previous outage is still active) moves end forward.
early_ext_msg = (
    "Шановний клієнт! На жаль, для відновлення електропостачання за адресою "
    "м. Дніпро, вул. Тестова, 1 необхідно більше часу. Плануємо завершити "
    "роботи до 02:00 06.12.2026."
)
t_early = datetime(2026, 12, 5, 23, 50, 0, tzinfo=KYIV)
changed_early, snap_early = store.apply_message(early_ext_msg, t_early, 414467, now=t_early)
check("early extension updates outage_end while keeping start",
      (changed_early, snap_early["outage_start"], snap_early["outage_end"]),
      (True, "2026-12-05T16:35:05+02:00", "2026-12-06T02:00:00+02:00"))

# 7. Persistence across DtekStore reload
reloaded = dtekwatch.DtekStore(state_file)
snap_reloaded = reloaded.snapshot(now=datetime(2026, 12, 6, 1, 59, 59, tzinfo=KYIV),
                                  listener_connected=True, authorized=True)
check("persisted state survives DtekStore reload before end",
      (snap_reloaded["last_msg_id"], snap_reloaded["outage_active"], snap_reloaded["outage_end"]),
      (414467, True, "2026-12-06T02:00:00+02:00"))

# 8. Exact boundary check on Dec 6 evening push (active at 23:05:59, cleared at 23:06:00)
reloaded.apply_message(MSG_DEC6_EVENING, t_dec6_eve, 414555, now=t_dec6_eve)
snap_before = reloaded.snapshot(now=datetime(2026, 12, 6, 23, 5, 59, tzinfo=KYIV),
                                listener_connected=True, authorized=True)
snap_at = reloaded.snapshot(now=datetime(2026, 12, 6, 23, 6, 0, tzinfo=KYIV),
                            listener_connected=True, authorized=True)
check("active at 23:05:59", snap_before["outage_active"], True)
check("cleared at exact 23:06:00", snap_at["outage_active"], False)

# 9. Defensive explicit clear
reloaded.apply_message(MSG_DEC6_EVENING, t_dec6_eve, 414556, now=t_dec6_eve)
changed_clr, snap_clr = reloaded.apply_message(
    MSG_CLEARED_DONE, t_dec6_eve + timedelta(minutes=30), 414557, now=t_dec6_eve + timedelta(minutes=30))
check("explicit clear clears active outage and sets changed=True",
      (changed_clr, snap_clr["outage_active"]), (True, False))

# 10. Message without parseable end falls back to NO_END_TTL (6h)
no_end_msg = "За адресою м. Дніпро, вул. Тестова, 1 в даний момент відсутня електроенергія.\nПричина: Аварійні ремонтні роботи."
reloaded.apply_message(no_end_msg, t_dec6_eve, 414558, now=t_dec6_eve)
check("no-end message active at +5h59m",
      reloaded.snapshot(now=t_dec6_eve + timedelta(hours=5, minutes=59), listener_connected=True, authorized=True)["outage_active"],
      True)
check("no-end message expires at +6h",
      reloaded.snapshot(now=t_dec6_eve + timedelta(hours=6), listener_connected=True, authorized=True)["outage_active"],
      False)


print("webhook POST and retry")
received = []
attempts = {"n": 0}


class HookHandler(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        attempts["n"] += 1
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length).decode("utf-8")
        if attempts["n"] == 1:
            self.send_response(500)
            self.end_headers()
            return
        received.append(json.loads(body))
        self.send_response(200)
        self.end_headers()

    def log_message(self, *_):
        pass


srv = http.server.HTTPServer(("127.0.0.1", 0), HookHandler)
srv_thread = threading.Thread(target=srv.serve_forever, daemon=True)
srv_thread.start()
try:
    url = "http://127.0.0.1:%d/api/webhook/test-hook" % srv.server_address[1]
    ok = dtekwatch.post_webhook(url, "start", 414555, timeout=2)
    check("webhook retries once on 500 and succeeds", (ok, attempts["n"], received),
          (True, 2, [{"event": "start", "msg_id": 414555}]))
finally:
    srv.shutdown()
    srv.server_close()


print("attach() catch-up and live listener (fake client)")


class FakeMsg:
    def __init__(self, mid, text, date, out=False):
        self.id, self.raw_text, self.date, self.out = mid, text, date, out


class FakeClient:
    def __init__(self, history):
        self.history = history
        self.handlers = []

    async def get_entity(self, name):
        return name

    async def get_messages(self, entity, min_id=0, limit=20):
        got = [m for m in self.history if m.id > min_id]
        return list(reversed(got))[:limit]

    def add_event_handler(self, fn, event_filter):
        self.handlers.append((fn, event_filter))

    async def emit_new(self, msg):
        ev = types.SimpleNamespace(message=msg)
        await self.handlers[0][0](ev)


sys.modules["telethon"] = types.SimpleNamespace(
    events=types.SimpleNamespace(
        NewMessage=lambda chats, incoming=True: ("new", chats),
        MessageEdited=lambda chats, incoming=True: ("edit", chats),
    )
)

hook_calls = []
saved_post = dtekwatch.post_webhook
dtekwatch.post_webhook = lambda url, kind, mid, timeout=10: hook_calls.append((url, kind, mid)) or True
os.environ["DTEKBOT_WEBHOOK_URL"] = "http://127.0.0.1:8123/api/webhook/fake"
try:
    # Expired history only -> catch-up records last_msg_id and fires no webhook.
    st1 = dtekwatch.reset_store_for_tests(tmp / "catchup_expired.json")
    old_now = datetime(2026, 12, 6, 23, 30, tzinfo=KYIV)
    fc1 = FakeClient([
        FakeMsg(414456, MSG_DEC5_START, t_dec5_start),
        FakeMsg(414555, MSG_DEC6_EVENING, t_dec6_eve),
    ])
    asyncio.run(dtekwatch.catch_up(fc1, "DTEK", st1, now=old_now))
    check("catch-up on expired history updates last_msg_id and sends no webhook",
          (st1.last_msg_id, st1.snapshot(now=old_now, listener_connected=True, authorized=True)["outage_active"],
           len(hook_calls)),
          (414555, False, 0))

    # Active push on first boot -> catch-up activates and fires webhook once.
    st2 = dtekwatch.reset_store_for_tests(tmp / "catchup_active.json")
    live_now = datetime(2026, 12, 6, 22, 0, tzinfo=KYIV)
    fc2 = FakeClient([
        FakeMsg(414456, MSG_DEC5_START, t_dec5_start),
        FakeMsg(414555, MSG_DEC6_EVENING, t_dec6_eve),
    ])
    asyncio.run(dtekwatch.catch_up(fc2, "DTEK", st2, now=live_now))
    # Allow daemon webhook thread to finish
    threading.Event().wait(0.05)
    check("catch-up with active outage activates and sends 1 webhook",
          (st2.last_msg_id, st2.snapshot(now=live_now, listener_connected=True, authorized=True)["outage_active"],
           len(hook_calls)),
          (414555, True, 1))

    # attach() registers NewMessage & MessageEdited once and triggers on live message.
    st3 = dtekwatch.reset_store_for_tests(tmp / "live.json")
    fc3 = FakeClient([])
    asyncio.run(dtekwatch.attach(fc3))
    asyncio.run(dtekwatch.attach(fc3))  # idempotent on reconnect for same client
    check("attach registers 2 handlers once", len(fc3.handlers), 2)
    future_end = (datetime.now(KYIV) + timedelta(hours=2)).strftime("%H:%M %d.%m.%Y")
    live_msg = (
        "За адресою м. Дніпро, вул. Тестова, 1 в даний момент відсутня електроенергія.\n"
        "Причина: Аварійні ремонтні роботи.\n"
        f"Орієнтовний час відновлення електроенергії – до {future_end}."
    )
    asyncio.run(fc3.emit_new(FakeMsg(414700, live_msg, datetime.now(KYIV))))
    threading.Event().wait(0.05)
    check("live NewMessage updates store and triggers webhook",
          (st3.last_msg_id, st3.snapshot(listener_connected=True, authorized=True)["outage_active"],
           len(hook_calls)),
          (414700, True, 2))
finally:
    dtekwatch.post_webhook = saved_post
    os.environ.pop("DTEKBOT_WEBHOOK_URL", None)

print("%d checks passed" % checks)
