/**
 * card-weather.js -- independent weather toolbar & atmospheric backdrop for Floor Plan.
 *
 *     import { CARD_WEATHER_CSS, WEATHER_HELP, createWeatherComponent } from "./card-weather.js?v=1.0.0";
 *
 * Mounts two decoupled pieces without altering `.plane` stacking context (preserving
 * `mix-blend-mode: plus-lighter` on lamp overlays):
 *   1. `.cw-bar` inside Layer 1 `.cl-toolbar.top-bar` -- normal-flow flex pill + optional
 *      hourly forecast strip so weather controls never overlap quick-links, status chip,
 *      or the apartment plan on desktop or mobile.
 *   2. `.cw-scene-back` (before `.plane`) and `.cw-scene-front` (after `.plane`) inside
 *      `.stage` -- restrained, purposeful weather ambience around the cutaway flat.
 *
 * Not a Lovelace resource: cards import it relative to /local/. The `?v=` in each
 * import is this file's VERSION; changing this file means bumping VERSION and every
 * card that imports it (MANIFEST.md §6).
 */

export const VERSION = "1.0.0";

const SVG_NS = "http://www.w3.org/2000/svg";
const FORECAST_TTL_MS = 15 * 60 * 1000;
const FORECAST_OFFSETS_H = [1, 4, 7];

export const WEATHER_HELP =
  "Outside weather from Met.no; rain, storm, snow, fog and wind animate behind the plan.\n"
  + "E.g. Rainy · 3.5 °C · 86 %: rain falls behind the flat while clear days stay clean.\n"
  + "Tap: opens the weather forecast dialog.";

const CONDITIONS = {
  sunny: { visual: "clear", label: "Sunny", icon: "mdi:weather-sunny" },
  "clear-night": { visual: "clear-night", label: "Clear", icon: "mdi:weather-night" },
  partlycloudy: { visual: "partlycloudy", label: "Partly cloudy", icon: "mdi:weather-partly-cloudy" },
  cloudy: { visual: "cloudy", label: "Cloudy", icon: "mdi:weather-cloudy" },
  rainy: { visual: "rain", label: "Rainy", icon: "mdi:weather-rainy" },
  pouring: { visual: "pouring", label: "Pouring", icon: "mdi:weather-pouring" },
  lightning: { visual: "storm-dry", label: "Lightning", icon: "mdi:weather-lightning" },
  "lightning-rainy": { visual: "storm", label: "Thunderstorm", icon: "mdi:weather-lightning-rainy" },
  snowy: { visual: "snow", label: "Snowy", icon: "mdi:weather-snowy" },
  "snowy-rainy": { visual: "sleet", label: "Sleet", icon: "mdi:weather-snowy-rainy" },
  hail: { visual: "hail", label: "Hail", icon: "mdi:weather-hail" },
  fog: { visual: "fog", label: "Fog", icon: "mdi:weather-fog" },
  windy: { visual: "wind", label: "Windy", icon: "mdi:weather-windy" },
  "windy-variant": { visual: "wind-cloudy", label: "Windy", icon: "mdi:weather-windy-variant" },
  exceptional: { visual: "exceptional", label: "Exceptional", icon: "mdi:alert-circle-outline" },
};

const UNAVAILABLE_META = {
  key: "unavailable",
  visual: "none",
  label: "Unavailable",
  icon: "mdi:weather-cloudy-alert",
};

function fmtTemp(val, unit, rounded) {
  if (val == null || val === "" || isNaN(Number(val))) return "";
  const n = Number(val);
  const u = unit || "°C";
  if (rounded) return Math.round(n) + (u === "°C" || u === "°F" ? "°" : " " + u);
  const num = Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
  return num + " " + u;
}

function spacePct(text) {
  return String(text || "").replace(/(\d)%/g, "$1 %");
}

function truncateLine(text, max) {
  if (text.length <= max) return text;
  return text.slice(0, max - 1).trimEnd() + "…";
}

/** Pure mapper from HA weather state + attributes + daylight (0..1) to UI metadata. */
export function weatherMeta(state, attrs, day) {
  const a = attrs || {};
  const raw = typeof state === "string" ? state.toLowerCase() : "";
  const isDay = day == null ? true : day >= 0.25;
  const known = CONDITIONS[raw];
  let key = "unavailable";
  let visual = "none";
  let label = UNAVAILABLE_META.label;
  let icon = UNAVAILABLE_META.icon;

  if (known) {
    key = raw;
    visual = known.visual;
    label = known.label;
    icon = known.icon;
    if (raw === "sunny" && !isDay) {
      visual = "clear-night";
    } else if (raw === "partlycloudy" && !isDay) {
      icon = "mdi:weather-night-partly-cloudy";
    }
  }

  const temp = known ? fmtTemp(a.temperature, a.temperature_unit, false) : "";
  const humNum = a.humidity != null && a.humidity !== "" && !isNaN(Number(a.humidity))
    ? Math.round(Number(a.humidity)) : null;
  const humidity = known && humNum != null ? humNum + "%" : "";
  const windNum = a.wind_speed != null && a.wind_speed !== "" && !isNaN(Number(a.wind_speed))
    ? Math.round(Number(a.wind_speed)) : null;
  const windUnit = a.wind_speed_unit || "km/h";
  const wind = known && windNum != null ? windNum + " " + windUnit : "";
  const metaParts = [wind, humidity].filter(Boolean);
  const metaText = metaParts.join(" · ");

  const summaryParts = [label, temp, metaText ? spacePct(metaText) : ""].filter(Boolean);
  const line1 = truncateLine("Weather — " + summaryParts.join(" · "), 90);
  const aria = ["Weather", label, temp, metaText].filter(Boolean).join(", ");

  return {
    key,
    visual,
    label,
    icon,
    temp,
    humidity,
    wind,
    metaText,
    aria,
    tip: line1 + "\n" + WEATHER_HELP,
  };
}

