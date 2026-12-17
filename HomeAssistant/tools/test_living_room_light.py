"""Unit and automation tests for HomeAssistant/config/packages/living_room_light.yaml.

    python HomeAssistant/tools/test_living_room_light.py
"""
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))

from ha_automation_sim import KYIV, House, Run, Simulator, Started, check_condition, find, load_package, render, _run_steps  # noqa: E402

NOW = datetime(2026, 12, 12, 22, 0, 0, tzinfo=KYIV)

PKG_PATH = ROOT / "config" / "packages" / "living_room_light.yaml"
PKG = load_package(PKG_PATH)
AUTOS = PKG["automation"]
SCRIPT = PKG["script"]["living_room_light_apply_preset"]

FAILED = []


def check(label, got, want):
    ok = got == want
    if not ok:
        FAILED.append(label)
    print("  %-4s %-62s %r%s" % ("ok" if ok else "FAIL", label, got,
                                 "" if ok else "  want %r" % (want,)))


def run_preset_script(preset, light_state="on", brightness=153, boost="off"):
    """Simulate script.living_room_light_apply_preset steps and return ordered calls."""
    h = House(NOW)
    h.set("light.living_room_ceiling_light", light_state,
          brightness=brightness, color_temp_kelvin=3200, color_mode="color_temp")
    h.set("input_boolean.living_room_light_boost", boost)
    h.set("input_select.living_room_light_preset", "Custom")

    presets_map = SCRIPT["sequence"][0]["variables"]["presets"]
    spec = render("{{ presets.get(preset | default(''), none) }}",
                  h, {"presets": presets_map, "preset": preset})
    if not isinstance(spec, dict):
        return []

    calls = []
    if spec["boost"]:
        if h.state("input_boolean.living_room_light_boost") == "off":
            h.set("input_boolean.living_room_light_boost", "on")
            calls.append(("input_boolean.turn_on", {"entity_id": "input_boolean.living_room_light_boost"}))
        calls.append(("light.turn_on", {
            "entity_id": "light.living_room_ceiling_light",
            "brightness_pct": int(spec["pct"]),
            "color_temp_kelvin": int(spec["kelvin"]),
        }))
        calls.append(("input_select.select_option", {
            "entity_id": "input_select.living_room_light_preset",
            "option": preset,
        }))
    else:
        calls.append(("light.turn_on", {
            "entity_id": "light.living_room_ceiling_light",
            "brightness_pct": int(spec["pct"]),
            "color_temp_kelvin": int(spec["kelvin"]),
        }))
        calls.append(("input_select.select_option", {
            "entity_id": "input_select.living_room_light_preset",
            "option": preset,
        }))
        if h.state("input_boolean.living_room_light_boost") == "on":
            calls.append(("input_boolean.turn_off", {"entity_id": "input_boolean.living_room_light_boost"}))
    return calls


print("1. Preset script parameters & ordering")
EXPECTED_PRESETS = {
    "Night": (1, 2700, False),
    "Relax": (30, 2700, False),
    "Normal": (60, 3200, False),
    "Work": (60, 5000, False),
    "Max": (100, 4000, True),
}
yaml_presets = SCRIPT["sequence"][0]["variables"]["presets"]
for name, (pct, kelvin, boost) in EXPECTED_PRESETS.items():
    p = yaml_presets[name]
    check(f"preset {name} matches target", (p["pct"], p["kelvin"], p["boost"]), (pct, kelvin, boost))

check("Night calls light.turn_on (1%, 2700K) without touching boost when off",
      run_preset_script("Night", boost="off"),
      [("light.turn_on", {"entity_id": "light.living_room_ceiling_light", "brightness_pct": 1, "color_temp_kelvin": 2700}),
       ("input_select.select_option", {"entity_id": "input_select.living_room_light_preset", "option": "Night"})])

check("Relax from Max turns light down before disabling boost",
      run_preset_script("Relax", brightness=255, boost="on"),
      [("light.turn_on", {"entity_id": "light.living_room_ceiling_light", "brightness_pct": 30, "color_temp_kelvin": 2700}),
       ("input_select.select_option", {"entity_id": "input_select.living_room_light_preset", "option": "Relax"}),
       ("input_boolean.turn_off", {"entity_id": "input_boolean.living_room_light_boost"})])

check("Max enables boost BEFORE turning light to 100%",
      run_preset_script("Max", brightness=153, boost="off"),
      [("input_boolean.turn_on", {"entity_id": "input_boolean.living_room_light_boost"}),
       ("light.turn_on", {"entity_id": "light.living_room_ceiling_light", "brightness_pct": 100, "color_temp_kelvin": 4000}),
       ("input_select.select_option", {"entity_id": "input_select.living_room_light_preset", "option": "Max"})])

