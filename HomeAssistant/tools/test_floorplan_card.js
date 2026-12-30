/**
 * Behaviour tests for the Home dashboard's floor plan card:
 *
 *     config/www/floorplan-card.js
 *
 *     node HomeAssistant/tools/test_floorplan_card.js
 *
 * The card is driven with the config the dashboard really uses
 * (dashboards/lovelace.dashboard_home.json, written by FloorPlan's
 * make_dashboard.py) on the small DOM in fake_dom.js, through its real
 * setConfig / `set hass` / pointer paths. What is checked is what the eye
 * would see: which room is tinted and in what colour, which power streams run
 * and which way, what the inverter and the pack say, the status chip, the dim
 * of an outage and load shedding's rings. The look itself (CSS, the routes on
 * the picture) is checked by eye in FloorPlan/tools/card_harness.html.
 *
 * Exit status is 0 when every case passes, 1 otherwise.
 */

"use strict";

const fs = require("fs");
const path = require("path");
const { fire, loadCard, mkHass, S, serialize, localIso } = require("./fake_dom");

let pass = 0;
const failures = [];
let group = "";

function check(name, cond, detail) {
  if (cond) { pass++; return; }
  failures.push(group + name + (detail ? " -- " + detail : ""));
}

function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  check(name, g === w, "got " + g + ", wanted " + w);
}

/* --- the card and a quiet house -------------------------------------------- */

const DASH = path.join(__dirname, "..", "dashboards", "lovelace.dashboard_home.json");
const CFG = JSON.parse(fs.readFileSync(DASH, "utf8")).data.config.views[0].cards
  .find((c) => c.type === "custom:floorplan-card");
const P = CFG.power;
const W = { unit_of_measurement: "W" };

/**
 * Every lamp, plug and TV off, rooms at 23 °C, grid up and feeding 380 W, no
 * DTEK window, nothing shed. `over` replaces any of it.
 */
function house(over) {
  const st = {};
  for (const l of CFG.lights) {
    st[l.entity] = l.entity.startsWith("media_player.") ? S("off", {})
      : l.overlay_cool ? S("off", {
        supported_color_modes: ["color_temp", "xy"],
        min_color_temp_kelvin: 2000,
        max_color_temp_kelvin: 6535,
      })
      : S("off", { supported_color_modes: /relay/.test(l.entity) ? ["onoff"] : ["brightness"] });
    if (l.boost_entity) st[l.boost_entity] = S("off", {});
  }
  for (const d of CFG.devices) {
    const dom = d.entity.split(".")[0];
    st[d.entity] = dom === "climate" ? S("off", { temperature: 22 })
      : dom === "fan" ? S("off", { preset_modes: ["Auto", "Sleep", "Favorite", "None"], preset_mode: "Auto", percentage: 33 })
        : dom === "switch" ? S("off", {})
          : S("80", { unit_of_measurement: d.entity.includes("charge") ? "%" : "W" });
    if (d.value) st[d.value] = S(dom === "fan" ? "4" : "0", dom === "fan" ? { unit_of_measurement: "μg/m³" } : W);
  }
  for (const b of CFG.badges) {
    st[b.entities[0]] = S("23", { unit_of_measurement: "°C" });
    if (b.entities[1]) st[b.entities[1]] = S("48", { unit_of_measurement: "%" });
  }
  for (const p of CFG.presence) st[p.entity] = S("off", { device_class: "occupancy" });
  // The 3D printer switched off, as it mostly is.
  for (const p of CFG.printers || []) Object.assign(st, printer(p, { online: "off", status: "offline" }));
  // Night: the noon picture hidden.
  st[CFG.sun] = S("below_horizon", { elevation: -30 });
  if (CFG.weather) {
    st[CFG.weather] = S("sunny", {
      temperature: 19, temperature_unit: "°C", humidity: 44,
      wind_speed: 8, wind_speed_unit: "km/h",
    });
  }
  Object.assign(st, {
    [P.hub_entity]: S("376", W),
    [P.battery_entity]: S("64", { unit_of_measurement: "%" }),
    [P.grid]: S("380", W),
    [P.battery_power]: S("0", W),
    [P.down]: S("off", {}),
    [P.returning]: S("off", {}),
    [P.runtime]: S("unknown", {}),
    [P.priority]: S("Utility First", {}),
    [P.dtek_start]: S("unknown", {}),
    [P.dtek_end]: S("unknown", {}),
    [P.shedding]: S("0", { loads: {} }),
  });
  Object.assign(st, over || {});
  Object.keys(st).forEach((k) => { st[k].entity_id = k; });
  return st;
}

function render(over) {
  const L = loadCard("floorplan-card.js");
  const card = new L.Card();
  card.setConfig(JSON.parse(JSON.stringify(CFG)));
  const hass = mkHass(house(over));
  card.hass = hass;
  L.flushTimers();
  const root = card.shadowRoot;
  return { L, card, hass, root, $: (s) => root.querySelector(s), $$: (s) => root.querySelectorAll(s) };
}

/** Moves the card's clock `ms` ahead: a new modal ignores clicks for its first 600 ms. */
function age(L, ms) {
  const Base = L.sandbox.Date;
  L.sandbox.Date = class extends Base { static now() { return Base.now() + ms; } };
}

/** Everything drawn under `n`, styles too: serialize() alone leaves styles out. */
function snapshot(n) {
  if (n.nodeType === 3) return n.data;
  const own = n.nodeType === 1 ? serialize(Object.assign(Object.create(Object.getPrototypeOf(n)), n, { childNodes: [] }))
    + JSON.stringify(Object.entries(n.style || {}).filter(([, v]) => typeof v !== "function"))
    + JSON.stringify(n.style ? n.style._props : null) : "";
  return own + n.childNodes.map(snapshot).join("");
}

const on = (el) => el.classList.contains("on");
// The streams in build order: grid, battery, then one per load in config order.
const streams = (r) => r.$$(".stream");
const loadStream = (r, entity) => streams(r)[2 + P.loads.findIndex((l) => l.entity === entity)];
const spotOf = (r, entity) => {
  const i = CFG.devices.findIndex((d) => d.entity === entity);
  if (i >= 0) return r.card._devices[i].spot;
  return r.card._lights[CFG.lights.findIndex((l) => l.entity === entity)].spot;
};
const labelOf = (r, entity) => r.card._devices.find((D) => D.cfg.entity === entity).label.textContent;

/**
 * The printer's entities: `o` names a state by its key in the printer's config
 * (online, status, bed, ...); everything else idle, cold, closed and dark.
 */
function printer(p, o) {
  const C = { unit_of_measurement: "°C" };
  const v = Object.assign({ online: "on", status: "idle", progress: "0", remaining: "0", stage: "idle",
    bed: "22", bed_target: "0", nozzle: "24", nozzle_target: "0",
    door: "off", light: "off", error: "off", hms: "off", camera: "idle" }, o);
  const st = {
    [p.entity]: S(v.status, {}, o.since ? { last_changed: o.since } : {}),
    [p.online]: S(v.online, {}),
  };
  const units = { progress: { unit_of_measurement: "%" }, remaining: { unit_of_measurement: "h" },
    bed: C, bed_target: C, nozzle: C, nozzle_target: C };
  for (const k of ["progress", "remaining", "stage", "bed", "bed_target", "nozzle", "nozzle_target",
    "door", "light", "error", "hms", "camera"]) {
    if (p[k]) st[p[k]] = S(v[k], units[k] || {});
  }
  return st;
}

/* --- the rooms' tint ------------------------------------------------------- */

group = "tint: ";
{
  const tinted = CFG.rooms.filter((r) => r.tint);
  check("the rooms with a thermometer have a tint", tinted.length === CFG.badges.length);
  const kitchen = tinted.findIndex((r) => r.id === "kitchen");
  const at = (t) => {
    const r = render({ [tinted[kitchen].temperature]: S(String(t), { unit_of_measurement: "°C" }) });
    const el = r.$$(".tint")[kitchen];
    const badge = r.card._badges.find((B) => B.cfg.room === "kitchen").el;
    return {
      on: on(el),
      alpha: on(el) ? Number(el.style.getPropertyValue("--alpha")) : 0,
      rgb: on(el) ? el.style.getPropertyValue("--tint").match(/\d+/g).map(Number) : null,
      band: / · (cool|warm|hot)\n/.exec(badge.dataset.tip)?.[1] || null,
    };
  };
  for (const t of [20, 23, 26]) check(t + " °C: comfortable, no tint", !at(t).on);
  const warm = [26.5, 28, 30, 32, 34].map(at);
  check("warm: deeper with every degree", warm.every((w, i) => i === 0 || w.alpha > warm[i - 1].alpha),
    JSON.stringify(warm.map((w) => w.alpha)));
  check("warm: barely there just past 26 °C", warm[0].alpha < 0.07, String(warm[0].alpha));
  check("warm: the hue drifts warmer", warm[4].rgb[1] < warm[0].rgb[1], JSON.stringify([warm[0].rgb, warm[4].rgb]));
  const hot = at(45);
  eq("45 °C looks like 34 °C: the wash stops deepening", [hot.alpha, hot.rgb], [warm[4].alpha, warm[4].rgb]);
  check("even at its fullest, a soft wash and no red", hot.alpha <= 0.2 && hot.rgb[1] >= 120 && hot.rgb[2] >= 90,
    JSON.stringify(hot));
  const cool = [19.5, 17, 14].map(at);
  check("cool: deeper with every degree", cool[0].alpha < cool[1].alpha && cool[1].alpha < cool[2].alpha);
  check("cool: blue", cool.every((c) => c.rgb[2] > c.rgb[0]));
  eq("the badge names the climate card's band", [at(18).band, at(23).band, at(28).band, at(33).band],
    ["cool", null, "warm", "hot"]);
  const r = render({ [tinted[kitchen].temperature]: S("unavailable", {}) });
  check("no reading: no tint", !on(r.$$(".tint")[kitchen]));
}

/* --- what feeds the inverter ---------------------------------------------- */

group = "source: ";
{
  let r = render();
  check("grid: grid stream runs", on(streams(r)[0]));
  check("grid: battery stream still", !on(streams(r)[1]));
  eq("grid: the inverter says so", labelOf(r, P.hub_entity), "376 W to the house · on grid");
  check("grid: no dim", !r.$(".stage").classList.contains("outage"));
  check("grid: no chip", r.$(".status").hidden);

  r = render({ [P.grid]: S("0", W), [P.battery_power]: S("-420", W), [P.hub_entity]: S("412", W) });
  check("battery: grid stream still", !on(streams(r)[0]));
  check("battery: battery stream runs", on(streams(r)[1]));
  eq("battery: towards the inverter", streams(r)[1].querySelector(".current").style.animationDirection, "normal");
  eq("battery: the inverter says so", labelOf(r, P.hub_entity), "412 W to the house · on battery");
  eq("battery: the pack says it feeds", labelOf(r, P.battery_entity), "64% · −420 W");
  {
    const own = render({ [P.grid]: S("0", W), [P.battery_power]: S("-232", W), [P.hub_entity]: S("177", W) });
    const tip = own.card._devices.find((D) => D.cfg.entity === P.hub_entity).btn.dataset.tip.split("\n")[0];
    check("battery: the tooltip says what the inverter uses itself", / · uses 55 W itself/.test(tip), tip);
    const grid = render().card._devices.find((D) => D.cfg.entity === P.hub_entity).btn.dataset.tip.split("\n")[0];
    check("grid: no own-use figure (the grid's reading includes charging)", !/ itself/.test(grid), grid);
  }

  r = render({ [P.grid]: S("1580", W), [P.battery_power]: S("1200", W) });
  check("charging: grid stream runs", on(streams(r)[0]));
  eq("charging: battery stream backwards",
    streams(r)[1].querySelector(".current").style.animationDirection, "reverse");
  eq("charging: the pack says so", labelOf(r, P.battery_entity), "64% · +1.2 kW");
  check("charging: a stronger grid stream is wider",
    Number(streams(r)[0].style.getPropertyValue("--width")) > Number(streams(render()).at(0).style.getPropertyValue("--width")));

  r = render({ [P.battery_power]: S("12", W) });
  check("a trickle under 20 W is no stream", !on(streams(r)[1]));
}

