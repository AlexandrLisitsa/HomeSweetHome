/**
 * Living Light Console Card (v1.0.0)
 *
 * Compact modal/panel card for light.living_room_ceiling_light (Moes ZLD-RCW,
 * WW/CW COB CCT only). Features a Paint-style 2D Kelvin x Brightness pad,
 * 5 lighting presets, quick warmth swatches, fine sliders, and a 100% thermal
 * boost toggle that auto-resets when the lamp turns off.
 */
import { cardTip } from "./card-tip.js?v=1.0.3";

const CARD = "living-light-console-card";
const VERSION = "1.0.5";
const DEFAULT_CAP = 60;
const MIN_K = 2000;
const MAX_K = 6500;
const DEFAULT_K = 3200;

const PRESETS = [
  { id: "Night", label: "Night", pct: 1, kelvin: 2700, boost: false },
  { id: "Relax", label: "Relax", pct: 30, kelvin: 2700, boost: false },
  { id: "Normal", label: "Normal", pct: 60, kelvin: 3200, boost: false },
  { id: "Work", label: "Work", pct: 60, kelvin: 5000, boost: false },
  { id: "Max", label: "Max", pct: 100, kelvin: 4000, boost: true },
];

const SWATCHES = [2700, 3500, 4500, 6000];

const KELVIN_STOPS = [
  [2000, [255, 162, 74]],
  [2700, [255, 184, 108]],
  [3500, [255, 210, 158]],
  [4500, [245, 232, 218]],
  [5500, [218, 232, 255]],
  [6500, [186, 216, 255]],
];

const HELP = {
  power: "Switches the living room ceiling COB lamp cleanly in CCT mode.\n"
    + "E.g. Restores the previous warm-cool mix without driving unwired RGB.\n"
    + "Tap to toggle power.",
  pill: "Shows live brightness, colour warmth, and whether the 60% cap is active.\n"
    + "E.g. 60% · 3200 K runs well under the 42 C strip thermal target.",
  preset_night: "Ultra-dim 1% glow at 2700 K warm white for late night movement.\n"
    + "E.g. Keeps 100% boost off and leaves your eyes dark-adapted.\n"
    + "Tap to apply Night preset.",
  preset_relax: "Comfortable 30% warm light at 2700 K for evening rest or movies.\n"
    + "E.g. Soft ambient fill in the living room while keeping heat minimal.\n"
    + "Tap to apply Relax preset.",
  preset_normal: "Daily ceiling light: full 60% capped output at neutral-warm 3200 K.\n"
    + "E.g. Bright room illumination right at the default thermal ceiling.\n"
    + "Tap to apply Normal preset.",
  preset_work: "Crisp 60% daylight white at 5000 K for reading or desk focus.\n"
    + "E.g. Clear neutral contrast while staying inside the 60% thermal cap.\n"
    + "Tap to apply Work preset.",
  preset_max: "Unlocks 100% thermal boost and sets peak 100% output at 4000 K.\n"
    + "E.g. Use briefly for cleaning; boost resets to Off on next turn-off.\n"
    + "Tap to unlock boost and apply Max.",
  pad: "Paint-style 2D CCT palette: drag horizontal for Kelvin, vertical for brightness.\n"
    + "E.g. Top band above 60% stays locked until 100% boost is switched on.\n"
    + "Drag or click to tune brightness and warmth.",
  swatch: "Jumps colour warmth directly to this Kelvin step using CCT channels only.\n"
    + "E.g. Turns the lamp on at 60% if off, or updates warmth at current level.\n"
    + "Tap to apply colour temperature.",
  bright_slider: "Fine-tunes brightness within the active cap (60% default, 100% with boost).\n"
    + "E.g. 1% for night orientation up to 60% normal peak without overheating.\n"
    + "Drag and release to send.",
  kelvin_slider: "Fine-tunes colour temperature between 2000 K warm and 6500 K cool white.\n"
    + "E.g. 2700 K for warm relaxation, 5000 K for focused daylight work.\n"
    + "Drag and release to send.",
  boost: "Unlocks 61-100% slider and pad travel above the 60% thermal cap (<= 42 C).\n"
    + "E.g. Auto-clamps back to 60% when turned off and resets on lamp turn-off.\n"
    + "Tap to toggle 100% boost.",
};