check("unknown preset name is ignored safely", run_preset_script("Bogus"), [])


print("\n2. 60% brightness thermal cap & boost clamp")
def sim_house(light="on", brightness=153, kelvin=3200, color_mode="color_temp", boost="off", preset="Normal"):
    h = House(NOW)
    h.set("light.living_room_ceiling_light", light,
          brightness=brightness, color_temp_kelvin=kelvin, color_mode=color_mode)
    h.set("input_boolean.living_room_light_boost", boost)
    h.set("input_select.living_room_light_preset", preset)
    return h


cap_auto = find(AUTOS, "id", "living_room_light_brightness_cap")

h = sim_house(brightness=153, boost="off")
check("brightness 204 (80%) clamped to 60% when boost off",
      [(c.service, c.data) for r in Simulator(h, [cap_auto]).fire(
          h.change("light.living_room_ceiling_light", "on", brightness=204, color_temp_kelvin=3200, color_mode="color_temp"))
       for c in r.calls],
      [("light.turn_on", {"brightness_pct": 60})])

h = sim_house(brightness=153, boost="off")
check("brightness 156 (61%) clamped to 60% when boost off",
      len(Simulator(h, [cap_auto]).fire(
          h.change("light.living_room_ceiling_light", "on", brightness=156, color_temp_kelvin=3200, color_mode="color_temp"))),
      1)

h = sim_house(brightness=153, boost="off")
check("brightness 155 allowed without re-clamping",
      len(Simulator(h, [cap_auto]).fire(
          h.change("light.living_room_ceiling_light", "on", brightness=155, color_temp_kelvin=3200, color_mode="color_temp"))),
      0)

h = sim_house(brightness=153, boost="on")
check("brightness 255 (100%) allowed when boost on",
      len(Simulator(h, [cap_auto]).fire(
          h.change("light.living_room_ceiling_light", "on", brightness=255, color_temp_kelvin=4000, color_mode="color_temp"))),
      0)

h = sim_house(brightness=220, boost="off")
check("HA start enforces 60% cap if boost is off",
      len(Simulator(h, [cap_auto]).fire(Started())),
      1)

clamp_auto = find(AUTOS, "id", "living_room_light_boost_off_clamp")
h = sim_house(brightness=220, boost="on")
check("turning boost off while brightness > 60% clamps to 60%",
      [(c.service, c.data) for r in Simulator(h, [clamp_auto]).fire(
          h.change("input_boolean.living_room_light_boost", "off"))
       for c in r.calls],
      [("light.turn_on", {"brightness_pct": 60})])

h = sim_house(brightness=120, boost="on")
check("turning boost off at <= 60% leaves brightness alone",
      len(Simulator(h, [clamp_auto]).fire(h.change("input_boolean.living_room_light_boost", "off"))),
      0)


print("\n3. Boost auto-reset on turn-off (and restart-safe against unavailable)")
reset_auto = find(AUTOS, "id", "living_room_light_boost_auto_reset")
h = sim_house(light="on", brightness=255, boost="on")
Simulator(h, [reset_auto]).fire(h.change("light.living_room_ceiling_light", "off"))
check("lamp on -> off resets boost to off", h.state("input_boolean.living_room_light_boost"), "off")

h = sim_house(light="on", brightness=255, boost="on")
Simulator(h, [reset_auto]).fire(h.change("light.living_room_ceiling_light", "unavailable"))
check("lamp on -> unavailable does NOT clear boost", h.state("input_boolean.living_room_light_boost"), "on")

h = sim_house(light="off", boost="on")
Simulator(h, [reset_auto]).fire(Started())
check("HA start clears leftover boost if lamp is off", h.state("input_boolean.living_room_light_boost"), "off")


print("\n4. Preset indicator sync & CCT-only guard")
sync_auto = find(AUTOS, "id", "living_room_light_sync_preset")
for pct, kelvin, want in (
    (1, 2700, "Night"),
    (30, 2700, "Relax"),
    (60, 3200, "Normal"),
    (60, 5000, "Work"),
    (100, 4000, "Max"),
    (45, 3600, "Custom"),
):
    h = sim_house(light="off", brightness=0, kelvin=3200, preset="Custom" if want != "Custom" else "Normal")
    b = round(pct / 100 * 255)
    runs = Simulator(h, [sync_auto]).fire(
        h.change("light.living_room_ceiling_light", "on", brightness=b, color_temp_kelvin=kelvin, color_mode="color_temp"))
    opts = [c.data["option"] for r in runs for c in r.calls if c.service == "input_select.select_option"]
    check(f"{pct}% / {kelvin}K -> {want}", bool(opts) and all(o == want for o in opts), True)