/* --- the loads ------------------------------------------------------------- */

group = "loads: ";
{
  const plug = P.loads.find((l) => l.value);
  const relay = P.loads.find((l) => /relay/.test(l.entity));
  const tv = P.loads.find((l) => l.entity.startsWith("media_player."));
  const fan = P.loads.find((l) => l.entity.startsWith("fan."));
  const prCfg = (CFG.printers || [])[0];
  const prLoad = prCfg && P.loads.find((l) => l.entity === prCfg.entity);
  check("every lamp, plug, TV, fan and printer is a load, nothing else",
    P.loads.every((l) => /^(light|switch|media_player|fan)\./.test(l.entity)
      || (CFG.printers || []).some((p) => p.entity === l.entity))
    && CFG.lights.every((l) => P.loads.some((x) => x.entity === l.entity))
    && CFG.devices.filter((d) => /^(switch|fan)\./.test(d.entity)).every((d) => P.loads.some((x) => x.entity === d.entity))
    && (CFG.printers || []).every((p) => P.loads.some((x) => x.entity === p.entity)));
  check("purifier and printer loads carry no wattmeter value",
    !!fan && !fan.value && !!prLoad && !prLoad.value);

  let r = render();
  eq("all off: no load stream", streams(r).slice(2).filter(on).length, 0);

  r = render({ [relay.entity]: S("on", { supported_color_modes: ["onoff"] }) });
  eq("one lamp on: one stream", streams(r).slice(2).filter(on).length, 1);
  check("one lamp on: its own", on(loadStream(r, relay.entity)));

  r = render({ [tv.entity]: S("playing", {}) });
  check("the TV playing has a stream", on(loadStream(r, tv.entity)));

  r = render({ [plug.entity]: S("on", {}), [plug.value]: S("3", W) });
  check("a plug on at 3 W (standby) has none", !on(loadStream(r, plug.entity)));
  r = render({ [plug.entity]: S("on", {}), [plug.value]: S("612", W) });
  check("a plug drawing 612 W has one", on(loadStream(r, plug.entity)));
  check("a metered stream is wider than an unmetered one",
    Number(loadStream(r, plug.entity).style.getPropertyValue("--width"))
    > Number(loadStream(render({ [relay.entity]: S("on", {}) }), relay.entity).style.getPropertyValue("--width")));

  // Purifier: its `value` on the device is PM2.5, not watts — even at PM2.5 <= 5 its stream runs while on.
  r = render({ [fan.entity]: S("off", {}) });
  check("purifier off: no stream", !on(loadStream(r, fan.entity)));
  r = render({
    [fan.entity]: S("on", { preset_mode: "Auto", percentage: 33 }),
    "sensor.air_purifier_pm25": S("2", { unit_of_measurement: "μg/m³" }),
  });
  check("purifier on at PM2.5 2 μg/m³: stream runs", on(loadStream(r, fan.entity)));
  r = render({ [fan.entity]: S("unavailable", {}) });
  check("purifier unavailable: no stream", !on(loadStream(r, fan.entity)));

  // 3D printer: unmetered stream runs whenever online and status is known/not offline.
  r = render(printer(prCfg, { online: "off", status: "offline" }));
  check("printer off: no stream", !on(loadStream(r, prCfg.entity)));
  r = render(printer(prCfg, { online: "on", status: "idle" }));
  check("printer online & ready: stream runs", on(loadStream(r, prCfg.entity)));
  r = render(printer(prCfg, { online: "on", status: "running", progress: "27" }));
  check("printer printing: stream runs", on(loadStream(r, prCfg.entity)));
  r = render(printer(prCfg, { online: "on", status: "offline" }));
  check("printer online with offline status: no stream", !on(loadStream(r, prCfg.entity)));
}

/* --- DTEK's window --------------------------------------------------------- */

group = "dtek: ";
{
  const hour = new Date().getHours();
  if (hour < 22) {
    const r = render({ [P.dtek_start]: S(localIso(hour + 1, 0)), [P.dtek_end]: S(localIso(hour + 2, 0)) });
    check("a window later today shows", !r.$(".status").hidden);
    check("in amber", r.$(".status").classList.contains("dtek"));
    check("with its hours", /^Outage \d\d:00–\d\d:00$/.test(r.$(".status").textContent), r.$(".status").textContent);
  }
  const tomorrow = (h) => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(h, 0, 0, 0); return d.toISOString(); };
  let r = render({ [P.dtek_start]: S(tomorrow(10)), [P.dtek_end]: S(tomorrow(14)) });
  check("a window tomorrow does not", r.$(".status").hidden);
  if (hour >= 2) {
    r = render({ [P.dtek_start]: S(localIso(0, 0)), [P.dtek_end]: S(localIso(1, 0)) });
    check("a window that has ended does not", r.$(".status").hidden);
  }
  r = render({ [P.dtek_start]: S("unknown"), [P.dtek_end]: S("unknown") });
  check("no window (schedules suspended): no chip", r.$(".status").hidden);

  // Time-independent pinned clock tests for inverted/active/lagged edge sensors.
  const pinAt = (hh, mm) => {
    const fixed = new Date(2026, 11, 5, hh, mm, 0, 0).getTime();
    return class extends Date {
      constructor(...args) { if (args.length) super(...args); else super(fixed); }
      static now() { return fixed; }
    };
  };
  const isoOn = (hh, mm) => new Date(2026, 11, 5, hh, mm, 0, 0).toISOString();
  const renderPin = (hh, mm, over) => {
    const L = loadCard("floorplan-card.js", { Date: pinAt(hh, mm) });
    const card = new L.Card();
    card.setConfig(JSON.parse(JSON.stringify(CFG)));
    card.hass = mkHass(house(over));
    L.flushTimers();
    const root = card.shadowRoot;
    return { L, card, root, $: (s) => root.querySelector(s) };
  };

  // Live bug case: inside 07:00-13:30 at 13:15, so dtek_end=13:30 < dtek_start=16:00.
  r = renderPin(13, 15, { [P.dtek_start]: S(isoOn(16, 0)), [P.dtek_end]: S(isoOn(13, 30)) });
  check("inverted sensors inside active window still show amber chip",
    !r.$(".status").hidden && r.$(".status").classList.contains("dtek"));
  eq("inverted sensors inside active window show Outage until 13:30",
    r.$(".status").textContent, "Outage until 13:30");
  eq("tooltip describes active window and next window",
    r.$(".status").dataset.tip.split("\n")[0], "DTEK outage — scheduled until 13:30 · next at 16:00");

  // Final window of the day: dtek_start is unknown (or tomorrow), dtek_end is 22:30.
  r = renderPin(19, 0, { [P.dtek_start]: S("unknown"), [P.dtek_end]: S(isoOn(22, 30)) });
  eq("active final window with unknown start shows Outage until 22:30",
    r.$(".status").textContent, "Outage until 22:30");
  eq("tooltip for final window without next start",
    r.$(".status").dataset.tip.split("\n")[0], "DTEK outage — scheduled until 22:30");

  // Poll lag just after window start: start <= now < end with start < end.
  r = renderPin(16, 1, { [P.dtek_start]: S(isoOn(16, 0)), [P.dtek_end]: S(isoOn(22, 30)) });
  eq("just past start before poll flip shows Outage until 22:30",
    r.$(".status").textContent, "Outage until 22:30");
  eq("tooltip names both endpoints when start is known",
    r.$(".status").dataset.tip.split("\n")[0], "DTEK outage — scheduled 16:00–22:30");

  // Poll lag just after window end: end <= now < start.
  r = renderPin(13, 31, { [P.dtek_start]: S(isoOn(16, 0)), [P.dtek_end]: S(isoOn(13, 30)) });
  eq("stale past end <= start does not invert and falls back to Outage from 16:00",
    r.$(".status").textContent, "Outage from 16:00");
  eq("tooltip for stale past end shows today from 16:00",
    r.$(".status").dataset.tip.split("\n")[0], "DTEK outage — today from 16:00");

  // Upcoming window with unknown end.
  r = renderPin(14, 0, { [P.dtek_start]: S(isoOn(16, 0)), [P.dtek_end]: S("unknown") });
  eq("upcoming window with unknown end shows Outage from 16:00",
    r.$(".status").textContent, "Outage from 16:00");

  // Crossing dtek_start across hass updates triggers signature change and re-renders.
  let clockMs = new Date(2026, 11, 5, 15, 59, 0, 0).getTime();
  class SteppingDate extends Date {
    constructor(...args) { if (args.length) super(...args); else super(clockMs); }
    static now() { return clockMs; }
  }
  const Lsig = loadCard("floorplan-card.js", { Date: SteppingDate });
  const csig = new Lsig.Card();
  csig.setConfig(JSON.parse(JSON.stringify(CFG)));
  const stSig = house({ [P.dtek_start]: S(isoOn(16, 0)), [P.dtek_end]: S(isoOn(18, 0)) });
  csig.hass = mkHass(stSig);
  Lsig.flushTimers();
  eq("before start boundary: Outage 16:00–18:00",
    csig.shadowRoot.querySelector(".status").textContent, "Outage 16:00–18:00");
  clockMs = new Date(2026, 11, 5, 16, 1, 0, 0).getTime();
  csig.hass = mkHass(stSig);
  Lsig.flushTimers();
  eq("after start boundary with same sensor states: Outage until 18:00",
    csig.shadowRoot.querySelector(".status").textContent, "Outage until 18:00");
}

/* --- an outage ------------------------------------------------------------- */

