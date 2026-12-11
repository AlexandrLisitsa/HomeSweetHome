/**
 * Behaviour and service-call tests for the Air Purifier FloorPlan modal card:
 *
 *     config/www/air-purifier-console-card.js
 *
 *     node HomeAssistant/tools/test_air_purifier_card.js
 *
 * Drives the card on fake_dom.js across every operating scenario and user
 * interaction: AQI dial + RPM ring speed, 4-zone gauge needle placement, mode
 * and manual fan buttons, Favorite level slider & steppers, 4 feature switches,
 * unified OLED screen selector, maintenance drawer, 2-step 4s filter reset,
 * diagnostics refresh, and the jump to /dashboard-climate/purifier.
 *
 * Exit status is 0 when every check passes, 1 otherwise.
 */

"use strict";

const { fire, loadCard, cardSource, mkHass, S } = require("./fake_dom");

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

function makeStates(over) {
  return Object.assign({
    "fan.air_purifier": S("on", {
      preset_modes: ["Auto", "Sleep", "Favorite", "None"],
      preset_mode: "Auto",
      percentage: 33,
    }),
    "sensor.air_purifier_pm25": S("5.0", { unit_of_measurement: "μg/m³" }),
    "sensor.air_purifier_pm1": S("4", { unit_of_measurement: "μg/m³" }),
    "sensor.air_purifier_pm10": S("1", { unit_of_measurement: "μg/m³" }),
    "sensor.air_purifier_air_quality": S("excellent"),
    "sensor.air_purifier_temperature": S("22.7", { unit_of_measurement: "°C" }),
    "sensor.air_purifier_humidity": S("37", { unit_of_measurement: "%" }),
    "sensor.air_purifier_motor_rpm": S("380", { unit_of_measurement: "rpm" }),
    "sensor.air_purifier_filter_life": S("100", { unit_of_measurement: "%" }),
    "sensor.air_purifier_filter_left_time": S("1", { unit_of_measurement: "hours" }),
    "sensor.air_purifier_filter_used_time": S("1", { unit_of_measurement: "hours" }),
    "sensor.air_purifier_fault": S("no faults"),
    "select.air_purifier_favorite_level": S("11", {
      options: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"],
    }),
    "select.air_purifier_screen_brightness": S("Normal", { options: ["Dim", "Normal"] }),
    "switch.air_purifier_uv": S("on"),
    "switch.air_purifier_anion": S("on"),
    "switch.air_purifier_screen": S("on"),
    "switch.air_purifier_buzzer": S("on"),
    "switch.air_purifier_child_lock": S("off"),
    "button.air_purifier_reset_filter": S("unknown"),
    "button.air_purifier_info": S("unknown"),
  }, over || {});
}

function mount(over) {
  const L = loadCard("air-purifier-console-card.js");
  const card = new L.Card();
  card.setConfig({ dashboard: "/dashboard-climate/purifier" });
  const hass = mkHass(makeStates(over));
  card.hass = hass;
  L.flushTimers();
  const root = card.shadowRoot;
  const q = (sel) => root.querySelector(sel);
  return { L, card, root, q, calls: hass.calls };
}

/* --- 1. Scenarios & telemetry -------------------------------------------- */
{
  const m = mount();
  eq("clean auto pill", m.q("#statusPill").textContent, "Auto · Excellent");
  eq("dial pm25 value", m.q("#dialPm25").textContent, "5");
  eq("dial aqi", m.q("#dialAqi").textContent, "Excellent");
  eq("pm1 tile", m.q("#valPm1").textContent, "4 μg/m³");
  eq("pm10 tile", m.q("#valPm10").textContent, "1 μg/m³");
  eq("climate tile", m.q("#valClimate").textContent, "22.7°C · 37%");
  eq("motor rpm tile", m.q("#valRpm").textContent, "380 rpm");
  check("fx ring spinning when on", m.q("#fxRing").classList.contains("on"));
  eq("fx ring spin speed at 380 rpm", m.q("#fxRing").style.getPropertyValue("--spin-s"), "20.9s");
  check("banner hidden in healthy state", m.q("#banner").classList.contains("hidden"));
  const needleClean = parseFloat(m.q("#gaugeNeedle").style.left);
  check("needle sits in Excellent band (<=16%)", needleClean > 0 && needleClean <= 16);
  check("gauge-track uses smooth ramp linear-gradient (no stepped gz blocks)",
    m.q("style").textContent.includes("linear-gradient(90deg,") && !m.q(".gz"));
  const css = m.q("style").textContent;
  check("climate-console charcoal palette tokens used",
    css.includes("#0f1214") && css.includes("#1a1e21") && css.includes("#15191c"));
  check("shared IBM Plex font loader present",
    cardSource("air-purifier-console-card.js").includes("ha-console-ibm-plex-fonts"));
  check("hero uses ambient radial-gradient when on",
    m.q("#purHero").style.background.includes("radial-gradient("));
  eq("link badge shows Local LAN when online", m.q("#linkBadge").textContent, "Local LAN");
  eq("power button shows On when running", m.q("#pwrLabel").textContent, "On");
  eq("feature count shows 3 of 4 on", m.q("#featCount").textContent, "3 of 4 on");
}

