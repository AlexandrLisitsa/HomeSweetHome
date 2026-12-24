"""Unit tests for HomeAssistant/config/dtek/dtek_map_refresh.py and packages/dtek_map_refresh.yaml.

    python HomeAssistant/tools/test_dtek_map_refresh.py
"""
import argparse
import http.client
import json
import sys
import tempfile
import unittest
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "config" / "dtek"))

import dtek_map_refresh as m  # noqa: E402


class FakeClock:
    def __init__(self, start=1000.0):
        self.t = start
        self.sleeps = []

    def now(self):
        return self.t

    def sleep(self, sec):
        self.sleeps.append(round(sec, 4))
        self.t += sec


class FakeResp:
    def __init__(self, status, body, headers=None, will_close=False):
        self.status = status
        self._body = body.encode("utf-8") if isinstance(body, str) else body
        self._headers = headers or {}
        self.will_close = will_close

    def read(self):
        return self._body

    def getheader(self, name):
        return self._headers.get(name)


class FakeConn:
    def __init__(self, queue):
        self.queue = queue
        self.calls = []
        self.closed = False

    def request(self, method, path, headers=None):
        self.calls.append((method, path, headers))

    def getresponse(self):
        if not self.queue:
            raise AssertionError("No queued responses left")
        nxt = self.queue.pop(0)
        if isinstance(nxt, Exception):
            raise nxt
        return nxt

    def close(self):
        self.closed = True


class TestRateLimiterAndRetries(unittest.TestCase):
    def test_rate_limiter_spaces_requests_strictly(self):
        clk = FakeClock(100.0)
        lim = m.RateLimiter(min_interval_s=0.25, clock_fn=clk.now, sleep_fn=clk.sleep)
        times = []
        for _ in range(5):
            lim.acquire()
            times.append(round(clk.now(), 4))
        diffs = [round(times[i + 1] - times[i], 4) for i in range(4)]
        self.assertEqual(diffs, [0.25, 0.25, 0.25, 0.25])
        self.assertEqual(clk.sleeps, [0.25, 0.25, 0.25, 0.25])

    def test_incremental_backoff_on_503_and_429_respects_retry_after(self):
        clk = FakeClock(0.0)
        lim = m.RateLimiter(min_interval_s=0.25, clock_fn=clk.now, sleep_fn=clk.sleep)
        conns_created = []
        queue = [
            FakeResp(503, "busy"),
            FakeResp(429, "slow down", headers={"Retry-After": "4"}),
            http.client.RemoteDisconnected("closed"),
            FakeResp(200, '{"ok": true}'),
        ]

        def factory():
            c = FakeConn(queue)
            conns_created.append(c)
            return c

        cli = m.YasnoClient(
            lim,
            max_retries=4,
            base_backoff=1.5,
            sleep_fn=clk.sleep,
            jitter_fn=lambda: 0.1,
            conn_factory=factory,
        )
        with cli:
            res = cli.get_json("streets", {"cityId": 6, "query": "test"})
        self.assertEqual(res, {"ok": True})
        self.assertEqual(cli.requests, 4)
        self.assertEqual(cli.retries, 3)
        self.assertEqual(cli.rate_limit_hits, 1)
        # Retry sleeps: attempt 0 -> 1.6s, attempt 1 -> Retry-After 4s, attempt 2 -> 6.1s
        retry_sleeps = [s for s in clk.sleeps if s >= 1.0]
        self.assertEqual(retry_sleeps, [1.6, 4.0, 6.1])
        # Cached on memo hit -> zero additional HTTP requests
        self.assertEqual(cli.get_json("streets", {"cityId": 6, "query": "test"}), {"ok": True})
        self.assertEqual(cli.requests, 4)

    def test_404_never_retries_and_429_circuit_breaker_trips(self):
        clk = FakeClock(0.0)
        lim = m.RateLimiter(min_interval_s=0.1, clock_fn=clk.now, sleep_fn=clk.sleep)
        queue = [
            FakeResp(404, "missing"),
            FakeResp(429, "limit 1"),
            FakeResp(429, "limit 2"),
            FakeResp(429, "limit 3"),
        ]
        cli = m.YasnoClient(
            lim, max_retries=4, max_consec_429=3, sleep_fn=clk.sleep, jitter_fn=lambda: 0.0,
            conn_factory=lambda: FakeConn(queue),
        )
        with cli:
            self.assertIsNone(cli.get_json("group", {"houseId": 1}))
            self.assertEqual(cli.requests, 1)
            self.assertEqual(cli.retries, 0)
            with self.assertRaises(m.AbortRefreshError):
                cli.get_json("group", {"houseId": 2})
        self.assertEqual(cli.rate_limit_hits, 3)