group = "outage: ";
{
  const plug = CFG.devices.find((d) => d.entity.startsWith("switch."));
  const led = CFG.lights.find((l) => !/relay/.test(l.entity) && l.entity.startsWith("light."));
  const down = {
    [P.down]: S("on", {}), [P.grid]: S("0", W), [P.battery_power]: S("-450", W),
    [P.hub_entity]: S("412", W), [P.runtime]: S("3.4", { unit_of_measurement: "h" }),
    // DTEK is ignored while the inverter says the grid is down.
    [P.dtek_start]: S(localIso(0, 0)), [P.dtek_end]: S(localIso(23, 59)),
  };
  let r = render(down);
  check("the flat dims", r.$(".stage").classList.contains("outage"));
  check("red chip", r.$(".status").classList.contains("down"));
  eq("the chip says it", r.$(".status").textContent, "Grid down · on battery · 3.4 h left");
  check("no grid stream", !on(streams(r)[0]));
  check("the battery stream runs", on(streams(r)[1]));
  eq("the inverter gives the hours", labelOf(r, P.hub_entity), "412 W to the house · on battery · 3.4 h");

  r = render(Object.assign({}, down, { [P.runtime]: S("unknown", {}) }));
  eq("no runtime: no hours", r.$(".status").textContent, "Grid down · on battery");

  r = render(Object.assign({}, down, { [P.returning]: S("on", {}) }));
  check("mains back: amber", r.$(".status").classList.contains("returning"));
  eq("mains back: says so", r.$(".status").textContent, "Grid returning · on battery");

  r = render(Object.assign({}, down, {
    [led.entity]: S("on", { supported_color_modes: ["brightness"], brightness: 76 }),
    [P.shedding]: S("2", { loads: {
      led: { entity: led.entity, step_soc: 80, override_soc: null, plug_cut: false },
      ac: { entity: "climate.x", plug: plug.entity, plug_cut: true, step_soc: 60, override_soc: null },
      kept: { entity: "light.kept", step_soc: 80, override_soc: 75 },
    } }),
  }));
  check("stepped down: amber ring", spotOf(r, led.entity).classList.contains("shed"));
  check("stepped down: its tooltip says when",
    /^LED strip — On 30 % · stepped down at 80 %\n/.test(r.card._lights.find((L) => L.cfg.entity === led.entity).btn.dataset.tip),
    r.card._lights.find((L) => L.cfg.entity === led.entity).btn.dataset.tip.split("\n")[0]);
  check("cut: red ring", spotOf(r, plug.entity).classList.contains("cut"));
  check("cut: on its row too", r.card._devices.find((D) => D.cfg.entity === plug.entity).row.classList.contains("cut"));
  eq("cut: says so", labelOf(r, plug.entity), "0 W · cut");
  check("kept on by you: no mark", r.$$(".shed, .cut").length === 4,
    "marked " + r.$$(".shed, .cut").length);

  r = render();
  eq("grid back: nothing marked", r.$$(".shed, .cut").length, 0);
}

/* --- patching ------------------------------------------------------------- */

group = "patch: ";
{
  const r = render({ [P.grid]: S("380", W) });
  const before = snapshot(r.root);
  r.card.hass = mkHass(house({ [P.grid]: S("383", W) }));
  eq("3 W more changes nothing drawn", snapshot(r.root), before);
  r.card.hass = mkHass(house({ [P.grid]: S("900", W) }));
  check("520 W more does", snapshot(r.root) !== before);
}

/* --- taps ------------------------------------------------------------------ */

group = "press: ";
{
  // A fresh card per press: fake_dom's clearTimeout does nothing, so a tap's
  // cancelled hold timer would still fire on the next flush.
  const press = (hold) => {
    const r = render();
    const lamp = r.card._lights[0];
    const seen = [];
    r.card.addEventListener("hass-more-info", (e) => seen.push(e.detail.entityId));
    fire(lamp.btn, "pointerdown", { button: 0 });
    if (hold) r.L.flushTimers();
    fire(lamp.btn, "pointerup");
    return [r.hass.calls.map((c) => c[1] + " " + c[2].entity_id), seen, lamp.cfg.entity];
  };
  let [calls, seen, id] = press(false);
  eq("a tap toggles the lamp", [calls, seen], [["toggle " + id], []]);
  [calls, seen, id] = press(true);
  eq("a hold opens its dialog and does not toggle", [calls, seen], [[], [id]]);

  const r = render({ [P.down]: S("on", {}), [P.runtime]: S("3.4", {}) });
  const opened = [];
  r.card.addEventListener("hass-more-info", (e) => opened.push(e.detail.entityId));
  fire(r.$(".status"), "click");
  eq("the outage chip opens the runtime", opened, [P.runtime]);
}

/* --- readable on any picture, under any theme ------------------------------ */

group = "readability: ";
{
  const src = fs.readFileSync(path.join(__dirname, "..", "config", "www", "floorplan-card.js"), "utf8");
  const style = src.slice(src.indexOf("const STYLE = `"));
  const host = /:host \{([^}]*)\}/.exec(style)[1];
  const token = (name) => {
    const m = new RegExp("--fp-" + name + ":\\s*([^;]+);").exec(host);
    if (!m) throw new Error("no --fp-" + name);
    const v = m[1].trim();
    const hex = /^#([0-9a-f]{6})$/i.exec(v);
    if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1);
    return v.match(/[\d.]+/g).map(Number);
  };
  // A colour with alpha, laid over an opaque one.
  const over = (top, under) => top.slice(0, 3).map((c, i) => c * top[3] + under[i] * (1 - top[3])).concat(1);
  const lum = (rgb) => {
    const [r, g, b] = rgb.slice(0, 3).map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const WHITE = [255, 255, 255, 1], BLACK = [0, 0, 0, 1];
  const surface = token("surface");
  const pairs = [
    ["row text on the card", token("text"), surface],
    ["row values and titles on the card", token("text-dim"), surface],
    ["the active room chip", token("chip-active-text"), token("chip-active")],
    ["a plan label on its pill, over the brightest noon pixel", token("on-plan"), over(token("pill"), WHITE)],
    ["a plan label on its pill, over the darkest night pixel", token("on-plan"), over(token("pill"), BLACK)],
  ];
  for (const [name, fg, bg] of pairs) {
    const r = ratio(fg, bg);
    check(name + ": at least 4.5:1", r >= 4.5, r.toFixed(2) + ":1");
  }
  check("no theme text colour (dark in HA's light theme) is used",
    !/--(primary|secondary)-text-color/.test(style));
  // The rule whose selector is exactly `sel`, at the start of its line.
  const rule = (sel) => (new RegExp("\\n" + sel.replace(/[.()]/g, "\\$&") + " \\{([^}]*)\\}").exec(style) || [])[1] || "";
  for (const sel of [".pct:not(:empty)", ".badge", ".status"]) {
    check(sel + " sits on the dark pill", /background: var\(--fp-pill\)/.test(rule(sel)), rule(sel));
  }
  check("the card's surface is its own", /ha-card \{[^}]*background: var\(--fp-surface\)/.test(style));
}

/* --- day and night --------------------------------------------------------- */

group = "day: ";
{
  check("the dashboard gives a noon picture and the sun", !!CFG.day_image && CFG.sun === "sun.sun");
  const relay = CFG.lights.find((l) => /relay/.test(l.entity));
  const at = (elevation, lamp) => {
    const r = render(Object.assign({ [CFG.sun]: S("x", { elevation }) },
      lamp ? { [relay.entity]: S("on", { supported_color_modes: ["onoff"] }) } : {}));
    const L = r.card._lights.find((x) => x.cfg.entity === relay.entity);
    return { day: Number(r.$(".base.day").style.opacity), lamp: Number(L.overlay.style.opacity) };
  };
  eq("deep night: no noon picture", at(-30).day, 0);
  eq("-6°: dawn starts", at(-6).day, 0);
  eq("0°: half way", at(0).day, 0.5);
  eq("+6° and up: all noon", [at(6).day, at(40).day], [1, 1]);
  eq("a lamp at night: full strength", at(-30, true).lamp, 1);
  eq("the same lamp at noon: half, as a real one looks", at(40, true).lamp, 0.5);
  {
    const r = render({ [CFG.sun]: S("x", {}) });
    eq("no elevation: night", Number(r.$(".base.day").style.opacity), 0);
  }
  {
    const L = loadCard("floorplan-card.js");
    const card = new L.Card();
    const cfg = JSON.parse(JSON.stringify(CFG));
    delete cfg.day_image;
    delete cfg.sun;
    card.setConfig(cfg);
    card.hass = mkHass(house());
    check("no noon picture configured: none drawn, night as before", !card.shadowRoot.querySelector(".base.day"));
    let threw = false;
    try { new L.Card().setConfig(Object.assign({}, cfg, { day_image: CFG.day_image })); } catch (e) { threw = true; }
    check("a noon picture without a sun is refused", threw);
  }
  {
    const r = render({ [CFG.sun]: S("x", { elevation: 10.2 }) });
    const before = snapshot(r.root);
    r.card.hass = mkHass(house({ [CFG.sun]: S("x", { elevation: 10.4 }) }));
    eq("a fifth of a degree changes nothing drawn", snapshot(r.root), before);
    r.card.hass = mkHass(house({ [CFG.sun]: S("x", { elevation: 1 }) }));
    check("nine degrees does", snapshot(r.root) !== before);
  }
}

/* --- presence ---------------------------------------------------------------- */

group = "presence: ";
{
  check("the hallway and bathroom sensors are on the plan",
    ["hallway", "bathroom"].every((room) => CFG.presence.some((p) => p.room === room)));
  const hall = CFG.presence.find((p) => p.room === "hallway");
  const X = (r) => r.card._presence.find((p) => p.cfg.entity === hall.entity);
  let r = render();
  check("clear: no ripple", !on(X(r).spot));
  check("clear: its tooltip says so", /^Motion — Clear\n/.test(X(r).btn.dataset.tip), X(r).btn.dataset.tip);
  eq("two rings behind the icon", X(r).spot.querySelectorAll(".ripple").length, 2);
  r = render({ [hall.entity]: S("on", {}) });
  check("detected: ripples", on(X(r).spot));
  check("detected: its tooltip says so", /^Motion — Detected\n/.test(X(r).btn.dataset.tip));
  eq("detected: its row too", X(r).value.textContent, "Detected");
  check("its row is in the hallway's group", X(r).row.parentNode.dataset.room === "hallway");
  r = render({ [hall.entity]: S("unavailable", {}) });
  check("unavailable: greyed, no ripple", X(r).btn.classList.contains("unavailable") && !on(X(r).spot));
  {
    r = render();
    const seen = [];
    r.card.addEventListener("hass-more-info", (e) => seen.push(e.detail.entityId));
    fire(X(r).btn, "pointerdown", { button: 0 });
    fire(X(r).btn, "pointerup");
    eq("a tap opens its dialog and calls nothing", [seen, r.hass.calls.length], [[hall.entity], 0]);
  }
  {
    r = render();
    const before = snapshot(r.root);
    r.card.hass = mkHass(house({ [hall.entity]: S("on", {}) }));
    check("a detection redraws", snapshot(r.root) !== before);
  }
}

/* --- a lamp switching on ------------------------------------------------------ */

group = "bloom: ";
{
  const relay = CFG.lights.find((l) => /relay/.test(l.entity));
  const lit = { [relay.entity]: S("on", { supported_color_modes: ["onoff"] }) };
  const spot = (r) => r.card._lights.find((x) => x.cfg.entity === relay.entity).spot;
  let r = render(lit);
  check("on at the first paint: no flash", !spot(r).classList.contains("blooming"));
  r = render();
  r.card.hass = mkHass(house(lit));
  check("off → on: flashes", spot(r).classList.contains("blooming"));
  r.L.flushTimers();
  check("and clears", !spot(r).classList.contains("blooming"));
  r.card.hass = mkHass(house(Object.assign({}, lit, { [P.grid]: S("900", W) })));
  check("on → on (something else changed): no flash", !spot(r).classList.contains("blooming"));
}

/* --- holding still when no one looks ------------------------------------------ */

