"""Poll DTEK Dnipro for this address: current outage, queue, and hourly schedule.

    python HomeAssistant/config/dtek/dtek_poll.py
    python HomeAssistant/config/dtek/dtek_poll.py --verbose      # request log on stderr
    python HomeAssistant/config/dtek/dtek_poll.py --find Dnipro  # spell the address right

Prints one JSON object on stdout and always exits 0. On the Home Assistant box
the command_line sensor in packages/dtek_shutdowns.yaml runs this every five
minutes; a non-zero exit or an empty line there blanks every dependent entity
to `unknown`, so every failure path below still prints the last good payload
with stale=true rather than nothing at all.

Address comes from DTEK_CITY / DTEK_STREET / DTEK_HOUSE if those are set, and
otherwise from dtek_city / dtek_street / dtek_house in secrets.yaml next door.
The strings must match DTEK's own spelling exactly, which is less obvious than
it sounds: Dnipro lists two separate streets whose names differ only in word
order, and they sit in different queues. Use --find before guessing.

---------------------------------------------------------------------------
The API

There is no documented API. This drives the same endpoint the address form on
https://www.dtek-dnem.com.ua/ua/shutdowns drives, which is Yii2 behind an
Imperva CDN: no login, no JS challenge, but a session cookie AND an
X-CSRF-Token header, both harvested from the page itself. Missing either one
returns "Bad Request (#400)".

THE ONE REAL GOTCHA, and the first thing to check if this ever starts failing:
the data[0][name] parameter names must be PERCENT-ENCODED (data%5B0%5D%5Bname%5D).
Sent with literal brackets the server answers {"result":false,"text":"Error"},
which is indistinguishable from a wrong address and sends you hunting in the
wrong place for an afternoon. jQuery's $.param encodes them, which is why the
site works and the obvious hand-rolled request does not. See encode_form().

Steady state is two small POSTs per run. The 190 KB page is fetched only to
establish a session, because checkDisconUpdate answers in 18 bytes when the
schedule has not changed and returns the whole thing when it has.

Plus one GET of the home page, ~72 KB gzipped, for the announcement banner:
Ukrenergo's city-wide emergency outages ("екстрені відключення по місту
Дніпро") are announced ONLY there, in a hand-written <div id="modal-attention">
that no AJAX answer mentions, and that leaves every house entry blank. See
fetch_banner(). Since 03.11.2026 the CDN answers that GET with a bot check, so
the banner is usually unread.

Plus one GET of YASNO's public planned-outages JSON (~6 KB, no cookies, no
challenge), whose per-queue `today.status` turns to "EmergencyShutdowns" when
emergency outages hit that queue. That is what raises the emergency flag now;
the banner is a second source if it ever comes back. See yasno_verdict().

Plus one GET of YASNO's `settings` for the same region and dso (~0.5 KB): its
`startupModalMessage` is the popup static.yasno.ua/dnipro/outages opens with,
and it is YASNO's copy of DTEK's banner. On 11.11.2026 it said "У м. Дніпро
застосовуються екстрені відключення електроенергії. Тут графіки не діють."
while every queue above read ScheduleApplies -- the feed covers the whole
region, which still ran schedules, so it never marks a city-only emergency.
The notice is judged by banner_emergency(), the banner's own strict rules.
See apply_yasno().

During emergency outages (first seen 26.11.2026), DTEK can also drop the full
street roster and queue assignments from getHomeNum on affected streets,
returning only houses with an active outage (all with `sub_type_reason: []`)
or an empty `data` map. When our house is absent from such an outage-only
answer, fetch_entry() treats it as "no outage recorded" with `queues: []`
rather than failing as a misspelt address; see outage_only_street().

THE OTHER THING THAT IS NOT OBVIOUS: the getHomeNum answer carries six booleans
next to `data` -- showCurOutageParam, showCurSchedule, showTableSchedule,
showTablePlan, showTableFact, showUserGroup -- and DTEK's own page draws nothing
it has not been given permission to draw. src/js/static/discon-schedule.js:712
gates the whole recurring weekly table on `showTablePlan`, with no else branch,
so when that flag is false the site simply shows no grid; the pattern is still
sitting in preset.data, it just does not apply. Reading `data` and dropping the
flags means publishing a schedule DTEK has withdrawn. visibility() below is a
transcription of the site's own rules, including the two client-side overrides
it applies on top of the flags (discon-schedule.js:48-53 and :1107-1112) and the
tableHidden() cases at :413.

Absent flags default to True on purpose. A field DTEK renames must not blank a
valid grid -- that is this same bug inverted, and harder to notice.
"""
import argparse
import gzip
import html as htmllib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, time as dtime, timedelta
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, urlencode
from zoneinfo import ZoneInfo

BASE = "https://www.dtek-dnem.com.ua"
SHUTDOWNS_URL = BASE + "/ua/shutdowns"
AJAX_URL = BASE + "/ua/ajax"
# The home page, for the announcement banner only. See fetch_banner().
BANNER_URL = BASE + "/ua"
# YASNO's public outage feed for Dnipro (region 3) and DTEK Dnipro Grids
# (dso 301): the per-queue status YASNO's own site and app show. Read for
# EmergencyShutdowns only. See yasno_verdict().
YASNO_URL = ("https://app.yasno.ua/api/blackout-service/public/shutdowns/"
             "regions/3/dsos/301/planned-outages")
# The same area's settings: {"startupModalMessage": "<p>...</p>"}, the notice
# YASNO's outage page opens with. See apply_yasno().
YASNO_SETTINGS_URL = ("https://app.yasno.ua/api/blackout-service/public/shutdowns/"
                      "regions/3/dsos/301/settings")
YASNO_ADDR_BASE = ("https://app.yasno.ua/api/blackout-service/public/"
                   "shutdowns/addresses/v2")
# Every status YASNO has been seen to use. Anything else is reported in
# `warnings` and never raises the flag.
YASNO_STATUSES = frozenset(("ScheduleApplies", "WaitingForSchedule",
                            "NoOutages", "EmergencyShutdowns"))
YASNO_EMERGENCY = "EmergencyShutdowns"
KYIV = ZoneInfo("Europe/Kyiv")
TIMEOUT = 15

# A real browser UA. Not evasion -- the site serves a different (broken) page to
# clients it does not recognise, and this is the one its own JS is written for.
USER_AGENT = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36")

HERE = Path(__file__).resolve().parent
# On the box HERE is /config/dtek, so these land on /config/dtek/.cache.json and
# /config/secrets.yaml without special-casing anything.
CACHE_PATH = Path(os.environ.get("DTEK_CACHE") or HERE / ".cache.json")
# Raw answers, one file per status change -- see save_capture(). Excluded from
# ha_pull.sh and .gitignore: promoting one to tools/fixtures/ is a decision.
CAPTURE_DIR = Path(os.environ.get("DTEK_CAPTURES") or HERE / "captures")
CAPTURE_KEEP = 30
# Non-JSON answers from the AJAX endpoint (see NotJson), kept apart and fewer:
# a long blip writes one per attempt.
NONJSON_KEEP = 10
# How long fetch_entry() waits before its one retry after a non-JSON answer.
# Well inside the sensor's 60 s command_timeout.
RETRY_PAUSE = 10
SECRETS_PATH = Path(os.environ.get("DTEK_SECRETS") or HERE.parent / "secrets.yaml")

# The seven states DTEK uses, from preset.time_type, compressed to one character
# each so that today/tomorrow ride in a 24-byte attribute instead of a kilobyte
# of JSON. Uppercase is the "possible" variant of the lowercase one.
STATE_LETTER = {"yes": "y", "no": "n", "maybe": "m",
                "first": "f", "second": "s", "mfirst": "F", "msecond": "S"}
LETTER_STATE = {v: k for k, v in STATE_LETTER.items()}

# Polite backoff schedule when DTEK returns WAF/403/429/NotJson or fails
# repeatedly, so HA never hammers an unavailable/blocked host every 5 minutes
# while still polling public YASNO endpoints normally.
DTEK_BACKOFF_MINS = (15, 30, 60, 180, 360)
DTEK_TRANSIENT_BACKOFF_MINS = (0, 15, 30, 60)
BANNER_BACKOFF_MINS = (60, 180, 360)

# Which halves of the hour are dark. `maybe` counts as dark for scheduling
# purposes: an alert that stayed quiet for "possible outage" ("mozhlyvo vidkliuchennia") would be quiet
# for most of a real Ukrainian outage schedule.
OFF_HALVES = {"yes": (False, False), "no": (True, True), "maybe": (True, True),
              "first": (True, False), "mfirst": (True, False),
              "second": (False, True), "msecond": (False, True)}

# Worst-case ordering, used only to merge the two queues of a house fed by two
# lines. Ranked by how much of the hour could be dark, so `maybe` (up to 60 min,
# uncertain) outranks `first` (exactly 30 min, certain). The merge never
# promises power it cannot deliver, which is the only property that matters.
SEVERITY = {"yes": 0, "msecond": 1, "mfirst": 1,
            "second": 2, "first": 2, "maybe": 3, "no": 4}

# The six booleans getHomeNum returns beside `data`. Named the way DTEK names
# them, mismatched first one included, so that this list can be diffed against
# discon-schedule.js:948-953 without a translation step.
FLAG_KEYS = ("showCurOutageParam", "showCurSchedule", "showTableSchedule",
             "showTablePlan", "showTableFact", "showUserGroup")

# Every token visibility() can put in hidden_reason, in the order the rules
# fire. Named here rather than only inline so the card's copy of the sentences
# can be checked against it -- a reason with no sentence falls back to "awaiting
# updated schedules", which is a lie for the three that never lift.
HIDDEN_REASONS = ("table_off", "empty_preset", "plan_off", "no_queue",
                  "unknown_queue", "cek", "voluntarily",
                  "emergency_no_schedule")

# Everything DTEK has ever sent in a house record and beside `data`. Anything
# outside these is reported in `warnings` rather than ignored: the 29.09.2026
# outage was published with no times at all because a format changed and
# nothing said so. See drift_warnings().
ENTRY_KEYS = frozenset(("sub_type", "start_date", "end_date", "type",
                        "sub_type_reason", "voluntarily", "cek"))
ANSWER_KEYS = frozenset(("result", "data", "updateTimestamp") + FLAG_KEYS)
OUTAGE_TYPES = frozenset(("1", "2"))

# The one sub_type that voids the schedule outright rather than suspending it.
# Matched verbatim against discon-schedule.js:492, which does the same.
EMERGENCY_SUB_TYPE = ("Екстренні відключення (Аварійне без застосування "
                      "графіку погодинних відключень)")

