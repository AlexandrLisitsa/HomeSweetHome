/**
 * Global Meter Reading Popup overlay for Home Assistant.
 *
 * Loaded across the entire Home Assistant frontend via `frontend.extra_module_url`
 * in configuration.yaml, so it appears on whichever dashboard or settings view
 * an admin opens while a monthly reporting window is open and unsubmitted.
 *
 * Covers:
 *   - Electricity (YASNO @Yasnoonlinebot, last 2 days – 3rd, T1 day / T2 night)
 *   - Gas (Gazmerezhi @mygrmu_bot, 1st – 5th, MeterCam photo + whole m3)
 *   - Cold water (Dniprovodokanal dneprvoda.com.ua, 25th – 28th; manual input
 *     until WaterMeter/ camera frames exist, then camera mode automatically)
 *
 * Admin-only: hidden for non-admin household users.
 */

import { CARD_MODAL_CSS, renderCardModalShell, syncModalDialog } from "./card-modal.js?v=1.0.1";

const TAG = "meter-reading-popup";
const VERSION = "1.1.3";
const FONT_STYLE_ID = "meter-reading-popup-fonts";

const LATIN = "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, "
  + "U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const CYRILLIC = "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116";
const FONTS = [
  ["IBM Plex Mono", 400, "ibm-plex-mono-400-latin.woff2", LATIN],
  ["IBM Plex Mono", 500, "ibm-plex-mono-500-latin.woff2", LATIN],
  ["IBM Plex Mono", 600, "ibm-plex-mono-600-latin.woff2", LATIN],
  ["IBM Plex Mono", 400, "ibm-plex-mono-400-cyrillic.woff2", CYRILLIC],
  ["IBM Plex Sans", "400 600", "ibm-plex-sans-latin.woff2", LATIN],
  ["IBM Plex Sans", "400 600", "ibm-plex-sans-cyrillic.woff2", CYRILLIC],
  ["Space Grotesk", "400 700", "space-grotesk-latin.woff2", LATIN],
].map(([family, weight, file, range]) => "@font-face{font-family:'" + family + "';font-style:normal;"
  + "font-weight:" + weight + ";font-display:swap;src:url('/local/fonts/" + file + "') format('woff2');"
  + "unicode-range:" + range + "}")
  .join("\n");