const STYLE = `
  :host {
    display: block;
    --ll-bg: #11151d;
    --ll-panel: #181e29;
    --ll-line: rgba(255, 255, 255, 0.08);
    --ll-ink: #eef2f8;
    --ll-mute: #8b95a7;
    --ll-amber: #ffa600;
    --ll-glow: rgb(255, 198, 134);
    font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
    color: var(--ll-ink);
  }
  ha-card {
    background: var(--ll-bg);
    color: var(--ll-ink);
    border: 1px solid var(--ll-line);
    border-radius: 14px;
    padding: 16px;
    box-shadow: none;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 14px;
  }
  .title-wrap { min-width: 0; }
  .title-row { display: flex; align-items: center; gap: 8px; }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--ll-glow);
    box-shadow: 0 0 10px var(--ll-glow);
    flex-shrink: 0;
  }
  .dot.off { background: #64748b; box-shadow: none; }
  .title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sub {
    margin: 2px 0 0 18px;
    font-size: 12px;
    color: var(--ll-mute);
  }
  .sub.boost { color: #ffd080; }
  .head-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }
  .pill {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 11px;
    font-weight: 600;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(255, 255, 255, 0.06);
    color: var(--ll-ink);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .pill.boost {
    border-color: rgba(255, 166, 0, 0.45);
    background: rgba(255, 166, 0, 0.15);
    color: #ffd080;
  }
  .pill.off {
    color: var(--ll-mute);
  }
  .sw {
    position: relative;
    width: 42px;
    height: 22px;
    border-radius: 999px;
    border: 1px solid var(--ll-line);
    background: #232b3a;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.15s ease, border-color 0.15s ease;
  }
  .sw::after {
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
  .sw.on {
    background: var(--ll-glow);
    border-color: var(--ll-glow);
  }
  .sw.on::after {
    transform: translateX(18px);
    background: #11151d;
  }
  .boost-sw.on {
    background: var(--ll-amber);
    border-color: var(--ll-amber);
  }

  .presets {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 6px;
    margin-bottom: 12px;
  }
  .preset-btn {
    background: var(--ll-panel);
    color: var(--ll-ink);
    border: 1px solid var(--ll-line);
    border-radius: 9px;
    padding: 7px 4px;
    cursor: pointer;
    text-align: center;
    font-family: inherit;
    transition: background 0.15s ease, border-color 0.15s ease;
  }
  .preset-btn:hover { background: #202838; }
  .preset-btn.active {
    background: rgba(255, 200, 130, 0.16);
    border-color: var(--ll-glow);
  }
  .preset-btn.max-btn { border-color: rgba(255, 166, 0, 0.28); }
  .preset-btn.max-btn.active {
    background: rgba(255, 166, 0, 0.22);
    border-color: var(--ll-amber);
  }
  .p-name {
    display: block;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
  }
  .p-meta {
    display: block;
    margin-top: 2px;
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    color: var(--ll-mute);
    font-variant-numeric: tabular-nums;
  }

  .pad-wrap {
    margin-bottom: 12px;
  }
  .pad {
    position: relative;
    height: 150px;
    border-radius: 10px;
    border: 1px solid var(--ll-line);
    overflow: hidden;
    cursor: crosshair;
    touch-action: none;
    user-select: none;
    background:
      linear-gradient(to top, rgba(10, 12, 16, 0.92) 0%, rgba(10, 12, 16, 0.42) 48%, rgba(10, 12, 16, 0.02) 100%),
      linear-gradient(to right, #ff9d3b 0%, #ffc278 24%, #ffebd2 52%, #e6f0ff 78%, #b3d4ff 100%);
  }
  .pad:focus-visible { outline: 2px solid var(--ll-glow); outline-offset: 2px; }
  .pad-cap {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 40%;
    background: repeating-linear-gradient(
      -45deg,
      rgba(17, 21, 29, 0.56),
      rgba(17, 21, 29, 0.56) 6px,
      rgba(17, 21, 29, 0.72) 6px,
      rgba(17, 21, 29, 0.72) 12px
    );
    border-bottom: 1px dashed rgba(255, 166, 0, 0.78);
    pointer-events: none;
    transition: opacity 0.18s ease;
  }
  .pad-cap.unlocked { opacity: 0; }
  .pad-cap-label {
    position: absolute;
    right: 8px;
    bottom: 4px;
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    font-weight: 600;
    color: #ffd080;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9);
  }
  .pad-lbl {
    position: absolute;
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    color: rgba(238, 242, 248, 0.78);
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9);
    pointer-events: none;
  }
  .pad-lbl.lo { left: 8px; bottom: 5px; }
  .pad-lbl.hi { right: 8px; bottom: 5px; }
  .pad-lbl.top { left: 8px; top: 5px; }
  .pad-puck {
    position: absolute;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 2px solid #ffffff;
    background: var(--ll-glow);
    box-shadow: 0 0 10px rgba(0, 0, 0, 0.75), 0 0 12px var(--ll-glow);
    transform: translate(-50%, 50%);
    pointer-events: none;
  }
  .pad-puck.off { opacity: 0.45; }

  .swatches {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
    margin-bottom: 12px;
  }
  .swatch-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    background: var(--ll-panel);
    color: var(--ll-ink);
    border: 1px solid var(--ll-line);
    border-radius: 8px;
    padding: 7px 6px;
    cursor: pointer;
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 11px;
    font-weight: 500;
  }
  .swatch-btn:hover { background: #202838; }
  .swatch-btn.active { border-color: var(--ll-glow); background: rgba(255, 255, 255, 0.08); }
  .swatch-dot {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .sliders {
    display: flex;
    flex-direction: column;
    gap: 10px;
    background: var(--ll-panel);
    border: 1px solid var(--ll-line);
    border-radius: 10px;
    padding: 10px 12px;
    margin-bottom: 10px;
  }
  .sl-row { display: flex; flex-direction: column; gap: 5px; }
  .sl-head {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--ll-mute);
  }
  .sl-val {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    color: var(--ll-ink);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  input.sl {
    width: 100%;
    height: 22px;
    margin: 0;
    cursor: pointer;
    accent-color: var(--ll-glow);
  }

  .boost-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: var(--ll-panel);
    border: 1px solid var(--ll-line);
    border-radius: 10px;
    padding: 10px 12px;
  }
  .boost-title {
    font-size: 13px;
    font-weight: 600;
  }
  .boost-sub {
    font-size: 11px;
    color: var(--ll-mute);
    margin-top: 2px;
  }

  @media (max-width: 500px) {
    .presets { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .head { flex-wrap: wrap; }
  }
`;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function kelvinToRgb(kelvin) {
  const k = clamp(kelvin, KELVIN_STOPS[0][0], KELVIN_STOPS[KELVIN_STOPS.length - 1][0]);
  for (let i = 0; i < KELVIN_STOPS.length - 1; i++) {
    const [k0, c0] = KELVIN_STOPS[i];
    const [k1, c1] = KELVIN_STOPS[i + 1];
    if (k <= k1) {
      const t = (k - k0) / (k1 - k0);
      return [0, 1, 2].map((j) => Math.round(c0[j] + (c1[j] - c0[j]) * t));
    }
  }
  return KELVIN_STOPS[KELVIN_STOPS.length - 1][1];
}