# Ukrenergo's emergency outages, as DTEK words them in the announcement banner:
# "запроваджено екстрені відключення по місту Дніпро" on 01.11.2026. One н or
# two, any case ending -- the sub_type above spells it with two.
EMERGENCY_RE = re.compile(r"екстрен\w*\s+відключен", re.IGNORECASE)
# The region this distributor covers. A region-wide announcement covers the
# city too.
REGION_RE = re.compile(r"дніпропетровськ\w*|дніпропетровщин\w*", re.IGNORECASE)
# The whole country, which covers this address as well: "по всій Україні".
COUNTRY_RE = re.compile(r"україн|країн|по\s+всій|всіх\s+регіон", re.IGNORECASE)
# Somewhere that is neither: "у Києві та Київській області", "в Харкові". A
# preposition followed by a capitalised name, or any oblast. Checked after the
# three above, so "у Дніпрі" and "в Україні" never get this far. Case matters
# for the name -- that is what tells "у Києві" from "у вашій оселі" -- so only
# the prepositions are case-blind. A sentence that names no place at all is
# DTEK's own popup speaking about its own area, and counts as country-wide:
# "За наказом НЕК Укренерго введені екстрені відключення електроенергії."
# (03.11.2026) names nothing and was about us.
OTHER_PLACE_RE = re.compile(
    r"(?i:област)|(?<!\w)(?i:у|в|на|по|до|із|з)\s+"
    r"(?:(?i:місту|місті|міста|м\.)\s*)?[А-ЯІЇЄҐ]")
# The banner raises an alert, so a sentence counts only when it says the
# outages are on NOW: an in-force verb, and none of the words that turn the
# same phrase into advice, history or an all-clear -- "щоб уникнути екстрених
# відключень, економте", "вчора діяли", "скасовано". Stems, any ending.
BANNER_ACTIVE_RE = re.compile(
    r"запровадж|впровадж|застосов|(?<!\w)ді[юєя]|трива|введен|вводят|оголош|розпочат"
    r"|продовжу", re.IGNORECASE)
BANNER_NOT_NOW_RE = re.compile(
    r"скасов|відмін|заверш|припин|(?<!\w)не\s+ді|більше\s+не|вчора|минул"
    r"|запобіг|уникн|можлив|загроз|ризик", re.IGNORECASE)


def log(msg):
    if VERBOSE:
        print("[dtek] " + msg, file=sys.stderr)


# --- address ---------------------------------------------------------------

def read_secrets():
    """city, street, house from the environment, falling back to secrets.yaml.

    PyYAML ships inside the Home Assistant container, but this also has to run
    from a laptop that may not have it, so a missing import degrades to a line
    scan rather than to an error. secrets.yaml is flat scalars; there is no
    structure here worth a parser.
    """
    env = (os.environ.get("DTEK_CITY"), os.environ.get("DTEK_STREET"),
           os.environ.get("DTEK_HOUSE"))
    if all(env):
        log("address from environment")
        return env

    if not SECRETS_PATH.exists():
        raise RuntimeError("no DTEK_CITY/STREET/HOUSE in the environment and "
                           "no %s to read them from" % SECRETS_PATH)
    text = SECRETS_PATH.read_text(encoding="utf-8")
    data = {}
    try:
        import yaml
        data = yaml.safe_load(text) or {}
    except ImportError:
        for line in text.splitlines():
            m = re.match(r'^\s*(dtek_\w+)\s*:\s*(.*?)\s*$', line)
            if m:
                data[m.group(1)] = m.group(2).strip('"\'')

    missing = [k for k in ("dtek_city", "dtek_street", "dtek_house")
               if not str(data.get(k, "")).strip()]
    if missing:
        raise RuntimeError("%s: missing %s" % (SECRETS_PATH, ", ".join(missing)))
    log("address from %s" % SECRETS_PATH)
    return (str(data["dtek_city"]).strip(), str(data["dtek_street"]).strip(),
            str(data["dtek_house"]).strip())


def read_bot_secrets():
    """Optional (url, token) for MeterBots' /dtek/bot/state endpoint.

    Returns (None, None) cleanly when unconfigured or when secrets.yaml is absent
    (e.g. portable friend bundles or pure local tests).
    """
    env_url = (os.environ.get("DTEK_BOT_STATE_URL") or "").strip()
    env_tok = (os.environ.get("DTEK_BOT_TOKEN") or "").strip()
    if env_url and env_tok:
        return env_url, env_tok

    if not SECRETS_PATH.exists():
        return None, None
    try:
        text = SECRETS_PATH.read_text(encoding="utf-8")
    except OSError:
        return None, None

    data = {}
    try:
        import yaml
        data = yaml.safe_load(text) or {}
    except ImportError:
        for line in text.splitlines():
            m = re.match(r'^\s*(dtekbot_\w+)\s*:\s*(.*?)\s*$', line)
            if m:
                data[m.group(1)] = m.group(2).strip('"\'')

    url = str(data.get("dtekbot_state_url") or "").strip()
    tok = str(data.get("dtekbot_token") or "").strip()
    if url and tok:
        return url, tok
    return None, None


# --- cache -----------------------------------------------------------------

def load_cache():
    try:
        return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}


def save_cache(cache):
    """Best effort. A read-only /config must not be able to break the sensor."""
    try:
        CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
        tmp = CACHE_PATH.with_suffix(".tmp")
        tmp.write_text(json.dumps(cache), encoding="utf-8")
        tmp.replace(CACHE_PATH)
    except OSError as exc:
        log("cache not written: %s" % exc)


# --- HTTP ------------------------------------------------------------------

class Session:
    """Just enough of a browser: a cookie dict and the CSRF token off the page.

    http.cookiejar would work too, but this has to survive as JSON between runs
    five minutes apart, and a name->value dict is the whole of what the site
    actually needs back.
    """

    def __init__(self, cache):
        self.cookies = dict(cache.get("cookies") or {})
        self.csrf = cache.get("csrf")
        self.preset = cache.get("preset")
        self.fact = cache.get("fact")
        self.bootstrapped = False

    def _open(self, req):
        if self.cookies:
            req.add_header("Cookie", "; ".join(
                "%s=%s" % kv for kv in self.cookies.items()))
        req.add_header("User-Agent", USER_AGENT)
        req.add_header("Accept-Language", "uk-UA,uk;q=0.9")
        resp = urllib.request.urlopen(req, timeout=TIMEOUT)
        for raw in resp.headers.get_all("Set-Cookie") or []:
            name, _, rest = raw.partition("=")
            self.cookies[name.strip()] = rest.split(";", 1)[0]
        return resp

    def bootstrap(self):
        """GET the page for a session cookie, a CSRF token, preset and fact.

        All four arrive in one response, which is the only reason this is worth
        190 KB. Called lazily -- a warm cache never touches it.
        """
        log("GET %s" % SHUTDOWNS_URL)
        req = urllib.request.Request(SHUTDOWNS_URL)
        req.add_header("Accept-Encoding", "identity")
        html = self._open(req).read().decode("utf-8", "replace")

        m = re.search(r'<meta name="csrf-token" content="([^"]+)"', html)
        if not m:
            raise RuntimeError("no csrf-token meta on the shutdowns page")
        self.csrf = m.group(1)
        self.preset = extract_inline(html, "DisconSchedule.preset") or self.preset
        self.fact = extract_inline(html, "DisconSchedule.fact") or self.fact
        self.bootstrapped = True

    def post(self, fields):
        """One AJAX call. A body that is not JSON raises NotJson, after the
        body is kept in captures/ so the next blip can be looked at."""
        req = urllib.request.Request(
            AJAX_URL, data=encode_form(fields).encode("ascii"), method="POST")
        req.add_header("Content-Type",
                       "application/x-www-form-urlencoded; charset=UTF-8")
        req.add_header("X-Requested-With", "XMLHttpRequest")
        req.add_header("X-CSRF-Token", self.csrf or "")
        req.add_header("Referer", SHUTDOWNS_URL)
        method = dict(fields).get("method")
        log("POST %s method=%s" % (AJAX_URL, method))
        resp = self._open(req)
        raw = resp.read()
        try:
            return json.loads(raw.decode("utf-8"))
        except ValueError:
            err = NotJson(resp.status, resp.headers.get("Content-Type"), raw)
            save_nonjson_capture(raw, method, err, datetime.now(KYIV))
            raise err from None


class NotJson(ValueError):
    """The AJAX endpoint answered, but not with JSON.

    Seen 04.11.2026 21:53-22:58: an hour of these, then JSON again with nothing
    changed on our side. The body was thrown away, so all the dashboard had was
    "JSONDecodeError: Expecting value". This names what came back instead, and
    stays a ValueError so refresh_schedule() still shrugs it off.
    """

    def __init__(self, status, ctype, raw):
        text = raw.decode("utf-8", "replace")
        m = re.search(r"<title[^>]*>(.*?)</title>", text, re.I | re.S)
        hint = " ".join((m.group(1) if m else text).split())[:80]
        super().__init__("DTEK answered %s %s, %d bytes, not JSON%s" % (
            status, (ctype or "no type").split(";")[0], len(raw),
            ": %s" % hint if hint else ""))


def save_nonjson_capture(raw, method, err, now):
    """The raw body of a non-JSON answer. Best effort, like save_capture()."""
    stamp = now.isoformat()[:19].replace(":", "").replace("-", "")
    try:
        CAPTURE_DIR.mkdir(parents=True, exist_ok=True)
        path = CAPTURE_DIR / ("nonjson_%s_%s.txt" % (stamp, method or "none"))
        path.write_bytes(("# %s\n" % err).encode("utf-8") + raw)
        log("captured %s" % path.name)
        for old in sorted(CAPTURE_DIR.glob("nonjson_*.txt"))[:-NONJSON_KEEP]:
            old.unlink()
    except OSError as exc:
        log("non-JSON capture not written: %s" % exc)


def encode_form(fields):
    """Percent-encode names as well as values -- see THE ONE REAL GOTCHA above.

    urlencode() would leave the brackets in data[0][name] alone, the CDN in
    front of the site would take exception, and the app would answer "Error".
    """
    return "&".join("%s=%s" % (quote(k, safe=""), quote(str(v), safe=""))
                    for k, v in fields)


def extract_inline(html, name):
    """Pull one `DisconSchedule.<name> = {...}` object out of the page HTML.

    Decoded with raw_decode rather than a regex, because the objects are large,
    nested, and full of braces inside Ukrainian strings.
    """
    i = html.find(name + " = ")
    if i < 0:
        return None
    try:
        obj, _ = json.JSONDecoder().raw_decode(html[i + len(name) + 3:])
        return obj
    except ValueError:
        return None