/** Deterministic rain streaks: [leftPct, variantClass, durationS, delayS]. */
const BACK_DROPS = [
  [3, "", 0.86, -0.12], [7, "thin", 1.05, -0.55], [11, "long", 0.78, -0.31],
  [16, "", 0.92, -0.68], [21, "thin", 1.08, -0.18], [26, "", 0.84, -0.47],
  [31, "long", 0.75, -0.82], [36, "thin", 1.02, -0.05], [41, "", 0.88, -0.39],
  [46, "thin", 1.06, -0.62], [51, "", 0.82, -0.21], [56, "long", 0.76, -0.74],
  [61, "", 0.94, -0.14], [66, "thin", 1.04, -0.52], [71, "long", 0.79, -0.28],
  [76, "", 0.89, -0.66], [81, "thin", 1.0, -0.09], [85, "long", 0.74, -0.43],
  [89, "", 0.9, -0.59], [93, "thin", 1.06, -0.24], [97, "long", 0.8, -0.77],
  [14, "", 0.95, -0.79], [28, "thin", 0.97, -0.33], [69, "", 0.83, -0.46],
  [74, "", 0.85, -0.88], [84, "", 0.81, -0.16], [88, "thin", 0.96, -0.71],
  [96, "", 0.77, -0.36],
  // Extra density for pouring / thunderstorm.
  [9, "storm-only", 0.56, -0.2], [19, "long storm-only", 0.54, -0.35],
  [34, "storm-only", 0.58, -0.12], [49, "long storm-only", 0.55, -0.44],
  [63, "storm-only", 0.57, -0.08], [73, "long storm-only", 0.53, -0.27],
  [79, "storm-only", 0.56, -0.51], [86, "long storm-only", 0.54, -0.19],
  [91, "storm-only", 0.57, -0.33], [95, "long storm-only", 0.55, -0.05],
  [101, "storm-only", 0.56, -0.29], [105, "long storm-only", 0.54, -0.41],
];

const FRONT_DROPS = [
  [2, "edge", 0.74, -0.2], [5, "edge thin", 0.86, -0.6],
  [8, "edge storm-only", 0.56, -0.15], [91, "edge", 0.7, -0.35],
  [95, "edge thin", 0.82, -0.08], [98, "edge", 0.76, -0.49],
];

/** Deterministic snow flakes: [leftPct, sizePx, durationS, delayS]. */
const BACK_FLAKES = [
  [4, 5, 6.8, -1.2], [11, 7, 8.4, -3.8], [18, 4, 7.1, -0.5], [27, 6, 9.0, -5.1],
  [36, 5, 6.5, -2.4], [45, 7, 9.4, -6.2], [54, 4, 7.3, -1.9], [63, 6, 8.1, -4.3],
  [71, 5, 6.9, -0.9], [77, 7, 8.8, -3.2], [83, 4, 7.5, -2.7], [89, 6, 8.2, -5.4],
  [93, 5, 7.8, -2.1], [96, 5, 7.0, -6.5], [14, 4, 8.0, -4.7], [68, 5, 7.6, -1.6],
];

const FRONT_FLAKES = [
  [3, 5, 6.6, -0.8], [7, 4, 7.4, -5.2], [91, 6, 7.8, -2.9], [96, 4, 7.0, -4.1],
];

/** Deterministic outer-margin wind ribbons: [topPct, leftPct, widthPx, durationS, delayS]. */
const WIND_GUSTS = [
  [5, 0, 220, 2.5, -0.4], [13, 0, 180, 2.1, -1.3], [22, 60, 190, 1.9, -0.2],
  [78, 38, 220, 2.3, -1.1], [86, 0, 260, 2.7, -0.9], [93, 0, 210, 2.2, -1.8],
];

function makeEl(tag, cls, parent) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (parent) parent.appendChild(el);
  return el;
}

function makeSvg(cls, viewBox, paths, parent) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", cls);
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("fill", "none");
  svg.setAttribute("aria-hidden", "true");
  for (const [d, stroke, width] of paths) {
    const p = document.createElementNS(SVG_NS, "path");
    p.setAttribute("d", d);
    p.setAttribute("stroke", stroke);
    p.setAttribute("stroke-width", String(width));
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    svg.appendChild(p);
  }
  parent.appendChild(svg);
  return svg;
}

