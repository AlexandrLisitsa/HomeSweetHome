/**
 * Render and logic tests for the three power cards on the Power station and
 * Shutdowns dashboards:
 *
 *     config/www/powmr-inverter-console-card.js   (Inverter tab)
 *     config/www/jkbms-battery-console-card.js    (Battery tab)
 *     config/www/load-shedding-card.js            (Load shedding tab)
 *
 *     node HomeAssistant/tools/test_power_cards.js
 *
 * WHY A DOM AND NOT ONLY THE PURE METHODS
 *
 * test_climate_chart.js and test_console_history.js call pure methods on a
 * bare prototype, which is right for chart maths. These cards go wrong
 * somewhere else: in which class lands on which chip, which sub-label a plan
 * state prints, which service a tap calls, and what a card full of
 * `unavailable` draws. That lives in _build/_patch and the click handlers, so
 * this file drives a small DOM (fake_dom.js) -- an HTML parser good enough for the cards'
 * own templates, classList, style, dataset, querySelector, and event bubbling
 * through a shadow root -- and drives the real setConfig / `set hass` /
 * click / change paths. The card files are loaded as-is, no build step, and
 * nothing here talks to Home Assistant: `hass` is a fake that records calls.
 *
 * KNOWN-BUG checks assert the intended behaviour of something the card gets
 * wrong today. They are printed but do not fail the run; when one starts
 * passing, the card was fixed and the check can move into the main groups.
 *
 * Exit status is 0 when every regular case passes, 1 otherwise.
 */

"use strict";

const fs = require("fs");
const path = require("path");
const {
  WWW, Element, fire, loadCard, mkHass, S, withIds, flush, hm, localIso,
} = require("./fake_dom");

/* ========================================================================== */
/* Runner                                                                     */
/* ========================================================================== */

let pass = 0;
const failures = [];
const known = [];
let group = "";

function check(name, cond, detail) {
  if (cond) { pass++; return; }
  failures.push(group + name + (detail ? " -- " + detail : ""));
}

function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  check(name, g === w, "got " + g + ", wanted " + w);
}

function throws(name, fn, re) {
  try {
    fn();
  } catch (e) {
    check(name, !re || re.test(e.message), "threw " + JSON.stringify(e.message));
    return;
  }
  check(name, false, "did not throw");
}

function noThrow(name, fn) {
  try { fn(); check(name, true); } catch (e) { check(name, false, "threw " + (e && e.stack)); }
}

/*
 * A card's promise that rejects with nobody listening is a console error in
 * the browser and would kill this process, so collect them. A test that
 * expects one takes it with takeUnhandled(); any left at the end fail the run.
 */
let unhandled = [];
process.on("unhandledRejection", (e) => { unhandled.push(e); });
function takeUnhandled() { const u = unhandled; unhandled = []; return u; }

/** Intended behaviour the card does not have yet. Printed, never fatal. */
function knownBug(name, cond, detail, where) {
  known.push({ name: name, fixed: !!cond, detail: detail, where: where });
}

const OK_C = "#589569", WARN_C = "#AE8446", BAD_C = "#BB635B";

/* ========================================================================== */
/* 1. powmr-inverter-console-card.js                                          */
/* ========================================================================== */

