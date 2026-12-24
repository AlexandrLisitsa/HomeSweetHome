"""Event-driven watcher for DTEK Dnipro Grids' Telegram bot (@DTEKDniprovskiElektromerezhiBot).

Instead of polling the bot on a timer (which spams the chat and risks Telegram
FloodWait), MeterBots keeps one persistent MTProto connection via tgclient and
listens for incoming push messages. Each start/extension push is parsed into
a structured outage record held active strictly until its stated `outage_end`
timestamp (even if mains returns early), clearing automatically at `outage_end`
unless a newer message updates it.

Configuration (.env):
    DTEKBOT_TOKEN         what Home Assistant sends as X-Dtekbot-Token
    DTEKBOT_BOT           default DTEKDniprovskiElektromerezhiBot
    DTEKBOT_WEBHOOK_URL   optional HA webhook URL to wake sensor.dtek_shutdowns
    DTEKBOT_STATE_FILE    default /data/dtek_bot_state.json
"""
from __future__ import annotations

import json
import os
import pathlib
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from . import tgclient

KYIV = ZoneInfo("Europe/Kyiv")
DEFAULT_BOT = "DTEKDniprovskiElektromerezhiBot"
DEFAULT_STATE_FILE = "/data/dtek_bot_state.json"

# Retain prior outage metadata across an extension that arrives after the
# previous estimate elapsed (e.g. 20:12 -> 20:32 on 05.12.2026).
LAST_OUTAGE_TTL = timedelta(hours=12)
# Fallback expiry if DTEK ever sends an outage push without a parseable end time.
NO_END_TTL = timedelta(hours=6)

_MENU_PROMPT_RE = re.compile(
    r"\n*Оберіть потрібний розділ, натиснувши кнопку нижче.*$",
    re.IGNORECASE | re.DOTALL,
)
_DATETIME_RE = re.compile(
    r"(?:до|орієнтовно\s+до)\s+"
    r"(\d{1,2}:\d{2}\s+\d{2}\.\d{2}\.\d{4}|\d{2}\.\d{2}\.\d{4}\s+\d{1,2}:\d{2})",
    re.IGNORECASE,
)
_REASON_RE = re.compile(r"(?:^|\n)\s*Причина:\s*([^\n]+)", re.IGNORECASE)

_CLEARED_RE = re.compile(
    r"не\s+зафіксовано\s+відключен"
    r"|роботи\s+(?:успішно\s+)?завершен"
    r"|(?:електропостачання|електроенергі\w+)\b[^.!?\n]*\bвідновлен[оа]\b"
    r"|\bвідновлен[оа]\b[^.!?\n]*(?:електропостачання|електроенергі\w+)",
    re.IGNORECASE,
)
_EXTENDED_RE = re.compile(
    r"необхідно\s+більше\s+часу|перенесен|продовжен|плануємо\s+завершити",
    re.IGNORECASE,
)
_START_RE = re.compile(
    r"відсутня\s+електроенергі|зафіксовано\s+відключен|відключення\s+електроенергі",
    re.IGNORECASE,
)
_PLANNED_RE = re.compile(r"планов", re.IGNORECASE)


def bot_username():
    return (os.environ.get("DTEKBOT_BOT") or DEFAULT_BOT).strip().lstrip("@")


def state_path():
    return pathlib.Path(os.environ.get("DTEKBOT_STATE_FILE") or DEFAULT_STATE_FILE)


def webhook_url():
    val = (os.environ.get("DTEKBOT_WEBHOOK_URL") or "").strip()
    return val or None


def _to_kyiv(dt):
    if dt is None:
        return datetime.now(KYIV).replace(microsecond=0)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=KYIV, microsecond=0)
    return dt.astimezone(KYIV).replace(microsecond=0)


def parse_iso(value):
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(str(value))
    except (TypeError, ValueError):
        return None
    return _to_kyiv(dt)


def _parse_dtek_dt(raw):
    text = re.sub(r"\s+", " ", (raw or "").strip())
    if not text:
        return None, None

    # Normalize rare "24:00 DD.MM.YYYY" into next-day 00:00.
    m24 = re.match(r"^24:00\s+(\d{2}\.\d{2}\.\d{4})$", text)
    if m24:
        d = datetime.strptime(m24.group(1), "%d.%m.%Y").replace(tzinfo=KYIV) + timedelta(days=1)
        return d.isoformat(), text

    for fmt in ("%H:%M %d.%m.%Y", "%d.%m.%Y %H:%M"):
        try:
            naive = datetime.strptime(text, fmt)
            dt = naive.replace(tzinfo=KYIV)
            return dt.isoformat(), dt.strftime("%H:%M %d.%m.%Y")
        except ValueError:
            continue
    return None, text