function installFonts() {
  if (typeof document === "undefined" || !document.head) return;
  if (document.getElementById(FONT_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = FONT_STYLE_ID;
  style.textContent = FONTS;
  document.head.appendChild(style);
}

const STYLE = `
:host {
  --mr-ground: #080909;
  --mr-panel: #0b0c0f;
  --mr-inner: #0e1014;
  --mr-line: #1c1e24;
  --mr-line2: #23262e;
  --mr-text: #e8eaed;
  --mr-text2: #a9b5c3;
  --mr-muted: #8a909b;
  --mr-dim: #2a2e36;
  --mr-ok: #589569;
  --mr-ok-hi: #62d6a8;
  --mr-warn: #ae8446;
  --mr-warn-hi: #f2be62;
  --mr-bad: #bb635b;
  --mr-bad-hi: #ff928a;
  --mr-blue: #6ea8fe;
  --mr-sans: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
  --mr-head: "Space Grotesk", "IBM Plex Sans", system-ui, sans-serif;
  --mr-mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  font-family: var(--mr-sans);
  color: var(--mr-text);
}

* { box-sizing: border-box; }

${CARD_MODAL_CSS}

.backdrop {
  --cm-bg: var(--mr-panel);
  --cm-text: var(--mr-text);
  z-index: 9999;
}

.backdrop[hidden], .pill[hidden], .toast[hidden] {
  display: none !important;
}

.card {
  background: var(--mr-panel);
  background-image: radial-gradient(500px 260px at 15% -15%, #161922 0%, #0b0c0f 65%);
  color: var(--mr-text);
}

.mr-title-grp { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.mr-tabs-wrap { order: 3; width: 100%; }
.mr-inner { display: flex; flex-direction: column; gap: 14px; width: 100%; }

.head { display: flex; flex-direction: column; gap: 8px; }
.top-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.kicker {
  font-family: var(--mr-mono);
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--mr-muted);
}

.deadline {
  font-family: var(--mr-mono);
  font-size: 11px;
  font-weight: 500;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(174, 132, 70, 0.45);
  background: rgba(174, 132, 70, 0.14);
  color: var(--mr-warn-hi);
  white-space: nowrap;
}
.deadline.urgent {
  border-color: rgba(187, 99, 91, 0.65);
  background: rgba(187, 99, 91, 0.18);
  color: var(--mr-bad-hi);
}
.deadline.ok {
  border-color: rgba(88, 149, 105, 0.55);
  background: rgba(88, 149, 105, 0.16);
  color: var(--mr-ok-hi);
}

.title-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.title {
  margin: 0;
  font-family: var(--mr-head);
  font-size: 19px;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--mr-text);
}
.close-x { flex: none; }

.tabs {
  display: grid;
  gap: 6px;
  padding: 4px;
  border-radius: 11px;
  background: var(--mr-ground);
  border: 1px solid var(--mr-line);
}
.tabs.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.tabs.cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.tab {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--mr-text2);
  font-family: var(--mr-sans);
  font-size: 12.5px;
  font-weight: 500;
  padding: 7px 8px;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.tab:hover { color: var(--mr-text); background: #12151b; }
.tab.active { background: var(--mr-inner); border-color: var(--mr-line2); color: var(--mr-text); }

.dot {
  position: relative;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--mr-warn-hi);
  flex: none;
}
.dot::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 50%;
  box-shadow: 0 0 0 2px rgba(242, 190, 98, 0.55);
  animation: mrPulse 1.9s ease-out infinite;
  pointer-events: none;
}
.chk { color: var(--mr-ok-hi); font-weight: 700; font-size: 12px; }
@keyframes mrPulse {
  0% { transform: scale(1); opacity: 0.9; }
  75% { transform: scale(2.4); opacity: 0; }
  100% { transform: scale(2.4); opacity: 0; }
}

.body { display: flex; flex-direction: column; gap: 10px; }
.pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }

.metric {
  background: var(--mr-inner);
  border: 1px solid var(--mr-line);
  border-radius: 12px;
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.metric-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.metric-lbl {
  font-family: var(--mr-mono);
  font-size: 10.5px;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--mr-muted);
}
.delta {
  font-family: var(--mr-mono);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 2px 6px;
  border-radius: 6px;
}
.delta.day {
  background: rgba(174, 132, 70, 0.16);
  border: 1px solid rgba(174, 132, 70, 0.35);
  color: var(--mr-warn-hi);
}
.delta.night {
  background: rgba(110, 168, 254, 0.14);
  border: 1px solid rgba(110, 168, 254, 0.35);
  color: var(--mr-blue);
}
.delta.ok {
  background: rgba(88, 149, 105, 0.16);
  border: 1px solid rgba(88, 149, 105, 0.38);
  color: var(--mr-ok-hi);
}

.metric-val {
  font-family: var(--mr-mono);
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  line-height: 1.1;
  color: var(--mr-text);
}
.metric-unit { font-size: 11.5px; font-weight: 400; color: var(--mr-muted); margin-left: 4px; }
.metric-prev { font-family: var(--mr-mono); font-size: 11.5px; font-variant-numeric: tabular-nums; color: var(--mr-text2); }

.meta {
  padding: 8px 10px;
  border-radius: 9px;
  background: rgba(14, 16, 20, 0.72);
  border: 1px solid var(--mr-line);
  font-size: 12px;
  color: var(--mr-text2);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.meta-mono { font-family: var(--mr-mono); font-size: 11.5px; color: var(--mr-text); font-variant-numeric: tabular-nums; }

.photo-wrap {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--mr-line2);
  background: #060709;
  max-height: 180px;
}
.photo-wrap img { display: block; width: 100%; max-height: 180px; object-fit: cover; }
.photo-stamp {
  position: absolute;
  right: 8px;
  bottom: 8px;
  font-family: var(--mr-mono);
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 6px;
  background: rgba(8, 9, 9, 0.85);
  border: 1px solid var(--mr-line2);
  color: var(--mr-ok-hi);
}

.alert {
  background: rgba(187, 99, 91, 0.12);
  border: 1px solid rgba(187, 99, 91, 0.45);
  border-radius: 11px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.alert.warn {
  background: rgba(174, 132, 70, 0.12);
  border-color: rgba(174, 132, 70, 0.45);
}
.alert-title { font-size: 12.5px; font-weight: 600; color: var(--mr-bad-hi); }
.alert.warn .alert-title { color: var(--mr-warn-hi); }
.alert-text { font-size: 12px; color: var(--mr-text2); line-height: 1.4; }

.edit-box {
  background: var(--mr-inner);
  border: 1px solid var(--mr-line2);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.edit-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
.edit-grid.single { grid-template-columns: minmax(0, 1fr); }
.edit-field { display: flex; flex-direction: column; gap: 5px; }
.edit-lbl {
  font-family: var(--mr-mono);
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  color: var(--mr-muted);
  display: flex;
  justify-content: space-between;
  gap: 6px;
}
.edit-input {
  width: 100%;
  background: var(--mr-ground);
  border: 1px solid var(--mr-line2);
  border-radius: 8px;
  padding: 8px 10px;
  color: var(--mr-text);
  font-family: var(--mr-mono);
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  outline: none;
}
.edit-input:focus { border-color: var(--mr-blue); }
.edit-input.invalid { border-color: var(--mr-bad-hi); }
.edit-hint { font-size: 12px; color: var(--mr-text2); }
.edit-hint.error { color: var(--mr-bad-hi); }

.status-box {
  background: var(--mr-inner);
  border: 1px solid var(--mr-line2);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.status-box.ok {
  background: rgba(88, 149, 105, 0.12);
  border-color: rgba(88, 149, 105, 0.48);
}
.status-title { font-size: 13.5px; font-weight: 600; color: var(--mr-text); }
.status-box.ok .status-title { color: var(--mr-ok-hi); }
.status-sub { font-size: 12px; color: var(--mr-text2); }
.prog-track {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: var(--mr-ground);
  overflow: hidden;
  border: 1px solid var(--mr-line);
}
.prog-bar {
  width: 65%;
  height: 100%;
  background: var(--mr-ok-hi);
  animation: mrSlide 1.4s ease-in-out infinite;
}
@keyframes mrSlide {
  0% { transform: translateX(-80%); }
  100% { transform: translateX(170%); }
}

.footer { display: flex; flex-direction: column; gap: 8px; }
.primary-row { display: flex; gap: 8px; flex-wrap: wrap; }

.btn-primary {
  appearance: none;
  flex: 1 1 180px;
  border: 1px solid #69ac7c;
  background: var(--mr-ok);
  color: #070b08;
  font-family: var(--mr-sans);
  font-size: 13.5px;
  font-weight: 600;
  padding: 10px 14px;
  border-radius: 10px;
  cursor: pointer;
}
.btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
.btn-primary:disabled { opacity: 0.42; cursor: not-allowed; }

.btn-secondary {
  appearance: none;
  flex: 0 1 auto;
  border: 1px solid var(--mr-line2);
  background: var(--mr-inner);
  color: var(--mr-text);
  font-family: var(--mr-sans);
  font-size: 13px;
  font-weight: 500;
  padding: 10px 13px;
  border-radius: 10px;
  cursor: pointer;
}
.btn-secondary:hover:not(:disabled) { background: #171a22; border-color: #363b47; }
.btn-secondary:disabled { opacity: 0.45; cursor: not-allowed; }

.snooze-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 2px;
}
.snooze-lbl { font-family: var(--mr-mono); font-size: 11px; color: var(--mr-muted); }
.snooze-chips { display: inline-flex; gap: 6px; flex-wrap: wrap; }
.chip-ghost {
  appearance: none;
  border: 1px solid var(--mr-line);
  background: transparent;
  color: var(--mr-text2);
  font-family: var(--mr-mono);
  font-size: 11px;
  padding: 5px 9px;
  border-radius: 999px;
  cursor: pointer;
}
.chip-ghost:hover { background: var(--mr-inner); border-color: var(--mr-line2); color: var(--mr-text); }

.pill {
  position: fixed;
  right: calc(16px + var(--safe-area-inset-right, var(--app-safe-area-inset-right, env(safe-area-inset-right, 0px))));
  bottom: calc(18px + var(--safe-area-inset-bottom, var(--app-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))));
  z-index: 9998;
  appearance: none;
  border: 1px solid rgba(174, 132, 70, 0.55);
  background: rgba(14, 16, 20, 0.96);
  color: var(--mr-text);
  font-family: var(--mr-sans);
  font-size: 12.5px;
  font-weight: 500;
  padding: 9px 14px;
  border-radius: 999px;
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.55);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.pill:hover { border-color: var(--mr-warn-hi); }

.toast {
  position: fixed;
  left: 50%;
  bottom: calc(24px + var(--safe-area-inset-bottom, var(--app-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px))));
  transform: translateX(-50%);
  z-index: 10000;
  background: #141821;
  border: 1px solid var(--mr-line2);
  color: var(--mr-text);
  font-size: 12px;
  padding: 7px 13px;
  border-radius: 999px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.55);
  pointer-events: none;
}
`;

const METERS = ["electricity", "gas", "water"];
const WATCHED_ENTITIES = [
  "timer.meter_popup_snooze",
  "script.electricity_submit_send",
  "script.gas_submit_send",
  "script.water_submit_send",
  "sensor.electricity_meter_register_day",
  "sensor.electricity_meter_register_night",
  "sensor.gas_meter_reading",
  "sensor.cold_water_meter_reading",
  "input_number.water_meter_cold_camera_reading",
];
const BOOTSTRAP_ENTITIES = WATCHED_ENTITIES.concat(["sensor.meter_readings_status"]);
const LABELS = {
  electricity: { icon: "⚡", title: "Electricity", sendTitle: "Submit electricity to YASNO?", doneTitle: "Electricity submitted", service: "YASNO (@Yasnoonlinebot)", script: "electricity" },
  gas: { icon: "🔥", title: "Gas", sendTitle: "Submit gas to Gazmerezhi?", doneTitle: "Gas submitted", service: "Gazmerezhi (@mygrmu_bot)", script: "gas" },
  water: { icon: "💧", title: "Water", sendTitle: "Submit cold water?", doneTitle: "Water submitted", service: "Dniprovodokanal (dneprvoda.com.ua)", script: "water" },
};

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtInt(n) {
  return String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function numState(hass, eid) {
  const st = hass && hass.states && hass.states[eid];
  if (!st || st.state === "unknown" || st.state === "unavailable" || st.state === "none" || st.state === "") {
    return null;
  }
  const n = Number(st.state);
  return Number.isFinite(n) ? n : null;
}

function findAttr(node, attr) {
  let n = node;
  while (n && n.nodeType === 1) {
    if (n.hasAttribute && n.hasAttribute(attr)) return n;
    n = n.parentNode;
  }
  return null;
}

function validateElec(dayRaw, nightRaw, info, countedDay, countedNight) {
  const dStr = String(dayRaw == null ? "" : dayRaw).trim();
  const nStr = String(nightRaw == null ? "" : nightRaw).trim();
  if (!/^\d+$/.test(dStr) || !/^\d+$/.test(nStr)) {
    return { ok: false, msg: "Enter whole kWh integers for day and night." };
  }
  const d = Number(dStr);
  const n = Number(nStr);
  const prev = info.prev || {};
  const maxAbove = info.max_above || 300;
  const maxD = (countedDay !== null ? countedDay : (prev.day || 0)) + maxAbove;
  const maxN = (countedNight !== null ? countedNight : (prev.night || 0)) + maxAbove;
  if (prev.day != null && prev.night != null && (d < prev.day || n < prev.night)) {
    return { ok: false, msg: "Cannot be below previous reading (" + prev.day + " / " + prev.night + ")." };
  }
  if ((maxD > 0 && d > maxD) || (maxN > 0 && n > maxN)) {
    return { ok: false, msg: "Above safety cap (max " + maxD + " / " + maxN + ")." };
  }
  const delta = prev.day != null && prev.night != null
    ? "Delta day +" + (d - prev.day) + ", night +" + (n - prev.night) + " kWh"
    : "Ready to submit " + d + " / " + n + " kWh";
  return { ok: true, day: d, night: n, msg: delta };
}

function validateGas(valRaw, info, baseVal) {
  const s = String(valRaw == null ? "" : valRaw).trim().replace(",", ".");
  if (!/^\d+(\.0+)?$/.test(s)) {
    return { ok: false, msg: "Enter a whole number of m³." };
  }
  const v = Math.floor(Number(s));
  const prev = info.prev && info.prev.value != null ? Number(info.prev.value) : null;
  const maxAbove = info.max_above || 50;
  const capBase = baseVal !== null ? baseVal : prev;
  const maxV = capBase !== null ? capBase + maxAbove : 0;
  if (prev !== null && v < prev) {
    return { ok: false, msg: "Cannot be below previous reading (" + prev + " m³)." };
  }
  if (maxV > 0 && v > maxV) {
    return { ok: false, msg: "Above safety cap (max " + maxV + " m³)." };
  }
  const delta = prev !== null ? "Delta +" + (v - prev) + " m³" : "Ready to submit " + v + " m³";
  return { ok: true, value: v, msg: delta };
}

function validateWater(valRaw, info, cameraVal) {
  const s = String(valRaw == null ? "" : valRaw).trim().replace(",", ".");
  if (!/^\d+(\.\d{1,3})?$/.test(s)) {
    return { ok: false, msg: "Enter meter reading in m³ (up to 3 decimals, e.g. 2875.42)." };
  }
  const exact = Math.round(Number(s) * 1000) / 1000;
  const whole = Math.floor(exact);
  if (!(exact > 0)) {
    return { ok: false, msg: "Reading must be greater than 0." };
  }
  const prev = info.prev && info.prev.value != null ? Number(info.prev.value) : null;
  const maxAbove = info.max_above || 100;
  const capBase = cameraVal !== null ? Math.floor(cameraVal) : prev;
  const maxV = capBase !== null ? capBase + maxAbove : 99999;
  if (prev !== null && whole < prev) {
    return { ok: false, msg: "Whole m³ (" + whole + ") is below last reading (" + prev + " m³)." };
  }
  if (whole > maxV) {
    return { ok: false, msg: "Above safety cap (max " + maxV + " m³)." };
  }
  const deltaPart = prev !== null ? " (+" + (whole - prev) + " m³)" : "";
  return { ok: true, exact: exact, whole: whole, msg: "Will file " + whole + " m³ to dneprvoda.com.ua" + deltaPart };
}

class MeterReadingPopup extends HTMLElement {
  constructor() {
    super();
    this._root = this.attachShadow({ mode: "open" });
    this._hass = null;
    this._activeTab = null;
    this._editing = false;
    this._editDraft = {};
    this._waterDraft = null;
    this._localSnoozed = false;
    this._forceOpen = false;
    this._prevHaSnoozed = false;
    this._localSending = {};
    this._sessionMeters = {};
    this._sessionDone = {};
    this._dom = null;
    this._lastHassKey = "";
    this._lastModalHtml = "";
    this._eventsBound = false;
    this._toastTimer = null;
    this._deepLinkConsumed = false;
    this._deepLinkMeter = null;
  }

  connectedCallback() {
    installFonts();
    this._bindEvents();
    this._checkDeepLink();
    this._render();
  }

  _isModalOpen() {
    return Boolean(this._dom && this._dom.backdrop && !this._dom.backdrop.hidden);
  }

  _hassKey(hass) {
    if (!hass || !hass.user || hass.user.is_admin !== true) return "no-admin";
    const states = hass.states || {};
    const parts = ["1"];
    for (const eid of WATCHED_ENTITIES) {
      const st = states[eid];
      parts.push(st ? String(st.state) : "");
    }
    const status = states["sensor.meter_readings_status"];
    parts.push(status ? String(status.state) : "");
    parts.push(status && status.attributes ? JSON.stringify(status.attributes) : "");
    return parts.join("\u001f");
  }

  set hass(hass) {
    this._hass = hass;
    const key = this._hassKey(hass);
    if (key === this._lastHassKey && this._dom) return;
    this._lastHassKey = key;
    this._syncWithHass();
    this._render(true);
  }

  get hass() {
    return this._hass;
  }

  _checkDeepLink() {
    if (this._deepLinkConsumed || typeof window === "undefined" || !window.location) return false;
    try {
      const params = new URLSearchParams(window.location.search || "");
      const target = params.get("meter_popup");
      if (target && METERS.indexOf(target) >= 0) {
        this._deepLinkConsumed = true;
        this._deepLinkMeter = target;
        this._activeTab = target;
        this._forceOpen = true;
        this._localSnoozed = false;
        if (window.history && typeof window.history.replaceState === "function") {
          params.delete("meter_popup");
          const qs = params.toString();
          const next = window.location.pathname + (qs ? "?" + qs : "") + (window.location.hash || "");
          window.history.replaceState(null, "", next);
        }
        return true;
      }
    } catch (_err) {
      /* ignore URL parse failures */
    }
    return false;
  }

  _statusSnapshot() {
    const st = this._hass && this._hass.states && this._hass.states["sensor.meter_readings_status"];
    const attrs = (st && st.attributes) || {};
    const pending = Array.isArray(attrs.pending) ? attrs.pending.slice() : [];
    return { attrs: attrs, pending: pending };
  }

  _syncWithHass() {
    const hass = this._hass;
    if (!hass || !hass.states) return;

    const timer = hass.states["timer.meter_popup_snooze"];
    const haSnoozed = !!(timer && timer.state === "active");
    if (this._prevHaSnoozed && !haSnoozed) {
      this._localSnoozed = false;
    }
    this._prevHaSnoozed = haSnoozed;

    const { attrs, pending } = this._statusSnapshot();
    for (const m of METERS) {
      const info = attrs[m] || {};
      const sendEnt = hass.states["script." + m + "_submit_send"];
      const scriptBusy = !!(sendEnt && sendEnt.state === "on");

      if (info.already_submitted && this._sessionMeters[m]) {
        delete this._localSending[m];
        this._sessionDone[m] = {
          submitted: info.submitted,
          reply: info.last_reply || "Submitted",
        };
      } else if (this._localSending[m] && !scriptBusy && info.last_error && info.last_error !== this._localSending[m].prevError) {
        delete this._localSending[m];
      }
    }

    if (pending.length === 0 && Object.keys(this._sessionDone).length === 0 && !this._deepLinkMeter) {
      this._forceOpen = false;
      this._localSnoozed = false;
    }
  }

  _visibleTabs(attrs, pending) {
    return METERS.filter((m) => {
      const info = attrs[m] || {};
      if (this._deepLinkMeter === m) return true;
      if (pending.indexOf(m) >= 0) return true;
      return !!(this._sessionMeters[m] && info.window_open);
    });
  }

  _bindEvents() {
    if (this._eventsBound) return;
    this._eventsBound = true;

    this._root.addEventListener("click", (ev) => {
      if (ev.target && ev.target.id === "mr-backdrop") {
        this._snooze("2h");
        return;
      }
      const btn = findAttr(ev.target, "data-act");
      if (!btn) return;
      const act = btn.getAttribute("data-act");
      const arg = btn.getAttribute("data-arg") || "";
      this._handleAction(act, arg);
    });

    this._root.addEventListener("input", (ev) => {
      const t = ev.target;
      if (!t || !t.id) return;
      if (t.id === "mr-edit-day" || t.id === "mr-edit-night" || t.id === "mr-edit-gas") {
        this._onEditInput();
      } else if (t.id === "mr-water-input") {
        this._waterDraft = t.value;
        this._onWaterInput();
      }
    });
  }

  _handleAction(act, arg) {
    const hass = this._hass;
    if (!hass) return;
    const { attrs, pending } = this._statusSnapshot();
    const visible = this._visibleTabs(attrs, pending);
    const active = visible.indexOf(this._activeTab) >= 0 ? this._activeTab : visible[0];
    const info = attrs[active] || {};

    if (act === "tab" && METERS.indexOf(arg) >= 0) {
      this._activeTab = arg;
      this._editing = false;
      this._render();
      return;
    }
    if (act === "reopen") {
      this._forceOpen = true;
      this._localSnoozed = false;
      const timer = hass.states["timer.meter_popup_snooze"];
      if (timer && timer.state === "active") {
        hass.callService("script", "turn_on", {
          entity_id: "script.meter_popup_snooze",
          variables: { mode: "clear" },
        });
      }
      this._render();
      return;
    }
    if (act === "snooze") {
      this._snooze(arg || "2h");
      return;
    }
    if (act === "done-close") {
      this._sessionDone = {};
      this._sessionMeters = {};
      this._localSending = {};
      this._waterDraft = null;
      this._deepLinkMeter = null;
      this._forceOpen = false;
      this._editing = false;
      this._render();
      return;
    }
    if (act === "next-tab" && METERS.indexOf(arg) >= 0) {
      this._activeTab = arg;
      this._editing = false;
      this._render();
      return;
    }
    if (act === "refresh") {
      hass.callService("script", "turn_on", {
        entity_id: "script." + active + "_submit_ask",
        variables: { force: true, refresh: true },
      });
      this._showToast("Refreshing " + LABELS[active].title.toLowerCase() + " status…");
      return;
    }
    if (act === "open-edit") {
      this._editing = true;
      if (active === "electricity") {
        const d = numState(hass, "sensor.electricity_meter_register_day");
        const n = numState(hass, "sensor.electricity_meter_register_night");
        this._editDraft = {
          day: d !== null ? Math.floor(d) : ((info.prev && info.prev.day) || ""),
          night: n !== null ? Math.floor(n) : ((info.prev && info.prev.night) || ""),
        };
      } else if (active === "gas") {
        const g = numState(hass, "sensor.gas_meter_reading");
        const floorVal = g !== null ? Math.floor(g) : (info.photo && info.photo.value_floor);
        this._editDraft = { gas: floorVal != null ? floorVal : ((info.prev && info.prev.value) || "") };
      } else if (active === "water") {
        const w = numState(hass, "sensor.cold_water_meter_reading");
        const rawCam = info.photo && info.photo.value_raw;
        this._waterDraft = w !== null ? String(w) : (rawCam != null ? String(rawCam) : "");
      }
      this._render();
      return;
    }
    if (act === "cancel-edit") {
      this._editing = false;
      this._render();
      return;
    }
    if (act === "submit-elec") {
      const d = numState(hass, "sensor.electricity_meter_register_day");
      const n = numState(hass, "sensor.electricity_meter_register_night");
      if (d === null || n === null) return;
      this._sendMeter("electricity", { day: Math.floor(d), night: Math.floor(n) }, info);
      return;
    }
    if (act === "submit-elec-edit") {
      const dEl = this._root.querySelector("#mr-edit-day");
      const nEl = this._root.querySelector("#mr-edit-night");
      const cd = numState(hass, "sensor.electricity_meter_register_day");
      const cn = numState(hass, "sensor.electricity_meter_register_night");
      const v = validateElec(dEl ? dEl.value : "", nEl ? nEl.value : "", info,
        cd !== null ? Math.floor(cd) : null, cn !== null ? Math.floor(cn) : null);
      if (!v.ok) return;
      this._sendMeter("electricity", { day: v.day, night: v.night }, info);
      return;
    }
    if (act === "submit-gas") {
      const g = numState(hass, "sensor.gas_meter_reading");
      const floorVal = g !== null ? Math.floor(g) : (info.photo && info.photo.value_floor);
      if (floorVal == null) return;
      this._sendMeter("gas", { value: floorVal }, info);
      return;
    }
    if (act === "submit-gas-edit") {
      const gEl = this._root.querySelector("#mr-edit-gas");
      const g = numState(hass, "sensor.gas_meter_reading");
      const baseVal = g !== null ? Math.floor(g) : (info.photo && info.photo.value_floor != null ? Number(info.photo.value_floor) : null);
      const v = validateGas(gEl ? gEl.value : "", info, baseVal);
      if (!v.ok) return;
      this._sendMeter("gas", { value: v.value }, info);
      return;
    }
    if (act === "submit-water") {
      const camVal = numState(hass, "input_number.water_meter_cold_camera_reading");
      const photo = info.photo || {};
      const camMode = Boolean(photo.image && !photo.stale && camVal !== null && camVal > 0);
      if (camMode && !this._editing) {
        const w = numState(hass, "sensor.cold_water_meter_reading");
        const floorVal = w !== null ? Math.floor(w) : photo.value_floor;
        if (floorVal == null) return;
        this._sendMeter("water", { value: floorVal, save_manual: false }, info);
        return;
      }
      const wEl = this._root.querySelector("#mr-water-input");
      const v = validateWater(wEl ? wEl.value : (this._waterDraft || ""), info,
        camVal !== null && camVal > 0 ? camVal : null);
      if (!v.ok) return;
      this._sendMeter("water", { value: v.exact, save_manual: true }, info);
    }
  }

  _sendMeter(meter, variables, info) {
    this._editing = false;
    this._sessionMeters[meter] = true;
    this._localSending[meter] = {
      variables: variables,
      prevError: info.last_error || null,
    };
    this._hass.callService("script", "turn_on", {
      entity_id: "script." + meter + "_submit_send",
      variables: variables,
    });
    this._render();
  }

  _snooze(mode) {
    this._localSnoozed = true;
    this._forceOpen = false;
    this._editing = false;
    this._deepLinkMeter = null;
    this._hass.callService("script", "turn_on", {
      entity_id: "script.meter_popup_snooze",
      variables: { mode: mode },
    });
    this._render();
    this._showToast(mode === "tomorrow" ? "Snoozed until tomorrow 10:00" : "Snoozed for 2 hours");
  }

  _ensureDom() {
    if (this._dom) return this._dom;
    const root = this._root;
    root.innerHTML = [
      "<style>" + STYLE + "</style>",
      '<dialog class="cm-dialog backdrop" id="mr-backdrop" hidden></dialog>',
      '<button type="button" class="pill" id="mr-pill" data-act="reopen" hidden><span class="dot"></span><span id="mr-pill-text"></span></button>',
      '<div class="toast" id="mr-toast" hidden></div>',
    ].join("\n");
    this._dom = {
      backdrop: root.querySelector("#mr-backdrop"),
      pill: root.querySelector("#mr-pill"),
      pillText: root.querySelector("#mr-pill-text"),
      toast: root.querySelector("#mr-toast"),
    };
    return this._dom;
  }

  _showToast(msg) {
    const toast = this._ensureDom().toast;
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    if (typeof window !== "undefined") {
      window.clearTimeout(this._toastTimer);
      this._toastTimer = window.setTimeout(() => {
        if (toast) toast.hidden = true;
      }, 2800);
    }
  }

  _onEditInput() {
    const { attrs } = this._statusSnapshot();
    if (this._activeTab === "electricity") {
      const dEl = this._root.querySelector("#mr-edit-day");
      const nEl = this._root.querySelector("#mr-edit-night");
      const hint = this._root.querySelector("#mr-edit-hint");
      const btn = this._root.querySelector("#mr-edit-submit");
      if (!dEl || !nEl || !hint || !btn) return;
      this._editDraft.day = dEl.value;
      this._editDraft.night = nEl.value;
      const cd = numState(this._hass, "sensor.electricity_meter_register_day");
      const cn = numState(this._hass, "sensor.electricity_meter_register_night");
      const v = validateElec(dEl.value, nEl.value, attrs.electricity || {},
        cd !== null ? Math.floor(cd) : null, cn !== null ? Math.floor(cn) : null);
      dEl.classList.toggle("invalid", !v.ok);
      nEl.classList.toggle("invalid", !v.ok);
      hint.textContent = v.msg;
      hint.classList.toggle("error", !v.ok);
      btn.disabled = !v.ok;
    } else if (this._activeTab === "gas") {
      const gEl = this._root.querySelector("#mr-edit-gas");
      const hint = this._root.querySelector("#mr-edit-hint");
      const btn = this._root.querySelector("#mr-edit-submit");
      if (!gEl || !hint || !btn) return;
      this._editDraft.gas = gEl.value;
      const g = numState(this._hass, "sensor.gas_meter_reading");
      const info = attrs.gas || {};
      const baseVal = g !== null ? Math.floor(g) : (info.photo && info.photo.value_floor != null ? Number(info.photo.value_floor) : null);
      const v = validateGas(gEl.value, info, baseVal);
      gEl.classList.toggle("invalid", !v.ok);
      hint.textContent = v.msg;
      hint.classList.toggle("error", !v.ok);
      btn.disabled = !v.ok;
    }
  }

  _onWaterInput() {
    const { attrs } = this._statusSnapshot();
    const wEl = this._root.querySelector("#mr-water-input");
    const hint = this._root.querySelector("#mr-water-hint");
    const btn = this._root.querySelector("#mr-water-submit");
    if (!wEl || !hint || !btn) return;
    const camVal = numState(this._hass, "input_number.water_meter_cold_camera_reading");
    const v = validateWater(wEl.value, attrs.water || {}, camVal !== null && camVal > 0 ? camVal : null);
    wEl.classList.toggle("invalid", !v.ok);
    hint.textContent = v.msg;
    hint.classList.toggle("error", !v.ok);
    btn.disabled = !v.ok;
  }

  _pillText(pending) {
    const icons = pending.map((m) => LABELS[m].icon).join("");
    if (pending.length === 1) {
      return icons + " " + LABELS[pending[0]].title + " due";
    }
    return icons + " " + pending.length + " readings due";
  }

  _render(fromHass) {
    const root = this._root;
    const hass = this._hass;
    const dom = this._ensureDom();
    if (!hass || !hass.user || hass.user.is_admin !== true) {
      syncModalDialog(dom.backdrop, false);
      if (this._lastModalHtml) {
        dom.backdrop.innerHTML = "";
        this._lastModalHtml = "";
      }
      dom.pill.hidden = true;
      return;
    }

    const { attrs, pending } = this._statusSnapshot();
    const visible = this._visibleTabs(attrs, pending);
    if (visible.length === 0) {
      syncModalDialog(dom.backdrop, false);
      if (this._lastModalHtml) {
        dom.backdrop.innerHTML = "";
        this._lastModalHtml = "";
      }
      dom.pill.hidden = true;
      return;
    }

    if (!this._activeTab || visible.indexOf(this._activeTab) < 0) {
      this._activeTab = visible[0];
    }
    const active = this._activeTab;
    const info = attrs[active] || {};

    const timer = hass.states && hass.states["timer.meter_popup_snooze"];
    const haSnoozed = !!(timer && timer.state === "active");
    const isSnoozed = !this._forceOpen && (this._localSnoozed || haSnoozed);

    if (isSnoozed) {
      syncModalDialog(dom.backdrop, false);
      if (this._lastModalHtml) {
        dom.backdrop.innerHTML = "";
        this._lastModalHtml = "";
      }
      if (pending.length > 0) {
        const txt = this._pillText(pending);
        if (dom.pillText.textContent !== txt) dom.pillText.textContent = txt;
        dom.pill.hidden = false;
      } else {
        dom.pill.hidden = true;
      }
      return;
    }

    dom.pill.hidden = true;

    const doneInfo = this._sessionDone[active] || (
      active === this._deepLinkMeter && info.already_submitted
        ? { submitted: info.submitted, reply: info.last_reply || "Already submitted for this period." }
        : null
    );
    const sendEnt = hass.states && hass.states["script." + active + "_submit_send"];
    const isSending = !!(this._localSending[active] || (sendEnt && sendEnt.state === "on"));

    // Avoid rebuilding the DOM while user has an input focused in Edit / Manual water mode.
    const activeInput = root.activeElement;
    const inputFocused = Boolean(activeInput && (
      activeInput.id === "mr-edit-day" || activeInput.id === "mr-edit-night"
      || activeInput.id === "mr-edit-gas" || activeInput.id === "mr-water-input"
    ));
    if (fromHass && inputFocused && !doneInfo && !isSending) {
      syncModalDialog(dom.backdrop, true, () => this._snooze("2h"));
      return;
    }

    const deadlineClass = doneInfo
      ? "deadline ok"
      : (info.urgent ? "deadline urgent" : "deadline");
    const deadlineText = doneInfo
      ? "Submitted ✓"
      : (!info.window_open && active === this._deepLinkMeter
          ? "Window closed · " + (info.window_label || "")
          : (info.urgent ? "Due today · " + (info.window_label || "") : (info.window_label || "")));

    const title = doneInfo ? LABELS[active].doneTitle : LABELS[active].sendTitle;

    let tabsHtml = "";
    if (visible.length > 1) {
      const cols = visible.length === 2 ? "cols-2" : "cols-3";
      tabsHtml = "<div class=\"tabs " + cols + "\">" + visible.map((m) => {
        const isAct = m === active ? " active" : "";
        const mDone = !!this._sessionDone[m] || (attrs[m] && attrs[m].already_submitted);
        const badge = mDone ? "<span class=\"chk\">✓</span>" : "<span class=\"dot\"></span>";
        return "<button type=\"button\" class=\"tab" + isAct + "\" data-act=\"tab\" data-arg=\"" + m + "\">"
          + badge + "<span>" + LABELS[m].icon + " " + LABELS[m].title + "</span></button>";
      }).join("") + "</div>";
    }

    const content = this._renderMeter(active, info, doneInfo, isSending, visible);

    const modalHtml = renderCardModalShell({
      shellClass: "card",
      ariaLabelledBy: "mr-title",
      closeClass: "close-x",
      closeAttrs: 'data-act="snooze" data-arg="2h" aria-label="Close" title="Snooze for 2 hours"',
      closeContent: "✕",
      titleHtml: '<div class="mr-title-grp"><span class="kicker">METER READINGS · ' + esc(info.period || "") + '</span><h2 class="title" id="mr-title">' + esc(title) + "</h2></div>",
      actionsHtml: '<span class="' + deadlineClass + '">' + esc(deadlineText) + "</span>",
      tabsHtml: tabsHtml ? '<div class="mr-tabs-wrap">' + tabsHtml + "</div>" : "",
      bodyHtml: '<div class="mr-inner"><div class="body">' + content.body + '</div><div class="footer">' + content.footer + "</div></div>",
    });

    if (modalHtml !== this._lastModalHtml) {
      dom.backdrop.innerHTML = modalHtml;
      this._lastModalHtml = modalHtml;
    }
    syncModalDialog(dom.backdrop, true, () => this._snooze("2h"));
  }

  _snoozeFooterHtml() {
    return [
      "<div class=\"snooze-row\">",
      "  <span class=\"snooze-lbl\">Remind later:</span>",
      "  <div class=\"snooze-chips\">",
      "    <button type=\"button\" class=\"chip-ghost\" data-act=\"snooze\" data-arg=\"2h\">+2h</button>",
      "    <button type=\"button\" class=\"chip-ghost\" data-act=\"snooze\" data-arg=\"tomorrow\">Tomorrow 10:00</button>",
      "  </div>",
      "</div>",
    ].join("");
  }

  _doneBlock(meter, doneInfo, visible) {
    const nextPending = visible.find((m) => {
      if (m === meter) return false;
      const attrs = this._statusSnapshot().attrs;
      return !this._sessionDone[m] && !(attrs[m] && attrs[m].already_submitted);
    });
    const nextBtn = nextPending
      ? "<button type=\"button\" class=\"btn-primary\" data-act=\"next-tab\" data-arg=\"" + nextPending + "\">Next: " + LABELS[nextPending].title + " →</button>"
      : "<button type=\"button\" class=\"btn-primary\" data-act=\"done-close\">Done</button>";
    return {
      body: "<div class=\"status-box ok\"><div class=\"status-title\">✅ Accepted</div><div class=\"status-sub\">"
        + esc(doneInfo.reply || "Recorded for this period.") + "</div></div>",
      footer: "<div class=\"primary-row\">" + nextBtn + "</div>",
    };
  }

  _sendingBlock(meter) {
    return {
      body: "<div class=\"status-box\"><div class=\"status-title\">Sending to " + esc(LABELS[meter].service) + "…</div>"
        + "<div class=\"prog-track\"><div class=\"prog-bar\"></div></div>"
        + "<div class=\"status-sub\">Waiting for confirmation…</div></div>",
      footer: "",
    };
  }

  _renderMeter(meter, info, doneInfo, isSending, visible) {
    if (doneInfo) return this._doneBlock(meter, doneInfo, visible);
    if (isSending) return this._sendingBlock(meter);
    if (meter === "electricity") return this._renderElec(info);
    if (meter === "gas") return this._renderGas(info);
    return this._renderWater(info);
  }

  _renderElec(info) {
    const hass = this._hass;
    const rawDay = numState(hass, "sensor.electricity_meter_register_day");
    const rawNight = numState(hass, "sensor.electricity_meter_register_night");
    const day = rawDay !== null ? Math.floor(rawDay) : null;
    const night = rawNight !== null ? Math.floor(rawNight) : null;
    const prev = info.prev || {};
    const hasPrev = prev.day != null && prev.night != null;
    const below = day !== null && night !== null && hasPrev && (day < prev.day || night < prev.night);
    const botErr = info.last_error || "";

    let errHtml = "";
    if (botErr) {
      errHtml = "<div class=\"alert\"><div class=\"alert-title\">MeterBots error</div><div class=\"alert-text\">"
        + esc(botErr) + "</div></div>";
    } else if (below) {
      errHtml = "<div class=\"alert\"><div class=\"alert-title\">Reading below previous</div><div class=\"alert-text\">Counted "
        + day + " / " + night + " is below " + prev.day + " / " + prev.night + ".</div></div>";
    } else if (day === null || night === null) {
      errHtml = "<div class=\"alert warn\"><div class=\"alert-title\">Registers unavailable</div>"
        + "<div class=\"alert-text\">Home Assistant has no value for the day/night registers yet.</div></div>";
    }

    if (this._editing) {
      const v = validateElec(this._editDraft.day, this._editDraft.night, info, day, night);
      return {
        body: errHtml + [
          "<div class=\"edit-box\">",
          "  <div class=\"edit-grid\">",
          "    <div class=\"edit-field\">",
          "      <label class=\"edit-lbl\" for=\"mr-edit-day\"><span>Day (T1)</span><span>" + (hasPrev ? "min " + prev.day : "") + "</span></label>",
          "      <input id=\"mr-edit-day\" class=\"edit-input" + (v.ok ? "" : " invalid") + "\" type=\"number\" inputmode=\"numeric\" value=\"" + esc(this._editDraft.day) + "\">",
          "    </div>",
          "    <div class=\"edit-field\">",
          "      <label class=\"edit-lbl\" for=\"mr-edit-night\"><span>Night (T2)</span><span>" + (hasPrev ? "min " + prev.night : "") + "</span></label>",
          "      <input id=\"mr-edit-night\" class=\"edit-input" + (v.ok ? "" : " invalid") + "\" type=\"number\" inputmode=\"numeric\" value=\"" + esc(this._editDraft.night) + "\">",
          "    </div>",
          "  </div>",
          "  <div id=\"mr-edit-hint\" class=\"edit-hint" + (v.ok ? "" : " error") + "\">" + esc(v.msg) + "</div>",
          "</div>",
        ].join(""),
        footer: [
          "<div class=\"primary-row\">",
          "  <button id=\"mr-edit-submit\" type=\"button\" class=\"btn-primary\" data-act=\"submit-elec-edit\"" + (v.ok ? "" : " disabled") + ">Submit edited</button>",
          "  <button type=\"button\" class=\"btn-secondary\" data-act=\"cancel-edit\">Cancel</button>",
          "</div>",
          this._snoozeFooterHtml(),
        ].join(""),
      };
    }

    const dDelta = day !== null && hasPrev ? "+" + (day - prev.day) : "—";
    const nDelta = night !== null && hasPrev ? "+" + (night - prev.night) : "—";
    const totalDelta = day !== null && night !== null && hasPrev
      ? "total +" + ((day - prev.day) + (night - prev.night)) + " kWh"
      : "whole kWh";

    const tilesHtml = [
      "<div class=\"pair\">",
      "  <div class=\"metric\">",
      "    <div class=\"metric-head\"><span class=\"metric-lbl\">DAY (T1)</span><span class=\"delta day\">" + esc(dDelta) + "</span></div>",
      "    <div class=\"metric-val\">" + (day !== null ? fmtInt(day) : "—") + "<span class=\"metric-unit\">kWh</span></div>",
      "    <div class=\"metric-prev\">" + (hasPrev ? "prev " + fmtInt(prev.day) : "prev unknown") + "</div>",
      "  </div>",
      "  <div class=\"metric\">",
      "    <div class=\"metric-head\"><span class=\"metric-lbl\">NIGHT (T2)</span><span class=\"delta night\">" + esc(nDelta) + "</span></div>",
      "    <div class=\"metric-val\">" + (night !== null ? fmtInt(night) : "—") + "<span class=\"metric-unit\">kWh</span></div>",
      "    <div class=\"metric-prev\">" + (hasPrev ? "prev " + fmtInt(prev.night) : "prev unknown") + "</div>",
      "  </div>",
      "</div>",
      "<div class=\"meta\">",
      "  <span>" + esc(LABELS.electricity.service) + (prev.date ? " · " + esc(prev.date) : "") + "</span>",
      "  <span class=\"meta-mono\">" + esc(totalDelta) + "</span>",
      "</div>",
    ].join("");

    const ready = day !== null && night !== null && !below;
    const primaryBtn = ready
      ? "<button type=\"button\" class=\"btn-primary\" data-act=\"submit-elec\">Submit " + fmtInt(day) + " / " + fmtInt(night) + "</button>"
      : "<button type=\"button\" class=\"btn-primary\" disabled>Submit unavailable</button>";
    const refreshBtn = botErr
      ? "<button type=\"button\" class=\"btn-secondary\" data-act=\"refresh\">Refresh</button>"
      : "";

    return {
      body: errHtml + tilesHtml,
      footer: [
        "<div class=\"primary-row\">" + primaryBtn + "<button type=\"button\" class=\"btn-secondary\" data-act=\"open-edit\">Edit</button>" + refreshBtn + "</div>",
        this._snoozeFooterHtml(),
      ].join(""),
    };
  }

  _renderGas(info) {
    const hass = this._hass;
    const rawGas = numState(hass, "sensor.gas_meter_reading");
    const photo = info.photo || {};
    const val = rawGas !== null ? Math.floor(rawGas) : (photo.value_floor != null ? Number(photo.value_floor) : null);
    const prevVal = info.prev && info.prev.value != null ? Number(info.prev.value) : null;
    const below = val !== null && prevVal !== null && val < prevVal;
    const stale = !photo.image || !!photo.stale;
    const botErr = info.last_error || "";

    let errHtml = "";
    if (botErr) {
      errHtml = "<div class=\"alert\"><div class=\"alert-title\">MeterBots error</div><div class=\"alert-text\">" + esc(botErr) + "</div></div>";
    }
    if (photo.error) {
      errHtml += "<div class=\"alert warn\"><div class=\"alert-title\">Camera frame unavailable</div><div class=\"alert-text\">" + esc(photo.error) + "</div></div>";
    } else if (below) {
      errHtml += "<div class=\"alert\"><div class=\"alert-title\">Reading below previous</div><div class=\"alert-text\">Camera " + val + " is below " + prevVal + ".</div></div>";
    } else if (stale && photo.image) {
      errHtml += "<div class=\"alert warn\"><div class=\"alert-title\">Camera photo is stale</div><div class=\"alert-text\">Last accepted frame is older than 6 h; check the meter or enter manually.</div></div>";
    }

    const photoHtml = photo.image
      ? "<div class=\"photo-wrap\"><img src=\"" + esc(photo.image) + "\" alt=\"Gas meter\"><span class=\"photo-stamp\">" + esc(photo.taken_at || "") + "</span></div>"
      : "";

    if (this._editing) {
      const v = validateGas(this._editDraft.gas, info, val);
      return {
        body: errHtml + photoHtml + [
          "<div class=\"edit-box\">",
          "  <div class=\"edit-grid single\">",
          "    <div class=\"edit-field\">",
          "      <label class=\"edit-lbl\" for=\"mr-edit-gas\"><span>Gas (whole m³)</span><span>" + (prevVal !== null ? "min " + prevVal : "") + "</span></label>",
          "      <input id=\"mr-edit-gas\" class=\"edit-input" + (v.ok ? "" : " invalid") + "\" type=\"number\" inputmode=\"numeric\" value=\"" + esc(this._editDraft.gas) + "\">",
          "    </div>",
          "  </div>",
          "  <div id=\"mr-edit-hint\" class=\"edit-hint" + (v.ok ? "" : " error") + "\">" + esc(v.msg) + "</div>",
          "</div>",
        ].join(""),
        footer: [
          "<div class=\"primary-row\">",
          "  <button id=\"mr-edit-submit\" type=\"button\" class=\"btn-primary\" data-act=\"submit-gas-edit\"" + (v.ok ? "" : " disabled") + ">Submit edited</button>",
          "  <button type=\"button\" class=\"btn-secondary\" data-act=\"cancel-edit\">Cancel</button>",
          "</div>",
          this._snoozeFooterHtml(),
        ].join(""),
      };
    }

    const deltaStr = val !== null && prevVal !== null ? "+" + (val - prevVal) + " m³" : "—";
    const camRaw = photo.value_raw != null ? "camera " + photo.value_raw : "manual/HA sensor";
    const tileHtml = [
      "<div class=\"metric\">",
      "  <div class=\"metric-head\"><span class=\"metric-lbl\">GAS · WHOLE m³</span><span class=\"delta ok\">" + esc(deltaStr) + "</span></div>",
      "  <div class=\"metric-val\">" + (val !== null ? fmtInt(val) : "—") + "<span class=\"metric-unit\">m³</span></div>",
      "  <div class=\"metric-prev\">" + esc(camRaw) + (prevVal !== null ? " · prev " + fmtInt(prevVal) : "") + "</div>",
      "</div>",
      "<div class=\"meta\"><span>" + esc(LABELS.gas.service) + "</span><span class=\"meta-mono\">1st – 5th</span></div>",
    ].join("");

    const ready = val !== null && !below && (!stale || rawGas !== null);
    const primaryBtn = ready
      ? "<button type=\"button\" class=\"btn-primary\" data-act=\"submit-gas\">Submit " + fmtInt(val) + " m³</button>"
      : "<button type=\"button\" class=\"btn-primary\" disabled>Submit unavailable</button>";
    const refreshBtn = botErr ? "<button type=\"button\" class=\"btn-secondary\" data-act=\"refresh\">Refresh</button>" : "";

    return {
      body: errHtml + photoHtml + tileHtml,
      footer: [
        "<div class=\"primary-row\">" + primaryBtn + "<button type=\"button\" class=\"btn-secondary\" data-act=\"open-edit\">Edit</button>" + refreshBtn + "</div>",
        this._snoozeFooterHtml(),
      ].join(""),
    };
  }

  _renderWater(info) {
    const hass = this._hass;
    const camVal = numState(hass, "input_number.water_meter_cold_camera_reading");
    const haVal = numState(hass, "sensor.cold_water_meter_reading");
    const photo = info.photo || {};
    const prev = info.prev || {};
    const prevVal = prev.value != null ? Number(prev.value) : null;
    const camMode = Boolean(photo.image && !photo.stale && camVal !== null && camVal > 0);
    const botErr = info.last_error || "";

    let errHtml = "";
    if (botErr) {
      errHtml = "<div class=\"alert\"><div class=\"alert-title\">Cabinet error</div><div class=\"alert-text\">" + esc(botErr) + "</div></div>";
    }

    if (camMode && !this._editing) {
      const val = haVal !== null ? Math.floor(haVal) : photo.value_floor;
      const below = val !== null && prevVal !== null && val < prevVal;
      const deltaStr = val !== null && prevVal !== null ? "+" + (val - prevVal) + " m³" : "—";
      const photoHtml = "<div class=\"photo-wrap\"><img src=\"" + esc(photo.image) + "\" alt=\"Cold water meter\"><span class=\"photo-stamp\">" + esc(photo.taken_at || "") + "</span></div>";
      if (below) {
        errHtml += "<div class=\"alert\"><div class=\"alert-title\">Reading below previous</div><div class=\"alert-text\">Camera " + val + " is below " + prevVal + ".</div></div>";
      }
      const tileHtml = [
        "<div class=\"metric\">",
        "  <div class=\"metric-head\"><span class=\"metric-lbl\">COLD WATER · WHOLE m³</span><span class=\"delta ok\">" + esc(deltaStr) + "</span></div>",
        "  <div class=\"metric-val\">" + (val !== null ? fmtInt(val) : "—") + "<span class=\"metric-unit\">m³</span></div>",
        "  <div class=\"metric-prev\">camera " + esc(photo.value_raw) + (prevVal !== null ? " · prev " + fmtInt(prevVal) : "") + "</div>",
        "</div>",
        "<div class=\"meta\"><span>" + esc(LABELS.water.service) + (prev.date ? " · " + esc(prev.date) : "") + "</span><span class=\"meta-mono\">25th – 28th</span></div>",
      ].join("");
      const primaryBtn = (val !== null && !below)
        ? "<button type=\"button\" class=\"btn-primary\" data-act=\"submit-water\">Submit " + fmtInt(val) + " m³</button>"
        : "<button type=\"button\" class=\"btn-primary\" disabled>Submit unavailable</button>";
      const refreshBtn = botErr ? "<button type=\"button\" class=\"btn-secondary\" data-act=\"refresh\">Refresh</button>" : "";
      return {
        body: errHtml + photoHtml + tileHtml,
        footer: [
          "<div class=\"primary-row\">" + primaryBtn + "<button type=\"button\" class=\"btn-secondary\" data-act=\"open-edit\">Edit</button>" + refreshBtn + "</div>",
          this._snoozeFooterHtml(),
        ].join(""),
      };
    }

    // Manual entry mode (default until WaterMeter camera publishes readings, or Edit override)
    if (this._waterDraft === null) {
      this._waterDraft = haVal !== null ? String(haVal) : (prevVal !== null ? String(prevVal) : "");
    }
    const v = validateWater(this._waterDraft, info, camVal !== null && camVal > 0 ? camVal : null);
    const haNote = haVal !== null ? "HA Energy reading: " + haVal + " m³" : "No HA reading recorded yet";
    const prevNote = prevVal !== null ? "Last on record: " + fmtInt(prevVal) + " m³" + (prev.date ? " (" + prev.date + ")" : "") : "Previous cabinet reading unknown";

    const bodyHtml = errHtml + [
      "<div class=\"meta\">",
      "  <span>Manual mode · until WaterMeter camera is active</span>",
      "  <span class=\"meta-mono\">25th – 28th</span>",
      "</div>",
      "<div class=\"edit-box\">",
      "  <div class=\"edit-grid single\">",
      "    <div class=\"edit-field\">",
      "      <label class=\"edit-lbl\" for=\"mr-water-input\"><span>Cold water dial (m³)</span><span>" + (prevVal !== null ? "min " + prevVal : "") + "</span></label>",
      "      <input id=\"mr-water-input\" class=\"edit-input" + (v.ok ? "" : " invalid") + "\" type=\"number\" step=\"0.001\" inputmode=\"decimal\" placeholder=\"e.g. 2875.42\" value=\"" + esc(this._waterDraft) + "\">",
      "    </div>",
      "  </div>",
      "  <div id=\"mr-water-hint\" class=\"edit-hint" + (v.ok ? "" : " error") + "\">" + esc(v.msg) + "</div>",
      "</div>",
      "<div class=\"meta\">",
      "  <span>" + esc(prevNote) + "</span>",
      "  <span class=\"meta-mono\">" + esc(haNote) + "</span>",
      "</div>",
    ].join("");

    const refreshBtn = botErr ? "<button type=\"button\" class=\"btn-secondary\" data-act=\"refresh\">Refresh</button>" : "";
    const cancelBtn = camMode ? "<button type=\"button\" class=\"btn-secondary\" data-act=\"cancel-edit\">Cancel</button>" : "";

    return {
      body: bodyHtml,
      footer: [
        "<div class=\"primary-row\"><button id=\"mr-water-submit\" type=\"button\" class=\"btn-primary\" data-act=\"submit-water\"" + (v.ok ? "" : " disabled") + ">Save &amp; submit</button>" + cancelBtn + refreshBtn + "</div>",
        this._snoozeFooterHtml(),
      ].join(""),
    };
  }
}

if (typeof customElements !== "undefined" && !customElements.get(TAG)) {
  customElements.define(TAG, MeterReadingPopup);
}
if (typeof globalThis !== "undefined") {
  globalThis.MeterReadingPopup = MeterReadingPopup;
}

function bootstrap() {
  if (typeof globalThis !== "undefined" && globalThis.__METER_POPUP_TEST__) return;
  if (typeof document === "undefined" || !document.body) return;
  installFonts();
  let el = document.querySelector(TAG);
  if (!el) {
    el = document.createElement(TAG);
    document.body.appendChild(el);
  }
  let haEl = null;
  let prevAdmin = null;
  let prevRefs = null;
  let timer = null;
  let pollMs = 0;

  const fastUnchanged = (hass) => {
    const admin = !!(hass && hass.user && hass.user.is_admin === true);
    const states = (hass && hass.states) || {};
    if (prevRefs !== null && admin === prevAdmin) {
      let same = true;
      for (let i = 0; i < BOOTSTRAP_ENTITIES.length; i++) {
        if (states[BOOTSTRAP_ENTITIES[i]] !== prevRefs[i]) {
          same = false;
          break;
        }
      }
      if (same) return true;
    }
    prevAdmin = admin;
    prevRefs = BOOTSTRAP_ENTITIES.map((eid) => states[eid]);
    return false;
  };

  const stop = () => {
    if (timer !== null && typeof window !== "undefined") {
      window.clearInterval(timer);
    }
    timer = null;
    pollMs = 0;
  };

  const schedule = () => {
    if (typeof window === "undefined") return;
    if (typeof document !== "undefined" && document.hidden) {
      stop();
      return;
    }
    const wantMs = el._isModalOpen() || Object.keys(el._localSending || {}).length > 0 ? 400 : 2000;
    if (timer !== null && pollMs === wantMs) return;
    stop();
    pollMs = wantMs;
    timer = window.setInterval(sync, wantMs);
  };

  const sync = () => {
    if (typeof document !== "undefined" && document.hidden) {
      stop();
      return;
    }
    if (!haEl || haEl.isConnected === false) {
      haEl = document.querySelector("home-assistant");
    }
    if (haEl && haEl.hass && el._lastHassRef !== haEl.hass) {
      el._lastHassRef = haEl.hass;
      if (!fastUnchanged(haEl.hass)) {
        el.hass = haEl.hass;
      }
    }
    schedule();
  };

  sync();
  if (typeof window !== "undefined") {
    el.addEventListener("click", () => {
      if (typeof document === "undefined" || !document.hidden) schedule();
    });
    if (typeof document.addEventListener === "function") {
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) stop();
        else sync();
      });
    }
    window.addEventListener("location-changed", () => {
      el._deepLinkConsumed = false;
      if (el._checkDeepLink()) {
        el._render();
        schedule();
      }
    });
    window.addEventListener("popstate", () => {
      el._deepLinkConsumed = false;
      if (el._checkDeepLink()) {
        el._render();
        schedule();
      }
    });
  }
}

if (typeof globalThis !== "undefined") {
  globalThis.__METER_POPUP_BOOTSTRAP__ = bootstrap;
}

if (typeof console !== "undefined" && console.info) {
  console.info("%c METER-READING-POPUP %c " + VERSION + " ", "background:#14161b;color:#62d6a8;font-weight:bold", "background:#0b0c0f;color:#e8eaed");
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
}