class TestSchedulingAndRecompute(unittest.TestCase):
    def test_should_run_triggers_and_cooldown(self):
        t_noon = datetime(2026, 11, 27, 12, 0, tzinfo=m.KYIV)
        t_daily = datetime(2026, 11, 28, 4, 30, tzinfo=m.KYIV)
        yesterday_ok = datetime(2026, 11, 27, 17, 56, tzinfo=m.KYIV).isoformat()
        recent_status = {
            "last_action": "refreshed",
            "last_run_at": (t_noon - timedelta(minutes=5)).isoformat(),
            "last_ok_at": yesterday_ok,
            "home_queue": "13.1",
        }
        # Outside daily window: always skip (even if queue changed or overdue > 26h)
        older_status = dict(recent_status, last_run_at=(t_noon - timedelta(minutes=25)).isoformat())
        self.assertEqual(m.should_run(t_noon, older_status, yesterday_ok, "13.1"), (False, "up_to_date"))
        self.assertEqual(m.should_run(t_noon, older_status, yesterday_ok, "14.1"), (False, "up_to_date"))
        stale_t = t_daily + timedelta(hours=27)
        self.assertEqual(m.should_run(stale_t, older_status, yesterday_ok, "13.1"), (False, "up_to_date"))

        # Daily 04:30 trigger fires when last_ok was yesterday
        self.assertEqual(m.should_run(t_daily, older_status, yesterday_ok, "13.1"), (True, "daily"))
        # Inside 15 min cooldown after refreshed OR error -> skip even in daily window
        daily_recent_ok = dict(recent_status, last_run_at=(t_daily - timedelta(minutes=5)).isoformat())
        self.assertEqual(m.should_run(t_daily, daily_recent_ok, yesterday_ok, "13.1"), (False, "cooldown"))
        daily_recent_err = dict(daily_recent_ok, last_action="error")
        self.assertEqual(m.should_run(t_daily, daily_recent_err, yesterday_ok, "13.1"), (False, "cooldown"))
        # Same day after 04:30 refresh: skip
        today_ok_status = dict(older_status, last_ok_at=t_daily.isoformat(), last_run_at=t_daily.isoformat())
        self.assertEqual(
            m.should_run(t_daily + timedelta(minutes=20), today_ok_status, t_daily.isoformat(), "13.1"),
            (False, "up_to_date"),
        )
        # Force always runs
        self.assertEqual(m.should_run(t_noon, recent_status, yesterday_ok, "13.1", force=True), (True, "manual"))

    def test_status_only_and_read_cache_queue(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td)
            map_file = p / "dtek-map-data.json"
            map_gen = "2026-12-10T04:30:00+02:00"
            map_file.write_text(json.dumps({"version": 2, "generated_at": map_gen, "hromadas": []}), encoding="utf-8")
            anchors_file = p / "anchors.json"
            anchors_file.write_text("{}", encoding="utf-8")
            cache_file = p / ".cache.json"
            cache_file.write_text(json.dumps({"last_good": {"queue": "13.1"}}), encoding="utf-8")
            status_file = p / ".status.json"
            log_file = p / "refresh.log"

            self.assertEqual(m._read_cache_queue(cache_file), "13.1")
            cache_multi = p / ".cache_multi.json"
            cache_multi.write_text(json.dumps({"last_good": {"queues": ["GPV3.1", "GPV3.2"]}}), encoding="utf-8")
            self.assertEqual(m._read_cache_queue(cache_multi), "3.1 / 3.2")
            cache_legacy = p / ".cache_legacy.json"
            cache_legacy.write_text(json.dumps({"payload": {"queue": "8.1"}}), encoding="utf-8")
            self.assertEqual(m._read_cache_queue(cache_legacy), "8.1")

            def fail_client(_lim):
                raise AssertionError("network client must not be constructed in --status-only mode")

            args = argparse.Namespace(
                anchors=str(anchors_file), map=str(map_file), status=str(status_file),
                log=str(log_file), cache=str(cache_file), lock=str(p / ".lock"),
                queue=None, force=False, status_only=True, dry_run=False, limit=None,
                min_interval=0.25, overdue_hours=26.0, cooldown_min=15.0, verbose=False,
            )
            res_fresh = m.run_refresh(args, client_factory=fail_client)
            self.assertEqual(res_fresh["status"], "ok")
            self.assertEqual(res_fresh["last_action"], "boot_cached")
            self.assertEqual(res_fresh["trigger_reason"], "status_only")
            self.assertEqual(res_fresh["map_generated_at"], map_gen)
            self.assertEqual(res_fresh["last_ok_at"], map_gen)
            self.assertEqual(res_fresh["home_queue"], "13.1")
            self.assertFalse(status_file.exists())

            saved = {
                "status": "ok",
                "last_action": "refreshed",
                "trigger_reason": "daily",
                "last_run_at": "2026-12-10T04:30:00+02:00",
                "last_ok_at": "2026-12-10T04:30:00+02:00",
                "map_generated_at": map_gen,
                "duration_s": 734.74,
                "home_queue": "13.1",
                "requests": 1090,
                "retries": 2,
                "rate_limit_hits": 0,
                "errors_count": 0,
                "hromadas_ok": 83,
                "hromadas_total": 83,
                "quarters_ok": 40,
                "quarters_total": 40,
                "samples": 450,
                "error": None,
                "failed_targets": [],
            }
            saved_raw = json.dumps(saved)
            status_file.write_text(saved_raw, encoding="utf-8")
            res_cached = m.run_refresh(args, client_factory=fail_client)
            self.assertEqual(res_cached["status"], "ok")
            self.assertEqual(res_cached["last_action"], "refreshed")
            self.assertEqual(res_cached["last_run_at"], "2026-12-10T04:30:00+02:00")
            self.assertEqual(res_cached["duration_s"], 734.74)
            self.assertEqual(res_cached["requests"], 1090)
            self.assertEqual(res_cached["retries"], 2)
            self.assertEqual(status_file.read_text(encoding="utf-8"), saved_raw)

    def test_recompute_map_preserves_geometry_and_updates_counts(self):
        map_data = {
            "version": 2,
            "generated_at": "2026-11-26T22:00:00+02:00",
            "queues_seen": ["14.1"],
            "stats": {"hromadas": 3, "districts": 1, "quarters": 1},
            "hromadas": [
                {"id": "h0", "path": "KEEP_H0", "cx": 10, "cy": 10, "s": {"14.1": 100}, "c": {"14.1": 2}, "d": "14.1", "n": 2},
                {"id": "h1", "path": "KEEP_H1", "cx": 20, "cy": 20, "s": {"14.1": 100}, "c": {}, "d": "14.1", "n": 0},
                {"id": "h85", "path": "KEEP_DN", "cx": 30, "cy": 30, "s": {"14.1": 100}, "c": {"14.1": 3}, "d": "14.1", "n": 3},
            ],
            "districts": [
                {"id": "d0", "path": "KEEP_D0", "cx": 30, "cy": 30, "s": {"14.1": 100}, "c": {"14.1": 3}, "d": "14.1", "n": 3},
            ],
            "quarters": [
                {"id": "q0_0", "path": "KEEP_Q0", "cx": 31, "cy": 31, "s": {"14.1": 100}, "c": {"14.1": 3}, "d": "14.1", "n": 3},
            ],
        }
        anchors = {
            "dnipro_hromada_id": "h85",
            "hromada_neighbors": {"h1": [["h0", 1.0]]},
            "dnipro_quarters": [{"quarter_id": "q0_0", "district_id": "d0", "streets": ["вул. Кондратюка Юрія"]}],
        }
        out = m.recompute_map(
            map_data, anchors, {"h0": Counter({"8.1": 3})}, {"q0_0": Counter({"13.1": 4})}, "2026-11-27T04:30:00+02:00"
        )
        self.assertEqual(out["hromadas"][0]["path"], "KEEP_H0")
        self.assertEqual(out["hromadas"][0]["d"], "8.1")
        self.assertEqual(out["hromadas"][1]["d"], "8.1")  # neighbor propagated
        self.assertEqual(out["hromadas"][1]["n"], 0)
        self.assertEqual(out["hromadas"][2]["d"], "13.1")  # h85 aggregated from Dnipro quarters
        self.assertEqual(out["districts"][0]["c"], {"13.1": 4})
        self.assertEqual(out["quarters"][0]["d"], "13.1")
        self.assertEqual(out["queues_seen"], ["8.1", "13.1"])


