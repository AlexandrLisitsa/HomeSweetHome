#!/usr/bin/env python3
"""
Tests for the reading arithmetic. Plain asserts, run directly:

    python tests/test_reader.py

Two tiers, and the split matters.

Sections 1-3 are pure arithmetic: the carry rule and the plausibility gate.
They need no models, no camera and no OpenCV, so they run anywhere
and they run now. These guard the failure that cannot be undone -- a misread
that comes out as a DECREASE, which Home Assistant takes as a meter reset and
which retyping the value afterwards does not repair. Section 2 exists because
that failure is a plausible consequence of getting one comparison backwards.

The rest needs OpenCV, Flask or the model weights, so on a bare workstation it
skips and in the container it runs:

    docker compose exec metercam python tests/test_reader.py

The weights are not in git: no stated licence upstream.

Matches the house convention in HomeAssistant/tools/test_dtek_schedule.py:
no pytest, no fixtures framework, exit 0 or 1.
"""

from __future__ import annotations

import glob
import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

FAILURES = []
CHECKS = [0]
MARK = [0]


def check(label, got, want):
    CHECKS[0] += 1
    if got != want:
        FAILURES.append("%s\n     got  %r\n     want %r" % (label, got, want))


def section(title):
    print("\n%s" % title)
    print("-" * len(title))
    MARK[0] = CHECKS[0]


def done():
    print("  %d checks" % (CHECKS[0] - MARK[0]))


# ---------------------------------------------------------------------------

def test_resolve():
    section("1. resolve(): one drum, decided by the drum to its right")
    from service.digits import resolve

    # Steady state: the fraction agrees with the neighbour, nothing to fix.
    check("mid-digit, right high", resolve(1.69, 6), 1)
    check("mid-digit, right low", resolve(2.10, 1), 2)

    # The two corrections this function exists for. Both are the CNN reading a
    # drum on the wrong side of a boundary it is physically sitting on.
    check("overshoot: reads 2.01, right drum says 9 -> not rolled yet",
          resolve(2.01, 9), 1)
    check("undershoot: reads 1.98, right drum says 0 -> has rolled",
          resolve(1.98, 0), 2)

    # Wrap-around. 0 minus one is 9, not -1; 9 plus one is 0, not 10.
    check("wrap down", resolve(0.01, 9), 9)
    check("wrap up", resolve(9.98, 0), 0)

    done()


def test_assemble():
    section("2. assemble(): eight drums into one number")
    from service.digits import assemble

    # 4821.637 as the drums would actually sit: each drum carries the fraction
    # of the one to its right, because they are geared continuously.
    #  position:  10000      1000     100     10     1     .1   .01  .001
    steady = [0.4821637, 4.821637, 8.21637, 2.1637, 1.637, 6.37, 3.7, 7.0]
    value, digits, raw = assemble(steady, decimals=3)
    check("steady value", value, 4821.637)
    check("steady digits", digits, [0, 4, 8, 2, 1, 6, 3, 7])
    check("steady raw", raw, "04821637")

    # The last drum keeps its fraction: 0.001 m3 per digit means a drum at 7.4
    # is 0.0074, and truncating it would quantise every reading to the litre.
    frac = list(steady)
    frac[-1] = 7.4
    value, _, _ = assemble(frac, decimals=3)
    check("last drum keeps its fraction", value, 4821.6374)

    # A rollover, read correctly.
    rolling = [0.4821999, 4.821999, 8.21999, 2.1999, 1.999, 9.99, 9.9, 9.0]
    value, digits, _ = assemble(rolling, decimals=3)
    check("just before rollover", value, 4821.999)

    # The same rollover with the units drum misread one step past the boundary.
    # Without the carry rule this reads 4822.999 -- a jump of a whole cubic
    # metre that would sail through any rate check tuned for real gas use.
    overshot = list(rolling)
    overshot[4] = 2.01
    value, digits, _ = assemble(overshot, decimals=3)
    check("overshoot corrected, not +1 m3", value, 4821.999)

    # And one step short of it, just after the roll.
    after = [0.4822001, 4.822001, 8.22001, 2.2001, 1.98, 0.01, 0.1, 1.0]
    value, _, _ = assemble(after, decimals=3)
    check("undershoot corrected", value, 4822.001)

    done()


def test_home_assistant():
    """Fetching the prevalue and writing the reading back.

    A board that wakes on its own timer cannot carry the previous reading or
    act on the verdict, so this service fetches the one and writes the other.

    What these pin is the boundary, not the plumbing: no url or no token means
    no Home Assistant at all, and `write: false` reads and reports without
    touching the house.
    """
    section("8. home assistant: fetch the prevalue, write the reading")
    from service import app as A

    calls = []
    real = A.ha_call

    def fake(ha, path, payload=None):
        calls.append((path, payload))
        return {"state": "2246.916"} if path.startswith("/api/states/") else {}

    A.ha_call = fake
    try:
        cfg = {"home_assistant": {
            "url": "http://ha:8123", "token": "t",
            "prevalue_entity": "input_number.gas",
            "write_entity": "input_number.gas"}}
        ha = A.ha_cfg(cfg, {})
        check("ha: configured when there is a url and a token", bool(ha), True)
        check("ha: the prevalue comes back as a number",
              A.ha_prevalue(ha), 2246.916)
        check("ha: publishing calls the helper's own service",
              A.ha_publish(ha, 2246.92), "input_number.gas")
        check("ha: with the value and nothing else", calls[-1],
              ("/api/services/input_number/set_value",
               {"entity_id": "input_number.gas", "value": 2246.92}))

        # A second meter can point at its own helper without repeating the url.
        ha2 = A.ha_cfg(cfg, {"home_assistant": {"write_entity": "input_number.water"}})
        check("ha: a meter may override one field and inherit the rest",
              (ha2["write_entity"], ha2["url"]),
              ("input_number.water", "http://ha:8123"))

        # No Home Assistant is said by saying nothing.
        check("ha: no url means no home assistant", A.ha_cfg({}, {}), None)
        # The environment's token stands in for a missing config one, and in
        # the container the environment HAS one -- so take it away for this.
        real_token, A.HA_TOKEN = A.HA_TOKEN, None
        try:
            check("ha: and neither does a url without a token",
                  A.ha_cfg({"home_assistant": {"url": "http://ha:8123"}}, {}), None)
        finally:
            A.HA_TOKEN = real_token
        check("ha: write:false reads and reports, and touches nothing",
              A.ha_publish(dict(ha, write=False), 1.0), None)

        # A helper Home Assistant cannot answer for is a cold start, which
        # gate() already knows how to read the meter through.
        A.ha_call = lambda ha, path, payload=None: {"state": "unavailable"}
        check("ha: an unavailable helper is no prevalue, not an error",
              A.ha_prevalue(ha), None)
        A.ha_call = lambda ha, path, payload=None: {"state": "0"}
        check("ha: and neither is a zero", A.ha_prevalue(ha), None)
    finally:
        A.ha_call = real
    done()


def test_align_gate():
    """Section 2b: is this alignment trustworthy, not merely possible?

    The fixtures are measurements, not inventions. The rejecting case is the
    real frame this guard was written for -- 21 inliers of 147 matches at
    dx=-808.3, which the service accepted as ok=True on 2026-09-05 and read
    confidently off the wrong part of the dial. The accepting case is the
    quality config.example.json records for a genuine match on this meter:
    around a thousand inliers, correcting tens of pixels.

    If either of those ever flips, something has quietly loosened.
    """
    from service.digits import align_gate

    section("2c. align_gate(): trustworthy, not merely possible")

    good = {"ok": True, "inliers": 1000, "matches": 1200,
            "dx": -26.0, "dy": 4.0, "rotation_deg": 0.4}
    check("a genuine match passes", align_gate(good, {}), (True, None))

    # The frame that motivated the guard.
    bad = {"ok": True, "inliers": 21, "matches": 147,
           "dx": -808.3, "dy": 8.0, "rotation_deg": -0.0}
    ok, why = align_gate(bad, {})
    check("the 808 px frame is refused", ok, False)
    check("  and says which bar it missed", why, "inliers: 21, below 60")

    # Same frame once the inlier floor is lowered: the RATIO must still catch
    # it. These are two independent bars on purpose -- a count alone scales
    # with how textured the scene is.
    ok, why = align_gate(bad, {"min_inliers": 10})
    check("ratio catches it when the count does not", ok, False)
    check("  and shows the arithmetic", why, "inlier ratio: 21/147 = 0.14, below 0.35")

    # Correcting drift is what alignment is FOR, so the shift bound has to be
    # generous enough not to defeat it. 120 px with 2 degrees is the largest
    # correction config.example.json records as having worked.
    stretch = {"ok": True, "inliers": 900, "matches": 1100,
               "dx": 120.0, "dy": -40.0, "rotation_deg": 2.0}
    check("a large but real correction still passes", align_gate(stretch, {}), (True, None))

    huge = dict(good, dx=400.0)
    ok, why = align_gate(huge, {})
    check("a shift no bracket could make is refused", ok, False)
    check("  naming the axis", why, "dx: 400.0 px, beyond 300")

    spun = dict(good, rotation_deg=25.0)
    check("a spun frame is refused", align_gate(spun, {})[0], False)

    # align() itself failing must not be reported as a quality problem.
    check("an outright failure passes its own reason through",
          align_gate({"ok": False, "reason": "too few features"}, {}),
          (False, "too few features"))
    check("a missing result is refused", align_gate(None, {})[0], False)
    check("an empty result is refused", align_gate({}, {})[0], False)

    # A reference adopted from this very frame was never warped: there is no
    # transform to score, and scoring it as absent would refuse every first run.
    check("an adopted reference is exempt",
          align_gate({"ok": True, "adopted": True}, {}), (True, None))

    # A guard that silently does nothing when unconfigured reads like
    # protection and is not. Defaults must apply to an empty config -- which
    # every check above relies on, passing {}.
    check("bars can be switched off explicitly",
          align_gate(bad, {"min_inliers": None, "min_inlier_ratio": None,
                           "max_shift_px": None, "max_rotation_deg": None}),
          (True, None))

    done()


