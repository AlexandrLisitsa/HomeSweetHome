/**
 * Offline unit tests for HomeAssistant/config/www/meter-reading-popup.js.
 *
 *     node HomeAssistant/tools/test_meter_popup.js
 */
"use strict";

const { loadCard, mkHass, S, fire } = require("./fake_dom");

const failed = [];
function check(label, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed.push(label);
  console.log("  " + (ok ? "ok  " : "FAIL") + " " + label.padEnd(56) + " " + JSON.stringify(got) + (ok ? "" : "  want " + JSON.stringify(want)));
}

function makeEnv(searchStr) {
  const replaced = [];
  const win = {
    customCards: [],
    setInterval: () => 0,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    addEventListener: () => {},
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    location: { search: searchStr || "", pathname: "/dashboard-home", hash: "" },
    history: { replaceState: (_s, _t, url) => replaced.push(url) },
  };
  const loaded = loadCard("meter-reading-popup.js", {
    __METER_POPUP_TEST__: true,
    window: win,
    URLSearchParams: URLSearchParams,
  });
  return { loaded, replaced };
}

function baseStates(overrides) {
  return Object.assign({
    "sensor.electricity_meter_register_day": S("38567.8"),
    "sensor.electricity_meter_register_night": S("6912.4"),
    "sensor.gas_meter_reading": S("2290.47"),
    "sensor.cold_water_meter_reading": S("2865.25"),
    "input_number.water_meter_cold_manual_reading": S("2865.25"),
    "input_number.water_meter_cold_camera_reading": S("0.0"),
    "timer.meter_popup_snooze": S("idle"),
    "script.electricity_submit_send": S("off"),
    "script.gas_submit_send": S("off"),
    "script.water_submit_send": S("off"),
    "sensor.meter_readings_status": S("2", {
      pending_count: 2,
      pending: ["electricity", "gas"],
      electricity: {
        period: "2026-11",
        window_open: true,
        window_label: "Last 2 days – 3rd",
        days_left: 2,
        urgent: false,
        already_submitted: false,
        prev: { day: 38108, night: 6384, date: "31.10.2026" },
        last_error: null,
        last_reply: null,
        max_above: 300,
      },
      gas: {
        period: "2026-11",
        window_open: true,
        window_label: "1st – 5th",
        days_left: 4,
        urgent: false,
        already_submitted: false,
        prev: { value: 2262 },
        photo: { image: "/local/gas_meter/test.jpg", taken_at: "2026-12-01 20-57", value_raw: 2290.47, value_floor: 2290, stale: false, error: null },
        last_error: null,
        last_reply: null,
        max_above: 50,
      },
      water: {
        period: "2026-12",
        window_open: false,
        window_label: "25th – 28th",
        days_left: null,
        urgent: false,
        already_submitted: false,
        prev: { value: 2861, date: "28.11.2026" },
        photo: null,
        last_error: null,
        last_reply: null,
        max_above: 100,
      },
    }),
  }, overrides || {});
}

function mountPopup(hass, searchStr) {
  const { loaded, replaced } = makeEnv(searchStr);
  const el = new loaded.Card();
  el.connectedCallback();
  el.hass = hass;
  return { el, replaced };
}

console.log("1. Admin gate and idle visibility");
{
  const hNonAdmin = mkHass(baseStates());
  hNonAdmin.user = { is_admin: false };
  const { el } = mountPopup(hNonAdmin);
  check("non-admin: backdrop hidden", el.shadowRoot.querySelector("#mr-backdrop").hasAttribute("hidden"), true);
  check("non-admin: pill hidden", el.shadowRoot.querySelector("#mr-pill").hasAttribute("hidden"), true);

  const hNone = mkHass(baseStates({
    "sensor.meter_readings_status": S("0", { pending_count: 0, pending: [], electricity: {}, gas: {}, water: {} }),
  }));
  hNone.user = { is_admin: true };
  const p2 = mountPopup(hNone);
  check("no pending: backdrop hidden", p2.el.shadowRoot.querySelector("#mr-backdrop").hasAttribute("hidden"), true);
}

