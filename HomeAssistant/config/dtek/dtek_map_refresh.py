"""Incremental, rate-limited YASNO queue refresh for dtek-map-data.json.

Intended to be run one-shot by Home Assistant's `command_line` sensor
(`packages/dtek_map_refresh.yaml`) once a day at 04:30 (or manually via
`--force`), with `--status-only` for instant zero-network HA startup. Uses
Python stdlib only, keeps a single persistent TLS socket with strict pacing
and exponential backoff, updates JSON atomically, leaves zero background
processes or temp files, and always prints one JSON status line on stdout
before exiting 0.
"""
import argparse
import http.client
import json
import math
import os
import random
import re
import signal
import ssl
import sys
import time
import urllib.parse
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

try:
    import fcntl
except ImportError:  # Windows local unit tests
    fcntl = None

KYIV = ZoneInfo("Europe/Kyiv")
DTEK_DIR = Path(__file__).resolve().parent
WWW_DIR = DTEK_DIR.parent / "www"
DEFAULT_ANCHORS = DTEK_DIR / "dtek_map_anchors.json"
DEFAULT_MAP = WWW_DIR / "dtek-map-data.json"
DEFAULT_STATUS = DTEK_DIR / ".map_refresh_status.json"
DEFAULT_LOG = DTEK_DIR / "map_refresh.log"
DEFAULT_CACHE = DTEK_DIR / ".cache.json"
DEFAULT_LOCK = Path("/tmp/dtek_map_refresh.lock") if os.name != "nt" else DTEK_DIR / ".dtek_map_refresh.lock"

YASNO_HOST = "app.yasno.ua"
YASNO_BASE_PATH = "/api/blackout-service/public/shutdowns/addresses/v2"
USER_AGENT = "HomeSweetHome-dtek-map-refresh/1.0"
BAD_STATES = frozenset(("unknown", "unavailable", "none", ""))


class AbortRefreshError(RuntimeError):
    """Raised when circuit breakers trip so we stop hitting the API cleanly."""


def queue_sort_key(q):
    m = re.match(r"^(\d+)\.(\d+)$", str(q))
    if m:
        return (int(m.group(1)), int(m.group(2)), "")
    return (9999, 9999, str(q))


def norm_name(s):
    s = (s or "").strip().lower()
    s = s.replace("’", "'").replace("ʼ", "'").replace("`", "'").replace("'", "")
    s = re.sub(r"^(м\.|смт\.?|с-ще|с\.|сел\.|місто)\s*", "", s)
    return re.sub(r"\s+", " ", s).strip()


def shares_from_counts(counts):
    total = sum(counts.values())
    if total <= 0:
        return {}, None
    top = sorted(counts.items(), key=lambda kv: (-kv[1], queue_sort_key(kv[0])))[:5]
    sub_tot = sum(v for _, v in top)
    raw_pcts = [(k, v * 100.0 / sub_tot) for k, v in top]
    ints = {k: int(math.floor(p)) for k, p in raw_pcts}
    rem = 100 - sum(ints.values())
    for k, _ in sorted(raw_pcts, key=lambda kv: -(kv[1] - math.floor(kv[1]))):
        if rem <= 0:
            break
        ints[k] += 1
        rem -= 1
    ints = {k: v for k, v in sorted(ints.items(), key=lambda kv: (-kv[1], queue_sort_key(kv[0]))) if v > 0}
    dom = next(iter(ints)) if ints else None
    return ints, dom


def counts_for_shares(counts, shares):
    return {q: int(counts[q]) for q in shares if counts.get(q)}


def atomic_write_text(path, text):
    """Write UTF-8 text atomically and always remove temp file if anything fails."""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.tmp.{os.getpid()}")
    try:
        with open(tmp, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp, path)
    finally:
        if tmp.exists():
            try:
                tmp.unlink()
            except OSError:
                pass