def _strip_menu_prompt(text):
    return _MENU_PROMPT_RE.sub("", (text or "").replace("\r\n", "\n")).strip()


def parse_message(text, msg_date=None, msg_id=None):
    """Parse one message from @DTEKDniprovskiElektromerezhiBot.

    Returns a normalized event dict with `kind` in {"start", "extended", "cleared"},
    or None if the message is menu boilerplate / marketing / unrelated noise.
    """
    body = _strip_menu_prompt(text)
    if not body:
        return None

    dt = _to_kyiv(msg_date)
    dt_iso = dt.isoformat()
    dt_raw = dt.strftime("%H:%M %d.%m.%Y")

    end_match = _DATETIME_RE.search(body)
    end_iso, end_raw = _parse_dtek_dt(end_match.group(1)) if end_match else (None, None)

    if _CLEARED_RE.search(body):
        return {
            "kind": "cleared",
            "msg_id": msg_id,
            "received_at": dt_iso,
            "raw_text": body,
        }

    if _EXTENDED_RE.search(body) and end_iso is not None:
        return {
            "kind": "extended",
            "msg_id": msg_id,
            "received_at": dt_iso,
            "outage_end": end_iso,
            "outage_end_raw": end_raw,
            "raw_text": body,
        }

    if _START_RE.search(body):
        rm = _REASON_RE.search(body)
        reason = rm.group(1).strip().rstrip(".") if rm else None
        is_planned = bool(_PLANNED_RE.search(reason or body))
        return {
            "kind": "start",
            "msg_id": msg_id,
            "received_at": dt_iso,
            "outage_type": "1" if is_planned else "2",
            "outage_reason": reason,
            "outage_start": dt_iso,
            "outage_start_raw": dt_raw,
            "outage_end": end_iso,
            "outage_end_raw": end_raw,
            "raw_text": body,
        }

    return None


def _is_event_active(ev, now):
    if not isinstance(ev, dict):
        return False
    end_dt = parse_iso(ev.get("outage_end"))
    if end_dt is not None:
        return now < end_dt
    ev_dt = parse_iso(ev.get("received_at") or ev.get("outage_start"))
    return ev_dt is not None and (now - ev_dt) < NO_END_TTL