function pickForecastSlots(list) {
  if (!Array.isArray(list) || !list.length) return [];
  const now = Date.now();
  const parsed = list
    .map((item) => {
      if (!item || !item.datetime) return null;
      const ms = Date.parse(item.datetime);
      if (isNaN(ms)) return null;
      return { item, ms };
    })
    .filter(Boolean)
    .sort((a, b) => a.ms - b.ms);
  const future = parsed.filter((p) => p.ms >= now - 15 * 60 * 1000);
  const pool = future.length >= 3 ? future : parsed;
  if (!pool.length) return [];

  const chosen = [];
  const used = new Set();
  for (const offH of FORECAST_OFFSETS_H) {
    const target = (future.length ? now : pool[0].ms) + offH * 3600 * 1000;
    let best = -1;
    let bestDiff = Infinity;
    for (let i = 0; i < pool.length; i++) {
      if (used.has(i)) continue;
      const diff = Math.abs(pool[i].ms - target);
      if (diff < bestDiff) { bestDiff = diff; best = i; }
    }
    if (best >= 0) {
      used.add(best);
      chosen.push(pool[best]);
    }
  }
  return chosen.sort((a, b) => a.ms - b.ms).map(({ item, ms }) => {
    const dt = new Date(ms);
    const hh = String(dt.getHours()).padStart(2, "0") + ":00";
    const meta = weatherMeta(item.condition, {}, 1);
    const temp = fmtTemp(item.temperature, item.temperature_unit, true);
    return { time: hh, icon: meta.icon, temp: temp || "—" };
  });
}

/**
 * Independent weather bar + atmospheric backdrop component.
 * Returns `{ bar, pill, forecast, back, front, update(hass, day), destroy() }`.
 */
export function createWeatherComponent({ entity, toolbar, stage, plane, onOpen }) {
  const open = () => { if (typeof onOpen === "function") onOpen(); };

  // Layer 1: normal-flow weather bar inside .cl-toolbar.top-bar.
  const bar = makeEl("div", "cw-bar", toolbar);
  bar.dataset.weather = "none";

  const pill = makeEl("button", "cw-pill", bar);
  pill.type = "button";
  const iconEl = makeEl("ha-icon", "cw-icon", pill);
  iconEl.setAttribute("icon", UNAVAILABLE_META.icon);
  const tempEl = makeEl("span", "cw-temp", pill);
  const condEl = makeEl("span", "cw-cond", pill);
  const metaEl = makeEl("span", "cw-meta", pill);
  pill.addEventListener("click", open);

  const forecastEl = makeEl("div", "cw-forecast", bar);
  forecastEl.hidden = true;
  forecastEl.tabIndex = 0;
  forecastEl.setAttribute("role", "button");
  forecastEl.setAttribute("aria-label", "Hourly weather forecast");
  forecastEl.addEventListener("click", open);
  forecastEl.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      open();
    }
  });

  // Layer 2 (back): atmospheric sky, stars, clouds, lightning, rain, snow, wind.
  const back = makeEl("div", "cw-scene-back");
  back.dataset.weather = "none";
  back.setAttribute("aria-hidden", "true");
  makeEl("div", "cw-sky", back);
  makeEl("div", "cw-stars", back);

  const clouds = makeEl("div", "cw-clouds", back);
  for (const cls of ["c1", "c2", "c3", "c4"]) makeEl("div", "cw-cloud " + cls, clouds);

  makeEl("div", "cw-flash", back);
  makeSvg("cw-bolt cw-bolt-main", "0 0 120 220", [
    ["M72 0 L54 58 L76 62 L44 134 L62 138 L30 218", "rgba(235,245,255,0.98)", 3.2],
    ["M54 58 L32 94 L38 112", "rgba(195,225,255,0.85)", 1.6],
    ["M44 134 L72 162 L66 184", "rgba(195,225,255,0.75)", 1.4],
  ], back);
  makeSvg("cw-bolt cw-bolt-sec", "0 0 90 130", [
    ["M52 0 L38 40 L54 44 L28 118", "rgba(220,238,255,0.9)", 2.4],
    ["M38 40 L20 68", "rgba(185,220,255,0.7)", 1.3],
  ], back);

  const rainBack = makeEl("div", "cw-rain-back", back);
  for (const [left, variant, dur, delay] of BACK_DROPS) {
    const drop = makeEl("span", "cw-drop" + (variant ? " " + variant : ""), rainBack);
    drop.style.left = left + "%";
    drop.style.animationDuration = dur + "s";
    drop.style.animationDelay = delay + "s";
  }

  const snowBack = makeEl("div", "cw-snow-back", back);
  for (const [left, size, dur, delay] of BACK_FLAKES) {
    const flake = makeEl("span", "cw-flake", snowBack);
    flake.style.left = left + "%";
    flake.style.width = size + "px";
    flake.style.height = size + "px";
    flake.style.animationDuration = dur + "s";
    flake.style.animationDelay = delay + "s";
  }

  const windLayer = makeEl("div", "cw-wind", back);
  for (const [top, left, width, dur, delay] of WIND_GUSTS) {
    const gust = makeEl("span", "cw-gust", windLayer);
    gust.style.top = top + "%";
    gust.style.left = left + "%";
    gust.style.width = width + "px";
    gust.style.animationDuration = dur + "s";
    gust.style.animationDelay = delay + "s";
  }

  stage.insertBefore(back, plane);

  // Layer 3 (front): sparse edge-only depth droplets/flakes, mist bands, storm rim flash.
  const front = makeEl("div", "cw-scene-front", stage);
  front.dataset.weather = "none";
  front.setAttribute("aria-hidden", "true");
  makeEl("div", "cw-flash-rim", front);

  const rainFront = makeEl("div", "cw-rain-front", front);
  for (const [left, variant, dur, delay] of FRONT_DROPS) {
    const drop = makeEl("span", "cw-drop " + variant, rainFront);
    drop.style.left = left + "%";
    drop.style.animationDuration = dur + "s";
    drop.style.animationDelay = delay + "s";
  }

  const snowFront = makeEl("div", "cw-snow-front", front);
  for (const [left, size, dur, delay] of FRONT_FLAKES) {
    const flake = makeEl("span", "cw-flake", snowFront);
    flake.style.left = left + "%";
    flake.style.width = size + "px";
    flake.style.height = size + "px";
    flake.style.animationDuration = dur + "s";
    flake.style.animationDelay = delay + "s";
  }

  const fogLayer = makeEl("div", "cw-fog", front);
  for (const cls of ["f1", "f2", "f3"]) makeEl("div", "cw-fog-band " + cls, fogLayer);

  let destroyed = false;
  let lastFetchAt = 0;
  let fetching = false;
  let lastTip = "";

  function applyForecast(list) {
    const slots = pickForecastSlots(list);
    if (!slots.length) return;
    forecastEl.innerHTML = "";
    slots.forEach((slot, idx) => {
      if (idx > 0) makeEl("span", "cw-fc-sep", forecastEl);
      const item = makeEl("span", "cw-fc-item", forecastEl);
      makeEl("span", "cw-fc-t", item).textContent = slot.time;
      const ico = makeEl("ha-icon", "cw-fc-icon", item);
      ico.setAttribute("icon", slot.icon);
      makeEl("span", "cw-fc-v", item).textContent = slot.temp;
    });
    forecastEl.hidden = false;
    forecastEl.dataset.tip = lastTip;
    bar.classList.add("has-forecast");
  }

  function maybeFetchForecast(hass, st) {
    if (st && st.attributes && Array.isArray(st.attributes.forecast) && st.attributes.forecast.length) {
      applyForecast(st.attributes.forecast);
      return;
    }
    if (!hass || typeof hass.callWS !== "function" || fetching) return;
    const now = Date.now();
    if (lastFetchAt && now - lastFetchAt < FORECAST_TTL_MS) return;
    fetching = true;
    lastFetchAt = now;
    Promise.resolve()
      .then(() => hass.callWS({
        type: "call_service",
        domain: "weather",
        service: "get_forecasts",
        service_data: { type: "hourly" },
        target: { entity_id: entity },
        return_response: true,
      }))
      .then((res) => {
        if (destroyed) return;
        const entry = res && res.response && res.response[entity];
        const list = entry && Array.isArray(entry.forecast) ? entry.forecast : [];
        if (list.length) applyForecast(list);
      })
      .catch(() => { /* Keep previous forecast or leave hidden when API is unavailable. */ })
      .then(() => { fetching = false; });
  }

  function update(hass, day) {
    if (destroyed) return;
    const st = (hass && hass.states && hass.states[entity]) || null;
    const meta = weatherMeta(st ? st.state : "unavailable", st ? st.attributes : null, day);

    bar.dataset.weather = meta.visual;
    back.dataset.weather = meta.visual;
    front.dataset.weather = meta.visual;

    iconEl.setAttribute("icon", meta.icon);
    tempEl.textContent = meta.temp;
    tempEl.hidden = !meta.temp;
    condEl.textContent = meta.label;
    metaEl.textContent = meta.metaText;
    metaEl.hidden = !meta.metaText;

    pill.setAttribute("aria-label", meta.aria);
    lastTip = meta.tip;
    bar.dataset.tip = meta.tip;
    pill.dataset.tip = meta.tip;
    forecastEl.dataset.tip = meta.tip;

    maybeFetchForecast(hass, st);
  }

  function destroy() {
    destroyed = true;
  }

  return { bar, pill, forecast: forecastEl, back, front, update, destroy };
}