class TestAtomicityAndCleanup(unittest.TestCase):
    def test_atomic_write_cleanup_log_rotation_and_end_to_end_run(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td)
            target = p / "map.json"
            target.write_text('{"old": true}\n', encoding="utf-8")
            with patch.object(m.os, "replace", side_effect=OSError("disk full")):
                with self.assertRaises(OSError):
                    m.atomic_write_text(target, '{"new": true}\n')
            leftovers = [f.name for f in p.iterdir() if ".tmp." in f.name]
            self.assertEqual(leftovers, [])
            self.assertEqual(target.read_text(encoding="utf-8"), '{"old": true}\n')

            stale = p / ".old.tmp.99999"
            stale.write_text("junk", encoding="utf-8")
            fresh = p / ".active.tmp.88888"
            fresh.write_text("busy", encoding="utf-8")
            # Backdate stale file mtime
            now_ep = 20000.0
            m.os.utime(stale, (now_ep - 2000, now_ep - 2000))
            m.os.utime(fresh, (now_ep - 10, now_ep - 10))
            m.cleanup_stale_temps([p], max_age_s=900, now_epoch=now_ep)
            self.assertFalse(stale.exists())
            self.assertTrue(fresh.exists())
            fresh.unlink()

            # Log rotation keeps last 200 lines max
            log_file = p / "refresh.log"
            m.append_log(log_file, [f"line {i}" for i in range(250)], max_lines=200)
            lines = log_file.read_text(encoding="utf-8").splitlines()
            self.assertEqual(len(lines), 200)
            self.assertEqual(lines[0], "line 50")
            self.assertEqual(lines[-1], "line 249")

            # End-to-end quality-floor guard preserves old map when API answers sparsely
            map_file = p / "dtek-map-data.json"
            map_file.write_text(json.dumps({
                "version": 2, "generated_at": "2026-11-26T00:00:00+02:00",
                "queues_seen": ["14.1"], "stats": {},
                "hromadas": [{"id": "h0", "path": "P", "s": {"14.1": 100}, "c": {"14.1": 1}, "d": "14.1", "n": 1}],
                "districts": [{"id": "d0", "path": "D", "s": {"14.1": 100}, "c": {"14.1": 1}, "d": "14.1", "n": 1}],
                "quarters": [
                    {"id": "q0", "path": "Q0", "s": {"14.1": 100}, "c": {"14.1": 1}, "d": "14.1", "n": 1},
                    {"id": "q1", "path": "Q1", "s": {"14.1": 100}, "c": {"14.1": 1}, "d": "14.1", "n": 1},
                    {"id": "q2", "path": "Q2", "s": {"14.1": 100}, "c": {"14.1": 1}, "d": "14.1", "n": 1},
                ],
            }), encoding="utf-8")
            anchors_file = p / "anchors.json"
            anchors_file.write_text(json.dumps({
                "dnipro_hromada_id": "h85",
                "hromadas": [{"id": "h0", "mixed": False, "anchors": [{"type": "settlement", "city": "с. Тест"}]}],
                "hromada_neighbors": {},
                "dnipro_quarters": [
                    {"quarter_id": "q0", "district_id": "d0", "streets": ["вул. А"]},
                    {"quarter_id": "q1", "district_id": "d0", "streets": ["вул. Б"]},
                    {"quarter_id": "q2", "district_id": "d0", "streets": ["вул. В"]},
                ],
            }), encoding="utf-8")
            args = argparse.Namespace(
                anchors=str(anchors_file), map=str(map_file),
                status=str(p / ".status.json"), log=str(log_file),
                cache=str(p / ".cache.json"), lock=str(p / ".lock"),
                queue="13.1", force=True, dry_run=False, limit=None,
                min_interval=0.0, overdue_hours=26.0, cooldown_min=15.0, verbose=False,
            )

            class StubClient:
                requests = 5
                retries = 0
                rate_limit_hits = 0
                errors_count = 0

                def __enter__(self):
                    return self

                def __exit__(self, *_):
                    pass

                def get_json(self, ep, params):
                    if ep == "cities" and params.get("query") == "м.":
                        return [{"id": 6, "value": "м. Дніпро"}]
                    return []

            res = m.run_refresh(args, client_factory=lambda _lim: StubClient())
            self.assertEqual(res["status"], "error")
            self.assertIn("Too few anchors answered", res["error"])
            self.assertEqual(json.loads(map_file.read_text(encoding="utf-8"))["queues_seen"], ["14.1"])
            self.assertEqual([f.name for f in p.iterdir() if ".tmp." in f.name], [])

    def test_package_yaml_shape(self):
        pkg_path = ROOT / "config" / "packages" / "dtek_map_refresh.yaml"
        doc = yaml.safe_load(pkg_path.read_text(encoding="utf-8"))
        self.assertIn("input_boolean", doc)
        self.assertIn("dtek_map_refresh_scheduled", doc["input_boolean"])
        self.assertIs(doc["input_boolean"]["dtek_map_refresh_scheduled"]["initial"], False)
        self.assertIn("command_line", doc)
        sensor_cfg = doc["command_line"][0]["sensor"]
        self.assertIn("--status-only", sensor_cfg["command"])
        self.assertIn("--force", sensor_cfg["command"])
        self.assertEqual(sensor_cfg["command_timeout"], 1800)
        self.assertIn("template", doc)
        self.assertIn("script", doc)
        self.assertIn("automation", doc)
        autos = {a["id"]: a for a in doc["automation"]}
        self.assertIn("dtek_map_refresh_auto", autos)
        auto = autos["dtek_map_refresh_auto"]
        self.assertEqual(auto["trigger"], [{"platform": "time", "at": "04:30:00"}])
        actions = auto["action"]
        self.assertEqual(len(actions), 3)
        self.assertEqual(actions[0]["service"], "input_boolean.turn_on")
        self.assertEqual(actions[0]["target"]["entity_id"], "input_boolean.dtek_map_refresh_scheduled")
        self.assertEqual(actions[1]["service"], "homeassistant.update_entity")
        self.assertEqual(actions[1]["target"]["entity_id"], "sensor.dtek_map_refresh")
        self.assertEqual(actions[2]["service"], "input_boolean.turn_off")
        self.assertEqual(actions[2]["target"]["entity_id"], "input_boolean.dtek_map_refresh_scheduled")


if __name__ == "__main__":
    unittest.main()