group = "pause: ";
{
  const L = loadCard("floorplan-card.js");
  const seen = [];
  L.sandbox.window.IntersectionObserver = class {
    constructor(fn) { this.fn = fn; seen.push(this); }
    observe() {}
    disconnect() {}
  };
  const vis = [];
  L.sandbox.document.addEventListener = (type, fn) => { if (type === "visibilitychange") vis.push(fn); };
  L.sandbox.document.removeEventListener = () => {};
  const card = new L.Card();
  card.setConfig(JSON.parse(JSON.stringify(CFG)));
  card.connectedCallback();
  card.hass = mkHass(house());
  const paused = () => card.shadowRoot.querySelector("ha-card").classList.contains("paused");
  check("on screen: moving", !paused());
  seen[0].fn([{ isIntersecting: false }]);
  check("scrolled away: still", paused());
  seen[0].fn([{ isIntersecting: true }]);
  check("back in view: moving", !paused());
  L.sandbox.document.hidden = true;
  vis.forEach((fn) => fn());
  check("tab hidden: still", paused());
  L.sandbox.document.hidden = false;
  vis.forEach((fn) => fn());
  check("tab back: moving", !paused());
}

/* --- the 3D printer -------------------------------------------------------- */

group = "printer: ";
{
  const PR = (CFG.printers || [])[0];
  check("the dashboard has the printer", !!PR);
  if (PR) {
    const at = (o) => {
      const r = render(printer(PR, o));
      const R = r.card._printers[0];
      return {
        r, R,
        state: R.spot.dataset.state,
        text: R.label.textContent,
        level: Number(R.spot.style.getPropertyValue("--level")),
        glow: R.spot.style.getPropertyValue("--glow"),
        motion: ["pulse", "breathe", "alert", "halo"].filter((m) => R.spot.classList.contains(m)),
        on: R.btn.classList.contains("on"),
        off: R.btn.classList.contains("off"),
        pip: R.pip.hidden ? "" : R.pip.classList.contains("amber") ? "amber" : R.pip.classList.contains("done") ? "done" : "door",
        puffs: !!R.flow && on(R.flow),
        light: R.overlay ? Number(R.overlay.style.opacity) : null,
        chip: r.$(".status").hidden ? null : r.$(".status").textContent,
      };
    };

    const off = at({ online: "off", status: "offline", door: "on", light: "off" });
    eq("off: grey, dimmed, no ring, no glow, says Off", [off.state, off.text, off.level, off.motion, off.on, off.off],
      ["off", "Off", 0, [], false, true]);
    eq("off: no door pip from a stale sensor, no heat", [off.pip, off.puffs], ["", false]);
    const lost = at({ online: "on", status: "unavailable" });
    eq("status lost: off too", lost.state, "off");

    const ready = at({});
    eq("on, idle: green Ready, full ring, still", [ready.state, ready.text, ready.level, ready.motion, ready.on, ready.off],
      ["ready", "Ready", 1, [], true, false]);
    check("on and off look different", ready.glow !== off.glow && ready.level !== off.level);

    const heating = at({ status: "prepare", bed: "48", bed_target: "65" });
    eq("heating: amber breathing, ring towards the target", [heating.state, heating.text, heating.motion],
      ["heating", "Heating 48→65°", ["breathe"]]);
    check("heating: ring 48/65", Math.abs(heating.level - 48 / 65) < 0.01, String(heating.level));
    const nozzle = at({ status: "running", bed: "65", bed_target: "65", nozzle: "150", nozzle_target: "220" });
    eq("heating the nozzle at the start of a job", nozzle.text, "Heating 150→220°");
    eq("preparing with nothing to heat yet", at({ status: "prepare" }).text, "Preparing");

    const printing = at({ status: "running", progress: "42", remaining: "1.1667", bed: "65", bed_target: "65",
      nozzle: "220", nozzle_target: "220" });
    eq("printing: blue pulse, ring = progress, % and time left",
      [printing.state, printing.text, printing.level, printing.motion], ["printing", "42% · 1 h 10 m", 0.42, ["pulse"]]);
    eq("printing: under an hour left", at({ status: "running", progress: "90", remaining: "0.4" }).text, "90% · 24 min");

    const paused = at({ status: "pause", progress: "42" });
    eq("paused: amber, ring held, still", [paused.state, paused.text, paused.level, paused.motion],
      ["paused", "Paused 42%", 0.42, []]);

    const cooling = at({ status: "finish", progress: "100", bed: "55" });
    eq("finished, plate warm: ice-blue Cooling, steady halo", [cooling.state, cooling.text, cooling.motion],
      ["cooling", "Cooling 55°", ["halo"]]);
    check("cooling: the ring drains as the plate cools",
      at({ status: "finish", bed: "45" }).level < cooling.level);
    const done = at({ status: "finish", progress: "100", bed: "35" });
    eq("plate cool: green Take it off with a check", [done.state, done.text, done.pip], ["done", "Take it off", "done"]);
    const old = at({ status: "finish", bed: "22", since: new Date(Date.now() - 3 * 3600 * 1000).toISOString() });
    eq("hours later it is just Ready", [old.state, old.pip], ["ready", ""]);

    const err = at({ status: "running", progress: "42", hms: "on" });
    eq("an HMS error: red, blinking, Error", [err.state, err.text, err.motion], ["error", "Error", ["alert"]]);
    eq("an error puts a chip on the plan", err.chip, "3D printer: error");
    eq("a failed job", at({ status: "failed" }).text, "Failed");
    const outage = render(Object.assign(printer(PR, { hms: "on" }), { [P.down]: S("on", {}), [P.runtime]: S("3.4", {}) }));
    check("an outage outranks the printer's chip", /Grid down/.test(outage.$(".status").textContent));

    const doorIdle = at({ door: "on" });
    eq("door open, idle and cold: a plain pip, no heat", [doorIdle.pip, doorIdle.puffs], ["door", false]);
    const doorPrinting = at({ status: "running", progress: "10", door: "on", bed: "65", nozzle: "220" });
    eq("door open while printing: amber pip, heat drifts out", [doorPrinting.pip, doorPrinting.puffs], ["amber", true]);
    const doorCooling = at({ status: "finish", door: "on", bed: "50", nozzle: "40" });
    eq("door open on a warm plate after a job: heat, plain pip", [doorCooling.pip, doorCooling.puffs], ["door", true]);
    eq("door shut while printing: no pip, no heat",
      [printing.pip, printing.puffs], ["", false]);
    check("door: said in the tooltip", /door open while it works/.test(doorPrinting.R.btn.dataset.tip));

    eq("chamber light off: no overlay", ready.light, 0);
    const lit = at({ light: "on" });
    eq("chamber light on: its overlay at full strength by night", lit.light, 1);
    check("chamber light: the row switch says On", lit.R.sw.classList.contains("on"));

    // Tap opens the camera, hold opens the status; the row switch toggles the light.
    const press = (hold) => {
      const r = render(printer(PR, {}));
      const R = r.card._printers[0];
      const seen = [];
      r.card.addEventListener("hass-more-info", (e) => seen.push(e.detail.entityId));
      fire(R.btn, "pointerdown", { button: 0 });
      if (hold) r.L.flushTimers();
      fire(R.btn, "pointerup");
      return [r.hass.calls.length, seen];
    };
    eq("without the console card or a router, a tap opens its camera", press(false), [0, [PR.camera]]);
    eq("a hold opens its status", press(true), [0, [PR.entity]]);

    // With the console card loaded, a tap opens it in a modal over the plan.
    check("the printer names its console and dashboard", PR.panel === "p2s-printer-console-card"
      && PR.dashboard === "/dashboard-printer");
    const modal = () => {
      const L = loadCard("floorplan-card.js");
      class Console { constructor() { this.configs = []; } setConfig(c) { this.configs.push(c); } }
      const registry = { get: (t) => (t === PR.panel ? Console : undefined) };
      L.sandbox.window.customElements = registry;
      L.sandbox.document.createElement = ((make) => (t) => {
        const e = make(t);
        if (t === PR.panel) { e.configs = []; e.setConfig = function (c) { this.configs.push(c); }; }
        return e;
      })(L.sandbox.document.createElement);
      const card = new L.Card();
      card.setConfig(JSON.parse(JSON.stringify(CFG)));
      card.hass = mkHass(house(printer(PR, {})));
      L.flushTimers();
      const R = card._printers[0];
      const tap = (el) => { fire(el, "pointerdown", { button: 0 }); fire(el, "pointerup"); };
      return { L, card, R, tap, dialog: () => card.shadowRoot.querySelector("dialog.panel") };
    };
    const m = modal();
    const seen = [];
    m.card.addEventListener("hass-more-info", (e) => seen.push(e.detail.entityId));
    m.tap(m.R.btn);
    const dlg = m.dialog();
    check("a tap opens the console modal", !!dlg && dlg.hasAttribute("open"));
    eq("…and no entity dialog", seen, []);
    const consoleEl = dlg && dlg.querySelector(PR.panel);
    check("the modal holds the console card, configured", !!consoleEl && consoleEl.configs.length === 1);
    check("the printer's modal is a fixed box its console fills", dlg.classList.contains("fill"));
    check("the console gets hass", !!consoleEl && consoleEl.hass === m.card._hass);
    const h2 = mkHass(house(printer(PR, { status: "running" })));
    m.card.hass = h2;
    check("…and every new hass", consoleEl.hass === h2);
    check("the modal has a close button with a name", !!dlg.querySelector(".panel-close")
      && dlg.querySelector(".panel-close").getAttribute("aria-label") === "Close");

    // A phone's click after the opening tap lands on the console: it must reach nothing.
    const got = [];
    consoleEl.addEventListener("click", () => got.push("console"));
    fire(consoleEl, "click");
    fire(dlg, "click");
    fire(dlg.querySelector(".panel-close"), "click");
    eq("for 600 ms a click inside the new modal reaches nothing", [got, !!m.dialog(), seen], [[], true, []]);
    age(m.L, 700);
    fire(consoleEl, "click");
    eq("after that the console gets its clicks", got, ["console"]);
    fire(dlg.querySelector(".panel-close"), "click");
    check("the cross closes it and removes the console", !m.dialog() && !m.card._panel);

    m.tap(m.R.btn);
    m.tap(m.R.btn);
    eq("a second tap still leaves one modal", m.card.shadowRoot.querySelectorAll("dialog.panel").length, 1);
    // The browser fires a dialog's close a task after close(): the first modal's late event
    // must not close the second.
    const second = m.dialog();
    m.card._closePanel();
    m.tap(m.R.btn);
    const third = m.dialog();
    fire(second, "close");
    check("a closed modal's late close event leaves the new one open", !!m.dialog() && m.dialog() === third);
    age(m.L, 1400);
    fire(m.dialog().querySelector(".panel-body"), "click");
    check("a click inside keeps it open", !!m.dialog());
    fire(m.dialog(), "click");
    check("a click on the backdrop closes it", !m.dialog());
    m.tap(m.R.btn);
    fire(m.dialog(), "click");
    check("…but not the phone's click right after the opening tap", !!m.dialog());
    m.card._closePanel();

    m.tap(m.R.btn);
    fire(m.dialog(), "close");
    check("Esc (the dialog's close) removes it", !m.dialog() && !m.card._panel);

    m.tap(m.R.rowLamp);
    check("the phone row's icon opens it too", !!m.dialog());
    m.card.disconnectedCallback();
    check("leaving the page closes it", !m.dialog());

    // The console card missing but a router there: the tap goes to the printer's dashboard.
    const L2 = loadCard("floorplan-card.js");
    const pushed = [];
    const events = [];
    L2.sandbox.window.history = { pushState: (_s, _t, url) => pushed.push(url) };
    L2.sandbox.window.dispatchEvent = (ev) => events.push(ev.type);
    const c2 = new L2.Card();
    c2.setConfig(JSON.parse(JSON.stringify(CFG)));
    c2.hass = mkHass(house(printer(PR, {})));
    L2.flushTimers();
    fire(c2._printers[0].btn, "pointerdown", { button: 0 });
    fire(c2._printers[0].btn, "pointerup");
    eq("without the console card a tap goes to its dashboard", [pushed, events], [[PR.dashboard], ["location-changed"]]);
    const r = render(printer(PR, {}));
    fire(r.card._printers[0].sw, "click");
    eq("the row switch toggles the chamber light", r.hass.calls.map((c) => c[1] + " " + c[2].entity_id),
      ["toggle " + PR.light]);
    // The error chip opens the printer console, like the icon; without it, the HMS dialog.
    const cm = modal();
    cm.card.hass = mkHass(house(printer(PR, { error: "on" })));
    cm.L.flushTimers();
    const chipSeen = [];
    cm.card.addEventListener("hass-more-info", (e) => chipSeen.push(e.detail.entityId));
    const chipEl = cm.card.shadowRoot.querySelector(".status");
    check("the printer error shows its chip", !chipEl.hidden && /3D printer: error/.test(chipEl.textContent));
    eq("…whose tooltip says a tap opens the console", chipEl.dataset.tip.split("\n").pop(),
      "Tap: opens the printer console over the plan.");
    fire(chipEl, "click");
    const chipDlg = cm.dialog();
    eq("the printer chip opens the printer console in its fixed box, no dialog",
      [!!chipDlg && !!chipDlg.querySelector(PR.panel), !!chipDlg && chipDlg.classList.contains("fill"), chipSeen],
      [true, true, []]);
    const chip = render(printer(PR, { error: "on" }));
    const opened = [];
    chip.card.addEventListener("hass-more-info", (e) => opened.push(e.detail.entityId));
    fire(chip.$(".status"), "click");
    eq("without the console card or a router, the chip opens the HMS errors", opened, [PR.hms]);
  }
}