def address_fields(city, street, house):
    return [("method", "getHomeNum"),
            ("data[0][name]", "city"), ("data[0][value]", city),
            ("data[1][name]", "street"), ("data[1][value]", street),
            ("data[2][name]", "house_num"), ("data[2][value]", house)]


# --- schedule --------------------------------------------------------------

def merge_states(states):
    """Collapse one hour's state across every queue feeding the house.

    A house with two entries in sub_type_reason is fed by two lines and DTEK
    will not say which one this flat is on -- it points at its chat bots and
    gives up. The pessimistic merge is the only honest answer available here.
    """
    known = [s for s in states if s in SEVERITY]
    if not known:
        return None
    return max(known, key=lambda s: SEVERITY[s])


def day_states(fact_day, queues):
    """24 hour-states for one day, or None if the day is not in the data."""
    if not isinstance(fact_day, dict):
        return None
    out = []
    for hour in range(1, 25):
        per_queue = [(fact_day.get(q) or {}).get(str(hour)) for q in queues]
        out.append(merge_states(per_queue))
    return out


def encode_day(states):
    if states is None:
        return None
    return "".join(STATE_LETTER.get(s, "?") for s in states)


def merge_day_strings(day_strs):
    """Merge one or more 24-char encoded day strings into 24 state names."""
    valid = [s for s in day_strs if isinstance(s, str) and len(s) == 24]
    if not valid:
        return None
    out = []
    for hour in range(24):
        merged = merge_states([LETTER_STATE.get(s[hour]) for s in valid])
        if merged is None:
            return None
        out.append(merged)
    return out


def parse_iso(value):
    """Parse an ISO-8601 timestamp safely, returning None on empty or invalid input."""
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value))
    except (TypeError, ValueError):
        return None


def is_waf_error(exc):
    """True when an exception looks like an Imperva/WAF block rather than transient I/O."""
    if isinstance(exc, NotJson):
        return True
    if isinstance(exc, urllib.error.HTTPError) and exc.code in (403, 429):
        return True
    msg = str(exc).lower()
    return any(tok in msg for tok in (
        "no csrf-token",
        "without the site's markup",
        "without the site’s markup",
        "http error 403",
        "http error 429",
        "incapsula",
        "noindex, nofollow",
    ))


def backoff_active(cache, key, now):
    """True when a stored ISO backoff deadline lies strictly after `now`."""
    until = parse_iso(cache.get(key))
    return until is not None and until > now


def record_dtek_failure(cache, exc, now):
    """Advance DTEK poll backoff in cache and store the last formatted error."""
    fails = int(cache.get("dtek_fail_count") or 0) + 1
    cache["dtek_fail_count"] = fails
    cache["dtek_last_error"] = "%s: %s" % (type(exc).__name__, exc)
    table = DTEK_BACKOFF_MINS if is_waf_error(exc) else DTEK_TRANSIENT_BACKOFF_MINS
    mins = table[min(fails - 1, len(table) - 1)]
    cache["dtek_backoff_until"] = (
        (now + timedelta(minutes=mins)).isoformat() if mins > 0 else None
    )


def clear_dtek_backoff(cache):
    """Reset DTEK poll backoff counters after a successful poll."""
    cache["dtek_fail_count"] = 0
    cache["dtek_backoff_until"] = None
    cache["dtek_last_error"] = None


def week_states(preset, queues):
    """The recurring weekly table for this house, Monday first.

    Once a weekday is fixed, preset.data[queue][weekday] has exactly the
    {queue: {hour: state}} shape day_states() already wants, so this is the same
    merge the applied schedule gets -- including the pessimistic union for a
    house fed by two lines.

    Built even when fact.data is empty, which is deliberate and is the whole
    reason this exists: DTEK has served an empty fact since 24.07.2026, and the
    recurring table is the only schedule there is to show until that changes.

    It is what MIGHT be applied, never what IS being applied. Anything that
    displays it has to say so, or it reads as tonight's outages.
    """
    data = (preset or {}).get("data") or {}
    if not data or not queues:
        return None
    out = []
    for weekday in range(1, 8):                      # 1 = Monday, as DTEK keys it
        day = {q: (data.get(q) or {}).get(str(weekday)) or {} for q in queues}
        out.append(encode_day(day_states(day, queues)))
    # All "?" means the queue is absent from the table rather than idle.
    if all(set(d) <= {"?"} for d in out):
        return None
    return out


def visibility(answer, fact, preset, queues, entry):
    """Whether DTEK is showing the weekly grid and the day tables, and why not.

    A transcription of discon-schedule.js. The site never renders a block it has
    not been told to render, and it says so per address in the getHomeNum answer;
    everything below is that answer plus the two overrides the page applies to it
    locally. Returns (flags, week_in_effect, schedule_visible, hidden_reason).

    hidden_reason names the FIRST rule that fired, so a card can pick the right
    sentence: `plan_off` comes back when the schedules do, `cek` does not.
    """
    # Absent means shown. See the module docstring: a renamed field must not
    # blank a grid that DTEK is still publishing.
    flags = {k: answer.get(k, True) is not False for k in FLAG_KEYS}

    preset = preset or {}
    fact = fact or {}
    has_preset = bool(preset.get("data"))
    has_fact = bool(fact.get("data"))

    # discon-schedule.js:48-53, repeated verbatim at :960-965 and :1142-1147.
    if (not has_fact and not has_preset) or not preset.get("time_zone"):
        for key in ("showCurSchedule", "showTableFact", "showTableSchedule",
                    "showUserGroup"):
            flags[key] = False
    # discon-schedule.js:1107-1112, applied after every checkDisconUpdate.
    if not has_preset:
        flags["showTableSchedule"] = False

    reason = None
    if not flags["showTableSchedule"]:          # :711, an outright return
        reason = "empty_preset" if not has_preset else "table_off"
    elif not flags["showTablePlan"]:            # :712, the branch with no else
        reason = "plan_off"
    elif not queues:                            # :437-438, :486-488
        reason = "no_queue"
    elif len(queues) == 1 and not (preset.get("sch_names") or {}).get(queues[0]):
        reason = "unknown_queue"                # :524-526
    elif entry.get("cek"):                      # :447-451
        reason = "cek"
    elif entry.get("voluntarily") and (entry.get("sub_type") or "").strip():
        reason = "voluntarily"                  # :481-484
    elif (entry.get("sub_type") or "").strip() == EMERGENCY_SUB_TYPE:
        reason = "emergency_no_schedule"        # :492-496

    # :533 and :555 gate today/tomorrow, which is a different question from
    # whether the recurring pattern applies -- hence a second boolean.
    schedule_visible = bool(
        flags["showCurSchedule"] and flags["showTableFact"] and queues
        and reason not in ("cek", "voluntarily", "emergency_no_schedule"))

    return flags, reason is None, schedule_visible, reason


def half_hour_slots(day_date, states):
    """(datetime, is_dark) every 30 minutes through one local day.

    Built from wall-clock times rather than by adding timedeltas to midnight,
    so that the twice-yearly DST step cannot slide the whole grid by an hour.
    """
    slots = []
    for hour, state in enumerate(states):
        if state is None:
            continue
        first, second = OFF_HALVES.get(state, (False, False))
        base = datetime.combine(day_date, dtime(hour=hour), tzinfo=KYIV)
        slots.append((base, first))
        slots.append((base.replace(minute=30), second))
    return slots


def find_edges(slots, now):
    """The next light->dark and dark->light transitions strictly after `now`.

    Edges, not "the next dark slot": during an outage the next dark slot is the
    one you are already sitting in, and an alert built on that would fire
    continuously for four hours.

    Both are always meaningful, and the pair describes one window. With the
    power on they are the start and end of the next outage. During an outage
    the dark->light edge is when this one ends and the light->dark edge is the
    following window. That is why the second is called next_outage_end and not
    next_power_on: only one of those two names is true in both states.
    """
    next_off = next_on = None
    for prev, cur in zip(slots, slots[1:]):
        moment, was_dark, is_dark = cur[0], prev[1], cur[1]
        if moment <= now or was_dark == is_dark:
            continue
        if is_dark and next_off is None:
            next_off = moment
        if not is_dark and next_on is None:
            next_on = moment
    return next_off, next_on


def dark_windows(slots, now):
    """Every dark run that has not ended by `now`, as [start, end] ISO pairs.

    The whole schedule rather than its next edge, so that a window DTEK
    withdraws can be told apart from one that merely comes later: on
    26.10.2026 the 18:00-22:00 window was cancelled at 15:34 and the only
    trace was next_outage_start going back to unknown.

    A running window keeps its real start, so the list reads the same from one
    poll to the next and a change in it is always DTEK changing its mind. A run
    still dark at the last slot ends at that slot's end, which is midnight of
    the last published day -- where the published schedule stops.
    """
    out, start = [], None
    for moment, is_dark in slots:
        if is_dark and start is None:
            start = moment
        elif not is_dark and start is not None:
            if moment > now:
                out.append([start.isoformat(), moment.isoformat()])
            start = None
    if start is not None:
        end = slots[-1][0] + timedelta(minutes=30)
        if end > now:
            out.append([start.isoformat(), end.isoformat()])
    return out


def carry_midnight_start(windows, first_day_start, prev_windows):
    """Keep the real start of a running window after midnight drops yesterday.

    Once fact.data or YASNO rolls over past midnight, yesterday disappears, so
    an outage that started the previous evening (e.g. 22:00-02:00) comes back
    from dark_windows() as 00:00-02:00. To dtek_schedule_changed that looks
    like one window cancelled and a new one added, even though nothing changed.
    """
    if not windows or not prev_windows:
        return windows
    target = first_day_start.isoformat()
    carried_start = None
    for pair in prev_windows:
        if not isinstance(pair, (list, tuple)) or len(pair) != 2:
            continue
        try:
            old_start = datetime.fromisoformat(pair[0])
            old_end = datetime.fromisoformat(pair[1])
        except (TypeError, ValueError):
            continue
        if old_start < first_day_start < old_end:
            carried_start = pair[0]
            break
    if not carried_start:
        return windows
    return [[carried_start, end] if start == target else [start, end]
            for start, end in windows]


# Time FIRST is what getHomeNum actually sends ("11:05 29.09.2026", captured in
# tools/fixtures/dtek_emergency_20260929.json). Parsing only the date-first
# shape turned a live emergency outage into outage_start/_end = null without a
# single error, so both are accepted and the observed one is tried first.
DTEK_DATETIME_FORMATS = ("%H:%M %d.%m.%Y", "%d.%m.%Y %H:%M")


