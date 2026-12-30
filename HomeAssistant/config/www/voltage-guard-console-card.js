/**
 * Voltage Guard Console Card (v1.0.0)
 *
 * Compact modal/panel card for switch.freezer_plug and switch.fridge_plug
 * voltage protection. Works cleanly inside floorplan-card's dialog or standalone.
 *
 * Config:
 *   type: custom:voltage-guard-console-card
 *   device: freezer | fridge
 */
import { cardTip } from "./card-tip.js?v=1.0.3";

const CARD = "voltage-guard-console-card";
const VERSION = "1.0.4";
const GAUGE_MIN = 160;
const GAUGE_MAX = 260;

const DEVICES = {
  freezer: {
    name: "Freezer",
    subtitle: "Scopia Chest Freezer · Non-Inverter",
    defaults: {
      cut_voltage: 200,
      emergency_low_voltage: 182,
      recover_voltage: 207,
      high_voltage: 253,
      recover_high_voltage: 245,
      idle_power: 5,
      stabilize_minutes: 10,
      stall_power: 250,
      long_off_hours: 8,
    },
    fields: [
      { key: "cut_voltage", label: "Soft cut voltage", unit: "V", min: 150, max: 220, step: 1 },
      { key: "emergency_low_voltage", label: "Emergency low cut", unit: "V", min: 130, max: 205, step: 1 },
      { key: "recover_voltage", label: "Restore min voltage", unit: "V", min: 160, max: 225, step: 1 },
      { key: "recover_high_voltage", label: "Restore max voltage", unit: "V", min: 230, max: 265, step: 1 },
      { key: "high_voltage", label: "High voltage cut", unit: "V", min: 235, max: 270, step: 1 },
      { key: "idle_power", label: "Idle power ceiling", unit: "W", min: 1, max: 30, step: 1 },
      { key: "stabilize_minutes", label: "Stabilize wait", unit: "min", min: 1, max: 30, step: 1 },
      { key: "stall_power", label: "Stall detect power", unit: "W", min: 100, max: 800, step: 10 },
      { key: "long_off_hours", label: "Long-off alert", unit: "h", min: 1, max: 24, step: 1 },
    ],
  },
  fridge: {
    name: "Fridge",
    subtitle: "LG GW-B509SLKM · Smart Inverter",
    defaults: {
      cut_voltage: 185,
      emergency_low_voltage: 172,
      recover_voltage: 194,
      high_voltage: 253,
      recover_high_voltage: 245,
      idle_power: 5,
      stabilize_minutes: 10,
      long_off_hours: 4,
    },
    fields: [
      { key: "cut_voltage", label: "Soft cut voltage", unit: "V", min: 150, max: 220, step: 1 },
      { key: "emergency_low_voltage", label: "Emergency low cut", unit: "V", min: 130, max: 205, step: 1 },
      { key: "recover_voltage", label: "Restore min voltage", unit: "V", min: 160, max: 225, step: 1 },
      { key: "recover_high_voltage", label: "Restore max voltage", unit: "V", min: 230, max: 265, step: 1 },
      { key: "high_voltage", label: "High voltage cut", unit: "V", min: 235, max: 270, step: 1 },
      { key: "idle_power", label: "Idle power ceiling", unit: "W", min: 1, max: 30, step: 1 },
      { key: "stabilize_minutes", label: "Stabilize wait", unit: "min", min: 1, max: 30, step: 1 },
      { key: "long_off_hours", label: "Long-off alert", unit: "h", min: 1, max: 24, step: 1 },
    ],
  },
};

