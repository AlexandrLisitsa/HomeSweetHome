/**
 * Motion Console Card (v1.0.0)
 *
 * Compact modal/panel card for motion- and presence-controlled lights:
 * - Hallway PIR sensor + input_boolean.hallway_light_sensor + hardware tuning
 * - Bathroom mmWave sensor + input_boolean.bathroom_light_sensor + tuning/lux
 */
import { cardTip } from "./card-tip.js?v=1.0.3";

const CARD = "motion-console-card";
const VERSION = "1.0.7";

const DEFAULTS = {
  tab: "hall",
  hall_presence: "binary_sensor.0xa4c1386081a8a521_occupancy",
  hall_auto: "input_boolean.hallway_light_sensor",
  hall_light: "light.hallway_relay",
  hall_keep_time: "select.0xa4c1386081a8a521_keep_time",
  hall_sensitivity: "select.0xa4c1386081a8a521_sensitivity",
  hall_battery: "sensor.0xa4c1386081a8a521_battery",
  hall_voltage: "sensor.0xa4c1386081a8a521_voltage",
  hall_hold_sec: 30,

  bath_presence: "binary_sensor.0xa4c138bd02b6c32c_presence",
  bath_auto: "input_boolean.bathroom_light_sensor",
  bath_light: "switch.0xf044d3fffebb0b3f",
  bath_fading: "number.0xa4c138bd02b6c32c_fading_time",
  bath_sensitivity: "number.0xa4c138bd02b6c32c_motion_detection_sensitivity",
  bath_lux: "sensor.0xa4c138bd02b6c32c_illuminance",
  bath_lux_interval: "number.0xa4c138bd02b6c32c_illuminance_interval",
  bath_indicator: "switch.0xa4c138bd02b6c32c_indicator",
  bath_battery: "sensor.0xa4c138bd02b6c32c_battery",
  bath_hold_sec: 90,

};

const TABS = [
  { id: "hall", label: "Hallway" },
  { id: "bath", label: "Bathroom" },
];

const HELP = {
  hall_auto: "Enables or pauses the hallway motion-controlled light automation.\n"
    + "E.g. On: turns light on at motion and off 30 s after clear. Off: manual control only.",
  bath_auto: "Enables or pauses the bathroom mmWave presence-controlled light automation.\n"
    + "E.g. On: keeps light on while occupied and off 90 s after clear. Off: manual control only.",
  light_toggle: "Switches this room's light directly.\n"
    + "Note: while motion auto-light is ON and someone is present, the automation turns it back on.",
  keep_time: "Hardware cooldown time on the hallway PIR sensor before it reports clear.\n"
    + "E.g. 30 s responds fastest; 120 s avoids brief dropouts while passing through.",
  hall_sens: "Hardware motion sensitivity of the hallway PIR sensor.\n"
    + "E.g. High catches subtle movement; Low reduces false triggers from drafts or pets.",
  fading: "Hardware fading hold time on the bathroom mmWave radar before clearing presence.\n"
    + "Drag and release to update the sensor.",
  bath_sens: "Hardware motion detection sensitivity (0-19) on the bathroom mmWave radar.\n"
    + "Drag and release to update the sensor.",
  indicator: "Toggles the status LED indicator on the bathroom presence sensor.",
};