class DtekStore:
    """Thread-safe persisted state for the latest DTEK bot outage pushes."""

    def __init__(self, path=None):
        self.path = pathlib.Path(path) if path is not None else state_path()
        self._lock = threading.Lock()
        self._last_msg_id = 0
        self._last_event_at = None
        self._active_event = None
        self._last_outage = None
        self._load()

    def _load(self):
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except Exception:
            return
        if not isinstance(data, dict):
            return
        self._last_msg_id = int(data.get("last_msg_id") or 0)
        self._last_event_at = data.get("last_event_at")
        self._active_event = data.get("active_event")
        self._last_outage = data.get("last_outage")

    def _save_locked(self):
        payload = {
            "last_msg_id": self._last_msg_id,
            "last_event_at": self._last_event_at,
            "active_event": self._active_event,
            "last_outage": self._last_outage,
        }
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self.path.with_suffix(".tmp")
            tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
            os.replace(tmp, self.path)
        except OSError as exc:
            print("dtekwatch: failed to write %s: %s" % (self.path, exc),
                  file=sys.stderr, flush=True)

    @property
    def last_msg_id(self):
        with self._lock:
            return self._last_msg_id

    def _fresh_prior(self, msg_dt):
        if _is_event_active(self._active_event, msg_dt):
            return self._active_event
        lo = self._last_outage
        if not isinstance(lo, dict):
            return None
        ref = parse_iso(lo.get("outage_end")) or parse_iso(lo.get("received_at")) or parse_iso(lo.get("outage_start"))
        if ref is not None and (msg_dt - ref) <= LAST_OUTAGE_TTL:
            return lo
        return None

    def _snapshot_locked(self, now, listener_connected=None, authorized=None):
        if listener_connected is None or authorized is None:
            rt = tgclient.runtime_status()
            if listener_connected is None:
                listener_connected = bool(rt.get("connected"))
            if authorized is None:
                authorized = bool(rt.get("authorized"))

        ev = self._active_event
        active = _is_event_active(ev, now)
        base = {
            "ok": True,
            "bot": bot_username(),
            "listener_connected": bool(listener_connected),
            "authorized": bool(authorized),
            "last_msg_id": self._last_msg_id,
            "last_event_at": self._last_event_at,
        }
        if active:
            base.update({
                "outage_active": True,
                "event_kind": ev.get("kind"),
                "outage_type": ev.get("outage_type"),
                "outage_reason": ev.get("outage_reason"),
                "outage_start": ev.get("outage_start"),
                "outage_end": ev.get("outage_end"),
                "outage_start_raw": ev.get("outage_start_raw"),
                "outage_end_raw": ev.get("outage_end_raw"),
                "raw_text": ev.get("raw_text"),
            })
        else:
            base.update({
                "outage_active": False,
                "event_kind": None,
                "outage_type": None,
                "outage_reason": None,
                "outage_start": None,
                "outage_end": None,
                "outage_start_raw": None,
                "outage_end_raw": None,
                "raw_text": None,
            })
        return base

    def snapshot(self, now=None, listener_connected=None, authorized=None):
        now_kyiv = _to_kyiv(now)
        with self._lock:
            return self._snapshot_locked(now_kyiv, listener_connected, authorized)

    def apply_message(self, text, msg_date=None, msg_id=None, now=None, allow_same_id=False):
        """Process one incoming bot message. Returns (changed_outage, snapshot)."""
        now_kyiv = _to_kyiv(now)
        msg_dt = _to_kyiv(msg_date)
        parsed = parse_message(text, msg_dt, msg_id)

        with self._lock:
            if msg_id is not None:
                if msg_id < self._last_msg_id:
                    return False, self._snapshot_locked(now_kyiv)
                if msg_id == self._last_msg_id:
                    if not allow_same_id:
                        return False, self._snapshot_locked(now_kyiv)
                    if parsed is None or parsed.get("raw_text") == (self._active_event or {}).get("raw_text"):
                        return False, self._snapshot_locked(now_kyiv)
                self._last_msg_id = int(msg_id)

            if parsed is None:
                if msg_id is not None:
                    self._save_locked()
                return False, self._snapshot_locked(now_kyiv)

            kind = parsed["kind"]
            was_active = _is_event_active(self._active_event, now_kyiv)

            if kind == "cleared":
                self._active_event = None
                self._last_event_at = parsed["received_at"]
                self._save_locked()
                return bool(was_active), self._snapshot_locked(now_kyiv)

            if kind == "extended":
                prior = self._fresh_prior(msg_dt) or {}
                ev = {
                    "msg_id": msg_id,
                    "kind": "extended",
                    "received_at": parsed["received_at"],
                    "outage_type": prior.get("outage_type") or "2",
                    "outage_reason": prior.get("outage_reason"),
                    "outage_start": prior.get("outage_start") or parsed["received_at"],
                    "outage_start_raw": prior.get("outage_start_raw") or msg_dt.strftime("%H:%M %d.%m.%Y"),
                    "outage_end": parsed["outage_end"],
                    "outage_end_raw": parsed["outage_end_raw"],
                    "raw_text": parsed["raw_text"],
                }
                self._active_event = ev
                self._last_outage = dict(ev)
                self._last_event_at = parsed["received_at"]
                self._save_locked()
                return _is_event_active(ev, now_kyiv) or was_active, self._snapshot_locked(now_kyiv)

            # kind == "start"
            ev = {
                "msg_id": msg_id,
                "kind": "start",
                "received_at": parsed["received_at"],
                "outage_type": parsed["outage_type"],
                "outage_reason": parsed["outage_reason"],
                "outage_start": parsed["outage_start"],
                "outage_start_raw": parsed["outage_start_raw"],
                "outage_end": parsed["outage_end"],
                "outage_end_raw": parsed["outage_end_raw"],
                "raw_text": parsed["raw_text"],
            }
            self._active_event = ev
            self._last_outage = dict(ev)
            self._last_event_at = parsed["received_at"]
            self._save_locked()
            return _is_event_active(ev, now_kyiv) or was_active, self._snapshot_locked(now_kyiv)


_STORE = None
_STORE_LOCK = threading.Lock()