{
  const m = mount({ "sensor.air_purifier_pm25": S("12") });
  eq("12 μg/m³ threshold blends mint & green smoothly",
    m.q("ha-card").style.getPropertyValue("--pm-acc"), "#53D5A5");
}

{
  const m = mount({
    "fan.air_purifier": S("on", { preset_mode: "None", percentage: 100 }),
    "sensor.air_purifier_pm25": S("96"),
    "sensor.air_purifier_air_quality": S("poor"),
    "sensor.air_purifier_motor_rpm": S("1480"),
    "sensor.air_purifier_filter_life": S("11"),
    "sensor.air_purifier_fault": S("Filter cover open"),
  });
  eq("poor manual pill", m.q("#statusPill").textContent, "Manual · Poor");
  check("level 3 speed button active", m.q('[data-speed="100"]').classList.contains("active"));
  eq("fast spin ring speed at 1480 rpm", m.q("#fxRing").style.getPropertyValue("--spin-s"), "6.3s");
  const needlePoor = parseFloat(m.q("#gaugeNeedle").style.left);
  check("needle sits in Poor band (>72%)", needlePoor > 72 && needlePoor <= 99);
  check("banner shown on fault + low filter", !m.q("#banner").classList.contains("hidden"));
  check("banner marked bad on fault", m.q("#banner").classList.contains("bad"));
  check("banner mentions fault", m.q("#bannerText").textContent.includes("Filter cover open"));
  check("banner mentions low filter", m.q("#bannerText").textContent.includes("11%"));
  eq("drawer pill warns fault", m.q("#drawerPill").textContent, "11% · Fault");
}

{
  const m = mount({
    "fan.air_purifier": S("off", { preset_mode: "Auto", percentage: 33 }),
    "sensor.air_purifier_motor_rpm": S("0"),
  });
  eq("off pill", m.q("#statusPill").textContent, "Standby · Off");
  check("hero switches to linear-gradient when off",
    m.q("#purHero").style.background.includes("linear-gradient("));
  eq("power button shows Off in standby", m.q("#pwrLabel").textContent, "Off");
  eq("link badge stays Local LAN in standby", m.q("#linkBadge").textContent, "Local LAN");
  check("fx ring stopped when off", !m.q("#fxRing").classList.contains("on"));
  eq("card marks off", m.q("ha-card").getAttribute("data-off"), "1");
}

{
  const m = mount({ "fan.air_purifier": S("unavailable") });
  eq("offline pill", m.q("#statusPill").textContent, "Offline");
  eq("link badge shows Offline when unavailable", m.q("#linkBadge").textContent, "Offline");
  eq("power button shows Offline when unavailable", m.q("#pwrLabel").textContent, "Offline");
  check("hero switches to linear-gradient when offline",
    m.q("#purHero").style.background.includes("linear-gradient("));
  eq("feature count notes offline unit", m.q("#featCount").textContent, "unit offline — nothing to report");
  eq("card marks dead", m.q("ha-card").getAttribute("data-dead"), "1");
  check("offline banner shown", !m.q("#banner").classList.contains("hidden"));
}