def test_confirm_samples():
    """Section 2d: do several readings of the same dial agree?

    The point of the section is one thing the function CANNOT do, which is
    easy to forget once five green ticks are on screen: sampling catches
    random error and is blind to systematic error. Five identical readings of
    misplaced ROIs agree perfectly and are perfectly wrong. The last check
    here exists to keep that fact written down next to the code.
    """
    from service.digits import confirm_samples

    section("2d. confirm_samples(): agreement across a burst")

    v = 2246.916
    check("five identical readings pass",
          confirm_samples([v] * 5, 3, {}), (True, None, v))

    # The last drum advances about once every two minutes on this house's
    # burn rate, so across a ten-second burst it legitimately can.
    ticked = [2246.916, 2246.916, 2246.917, 2246.917, 2246.917]
    check("the last drum may tick once",
          confirm_samples(ticked, 3, {}), (True, None, 2246.917))
    check("  and the freshest sample is what is reported",
          confirm_samples(ticked, 3, {})[2], ticked[-1])

    # Comparing values rather than digit lists makes a carry free: 919 -> 920
    # is one tick, where a digit-wise comparison would see four changes.
    carry = [2246.919, 2246.919, 2246.920, 2246.920, 2246.920]
    check("a carry is one tick, not four changed digits",
          confirm_samples(carry, 3, {})[0], True)

    check("two ticks is too many",
          confirm_samples([2246.916] * 3 + [2246.918] * 2, 3, {})[0], False)

    # The meter only counts up. A sample below the one before it is a misread
    # however small, and never a real reading.
    ok, why, val = confirm_samples([2246.917] + [2246.916] * 4, 3, {})
    check("a reading that falls is refused", ok, False)
    check("  with no value returned", val, None)
    check("  naming the sample", why,
          "confirm: sample 2 fell to 2246.916 from 2246.917")

    ok, why, _ = confirm_samples([v, v, 2251.004, v, v], 3, {})
    check("one wild sample is refused", ok, False)

    check("a short burst is refused",
          confirm_samples([v] * 3, 3, {})[0], False)
    check("no samples at all is refused",
          confirm_samples([], 3, {})[0], False)
    check("a sample with no value is refused",
          confirm_samples([v, v, None, v, v], 3, {})[0], False)

    # Exactness matters: these are floats that must compare as displayed.
    check("float noise does not create disagreement",
          confirm_samples([2246.916, 2246.9160000000001] + [2246.916] * 3,
                          3, {})[0], True)

    check("samples: 1 short-circuits to the single reading",
          confirm_samples([v], 3, {"samples": 1}), (True, None, v))
    check("max_last_digit_step: 0 demands identical readings",
          confirm_samples(ticked, 3, {"max_last_digit_step": 0})[0], False)
    check("  which five identical readings still satisfy",
          confirm_samples([v] * 5, 3, {"max_last_digit_step": 0})[0], True)

    # THE LIMIT OF THIS GUARD. Misplaced ROIs read the same wrong number off
    # every frame, so agreement is unanimous and meaningless. Nothing in this
    # function can see that; align_gate() is what stands against it.
    wrong = 61964.220          # the digits reversed, as a mirrored frame reads
    check("five agreeing samples of a WRONG number also pass",
          confirm_samples([wrong] * 5, 3, {}), (True, None, wrong))

    done()


def test_report_decimals():
    """Section 2e: what of the dial reaches Home Assistant.

    All eight drums are read. The fastest one is dropped from the VALUE,
    because a drum that turns once every 1.8 seconds with the boiler firing
    cannot be made to agree with itself across a ten-second burst -- see the
    boiler check below, which is the failure this section exists for.
    """
    from service.digits import confirm_samples, gate, reported_decimals, truncate

    section("2e. reported_decimals()/truncate(): what gets published")

    check("absent, the whole dial is published",
          reported_decimals({"decimals": 3}), 3)
    check("report_decimals trims it",
          reported_decimals({"decimals": 3, "report_decimals": 2}), 2)
    check("it cannot invent drums the meter does not have",
          reported_decimals({"decimals": 3, "report_decimals": 5}), 3)
    check("nor go below zero",
          reported_decimals({"decimals": 3, "report_decimals": -1}), 0)

    # Truncation, not rounding: .916 is 2246.91 burned so far, and 2246.92 is
    # gas that is still in the pipe.
    check("the dropped drum is cut, not rounded", truncate(2246.916, 3, 2), 2246.91)
    check("  even at .919", truncate(2246.919, 3, 2), 2246.91)
    check("  and the carry still lands", truncate(2246.920, 3, 2), 2246.92)
    check("whole cubic metres, if it ever came to that",
          truncate(2246.916, 3, 0), 2246.0)
    check("nothing to drop, nothing changed", truncate(2246.916, 3, 3), 2246.916)
    check("no value, nothing to do", truncate(None, 3, 2), None)

    # THE property, and the reason it is truncation. A dial that only rises
    # must never produce a value that falls: a decrease is what Home Assistant
    # takes for a meter reset, and retyping afterwards does not repair it.
    # Rounding fails this the moment a fast drum reads a shade low near a
    # boundary; truncation of a rising sequence cannot fall, full stop.
    dial = [round(2246.900 + n / 1000.0, 3) for n in range(200)]
    published = [truncate(v, 3, 2) for v in dial]
    check("a rising dial never publishes a fall",
          all(b >= a for a, b in zip(published, published[1:])), True)
    check("  and never runs ahead of the dial",
          all(0 <= d - p < 0.01 + 1e-9 for d, p in zip(dial, published)), True)

    # ------------------------------------------------------------------
    # The boiler. Firing at ~1.5 m3/h the 0.001 drum steps every 2.4 s, so a
    # five-frame burst spans several steps and can never agree with itself.
    # Published to 0.001 that refused every read while the gas was actually
    # being burned -- the meter went blind exactly when there was something to
    # see. Published to 0.01 the same burst is one tick, which is allowed.
    burst = [2246.916, 2246.918, 2246.920, 2246.922, 2246.924]
    check("at 0.001 a burst under load cannot agree",
          confirm_samples(burst, 3, {})[0], False)
    published = [truncate(v, 3, 2) for v in burst]
    check("  at 0.01 it is one tick and passes",
          confirm_samples(published, 2, {}), (True, None, 2246.92))

    # ------------------------------------------------------------------
    # read() truncates the PREVALUE too. Home Assistant's input_number holds
    # whatever a human last typed -- the whole dial -- and comparing that
    # against a trimmed reading manufactures a decrease out of nothing.
    cfg = {"max_delta": 0.6, "max_delta_window_s": 300,
           "tolerance_down": 0.0, "min_confidence": 0.5}
    ok = dict(digit_count=8, expected_digits=8, confidences=[0.9] * 8)

    accepted, reason = gate(truncate(2246.916, 3, 2), 2246.916, cfg, **ok)
    check("an untrimmed prevalue would read as a decrease", accepted, False)
    accepted, reason = gate(truncate(2246.916, 3, 2),
                            truncate(2246.916, 3, 2), cfg, **ok)
    check("  trimmed on both sides it is simply no change",
          (accepted, reason), (True, None))

    # ------------------------------------------------------------------
    # Why the trimming stops at 2 decimals and not at whole cubic metres. A
    # misread units drum is exactly +1 m3. At 0.01 the rate limit still sees it
    # against an allowance of 0.6 and refuses. Quantized to 1 m3, max_delta
    # would have to rise past 1.5 to let legitimate ticks through, and this
    # check would pass silently.
    accepted, reason = gate(2247.91, 2246.91, cfg, **ok)
    check("a misread units drum is still caught at 0.01", accepted, False)
    check("  by the rate limit", "rate" in (reason or ""), True)

    done()