const STYLE = `
  :host {
    display: block;
    --mc-bg: #11151d;
    --mc-panel: #181e29;
    --mc-line: rgba(255, 255, 255, 0.08);
    --mc-ink: #eef2f8;
    --mc-mute: #8b95a7;
    --mc-teal: #4ddcbe;
    --mc-warn: #d8a254;
    --mc-warm: #ffbe73;
    font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
    color: var(--mc-ink);
  }
  ha-card {
    background: var(--mc-bg);
    color: var(--mc-ink);
    border-radius: 18px;
    overflow: hidden;
    border: 1px solid var(--mc-line);
    box-shadow: none;
  }
  .mono {
    font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 16px 18px 12px 18px;
    border-bottom: 1px solid var(--mc-line);
    background: rgba(255, 255, 255, 0.02);
  }
  .title {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.2;
  }
  .sub {
    font-size: 11px;
    color: var(--mc-mute);
    margin-top: 2px;
  }
  .meta-pill {
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.1);
    color: rgba(238, 242, 248, 0.85);
    white-space: nowrap;
  }
  .tabs {
    display: flex;
    gap: 4px;
    padding: 8px 14px;
    border-bottom: 1px solid var(--mc-line);
    background: rgba(0, 0, 0, 0.22);
  }
  .tab {
    flex: 1 1 0;
    appearance: none;
    border: 0;
    border-radius: 9px;
    padding: 7px 10px;
    background: transparent;
    color: var(--mc-mute);
    font: 600 12.5px/16px inherit;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    transition: background 0.15s ease, color 0.15s ease;
  }
  .tab:hover { color: #fff; background: rgba(255, 255, 255, 0.06); }
  .tab.active { background: rgba(255, 255, 255, 0.15); color: #fff; }
  .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--mc-teal);
    flex: none;
  }
  .dot.off { background: var(--mc-warn); }
  .body {
    padding: 16px 18px 18px;
    display: flex;
    flex-direction: column;
    gap: 13px;
  }
  .banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 14px;
    border-radius: 13px;
    border: 1px solid rgba(77, 220, 190, 0.34);
    background: rgba(77, 220, 190, 0.08);
    transition: border-color 0.2s ease, background 0.2s ease;
  }
  .banner.manual {
    border-color: rgba(216, 162, 84, 0.42);
    background: rgba(216, 162, 84, 0.09);
  }
  .banner-title { font-size: 13.5px; font-weight: 600; }
  .banner-desc { font-size: 11.5px; color: rgba(238, 242, 248, 0.72); margin-top: 2px; }
  .switch {
    position: relative;
    flex: none;
    width: 48px;
    height: 27px;
    border-radius: 999px;
    border: 0;
    padding: 0;
    cursor: pointer;
    background: rgba(255, 255, 255, 0.22);
    transition: background 0.18s ease;
  }
  .switch.on { background: var(--mc-teal); }
  .switch.warm.on { background: var(--mc-warn); }
  .switch::after {
    content: "";
    position: absolute;
    left: 3px;
    top: 3px;
    width: 21px;
    height: 21px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.18s ease;
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.35);
  }
  .switch.on::after { transform: translateX(21px); }
  .switch.sm { transform: scale(0.86); transform-origin: right center; }
  .switch:focus-visible, .tab:focus-visible, .seg button:focus-visible, .mini-btn:focus-visible {
    outline: 2px solid var(--mc-ink);
    outline-offset: 2px;
  }
  .grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 9px;
  }
  .stat {
    border: 1px solid var(--mc-line);
    border-radius: 12px;
    background: var(--mc-panel);
    padding: 10px 12px;
  }
  .sk {
    font-size: 10px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--mc-mute);
  }
  .sv {
    margin-top: 4px;
    font-size: 15px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .sv.teal { color: var(--mc-teal); }
  .sv.warm { color: var(--mc-warm); }
  .sv.warn { color: var(--mc-warn); }
  .mini-btn {
    appearance: none;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(255, 255, 255, 0.06);
    color: var(--mc-ink);
    border-radius: 8px;
    padding: 3px 9px;
    font: 600 11px/15px inherit;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }
  .mini-btn:hover { background: rgba(255, 255, 255, 0.15); border-color: rgba(255, 255, 255, 0.3); }
  .flow {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    padding: 9px 11px;
    border-radius: 11px;
    background: rgba(0, 0, 0, 0.28);
    border: 1px solid rgba(255, 255, 255, 0.07);
    font-size: 11px;
  }
  .fstep {
    padding: 3px 8px;
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.06);
    color: rgba(238, 242, 248, 0.68);
  }
  .fstep.lit {
    background: rgba(77, 220, 190, 0.18);
    border: 1px solid rgba(77, 220, 190, 0.42);
    color: #9df0de;
    font-weight: 600;
  }
  .fstep.lit-warn {
    background: rgba(216, 162, 84, 0.18);
    border: 1px solid rgba(216, 162, 84, 0.42);
    color: #f3c984;
    font-weight: 600;
  }
  .farr { color: rgba(255, 255, 255, 0.28); }
  .tune {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .tune-head {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    color: rgba(238, 242, 248, 0.85);
  }
  .seg {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
    padding: 3px;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.34);
    border: 1px solid var(--mc-line);
  }
  .seg button {
    appearance: none;
    border: 0;
    border-radius: 7px;
    padding: 6px 6px;
    background: transparent;
    color: var(--mc-mute);
    font: 600 12px/16px inherit;
    cursor: pointer;
    transition: background 0.14s ease, color 0.14s ease;
  }
  .seg button.active { background: rgba(255, 255, 255, 0.16); color: #fff; }
  input[type="range"] {
    width: 100%;
    accent-color: var(--mc-teal);
    cursor: pointer;
  }
  .inline-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 8px;
    border-top: 1px solid var(--mc-line);
    font-size: 12.5px;
  }
  .foot {
    font-size: 10.5px;
    color: rgba(238, 242, 248, 0.45);
    line-height: 1.35;
  }
`;

class MotionConsoleCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = Object.assign({}, DEFAULTS);
    this._hass = null;
    this._tab = "hall";
    this._built = false;
    this._dragging = null;
    this._tip = false;
    this._lastHassKey = null;
    this._deferredRender = false;
    this._onVisibility = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (this._deferredRender && this._hass && this._config) {
        this._deferredRender = false;
        const key = this._hassKey();
        if (!this._built || key !== this._lastHassKey) {
          this._lastHassKey = key;
          if (!this._dragging) this._render();
        }
      }
    };
  }

  _hassKey() {
    const cfg = this._config;
    if (!cfg || !this._hass) return "";
    const keys = this._mcKeys || (this._mcKeys = Object.keys(DEFAULTS).filter(
      (k) => typeof DEFAULTS[k] === "string" && DEFAULTS[k].indexOf(".") > 0
    ));
    const prev = this._lastRefs;
    if (this._built && this._lastHassKey && prev && prev.length === keys.length) {
      let same = true;
      for (let i = 0; i < keys.length; i++) {
        const st = this._st(cfg[keys[i]]);
        const p = prev[i];
        if (st !== p.ref || (st && (st.state !== p.state || st.last_updated !== p.upd || st.attributes !== p.attr))) {
          same = false;
          break;
        }
      }
      if (same) return this._lastHassKey;
    }
    const parts = [];
    const nextRefs = [];
    for (let i = 0; i < keys.length; i++) {
      const st = this._st(cfg[keys[i]]);
      nextRefs.push(st
        ? { ref: st, state: st.state, upd: st.last_updated, attr: st.attributes }
        : { ref: null, state: null, upd: null, attr: null });
      parts.push(st ? [st.state, st.attributes] : null);
    }
    this._lastRefs = nextRefs;
    return JSON.stringify(parts);
  }

  setConfig(config) {
    this._config = Object.assign({}, DEFAULTS, config || {});
    this._tab = TABS.some((t) => t.id === this._config.tab) ? this._config.tab : "hall";
    this._built = false;
    this._lastHassKey = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (typeof document !== "undefined" && document.hidden) {
      this._deferredRender = true;
      return;
    }
    if (!this._built) this._build();
    const key = this._hassKey();
    if (key === this._lastHassKey) return;
    this._lastHassKey = key;
    if (!this._dragging) this._render();
  }

  connectedCallback() {
    if (!this._tipCtl && typeof cardTip === "function") {
      this._tipCtl = cardTip(this, this.shadowRoot);
      this._tip = true;
    } else if (this._tipCtl) {
      this._tipCtl.connect();
    }
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("visibilitychange", this._onVisibility);
    }
  }

  disconnectedCallback() {
    if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", this._onVisibility);
    }
    if (this._tipCtl) this._tipCtl.disconnect();
  }

  getCardSize() { return 5; }

  _st(id) {
    return (this._hass && id && this._hass.states[id]) || null;
  }

  _isOn(id) {
    const s = this._st(id);
    return !!s && s.state === "on";
  }

  _val(id, fallback = "—") {
    const s = this._st(id);
    if (!s || s.state === "unavailable" || s.state === "unknown") return fallback;
    return s.state;
  }

  _num(id, fallback = 0) {
    const v = Number(this._val(id, ""));
    return Number.isFinite(v) ? v : fallback;
  }

  _call(domain, service, data) {
    if (this._hass) this._hass.callService(domain, service, data);
  }

  _el(tag, cls, parent) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  _build() {
    const root = this.shadowRoot;
    root.innerHTML = "";
    const style = document.createElement("style");
    style.textContent = STYLE;
    root.appendChild(style);
    if (!this._tipCtl && !this._tip && typeof cardTip === "function") {
      this._tipCtl = cardTip(this, root);
      this._tip = true;
    }

    const card = this._el("ha-card", null, root);
    const head = this._el("div", "head", card);
    const hLeft = this._el("div", null, head);
    const title = this._el("div", "title", hLeft);
    title.textContent = "Motion & Auto Lights";
    this._sub = this._el("div", "sub mono", hLeft);
    this._meta = this._el("div", "meta-pill mono", head);

    const tabs = this._el("div", "tabs", card);
    tabs.setAttribute("role", "tablist");
    this._tabBtns = TABS.map((t) => {
      const btn = this._el("button", "tab", tabs);
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.dataset.tab = t.id;
      const dot = this._el("span", "dot", btn);
      const lbl = this._el("span", null, btn);
      lbl.textContent = t.label;
      btn.addEventListener("click", () => {
        this._tab = t.id;
        this._dragging = null;
        this._render();
      });
      return { id: t.id, btn, dot };
    });

    this._body = this._el("div", "body", card);
    this._built = true;
  }

  _toggleRow(id, label, desc, isOn, warm, tipText) {
    const banner = this._el("div", "banner" + (isOn ? "" : " manual"), this._body);
    const left = this._el("div", null, banner);
    const t = this._el("div", "banner-title", left);
    t.textContent = label;
    const d = this._el("div", "banner-desc", left);
    d.textContent = desc;
    const sw = this._el("button", "switch" + (warm ? " warm" : "") + (isOn ? " on" : ""), banner);
    sw.type = "button";
    sw.setAttribute("role", "switch");
    sw.setAttribute("aria-checked", isOn ? "true" : "false");
    sw.setAttribute("aria-label", label);
    sw.dataset.tip = tipText;
    sw.addEventListener("click", () => {
      this._call("input_boolean", isOn ? "turn_off" : "turn_on", { entity_id: id });
    });
  }

  _statCard(parent, label, value, cls, btnLabel, onClick, tipText) {
    const box = this._el("div", "stat", parent);
    const k = this._el("div", "sk", box);
    k.textContent = label;
    const v = this._el("div", "sv" + (cls ? " " + cls : ""), box);
    const span = this._el("span", null, v);
    span.textContent = value;
    if (btnLabel && onClick) {
      const b = this._el("button", "mini-btn", v);
      b.type = "button";
      b.textContent = btnLabel;
      if (tipText) b.dataset.tip = tipText;
      b.addEventListener("click", onClick);
    }
    return box;
  }

  _flow(steps) {
    const row = this._el("div", "flow mono", this._body);
    steps.forEach((s, i) => {
      if (i > 0) {
        const arr = this._el("span", "farr", row);
        arr.textContent = "→";
      }
      const el = this._el("span", "fstep" + (s.cls ? " " + s.cls : ""), row);
      el.textContent = s.text;
    });
  }

  _renderHall() {
    const cfg = this._config;
    const autoOn = this._isOn(cfg.hall_auto);
    const seen = this._isOn(cfg.hall_presence);
    const lightOn = this._isOn(cfg.hall_light);
    const bat = this._val(cfg.hall_battery);
    const volt = this._val(cfg.hall_voltage);
    const keep = this._val(cfg.hall_keep_time, "30");
    const sens = this._val(cfg.hall_sensitivity, "high");
    const keepOpts = ((this._st(cfg.hall_keep_time) || {}).attributes || {}).options || ["30", "60", "120"];
    const sensOpts = ((this._st(cfg.hall_sensitivity) || {}).attributes || {}).options || ["low", "medium", "high"];

    this._sub.textContent = cfg.hall_auto;
    this._meta.textContent = bat !== "—" ? (bat + "%" + (volt !== "—" ? " · " + volt + " mV" : "")) : "PIR";

    this._toggleRow(
      cfg.hall_auto,
      autoOn ? "Auto light enabled" : "Manual mode (paused)",
      autoOn
        ? "Turns hallway light on with motion and off " + cfg.hall_hold_sec + " s after clear."
        : "Motion sensor is ignored; hallway light stays under manual control.",
      autoOn,
      false,
      HELP.hall_auto,
    );

    const grid = this._el("div", "grid-2", this._body);
    this._statCard(grid, "PIR sensor", seen ? "Motion" : "Clear", seen ? "teal" : "");
    this._statCard(
      grid,
      "Hallway light",
      lightOn ? "ON" : "OFF",
      lightOn ? "warm" : "",
      lightOn ? "Turn off" : "Turn on",
      () => this._call("homeassistant", "toggle", { entity_id: cfg.hall_light }),
      HELP.light_toggle,
    );

    this._flow([
      { text: "Motion", cls: seen ? "lit" : "" },
      { text: autoOn ? "Auto ON" : "Paused", cls: autoOn ? "lit" : "lit-warn" },
      { text: "Light ON", cls: autoOn && seen ? "lit" : "" },
      { text: "Wait " + cfg.hall_hold_sec + "s", cls: "" },
    ]);

    const keepRow = this._el("div", "tune", this._body);
    const keepHead = this._el("div", "tune-head", keepRow);
    this._el("span", null, keepHead).textContent = "Sensor keep time";
    this._el("span", "mono", keepHead).textContent = keep + " s";
    const keepSeg = this._el("div", "seg", keepRow);
    keepSeg.dataset.tip = HELP.keep_time;
    keepOpts.forEach((opt) => {
      const b = this._el("button", opt === keep ? "active" : "", keepSeg);
      b.type = "button";
      b.textContent = opt + " s";
      b.addEventListener("click", () => {
        this._call("select", "select_option", { entity_id: cfg.hall_keep_time, option: opt });
      });
    });

    const sensRow = this._el("div", "tune", this._body);
    const sensHead = this._el("div", "tune-head", sensRow);
    this._el("span", null, sensHead).textContent = "Sensitivity";
    this._el("span", "mono", sensHead).textContent = sens;
    const sensSeg = this._el("div", "seg", sensRow);
    sensSeg.dataset.tip = HELP.hall_sens;
    sensOpts.forEach((opt) => {
      const b = this._el("button", opt === sens ? "active" : "", sensSeg);
      b.type = "button";
      b.textContent = opt;
      b.addEventListener("click", () => {
        this._call("select", "select_option", { entity_id: cfg.hall_sensitivity, option: opt });
      });
    });

    const foot = this._el("div", "foot mono", this._body);
    foot.textContent = "automation.corridor_motion_controlled_light · " + cfg.hall_presence;
  }

  _renderBath() {
    const cfg = this._config;
    const autoOn = this._isOn(cfg.bath_auto);
    const seen = this._isOn(cfg.bath_presence);
    const lightOn = this._isOn(cfg.bath_light);
    const bat = this._val(cfg.bath_battery);
    const lux = this._val(cfg.bath_lux);
    const luxInt = this._val(cfg.bath_lux_interval);
    const fading = this._num(cfg.bath_fading, 30);
    const sens = this._num(cfg.bath_sensitivity, 19);
    const indOn = this._isOn(cfg.bath_indicator);

    this._sub.textContent = cfg.bath_auto;
    this._meta.textContent = (bat !== "—" ? bat + "%" : "mmWave") + (lux !== "—" ? " · " + lux + " lx" : "");

    this._toggleRow(
      cfg.bath_auto,
      autoOn ? "Auto light enabled" : "Manual mode (paused)",
      autoOn
        ? "Keeps bathroom light on while present and turns off " + cfg.bath_hold_sec + " s after clear."
        : "Presence sensor is ignored; bathroom light stays under manual control.",
      autoOn,
      false,
      HELP.bath_auto,
    );

    const grid = this._el("div", "grid-2", this._body);
    this._statCard(grid, "mmWave presence", seen ? "Present" : "Clear", seen ? "teal" : "");
    this._statCard(
      grid,
      "Bathroom light",
      lightOn ? "ON" : "OFF",
      lightOn ? "warm" : "",
      lightOn ? "Turn off" : "Turn on",
      () => this._call("homeassistant", "toggle", { entity_id: cfg.bath_light }),
      HELP.light_toggle,
    );

    this._flow([
      { text: "Presence", cls: seen ? "lit" : "" },
      { text: autoOn ? "Auto ON" : "Paused", cls: autoOn ? "lit" : "lit-warn" },
      { text: "Light ON", cls: autoOn && seen ? "lit" : "" },
      { text: "Wait " + cfg.bath_hold_sec + "s", cls: "" },
    ]);

    const fadeMax = Math.max(180, fading);
    const fadeRow = this._el("div", "tune", this._body);
    const fadeHead = this._el("div", "tune-head", fadeRow);
    this._el("span", null, fadeHead).textContent = "Fading time";
    const fadeVal = this._el("span", "mono", fadeHead);
    fadeVal.textContent = Math.round(fading) + " s";
    const fadeInput = this._el("input", null, fadeRow);
    fadeInput.type = "range";
    fadeInput.min = "0";
    fadeInput.max = String(fadeMax);
    fadeInput.step = "5";
    fadeInput.value = String(Math.round(fading));
    fadeInput.dataset.tip = HELP.fading;
    fadeInput.addEventListener("pointerdown", () => { this._dragging = "fading"; });
    fadeInput.addEventListener("input", () => { fadeVal.textContent = fadeInput.value + " s"; });
    fadeInput.addEventListener("change", () => {
      this._dragging = null;
      this._call("number", "set_value", { entity_id: cfg.bath_fading, value: Number(fadeInput.value) });
    });

    const sensRow = this._el("div", "tune", this._body);
    const sensHead = this._el("div", "tune-head", sensRow);
    this._el("span", null, sensHead).textContent = "Motion detection sensitivity";
    const sensVal = this._el("span", "mono", sensHead);
    sensVal.textContent = Math.round(sens) + " / 19";
    const sensInput = this._el("input", null, sensRow);
    sensInput.type = "range";
    sensInput.min = "0";
    sensInput.max = "19";
    sensInput.step = "1";
    sensInput.value = String(Math.round(sens));
    sensInput.dataset.tip = HELP.bath_sens;
    sensInput.addEventListener("pointerdown", () => { this._dragging = "sens"; });
    sensInput.addEventListener("input", () => { sensVal.textContent = sensInput.value + " / 19"; });
    sensInput.addEventListener("change", () => {
      this._dragging = null;
      this._call("number", "set_value", { entity_id: cfg.bath_sensitivity, value: Number(sensInput.value) });
    });

    const indRow = this._el("div", "inline-row", this._body);
    this._el("span", null, indRow).textContent = "Sensor LED indicator";
    const indSw = this._el("button", "switch sm" + (indOn ? " on" : ""), indRow);
    indSw.type = "button";
    indSw.setAttribute("role", "switch");
    indSw.setAttribute("aria-checked", indOn ? "true" : "false");
    indSw.setAttribute("aria-label", "Sensor LED indicator");
    indSw.dataset.tip = HELP.indicator;
    indSw.addEventListener("click", () => {
      this._call("switch", indOn ? "turn_off" : "turn_on", { entity_id: cfg.bath_indicator });
    });

    const foot = this._el("div", "foot mono", this._body);
    foot.textContent = "automation.bathroom_motion_controlled_light · lux interval: " + luxInt + " min";
  }

  _render() {
    if (!this._built || !this._hass) return;
    const cfg = this._config;
    const statusMap = {
      hall: this._isOn(cfg.hall_auto),
      bath: this._isOn(cfg.bath_auto),
    };
    this._tabBtns.forEach((t) => {
      const active = t.id === this._tab;
      t.btn.classList.toggle("active", active);
      t.btn.setAttribute("aria-selected", active ? "true" : "false");
      t.dot.classList.toggle("off", !statusMap[t.id]);
    });
    this._body.innerHTML = "";
    if (this._tab === "hall") this._renderHall();
    else this._renderBath();
  }
}

if (!customElements.get(CARD)) customElements.define(CARD, MotionConsoleCard);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD)) {
  window.customCards.push({
    type: CARD,
    name: "Motion console",
    description: "Controls for hallway PIR and bathroom mmWave presence automations.",
    preview: false,
  });
}
console.info(`%c ${CARD} %c ${VERSION} `, "background:#4ddcbe;color:#06211c", "");