/* --- a device with a console opens it in a modal --------------------------- */

group = "consoles: ";
{
  const WITH = CFG.devices.filter((d) => d.panel);
  eq("the A/Cs, the purifier, the router, the inverter, the pack and the plugs have a console",
    WITH.map((d) => [d.entity, d.panel, d.dashboard]),
    [["switch.fridge_plug", "voltage-guard-console-card", undefined],
      ["switch.freezer_plug", "voltage-guard-console-card", undefined],
      ["climate.153931629566331_climate", "climate-console-card", "/dashboard-climate/bedroom"],
      ["sensor.archer_c80_ac1900_mu_mimo_wi_fi_router_download_speed", "router-console-card",
        "/dashboard-network/router"],
      ["fan.air_purifier", "air-purifier-console-card", "/dashboard-climate/purifier"],
      ["climate.daewoo_a_c", "climate-console-card", "/dashboard-climate/living-room"],
      [P.hub_entity, "powmr-inverter-console-card", "/dashboard-inverter/0"],
      [P.battery_entity, "jkbms-battery-console-card", "/dashboard-inverter/battery"]]);
  eq("each climate console opens its own tab", WITH.filter((d) => d.panel === "climate-console-card")
    .map((d) => d.panel_config.tab), ["bedroom", "hall"]);
  const TAGS = new Set(WITH.map((d) => d.panel));

  // A fresh card per press (see the lamp's): a tap's cancelled hold timer still fires on a flush.
  const mount = () => {
    const L = loadCard("floorplan-card.js");
    L.sandbox.window.customElements = { get: (t) => (TAGS.has(t) ? class {} : undefined) };
    L.sandbox.document.createElement = ((make) => (t) => {
      const e = make(t);
      if (TAGS.has(t)) { e.configs = []; e.setConfig = function (c) { this.configs.push(c); }; }
      return e;
    })(L.sandbox.document.createElement);
    const card = new L.Card();
    card.setConfig(JSON.parse(JSON.stringify(CFG)));
    card.hass = mkHass(house());
    L.flushTimers();
    const seen = [];
    card.addEventListener("hass-more-info", (e) => seen.push(e.detail.entityId));
    return { L, card, seen, dialog: () => card.shadowRoot.querySelector("dialog.panel") };
  };
  for (const dev of WITH) {
    const who = dev.panel_config.tab || dev.panel;
    let m = mount();
    let D = m.card._devices.find((x) => x.cfg.entity === dev.entity);
    fire(D.btn, "pointerdown", { button: 0 });
    fire(D.btn, "pointerup");
    const dlg = m.dialog();
    const el = dlg && dlg.querySelector(dev.panel);
    eq(who + ": a tap opens its console with its config", el && el.configs, [dev.panel_config]);
    check(who + ": the console gets hass", !!el && el.hass === m.card._hass);
    check(who + ": the modal sizes to the console (not a fixed box)", !dlg.classList.contains("fill"));
    eq(who + ": …and no entity dialog or service call", [m.seen, m.card._hass.calls.length], [[], 0]);
    const tip = D.btn.dataset.tip.split("\n");
    eq(who + ": its tooltip ends with the console's tap line, once",
      [tip[tip.length - 1], tip.filter((l) => /^Tap\b/.test(l)).length],
      ["Tap: opens its console over the plan. Hold it for 500 ms: opens its dialog.", 1]);
    fire(dlg, "close");
    check(who + ": closing removes it", !m.dialog());

    m = mount();
    D = m.card._devices.find((x) => x.cfg.entity === dev.entity);
    fire(D.btn, "pointerdown", { button: 0 });
    m.L.flushTimers();
    fire(D.btn, "pointerup");
    eq(who + ": a hold still opens its dialog, no modal", [m.seen, !!m.dialog()], [[dev.entity], false]);

    m = mount();
    D = m.card._devices.find((x) => x.cfg.entity === dev.entity);
    fire(D.rowLamp, "pointerdown", { button: 0 });
    fire(D.rowLamp, "pointerup");
    check(who + ": its phone row's icon opens it too", !!m.dialog());
  }

  // A phone row is mostly its name: with a console, the name opens it too.
  for (const dev of WITH) {
    const m = mount();
    const D = m.card._devices.find((x) => x.cfg.entity === dev.entity);
    fire(D.name, "click");
    eq((dev.panel_config.tab || dev.panel) + ": its row's name opens the console, no dialog",
      [!!m.dialog() && !!m.dialog().querySelector(dev.panel), m.seen], [true, []]);
  }
  for (const eid of ["switch.fridge_plug", "switch.freezer_plug"]) {
    const m = mount();
    const D = m.card._devices.find((x) => x.cfg.entity === eid);
    eq(eid + " has no bare row switch", !!D.sw, false);
  }

  // A plain plug without a console still toggles on tap and opens its dialog from the row name.
  const mountPlainPlug = () => {
    const L = loadCard("floorplan-card.js");
    const cfg = JSON.parse(JSON.stringify(CFG));
    cfg.devices.push({
      entity: "switch.test_plain_plug",
      name: "Test plug",
      icon: "mdi:power-socket-eu",
      x: 50,
      y: 50,
      room: "kitchen",
    });
    const card = new L.Card();
    card.setConfig(cfg);
    card.hass = mkHass(Object.assign(house(), { "switch.test_plain_plug": S("on") }));
    L.flushTimers();
    const seen = [];
    card.addEventListener("hass-more-info", (e) => seen.push(e.detail.entityId));
    return { L, card, seen, dialog: () => card.shadowRoot.querySelector("dialog.panel") };
  };
  {
    const m = mountPlainPlug();
    const plug = m.card._devices.find((x) => x.cfg.entity === "switch.test_plain_plug");
    fire(plug.name, "click");
    eq("a plug's row name still opens its dialog", [m.seen, !!m.dialog()], [[plug.cfg.entity], false]);
  }
  const m = mountPlainPlug();
  const plug = m.card._devices.find((x) => x.cfg.entity === "switch.test_plain_plug");
  fire(plug.btn, "pointerdown", { button: 0 });
  fire(plug.btn, "pointerup");
  eq("a plug's tap does not toggle it directly", [m.card._hass.calls.map((c) => c[1] + " " + c[2].entity_id), !!m.dialog()],
    [[], false]);
  check("a plug's tooltip does not promise a console", !/console/.test(plug.btn.dataset.tip));
}

/* --- climate badges: the Rooms console, and a short pill on a phone ---------- */