def test_gate():
    section("3. gate(): the checks that cannot be undone afterwards")
    from service.digits import gate

    cfg = {"max_delta": 0.6, "max_delta_window_s": 300,
           "tolerance_down": 0.0, "min_confidence": 0.5}
    conf = [0.9] * 8
    ok = dict(digit_count=8, expected_digits=8, confidences=conf)

    accepted, reason = gate(4821.7, 4821.6, cfg, **ok)
    check("a normal step is accepted", (accepted, reason), (True, None))

    # Zero is not merely implausible. It is the exact input that sets a
    # total_increasing sensor's statistics zero point to 0, after which the
    # first real reading is booked as thousands of cubic metres of consumption.
    accepted, reason = gate(0.0, 4821.6, cfg, **ok)
    check("zero is refused", accepted, False)
    check("zero says why", "zero" in (reason or ""), True)

    accepted, reason = gate(4821.5, 4821.6, cfg, **ok)
    check("a decrease is refused", accepted, False)
    check("decrease says why", "decrease" in (reason or ""), True)

    accepted, reason = gate(4831.6, 4821.6, cfg, **ok)
    check("a 10 m3 jump is refused", accepted, False)
    check("jump says why", "rate" in (reason or ""), True)

    # A wake that was missed for an hour must not reject the gas that was
    # genuinely burned while nobody was looking.
    accepted, _ = gate(4823.0, 4821.6, cfg, elapsed_s=3600, **ok)
    check("the rate limit scales with the gap", accepted, True)

    short = dict(ok, digit_count=7)
    accepted, reason = gate(482.163, 4821.6, cfg, **short)
    check("a short read is refused", accepted, False)
    check("short read says why", "digit_count" in (reason or ""), True)

    low = dict(ok, confidences=[0.9, 0.2] + [0.9] * 6)
    accepted, reason = gate(4821.7, 4821.6, cfg, **low)
    check("a low-confidence drum is refused", accepted, False)

    # The last drum turns continuously and is mid-transition most of the time.
    # Holding it to the same bar rejects good frames all day long.
    tail = dict(ok, confidences=[0.9] * 7 + [0.1])
    accepted, reason = gate(4821.7, 4821.6, cfg, **tail)
    check("a low-confidence LAST drum is allowed", (accepted, reason), (True, None))

    # Without a prevalue there is no rate limit and no decrease check, so the
    # first reading after a restart would be the least guarded one of the day
    # -- and it is the one that sets the statistics baseline. Refuse it. The
    # cost is one wake; the alternative is permanent.
    accepted, reason = gate(4821.7, None, cfg, **ok)
    check("no prevalue is refused by default", accepted, False)
    check("  and says why", reason,
          "no prevalue: refusing an unguarded first reading")

    relaxed = dict(cfg, require_prevalue=False)
    accepted, reason = gate(4821.7, None, relaxed, **ok)
    check("unless require_prevalue is off", (accepted, reason), (True, None))

    # The other gates still run first: an unguarded reading of zero is refused
    # for being zero, not for lacking a prevalue.
    accepted, reason = gate(0.0, None, relaxed, **ok)
    check("zero is still refused with no prevalue", accepted, False)

    # THE LOCKOUT. The camera sleeps 1800 s and never sends elapsed_s, so
    # without the server working the gap out, a busy winter half hour (1.0 m3
    # at 2 m3/h) was over the flat 0.6 -- and the prevalue only moves on an
    # accept, so every read after it was refused against the same number.
    from service.digits import seconds_since
    now = 1_790_000_000.0
    record = {"value": 4821.6, "at_epoch": now - 1800}
    check("gap from the stored epoch", seconds_since(record, now), 1800.0)
    accepted, _ = gate(4822.6, 4821.6, cfg, **ok)
    check("without a gap, 1.0 m3 in half an hour is refused", accepted, False)
    accepted, _ = gate(4822.6, 4821.6, cfg,
                       elapsed_s=seconds_since(record, now), **ok)
    check("with the gap it is accepted", accepted, True)
    # ...and a refusal does not strand the next read: the gap keeps growing
    # from the last ACCEPT, so the allowance grows with it.
    accepted, _ = gate(4823.8, 4821.6, cfg,
                       elapsed_s=seconds_since(record, now + 1800), **ok)
    check("an hour after the last accept, 2.2 m3 is accepted", accepted, True)
    check("records from before at_epoch still parse",
          seconds_since({"at": "2026-09-30T10:00:00+0300"},
                        1790751600.0 + 600), 600.0)
    check("nothing stored -> no gap", seconds_since(None, now), None)
    check("garbage -> no gap", seconds_since({"at": "yesterday"}, now), None)
    check("a clock that went backwards -> no gap",
          seconds_since({"at_epoch": now + 60}, now), None)

    # Hard cap + hourly rate: an extended run of refusals must never widen the
    # rate gate far enough to accept a higher-order digit misread (e.g. +300 m3
    # on 2026-11-22 after 42 h of refusals).
    capped_cfg = {
        "max_delta": 0.6,
        "max_rate_per_hour": 2.5,
        "max_delta_cap": 9.0,
        "tolerance_down": 0.0,
        "min_confidence": 0.5,
    }
    check("30-min wake with max_rate_per_hour accepts 1.8 m3",
          gate(4823.4, 4821.6, capped_cfg, elapsed_s=1800, **ok)[0], True)
    check("30-min wake refuses 2.0 m3 (exceeds 0.6 + 1.25)",
          gate(4823.6, 4821.6, capped_cfg, elapsed_s=1800, **ok)[0], False)
    check("6-hour outage accepts 8.5 m3 (below 9.0 cap)",
          gate(4830.1, 4821.6, capped_cfg, elapsed_s=6 * 3600, **ok)[0], True)
    accepted, reason = gate(2604.23, 2300.94, capped_cfg, elapsed_s=42 * 3600, **ok)
    check("42-hour outage refuses +303.29 m3 jump", accepted, False)
    check("  naming the cap", reason, "rate: +303.290 exceeds 9.000 (cap)")
    accepted, reason = gate(2311.00, 2300.94, capped_cfg, elapsed_s=10 * 86400, **ok)
    check("10-day outage still refuses +10.06 m3 jump", accepted, False)
    check("  at the same cap", reason, "rate: +10.060 exceeds 9.000 (cap)")
    accepted, reason = gate(2311.00, 2300.94, cfg, elapsed_s=42 * 3600, **ok)
    check("omitted max_delta_cap defaults to 15x max_delta (9.0)", accepted, False)
    check("  and hits the default cap", "(cap)" in (reason or ""), True)
    uncapped = dict(cfg, max_delta_cap=None)
    check("max_delta_cap: None disables the ceiling",
          gate(2400.94, 2300.94, uncapped, elapsed_s=42 * 3600, **ok)[0], True)

    done()


def test_jump_counter():
    section("2b. assemble(counter_type='jump'): the Itron Gallus 2000")
    from service.digits import assemble

    # The exact floats dig-class100 returned from a sharp frame of the real
    # meter, whose dial read 02246.916 at the time. This is a regression test
    # against a bug that shipped: the continuous carry rule was applied to a
    # jump counter and turned four correctly-read drums into wrong ones, at
    # 100% model confidence.
    measured = [0.3, 2.2, 2.1, 4.0, 5.9, 8.8, 0.8, 5.7]

    value, digits, raw = assemble(measured, decimals=3, counter_type="jump")
    check("reads the dial exactly", raw, "02246916")
    check("and as a number", value, 2246.916)
    check("digits", digits, [0, 2, 2, 4, 6, 9, 1, 6])

    # What the wrong setting did to the very same input. Note the units drum:
    # the model returned a perfect 4.0 and the carry rule made it a 3, because
    # the drum to its right had already been dragged down to 5.
    _, wrong_digits, wrong = assemble(measured, decimals=3,
                                      counter_type="continuous")
    check("continuous mangles a jump counter", wrong, "02235905")
    check("including a drum the model read perfectly",
          (measured[3], wrong_digits[3], digits[3]), (4.0, 3, 4))

    # Rounding is what absorbs the model's small negative bias -- a digit sits
    # slightly low in its box and the network reads height as phase. Truncating
    # would keep every one of those errors.
    truncated = "".join(str(int(v)) for v in measured)
    check("truncating would not have worked", truncated, "02245805")

    check("9.6 rounds up and wraps to 0",
          assemble([9.6], decimals=0, counter_type="jump")[1], [0])

    try:
        assemble([1.0], decimals=0, counter_type="sideways")
        check("an unknown counter_type is rejected", "accepted", "ValueError")
    except ValueError:
        check("an unknown counter_type is rejected", True, True)

    done()


def test_transform():
    section("4. transform(): un-mirroring and rotating a frame")
    try:
        import cv2
        import numpy as np
    except ImportError:
        print("  SKIPPED - needs cv2 and numpy (run it in the container)")
        return

    from service.digits import assemble
    from service.reader import transform

    strip = np.full((40, 80, 3), 235, np.uint8)
    strip[10:30, 0:10] = 0          # an asymmetric mark, at the left
    mirrored = cv2.flip(strip, 1)

    check("mirroring is undone exactly",
          bool(np.array_equal(strip, transform(mirrored, {"flip": "horizontal"}))),
          True)
    check("no transform is a no-op",
          bool(np.array_equal(strip, transform(strip, None))), True)
    check("rotate 90 swaps the axes",
          transform(strip, {"rotate": 90}).shape[:2], strip.shape[:2][::-1])
    check("rotate 360 is a no-op",
          bool(np.array_equal(strip, transform(strip, {"rotate": 360}))), True)

    # Refuse a value rather than silently ignoring it. A typo in `flip` that
    # quietly did nothing would leave a mirrored frame being read as though it
    # were correct, which is the failure below.
    for bad in ({"flip": "sideways"}, {"rotate": 45}):
        try:
            transform(strip, bad)
            check("%r is rejected" % bad, "accepted", "ValueError")
        except ValueError:
            check("%r is rejected" % bad, True, True)

    # Why any of this matters: a mirror does not merely flip the glyphs, it
    # reverses the ORDER of the drums. Reading a mirrored frame does not give a
    # slightly wrong number, it gives a different one entirely -- and on a cold
    # start with no prevalue there is nothing to catch it.
    forward = [0.4821637, 4.821637, 8.21637, 2.1637, 1.637, 6.37, 3.7, 7.0]
    value, _, raw = assemble(forward, decimals=3)
    _, _, backwards = assemble(list(reversed(forward)), decimals=3)
    check("drum order reverses under a mirror", raw, "04821637")
    check("and the reversed read differs", backwards != raw, True)

    done()


def test_align_mask():
    section("4b. align(): masking moving ROIs keeps rigid landmarks")
    try:
        import cv2
        import numpy as np
    except ImportError:
        print("  SKIPPED - needs cv2 and numpy (run it in the container)")
        return

    from service.reader import _roi_exclude_mask, align

    # Textured rigid housing around a blank window, shifted by (12, -8).
    rng = np.random.default_rng(7)
    ref = rng.integers(0, 256, (300, 500, 3), dtype=np.uint8)
    rois = [{"x": 100, "y": 110, "w": 60, "h": 80},
            {"x": 200, "y": 110, "w": 60, "h": 80}]
    mask = _roi_exclude_mask(ref.shape, rois, pad_x=10, pad_y=10)
    check("mask zeros out the ROI strip", int(mask[140, 150]), 0)
    check("  and keeps the rigid frame outside", int(mask[20, 20]), 255)

    # Replace the masked window in a translated frame with different texture.
    shifted = np.roll(np.roll(ref, -8, axis=0), 12, axis=1)
    shifted[90:210, 80:280] = rng.integers(0, 256, (120, 200, 3), dtype=np.uint8)
    warped, info = align(shifted, ref, mask=mask)
    check("masked align succeeds despite changed window", info.get("ok"), True)
    check("  warped image produced", warped is not None, True)
    check("  recovered translation within 2 px",
          abs(info["dx"] + 12.0) <= 2.0 and abs(info["dy"] - 8.0) <= 2.0, True)

    done()