def cleanup_stale_temps(dirs, max_age_s=900, now_epoch=None):
    """Sweep leftover `.name.tmp.pid` files left behind by interrupted runs."""
    now_ep = time.time() if now_epoch is None else now_epoch
    pid_suffix = f".tmp.{os.getpid()}"
    for d in dirs:
        d = Path(d)
        if not d.is_dir():
            continue
        for entry in d.iterdir():
            nm = entry.name
            if not (nm.startswith(".") and ".tmp." in nm):
                continue
            try:
                age = now_ep - entry.stat().st_mtime
                if age >= max_age_s or nm.endswith(pid_suffix):
                    entry.unlink()
            except OSError:
                pass


def append_log(log_path, lines, max_lines=200):
    """Append lines to a rolling bounded log file (kept <= max_lines)."""
    log_path = Path(log_path)
    existing = []
    if log_path.is_file():
        try:
            existing = log_path.read_text(encoding="utf-8", errors="replace").splitlines()
        except OSError:
            existing = []
    combined = (existing + list(lines))[-max_lines:]
    atomic_write_text(log_path, "\n".join(combined) + "\n")


class FileLock:
    """Non-blocking advisory flock; no-op fallback on Windows for unit tests."""

    def __init__(self, path):
        self.path = Path(path)
        self._fh = None
        self.acquired = False

    def __enter__(self):
        if fcntl is None:
            self.acquired = True
            return self
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._fh = open(self.path, "a+", encoding="utf-8")
        try:
            fcntl.flock(self._fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            self.acquired = True
        except BlockingIOError:
            self._fh.close()
            self._fh = None
            self.acquired = False
        return self

    def __exit__(self, *_):
        if self._fh is not None:
            try:
                if self.acquired and fcntl is not None:
                    fcntl.flock(self._fh.fileno(), fcntl.LOCK_UN)
            finally:
                self._fh.close()
                self._fh = None


class RateLimiter:
    """Enforce a strict minimum spacing between outbound HTTP requests."""

    def __init__(self, min_interval_s=0.25, clock_fn=None, sleep_fn=None):
        self.min_interval_s = max(0.0, float(min_interval_s))
        self.clock = clock_fn or time.monotonic
        self.sleep = sleep_fn or time.sleep
        self._next_at = None

    def acquire(self):
        if self.min_interval_s <= 0:
            return
        now = self.clock()
        if self._next_at is not None and now < self._next_at:
            self.sleep(self._next_at - now)
            now = self.clock()
        self._next_at = now + self.min_interval_s


class YasnoClient:
    """Single-connection HTTP/1.1 Keep-Alive client with pacing and incremental backoff."""

    def __init__(
        self,
        limiter,
        host=YASNO_HOST,
        base_path=YASNO_BASE_PATH,
        timeout=12.0,
        max_retries=4,
        base_backoff=1.5,
        max_consec_429=3,
        max_consec_errors=8,
        sleep_fn=None,
        jitter_fn=None,
        conn_factory=None,
    ):
        self.limiter = limiter
        self.host = host
        self.base_path = base_path.rstrip("/")
        self.timeout = timeout
        self.max_retries = max_retries
        self.base_backoff = base_backoff
        self.max_consec_429 = max_consec_429
        self.max_consec_errors = max_consec_errors
        self.sleep = sleep_fn or time.sleep
        self.jitter = jitter_fn or (lambda: random.uniform(0.0, 0.4))
        self._ssl_ctx = ssl.create_default_context() if conn_factory is None else None
        self._conn_factory = conn_factory or (
            lambda: http.client.HTTPSConnection(self.host, 443, timeout=self.timeout, context=self._ssl_ctx)
        )
        self._conn = None
        self.requests = 0
        self.retries = 0
        self.rate_limit_hits = 0
        self.errors_count = 0
        self._consec_429 = 0
        self._consec_errors = 0
        self._memo = {}

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        if self._conn is not None:
            try:
                self._conn.close()
            except Exception:
                pass
            self._conn = None

    def _reset_conn(self):
        self.close()

    def _ensure_conn(self):
        if self._conn is None:
            self._conn = self._conn_factory()
        return self._conn

    @staticmethod
    def _retry_after(header_val):
        if not header_val:
            return None
        try:
            sec = float(str(header_val).strip())
            if math.isfinite(sec) and sec > 0:
                return min(30.0, max(1.0, sec))
        except ValueError:
            pass
        return None

    def get_json(self, endpoint, params):
        key = (endpoint, tuple(sorted((str(k), str(v)) for k, v in params.items())))
        if key in self._memo:
            return self._memo[key]

        path = f"{self.base_path}/{endpoint}?" + urllib.parse.urlencode(params)
        headers = {
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
            "Connection": "keep-alive",
        }

        for attempt in range(self.max_retries + 1):
            self.limiter.acquire()
            self.requests += 1
            retry_delay = None
            try:
                conn = self._ensure_conn()
                conn.request("GET", path, headers=headers)
                resp = conn.getresponse()
                raw = resp.read()
                status = resp.status
                will_close = getattr(resp, "will_close", False)
                retry_hdr = resp.getheader("Retry-After") if hasattr(resp, "getheader") else None
                if will_close:
                    self._reset_conn()

                if status in (400, 404):
                    self._consec_429 = 0
                    self._consec_errors = 0
                    self._memo[key] = None
                    return None
                if status == 429:
                    self.rate_limit_hits += 1
                    self._consec_429 += 1
                    self._consec_errors += 1
                    if self._consec_429 >= self.max_consec_429:
                        raise AbortRefreshError(
                            f"Circuit breaker: {self._consec_429} consecutive HTTP 429 rate limits on {endpoint}"
                        )
                    retry_delay = self._retry_after(retry_hdr) or min(
                        30.0, self.base_backoff * (2 ** attempt) + self.jitter()
                    )
                elif status >= 500 or status != 200:
                    self.errors_count += 1
                    self._consec_429 = 0
                    self._consec_errors += 1
                    if self._consec_errors >= self.max_consec_errors:
                        raise AbortRefreshError(
                            f"Circuit breaker: {self._consec_errors} consecutive HTTP errors (last {status})"
                        )
                    retry_delay = min(30.0, self.base_backoff * (2 ** attempt) + self.jitter())
                else:
                    data = json.loads(raw.decode("utf-8", "replace"))
                    self._consec_429 = 0
                    self._consec_errors = 0
                    self._memo[key] = data
                    return data
            except AbortRefreshError:
                self._reset_conn()
                raise
            except (OSError, TimeoutError, http.client.HTTPException, json.JSONDecodeError, ValueError) as exc:
                self._reset_conn()
                self.errors_count += 1
                self._consec_429 = 0
                self._consec_errors += 1
                if self._consec_errors >= self.max_consec_errors:
                    raise AbortRefreshError(
                        f"Circuit breaker: {self._consec_errors} consecutive transport errors (last: {exc})"
                    ) from exc
                retry_delay = min(30.0, self.base_backoff * (2 ** attempt) + self.jitter())

            if attempt >= self.max_retries:
                break
            self.retries += 1
            self.sleep(retry_delay)

        return None


def resolve_cities(client):
    """Fetch YASNO cities for region=3, dso=301 and build exact + normalized lookup maps."""
    by_exact = {}
    by_norm = {}
    dnipro_city_id = None
    for pref in ("м.", "смт", "с-ще", "с."):
        items = client.get_json("cities", {"regionId": 3, "dsoId": 301, "query": pref}) or []
        for it in items:
            cid = int(it["id"])
            val = (it.get("value") or "").strip()
            low = val.lower()
            by_exact.setdefault(low, cid)
            nn = norm_name(val)
            # Prefer "м." over villages if two settlements share a stem.
            if nn not in by_norm or low.startswith("м."):
                by_norm[nn] = cid
            if low.startswith("м.") and nn == "дніпро":
                dnipro_city_id = cid
    if dnipro_city_id is None:
        raise RuntimeError("Could not locate 'м. Дніпро' in YASNO cities response")
    return by_exact, by_norm, dnipro_city_id


def lookup_city_id(name, by_exact, by_norm):
    low = (name or "").strip().lower()
    if low in by_exact:
        return by_exact[low]
    return by_norm.get(norm_name(name))


def sample_street(client, city_id, street_name, max_houses=2):
    streets = client.get_json("streets", {"regionId": 3, "dsoId": 301, "cityId": city_id, "query": street_name})
    if not streets:
        bare = re.sub(r"^(вул\.|пров\.|просп\.|ж/м|наб\.|пл\.|шосе|узвіз|тупик)\s*", "", street_name, flags=re.I)
        if bare and bare != street_name:
            streets = client.get_json("streets", {"regionId": 3, "dsoId": 301, "cityId": city_id, "query": bare})
    if not streets:
        return []
    target = next(
        (s for s in streets if (s.get("value") or "").strip().lower() == street_name.strip().lower()),
        streets[0],
    )
    return _sample_street_houses(client, city_id, int(target["id"]), max_houses=max_houses)


def _sample_street_houses(client, city_id, street_id, max_houses=2):
    houses = []
    for hq in ("1", "2", "3", "5", "10", "12"):
        res = client.get_json(
            "houses", {"regionId": 3, "dsoId": 301, "cityId": city_id, "streetId": street_id, "query": hq}
        )
        if res:
            houses = res
            break
    out = []
    for h in houses[:max_houses]:
        g = client.get_json(
            "group",
            {"regionId": 3, "dsoId": 301, "cityId": city_id, "streetId": street_id, "houseId": h["id"]},
        )
        if isinstance(g, dict) and g.get("group"):
            out.append(f"{g['group']}.{g.get('subgroup') or 1}")
    return out


def sample_settlement(client, city_id, max_houses=2):
    streets = []
    for sq in ("вул.", "Центр", "Шевч", "Миру", "Садов", "Молод", "Степ"):
        res = client.get_json("streets", {"regionId": 3, "dsoId": 301, "cityId": city_id, "query": sq})
        if res:
            streets = res
            break
    if not streets:
        return []
    out = []
    for st in streets[:2]:
        out.extend(_sample_street_houses(client, city_id, int(st["id"]), max_houses=max_houses))
        if len(out) >= max_houses:
            break
    return out[:max_houses]


def _parse_iso(val):
    if not val:
        return None
    try:
        dt = datetime.fromisoformat(str(val))
        return dt if dt.tzinfo is not None else dt.replace(tzinfo=KYIV)
    except ValueError:
        return None


def _clean_queue(q):
    if q is None:
        return None
    s = str(q).strip()
    return None if s.lower() in BAD_STATES else s


def should_run(
    now,
    status,
    map_generated_at,
    current_queue,
    force=False,
    overdue_hours=26.0,
    cooldown_min=15.0,
):
    """Decide whether to scrape YASNO on this invocation: (run: bool, reason: str)."""
    if force:
        return True, "manual"

    status = status or {}
    last_run = _parse_iso(status.get("last_run_at"))
    last_ok = _parse_iso(status.get("last_ok_at")) or _parse_iso(map_generated_at)

    if last_run is not None and (now - last_run) < timedelta(minutes=cooldown_min):
        if status.get("last_action") in ("refreshed", "error"):
            return False, "cooldown"

    local_now = now.astimezone(KYIV)
    in_daily_window = (4, 20) <= (local_now.hour, local_now.minute) <= (5, 10)
    if in_daily_window and (last_ok is None or last_ok.astimezone(KYIV).date() < local_now.date()):
        return True, "daily"

    return False, "up_to_date"


def recompute_map(map_data, anchors, hr_counts, qtr_counts, now_iso):
    """Return a new map payload with updated queue shares/counts and preserved geometry."""
    out = dict(map_data)
    dnipro_hr_id = anchors.get("dnipro_hromada_id")
    hr_neighbors = anchors.get("hromada_neighbors") or {}

    district_counts = defaultdict(Counter)
    dnipro_total = Counter()
    for qa in anchors.get("dnipro_quarters") or []:
        qid = qa["quarter_id"]
        did = qa["district_id"]
        qc = qtr_counts.get(qid)
        if qc:
            district_counts[did].update(qc)
            dnipro_total.update(qc)

    eff_hr_counts = {hid: Counter(cnt) for hid, cnt in hr_counts.items() if cnt}
    if dnipro_hr_id and dnipro_total:
        eff_hr_counts[dnipro_hr_id] = dnipro_total

    new_hromadas = []
    for hr in map_data.get("hromadas") or []:
        h = dict(hr)
        hid = h.get("id")
        cnt = eff_hr_counts.get(hid)
        if cnt:
            shares, dom = shares_from_counts(cnt)
            h["s"] = shares
            h["c"] = counts_for_shares(cnt, shares)
            h["d"] = dom
            h["n"] = sum(cnt.values())
        else:
            w_counts = defaultdict(float)
            for nid, weight in hr_neighbors.get(hid) or []:
                ncnt = eff_hr_counts.get(nid)
                if not ncnt:
                    continue
                for q, v in ncnt.items():
                    w_counts[q] += weight * v
            if w_counts:
                shares, dom = shares_from_counts(w_counts)
                h["s"] = shares
                h["c"] = {}
                h["d"] = dom
                h["n"] = 0
        new_hromadas.append(h)

    dist_fallback = {}
    new_districts = []
    for dr in map_data.get("districts") or []:
        d = dict(dr)
        did = d.get("id")
        cnt = district_counts.get(did)
        if cnt:
            shares, dom = shares_from_counts(cnt)
            d["s"] = shares
            d["c"] = counts_for_shares(cnt, shares)
            d["d"] = dom
            d["n"] = sum(cnt.values())
        dist_fallback[did] = (d.get("s") or {}, d.get("d"))
        new_districts.append(d)

    qtr_to_dist = {qa["quarter_id"]: qa["district_id"] for qa in anchors.get("dnipro_quarters") or []}
    new_quarters = []
    for qr in map_data.get("quarters") or []:
        q = dict(qr)
        qid = q.get("id")
        cnt = qtr_counts.get(qid)
        if cnt:
            shares, dom = shares_from_counts(cnt)
            q["s"] = shares
            q["c"] = counts_for_shares(cnt, shares)
            q["d"] = dom
            q["n"] = sum(cnt.values())
        else:
            did = qtr_to_dist.get(qid)
            if did and did in dist_fallback and dist_fallback[did][0]:
                q["s"], q["d"] = dist_fallback[did]
                q["c"] = {}
                q["n"] = 0
        new_quarters.append(q)

    queues_seen = sorted(
        {q for r in new_hromadas + new_districts + new_quarters for q in (r.get("s") or {})},
        key=queue_sort_key,
    )
    stats = dict(map_data.get("stats") or {})
    stats["hromadas_verified"] = sum(1 for h in new_hromadas if (h.get("n") or 0) > 0)
    stats["refresh_samples"] = sum(h.get("n") or 0 for h in new_hromadas)

    out["generated_at"] = now_iso
    out["queues_seen"] = queues_seen
    out["stats"] = stats
    out["hromadas"] = new_hromadas
    out["districts"] = new_districts
    out["quarters"] = new_quarters
    return out


def _read_cache_queue(cache_path):
    if not Path(cache_path).is_file():
        return None
    try:
        data = json.loads(Path(cache_path).read_text(encoding="utf-8"))
        payload = data.get("last_good") or data.get("payload") or {}
        q = _clean_queue(payload.get("queue"))
        if q:
            return q
        qs = payload.get("queues") or []
        if qs:
            return " / ".join(str(x).replace("GPV", "") for x in qs)
    except Exception:
        pass
    return None


def _base_status(prev, now_iso, current_queue, log_path):
    return {
        "status": prev.get("status", "ok"),
        "last_action": prev.get("last_action", "init"),
        "trigger_reason": prev.get("trigger_reason"),
        "last_run_at": now_iso,
        "last_ok_at": prev.get("last_ok_at"),
        "map_generated_at": prev.get("map_generated_at"),
        "duration_s": 0.0,
        "home_queue": current_queue or prev.get("home_queue"),
        "dnipro_city_id": prev.get("dnipro_city_id"),
        "requests": 0,
        "retries": 0,
        "rate_limit_hits": 0,
        "errors_count": 0,
        "hromadas_ok": prev.get("hromadas_ok", 0),
        "hromadas_total": prev.get("hromadas_total", 0),
        "quarters_ok": prev.get("quarters_ok", 0),
        "quarters_total": prev.get("quarters_total", 0),
        "samples": prev.get("samples", 0),
        "error": None,
        "failed_targets": [],
        "log_file": str(log_path),
    }


def run_refresh(args, now=None, client_factory=None):
    t_start = time.monotonic()
    now_dt = now or datetime.now(KYIV).replace(microsecond=0)
    now_iso = now_dt.isoformat()

    anchors_path = Path(args.anchors)
    map_path = Path(args.map)
    status_path = Path(args.status)
    log_path = Path(args.log)

    prev_status = {}
    if status_path.is_file():
        try:
            prev_status = json.loads(status_path.read_text(encoding="utf-8"))
        except Exception:
            prev_status = {}

    current_queue = _clean_queue(args.queue) or _read_cache_queue(args.cache)
    map_data = json.loads(map_path.read_text(encoding="utf-8"))
    map_gen_at = map_data.get("generated_at")

    if getattr(args, "status_only", False):
        out = _base_status(prev_status, now_iso, current_queue, log_path)
        out["map_generated_at"] = map_gen_at
        if not out.get("last_ok_at") and map_gen_at:
            out["last_ok_at"] = map_gen_at
        if not prev_status:
            out["status"] = "ok"
            out["last_action"] = "boot_cached"
            out["trigger_reason"] = "status_only"
        else:
            out["last_run_at"] = prev_status.get("last_run_at") or now_iso
            out["duration_s"] = prev_status.get("duration_s", 0.0)
            out["requests"] = prev_status.get("requests", 0)
            out["retries"] = prev_status.get("retries", 0)
            out["rate_limit_hits"] = prev_status.get("rate_limit_hits", 0)
            out["errors_count"] = prev_status.get("errors_count", 0)
            out["error"] = prev_status.get("error")
            out["failed_targets"] = prev_status.get("failed_targets") or []
        return out

    cleanup_stale_temps([map_path.parent, status_path.parent, log_path.parent])
    anchors = json.loads(anchors_path.read_text(encoding="utf-8"))

    if not args.dry_run:
        with FileLock(args.lock) as lock:
            if not lock.acquired:
                out = _base_status(prev_status, now_iso, current_queue, log_path)
                out["status"] = "locked"
                out["last_action"] = "locked"
                out["map_generated_at"] = map_gen_at
                out["error"] = "Another refresh run holds the lock"
                append_log(log_path, [f"{now_iso} LOCKED {out['error']}"])
                return out
            return _run_unlocked(
                args, t_start, now_dt, now_iso, prev_status, current_queue,
                map_data, anchors, map_path, status_path, log_path, client_factory,
            )
    return _run_unlocked(
        args, t_start, now_dt, now_iso, prev_status, current_queue,
        map_data, anchors, map_path, status_path, log_path, client_factory,
    )


def _run_unlocked(
    args, t_start, now_dt, now_iso, prev_status, current_queue,
    map_data, anchors, map_path, status_path, log_path, client_factory,
):
    out = _base_status(prev_status, now_iso, current_queue, log_path)
    out["map_generated_at"] = map_data.get("generated_at")
    if not out.get("last_ok_at") and map_data.get("generated_at"):
        out["last_ok_at"] = map_data.get("generated_at")

    do_run, reason = should_run(
        now_dt, prev_status, map_data.get("generated_at"), current_queue,
        force=args.force, overdue_hours=args.overdue_hours, cooldown_min=args.cooldown_min,
    )
    out["trigger_reason"] = reason
    if not do_run:
        out["status"] = "ok"
        out["last_action"] = reason
        out["duration_s"] = round(time.monotonic() - t_start, 2)
        if not args.dry_run:
            atomic_write_text(status_path, json.dumps(out, ensure_ascii=False, indent=2) + "\n")
            cleanup_stale_temps([map_path.parent, status_path.parent])
        if args.verbose:
            print(f"[map-refresh] skipped ({reason}); next at 04:30 or queue change", file=sys.stderr)
        return out

    hr_list = list(anchors.get("hromadas") or [])
    qtr_list = list(anchors.get("dnipro_quarters") or [])
    if args.limit is not None:
        half = max(1, args.limit // 2)
        hr_list = hr_list[:half]
        qtr_list = qtr_list[: max(1, args.limit - len(hr_list))]

    out["hromadas_total"] = len(hr_list)
    out["quarters_total"] = len(qtr_list)

    limiter = RateLimiter(min_interval_s=args.min_interval)
    client = client_factory(limiter) if client_factory else YasnoClient(limiter)
    hr_counts = defaultdict(Counter)
    qtr_counts = defaultdict(Counter)
    failed_targets = []

    try:
        with client:
            by_exact, by_norm, dnipro_id = resolve_cities(client)
            out["dnipro_city_id"] = dnipro_id
            if args.verbose:
                print(f"[map-refresh] trigger={reason} dnipro_city_id={dnipro_id}", file=sys.stderr)

            for qa in qtr_list:
                qid = qa["quarter_id"]
                got_q = []
                for street_name in qa.get("streets") or []:
                    qs = sample_street(client, dnipro_id, street_name, max_houses=2)
                    got_q.extend(qs)
                if got_q:
                    qtr_counts[qid].update(got_q)
                else:
                    failed_targets.append(f"{qid}:{(qa.get('streets') or ['?'])[0]}")

            for hr in hr_list:
                hid = hr["id"]
                want_anchors = 2 if hr.get("mixed") else 1
                got_h = []
                tried = 0
                for anc in hr.get("anchors") or []:
                    cid = lookup_city_id(anc.get("city"), by_exact, by_norm)
                    if cid is None:
                        continue
                    tried += 1
                    if anc.get("type") == "street" and anc.get("street"):
                        qs = sample_street(client, cid, anc["street"], max_houses=2)
                    else:
                        qs = sample_settlement(client, cid, max_houses=2)
                    if qs:
                        got_h.extend(qs)
                        if len(got_h) >= want_anchors * 2 or (not hr.get("mixed") and got_h):
                            break
                if got_h:
                    hr_counts[hid].update(got_h)
                else:
                    first_anc = (hr.get("anchors") or [{}])[0]
                    failed_targets.append(f"{hid}:{first_anc.get('city', '?')}")

        h_ok = len(hr_counts)
        q_ok = len(qtr_counts)
        out["hromadas_ok"] = h_ok
        out["quarters_ok"] = q_ok
        out["samples"] = sum(sum(c.values()) for c in hr_counts.values()) + sum(sum(c.values()) for c in qtr_counts.values())
        out["requests"] = client.requests
        out["retries"] = client.retries
        out["rate_limit_hits"] = client.rate_limit_hits
        out["errors_count"] = client.errors_count
        out["failed_targets"] = failed_targets[:10]

        h_min = 1 if args.limit else max(1, int(len(hr_list) * 0.70))
        q_min = 1 if args.limit else max(1, int(len(qtr_list) * 0.70))
        if h_ok < h_min or q_ok < q_min:
            raise RuntimeError(
                f"Too few anchors answered (hromadas {h_ok}/{len(hr_list)} min {h_min}, "
                f"quarters {q_ok}/{len(qtr_list)} min {q_min}) — kept existing map unchanged"
            )

        updated = recompute_map(map_data, anchors, hr_counts, qtr_counts, now_iso)
        text = json.dumps(updated, ensure_ascii=False, separators=(",", ":")) + "\n"
        out["status"] = "ok"
        out["last_action"] = "refreshed" if not args.dry_run else "dry_run"
        out["last_ok_at"] = now_iso
        out["map_generated_at"] = now_iso
        out["duration_s"] = round(time.monotonic() - t_start, 2)
        if not args.dry_run:
            atomic_write_text(map_path, text)
            atomic_write_text(status_path, json.dumps(out, ensure_ascii=False, indent=2) + "\n")
            append_log(log_path, [
                f"{now_iso} OK trigger={reason} queue={current_queue} dur={out['duration_s']}s "
                f"hr={h_ok}/{len(hr_list)} qtr={q_ok}/{len(qtr_list)} samples={out['samples']} "
                f"req={out['requests']} ret={out['retries']} 429={out['rate_limit_hits']}"
            ])
        return out
    except (AbortRefreshError, RuntimeError, OSError, KeyError, ValueError, TypeError) as exc:
        out["status"] = "error"
        out["last_action"] = "error"
        out["error"] = f"{type(exc).__name__}: {exc}"
        out["requests"] = getattr(client, "requests", out["requests"])
        out["retries"] = getattr(client, "retries", out["retries"])
        out["rate_limit_hits"] = getattr(client, "rate_limit_hits", out["rate_limit_hits"])
        out["errors_count"] = getattr(client, "errors_count", out["errors_count"])
        out["failed_targets"] = failed_targets[:10]
        out["duration_s"] = round(time.monotonic() - t_start, 2)
        if not args.dry_run:
            try:
                atomic_write_text(status_path, json.dumps(out, ensure_ascii=False, indent=2) + "\n")
                append_log(log_path, [
                    f"{now_iso} ERROR trigger={reason} dur={out['duration_s']}s "
                    f"req={out['requests']} err={out['error']} failed={','.join(out['failed_targets'][:5])}"
                ])
            except OSError:
                pass
        return out
    finally:
        cleanup_stale_temps([map_path.parent, status_path.parent, log_path.parent])


def parse_args(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--anchors", default=str(DEFAULT_ANCHORS))
    ap.add_argument("--map", default=str(DEFAULT_MAP))
    ap.add_argument("--status", default=str(DEFAULT_STATUS))
    ap.add_argument("--log", default=str(DEFAULT_LOG))
    ap.add_argument("--cache", default=str(DEFAULT_CACHE))
    ap.add_argument("--lock", default=str(DEFAULT_LOCK))
    ap.add_argument("--queue", default=None, help="current home queue from HA sensor.dtek_queue")
    ap.add_argument("--force", action="store_true", help="refresh even if map is already up to date")
    ap.add_argument("--status-only", action="store_true", help="return cached status and map timestamp without scraping YASNO")
    ap.add_argument("--dry-run", action="store_true", help="query YASNO and compute without writing files")
    ap.add_argument("--limit", type=int, default=None, help="cap anchors for smoke testing")
    ap.add_argument("--min-interval", type=float, default=0.25, help="minimum seconds between HTTP requests")
    ap.add_argument("--overdue-hours", type=float, default=26.0)
    ap.add_argument("--cooldown-min", type=float, default=15.0)
    ap.add_argument("--verbose", action="store_true", help="trace progress on stderr")
    return ap.parse_args(argv)


def main(argv=None):
    for sig in (getattr(signal, "SIGTERM", None), getattr(signal, "SIGINT", None)):
        if sig is not None:
            signal.signal(sig, lambda *_args: (_ for _ in ()).throw(KeyboardInterrupt()))
    args = parse_args(argv)
    try:
        res = run_refresh(args)
    except KeyboardInterrupt:
        res = {
            "status": "error",
            "last_action": "interrupted",
            "last_run_at": datetime.now(KYIV).replace(microsecond=0).isoformat(),
            "error": "Interrupted by signal",
            "log_file": str(args.log),
        }
    print(json.dumps(res, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
