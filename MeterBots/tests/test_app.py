"""service/app.py's routes, through Flask's test client, with every bot's run()
stubbed: the tokens, the input checks, and exactly what reaches a bot. No
Telegram, no Telethon; needs only flask.

    python tests/test_app.py
"""
import importlib
import os
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

TOKEN = "test-token"

checks = 0


def check(name, cond, got=""):
    global checks
    checks += 1
    print("  %s %s %s" % ("ok  " if cond else "FAIL", name, "" if cond else got))
    if not cond:
        sys.exit(1)


def load(gas_token, yasno_token=None, water_token=None, dtek_token=None):
    """The app as it starts with these tokens in its environment. Both bots'
    run() are stubbed and record into the same list, tagged by bot."""
    os.environ["METERBOTS_NO_RUNTIME"] = "1"
    for name, value in (("GASBOT_TOKEN", gas_token), ("YASNOBOT_TOKEN", yasno_token),
                        ("WATERWEB_TOKEN", water_token), ("DTEKBOT_TOKEN", dtek_token)):
        if value is None:
            os.environ.pop(name, None)
        else:
            os.environ[name] = value
    from service import app as appmod, dtekwatch, gasbot, waterweb, yasnobot
    appmod = importlib.reload(appmod)
    calls = []

    def stub(tag):
        def run(*args):
            calls.append(args if tag == "gas" else (tag,) + args)
            return {"ok": True, "args": list(args)}
        return run
    gasbot.run = stub("gas")
    yasnobot.run = stub("yasno")
    waterweb.run = stub("water")
    dtekwatch.get_state = lambda: calls.append(("dtek",)) or {
        "ok": True, "outage_active": False, "listener_connected": True, "authorized": True}
    appmod.tgclient.session_check = lambda: calls.append(("session",)) or {"ok": True,
                                                                         "authorized": True}
    return appmod.create_app().test_client(), calls


print("health")
client, _ = load(TOKEN)
r = client.get("/health")
body = r.get_json()
check("200 and ok", r.status_code == 200 and body["status"] == "ok")
check("carries the version", body.get("version") == "1.4.0", body)
check("says which bots are configured",
      body.get("bots") == {"gas": True, "yasno": False, "water": False, "dtek": False}, body)
check("no secret in it", TOKEN not in r.get_data(as_text=True))

print("tokens")
client, calls = load(TOKEN)
check("status without a token -> 401", client.get("/gas/bot/status").status_code == 401)
check("status with a wrong token -> 401",
      client.get("/gas/bot/status", headers={"X-Gasbot-Token": "nope"}).status_code == 401)
check("submit without a token -> 401",
      client.post("/gas/bot/submit", json={"value": 2262}).status_code == 401)
check("and the bot was never called", calls == [])
r = client.get("/gas/bot/status", headers={"X-Gasbot-Token": TOKEN})
check("status with the token reaches the bot, with no value",
      r.status_code == 200 and calls == [()], calls)

client, calls = load(None)
check("token unset: status refused even with an empty header",
      client.get("/gas/bot/status", headers={"X-Gasbot-Token": ""}).status_code == 401)
check("token unset: submit refused",
      client.post("/gas/bot/submit", json={"value": 2262},
                  headers={"X-Gasbot-Token": ""}).status_code == 401)
check("token unset: health says the gas bot is off",
      client.get("/health").get_json()["bots"] == {"gas": False, "yasno": False, "water": False, "dtek": False})
check("and the bot was never called", calls == [])

print("gas submit: what reaches the bot")
client, calls = load(TOKEN)
H = {"X-Gasbot-Token": TOKEN}
for value, want in [(2262, 2262.0), ("2262", 2262.0), ("2262,5", 2262.5), (2262.25, 2262.25)]:
    calls.clear()
    r = client.post("/gas/bot/submit", json={"value": value}, headers=H)
    check("%r -> run(%r)" % (value, want), r.status_code == 200 and calls == [(want,)], calls)
for value in ["", "abc", 0, -5, 100000, 2262.125, "nan", "inf", None]:
    calls.clear()
    r = client.post("/gas/bot/submit", json={"value": value}, headers=H)
    check("%r -> 400, bot not called" % (value,), r.status_code == 400 and calls == [],
          (r.status_code, calls))
calls.clear()
r = client.post("/gas/bot/submit", data="not json", headers=H)
check("a body that is not JSON -> 400", r.status_code == 400 and calls == [])

print("yasno: tokens")
client, calls = load(TOKEN, "yasno-token")
Y = {"X-Yasnobot-Token": "yasno-token"}
check("no token -> 401", client.get("/yasno/bot/status").status_code == 401)
check("the gas token does not open the YASNO routes",
      client.get("/yasno/bot/status", headers={"X-Yasnobot-Token": TOKEN}).status_code == 401)
check("nor the other way round",
      client.get("/gas/bot/status", headers={"X-Gasbot-Token": "yasno-token"}).status_code == 401)
check("and no bot was called", calls == [])
r = client.get("/yasno/bot/status", headers=Y)
check("status with the token reaches the YASNO bot, with no values",
      r.status_code == 200 and calls == [("yasno",)], calls)
client, calls = load(TOKEN, None)
check("YASNO token unset: refused even with an empty header",
      client.post("/yasno/bot/submit", json={"day": 1, "night": 1},
                  headers={"X-Yasnobot-Token": ""}).status_code == 401 and calls == [])

print("session")
client, calls = load(TOKEN, "yasno-token")
check("no token -> 401", client.get("/session").status_code == 401 and calls == [])
check("wrong token -> 401",
      client.get("/session", headers={"X-Gasbot-Token": "nope"}).status_code == 401)