group = "climate badges: ";
{
  eq("every badge opens the Climate console's Rooms tab",
    CFG.badges.map((b) => [b.room, b.panel, b.panel_config, b.dashboard]),
    CFG.badges.map((b) => [b.room, "climate-console-card", { tab: "rooms", fx: ["tinted_rooms"] },
      "/dashboard-climate/rooms"]));
  const mountB = (over) => {
    const L = loadCard("floorplan-card.js");
    L.sandbox.window.customElements = { get: (t) => (t === "climate-console-card" ? class {} : undefined) };
    L.sandbox.document.createElement = ((make) => (t) => {
      const e = make(t);
      if (t === "climate-console-card") { e.configs = []; e.setConfig = function (c) { this.configs.push(c); }; }
      return e;
    })(L.sandbox.document.createElement);
    const card = new L.Card();
    card.setConfig(JSON.parse(JSON.stringify(CFG)));
    card.hass = mkHass(house(over));
    L.flushTimers();
    const seen = [];
    card.addEventListener("hass-more-info", (e) => seen.push(e.detail.entityId));
    return { L, card, seen, dialog: () => card.shadowRoot.querySelector("dialog.panel") };
  };
  const press = (el, hold) => {
    const m = mountB();
    const target = el(m.card);
    fire(target, "pointerdown", { button: 0 });
    if (hold) m.L.flushTimers();
    fire(target, "pointerup");
    const dlg = m.dialog();
    const con = dlg && dlg.querySelector("climate-console-card");
    return { seen: m.seen, configs: con ? con.configs : null, fill: !!dlg && dlg.classList.contains("fill") };
  };
  CFG.badges.forEach((b, i) => {
    const tap = press((c) => c._badges[i].el, false);
    eq(b.room + ": a tap opens the Rooms console, no dialog", [tap.configs, tap.seen, tap.fill],
      [[b.panel_config], [], false]);
    const hold = press((c) => c._badges[i].el, true);
    eq(b.room + ": a hold opens the temperature's dialog, no console", [hold.seen, hold.configs],
      [[b.entities[0]], null]);
    const row = press((c) => c._badges[i].row, false);
    eq(b.room + ": its phone row opens the console too", [row.configs, row.seen], [[b.panel_config], []]);
  });

  const t0 = CFG.badges[0].entities[0];
  const h0 = CFG.badges[0].entities[1];
  const m = mountB({ [t0]: S("24.6", { unit_of_measurement: "°C" }), [h0]: S("48.2", { unit_of_measurement: "%" }) });
  const B = m.card._badges[0];
  eq("the full text: one decimal and the humidity", B.full.textContent, "24.6 °C · 48%");
  eq("the phone pill: the rounded temperature", B.short.textContent, "25 °C");
  eq("the row keeps the full text", B.rowValue.textContent, "24.6 °C · 48%");
  eq("its tooltip ends with the console's tap line", B.el.dataset.tip.split("\n").pop(),
    "Tap: opens its console over the plan. Hold it for 500 ms: opens its dialog.");
  check("a badge is a button with a name", B.el.getAttribute("role") === "button"
    && /^Climate 24\.6 °C · 48%$/.test(B.el.getAttribute("aria-label")));
  const gone = mountB({ [t0]: S("unavailable", { unit_of_measurement: "°C" }) });
  eq("an unavailable sensor: a dash in the pill", gone.card._badges[0].short.textContent, "—");

  // The stylesheet: on a phone's whole-flat view the badge is the short pill, elsewhere the full text.
  const css = m.card.shadowRoot.querySelector("style").textContent;
  check("the phone overview no longer hides badges", !/\.narrow:not\(\.zoomed\) \.badge\s*\{\s*display:\s*none/.test(css)
    && !/\.narrow:not\(\.zoomed\) \.pct, \.narrow:not\(\.zoomed\) \.badge/.test(css));
  check("…it shows the short text there, at 10 px", /\.narrow:not\(\.zoomed\) \.badge \.short \{ display: inline; \}/.test(css)
    && /\.narrow:not\(\.zoomed\) \.badge \.full \{ display: none; \}/.test(css)
    && /\.narrow:not\(\.zoomed\) \.badge \{[^}]*font-size: 10px/.test(css));
  check("…and the full text everywhere else", /\.badge \.short \{ display: none; \}/.test(css));
}

/* --- the outage chip opens the Shutdowns console --------------------------- */

group = "outage chip: ";
{
  eq("the power block names the Shutdowns console", [P.panel, P.panel_config, P.dashboard],
    ["dtek-shutdowns-card", { blocks: ["hero", "timeline", "week", "source"] }, "/dashboard-dtek/shutdowns"]);
  const chip = (over, defined) => {
    const L = loadCard("floorplan-card.js");
    if (defined) {
      L.sandbox.window.customElements = { get: (t) => (t === P.panel ? class {} : undefined) };
      L.sandbox.document.createElement = ((make) => (t) => {
        const e = make(t);
        if (t === P.panel) { e.configs = []; e.setConfig = function (c) { this.configs.push(c); }; }
        return e;
      })(L.sandbox.document.createElement);
    }
    const card = new L.Card();
    card.setConfig(JSON.parse(JSON.stringify(CFG)));
    card.hass = mkHass(house(over));
    L.flushTimers();
    const seen = [];
    card.addEventListener("hass-more-info", (e) => seen.push(e.detail.entityId));
    const $ = (s) => card.shadowRoot.querySelector(s);
    fire($(".status"), "click");
    const dlg = $("dialog.panel");
    const el = dlg && dlg.querySelector(P.panel);
    return { seen, dlg, el, tip: $(".status").dataset.tip };
  };
  const down = { [P.down]: S("on", {}), [P.runtime]: S("3.4", {}) };
  const d = chip(down, true);
  eq("Grid down: a tap opens the Shutdowns console, no dialog", [d.el && d.el.configs, d.seen],
    [[P.panel_config], []]);
  check("…sized to the console, not a fixed box", !!d.dlg && !d.dlg.classList.contains("fill"));
  eq("…and its tooltip says so, last", d.tip.split("\n").pop(), "Tap: opens the Shutdowns console over the plan.");
  const back = chip({ [P.down]: S("on", {}), [P.returning]: S("on", {}), [P.runtime]: S("3.4", {}) }, true);
  check("Grid returning: the same", !!back.el && back.seen.length === 0);
  const dt = chip({ [P.dtek_start]: S("unknown"), [P.dtek_end]: S(new Date(Date.now() + 1800e3).toISOString()) }, true);
  check("a DTEK window: the same", !!dt.el && dt.seen.length === 0);
  const missing = chip(down, false);
  eq("without the console card the chip opens the runtime, as before", missing.seen, [P.runtime]);
}

/* --- the bedroom air purifier: airflow colour, speed and console modal ---- */

group = "purifier: ";
{
  const pur = CFG.devices.find((d) => d.entity === "fan.air_purifier");
  check("purifier is configured with airflow paths", !!pur && Array.isArray(pur.flow) && pur.flow.length >= 4);
  const devOf = (r) => r.card._devices.find((D) => D.cfg.entity === "fan.air_purifier");

  let r = render();
  let D = devOf(r);
  check("off: airflow not running", !on(D.flow));
  eq("off: empty plan label", D.label.textContent, "");

  r = render({
    "fan.air_purifier": S("on", { preset_mode: "Auto", percentage: 33 }),
    "sensor.air_purifier_pm25": S("4", { unit_of_measurement: "μg/m³" }),
  });
  D = devOf(r);
  check("auto at 4 μg/m³: airflow runs", on(D.flow));
  eq("auto at 4 μg/m³: mint colour", D.flow.style.getPropertyValue("--glow"), "rgb(74, 214, 192)");
  eq("auto at 4 μg/m³: standard pace", D.flow.style.getPropertyValue("--blow-s"), "2.6s");
  eq("auto at 4 μg/m³: label", D.label.textContent, "Auto · 4 μg/m³");

  r = render({
    "fan.air_purifier": S("on", { preset_mode: "Sleep", percentage: 33 }),
    "sensor.air_purifier_pm25": S("4", { unit_of_measurement: "μg/m³" }),
  });
  eq("sleep: slower airflow", devOf(r).flow.style.getPropertyValue("--blow-s"), "3.8s");

  r = render({
    "fan.air_purifier": S("on", { preset_mode: "Auto", percentage: 33 }),
    "sensor.air_purifier_pm25": S("12", { unit_of_measurement: "μg/m³" }),
  });
  D = devOf(r);
  eq("12 μg/m³ threshold blends mint and green smoothly", D.flow.style.getPropertyValue("--glow"), "rgb(83, 213, 165)");

  r = render({
    "fan.air_purifier": S("on", { preset_mode: "None", percentage: 100 }),
    "sensor.air_purifier_pm25": S("110", { unit_of_measurement: "μg/m³" }),
  });
  D = devOf(r);
  eq("poor AQI: coral colour", D.flow.style.getPropertyValue("--glow"), "rgb(242, 102, 74)");
  eq("level 3: fast airflow", D.flow.style.getPropertyValue("--blow-s"), "1.4s");
  eq("level 3: label", D.label.textContent, "Level 3 · 110 μg/m³");
  const grad = r.card.shadowRoot.querySelector("#fp-pur-grad");
  check("purifier airflow defines #fp-pur-grad linearGradient", !!grad && grad.querySelectorAll("stop").length === 3);
  eq("purifier airflow gradient origin stop tracks poor colour", grad.querySelectorAll("stop")[0].getAttribute("stop-color"), "#F2664A");

  eq("purifier panel opens shared climate console config without compact flag",
    [pur.panel, !!pur.panel_compact, pur.panel_config],
    ["air-purifier-console-card", false, { dashboard: "/dashboard-climate/purifier" }]);

  // Tapping purifier opens compact dialog.panel containing air-purifier-console-card, and close-panel closes it
  const SL = loadCard("floorplan-card.js");
  SL.sandbox.window.customElements = { get: (t) => (t === pur.panel ? class {} : undefined) };
  SL.sandbox.document.createElement = ((make) => (t) => {
    const e = make(t);
    if (t === pur.panel) { e.configs = []; e.setConfig = function (cfg) { this.configs.push(cfg); }; }
    return e;
  })(SL.sandbox.document.createElement);
  const card = new SL.Card();
  card.setConfig(JSON.parse(JSON.stringify(CFG)));
  card.hass = mkHass(house({}));
  SL.flushTimers();
  const sDev = card._devices.find((x) => x.cfg.entity === "fan.air_purifier");
  fire(sDev.btn, "pointerdown", { button: 0 });
  fire(sDev.btn, "pointerup", {});
  const dlg = card.shadowRoot.querySelector("dialog.panel");
  const inner = dlg && dlg.querySelector(pur.panel);
  check("tap opens fullscreen tabbed climate modal", !!dlg && dlg.classList.contains("tabbed") && !dlg.classList.contains("compact"));
  eq("modal card receives panel_config", inner && inner.configs, [pur.panel_config]);
  if (inner) fire(inner, "close-panel", {});
  check("close-panel event closes the dialog", !card.shadowRoot.querySelector("dialog.panel"));
}

/* --- voltage guard visuals & console card ----------------------------------- */

group = "voltage guard: ";
{
  const vpStates = (mode, over) => {
    const endsAt = mode === "stabilizing" ? new Date(Date.now() + 330000).toISOString() : null;
    const devs = {
      freezer: {
        mode,
        reason: mode === "cut" ? "soft_low" : "",
        since: new Date(Date.now() - 60000).toISOString(),
        cut_at: mode === "cut" ? new Date(Date.now() - 3600000).toISOString() : null,
        stabilize_ends_at: endsAt,
      },
      fridge: { mode: "idle", reason: "" },
    };
    return Object.assign({
      "input_boolean.freezer_voltage_protection": S("on"),
      "input_boolean.fridge_voltage_protection": S("on"),
      "input_number.freezer_stabilize_minutes": S("10"),
      "sensor.freezer_plug_power": S(mode === "cut" ? "0" : "92", { unit_of_measurement: "W" }),
      "sensor.freezer_plug_voltage": S(mode === "cut" ? "195" : "225", { unit_of_measurement: "V" }),
      "switch.freezer_plug": S(mode === "cut" ? "off" : "on"),
      "sensor.voltage_protection": S(mode === "idle" ? "ok" : mode, { devices: devs }),
    }, over || {});
  };

  const renderPlan = (states) => {
    const L = loadCard("floorplan-card.js");
    const card = new L.Card();
    card.setConfig(JSON.parse(JSON.stringify(CFG)));
    card.hass = mkHass(house(states));
    L.flushTimers();
    const dev = card._devices.find((x) => x.cfg.entity === "switch.freezer_plug");
    return { L, card, dev };
  };

  {
    const { card, dev } = renderPlan(vpStates("idle"));
    eq("normal state keeps configured blue glow", dev.spot.style.getPropertyValue("--glow"), "rgb(90, 156, 255)");
    eq("normal state has no vg-ring stabilizing class", dev.spot.classList.contains("vg-stab"), false);
    card.disconnectedCallback();
  }
  {
    const { card, dev } = renderPlan(vpStates("waiting_idle"));
    check("waiting_idle applies amber vg-wait class", dev.spot.classList.contains("vg-wait")
      && dev.spot.style.getPropertyValue("--glow") === "rgb(255, 166, 0)");
    card.disconnectedCallback();
  }
  {
    const { card, dev } = renderPlan(vpStates("cut"));
    check("cut applies red vg-cut class & Cut label", dev.spot.classList.contains("vg-cut")
      && dev.label.textContent === "Cut" && !dev.btn.classList.contains("on"));
    card.disconnectedCallback();
  }
  {
    const { card, dev } = renderPlan(vpStates("stabilizing"));
    check("stabilizing enables vg-stab bezel, draining level & MM:SS label",
      dev.spot.classList.contains("vg-stab")
      && /^\d\d:\d\d$/.test(dev.label.textContent)
      && Number(dev.spot.style.getPropertyValue("--level")) < 1
      && Number(dev.vgRing.style.getPropertyValue("--vg-frac")) < 1
      && card._vgInterval != null);
    card.hass = mkHass(house(vpStates("idle")));
    eq("stabilizing interval stops when returning to idle", card._vgInterval, null);
    card.disconnectedCallback();
  }
  {
    const { card, dev } = renderPlan(vpStates("override"));
    check("override applies violet vg-over class", dev.spot.classList.contains("vg-over")
      && dev.spot.style.getPropertyValue("--glow") === "rgb(192, 132, 252)");
    card.disconnectedCallback();
  }

  // Voltage guard console card: 2-step OFF safety, Force ON, Re-arm, drawer & ticker cleanup
  const LC = loadCard("voltage-guard-console-card.js");
  const cc = new LC.Card();
  cc.setConfig({ device: "freezer" });
  cc.hass = mkHass(vpStates("idle", {
    "input_number.freezer_cut_voltage": S("200"),
    "input_number.freezer_emergency_low_voltage": S("182"),
    "input_number.freezer_recover_voltage": S("207"),
    "input_number.freezer_recover_high_voltage": S("245"),
    "input_number.freezer_high_voltage": S("253"),
    "input_number.freezer_idle_power": S("5"),
    "input_number.freezer_stall_power": S("250"),
    "input_number.freezer_long_off_hours": S("8"),
  }));
  const root = cc.shadowRoot;
  eq("console renders voltage tile", root.querySelector(".val-volt").textContent, "225 V");
  eq("console renders power tile", root.querySelector(".val-power").textContent, "92 W");
  fire(root.querySelector(".btn-power"), "click");
  eq("first tap arms 2-step OFF without calling switch.turn_off",
    [root.querySelector(".btn-power").textContent, cc._hass.calls.length],
    ["Tap again to turn OFF?", 0]);
  fire(root.querySelector(".btn-power"), "click");
  eq("second tap calls switch.turn_off",
    cc._hass.calls.map((c) => [c[0], c[1], c[2].entity_id]),
    [["switch", "turn_off", "switch.freezer_plug"]]);
  fire(root.querySelector(".drawer-toggle"), "click");
  eq("thresholds drawer opens on click", root.querySelector(".drawer-body").classList.contains("hidden"), false);
  cc.hass = mkHass(vpStates("cut"));
  fire(root.querySelector(".btn-force"), "click");
  eq("Force ON calls voltage_protection_force_on",
    cc._hass.calls.slice(-1)[0], ["script", "voltage_protection_force_on", { id: "freezer" }]);
  cc.hass = mkHass(vpStates("override"));
  fire(root.querySelector(".btn-rearm"), "click");
  eq("Re-arm calls voltage_protection_reset_override",
    cc._hass.calls.slice(-1)[0], ["script", "voltage_protection_reset_override", { id: "freezer" }]);
  cc.hass = mkHass(vpStates("stabilizing"));
  check("console starts 1s ticker during stabilizing", cc._tick != null);
  cc.disconnectedCallback();
  eq("console cleans up ticker on disconnect", cc._tick, null);
}

/* --- living room CCT ceiling lamp ------------------------------------------ */

group = "living cct lamp: ";
{
  const ceilCfg = CFG.lights.find((l) => l.entity === "light.living_room_ceiling_light");
  check("dashboard living ceiling light config exists with dual overlay, cap & panel",
    !!ceilCfg && !!ceilCfg.overlay_cool && ceilCfg.cap_pct === 60
    && ceilCfg.boost_entity === "input_boolean.living_room_light_boost"
    && ceilCfg.panel === "living-light-console-card" && !ceilCfg.panel_compact);

  const ceilOf = (r) => r.card._lights.find((x) => x.cfg.entity === ceilCfg.entity);
  const cctStates = (pct, kelvin, boost = "off") => ({
    [ceilCfg.entity]: pct > 0
      ? S("on", {
        supported_color_modes: ["color_temp", "xy"],
        color_mode: "color_temp",
        brightness: Math.round((pct / 100) * 255),
        color_temp_kelvin: kelvin,
      })
      : S("off", { supported_color_modes: ["color_temp", "xy"] }),
    [ceilCfg.boost_entity]: S(boost),
  });

  // Off state zeros both warm and cool overlays
  {
    const r = render(cctStates(0, 3200));
    const L = ceilOf(r);
    eq("off zeroes warm & cool overlays", [L.overlay.style.opacity, L.overlayCool.style.opacity], ["0", "0"]);
  }

  // Warm (2700 K), neutral-balanced (4000 K), and cool (6500 K) mixing + live glow RGB
  {
    const rw = render(cctStates(60, 2700));
    const Lw = ceilOf(rw);
    const rn = render(cctStates(60, 4000));
    const Ln = ceilOf(rn);
    const rc = render(cctStates(60, 6500));
    const Lc = ceilOf(rc);
    check("2700 K is warm-overlay dominant",
      Number(Lw.overlay.style.opacity) > Number(Lw.overlayCool.style.opacity)
      && Number(Lw.overlayCool.style.opacity) > 0);
    check("4000 K shifts more light to cool overlay than warm",
      Number(Ln.overlayCool.style.opacity) > Number(Ln.overlay.style.opacity));
    check("6500 K zeroes warm overlay and drives cool overlay full",
      Lw.overlay.style.opacity !== "0" && Lc.overlay.style.opacity === "0"
      && Number(Lc.overlayCool.style.opacity) > 0.5);
    const parseRgb = (s) => (s.match(/\d+/g) || []).map(Number);
    const glowWarm = parseRgb(Lw.spot.style.getPropertyValue("--glow"));
    const glowCool = parseRgb(Lc.spot.style.getPropertyValue("--glow"));
    check("spot glow shifts from amber at 2700 K to blue-white at 6500 K",
      glowWarm[0] > glowWarm[2] && glowCool[2] > glowCool[0]);
    eq("row readout includes brightness and Kelvin", Lw.value.textContent, "60% · 2700 K");
  }

  // Dynamic 60% / 100% slider cap via boost_entity
  {
    const r = render(cctStates(50, 3200, "off"));
    const L = ceilOf(r);
    eq("capped slider max is 60 when boost is off", [L.slider.max, L.rowSlider.max], ["60", "60"]);
    L.slider.value = "88";
    fire(L.slider, "change");
    eq("capped slider clamps sent brightness to 60",
      r.hass.calls.slice(-1)[0], ["light", "turn_on", { entity_id: ceilCfg.entity, brightness_pct: 60 }]);

    const h2 = mkHass(house(cctStates(50, 3200, "on")));
    r.card.hass = h2;
    r.L.flushTimers();
    eq("unlocked slider max is 100 when boost is on", [L.slider.max, L.rowSlider.max], ["100", "100"]);
    L.slider.value = "88";
    fire(L.slider, "change");
    eq("unlocked slider sends 88% when boost is on",
      h2.calls.slice(-1)[0], ["light", "turn_on", { entity_id: ceilCfg.entity, brightness_pct: 88 }]);
  }

  // Tap toggles light; 500 ms hold opens living-light-console-card; mobile row head tap opens it too
  {
    const mountPanel = () => {
      const L = loadCard("floorplan-card.js");
      L.sandbox.window.customElements = { get: (t) => (t === ceilCfg.panel ? class {} : undefined) };
      L.sandbox.document.createElement = ((make) => (t) => {
        const e = make(t);
        if (t === ceilCfg.panel) { e.configs = []; e.setConfig = function (c) { this.configs.push(c); }; }
        return e;
      })(L.sandbox.document.createElement);
      const card = new L.Card();
      card.setConfig(JSON.parse(JSON.stringify(CFG)));
      const hass = mkHass(house(cctStates(60, 3200, "off")));
      card.hass = hass;
      L.flushTimers();
      return { L, card, hass, item: card._lights.find((x) => x.cfg.entity === ceilCfg.entity) };
    };

    const mTap = mountPanel();
    fire(mTap.item.btn, "pointerdown", { button: 0 });
    fire(mTap.item.btn, "pointerup");
    eq("tap toggles ceiling light without opening modal",
      [mTap.hass.calls, mTap.card.shadowRoot.querySelector("dialog.panel")],
      [[["homeassistant", "toggle", { entity_id: ceilCfg.entity }]], null]);

    const mHold = mountPanel();
    fire(mHold.item.btn, "pointerdown", { button: 0 });
    mHold.L.flushTimers();
    fire(mHold.item.btn, "pointerup");
    const dlg = mHold.card.shadowRoot.querySelector("dialog.panel");
    const panelEl = dlg && dlg.querySelector(ceilCfg.panel);
    const hLeft = dlg && dlg.querySelector(".panel-head .panel-head-left");
    eq("hold opens fullscreen living-light-console-card modal with left close button",
      [!!dlg && !dlg.classList.contains("compact"), !!hLeft && hLeft.children[0].classList.contains("panel-close"), !!panelEl, panelEl && panelEl.configs, mHold.hass.calls.length],
      [true, true, true, [ceilCfg.panel_config], 0]);
    mHold.card.disconnectedCallback();

    const mRow = mountPanel();
    fire(mRow.item.name, "click");
    const dlgRow = mRow.card.shadowRoot.querySelector("dialog.panel");
    check("mobile row name click opens living-light-console-card modal",
      !!dlgRow && !!dlgRow.querySelector(ceilCfg.panel));
    mRow.card.disconnectedCallback();
  }
}

/* --- shared fullscreen modal wrapper (card-modal.js) ----------------------- */
{
  const src = fs.readFileSync(path.join(__dirname, "..", "config", "www", "floorplan-card.js"), "utf8");
  check("floorplan-card imports card-modal.js",
    /^import \{ CARD_MODAL_CSS, openCardModal \} from "\.\/card-modal\.js\?v=1\.0\.1";$/m.test(src));
  check("floorplan-card interpolates CARD_MODAL_CSS", src.includes("${CARD_MODAL_CSS}"));
  check("floorplan-card defines no shrunken .compact dialog", !/dialog\.panel\.compact/.test(src));
  check("floorplan-card defines no .stage.panel-open isolation rule", !/\.stage\.panel-open\b/.test(src));
  const stageCss = /\n\.stage \{([^}]*)\}/.exec(src);
  check(".stage creates no stacking context (no transform/filter/isolation/z-index)",
    !!stageCss && !/\b(transform|filter|isolation|z-index|will-change)\b/.test(stageCss[1]),
    stageCss ? stageCss[1] : "missing .stage rule");
  check("dashboard_home.json contains no panel_compact", !JSON.stringify(CFG).includes("panel_compact"));

  const L = loadCard("floorplan-card.js");
  L.sandbox.window.customElements = { get: (t) => (t === "router-console-card" || t === "climate-console-card" ? class {} : undefined) };
  const card = new L.Card();
  card.setConfig(JSON.parse(JSON.stringify(CFG)));
  card.hass = mkHass(house({}));
  L.flushTimers();

  const routerDev = card._devices.find((x) => x.cfg.panel === "router-console-card");
  fire(routerDev.btn, "pointerdown", { button: 0 });
  fire(routerDev.btn, "pointerup", {});
  const rDlg = card.shadowRoot.querySelector("dialog.panel");
  const rLeft = rDlg && rDlg.querySelector(".panel-head .panel-head-left");
  check("non-tabbed modal opens fullscreen with .panel-head and left .panel-close",
    !!rDlg && rDlg.classList.contains("cm-dialog") && !rDlg.classList.contains("compact")
      && !!rLeft && rLeft.children[0].classList.contains("panel-close")
      && rLeft.children[1].classList.contains("cm-head-sep"));
  check(".stage does not get panel-open class while modal is open",
    !card._stage.classList.contains("panel-open"));
  card._closePanel();
  check(".stage does not have panel-open class after modal closes",
    !card._stage.classList.contains("panel-open"));

  const climateDev = card._devices.find((x) => x.cfg.panel === "climate-console-card");
  fire(climateDev.btn, "pointerdown", { button: 0 });
  fire(climateDev.btn, "pointerup", {});
  const cDlg = card.shadowRoot.querySelector("dialog.panel");
  const cLeft = cDlg && cDlg.querySelector(".panel-head .panel-head-left");
  check("tabbed climate modal opens fullscreen with left .panel-close",
    !!cDlg && cDlg.classList.contains("tabbed") && cDlg.classList.contains("cm-dialog")
      && !cDlg.classList.contains("compact")
      && !!cLeft && cLeft.children[0].classList.contains("panel-close")
      && cLeft.children[1].classList.contains("cm-head-sep"));
  card.disconnectedCallback();
}