def parse_dtek_datetime(text):
    """'HH:MM dd.mm.yyyy' (or 'dd.mm.yyyy HH:MM') -> ISO 8601 in Kyiv, or None."""
    if not text:
        return None
    for fmt in DTEK_DATETIME_FORMATS:
        try:
            naive = datetime.strptime(text.strip(), fmt)
        except ValueError:
            continue
        return naive.replace(tzinfo=KYIV).isoformat()
    return None


def drift_warnings(entry, answer, start, end):
    """Everything in this answer the poller could not fully read, as sentences.

    Empty on a normal poll. Not an error: the payload is still published with
    whatever did parse, and the raw strings ride along beside it, so a changed
    format degrades to "shown verbatim, flagged" instead of to null.
    """
    out = []
    for name, raw in (("start_date", start), ("end_date", end)):
        if raw and parse_dtek_datetime(raw) is None:
            out.append("unreadable %s %r" % (name, raw))
    otype = (entry.get("type") or "").strip()
    if otype and otype not in OUTAGE_TYPES:
        out.append("unknown outage type %r" % otype)
    extra = sorted(set(entry) - ENTRY_KEYS)
    if extra:
        out.append("new field(s) in the house record: " + ", ".join(extra))
    extra = sorted(set(answer or {}) - ANSWER_KEYS)
    if extra:
        out.append("new field(s) beside data: " + ", ".join(extra))
    return out


def _entry_active(entry):
    """True when a getHomeNum house record carries an active outage."""
    return isinstance(entry, dict) and any(
        (entry.get(k) or "").strip()
        for k in ("sub_type", "start_date", "end_date"))


def street_scope(answer):
    """(houses with an outage record, houses listed) for the whole street.

    getHomeNum answers for every house on the street, not just ours, so this
    costs nothing. It separates a fault in this building (1 of 288, as on
    29.09.2026) from one on the line or the queue.
    """
    data = (answer or {}).get("data")
    if not isinstance(data, dict) or not data:
        return None, None
    hit = sum(1 for e in data.values() if _entry_active(e))
    return hit, len(data)


def queue_sort_key(code):
    """Numeric sort key so '2.1' precedes '10.1' and '14.1'."""
    clean = str(code).replace("GPV", "")
    m = re.match(r"^(\d+)\.(\d+)$", clean)
    if m:
        return (0, int(m.group(1)), int(m.group(2)), clean)
    return (1, 0, 0, clean)


def is_cek_queue(code):
    """True for CEK queues (GPV1001.1..GPV1006.2), kept separate from DTEK."""
    clean = str(code).replace("GPV", "")
    m = re.match(r"^(\d+)\.", clean)
    return bool(m and int(m.group(1)) >= 1000)


def yasno_slots_to_day(day_block, expected_date):
    """Convert a YASNO day slot list into a 24-char DTEK letter string, or None."""
    if not isinstance(day_block, dict):
        return None
    if day_block.get("status") != "ScheduleApplies":
        return None
    if str(day_block.get("date") or "")[:10] != expected_date.isoformat():
        return None
    slots = day_block.get("slots")
    if not isinstance(slots, list) or not slots:
        return None

    halves = ["yes"] * 48
    for sl in slots:
        if not isinstance(sl, dict):
            continue
        stype = sl.get("type")
        if stype in ("Definite", "Outage", "No"):
            kind = "no"
        elif stype in ("Possible", "Maybe"):
            kind = "maybe"
        else:
            continue
        start = max(0, min(1440, int(sl.get("start") or 0)))
        end = max(0, min(1440, int(sl.get("end") or 0)))
        for idx in range(48):
            a, b = idx * 30, (idx + 1) * 30
            if start < b and end > a:
                if halves[idx] != "no":
                    halves[idx] = kind

    out = []
    for hour in range(24):
        h0, h1 = halves[hour * 2], halves[hour * 2 + 1]
        if h0 == "yes" and h1 == "yes":
            st = "yes"
        elif h0 == "no" and h1 == "no":
            st = "no"
        elif h0 != "yes" and h1 != "yes":
            st = "maybe"
        elif h0 == "no":
            st = "first"
        elif h1 == "no":
            st = "second"
        elif h0 == "maybe":
            st = "mfirst"
        else:
            st = "msecond"
        out.append(STATE_LETTER[st])
    return "".join(out)


def build_all_queues(fact, preset, now, week_ok, is_cek):
    """Build compact per-queue schedules across every published queue for the map."""
    days = (fact or {}).get("data") or {}
    pdata = (preset or {}).get("data") or {}
    codes = set()
    if isinstance(days, dict) and days:
        for day_map in days.values():
            if isinstance(day_map, dict):
                codes.update(day_map.keys())
    if week_ok and isinstance(pdata, dict) and pdata:
        codes.update(pdata.keys())

    codes = sorted((c for c in codes if is_cek_queue(c) == bool(is_cek)),
                   key=queue_sort_key)
    if not codes:
        return {}

    today_day = tmrw_day = None
    if isinstance(days, dict) and days:
        keys = sorted(days, key=int)
        dates = [datetime.fromtimestamp(int(k), KYIV).date() for k in keys]
        today_idx = next((i for i, d in enumerate(dates) if d == now.date()), None)
        if today_idx is not None:
            today_day = days[keys[today_idx]]
            if today_idx + 1 < len(keys) and dates[today_idx + 1] == now.date() + timedelta(days=1):
                tmrw_day = days[keys[today_idx + 1]]

    out = {}
    for code in codes:
        q = code.replace("GPV", "")
        rec = {}
        if today_day is not None:
            t_str = encode_day(day_states(today_day, [code]))
            if t_str and not (set(t_str) <= {"?"}):
                rec["t"] = t_str
        if tmrw_day is not None:
            m_str = encode_day(day_states(tmrw_day, [code]))
            if m_str and not (set(m_str) <= {"?"}):
                rec["m"] = m_str
        if week_ok:
            w = week_states(preset, [code])
            if w:
                rec["w"] = w
        out[q] = rec
    return out


def resolve(entry, answer, fact, preset, now, prev_windows=None):
    """Turn one getHomeNum entry plus the current fact/preset into the payload."""
    queues = [q for q in (entry.get("sub_type_reason") or []) if q]
    names = (preset or {}).get("sch_names") or {}
    label = names.get(queues[0]) if len(queues) == 1 else None

    sub_type = (entry.get("sub_type") or "").strip()
    start = (entry.get("start_date") or "").strip()
    end = (entry.get("end_date") or "").strip()
    # DTEK signals "nothing recorded" by clearing all three, not by a flag.
    active = bool(sub_type or start or end)
    otype = (entry.get("type") or "").strip() or None

    out = {
        "queue": queues[0].replace("GPV", "") if len(queues) == 1 else None,
        "queue_code": queues[0] if len(queues) == 1 else None,
        "queue_label": label,
        "queues": queues,
        "multi_line": len(queues) > 1,
        "cek": bool(entry.get("cek")),
        "voluntarily": bool(entry.get("voluntarily")),
        "outage_active": active,
        "outage_type": otype,
        "outage_reason": sub_type or None,
        "outage_start": parse_dtek_datetime(start),
        "outage_end": parse_dtek_datetime(end),
        # Verbatim, so a format the parser misses is still on the dashboard.
        "outage_start_raw": start or None,
        "outage_end_raw": end or None,
        "warnings": drift_warnings(entry, answer, start, end),
        "schedule_update": (fact or {}).get("update"),
        # From preset, not fact, so this survives the early return below.
        "week": week_states(preset, queues),
    }

    # Whether DTEK is drawing any of this on its own site. `week` above stays
    # populated either way -- the pattern is still the last one published, and
    # nulling it would lose it from recorder history -- but week_in_effect is
    # what says whether it currently means anything.
    flags, week_ok, sched_ok, hidden = visibility(
        answer or {}, fact, preset, queues, entry)
    out["street_outages"], out["street_houses"] = street_scope(answer)
    out.update(
        week_in_effect=week_ok,
        schedule_visible=sched_ok,
        hidden_reason=hidden,
        # DTEK's own "information updated" date, minutes old, as against
        # schedule_update which is the stamp on the last published schedule and
        # has read 24.07.2026 since the day they suspended them.
        updated_at=(answer or {}).get("updateTimestamp"),
        dtek_flags=flags,
        all_queues=build_all_queues(fact, preset, now, week_ok, bool(entry.get("cek"))),
    )

    # fact.data is [] whenever stabilisation schedules are not in force, which
    # is a normal state of the world and not a failure. Everything schedule
    # shaped stays null rather than falling back to the weekly preset, which
    # would advertise outages that nobody has actually scheduled.
    days = (fact or {}).get("data") or {}
    if not isinstance(days, dict) or not days or not queues:
        out.update(schedule_in_effect=False, now_state=None, today=None,
                   tomorrow=None, next_outage_start=None, next_outage_end=None,
                   windows=[])
        return out

    # Day keys are epoch seconds at Kyiv midnight; fact.today names the first.
    # Taken from the data rather than computed from the local clock, so a box
    # in the wrong timezone reads the right column.
    keys = sorted(days, key=int)
    dates = [datetime.fromtimestamp(int(k), KYIV).date() for k in keys]
    states = [day_states(days[k], queues) for k in keys]

    today_idx = next((i for i, d in enumerate(dates) if d == now.date()), None)
    slots = []
    for date, day in zip(dates, states):
        if day:
            slots.extend(half_hour_slots(date, day))
    slots.sort()
    next_off, next_on = find_edges(slots, now)

    now_state = None
    if today_idx is not None and states[today_idx]:
        now_state = states[today_idx][now.hour]

    windows = dark_windows(slots, now)
    if dates and dates[0] >= now.date():
        first_day_start = datetime.combine(dates[0], dtime.min, tzinfo=KYIV)
        windows = carry_midnight_start(windows, first_day_start, prev_windows)

    out.update(
        schedule_in_effect=True,
        now_state=now_state,
        today=encode_day(states[today_idx]) if today_idx is not None else None,
        tomorrow=encode_day(states[today_idx + 1])
        if today_idx is not None and today_idx + 1 < len(states) else None,
        next_outage_start=next_off.isoformat() if next_off else None,
        next_outage_end=next_on.isoformat() if next_on else None,
        windows=windows,
    )
    return out


# --- the poll --------------------------------------------------------------