def test_adversarial():
    """Section 6: trash must never be accepted, whatever the model says.

    The model has no "not a digit" class. dig-class100 emits 100 class
    probabilities and argmax always returns one, so a photograph of a blank
    wall produces a number -- and not always a hesitant one. Measured
    2026-09-05, with alignment disabled so the value guards are on their own:

        white   -> 11111111 at 0.38
        black   -> 11111111 at 0.78
        grey    -> 00000000 at 0.99
        noise   -> 46243242 at 0.07

    A blank grey wall reading zero at 99% confidence is the number to keep in
    mind whenever someone proposes trusting `min_confidence` alone. What
    actually refused these was the zero rule and the rate limit -- plausibility
    against a previous reading, neither of which asks the model's opinion.

    This section asserts the outcome, not the mechanism: any of the guards may
    do the catching, but nothing here may ever come back accepted.
    """
    section("5. adversarial frames: trash is never accepted")

    try:
        import cv2
        import numpy as np
    except ImportError as exc:
        raise ImportError("needs cv2 and numpy (run it in the container)") from exc

    import glob as _glob
    from service import reader

    here = pathlib.Path(__file__).resolve().parent.parent
    models = sorted(_glob.glob(str(here / "models" / "*.tflite"))) \
        or sorted(_glob.glob("/models/*.tflite"))
    if not models:
        print("  SKIPPED - no .tflite weights (sh models/fetch.sh)")
        return

    h, w = 480, 640
    rng = np.random.default_rng(0)
    frames = {
        "white": np.full((h, w, 3), 255, np.uint8),
        "black": np.zeros((h, w, 3), np.uint8),
        "grey": np.full((h, w, 3), 128, np.uint8),
        "noise": rng.integers(0, 256, (h, w, 3), dtype=np.uint8),
    }

    # Eight boxes across the middle, as if a dial were there. Alignment is off:
    # this section is about what the VALUE guards do once a number exists, and
    # with it on nothing would reach them.
    rois = [{"x": 40 + i * 70, "y": 200, "w": 60, "h": 80} for i in range(8)]
    meter = {
        "align": {"enabled": False},
        "confirm": {"samples": 1},
        "model": models[0],
        "decimals": 3,
        "counter_type": "jump",
        "rois": rois,
        "gate": {"max_delta": 0.6, "max_delta_window_s": 300,
                 "tolerance_down": 0.0, "min_confidence": 0.5},
    }

    cache = reader.ModelCache()
    for name, frame in frames.items():
        blob = cv2.imencode(".jpg", frame)[1].tobytes()
        out = reader.read(meter, cache, [blob],
                          prevalue=2246.916, elapsed_s=300)
        check("%s is refused" % name, out.get("accepted"), False)
        check("  %s says why" % name, out.get("reason") is not None, True)

        # And with nothing to compare against -- the restart case, where the
        # rate limit and decrease check are both absent -- it must still refuse.
        bare = reader.read(meter, cache, [blob], prevalue=None)
        check("  %s refused with no prevalue too" % name,
              bare.get("accepted"), False)

    done()


def test_publishing():
    """Section 7: report_decimals through the real pipeline, not the arithmetic.

    Section 2e proves the trimming; this proves it is actually wired into
    read(). Every check here is STRUCTURAL -- the published value is the dial
    with its fast drums cut off, and the prevalue was trimmed the same way
    before anything compared it -- so it holds whatever the model happens to
    read off a synthetic frame, and needs no true reading.

    The frame is refused, as trash should be. That is not what is under test:
    a refused read still carries `value`, `dial` and `prevalue`, which is the
    whole reason those are populated on the way out.
    """
    section("6. report_decimals: what read() actually publishes")

    try:
        import cv2
        import numpy as np
    except ImportError as exc:
        raise ImportError("needs cv2 and numpy (run it in the container)") from exc

    import glob as _glob
    from service import reader
    from service.digits import truncate

    here = pathlib.Path(__file__).resolve().parent.parent
    models = sorted(_glob.glob(str(here / "models" / "*.tflite")))         or sorted(_glob.glob("/models/*.tflite"))
    if not models:
        print("  SKIPPED - no .tflite weights (sh models/fetch.sh)")
        return

    rng = np.random.default_rng(0)
    frame = rng.integers(0, 256, (480, 640, 3), dtype=np.uint8)
    blob = cv2.imencode(".jpg", frame)[1].tobytes()

    meter = {
        "align": {"enabled": False},
        "confirm": {"samples": 1},
        "model": models[0],
        "decimals": 3,
        "report_decimals": 2,
        "counter_type": "jump",
        "rois": [{"x": 40 + i * 70, "y": 200, "w": 60, "h": 80} for i in range(8)],
        "gate": {"max_delta": 0.6, "max_delta_window_s": 300,
                 "tolerance_down": 0.0, "min_confidence": 0.5},
    }

    out = reader.read(meter, reader.ModelCache(), [blob],
                      prevalue=2246.916, elapsed_s=300)

    dial, value = out.get("dial"), out.get("value")
    check("the whole dial is still read", dial is not None, True)
    check("the published value is the dial, trimmed",
          value, truncate(dial, 3, 2))
    check("  and lands on a whole 0.01",
          value is not None and abs(value * 100 - round(value * 100)) < 1e-9, True)
    check("  while the dial keeps all three decimals",
          round(dial, 3), dial)

    # The prevalue a human typed is trimmed before any comparison, so 2246.916
    # against a 2246.91 reading is not a decrease invented by arithmetic.
    check("the prevalue is trimmed to match", out.get("prevalue"), 2246.91)

    # Unset, the whole dial is published -- a config written before
    # report_decimals existed behaves exactly as it did.
    plain = dict(meter)
    del plain["report_decimals"]
    was = reader.read(plain, reader.ModelCache(), [blob],
                      prevalue=2246.916, elapsed_s=300)
    check("without report_decimals the dial is published whole",
          was.get("value"), was.get("dial"))
    check("  and the prevalue is left alone", was.get("prevalue"), 2246.916)

    done()


def test_seven_drums():
    """Section 2f: the mounted camera sees seven drums, not eight.

    The ESP32-CAM on its bracket frames 0 2 2 6 1 | 4 2 -- the 0.001 drum is
    out of shot. That drum was never published (report_decimals: 2), so the
    meter is configured as what the camera sees: seven drums, two decimals.
    Two things change and both are checked here: nothing is truncated any
    more, and the LAST drum is now a published one.
    """
    from service.digits import assemble, gate, reported_decimals, truncate

    section("2f. seven drums: decimals 2, the 0.001 drum out of frame")

    meter = {"decimals": 2, "report_decimals": 2}
    check("reports what it reads", reported_decimals(meter), 2)

    # As dig-class100 would return them off the frame taken 2026-09-27.
    value, digits, raw = assemble([0.1, 2.0, 1.9, 6.1, 0.8, 4.2, 1.7],
                                  decimals=2, counter_type="jump")
    check("assembles to the dial", (value, raw), (2261.42, "0226142"))

    # round_last_drum_down. The overnight frames of 2026-09-28: last drum
    # mid-roll at 1.6, dial labelled .41, rounding published .42.
    mid = [0.1, 2.0, 2.0, 6.1, 1.0, 4.0, 1.6]
    check("mid-roll rounds to the arriving digit",
          assemble(mid, 2, "jump")[0], 2261.42)
    check("  and down to the leaving one with last_down",
          assemble(mid, 2, "jump", last_down=True)[0], 2261.41)
    check("  a clean digit is untouched",
          assemble(mid[:-1] + [7.1], 2, "jump", last_down=True)[0], 2261.47)
    check("  nor one read a little low",
          assemble(mid[:-1] + [6.8], 2, "jump", last_down=True)[0], 2261.47)
    check("  only the last drum: a low 5.8 upstream still rounds",
          assemble(mid[:-2] + [5.8, 1.6], 2, "jump", last_down=True)[0], 2261.61)
    # 9 -> 0: the neighbour has already snapped to 5, so a floored 9 would say
    # .59 for a dial at .50. It must round, as it did before.
    check("  and 9 -> 0 still rounds (no .59 for a dial at .50)",
          assemble(mid[:-2] + [5.0, 9.6], 2, "jump", last_down=True)[0], 2261.50)
    check("  a centred 9 stays 9",
          assemble(mid[:-2] + [4.0, 9.0], 2, "jump", last_down=True)[0], 2261.49)
    check("truncate is a no-op when nothing is dropped",
          truncate(value, 2, 2), 2261.42)
    check("  and does not mangle a value that is not a clean float",
          truncate(2261.4200000001, 2, 2), 2261.4200000001)

    # THE trap. gate() exempts the last drum from min_confidence by position.
    # On eight drums that was the unpublished 0.001 drum; on seven it is the
    # 0.01 drum, which IS published. So the published drum must have a floor
    # of its own -- min_confidence_last_digit -- or a 0.05-confidence guess
    # at it would sail through.
    cfg = {"max_delta": 0.6, "max_delta_window_s": 300, "tolerance_down": 0.0,
           "min_confidence": 0.5, "require_prevalue": True}
    shaky = [0.9] * 6 + [0.05]
    check("without a last-digit floor a 5% last drum is accepted",
          gate(2261.42, 2261.40, cfg, 7, 7, shaky)[0], True)
    floored = dict(cfg, min_confidence_last_digit=0.3)
    accepted, reason = gate(2261.42, 2261.40, floored, 7, 7, shaky)
    check("  with one it is refused", accepted, False)
    check("  for the last drum", "last drum" in (reason or ""), True)
    check("wrong drum count is still refused",
          gate(2261.42, 2261.40, floored, 8, 7, [0.9] * 8)[0], False)

    done()


