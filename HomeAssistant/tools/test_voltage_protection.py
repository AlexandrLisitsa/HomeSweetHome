#!/usr/bin/env python3
"""Unit and state-machine tests for packages/voltage_protection.yaml."""

from datetime import datetime, timedelta
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

import ha_automation_sim as sim  # noqa: E402
from ha_automation_sim import KYIV, House, Run, Started, TimeTick, load_package, parse_for  # noqa: E402

VP_PKG = load_package(ROOT / "config" / "packages" / "voltage_protection.yaml")
LS_PKG = load_package(ROOT / "config" / "packages" / "load_shedding.yaml")


def _as_list(v):
    if v is None:
        return []
    return v if isinstance(v, list) else [v]


class _StopScript(Exception):
    pass


class VPHarness:
    """Executes voltage_protection.yaml templates, debounced sensors, and scripts."""

    def __init__(self, start=datetime(2026, 6, 1, 12, 0, 0, tzinfo=KYIV)):
        self.house = House(start)
        self.calls = []
        self.events = []
        self.notifies = []
        self.debounces = {}  # entity_id -> (target_bool, ready_at_datetime)

        # Collect template definitions from voltage_protection.yaml
        self.store_tmpl = VP_PKG["template"][0]["sensor"][0]
        self.bin_tmpls = VP_PKG["template"][1]["binary_sensor"]
        self.scripts = VP_PKG["script"]
        self.ls_scripts = LS_PKG["script"]
        self.autos = VP_PKG["automation"]

        # Seed static house defaults
        self.house.set("sensor.voltage_protection", "ok", devices={}, updated_at=start.isoformat())
        self.house.set("binary_sensor.house_on_battery", "off")
        self.house.set("input_boolean.load_shedding_enabled", "off")
        self.house.set("sensor.jkbms_gateway_bms_state_of_charge", "90")
        self.house.set("sensor.load_shedding_config", "ready", devices=[])
        self.house.set("sensor.load_shedding", "0", loads={}, warned=[])
        self.house.set("timer.freezer_voltage_stabilize", "idle")
        self.house.set("timer.fridge_voltage_stabilize", "idle")
        self.house.set("switch.freezer_plug", "on")
        self.house.set("switch.fridge_plug", "on")
        self.house.set("sensor.freezer_plug_voltage", "228")
        self.house.set("sensor.freezer_plug_power", "0")
        self.house.set("sensor.fridge_plug_voltage", "228")
        self.house.set("sensor.fridge_plug_power", "0")
        self.run_script("voltage_protection_seed_defaults")
        self.refresh_sensors(instant=True)

    def _uid_to_entity(self, uid):
        return f"binary_sensor.{uid}"

    def refresh_sensors(self, instant=False):
        """Re-evaluate all debounced binary_sensor templates."""
        changed = []
        for bs in self.bin_tmpls:
            eid = self._uid_to_entity(bs["unique_id"])
            raw = sim.render(bs["state"], self.house, {})
            want = str(raw).strip().lower() == "true"
            cur_st = self.house.state(eid)
            cur = cur_st == "on" if cur_st in ("on", "off") else None

            delay_key = "delay_on" if want else "delay_off"
            delay = parse_for(bs[delay_key]) if (delay_key in bs and not instant and cur is not None) else timedelta(0)

            if cur is None:
                ev = self.house.change(eid, "on" if want else "off")
                changed.append(ev)
                self.debounces.pop(eid, None)
            elif want == cur:
                self.debounces.pop(eid, None)
            elif delay == timedelta(0):
                ev = self.house.change(eid, "on" if want else "off")
                changed.append(ev)
                self.debounces.pop(eid, None)
            else:
                pending = self.debounces.get(eid)
                if pending is None or pending[0] != want:
                    self.debounces[eid] = (want, self.house.now + delay)
                elif self.house.now >= pending[1]:
                    ev = self.house.change(eid, "on" if want else "off")
                    changed.append(ev)
                    self.debounces.pop(eid, None)
        return changed

    def _apply_event(self, ev_name, data):
        self.events.append((ev_name, data))
        if ev_name == "voltage_protection_set":
            cur = self.house.get("sensor.voltage_protection")
            trig = {"event": {"data": data}}
            st = sim.render(self.store_tmpl["state"], self.house, {"trigger": trig, "this": cur})
            devs = sim.render_complex(self.store_tmpl["attributes"]["devices"], self.house, {"trigger": trig, "this": cur})
            self.house.change("sensor.voltage_protection", st, devices=devs, updated_at=self.house.now.isoformat())
        elif ev_name == "load_shedding_set":
            loads = dict(self.house.attr("sensor.load_shedding", "loads") or {})
            if data.get("reset"):
                loads = {}
            elif "id" in data:
                loads[data["id"]] = data["value"]
            self.house.change("sensor.load_shedding", str(len(loads)), loads=loads)

    def _exec_steps(self, steps, variables):
        for step in _as_list(steps):
            if "enabled" in step and step["enabled"] is False:
                continue
            if "variables" in step:
                for k, t in step["variables"].items():
                    variables[k] = sim.render_complex(t, self.house, variables)
            elif "condition" in step:
                if not sim.check_condition(step, self.house, variables):
                    raise _StopScript()
            elif "choose" in step:
                picked = False
                for opt in step["choose"]:
                    if all(sim.check_condition(c, self.house, variables) for c in _as_list(opt.get("conditions", []))):
                        self._exec_steps(opt.get("sequence"), variables)
                        picked = True
                        break
                if not picked and step.get("default"):
                    self._exec_steps(step["default"], variables)
            elif "if" in step:
                if all(sim.check_condition(c, self.house, variables) for c in _as_list(step["if"])):
                    self._exec_steps(step.get("then"), variables)
                elif step.get("else"):
                    self._exec_steps(step["else"], variables)
            elif "stop" in step:
                raise _StopScript()
            elif "event" in step:
                ed = sim.render_complex(step.get("event_data", {}), self.house, variables)
                self._apply_event(step["event"], ed)
            elif "repeat" in step:
                items = sim.render_complex(step["repeat"]["for_each"], self.house, variables)
                for idx, item in enumerate(items, 1):
                    variables["repeat"] = {"item": item, "index": idx, "first": idx == 1, "last": idx == len(items)}
                    self._exec_steps(step["repeat"]["sequence"], variables)
                variables.pop("repeat", None)
            elif "service" in step or "action" in step:
                svc = sim.render(step.get("service", step.get("action")), self.house, variables)
                target = sim.render_complex(step.get("target", {}), self.house, variables)
                data = sim.render_complex(step.get("data", {}), self.house, variables)
                self.calls.append((svc, target, data))
                eids = _as_list(target.get("entity_id") or data.get("entity_id") or [])
                if svc in ("switch.turn_on", "input_boolean.turn_on"):
                    for e in eids:
                        self.house.change(e, "on")
                elif svc in ("switch.turn_off", "input_boolean.turn_off"):
                    for e in eids:
                        self.house.change(e, "off")
                elif svc == "input_number.set_value":
                    for e in eids:
                        self.house.change(e, str(float(data["value"])))
                elif svc == "timer.start":
                    dur = parse_for(data.get("duration", "00:10:00"))
                    fin = (self.house.now + dur).isoformat()
                    for e in eids:
                        self.house.change(e, "active", finishes_at=fin)
                elif svc == "timer.cancel":
                    for e in eids:
                        self.house.change(e, "idle", finishes_at=None)
                elif svc == "notify.household":
                    self.notifies.append(data)
                elif svc == "scene.apply":
                    for ent, spec in (data.get("entities") or {}).items():
                        self.house.change(ent, spec.get("state", "on"))
                elif svc.startswith("script."):
                    sname = svc.split(".", 1)[1]
                    if sname == "turn_on":
                        for e in eids:
                            self.run_script(e.split(".", 1)[1], dict(data.get("variables") or {}))
                    else:
                        self.run_script(sname, dict(data or {}))

    def run_script(self, name, data=None):
        scr = self.scripts.get(name) or self.ls_scripts.get(name)
        assert scr is not None, f"missing script {name}"
        try:
            self._exec_steps(scr["sequence"], dict(data or {}))
        except _StopScript:
            pass

    def advance(self, seconds):
        """Advance simulated time event-by-event across debounces, timers, and 1-min ticks."""
        end = self.house.now + timedelta(seconds=seconds)
        while self.house.now < end:
            cands = [end]
            for tid in ("timer.freezer_voltage_stabilize", "timer.fridge_voltage_stabilize"):
                st = self.house.get(tid)
                if st and st.state == "active":
                    fin = st.attributes.get("finishes_at")
                    if fin:
                        fin_dt = datetime.fromisoformat(fin)
                        if fin_dt > self.house.now:
                            cands.append(fin_dt)
                        else:
                            cands.append(self.house.now + timedelta(seconds=1))
            for _, ready_dt in self.debounces.values():
                cands.append(max(self.house.now, ready_dt))
            next_min = self.house.now.replace(second=0, microsecond=0) + timedelta(minutes=1)
            cands.append(next_min)

            nxt = min(cands)
            if nxt > end:
                break
            self.house.now = nxt

            for tid in ("timer.freezer_voltage_stabilize", "timer.fridge_voltage_stabilize"):
                st = self.house.get(tid)
                if st and st.state == "active":
                    fin = st.attributes.get("finishes_at")
                    if fin and self.house.now >= datetime.fromisoformat(fin):
                        ev = self.house.change(tid, "idle", finishes_at=None)
                        self.dispatch_auto(ev)
            for ev in self.refresh_sensors():
                self.dispatch_auto(ev)
            if self.house.now.second == 0 and self.house.now.microsecond == 0:
                self.dispatch_auto(TimeTick(self.house.now))

    def dispatch_phone_action(self, action):
        phone_auto = self.autos[1]
        variables = {"trigger": {"event": {"event_type": "mobile_app_notification_action", "data": {"action": action}}}}
        if all(sim.check_condition(c, self.house, variables) for c in phone_auto.get("conditions", [])):
            try:
                self._exec_steps(phone_auto["actions"], variables)
            except _StopScript:
                pass
            self.refresh_sensors(instant=False)
            return True
        return False

    def dispatch_auto(self, event):
        eval_auto = self.autos[0]
        for i, trig in enumerate(eval_auto["triggers"]):
            tv = sim.match_trigger(trig, event, i)
            if tv is not None:
                try:
                    self._exec_steps(eval_auto["actions"], {"trigger": tv})
                except _StopScript:
                    pass
                # Re-sync binary_sensors right after switch flips (e.g. idle updates on switch off)
                self.refresh_sensors(instant=False)
                break

    def set_telemetry(self, eid, value):
        ev = self.house.change(eid, str(value))
        for bev in self.refresh_sensors():
            self.dispatch_auto(bev)
        self.dispatch_auto(ev)

    def mode(self, dev_id):
        devs = self.house.attr("sensor.voltage_protection", "devices") or {}
        return devs.get(dev_id, {}).get("mode", "idle")

    def dev_rec(self, dev_id):
        devs = self.house.attr("sensor.voltage_protection", "devices") or {}
        return devs.get(dev_id, {})