const HELP = {
  enable:
    "Cuts power automatically when plug voltage leaves the safe window.\n" +
    "E.g. turn this off only during maintenance; emergency cuts also pause.\n" +
    "Tap to toggle protection.",
  voltage:
    "Measured directly on the smart plug (works even with inverter bypassed).\n" +
    "E.g. shows live volts against the cut-off and safe restore thresholds.",
  power:
    "Soft low voltage waits until power stays at or below the idle ceiling.\n" +
    "E.g. freezer runs around 75-101 W; inverter fridge runs around 28-131 W.",
  status:
    "Tracks wait-for-idle, safety cut-off, or the stabilize countdown timer.\n" +
    "E.g. stabilizing resets to Wait if voltage leaves the safe band.",
  gauge:
    "Shows emergency, soft-cut, hysteresis, and safe restore voltage bands.\n" +
    "E.g. marker inside green band starts the restore countdown timer.",
  power_off_step1:
    "Manually switches this cooling smart plug off with 2-step confirmation.\n" +
    "E.g. tap once to arm, then tap again within 4 s to confirm turn-off.\n" +
    "Tap to arm power turn-off.",
  power_off_step2:
    "Second tap turns the smart plug off right now.\n" +
    "E.g. wait 4 s to cancel if you tapped by mistake.\n" +
    "Tap now to confirm plug OFF.",
  power_on:
    "Turns the smart plug on when no voltage-protection lockout is active.\n" +
    "E.g. use after an intentional manual shutoff.\n" +
    "Tap to turn plug on.",
  force_on:
    "Turns the plug ON immediately and pauses low-voltage auto cuts.\n" +
    "E.g. auto-rearms once voltage returns inside the safe restore band.\n" +
    "Tap to force power on right now.",
  rearm:
    "Clears manual override and re-evaluates live plug voltage immediately.\n" +
    "E.g. if plug voltage is still low, protection waits for idle or cuts.\n" +
    "Tap to re-arm automatic protection.",
  drawer:
    "Adjusts cut-off voltages, idle ceiling, stabilize timer, and alerts.\n" +
    "E.g. soft cut waits for compressor idle; emergency cuts right away.\n" +
    "Tap to expand or collapse settings.",
  field_cut_voltage:
    "Low voltage threshold that queues shutoff once compressor goes idle.\n" +
    "E.g. 200 V for non-inverter freezer or 185 V for LG inverter fridge.\n" +
    "Edit number and press Enter.",
  field_emergency_low_voltage:
    "Extreme low voltage that cuts power immediately even while running.\n" +
    "E.g. 182 V protects a standard compressor from stalling under sag.\n" +
    "Edit number and press Enter.",
  field_recover_voltage:
    "Minimum voltage required to start the 10-minute stabilize timer.\n" +
    "E.g. 207 V (7 V hysteresis above 200 V) stops bounce-chattering.\n" +
    "Edit number and press Enter.",
  field_recover_high_voltage:
    "Maximum voltage allowed during the restore stabilization window.\n" +
    "E.g. 245 V keeps margin below the 253 V overvoltage cut.\n" +
    "Edit number and press Enter.",
  field_high_voltage:
    "Overvoltage threshold that cuts power immediately without waiting.\n" +
    "E.g. 253 V matches Ukrainian 230 V +10% grid tolerance ceiling.\n" +
    "Edit number and press Enter.",
  field_idle_power:
    "Power at or below this value treats the compressor as stopped/idle.\n" +
    "E.g. 5 W catches standby electronics without interrupting a run cycle.\n" +
    "Edit number and press Enter.",
  field_stabilize_minutes:
    "Continuous minutes inside the safe band before restoring power.\n" +
    "E.g. 10 min gives equalization time so the compressor starts cleanly.\n" +
    "Edit number and press Enter.",
  field_stall_power:
    "High draw under low voltage for 25 s forces an emergency stall cut.\n" +
    "E.g. 250 W is well above normal 101 W freezer run but catches lockups.\n" +
    "Edit number and press Enter.",
  field_long_off_hours:
    "Hours without power before sending an extra phone alert.\n" +
    "E.g. 8 h for chest freezer (~24 h holdover) and 4 h for kitchen fridge.\n" +
    "Edit number and press Enter.",
};

const REASON_LABELS = {
  soft_low: "Soft low voltage",
  emergency_low: "Emergency low voltage",
  high_voltage: "High voltage",
  compressor_stall: "Compressor stall",
  ls_handoff: "Held from load shedding",
  manual_force_on: "Manual Force ON",
  manual_override: "Manual plug switch-on",
};