def _example_meters():
    import json
    path = pathlib.Path(__file__).resolve().parent.parent / "service" / "config.example.json"
    return json.loads(path.read_text(encoding="utf-8"))["meters"]


def test_config_example():
    """Section 2g: the config template, one block per meter.

    The water block was added next to the gas one before any water frame
    existed. This pins the gas block to the values the mounted camera runs on,
    so an edit meant for water that lands in gas fails here, and checks that
    every block has what read_once() and read() look up.
    """
    section("2g. config.example.json: every meter block is complete")

    meters = _example_meters()
    check("two meters, gas and water", sorted(meters), ["gas", "water"])
    for name, m in sorted(meters.items()):
        for key in ("transform", "align", "model", "decimals", "report_decimals",
                    "counter_type", "rois", "gate", "confirm", "home_assistant"):
            check("%s has %s" % (name, key), key in m, True)
        check("%s: counter_type is one assemble() knows" % name,
              m["counter_type"] in ("jump", "continuous"), True)
        check("%s: report_decimals within decimals" % name,
              0 <= m["report_decimals"] <= m["decimals"], True)
        check("%s: every ROI is a positive rectangle" % name,
              all(r["w"] > 0 and r["h"] > 0 and r["x"] >= 0 and r["y"] >= 0
                  for r in m["rois"]), True)
        check("%s: never accepts a decrease" % name, m["gate"]["tolerance_down"], 0.0)
        check("%s: never accepts an unguarded first reading" % name,
              m["gate"]["require_prevalue"], True)
        check("%s: two frames must agree" % name, m["confirm"]["samples"], 2)
        check("%s: reads and writes its own helper" % name,
              m["home_assistant"]["prevalue_entity"], m["home_assistant"]["write_entity"])
        check("%s: its own reference frame" % name,
              m["align"]["reference"], "/data/ref/%s.jpg" % name)

    gas = meters["gas"]
    check("gas unchanged: seven drums, two decimals, jump, last drum down",
          (len(gas["rois"]), gas["decimals"], gas["report_decimals"],
           gas["counter_type"], gas["round_last_drum_down"]),
          (7, 2, 2, "jump", True))
    check("gas unchanged: the gate",
          {k: gas["gate"][k] for k in ("max_delta", "max_delta_window_s",
                                       "max_rate_per_hour", "max_delta_cap",
                                       "min_confidence", "min_confidence_last_digit")},
          {"max_delta": 0.6, "max_delta_window_s": 300,
           "max_rate_per_hour": 2.5, "max_delta_cap": 9.0,
           "min_confidence": 0.5, "min_confidence_last_digit": 0.3})
    check("gas aligns with moving ROIs masked", gas["align"].get("mask_rois"), True)
    check("gas unchanged: writes the gas camera helper",
          gas["home_assistant"]["write_entity"], "input_number.gas_meter_camera_reading")

    for name, m in sorted(meters.items()):
        cap = m["gate"].get("max_delta_cap")
        check("%s: max_delta_cap is below 10 m3" % name,
              isinstance(cap, (int, float)) and 0 < cap < 10.0, True)

    water = meters["water"]
    check("water: four whole-m3 drums, decimals 0, publishes 0",
          (len(water["rois"]), water["decimals"], water["report_decimals"]), (4, 0, 0))
    check("water: jump gearing, last drum down with 0.25 margin",
          (water["counter_type"], water["round_last_drum_down"], water["last_down_margin"]),
          ("jump", True, 0.25))
    check("water: hardened align + row_normalize + 3-model quorum + TTA + wakes",
          (water["align"].get("mask_query"), bool(water["align"].get("mask_regions")),
           bool(water["align"].get("refine")), water.get("preprocess"),
           len(water.get("confirm_models") or []), bool(water.get("quality")),
           bool(water.get("tta")), water["confirm"].get("wakes")),
          (True, True, True, "row_normalize", 2, True, True, 2))
    check("water: writes the cold-water camera helper",
          water["home_assistant"]["write_entity"],
          "input_number.water_meter_cold_camera_reading")
    check("water and gas never share a helper",
          water["home_assistant"]["write_entity"] != gas["home_assistant"]["write_entity"], True)
    done()


def test_water_drums():
    """Section 2h: the deployed 4-drum water config + 8-drum continuous check."""
    from service.digits import (assemble, check_upper_phase, confirm_pending,
                                confirm_samples, gate, reported_decimals, truncate)

    section("2h. water: 4-drum whole-m3 hardened config + 8-drum continuous")

    m = _example_meters()["water"]
    dec, rep = m["decimals"], reported_decimals(m)
    count = len(m["rois"])

    def publish(values):
        dial, _digits, raw = assemble(
            values, dec, m["counter_type"],
            last_down=m["round_last_drum_down"],
            last_down_margin=m["last_down_margin"])
        return truncate(dial, dec, rep), raw

    check("steady 2897.8 reads 2898 with 0.25 margin",
          publish([2.0, 8.0, 8.9, 7.8]), (2898.0, "2898"))
    check("7.74 stays 2897 with 0.25 margin",
          publish([2.0, 8.0, 8.9, 7.74]), (2897.0, "2897"))
    check("upper phase guard passes steady frame",
          check_upper_phase([2.0, 8.0, 8.9, 7.8], m["max_upper_phase_offset"]), (True, None))
    check("upper phase guard blocks mid-transition upper drum",
          check_upper_phase([2.0, 8.5, 9.0, 7.8], m["max_upper_phase_offset"])[0], False)

    gcfg, ccfg = m["gate"], m["confirm"]
    ok = [0.95] * count
    check("valid +1 m3 accepted by gate",
          gate(2898.0, 2897.0, gcfg, count, count, ok, elapsed_s=1800), (True, None))
    check("decrease refused", gate(2897.0, 2898.0, gcfg, count, count, ok)[0], False)
    check("+2 m3 jump in 30 min refused",
          gate(2899.0, 2897.0, gcfg, count, count, ok, elapsed_s=1800)[0], False)
    check("wrong drum count refused",
          gate(2898.0, 2897.0, gcfg, 3, count, ok[:3])[0], False)
    check("weak upper drum refused (<0.8)",
          gate(2898.0, 2897.0, gcfg, count, count, [0.75, 0.95, 0.95, 0.95])[0], False)
    check("no prevalue refused", gate(2898.0, None, gcfg, count, count, ok)[0], False)
    check("zero refused", gate(0.0, 2897.0, gcfg, count, count, ok)[0], False)
    check("identical burst samples pass",
          confirm_samples([2898.0, 2898.0], rep, ccfg)[0], True)
    check("disagreeing burst samples refused (max_last_digit_step=0)",
          confirm_samples([2897.0, 2898.0], rep, ccfg)[0], False)
    st1, _, p1 = confirm_pending(2898.0, 2897.0, None, ccfg["wakes"],
                                 max_age_s=ccfg["pending_max_age_s"], now=1000)
    check("wake 1/2 stays pending", st1, "pending")
    check("wake 2/2 accepts", confirm_pending(2898.0, 2897.0, p1, ccfg["wakes"],
                                              max_age_s=ccfg["pending_max_age_s"], now=2800)[0], "accept")

    # Preserve 8-drum continuous gearing coverage for future multi-drum dials.
    cont_dial, _, cont_raw = assemble([0.0, 0.0, 2.0, 3.0, 3.95, 9.95, 9.9, 9.3], 3, "continuous")
    check("8-drum continuous mid-carry stays below turn",
          (truncate(cont_dial, 3, 2), cont_raw), (233.99, "00233999"))
    done()


def test_firmware_offer():
    """Section 9: /read offers each board its own meter's firmware, end to end.

    Through the real Flask app, a real read of a synthetic frame (refused, as
    trash should be -- the offer rides on every answer regardless) and a real
    firmware directory. The live gas board has only ever seen the plain
    version.txt; that must keep working, and a water board must never be
    offered it.
    """
    section("9. firmware: each board is offered its own build")

    try:
        import cv2
        import numpy as np
    except ImportError as exc:
        raise ImportError("needs cv2 and numpy (run it in the container)") from exc
    import json
    import tempfile
    from service import app as A

    here = pathlib.Path(__file__).resolve().parent.parent
    models = sorted(glob.glob(str(here / "models" / "*.tflite"))) or sorted(glob.glob("/models/*.tflite"))
    if not models:
        print("  SKIPPED - no .tflite weights (sh models/fetch.sh)")
        return

    blob = cv2.imencode(".jpg", np.random.default_rng(1).integers(
        0, 256, (480, 640, 3), dtype=np.uint8))[1].tobytes()
    meter = {"align": {"enabled": False}, "confirm": {"samples": 1}, "model": models[0],
             "decimals": 2, "counter_type": "jump",
             "rois": [{"x": 40 + i * 70, "y": 200, "w": 60, "h": 80} for i in range(7)],
             "gate": {"max_delta": 0.6, "tolerance_down": 0.0}}

    saved = (A.CONFIG_PATH, A.IMAGE_DIR, A.FIRMWARE_DIR, A.TOKEN, A.HA_TOKEN)
    with tempfile.TemporaryDirectory() as tmp:
        root = pathlib.Path(tmp)
        (root / "config.json").write_text(json.dumps({"meters": {"gas": meter, "water": meter}}),
                                          encoding="utf-8")
        fw = root / "firmware"
        fw.mkdir()
        A.CONFIG_PATH, A.IMAGE_DIR, A.FIRMWARE_DIR = str(root / "config.json"), root / "images", fw
        A.TOKEN, A.HA_TOKEN = None, None
        client = A.APP.test_client()

        def offer(name):
            r = client.post("/read?meter=%s&fw=%s-cam-1" % (name, name), data=blob,
                            content_type="image/jpeg")
            return r.status_code, r.get_json().get("firmware")

        def version(query=""):
            r = client.get("/firmware/version.txt" + query)
            return r.status_code, r.get_data(as_text=True).strip() if r.status_code == 200 else None

        try:
            check("nothing published: neither board is offered anything",
                  (offer("gas")[1], offer("water")[1]), (None, None))
            (fw / "version.txt").write_text("gas-cam-7\n", encoding="utf-8")
            check("today's layout: the gas board sees gas-cam-7 as before", offer("gas"), (200, "gas-cam-7"))
            check("  and the water board is offered nothing", offer("water"), (200, None))
            check("  /firmware/version.txt without ?meter= is still gas", version(), (200, "gas-cam-7"))
            check("  and ?meter=water is a 404, not the gas build", version("?meter=water")[0], 404)
            (fw / "version-water.txt").write_text("water-cam-2\n", encoding="utf-8")
            check("water published: the water board sees its own", offer("water"), (200, "water-cam-2"))
            check("  and gas is untouched", offer("gas"), (200, "gas-cam-7"))
            check("  ?meter=water serves it", version("?meter=water"), (200, "water-cam-2"))
            (fw / "version-gas.txt").write_text("gas-cam-8\n", encoding="utf-8")
            check("version-gas.txt takes over from version.txt", offer("gas"), (200, "gas-cam-8"))
            check("/health reports the gas version", client.get("/health").get_json()["firmware"], "gas-cam-8")
            check("an unknown meter is a 400, offered nothing",
                  client.post("/read?meter=hot", data=blob, content_type="image/jpeg").status_code, 400)
        finally:
            A.CONFIG_PATH, A.IMAGE_DIR, A.FIRMWARE_DIR, A.TOKEN, A.HA_TOKEN = saved
    done()