export const CARD_WEATHER_CSS = `
/* --- independent weather toolbar bar (Layer 1, normal flow) -------------- */
.cw-bar {
  margin-left: auto;
  display: inline-flex; align-items: center; gap: 6px;
  min-width: 0; max-width: 100%; flex-wrap: nowrap;
  box-sizing: border-box;
}
.cw-pill {
  appearance: none;
  display: inline-flex; align-items: center; gap: 6px;
  padding: 5px 12px; min-height: 30px; border-radius: 14px;
  cursor: pointer; min-width: 0; max-width: 100%;
  color: var(--fp-on-plan); background: var(--fp-pill);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.38);
  font: 500 12.5px/18px var(--paper-font-body1_-_font-family, sans-serif);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.cw-pill:hover {
  border-color: rgba(255, 255, 255, 0.34);
  background: rgba(30, 36, 48, 0.88);
  transform: translateY(-1px);
}
.cw-pill:focus-visible, .cw-forecast:focus-visible {
  outline: 2px solid var(--fp-on-plan); outline-offset: 2px;
}
.cw-icon { --mdc-icon-size: 16px; flex: none; opacity: 0.92; pointer-events: none; }
.cw-temp { font-weight: 700; color: var(--fp-on-plan); flex: none; }
.cw-temp[hidden], .cw-meta[hidden], .cw-forecast[hidden] { display: none; }
.cw-cond { font-weight: 500; color: var(--fp-on-plan); min-width: 0; }
.cw-meta {
  font-size: 11px; color: var(--fp-text-dim); flex: none;
  font-family: 'IBM Plex Mono', var(--paper-font-body1_-_font-family, sans-serif);
}
.cw-bar[data-weather="storm"] .cw-pill,
.cw-bar[data-weather="storm-dry"] .cw-pill {
  border-color: rgba(145, 178, 255, 0.42);
}
.cw-bar[data-weather="exceptional"] .cw-pill {
  border-color: var(--warning-color, #ffa600);
}
.cw-forecast {
  display: inline-flex; align-items: center; gap: 9px;
  padding: 4px 10px; min-height: 30px; border-radius: 14px;
  cursor: pointer; flex: none; box-sizing: border-box;
  color: var(--fp-on-plan); background: var(--fp-pill);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.36);
  font: 500 11px/13px var(--paper-font-body1_-_font-family, sans-serif);
  font-variant-numeric: tabular-nums;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.cw-forecast:hover {
  border-color: rgba(255, 255, 255, 0.3);
  background: rgba(30, 36, 48, 0.88);
}
.cw-fc-item {
  display: inline-flex; align-items: center; gap: 4px; white-space: nowrap;
}
.cw-fc-t { color: var(--fp-text-dim); font-size: 10.5px; }
.cw-fc-icon { --mdc-icon-size: 14px; opacity: 0.9; pointer-events: none; }
.cw-fc-v { font-weight: 600; color: var(--fp-on-plan); }
.cw-fc-sep { width: 1px; height: 14px; background: rgba(255, 255, 255, 0.14); flex: none; }

/* Mobile: own full-width row inside .top-bar, zero overlap with links or stage. */
.narrow .cw-bar {
  margin-left: 0; flex: 1 1 100%; width: 100%;
  justify-content: space-between; gap: 6px; flex-wrap: nowrap;
}
.narrow .cw-pill {
  padding: 4px 10px; min-height: 28px; font-size: 12px; gap: 5px;
  flex: 0 1 auto; overflow: hidden;
}
.narrow .cw-cond {
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.narrow .cw-meta { display: none; }
.narrow .cw-forecast {
  padding: 4px 8px; min-height: 28px; gap: 7px; flex: none;
}
.narrow .cw-fc-item { gap: 3px; }
.narrow .cw-fc-t { font-size: 10px; }
.narrow .cw-fc-icon { --mdc-icon-size: 13px; }
@media (max-width: 600px) {
  .cw-bar {
    margin-left: 0; flex: 1 1 100%; width: 100%;
    justify-content: space-between; gap: 6px; flex-wrap: nowrap;
  }
  .cw-pill {
    padding: 4px 10px; min-height: 28px; font-size: 12px; gap: 5px;
    flex: 0 1 auto; overflow: hidden;
  }
  .cw-cond { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cw-meta { display: none; }
  .cw-forecast { padding: 4px 8px; min-height: 28px; gap: 7px; flex: none; }
}
@media (max-width: 390px) {
  .narrow .cw-bar.has-forecast .cw-cond { display: none; }
  .narrow .cw-bar.has-forecast .cw-pill { flex: none; }
  .cw-bar.has-forecast .cw-cond { display: none; }
  .cw-bar.has-forecast .cw-pill { flex: none; }
}

/* --- stage weather layers (never isolate .plane) ------------------------- */
.cw-scene-back, .cw-scene-front {
  position: absolute; inset: 0; pointer-events: none; overflow: hidden;
}
.cw-sky {
  position: absolute; inset: 0; opacity: 0;
  transition: opacity 0.65s ease, background 0.65s ease;
}
.cw-stars {
  position: absolute; inset: 0; opacity: 0;
  transition: opacity 0.65s ease;
  background-image:
    radial-gradient(1.1px 1.1px at 14% 7%, rgba(230, 240, 255, 0.65), transparent),
    radial-gradient(1.3px 1.3px at 31% 5%, rgba(220, 235, 255, 0.55), transparent),
    radial-gradient(1px 1px at 60% 4%, rgba(255, 255, 255, 0.6), transparent),
    radial-gradient(1.2px 1.2px at 78% 10%, rgba(210, 230, 255, 0.6), transparent),
    radial-gradient(1.1px 1.1px at 90% 18%, rgba(255, 255, 255, 0.55), transparent),
    radial-gradient(1.2px 1.2px at 94% 36%, rgba(220, 235, 255, 0.45), transparent),
    radial-gradient(1px 1px at 87% 84%, rgba(220, 235, 255, 0.5), transparent),
    radial-gradient(1.1px 1.1px at 11% 92%, rgba(255, 255, 255, 0.5), transparent),
    radial-gradient(1px 1px at 38% 95%, rgba(215, 232, 255, 0.4), transparent);
}
.cw-clouds {
  position: absolute; inset: 0; opacity: 0; overflow: hidden;
  transition: opacity 0.6s ease;
}
.cw-cloud {
  position: absolute; border-radius: 999px; filter: blur(22px);
  animation: cw-drift-cloud ease-in-out infinite;
}
.cw-cloud.c1 { top: -2%; left: 10%; width: 38%; height: 18%; background: rgba(155, 175, 200, 0.22); animation-duration: 34s; }
.cw-cloud.c2 { top: 6%; right: -6%; width: 34%; height: 17%; background: rgba(135, 155, 180, 0.2); animation-duration: 42s; animation-delay: -12s; }
.cw-cloud.c3 { bottom: 2%; left: 48%; width: 42%; height: 18%; background: rgba(115, 135, 160, 0.16); animation-duration: 48s; animation-delay: -22s; }
.cw-cloud.c4 { bottom: 10%; left: -10%; width: 30%; height: 15%; background: rgba(145, 165, 190, 0.16); animation-duration: 38s; animation-delay: -7s; }
@keyframes cw-drift-cloud {
  0%, 100% { transform: translateX(-8%); }
  50% { transform: translateX(8%); }
}

.cw-flash {
  position: absolute; inset: 0; opacity: 0;
  background:
    radial-gradient(ellipse at 86% 12%, rgba(220, 236, 255, 0.9) 0%, rgba(130, 170, 255, 0.34) 30%, transparent 66%),
    radial-gradient(ellipse at 20% 8%, rgba(165, 200, 255, 0.34) 0%, transparent 45%);
}
.cw-flash-rim {
  position: absolute; inset: 0; opacity: 0;
  background: linear-gradient(135deg, rgba(165, 205, 255, 0.2) 0%, transparent 40%, rgba(205, 228, 255, 0.24) 100%);
  mix-blend-mode: screen;
}
.cw-bolt { position: absolute; opacity: 0; overflow: visible; }
.cw-bolt-main {
  top: -1%; right: 4%; width: 15%; height: 36%;
  filter: drop-shadow(0 0 8px rgba(175, 215, 255, 0.95)) drop-shadow(0 0 22px rgba(110, 165, 255, 0.7));
}
.cw-bolt-sec {
  top: -1%; left: 26%; width: 10%; height: 20%;
  filter: drop-shadow(0 0 6px rgba(175, 215, 255, 0.85)) drop-shadow(0 0 16px rgba(100, 155, 255, 0.55));
}
@keyframes cw-thunder-a {
  0%, 24%, 30%, 74%, 79%, 100% { opacity: 0; }
  25% { opacity: 1; }
  26.2% { opacity: 0.15; }
  27.4% { opacity: 0.85; }
  29% { opacity: 0; }
  75% { opacity: 0.45; }
  76.5% { opacity: 0.1; }
  77.5% { opacity: 0; }
}
@keyframes cw-thunder-b {
  0%, 58%, 64%, 100% { opacity: 0; }
  59.5% { opacity: 0.9; }
  61% { opacity: 0.2; }
  62% { opacity: 0.6; }
  63.5% { opacity: 0; }
}
@keyframes cw-thunder-sky {
  0%, 24%, 30%, 58%, 64%, 74%, 79%, 100% { opacity: 0; }
  25% { opacity: 0.82; }
  26.2% { opacity: 0.16; }
  27.4% { opacity: 0.62; }
  59.5% { opacity: 0.5; }
  62% { opacity: 0.3; }
  75% { opacity: 0.36; }
}

/* Crisp individual rain streaks only -- no bands or repeating gradients. */
.cw-rain-back, .cw-rain-front {
  position: absolute; inset: 0; opacity: 0; overflow: hidden;
  transition: opacity 0.45s ease;
}
.cw-drop {
  position: absolute; top: -48px; width: 1.5px; height: 30px; border-radius: 999px;
  background: linear-gradient(to bottom, rgba(160, 210, 255, 0) 0%, rgba(165, 215, 255, 0.45) 55%, rgba(215, 238, 255, 0.85) 100%);
  animation: cw-drop-fall linear infinite;
}
.cw-drop.thin { width: 1px; height: 22px; opacity: 0.72; }
.cw-drop.long { width: 1.5px; height: 42px; }
.cw-drop.edge {
  background: linear-gradient(to bottom, rgba(165, 215, 255, 0) 0%, rgba(185, 226, 255, 0.36) 65%, rgba(225, 242, 255, 0.58) 100%);
}
.cw-drop.storm-only { display: none; }
@keyframes cw-drop-fall {
  0% { transform: translate(0, -10%) rotate(11deg); opacity: 0; }
  10% { opacity: 1; }
  88% { opacity: 0.9; }
  100% { transform: translate(-120px, 780px) rotate(11deg); opacity: 0; }
}
@keyframes cw-drop-fall-steep {
  0% { transform: translate(0, -10%) rotate(18deg); opacity: 0; }
  10% { opacity: 1; }
  88% { opacity: 0.95; }
  100% { transform: translate(-220px, 800px) rotate(18deg); opacity: 0; }
}

.cw-snow-back, .cw-snow-front {
  position: absolute; inset: 0; opacity: 0; overflow: hidden;
  transition: opacity 0.5s ease;
}
.cw-flake {
  position: absolute; top: -16px; border-radius: 50%;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.95) 0%, rgba(215, 235, 255, 0.2) 72%, transparent 100%);
  animation: cw-snow-fall ease-in-out infinite;
}
@keyframes cw-snow-fall {
  0% { transform: translate(0, -10px); opacity: 0; }
  12% { opacity: 0.92; }
  50% { transform: translate(18px, 340px); }
  88% { opacity: 0.8; }
  100% { transform: translate(-14px, 780px); opacity: 0; }
}

.cw-wind {
  position: absolute; inset: 0; opacity: 0; overflow: hidden;
  transition: opacity 0.45s ease;
}
.cw-gust {
  position: absolute; height: 1.5px; border-radius: 2px;
  background: linear-gradient(90deg, transparent, rgba(165, 220, 245, 0.58), rgba(235, 248, 255, 0.32), transparent);
  animation: cw-gust-sweep linear infinite;
}
@keyframes cw-gust-sweep {
  0% { transform: translateX(-130%) rotate(-4deg); opacity: 0; }
  20% { opacity: 0.9; }
  80% { opacity: 0.65; }
  100% { transform: translateX(280%) rotate(-4deg); opacity: 0; }
}

.cw-fog {
  position: absolute; inset: 0; opacity: 0; overflow: hidden;
  transition: opacity 0.55s ease;
}
.cw-fog-band {
  position: absolute; left: -20%; width: 140%; border-radius: 999px; filter: blur(28px);
  animation: cw-fog-drift ease-in-out infinite;
}
.cw-fog-band.f1 {
  bottom: -10%; height: 28%;
  background: linear-gradient(90deg, transparent, rgba(205, 216, 228, 0.32), rgba(195, 210, 224, 0.22), transparent);
  animation-duration: 18s;
}
.cw-fog-band.f2 {
  top: -6%; height: 24%;
  background: linear-gradient(90deg, transparent, rgba(198, 212, 226, 0.24), rgba(188, 204, 220, 0.16), transparent);
  animation-duration: 24s; animation-direction: reverse;
}
.cw-fog-band.f3 {
  bottom: 18%; height: 20%;
  background: linear-gradient(90deg, rgba(208, 218, 230, 0.16), transparent 36%, transparent 64%, rgba(208, 218, 230, 0.16));
  animation-duration: 21s; animation-delay: -6s;
}
@keyframes cw-fog-drift {
  0%, 100% { transform: translateX(-5%); }
  50% { transform: translateX(5%); }
}

/* --- purposeful state mappings ------------------------------------------- */
/* Clear day: virtually clean normal render (no sun orb, no pulsing ring). */
.cw-scene-back[data-weather="clear"] .cw-sky {
  opacity: 1;
  background: radial-gradient(circle at 92% 6%, rgba(255, 226, 170, 0.06), transparent 32%);
}
/* Clear night: subtle pinpoint stars around open dark margins. */
.cw-scene-back[data-weather="clear-night"] .cw-stars { opacity: 0.72; }

/* Partly cloudy / cloudy */
.cw-scene-back[data-weather="partlycloudy"] .cw-sky {
  opacity: 1;
  background: radial-gradient(circle at 75% 10%, rgba(165, 184, 206, 0.09), transparent 48%);
}
.cw-scene-back[data-weather="partlycloudy"] .cw-clouds { opacity: 0.55; }
.cw-scene-back[data-weather="cloudy"] .cw-sky {
  opacity: 1;
  background:
    radial-gradient(circle at 75% 10%, rgba(165, 184, 206, 0.12), transparent 50%),
    linear-gradient(175deg, rgba(23, 29, 38, 0.55) 0%, rgba(17, 21, 28, 0.35) 100%);
}
.cw-scene-back[data-weather="cloudy"] .cw-clouds { opacity: 0.85; }

/* Rain / pouring / hail */
.cw-scene-back[data-weather="rain"] .cw-sky,
.cw-scene-back[data-weather="pouring"] .cw-sky,
.cw-scene-back[data-weather="hail"] .cw-sky {
  opacity: 1;
  background:
    radial-gradient(circle at 82% 8%, rgba(88, 128, 178, 0.18), transparent 52%),
    linear-gradient(175deg, rgba(18, 26, 38, 0.7) 0%, rgba(13, 18, 26, 0.45) 100%);
}
.cw-scene-back[data-weather="rain"] .cw-clouds,
.cw-scene-back[data-weather="pouring"] .cw-clouds,
.cw-scene-back[data-weather="hail"] .cw-clouds { opacity: 0.65; }
.cw-scene-back[data-weather="rain"] .cw-rain-back,
.cw-scene-back[data-weather="pouring"] .cw-rain-back,
.cw-scene-back[data-weather="hail"] .cw-rain-back { opacity: 1; }
.cw-scene-front[data-weather="rain"] .cw-rain-front,
.cw-scene-front[data-weather="pouring"] .cw-rain-front,
.cw-scene-front[data-weather="hail"] .cw-rain-front { opacity: 0.85; }
.cw-scene-back[data-weather="pouring"] .cw-drop.storm-only,
.cw-scene-front[data-weather="pouring"] .cw-drop.storm-only,
.cw-scene-back[data-weather="hail"] .cw-drop.storm-only,
.cw-scene-front[data-weather="hail"] .cw-drop.storm-only { display: block; }
.cw-scene-back[data-weather="pouring"] .cw-drop,
.cw-scene-front[data-weather="pouring"] .cw-drop { animation-name: cw-drop-fall-steep; }

/* Thunderstorm / dry lightning */
.cw-scene-back[data-weather="storm"] .cw-sky,
.cw-scene-back[data-weather="storm-dry"] .cw-sky {
  opacity: 1;
  background:
    radial-gradient(circle at 85% 8%, rgba(102, 122, 192, 0.24), transparent 50%),
    linear-gradient(175deg, rgba(13, 17, 30, 0.82) 0%, rgba(8, 11, 19, 0.58) 100%);
}
.cw-scene-back[data-weather="storm"] .cw-clouds,
.cw-scene-back[data-weather="storm-dry"] .cw-clouds { opacity: 0.85; }
.cw-scene-back[data-weather="storm"] .cw-rain-back,
.cw-scene-front[data-weather="storm"] .cw-rain-front { opacity: 1; }
.cw-scene-back[data-weather="storm"] .cw-drop.storm-only,
.cw-scene-front[data-weather="storm"] .cw-drop.storm-only { display: block; }
.cw-scene-back[data-weather="storm"] .cw-drop,
.cw-scene-front[data-weather="storm"] .cw-drop { animation-name: cw-drop-fall-steep; }
.cw-scene-back[data-weather="storm"] .cw-flash,
.cw-scene-back[data-weather="storm-dry"] .cw-flash,
.cw-scene-front[data-weather="storm"] .cw-flash-rim,
.cw-scene-front[data-weather="storm-dry"] .cw-flash-rim {
  animation: cw-thunder-sky 3.6s linear infinite;
}
.cw-scene-back[data-weather="storm"] .cw-bolt-main,
.cw-scene-back[data-weather="storm-dry"] .cw-bolt-main {
  animation: cw-thunder-a 3.6s linear infinite;
}
.cw-scene-back[data-weather="storm"] .cw-bolt-sec,
.cw-scene-back[data-weather="storm-dry"] .cw-bolt-sec {
  animation: cw-thunder-b 3.6s linear infinite;
}

/* Snow / sleet */
.cw-scene-back[data-weather="snow"] .cw-sky,
.cw-scene-back[data-weather="sleet"] .cw-sky {
  opacity: 1;
  background:
    radial-gradient(circle at 80% 10%, rgba(185, 215, 245, 0.16), transparent 50%),
    linear-gradient(175deg, rgba(22, 31, 44, 0.65) 0%, rgba(14, 20, 30, 0.4) 100%);
}
.cw-scene-back[data-weather="snow"] .cw-snow-back,
.cw-scene-back[data-weather="sleet"] .cw-snow-back { opacity: 1; }
.cw-scene-front[data-weather="snow"] .cw-snow-front,
.cw-scene-front[data-weather="sleet"] .cw-snow-front { opacity: 0.85; }
.cw-scene-back[data-weather="sleet"] .cw-rain-back { opacity: 0.55; }
.cw-scene-front[data-weather="sleet"] .cw-rain-front { opacity: 0.45; }

/* Fog */
.cw-scene-back[data-weather="fog"] .cw-sky {
  opacity: 1;
  background:
    radial-gradient(circle at 50% 45%, rgba(176, 188, 202, 0.14), transparent 62%),
    linear-gradient(180deg, rgba(28, 34, 41, 0.5) 0%, rgba(19, 23, 29, 0.35) 100%);
}
.cw-scene-front[data-weather="fog"] .cw-fog { opacity: 1; }

/* Wind */
.cw-scene-back[data-weather="wind"] .cw-sky,
.cw-scene-back[data-weather="wind-cloudy"] .cw-sky {
  opacity: 1;
  background:
    radial-gradient(circle at 18% 20%, rgba(105, 175, 205, 0.12), transparent 48%),
    linear-gradient(165deg, rgba(19, 32, 42, 0.52) 0%, rgba(13, 20, 26, 0.34) 100%);
}
.cw-scene-back[data-weather="wind"] .cw-clouds { opacity: 0.35; }
.cw-scene-back[data-weather="wind-cloudy"] .cw-clouds { opacity: 0.7; }
.cw-scene-back[data-weather="wind"] .cw-wind,
.cw-scene-back[data-weather="wind-cloudy"] .cw-wind { opacity: 1; }

/* Exceptional */
.cw-scene-back[data-weather="exceptional"] .cw-sky {
  opacity: 1;
  background: radial-gradient(circle at 80% 10%, rgba(255, 166, 0, 0.14), transparent 52%);
}

/* Mobile room zoom stays completely unobstructed. */
.narrow.zoomed .cw-scene-front { display: none; }

/* Outage alert keeps priority over ambient weather visuals. */
.stage.outage .cw-scene-front,
.stage.outage .cw-sky {
  opacity: 0.15;
}
.stage.outage .cw-flash,
.stage.outage .cw-flash-rim,
.stage.outage .cw-bolt {
  opacity: 0 !important;
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .cw-pill, .cw-forecast, .cw-sky, .cw-stars, .cw-clouds, .cw-rain-back, .cw-rain-front,
  .cw-snow-back, .cw-snow-front, .cw-wind, .cw-fog { transition: none; }
  .cw-drop, .cw-flake, .cw-gust, .cw-cloud, .cw-fog-band, .cw-flash, .cw-flash-rim, .cw-bolt {
    animation: none !important;
  }
  .cw-flash, .cw-flash-rim, .cw-bolt, .cw-rain-back, .cw-rain-front,
  .cw-snow-back, .cw-snow-front, .cw-wind { opacity: 0 !important; }
}
`;