async function inverterSuite() {
  const L = loadCard("powmr-inverter-console-card.js");
  const Card = L.Card;

  const E = {
    gv: "sensor.powmr_inverter_grid_voltage",
    gf: "sensor.powmr_inverter_grid_frequency",
    gp: "sensor.powmr_inverter_grid_real_power_calculated",
    down: "binary_sensor.grid_down",
    safe: "binary_sensor.powmr_inverter_grid_condition_safe",
    rng: "binary_sensor.powmr_inverter_grid_voltage_in_range",
    acv: "sensor.powmr_inverter_ac_output_voltage",
    lw: "sensor.powmr_inverter_ac_output_power",
    lp: "sensor.powmr_inverter_load_percentage",
    up: "sensor.powmr_inverter_total_uptime",
    bw: "sensor.jkbms_gateway_bms_power",
    soc: "sensor.jkbms_gateway_bms_state_of_charge",
    bv: "sensor.powmr_inverter_battery_voltage_inverter",
    cc: "sensor.powmr_inverter_battery_charge_current",
    dc: "sensor.powmr_inverter_battery_discharge_current",
    td: "sensor.electricity_meter_tariff_day",
    tn: "sensor.electricity_meter_tariff_night",
    np: "input_number.grid_night_price",
    tot: "sensor.electricity_meter_energy",
    mw: "sensor.electricity_meter_power",
    maxc: "select.powmr_inverter_max_ac_charge_current",
    prio: "select.powmr_inverter_power_priority",
    mode: "select.powmr_inverter_inverter_ac_input_mode",
    tariff: "select.electricity_meter_tariff",
    pplan: "sensor.outage_pre_charge_plan",
    ad: "input_boolean.adaptive_night_charge",
    aplan: "sensor.adaptive_charge_plan",
    auto: "switch.powmr_inverter_auto_tariff_mode",
    prot: "switch.powmr_inverter_auto_grid_protection",
    acc: "switch.powmr_inverter_ac_charging_enabled",
    night: "switch.powmr_inverter_night_charging_only",
    pre: "switch.powmr_inverter_outage_pre_charge",
  };

  /** A healthy house: grid up, pack idle at 80 %, everything reporting. */
  function base() {
    return {
      [E.gv]: S("230.0"), [E.gf]: S("50.00"), [E.gp]: S("300"),
      [E.down]: S("off"), [E.safe]: S("off"), [E.rng]: S("on"),
      [E.acv]: S("230.0"), [E.lw]: S("500"), [E.lp]: S("21"), [E.up]: S("3.5"),
      [E.bw]: S("0"), [E.soc]: S("80"), [E.bv]: S("26.8"), [E.cc]: S("0"), [E.dc]: S("0"),
      [E.td]: S("123.456"), [E.tn]: S("78.9"), [E.tot]: S("202.3457"),
      [E.maxc]: S("30", { options: ["2", "10", "20", "30", "40", "50", "60"] }),
      [E.prio]: S("Utility first", { options: ["Utility first", "Solar first", "SBU"] }),
      [E.mode]: S("UPS", { options: ["APL", "UPS"] }),
      [E.tariff]: S("day", { options: ["day", "night"] }),
      [E.pplan]: S("idle", { reason: "" }),
      [E.ad]: S("off"), [E.aplan]: S("off", { reason: "switched off" }),
      [E.auto]: S("on", { friendly_name: "Auto tariff mode" }),
      [E.prot]: S("on", { friendly_name: "Auto grid protection" }),
      [E.acc]: S("on", { friendly_name: "AC charging" }),
      [E.night]: S("off", { friendly_name: "Night charging only" }),
      [E.pre]: S("off", { friendly_name: "Outage pre-charge" }),
    };
  }

  function mk(states, config, hassOpts) {
    const c = new Card();
    c.setConfig(config || {});
    const h = mkHass(states, hassOpts);
    c.hass = h;
    return { c: c, h: h, el: c._el, set: (st) => { h.states = st; c.hass = Object.assign({}, h, { states: st }); } };
  }

  /** A tooltip's first line: name, state and the plan's reason; the help follows. */
  const head = (t) => String(t).split("\n")[0];

  /** Re-render with a modified copy of the states. */
  function rerender(r, mutate) {
    const st = Object.assign({}, r.h.states);
    mutate(st);
    r.h.states = st;
    const h2 = Object.assign(Object.create(Object.getPrototypeOf(r.h)), r.h, { states: st });
    r.c.hass = h2;
    return h2;
  }

  /* --- config ------------------------------------------------------------- */
  group = "inverter/config: ";
  {
    const c = new Card();
    eq("card size before config", c.getCardSize(), 29);
    c.setConfig({});
    eq("card size, all blocks", c.getCardSize(), 29);
    c.setConfig({ blocks: ["header"] });
    eq("card size, header only", c.getCardSize(), 3);
    c.setConfig({ blocks: ["controls"] });
    eq("card size, controls only is 0", c.getCardSize(), 0);
    eq("stub config", Card.getStubConfig(), {});
    eq("grid options", c.getGridOptions(), { columns: "full", rows: "auto", min_columns: 6 });
    noThrow("null config is the defaults", () => c.setConfig(null));
    throws("empty blocks", () => c.setConfig({ blocks: [] }), /non-empty list/);
    throws("blocks not a list", () => c.setConfig({ blocks: "header" }), /non-empty list/);
    throws("unknown block", () => c.setConfig({ blocks: ["header", "pv"] }), /unknown block\(s\) pv/);
    throws("max_grid_w 0", () => c.setConfig({ max_grid_w: 0 }), /max_grid_w must be a positive/);
    throws("max_load_w negative", () => c.setConfig({ max_load_w: -5 }), /max_load_w/);
    throws("max_batt_w not a number", () => c.setConfig({ max_batt_w: "abc" }), /max_batt_w/);
    throws("max_batt_w null", () => c.setConfig({ max_batt_w: null }), /max_batt_w/);
    c.setConfig({ max_grid_w: "1200" });
    eq("numeric string ceiling is coerced", c._config.max_grid_w, 1200);
    throws("entity typo without a dot", () => c.setConfig({ grid_voltage: "gridvoltage" }), /grid_voltage must be an entity id/);
    throws("entity starting with a dot", () => c.setConfig({ grid_safe: ".x" }), /grid_safe/);
    throws("chip entity not a string", () => c.setConfig({ chip_auto: 42 }), /chip_auto must be an entity id/);
    throws("adaptive entity empty", () => c.setConfig({ adaptive_charge: "" }), /adaptive_charge/);
    noThrow("non-entity strings are free text", () => c.setConfig({ title: "x", device_label: "" }));
  }

  /* --- pure derivations ---------------------------------------------------- */
  group = "inverter/bands: ";
  {
    const c = new Card();
    c.setConfig({});
    const vl = [[null, "NO DATA"], [199.9, "UNDERVOLTAGE"], [200, "LOW"], [220, "LOW"], [220.1, "NOMINAL"],
      [239.9, "NOMINAL"], [240, "HIGH"], [250, "HIGH"], [250.1, "OVERVOLTAGE"], [0, "UNDERVOLTAGE"]];
    vl.forEach(([v, w]) => eq("_vLabel(" + v + ")", c._vLabel(v), w));
    // Colours fade across each edge (card-ramp.js): solid inside a band, half
    // of each on the edge. The words above still snap on the edge.
    const RA = "#B57451", AG = "#838D58"; // red/amber and amber/green, half-half
    const vc = [[null, "#5C616B"], [190, BAD_C], [195, BAD_C], [200, RA], [205, WARN_C], [210, WARN_C],
      [220, AG], [230, OK_C], [235, OK_C], [240, AG], [245, WARN_C], [250, RA], [255, BAD_C], [300, BAD_C]];
    vc.forEach(([v, w]) => eq("_vColor(" + v + ")", c._vColor(v), w));
    const ll = [[null, "NO DATA"], [0, "NORMAL"], [60, "NORMAL"], [60.1, "ELEVATED"], [85, "ELEVATED"],
      [85.1, "HEAVY"], [100, "HEAVY"], [100.1, "OVERLOAD"]];
    ll.forEach(([v, w]) => eq("_loadLabel(" + v + ")", c._loadLabel(v), w));
    const lc = [[null, "#5C616B"], [0, OK_C], [50, OK_C], [60, AG], [70, WARN_C], [75, WARN_C], [85, RA],
      [95, BAD_C], [140, BAD_C]];
    lc.forEach(([v, w]) => eq("_loadColor(" + v + ")", c._loadColor(v), w));
    const sl = [[null, "NO DATA"], [0, "CRITICAL"], [19.9, "CRITICAL"], [20, "MODERATE"], [69.9, "MODERATE"],
      [70, "HEALTHY"], [94.9, "HEALTHY"], [95, "FULL"], [100, "FULL"], [-3, "CRITICAL"]];
    sl.forEach(([v, w]) => eq("_socLabel(" + v + ")", c._socLabel(v), w));
    const sc = [[null, "#5C616B"], [-5, BAD_C], [10, BAD_C], [20, RA], [30, WARN_C], [45, WARN_C],
      [60, WARN_C], [70, AG], [80, OK_C], [120, OK_C]];
    sc.forEach(([v, w]) => eq("_socColor(" + v + ")", c._socColor(v), w));
    eq("_socColor moves every percent", c._socColor(71) !== c._socColor(72), true);
    eq("_pct null is 0", c._pct(null, 190, 70), 0);
    eq("_pct clamps low", c._pct(100, 190, 70), 0);
    eq("_pct clamps high", c._pct(400, 190, 70), 100);
    eq("_fmt null", c._fmt(null, 1), "—");
    eq("_fmt undefined", c._fmt(undefined, 1), "—");
    eq("_fmt 0", c._fmt(0, 2), "0.00");
    eq("_esc", c._esc('<a href="x">&</a>'), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
    eq("_esc null", c._esc(null), "");

    // _uptime truncates whole hours rather than rounding into the next day.
    c._hass = mkHass({ [E.up]: S("14.9999") });
    eq("_uptime truncates", c._uptime(), "up 14d 23h");
    c._hass = mkHass({ [E.up]: S("0") });
    eq("_uptime zero", c._uptime(), "up 0d 0h");
    c._hass = mkHass({ [E.up]: S("unavailable") });
    eq("_uptime unavailable", c._uptime(), "—");
    c._hass = mkHass({});
    eq("_uptime missing", c._uptime(), "—");

    // _num: what counts as a number.
    const nums = [["230.5", 230.5], ["unknown", null], ["unavailable", null], ["", null], ["NaN", null],
      ["Infinity", null], ["-12", -12], ["1e3", 1000], [" 7 ", 7], ["12abc", 12]];
    nums.forEach(([s, w]) => {
      c._hass = mkHass({ "sensor.x": S(s) });
      eq("_num(" + JSON.stringify(s) + ")", c._num("sensor.x"), w);
    });
    c._hass = mkHass({ "sensor.x": { state: null } });
    eq("_num of a null state", c._num("sensor.x"), null);
    c._hass = { };
    eq("_state with no states map", c._state("sensor.x"), "unknown");
    eq("_opts with no options attr", c._opts("sensor.x"), []);
    c._hass = mkHass({ "select.x": S("a", { options: "a,b" }) });
    eq("_opts ignores a non-list", c._opts("select.x"), []);
  }

  group = "inverter/flow: ";
  {
    const c = new Card();
    c.setConfig({});
    const el = new Element("i");
    c._setFlow(el, null, 2400, true);
    eq("null watts is idle", [el.style._props["--dur"], el.style._props["--op"], el.style._props["--play"], el.style._props["--dir"]],
      ["2.40s", ".18", "paused", "normal"]);
    c._setFlow(el, 4.9, 2400, false);
    eq("4.9 W still idle", el.style._props["--play"], "paused");
    c._setFlow(el, 5, 2400, false);
    eq("5 W runs", [el.style._props["--play"], el.style._props["--op"]], ["running", ".85"]);
    c._setFlow(el, 2400, 2400, false);
    eq("full scale is 0.30 s", el.style._props["--dur"], "0.30s");
    c._setFlow(el, 9999, 2400, false);
    eq("over scale clamps", el.style._props["--dur"], "0.30s");
    c._setFlow(el, -800, 1600, true);
    eq("negative signed runs reverse", el.style._props["--dir"], "reverse");
    eq("negative magnitude sets the speed", el.style._props["--dur"], (2.4 - 2.1 * Math.pow(0.5, 0.55)).toFixed(2) + "s");
    const el2 = new Element("i");
    c._setFlow(el2, -800, 1600, false);
    eq("unsigned leg never sets a direction", el2.style._props["--dir"], undefined);
    noThrow("missing element is ignored", () => c._setFlow(null, 5, 10, true));
  }

  /* --- a healthy render ---------------------------------------------------- */
  group = "inverter/render: ";
  {
    const r = mk(base());
    const el = r.el;
    check("built", r.c._built === true);
    ["uptime", "livedot", "mode", "ret", "retsep", "clock", "chip0", "chip2", "chipNt2", "chipAd2", "chipPc2",
      "chipAdSub2", "chipPcSub2",
      "gridVal", "invVal", "loadVal", "socVal", "maxChg", "prio", "acMode", "erow0", "chLine", "stats"]
      .forEach((k) => check("has data-ref " + k, !!el[k]));
    check("three chips: Night only and Pre-charge are not chips any more", !el.chip3 && !el.chip4);
    check("only AC charge carries the extra icons",
      ["Nt", "Ad", "Pc"].every((k) => !el["chip" + k + "0"] && !el["chip" + k + "1"] && !!el["chip" + k + "2"]));
    const icons = el.chip2.querySelectorAll(".dw.i ha-icon").map((n) => n.getAttribute("icon"));
    eq("AC charge's feature toggles are icons, in order", icons,
      ["mdi:weather-night", "mdi:tune-variant", "mdi:battery-clock"]);
    check("AC charge has no dot or icon of its own after the label: the left icon is the switch",
      el.chip2.querySelector(".dw .dot") === null && el.chip2.classList.contains("nodot"));
    check("Auto and Protect keep their plain dot", !!el.chip0.querySelector(".dw .dot") && !el.chip0.querySelector(".dw.i"));
    eq("Night only lights blue", el.chipNt2.style._props["--dc"], "#6EA8FE");
    eq("adaptive and Pre-charge light amber",
      [el.chipAd2.style._props["--dc"], el.chipPc2.style._props["--dc"]], ["#AE8446", "#AE8446"]);
    eq("uptime", el.uptime.textContent, "up 3d 12h");
    eq("mode word", el.mode.textContent, "Grid connected · UPS");
    eq("live dot green", el.livedot.style.background, OK_C);
    check("countdown hidden", el.ret.hidden && el.retsep.hidden);
    check("clock ticked on build", /^\d\d:\d\d:\d\d$/.test(el.clock.textContent), el.clock.textContent);
    eq("grid value", el.gridVal.textContent, "230.0V");
    eq("grid value keeps its unit element", el.gridVal.innerHTML, "230.0<i>V</i>");
    eq("grid state", el.gridState.textContent, "NOMINAL");
    eq("grid colour", el.gridVal.style.color, OK_C);
    eq("grid sub", el.gridSub.textContent, "50.00 Hz · 300 W in");
    eq("grid mark", el.gridMark.style.left, "57.14%");
    eq("inverter sub", el.invSub.textContent, "UPS · Utility first");
    eq("load value", el.loadVal.textContent, "500W");
    eq("load state", el.loadState.textContent, "NORMAL");
    eq("load sub", el.loadSub.textContent, "21.0 % of 2400 W");
    eq("load mark", el.loadMark.style.left, "21.00%");
    eq("soc value", el.socVal.textContent, "80%");
    eq("soc fill", el.socFill.style.width, "80%");
    eq("soc fill colour", el.socFill.style._props["--fc"], OK_C);
    eq("battery state idle", el.battState.textContent, "IDLE · HEALTHY");
    eq("battery sub idle", el.battSub.textContent, "26.8 V · 0 W idle");
    eq("battery sub links to voltage when no current", el.battSub.getAttribute("data-more"), E.bv);
    eq("flow grid running", el.runGrid.style._props["--play"], "running");
    eq("flow battery idle", el.runBatt.style._props["--play"], "paused");
    eq("title escaped default", r.c.shadowRoot.querySelector(".title").textContent, "Power Station");
    // The CSS gates the pulse on BOTH classes; the patch only sets `live`.
    const css = r.c.shadowRoot.querySelector("style").textContent;
    check("pulse needs .on AND .live", css.indexOf(".chip.on.live::after {") >= 0);
    check("dimmed adaptive icon is styled", css.indexOf(".chip .dw.i.dis {") >= 0);
    check("a lit icon takes its own colour", css.indexOf(".chip .dw.i.on ha-icon { color: var(--dc);") >= 0);
    check("the chip's main icon pulses when it has no dot", css.indexOf(".chip.on.live.nodot .ic ha-icon { animation: pmpulse") >= 0);
    check("...and stops under reduced motion", css.indexOf(".chip.on.live.nodot .ic ha-icon, .chip .dw.i.on.act ha-icon { animation-play-state: paused; }") >= 0);
  }

  group = "inverter/escaping: ";
  {
    const r = mk(base(), { title: "<b>Power</b>", device_label: 'A & "B"' });
    const t = r.c.shadowRoot.querySelector(".title");
    eq("title is text, not markup", t.textContent, "<b>Power</b>");
    check("no element injected", !t.querySelector("b"));
    eq("device label text", r.c.shadowRoot.querySelector(".kicker span").textContent, 'A & "B"');
  }

  /* --- chips ---------------------------------------------------------------- */
  group = "inverter/chips: ";
  {
    const st = base();
    st[E.night] = S("unavailable", { friendly_name: "Night charging only" });
    delete st[E.pre];
    const r = mk(st);
    const el = r.el;
    eq("Auto on", el.chip0.classList.contains("on"), true);
    eq("Protect on", el.chip1.classList.contains("on"), true);
    eq("AC charge on", el.chip2.classList.contains("on"), true);
    eq("Night only unavailable is off", el.chipNt2.classList.contains("on"), false);
    eq("Pre-charge missing is off", el.chipPc2.classList.contains("on"), false);
    eq("title from friendly_name", head(el.chip0.dataset.tip), "Auto tariff mode — on");
    eq("icon title for unavailable", head(el.chipNt2.dataset.tip), "Night charging only — unavailable");
    eq("icon title for a missing entity is the label", head(el.chipPc2.dataset.tip), "Pre-charge — unknown");
    rerender(r, (s) => { s[E.night] = S("on", { friendly_name: "Night charging only" }); });
    check("Night only on lights its icon, not the chip's own", el.chipNt2.classList.contains("on"));
    rerender(r, (s) => { s[E.acc] = S("off", { friendly_name: "AC charging" }); });
    check("charger off, Night only on: chip off, Night icon still lit",
      !el.chip2.classList.contains("on") && el.chipNt2.classList.contains("on"));
    rerender(r, (s) => { s[E.acc] = S("on", { friendly_name: "AC charging" }); s[E.night] = S("unavailable", { friendly_name: "Night charging only" }); });
    // The print reads states, not attributes: a friendly_name change alone
    // waits for the next state change, which is fine for a name.
    rerender(r, (s) => { s[E.prot] = S("on", {}); });
    eq("attribute-only change does not re-patch", head(el.chip1.dataset.tip), "Auto grid protection — on");
    rerender(r, (s) => { s[E.prot] = S("off", {}); });
    eq("title without friendly_name falls back to label", head(el.chip1.dataset.tip), "Protect — off");
    check("no chip is live while the pack idles", [0, 1, 2].every((i) => !el["chip" + i].classList.contains("live")));
    // Every toggle's tooltip says what it does, with an example, after the state line.
    const tips = { chip0: "SBU Battery", chip1: "185–250 V", chip2: "BMS charge switch",
      chipNt2: "night tariff", chipAd2: "lowest current", chipPc2: "DTEK outage" };
    Object.keys(tips).forEach((k) => {
      const t = el[k].dataset.tip.split("\n");
      check(k + ": a description after the state line", t.length >= 3 && t[1].indexOf(tips[k]) >= 0, el[k].dataset.tip);
      check(k + ": with an example", t.some((l) => l.indexOf("E.g.") === 0), el[k].dataset.tip);
    });
    check("the chip's own icon and dot inherit its description (no title of their own)",
      el.chip2.querySelector(".ic").getAttribute("data-tip") === null
      && el.chip0.querySelector(".dw").getAttribute("data-tip") === null);
    rerender(r, (s) => { s[E.ad] = S("on"); });
    eq("a re-patch does not stack descriptions", el.chipAd2.dataset.tip.split("E.g.").length, 2);
  }

  group = "inverter/live: ";
  {
    const cases = [
      ["charging on grid", { [E.bw]: "2.1" }, true],
      ["exactly 2 W is not charging", { [E.bw]: "2" }, false],
      ["discharging", { [E.bw]: "-500" }, false],
      ["battery power unavailable", { [E.bw]: "unavailable" }, false],
      ["grid down (grid_down=on)", { [E.bw]: "800", [E.down]: "on" }, false],
      ["grid out of range but live (safe=on)", { [E.bw]: "800", [E.safe]: "on" }, true],
      ["grid at 149.9 V", { [E.bw]: "800", [E.gv]: "149.9" }, false],
      ["grid at exactly 150 V is up", { [E.bw]: "800", [E.gv]: "150" }, true],
      ["voltage unknown, safe off: up", { [E.bw]: "800", [E.gv]: "unknown" }, true],
      ["safe sensor unavailable, voltage fine", { [E.bw]: "800", [E.safe]: "unavailable" }, true],
    ];
    cases.forEach(([name, over, want]) => {
      const st = base();
      Object.keys(over).forEach((k) => { st[k] = S(over[k]); });
      const r = mk(st);
      eq(name + ": AC charge live", r.el.chip2.classList.contains("live"), want);
      check(name + ": no other chip ever live",
        [0, 1].every((i) => !r.el["chip" + i].classList.contains("live")));
    });
    // `live` follows the charging, the switch only decides whether CSS shows it.
    const st = base();
    st[E.bw] = S("900");
    st[E.acc] = S("off");
    const r = mk(st);
    check("charger switch off: live set, .on not, so no pulse",
      r.el.chip2.classList.contains("live") && !r.el.chip2.classList.contains("on"));
  }

  group = "inverter/grid: ";
  {
    const c = new Card();
    c.setConfig({});
    const g = (o) => { c._hass = mkHass(Object.assign(base(), o)); return c._gridDown(); };
    eq("healthy", g({}), false);
    eq("grid_down on means down", g({ [E.down]: S("on") }), true);
    eq("the 185-250 V check alone is not down", g({ [E.safe]: S("on") }), false);
    eq("149 V is down", g({ [E.gv]: S("149") }), true);
    eq("0 V is down", g({ [E.gv]: S("0") }), true);
    eq("150 V is up", g({ [E.gv]: S("150") }), false);
    eq("nothing known is not down", g({ [E.gv]: S("unknown"), [E.down]: S("unknown") }), false);

    const st = base();
    st[E.down] = S("on");
    st[E.safe] = S("on");
    st[E.rng] = S("off");
    st[E.gv] = S("0");
    const r = mk(st);
    eq("down: header word", r.el.mode.textContent, "Grid down · UPS");
    eq("down: dot red", r.el.livedot.style.background, BAD_C);
    eq("down: tile word", r.el.gridState.textContent, "NO GRID");
    eq("down: tile red", r.el.gridVal.style.color, BAD_C);
    check("down: no countdown", r.el.ret.hidden);
    eq("down: mark clamps at the left", r.el.gridMark.style.left, "0.00%");

    // 31 Oct: the grid came back at 180-199 V. Live, just low.
    const low = (prot) => {
      const s2 = base();
      s2[E.gv] = S("186.3");
      s2[E.safe] = S("on");
      s2[E.rng] = S("off");
      s2[E.prot] = S(prot, {});
      return mk(s2);
    };
    let r2 = low("off");
    eq("low, Protect off: tile word", r2.el.gridState.textContent, "UNDERVOLTAGE");
    eq("low, Protect off: header word", r2.el.mode.textContent, "Grid connected · UPS");
    eq("low, Protect off: dot green", r2.el.livedot.style.background, OK_C);
    r2 = low("on");
    eq("low, Protect on: tile word", r2.el.gridState.textContent, "UNDERVOLTAGE");
    eq("low, Protect on: header word", r2.el.mode.textContent, "Grid unsafe · UPS");
    eq("low, Protect on: dot amber", r2.el.livedot.style.background, WARN_C);
  }

  group = "inverter/return: ";
  {
    const c = new Card();
    c.setConfig({});
    const ago = (s) => new Date(Date.now() - s * 1000).toISOString();
    const rl = (safe, rng, lc, cfg) => {
      if (cfg) c.setConfig(cfg); else c.setConfig({});
      const st = base();
      if (safe === null) delete st[E.safe]; else st[E.safe] = S(safe);
      if (rng === null) delete st[E.rng]; else st[E.rng] = S(rng, {}, { last_changed: lc });
      c._hass = mkHass(st);
      return c._returnLeft();
    };
    const left = rl("on", "on", ago(60));
    check("60 s in: ~240 s left", left > 239 && left <= 240, String(left));
    eq("long past: clamps at 0", rl("on", "on", ago(400)), 0);
    eq("grid safe: nothing counting", rl("off", "on", ago(60)), null);
    eq("still out of range: nothing counting", rl("on", "off", ago(60)), null);
    eq("unavailable range sensor", rl("on", "unavailable", ago(60)), null);
    eq("no last_changed", rl("on", "on", undefined), null);
    eq("garbage last_changed", rl("on", "on", "not a date"), null);
    eq("missing safe sensor", rl(null, "on", ago(60)), null);
    eq("missing range sensor", rl("on", null, ago(60)), null);
    c.setConfig({});
    c._hass = mkHass(Object.assign(base(), { [E.safe]: S("on"), [E.prot]: S("off", {}),
      [E.rng]: S("on", {}, { last_changed: ago(60) }) }));
    eq("Protect off: the firmware never left the grid, nothing counting", c._returnLeft(), null);
    const l2 = rl("on", "on", ago(60), { grid_return_s: 600 });
    check("grid_return_s is honoured", l2 > 539 && l2 <= 540, String(l2));
    const skew = rl("on", "on", new Date(Date.now() + 60000).toISOString());
    eq("a last_changed ahead of the browser clock never counts above grid_return_s", skew, 300);

    // Rendered: the header pill.
    const st = base();
    st[E.safe] = S("on");
    st[E.rng] = S("on", {}, { last_changed: ago(55) });
    const r = mk(st);
    eq("returning: word", r.el.mode.textContent, "Grid returning · UPS");
    eq("returning: amber dot", r.el.livedot.style.background, WARN_C);
    check("returning: countdown shown", !r.el.ret.hidden && !r.el.retsep.hidden);
    eq("returning: m:ss", r.el.ret.textContent, "4:05");
    // _tick moves it without a state change, and hides it once nothing counts.
    r.h.states[E.rng] = S("on", {}, { last_changed: ago(299.5) });
    r.c._tick();
    eq("tick: last second rounds up", r.el.ret.textContent, "0:01");
    r.h.states[E.rng] = S("on", {}, { last_changed: ago(1000) });
    r.c._tick();
    eq("tick: clamped at 0:00", r.el.ret.textContent, "0:00");
    r.h.states[E.safe] = S("off");
    r.c._tick();
    check("tick: hidden once the grid is trusted", r.el.ret.hidden && r.el.retsep.hidden);
    eq("tick: word back to connected", r.el.mode.textContent, "Grid connected · UPS");
  }

  /* --- Pre-charge sub-label ------------------------------------------------- */
  group = "inverter/fx: ";
  {
    let r = mk(base());
    check("off: no effect styles", !r.c.shadowRoot.innerHTML.includes("fxRing"));
    eq("off: no glow", r.el.gridTile.style.getPropertyValue("--fxg"), "");
    // As lovelace.dashboard_inverter.json lists them.
    r = mk(base(), { fx: ["power_glow", "chart_polish"] });
    check("on: effect styles", r.c.shadowRoot.innerHTML.includes("fxRing"));
    eq("the grid value is plain text", r.el.gridVal.innerHTML, "230.0<i>V</i>");
    check("glow: set on the grid tile and its run",
      r.el.gridTile.style.getPropertyValue("--fxg") !== "" && r.el.gridRun.style.getPropertyValue("--fxg") !== "");
    check("chart: gradient and dot nodes exist", !!r.el.fxStop0 && !!r.el.fxDot);
  }

  group = "inverter/precharge: ";
  {
    const until = localIso(9, 30);
    const plan = (state, attrs, sw) => {
      const st = base();
      st[E.pre] = S(sw === undefined ? "on" : sw, { friendly_name: "Outage pre-charge" });
      if (state === null) delete st[E.pplan];
      else st[E.pplan] = S(state, attrs);
      return mk(st).el;
    };
    let el = plan("charging", { current: 30, until: until, reason: "outage at 10:00" });
    eq("charging", el.chipPcSub2.textContent, "30 A → " + hm(until));
    check("time is HH:MM", /^\d\d:\d\d$/.test(hm(until)), hm(until));
    eq("tooltip carries state and reason", head(el.chipPc2.dataset.tip), "Outage pre-charge — on · charging: outage at 10:00");
    check("switch on lights the Pre-charge icon", el.chipPc2.classList.contains("on"));
    el = plan("waiting_night", { until: until, reason: "night will do" });
    eq("waiting_night", el.chipPcSub2.textContent, "at night → " + hm(until));
    el = plan("waiting_night", { until: "garbage" });
    eq("waiting_night with a bad until: no dangling arrow", el.chipPcSub2.textContent, "at night");
    el = plan("full", { reason: "already full" });
    eq("full", el.chipPcSub2.textContent, "full");
    el = plan("holding", { until: until, reason: "full, holding on grid until the outage" });
    eq("holding", el.chipPcSub2.textContent, "on grid → " + hm(until));
    el = plan("holding", { until: "garbage" });
    eq("holding with a bad until: no dangling arrow", el.chipPcSub2.textContent, "on grid");
    el = plan("idle", { reason: "" });
    eq("idle prints nothing", el.chipPcSub2.textContent, "");
    eq("empty reason adds nothing to the tooltip", head(el.chipPc2.dataset.tip), "Outage pre-charge — on");
    el = plan("charging", { current: 30, until: until, reason: "x" }, "off");
    eq("switch off: nothing, whatever the plan", el.chipPcSub2.textContent, "");
    eq("switch off: reason still explains", head(el.chipPc2.dataset.tip), "Outage pre-charge — off · charging: x");
    check("switch off: icon dark", !el.chipPc2.classList.contains("on"));
    el = plan("charging", { current: 30, until: until }, "unavailable");
    eq("switch unavailable: nothing", el.chipPcSub2.textContent, "");
    el = plan(null);
    eq("plan sensor missing: nothing", el.chipPcSub2.textContent, "");
    eq("plan sensor missing: plain tooltip", head(el.chipPc2.dataset.tip), "Outage pre-charge — on");
    el = plan("unavailable", {});
    eq("plan unavailable: nothing", el.chipPcSub2.textContent, "");

    // The tooltip is rebuilt, not appended to, on every patch.
    const st = base();
    st[E.pre] = S("on", { friendly_name: "P" });
    st[E.pplan] = S("charging", { current: 30, until: until, reason: "r" });
    const r = mk(st);
    rerender(r, (s) => { s[E.pplan] = S("charging", { current: 40, until: until, reason: "r" }); });
    eq("re-patched sub-label", r.el.chipPcSub2.textContent, "40 A → " + hm(until));
    eq("tooltip carries the reason once", head(r.el.chipPc2.dataset.tip), "P — on · charging: r");

    el = plan("charging", { until: until });
    eq("charging plan with no `current` does not print \"undefined A\"", el.chipPcSub2.textContent, "charging → " + hm(until));
    el = plan("charging", { current: 30 });
    eq("charging plan with no `until` leaves no dangling arrow", el.chipPcSub2.textContent, "30 A");
    el = plan("charging", {});
    eq("charging plan with neither", el.chipPcSub2.textContent, "charging");
    el = plan("charging", { current: "unknown", until: "garbage" });
    eq("charging plan with garbage in both", el.chipPcSub2.textContent, "charging");
  }

  /* --- the adaptive dot ----------------------------------------------------- */
  group = "inverter/adaptive: ";
  {
    const run = (o) => {
      const st = base();
      Object.keys(o).forEach((k) => {
        if (o[k] === null) delete st[k];
        else st[k] = typeof o[k] === "string" ? S(o[k]) : o[k];
      });
      return mk(st).el;
    };
    const dis = (el) => el.chipAd2.classList.contains("dis");
    const on = (el) => el.chipAd2.classList.contains("on");
    const NEEDS = "Adaptive night charge — needs Auto or Night only, and the AC charger on";
    const OUTAGE = "Adaptive night charge — off while an outage is scheduled (pre-charge)";

    let el = run({ [E.ad]: "on" });
    check("on: lit, not dimmed", on(el) && !dis(el));
    el = run({ [E.ad]: "off", [E.auto]: "off", [E.night]: "off" });
    check("off, neither Auto nor Night only: dimmed", dis(el) && !on(el));
    eq("...with the why", head(el.chipAd2.dataset.tip), NEEDS);
    el = run({ [E.ad]: "off", [E.auto]: "on", [E.acc]: "on", [E.night]: "off" });
    check("off, Auto with charger on: usable", !dis(el));
    eq("...tooltip says off", head(el.chipAd2.dataset.tip), "Adaptive night charge — off · off: switched off");
    el = run({ [E.ad]: "off", [E.auto]: "on", [E.acc]: "off", [E.night]: "off" });
    check("off, Auto but charger off, no Night only: dimmed", dis(el));
    el = run({ [E.ad]: "off", [E.auto]: "off", [E.acc]: "off", [E.night]: "on" });
    check("off, Night only (charger off by design): usable", !dis(el));
    el = run({ [E.ad]: "off", [E.auto]: "on", [E.acc]: "off", [E.night]: "on" });
    check("off, Auto + Night only, charger off: usable", !dis(el));
    el = run({ [E.ad]: "off", [E.auto]: "unavailable", [E.acc]: "unavailable", [E.night]: "unavailable" });
    check("off, every switch unavailable: dimmed", dis(el));
    ["waiting_night", "charging", "holding", "full"].forEach((p) => {
      el = run({ [E.ad]: "off", [E.night]: "on", [E.pplan]: p });
      check("off, pre-charge " + p + ": dimmed", dis(el));
      eq("off, pre-charge " + p + ": outage tooltip", head(el.chipAd2.dataset.tip), OUTAGE);
      el = run({ [E.ad]: "on", [E.night]: "on", [E.pplan]: p });
      check("ON, pre-charge " + p + ": not dimmed, so it can be turned off", !dis(el) && on(el));
    });
    ["idle", "unknown", "unavailable"].forEach((p) => {
      el = run({ [E.ad]: "off", [E.pplan]: p });
      check("off, pre-charge " + p + ": usable", !dis(el));
    });
    el = run({ [E.ad]: "off", [E.pplan]: null });
    check("off, pre-charge plan missing: usable", !dis(el));
    el = run({ [E.ad]: "unavailable", [E.auto]: "off", [E.night]: "off" });
    check("unavailable and unusable: dimmed, not lit", dis(el) && !on(el));
    el = run({ [E.ad]: null });
    check("boolean missing, usable: neither lit nor dimmed", !dis(el) && !on(el));
    eq("...tooltip says unknown", head(el.chipAd2.dataset.tip), "Adaptive night charge — unknown · off: switched off");
    // An ON dot under unusable switches is still not dimmed.
    el = run({ [E.ad]: "on", [E.auto]: "off", [E.night]: "off" });
    check("on while unusable: still clickable", !dis(el) && on(el));

    // Sub-label.
    const seven = localIso(7, 0);
    const sub = (adState, planState, attrs) => run({ [E.ad]: adState, [E.aplan]: planState === null ? null : S(planState, attrs) }).chipAdSub2.textContent;
    eq("charging", sub("on", "charging", { current: 20, until: seven }), "20 A → " + hm(seven));
    eq("charging at 07:00 local", hm(seven), "07:00");
    eq("charging with no current", sub("on", "charging", { until: seven }), "charging → 07:00");
    eq("charging with no until", sub("on", "charging", { current: 20 }), "20 A");
    eq("charging with a bad until", sub("on", "charging", { current: 20, until: "garbage" }), "20 A");
    eq("full", sub("on", "full", { current: 2 }), "full");
    eq("day", sub("on", "day", {}), "tonight");
    eq("off", sub("on", "off", {}), "");
    eq("inactive", sub("on", "inactive", {}), "");
    eq("unknown", sub("on", "unknown", {}), "");
    eq("plan missing", sub("on", null), "");
    eq("boolean off hides a charging plan", sub("off", "charging", { current: 20, until: seven }), "");
    eq("boolean unavailable hides it too", sub("unavailable", "day", {}), "");
    el = run({ [E.ad]: "on", [E.aplan]: S("charging", { current: 20, until: seven, reason: "needs 18.2 A" }) });
    eq("tooltip with plan reason", head(el.chipAd2.dataset.tip), "Adaptive night charge — on · charging: needs 18.2 A");
    el = run({ [E.ad]: "on", [E.aplan]: S("charging", { current: 20, until: seven }) });
    eq("tooltip without a reason", head(el.chipAd2.dataset.tip), "Adaptive night charge — on");
  }

  /* --- acting icons pulse --------------------------------------------------- */
  group = "inverter/acting: ";
  {
    const until = localIso(7, 0);
    const act = (k, el) => el["chip" + k + "2"].classList.contains("act");
    const run = (o) => { const st = base(); Object.keys(o).forEach((k) => { st[k] = o[k]; }); return mk(st).el; };
    // Night only: on AND the pack charging now.
    check("Night only on, pack idle: lit, still",
      !act("Nt", run({ [E.night]: S("on") })));
    let el = run({ [E.night]: S("on"), [E.bw]: S("900") });
    check("Night only on, pack charging: pulses", act("Nt", el) && el.chipNt2.classList.contains("on"));
    check("Night only off, pack charging: still", !act("Nt", run({ [E.night]: S("off"), [E.bw]: S("900") })));
    check("Night only on, charging but grid down: still",
      !act("Nt", run({ [E.night]: S("on"), [E.bw]: S("900"), [E.down]: S("on") })));
    // Adaptive: on AND its plan charging.
    check("adaptive on, plan charging: pulses",
      act("Ad", run({ [E.ad]: S("on"), [E.aplan]: S("charging", { current: 20, until: until }) })));
    ["day", "full", "off", "inactive", "unknown"].forEach((p) => {
      check("adaptive on, plan " + p + ": still", !act("Ad", run({ [E.ad]: S("on"), [E.aplan]: S(p, {}) })));
    });
    check("adaptive off, plan charging: still",
      !act("Ad", run({ [E.ad]: S("off"), [E.aplan]: S("charging", { current: 20 }) })));
    // Pre-charge: on AND its plan charging.
    check("pre-charge on, plan charging: pulses",
      act("Pc", run({ [E.pre]: S("on"), [E.pplan]: S("charging", { current: 30, until: until }) })));
    check("pre-charge on, plan holding: pulses (it is holding the grid)",
      act("Pc", run({ [E.pre]: S("on"), [E.pplan]: S("holding", { until: until }) })));
    ["idle", "waiting_night", "full"].forEach((p) => {
      check("pre-charge on, plan " + p + ": still", !act("Pc", run({ [E.pre]: S("on"), [E.pplan]: S(p, {}) })));
    });
    check("pre-charge off, plan charging: still",
      !act("Pc", run({ [E.pre]: S("off"), [E.pplan]: S("charging", { current: 30 }) })));
    // And it stops when the action does.
    const r = mk(Object.assign(base(), { [E.ad]: S("on"), [E.aplan]: S("charging", { current: 20 }) }));
    rerender(r, (s) => { s[E.aplan] = S("full", { current: 2 }); });
    check("adaptive stops pulsing when the plan goes full", !r.el.chipAd2.classList.contains("act"));
    const css = r.c.shadowRoot.querySelector("style").textContent;
    check("only a lit AND acting icon animates", css.indexOf(".chip .dw.i.on.act ha-icon { animation: pmpulse") >= 0);
    check("reduced motion pauses it", css.indexOf(".chip .dw.i.on.act ha-icon { animation-play-state: paused; }") >= 0);
  }

  /* --- clicks ---------------------------------------------------------------- */
  group = "inverter/click: ";
  {
    const r = mk(base());
    const root = r.c.shadowRoot;
    const q = (s) => root.querySelector(s);
    const last = () => r.c._hass.calls[r.c._hass.calls.length - 1];
    const ncalls = () => r.c._hass.calls.length;

    let ev = fire(r.el.chip0.querySelector(".ic"), "click");
    eq("icon toggles its switch", last(), ["switch", "toggle", { entity_id: E.auto }]);
    check("toggle stops propagation and the default", ev.stopped && ev.defaultPrevented);
    fire(r.el.chip1.querySelector(".dw .dot"), "click");
    eq("a plain chip's dot toggles its switch", last(), ["switch", "toggle", { entity_id: E.prot }]);
    fire(r.el.chip2.querySelector(".ic ha-icon"), "click");
    eq("the AC charge chip's left icon toggles the charger", last(), ["switch", "toggle", { entity_id: E.acc }]);
    fire(r.el.chipNt2, "click");
    eq("the Night icon toggles Night only", last(), ["switch", "toggle", { entity_id: E.night }]);
    fire(r.el.chipPc2.querySelector("ha-icon"), "click");
    eq("a click on the Pre-charge glyph toggles pre-charge", last(), ["switch", "toggle", { entity_id: E.pre }]);

    const before = ncalls();
    fire(r.el.chip1.querySelector(".lbl"), "click");
    eq("label opens more-info", r.c.dispatched.map((e) => [e.type, e.detail.entityId]).pop(),
      ["hass-more-info", E.prot]);
    const mi = r.c.dispatched[r.c.dispatched.length - 1];
    check("more-info is composed and bubbles", mi.composed && mi.bubbles);
    eq("label calls no service", ncalls(), before);

    // Adaptive dot: usable (Auto + charger on) -> input_boolean.toggle.
    fire(r.el.chipAd2, "click");
    eq("adaptive dot toggles the input_boolean", last(), ["input_boolean", "toggle", { entity_id: E.ad }]);
    fire(r.el.chipAd2.querySelector("ha-icon"), "click");
    eq("adaptive glyph too", last(), ["input_boolean", "toggle", { entity_id: E.ad }]);

    // Dimmed: nothing at all -- no service, no dialog, and the click stops here.
    rerender(r, (s) => { s[E.auto] = S("off"); s[E.night] = S("off"); });
    check("now dimmed", r.el.chipAd2.classList.contains("dis"));
    const n0 = ncalls(), d0 = r.c.dispatched.length;
    ev = fire(r.el.chipAd2.querySelector("ha-icon"), "click");
    eq("dimmed dot: no service", ncalls(), n0);
    eq("dimmed dot: no dialog", r.c.dispatched.length, d0);
    check("dimmed dot: click still swallowed", ev.stopped);
    ev = fire(r.el.chipAd2, "keydown", { key: "Enter" });
    eq("dimmed dot: Enter does nothing", ncalls(), n0);

    fire(r.el.chipAdSub2, "click");
    eq("adaptive sub-label opens the plan", r.c.dispatched.pop().detail.entityId, E.aplan);
    fire(r.el.chipPcSub2, "click");
    eq("pre-charge sub-label opens its plan", r.c.dispatched.pop().detail.entityId, E.pplan);
    fire(q(".tile.t-grid .t-val"), "click");
    eq("a tile's child opens the tile's entity", r.c.dispatched.pop().detail.entityId, E.gv);
    fire(q(".pill"), "click");
    eq("header pill opens grid_down", r.c.dispatched.pop().detail.entityId, E.down);
    fire(r.el.battSub, "click");
    eq("battery sub opens what it shows", r.c.dispatched.pop().detail.entityId, E.bv);
    const d1 = r.c.dispatched.length, n1 = ncalls();
    fire(q(".plabel"), "click");
    check("a plain label does nothing", r.c.dispatched.length === d1 && ncalls() === n1);

    // Keyboard.
    fire(r.el.chip0.querySelector(".ic"), "keydown", { key: "Enter" });
    eq("Enter on an icon toggles", last(), ["switch", "toggle", { entity_id: E.auto }]);
    fire(r.el.chip0.querySelector(".lbl"), "keydown", { key: " " });
    eq("Space on a label opens more-info", r.c.dispatched.pop().detail.entityId, E.auto);
    const n2 = ncalls(), d2 = r.c.dispatched.length;
    fire(r.el.chip0.querySelector(".ic"), "keydown", { key: "a" });
    check("other keys do nothing", ncalls() === n2 && r.c.dispatched.length === d2);

    // Range and tab.
    eq("range buttons", r.el.ranges.querySelectorAll(".seg").map((b) => b.getAttribute("data-val")),
      ["30m", "6h", "12h", "24h", "7d", "14d"]);
    ["6h", "12h"].forEach((val) => {
      fire(r.el.ranges.querySelector('[data-val="' + val + '"]'), "click");
      eq("range click sets " + val, r.c._range, val);
      eq("range pressed " + val, r.el.ranges.querySelectorAll(".seg").filter((b) => b.getAttribute("aria-pressed") === "true")
        .map((b) => b.getAttribute("data-val")), [val]);
    });
    const seg = r.el.ranges.querySelector('[data-val="24h"]');
    r.c._view = { start: 0, end: 1, follow: false };
    fire(seg, "click");
    eq("range click sets the window", r.c._range, "24h");
    eq("range click drops a zoom", r.c._view, null);
    eq("range pressed", r.el.ranges.querySelectorAll(".seg").filter((b) => b.getAttribute("aria-pressed") === "true")
      .map((b) => b.getAttribute("data-val")), ["24h"]);
    fire(r.el.tabs.querySelector('[data-val="soc"]'), "click");
    eq("tab click picks the series", r.c._sel, "soc");
    eq("tab pressed", r.el.tabs.querySelectorAll(".tab").filter((b) => b.getAttribute("aria-pressed") === "true")
      .map((b) => b.getAttribute("data-val")), ["soc"]);
    eq("chart title follows", r.el.chName.textContent, "Battery SOC");
    eq("chart title opens the series entity", r.el.chName.getAttribute("data-more"), E.soc);

    // No hass: a toggle does nothing rather than throw.
    const bare = new Card();
    bare.setConfig({});
    bare._hass = null;
    const ic = new Element("span");
    ic.setAttribute("data-act", "toggle");
    ic.setAttribute("data-ent", "switch.x");
    noThrow("toggle without hass", () => bare._onClick({ composedPath: () => [ic], stopPropagation() {}, preventDefault() {} }));
    noThrow("event without composedPath falls back to target",
      () => bare._onClick({ target: ic, stopPropagation() {}, preventDefault() {} }));
    noThrow("more-info with no entity is ignored", () => bare._moreInfo(""));
    eq("...and dispatches nothing", bare.dispatched.length, 0);
  }

  group = "inverter/overrides: ";
  {
    const st = base();
    st["switch.my_auto"] = S("on", { friendly_name: "My auto" });
    st[E.auto] = S("off");
    st["input_boolean.my_ac"] = S("on");
    const r = mk(st, { chip_auto: "switch.my_auto", chip_ac_charge: "input_boolean.my_ac",
      adaptive_charge: "input_boolean.other_adaptive" });
    eq("overridden chip reads its own entity", r.el.chip0.classList.contains("on"), true);
    eq("overridden chip title", head(r.el.chip0.dataset.tip), "My auto — on");
    eq("icon data-ent", r.el.chip0.querySelector(".ic").getAttribute("data-ent"), "switch.my_auto");
    eq("label data-more", r.el.chip0.querySelector(".lbl").getAttribute("data-more"), "switch.my_auto");
    fire(r.el.chip0.querySelector(".ic"), "click");
    eq("toggle goes to the override", r.h.calls.pop(), ["switch", "toggle", { entity_id: "switch.my_auto" }]);
    fire(r.el.chip2.querySelector(".ic"), "click");
    eq("domain comes from the entity id", r.h.calls.pop(), ["input_boolean", "toggle", { entity_id: "input_boolean.my_ac" }]);
    eq("adaptive dot follows its override", r.el.chipAd2.getAttribute("data-ent"), "input_boolean.other_adaptive");
    const r2 = mk(base(), { chip_night_only: "switch.my_night", chip_precharge: "switch.my_pre" });
    eq("chip_night_only still overrides the Night icon", r2.el.chipNt2.getAttribute("data-ent"), "switch.my_night");
    eq("chip_precharge still overrides the Pre-charge icon", r2.el.chipPc2.getAttribute("data-ent"), "switch.my_pre");
    throws("chip_night_only is still validated", () => r2.c.setConfig({ chip_night_only: "x" }), /chip_night_only must be an entity id/);
    // The adaptive usability rule reads the overridden chips too.
    check("usable through the overridden Auto + charger", !r.el.chipAd2.classList.contains("dis"));
  }

  /* --- selects ---------------------------------------------------------------- */
  group = "inverter/select: ";
  {
    const r = mk(base());
    const sel = r.el.maxChg;
    eq("options carry the unit", sel.options.map((o) => o.textContent), ["2 A", "10 A", "20 A", "30 A", "40 A", "50 A", "60 A"]);
    eq("option values are bare", sel.options.map((o) => o.value)[3], "30");
    eq("current value selected", sel.value, "30");
    check("enabled", !sel.disabled);
    eq("priority has no suffix", r.el.prio.options.map((o) => o.textContent), ["Utility first", "Solar first", "SBU"]);

    sel.value = "40";
    const ev = fire(sel, "change");
    eq("change -> select.select_option", r.h.calls.pop(), ["select", "select_option", { entity_id: E.maxc, option: "40" }]);
    check("change does not bubble further", ev.stopped);
    const d0 = r.c.dispatched.length;
    fire(sel, "click");
    eq("a click on the select opens no dialog", r.c.dispatched.length, d0);
    fire(r.el.prio, "change");
    eq("priority change", r.h.calls.pop()[2], { entity_id: E.prio, option: "Utility first" });

    // Same options: the list is not rebuilt (an open dropdown would close).
    const opt0 = sel.options[0];
    rerender(r, (s) => { s[E.maxc] = S("50", { options: ["2", "10", "20", "30", "40", "50", "60"] }); });
    check("same options: same nodes", sel.options[0] === opt0);
    eq("value follows the state", sel.value, "50");
    rerender(r, (s) => { s[E.maxc] = S("10", { options: ["10", "20"] }); });
    check("new options: rebuilt", sel.options[0] !== opt0);
    eq("new options list", sel.options.map((o) => o.value), ["10", "20"]);
    rerender(r, (s) => { s[E.maxc] = S("unavailable", { options: ["10", "20"] }); });
    eq("state outside the options selects nothing", sel.value, "");
    rerender(r, (s) => { s[E.maxc] = S("unavailable", {}); });
    check("options-only change waits for a state change (print reads states)", !sel.disabled);
    rerender(r, (s) => { s[E.maxc] = S("unknown", {}); });
    check("no options: disabled", sel.disabled);
    eq("no options: a dash", sel.options.map((o) => o.textContent), ["—"]);
    eq("no options: signature cleared", sel.dataset.sig, "");
    rerender(r, (s) => { s[E.maxc] = S("20", { options: ["10", "20"] }); });
    check("options back: enabled", !sel.disabled);
    eq("options back: rebuilt with values", sel.options.map((o) => o.value), ["10", "20"]);
    eq("options back: selected", sel.value, "20");

    const bare = new Card();
    bare.setConfig({});
    noThrow("select without hass", () => bare._onSelect({ target: sel, stopPropagation() {} }));
    noThrow("select without data-ent", () => bare._onSelect({ target: new Element("select"), stopPropagation() {} }));
  }

  /* --- energy rows ---------------------------------------------------------- */
  group = "inverter/energy: ";
  {
    const r = mk(base());
    check("day row active", r.el.erow0.classList.contains("on") && !r.el.erow1.classList.contains("on"));
    eq("day tag", [r.el.etag0.textContent, r.el.etag1.textContent, r.el.etag3.textContent], ["active", "", ""]);
    eq("values and decimals", [r.el.eval0.textContent, r.el.eval1.textContent, r.el.eval3.textContent],
      ["123.46 kWh", "78.90 kWh", "202.3 kWh"]);
    check("labelled as this month's, from the meter",
      r.c.shadowRoot.querySelectorAll(".erow .en").map((n) => n.textContent).join("|") === "Day this month|Night this month|Saved by battery|Meter total");
    eq("rows open the meter's entities", [0, 1, 3].map((i) => r.el["erow" + i].getAttribute("data-more")), [E.td, E.tn, E.tot]);
    eq("no Energy prices: no cost", r.el.eval0.innerHTML.indexOf("<small>"), -1);
    rerender(r, (s) => { s[E.tariff] = S("night"); });
    check("night row active", !r.el.erow0.classList.contains("on") && r.el.erow1.classList.contains("on"));
    rerender(r, (s) => { s[E.tariff] = S("unavailable"); s[E.td] = S("unknown"); });
    check("unknown tariff: no row active", [0, 1, 3].every((i) => !r.el["erow" + i].classList.contains("on")));
    eq("unknown meter", r.el.eval0.textContent, "— kWh");
    check("the total never shows a cost", r.el.eval3.innerHTML.indexOf("<small>") < 0);
    check("the total is never 'active'", !r.el.erow3.classList.contains("on"));
  }

  /* --- energy rows: cost at the Energy dashboard's price ---------------------- */
  group = "inverter/energy cost: ";
  {
    // Today's prefs shape: one flat grid source per meter, one price each,
    // the night one a price entity.
    const prefs = { energy_sources: [
      { type: "battery", stat_energy_from: "sensor.x" },
      { type: "grid", stat_energy_from: E.td, number_energy_price: 4.32, entity_energy_price: null },
      { type: "grid", stat_energy_from: E.tn, number_energy_price: null, entity_energy_price: E.np },
      { type: "gas", stat_energy_from: "sensor.gas", number_energy_price: 9.99 },
    ] };
    const st = base();
    st[E.np] = S("2.16");
    const r = mk(st, {}, { callWS: (m) => (m.type === "energy/get_prefs" ? prefs : {}) });
    await flush();
    check("asked the Energy prefs once", r.h.ws.filter((m) => m.type === "energy/get_prefs").length === 1);
    eq("kWh times price", [r.el.eval0.textContent, r.el.eval1.textContent], ["123.46 kWh533.33 ₴", "78.90 kWh170.42 ₴"]);
    eq("cost is its own element", r.el.eval0.innerHTML, "123.46 kWh<small>533.33 ₴</small>");
    check("cost in the tooltip", head(r.el.erow0.dataset.tip).indexOf("533.33 ₴") > 0, r.el.erow0.dataset.tip);
    check("the total never shows a cost", r.el.eval3.innerHTML.indexOf("<small>") < 0);
    // The bug: HA's own *_cost sensors restart at 0. They are not read at all.
    rerender(r, (s) => { s["sensor.electricity_meter_tariff_day_cost"] = S("0.0"); });
    eq("a restarted *_cost sensor changes nothing", r.el.eval0.textContent, "123.46 kWh533.33 ₴");
    rerender(r, (s) => { s[E.np] = S("3"); });
    eq("a price entity is read live", r.el.eval1.textContent, "78.90 kWh236.70 ₴");
    rerender(r, (s) => { s[E.np] = S("unavailable"); });
    eq("an unavailable price is left out", r.el.eval1.textContent, "78.90 kWh");
    rerender(r, (s) => { s[E.td] = S("unknown"); });
    eq("unknown kWh: no cost", r.el.eval0.textContent, "— kWh");
    check("not asked again within the hour", r.h.ws.filter((m) => m.type === "energy/get_prefs").length === 1);

    // Older prefs nest the meters under flow_from.
    const old = { energy_sources: [{ type: "grid", flow_from: [
      { stat_energy_from: E.td, number_energy_price: 2 }, { stat_energy_from: E.tn, number_energy_price: 1 }] }] };
    const r2 = mk(base(), {}, { callWS: (m) => (m.type === "energy/get_prefs" ? old : {}) });
    await flush();
    eq("flow_from prefs", [r2.el.eval0.textContent, r2.el.eval1.textContent], ["123.46 kWh246.91 ₴", "78.90 kWh78.90 ₴"]);

    const r3 = mk(base(), {}, { callWS: (m) => { if (m.type === "energy/get_prefs") throw new Error("unauthorized"); return {}; } });
    await flush();
    eq("prefs refused: kWh only", r3.el.eval0.textContent, "123.46 kWh");
  }

  /* --- energy rows: what the battery saved ----------------------------------------- */
  group = "inverter/battery saved: ";
  {
    const OUT = "sensor.powmr_inverter_battery_energy_out";
    const IN = "sensor.powmr_inverter_battery_energy_in";
    const prefs = { energy_sources: [
      { type: "grid", stat_energy_from: E.td, number_energy_price: 4.32 },
      { type: "grid", stat_energy_from: E.tn, number_energy_price: 2.16 },
    ] };
    const nowD = new Date();
    const y = nowD.getFullYear();
    const m = nowD.getMonth();
    const row = (d, h, change) => ({ start: d === "prev" ? new Date(y, m - 1, 15, h).getTime()
      : new Date(y, m, d, h).getTime(), change });
    // This month: 2 + 3 kWh by day, 5 + 1 at night. Last month: 4 by day.
    const stats = { [OUT]: [row("prev", 10, 4), row(1, 3, 1), row(1, 8, 2), row(1, 12, 3), row(1, 23, 5)] };
    const pad = (n) => String(n).padStart(2, "0");
    const since = "15." + pad(new Date(y, m - 1, 15).getMonth() + 1);
    const st = () => Object.assign(base(), { [OUT]: S("95"), [IN]: S("100") });
    const ws = (opts) => (msg) => {
      if (msg.type === "energy/get_prefs") return opts.prefs === false ? {} : prefs;
      if (msg.type === "recorder/statistics_during_period" && msg.types[0] === "change") {
        if (opts.fail) throw new Error("recorder busy");
        return stats;
      }
      return {};
    };
    let r = mk(st(), {}, { callWS: ws({}) });
    await flush();
    const asked = r.h.ws.filter((x) => x.type === "recorder/statistics_during_period" && x.types[0] === "change");
    eq("one hourly change request for the out counter", asked.map((x) => [x.statistic_ids, x.period]), [[[OUT], "hour"]]);
    eq("the row sits between Night and the total", r.el.erow2.classList.contains("saved"), true);
    eq("opens the out counter", r.el.erow2.getAttribute("data-more"), OUT);
    // 5 kWh × (4.32 − 2.16 ÷ 0.95) = 10.23; 9 kWh = 18.42.
    eq("day-hour kWh this month, ₴ beside it", r.el.eval2.innerHTML, "5.00 kWh<small>10.23 ₴</small>");
    eq("since records began underneath", r.el.esub2.textContent, "since " + since + " · 18 ₴");
    check("both sums and the efficiency in the tooltip",
      head(r.el.erow2.dataset.tip) === "Saved by battery — 10.23 ₴ · 18.42 ₴ since " + since + " · efficiency 95 %",
      r.el.erow2.dataset.tip);
    check("line 1 fits the 90-character tooltip line", head(r.el.erow2.dataset.tip).length <= 90);
    rerender(r, (s) => { s[OUT] = S("96"); });
    check("not asked again within the hour",
      r.h.ws.filter((x) => x.type === "recorder/statistics_during_period" && x.types[0] === "change").length === 1);

    r = mk(st(), {}, { callWS: ws({ prefs: false }) });
    await flush();
    eq("no Energy prices: kWh only", r.el.eval2.innerHTML, "5.00 kWh");
    eq("... and the lifetime in kWh", r.el.esub2.textContent, "since " + since + " · 9.0 kWh");

    r = mk(Object.assign(base(), { [OUT]: S("95") }), {}, { callWS: ws({}) });
    await flush();
    eq("no in counter: efficiency 1", r.el.eval2.innerHTML, "5.00 kWh<small>10.80 ₴</small>");

    r = mk(st(), {}, { callWS: ws({ fail: true }) });
    await flush();
    eq("statistics refused: says so, no 0 ₴", [r.el.eval2.textContent, r.el.esub2.textContent], ["—", "unavailable"]);
    r = mk(st());
    await flush();
    eq("no statistics at all", [r.el.eval2.textContent, r.el.esub2.textContent], ["—", "no statistics"]);
  }

  /* --- the Meter tile ------------------------------------------------------------ */
  group = "inverter/meter: ";
  {
    // base(): grid input (calculated) 300 W, no meter entity at all.
    let r = mk(base());
    check("no meter entity: the Meter tile and run are hidden", r.el.dirTile.hidden && r.el.dirRun.hidden);
    eq("the Grid tile shows the inverter's grid input", r.el.gridSub.textContent, "50.00 Hz · 300 W in");

    r = mk(Object.assign(base(), { [E.mw]: S("2450") }));
    check("meter present: shown", !r.el.dirTile.hidden && !r.el.dirRun.hidden);
    eq("the Grid tile does not repeat the meter", r.el.gridSub.textContent, "50.00 Hz · 300 W in");
    eq("named Meter", r.el.dirTile.querySelector(".t-name").textContent, "Meter");
    eq("big number: the meter's real power", r.el.dirVal.textContent, "2450W");
    eq("sub: share of the breaker", r.el.dirSub.textContent, "40.8 % of the 6000 W breaker");
    eq("normal under 60 %", [r.el.dirState.textContent, r.el.dirVal.style.color], ["NORMAL", OK_C]);
    eq("the scale's marker", r.el.dirMark.style.left, "40.83%");
    eq("ticks: 0 · 3600 · 6000 (the breaker)",
      r.el.dirTile.querySelectorAll(".ticks span").map((n) => n.textContent), ["0", "3600", "6000"]);
    eq("the run flows", r.el.runDir.style._props["--play"], "running");
    eq("opens the meter", r.el.dirTile.getAttribute("data-more"), E.mw);
    check("no bypass arithmetic anywhere", r.el.dirTile.textContent.indexOf("inverter") < 0);
    const css0 = r.c.shadowRoot.querySelector("style").textContent;
    check("styled like the Grid tile: solid border, same amber family",
      css0.indexOf(".tile.t-dir { border: 1px solid #241D14; background: #0F0D0A; }") >= 0
      && css0.indexOf(".tile.t-grid { border: 1px solid #241D14; background: #0F0D0A; }") >= 0);

    rerender(r, (s) => { s[E.mw] = S("4200"); });
    eq("over 60 %: elevated, amber", [r.el.dirState.textContent, r.el.dirVal.style.color], ["ELEVATED", WARN_C]);
    // 95 %: past the 85 % edge's fade, so solid red (90 % would still tint amber).
    rerender(r, (s) => { s[E.mw] = S("5700"); });
    eq("over 85 %: heavy, red", [r.el.dirState.textContent, r.el.dirVal.style.color], ["HEAVY", BAD_C]);
    rerender(r, (s) => { s[E.mw] = S("6600"); });
    eq("past the breaker: overload, marker pinned", [r.el.dirState.textContent, r.el.dirMark.style.left], ["OVERLOAD", "100.00%"]);
    rerender(r, (s) => { s[E.mw] = S("0"); });
    eq("grid down, 0 W: the run stands still", r.el.runDir.style._props["--play"], "paused");
    rerender(r, (s) => { s[E.mw] = S("unavailable"); });
    check("meter unavailable: still shown, no data", !r.el.dirTile.hidden && r.el.dirState.textContent === "NO DATA");
    eq("...dash and marker at 0", [r.el.dirVal.textContent, r.el.dirMark.style.left], ["—W", "0.00%"]);

    const r3 = mk(Object.assign(base(), { [E.mw]: S("1000") }), { max_meter_w: 4000 });
    eq("max_meter_w moves the scale", r3.el.dirTile.querySelectorAll(".ticks span").map((n) => n.textContent), ["0", "2400", "4000"]);
    eq("...and the share", r3.el.dirSub.textContent, "25.0 % of the 4000 W breaker");
    throws("max_meter_w validated", () => r3.c.setConfig({ max_meter_w: 0 }), /max_meter_w must be a positive/);

    // Layout: under Grid on a wide card; stacked last, with no run, on a phone.
    const css = r.c.shadowRoot.querySelector("style").textContent;
    check("wide: Meter in column 1, under Grid", css.indexOf(".battrun > .direct, .battwrap > .direct { grid-column: 1; }") >= 0);
    const narrow = css.slice(css.indexOf("@container pmcard (max-width: 900px)"));
    check("narrow: its run is dropped", narrow.indexOf(".battrun > .direct { display: none; }") >= 0);
    check("narrow: Meter comes after Battery",
      narrow.indexOf(".battwrap > .t-batt { order: 1; }") >= 0 && narrow.indexOf(".battwrap > .direct { order: 2; }") >= 0);
    check("narrow: no fixed grid row", narrow.indexOf("grid-row: auto;") >= 0);
  }

  /* --- battery tile ----------------------------------------------------------- */
  group = "inverter/battery: ";
  {
    const r = mk(Object.assign(base(), { [E.bw]: S("500"), [E.cc]: S("18.5") }));
    eq("charging state", r.el.battState.textContent, "CHG · HEALTHY");
    eq("charging sub", r.el.battSub.textContent, "26.8 V · 500 W in · 18.5 A");
    eq("charging links the charge current", r.el.battSub.getAttribute("data-more"), E.cc);
    eq("battery run forwards", r.el.runBatt.style._props["--dir"], "normal");
    rerender(r, (s) => { s[E.bw] = S("-300"); s[E.dc] = S("11.2"); s[E.soc] = S("15"); });
    eq("discharging state", r.el.battState.textContent, "DIS · CRITICAL");
    eq("discharging sub", r.el.battSub.textContent, "26.8 V · -300 W out · 11.2 A");
    eq("discharging links the discharge current", r.el.battSub.getAttribute("data-more"), E.dc);
    eq("battery run reversed", r.el.runBatt.style._props["--dir"], "reverse");
    // 15 % is inside the 20 % edge's fade: a quarter of the way to amber.
    eq("critical soc mostly red", r.el.socVal.style.color, "#B86B56");
    rerender(r, (s) => { s[E.bw] = S("-2"); });
    eq("-2 W is idle", r.el.battState.textContent, "IDLE · CRITICAL");
    rerender(r, (s) => { s[E.bw] = S("800"); s[E.cc] = S("0"); });
    eq("charging with a zero current: no amps", r.el.battSub.textContent, "26.8 V · 800 W in");
    eq("...and links the voltage", r.el.battSub.getAttribute("data-more"), E.bv);
    rerender(r, (s) => { s[E.cc] = S("unavailable"); });
    eq("charging with the current unavailable", r.el.battSub.textContent, "26.8 V · 800 W in");
    rerender(r, (s) => { s[E.soc] = S("100"); });
    eq("100 %", [r.el.socVal.textContent, r.el.socFill.style.width, r.el.battState.textContent], ["100%", "100%", "CHG · FULL"]);
    rerender(r, (s) => { s[E.soc] = S("0"); });
    eq("0 %", [r.el.socVal.textContent, r.el.socFill.style.width], ["0%", "0%"]);
    rerender(r, (s) => { s[E.soc] = S("unknown"); });
    eq("unknown soc", [r.el.socVal.textContent, r.el.socFill.style.width, r.el.battState.textContent],
      ["—%", "0%", "CHG · NO DATA"]);
    eq("unknown soc colour", r.el.socFill.style._props["--fc"], "#5C616B");

    rerender(r, (s) => { s[E.soc] = S("104"); });
    eq("SOC fill is clamped to 0..100 %, as the battery card's", r.el.socFill.style.width, "100%");
    rerender(r, (s) => { s[E.soc] = S("-2"); });
    eq("a negative SOC glitch draws an empty bar, not an invalid CSS width", r.el.socFill.style.width, "0%");

    rerender(r, (s) => { s[E.lp] = S("150"); });
    eq("load mark clamps high", r.el.loadMark.style.left, "100.00%");
    eq("overload word", r.el.loadState.textContent, "OVERLOAD");
    rerender(r, (s) => { s[E.lp] = S("-5"); });
    eq("load mark clamps low", r.el.loadMark.style.left, "0.00%");
    rerender(r, (s) => { s[E.gv] = S("275"); });
    eq("grid mark clamps high", r.el.gridMark.style.left, "100.00%");
    eq("overvoltage word", r.el.gridState.textContent, "OVERVOLTAGE");
  }

  /* --- fingerprint ------------------------------------------------------------ */
  group = "inverter/fingerprint: ";
  {
    const seven = localIso(7, 0);
    const st = base();
    st[E.ad] = S("on");
    st[E.aplan] = S("charging", { current: 20, until: seven, reason: "a" });
    const r = mk(st);
    const p0 = r.c._fingerprint();

    // An unrelated entity changing does not re-patch.
    r.el.gridState.textContent = "SENTINEL";
    rerender(r, (s) => { s["sensor.kitchen_temperature"] = S("22"); });
    eq("unrelated change: no re-patch", r.el.gridState.textContent, "SENTINEL");
    eq("unrelated change: same print", r.c._fingerprint(), p0);
    // ...but the flow runs are always written.
    rerender(r, (s) => { s[E.gp] = S("0"); });
    eq("grid power is in the print, flow idles", r.el.runGrid.style._props["--play"], "paused");

    const changes = [
      ["adaptive current", (s) => { s[E.aplan] = S("charging", { current: 30, until: seven, reason: "a" }); }],
      ["adaptive until", (s) => { s[E.aplan] = S("charging", { current: 30, until: localIso(6, 30), reason: "a" }); }],
      ["adaptive reason", (s) => { s[E.aplan] = S("charging", { current: 30, until: localIso(6, 30), reason: "b" }); }],
      ["adaptive plan state", (s) => { s[E.aplan] = S("full", { current: 2, reason: "b" }); }],
      ["adaptive boolean", (s) => { s[E.ad] = S("off"); }],
      ["pre-charge plan state", (s) => { s[E.pplan] = S("charging", { current: 30, until: seven }); }],
      ["pre-charge current", (s) => { s[E.pplan] = S("charging", { current: 40, until: seven }); }],
      ["pre-charge until", (s) => { s[E.pplan] = S("charging", { current: 40, until: localIso(8, 0) }); }],
      ["a chip switch", (s) => { s[E.night] = S("on"); }],
    ];
    changes.forEach(([name, fn]) => {
      const before = r.c._fingerprint();
      rerender(r, fn);
      check(name + " changes the print", r.c._fingerprint() !== before);
    });
    rerender(r, (s) => { s[E.ad] = S("on"); s[E.aplan] = S("charging", { current: 20, until: seven, reason: "a" }); });
    eq("sub-label after attr changes", r.el.chipAdSub2.textContent, "20 A → 07:00");
    rerender(r, (s) => { s[E.aplan] = S("charging", { current: 25, until: seven, reason: "a" }); });
    eq("an attribute-only change reaches the sub-label", r.el.chipAdSub2.textContent, "25 A → 07:00");
    rerender(r, (s) => { s[E.aplan] = S("charging", { current: 25, until: seven, reason: "behind" }); });
    eq("a reason-only change reaches the tooltip", head(r.el.chipAd2.dataset.tip), "Adaptive night charge — on · charging: behind");

    // The pre-charge reason is in the print too.
    rerender(r, (s) => {
      s[E.pre] = S("on", { friendly_name: "P" });
      s[E.pplan] = S("charging", { current: 30, until: seven, reason: "outage at 10:00" });
    });
    rerender(r, (s) => { s[E.pplan] = S("charging", { current: 30, until: seven, reason: "outage moved to 11:00" }); });
    check("a pre-charge reason-only change refreshes the Pre-charge tooltip",
      r.el.chipPc2.dataset.tip.indexOf("outage moved to 11:00") >= 0, "title still " + JSON.stringify(r.el.chipPc2.dataset.tip));
  }

  /* --- nothing reporting ------------------------------------------------------ */
  group = "inverter/unknown: ";
  for (const variant of ["empty states", "all unavailable", "garbage numbers"]) {
    let st = {};
    if (variant !== "empty states") {
      st = base();
      Object.keys(st).forEach((k) => {
        st[k] = S(variant === "all unavailable" ? "unavailable" : "NaN", {});
      });
    }
    let r;
    noThrow(variant + ": renders", () => { r = mk(st); });
    if (!r) continue;
    const el = r.el;
    const v = variant + ": ";
    eq(v + "uptime", el.uptime.textContent, "—");
    eq(v + "mode", el.mode.textContent, "Grid connected · " + (variant === "empty states" ? "unknown" : variant === "all unavailable" ? "unavailable" : "NaN"));
    eq(v + "grid value", el.gridVal.textContent, "—V");
    eq(v + "grid word", el.gridState.textContent, "NO DATA");
    eq(v + "grid sub", el.gridSub.textContent, "— Hz · — W in");
    eq(v + "grid mark", el.gridMark.style.left, "0.00%");
    eq(v + "inverter word", el.invState.textContent, "NO DATA");
    eq(v + "load", [el.loadVal.textContent, el.loadState.textContent, el.loadSub.textContent],
      ["—W", "NO DATA", "— % of 2400 W"]);
    eq(v + "battery", [el.socVal.textContent, el.battState.textContent, el.battSub.textContent],
      ["—%", "IDLE · NO DATA", "— V · — W idle"]);
    check(v + "selects disabled", el.maxChg.disabled && el.prio.disabled && el.acMode.disabled);
    eq(v + "energy", el.eval3.textContent, "— kWh");
    check(v + "no chip on", [0, 1, 2].every((i) => !el["chip" + i].classList.contains("on")));
    check(v + "no icon lit", ["Nt", "Ad", "Pc"].every((k) => !el["chip" + k + "2"].classList.contains("on")));
    check(v + "adaptive dimmed", el.chipAd2.classList.contains("dis"));
    eq(v + "subs empty", [el.chipPcSub2.textContent, el.chipAdSub2.textContent], ["", ""]);
    check(v + "no countdown", el.ret.hidden);
    eq(v + "flows idle", [el.runGrid, el.runLoad, el.runBatt].map((n) => n.style._props["--play"]), ["paused", "paused", "paused"]);
  }
  noThrow("hass with no states map", () => { const c = new Card(); c.setConfig({}); c.hass = { callWS: async () => ({}) }; });

  /* --- blocks and re-config --------------------------------------------------- */
  group = "inverter/blocks: ";
  {
    const one = (blocks) => mk(base(), { blocks: blocks });
    let r = one(["header"]);
    check("header only: chips, no tiles, no chart", !!r.el.chip0 && !r.el.gridVal && !r.el.chLine && !r.el.maxChg);
    r = one(["flow"]);
    check("flow only: tiles, no chips", !!r.el.gridVal && !r.el.chip0 && !r.el.maxChg);
    eq("flow only still patches", r.el.socVal.textContent, "80%");
    r = one(["controls"]);
    check("controls only: selects", !!r.el.maxChg && !r.el.gridVal);
    r = one(["history"]);
    check("history only: chart", !!r.el.chLine && !r.el.chip0);
    check("history foot text", r.c.shadowRoot.querySelector(".foot").textContent.indexOf("Drag the chart") >= 0);
    r = one(["header"]);
    check("no history: no drag hint", r.c.shadowRoot.querySelector(".foot").textContent.indexOf("Drag") < 0);

    // setConfig after hass rebuilds.
    await flush();
    takeUnhandled();
    r = mk(base());
    r.c.setConfig({ blocks: ["header"] });
    check("re-config rebuilds", !r.c._el.gridVal && !!r.c._el.chip0);
    check("re-config leaves no stale tile in the shadow root", !r.c.shadowRoot.querySelector(".tile"));
    await flush();
    const u = takeUnhandled();
    check("re-config to a layout without history while a history fetch is in flight does not throw",
      u.length === 0, u.length ? "unhandled rejection: " + (u[0] && u[0].message) : "");
  }

  /* --- the chart path, briefly ---------------------------------------------- */
  group = "inverter/chart: ";
  {
    let r = mk(base());
    await flush();
    eq("first fetch is raw history for grid voltage", r.h.ws[0] && [r.h.ws[0].type, r.h.ws[0].entity_ids], ["history/history_during_period", [E.gv]]);
    eq("empty history says so", r.el.chNote.textContent, "no history recorded");
    check("note shown", r.el.chNote.classList.contains("show"));

    const now = Date.now();
    r = mk(base(), {}, { callWS: () => ({ [E.gv]: [0, 1, 2, 3].map((i) => ({ s: String(228 + i), lu: (now - (20 - i * 5) * 60000) / 1000 })) }) });
    await flush();
    check("points: note hidden", !r.el.chNote.classList.contains("show"));
    check("points: a line is drawn", (r.el.chLine.getAttribute("d") || "").indexOf("M") === 0);
    const stats = r.el.stats.querySelectorAll(".stat").map((s) => s.textContent);
    eq("points: Now/Min/Max/Mean", stats.map((t) => t.replace(/[\d.]+ V$/, "")), ["Now", "Min", "Max", "Mean"]);
    eq("points: Now is the live state", stats[0], "Now230.0 V");
    eq("points: Min", stats[1], "Min228.0 V");
    eq("points: Max", stats[2], "Max231.0 V");
    eq("points: a stat's tooltip names it and its value",
      head(r.el.stats.querySelectorAll(".stat")[1].getAttribute("data-tip")), "Min — 228.0 V");
    eq("points: the window's tooltip follows its label", head(r.el.chWin.dataset.tip), "Window — last 30 minutes");
    eq("points: line in the band colour", r.el.chLine.getAttribute("stroke"), OK_C);

    r = mk(base(), {}, { callWS: () => { throw new Error("boom"); } });
    await flush();
    eq("a failing recorder is reported", r.el.chNote.textContent, "history unavailable — boom");

    const c = new Card();
    c.setConfig({});
    eq("_presetFor 10 min", c._presetFor(10 * 60000), "30m");
    eq("_presetFor 2 h", c._presetFor(2 * 3600000), "6h");
    eq("_presetFor 8 h", c._presetFor(8 * 3600000), "12h");
    eq("_presetFor 18 h", c._presetFor(18 * 3600000), "24h");
    eq("_presetFor beyond the longest", c._presetFor(400 * 3600000), "14d");
    c._setView(Date.now() - 1000, Date.now());
    check("_setView widens to a minute", c._view.end - c._view.start >= 59999);
    check("_setView at now follows", c._view.follow === true);
  }
}

/* ========================================================================== */
/* 2. jkbms-battery-console-card.js                                           */
/* ========================================================================== */

async function batterySuite() {
  const L = loadCard("jkbms-battery-console-card.js");
  const Card = L.Card;
  const OK = "#589569", WARN = "#ae8446", BAD = "#bb635b", MUTED = "#6E737E", TXT = "#E8EAED", TXT2 = "#9AA0AB";

  const E = {
    soc: "sensor.jkbms_gateway_bms_state_of_charge",
    cap: "sensor.jkbms_gateway_bms_capacity_remaining",
    v: "sensor.jkbms_gateway_bms_total_voltage",
    a: "sensor.jkbms_gateway_bms_current",
    w: "sensor.jkbms_gateway_bms_power",
    cmin: "sensor.jkbms_gateway_bms_min_cell_voltage",
    cmax: "sensor.jkbms_gateway_bms_max_cell_voltage",
    d: "sensor.jkbms_gateway_bms_delta_cell_voltage",
    t1: "sensor.jkbms_gateway_bms_temp_1_battery",
    t2: "sensor.jkbms_gateway_bms_temp_2_battery",
    ttf: "sensor.battery_time_to_full",
    rtl: "sensor.battery_runtime_remaining",
    cc: "sensor.powmr_inverter_battery_charge_current",
    dc: "sensor.powmr_inverter_battery_discharge_current",
    iv: "sensor.powmr_inverter_battery_voltage_inverter",
    prio: "select.powmr_inverter_power_priority",
    swc: "switch.powmr_inverter_ac_charging_enabled",
    swd: "switch.powmr_inverter_bms_discharging_switch",
    swb: "switch.powmr_inverter_bms_balancer_switch",
  };
  const cell = (i) => "sensor.jkbms_gateway_bms_cell_" + i;

  function base(cells) {
    const st = {
      [E.soc]: S("55"), [E.cap]: S("140.123"), [E.v]: S("26.8"), [E.a]: S("0"), [E.w]: S("0"),
      [E.cmin]: S("3.349"), [E.cmax]: S("3.351"), [E.d]: S("0.002"), [E.t1]: S("25"), [E.t2]: S("26.5"),
      [E.ttf]: S("unknown"), [E.rtl]: S("unknown"), [E.cc]: S("0"), [E.dc]: S("0"), [E.iv]: S("26.9"),
      [E.prio]: S("SBU"),
      [E.swc]: S("on", { friendly_name: "AC charging" }),
      [E.swd]: S("on", { friendly_name: "Discharging" }),
      [E.swb]: S("on", { friendly_name: "Balancer" }),
    };
    (cells || [3.35, 3.35, 3.35, 3.35, 3.35, 3.35, 3.35, 3.35]).forEach((v, i) => {
      if (v !== undefined) st[cell(i + 1)] = S(v === null ? "unavailable" : String(v));
    });
    return st;
  }

  function mk(states, config) {
    const c = new Card();
    c.setConfig(config || {});
    const h = mkHass(states);
    c.hass = h;
    return { c: c, h: h, el: c._el };
  }
  function rerender(r, mutate) {
    const st = Object.assign({}, r.h.states);
    mutate(st);
    r.h.states = st;
    r.c.hass = Object.assign({}, r.h, { states: st });
  }

  group = "battery/config: ";
  {
    const c = new Card();
    eq("card size before config", c.getCardSize(), 40);
    c.setConfig({});
    eq("card size, all blocks", c.getCardSize(), 39);
    throws("cells empty", () => c.setConfig({ cells: [] }), /cells must be a non-empty list/);
    throws("cells not a list", () => c.setConfig({ cells: "sensor.a" }), /cells must be a non-empty list/);
    throws("cell not an entity", () => c.setConfig({ cells: ["sensor.a", "cell2"] }), /got cell2/);
    throws("cell not a string", () => c.setConfig({ cells: [7] }), /got 7/);
    throws("capacity 0", () => c.setConfig({ pack_capacity_ah: 0 }), /pack_capacity_ah/);
    throws("max current negative", () => c.setConfig({ max_current_a: -1 }), /max_current_a/);
    throws("max power text", () => c.setConfig({ max_power_w: "lots" }), /max_power_w/);
    throws("unknown block", () => c.setConfig({ blocks: ["pack", "solar"] }), /unknown block\(s\) solar/);
    throws("empty blocks", () => c.setConfig({ blocks: [] }), /non-empty/);
    throws("entity typo", () => c.setConfig({ soc: "soc" }), /soc must be an entity id/);
    throws("switch override typo", () => c.setConfig({ sw_balancer: "balancer" }), /sw_balancer/);
    c.setConfig({ pack_capacity_ah: "300" });
    eq("capacity string coerced", c._config.pack_capacity_ah, 300);
  }

  group = "battery/bands: ";
  {
    const c = new Card();
    c.setConfig({});
    [[null, "NO DATA"], [19.9, "CRITICAL"], [20, "MODERATE"], [69.9, "MODERATE"], [70, "NOMINAL"], [94.9, "NOMINAL"],
      [95, "FULL"]].forEach(([v, w]) => eq("_socLabel(" + v + ")", c._socLabel(v), w));
    eq("_socColor null", c._socColor(null), MUTED);
    [[null, "NO DATA"], [2.8999, "UNDERVOLTAGE"], [2.9, "LOW"], [3.0999, "LOW"], [3.1, "NOMINAL"], [3.5, "NOMINAL"],
      [3.5001, "HIGH"], [3.6, "HIGH"], [3.6001, "OVERVOLTAGE"]].forEach(([v, w]) => eq("_cellLabel(" + v + ")", c._cellLabel(v), w));
    // Colours fade across each edge (card-ramp.js): solid inside a band, half
    // of each on the edge. The words above still snap on the edge.
    const RA = "#B57451", AG = "#838D58"; // red/amber and amber/green, half-half
    [[null, MUTED], [2.8, BAD], [2.84, BAD], [2.9, RA], [2.96, WARN], [3.04, WARN], [3.1, AG], [3.16, OK],
      [3.44, OK], [3.5, AG], [3.6, RA], [3.66, BAD]]
      .forEach(([v, w]) => eq("_cellColor(" + v + ")", c._cellColor(v), w));
    [[null, MUTED], [0, OK], [0.005, OK], [0.02, AG], [0.035, WARN], [0.05, RA], [0.065, BAD]]
      .forEach(([v, w]) => eq("_deltaColor(" + v + ")", c._deltaColor(v), w));
    [[null, MUTED], [-10, BAD], [0, RA], [5, WARN], [10, AG], [25, OK], [40, AG], [45, WARN], [50, RA], [60, BAD]]
      .forEach(([v, w]) => eq("_tempColor(" + v + ")", c._tempColor(v), w));
    [[null, MUTED], [0, OK], [50, OK], [100, AG], [130, WARN], [-130, WARN], [-160, RA], [200, BAD], [500, BAD]]
      .forEach(([v, w]) => eq("_currentColor(" + v + ") of 200 A", c._currentColor(v), w));
    eq("colour moves every millivolt", c._cellColor(3.12) !== c._cellColor(3.13), true);
    eq("_cellOk", [2.95, 3.1, 3.3, 3.5, 3.51, null].map((v) => c._cellOk(v)), [false, true, true, true, false, false]);
    eq("_cellPct floor", c._cellPct(2.5), 0);
    eq("_cellPct ceiling", c._cellPct(4), 100);
    eq("_cellPct null", c._cellPct(null), 0);
    eq("_scale delta to mV", c._scale({ mul: 1000 }, 0.0123), 12.3);
    eq("_scale passthrough", c._scale({}, 5), 5);
    eq("capacity track fades where the paint does", c._meterSpecs()[0].track,
      "linear-gradient(90deg,#5c2f2a 0%,#5c2f2a 10.00%,#6b5520 30.00%,#6b5520 60.00%,#245c40 80.00%,#245c40 100%)");
  }

  group = "battery/activity: ";
  {
    const c = new Card();
    c.setConfig({});
    const at = (w, d) => { c._hass = mkHass({ [E.w]: S(w), [E.d]: S(d) }); };
    at("2", "0"); eq("_dir 2 W idle", c._dir(), 0);
    at("2.1", "0"); eq("_dir charging", c._dir(), 1);
    at("-2.1", "0"); eq("_dir discharging", c._dir(), -1);
    at("unavailable", "0"); eq("_dir unknown is idle", c._dir(), 0);
    at("500", "0");
    eq("charge active", c._activity("charge", true), { color: OK, word: "charging now" });
    eq("discharge idle while charging", c._activity("discharge", true), null);
    eq("charge activity ignores the switch", c._activity("charge", false), { color: OK, word: "charging now" });
    at("-500", "0.0101");
    eq("discharge active", c._activity("discharge", true), { color: OK, word: "discharging now" });
    eq("balance off: nothing", c._activity("balance", false), null);
    eq("balance 10.1 mV", c._activity("balance", true), { color: OK, word: "balancing 10.1 mV spread" });
    at("0", "0.010");
    eq("balance exactly 10 mV waits", c._activity("balance", true), null);
    at("0", "0.0201");
    eq("balance past 20 mV turns amber", c._activity("balance", true), { color: WARN, word: "balancing 20.1 mV spread" });
    at("0", "unknown");
    eq("balance spread unknown", c._activity("balance", true), null);
    eq("unknown kind", c._activity("pv", true), null);
    eq("idle word off", c._idleWord("charge", false), "switched off");
    eq("idle word charge", c._idleWord("charge", true), "enabled, not charging");
    eq("idle word discharge", c._idleWord("discharge", true), "enabled, not discharging");
    eq("idle word balance unknown", c._idleWord("balance", true), "enabled, spread unknown");
    at("0", "0.004");
    eq("idle word balance level", c._idleWord("balance", true), "enabled, cells level (4.0 mV)");
    eq("idle word other", c._idleWord("pv", true), "enabled");
  }

  group = "battery/hours: ";
  {
    const c = new Card();
    c.setConfig({});
    const h = (s) => { c._hass = mkHass({ "sensor.h": S(s) }); return c._hours("sensor.h"); };
    eq("unknown is printed", h("unknown"), { text: "unknown", known: false });
    eq("unavailable is printed", h("unavailable"), { text: "unavailable", known: false });
    eq("garbage is a dash", h("soon"), { text: "—", known: false });
    eq("0", h("0"), { text: "0m", known: true });
    eq("under a minute", h("0.01"), { text: "0m", known: true });
    eq("30 min", h("0.5"), { text: "30m", known: true });
    eq("59.94 min rounds to 1h 0m", h("0.999"), { text: "1h 0m", known: true });
    eq("2.5 h", h("2.5"), { text: "2h 30m", known: true });
    eq("98.9 h is still an estimate", h("98.9"), { text: "98h 54m", known: true });
    eq("99 h is the sensor's cap: 99h+", h("99"), { text: "99h+", known: true, capped: true });
    eq("200 h (an unclamped sensor) is 99h+ too", h("200"), { text: "99h+", known: true, capped: true });
    eq("negative reads as 0m", h("-1"), { text: "0m", known: true });
    c._hass = mkHass({});
    eq("missing sensor is 'unknown'", c._hours("sensor.h"), { text: "unknown", known: false });

    eq("_clockAfter null", c._clockAfter(null), "");
    eq("_clockAfter NaN", c._clockAfter(NaN), "");
    eq("_clockAfter Infinity", c._clockAfter(Infinity), "");
    eq("_clockAfter negative", c._clockAfter(-1), "");
    eq("_clockAfter a year and a bit", c._clockAfter(24 * 365 + 1), "");
    check("_clockAfter 0 is a full stamp", /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(c._clockAfter(0)), c._clockAfter(0));
    const then = new Date(Date.now() + 1.5 * 3600000);
    const p = (n) => String(n).padStart(2, "0");
    const want = then.getFullYear() + "-" + p(then.getMonth() + 1) + "-" + p(then.getDate()) + " " + p(then.getHours()) + ":" + p(then.getMinutes());
    eq("_clockAfter 1.5 h", c._clockAfter(1.5), want);
  }

  group = "battery/meters: ";
  {
    const c = new Card();
    c.setConfig({});
    const m = c._meterSpecs();
    eq("amp ticks", m[1].ticks.map((t) => t[0]), ["−200", "−100", "0", "+100", "+200 A"]);
    eq("volt ticks for 8S", m[2].ticks.map((t) => t[0]), ["23.2", "24.8", "28.0", "28.8 V"]);
    c.setConfig({ max_current_a: 150, cells: [cell(1), cell(2), cell(3), cell(4)] });
    const m2 = c._meterSpecs();
    eq("amp ticks follow the ceiling", m2[1].ticks.map((t) => t[0]), ["−150", "−75", "0", "+75", "+150 A"]);
    eq("volt ticks for 4S", m2[2].ticks.map((t) => t[0]), ["11.6", "12.4", "14.0", "14.4 V"]);
  }

  group = "battery/render: ";
  {
    const r = mk(base());
    const el = r.el;
    check("built", r.c._built);
    eq("kicker", r.c.shadowRoot.querySelector(".kicker span").textContent, "LiFePO4 · 8S 280AH");
    eq("capacity meter", [el.mState0.textContent, el.mVal0.textContent, el.mUnit0.textContent], ["MODERATE", "55", "%"]);
    eq("capacity sub", el.mSub0.textContent, "140.123 / 280.000 Ah remaining");
    eq("capacity fill", el.mFill0.style.width, "55.00%");
    eq("current idle", [el.mState1.textContent, el.mVal1.textContent], ["IDLE", "0.00"]);
    eq("current idle sub drops the C-rate", el.mSub1.textContent, "idle · 0.0 W");
    eq("current fill empty at centre", [el.mFill1.style.left, el.mFill1.style.width], ["50.00%", "0.00%"]);
    eq("voltage meter", [el.mState2.textContent, el.mVal2.textContent], ["NOMINAL", "26.800"]);
    eq("voltage sub", el.mSub2.textContent, "3.350 V/cell · 8S · inverter reads 26.90 V");
    eq("bus idle", [el.busState.textContent, el.busIn.textContent, el.busOut.textContent], ["IDLE", "0.0", "0.0"]);
    eq("bus out sub idle", el.busOutSub.textContent, "W out · DC load idle");
    eq("bus sub", el.busSub.textContent, "sbu · AC charge");
    check("pack not lit while idle", !el.packCard.classList.contains("lit"));
    eq("pack sub", el.packSub.textContent, "8 cells in series · all within tolerance");
    eq("cell mean", el.cvMean.textContent, "3.3500 V");
    eq("min/max/delta", [el.cvMin.textContent, el.cvMax.textContent, el.cvDelta.textContent], ["3.349 V", "3.351 V", "2.0 mV"]);
    eq("level pack: 3 mV axis", [el.cvAxTop.textContent, el.cvAxBot.textContent], ["+3 mV", "−3 mV"]);
    eq("level pack: every bar at the 4% floor, one way", [el.cvUp0.style.height, el.cvDown0.style.height].sort(), ["0.00%", "4.00%"]);
    eq("timing unknown", [el.ttf.textContent, el.rtl.textContent, el.ttfAt.textContent, el.rtlAt.textContent],
      ["unknown", "unknown", "", ""]);
    eq("temps", [el.tVal0.textContent, el.tVal1.textContent], ["25.0 °C", "26.5 °C"]);
    eq("temp fill", el.tFill0.style.width, "41.67%");
    eq("temp colour", el.tVal0.style.color, OK);
    check("chips on", [0, 1, 2].every((i) => el["chip" + i].classList.contains("on")));
    check("no activity while idle and level", [0, 1, 2].every((i) => !el["dot" + i].classList.contains("live")));
    eq("charge chip title", el.chip0.dataset.tip.split("\n")[0], "AC charging — on · enabled, not charging");
    eq("balancer chip title", el.chip2.dataset.tip.split("\n")[0], "Balancer — on · enabled, cells level (2.0 mV)");
    check("chip title carries a description and an example",
      el.chip2.dataset.tip.split("\n").length >= 3 && el.chip2.dataset.tip.split("\n")[2].indexOf("E.g. ") === 0, el.chip2.dataset.tip);
    check("chip icon and dot inherit the chip's title, and keep their aria-labels",
      ["ic", "dw"].every((k) => {
        const n = el.chip0.querySelector("." + k);
        return n.getAttribute("data-tip") === null && n.getAttribute("aria-label") === "Toggle Charging";
      }));
    eq("meter tooltip line 1", el.meter0.dataset.tip.split("\n")[0], "Capacity — 55 % · MODERATE");
    eq("deviation bar tooltip line 1", el.cvBar0.dataset.tip.split("\n")[0], "C1 — +0.0 mV from the mean");
    eq("rails idle", [el.railBus.style._props["--play"], el.railPack.style._props["--play"]], ["paused", "paused"]);
  }

  group = "battery/fx: ";
  {
    // No fx key -- every real dashboard: no effect node, no effect style.
    let r = mk(Object.assign(base(), { [E.a]: S("60"), [E.w]: S("1600") }));
    const html = () => r.c.shadowRoot.innerHTML;
    check("off: no effect styles", !html().includes("fx-shim") && !html().includes("fxShimmer"));
    eq("off: no effect nodes", [!!r.el.fxShim, !!r.el.fxDot, !!r.el.fxStop0], [false, false, false]);
    throws("unknown effect", () => new Card().setConfig({ fx: ["sparkle"] }), /unknown fx sparkle/);

    throws("the dropped odometer", () => new Card().setConfig({ fx: ["odometer"] }), /unknown fx odometer/);

    // As lovelace.dashboard_inverter.json lists them.
    const ALL = ["power_glow", "liquid_soc", "balance_pulse", "chart_polish"];
    r = mk(Object.assign(base(), { [E.a]: S("60"), [E.w]: S("1600") }), { fx: ALL });
    check("on: effect styles", html().includes("fx-shim") && html().includes("fxShimmer"));
    eq("numbers stay plain text", [r.el.mVal0.innerHTML, r.el.busIn.innerHTML], ["55", "1600.0"]);
    eq("glow: full at max_power_w", r.el.busCard.style.getPropertyValue("--fxg"), "1.000");
    check("liquid: shimmer while charging", r.el.fxShim.classList.contains("on"));
    rerender(r, (st) => { st[E.a] = S("-20"); st[E.w] = S("-400"); });
    check("liquid: no shimmer while draining", !r.el.fxShim.classList.contains("on"));
    eq("glow: a quarter at 400 W", r.el.packCard.style.getPropertyValue("--fxg"), "0.250");

    // Balancer on, 25 mV spread: the top cells pulse.
    const cells = [3.402, 3.39, 3.385, 3.38, 3.377, 3.38, 3.4, 3.39];
    r = mk(Object.assign(base(cells), { [E.d]: S("0.025"), [E.cmax]: S("3.402") }), { fx: ALL });
    eq("balancing: the top cells pulse (within 2 mV)",
      cells.map((_v, i) => r.el["pcellWrap" + i].classList.contains("fx-bal")),
      [true, false, false, false, false, false, true, false]);
    r = mk(Object.assign(base(cells), { [E.d]: S("0.025"), [E.swb]: S("off") }), { fx: ALL });
    check("balancer off: nothing pulses",
      cells.every((_v, i) => !r.el["pcellWrap" + i].classList.contains("fx-bal")));
    r = mk(Object.assign(base(cells), { [E.d]: S("0.025") }), { fx: ["liquid_soc"] });
    check("balance_pulse not listed: nothing pulses",
      cells.every((_v, i) => !r.el["pcellWrap" + i].classList.contains("fx-bal")));
    eq("power_glow not listed: no --fxg", r.el.busCard.style.getPropertyValue("--fxg"), "");

  }

  group = "battery/rate: ";
  {
    const c = new Card();
    c.setConfig({});
    eq("60 A -> 2m 48s", c._perPercent(60), "2m 48s");
    eq("-6.5 A -> 25m 51s", c._perPercent(-6.5), "25m 51s");
    eq("2 A -> 1h 24m", c._perPercent(2), "1h 24m");
    eq("0.2 A -> 14h 00m", c._perPercent(0.2), "14h 00m");
    eq("0.19 A -> nothing (noise)", c._perPercent(0.19), null);
    eq("0 A -> nothing", c._perPercent(0), null);
    eq("no reading -> nothing", c._perPercent(null), null);
    const idle = mk(Object.assign(base(), { [E.a]: S("0.1"), [E.w]: S("2") }));
    eq("idle: both lines empty", [idle.el.ttfRate.textContent, idle.el.rtlRate.textContent], ["", ""]);
  }

  group = "battery/flow: ";
  {
    const r = mk(Object.assign(base(), { [E.a]: S("-50"), [E.w]: S("-1300"), [E.dc]: S("48.5"), [E.rtl]: S("2.5"), [E.ttf]: S("3") }));
    const el = r.el;
    eq("discharging meter", [el.mState1.textContent, el.mState1.style.color], ["DIS", TXT2]);
    eq("discharging sub: magnitude and C-rate", el.mSub1.textContent, "discharging at 0.18 C · 1300.0 W");
    eq("discharging fill left of centre", [el.mFill1.style.left, el.mFill1.style.width], ["37.50%", "12.50%"]);
    eq("bus discharging", [el.busState.textContent, el.busIn.textContent, el.busOut.textContent], ["DISCHARGING", "0.0", "1300.0"]);
    eq("bus out colour", el.busOut.style.color, TXT);
    eq("inverter current shown", el.busOutSub.textContent, "W out · inverter 48.5 A");
    check("pack lit", el.packCard.classList.contains("lit"));
    eq("rails reversed", el.railBus.style._props["--dir"], "reverse");
    eq("runtime green while draining", el.rtl.style.color, OK);
    check("runtime clock shown", /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(el.rtlAt.textContent), el.rtlAt.textContent);
    eq("time to full grey while draining", el.ttf.style.color, MUTED);
    eq("no 'full at' clock while draining", el.ttfAt.textContent, "");
    eq("rate: -50 A loses 1% every 3m 22s", el.rtlRate.textContent, "−1% every 3m 22s");
    eq("rate: no charge line while draining", el.ttfRate.textContent, "");
    eq("discharge chip lit", el.dot1.classList.contains("live"), true);
    eq("discharge chip title", el.chip1.dataset.tip.split("\n")[0], "Discharging — on · discharging now");

    rerender(r, (s) => { s[E.a] = S("60"); s[E.w] = S("1600"); s[E.cc] = S("57"); });
    eq("charging meter", [el.mState1.textContent, el.mState1.style.color], ["CHG", OK]);
    eq("charging fill right of centre", [el.mFill1.style.left, el.mFill1.style.width], ["50.00%", "15.00%"]);
    eq("bus charging", [el.busState.textContent, el.busIn.textContent, el.busIn.style.color], ["CHARGING", "1600.0", OK]);
    eq("charge rail full speed", el.railPack.style._props["--dur"], "0.30s");
    eq("time to full green", el.ttf.style.color, OK);
    check("full-at clock shown", el.ttfAt.textContent !== "");
    eq("runtime clock hidden while charging", el.rtlAt.textContent, "");
    eq("rate: 60 A gains 1% every 2m 48s", el.ttfRate.textContent, "+1% every 2m 48s");
    eq("rate: no drain line while charging", el.rtlRate.textContent, "");
    rerender(r, (s) => { s[E.ttf] = S("99"); });
    eq("capped time to full reads 99h+, still green", [el.ttf.textContent, el.ttf.style.color], ["99h+", OK]);
    eq("capped time to full has no clock", el.ttfAt.textContent, "");
    rerender(r, (s) => { s[E.ttf] = S("3"); });
    check("rate: in the time-to-full tooltip", el.ttfTile.dataset.tip.includes("+1% every 2m 48s"),
      el.ttfTile.dataset.tip.split("\n")[0]);
    eq("charge chip lit", el.dot0.classList.contains("live"), true);
    eq("charge dot colour", el.dot0.style._props["--dc"], OK);

    rerender(r, (s) => { s[E.a] = S("300"); });
    eq("over-ceiling current clamps the fill", [el.mFill1.style.left, el.mFill1.style.width], ["50.00%", "50.00%"]);
    eq("over-ceiling current is red", el.mVal1.style.color, BAD);
    rerender(r, (s) => { s[E.a] = S("-999"); s[E.w] = S("-5000"); });
    eq("over-ceiling discharge clamps", [el.mFill1.style.left, el.mFill1.style.width], ["0.00%", "50.00%"]);

    rerender(r, (s) => { s[E.a] = S("unavailable"); s[E.w] = S("unavailable"); });
    eq("current unknown", [el.mState1.textContent, el.mVal1.textContent, el.mSub1.textContent],
      ["NO DATA", "—", "no reading · — W"]);
    eq("bus unknown", [el.busState.textContent, el.busIn.textContent, el.busOut.textContent], ["NO DATA", "—", "—"]);
    eq("rail idles with no reading", el.railBus.style._props["--play"], "paused");

    rerender(r, (s) => { s[E.swc] = S("off", { friendly_name: "AC charging" }); s[E.prio] = S("unavailable"); });
    eq("bus sub with charger off", el.busSub.textContent, "unavailable · AC charge off");
    eq("chip off title", el.chip0.dataset.tip.split("\n")[0], "AC charging — off · switched off");
  }

  group = "battery/soc: ";
  {
    const r = mk(base());
    const el = r.el;
    [["100", "100", "100.00%", "FULL"], ["0", "0", "0.00%", "CRITICAL"], ["120", "120", "100.00%", "FULL"],
      ["-5", "-5", "0.00%", "CRITICAL"], ["unknown", "—", "0.00%", "NO DATA"], ["NaN", "—", "0.00%", "NO DATA"]]
      .forEach(([s, val, w, word]) => {
        rerender(r, (st) => { st[E.soc] = S(s); });
        eq("soc " + s, [el.mVal0.textContent, el.mFill0.style.width, el.mState0.textContent], [val, w, word]);
      });
    rerender(r, (st) => { st[E.cap] = S("unavailable"); });
    eq("capacity unknown", el.mSub0.textContent, "— / 280.000 Ah remaining");

    const c = r.c;
    c._hass = mkHass({ [E.cap]: S("28"), [E.v]: S("29.0") });
    eq("cap band from capacity/nameplate (10 %)", c._seriesColor({ band: "cap" }), BAD);
    eq("pack band per cell (3.625 V), three quarters to red", c._seriesColor({ band: "pack" }), "#B86B56");
    c._hass = mkHass({});
    eq("bands with nothing known", [c._seriesColor({ band: "cap" }), c._seriesColor({ band: "pack" }),
      c._seriesColor({ band: "delta" }), c._seriesColor({ band: "temp", cfg: "temp_1" })], [MUTED, MUTED, MUTED, MUTED]);
    eq("no band keeps its colour", c._seriesColor({ color: "#123" }), "#123");
  }

  group = "battery/cells: ";
  {
    // One cell 200 mV high: the median holds, only that one is out.
    let r = mk(Object.assign(base([3.30, 3.30, 3.30, 3.50, 3.30, 3.30, 3.30, 3.30]), { [E.d]: S("0.2") }));
    let el = r.el;
    eq("one outlier: one cell out", el.packSub.textContent, "8 cells in series · 1 cell out of tolerance");
    eq("outlier bar is amber (in band but drifting)", el.pcell3.style.background, WARN);
    eq("neighbours stay green", el.pcell0.style.background, OK);
    eq("mean dragged up", el.cvMean.textContent, "3.3250 V");
    eq("deviation axis 200 mV", el.cvAxTop.textContent, "+200 mV");
    eq("outlier bar up", [el.cvUp3.style.height, el.cvDown3.style.height], ["87.50%", "0.00%"]);
    eq("others below the mean, down", [el.cvUp0.style.height, el.cvDown0.style.height], ["0.00%", "12.50%"]);
    eq("outlier volt label amber", el.cvVolt3.style.color, WARN);
    eq("green label prints in text colour", el.cvVolt0.style.color, TXT);
    eq("delta red", [el.cvDelta.textContent, el.cvDelta.style.color], ["200.0 mV", BAD]);
    eq("balancer amber", [el.dot2.classList.contains("live"), el.dot2.style._props["--dc"]], [true, WARN]);
    eq("cell tooltip", el.pcellWrap3.dataset.tip.split("\n")[0], "C4 — 3.500 V");

    // Out of band entirely.
    r = mk(base([3.30, 3.30, 3.30, 3.70, 3.30, 3.30, 2.85, 3.30]));
    el = r.el;
    eq("over and under: two out", el.packSub.textContent, "8 cells in series · 2 cells out of tolerance");
    eq("overvoltage bar red", el.pcell3.style.background, BAD);
    eq("bar height clamps", el.pcell3.style.height, "100.00%");

    // Missing cells are not failures.
    r = mk(base([3.30, 3.30, null, 3.30, 3.30, 3.30, 3.30, 3.30]));
    el = r.el;
    eq("an unavailable cell is not counted", el.packSub.textContent, "8 cells in series · all within tolerance");
    eq("its tooltip", el.pcellWrap2.dataset.tip.split("\n")[0], "C3 — no reading");
    eq("its bars are empty and muted", [el.cvUp2.style.height, el.cvDown2.style.height, el.cvUp2.style.background],
      ["0.00%", "0.00%", MUTED]);
    eq("its label", el.cvVolt2.textContent, "—");
    eq("its pack bar", [el.pcell2.style.height, el.pcell2.style.background], ["0.00%", MUTED]);

    r = mk(base([null, null, null, null, null, null, null, null]));
    el = r.el;
    eq("no cells at all", el.packSub.textContent, "8 cells in series · no cell data");
    eq("no mean", el.cvMean.textContent, "— V");
    eq("axis falls back to 3 mV", el.cvAxTop.textContent, "+3 mV");

    // Even count median, two drifting the same way.
    r = mk(base([3.30, 3.30, 3.30, 3.30, 3.30, 3.30, 3.33, 3.33]));
    eq("two at +30 mV: two out", r.el.packSub.textContent, "8 cells in series · 2 cells out of tolerance");
    r = mk(base([3.30, 3.30, 3.30, 3.30, 3.30, 3.30, 3.30, 3.321]));
    eq("21 mV is out", r.el.packSub.textContent, "8 cells in series · 1 cell out of tolerance");
    r = mk(base([3.30, 3.30, 3.30, 3.30, 3.30, 3.30, 3.30, 3.319]));
    eq("19 mV is within", r.el.packSub.textContent, "8 cells in series · all within tolerance");
    r = mk(Object.assign(base([3.30, 3.30, 3.30, 3.30, 3.30, 3.30, 3.30, 3.32]), { [E.d]: S("0.02") }));
    eq("the delta reading paints 20 mV half green, half amber", r.el.cvDelta.style.color, "#838D58");
    eq("a cell exactly 20 mV from the median is within tolerance, as _deltaColor treats 20 mV",
      r.el.packSub.textContent, "8 cells in series · all within tolerance");

    // Float noise: a 3 mV spread must not jump to the 5 mV axis.
    r = mk(base([3.358, 3.358, 3.358, 3.358, 3.364, 3.364, 3.364, 3.364]));
    eq("a 3 mV spread with float noise keeps the 3 mV axis", r.el.cvAxTop.textContent, "+3 mV");
    eq("...and draws full height", r.el.cvUp7.style.height, "100.00%");
    r = mk(base([3.30, 3.30, 3.30, 3.30, 3.30, 3.30, 3.30, 3.308]));
    eq("7 mV spread -> 10 mV axis", r.el.cvAxTop.textContent, "+10 mV");
    r = mk(base([2.5, 3.65, 3.3, 3.3, 3.3, 3.3, 3.3, 3.3]));
    eq("over 500 mV -> 1000 mV axis", r.el.cvAxTop.textContent, "+1000 mV");
    r = mk(base([0.5, 3.65, 3.3, 3.3, 3.3, 3.3, 3.3, 3.3]));
    eq("past the last stop the axis stays at 1000", r.el.cvAxTop.textContent, "+1000 mV");
    eq("...and the bar clamps at 100 %", r.el.cvDown0.style.height, "100.00%");

    // A 4-cell pack: everything sizes from the list.
    const four = [cell(1), cell(2), cell(3), cell(4)];
    r = mk(Object.assign(base([3.3, 3.3, 3.3, 3.3]), { [E.v]: S("13.2") }), { cells: four });
    eq("4S kicker", r.c.shadowRoot.querySelector(".kicker span").textContent, "LiFePO4 · 4S 280AH");
    eq("4S sub", r.el.packSub.textContent, "4 cells in series · all within tolerance");
    eq("4S per-cell volts", r.el.mSub2.textContent, "3.300 V/cell · 4S · inverter reads 26.90 V");
    check("4S has no fifth bar", !r.el.pcell4 && !!r.el.pcell3);
    // A cell list naming entities that do not exist.
    r = mk(base(), { cells: ["sensor.nope_1", "sensor.nope_2"] });
    eq("cells that do not exist", r.el.packSub.textContent, "2 cells in series · no cell data");
  }

  group = "battery/temps: ";
  {
    const r = mk(base());
    const t = (v) => { rerender(r, (s) => { s[E.t1] = S(v); }); return [r.el.tVal0.textContent, r.el.tFill0.style.width, r.el.tVal0.style.color]; };
    eq("freezing", t("-5"), ["-5.0 °C", "0.00%", BAD]);
    eq("0 °C, half red, half amber", t("0"), ["0.0 °C", "0.00%", "#B57451"]);
    eq("hot", t("70"), ["70.0 °C", "100.00%", BAD]);
    eq("unknown", t("unavailable"), ["— °C", "0.00%", MUTED]);
  }

  group = "battery/click: ";
  {
    const r = mk(base());
    fire(r.el.chip2.querySelector(".ic"), "click");
    eq("balancer toggle", r.h.calls.pop(), ["switch", "toggle", { entity_id: E.swb }]);
    fire(r.el.dot0, "click");
    eq("inner dot reaches the toggle", r.h.calls.pop(), ["switch", "toggle", { entity_id: E.swc }]);
    fire(r.el.chip1.querySelector(".lbl"), "click");
    eq("label opens more-info", r.c.dispatched.pop().detail.entityId, E.swd);
    fire(r.el.pcell5, "click");
    eq("pack cell opens its sensor", r.c.dispatched.pop().detail.entityId, cell(6));
    fire(r.el.mVal0, "click");
    eq("capacity meter opens SOC", r.c.dispatched.pop().detail.entityId, E.soc);
    fire(r.el.cvDelta, "click");
    eq("delta opens the delta sensor", r.c.dispatched.pop().detail.entityId, E.d);
    eq("range buttons", r.el.ranges.querySelectorAll(".seg").map((b) => b.getAttribute("data-val")),
      ["30m", "6h", "12h", "24h", "7d", "14d"]);
    ["6h", "12h"].forEach((val) => {
      fire(r.el.ranges.querySelector('[data-val="' + val + '"]'), "click");
      eq("range " + val, r.c._range, val);
    });
    fire(r.el.ranges.querySelector('[data-val="7d"]'), "click");
    eq("range", r.c._range, "7d");
    eq("_presetFor 10 min", r.c._presetFor(10 * 60000), "30m");
    eq("_presetFor 2 h", r.c._presetFor(2 * 3600000), "6h");
    eq("_presetFor 8 h", r.c._presetFor(8 * 3600000), "12h");
    eq("_presetFor 18 h", r.c._presetFor(18 * 3600000), "24h");
    eq("_presetFor beyond the longest", r.c._presetFor(400 * 3600000), "14d");
    fire(r.el.tabs.querySelector('[data-val="delta"]'), "click");
    eq("tab", [r.c._sel, r.el.chName.textContent], ["delta", "Cell Delta"]);

    const r2 = mk(Object.assign(base(), { "input_boolean.my_charge": S("on") }), { sw_charge: "input_boolean.my_charge" });
    fire(r2.el.chip0.querySelector(".ic"), "click");
    eq("an override toggles through switch.toggle regardless of its domain (by design today)",
      r2.h.calls.pop(), ["switch", "toggle", { entity_id: "input_boolean.my_charge" }]);
  }

  group = "battery/unknown: ";
  for (const variant of ["empty states", "all unavailable"]) {
    let st = {};
    if (variant === "all unavailable") {
      st = base();
      Object.keys(st).forEach((k) => { st[k] = S("unavailable", {}); });
    }
    let r;
    noThrow(variant + ": renders", () => { r = mk(st); });
    if (!r) continue;
    const el = r.el;
    const v = variant + ": ";
    eq(v + "capacity", [el.mState0.textContent, el.mVal0.textContent, el.mFill0.style.width], ["NO DATA", "—", "0.00%"]);
    eq(v + "current", el.mState1.textContent, "NO DATA");
    eq(v + "voltage", [el.mState2.textContent, el.mVal2.textContent, el.mSub2.textContent],
      ["NO DATA", "—", "— V/cell · 8S · inverter reads — V"]);
    eq(v + "pack sub", el.packSub.textContent, "8 cells in series · no cell data");
    eq(v + "delta", el.cvDelta.textContent, "—");
    eq(v + "timing", [el.ttf.textContent, el.rtl.textContent], variant === "empty states" ? ["unknown", "unknown"] : ["unavailable", "unavailable"]);
    eq(v + "temps", el.tVal1.textContent, "— °C");
    check(v + "chips off", [0, 1, 2].every((i) => !el["chip" + i].classList.contains("on")));
    eq(v + "balancer title", el.chip2.dataset.tip.split("\n")[0], "Balancer — " + (variant === "empty states" ? "unknown" : "unavailable") + " · switched off");
  }

  group = "battery/blocks: ";
  {
    let r = mk(base(), { blocks: ["switches"] });
    check("switches without header: chips, no clock", !!r.el.chip0 && !r.el.clock);
    r = mk(base(), { blocks: ["header"] });
    check("header without switches: clock, no chips", !!r.el.clock && !r.el.chip0);
    r = mk(base(), { blocks: ["cells", "temps"] });
    check("cells + temps", !!r.el.cvMean && !!r.el.tVal0 && !r.el.busIn);
    r = mk(base(), { blocks: ["timing"] });
    check("a whole side missing: one column", r.c.shadowRoot.querySelector(".cols").classList.contains("one"));
    r = mk(base(), { blocks: ["flow", "timing"] });
    check("both sides: two columns", !r.c.shadowRoot.querySelector(".cols").classList.contains("one"));
    r = mk(base(), { blocks: ["pack"] });
    eq("pack only patches", r.el.mVal0.textContent, "55");

    await flush();
    takeUnhandled();
    r = mk(base());
    r.c.setConfig({ blocks: ["pack"] });
    check("re-config rebuilds", !!r.c._el.mVal0 && !r.c._el.chLine);
    await flush();
    const u = takeUnhandled();
    check("re-config to a layout without history while a history fetch is in flight does not throw",
      u.length === 0, u.length ? "unhandled rejection: " + (u[0] && u[0].message) : "");
  }

  group = "battery/fingerprint: ";
  {
    const r = mk(base());
    r.el.mVal0.textContent = "SENTINEL";
    rerender(r, (s) => { s["sensor.unrelated"] = S("1"); });
    eq("unrelated change: no re-patch", r.el.mVal0.textContent, "SENTINEL");
    rerender(r, (s) => { s[cell(3)] = S("3.36"); });
    eq("a cell change re-patches", r.el.mVal0.textContent, "55");
  }
}

/* ========================================================================== */
/* 3. load-shedding-card.js                                                   */
/* ========================================================================== */

async function loadSheddingSuite() {
  const L = loadCard("load-shedding-card.js");
  const Card = L.Card;
  const SHARED = L.sandbox.window.__loadSheddingShared;
  const reset = () => { SHARED.draft = null; SHARED.error = ""; SHARED.saving = false; SHARED.subs.clear(); };

  const E = {
    cfg: "sensor.load_shedding_config",
    state: "sensor.load_shedding",
    master: "input_boolean.load_shedding_enabled",
    soc: "sensor.jkbms_gateway_bms_state_of_charge",
    rt: "sensor.battery_runtime_remaining",
    grid: "binary_sensor.house_on_battery",
    down: "binary_sensor.grid_down",
    range: "binary_sensor.powmr_inverter_grid_voltage_in_range",
  };
  const AC = "climate.hall_ac";
  const BOILER = "switch.boiler";
  const LAMP = "light.desk";

  const SERVICES = {
    climate: {
      turn_off: { fields: {} },
      turn_on: { fields: {} },
      set_temperature: { fields: {
        temperature: { required: true, selector: { number: { min: 16, max: 30, step: 0.5, unit_of_measurement: "°C" } } },
        hvac_mode: { selector: { state: { attribute: "hvac_mode" } } },
        advanced_fields: { collapsed: true, fields: {
          target_temp_high: { selector: { number: {} } },
        } },
      } },
      set_hvac_mode: { fields: { hvac_mode: { required: true, selector: { state: {} } } } },
      set_fan_mode: { fields: { fan_mode: { required: true, selector: { state: {} } } } },
      reload: {},
      toggle: {},
    },
    switch: { turn_on: {}, turn_off: {}, toggle: {} },
    light: {
      turn_on: { fields: {
        brightness_pct: { selector: { number: { min: 0, max: 100, unit_of_measurement: "%" } } },
        rgb_color: { selector: { color_rgb: {} } },
        effect: { selector: { state: {} }, filter: { supported_features: [4] } },
        flash: { selector: { select: { options: ["short", { value: "long", label: "Long flash" }] } } },
        transition: { advanced: true, selector: { number: {} } },
        profile: { selector: { text: {} } },
        white: { selector: { constant: { value: true } } },
        kelvin: { selector: { color_temp: {} }, filter: { attribute: { supported_color_modes: ["color_temp"] } } },
        on: { selector: { boolean: {} } },
      } },
      turn_off: {},
      toggle: {},
    },
  };

  function rulesAttr(devices, extra) {
    return Object.assign({ override_step: 10, warn_margin: 1, devices: devices }, extra || {});
  }

  function dev(id, entity, steps, extra) {
    return Object.assign({ id: id, name: id.toUpperCase(), entity: entity, enabled: true, steps: steps }, extra || {});
  }

  function states(o) {
    o = o || {};
    return withIds(Object.assign({
      [E.cfg]: S("ok", rulesAttr(o.devices || [], o.rulesExtra)),
      [E.state]: S("0", { loads: o.loads || {} }),
      [E.master]: S(o.master || "on"),
      [E.soc]: S(o.soc === undefined ? "60" : o.soc),
      [E.rt]: S(o.rt === undefined ? "2.5" : o.rt),
      [E.grid]: S(o.grid || "off"),
      [E.down]: S(o.down || (o.grid === "on" ? "on" : "off")),
      [E.range]: S(o.range || (o.grid === "on" ? "off" : "on")),
      [AC]: S("cool", { friendly_name: "Hall A/C", temperature: 24, hvac_modes: ["off", "cool", "heat", "fan_only"],
        fan_modes: ["auto", "low"] }),
      [BOILER]: S("on", { friendly_name: "Boiler" }),
      [LAMP]: S("on", { friendly_name: "Desk lamp", brightness: 255, supported_features: 4, effect_list: ["rainbow"],
        supported_color_modes: ["rgb"] }),
      "sensor.outdoor": S("12"),
      "binary_sensor.ac_running": S("on"),
      "switch.ac_plug": S("on"),
    }, o.extra || {}));
  }

  function mk(st, config, hassOpts) {
    reset();
    const c = new Card();
    c.setConfig(config || {});
    c.connectedCallback();
    const h = mkHass(st, Object.assign({ services: SERVICES }, hassOpts || {}));
    c.hass = h;
    const root = c.shadowRoot;
    return {
      c: c, h: h, root: root,
      q: (s) => root.querySelector(s),
      qa: (s) => root.querySelectorAll(s),
      text: () => root.textContent.replace(/\s+/g, " "),
    };
  }

  group = "shed/config: ";
  {
    const c = new Card();
    eq("size before config", c.getCardSize(), 20);
    c.setConfig({});
    eq("size, all blocks", c.getCardSize(), 25);
    c.setConfig({ blocks: ["upcoming"] });
    eq("size, upcoming", c.getCardSize(), 4);
    throws("empty blocks", () => c.setConfig({ blocks: [] }), /non-empty list/);
    throws("unknown block", () => c.setConfig({ blocks: ["hero", "graph"] }), /non-empty list/);
    throws("blocks not a list", () => c.setConfig({ blocks: "hero" }), /non-empty list/);
    noThrow("null config", () => c.setConfig(null));
    eq("stub config", Card.getStubConfig(), {});
  }

  group = "shed/stored: ";
  {
    const c = new Card();
    c.setConfig({});
    c._hass = mkHass({});
    eq("no config sensor", c._stored(), { override_step: 10, warn_margin: 1, devices: [] });
    c._hass = mkHass({ [E.cfg]: S("x", { override_step: "15", warn_margin: 0, devices: "nope" }) });
    eq("strings coerced, 0 margin kept, bad devices dropped", c._stored(), { override_step: 15, warn_margin: 0, devices: [] });
    c._hass = mkHass({ [E.cfg]: S("x", { override_step: "abc", warn_margin: null }) });
    eq("non-numeric step falls back; null margin is 0", c._stored(), { override_step: 10, warn_margin: 0, devices: [] });
    c._hass = mkHass({ [E.state]: S("x", { loads: "nope" }) });
    eq("_shed with a non-object", c._shed(), {});
    c._hass = mkHass({});
    eq("_shed with no sensor", c._shed(), {});
    eq("_num unknown", c._num(E.soc), null);
  }

  group = "shed/services: ";
  {
    const c = new Card();
    c.setConfig({});
    c._hass = mkHass({}, { services: SERVICES });
    eq("climate order: off, on, adjust, fan only, then a-z; reload/toggle hidden", c._services("climate").map((s) => s.action),
      ["climate.turn_off", "climate.turn_on", "climate.adjust_temperature", "climate.fan_only", "climate.set_fan_mode",
        "climate.set_hvac_mode", "climate.set_temperature"]);
    eq("names from the service id", c._services("climate").map((s) => s.name).slice(0, 5),
      ["Turn off", "Turn on", "Change temperature by", "Fan only", "Set fan mode"]);
    eq("light: Dim to first, then off, on", c._services("light").map((s) => s.action),
      ["light.dim_to", "light.turn_off", "light.turn_on"]);
    eq("Dim to's one field is a 1-100 % number",
      c._fields(c._services("light")[0].def).map((f) => [f.key, f.f.selector.number.max]),
      [["brightness_pct", 100]]);
    eq("switch", c._services("switch").map((s) => s.action), ["switch.turn_off", "switch.turn_on"]);
    eq("unknown domain", c._services("vacuum"), []);
    c._hass = mkHass({}, { services: { climate: { set_temperature: {} } } });
    eq("climate with one service: the panel's two go after it", c._services("climate").map((s) => s.action),
      ["climate.set_temperature", "climate.adjust_temperature", "climate.fan_only"]);
    c._hass = mkHass({}, { services: {} });
    eq("climate with no services: the panel's two alone", c._services("climate").map((s) => s.action),
      ["climate.adjust_temperature", "climate.fan_only"]);
    c._hass = { states: {} };
    eq("no services map at all", c._services("switch"), []);
    c._hass = mkHass({}, { services: SERVICES, localize: (k) => (k === "component.switch.services.turn_off.name" ? "Localized turn off" : "") });
    eq("localized name wins", c._services("switch")[0].name, "Localized turn off");
    eq("field name falls back", c._fieldName("light", "turn_on", "brightness_pct"), "brightness pct");
  }

  group = "shed/fields: ";
  {
    const c = new Card();
    c.setConfig({});
    const f = c._fields(SERVICES.climate.set_temperature);
    eq("sections flattened", f.map((x) => x.key), ["temperature", "hvac_mode", "target_temp_high"]);
    eq("collapsed section is advanced", f.map((x) => x.adv), [false, false, true]);
    eq("advanced flag", c._fields(SERVICES.light.turn_on).filter((x) => x.adv).map((x) => x.key), ["transition"]);
    eq("no def", c._fields(undefined), []);
    eq("a null field", c._fields({ fields: { x: null } }), [{ key: "x", f: {}, adv: false }]);

    c._hass = mkHass(states());
    eq("no filter", c._supports(LAMP, {}), true);
    eq("missing entity passes", c._supports("light.nope", { filter: { supported_features: [4] } }), true);
    eq("feature bit present", c._supports(LAMP, { filter: { supported_features: [4] } }), true);
    eq("feature bit absent", c._supports(LAMP, { filter: { supported_features: [16] } }), false);
    eq("any of several bits", c._supports(LAMP, { filter: { supported_features: [16, 4] } }), true);
    eq("combined bits need all", c._supports(LAMP, { filter: { supported_features: [5] } }), false);
    eq("attribute list match", c._supports(LAMP, { filter: { attribute: { supported_color_modes: ["rgb", "hs"] } } }), true);
    eq("attribute list miss", c._supports(LAMP, { filter: { attribute: { supported_color_modes: ["color_temp"] } } }), false);
    eq("scalar attribute", c._supports(AC, { filter: { attribute: { temperature: [24] } } }), true);
    eq("missing attribute", c._supports(AC, { filter: { attribute: { swing_modes: ["on"] } } }), false);
  }

  group = "shed/parseField: ";
  {
    const c = new Card();
    const inp = (type, value, checked) => {
      const e = new Element("input");
      e.setAttribute("data-type", type);
      e.value = value;
      if (checked !== undefined) e.checked = checked;
      return e;
    };
    eq("boolean on", c._parseField(inp("boolean", "", true)), true);
    eq("boolean off", c._parseField(inp("boolean", "", false)), false);
    eq("empty is unset", c._parseField(inp("number", "")), undefined);
    eq("number", c._parseField(inp("number", "21.5")), 21.5);
    eq("bad number is unset", c._parseField(inp("number", "abc")), undefined);
    eq("negative number", c._parseField(inp("number", "-2")), -2);
    eq("rgb", c._parseField(inp("rgb", "255, 120,0")), [255, 120, 0]);
    eq("rgb with two parts", c._parseField(inp("rgb", "1,2")), undefined);
    eq("rgb with junk", c._parseField(inp("rgb", "1,x,3")), undefined);
    eq("json object", c._parseField(inp("json", '{"a":1}')), { a: 1 });
    eq("bad json stays text", c._parseField(inp("json", "{a")), "{a");
    eq("text", c._parseField(inp("text", "hi")), "hi");
  }

  group = "shed/problems: ";
  {
    const c = new Card();
    const p = (steps) => c._problems({ devices: [{ name: "AC", steps: steps }] });
    eq("fine", p([{ soc: 50, action: "x" }, { soc: 30, action: "y" }]), []);
    eq("null soc", p([{ soc: null, action: "x" }]), ["AC: step 1 needs a battery % of 1-100"]);
    eq("empty soc", p([{ soc: "", action: "x" }]), ["AC: step 1 needs a battery % of 1-100"]);
    eq("text soc", p([{ soc: "abc", action: "x" }]), ["AC: step 1 needs a battery % of 1-100"]);
    eq("0", p([{ soc: 0, action: "x" }]), ["AC: step 1 needs a battery % of 1-100"]);
    eq("101", p([{ soc: 101, action: "x" }]), ["AC: step 1 needs a battery % of 1-100"]);
    eq("1 and 100 are fine", p([{ soc: 1, action: "x" }, { soc: 100, action: "y" }]), []);
    eq("duplicate across types", p([{ soc: "50", action: "x" }, { soc: 50, action: "y" }]), ["AC: two steps at 50%"]);
    eq("no action", p([{ soc: 40 }]), ["AC: step 1 needs an action"]);
    eq("both on one step", p([{ soc: 0 }]), ["AC: step 1 needs a battery % of 1-100", "AC: step 1 needs an action"]);
    eq("no steps key", c._problems({ devices: [{ name: "AC" }] }), []);
  }

  group = "shed/marks: ";
  {
    const c = new Card();
    const rules = { devices: [
      dev("ac", AC, [{ soc: 80 }, { soc: 50 }, { soc: "x" }]),
      dev("boiler", BOILER, [{ soc: 60 }], { enabled: false }),
      dev("lamp", LAMP, [{ soc: 70 }]),
    ] };
    eq("enabled, numeric, sorted high first", c._marks(rules, {}).map((m) => [m.name, m.soc, m.done]),
      [["AC", 80, false], ["LAMP", 70, false], ["AC", 50, false]]);
    eq("done at and above the applied step", c._marks(rules, { ac: { step_soc: 50 } }).filter((m) => m.done).map((m) => m.soc), [80, 50]);
  }

  group = "shed/upcoming: ";
  {
    const steps = [{ soc: 80, action: "climate.turn_off" }, { soc: 50, action: "climate.set_temperature", data: { temperature: 28 } },
      { soc: 30, action: "climate.turn_off" }];
    const up = (o) => {
      const r = mk(states(o));
      return r.c._upcoming();
    };
    let rows = up({ soc: "60", devices: [dev("ac", AC, steps)] });
    eq("next is the highest step below the battery", [rows[0].next.at, rows[0].away, rows[0].soon], [50, 10, false]);
    rows = up({ soc: "51", devices: [dev("ac", AC, steps)] });
    eq("1 % away inside the margin: soon", [rows[0].away, rows[0].soon], [1, true]);
    rows = up({ soc: "51", rulesExtra: { warn_margin: 0 }, devices: [dev("ac", AC, steps)] });
    eq("margin 0: never soon", rows[0].soon, false);
    rows = up({ soc: "51", devices: [dev("ac", AC, steps)], extra: { [AC]: S("off") } });
    eq("device off: not soon, not on", [rows[0].on, rows[0].soon], [false, false]);
    rows = up({ soc: "51", devices: [dev("ac", AC, steps, { guard: { running: "binary_sensor.ac_running" } })], extra: { [AC]: S("off") } });
    eq("off but its running sensor says on: on", rows[0].on, true);
    rows = up({ soc: "51", devices: [dev("ac", AC, steps)], extra: { [AC]: S("unavailable") } });
    eq("unavailable counts as off", rows[0].on, false);
    rows = up({ soc: "45", devices: [dev("ac", AC, steps)], loads: { ac: { step_soc: 50 } } });
    eq("applied 50: next is 30", [rows[0].applied, rows[0].next.at], [true, 30]);
    rows = up({ soc: "25", devices: [dev("ac", AC, steps)], loads: { ac: { step_soc: 30 } } });
    eq("deepest applied: nothing next", [rows[0].next, rows[0].away], [null, null]);
    rows = up({ soc: "45", devices: [dev("ac", AC, steps)], loads: { ac: { override_soc: 48, step_soc: 50 } } });
    eq("held at 48, step 10: fires at 38, landing on 50", [rows[0].held, rows[0].next.at, rows[0].next.step.soc, rows[0].away], [true, 38, 50, 7]);
    rows = up({ soc: "45", rulesExtra: { override_step: 5 }, devices: [dev("ac", AC, steps)], loads: { ac: { override_soc: 48 } } });
    eq("override_step 5", rows[0].next.at, 43);
    rows = up({ soc: "unknown", devices: [dev("ac", AC, steps)] });
    eq("battery unknown: highest step, no distance", [rows[0].next.at, rows[0].away, rows[0].soon], [80, null, false]);
    rows = up({ soc: "20", devices: [dev("ac", AC, steps)] });
    eq("below every step, none applied yet: nothing upcoming", [rows[0].next, rows[0].away], [null, null]);
    rows = up({ devices: [dev("ac", AC, steps, { enabled: false }), dev("boiler", BOILER, []), dev("lamp", LAMP, [{ soc: 55, action: "light.turn_off" }])] });
    eq("disabled and stepless devices are left out", rows.map((x) => x.d.id), ["lamp"]);
    rows = up({ soc: "60", devices: [dev("ac", AC, steps), dev("lamp", LAMP, [{ soc: 58, action: "light.turn_off" }]),
      dev("boiler", BOILER, [{ soc: 90, action: "switch.turn_off" }])], loads: { boiler: { step_soc: 90 } } });
    eq("closest first, nothing-left last", rows.map((x) => x.d.id), ["lamp", "ac", "boiler"]);
    rows = up({ soc: "60", devices: [dev("ac", AC, [{ soc: "abc", action: "x" }, { soc: 40, action: "climate.turn_off" }])] });
    eq("non-numeric steps skipped", rows[0].next.at, 40);
  }

  group = "shed/labels: ";
  {
    const r = mk(states());
    const c = r.c;
    eq("no step", c._stepLabel(dev("ac", AC, []), null), "deepest step reached");
    eq("adjust", c._stepLabel(dev("ac", AC, []), { action: "climate.adjust_temperature", data: { by: -2 } }), "Change temperature by (by -2)");
    eq("service with data", c._stepLabel(dev("ac", AC, []), { action: "climate.set_temperature", data: { temperature: 28, hvac_mode: "cool" } }),
      "Set temperature (temperature 28, hvac mode cool)");
    eq("no action", c._stepLabel(dev("ac", AC, []), {}), "");
  }

  group = "shed/status: ";
  {
    const st = (o, d) => mk(states(o)).c._status(d);
    eq("missing entity", st({}, dev("x", "switch.gone", [])), { cls: "bad", text: "entity not found" });
    eq("held", st({ loads: { ac: { override_soc: 48 } } }, dev("ac", AC, [{ soc: 50 }])),
      { cls: "warn", text: "changed back by you · steps down again at 38 %" });
    const since = localIso(14, 5);
    eq("applied", st({ loads: { ac: { step_soc: 50, since: since, soc: 49, plug_cut: true } } }, dev("ac", AC, [{ soc: 50 }])),
      { cls: "bad", text: "at its 50 % step since " + hm(since) + " (battery 49 %) · plug cut · back when the grid returns" });
    eq("applied, bad since", st({ loads: { ac: { step_soc: 50, since: "?", soc: 49 } } }, dev("ac", AC, [{ soc: 50 }])).text,
      "at its 50 % step since  (battery 49 %) · back when the grid returns");
    eq("climate with setpoint", st({}, dev("ac", AC, [{ soc: 50 }])), { cls: "", text: "cool · 24°" });
    eq("climate off hides setpoint", st({ extra: { [AC]: S("off", { temperature: 24 }) } }, dev("ac", AC, [{ soc: 50 }])).text, "off");
    eq("light brightness", st({}, dev("lamp", LAMP, [{ soc: 50 }])).text, "on · 100 %");
    eq("percentage", st({ extra: { "fan.x": S("on", { percentage: 33 }) } }, dev("f", "fan.x", [{ soc: 50 }])).text, "on · 33 %");
    eq("disabled", st({}, dev("b", BOILER, [{ soc: 50 }], { enabled: false })), { cls: "dim", text: "on · disabled" });
    eq("no steps", st({}, dev("b", BOILER, [])), { cls: "dim", text: "on · no steps yet" });
  }

  group = "shed/hero: ";
  {
    let r = mk(states({ master: "off" }), { blocks: ["hero"] });
    eq("off", r.q("h1").textContent, "Off");
    check("off: switch not on", !r.q(".sw").classList.contains("on"));
    eq("off: arm label", r.q(".arm span").textContent, "Rules off");
    r = mk(states({ grid: "on" }), { blocks: ["hero"] });
    eq("grid down: armed", r.q("h1").textContent, "Armed");
    eq("grid tile", r.qa(".tile .v")[1].textContent, "down");
    check("grid tile: red", r.qa(".tile .v")[1].classList.contains("z-bad"));
    // Mains back in range, the inverter's 5 steady minutes still running:
    // armed (the house is on the pack), but the tile does not say down.
    r = mk(states({ grid: "on", down: "off", range: "on" }), { blocks: ["hero"] });
    eq("returning: still armed", r.q("h1").textContent, "Armed");
    eq("returning: grid tile", r.qa(".tile .v")[1].textContent, "returning");
    check("returning: amber", r.qa(".tile .v")[1].classList.contains("z-warn"));
    check("returning: lede says mains is back", r.q(".lede").textContent.indexOf("Mains is back") === 0);
    // Mains present but out of range under protection.
    r = mk(states({ grid: "on", down: "off", range: "off" }), { blocks: ["hero"] });
    eq("unsafe: still armed", r.q("h1").textContent, "Armed");
    eq("unsafe: grid tile", r.qa(".tile .v")[1].textContent, "unsafe");
    check("unsafe: lede", r.q(".lede").textContent.indexOf("out of the safe range") > 0);
    // A low grid with protection off: the house runs on it, so up.
    r = mk(states({ grid: "off", down: "off", range: "off" }), { blocks: ["hero"] });
    eq("low, on grid: up", r.qa(".tile .v")[1].textContent, "up");
    // No grid_down entity at all: on battery reads down, as before.
    r = mk(states({ grid: "on", extra: { "binary_sensor.grid_down": undefined } }), { blocks: ["hero"] });
    eq("no grid_down: down", r.qa(".tile .v")[1].textContent, "down");
    r = mk(states({ grid: "off", devices: [dev("ac", AC, [{ soc: 80, action: "x" }]), dev("lamp", LAMP, [{ soc: 40, action: "x" }])],
      loads: { ac: { step_soc: 80 } } }), { blocks: ["hero"] });
    eq("grid up: standing by", r.q("h1").textContent, "Standing by");
    eq("tiles", r.qa(".tile .v").map((n) => n.textContent.trim()), ["60%", "up", "2.5 h", "1 / 2"]);
    eq("bar fill", r.q(".bar .fill").style.getPropertyValue("width"), "60%");
    eq("marks", r.qa(".mark").map((m) => [m.style.getPropertyValue("left"), m.classList.contains("done"), m.textContent.trim()]),
      [["80%", true, "AC · 80%"], ["40%", false, "LAMP · 40%"]]);
    check("alternate marks stagger", r.qa(".mark")[1].classList.contains("alt"));
    r = mk(states({ soc: "unknown", rt: "unavailable" }), { blocks: ["hero"] });
    eq("unknowns", r.qa(".tile .v").map((n) => n.textContent.trim()).slice(0, 3), ["—", "up", "—"]);
    check("runtime dimmed", r.qa(".tile .v")[2].classList.contains("dim"));
    eq("unknown battery: empty bar", r.q(".bar .fill").style.getPropertyValue("width"), "0%");
    r = mk(states({ soc: "104" }), { blocks: ["hero"] });
    eq("SOC over 100: bar clamps full", r.q(".bar .fill").style.getPropertyValue("width"), "100%");
    r = mk(states({ soc: "0" }), { blocks: ["hero"] });
    eq("0 %", r.qa(".tile .v")[0].textContent, "0%");
    r = mk(states({ soc: "99.6" }), { blocks: ["hero"] });
    eq("rounded", r.qa(".tile .v")[0].textContent, "100%");
    fire(r.q(".sw"), "click");
    eq("master toggle", r.h.calls.pop(), ["input_boolean", "toggle", { entity_id: E.master }]);
  }

  group = "shed/fx: ";
  {
    const devs = [dev("ac", AC, [{ soc: 80, action: "x" }, { soc: 50, action: "x" }])];
    let r = mk(states({ grid: "on", soc: "84", devices: devs }), { blocks: ["hero"] });
    check("off: no effect styles", !r.root.innerHTML.includes("fxHatch"));
    eq("off: no proximity on the near mark", r.q(".mark.near").style.getPropertyValue("--fxp"), "");
    r = mk(states({ grid: "on", soc: "84", devices: devs }), { blocks: ["hero"], fx: ["live_thresholds", "danger_zone"] });
    check("on: effect styles", r.root.innerHTML.includes("fxHatch"));
    eq("live thresholds: 4 % above an 80 % step reads 0.6 close",
      r.q(".mark.near").style.getPropertyValue("--fxp"), "0.600");
    eq("the danger band is still the lowest step", r.q(".danger").style.getPropertyValue("width"), "50%");
  }

  group = "shed/hero-bar: ";
  {
    // Three devices: two step at 80 %, one at 50 %.
    const devs = [dev("ac", AC, [{ soc: 80, action: "x" }, { soc: 60, action: "x" }]),
      dev("lamp", LAMP, [{ soc: 80, action: "x" }, { soc: 50, action: "x" }])];
    const bar = (soc, extra) => mk(states(Object.assign({ grid: "on", soc: String(soc), devices: devs }, extra || {})),
      { blocks: ["hero"] });
    const marks = (r) => r.qa(".mark").map((m) => [m.style.getPropertyValue("left"),
      ["done", "near", "ahead"].find((k) => m.classList.contains(k)), m.textContent.trim()]);
    let r = bar(95);
    eq("one marker per %, names joined", marks(r),
      [["80%", "ahead", "AC, LAMP · 80%"], ["60%", "ahead", "AC · 60%"], ["50%", "ahead", "LAMP · 50%"]]);
    check("above every step: green fill", r.q(".fill").classList.contains("z-ok"));
    eq("the danger zone runs to the lowest step", r.q(".danger").style.getPropertyValue("width"), "50%");
    eq("the knob sits at the battery", [r.q(".knob").style.getPropertyValue("left"), r.q(".knob b").textContent], ["95%", "95%"]);
    r = bar(86);
    eq("within 10 % of a step: it lights", marks(r)[0][1], "near");
    check("armed: the card pulses", r.q(".hero").classList.contains("live"));
    r = bar(75, { loads: { ac: { step_soc: 80 }, lamp: { step_soc: 80 } } });
    eq("both taken at 80: red", marks(r)[0][1], "done");
    eq("60 is next, 15 % away: not lit yet", marks(r)[1][1], "ahead");
    check("between steps: amber fill", r.q(".fill").classList.contains("z-warn"));
    r = bar(78, { loads: { ac: { step_soc: 80 } } });
    eq("only one of two taken: the shared marker is not red", marks(r)[0][1], "ahead");
    r = bar(45, { loads: { ac: { step_soc: 60 }, lamp: { step_soc: 50 } } });
    check("below the lowest step: red fill", r.q(".fill").classList.contains("z-bad"));
    eq("the battery tile follows the zone", r.qa(".tile .v")[0].classList.contains("z-bad"), true);
    r = mk(states({ grid: "off", soc: "86", devices: devs }), { blocks: ["hero"] });
    check("standing by: lit, but no pulse", marks(r)[0][1] === "near" && !r.q(".hero").classList.contains("live"));
    eq("standing by: green", r.q(".hero").classList.contains("k-ok"), true);
    r = mk(states({ master: "off", devices: devs }), { blocks: ["hero"] });
    eq("off: grey", r.q(".hero").classList.contains("k-off"), true);
    r = mk(states({ soc: "50", devices: [] }), { blocks: ["hero"] });
    eq("no rules: no danger zone, no markers", [r.q(".danger"), r.qa(".mark").length], [null, 0]);
    r = mk(states({ soc: "unknown", devices: devs }), { blocks: ["hero"] });
    eq("unknown battery: no knob", r.q(".knob"), null);
    r = mk(states({ soc: "50", devices: [dev("x", AC, [{ soc: 92, action: "x" }]), dev("y", LAMP, [{ soc: 8, action: "x" }])] }),
      { blocks: ["hero"] });
    eq("labels near the ends hang inward", r.qa(".mark").map((m) => ["right", "left"].find((k) => m.classList.contains(k)) || null),
      ["right", "left"]);
  }

  group = "shed/readable: ";
  {
    const src = fs.readFileSync(path.join(__dirname, "..", "config", "www", "load-shedding-card.js"), "utf8");
    const style = src.slice(src.indexOf("const STYLE = `"));
    const host = /:host \{([^}]*)\}/.exec(style)[1];
    const hex = (name) => {
      const m = new RegExp("--ls-" + name + ":\\s*#([0-9a-f]{6});").exec(host);
      return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
    };
    const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
      .reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a, b) => { const [x, y] = [lum(hex(a)), lum(hex(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    for (const fg of ["text", "text2", "muted", "ok-hi", "warn-hi", "bad-hi", "link"]) {
      for (const bg of ["panel", "inner"]) {
        const v = ratio(fg, bg);
        check("--ls-" + fg + " on --ls-" + bg + " is at least 4.5:1", v >= 4.5, v.toFixed(2) + ":1");
      }
    }
    // The primary button's dark text on the sage fill.
    const btn = (lum(hex("ok")) + 0.05) / (lum([8, 17, 12]) + 0.05);
    check("Save's dark text on sage is at least 4.5:1", btn >= 4.5, btn.toFixed(2) + ":1");
    eq("no theme text colour in the styles", /--(primary|secondary|disabled)-text-color/.test(style), false);
    check("the panels are the card's own", /ha-card \{[^}]*background: var\(--ls-panel\)/.test(style));
  }

  group = "shed/upcoming-html: ";
  {
    const steps = [{ soc: 50, action: "climate.set_temperature", data: { temperature: 28 } }, { soc: 30, action: "climate.turn_off" }];
    let r = mk(states({ grid: "off", soc: "51", devices: [dev("ac", AC, steps)] }), { blocks: ["upcoming"] });
    eq("grid up note", r.q(".blurb").textContent, "The grid is up, so nothing will step down. Keep on and Put back work during an outage.");
    let row = r.q("tbody tr");
    check("soon row highlighted", row.classList.contains("soon"));
    eq("cells", row.querySelectorAll("td").map((td) => td.textContent.replace(/\s+/g, " ").trim()),
      ["AC", "Set temperature (temperature 28)", "50%", "1%", "about to step down", "Keep on"]);
    check("Keep on disabled while the grid is up", row.querySelector("button").disabled);
    r = mk(states({ grid: "on", soc: "51", devices: [dev("ac", AC, steps)] }), { blocks: ["upcoming"] });
    row = r.q("tbody tr");
    check("Keep on enabled in an outage", !row.querySelector("button").disabled);
    eq("outage note", r.q(".blurb").textContent, "Highlighted rows are within 1% of their next step; the phones get one warning with a Keep it on button.");
    fire(row.querySelector("button"), "click");
    eq("Keep on -> hold script", r.h.calls.pop(), ["script", "load_shedding_hold", { id: "ac" }]);
    fire(row.querySelector(".name"), "click");
    const ev = r.c.dispatched.pop();
    eq("name opens more-info", [ev.type, ev.detail.entityId, ev.bubbles, ev.composed], ["hass-more-info", AC, true, true]);

    r = mk(states({ grid: "on", soc: "51", devices: [dev("ac", AC, steps)], extra: { [AC]: S("off") } }), { blocks: ["upcoming"] });
    row = r.q("tbody tr");
    eq("off device", row.querySelectorAll("td")[4].textContent, "off — left alone");
    check("off device: Keep on disabled", row.querySelector("button").disabled);
    check("off device: no highlight", !row.classList.contains("soon"));

    r = mk(states({ grid: "on", soc: "45", devices: [dev("ac", AC, steps)], loads: { ac: { step_soc: 50 } } }), { blocks: ["upcoming"] });
    row = r.q("tbody tr");
    eq("applied", row.querySelectorAll("td")[4].textContent, "stepped down at 50%");
    eq("applied button", row.querySelector("button").textContent, "Put back");
    check("Put back enabled in an outage", !row.querySelector("button").disabled);

    r = mk(states({ grid: "on", soc: "45", devices: [dev("ac", AC, steps)], loads: { ac: { override_soc: 48 } } }), { blocks: ["upcoming"] });
    row = r.q("tbody tr");
    eq("held", row.querySelectorAll("td")[4].textContent, "kept on by you");
    eq("held button", row.querySelector("button").textContent, "Release");
    fire(row.querySelector("button"), "click");
    eq("Release -> release script", r.h.calls.pop(), ["script", "load_shedding_release", { id: "ac" }]);
    eq("held distance", row.querySelectorAll("td")[3].textContent, "7%");

    r = mk(states({ grid: "on", soc: "28", devices: [dev("ac", AC, steps)], loads: { ac: { override_soc: 40 } } }), { blocks: ["upcoming"] });
    eq("held past its re-arm point reads 'now'", r.q("tbody tr").querySelectorAll("td")[3].textContent, "now");

    r = mk(states({ grid: "on", soc: "25", devices: [dev("ac", AC, steps)], loads: { ac: { step_soc: 30 } } }), { blocks: ["upcoming"] });
    row = r.q("tbody tr");
    eq("nothing left", row.querySelectorAll("td").map((td) => td.textContent.trim()).slice(1, 4), ["nothing left", "—", "—"]);

    r = mk(states({ master: "off" }), { blocks: ["upcoming"] });
    eq("off note", r.q(".blurb").textContent, "The rules are off, so nothing will step down.");
    eq("no devices", r.q(".empty").textContent, "No device has steps yet.");

    r = mk(states({ grid: "on", soc: "51", rulesExtra: { warn_margin: 3 }, devices: [dev("ac", AC, steps)] }), { blocks: ["upcoming"] });
    check("margin in the note", r.q(".blurb").textContent.indexOf("within 3%") >= 0);
    r = mk(states({ devices: [dev("x<y", AC, steps, { name: "<b>A/C</b>" })] }), { blocks: ["upcoming"] });
    eq("names are escaped", r.q("tbody .name").textContent, "<b>A/C</b>");
    check("no injected element", !r.q("tbody .name b"));
  }

  group = "shed/rules-html: ";
  {
    const devs = [dev("lamp", LAMP, [{ soc: 40, action: "light.turn_off" }]),
      dev("ac", AC, [{ soc: 50, action: "climate.set_temperature", data: { temperature: 28 } }, { soc: 80, action: "climate.turn_off" }]),
      dev("boiler", BOILER, [])];
    let r = mk(states({ devices: devs }), { blocks: ["rules"] });
    eq("devices ordered by highest first step", r.qa(".dev .txt.name").map((i) => i.value), ["AC", "LAMP", "BOILER"]);
    eq("numbered", r.qa(".devhead .n").map((n) => n.textContent), ["1", "2", "3"]);
    eq("steps ordered high first within a device", r.qa(".dev")[0].querySelectorAll("input.soc").map((i) => i.value), ["80", "50"]);
    eq("status line", r.qa(".dev")[0].querySelector(".sub .st").textContent, "cool · 24°");
    check("no save bar while clean", !r.q(".savebar"));
    eq("empty device", r.qa(".dev")[2].querySelector(".st").textContent, "on · no steps yet");

    r = mk(states({ devices: [] }), { blocks: ["rules"] });
    eq("no devices", r.q(".empty").textContent, "No devices yet. Add one below.");
  }

  group = "shed/only-while-on: ";
  {
    const devs = [
      dev("ac", AC, [{ soc: 80, action: "climate.fan_only", data: {} },
        { soc: 60, action: "climate.set_hvac_mode", data: { hvac_mode: "off" } }],
        { guard: { running: "binary_sensor.ac_running" } }),
      dev("lamp", LAMP, [{ soc: 70, action: "light.dim_to", data: { brightness_pct: 30 } },
        { soc: 40, action: "light.turn_on", data: { brightness_pct: 10 } }, { soc: 20, action: "light.turn_off" }]),
    ];
    const r = mk(states({ devices: devs }), { blocks: ["rules"] });
    const line = (i) => r.qa(".dev")[i].querySelector(".only-on").textContent.replace(/\s+/g, " ").trim();
    eq("each device says it applies only while on, measured where it can be", line(0),
      "Applies only while it is on (measured by binary_sensor.ac_running). Never switches it on, "
      + "and the grid's return never switches on what you switched off.");
    check("...without a meter, no measured-by", !/measured/.test(line(1)));
    const notes = (i) => r.qa(".dev")[i].querySelectorAll(".step").map((s) => !!s.querySelector(".note-on"));
    eq("A/C: fan only noted, the off step not", notes(0), [true, false]);
    eq("lamp: dim to and turn on noted, turn off not", notes(1), [true, true, false]);
    eq("the panel's actions are selected by name", r.qa(".dev")[0].querySelector("select.sel").value, "climate.fan_only");
    const c = r.c;
    eq("step labels", [c._stepLabel(devs[0], devs[0].steps[0]), c._stepLabel(devs[1], devs[1].steps[0])],
      ["Fan only", "Dim to (brightness pct 30)"]);
  }

  group = "shed/editing: ";
  {
    const devs = [dev("ac", AC, [{ soc: 80, action: "climate.turn_off" }])];
    let r = mk(states({ devices: devs }), { blocks: ["rules", "backup"] });
    const devEl = () => r.qa(".dev")[0];

    fire(devEl().querySelector('[data-act="add-step"]'), "click");
    eq("add step: 10 below the lowest", SHARED.draft.devices[0].steps.map((s) => s.soc), [80, 70]);
    eq("add step: first service", SHARED.draft.devices[0].steps[1].action, "climate.turn_off");
    let bar = r.q(".savebar");
    check("dirty: save bar", !!bar && !bar.classList.contains("err"));
    eq("dirty message", bar.querySelector("span").textContent, "Unsaved changes");
    check("save enabled", !bar.querySelector('[data-act="save"]').disabled);

    // A step's battery %.
    let soc = devEl().querySelectorAll("input.soc")[1];
    soc.value = "";
    fire(soc, "change");
    eq("cleared soc is null", SHARED.draft.devices[0].steps[1].soc, null);
    bar = r.q(".savebar");
    check("problem: error bar", bar.classList.contains("err"));
    eq("problem text", bar.querySelector("span").textContent, "AC: step 2 needs a battery % of 1-100");
    check("problem: save disabled", bar.querySelector('[data-act="save"]').disabled);
    soc = devEl().querySelectorAll("input.soc").find((i) => i.value === "");
    soc.value = "45";
    fire(soc, "change");
    eq("soc set", SHARED.draft.devices[0].steps.map((s) => s.soc), [80, 45]);

    // Action change resets data.
    SHARED.draft.devices[0].steps[1].data = { temperature: 28 };
    const sel = devEl().querySelectorAll("select.sel")[1];
    sel.value = "climate.set_temperature";
    fire(sel, "change");
    eq("action change resets data", [SHARED.draft.devices[0].steps[1].action, SHARED.draft.devices[0].steps[1].data],
      ["climate.set_temperature", {}]);

    // Its fields render; the collapsed one waits behind "more fields".
    const step = () => devEl().querySelectorAll(".step")[1];
    eq("visible fields", step().querySelectorAll("[data-kind=field]").map((n) => n.getAttribute("data-field")), ["temperature", "hvac_mode"]);
    eq("required marked", step().querySelector(".fld .cap").textContent, "temperature *");
    const t = step().querySelector('[data-field="temperature"]');
    eq("number input bounds", [t.getAttribute("min"), t.getAttribute("max"), t.getAttribute("step")], ["16", "30", "0.5"]);
    eq("unit", step().querySelector(".fld .u").textContent, "°C");
    eq("state selector lists hvac_modes", step().querySelector('select[data-field="hvac_mode"]').options.map((o) => o.value),
      ["", "off", "cool", "heat", "fan_only"]);
    fire(step().querySelector('[data-act="adv"]'), "click");
    eq("more fields", step().querySelectorAll("[data-kind=field]").map((n) => n.getAttribute("data-field")),
      ["temperature", "hvac_mode", "target_temp_high"]);
    eq("toggle reads fewer", step().querySelector('[data-act="adv"]').textContent, "fewer fields");
    fire(step().querySelector('[data-act="adv"]'), "click");

    const tf = step().querySelector('[data-field="temperature"]');
    tf.value = "28";
    fire(tf, "change");
    eq("number field stored", SHARED.draft.devices[0].steps[1].data, { temperature: 28 });
    const tf2 = step().querySelector('[data-field="temperature"]');
    eq("value rendered back", tf2.value, "28");
    tf2.value = "";
    fire(tf2, "change");
    eq("cleared field removed", SHARED.draft.devices[0].steps[1].data, {});

    // Name.
    const name = devEl().querySelector("input.name");
    name.value = "   ";
    fire(name, "change");
    eq("blank name falls back to the entity", SHARED.draft.devices[0].name, AC);
    const name2 = devEl().querySelector("input.name");
    name2.value = "  Hall  ";
    fire(name2, "change");
    eq("name trimmed", SHARED.draft.devices[0].name, "Hall");

    // Guard.
    fire(devEl().querySelector('[data-act="guard"]'), "click");
    const plug = devEl().querySelector('[data-field="plug"]');
    check("guard opened", !!plug);
    eq("datalist offers switches", r.q("#ents-switch").querySelectorAll("option").map((o) => o.value), ["switch.ac_plug", BOILER]);
    plug.value = " switch.ac_plug ";
    fire(plug, "change");
    eq("guard set", SHARED.draft.devices[0].guard, { plug: "switch.ac_plug" });
    const plug2 = devEl().querySelector('[data-field="plug"]');
    plug2.value = "";
    fire(plug2, "change");
    check("empty guard removed", SHARED.draft.devices[0].guard === undefined);

    // Enable / remove step / remove device.
    fire(devEl().querySelector('[data-act="enable"]'), "click");
    eq("disable", SHARED.draft.devices[0].enabled, false);
    check("disabled styling", devEl().classList.contains("off"));
    fire(devEl().querySelector('[data-act="enable"]'), "click");
    eq("enable", SHARED.draft.devices[0].enabled, true);
    const rm = devEl().querySelectorAll('[data-act="remove-step"]');
    fire(rm[rm.length - 1], "click");
    eq("remove the lower step (by its own index)", SHARED.draft.devices[0].steps.map((s) => s.soc), [80]);
    fire(devEl().querySelector('[data-act="remove-dev"]'), "click");
    eq("remove device", SHARED.draft.devices, []);

    // Discard.
    fire(r.q('[data-act="discard"]'), "click");
    eq("discard", SHARED.draft, null);
    check("bar gone", !r.q(".savebar"));

    // Settings.
    const ostep = r.q('[data-kind="ostep"]');
    ostep.value = "0";
    fire(ostep, "change");
    eq("override step 0 falls back to 10", SHARED.draft.override_step, 10);
    const ostep2 = r.q('[data-kind="ostep"]');
    ostep2.value = "15";
    fire(ostep2, "change");
    eq("override step 15", SHARED.draft.override_step, 15);
    const margin = r.q('[data-kind="margin"]');
    margin.value = "abc";
    fire(margin, "change");
    eq("non-numeric margin falls back to 1", SHARED.draft.warn_margin, 1);
    const margin2 = r.q('[data-kind="margin"]');
    margin2.value = "0";
    fire(margin2, "change");
    eq("margin 0 kept (warnings off)", SHARED.draft.warn_margin, 0);
    fire(r.q('[data-act="discard"]'), "click");

    // add-step edge cases.
    r = mk(states({ devices: [dev("b", BOILER, [])] }), { blocks: ["rules"] });
    fire(r.q('[data-act="add-step"]'), "click");
    eq("first step lands at 80 with turn_off", SHARED.draft.devices[0].steps, [{ soc: 80, action: "switch.turn_off", data: {} }]);
    r = mk(states({ devices: [dev("x", "vacuum.robot", [])], extra: { "vacuum.robot": S("docked") } }), { blocks: ["rules"] });
    fire(r.q('[data-act="add-step"]'), "click");
    eq("a domain with no services gets an empty action", SHARED.draft.devices[0].steps[0].action, "");
    r = mk(states({ devices: [dev("b", BOILER, [{ soc: 12, action: "switch.turn_off" }])] }), { blocks: ["rules"] });
    fire(r.q('[data-act="add-step"]'), "click");
    eq("floor at 5 %", SHARED.draft.devices[0].steps.map((s) => s.soc), [12, 5]);
    fire(r.q('[data-act="add-step"]'), "click");
    eq("\"+ Add step\" below an existing 5 % step takes the next free % down",
      SHARED.draft.devices[0].steps.map((s) => s.soc), [12, 5, 4]);
    eq("...which Save accepts", r.c._problems(SHARED.draft), []);
  }

  group = "shed/fields-html: ";
  {
    const lampDev = dev("lamp", LAMP, [{ soc: 50, action: "light.turn_on", data: { rgb_color: [1, 2, 3], on: true, transition: 2 } }]);
    const r = mk(states({ devices: [lampDev] }), { blocks: ["rules"] });
    const fields = r.qa("[data-kind=field]");
    const by = (k) => fields.find((f) => f.getAttribute("data-field") === k);
    eq("supported and unsupported", fields.map((f) => f.getAttribute("data-field")),
      ["brightness_pct", "rgb_color", "effect", "flash", "transition", "profile", "white", "on"]);
    check("kelvin filtered out (no color_temp mode)", !by("kelvin"));
    check("advanced field with a value is shown", !!by("transition"));
    eq("rgb rendered", by("rgb_color").value, "1, 2, 3");
    eq("boolean checked", by("on").checked, true);
    eq("effect from effect_list", by("effect").options.map((o) => o.value), ["", "rainbow"]);
    eq("select options, strings and objects", by("flash").options.map((o) => [o.value, o.textContent.trim()]),
      [["", "—"], ["short", "short"], ["long", "Long flash"]]);
    eq("text", by("profile").getAttribute("data-type"), "text");
    eq("unknown selector falls back to JSON", by("white").getAttribute("data-type"), "json");
    eq("number with % unit", by("brightness_pct").parentNode.querySelector(".u").textContent, "%");

    // Toggle the boolean off; unknown action keeps a raw JSON editor.
    by("on").checked = false;
    fire(by("on"), "change");
    eq("boolean false stored", SHARED.draft.devices[0].steps[0].data.on, false);
    fire(r.q('[data-act="discard"]'), "click");

    const r2 = mk(states({ devices: [dev("lamp", LAMP, [{ soc: 50, action: "light.gone_service", data: { a: 1 } }])] }), { blocks: ["rules"] });
    const sel = r2.q("select.sel[data-kind=action]");
    eq("unknown action kept as an option", sel.value, "light.gone_service");
    const raw = r2.q('[data-field="__all"]');
    eq("raw data editor", raw.value, '{"a":1}');
    raw.value = '{"b":2}';
    fire(raw, "change");
    eq("raw data replaced", SHARED.draft.devices[0].steps[0].data, { b: 2 });
    const raw2 = r2.q('[data-field="__all"]');
    raw2.value = "[1,2]";
    fire(raw2, "change");
    eq("a non-object becomes {}", SHARED.draft.devices[0].steps[0].data, {});
    const raw3 = r2.q('[data-field="__all"]');
    raw3.value = "{broken";
    fire(raw3, "change");
    eq("broken JSON becomes {}", SHARED.draft.devices[0].steps[0].data, {});

    const r3 = mk(states({ devices: [dev("ac", AC, [{ soc: 50, action: "climate.set_fan_mode", data: {} }])] }), { blocks: ["rules"] });
    eq("fan_mode from fan_modes", r3.q('select[data-field="fan_mode"]').options.map((o) => o.value), ["", "auto", "low"]);
    const r4 = mk(states({ devices: [dev("ac", AC, [{ soc: 50, action: "climate.adjust_temperature", data: { by: -2 } }])] }), { blocks: ["rules"] });
    const by4 = r4.q('[data-field="by"]');
    eq("adjust field", [by4.getAttribute("min"), by4.getAttribute("max"), by4.value], ["-10", "10", "-2"]);
    eq("adjust selected", r4.q("select.sel[data-kind=action]").value, "climate.adjust_temperature");
  }

  group = "shed/picker: ";
  {
    const many = {};
    for (let i = 0; i < 50; i++) many["switch.s" + String(i).padStart(2, "0")] = S("off");
    const r = mk(states({ devices: [dev("ac", AC, [])], extra: Object.assign({ "switch.ac_plug": S("on", { friendly_name: "A/C plug" }) }) }), { blocks: ["rules"] });
    fire(r.q('[data-act="picker"]'), "click");
    const picks = () => r.qa(".pick").map((p) => p.getAttribute("data-ent"));
    eq("devices only (input_boolean counts), taken ones hidden", picks(),
      [E.master, LAMP, "switch.ac_plug", BOILER]);
    const qi = r.q('[data-kind="query"]');
    qi.value = "a/c";
    fire(qi, "input");
    eq("search by friendly name", picks(), ["switch.ac_plug"]);
    qi.value = "LIGHT.";
    fire(qi, "input");
    eq("search by id, case-insensitive", picks(), [LAMP]);
    qi.value = "zzz";
    fire(qi, "input");
    eq("nothing matches", r.q(".plist").textContent.trim(), "Nothing matches.");
    qi.value = "";
    fire(qi, "input");
    fire(r.qa(".pick").find((p) => p.getAttribute("data-ent") === "switch.ac_plug"), "click");
    eq("picked", SHARED.draft.devices[1], { id: "ac_plug", name: "A/C plug", entity: "switch.ac_plug", enabled: true, steps: [] });
    check("picker closed", !r.q(".picker"));
    // A clashing id gets a suffix.
    SHARED.set({ override_step: 10, warn_margin: 1, devices: [dev("boiler", "switch.other", []), dev("boiler_2", "switch.other2", [])] });
    fire(r.q('[data-act="picker"]'), "click");
    fire(r.qa(".pick").find((p) => p.getAttribute("data-ent") === BOILER), "click");
    eq("id deduplicated", SHARED.draft.devices[2].id, "boiler_3");

    const r2 = mk(withIds(Object.assign(states(), many)), { blocks: ["rules"] });
    fire(r2.q('[data-act="picker"]'), "click");
    eq("at most 40 offered", r2.qa(".pick").length, 40);
  }

  group = "shed/save: ";
  {
    const devs = [dev("ac", AC, [{ soc: 80, action: "climate.turn_off" }])];
    let r = mk(states({ devices: devs }), { blocks: ["rules"] }, { svc: () => Promise.resolve({ response: { ok: true } }) });
    fire(r.q('[data-act="add-step"]'), "click");
    const draft = JSON.parse(JSON.stringify(SHARED.draft));
    fire(r.q('[data-act="save"]'), "click");
    check("saving flag while in flight", SHARED.saving === true);
    eq("save button says so", r.q('[data-act="save"]').textContent.trim(), "Saving…");
    check("save disabled while saving", r.q('[data-act="save"]').disabled);
    fire(r.q('[data-act="save"]'), "click");
    eq("a second click while saving sends nothing", r.h.calls.length, 1);
    await flush();
    eq("save call", r.h.calls[0], ["script", "load_shedding_save_config", { config: draft }]);
    eq("save asks for the script's response", r.h.raw[0].slice(3), [undefined, false, true]);
    eq("draft cleared on ok", [SHARED.draft, SHARED.saving, SHARED.error], [null, false, ""]);

    r = mk(states({ devices: devs }), { blocks: ["rules"] }, { svc: () => Promise.resolve({ response: { ok: false, errors: ["AC: bad", "x"] } }) });
    fire(r.q('[data-act="add-step"]'), "click");
    fire(r.q('[data-act="save"]'), "click");
    await flush();
    eq("refusal shown", SHARED.error, "Not saved: AC: bad; x");
    check("draft kept", !!SHARED.draft);
    eq("bar shows the refusal", r.q(".savebar span").textContent, "Not saved: AC: bad; x");

    r = mk(states({ devices: devs }), { blocks: ["rules"] }, { svc: () => Promise.reject(new Error("boom")) });
    fire(r.q('[data-act="add-step"]'), "click");
    fire(r.q('[data-act="save"]'), "click");
    await flush();
    eq("exception shown", [SHARED.error, SHARED.saving], ["Not saved: boom", false]);

    r = mk(states({ devices: devs }), { blocks: ["rules"] }, { svc: () => Promise.reject("plain") });
    fire(r.q('[data-act="add-step"]'), "click");
    fire(r.q('[data-act="save"]'), "click");
    await flush();
    eq("non-Error rejection", SHARED.error, "Not saved: plain");

    r = mk(states({ devices: devs }), { blocks: ["rules"] }, { svc: () => Promise.resolve(undefined) });
    fire(r.q('[data-act="add-step"]'), "click");
    fire(r.q('[data-act="save"]'), "click");
    await flush();
    eq("no response counts as saved", SHARED.draft, null);

    r = mk(states({ devices: devs }), { blocks: ["rules"] });
    SHARED.set({ override_step: 10, warn_margin: 1, devices: [dev("ac", AC, [{ soc: 0, action: "" }])] });
    await r.c._save();
    eq("local problems block the call", r.h.calls.length, 0);
    eq("...and are shown", SHARED.error, "AC: step 1 needs a battery % of 1-100; AC: step 1 needs an action");
    eq("dirty with problems: Discard + Save", r.q(".savebar").querySelectorAll("button").map((b) => b.textContent.trim()),
      ["Discard", "Save"]);
    SHARED.set(null);
    SHARED.error = "stale";
    SHARED.notify();
    eq("error alone: Dismiss", r.q(".savebar").querySelectorAll("button").map((b) => b.textContent.trim()), ["Dismiss"]);
    await r.c._save();
    eq("save with no draft does nothing", r.h.calls.length, 0);
  }

  group = "shed/backup: ";
  {
    const devs = [dev("ac", AC, [{ soc: 80, action: "climate.turn_off" }])];
    const r = mk(states({ devices: devs, rulesExtra: { warn_margin: 3 } }), { blocks: ["backup", "rules"] });
    eq("settings rendered", [r.q('[data-kind="ostep"]').value, r.q('[data-kind="margin"]').value], ["10", "3"]);
    fire(r.q('[data-act="export"]'), "click");
    const ta = r.q("textarea.code[readonly]");
    eq("export shows the stored rules", JSON.parse(ta.value), rulesAttr(devs, { warn_margin: 3 }));
    fire(r.q('[data-act="export"]'), "click");
    check("export hides again", !r.q("textarea.code[readonly]"));
    fire(r.q('[data-act="copy"]'), "click");
    eq("copy", JSON.parse(L.clipboard.pop()), rulesAttr(devs, { warn_margin: 3 }));
    fire(r.q('[data-act="download"]'), "click");
    const a = L.created.pop();
    eq("download", [a.localName, a.download, a.href, a._clicked], ["a", "load-shedding.json", "blob:test", 1]);
    L.flushTimers();

    // Import.
    const imp = () => r.q('[data-kind="import"]');
    imp().value = "not json";
    fire(imp(), "input");
    fire(r.q('[data-act="import"]'), "click");
    check("bad JSON: error", /^Import: that is not a rules JSON \(/.test(SHARED.error), SHARED.error);
    eq("bad JSON: no draft", SHARED.draft, null);
    imp().value = '{"devices": 3}';
    fire(imp(), "input");
    fire(r.q('[data-act="import"]'), "click");
    eq("no devices list", SHARED.error, "Import: that is not a rules JSON (no devices list).");
    imp().value = "null";
    fire(imp(), "input");
    fire(r.q('[data-act="import"]'), "click");
    eq("null", SHARED.error, "Import: that is not a rules JSON (no devices list).");

    const exported = rulesAttr([dev("lamp", LAMP, [{ soc: 40, action: "light.turn_off" }])], { override_step: 0, warn_margin: 3 });
    imp().value = JSON.stringify(exported);
    fire(imp(), "input");
    fire(r.q('[data-act="import"]'), "click");
    eq("import opens a draft", SHARED.draft.devices.map((d) => d.id), ["lamp"]);
    eq("override_step 0 becomes 10", SHARED.draft.override_step, 10);
    eq("error cleared", SHARED.error, "");
    eq("import box emptied", imp().value, "");
    check("editor shows the imported device", r.qa(".dev .txt.name").map((i) => i.value).join() === "LAMP");
    eq("Import keeps the exported warn_margin", SHARED.draft.warn_margin, 3);
    imp().value = JSON.stringify({ devices: [] });
    fire(imp(), "input");
    fire(r.q('[data-act="import"]'), "click");
    eq("Import without warn_margin falls back to 1", SHARED.draft.warn_margin, 1);
    imp().value = JSON.stringify({ devices: [], warn_margin: "abc" });
    fire(imp(), "input");
    fire(r.q('[data-act="import"]'), "click");
    eq("Import with a non-numeric warn_margin falls back to 1", SHARED.draft.warn_margin, 1);
    imp().value = JSON.stringify({ devices: [], warn_margin: 0 });
    fire(imp(), "input");
    fire(r.q('[data-act="import"]'), "click");
    eq("Import keeps warn_margin 0 (warnings off)", SHARED.draft.warn_margin, 0);
  }

  group = "shed/render-cycle: ";
  {
    const r = mk(states({ devices: [dev("ac", AC, [{ soc: 80, action: "climate.turn_off" }])] }), { blocks: ["rules"] });
    const first = r.root.childNodes[1];
    r.c.hass = Object.assign({}, r.h, { states: Object.assign({}, r.h.states) });
    check("same state: no re-render", r.root.childNodes[1] === first);
    r.c.hass = Object.assign({}, r.h, { states: Object.assign({}, r.h.states, { "sensor.unrelated": S("1") }) });
    check("unrelated entity: no re-render", r.root.childNodes[1] === first);
    r.c.hass = Object.assign({}, r.h, { states: Object.assign({}, r.h.states, { [AC]: S("cool", { temperature: 22 }) }) });
    check("a rule device's setpoint: re-render", r.root.childNodes[1] !== first);

    // Typing hand: no re-render until focus leaves.
    const name = r.q("input.name");
    r.root.activeElement = name;
    const before = r.root.childNodes[1];
    r.c.hass = Object.assign({}, r.h, { states: Object.assign({}, r.h.states, { [E.soc]: S("10") }) });
    check("focused input: held back", r.root.childNodes[1] === before && r.c._pending === true);
    r.root.activeElement = null;
    fire(r.root, "focusout");
    L.flushTimers();
    check("focusout: catches up", r.root.childNodes[1] !== before && r.c._pending === false);

    // A second card shares the draft.
    reset();
    const a = new Card(); a.setConfig({ blocks: ["rules"] }); a.connectedCallback();
    const b = new Card(); b.setConfig({ blocks: ["backup"] }); b.connectedCallback();
    const h = mkHass(states({ devices: [] }), { services: SERVICES });
    a.hass = h; b.hass = h;
    const imp = b.shadowRoot.querySelector('[data-kind="import"]');
    imp.value = JSON.stringify(rulesAttr([dev("lamp", LAMP, [])]));
    fire(imp, "input");
    fire(b.shadowRoot.querySelector('[data-act="import"]'), "click");
    eq("Import in Backup lands in the Rules card", a.shadowRoot.querySelectorAll(".dev .txt.name").map((i) => i.value), ["LAMP"]);
    b.disconnectedCallback();
    check("disconnect unsubscribes", SHARED.subs.size === 1);

    const c = new Card();
    c.setConfig({});
    noThrow("click with no hass", () => fire(c.shadowRoot, "click"));
    noThrow("change with no kind", () => fire(c.shadowRoot, "change"));
  }

  group = "shed/unknown: ";
  {
    let r;
    noThrow("renders with no entities at all", () => {
      reset();
      const c = new Card();
      c.setConfig({});
      c.connectedCallback();
      c.hass = mkHass({}, { services: {} });
      r = c;
    });
    if (r) {
      const t = r.shadowRoot.textContent.replace(/\s+/g, " ");
      check("hero says off", r.shadowRoot.querySelector("h1").textContent === "Off");
      check("no devices messages", t.indexOf("No device has steps yet.") >= 0 && t.indexOf("No devices yet.") >= 0);
    }
    const st = states({ devices: [dev("ac", "climate.gone", [{ soc: 50, action: "climate.turn_off" }])] });
    const r2 = mk(st);
    eq("rule on a vanished entity", r2.q(".dev .sub .st").textContent, "entity not found");
    eq("vanished entity is off in Coming up", r2.q("tbody tr").querySelectorAll("td")[4].textContent, "off — left alone");
  }

  group = "shed/wait-idle: ";
  {
    const FRIDGE = "switch.fridge_plug";
    const FPWR = "sensor.fridge_plug_power";
    const WRUN = "binary_sensor.washer_running";
    const fridge = (extra) => dev("fridge", FRIDGE, [{ soc: 45, action: "switch.turn_off", data: {} }],
      Object.assign({ name: "Fridge", wait_idle: { sensor: FPWR, below: 5 } }, extra || {}));

    // _idleInfo
    let r = mk(states({ extra: { [FRIDGE]: S("on"), [FPWR]: S("40", { unit_of_measurement: "W" }), [WRUN]: S("on") } }));
    eq("idleInfo numeric busy", r.c._idleInfo(fridge()), { sensor: FPWR, isBinary: false, below: 5, value: 40, busy: true, text: "40 W (running)" });
    eq("idleInfo unset", r.c._idleInfo(dev("b", BOILER, [])), null);
    r = mk(states({ extra: { [FRIDGE]: S("on"), [FPWR]: S("1"), [WRUN]: S("off") } }));
    eq("idleInfo numeric idle", r.c._idleInfo(fridge()), { sensor: FPWR, isBinary: false, below: 5, value: 1, busy: false, text: "1 W (idle)" });
    eq("idleInfo below 0 keeps 0", r.c._idleInfo(fridge({ wait_idle: { sensor: FPWR, below: 0 } })),
      { sensor: FPWR, isBinary: false, below: 0, value: 1, busy: true, text: "1 W (running)" });
    eq("idleInfo below omitted defaults to 5", r.c._idleInfo(fridge({ wait_idle: { sensor: FPWR } })).below, 5);
    eq("idleInfo binary idle", r.c._idleInfo(fridge({ wait_idle: { sensor: WRUN } })),
      { sensor: WRUN, isBinary: true, below: null, value: null, busy: false, text: "idle" });

    r = mk(states({ extra: { [FRIDGE]: S("on"), [FPWR]: S("unavailable"), [WRUN]: S("on") } }));
    eq("idleInfo unavailable counts as busy", r.c._idleInfo(fridge()),
      { sensor: FPWR, isBinary: false, below: 5, value: null, busy: true, text: "unavailable" });
    eq("idleInfo binary running", r.c._idleInfo(fridge({ wait_idle: { sensor: WRUN } })),
      { sensor: WRUN, isBinary: true, below: null, value: null, busy: true, text: "running" });

    // _upcoming and _upcomingHTML during outage while busy
    r = mk(states({
      grid: "on", soc: "40",
      devices: [fridge()],
      extra: { [FRIDGE]: S("on"), [FPWR]: S("40", { unit_of_measurement: "W" }) },
    }), { blocks: ["upcoming", "rules"] });
    const row = r.q("tbody tr");
    check("waiting row highlighted as soon", row.classList.contains("soon"));
    eq("waiting row cells", row.querySelectorAll("td").map((td) => td.textContent.replace(/\s+/g, " ").trim()),
      ["Fridge", "Turn off", "45%", "now", "waiting for idle (40 W)", "Keep on"]);
    check("Keep on enabled while waiting in outage", !row.querySelector("button").disabled);
    eq("rules status while waiting", r.c._status(fridge()), { cls: "warn", text: "on · 40 W · waiting for idle" });

    // Held past re-arm point while busy: Release button stays
    r = mk(states({
      grid: "on", soc: "40",
      devices: [fridge()],
      loads: { fridge: { override_soc: 50 } },
      extra: { [FRIDGE]: S("on"), [FPWR]: S("40") },
    }), { blocks: ["upcoming"] });
    const heldRow = r.q("tbody tr");
    check("held waiting row not highlighted", !heldRow.classList.contains("soon"));
    eq("held waiting status", heldRow.querySelectorAll("td")[4].textContent, "waiting for idle (40 W)");
    eq("held waiting keeps Release", heldRow.querySelector("button").textContent, "Release");

    // Binary sensor waiting in upcoming
    r = mk(states({
      grid: "on", soc: "40",
      devices: [fridge({ wait_idle: { sensor: WRUN } })],
      extra: { [FRIDGE]: S("on"), [WRUN]: S("on") },
    }), { blocks: ["upcoming"] });
    eq("binary waiting text", r.q("tbody tr").querySelectorAll("td")[4].textContent, "waiting for idle");

    // Grid up: not waiting
    r = mk(states({
      grid: "off", soc: "40",
      devices: [fridge()],
      extra: { [FRIDGE]: S("on"), [FPWR]: S("40") },
    }), { blocks: ["upcoming", "rules"] });
    check("grid up: not waiting", !r.q("tbody tr").classList.contains("soon"));
    eq("grid up upcoming status", r.q("tbody tr").querySelectorAll("td")[4].textContent, "on");
    eq("grid up rules status (busy)", r.c._status(fridge()), { cls: "", text: "on · 40 W (running)" });
    r = mk(states({
      grid: "off", soc: "40",
      devices: [fridge()],
      extra: { [FRIDGE]: S("on"), [FPWR]: S("1") },
    }), { blocks: ["rules"] });
    eq("grid up rules status (idle)", r.c._status(fridge()), { cls: "", text: "on · 1 W (idle)" });

    // Editing wait_idle in Rules
    r = mk(states({
      devices: [dev("fridge", FRIDGE, [{ soc: 45, action: "switch.turn_off", data: {} }], { name: "Fridge" })],
      extra: { [FRIDGE]: S("on"), [FPWR]: S("40", { device_class: "power", unit_of_measurement: "W" }), [WRUN]: S("off") },
    }), { blocks: ["rules"] });
    check("wait_idle closed when unset", !r.q('[data-kind="wait-idle"][data-field="sensor"]'));
    fire(r.q('[data-act="wait-idle"]'), "click");
    const ws = r.q('[data-kind="wait-idle"][data-field="sensor"]');
    check("wait_idle opened on click", !!ws);
    check("datalist includes power sensor", r.qa("#ents-idle option").map((o) => o.value).indexOf(FPWR) >= 0);
    ws.value = " " + FPWR + " ";
    fire(ws, "change");
    eq("setting power sensor defaults below: 5", SHARED.draft.devices[0].wait_idle, { sensor: FPWR, below: 5 });
    check(".only-on mentions wait_idle", r.q(".only-on").textContent.indexOf("Off steps wait until " + FPWR + " is ≤ 5 W.") >= 0);

    const wb = r.q('[data-kind="wait-idle"][data-field="below"]');
    check("below input shown for numeric sensor", !!wb);
    wb.value = "0";
    fire(wb, "change");
    eq("below 0 saved", SHARED.draft.devices[0].wait_idle, { sensor: FPWR, below: 0 });

    const ws2 = r.q('[data-kind="wait-idle"][data-field="sensor"]');
    ws2.value = WRUN;
    fire(ws2, "change");
    eq("switching to binary_sensor removes below", SHARED.draft.devices[0].wait_idle, { sensor: WRUN });
    check("below input hidden for binary_sensor", !r.q('[data-kind="wait-idle"][data-field="below"]'));
    check(".only-on mentions binary sensor off", r.q(".only-on").textContent.indexOf("Off steps wait until " + WRUN + " is off.") >= 0);

    const ws3 = r.q('[data-kind="wait-idle"][data-field="sensor"]');
    ws3.value = "";
    fire(ws3, "change");
    check("clearing sensor removes wait_idle", SHARED.draft.devices[0].wait_idle === undefined);

    // _problems validation
    eq("problems: non-object wait_idle",
      r.c._problems({ devices: [{ name: "F", wait_idle: "bad", steps: [] }] }),
      ["F: wait_idle must be an object"]);
    eq("problems: bad sensor id",
      r.c._problems({ devices: [{ name: "F", wait_idle: { sensor: "bad" }, steps: [] }] }),
      ["F: wait_idle sensor must be an entity id"]);
    eq("problems: negative below",
      r.c._problems({ devices: [{ name: "F", wait_idle: { sensor: FPWR, below: -1 }, steps: [] }] }),
      ["F: wait_idle below must be 0 or higher"]);
    eq("problems: valid wait_idle variants",
      r.c._problems({ devices: [
        { name: "F1", wait_idle: { sensor: FPWR, below: 0 }, steps: [] },
        { name: "F2", wait_idle: { sensor: WRUN }, steps: [] },
      ] }),
      []);
  }
}

/* ========================================================================== */
/* Report                                                                     */
/* ========================================================================== */

/*
 * Every card file is plain text. A literal NUL byte (one sat in the inverter
 * card's select signature until 2026-10-04) makes grep and ripgrep treat the
 * whole file as binary and silently skip it in every search.
 */
function filesSuite() {
  group = "files: ";
  fs.readdirSync(WWW).filter((f) => f.endsWith(".js")).forEach((f) => {
    const b = fs.readFileSync(path.join(WWW, f));
    check(f + " has no NUL byte (write it as \\u0000)", b.indexOf(0) < 0, "at byte " + b.indexOf(0));
  });
  // The shared colour ramp is fetched at the ?v= in each import, so an edit to
  // it that is not mirrored there leaves the browser on the old module.
  const rampV = (fs.readFileSync(path.join(WWW, "card-ramp.js"), "utf8")
    .match(/^export const VERSION = "([^"]+)";/m) || [])[1];
  ["powmr-inverter-console-card.js", "jkbms-battery-console-card.js"].forEach((f) => {
    const m = fs.readFileSync(path.join(WWW, f), "utf8")
      .match(/^import \{ ramp, rampCss \} from "\.\/card-ramp\.js\?v=([^"]+)";$/m);
    eq(f + " imports card-ramp.js at its VERSION", m && m[1], rampV);
  });
}

(async () => {
  filesSuite();
  await inverterSuite();
  await batterySuite();
  await loadSheddingSuite();

  if (known.length) {
    console.log("KNOWN-BUG checks (intended behaviour, not counted as failures):");
    known.forEach((k) => {
      console.log("  [" + (k.fixed ? "now passes -- move it into the main groups" : "still present") + "] "
        + k.name + (k.where ? "  (" + k.where + ")" : "") + (k.fixed ? "" : "\n      " + k.detail));
    });
  }
  await flush();
  takeUnhandled().forEach((e) => failures.push("unexpected unhandled rejection: " + (e && e.stack || e)));
  if (failures.length) {
    console.log("test_power_cards: " + failures.length + " failure(s), " + pass + " passed");
    failures.forEach((f) => console.log("  - " + f));
    process.exit(1);
  }
  console.log("test_power_cards: ok — " + pass + " checks passed, "
    + known.filter((k) => !k.fixed).length + " known bug(s) still present");
})().catch((e) => { console.log("test_power_cards: crashed -- " + (e && e.stack)); process.exit(1); });