def test_single_push():
    """A single pushed frame must not skip confirm.samples.

    The camera sends one frame when a grab or an allocation fails, and anyone
    on the LAN can POST one. read() used to mark it `unconfirmed` and pass it
    to the gate, while three frames against samples: 5 were refused. The image
    work is stubbed: this is about the control flow, not the vision.
    """
    section("7. read(): one pushed frame against confirm.samples")
    from service import reader

    real = reader.read_once

    def fake(meter, models, image_bytes, prevalue=None):
        return {"value": 4821.7, "digits": [4, 8, 2, 1, 7, 0, 0, 0],
                "reason": None, "_confidences": [0.9] * 8, "_frame": None}

    reader.read_once = fake
    try:
        meter = {"decimals": 1, "rois": [{}] * 8, "confirm": {"samples": 2},
                 "gate": {"max_delta": 0.6, "min_confidence": 0.5}}
        one = reader.read(meter, None, [b"x"], prevalue=4821.6)
        check("one frame against samples: 2 is refused", one["accepted"], False)
        check("  saying why", (one["reason"] or "").split(":")[0], "unconfirmed")
        two = reader.read(meter, None, [b"x", b"y"], prevalue=4821.6)
        check("two agreeing frames are accepted", two["accepted"], True)
        allowed = dict(meter, confirm={"samples": 2, "allow_unconfirmed_push": True})
        check("allow_unconfirmed_push accepts the single frame",
              reader.read(allowed, None, [b"x"],
                          prevalue=4821.6)["accepted"], True)
        single = dict(meter, confirm={"samples": 1})
        check("samples: 1 never asked for more",
              reader.read(single, None, [b"x"],
                          prevalue=4821.6)["accepted"], True)
    finally:
        reader.read_once = real
    done()