const STYLE = `
  :host {
    display: block;
    --vg-bg: #11151d;
    --vg-panel: #181e29;
    --vg-tile: #141a24;
    --vg-line: rgba(255, 255, 255, 0.08);
    --vg-ink: #eef2f8;
    --vg-mute: #8b95a7;
    --vg-blue: #5a9cff;
    --vg-green: #46b978;
    --vg-amber: #ffa600;
    --vg-red: #e05252;
    --vg-purple: #c084fc;
    font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
    color: var(--vg-ink);
  }
  ha-card {
    background: var(--vg-bg);
    color: var(--vg-ink);
    border: 1px solid var(--vg-line);
    border-radius: 14px;
    padding: 16px;
    box-shadow: none;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 14px;
  }
  .title-wrap {
    min-width: 0;
  }
  .title-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--vg-blue);
    box-shadow: 0 0 8px rgba(90, 156, 255, 0.7);
    flex-shrink: 0;
  }
  .dot.wait { background: var(--vg-amber); box-shadow: 0 0 8px rgba(255, 166, 0, 0.7); }
  .dot.cut { background: var(--vg-red); box-shadow: 0 0 8px rgba(224, 82, 82, 0.75); }
  .dot.stab { background: var(--vg-blue); box-shadow: 0 0 10px rgba(56, 189, 248, 0.85); }
  .dot.over { background: var(--vg-purple); box-shadow: 0 0 8px rgba(192, 132, 252, 0.7); }
  .dot.off { background: #64748b; box-shadow: none; }
  .title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .sub {
    margin: 2px 0 0 18px;
    font-size: 12px;
    color: var(--vg-mute);
  }
  .head-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }
  .pill {
    font-size: 11px;
    font-weight: 600;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid rgba(90, 156, 255, 0.4);
    background: rgba(90, 156, 255, 0.14);
    color: #9dc4ff;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .pill.wait { border-color: rgba(255, 166, 0, 0.45); background: rgba(255, 166, 0, 0.15); color: #ffd080; }
  .pill.cut { border-color: rgba(224, 82, 82, 0.5); background: rgba(224, 82, 82, 0.16); color: #fca5a5; }
  .pill.stab { border-color: rgba(56, 189, 248, 0.55); background: rgba(56, 189, 248, 0.16); color: #bae6fd; }
  .pill.over { border-color: rgba(192, 132, 252, 0.5); background: rgba(192, 132, 252, 0.15); color: #e9d5ff; }
  .pill.off { border-color: var(--vg-line); background: rgba(255, 255, 255, 0.05); color: var(--vg-mute); }

  .enable-sw {
    position: relative;
    width: 40px;
    height: 22px;
    border-radius: 999px;
    border: 1px solid var(--vg-line);
    background: rgba(255, 255, 255, 0.1);
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
    padding: 0;
  }
  .enable-sw::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.15s ease;
  }
  .enable-sw.on {
    background: var(--vg-blue);
    border-color: var(--vg-blue);
  }
  .enable-sw.on::after {
    transform: translateX(18px);
  }

  .tiles {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 14px;
  }
  .tile {
    background: var(--vg-panel);
    border: 1px solid var(--vg-line);
    border-radius: 10px;
    padding: 10px 12px;
    min-width: 0;
  }
  .tile-k {
    font-size: 11px;
    color: var(--vg-mute);
    text-transform: uppercase;
    letter-spacing: 0.04em;
    margin-bottom: 4px;
  }
  .tile-v {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 19px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
  }
  .tile-s {
    margin-top: 3px;
    font-size: 11px;
    color: var(--vg-mute);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .gauge-card {
    background: var(--vg-panel);
    border: 1px solid var(--vg-line);
    border-radius: 10px;
    padding: 12px;
    margin-bottom: 14px;
  }
  .gauge-head {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--vg-mute);
    margin-bottom: 8px;
  }
  .gauge-track {
    position: relative;
    height: 12px;
    border-radius: 999px;
    overflow: hidden;
    background: #1f2735;
    display: flex;
  }
  .gz {
    height: 100%;
    transition: width 0.2s ease;
  }
  .gz-emg-lo { background: rgba(224, 82, 82, 0.72); }
  .gz-cut { background: rgba(249, 115, 22, 0.65); }
  .gz-hyst { background: rgba(255, 166, 0, 0.52); }
  .gz-safe { background: rgba(70, 185, 120, 0.68); }
  .gz-hi-m { background: rgba(255, 166, 0, 0.52); }
  .gz-emg-hi { background: rgba(224, 82, 82, 0.72); }
  .gauge-wrap {
    position: relative;
    padding: 6px 0 18px;
  }
  .needle {
    position: absolute;
    top: 2px;
    width: 3px;
    height: 20px;
    border-radius: 2px;
    background: #ffffff;
    box-shadow: 0 0 8px rgba(255, 255, 255, 0.9);
    transform: translateX(-50%);
    pointer-events: none;
  }
  .needle.hidden {
    display: none;
  }
  .ticks {
    position: relative;
    height: 14px;
    margin-top: 2px;
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    color: var(--vg-mute);
  }
  .tick {
    position: absolute;
    transform: translateX(-50%);
    white-space: nowrap;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
  }
  button.btn {
    flex: 1 1 auto;
    min-height: 36px;
    border-radius: 9px;
    border: 1px solid var(--vg-line);
    background: var(--vg-panel);
    color: var(--vg-ink);
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    padding: 8px 12px;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }
  button.btn:hover:not(:disabled) {
    background: #202838;
  }
  button.btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  button.btn.confirm {
    background: rgba(224, 82, 82, 0.22);
    border-color: rgba(224, 82, 82, 0.65);
    color: #fecaca;
  }
  button.btn.primary {
    background: rgba(90, 156, 255, 0.18);
    border-color: rgba(90, 156, 255, 0.55);
    color: #bfdbfe;
  }
  button.btn.warn {
    background: rgba(192, 132, 252, 0.18);
    border-color: rgba(192, 132, 252, 0.55);
    color: #e9d5ff;
  }
  button.btn.hidden {
    display: none;
  }

  .drawer {
    border-top: 1px solid var(--vg-line);
    padding-top: 10px;
  }
  .drawer-toggle {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: transparent;
    border: 0;
    color: var(--vg-mute);
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    padding: 4px 2px;
    cursor: pointer;
  }
  .drawer-toggle:hover {
    color: var(--vg-ink);
  }
  .drawer-body {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 10px;
  }
  .drawer-body.hidden {
    display: none;
  }
  .field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: var(--vg-tile);
    border: 1px solid var(--vg-line);
    border-radius: 8px;
    padding: 6px 8px;
  }
  .field label {
    font-size: 11px;
    color: var(--vg-mute);
    line-height: 1.25;
  }
  .field-in {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .num-input {
    width: 56px;
    background: var(--vg-bg);
    color: var(--vg-ink);
    border: 1px solid var(--vg-line);
    border-radius: 6px;
    padding: 4px 6px;
    text-align: right;
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
  }
  .unit {
    font-size: 11px;
    color: var(--vg-mute);
    min-width: 22px;
  }
  @media (max-width: 520px) {
    .tiles { grid-template-columns: 1fr; }
    .drawer-body { grid-template-columns: 1fr; }
  }
`;