def house_entry(data, house):
    """Find our house in the street's house->record map, tolerantly."""
    if not isinstance(data, dict):
        return None
    if house in data:
        return data[house]
    want = house.strip().lower().replace(" ", "")
    for key, value in data.items():
        if key.strip().lower().replace(" ", "") == want:
            return value
    return None


def outage_only_street(data):
    """True when getHomeNum sent only active outage records, not the full street.

    Observed 26.11.2026 during Dnipro emergency outages: DTEK stopped carrying
    the schedule/queue address roster for streets under emergency outages, so
    `data` shrank from 287 houses to only those with a live outage (all with
    `sub_type_reason: []`). Once our house's own outage cleared, it vanished
    from `data`. An empty dict or list with result=True is the 0-outage limit
    of the same mode.

    On a normal street, entries carry `sub_type_reason` and/or inactive houses,
    so this returns False and a misspelt house number still fails loudly.
    """
    if data in ({}, []):
        return True
    if not isinstance(data, dict):
        return False
    return all(
        _entry_active(v) and not any(v.get("sub_type_reason") or ())
        for v in data.values()
    )


def fetch_entry(session, city, street, house):
    """getHomeNum -> (entry, answer), re-establishing a stale session once.

    Exactly one retry. A tight loop against a CDN is how a five-minute poll
    turns into a block, and nothing here is worth that. A non-JSON answer gets
    that retry too, RETRY_PAUSE later; the page it would take to re-bootstrap
    is bot-checked, so waiting is all there is.
    """
    for attempt in (1, 2):
        try:
            answer = session.post(address_fields(city, street, house))
        except NotJson as exc:
            if attempt == 2:
                raise
            log("%s -- retrying in %d s" % (exc, RETRY_PAUSE))
            time.sleep(RETRY_PAUSE)
            continue
        except urllib.error.HTTPError as exc:
            if exc.code != 400 or attempt == 2:
                raise
            log("400 -- session expired, re-bootstrapping")
            session.bootstrap()
            continue

        if answer.get("result"):
            data = answer.get("data")
            entry = house_entry(data, house)
            if entry is None:
                if outage_only_street(data):
                    # Leave sub_type_reason empty intentionally: DTEK's `fact`
                    # can still hold a schedule while emergency outages void it.
                    log("house %r absent from outage-only answer (%d entries) "
                        "-- treating as no outage" % (house, len(data)))
                    entry = {"sub_type": "", "start_date": "", "end_date": "",
                             "type": "", "sub_type_reason": [],
                             "voluntarily": None, "cek": None}
                else:
                    raise RuntimeError(
                        "no house %r on %r in %r -- check the spelling against "
                        "--find" % (house, street, city))
            # The answer, not just the entry: the visibility flags sit beside
            # `data` and are the whole point of visibility().
            return entry, answer

        # {"result": false, "text": "Error"} is ambiguous by design: a dead
        # session and a misspelt street look identical. Assume the session on
        # the first pass, and only then blame the address.
        if attempt == 1 and not session.bootstrapped:
            log("result=false -- re-bootstrapping before blaming the address")
            session.bootstrap()
            continue
        raise RuntimeError(
            "DTEK rejected the lookup for %r / %r / %r. Either the address is "
            "not spelled the way DTEK spells it (try --find), or the form "
            "encoding regressed -- see THE ONE REAL GOTCHA at the top."
            % (city, street, house))
    raise RuntimeError("unreachable")


def refresh_schedule(session):
    """checkDisconUpdate: 18 bytes when nothing changed, everything when it did."""
    # A stamp DTEK can only consider stale, so a cold cache gets the full
    # fact+preset without paying for the page.
    last = (session.fact or {}).get("update") or "01.01.2020 00:00"
    try:
        answer = session.post([("method", "checkDisconUpdate"), ("update", last)])
    except (urllib.error.URLError, ValueError) as exc:
        log("checkDisconUpdate failed, keeping cached schedule: %s" % exc)
        return
    if answer.get("result") and answer.get("fact"):
        log("schedule changed: %s -> %s"
            % (last, answer["fact"].get("update")))
        session.fact = answer["fact"]
        session.preset = answer.get("preset") or session.preset


# --- the announcement banner -------------------------------------------------

class _BannerText(HTMLParser):
    """Title and paragraphs of <div id="modal-attention">, as plain text.

    The site writes that div into the page only while it has something to say,
    and its own script shows it on load whenever it is there -- so a page
    without it means no announcement, not a parse failure.
    """

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0          # divs open inside the modal; 0 = outside it
        self.where = None       # "title", "text", or None
        self.mark = 0           # self.depth when the text div opened
        self.found = False
        self.title = []
        self.lines = [""]

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = (a.get("class") or "").split()
        if tag == "div" and a.get("id") == "modal-attention" and not self.depth:
            self.found, self.depth = True, 1
            return
        if not self.depth:
            return
        if tag == "div":
            self.depth += 1
            if "m-attention__text" in classes:
                self.where, self.mark = "text", self.depth
        elif "modal__title" in classes:
            self.where = "title"
        elif self.where == "text" and tag in ("p", "br", "li"):
            self.lines.append("")

    def handle_endtag(self, tag):
        if not self.depth:
            return
        if self.where == "title" and tag != "div":
            self.where = None
        elif tag == "div":
            if self.where == "text" and self.depth == self.mark:
                self.where = None
            self.depth -= 1

    def handle_data(self, data):
        if self.where == "title":
            self.title.append(data)
        elif self.where == "text":
            self.lines[-1] += data


def banner_scope(text, city):
    """Which place the banner names: city, region, country, or other.

    "country" is the whole of Ukraine, or no place at all (see OTHER_PLACE_RE);
    "other" is a named place that is not ours. Only "other" is not about us.

    The city comes from secrets.yaml ("м. Дніпро" or "Дніпро"), matched with at
    most a two-letter case ending: Дніпро, Дніпра, Дніпрі and Дніпром, but not
    Дніпропетровській, which is the region and says so below, nor Дніпровські,
    which is DTEK's own company name and appears in every notice they write.
    """
    name = re.sub(r"^(м\.|місто|смт\.?|с\.)\s*", "", (city or "").strip(),
                  flags=re.IGNORECASE).strip()
    if name:
        stem = name[:-1] if len(name) > 4 and name[-1].lower() in "оаеиіїяуюь" else name
        if re.search(r"(?<!\w)" + re.escape(stem) + r"\w{0,2}(?!\w)", text,
                     re.IGNORECASE):
            return "city"
    if REGION_RE.search(text):
        return "region"
    if COUNTRY_RE.search(text) or not OTHER_PLACE_RE.search(text):
        return "country"
    return "other"


def banner_emergency(text, city):
    """(scope, emergency) for a banner, judged one sentence at a time.

    A sentence raises the flag only if it has the outage words, an in-force
    verb, none of the not-now words, AND is about a place that includes us:
    our city, our region, the whole country, or no place named. A sentence
    that names somewhere else ("у Києві") never does, even when another
    sentence names our city -- the place is read off the sentence that says
    the outages are on. Leaning towards a missed flag over a false one is
    deliberate: the text is on the dashboard either way, and the flag is what
    an alert hangs off.
    """
    # "м. Київ" is not a sentence end: split there and "Київ застосовуються
    # екстрені відключення" names no place, which reads as country-wide.
    held = re.sub(r"(?i)(?<!\w)(м|с|смт|вул|обл|р-н)\.[ \t\xa0]+", "\\1.\x00", text)
    for sentence in (s.replace("\x00", " ")
                     for s in re.split(r"(?<=[.!?])\s+|\n", held)):
        if (EMERGENCY_RE.search(sentence) and BANNER_ACTIVE_RE.search(sentence)
                and not BANNER_NOT_NOW_RE.search(sentence)):
            scope = banner_scope(sentence, city)
            if scope != "other":
                return scope, True
    return banner_scope(text, city), False


def parse_banner(html, city):
    """The announcement banner as a dict, or None when the page carries none.

    DTEK writes these by hand, so `text` is always published verbatim: a
    rewording the patterns miss is still read on the dashboard, it just does
    not raise `emergency`. See banner_emergency() for what does.
    """
    p = _BannerText()
    p.feed(html)
    p.close()
    if not p.found:
        return None
    tidy = lambda s: re.sub(r"\s+", " ", s.replace("\xa0", " ")).strip()
    lines = [t for t in (tidy(x) for x in p.lines) if t]
    if not lines:
        return None
    text = "\n".join(lines)
    scope, emergency = banner_emergency(text, city)
    return {"title": tidy("".join(p.title)) or None, "text": text,
            "scope": scope, "emergency": emergency}


def fetch_banner(session, city):
    """GET the home page, gzipped, and read its banner. One attempt, no retry.

    The home page rather than /ua/shutdowns: both carry the same modal, and
    this one is ~72 KB gzipped against ~190 KB. Session cookies ride along
    because _open() adds them, which keeps this one visitor to the CDN.
    """
    log("GET %s" % BANNER_URL)
    req = urllib.request.Request(BANNER_URL)
    req.add_header("Accept-Encoding", "gzip")
    resp = session._open(req)
    raw = resp.read()
    if (resp.headers.get("Content-Encoding") or "").lower() == "gzip":
        raw = gzip.decompress(raw)
    html = raw.decode("utf-8", "replace")
    # A page without the site's own markup is a challenge or an error page, not
    # "no announcement"; saying "none" there would clear a real one.
    if "csrf-token" not in html:
        raise RuntimeError("the home page came back without the site's markup")
    return parse_banner(html, city)


# --- YASNO's per-queue status ------------------------------------------------

def yasno_day_for(block, expected_date):
    """Return the YASNO day block matching `expected_date`, checking both
    `today` and `tomorrow`.

    YASNO rolls its `today`/`tomorrow` keys over a few minutes past Kyiv
    midnight, so right after 00:00 `block["today"]` still holds yesterday's
    date while `block["tomorrow"]` already carries today's schedule and status.
    """
    if not isinstance(block, dict):
        return {}
    iso = expected_date.isoformat()
    for key in ("today", "tomorrow"):
        cand = block.get(key)
        if isinstance(cand, dict) and str(cand.get("date") or "")[:10] == iso:
            return cand
    return {}