def test_water_hardening():
    """Star-wheel mask, row_normalize lighting fix, and confirm_model check."""
    section("8. water hardening: mask_regions, row_normalize, confirm_model")
    import cv2
    import numpy as np
    from service import reader

    # --- _align_mask -------------------------------------------------------
    rois = [{"x": 100, "y": 50, "w": 60, "h": 80}]
    check("no mask flags -> None", reader._align_mask((400, 600, 3), rois, {}), None)
    m_reg = reader._align_mask(
        (400, 600, 3), rois,
        {"mask_regions": [{"x": 380, "y": 240, "w": 300, "h": 250}]})
    check("mask_regions alone zeros region (clipped)", int(m_reg[300, 500]), 0)
    check("  leaves outside unmasked", int(m_reg[90, 120]), 255)
    m_both = reader._align_mask(
        (400, 600, 3), rois,
        {"mask_rois": True, "mask_regions": [{"x": 380, "y": 240, "w": 220, "h": 160}]})
    check("mask_rois + mask_regions zeros ROI", int(m_both[90, 120]), 0)
    check("  and zeros mask_regions", int(m_both[300, 500]), 0)
    check("  and keeps static corner", int(m_both[10, 10]), 255)

    # Synthetic frame: static rich texture on left/top, rotating high-texture
    # star wheel in lower-right. Masking the wheel lets ORB track the static
    # shift (dx=12, dy=-8) without getting pulled by the wheel rotation.
    rng = np.random.default_rng(7)
    ref = np.full((480, 640, 3), 200, dtype=np.uint8)
    for y in range(20, 220, 24):
        for x in range(20, 320, 28):
            c = int(rng.integers(10, 90))
            cv2.rectangle(ref, (x, y), (x + 12, y + 10), (c, c, c), -1)
    for y in range(260, 460, 16):
        for x in range(20, 260, 18):
            cv2.circle(ref, (x, y), 5, (30, 30, 30), -1)
    wheel = np.full((220, 260, 3), 220, dtype=np.uint8)
    for k in range(18):
        ang = k * 20.0
        rad = np.deg2rad(ang)
        p2 = (int(130 + 95 * np.cos(rad)), int(110 + 95 * np.sin(rad)))
        cv2.line(wheel, (130, 110), p2, (20, 20, 20), 4)
        cv2.circle(wheel, (int(130 + 60 * np.cos(rad)), int(110 + 60 * np.sin(rad))), 4, (10, 10, 10), -1)
    ref[250:470, 370:630] = wheel

    rot_mat = cv2.getRotationMatrix2D((130.0, 110.0), 33.0, 1.0)
    wheel_rot = cv2.warpAffine(wheel, rot_mat, (260, 220), borderValue=(220, 220, 220))
    shifted_src = ref.copy()
    shifted_src[250:470, 370:630] = wheel_rot
    shift_mat = np.float32([[1, 0, -12], [0, 1, 8]])
    moved = cv2.warpAffine(shifted_src, shift_mat, (640, 480), borderValue=(200, 200, 200))

    mask = reader._align_mask(
        ref.shape, [], {"mask_regions": [{"x": 360, "y": 240, "w": 280, "h": 240}]})
    _, info = reader.align(moved, ref, min_matches=12, mask=mask)
    check("masked align succeeds despite rotating wheel", info["ok"], True)
    check("  dx within 2 px of +12", abs(info["dx"] - 12.0) <= 2.0, True)
    check("  dy within 2 px of -8", abs(info["dy"] + 8.0) <= 2.0, True)
    check("  rotation within 1 deg", abs(info["rotation_deg"]) <= 1.0, True)

    # --- preprocess_roi ----------------------------------------------------
    plain = np.full((120, 80, 3), 100, dtype=np.uint8)
    check("preprocess None is identity", reader.preprocess_roi(plain, None) is plain, True)
    check("preprocess 'none' is identity", reader.preprocess_roi(plain, "none") is plain, True)
    try:
        reader.preprocess_roi(plain, "bogus")
        bad_mode = False
    except ValueError:
        bad_mode = True
    check("invalid preprocess mode raises ValueError", bad_mode, True)

    # Dark/noisy blank patch: span >= 35.0 floor prevents blowing up noise.
    noise = np.clip(40 + rng.integers(-3, 4, size=(120, 80)), 0, 255).astype(np.uint8)
    blank = cv2.cvtColor(noise, cv2.COLOR_GRAY2BGR)
    blank_out = cv2.cvtColor(reader.preprocess_roi(blank, "row_normalize"), cv2.COLOR_BGR2GRAY)
    check("row_normalize floor keeps dark noise bounded", int(blank_out.max() - blank_out.min()) < 50, True)

    # Shadowed digit patch: top bright (140..220), bottom shadowed (40..100).
    shadowed = np.zeros((160, 100), dtype=np.uint8)
    shadowed[:80, :] = 220
    shadowed[:80, 30:70] = 140
    shadowed[80:, :] = 100
    shadowed[80:, 30:70] = 40
    norm_s = cv2.cvtColor(
        reader.preprocess_roi(cv2.cvtColor(shadowed, cv2.COLOR_GRAY2BGR), "row_normalize"),
        cv2.COLOR_BGR2GRAY)
    top_gap = int(norm_s[40, 10]) - int(norm_s[40, 50])
    bot_gap = int(norm_s[120, 10]) - int(norm_s[120, 50])
    check("row_normalize lifts shadowed bottom contrast", bot_gap >= 170, True)
    check("  matches top contrast", abs(top_gap - bot_gap) <= 10, True)

    # --- confirm_model -----------------------------------------------------
    class _StubModel:
        def __init__(self, outputs):
            self.outputs = list(outputs)
            self.i = 0
            self.seen = []

        def predict(self, patch):
            self.seen.append(patch)
            out = self.outputs[self.i % len(self.outputs)]
            self.i += 1
            return out

    class _FakeCache(dict):
        def get_model(self, path):
            return self[path]

    ok, buf = cv2.imencode(".jpg", cv2.cvtColor(shadowed, cv2.COLOR_GRAY2BGR))
    assert ok
    blob = buf.tobytes()
    meter = {
        "model": "primary",
        "confirm_model": "confirm",
        "confirm_model_min_confidence": 0.5,
        "preprocess": "row_normalize",
        "decimals": 0,
        "report_decimals": 0,
        "counter_type": "jump",
        "round_last_drum_down": True,
        "rois": [
            {"x": 0, "y": 0, "w": 50, "h": 160},
            {"x": 50, "y": 0, "w": 50, "h": 160},
            {"x": 0, "y": 0, "w": 50, "h": 160},
            {"x": 50, "y": 0, "w": 50, "h": 160},
        ],
    }

    agree = _FakeCache({
        "primary": _StubModel([(2.0, 0.95), (8.0, 0.95), (9.0, 0.95), (7.8, 0.90)]),
        "confirm": _StubModel([(2.0, 0.98), (8.0, 0.98), (9.0, 0.98), (7.9, 0.95)]),
    })
    r_ok = reader.read_once(meter, agree, blob)
    check("confirm_model agree -> no reason", r_ok["reason"], None)
    check("  ok flag true", r_ok["confirm_model"]["ok"], True)
    check("  value matches", r_ok["confirm_model"]["value"], 2898.0)
    check("  preprocess reached confirm_model", len(agree["confirm"].seen), 4)

    disagree = _FakeCache({
        "primary": _StubModel([(2.0, 0.95), (8.0, 0.95), (9.0, 0.95), (7.8, 0.90)]),
        "confirm": _StubModel([(2.0, 0.98), (8.0, 0.98), (9.0, 0.98), (8.8, 0.95)]),
    })
    r_bad = reader.read_once(meter, disagree, blob)
    check("confirm_model disagree rejected", (r_bad["reason"] or "").startswith("confirm_model: disagrees"), True)
    check("  ok flag false", r_bad["confirm_model"]["ok"], False)

    low_conf = _FakeCache({
        "primary": _StubModel([(2.0, 0.95), (8.0, 0.95), (9.0, 0.95), (7.8, 0.90)]),
        "confirm": _StubModel([(2.0, 0.98), (8.0, 0.98), (9.0, 0.98), (7.9, 0.40)]),
    })
    r_low = reader.read_once(meter, low_conf, blob)
    check("confirm_model low confidence rejected", (r_low["reason"] or "").startswith("confirm_model: confidence"), True)
    check("  ok flag false", r_low["confirm_model"]["ok"], False)

    # --- align diagnostics, mask_query, Stage-2 refine, roi_oob_px ---------
    refine_cfg = {"x": 30, "y": 270, "w": 200, "h": 140, "search_px": 16, "min_score": 0.85}
    _, rinfo = reader.align(
        moved, ref, min_matches=12, mask=mask, mask_query=True,
        rois=[{"x": 100, "y": 50, "w": 80, "h": 80}], refine_cfg=refine_cfg)
    check("align with mask_query+refine succeeds", rinfo["ok"], True)
    check("  scale near 1.0", 0.98 <= rinfo["scale"] <= 1.02, True)
    check("  reproj_rmse small", rinfo["reproj_rmse"] < 2.5, True)
    check("  inlier_span populated", min(rinfo["inlier_span"]) >= 150, True)
    check("  roi_oob_px == 0", rinfo["roi_oob_px"], 0.0)
    check("  refine_score high", rinfo["refine_score"] >= 0.85, True)

    # --- check_roi_quality -------------------------------------------------
    sharp = np.full((120, 100), 180, dtype=np.uint8)
    for y in range(20, 100, 16):
        sharp[y:y + 8, 25:75] = 40
    sharp_bgr = cv2.cvtColor(sharp, cv2.COLOR_GRAY2BGR)
    qcfg = {
        "min_laplacian_var": 3.5,
        "min_mean": 30.0,
        "max_mean": 215.0,
        "max_clip_high": 0.15,
        "max_clip_low": 0.40,
    }
    check("quality sharp passes", reader.check_roi_quality([sharp_bgr], qcfg)[0], True)
    blurred = cv2.GaussianBlur(sharp_bgr, (21, 21), 6.0)
    qok, qwhy, _ = reader.check_roi_quality([blurred], qcfg)
    check("quality blur refused", (qok, "blur" in (qwhy or "")), (False, True))
    dark = np.full((120, 100, 3), 12, dtype=np.uint8)
    qok, qwhy, _ = reader.check_roi_quality([dark], {"min_mean": 30.0})
    check("quality dark refused", (qok, "too dark" in (qwhy or "")), (False, True))
    glare = np.full((120, 100, 3), 255, dtype=np.uint8)
    qok, qwhy, _ = reader.check_roi_quality([glare], {"max_clip_high": 0.15})
    check("quality glare refused", (qok, "glare" in (qwhy or "")), (False, True))

    # --- TTA ---------------------------------------------------------------
    tta_meter = dict(meter, confirm_model=None, tta={"shift_px": 4, "max_spread": 0.30})
    tta_ok_cache = _FakeCache({
        "primary": _StubModel([(2.0, 0.95)]),
    })
    r_tta_ok = reader.read_once(tta_meter, tta_ok_cache, blob)
    check("tta stable passes", (r_tta_ok["reason"], r_tta_ok["tta"]["ok"]), (None, True))

    class _ShiftSensitive:
        def __init__(self):
            self.n = 0

        def predict(self, patch):
            self.n += 1
            # First 4 calls are nominal drums; shifted calls jump on drum 0.
            if self.n <= 4:
                return [(2.0, 0.95), (8.0, 0.95), (9.0, 0.95), (7.8, 0.90)][self.n - 1]
            return (3.0, 0.95)

    r_tta_bad = reader.read_once(tta_meter, _FakeCache({"primary": _ShiftSensitive()}), blob)
    check("tta unstable refused", (r_tta_bad["reason"] or "").startswith("tta: drum 0 unstable"), True)
    check("  tta ok false", r_tta_bad["tta"]["ok"], False)

    # --- 3-model quorum + per-drum circular diff ---------------------------
    q_meter = dict(
        meter,
        confirm_model=None,
        confirm_models=["c1", "c2"],
        confirm_model_max_drum_diff=0.35,
    )
    q_ok = _FakeCache({
        "primary": _StubModel([(2.0, 0.95), (8.0, 0.95), (9.0, 0.95), (7.8, 0.90)]),
        "c1": _StubModel([(1.9, 0.95), (8.0, 0.95), (9.0, 0.95), (7.8, 0.90)]),
        "c2": _StubModel([(2.0, 0.98), (8.0, 0.98), (9.0, 0.98), (7.9, 0.95)]),
    })
    r_qok = reader.read_once(q_meter, q_ok, blob)
    check("3-model quorum agree passes", r_qok["reason"], None)
    check("  both confirm_models ok", [x["ok"] for x in r_qok["confirm_models"]], [True, True])

    q_3rd_bad = _FakeCache({
        "primary": _StubModel([(2.0, 0.95), (8.0, 0.95), (9.0, 0.95), (7.8, 0.90)]),
        "c1": _StubModel([(2.0, 0.95), (8.0, 0.95), (9.0, 0.95), (7.8, 0.90)]),
        "c2": _StubModel([(2.0, 0.98), (8.0, 0.98), (9.0, 0.98), (8.8, 0.95)]),
    })
    r_q3 = reader.read_once(q_meter, q_3rd_bad, blob)
    check("3rd model disagree refused", (r_q3["reason"] or "").startswith("confirm_model: disagrees"), True)
    check("  status list [True, False]", [x["ok"] for x in r_q3["confirm_models"]], [True, False])

    q_diff_bad = _FakeCache({
        "primary": _StubModel([(2.0, 0.95), (8.0, 0.95), (9.0, 0.95), (7.75, 0.90)]),
        "c1": _StubModel([(2.0, 0.95), (8.0, 0.95), (9.0, 0.95), (8.25, 0.90)]),
        "c2": _StubModel([(2.0, 0.98), (8.0, 0.98), (9.0, 0.98), (7.80, 0.95)]),
    })
    r_qd = reader.read_once(q_meter, q_diff_bad, blob)
    check("same rounded value but drum diff > 0.35 refused",
          (r_qd["reason"] or "").startswith("confirm_model: drum 3 diff 0.50 > 0.35"), True)

    # --- read() checks confidence across ALL frames in a burst -------------
    real_read_once = reader.read_once
    burst_seq = [
        {"value": 2898.0, "digits": [2, 8, 9, 8], "reason": None,
         "_confidences": [0.30, 0.95, 0.95, 0.95], "_frame": None},
        {"value": 2898.0, "digits": [2, 8, 9, 8], "reason": None,
         "_confidences": [0.95, 0.95, 0.95, 0.95], "_frame": None},
    ]
    idx = [0]

    def _fake_ro(m, mc, b, prevalue=None):
        out = dict(burst_seq[idx[0]])
        idx[0] += 1
        return out

    reader.read_once = _fake_ro
    try:
        bm = {
            "decimals": 0, "report_decimals": 0, "rois": [{}] * 4,
            "confirm": {"samples": 2, "max_last_digit_step": 0},
            "gate": {"max_delta": 1.0, "min_confidence": 0.8, "min_confidence_last_digit": 0.5},
        }
        rb = reader.read(bm, None, [b"a", b"b"], prevalue=2897.0)
        check("burst refuses low confidence in frame 1 even when frame 2 is high",
              rb["accepted"], False)
        check("  names confidence drum 0",
              (rb["reason"] or "").startswith("confidence: drum 0 at 0.30"), True)
    finally:
        reader.read_once = real_read_once

    # --- app.py temporal debounce, ha_publish ordering, elapsed_s guard ----
    import json
    import tempfile
    from service import app as A

    saved = (A.CONFIG_PATH, A.IMAGE_DIR, A.FIRMWARE_DIR, A.TOKEN, A.HA_TOKEN)
    saved_ha_call = A.ha_call
    saved_read = reader.read
    with tempfile.TemporaryDirectory() as tmp:
        root = pathlib.Path(tmp)
        (root / "config.json").write_text(json.dumps({"meters": {"water": {
            "decimals": 0, "report_decimals": 0, "rois": [{}] * 4,
            "confirm": {"samples": 2, "max_last_digit_step": 0, "wakes": 2, "pending_max_age_s": 10800},
            "home_assistant": {
                "url": "http://ha:8123", "token": "t",
                "prevalue_entity": "input_number.w",
                "write_entity": "input_number.w",
                "write": True,
                "prevalue_fallback": "last_accepted",
            },
        }}}), encoding="utf-8")
        (root / "firmware").mkdir()
        A.CONFIG_PATH, A.IMAGE_DIR, A.FIRMWARE_DIR = str(root / "config.json"), root / "images", root / "firmware"
        A.TOKEN, A.HA_TOKEN = None, None
        client = A.APP.test_client()
        ha_state = {"val": 2897.0, "fail_write": False}
        next_read = {"val": 2898.0}
        seen_elapsed = []

        def _ha(ha, path, payload=None):
            if path.startswith("/api/states/"):
                return {"state": str(ha_state["val"])}
            if ha_state["fail_write"]:
                raise OSError("ha down")
            ha_state["val"] = float(payload["value"])
            return {}

        def _rd(m, mc, frames, prevalue=None, elapsed_s=None):
            seen_elapsed.append(elapsed_s)
            return {
                "value": next_read["val"], "digits": [2, 8, 9, 8],
                "accepted": True, "reason": None, "_jpeg": blob, "_frame": None,
            }

        A.ha_call = _ha
        reader.read = _rd
        try:
            # Seed stale last_accepted with a different value (2890) -> elapsed_s must be None.
            la_dir = A.IMAGE_DIR / "water"
            la_dir.mkdir(parents=True, exist_ok=True)
            (la_dir / "last_accepted.json").write_text(
                json.dumps({"value": 2890.0, "at_epoch": 1.0}), encoding="utf-8")

            r1 = client.post("/read?meter=water&fw=water-cam-1", data=blob, content_type="image/jpeg").get_json()
            check("elapsed_s is None when HA prevalue != last_accepted", seen_elapsed[-1], None)
            check("debounce wake 1/2 -> pending (not accepted)", r1["accepted"], False)
            check("  reason pending 1/2", r1["reason"], "pending: 2898.0 confirmed 1/2 wakes")
            check("  last_accepted unchanged on pending", A.last_accepted("water"), 2890.0)

            # A steady wake (value == prevalue) clears pending.json immediately.
            next_read["val"] = 2897.0
            r_eq = client.post("/read?meter=water&fw=water-cam-1", data=blob, content_type="image/jpeg").get_json()
            check("steady wake accepted and clears pending",
                  (r_eq["accepted"], A.pending_record("water")), (True, None))

            # Now test HA write failure keeps last_accepted at 2897.0 (does not advance to 2898.0).
            next_read["val"] = 2898.0
            r_p1 = client.post("/read?meter=water&fw=water-cam-1", data=blob, content_type="image/jpeg").get_json()
            check("re-start debounce 1/2", r_p1["accepted"], False)
            ha_state["fail_write"] = True
            r_p2 = client.post("/read?meter=water&fw=water-cam-1", data=blob, content_type="image/jpeg").get_json()
            check("wake 2/2 passed debounce but HA write failed", bool(r_p2.get("publish_error")), True)
            check("  last_accepted did NOT advance ahead of HA", A.last_accepted("water"), 2897.0)

            # Now let HA write succeed on fresh 1/2 -> 2/2.
            ha_state["fail_write"] = False
            client.post("/read?meter=water&fw=water-cam-1", data=blob, content_type="image/jpeg")
            r_ok2 = client.post("/read?meter=water&fw=water-cam-1", data=blob, content_type="image/jpeg").get_json()
            check("wake 2/2 accepted and published",
                  (r_ok2["accepted"], r_ok2["published_to"], A.last_accepted("water")),
                  (True, "input_number.w", 2898.0))
        finally:
            A.ha_call = saved_ha_call
            reader.read = saved_read
            A.CONFIG_PATH, A.IMAGE_DIR, A.FIRMWARE_DIR, A.TOKEN, A.HA_TOKEN = saved
    done()