function clampPct(v) {
  const pct = ((v - GAUGE_MIN) / (GAUGE_MAX - GAUGE_MIN)) * 100;
  return Math.max(0, Math.min(100, pct));
}

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function formatElapsed(iso) {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function remainingSeconds(rec, timerSt) {
  if (rec && rec.stabilize_ends_at) {
    const endMs = new Date(rec.stabilize_ends_at).getTime();
    if (Number.isFinite(endMs)) {
      return Math.max(0, (endMs - Date.now()) / 1000);
    }
  }
  if (timerSt && timerSt.attributes && timerSt.attributes.finishes_at) {
    const endMs = new Date(timerSt.attributes.finishes_at).getTime();
    if (Number.isFinite(endMs)) {
      return Math.max(0, (endMs - Date.now()) / 1000);
    }
  }
  return 0;
}

class VoltageGuardConsoleCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tipCtl = cardTip(this, this.shadowRoot);
    this._built = false;
    this._drawerOpen = false;
    this._confirmOffUntil = 0;
    this._confirmTimer = null;
    this._tick = null;
    this._inputs = new Map();
    this._offscreen = false;
    this._deferredRender = false;
    this._lastHassKey = null;
    this._isStab = false;
    this._seen = null;
    this._onVisibility = () => this._pause();
  }

  get _paused() {
    return this._offscreen || !!(typeof document !== "undefined" && document.hidden);
  }

  _hassKey() {
    if (!this._config || !this._hass) return "";
    const id = this._config.device;
    const spec = this._spec();
    const ids = [
      "sensor.voltage_protection",
      `input_boolean.${id}_voltage_protection`,
      `switch.${id}_plug`,
      `sensor.${id}_plug_voltage`,
      `sensor.${id}_plug_power`,
      `timer.${id}_voltage_stabilize`,
    ].concat(spec.fields.map((f) => `input_number.${id}_${f.key}`));
    const prev = this._lastRefs;
    if (this._built && this._lastHassKey && prev && prev.length === ids.length) {
      let same = true;
      for (let i = 0; i < ids.length; i++) {
        const st = this._state(ids[i]);
        const p = prev[i];
        if (st !== p.ref || (st && (st.state !== p.state || st.last_updated !== p.upd || st.attributes !== p.attr))) {
          same = false;
          break;
        }
      }
      if (same) return this._lastHassKey;
    }
    this._lastRefs = ids.map((eid) => {
      const st = this._state(eid);
      return st
        ? { ref: st, state: st.state, upd: st.last_updated, attr: st.attributes }
        : { ref: null, state: null, upd: null, attr: null };
    });
    const vpSt = this._state("sensor.voltage_protection");
    const devMap = vpSt && vpSt.attributes && vpSt.attributes.devices;
    return JSON.stringify([
      vpSt ? vpSt.state : null,
      devMap && typeof devMap === "object" ? devMap[id] || null : null,
    ].concat(ids.slice(1).map((eid) => {
      const st = this._state(eid);
      return st ? [st.state, st.attributes] : null;
    })));
  }

  _pause() {
    const paused = this._paused;
    this._syncTicker(this._isStab);
    if (!paused && this.isConnected !== false && this._deferredRender && this._config && this._hass) {
      this._deferredRender = false;
      const key = this._hassKey();
      if (!this._built || key !== this._lastHassKey) {
        this._lastHassKey = key;
        this._render();
      }
    }
  }

  setConfig(config) {
    const dev = config && config.device;
    if (dev !== "freezer" && dev !== "fridge") {
      throw new Error("voltage-guard-console-card: device must be 'freezer' or 'fridge'");
    }
    this._config = Object.assign({}, config);
    this._lastHassKey = null;
    if (this._built) {
      this._built = false;
      this.shadowRoot.innerHTML = "";
      this._inputs.clear();
    }
    if (this._hass) this._render();
  }

  getCardSize() {
    return 4;
  }

  set hass(hass) {
    this._hass = hass;
    if (this._paused) {
      this._deferredRender = true;
      return;
    }
    if (!this._config) return;
    const key = this._hassKey();
    if (this._built && key === this._lastHassKey) return;
    this._lastHassKey = key;
    this._render();
  }

  connectedCallback() {
    if (this._tipCtl) this._tipCtl.connect();
    if (!this._seen && typeof window !== "undefined" && window.IntersectionObserver) {
      this._seen = new window.IntersectionObserver((entries) => {
        this._offscreen = !entries[entries.length - 1].isIntersecting;
        this._pause();
      });
    }
    if (this._seen) this._seen.observe(this);
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("visibilitychange", this._onVisibility);
    }
    this._pause();
    if (this._hass && this._config && !this._paused) this._render();
  }

  disconnectedCallback() {
    this._stopTicker();
    this._clearConfirm();
    if (this._seen) this._seen.disconnect();
    if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", this._onVisibility);
    }
    if (this._tipCtl) this._tipCtl.disconnect();
  }

  _stopTicker() {
    if (this._tick != null) {
      window.clearInterval(this._tick);
      this._tick = null;
    }
  }

  _clearConfirm() {
    this._confirmOffUntil = 0;
    if (this._confirmTimer != null) {
      window.clearTimeout(this._confirmTimer);
      this._confirmTimer = null;
    }
  }

  _spec() {
    return DEVICES[this._config ? this._config.device : "freezer"];
  }

  _state(entityId) {
    return this._hass && this._hass.states ? this._hass.states[entityId] : undefined;
  }

  _num(entityId, fallback) {
    const st = this._state(entityId);
    const val = st ? Number(st.state) : NaN;
    return Number.isFinite(val) ? val : fallback;
  }

  _call(domain, service, data) {
    if (this._hass && this._hass.callService) {
      this._hass.callService(domain, service, data);
    }
  }

  _build() {
    const spec = this._spec();
    const id = this._config.device;
    const root = this.shadowRoot;
    root.innerHTML = `<style>${STYLE}</style>`;

    const card = document.createElement("ha-card");
    card.innerHTML = `
      <div class="head">
        <div class="title-wrap">
          <div class="title-row">
            <span class="dot"></span>
            <h2 class="title"></h2>
          </div>
          <div class="sub"></div>
        </div>
        <div class="head-right">
          <span class="pill"></span>
          <button type="button" class="enable-sw" role="switch" aria-checked="false"></button>
        </div>
      </div>

      <div class="tiles">
        <div class="tile tile-volt">
          <div class="tile-k">Plug Voltage</div>
          <div class="tile-v val-volt">--</div>
          <div class="tile-s sub-volt"></div>
        </div>
        <div class="tile tile-power">
          <div class="tile-k">Compressor</div>
          <div class="tile-v val-power">--</div>
          <div class="tile-s sub-power"></div>
        </div>
        <div class="tile tile-state">
          <div class="tile-k">Guard Timer</div>
          <div class="tile-v val-state">--</div>
          <div class="tile-s sub-state"></div>
        </div>
      </div>

      <div class="gauge-card gauge">
        <div class="gauge-head">
          <span class="gauge-title">Voltage Band (160–260 V)</span>
          <span class="gauge-band"></span>
        </div>
        <div class="gauge-wrap">
          <div class="gauge-track">
            <div class="gz gz-emg-lo"></div>
            <div class="gz gz-cut"></div>
            <div class="gz gz-hyst"></div>
            <div class="gz gz-safe"></div>
            <div class="gz gz-hi-m"></div>
            <div class="gz gz-emg-hi"></div>
          </div>
          <div class="needle"></div>
          <div class="ticks">
            <span class="tick tk-emg"></span>
            <span class="tick tk-cut"></span>
            <span class="tick tk-rec"></span>
            <span class="tick tk-rhi"></span>
            <span class="tick tk-hi"></span>
          </div>
        </div>
      </div>

      <div class="actions">
        <button type="button" class="btn btn-power"></button>
        <button type="button" class="btn primary btn-force">Force turn ON</button>
        <button type="button" class="btn warn btn-rearm">Re-arm protection</button>
      </div>

      <div class="drawer">
        <button type="button" class="drawer-toggle" aria-expanded="false">
          <span>Protection thresholds</span>
          <span class="drawer-arrow">+</span>
        </button>
        <div class="drawer-body hidden"></div>
      </div>
    `;

    root.appendChild(card);

    this._els = {
      dot: card.querySelector(".dot"),
      title: card.querySelector(".title"),
      sub: card.querySelector(".sub"),
      pill: card.querySelector(".pill"),
      enableSw: card.querySelector(".enable-sw"),
      tileVolt: card.querySelector(".tile-volt"),
      valVolt: card.querySelector(".val-volt"),
      subVolt: card.querySelector(".sub-volt"),
      tilePower: card.querySelector(".tile-power"),
      valPower: card.querySelector(".val-power"),
      subPower: card.querySelector(".sub-power"),
      tileState: card.querySelector(".tile-state"),
      valState: card.querySelector(".val-state"),
      subState: card.querySelector(".sub-state"),
      gauge: card.querySelector(".gauge"),
      gaugeBand: card.querySelector(".gauge-band"),
      gzEmgLo: card.querySelector(".gz-emg-lo"),
      gzCut: card.querySelector(".gz-cut"),
      gzHyst: card.querySelector(".gz-hyst"),
      gzSafe: card.querySelector(".gz-safe"),
      gzHiM: card.querySelector(".gz-hi-m"),
      gzEmgHi: card.querySelector(".gz-emg-hi"),
      needle: card.querySelector(".needle"),
      tkEmg: card.querySelector(".tk-emg"),
      tkCut: card.querySelector(".tk-cut"),
      tkRec: card.querySelector(".tk-rec"),
      tkRhi: card.querySelector(".tk-rhi"),
      tkHi: card.querySelector(".tk-hi"),
      btnPower: card.querySelector(".btn-power"),
      btnForce: card.querySelector(".btn-force"),
      btnRearm: card.querySelector(".btn-rearm"),
      drawerToggle: card.querySelector(".drawer-toggle"),
      drawerArrow: card.querySelector(".drawer-arrow"),
      drawerBody: card.querySelector(".drawer-body"),
    };

    this._els.title.textContent = (this._config.name || spec.name) + " Voltage Guard";
    this._els.sub.textContent = spec.subtitle;

    this._els.enableSw.addEventListener("click", () => {
      this._call("input_boolean", "toggle", {
        entity_id: `input_boolean.${id}_voltage_protection`,
      });
    });

    this._els.btnPower.addEventListener("click", () => {
      const plugSt = this._state(`switch.${id}_plug`);
      const plugOn = plugSt && plugSt.state === "on";
      if (!plugOn) {
        this._clearConfirm();
        this._call("switch", "turn_on", { entity_id: `switch.${id}_plug` });
        this._patch();
        return;
      }
      if (Date.now() < this._confirmOffUntil) {
        this._clearConfirm();
        this._call("switch", "turn_off", { entity_id: `switch.${id}_plug` });
        this._patch();
        return;
      }
      this._confirmOffUntil = Date.now() + 4000;
      if (this._confirmTimer != null) window.clearTimeout(this._confirmTimer);
      this._confirmTimer = window.setTimeout(() => {
        this._confirmOffUntil = 0;
        this._confirmTimer = null;
        this._patch();
      }, 4050);
      this._patch();
    });

    this._els.btnForce.addEventListener("click", () => {
      this._clearConfirm();
      this._call("script", "voltage_protection_force_on", { id });
    });

    this._els.btnRearm.addEventListener("click", () => {
      this._clearConfirm();
      this._call("script", "voltage_protection_reset_override", { id });
    });

    this._els.drawerToggle.addEventListener("click", () => {
      this._drawerOpen = !this._drawerOpen;
      this._patch();
    });

    for (const f of spec.fields) {
      const row = document.createElement("div");
      row.className = "field";
      const lbl = document.createElement("label");
      lbl.textContent = f.label;
      const inWrap = document.createElement("div");
      inWrap.className = "field-in";
      const input = document.createElement("input");
      input.type = "number";
      input.className = "num-input";
      input.min = String(f.min);
      input.max = String(f.max);
      input.step = String(f.step);
      input.setAttribute("aria-label", f.label);
      const unit = document.createElement("span");
      unit.className = "unit";
      unit.textContent = f.unit;

      input.addEventListener("change", () => {
        const val = Number(input.value);
        if (!Number.isFinite(val)) return;
        const clamped = Math.max(f.min, Math.min(f.max, val));
        input.value = String(clamped);
        this._call("input_number", "set_value", {
          entity_id: `input_number.${id}_${f.key}`,
          value: clamped,
        });
      });

      inWrap.appendChild(input);
      inWrap.appendChild(unit);
      row.appendChild(lbl);
      row.appendChild(inWrap);
      this._els.drawerBody.appendChild(row);
      this._inputs.set(f.key, { field: f, input });
    }

    this._built = true;
  }

  _syncTicker(isStab) {
    this._isStab = Boolean(isStab);
    if (this._isStab && this.isConnected !== false && !this._paused) {
      if (this._tick == null) {
        this._tick = window.setInterval(() => {
          if (this.isConnected === false || this._paused) {
            this._stopTicker();
            return;
          }
          this._patch();
        }, 1000);
      }
    } else {
      this._stopTicker();
    }
  }

  _patch() {
    if (!this._built || !this._hass) return;
    const id = this._config.device;
    const spec = this._spec();
    const defs = spec.defaults;

    const enableSt = this._state(`input_boolean.${id}_voltage_protection`);
    const enabled = !enableSt || enableSt.state === "on";

    const plugSt = this._state(`switch.${id}_plug`);
    const plugOn = plugSt && plugSt.state === "on";
    const plugOff = plugSt && plugSt.state === "off";

    const voltSt = this._state(`sensor.${id}_plug_voltage`);
    const voltNum = voltSt ? Number(voltSt.state) : NaN;
    const hasVolt = Number.isFinite(voltNum);
    const voltText = hasVolt ? `${Math.round(voltNum)} V` : "Unavailable";

    const pwrSt = this._state(`sensor.${id}_plug_power`);
    const pwrNum = pwrSt ? Number(pwrSt.state) : NaN;
    const hasPwr = Number.isFinite(pwrNum);
    const pwrText = plugOff ? "Off" : hasPwr ? `${Math.round(pwrNum)} W` : "Unavailable";

    const vpSt = this._state("sensor.voltage_protection");
    const devMap = vpSt && vpSt.attributes && vpSt.attributes.devices;
    const rec = devMap && typeof devMap === "object" && devMap[id] ? devMap[id] : {};
    const mode = enabled ? rec.mode || "idle" : "off";

    const timerSt = this._state(`timer.${id}_voltage_stabilize`);
    const cutV = this._num(`input_number.${id}_cut_voltage`, defs.cut_voltage);
    const emgLow = this._num(`input_number.${id}_emergency_low_voltage`, defs.emergency_low_voltage);
    const recLo = this._num(`input_number.${id}_recover_voltage`, defs.recover_voltage);
    const recHi = this._num(`input_number.${id}_recover_high_voltage`, defs.recover_high_voltage);
    const hiV = this._num(`input_number.${id}_high_voltage`, defs.high_voltage);
    const idleW = this._num(`input_number.${id}_idle_power`, defs.idle_power);

    this._syncTicker(mode === "stabilizing");

    const name = this._config.name || spec.name;
    let statusClass = "";
    let pillText = "Protected";
    let timerText = plugOff ? "Plug off" : "Ready";
    let timerSub = plugOff ? "Off externally" : "Voltage in normal range";

    if (!enabled) {
      statusClass = "off";
      pillText = "Guard off";
      timerText = "Paused";
      timerSub = "Auto protection disabled";
    } else if (mode === "waiting_idle") {
      statusClass = "wait";
      pillText = "Waiting idle";
      timerText = "Waiting";
      timerSub = `Will cut when <= ${idleW} W`;
    } else if (mode === "cut") {
      statusClass = "cut";
      pillText = "Cut off";
      const offFor = formatElapsed(rec.cut_at || rec.since);
      timerText = offFor ? `Off ${offFor}` : "Cut off";
      timerSub = REASON_LABELS[rec.reason] || "Waiting for safe voltage";
    } else if (mode === "stabilizing") {
      statusClass = "stab";
      const clock = formatClock(remainingSeconds(rec, timerSt));
      pillText = `Stabilizing ${clock}`;
      timerText = clock;
      timerSub = `Restores inside ${recLo}-${recHi} V`;
    } else if (mode === "override") {
      statusClass = "over";
      pillText = "Override";
      const ovFor = formatElapsed(rec.override_at || rec.since);
      timerText = ovFor ? `${ovFor} ON` : "Override";
      timerSub = "Auto-rearms at safe voltage";
    }

    const els = this._els;
    els.dot.className = "dot" + (statusClass ? " " + statusClass : "");
    els.pill.className = "pill" + (statusClass ? " " + statusClass : "");
    els.pill.textContent = pillText;

    els.enableSw.classList.toggle("on", enabled);
    els.enableSw.setAttribute("aria-checked", enabled ? "true" : "false");
    els.enableSw.setAttribute("aria-label", `${name} voltage protection`);
    els.enableSw.dataset.tip = `${name} voltage protection — ${enabled ? "Enabled" : "Paused"}\n${HELP.enable}`;

    els.valVolt.textContent = voltText;
    els.subVolt.textContent = `Cut <= ${cutV} V · Safe ${recLo}-${recHi} V`;
    els.tileVolt.dataset.tip = `Plug voltage — ${voltText}\n${HELP.voltage}`;

    els.valPower.textContent = pwrText;
    els.subPower.textContent = plugOff
      ? "Plug relay is open"
      : hasPwr && pwrNum <= idleW
        ? `Idle (<= ${idleW} W)`
        : `Running (> ${idleW} W idle)`;
    els.tilePower.dataset.tip = `Plug power — ${pwrText}\n${HELP.power}`;

    els.valState.textContent = timerText;
    els.subState.textContent = timerSub;
    els.tileState.dataset.tip = `Guard state — ${pillText}\n${HELP.status}`;

    // 160-260 V gauge segments
    const pEmg = clampPct(emgLow);
    const pCut = Math.max(pEmg, clampPct(cutV));
    const pRecLo = Math.max(pCut, clampPct(recLo));
    const pRecHi = Math.max(pRecLo, clampPct(recHi));
    const pHi = Math.max(pRecHi, clampPct(hiV));
    els.gzEmgLo.style.width = `${pEmg}%`;
    els.gzCut.style.width = `${pCut - pEmg}%`;
    els.gzHyst.style.width = `${pRecLo - pCut}%`;
    els.gzSafe.style.width = `${pRecHi - pRecLo}%`;
    els.gzHiM.style.width = `${pHi - pRecHi}%`;
    els.gzEmgHi.style.width = `${100 - pHi}%`;
    els.gaugeBand.textContent = `Safe ${recLo}-${recHi} V · High ${hiV} V`;

    if (hasVolt) {
      els.needle.classList.remove("hidden");
      els.needle.style.left = `${clampPct(voltNum)}%`;
    } else {
      els.needle.classList.add("hidden");
    }

    const ticks = [
      [els.tkEmg, pEmg, String(emgLow)],
      [els.tkCut, pCut, String(cutV)],
      [els.tkRec, pRecLo, String(recLo)],
      [els.tkRhi, pRecHi, String(recHi)],
      [els.tkHi, pHi, String(hiV)],
    ];
    for (const [tk, pos, txt] of ticks) {
      tk.style.left = `${pos}%`;
      tk.textContent = txt;
    }
    els.gauge.dataset.tip = `Voltage zones — ${voltText} (${cutV} V cut, ${recLo}-${recHi} V safe)\n${HELP.gauge}`;

    // Action buttons
    const confirmActive = plugOn && Date.now() < this._confirmOffUntil;
    const lockedOut = enabled && plugOff && (mode === "cut" || mode === "stabilizing");
    els.btnPower.classList.toggle("hidden", Boolean(lockedOut));
    els.btnPower.classList.toggle("confirm", Boolean(confirmActive));
    els.btnPower.textContent = plugOn
      ? confirmActive
        ? "Tap again to turn OFF?"
        : "Turn plug OFF"
      : "Turn plug ON";
    els.btnPower.dataset.tip = plugOn
      ? confirmActive
        ? `Plug power — Confirm OFF\n${HELP.power_off_step2}`
        : `Plug power — On\n${HELP.power_off_step1}`
      : `Plug power — Off\n${HELP.power_on}`;

    const showForce = plugOff || mode === "waiting_idle" || mode === "cut" || mode === "stabilizing";
    els.btnForce.classList.toggle("hidden", !showForce);
    els.btnForce.dataset.tip = `Force ON — ${mode === "override" ? "Override active" : "Manual override"}\n${HELP.force_on}`;

    els.btnRearm.classList.toggle("hidden", mode !== "override");
    els.btnRearm.dataset.tip = `Re-arm guard — ${mode === "override" ? "Override active" : "Armed"}\n${HELP.rearm}`;

    // Collapsible threshold drawer
    els.drawerBody.classList.toggle("hidden", !this._drawerOpen);
    els.drawerToggle.setAttribute("aria-expanded", this._drawerOpen ? "true" : "false");
    els.drawerArrow.textContent = this._drawerOpen ? "−" : "+";
    els.drawerToggle.dataset.tip = `Thresholds — ${this._drawerOpen ? "Expanded" : "Collapsed"}\n${HELP.drawer}`;

    for (const [key, entry] of this._inputs.entries()) {
      const f = entry.field;
      const val = this._num(`input_number.${id}_${f.key}`, defs[key]);
      if (this.shadowRoot.activeElement !== entry.input) {
        entry.input.value = String(val);
      }
      entry.input.dataset.tip = `${f.label} — ${val} ${f.unit}\n${HELP["field_" + f.key]}`;
    }
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    this._patch();
  }
}

if (!customElements.get(CARD)) {
  customElements.define(CARD, VoltageGuardConsoleCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD)) {
  window.customCards.push({
    type: CARD,
    name: "Voltage Guard Console",
    description: "Protection telemetry, zone gauge, and settings for kitchen cooling plugs.",
  });
}