/* --- 2. Service calls: power, mode, speed, favorite, switches, screen ---- */
{
  const m = mount();
  fire(m.q("#btnPower"), "click");
  eq("power toggle turns fan off", m.calls[0], ["fan", "turn_off", { entity_id: "fan.air_purifier" }]);

  fire(m.q('[data-mode="Sleep"]'), "click");
  eq("sleep mode button", m.calls[1], ["fan", "set_preset_mode", { entity_id: "fan.air_purifier", preset_mode: "Sleep" }]);

  fire(m.q('[data-speed="67"]'), "click");
  eq("manual level 2 speed", m.calls[2], ["fan", "set_percentage", { entity_id: "fan.air_purifier", percentage: 67 }]);

  // Stepping Favorite while in Auto sends option AND switches preset to Favorite
  const before = m.calls.length;
  fire(m.q("#favMinus"), "click");
  eq("favorite minus sets option 10", m.calls[before],
    ["select", "select_option", { entity_id: "select.air_purifier_favorite_level", option: "10" }]);
  eq("favorite minus switches mode to Favorite", m.calls[before + 1],
    ["fan", "set_preset_mode", { entity_id: "fan.air_purifier", preset_mode: "Favorite" }]);

  // Slider input only updates preview text; change commits service calls
  const n0 = m.calls.length;
  m.q("#favSlider").value = "4";
  fire(m.q("#favSlider"), "input");
  eq("slider input does not spam calls", m.calls.length, n0);
  check("slider input previews level 4", m.q("#favMeta").textContent.includes("Level 4 / 11"));
  fire(m.q("#favSlider"), "change");
  eq("slider change sets level 4", m.calls[n0],
    ["select", "select_option", { entity_id: "select.air_purifier_favorite_level", option: "4" }]);

  // Feature toggles
  const n1 = m.calls.length;
  fire(m.q('[data-feat="uv"]'), "click");
  eq("uv switch toggle", m.calls[n1], ["switch", "toggle", { entity_id: "switch.air_purifier_uv" }]);
  fire(m.q('[data-feat="child_lock"]'), "click");
  eq("child lock toggle", m.calls[n1 + 1], ["switch", "toggle", { entity_id: "switch.air_purifier_child_lock" }]);

  // OLED screen selector
  const n2 = m.calls.length;
  fire(m.q('[data-screen="Off"]'), "click");
  eq("screen Off turns switch off", m.calls[n2], ["switch", "turn_off", { entity_id: "switch.air_purifier_screen" }]);
}

{
  // Turning OLED Dim when switch is off first turns switch on, then selects brightness
  const m = mount({
    "switch.air_purifier_screen": S("off"),
    "select.air_purifier_screen_brightness": S("Normal", { options: ["Dim", "Normal"] }),
  });
  check("screen Off segment lit when switch off", m.q('[data-screen="Off"]').classList.contains("active"));
  fire(m.q('[data-screen="Dim"]'), "click");
  eq("screen Dim turns screen on first", m.calls[0], ["switch", "turn_on", { entity_id: "switch.air_purifier_screen" }]);
  eq("screen Dim sets brightness select", m.calls[1],
    ["select", "select_option", { entity_id: "select.air_purifier_screen_brightness", option: "Dim" }]);
}

/* --- 3. Drawer, 2-step reset filter, diagnostics & history navigation ---- */
{
  const m = mount({
    "sensor.air_purifier_filter_life": S("48"),
    "sensor.air_purifier_filter_used_time": S("1240"),
    "sensor.air_purifier_filter_left_time": S("1100"),
  });
  check("drawer starts collapsed", m.q("#drawerBody").classList.contains("hidden"));
  fire(m.q("#drawerToggle"), "click");
  check("drawer opens on tap", !m.q("#drawerBody").classList.contains("hidden"));
  eq("used hours", m.q("#valUsed").textContent, "1240 h");
  eq("left hours", m.q("#valLeft").textContent, "1100 h");
  eq("fault clean", m.q("#valFault").textContent, "No faults");

  // Refresh button
  fire(m.q("#btnRefresh"), "click");
  eq("refresh button presses info entity", m.calls[0], ["button", "press", { entity_id: "button.air_purifier_info" }]);

  // 2-step reset filter button
  const nBefore = m.calls.length;
  fire(m.q("#btnReset"), "click");
  eq("first tap arms reset without pressing button", m.calls.length, nBefore);
  check("first tap marks button confirm", m.q("#btnReset").classList.contains("confirm"));
  eq("confirm prompt label", m.q("#btnReset").textContent, "Confirm reset filter?");

  fire(m.q("#btnReset"), "click");
  eq("second tap presses reset_filter", m.calls[nBefore],
    ["button", "press", { entity_id: "button.air_purifier_reset_filter" }]);
  check("confirm cleared after press", !m.q("#btnReset").classList.contains("confirm"));

  // Dispatches close-panel when jumping to full history tab
  let closed = 0;
  m.card.addEventListener("close-panel", () => { closed++; });
  fire(m.q("#btnHistory"), "click");
  eq("history jump dispatches close-panel", closed, 1);

  m.card.disconnectedCallback();
}

/* --- 4. More-info clicks on telemetry ----------------------------------- */
{
  const m = mount();
  const opened = [];
  m.card.addEventListener("hass-more-info", (e) => opened.push(e.detail.entityId));
  fire(m.q(".title-wrap"), "click");
  fire(m.q("#dialCard"), "click");
  fire(m.q("#tileClimate"), "click");
  eq("more-info entities", opened, [
    "fan.air_purifier",
    "sensor.air_purifier_pm25",
    "sensor.air_purifier_temperature",
  ]);
}

if (failures.length) {
  console.log(failures.map((f) => "FAIL " + f).join("\n"));
  console.log("test_air_purifier_card: " + failures.length + " failed, " + pass + " passed");
  process.exit(1);
}
console.log("test_air_purifier_card: ok — " + pass + " checks");