def test_hardening_arithmetic():
    """Pure-stdlib tests for water hardening helpers (runs without cv2/Flask)."""
    section("10. hardening arithmetic: circular_diff, phase, align_gate, pending")
    from service.digits import (
        align_gate, assemble, check_upper_phase, circular_diff, confirm_pending,
    )

    check("circular_diff linear", round(circular_diff(7.8, 7.95), 4), 0.15)
    check("circular_diff wrap 9.9 vs 0.1", round(circular_diff(9.9, 0.1), 4), 0.2)
    check("circular_diff opposite", round(circular_diff(0.0, 5.0), 4), 5.0)

    check("last_down_margin=0.25 floors 7.74 -> 7",
          assemble([2.0, 8.0, 9.0, 7.74], 0, "jump", last_down=True, last_down_margin=0.25)[0], 2897.0)
    check("last_down_margin=0.25 rolls 7.76 -> 8",
          assemble([2.0, 8.0, 9.0, 7.76], 0, "jump", last_down=True, last_down_margin=0.25)[0], 2898.0)
    check("last_down_margin=0.25 rolls 7.80 -> 8",
          assemble([2.0, 8.0, 9.0, 7.80], 0, "jump", last_down=True, last_down_margin=0.25)[0], 2898.0)
    check("default margin 0.30 still rolls 7.74 -> 8",
          assemble([2.0, 8.0, 9.0, 7.74], 0, "jump", last_down=True)[0], 2898.0)

    check("upper phase steady passes", check_upper_phase([2.0, 8.0, 8.9, 7.8], 0.30), (True, None))
    check("upper phase ignores last drum", check_upper_phase([2.0, 8.0, 9.0, 7.5], 0.30), (True, None))
    check("upper phase mid-transition fails", check_upper_phase([2.0, 8.5, 9.0, 7.8], 0.30)[0], False)
    check("upper phase rollover fails", check_upper_phase([2.0, 8.55, 9.5, 9.6], 0.30)[0], False)
    check("upper phase None disabled", check_upper_phase([2.0, 8.5, 9.0, 7.8], None), (True, None))

    base = {"ok": True, "inliers": 200, "matches": 300, "dx": 5.0, "dy": -5.0, "rotation_deg": 0.5}
    check("align_gate empty cfg ignores new optional keys", align_gate(base, {}), (True, None))
    rich = dict(base, scale=1.01, reproj_rmse=1.2, inlier_span=[500, 400], roi_oob_px=8.0, refine_score=0.96)
    rcfg = {"min_scale": 0.95, "max_scale": 1.05, "max_reproj_rmse": 2.5,
            "min_inlier_span_px": 200, "max_roi_oob_px": 35, "refine": {"min_score": 0.85}}
    check("align_gate rich passes", align_gate(rich, rcfg), (True, None))
    check("align_gate scale low fails", align_gate(dict(rich, scale=0.90), rcfg)[0], False)
    check("align_gate scale high fails", align_gate(dict(rich, scale=1.10), rcfg)[0], False)
    check("align_gate reproj_rmse fails", align_gate(dict(rich, reproj_rmse=3.1), rcfg)[0], False)
    check("align_gate inlier_span fails", align_gate(dict(rich, inlier_span=[180, 400]), rcfg)[0], False)
    check("align_gate roi_oob_px fails", align_gate(dict(rich, roi_oob_px=40.0), rcfg)[0], False)
    check("align_gate refine_score fails", align_gate(dict(rich, refine_score=0.70), rcfg)[0], False)

    check("pending wakes=1 accepts immediately",
          confirm_pending(2898.0, 2897.0, None, 1, now=100), ("accept", None, None))
    check("pending value<=prevalue accepts and clears",
          confirm_pending(2897.0, 2897.0, {"value": 2898.0, "count": 1, "updated_epoch": 90}, 2, now=100),
          ("accept", None, None))
    st, why, p1 = confirm_pending(2898.0, 2897.0, None, 2, max_age_s=3600, now=1000)
    check("pending wake 1/2", (st, p1["count"], p1["value"]), ("pending", 1, 2898.0))
    check("pending wake 2/2 same value accepts",
          confirm_pending(2898.0, 2897.0, p1, 2, max_age_s=3600, now=2000), ("accept", None, None))
    st_diff, _, pd = confirm_pending(2899.0, 2897.0, p1, 2, max_age_s=3600, now=2000)
    check("pending changed value resets to 1", (st_diff, pd["value"], pd["count"]), ("pending", 2899.0, 1))
    st_exp, _, pe = confirm_pending(2898.0, 2897.0, p1, 2, max_age_s=600, now=2000)
    check("pending expired resets to 1", (st_exp, pe["count"]), ("pending", 1))
    done()


# ---------------------------------------------------------------------------

def main():
    test_hardening_arithmetic()
    test_resolve()
    test_assemble()
    test_jump_counter()
    test_align_gate()
    test_confirm_samples()
    test_report_decimals()
    test_seven_drums()
    test_config_example()
    test_water_drums()
    test_gate()
    test_transform()
    test_align_mask()
    try:
        test_adversarial()
    except ImportError as exc:
        print("  SKIPPED - %s" % exc)
    try:
        test_publishing()
    except ImportError as exc:
        print("  SKIPPED - %s" % exc)
    # Control flow, not vision -- but reader.py imports cv2 at module scope, so
    # it skips here and runs in the container with everything else that does.
    try:
        test_single_push()
    except ImportError as exc:
        print("  SKIPPED - %s" % exc)
    # app.py pulls in Flask, which lives in the image rather than on a
    # workstation, so this joins the tier that skips here.
    try:
        test_home_assistant()
    except ImportError as exc:
        print("  SKIPPED - %s" % exc)
    try:
        test_firmware_offer()
    except ImportError as exc:
        print("  SKIPPED - %s" % exc)
    try:
        test_water_hardening()
    except ImportError as exc:
        print("  SKIPPED - %s" % exc)

    print("\n" + "=" * 60)
    if FAILURES:
        for f in FAILURES:
            print("FAIL %s" % f)
        print("\n%d of %d checks failed" % (len(FAILURES), CHECKS[0]))
        return 1
    print("%d checks passed" % CHECKS[0])
    return 0


if __name__ == "__main__":
    sys.exit(main())