/* --- split two-layer toolbar wrapper (card-layout.js) ---------------------- */
{
  const src = fs.readFileSync(path.join(__dirname, "..", "config", "www", "floorplan-card.js"), "utf8");
  check("floorplan-card imports card-layout.js",
    /^import \{ CARD_LAYOUT_CSS, createToolbarSplitLayout \} from "\.\/card-layout\.js\?v=1\.0\.1";$/m.test(src));
  check("floorplan-card interpolates CARD_LAYOUT_CSS", src.includes("${CARD_LAYOUT_CSS}"));
  const topBarCss = /\n\.top-bar \{([^}]*)\}/.exec(src);
  check(".top-bar is not position: absolute",
    !!topBarCss && !/position:\s*absolute/.test(topBarCss[1]));

  const L = loadCard("floorplan-card.js");
  const card = new L.Card();
  card.setConfig(JSON.parse(JSON.stringify(CFG)));
  card.hass = mkHass(house({}));
  L.flushTimers();
  const shell = card.shadowRoot.querySelector(".cl-shell");
  const toolbar = shell && shell.querySelector(".cl-toolbar.top-bar");
  const content = shell && shell.querySelector(".cl-content.stage-layer");
  const stage = content && content.querySelector(".stage");
  const backEl = shell && shell.querySelector(".cw-scene-back");
  check("split layout separates .top-bar and .stage into independent sibling layers",
    !!shell && !!toolbar && !!content && !!stage
      && toolbar.parentNode === shell
      && content.parentNode === shell
      && shell.children.indexOf(toolbar) < shell.children.indexOf(content)
      && (!backEl || shell.children.indexOf(backEl) < shell.children.indexOf(toolbar))
      && !stage.querySelector(".top-bar"));
  check("quick-links live inside Layer 1 toolbar", !!toolbar && !!toolbar.querySelector(".quick-links"));
  check("status chip lives inside Layer 1 toolbar", !!toolbar && !!toolbar.querySelector(".status"));
  check("toolbar is visible when links exist", !toolbar.classList.contains("cl-empty"));
  card.disconnectedCallback();

  // Config without links or weather: toolbar collapses when status is hidden and expands when shown.
  const noLinksCfg = JSON.parse(JSON.stringify(CFG));
  delete noLinksCfg.links;
  delete noLinksCfg.weather;
  const L2 = loadCard("floorplan-card.js");
  const c2 = new L2.Card();
  c2.setConfig(noLinksCfg);
  c2.hass = mkHass(house({}));
  L2.flushTimers();
  const tb2 = c2.shadowRoot.querySelector(".cl-toolbar.top-bar");
  const sh2 = c2.shadowRoot.querySelector(".cl-shell");
  eq("no links + hidden status collapses toolbar",
    [tb2.classList.contains("cl-empty"), sh2.classList.contains("cl-toolbar-empty")],
    [true, true]);
  c2.hass = mkHass(house({ [P.down]: S("on", {}), [P.runtime]: S("3.4", {}) }));
  L2.flushTimers();
  eq("no links + visible status chip expands toolbar",
    [tb2.classList.contains("cl-empty"), sh2.classList.contains("cl-toolbar-empty")],
    [false, false]);
  c2.disconnectedCallback();
}