FAILED = []


def check(desc, got, want):
    if got == want:
        print(f"  ok   {desc}")
    else:
        print(f"FAIL  {desc}: got {got!r}, wanted {want!r}")
        FAILED.append(desc)


# 1. Soft low cut when freezer is idle
print("soft cut & wait while running")
h = VPHarness()
h.set_telemetry("sensor.freezer_plug_power", 0)
h.set_telemetry("sensor.freezer_plug_voltage", 199)
h.advance(25)
check("freezer idle at 199 V -> cut off", [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["off", "cut"])
check("notification includes Force ON button & channel",
      [h.notifies[-1]["data"]["channel"], h.notifies[-1]["data"]["actions"][0]["action"]],
      ["Voltage protection", "VP_FORCE_ON_freezer"])

# 2. Soft low waits while compressor running, then cuts when idle
h = VPHarness()
h.set_telemetry("sensor.freezer_plug_power", 85)
h.set_telemetry("sensor.freezer_plug_voltage", 198)
h.advance(25)
check("freezer running 85 W at 198 V -> waiting_idle, stays on",
      [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["on", "waiting_idle"])
h.set_telemetry("sensor.freezer_plug_power", 0)
h.advance(20)
check("freezer finishes cycle -> cuts when idle",
      [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["off", "cut"])

# 3. Recovery during waiting_idle cancels wait cleanly
h = VPHarness()
h.set_telemetry("sensor.freezer_plug_power", 88)
h.set_telemetry("sensor.freezer_plug_voltage", 198)
h.advance(25)
check("enters waiting_idle while sagged", h.mode("freezer"), "waiting_idle")
h.set_telemetry("sensor.freezer_plug_voltage", 204)
h.advance(25)
check("recovers to 204 V before idle -> cancels wait, stays on",
      [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["on", "idle"])

# 4. Fridge tolerance vs freezer
print("fridge inverter vs freezer non-inverter thresholds")
h = VPHarness()
h.set_telemetry("sensor.fridge_plug_power", 2)
h.set_telemetry("sensor.fridge_plug_voltage", 192)
h.set_telemetry("sensor.freezer_plug_voltage", 192)
h.advance(25)
check("192 V cuts freezer, leaves LG fridge running",
      [h.house.state("switch.freezer_plug"), h.house.state("switch.fridge_plug")], ["off", "on"])
h.set_telemetry("sensor.fridge_plug_voltage", 184)
h.advance(25)
check("184 V idle fridge -> cut", [h.house.state("switch.fridge_plug"), h.mode("fridge")], ["off", "cut"])

# 5. Emergency low, overvoltage, and compressor stall cut immediately
print("emergency cuts & locked rotor stall")
h = VPHarness()
h.set_telemetry("sensor.freezer_plug_power", 95)
h.set_telemetry("sensor.freezer_plug_voltage", 181)
h.advance(5)
check("emergency low 181 V cuts running freezer immediately",
      [h.house.state("switch.freezer_plug"), h.dev_rec("freezer").get("reason")], ["off", "emergency_low"])

h = VPHarness()
h.set_telemetry("sensor.fridge_plug_power", 120)
h.set_telemetry("sensor.fridge_plug_voltage", 254)
h.advance(5)
check("overvoltage 254 V cuts running fridge immediately",
      [h.house.state("switch.fridge_plug"), h.dev_rec("fridge").get("reason")], ["off", "high_voltage"])

h = VPHarness()
h.set_telemetry("sensor.freezer_plug_voltage", 203)
h.set_telemetry("sensor.freezer_plug_power", 540)
h.advance(10)
check("10s startup spike at 203 V does not trip 25s stall guard", h.house.state("switch.freezer_plug"), "on")
h.advance(20)
check("30s >250 W at <=205 V cuts with compressor_stall",
      [h.house.state("switch.freezer_plug"), h.dev_rec("freezer").get("reason")], ["off", "compressor_stall"])

# 6. Unavailable safety
print("unavailable telemetry safety & timer resilience")
h = VPHarness()
h.set_telemetry("sensor.freezer_plug_power", 0)
h.set_telemetry("sensor.freezer_plug_voltage", "unavailable")
h.advance(30)
check("unavailable voltage never false-cuts as 0 V", [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["on", "idle"])
check("unavailable voltage reports voltage_safe = off", h.house.state("binary_sensor.freezer_voltage_safe"), "off")

h = VPHarness()
h.set_telemetry("sensor.freezer_plug_power", "unavailable")
h.set_telemetry("sensor.freezer_plug_voltage", 195)
h.advance(30)
check("unavailable power keeps freezer_idle off -> waits instead of blind cut",
      [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["on", "waiting_idle"])

# 7. Stabilization start, reset, unavailable resilience, and restore
print("10-min stabilization & auto-restore")
h = VPHarness()
h.set_telemetry("sensor.freezer_plug_voltage", 195)
h.advance(25)
check("cut at 195 V", h.mode("freezer"), "cut")
h.set_telemetry("sensor.freezer_plug_voltage", 206)
h.advance(20)
check("206 V stays in hysteresis cut (needs >= 207 V)", h.mode("freezer"), "cut")
h.set_telemetry("sensor.freezer_plug_voltage", 210)
h.advance(5)
check("210 V starts 10 min stabilizing", [h.mode("freezer"), h.house.state("timer.freezer_voltage_stabilize")], ["stabilizing", "active"])
h.advance(120)
h.set_telemetry("sensor.freezer_plug_voltage", "unavailable")
h.advance(30)
check("brief unavailable does not cancel active stabilization timer",
      [h.mode("freezer"), h.house.state("timer.freezer_voltage_stabilize")], ["stabilizing", "active"])
h.set_telemetry("sensor.freezer_plug_voltage", 205)
h.advance(5)
check("real out-of-band 205 V cancels timer back to cut", [h.mode("freezer"), h.house.state("timer.freezer_voltage_stabilize")], ["cut", "idle"])
h.set_telemetry("sensor.freezer_plug_voltage", 212)
h.advance(5)
check("re-enters 212 V -> fresh stabilizing timer", h.mode("freezer"), "stabilizing")
h.advance(600)
check("after 10 continuous min at 212 V -> plug restored ON, mode idle",
      [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["on", "idle"])

# 8. Manual Force ON, external override, re-arm, disable, and long-off
print("override, disable & long-off alerts")
h = VPHarness()
h.set_telemetry("sensor.freezer_plug_voltage", 195)
h.advance(25)
h.run_script("voltage_protection_force_on", {"id": "freezer"})
check("force_on puts plug ON in override even at 195 V",
      [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["on", "override"])
h.set_telemetry("sensor.freezer_plug_voltage", 215)
h.advance(25)
check("recovery to 215 V auto-rearms override to idle", h.mode("freezer"), "idle")

h = VPHarness()
h.set_telemetry("sensor.freezer_plug_voltage", 195)
h.advance(25)
h.run_script("voltage_protection_force_on", {"id": "freezer"})
h.run_script("voltage_protection_reset_override", {"id": "freezer"})
h.advance(25)
check("manual reset_override re-arms and cuts immediately at 195 V",
      [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["off", "cut"])

h = VPHarness()
h.house.change("input_boolean.freezer_voltage_protection", "off")
h.set_telemetry("sensor.freezer_plug_voltage", 170)
h.advance(25)
check("disabled guard never touches plug even at 170 V",
      [h.house.state("switch.freezer_plug"), h.mode("freezer"), h.house.state("binary_sensor.freezer_voltage_safe")],
      ["on", "idle", "on"])

h = VPHarness()
h.set_telemetry("sensor.fridge_plug_voltage", 180)
h.advance(25)
h.notifies.clear()
h.advance(4 * 3600 + 60)
check("fridge long-off reminder fires once at 4 h",
      [len(h.notifies), h.dev_rec("fridge").get("warned_long_off")], [1, True])
h.advance(300)
check("long-off reminder does not repeat", len(h.notifies), 1)

# 9. Load shedding coordination (both directions)
print("load shedding coordination")
h = VPHarness()
h.house.change("switch.freezer_plug", "off")
h.set_telemetry("sensor.freezer_plug_voltage", 230)
h.advance(25)
check("plug already off externally (idle) is never turned on", h.house.state("switch.freezer_plug"), "off")

h = VPHarness()
h.house.change("binary_sensor.house_on_battery", "on")
h.house.change("input_boolean.load_shedding_enabled", "on")
h.house.change("sensor.jkbms_gateway_bms_state_of_charge", "35")
h.house.change("sensor.load_shedding_config", "ready", devices=[{
    "id": "freezer_ls", "name": "Freezer", "entity": "switch.freezer_plug",
    "enabled": True, "steps": [{"soc": 40, "action": "switch.turn_off", "data": {}}],
}])
h.set_telemetry("sensor.freezer_plug_voltage", 195)
h.advance(25)
h.set_telemetry("sensor.freezer_plug_voltage", 225)
h.advance(605)
ls_loads = h.house.attr("sensor.load_shedding", "loads")
check("stabilize complete on low battery hands off to load shedding instead of turning on",
      [h.house.state("switch.freezer_plug"), h.mode("freezer"), "freezer_ls" in ls_loads],
      ["off", "idle", True])

h = VPHarness()
h.house.change("switch.freezer_plug", "off")
h.set_telemetry("sensor.freezer_plug_voltage", 195)
h.advance(25)
h.run_script("load_shed_restore_one", {"rec": {
    "entity": "switch.freezer_plug", "name": "Freezer",
    "snapshot": {"state": "on"}, "applied": {"state": "off"}, "plug_cut": False,
}})
check("load_shed_restore_one defers to voltage_protection_handoff when unsafe",
      [h.house.state("switch.freezer_plug"), h.mode("freezer"), h.dev_rec("freezer").get("reason")],
      ["off", "cut", "ls_handoff"])

# 10. Phone notification action & external physical switch-on override
print("phone notification action & external switch override")
h = VPHarness()
h.set_telemetry("sensor.fridge_plug_voltage", 180)
h.advance(25)
check("phone action ignores unrelated action strings", h.dispatch_phone_action("UNRELATED"), False)
check("VP_FORCE_ON_fridge turns fridge ON into override",
      [h.dispatch_phone_action("VP_FORCE_ON_fridge"), h.house.state("switch.fridge_plug"), h.mode("fridge")],
      [True, "on", "override"])

h = VPHarness()
h.set_telemetry("sensor.freezer_plug_voltage", 195)
h.advance(25)
check("freezer cut at 195 V", [h.house.state("switch.freezer_plug"), h.mode("freezer")], ["off", "cut"])
h.set_telemetry("switch.freezer_plug", "on")
check("external physical switch-on while unsafe promotes to manual_override",
      [h.mode("freezer"), h.dev_rec("freezer").get("reason")], ["override", "manual_override"])
h.set_telemetry("sensor.freezer_plug_voltage", 220)
h.advance(25)
check("external override clears back to idle once safe", h.mode("freezer"), "idle")

if FAILED:
    print(f"\nFAILED ({len(FAILED)}): {', '.join(FAILED)}")
    sys.exit(1)
print("\nall checks passed")
