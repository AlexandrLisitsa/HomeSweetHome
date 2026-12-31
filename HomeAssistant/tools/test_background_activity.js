/**
 * Cross-card background-activity regression tests for HomeAssistant/config/www/.
 *
 *     node HomeAssistant/tools/test_background_activity.js
 *
 * Verifies that hidden tabs, covered modals, offscreen cards, closed consoles,
 * and unrelated `hass` entity updates do not keep timers, camera streams, WS
 * fetches, CSS keyframes, or redundant DOM rebuilds running.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { WWW, Element, loadCard, mkHass, S, fire, flush } = require("./fake_dom");

let pass = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++;
  else failures.push(label + (detail !== undefined ? ": " + JSON.stringify(detail) : ""));
}
function eq(label, got, want) {
  check(label, JSON.stringify(got) === JSON.stringify(want), { got, want });
}

function makeTrackedEnv(extra) {
  const docListeners = new Map();
  const winListeners = new Map();
  const activeIntervals = new Map();
  const activeTimeouts = new Map();
  const intervalMs = [];
  let nextId = 1;
  let ioCb = null;
  let ioDisconnects = 0;

  const doc = {
    hidden: false,
    body: new Element("body"),
    head: new Element("head"),
    getElementById: () => null,
    querySelector: () => null,
    createElement: (t) => new Element(t),
    createElementNS: (_ns, t) => new Element(t),
    addEventListener: (type, fn) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      const set = docListeners.get(type);
      if (set) set.delete(fn);
    },
  };
  const win = {
    customCards: [],
    setInterval: (fn, ms) => {
      const id = nextId++;
      activeIntervals.set(id, { fn, ms });
      intervalMs.push(ms);
      return id;
    },
    clearInterval: (id) => activeIntervals.delete(id),
    setTimeout: (fn, ms) => {
      const id = nextId++;
      activeTimeouts.set(id, { fn, ms });
      return id;
    },
    clearTimeout: (id) => activeTimeouts.delete(id),
    addEventListener: (type, fn) => {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      const set = winListeners.get(type);
      if (set) set.delete(fn);
    },
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    IntersectionObserver: class {
      constructor(cb) { ioCb = cb; }
      observe() {}
      disconnect() { ioDisconnects++; }
    },
    location: { protocol: "http:", search: "", pathname: "/dashboard-home", hash: "" },
    history: { replaceState: () => {}, pushState: () => {} },
  };
  const emitVis = (hidden) => {
    doc.hidden = hidden;
    const set = docListeners.get("visibilitychange");
    if (set) Array.from(set).forEach((fn) => fn());
  };
  const emitIO = (isIntersecting) => {
    if (ioCb) ioCb([{ isIntersecting }]);
  };
  const countListeners = (map) => Array.from(map.values()).reduce((s, set) => s + set.size, 0);
  const env = {
    doc,
    win,
    activeIntervals,
    activeTimeouts,
    intervalMs,
    emitVis,
    emitIO,
    docListenerCount: () => countListeners(docListeners),
    winListenerCount: () => countListeners(winListeners),
    ioDisconnects: () => ioDisconnects,
    extra: Object.assign({ document: doc, window: win, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout,
      setInterval: win.setInterval, clearInterval: win.clearInterval }, extra || {}),
  };
  return env;
}

function loadCardTracked(file, extra) {
  const env = makeTrackedEnv(extra);
  const L = loadCard(file, env.extra);
  return { env, L };
}

function bumpHass(base, key, val) {
  const next = Object.assign({}, base.states, { [key]: S(String(val)) });
  return Object.assign({}, base, { states: next });
}

/* --- 1. card-weather.js --------------------------------------------------- */
{
  const src = fs.readFileSync(path.join(WWW, "card-weather.js"), "utf8").replace(/^export /gm, "");
  const rafQueue = new Map();
  let rafId = 1;
  const doc = {
    hidden: true,
    createElement: (t) => {
      const e = new Element(t);
      if (t === "canvas") {
        e.getContext = () => ({
          beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, stroke() {}, fill() {},
          clearRect() {}, setTransform() {},
        });
      }
      return e;
    },
    createElementNS: (_ns, t) => new Element(t),
  };
  const sandbox = {
    document: doc,
    requestAnimationFrame: (fn) => { const id = rafId++; rafQueue.set(id, fn); return id; },
    cancelAnimationFrame: (id) => { rafQueue.delete(id); },
    console, Date, Math, Number, JSON, Promise, Set,
  };
  vm.createContext(sandbox);
  vm.runInContext(
    src + "\n;globalThis.__w = { CARD_WEATHER_CSS, createWeatherComponent };",
    sandbox,
    { filename: "card-weather.js" }
  );
  const css = sandbox.__w.CARD_WEATHER_CSS;
  for (const cls of ["cw-cloud", "cw-fog-band"]) {
    const rule = (new RegExp("\\." + cls + " \\{([^}]*)\\}").exec(css) || [])[1] || "";
    check("weather " + cls + " defaults to animation-play-state: paused",
      /animation-play-state:\s*paused/.test(rule), rule);
  }
  check("weather enables cw-canvas display under rain", /\.cw-scene-back\[data-weather="rain"\] \.cw-canvas[\s\S]*?display:\s*block/.test(css));
  check("weather enables cw-canvas display under snow", /\.cw-scene-back\[data-weather="snow"\] \.cw-canvas[\s\S]*?display:\s*block/.test(css));
  check("weather enables cw-canvas display under wind", /\.cw-scene-back\[data-weather="wind"\] \.cw-canvas[\s\S]*?display:\s*block/.test(css));
  check("weather enables cw-fog-band running under fog", /\.cw-scene-front\[data-weather="fog"\] \.cw-fog-band\s*\{\s*animation-play-state:\s*running;/.test(css));
  check("weather enables cw-cloud running under cloudy", /\.cw-scene-back\[data-weather="cloudy"\] \.cw-cloud\s*\{\s*animation-play-state:\s*running;/.test(css));

  const shell = new Element("div");
  const toolbar = new Element("header");
  const content = new Element("div");
  const stage = new Element("div");
  const plane = new Element("div");
  stage.appendChild(plane);
  content.appendChild(stage);
  shell.appendChild(toolbar);
  shell.appendChild(content);
  const comp = sandbox.__w.createWeatherComponent({
    entity: "weather.home", shell, toolbar, content, stage, plane, onOpen: () => {},
  });
  let wsCalls = 0;
  const hass = {
    states: { "weather.home": S("rainy", { temperature: 5, humidity: 80, wind_speed: 10 }) },
    callWS: () => { wsCalls++; return Promise.resolve({ response: {} }); },
  };
  comp.update(hass, 1);
  eq("weather hidden tab skips forecast WS call and rAF", [wsCalls, rafQueue.size], [0, 0]);
  doc.hidden = false;
  comp.update({ states: { "weather.home": S("sunny", { temperature: 20 }) } }, 1);
  eq("weather clear state schedules 0 rAF", rafQueue.size, 0);
  comp.update(hass, 1);
  eq("weather rain state schedules 1 rAF when visible", rafQueue.size, 1);
  comp.setPaused(true);
  eq("weather setPaused(true) stops rAF", rafQueue.size, 0);
  comp.setPaused(false);
  eq("weather setPaused(false) resumes rAF", rafQueue.size, 1);
  comp.destroy();
  eq("weather destroy() stops rAF", rafQueue.size, 0);
  // Promise.resolve().then(...) runs asynchronously; flush microtasks in next block
  globalThis.__pendingWeatherCheck = () => eq("weather visible tab fetches forecast once", wsCalls, 1);
}

/* --- 2. floorplan-card.js ------------------------------------------------- */
{
  const { env, L } = loadCardTracked("floorplan-card.js");
  const mounted = [];
  env.win.customElements = { get: (t) => (t === "demo-console" ? class {} : undefined) };
  const origCreate = env.doc.createElement;
  env.doc.createElement = (t) => {
    const e = origCreate(t);
    if (t === "demo-console") {
      e.hassUpdates = 0;
      e.setConfig = () => {};
      Object.defineProperty(e, "hass", {
        get() { return e._h; },
        set(v) { e._h = v; e.hassUpdates++; },
      });
      mounted.push(e);
    }
    return e;
  };
  const card = new L.Card();
  card.isConnected = true;
  card.setConfig({
    image: "/local/floorplan/base.png",
    weather: "weather.home",
    devices: [
      {
        entity: "switch.fridge_plug",
        name: "Fridge",
        x: 50,
        y: 50,
        voltage_guard: "fridge",
        panel: "demo-console",
        panel_config: {},
      },
    ],
  });
  let renders = 0;
  const origRender = card._render.bind(card);
  card._render = () => { renders++; return origRender(); };
  const base = mkHass({
    "switch.fridge_plug": S("on"),
    "weather.home": S("rainy", { temperature: 5 }),
    "sensor.voltage_protection": S("ok", { devices: { fridge: { mode: "stabilizing", stabilize_ends_at: new Date(Date.now() + 60000).toISOString() } } }),
    "input_boolean.fridge_voltage_protection": S("on"),
  });
  card.connectedCallback();
  card.hass = base;
  const weatherPauses = [];
  const origSetPaused = card._weather.setPaused.bind(card._weather);
  card._weather.setPaused = (v) => { weatherPauses.push(v); return origSetPaused(v); };
  eq("floorplan stabilizing starts 1s vg timer", env.activeIntervals.size, 1);

  card._openPanel(card._config.devices[0]);
  check("floorplan pauses ha-card while modal is open", card._card.classList.contains("paused"));
  check("floorplan pauses .cl-shell and weather while modal is open",
    card._splitLayout.shell.classList.contains("paused") && weatherPauses[weatherPauses.length - 1] === true);
  eq("floorplan stops vg timer while modal is open", env.activeIntervals.size, 0);

  const beforeRenders = renders;
  const modalCard = mounted[0];
  const beforeModalHass = modalCard.hassUpdates;
  card.hass = bumpHass(base, "sensor.unrelated", 1);
  eq("floorplan defers own render while modal open", renders, beforeRenders);
  eq("floorplan forwards hass to open modal card when tab visible", modalCard.hassUpdates, beforeModalHass + 1);

  env.emitVis(true);
  card.hass = bumpHass(base, "sensor.unrelated", 2);
  eq("floorplan stops forwarding hass to modal card when tab hidden", modalCard.hassUpdates, beforeModalHass + 1);

  env.emitVis(false);
  eq("floorplan catches up modal card hass on tab visible", modalCard.hassUpdates, beforeModalHass + 2);
  eq("floorplan stays paused while modal still open", renders, beforeRenders);

  card._closePanel();
  check("floorplan unpauses ha-card after modal closes", !card._card.classList.contains("paused"));
  check("floorplan unpauses .cl-shell and weather after modal closes",
    !card._splitLayout.shell.classList.contains("paused") && weatherPauses[weatherPauses.length - 1] === false);
  check("floorplan catches up deferred render on modal close", renders > beforeRenders);
  eq("floorplan restarts vg timer after modal closes", env.activeIntervals.size, 1);

  // Stage scrolled offscreen pauses .cl-shell and weather without pausing card-level state updates.
  env.emitIO(false);
  check("floorplan stage scroll offscreen pauses .cl-shell and weather",
    card._splitLayout.shell.classList.contains("paused")
      && !card._card.classList.contains("paused")
      && weatherPauses[weatherPauses.length - 1] === true);
  env.emitIO(true);
  check("floorplan stage scroll back onscreen unpauses .cl-shell and weather",
    !card._splitLayout.shell.classList.contains("paused")
      && weatherPauses[weatherPauses.length - 1] === false);

  // Fast ref pre-check skips _fingerprintOf() on unrelated hass updates.
  card._vgActive = false;
  card._syncVgTimer(false);
  let fpCalls = 0;
  const origFp = card._fingerprintOf.bind(card);
  card._fingerprintOf = () => { fpCalls++; return origFp(); };
  card.hass = bumpHass(base, "sensor.unrelated_a", 10);
  card.hass = bumpHass(base, "sensor.unrelated_b", 20);
  eq("floorplan fast ref-check skips _fingerprintOf on unrelated hass updates", fpCalls, 0);

  card.disconnectedCallback();
  eq("floorplan disconnect clears timers and doc listeners", [env.activeIntervals.size, env.docListenerCount()], [0, 0]);
}

/* --- 3. meter-reading-popup.js bootstrap() -------------------------------- */
{
  const env = makeTrackedEnv();
  const ha = new Element("home-assistant");
  ha.isConnected = true;
  const statusObj = S("1", {
    pending_count: 1,
    pending: ["water"],
    water: { period: "2026-12", window_open: true, window_label: "25th – 28th", prev: { value: 2861 } },
  });
  ha.hass = mkHass({ "sensor.meter_readings_status": statusObj });
  ha.hass.user = { is_admin: true };
  env.doc.querySelector = (sel) => (sel === "home-assistant" ? ha : env.doc.body.querySelector(sel));
  let hassSets = 0;
  const origCreate = env.doc.createElement;
  env.doc.createElement = (t) => {
    const e = origCreate(t);
    if (t === "meter-reading-popup") {
      // Load real class instance below by swapping after loadCard
    }
    return e;
  };
  const loaded = loadCard("meter-reading-popup.js", Object.assign({}, env.extra, {
    __METER_POPUP_TEST__: true,
    URLSearchParams,
  }));
  const popupEl = new loaded.Card();
  popupEl.connectedCallback();
  const origDesc = Object.getOwnPropertyDescriptor(loaded.Card.prototype, "hass");
  Object.defineProperty(popupEl, "hass", {
    get() { return origDesc.get.call(this); },
    set(v) { hassSets++; origDesc.set.call(this, v); },
  });
  env.doc.createElement = (t) => (t === "meter-reading-popup" ? popupEl : origCreate(t));

  loaded.sandbox.__METER_POPUP_TEST__ = false;
  loaded.sandbox.__METER_POPUP_BOOTSTRAP__();
  eq("meter popup initial open modal uses 400ms poll", Array.from(env.activeIntervals.values()).map((x) => x.ms), [400]);
  const initialSets = hassSets;

  // Unrelated sensor update with identical watched entity refs skips el.hass assignment
  ha.hass = Object.assign({}, ha.hass, { states: Object.assign({}, ha.hass.states, { "sensor.other": S("42") }) });
  Array.from(env.activeIntervals.values())[0].fn();
  eq("meter popup bootstrap skips unchanged watched refs", hassSets, initialSets);

  // Snooze modal -> switches to 2000ms idle poll
  popupEl._localSnoozed = true;
  popupEl._render();
  Array.from(env.activeIntervals.values())[0].fn();
  eq("meter popup closed modal slows poll to 2000ms", Array.from(env.activeIntervals.values()).map((x) => x.ms), [2000]);

  // Hidden tab stops polling completely
  env.emitVis(true);
  eq("meter popup hidden tab clears interval", env.activeIntervals.size, 0);
  env.emitVis(false);
  eq("meter popup visible tab restarts interval", Array.from(env.activeIntervals.values()).map((x) => x.ms), [2000]);
}

/* --- 4. p2s-printer-console-card.js --------------------------------------- */
{
  const { env, L } = loadCardTracked("p2s-printer-console-card.js");
  const liveParent = new Element("div");
  const card = new L.Card();
  card.isConnected = true;
  card.setConfig({ camera_view: "auto" });
  card.connectedCallback();
  card.hass = mkHass({
    "sensor.p2s_print_status": S("running"),
    "camera.p2s_camera": S("streaming", { entity_picture: "/api/camera_proxy/camera.p2s_camera" }),
  });
  eq("p2s auto camera starts interval while visible", env.activeIntervals.size, 1);

  env.emitVis(true);
  check("p2s hidden sets paused attribute", card.hasAttribute("paused"));
  eq("p2s hidden stops camera still timer", env.activeIntervals.size, 0);
  check("p2s hidden clears auto camimg src", !card._r.camimg.getAttribute("src"));

  // Fake mounted live camCard to confirm unmount + resume
  const fakeCam = new Element("hui-picture-entity-card");
  liveParent.appendChild(fakeCam);
  card._camCard = fakeCam;
  card._camMode = "live";
  card._camWanted = true;
  card._suspendCamera();
  eq("p2s suspend unmounts live camCard", [card._camCard, fakeCam.parentNode], [null, null]);

  let renders = 0;
  const origR = card._render.bind(card);
  card._render = () => { renders++; return origR(); };
  card.hass = bumpHass(card._hass, "sensor.p2s_progress", 50);
  eq("p2s hidden defers set hass render", renders, 0);

  card._camMode = "auto";
  env.emitVis(false);
  check("p2s visible clears paused attribute", !card.hasAttribute("paused"));
  check("p2s visible catches up deferred render", renders > 0);
  eq("p2s visible restarts auto camera timer", env.activeIntervals.size, 1);

  card.disconnectedCallback();
  eq("p2s disconnect clears timer and doc listeners", [env.activeIntervals.size, env.docListenerCount()], [0, 0]);
}

/* --- 5. tv-console-card.js ------------------------------------------------ */
{
  const { env, L } = loadCardTracked("tv-console-card.js");
  const card = new L.Card();
  card.isConnected = true;
  card.setConfig({});
  card.connectedCallback();
  const base = mkHass({ "media_player.living_room_tv_samsung_7_series_43": S("on", { volume_level: 0.2 }) });
  card.hass = base;

  let renders = 0;
  const origR = card._render.bind(card);
  card._render = () => { renders++; return origR(); };
  card.hass = bumpHass(base, "sensor.unrelated", 123);
  eq("tv ignores unrelated hass update", renders, 0);

  env.emitVis(true);
  card.hass = bumpHass(base, "media_player.living_room_tv_samsung_7_series_43", "off");
  eq("tv defers render while tab hidden", renders, 0);
  env.emitVis(false);
  eq("tv catches up render when tab visible", renders, 1);

  card._toast("hi");
  card._ptr.active = true;
  card._ptr.dx = 10;
  card._ptr.timer = env.win.setTimeout(() => card._flushPointer(), 110);
  eq("tv has pending toast and pointer timers", env.activeTimeouts.size, 2);
  card.disconnectedCallback();
  eq("tv disconnect clears toast + pointer timers and doc listeners",
    [env.activeTimeouts.size, env.docListenerCount(), card._ptr.dx, card._ptr.active], [0, 0, 0, false]);
}

/* --- 6. motion, router, voltage-guard, air-purifier, living-light, climate - */
{
  const specs = [
    { file: "motion-console-card.js", cfg: {}, ent: "binary_sensor.0xa4c1386081a8a521_occupancy", val: "on", hasTimer: false },
    { file: "router-console-card.js", cfg: {}, ent: "sensor.archer_c80_ac1900_mu_mimo_wi_fi_router_download_speed", val: "100", hasTimer: true },
    { file: "air-purifier-console-card.js", cfg: {}, ent: "sensor.air_purifier_pm25", val: "15", hasTimer: false },
    { file: "living-light-console-card.js", cfg: {}, ent: "light.living_room_ceiling_light", val: "on", hasTimer: false },
    { file: "climate-console-card.js", cfg: { tab: "rooms" }, ent: "sensor.0xa4c13858c97f07f8_temperature", val: "22.5", hasTimer: true },
  ];
  for (const s of specs) {
    const { env, L } = loadCardTracked(s.file);
    const card = new L.Card();
    card.isConnected = true;
    card.setConfig(s.cfg);
    card.connectedCallback();
    const base = mkHass({ [s.ent]: S(s.val) });
    card.hass = base;
    if (s.hasTimer) eq(s.file + " starts timer while visible", env.activeIntervals.size, 1);

    let renders = 0;
    const origR = card._render.bind(card);
    card._render = () => { renders++; return origR(); };
    card.hass = bumpHass(base, "sensor.unrelated_temp", 99);
    eq(s.file + " skips unrelated hass update", renders, 0);

    env.emitVis(true);
    if (s.hasTimer) eq(s.file + " stops timer when hidden", env.activeIntervals.size, 0);
    card.hass = bumpHass(base, s.ent, s.val === "on" ? "off" : "99");
    eq(s.file + " defers render while hidden", renders, 0);

    env.emitVis(false);
    if (s.hasTimer) eq(s.file + " restarts timer when visible", env.activeIntervals.size, 1);
    eq(s.file + " catches up deferred render on visible", renders, 1);

    card.disconnectedCallback();
    eq(s.file + " disconnect leaves 0 timers and 0 doc listeners",
      [env.activeIntervals.size, env.docListenerCount()], [0, 0]);
  }

  // voltage-guard: stabilizing ticker stops on hidden/offscreen and skips unrelated hass
  const { env, L } = loadCardTracked("voltage-guard-console-card.js");
  const vg = new L.Card();
  vg.isConnected = true;
  vg.setConfig({ device: "fridge" });
  vg.connectedCallback();
  const base = mkHass({
    "switch.fridge_plug": S("off"),
    "sensor.voltage_protection": S("ok", { devices: { fridge: { mode: "stabilizing", stabilize_ends_at: new Date(Date.now() + 60000).toISOString() } } }),
  });
  vg.hass = base;
  eq("voltage-guard starts 1s ticker while stabilizing and visible", env.activeIntervals.size, 1);
  let renders = 0;
  const origR = vg._render.bind(vg);
  vg._render = () => { renders++; return origR(); };
  vg.hass = bumpHass(base, "sensor.unrelated", 7);
  eq("voltage-guard skips unrelated hass update", renders, 0);
  env.emitVis(true);
  eq("voltage-guard stops 1s ticker while hidden", env.activeIntervals.size, 0);
  vg.hass = bumpHass(base, "sensor.fridge_plug_voltage", 225);
  eq("voltage-guard defers render while hidden", renders, 0);
  env.emitVis(false);
  eq("voltage-guard restarts ticker and catches up render", [env.activeIntervals.size, renders], [1, 1]);
  vg.disconnectedCallback();
  eq("voltage-guard disconnect leaves 0 timers and 0 doc listeners",
    [env.activeIntervals.size, env.docListenerCount()], [0, 0]);
}

/* --- 7. dtek, powmr, jkbms, load-shedding --------------------------------- */
{
  // dtek-shutdowns-card.js
  const { env, L } = loadCardTracked("dtek-shutdowns-card.js");
  const card = new L.Card();
  card.isConnected = true;
  card.setConfig({ blocks: ["hero"] });
  card.connectedCallback();
  const base = mkHass({ "sensor.dtek_shutdowns": S("on", {}) });
  card.hass = base;
  eq("dtek starts 30s timer while visible", env.activeIntervals.size, 1);
  env.emitVis(true);
  eq("dtek stops 30s timer while hidden", env.activeIntervals.size, 0);
  check("dtek sets paused attribute while hidden", card.hasAttribute("paused"));
  card._fingerprint = "keep";
  card.hass = bumpHass(base, "sensor.dtek_shutdowns", "off");
  eq("dtek defers render while hidden", [card._lcDeferredRender, card._fingerprint], [true, "keep"]);
  env.emitVis(false);
  eq("dtek restarts 30s timer when visible", env.activeIntervals.size, 1);

  // Opening 24h modal pauses .wrap animations and stops timer
  card._lcData = {
    minStart: 0, todayN: 0, t0: 0, t1: 1, span: 1, byDn: { 0: {} },
    getDaySpans: () => ({ light: [], dark: [], est: false }),
  };
  card._lcItemFor = () => ({ date: new Date(2026, 11, 25), isToday: true, light: [], dark: [], est: false });
  card._setLcColHv = () => {};
  card._hideLcHover = () => {};
  card._openLcModal(0);
  check("dtek 24h modal adds lc-modal-open to wrap", card._shell.wrap.classList.contains("lc-modal-open"));
  eq("dtek 24h modal stops 30s timer", env.activeIntervals.size, 0);
  card._resetLcModalDom();
  check("dtek closing 24h modal removes lc-modal-open", !card._shell.wrap.classList.contains("lc-modal-open"));
  eq("dtek closing 24h modal restarts 30s timer", env.activeIntervals.size, 1);
  card.disconnectedCallback();
  eq("dtek disconnect leaves 0 timers and 0 doc listeners", [env.activeIntervals.size, env.docListenerCount()], [0, 0]);

  // powmr + jkbms
  for (const file of ["powmr-inverter-console-card.js", "jkbms-battery-console-card.js"]) {
    const t = loadCardTracked(file);
    const c = new t.L.Card();
    c.isConnected = true;
    c.setConfig({});
    c.connectedCallback();
    c.hass = mkHass({});
    eq(file + " starts 1s timer while visible", t.env.activeIntervals.size, 1);
    t.env.emitVis(true);
    check(file + " sets paused while hidden", c.hasAttribute("paused"));
    eq(file + " stops 1s timer while hidden", t.env.activeIntervals.size, 0);
    c.hass = mkHass({ "sensor.x": S("1") });
    eq(file + " defers render while hidden", c._deferredRender, true);
    t.env.emitVis(false);
    eq(file + " restarts 1s timer and clears deferred flag", [t.env.activeIntervals.size, c._deferredRender], [1, false]);
    c.disconnectedCallback();
    eq(file + " disconnect leaves 0 timers and 0 doc listeners", [t.env.activeIntervals.size, t.env.docListenerCount()], [0, 0]);
  }

  // load-shedding-card.js
  const ls = loadCardTracked("load-shedding-card.js");
  const lsc = new ls.L.Card();
  lsc.isConnected = true;
  lsc.setConfig({ blocks: ["hero"] });
  lsc.connectedCallback();
  lsc.hass = mkHass({});
  let lsRenders = 0;
  const origLsR = lsc._render.bind(lsc);
  lsc._render = (f) => { lsRenders++; return origLsR(f); };
  ls.env.emitVis(true);
  lsc.hass = mkHass({ "sensor.x": S("2") });
  eq("load-shedding defers render while paused", [lsRenders, lsc._deferredRender], [0, true]);
  ls.env.emitVis(false);
  eq("load-shedding catches up deferred render on resume", [lsRenders, lsc._deferredRender], [1, false]);
  lsc.disconnectedCallback();
  eq("load-shedding disconnect leaves 0 timers and 0 doc listeners", [ls.env.activeIntervals.size, ls.env.docListenerCount()], [0, 0]);
}

Promise.resolve().then(() => {
  if (globalThis.__pendingWeatherCheck) globalThis.__pendingWeatherCheck();
  if (failures.length) {
    console.log(failures.map((f) => "FAIL " + f).join("\n"));
    console.log("test_background_activity: " + failures.length + " failed, " + pass + " passed");
    process.exit(1);
  }
  console.log("test_background_activity: ok — " + pass + " checks");
});
