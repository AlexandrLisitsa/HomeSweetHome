/**
 * Behaviour and service-call tests for the Living Room Ceiling Light modal card:
 *
 *     config/www/living-light-console-card.js
 *
 *     node HomeAssistant/tools/test_living_light_card.js
 *
 * Verifies the 5 presets, Paint-style 2D CCT x Brightness palette clamping and
 * coordinates, quick Kelvin swatches, fine sliders, dynamic 60%/100% thermal
 * boost toggle, and guarantees RGB/XY fields are NEVER emitted to Moes ZLD-RCW.
 *
 * Exit status is 0 when every check passes, 1 otherwise.
 */

"use strict";

const { fire, loadCard, mkHass, S } = require("./fake_dom");

let pass = 0;
const failures = [];

function check(name, cond, detail) {
  if (cond) { pass++; return; }
  failures.push(name + (detail ? " -- " + detail : ""));
}

function eq(name, got, want) {
  const g = JSON.stringify(got);
  const w = JSON.stringify(want);
  check(name, g === w, "got " + g + ", wanted " + w);
}

const CFG = {
  entity: "light.living_room_ceiling_light",
  boost_entity: "input_boolean.living_room_light_boost",
  preset_entity: "input_select.living_room_light_preset",
  preset_script: "living_room_light_apply_preset",
  cap_pct: 60,
};

function makeStates(over) {
  return Object.assign({
    "light.living_room_ceiling_light": S("on", {
      supported_color_modes: ["color_temp", "xy"],
      min_color_temp_kelvin: 2000,
      max_color_temp_kelvin: 6535,
      color_mode: "color_temp",
      brightness: 153,
      color_temp_kelvin: 3200,
    }),
    "input_boolean.living_room_light_boost": S("off"),
    "input_select.living_room_light_preset": S("Normal", {
      options: ["Night", "Relax", "Normal", "Work", "Max", "Custom"],
    }),
  }, over || {});
}

function mount(over) {
  const L = loadCard("living-light-console-card.js");
  const card = new L.Card();
  card.setConfig(CFG);
  const hass = mkHass(makeStates(over));
  card.hass = hass;
  L.flushTimers();
  const root = card.shadowRoot;
  const q = (sel) => root.querySelector(sel);
  return { L, card, root, q, calls: hass.calls };
}

/* --- 1. Telemetry & dynamic cap state ------------------------------------- */
{
  const m = mount();
  eq("status pill shows 60% · 3200 K", m.q(".pill").textContent, "60% · 3200 K");
  eq("subtitle reflects 60% cap", m.q(".sub").textContent, "COB CCT · Soft thermal cap 60%");
  eq("brightness slider max is 60 while boost off", m.q(".sl-pct").max, "60");
  check("Normal preset highlighted active",
    m.q('[data-preset="Normal"]').classList.contains("active"));
  check("2D cap band visible when boost off",
    !m.q(".pad-cap").classList.contains("unlocked") && m.q(".pad-cap-label").textContent === "60% cap");

  m.card.hass = mkHass(makeStates({
    "input_boolean.living_room_light_boost": S("on"),
    "light.living_room_ceiling_light": S("on", {
      supported_color_modes: ["color_temp", "xy"],
      color_mode: "color_temp",
      brightness: 255,
      color_temp_kelvin: 4000,
    }),
    "input_select.living_room_light_preset": S("Max"),
  }));
  eq("boost unlocked status pill", m.q(".pill").textContent, "100% · 4000 K");
  eq("brightness slider max becomes 100 when boost on", m.q(".sl-pct").max, "100");
  check("2D cap band unlocks when boost on", m.q(".pad-cap").classList.contains("unlocked"));
  check("Max preset highlighted active", m.q('[data-preset="Max"]').classList.contains("active"));
}

/* --- 2. 5 Presets & power & boost toggles --------------------------------- */
{
  const m = mount();
  for (const name of ["Night", "Relax", "Normal", "Work", "Max"]) {
    fire(m.q(`[data-preset="${name}"]`), "click");
    eq(`preset ${name} calls apply script`,
      m.calls.slice(-1)[0], ["script", "living_room_light_apply_preset", { preset: name }]);
  }

  fire(m.q(".power-sw"), "click");
  eq("power switch turns light off when on",
    m.calls.slice(-1)[0], ["light", "turn_off", { entity_id: CFG.entity }]);

  fire(m.q(".boost-sw"), "click");
  eq("boost switch turns input_boolean on when off",
    m.calls.slice(-1)[0], ["input_boolean", "turn_on", { entity_id: CFG.boost_entity }]);
}