def yasno_verdict(data, queues, today):
    """Whether YASNO says emergency outages are on for this address today.

    `data` is the planned-outages answer: {"3.1": {"today": {"date": ...,
    "status": ...}, "tomorrow": {...}, "updatedOn": ...}, ...}. `queues` are
    ours as DTEK names them ("GPV3.1"), possibly empty when DTEK is unread.
    `today` is the Kyiv date.

    Strict on purpose, like banner_emergency(): the flag needs the exact
    status, on a day block whose `.date` really is `today`, for one of our
    queues. With no queue known it needs EVERY queue in emergency -- a
    city-wide order -- because an emergency can cover only part of the city
    (YASNO marks it per queue). An unknown status is a warning, never the flag.
    """
    if not isinstance(data, dict) or not data:
        raise ValueError("YASNO answer is not a non-empty object")
    ours = [q.replace("GPV", "") for q in queues or []]
    warnings = []
    per_queue = {}
    for name, block in data.items():
        day = yasno_day_for(block, today)
        if day:
            status = day.get("status")
            if status not in YASNO_STATUSES:
                warnings.append("yasno: unknown status %r for queue %s" % (status, name))
            per_queue[name] = status
        else:
            raw_status = ((block or {}).get("today") or {}).get("status")
            if raw_status not in YASNO_STATUSES:
                warnings.append("yasno: unknown status %r for queue %s" % (raw_status, name))
            per_queue[name] = None
    if ours and not any(q in data for q in ours):
        warnings.append("yasno: our queue %s is not in the answer" % "/".join(ours))

    emergency_queues = sorted(q for q, s in per_queue.items() if s == YASNO_EMERGENCY)
    if ours:
        emergency = any(per_queue.get(q) == YASNO_EMERGENCY for q in ours)
    else:
        emergency = bool(per_queue) and len(emergency_queues) == len(per_queue)
    mine = data.get(ours[0]) if ours else None
    mine_today = yasno_day_for(mine, today) if mine else {}
    mine_tmrw = yasno_day_for(mine, today + timedelta(days=1)) if mine else {}
    rolled_over = bool(mine_today) and mine_today is (mine or {}).get("tomorrow")
    return {
        "yasno_status_today": (
            mine_today.get("status") if mine_today else ((mine or {}).get("today") or {}).get("status")
        ),
        "yasno_status_tomorrow": (
            mine_tmrw.get("status")
            if mine_tmrw
            else (None if rolled_over else ((mine or {}).get("tomorrow") or {}).get("status"))
        ),
        "yasno_updated_on": (mine or {}).get("updatedOn"),
        "yasno_emergency": emergency,
        "yasno_emergency_queues": emergency_queues,
        "yasno_warnings": warnings,
    }


def fetch_yasno():
    """GET the planned-outages JSON. One attempt; a page that is not JSON (an
    error page, a challenge) raises rather than reading as "no emergency"."""
    log("GET %s" % YASNO_URL)
    req = urllib.request.Request(YASNO_URL)
    req.add_header("Accept", "application/json")
    req.add_header("User-Agent", USER_AGENT)
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        return json.loads(resp.read().decode("utf-8"))


def yasno_notice_text(markup):
    """YASNO's notice HTML as plain text, one line per paragraph.

    "<p>У&nbsp;м.&nbsp;Дніпро&nbsp;...</p><p>У&nbsp;Дніпропетровській...</p>"
    -> "У м. Дніпро ...\\nУ Дніпропетровській ...". Lines are what
    banner_emergency() splits on, so each paragraph is judged on its own.
    """
    s = re.sub(r"(?i)<br\s*/?>|</p\s*>|</div\s*>|</li\s*>", "\n", markup or "")
    s = htmllib.unescape(re.sub(r"<[^>]*>", "", s))
    lines = (re.sub(r"\s+", " ", x.replace("\xa0", " ")).strip() for x in s.split("\n"))
    return "\n".join(x for x in lines if x)


def fetch_yasno_notice():
    """GET the settings JSON and return its notice as plain text ("" when YASNO
    shows none). Not JSON, or no startupModalMessage key at all, raises: an
    error page must not read as "no notice" and clear a real one."""
    log("GET %s" % YASNO_SETTINGS_URL)
    req = urllib.request.Request(YASNO_SETTINGS_URL)
    req.add_header("Accept", "application/json")
    req.add_header("User-Agent", USER_AGENT)
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if not isinstance(data, dict) or "startupModalMessage" not in data:
        raise ValueError("YASNO settings carry no startupModalMessage")
    return yasno_notice_text(data.get("startupModalMessage") or "")


YASNO_FIELDS = ("yasno_status_today", "yasno_status_tomorrow", "yasno_updated_on",
                "yasno_emergency", "yasno_emergency_queues")

_PLACE_PREFIX_RE = re.compile(r"^(м\.|смт\.?|с-ще|с\.|сел\.|місто)\s*", re.IGNORECASE)
_STREET_PREFIX_RE = re.compile(
    r"^(вул\.|пров\.|просп\.|ж/м|наб\.|пл\.|шосе|узвіз|тупик)\s*", re.IGNORECASE)


def _norm_yasno_text(text, strip_re):
    s = (text or "").strip().lower()
    s = s.replace("’", "'").replace("ʼ", "'").replace("`", "'")
    s = strip_re.sub("", s)
    return re.sub(r"\s+", " ", s).strip()


def _yasno_addr_get(endpoint, params):
    """GET a public YASNO address-lookup endpoint, returning parsed JSON or None on 400/404."""
    url = "%s/%s?%s" % (YASNO_ADDR_BASE, endpoint, urlencode(params))
    log("GET %s" % url)
    req = urllib.request.Request(url)
    req.add_header("Accept", "application/json")
    req.add_header("User-Agent", USER_AGENT)
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code in (400, 404):
            return None
        raise


def fetch_yasno_address_queue(city, street, house):
    """Resolve '<group>.<subgroup>' for (city, street, house) via YASNO's public address API."""
    if not (city and street and house):
        return None
    city_norm = _norm_yasno_text(city, _PLACE_PREFIX_RE)
    cities = []
    for q in (city.strip(), city_norm):
        if not q:
            continue
        cities = _yasno_addr_get("cities", {"regionId": 3, "dsoId": 301, "query": q}) or []
        if cities:
            break
    if not cities:
        return None
    city_low = city.strip().lower()
    city_obj = (
        next((c for c in cities if (c.get("value") or "").strip().lower() == city_low), None)
        or next((c for c in cities if _norm_yasno_text(c.get("value"), _PLACE_PREFIX_RE) == city_norm), None)
        or (cities[0] if len(cities) == 1 else None)
    )
    if not city_obj or city_obj.get("id") is None:
        return None
    cid = int(city_obj["id"])

    street_bare = _STREET_PREFIX_RE.sub("", street.strip()).strip()
    street_norm = _norm_yasno_text(street, _STREET_PREFIX_RE)
    street_tokens = sorted(street_norm.split())
    queries = []
    for q in (street.strip(), street_bare):
        if q and q not in queries:
            queries.append(q)
    words = [w for w in street_bare.split() if len(w) >= 3]
    if len(words) > 1:
        longest = max(words, key=len)
        if longest not in queries:
            queries.append(longest)

    streets = []
    street_obj = None
    street_low = street.strip().lower()
    for q in queries:
        res = _yasno_addr_get("streets", {"regionId": 3, "dsoId": 301, "cityId": cid, "query": q}) or []
        if not res:
            continue
        streets = res
        street_obj = (
            next((s for s in res if (s.get("value") or "").strip().lower() == street_low), None)
            or next((s for s in res if _norm_yasno_text(s.get("value"), _STREET_PREFIX_RE) == street_norm), None)
            or next((s for s in res if sorted(_norm_yasno_text(s.get("value"), _STREET_PREFIX_RE).split()) == street_tokens), None)
        )
        if street_obj:
            break
    if not street_obj and len(streets) == 1:
        street_obj = streets[0]
    if not street_obj or street_obj.get("id") is None:
        return None
    sid = int(street_obj["id"])

    house_str = house.strip()
    houses = _yasno_addr_get("houses", {"regionId": 3, "dsoId": 301, "cityId": cid, "streetId": sid, "query": house_str}) or []
    house_low = house_str.lower()
    house_compact = house_low.replace(" ", "")
    house_obj = (
        next((h for h in houses if (h.get("value") or "").strip().lower() == house_low), None)
        or next((h for h in houses if (h.get("value") or "").strip().lower().replace(" ", "") == house_compact), None)
    )
    if not house_obj or house_obj.get("id") is None:
        return None
    hid = int(house_obj["id"])

    grp = _yasno_addr_get("group", {"regionId": 3, "dsoId": 301, "cityId": cid, "streetId": sid, "houseId": hid})
    if isinstance(grp, dict) and grp.get("group"):
        return "%s.%s" % (grp["group"], grp.get("subgroup") or 1)
    return None


def yasno_all_queues(data, today):
    """Extract per-queue YASNO status and 24-char schedule fallback for every queue."""
    if not isinstance(data, dict):
        return {}
    tomorrow = today + timedelta(days=1)
    out = {}
    for name in sorted(data, key=queue_sort_key):
        block = data.get(name) or {}
        if not isinstance(block, dict):
            continue
        t_blk = yasno_day_for(block, today)
        m_blk = yasno_day_for(block, tomorrow)
        rec = {}
        if t_blk.get("status"):
            rec["y"] = t_blk.get("status")
        if m_blk.get("status"):
            rec["yt"] = m_blk.get("status")
        t_str = yasno_slots_to_day(t_blk, today)
        if t_str:
            rec["t"] = t_str
        m_str = yasno_slots_to_day(m_blk, tomorrow)
        if m_str:
            rec["m"] = m_str
        out[name] = rec
    return out