console.log("2. Electricity + Gas tabs, English UI, Submit and Next transition");
{
  const st = baseStates();
  const hass = mkHass(st);
  hass.user = { is_admin: true };
  const { el } = mountPopup(hass);
  const root = el.shadowRoot;
  const bd = root.querySelector("#mr-backdrop");
  check("admin + pending: backdrop open", bd.hasAttribute("hidden"), false);
  const txt = root.textContent;
  check("no Cyrillic in UI text", /[\u0400-\u04FF]/.test(txt), false);
  check("renders both Electricity and Gas tabs", root.querySelectorAll(".tab").length, 2);
  check("shows floored day & night kWh", txt.includes("38 567") && txt.includes("6 912"), true);
  check("shows deltas +459 and +528", txt.includes("+459") && txt.includes("+528"), true);

  const subBtn = root.querySelector('[data-act="submit-elec"]');
  fire(subBtn, "click");
  check("calls script.electricity_submit_send", hass.calls[0], [
    "script", "turn_on", { entity_id: "script.electricity_submit_send", variables: { day: 38567, night: 6912 } },
  ]);
  check("shows sending progress state", root.textContent.includes("Sending to YASNO"), true);

  // HA confirms submission
  st["sensor.meter_readings_status"].attributes.pending = ["gas"];
  st["sensor.meter_readings_status"].attributes.pending_count = 1;
  st["sensor.meter_readings_status"].attributes.electricity.already_submitted = true;
  st["sensor.meter_readings_status"].attributes.electricity.submitted = { day: 38567, night: 6912 };
  st["sensor.meter_readings_status"].attributes.electricity.last_reply = "Accepted";
  el.hass = Object.assign({}, hass, { states: st });
  check("shows Accepted box", root.textContent.includes("Accepted"), true);

  const nextBtn = root.querySelector('[data-act="next-tab"]');
  check("offers Next: Gas", !!nextBtn && nextBtn.getAttribute("data-arg") === "gas", true);
  fire(nextBtn, "click");
  const img = root.querySelector("img");
  check("Gas tab renders MeterCam image", img ? img.getAttribute("src") : null, "/local/gas_meter/test.jpg");
}

console.log("3. Edit mode validation (Electricity)");
{
  const hass = mkHass(baseStates());
  hass.user = { is_admin: true };
  const { el } = mountPopup(hass);
  const root = el.shadowRoot;
  fire(root.querySelector('[data-act="open-edit"]'), "click");
  const dayIn = root.querySelector("#mr-edit-day");
  const nightIn = root.querySelector("#mr-edit-night");
  const btn = root.querySelector("#mr-edit-submit");
  check("prefilled valid -> button enabled", btn.hasAttribute("disabled"), false);

  dayIn.value = "38000"; // below prev 38108
  fire(dayIn, "input");
  check("below prev -> button disabled", btn.hasAttribute("disabled"), true);

  dayIn.value = "38580";
  nightIn.value = "6920";
  fire(dayIn, "input");
  check("valid edit -> button enabled", btn.hasAttribute("disabled"), false);
  fire(btn, "click");
  check("submit-elec-edit sends edited values", hass.calls[0], [
    "script", "turn_on", { entity_id: "script.electricity_submit_send", variables: { day: 38580, night: 6920 } },
  ]);
}

console.log("4. Water manual mode vs camera mode");
{
  const st = baseStates();
  st["sensor.meter_readings_status"].attributes.pending = ["water"];
  st["sensor.meter_readings_status"].attributes.pending_count = 1;
  st["sensor.meter_readings_status"].attributes.water.window_open = true;
  const hass = mkHass(st);
  hass.user = { is_admin: true };
  const { el } = mountPopup(hass);
  const root = el.shadowRoot;
  const wIn = root.querySelector("#mr-water-input");
  const wBtn = root.querySelector("#mr-water-submit");
  check("manual mode renders water input", !!wIn, true);

  wIn.value = "2850"; // below prev 2861
  fire(wIn, "input");
  check("water below prev -> disabled", wBtn.hasAttribute("disabled"), true);

  wIn.value = "2999"; // > +100 cap (2861 + 100 = 2961)
  fire(wIn, "input");
  check("water above cap -> disabled", wBtn.hasAttribute("disabled"), true);

  wIn.value = "2875.42";
  fire(wIn, "input");
  check("water valid decimal -> enabled", wBtn.hasAttribute("disabled"), false);
  check("hint mentions floored whole m3", root.querySelector("#mr-water-hint").textContent.includes("Will file 2875 m³"), true);
  fire(wBtn, "click");
  check("water manual calls water_submit_send with save_manual=true", hass.calls[0], [
    "script", "turn_on", { entity_id: "script.water_submit_send", variables: { value: 2875.42, save_manual: true } },
  ]);

  // Camera mode when WaterMeter frame arrives
  st["input_number.water_meter_cold_camera_reading"] = S("2880.15");
  st["sensor.cold_water_meter_reading"] = S("2880.15");
  st["sensor.meter_readings_status"].attributes.water.photo = {
    image: "/local/water_meter/w1.jpg", taken_at: "2026-12-26 10-15", value_raw: 2880.15, value_floor: 2880, stale: false, error: null,
  };
  const hCam = mkHass(st);
  hCam.user = { is_admin: true };
  const pCam = mountPopup(hCam);
  const camRoot = pCam.el.shadowRoot;
  check("camera mode shows water image", camRoot.querySelector("img").getAttribute("src"), "/local/water_meter/w1.jpg");
  fire(camRoot.querySelector('[data-act="submit-water"]'), "click");
  check("camera mode submits floored whole m3 with save_manual=false", hCam.calls[0], [
    "script", "turn_on", { entity_id: "script.water_submit_send", variables: { value: 2880, save_manual: false } },
  ]);
}