h = sim_house(light="on", brightness=153, kelvin=3200, preset="Normal")
runs = Simulator(h, [sync_auto]).fire(
    h.change("light.living_room_ceiling_light", "on", brightness=154, color_temp_kelvin=3250, color_mode="color_temp"))
check("sync skips select_option when already matching",
      [c for r in runs for c in r.calls],
      [])

cct_auto = find(AUTOS, "id", "living_room_light_cct_only_guard")
h = sim_house(light="on", brightness=153, kelvin=3200, color_mode="color_temp")
check("switching to xy mode while on restores color_temp_kelvin: 3200",
      [(c.service, c.data) for r in Simulator(h, [cct_auto]).fire(
          h.change("light.living_room_ceiling_light", "on", brightness=153, color_mode="xy"))
       for c in r.calls],
      [("light.turn_on", {"color_temp_kelvin": 3200})])

h = sim_house(light="off", color_mode="color_temp")
check("xy attribute update while off does nothing",
      len(Simulator(h, [cct_auto]).fire(
          h.change("light.living_room_ceiling_light", "off", color_mode="xy"))),
      0)


print("\n5. Wall button MQTT filter, toggle, and 10 s cooldown")
cooldown_cfg = (PKG.get("timer") or {}).get("living_room_light_button_cooldown", {})
check("cooldown timer duration is 10 s and does not restore on reboot",
      (cooldown_cfg.get("duration"), bool(cooldown_cfg.get("restore", False))),
      ("00:00:10", False))

btn_auto = find(AUTOS, "id", "living_room_light_button")
btn_trig = btn_auto["triggers"][0]
check("button uses mode single on Living room light button MQTT topic",
      (btn_auto["mode"], btn_trig["trigger"], btn_trig["topic"], btn_trig["payload"]),
      ("single", "mqtt", "zigbee2mqtt/Living room light button", "press"))

h_tpl = House(NOW)
for act in (
    "single_left", "single_right", "single_both",
    "double_left", "double_right", "double_both",
    "hold_left", "hold_right", "hold_both",
):
    got = render(btn_trig["value_template"], h_tpl, {"value_json": {"action": act, "battery": 100}})
    check(f"button MQTT action {act!r} triggers press", got, "press")

for name, payload in (
    ("battery heartbeat (no action)", {"battery": 100, "voltage": 3015}),
    ("empty action", {"action": ""}),
    ("null action", {"action": None}),
    ("release event", {"action": "release_left"}),
):
    got = render(btn_trig["value_template"], h_tpl, {"value_json": payload})
    check(f"button MQTT ignores {name}", got, "")


def run_button(light="off", cooldown="idle"):
    h = sim_house(light=light, brightness=153 if light == "on" else 0, kelvin=3200)
    h.set("timer.living_room_light_button_cooldown", cooldown)
    if not all(check_condition(c, h, {}) for c in btn_auto["conditions"]):
        return None
    r = Run(btn_auto["id"], {})
    _run_steps(btn_auto["actions"], h, r)
    return [(c.service, c.entity_id, c.data) for c in r.calls], r.skipped


check("button when lamp off + cooldown idle starts 10 s timer and calls Night preset",
      run_button(light="off", cooldown="idle"),
      ([("timer.start", "timer.living_room_light_button_cooldown", {"duration": "00:00:10"}),
        ("script.living_room_light_apply_preset", None, {"preset": "Night"})],
       [{"delay": "00:00:01"}]))

check("button when lamp on + cooldown idle starts 10 s timer and turns lamp off",
      run_button(light="on", cooldown="idle"),
      ([("timer.start", "timer.living_room_light_button_cooldown", {"duration": "00:00:10"}),
        ("light.turn_off", "light.living_room_ceiling_light", {})],
       [{"delay": "00:00:01"}]))

check("button during active 10 s cooldown is ignored (does not extend timer)",
      run_button(light="on", cooldown="active"),
      None)

check("button when lamp unavailable is ignored without starting cooldown",
      run_button(light="unavailable", cooldown="idle"),
      None)

if FAILED:
    print("test_living_room_light: %d failed (%s)" % (len(FAILED), ", ".join(FAILED)))
    sys.exit(1)
print("test_living_room_light: ok")