/* --- independent weather component (card-weather.js) ----------------------- */

group = "weather: ";
{
  const src = fs.readFileSync(path.join(__dirname, "..", "config", "www", "floorplan-card.js"), "utf8");
  check("floorplan-card imports card-weather.js",
    /^import \{ CARD_WEATHER_CSS, WEATHER_HELP, createWeatherComponent \} from "\.\/card-weather\.js\?v=1\.2\.0";$/m.test(src));
  check("floorplan-card CSS has zero backdrop-filter", !/backdrop-filter/i.test(src));
  check("floorplan-card .flow path and .stream path.current have zero drop-shadow",
    !/\.flow path \{[^}]*drop-shadow/.test(src) && !/\.stream path\.current \{[^}]*drop-shadow/.test(src));
  check("floorplan-card @keyframes printer-glow is GPU opacity-only",
    /@keyframes printer-glow \{[^}]*opacity:/.test(src) && !/@keyframes printer-glow \{[^}]*box-shadow/.test(src));
  {
    const lamp = CFG.lights[0];
    const offR = render({ [lamp.entity]: S("off", { supported_color_modes: ["onoff"] }) });
    const onR = render({ [lamp.entity]: S("on", { supported_color_modes: ["onoff"] }) });
    check(".overlay.lit toggles cleanly with lamp state",
      !offR.card._lights[0].overlay.classList.contains("lit")
        && onR.card._lights[0].overlay.classList.contains("lit"));
  }
  check("floorplan-card interpolates CARD_WEATHER_CSS", src.includes("${CARD_WEATHER_CSS}"));
  eq("dashboard configures weather.forecast_home_assistant", CFG.weather, "weather.forecast_home_assistant");

  const r = render({ [CFG.sun]: S("above_horizon", { elevation: 25 }) });
  const shell = r.$(".cl-shell");
  const toolbar = r.$(".cl-toolbar.top-bar");
  const content = r.$(".cl-content.stage-layer");
  const stage = r.$(".stage");
  const plane = r.$(".plane");
  const bar = r.$(".cw-bar");
  const back = r.$(".cw-scene-back");
  const front = r.$(".cw-scene-front");
  check(".cw-bar is a direct child of Layer 1 toolbar, outside stage and plane",
    !!bar && !!toolbar && bar.parentNode === toolbar && !stage.querySelector(".cw-bar") && !plane.querySelector(".cw-bar"));
  check(".cw-scene-back fills .cl-shell before .top-bar and .cw-scene-front fills .cl-content after .stage",
    !!back && !!front && !!shell && !!content
      && shell.children[0] === back && shell.children[1] === toolbar && shell.children[2] === content
      && content.children[0] === stage && content.children[1] === front
      && !stage.querySelector(".cw-scene-back, .cw-scene-front")
      && !plane.querySelector(".cw-scene-back, .cw-scene-front"));

  const states = [
    ["sunny", "clear", "Sunny", "mdi:weather-sunny"],
    ["clear-night", "clear-night", "Clear", "mdi:weather-night"],
    ["cloudy", "cloudy", "Cloudy", "mdi:weather-cloudy"],
    ["rainy", "rain", "Rainy", "mdi:weather-rainy"],
    ["lightning-rainy", "storm", "Thunderstorm", "mdi:weather-lightning-rainy"],
    ["snowy", "snow", "Snowy", "mdi:weather-snowy"],
    ["fog", "fog", "Fog", "mdi:weather-fog"],
    ["windy", "wind", "Windy", "mdi:weather-windy"],
    ["unavailable", "none", "Unavailable", "mdi:weather-cloudy-alert"],
  ];
  for (const [st, visual, label, icon] of states) {
    const x = render({
      [CFG.sun]: S("above_horizon", { elevation: 25 }),
      [CFG.weather]: S(st, st === "unavailable" ? {} : {
        temperature: 4.2, temperature_unit: "°C", humidity: 80, wind_speed: 12, wind_speed_unit: "km/h",
      }),
    });
    eq(st + " updates data-weather, label and icon",
      [x.$(".cw-bar").dataset.weather, x.$(".cw-scene-back").dataset.weather,
        x.$(".cw-scene-front").dataset.weather, x.$(".cw-cond").textContent,
        x.$(".cw-icon").getAttribute("icon")],
      [visual, visual, visual, label, icon]);
    const tipLines = x.$(".cw-pill").dataset.tip.split("\n");
    check(st + " tooltip format valid",
      tipLines.length === 4 && tipLines.every((l) => l.length <= 90) && /^E\.g\. /.test(tipLines[2]),
      tipLines);
  }

  // Click on weather pill opens hass-more-info for the weather entity.
  const opened = [];
  r.card.addEventListener("hass-more-info", (e) => opened.push(e.detail.entityId));
  fire(r.$(".cw-pill"), "click");
  eq("clicking .cw-pill opens weather entity dialog", opened, [CFG.weather]);
  r.card.disconnectedCallback();

  // Weather alone (without links and with hidden status) keeps toolbar expanded.
  const weatherOnlyCfg = JSON.parse(JSON.stringify(CFG));
  delete weatherOnlyCfg.links;
  const Lw = loadCard("floorplan-card.js");
  const cw = new Lw.Card();
  cw.setConfig(weatherOnlyCfg);
  cw.hass = mkHass(house({}));
  Lw.flushTimers();
  eq("weather alone keeps toolbar expanded",
    [cw.shadowRoot.querySelector(".cl-toolbar.top-bar").classList.contains("cl-empty"),
      cw.shadowRoot.querySelector(".cl-shell").classList.contains("cl-toolbar-empty")],
    [false, false]);
  cw.disconnectedCallback();

  // Config without weather creates no .cw-bar or .cw-scene-* elements.
  const noWeatherCfg = JSON.parse(JSON.stringify(CFG));
  delete noWeatherCfg.weather;
  const Ln = loadCard("floorplan-card.js");
  const cn = new Ln.Card();
  cn.setConfig(noWeatherCfg);
  cn.hass = mkHass(house({}));
  Ln.flushTimers();
  check("no weather config creates no weather nodes",
    !cn.shadowRoot.querySelector(".cw-bar, .cw-scene-back, .cw-scene-front"));
  cn.disconnectedCallback();
}

/* --- report ---------------------------------------------------------------- */

if (failures.length) {
  console.log(failures.map((f) => "FAIL " + f).join("\n"));
  console.log("test_floorplan_card: " + failures.length + " failed, " + pass + " passed");
  process.exit(1);
}
console.log("test_floorplan_card: ok — " + pass + " checks");