r = client.get("/session", headers={"X-Gasbot-Token": TOKEN})
check("the gas token opens it, and it asks Telegram",
      r.status_code == 200 and r.get_json() == {"ok": True, "authorized": True}
      and calls == [("session",)], (r.get_json(), calls))
calls.clear()
r = client.get("/session", headers={"X-Yasnobot-Token": "yasno-token"})
check("so does the YASNO token", r.status_code == 200 and calls == [("session",)])
check("and no bot is ever walked", all(c == ("session",) for c in calls))
client, calls = load(None, None)
check("both tokens unset: refused even with empty headers",
      client.get("/session", headers={"X-Gasbot-Token": "", "X-Yasnobot-Token": ""})
      .status_code == 401 and calls == [])

print("yasno submit: what reaches the bot")
client, calls = load(TOKEN, "yasno-token")
for body, want in [({"day": 38500, "night": 6450}, ("yasno", 38500, 6450)),
                   ({"day": "38500", "night": " 6450 "}, ("yasno", 38500, 6450))]:
    calls.clear()
    r = client.post("/yasno/bot/submit", json=body, headers=Y)
    check("%r -> run%r" % (body, want[1:]), r.status_code == 200 and calls == [want], calls)
for body in [{}, {"day": 38500}, {"night": 6450}, {"day": "abc", "night": 6450},
             {"day": 38500.5, "night": 6450}, {"day": "38500.0", "night": 6450},
             {"day": 0, "night": 6450}, {"day": 38500, "night": 1000000},
             {"day": -1, "night": 6450}, {"day": "38 500", "night": 6450}]:
    calls.clear()
    r = client.post("/yasno/bot/submit", json=body, headers=Y)
    check("%r -> 400, bot not called" % (body,), r.status_code == 400 and calls == [],
          (r.status_code, calls))

print("water: tokens")
client, calls = load(TOKEN, "yasno-token", "water-token")
W = {"X-Waterweb-Token": "water-token"}
check("health says the water cabinet is configured",
      client.get("/health").get_json()["bots"] == {"gas": True, "yasno": True, "water": True, "dtek": False})
check("no token -> 401", client.get("/water/web/status").status_code == 401)
check("the gas token does not open the water routes",
      client.get("/water/web/status", headers={"X-Waterweb-Token": TOKEN}).status_code == 401)
check("nor the YASNO one",
      client.post("/water/web/submit", json={"value": 2875},
                  headers={"X-Waterweb-Token": "yasno-token"}).status_code == 401)
check("the water token does not open the gas routes",
      client.get("/gas/bot/status", headers={"X-Gasbot-Token": "water-token"}).status_code == 401)
check("nor /session (it is Telegram's, and water is not)",
      client.get("/session", headers=W).status_code == 401)
check("and nothing was called", calls == [])
r = client.get("/water/web/status", headers=W)
check("status with the token reaches the cabinet, with no value",
      r.status_code == 200 and calls == [("water",)], calls)
client, calls = load(TOKEN, "yasno-token", None)
check("water token unset: refused even with an empty header",
      client.post("/water/web/submit", json={"value": 2875},
                  headers={"X-Waterweb-Token": ""}).status_code == 401 and calls == [])

print("water submit: what reaches the cabinet")
client, calls = load(TOKEN, "yasno-token", "water-token")
for value, want in [(2875, ("water", 2875)), ("2875", ("water", 2875)), (" 2875 ", ("water", 2875))]:
    calls.clear()
    r = client.post("/water/web/submit", json={"value": value}, headers=W)
    check("%r -> run(%r)" % (value, want[1]), r.status_code == 200 and calls == [want], calls)
for value in ["", "abc", 0, -5, 100000, 2875.5, "2875.0", "2 875", None, "nan"]:
    calls.clear()
    r = client.post("/water/web/submit", json={"value": value}, headers=W)
    check("%r -> 400, cabinet not called" % (value,), r.status_code == 400 and calls == [],
          (r.status_code, calls))

print("dtek: tokens")
client, calls = load(TOKEN, "yasno-token", "water-token", "dtek-token")
D = {"X-Dtekbot-Token": "dtek-token"}
check("health says the dtek watcher is configured",
      client.get("/health").get_json()["bots"] == {"gas": True, "yasno": True, "water": True, "dtek": True})
check("no token -> 401", client.get("/dtek/bot/state").status_code == 401)
check("wrong token -> 401", client.get("/dtek/bot/state", headers={"X-Dtekbot-Token": "nope"}).status_code == 401)
check("gas token does not open dtek route",
      client.get("/dtek/bot/state", headers={"X-Dtekbot-Token": TOKEN}).status_code == 401)
check("dtek token does not open gas route",
      client.get("/gas/bot/status", headers={"X-Gasbot-Token": "dtek-token"}).status_code == 401)
check("dtek token opens /session",
      client.get("/session", headers=D).status_code == 200 and calls == [("session",)], calls)
calls.clear()
r = client.get("/dtek/bot/state", headers=D)
check("dtek token reaches dtek state",
      r.status_code == 200 and calls == [("dtek",)] and r.get_json()["listener_connected"] is True,
      (r.status_code, calls))
client, calls = load(TOKEN, None, None, None)
check("dtek token unset: refused even with empty header",
      client.get("/dtek/bot/state", headers={"X-Dtekbot-Token": ""}).status_code == 401 and calls == [])

print("%d checks passed" % checks)