def apply_yasno(payload, cache, now, city=None, street=None, house=None):
    """Read YASNO and publish its verdict on `payload`, whether the DTEK poll
    worked or not -- the two sources fail independently.

    A failed read keeps the last verdict, with yasno_checked_at saying how old
    it is; the binary sensor stops trusting it after 20 minutes. A change of
    status keeps the raw answer next to DTEK's captures.

    The notice (fetch_yasno_notice) is read the same way but on its own: its
    own checked_at, so one endpoint failing never makes the other look fresh.
    It is judged exactly as DTEK's banner is, by banner_emergency() with the
    city from secrets.yaml (None when unreadable, which leaves only the
    no-place and country rules).
    """
    try:
        text = fetch_yasno_notice()
        scope, emergency = banner_emergency(text, city) if text else (None, False)
        prev_text = (cache.get("yasno_notice") or {}).get("text")
        cache["yasno_notice"] = {"text": text or None, "scope": scope,
                                 "emergency": emergency}
        cache["yasno_notice_checked_at"] = now.isoformat()
        payload["yasno_notice_error"] = None
        if prev_text != (text or None):
            save_yasno_capture({"settings_notice": text}, cache["yasno_notice"], now,
                               "notice")
    except Exception as exc:                      # noqa: BLE001 - see poll()
        log("yasno notice not read: %r" % exc)
        payload["yasno_notice_error"] = "%s: %s" % (type(exc).__name__, exc)
    notice = cache.get("yasno_notice") or {}
    payload["yasno_notice_text"] = notice.get("text")
    payload["yasno_notice_scope"] = notice.get("scope")
    payload["yasno_notice_emergency"] = bool(notice.get("emergency"))
    payload["yasno_notice_checked_at"] = cache.get("yasno_notice_checked_at")

    raw_yasno = None
    try:
        raw_yasno = fetch_yasno()
        verdict = yasno_verdict(raw_yasno, payload.get("queues") or [], now.date())
        y_queues = yasno_all_queues(raw_yasno, now.date())
        prev = (cache.get("yasno") or {}).get("yasno_status_today")
        prev_em = (cache.get("yasno") or {}).get("yasno_emergency")
        cache["yasno"] = verdict
        cache["yasno_queues"] = y_queues
        cache["yasno_queues_date"] = now.date().isoformat()
        cache["yasno_checked_at"] = now.isoformat()
        payload["yasno_error"] = None
        if (prev, prev_em) != (verdict["yasno_status_today"], verdict["yasno_emergency"]):
            save_yasno_capture(raw_yasno, verdict, now)
    except Exception as exc:                      # noqa: BLE001 - see poll()
        log("yasno not read: %r" % exc)
        payload["yasno_error"] = "%s: %s" % (type(exc).__name__, exc)
    verdict = cache.get("yasno") or {}
    for key in YASNO_FIELDS:
        payload[key] = verdict.get(key)
    payload["yasno_emergency"] = bool(verdict.get("yasno_emergency"))
    payload["yasno_checked_at"] = cache.get("yasno_checked_at")

    base_queues = payload.get("all_queues") or {}
    yq_map = {} if payload.get("cek") else (cache.get("yasno_queues") or {})
    yasno_today_fresh = (
        not payload.get("cek")
        and bool(yq_map)
        and (
            payload.get("yasno_error") is None
            or cache.get("yasno_queues_date") == now.date().isoformat()
        )
    )

    if payload.get("stale") and yasno_today_fresh:
        if (street or house) and not payload.get("address"):
            payload["address"] = ", ".join(p for p in (street, house) if p) or None

        ours = [q.replace("GPV", "") for q in payload.get("queues") or []]
        fetch_dt = parse_iso(payload.get("fetched_at"))
        need_addr_q = bool(city and street and house) and (
            not ours or fetch_dt is None or (now - fetch_dt) > timedelta(hours=24)
        )
        if need_addr_q:
            cached_addr = cache.get("yasno_addr") or {}
            addr_key = [city, street, house]
            cached_at = parse_iso(cached_addr.get("checked_at"))
            ttl = timedelta(hours=12) if cached_addr.get("queue") else timedelta(hours=1)
            if cached_addr.get("key") == addr_key and cached_at is not None and (now - cached_at) < ttl:
                resolved_q = cached_addr.get("queue")
            else:
                try:
                    resolved_q = fetch_yasno_address_queue(city, street, house)
                except Exception as exc:          # noqa: BLE001 - best-effort address fallback
                    log("yasno address lookup failed: %r" % exc)
                    resolved_q = None
                cache["yasno_addr"] = {
                    "key": addr_key,
                    "queue": resolved_q,
                    "checked_at": now.isoformat(),
                }
            if resolved_q and resolved_q in yq_map and resolved_q not in ours:
                for key in ("outage_type", "outage_reason", "outage_start", "outage_end",
                            "outage_start_raw", "outage_end_raw",
                            "street_outages", "street_houses", "week"):
                    payload[key] = None
                payload.update(
                    queues=["GPV" + resolved_q],
                    queue=resolved_q,
                    queue_code="GPV" + resolved_q,
                    queue_label="Черга " + resolved_q,
                    multi_line=False,
                    cek=False,
                    voluntarily=False,
                    outage_active=False,
                    week_in_effect=False,
                    hidden_reason="plan_off",
                )
                ours = [resolved_q]
                if raw_yasno is not None:
                    verdict = yasno_verdict(raw_yasno, payload["queues"], now.date())
                    cache["yasno"] = verdict
                    for key in YASNO_FIELDS:
                        payload[key] = verdict.get(key)
                    payload["yasno_emergency"] = bool(verdict.get("yasno_emergency"))

        # Expire stale DTEK address outage notices when DTEK itself has been stale.
        if payload.get("outage_active"):
            end_dt = parse_iso(payload.get("outage_end"))
            if ((end_dt is not None and now - end_dt > timedelta(hours=3))
                    or (fetch_dt is not None and now - fetch_dt > timedelta(hours=6))):
                payload["outage_active"] = False
                for key in ("outage_type", "outage_reason", "outage_start", "outage_end",
                            "outage_start_raw", "outage_end_raw",
                            "street_outages", "street_houses"):
                    payload[key] = None

        merged_queues = {}
        for q in sorted(set(base_queues) | set(yq_map), key=queue_sort_key):
            base = base_queues.get(q) or {}
            merged = {"w": base["w"]} if base.get("w") else {}
            yq = yq_map.get(q) or {}
            for k in ("y", "yt", "t", "m"):
                if yq.get(k) is not None:
                    merged[k] = yq[k]
            merged_queues[q] = merged
        payload["all_queues"] = merged_queues

        if ours and any(q in yq_map for q in ours):
            today_states = merge_day_strings([(yq_map.get(q) or {}).get("t") for q in ours])
            tmrw_states = merge_day_strings([(yq_map.get(q) or {}).get("m") for q in ours])
            slots = []
            if today_states:
                slots.extend(half_hour_slots(now.date(), today_states))
            if tmrw_states:
                slots.extend(half_hour_slots(now.date() + timedelta(days=1), tmrw_states))
            slots.sort()
            next_off, next_on = find_edges(slots, now)
            sched_active = bool(today_states or tmrw_states)
            windows = dark_windows(slots, now)
            prev_windows = cache.get("last_windows") or (cache.get("last_good") or {}).get("windows")
            if today_states:
                first_day_start = datetime.combine(now.date(), dtime.min, tzinfo=KYIV)
                windows = carry_midnight_start(windows, first_day_start, prev_windows)
            payload.update(
                schedule_in_effect=sched_active,
                schedule_visible=sched_active,
                now_state=today_states[now.hour] if today_states else None,
                today=encode_day(today_states) if today_states else None,
                tomorrow=encode_day(tmrw_states) if tmrw_states else None,
                next_outage_start=next_off.isoformat() if next_off else None,
                next_outage_end=next_on.isoformat() if next_on else None,
                windows=windows,
                schedule_source="yasno",
            )
            upd_dt = parse_iso(verdict.get("yasno_updated_on"))
            if upd_dt is not None:
                payload["schedule_update"] = upd_dt.astimezone(KYIV).strftime("%d.%m.%Y %H:%M")
        else:
            payload["schedule_source"] = None
    else:
        merged_queues = {}
        for q in sorted(set(base_queues) | set(yq_map), key=queue_sort_key):
            merged = dict(base_queues.get(q) or {})
            yq = yq_map.get(q) or {}
            for k in ("y", "yt"):
                if yq.get(k) is not None:
                    merged[k] = yq[k]
            for k in ("t", "m"):
                if not merged.get(k) and yq.get(k):
                    merged[k] = yq[k]
            merged_queues[q] = merged
        payload["all_queues"] = merged_queues
        payload["schedule_source"] = (
            "dtek" if (not payload.get("stale") and payload.get("schedule_in_effect")) else None
        )

    # Replace, never accumulate: a stale payload is last run's, YASNO's old
    # warnings included.
    payload["warnings"] = [w for w in payload.get("warnings") or []
                           if not w.startswith("yasno:")] + list(
                               verdict.get("yasno_warnings") or [])
    if payload.get("windows") is not None:
        cache["last_windows"] = payload["windows"]
    return payload


def fetch_dtek_bot(url, token):
    """GET MeterBots' cached DTEK bot push state (LAN only, never touches Telegram)."""
    log("GET %s" % url)
    req = urllib.request.Request(url)
    req.add_header("Accept", "application/json")
    req.add_header("X-Dtekbot-Token", token)
    with urllib.request.urlopen(req, timeout=5) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if not isinstance(data, dict) or not data.get("ok"):
        raise ValueError("MeterBots returned invalid DTEK bot state: %r" % (data,))
    return data


def apply_dtek_bot(payload, cache, now, bot_url=None, bot_token=None):
    """Merge MeterBots' Telegram push outage state into `payload` when DTEK is stale.

    When DTEK's website is healthy (`stale=False`), the website remains
    authoritative (`outage_source="dtek"` if active) while still refreshing the
    bot listener's health fields if configured. When DTEK is stale, an active
    bot push holds `outage_active=True` strictly until `outage_end` and expires
    at `now >= outage_end`.
    """
    prev_source = payload.get("outage_source")
    payload["outage_source"] = (
        "dtek" if (not payload.get("stale") and payload.get("outage_active")) else None
    )

    configured = bool(bot_url and bot_token)
    if not configured:
        payload["bot_checked_at"] = None
        payload["bot_connected"] = None
        payload["bot_error"] = None
        if payload.get("stale") and prev_source == "dtek_bot":
            payload["outage_active"] = False
            for key in ("outage_type", "outage_reason", "outage_start", "outage_end",
                        "outage_start_raw", "outage_end_raw", "outage_source"):
                payload[key] = None
            if payload.get("status") in ("outage", "outage_planned", "outage_emergency"):
                payload["status"] = "stale"
        return payload

    try:
        data = fetch_dtek_bot(bot_url, bot_token)
        cache["dtek_bot"] = data
        cache["dtek_bot_checked_at"] = now.isoformat()
        payload["bot_error"] = None
    except Exception as exc:                      # noqa: BLE001 - see poll()
        log("dtek bot state not read: %r" % exc)
        payload["bot_error"] = "%s: %s" % (type(exc).__name__, exc)

    bot = cache.get("dtek_bot") or {}
    checked_at = cache.get("dtek_bot_checked_at")
    checked_dt = parse_iso(checked_at)
    fresh = (
        payload["bot_error"] is None
        or (checked_dt is not None and (now - checked_dt) < timedelta(minutes=15))
    )
    payload["bot_checked_at"] = checked_at
    payload["bot_connected"] = (
        bool(bot.get("listener_connected") and bot.get("authorized")) if fresh else False
    )

    if not payload.get("stale"):
        return payload

    bot_active = False
    if bot.get("outage_active") is True:
        end_dt = parse_iso(bot.get("outage_end"))
        if end_dt is not None:
            bot_active = now < end_dt
        else:
            ev_dt = parse_iso(bot.get("last_event_at"))
            bot_active = ev_dt is not None and (now - ev_dt) < timedelta(hours=6)

    if bot_active:
        payload["outage_active"] = True
        payload["outage_type"] = bot.get("outage_type") or "2"
        payload["outage_reason"] = bot.get("outage_reason")
        payload["outage_start"] = bot.get("outage_start")
        payload["outage_end"] = bot.get("outage_end")
        payload["outage_start_raw"] = bot.get("outage_start_raw")
        payload["outage_end_raw"] = bot.get("outage_end_raw")
        payload["street_outages"] = None
        payload["street_houses"] = None
        payload["outage_source"] = "dtek_bot"
        payload["status"] = status_for(payload)
    else:
        payload["outage_active"] = False
        for key in ("outage_type", "outage_reason", "outage_start", "outage_end",
                    "outage_start_raw", "outage_end_raw", "outage_source"):
            payload[key] = None
        if payload.get("status") in ("outage", "outage_planned", "outage_emergency"):
            payload["status"] = "stale"
    return payload