console.log("5. Snooze, corner pill, and ?meter_popup= deep link");
{
  const hass = mkHass(baseStates());
  hass.user = { is_admin: true };
  const { el } = mountPopup(hass);
  const root = el.shadowRoot;
  fire(root.querySelector('[data-act="snooze"][data-arg="tomorrow"]'), "click");
  check("snooze calls meter_popup_snooze", hass.calls[0], [
    "script", "turn_on", { entity_id: "script.meter_popup_snooze", variables: { mode: "tomorrow" } },
  ]);
  check("backdrop hidden when snoozed", root.querySelector("#mr-backdrop").hasAttribute("hidden"), true);
  check("corner pill visible when snoozed", root.querySelector("#mr-pill").hasAttribute("hidden"), false);

  fire(root.querySelector("#mr-pill"), "click");
  check("clicking pill reopens modal", root.querySelector("#mr-backdrop").hasAttribute("hidden"), false);

  // Deep link overrides active timer snooze
  const st2 = baseStates({ "timer.meter_popup_snooze": S("active") });
  const hass2 = mkHass(st2);
  hass2.user = { is_admin: true };
  const dl = mountPopup(hass2, "?meter_popup=gas&foo=1");
  check("deep link overrides snooze", dl.el.shadowRoot.querySelector("#mr-backdrop").hasAttribute("hidden"), false);
  check("deep link selects Gas tab",
    dl.el.shadowRoot.querySelector('.tab.active').getAttribute("data-arg"), "gas");
  check("deep link cleans URL", dl.replaced[0], "/dashboard-home?foo=1");

  // Deep link opens submitted or out-of-window meter on demand
  const st3 = baseStates({
    "sensor.meter_readings_status": S("0", {
      pending_count: 0,
      pending: [],
      electricity: {
        period: "2026-11",
        window_open: true,
        window_label: "Last 2 days – 3rd",
        already_submitted: true,
        submitted: { day: 38567, night: 6912 },
        last_reply: "Accepted by YASNO",
      },
      gas: { window_open: false, already_submitted: false },
      water: { window_open: false, already_submitted: false, prev: { value: 2861, date: "28.11.2026" } },
    }),
  });
  const h3 = mkHass(st3);
  h3.user = { is_admin: true };
  const dlDone = mountPopup(h3, "?meter_popup=electricity");
  const dlRoot = dlDone.el.shadowRoot;
  check("deep link submitted: backdrop open", dlRoot.querySelector("#mr-backdrop").hasAttribute("hidden"), false);
  check("deep link submitted: shows Submitted badge", dlRoot.textContent.includes("Submitted ✓"), true);
  fire(dlRoot.querySelector('[data-act="done-close"]'), "click");
  check("deep link Done closes modal cleanly", dlRoot.querySelector("#mr-backdrop").hasAttribute("hidden"), true);
}