function presetMatches(pct, kelvin, p) {
  const tolPct = p.id === "Night" ? pct <= 3 : Math.abs(pct - p.pct) <= 3;
  return tolPct && Math.abs(kelvin - p.kelvin) <= 150;
}

class LivingLightConsoleCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tipCtl = cardTip(this, this.shadowRoot);
    this._built = false;
    this._dragPreview = null;
    this._sliderPreview = null;
    this._draggingPad = false;
    this._deferredRender = false;
    this._lastHassKey = null;
    this._onVisibility = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (this._deferredRender && this._config && this._hass) {
        this._deferredRender = false;
        const key = this._hassKey();
        if (!this._built || key !== this._lastHassKey) {
          this._lastHassKey = key;
          this._render();
        }
      }
    };
  }

  _hassKey() {
    const cfg = this._config;
    if (!cfg || !this._hass) return "";
    const ids = [cfg.entity, cfg.boost_entity, cfg.preset_entity];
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
    this._lastRefs = ids.map((id) => {
      const st = this._state(id);
      return st
        ? { ref: st, state: st.state, upd: st.last_updated, attr: st.attributes }
        : { ref: null, state: null, upd: null, attr: null };
    });
    return JSON.stringify(ids.map((id) => {
      const st = this._state(id);
      return st ? [st.state, st.attributes] : null;
    }));
  }

  setConfig(config) {
    const cfg = config || {};
    const cap = Number(cfg.cap_pct);
    this._config = {
      entity: cfg.entity || "light.living_room_ceiling_light",
      boost_entity: cfg.boost_entity || "input_boolean.living_room_light_boost",
      preset_entity: cfg.preset_entity || "input_select.living_room_light_preset",
      preset_script: cfg.preset_script || "living_room_light_apply_preset",
      cap_pct: Number.isFinite(cap) && cap > 0 && cap <= 100 ? Math.round(cap) : DEFAULT_CAP,
      name: cfg.name || "Living room ceiling",
    };
    this._lastHassKey = null;
    if (this._built) {
      this._built = false;
      this.shadowRoot.innerHTML = "";
    }
    if (this._hass) this._render();
  }

  getCardSize() {
    return 5;
  }

  set hass(hass) {
    this._hass = hass;
    if (typeof document !== "undefined" && document.hidden) {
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
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("visibilitychange", this._onVisibility);
    }
  }

  disconnectedCallback() {
    this._draggingPad = false;
    this._dragPreview = null;
    this._sliderPreview = null;
    if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", this._onVisibility);
    }
    if (this._tipCtl) this._tipCtl.disconnect();
  }

  _state(entityId) {
    return this._hass && this._hass.states ? this._hass.states[entityId] : undefined;
  }

  _call(domain, service, data) {
    if (this._hass && this._hass.callService) {
      this._hass.callService(domain, service, data);
    }
  }

  _lightInfo() {
    const cfg = this._config;
    const st = this._state(cfg.entity);
    const boostSt = this._state(cfg.boost_entity);
    const boostOn = Boolean(boostSt && boostSt.state === "on");
    const maxPct = boostOn ? 100 : cfg.cap_pct;
    const unavailable = !st || st.state === "unavailable";
    const on = Boolean(st && st.state === "on");
    const attr = (st && st.attributes) || {};
    const rawPct = typeof attr.brightness === "number"
      ? clamp(Math.round((attr.brightness / 255) * 100), 1, 100)
      : (on ? Math.min(60, maxPct) : 0);
    const rawK = typeof attr.color_temp_kelvin === "number" && isFinite(attr.color_temp_kelvin)
      ? clamp(Math.round(attr.color_temp_kelvin), MIN_K, MAX_K)
      : (typeof attr.color_temp === "number" && attr.color_temp > 0
        ? clamp(Math.round(1e6 / attr.color_temp), MIN_K, MAX_K) : DEFAULT_K);
    return { cfg, st, boostOn, maxPct, unavailable, on, rawPct, rawK };
  }

  _padCoords(ev) {
    const pad = this._els.pad;
    const info = this._lightInfo();
    const rect = pad.getBoundingClientRect ? pad.getBoundingClientRect() : null;
    const w = rect && rect.width > 0 ? rect.width : (pad.clientWidth || 300);
    const h = rect && rect.height > 0 ? rect.height : (pad.clientHeight || 150);
    const x = rect && rect.width > 0 ? ev.clientX - rect.left : (ev.offsetX != null ? ev.offsetX : ev.clientX || 0);
    const y = rect && rect.height > 0 ? ev.clientY - rect.top : (ev.offsetY != null ? ev.offsetY : ev.clientY || 0);
    const nx = clamp(x / w, 0, 1);
    const ny = clamp(1 - y / h, 0, 1);
    const kelvin = clamp(Math.round((MIN_K + nx * (MAX_K - MIN_K)) / 50) * 50, MIN_K, MAX_K);
    const pct = clamp(Math.round(1 + ny * 99), 1, info.maxPct);
    return { pct, kelvin };
  }

  _build() {
    const cfg = this._config;
    const root = this.shadowRoot;
    root.innerHTML = `<style>${STYLE}</style>`;

    const card = document.createElement("ha-card");
    const presetHtml = PRESETS.map((p) => {
      const cls = "preset-btn" + (p.boost ? " max-btn" : "");
      return `<button type="button" class="${cls}" data-preset="${p.id}">`
        + `<span class="p-name">${p.label}</span>`
        + `<span class="p-meta">${p.pct}% · ${p.kelvin}K</span></button>`;
    }).join("");

    const swatchHtml = SWATCHES.map((k) => {
      const [r, g, b] = kelvinToRgb(k);
      return `<button type="button" class="swatch-btn" data-kelvin="${k}">`
        + `<span class="swatch-dot" style="background:rgb(${r},${g},${b})"></span>`
        + `<span>${k} K</span></button>`;
    }).join("");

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
          <button type="button" class="sw power-sw" role="switch" aria-checked="false"></button>
        </div>
      </div>

      <div class="presets">${presetHtml}</div>

      <div class="pad-wrap">
        <div class="pad" tabindex="0" role="slider" aria-label="Color temperature and brightness palette">
          <div class="pad-cap"><span class="pad-cap-label"></span></div>
          <span class="pad-lbl top"></span>
          <span class="pad-lbl lo">2000 K</span>
          <span class="pad-lbl hi">6500 K</span>
          <div class="pad-puck"></div>
        </div>
      </div>

      <div class="swatches">${swatchHtml}</div>

      <div class="sliders">
        <div class="sl-row">
          <div class="sl-head">
            <span>Brightness</span>
            <span class="sl-val val-pct">--</span>
          </div>
          <input type="range" class="sl sl-pct" min="1" max="60" step="1" aria-label="Brightness percent" />
        </div>
        <div class="sl-row">
          <div class="sl-head">
            <span>Colour temperature</span>
            <span class="sl-val val-k">--</span>
          </div>
          <input type="range" class="sl sl-k" min="${MIN_K}" max="${MAX_K}" step="50" aria-label="Colour temperature Kelvin" />
        </div>
      </div>

      <div class="boost-row">
        <div>
          <div class="boost-title">Unlock 100% thermal boost</div>
          <div class="boost-sub"></div>
        </div>
        <button type="button" class="sw boost-sw" role="switch" aria-checked="false" aria-label="Unlock 100% thermal boost"></button>
      </div>
    `;
    root.appendChild(card);

    this._els = {
      dot: card.querySelector(".dot"),
      title: card.querySelector(".title"),
      sub: card.querySelector(".sub"),
      pill: card.querySelector(".pill"),
      powerSw: card.querySelector(".power-sw"),
      presetBtns: Array.from(card.querySelectorAll(".preset-btn")),
      pad: card.querySelector(".pad"),
      padCap: card.querySelector(".pad-cap"),
      padCapLbl: card.querySelector(".pad-cap-label"),
      padTopLbl: card.querySelector(".pad-lbl.top"),
      padPuck: card.querySelector(".pad-puck"),
      swatchBtns: Array.from(card.querySelectorAll(".swatch-btn")),
      valPct: card.querySelector(".val-pct"),
      valK: card.querySelector(".val-k"),
      slPct: card.querySelector(".sl-pct"),
      slK: card.querySelector(".sl-k"),
      boostSub: card.querySelector(".boost-sub"),
      boostSw: card.querySelector(".boost-sw"),
    };

    this._els.title.textContent = cfg.name;
    this._els.powerSw.setAttribute("aria-label", cfg.name + " power");

    this._els.powerSw.addEventListener("click", () => {
      const info = this._lightInfo();
      this._call("light", info.on ? "turn_off" : "turn_on", { entity_id: info.cfg.entity });
    });

    for (const btn of this._els.presetBtns) {
      btn.addEventListener("click", () => {
        this._call("script", this._config.preset_script, { preset: btn.dataset.preset });
      });
    }

    for (const btn of this._els.swatchBtns) {
      btn.addEventListener("click", () => {
        const info = this._lightInfo();
        const kelvin = Number(btn.dataset.kelvin);
        const data = { entity_id: info.cfg.entity, color_temp_kelvin: kelvin };
        if (!info.on) data.brightness_pct = Math.min(info.cfg.cap_pct, info.maxPct);
        this._call("light", "turn_on", data);
      });
    }

    const pad = this._els.pad;
    pad.addEventListener("pointerdown", (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      if (typeof pad.setPointerCapture === "function" && ev.pointerId != null) {
        try { pad.setPointerCapture(ev.pointerId); } catch (_) { /* ignore synthetic events */ }
      }
      this._draggingPad = true;
      this._dragPreview = this._padCoords(ev);
      this._patch();
    });
    pad.addEventListener("pointermove", (ev) => {
      if (!this._draggingPad) return;
      this._dragPreview = this._padCoords(ev);
      this._patch();
    });
    const finishPad = (ev, commit) => {
      if (!this._draggingPad) return;
      const pt = commit ? this._padCoords(ev) : null;
      this._draggingPad = false;
      this._dragPreview = null;
      if (commit && pt) {
        this._call("light", "turn_on", {
          entity_id: this._config.entity,
          brightness_pct: pt.pct,
          color_temp_kelvin: pt.kelvin,
        });
      }
      this._patch();
    };
    pad.addEventListener("pointerup", (ev) => finishPad(ev, true));
    pad.addEventListener("pointercancel", (ev) => finishPad(ev, false));
    pad.addEventListener("keydown", (ev) => {
      const info = this._lightInfo();
      let pct = info.rawPct || Math.min(30, info.maxPct);
      let kelvin = info.rawK;
      if (ev.key === "ArrowLeft") kelvin = clamp(kelvin - 100, MIN_K, MAX_K);
      else if (ev.key === "ArrowRight") kelvin = clamp(kelvin + 100, MIN_K, MAX_K);
      else if (ev.key === "ArrowUp") pct = clamp(pct + 5, 1, info.maxPct);
      else if (ev.key === "ArrowDown") pct = clamp(pct - 5, 1, info.maxPct);
      else return;
      ev.preventDefault();
      this._call("light", "turn_on", {
        entity_id: info.cfg.entity,
        brightness_pct: pct,
        color_temp_kelvin: kelvin,
      });
    });

    this._els.slPct.addEventListener("input", () => {
      const info = this._lightInfo();
      const pct = clamp(Number(this._els.slPct.value), 1, info.maxPct);
      this._sliderPreview = { pct };
      this._patch();
    });
    this._els.slPct.addEventListener("change", () => {
      const info = this._lightInfo();
      const pct = clamp(Number(this._els.slPct.value), 1, info.maxPct);
      this._sliderPreview = null;
      this._call("light", "turn_on", { entity_id: info.cfg.entity, brightness_pct: pct });
    });

    this._els.slK.addEventListener("input", () => {
      const kelvin = clamp(Number(this._els.slK.value), MIN_K, MAX_K);
      this._sliderPreview = { kelvin };
      this._patch();
    });
    this._els.slK.addEventListener("change", () => {
      const info = this._lightInfo();
      const kelvin = clamp(Number(this._els.slK.value), MIN_K, MAX_K);
      this._sliderPreview = null;
      const data = { entity_id: info.cfg.entity, color_temp_kelvin: kelvin };
      if (!info.on) data.brightness_pct = Math.min(info.cfg.cap_pct, info.maxPct);
      this._call("light", "turn_on", data);
    });

    this._els.boostSw.addEventListener("click", () => {
      const info = this._lightInfo();
      this._call("input_boolean", info.boostOn ? "turn_off" : "turn_on", { entity_id: info.cfg.boost_entity });
    });

    this._built = true;
  }

  _patch() {
    const info = this._lightInfo();
    const els = this._els;
    const preview = this._dragPreview || this._sliderPreview;
    const pct = preview && preview.pct != null ? preview.pct : (info.on ? info.rawPct : 0);
    const kelvin = preview && preview.kelvin != null ? preview.kelvin : info.rawK;
    const isLit = Boolean(info.on || this._dragPreview);
    const [r, g, b] = kelvinToRgb(kelvin);
    this.style.setProperty("--ll-glow", `rgb(${r}, ${g}, ${b})`);

    els.dot.classList.toggle("off", !isLit);
    els.sub.className = "sub" + (info.boostOn ? " boost" : "");
    els.sub.textContent = info.boostOn
      ? "COB CCT · Boost 100% unlocked"
      : `COB CCT · Soft thermal cap ${info.cfg.cap_pct}%`;

    const pillState = info.unavailable ? "Unavailable"
      : isLit ? `${pct}% · ${kelvin} K` : "Off";
    els.pill.textContent = pillState;
    els.pill.className = "pill" + (info.boostOn && isLit ? " boost" : !isLit ? " off" : "");
    els.pill.dataset.tip = `Ceiling lamp — ${pillState}\n${HELP.pill}`;

    els.powerSw.classList.toggle("on", info.on);
    els.powerSw.setAttribute("aria-checked", info.on ? "true" : "false");
    els.powerSw.dataset.tip = `Lamp power — ${info.unavailable ? "Unavailable" : info.on ? "On" : "Off"}\n${HELP.power}`;

    const selPreset = this._state(info.cfg.preset_entity);
    const presetName = selPreset ? selPreset.state : "";
    for (const btn of els.presetBtns) {
      const pid = btn.dataset.preset;
      const spec = PRESETS.find((p) => p.id === pid);
      const isAct = isLit && (preview ? presetMatches(pct, kelvin, spec) : (presetName === pid || presetMatches(pct, kelvin, spec)));
      btn.classList.toggle("active", Boolean(isAct));
      btn.dataset.tip = `${spec.label} preset — ${spec.pct}% · ${spec.kelvin} K\n${HELP["preset_" + pid.toLowerCase()]}`;
    }

    // 2D Palette Pad
    els.padCap.style.height = `${Math.max(0, 100 - info.maxPct)}%`;
    els.padCap.classList.toggle("unlocked", info.boostOn || info.maxPct >= 100);
    els.padCapLbl.textContent = info.boostOn ? "" : `${info.cfg.cap_pct}% cap`;
    els.padTopLbl.textContent = `${info.maxPct}%`;
    const leftPct = ((kelvin - MIN_K) / (MAX_K - MIN_K)) * 100;
    const bottomPct = clamp(isLit ? pct : 1, 1, 100);
    els.padPuck.style.left = `${leftPct.toFixed(1)}%`;
    els.padPuck.style.bottom = `${bottomPct.toFixed(1)}%`;
    els.padPuck.classList.toggle("off", !isLit);
    els.pad.setAttribute("aria-valuenow", String(isLit ? pct : 0));
    els.pad.setAttribute("aria-valuetext", `${isLit ? pct + "%" : "Off"} · ${kelvin} K`);
    els.pad.dataset.tip = `2D CCT palette — ${isLit ? pct + "% · " + kelvin + " K" : "Off"}\n${HELP.pad}`;

    for (const btn of els.swatchBtns) {
      const sk = Number(btn.dataset.kelvin);
      btn.classList.toggle("active", isLit && Math.abs(kelvin - sk) <= 150);
      btn.dataset.tip = `Warmth swatch — ${sk} K\n${HELP.swatch}`;
    }

    const sliderPct = isLit ? Math.min(Math.max(1, pct), info.maxPct) : Math.min(30, info.maxPct);
    els.slPct.max = String(info.maxPct);
    if (!this._sliderPreview || this._sliderPreview.pct == null) {
      els.slPct.value = String(sliderPct);
    }
    els.valPct.textContent = isLit ? `${pct}% / ${info.maxPct}%` : `Off (max ${info.maxPct}%)`;
    els.slPct.dataset.tip = `Brightness — ${isLit ? pct + "% / " + info.maxPct + "%" : "Off (max " + info.maxPct + "%)"}\n${HELP.bright_slider}`;

    if (!this._sliderPreview || this._sliderPreview.kelvin == null) {
      els.slK.value = String(Math.round(kelvin / 50) * 50);
    }
    els.valK.textContent = `${kelvin} K`;
    els.slK.dataset.tip = `Colour temperature — ${kelvin} K\n${HELP.kelvin_slider}`;

    els.boostSub.textContent = info.boostOn
      ? "100% unlocked · Resets to Off when lamp turns off"
      : `${info.cfg.cap_pct}% thermal cap (<= 42 C) · Auto-resets on OFF`;
    els.boostSw.classList.toggle("on", info.boostOn);
    els.boostSw.setAttribute("aria-checked", info.boostOn ? "true" : "false");
    els.boostSw.dataset.tip = `100% thermal boost — ${info.boostOn ? "Unlocked" : "Capped at " + info.cfg.cap_pct + "%"}\n${HELP.boost}`;
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    this._patch();
  }
}

if (!customElements.get(CARD)) {
  customElements.define(CARD, LivingLightConsoleCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD)) {
  window.customCards.push({
    type: CARD,
    name: "Living Light Console",
    description: "CCT palette, presets, and 100% thermal boost unlock for the living room ceiling lamp.",
  });
}
console.info(`%c ${CARD} %c ${VERSION} `, "background:#ffc686;color:#000", "");