def get_store():
    global _STORE
    with _STORE_LOCK:
        if _STORE is None:
            _STORE = DtekStore()
        return _STORE


def reset_store_for_tests(path=None):
    global _STORE
    with _STORE_LOCK:
        _STORE = DtekStore(path=path)
        return _STORE


def get_state(now=None):
    """Read-only snapshot served by GET /dtek/bot/state."""
    return get_store().snapshot(now=now)


def post_webhook(url, event_kind, msg_id, timeout=10):
    """Best-effort LAN POST to wake HA after a relevant DTEK bot push."""
    if not url:
        return False
    body = json.dumps({"event": event_kind, "msg_id": msg_id}).encode("utf-8")
    for attempt in (1, 2):
        req = urllib.request.Request(url, data=body, method="POST")
        req.add_header("Content-Type", "application/json")
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if 200 <= resp.status < 300:
                    return True
        except (urllib.error.URLError, OSError) as exc:
            print("dtekwatch: webhook attempt %d failed: %s" % (attempt, exc),
                  file=sys.stderr, flush=True)
            if attempt == 1:
                time.sleep(1)
    return False


def _dispatch_webhook(event_kind, msg_id):
    url = webhook_url()
    if not url:
        return
    t = threading.Thread(
        target=post_webhook,
        args=(url, event_kind, msg_id),
        name="dtek-webhook",
        daemon=True,
    )
    t.start()


def _state_key(snap):
    return (
        bool(snap.get("outage_active")),
        snap.get("event_kind"),
        snap.get("outage_type"),
        snap.get("outage_reason"),
        snap.get("outage_end"),
    )


async def catch_up(client, bot, store, now=None):
    """Fetch any messages missed while disconnected and replay in id order."""
    now_kyiv = _to_kyiv(now)
    last_id = store.last_msg_id
    if last_id > 0:
        msgs = await client.get_messages(bot, min_id=last_id, limit=20)
    else:
        msgs = await client.get_messages(bot, limit=10)

    before = _state_key(store.snapshot(now=now_kyiv))
    for msg in sorted((m for m in (msgs or []) if not getattr(m, "out", False)),
                      key=lambda m: m.id):
        text = getattr(msg, "raw_text", None) or getattr(msg, "text", None) or ""
        mdate = getattr(msg, "date", None) or now_kyiv
        store.apply_message(text, mdate, msg.id, now=now_kyiv)

    after_snap = store.snapshot(now=now_kyiv)
    after = _state_key(after_snap)
    if after != before and (after_snap.get("outage_active") or before[0]):
        _dispatch_webhook(after_snap.get("event_kind") or "cleared",
                          after_snap.get("last_msg_id"))
    return after_snap


async def attach(client):
    """Hook attached on TelegramRuntime connect/reconnect."""
    bot_name = bot_username()
    bot = await client.get_entity(bot_name)
    store = get_store()

    async def _handle(event, is_edit=False):
        msg = getattr(event, "message", event)
        if getattr(msg, "out", False):
            return
        text = getattr(msg, "raw_text", None) or getattr(msg, "text", None) or ""
        mdate = getattr(msg, "date", None) or datetime.now(KYIV)
        mid = getattr(msg, "id", None)
        changed, snap = store.apply_message(text, mdate, mid, allow_same_id=is_edit)
        if changed:
            _dispatch_webhook(snap.get("event_kind") or "cleared", mid)

    if not getattr(client, "_dtekwatch_attached", False):
        from telethon import events

        async def _on_new(event):
            await _handle(event, is_edit=False)

        async def _on_edit(event):
            await _handle(event, is_edit=True)

        client.add_event_handler(_on_new, events.NewMessage(chats=bot, incoming=True))
        client.add_event_handler(_on_edit, events.MessageEdited(chats=bot, incoming=True))
        client._dtekwatch_attached = True

    await catch_up(client, bot, store)


def start_if_configured():
    """Start the shared Telegram runtime + DTEK listener when configured."""
    if os.environ.get("METERBOTS_NO_RUNTIME") == "1":
        return False
    if not os.environ.get("DTEKBOT_TOKEN"):
        return False
    if not (os.environ.get("TELEGRAM_API_ID") and os.environ.get("TELEGRAM_API_HASH")):
        return False
    if not tgclient.session_present():
        return False
    tgclient.start_runtime(on_connect=attach)
    return True