console.log("6. No-flicker modal stability across hass updates and input focus");
{
  const st = baseStates({ "timer.meter_popup_snooze": S("active") });
  st["sensor.meter_readings_status"].attributes.pending = ["water"];
  st["sensor.meter_readings_status"].attributes.pending_count = 1;
  st["sensor.meter_readings_status"].attributes.water.window_open = true;
  const hass = mkHass(st);
  hass.user = { is_admin: true };
  const { el } = mountPopup(hass);
  const root = el.shadowRoot;
  const dlg = root.querySelector("#mr-backdrop");
  let showCalls = 0;
  let closeCalls = 0;
  dlg.open = false;
  dlg.showModal = () => { showCalls++; dlg.open = true; };
  dlg.close = () => { closeCalls++; dlg.open = false; };

  check("starts snoozed with Water due pill", root.querySelector("#mr-pill").textContent.includes("Water due"), true);
  fire(root.querySelector("#mr-pill"), "click");
  check("reopen opens dialog once with same node", [
    dlg.hasAttribute("hidden"), dlg.open, showCalls, closeCalls, root.querySelector("#mr-backdrop") === dlg,
  ], [false, true, 1, 0, true]);

  st["timer.meter_popup_snooze"] = S("idle");
  el.hass = Object.assign({}, hass, { states: st });
  check("timer idle keeps same open dialog", [
    root.querySelector("#mr-backdrop") === dlg, dlg.open, showCalls, closeCalls,
  ], [true, true, 1, 0]);

  const wIn = root.querySelector("#mr-water-input");
  for (let i = 0; i < 10; i++) {
    st["sensor.fridge_plug_power"] = S(String(50 + i));
    el.hass = Object.assign({}, hass, { states: st });
  }
  check("10 unrelated hass updates keep dialog & input stable", [
    root.querySelector("#mr-backdrop") === dlg,
    root.querySelector("#mr-water-input") === wIn,
    showCalls,
    closeCalls,
  ], [true, true, 1, 0]);

  root.activeElement = wIn;
  wIn.value = "2875.4";
  fire(wIn, "input");
  st["sensor.cold_water_meter_reading"] = S("2866.0");
  el.hass = Object.assign({}, hass, { states: st });
  check("focused water input survives relevant hass update", [
    dlg.open,
    dlg.hasAttribute("hidden"),
    closeCalls,
    showCalls,
    root.querySelector("#mr-water-input") === wIn,
    wIn.value,
  ], [true, false, 0, 1, true, "2875.4"]);

  fire(root.querySelector("#mr-water-submit"), "click");
  check("submitting while focused transitions without reopen", [
    root.textContent.includes("Sending to Dniprovodokanal"),
    root.querySelector("#mr-backdrop") === dlg,
    dlg.open,
    showCalls,
    closeCalls,
  ], [true, true, true, 1, 0]);

  st["sensor.meter_readings_status"].attributes.pending = [];
  st["sensor.meter_readings_status"].attributes.pending_count = 0;
  st["sensor.meter_readings_status"].attributes.water.already_submitted = true;
  st["sensor.meter_readings_status"].attributes.water.submitted = { value: 2875 };
  st["sensor.meter_readings_status"].attributes.water.last_reply = "Accepted";
  el.hass = Object.assign({}, hass, { states: st });
  check("confirmation renders Accepted in same open dialog", [
    root.textContent.includes("Accepted"),
    root.querySelector("#mr-backdrop") === dlg,
    dlg.open,
    showCalls,
    closeCalls,
  ], [true, true, true, 1, 0]);

  // Snooze closes dialog once and toast persists across subsequent hass updates
  const stToast = baseStates();
  stToast["sensor.meter_readings_status"].attributes.pending = ["water"];
  stToast["sensor.meter_readings_status"].attributes.pending_count = 1;
  stToast["sensor.meter_readings_status"].attributes.water.window_open = true;
  const hToast = mkHass(stToast);
  hToast.user = { is_admin: true };
  const pToast = mountPopup(hToast);
  const tRoot = pToast.el.shadowRoot;
  const tDlg = tRoot.querySelector("#mr-backdrop");
  let tCloseCalls = 0;
  tDlg.open = true;
  tDlg.showModal = () => { tDlg.open = true; };
  tDlg.close = () => { tCloseCalls++; tDlg.open = false; };

  fire(tRoot.querySelector('[data-act="snooze"][data-arg="2h"]'), "click");
  const toast = tRoot.querySelector("#mr-toast");
  check("snooze closes dialog once and shows toast", [
    tCloseCalls, tDlg.open, toast.hidden, toast.textContent,
  ], [1, false, false, "Snoozed for 2 hours"]);

  stToast["sensor.fridge_plug_power"] = S("99");
  pToast.el.hass = Object.assign({}, hToast, { states: stToast });
  stToast["timer.meter_popup_snooze"] = S("active");
  pToast.el.hass = Object.assign({}, hToast, { states: stToast });
  check("toast stays visible across hass updates", [
    tRoot.querySelector("#mr-toast") === toast, toast.hidden, toast.textContent,
  ], [true, false, "Snoozed for 2 hours"]);
}

console.log("\n" + (failed.length ? "FAILED: " + failed.join(", ") : "all checks passed"));
process.exit(failed.length ? 1 : 0);