def save_yasno_capture(raw, verdict, now, label=None):
    """The raw YASNO answer whenever our status (or the notice) changes. Best
    effort. Rotated independently of DTEK's own captures."""
    stamp = now.isoformat()[:19].replace(":", "").replace("-", "")
    try:
        CAPTURE_DIR.mkdir(parents=True, exist_ok=True)
        path = CAPTURE_DIR / ("yasno_%s_%s.json" % (
            stamp, label or verdict.get("yasno_status_today") or "none"))
        path.write_text(json.dumps({"_meta": {"captured_at": now.isoformat(),
                                              "verdict": verdict},
                                    "planned_outages": raw},
                                   ensure_ascii=False, indent=1), encoding="utf-8")
        log("captured %s" % path.name)
        for old in sorted(CAPTURE_DIR.glob("yasno_*.json"))[:-CAPTURE_KEEP]:
            old.unlink()
    except OSError as exc:
        log("yasno capture not written: %s" % exc)


def status_for(payload):
    if not payload.get("outage_active"):
        return "ok"
    return {"1": "outage_planned", "2": "outage_emergency"}.get(
        payload.get("outage_type"), "outage")


def save_capture(answer, payload, session, house):
    """Keep the raw answer whenever the status or the warnings change.

    The 29.09.2026 golden fixture was captured by hand with the outage an hour
    from ending. This makes the next one a file copy. Same shape as
    tools/fixtures/dtek_emergency_20260929.json, so a capture drops into
    test_dtek_schedule.py unchanged. No cookies, no CSRF, no street name.
    Best effort, like save_cache().
    """
    stamp = payload["fetched_at"][:19].replace(":", "").replace("-", "")
    body = {"_meta": {"captured_at": payload["fetched_at"], "house": house,
                      "status": payload["status"],
                      "warnings": payload["warnings"],
                      # The announcement banner as read, so real wordings
                      # pile up to check EMERGENCY_RE against.
                      "banner": {k: payload.get("banner_" + k) for k in
                                 ("title", "text", "scope", "emergency")}},
            "getHomeNum": answer, "fact": session.fact, "preset": session.preset}
    try:
        CAPTURE_DIR.mkdir(parents=True, exist_ok=True)
        path = CAPTURE_DIR / ("%s_%s.json" % (stamp, payload["status"]))
        path.write_text(json.dumps(body, ensure_ascii=False, indent=1),
                        encoding="utf-8")
        log("captured %s" % path.name)
        dtek_caps = sorted(p for p in CAPTURE_DIR.glob("*.json")
                           if not p.name.startswith("yasno_"))
        for old in dtek_caps[:-CAPTURE_KEEP]:
            old.unlink()
    except OSError as exc:
        log("capture not written: %s" % exc)


def poll(cache):
    city, street, house = read_secrets()
    session = Session(cache)
    if not session.csrf or not session.cookies or not session.preset:
        session.bootstrap()

    entry, answer = fetch_entry(session, city, street, house)
    refresh_schedule(session)

    now = datetime.now(KYIV).replace(microsecond=0)
    prev = cache.get("last_good") or {}
    payload = resolve(entry, answer, session.fact, session.preset, now,
                      prev_windows=cache.get("last_windows") or prev.get("windows"))
    # The address DTEK matched, so the dashboard can say which building this
    # schedule is for. Published from here rather than typed into the Lovelace
    # card, because dashboards/ IS committed and secrets.yaml deliberately is
    # not -- a card option would put the home address into git.
    #
    # Street and house only. The city never varies for one house and would just
    # eat the width of the line that shows this.
    payload["address"] = ", ".join(p for p in (street, house) if p) or None
    payload["status"] = status_for(payload)
    payload["fetched_at"] = now.isoformat()
    payload["stale"] = False
    payload["error"] = None

    # The announcement banner, which no AJAX answer carries. Its own failure
    # never fails the poll: the last banner read stays published, with
    # banner_checked_at still saying when that was. Deliberately not a
    # `warnings` entry -- those trigger captures, and a flaky GET would rotate
    # the real ones out.
    if backoff_active(cache, "banner_backoff_until", now):
        log("banner poll in backoff until %s" % cache.get("banner_backoff_until"))
        payload["banner_error"] = cache.get("banner_last_error")
    else:
        try:
            cache["banner"] = fetch_banner(session, city)
            cache["banner_checked_at"] = now.isoformat()
            cache["banner_fail_count"] = 0
            cache["banner_backoff_until"] = None
            cache["banner_last_error"] = None
            payload["banner_error"] = None
        except Exception as exc:                  # noqa: BLE001 - see above
            log("banner not read: %r" % exc)
            err_msg = "%s: %s" % (type(exc).__name__, exc)
            payload["banner_error"] = err_msg
            if is_waf_error(exc):
                bfails = int(cache.get("banner_fail_count") or 0) + 1
                bmins = BANNER_BACKOFF_MINS[min(bfails - 1, len(BANNER_BACKOFF_MINS) - 1)]
                cache["banner_fail_count"] = bfails
                cache["banner_last_error"] = err_msg
                cache["banner_backoff_until"] = (now + timedelta(minutes=bmins)).isoformat()
    banner = cache.get("banner") or {}
    payload.update(banner_title=banner.get("title"),
                   banner_text=banner.get("text"),
                   banner_scope=banner.get("scope"),
                   banner_emergency=bool(banner.get("emergency")),
                   banner_checked_at=cache.get("banner_checked_at"))

    # last_good also carries YASNO's warnings (apply_yasno() adds them after
    # this); they have their own captures, so they must not trigger DTEK's.
    prev_warnings = [w for w in prev.get("warnings") or []
                     if not w.startswith("yasno:")]
    if ((prev.get("status"), prev_warnings, prev.get("banner_text"))
            != (payload["status"], payload["warnings"], payload["banner_text"])):
        save_capture(answer, payload, session, house)

    cache.update(cookies=session.cookies, csrf=session.csrf,
                 preset=session.preset, fact=session.fact, last_good=payload)
    save_cache(cache)
    return payload


# --- address lookup --------------------------------------------------------

def find(term, street_term):
    """Print DTEK's own spelling of a city, or of a street inside one.

    getStreets is 582 KB and is never called by the poll -- it exists so that
    filling in secrets.yaml is a lookup instead of a guess.
    """
    session = Session({})
    session.bootstrap()
    streets = session.post([("method", "getStreets")]).get("streets") or {}

    cities = [c for c in streets if term.lower() in c.lower()]
    if not cities:
        print("no city matching %r among %d" % (term, len(streets)))
        return 1
    for city in sorted(cities)[:20]:
        if street_term is None:
            print(city)
            continue
        matches = [s for s in streets[city] if street_term.lower() in s.lower()]
        print("%s  (%d streets, %d matching)"
              % (city, len(streets[city]), len(matches)))
        for name in sorted(matches)[:40]:
            print("    " + name)
    return 0


# --- entry point -----------------------------------------------------------

VERBOSE = False


def main(argv=None):
    global VERBOSE
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--verbose", action="store_true", help="request log on stderr")
    ap.add_argument("--force-dtek", action="store_true",
                    help="bypass DTEK poll backoff timer for this run")
    ap.add_argument("--find", metavar="CITY",
                    help="print DTEK's spelling of matching cities and exit")
    ap.add_argument("--street", metavar="TEXT",
                    help="with --find, also list matching streets in each city")
    args = ap.parse_args(argv)
    VERBOSE = args.verbose

    if args.find:
        return find(args.find, args.street)

    cache = load_cache()
    now = datetime.now(KYIV).replace(microsecond=0)
    if not args.force_dtek and backoff_active(cache, "dtek_backoff_until", now):
        log("DTEK poll in backoff until %s -- YASNO only" % cache.get("dtek_backoff_until"))
        payload = dict(cache.get("last_good") or {})
        payload["status"] = "stale" if payload else "error"
        payload["stale"] = True
        payload["error"] = cache.get("dtek_last_error") or "DTEK poll in backoff"
        payload.setdefault("fetched_at", None)
    else:
        try:
            payload = poll(cache)
            clear_dtek_backoff(cache)
        except Exception as exc:                  # noqa: BLE001 - see below
            # Deliberately bare. This is the last line before a command_line sensor,
            # and the difference between a wrong number and no number at all is the
            # difference between a stale reading and every dependent entity in the
            # house going unavailable at once.
            log("poll failed: %r" % exc)
            record_dtek_failure(cache, exc, now)
            payload = dict(cache.get("last_good") or {})
            payload["status"] = "stale" if payload else "error"
            payload["stale"] = True
            payload["error"] = "%s: %s" % (type(exc).__name__, exc)
            payload.setdefault("fetched_at", None)

    # YASNO after both branches: its emergency flag must not depend on DTEK.
    # The address judges YASNO's notice and resolves our queue if DTEK is down.
    try:
        city, street, house = read_secrets()
    except Exception as exc:                      # noqa: BLE001 - see above
        log("secrets not read for yasno fallback: %r" % exc)
        city = street = house = None
    apply_yasno(payload, cache, datetime.now(KYIV).replace(microsecond=0), city, street, house)
    bot_url, bot_token = read_bot_secrets()
    apply_dtek_bot(payload, cache, datetime.now(KYIV).replace(microsecond=0), bot_url, bot_token)
    save_cache(cache)

    print(json.dumps(payload, ensure_ascii=False, separators=(",", ":")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