/* --- 3. Quick Kelvin swatches & fine sliders ------------------------------ */
{
  const m = mount();
  for (const k of [2700, 3500, 4500, 6000]) {
    fire(m.q(`[data-kelvin="${k}"]`), "click");
    eq(`swatch ${k} K sends color_temp_kelvin`,
      m.calls.slice(-1)[0], ["light", "turn_on", { entity_id: CFG.entity, color_temp_kelvin: k }]);
  }

  const mOff = mount({
    "light.living_room_ceiling_light": S("off", { supported_color_modes: ["color_temp", "xy"] }),
  });
  fire(mOff.q('[data-kelvin="4500"]'), "click");
  eq("swatch while off turns on at capped 60% and requested Kelvin",
    mOff.calls.slice(-1)[0], ["light", "turn_on", { entity_id: CFG.entity, color_temp_kelvin: 4500, brightness_pct: 60 }]);

  m.q(".sl-pct").value = "95";
  fire(m.q(".sl-pct"), "change");
  eq("brightness slider clamps to 60 when boost off",
    m.calls.slice(-1)[0], ["light", "turn_on", { entity_id: CFG.entity, brightness_pct: 60 }]);

  m.q(".sl-k").value = "5200";
  fire(m.q(".sl-k"), "change");
  eq("Kelvin slider sends color_temp_kelvin",
    m.calls.slice(-1)[0], ["light", "turn_on", { entity_id: CFG.entity, color_temp_kelvin: 5200 }]);
}

/* --- 4. Paint-style 2D palette drag & cap clamping & no RGB/XY ------------ */
{
  const m = mount();
  const pad = m.q(".pad");
  pad.getBoundingClientRect = () => ({ left: 100, top: 50, width: 300, height: 150 });

  // Top-right corner when boost off -> max Kelvin 6500, brightness clamped to 60%
  fire(pad, "pointerdown", { button: 0, pointerId: 1, clientX: 400, clientY: 50 });
  eq("palette drag previews without immediate service call", m.calls.length, 0);
  fire(pad, "pointermove", { clientX: 400, clientY: 50 });
  fire(pad, "pointerup", { clientX: 400, clientY: 50 });
  eq("palette release sends clamped 60% and 6500 K when boost off",
    m.calls.slice(-1)[0], ["light", "turn_on", { entity_id: CFG.entity, brightness_pct: 60, color_temp_kelvin: 6500 }]);

  // Same top-center with boost ON -> allows 87% at ~4250 K
  const mBoost = mount({ "input_boolean.living_room_light_boost": S("on") });
  const padB = mBoost.q(".pad");
  padB.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 150 });
  // y = 20 / 150 -> ny = 1 - 20/150 = 0.8667 -> round(1 + 0.8667 * 99) = 87%
  // x = 150 / 300 -> nx = 0.5 -> 4250 K
  fire(padB, "pointerdown", { button: 0, pointerId: 2, clientX: 150, clientY: 20 });
  fire(padB, "pointerup", { clientX: 150, clientY: 20 });
  eq("palette allows 87% when boost is on",
    mBoost.calls.slice(-1)[0], ["light", "turn_on", { entity_id: CFG.entity, brightness_pct: 87, color_temp_kelvin: 4250 }]);

  // Strict guard: never emit rgb_color, xy_color, or hs_color
  const allCalls = m.calls.concat(mBoost.calls);
  const badColor = allCalls.some((c) => c[2] && ("rgb_color" in c[2] || "xy_color" in c[2] || "hs_color" in c[2]));
  check("no RGB/XY/HS attributes are ever sent", !badColor, JSON.stringify(allCalls));
}

if (failures.length) {
  console.log(failures.map((f) => "FAIL " + f).join("\n"));
  console.log("test_living_light_card: " + failures.length + " failed, " + pass + " passed");
  process.exit(1);
}
console.log("test_living_light_card: ok — " + pass + " checks");
