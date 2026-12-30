/**
 * card-weather.js -- independent weather toolbar & atmospheric backdrop for Floor Plan.
 *
 *     import { CARD_WEATHER_CSS, WEATHER_HELP, createWeatherComponent } from "./card-weather.js?v=1.2.0";
 *
 * Mounts two decoupled pieces without altering `.plane` stacking context (preserving
 * `mix-blend-mode: plus-lighter` on lamp overlays):
 *   1. `.cw-bar` inside Layer 1 `.cl-toolbar.top-bar` -- normal-flow flex pill + optional
 *      hourly forecast strip so weather controls never overlap quick-links, status chip,
 *      or the apartment plan on desktop or mobile.
 *   2. `.cw-scene-back` (inside `.cl-shell` before `.cl-toolbar`) and `.cw-scene-front`
 *      (inside `.cl-content` after `.stage`) -- full-bleed weather ambience spanning
 *      widescreen margins with zero rectangular seams, rendered with blur-free CSS
 *      gradients and a single capped Canvas 2D layer (30 FPS, DPR <= 1.5) for rain,
 *      snow, sleet, hail, and wind particles.
 *
 * Not a Lovelace resource: cards import it relative to /local/. The `?v=` in each
 * import is this file's VERSION; changing this file means bumping VERSION and every
 * card that imports it (MANIFEST.md §6).
 */

export const VERSION = "1.2.0";

const SVG_NS = "http://www.w3.org/2000/svg";
const FORECAST_TTL_MS = 15 * 60 * 1000;
const FORECAST_OFFSETS_H = [1, 4, 7];

const CANVAS_FPS = 30;
const FRAME_MS = 1000 / CANVAS_FPS;
const MAX_DPR = 1.5;
const MAX_DT_S = 0.08;
const CANVAS_VISUALS = new Set([
  "rain", "pouring", "hail", "storm", "snow", "sleet", "wind", "wind-cloudy",
]);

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
  // Soft wide backing strokes replace CSS drop-shadow filters with zero blur cost.
  for (const [d, glowStroke, glowWidth] of paths) {
    const g = document.createElementNS(SVG_NS, "path");
    g.setAttribute("d", d);
    g.setAttribute("stroke", glowStroke);
    g.setAttribute("stroke-width", String(glowWidth * 3.6));
    g.setAttribute("stroke-opacity", "0.22");
    g.setAttribute("stroke-linecap", "round");
    g.setAttribute("stroke-linejoin", "round");
    svg.appendChild(g);
  }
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

/** Deterministic PRNG (mulberry32) so particle layouts never flicker on resize. */
function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildParticles(visual) {
  const rng = mulberry32(0xC0FFEE12);
  const rain = [];
  const snow = [];
  const wind = [];

  if (visual === "rain" || visual === "pouring" || visual === "storm" || visual === "hail" || visual === "sleet") {
    const heavy = visual === "pouring" || visual === "storm" || visual === "hail";
    const count = visual === "sleet" ? 28 : (heavy ? 64 : 44);
    const angleDeg = heavy ? 18 : 11;
    const rad = angleDeg * Math.PI / 180;
    const dxNorm = -Math.sin(rad);
    const dyNorm = Math.cos(rad);
    for (let i = 0; i < count; i++) {
      const tier = rng();
      const speed = heavy ? (1.35 + rng() * 0.45) : (0.95 + rng() * 0.35);
      rain.push({
        x: rng() * (heavy ? 1.3 : 1.2),
        y: rng() * 1.15 - 0.1,
        speed,
        len: visual === "hail" ? (10 + rng() * 8) : (tier > 0.72 ? 36 : tier < 0.35 ? 20 : 28),
        width: visual === "hail" ? 2.2 : (tier < 0.35 ? 1.0 : 1.5),
        bucket: tier > 0.48 ? 1 : 0,
        dx: dxNorm,
        dy: dyNorm,
        hail: visual === "hail",
      });
    }
  }

  if (visual === "snow" || visual === "sleet") {
    const count = visual === "sleet" ? 22 : 36;
    for (let i = 0; i < count; i++) {
      const bucket = rng() > 0.45 ? 1 : 0;
      snow.push({
        x: rng(),
        y: rng() * 1.1 - 0.05,
        vy: 0.1 + rng() * 0.08,
        radius: 1.8 + rng() * 1.8,
        phase: rng() * Math.PI * 2,
        freq: 0.8 + rng() * 0.9,
        sway: 0.012 + rng() * 0.016,
        bucket,
      });
    }
  }

  if (visual === "wind" || visual === "wind-cloudy") {
    for (let i = 0; i < 10; i++) {
      wind.push({
        x: rng() * 1.3 - 0.2,
        y: 0.06 + (i / 10) * 0.88 + (rng() - 0.5) * 0.05,
        len: 170 + rng() * 100,
        speed: 0.34 + rng() * 0.2,
        alpha: 0.22 + rng() * 0.22,
      });
    }
  }

  return { rain, snow, wind };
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
 * Returns `{ bar, pill, forecast, back, front, canvas, update, setPaused, destroy }`.
 */
export function createWeatherComponent({ entity, shell, toolbar, content, stage, plane, onOpen }) {
  const open = () => { if (typeof onOpen === "function") onOpen(); };

  if (shell) shell.classList.add("cw-host");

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

  // Layer 2 (back): full-bleed blur-free sky, stars, clouds, lightning, and single canvas.
  const back = makeEl("div", "cw-scene-back");
  back.dataset.weather = "none";
  back.setAttribute("aria-hidden", "true");
  makeEl("div", "cw-sky", back);
  makeEl("div", "cw-stars", back);

  const clouds = makeEl("div", "cw-clouds", back);
  for (const cls of ["c1", "c2", "c3", "c4", "c5"]) makeEl("div", "cw-cloud " + cls, clouds);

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

  const canvas = makeEl("canvas", "cw-canvas", back);
  canvas.setAttribute("aria-hidden", "true");

  if (shell && toolbar) shell.insertBefore(back, toolbar);
  else stage.insertBefore(back, plane);

  // Layer 3 (front): full-bleed blur-free mist bands and storm rim flash (no DOM drops/flakes).
  const frontParent = content || stage;
  const front = makeEl("div", "cw-scene-front", frontParent);
  front.dataset.weather = "none";
  front.setAttribute("aria-hidden", "true");
  makeEl("div", "cw-flash-rim", front);

  const fogLayer = makeEl("div", "cw-fog", front);
  for (const cls of ["f1", "f2", "f3"]) makeEl("div", "cw-fog-band " + cls, fogLayer);

  // --- Canvas 2D particle engine (30 FPS cap, DPR <= 1.5) ------------------
  const ctx = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
  let cssW = 800;
  let cssH = 600;
  let currentVisual = "none";
  let particles = { rain: [], snow: [], wind: [] };
  let paused = false;
  let destroyed = false;
  let rafId = null;
  let hasDrawn = false;
  let lastDrawAt = 0;
  let clockS = 0;
  let lastFetchAt = 0;
  let fetching = false;
  let lastTip = "";
  let lastRenderKey = "";

  const motionMq = typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  const isReducedMotion = () => Boolean(motionMq && motionMq.matches);

  const syncSize = (rect) => {
    const w = Math.max(1, Math.round((rect && rect.width) || back.clientWidth || 800));
    const h = Math.max(1, Math.round((rect && rect.height) || back.clientHeight || 600));
    const dpr = Math.min((typeof window !== "undefined" && window.devicePixelRatio) || 1, MAX_DPR);
    cssW = w;
    cssH = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (ctx && typeof ctx.setTransform === "function") {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  let sizeObs = null;
  if (typeof ResizeObserver !== "undefined") {
    sizeObs = new ResizeObserver((entries) => {
      const entry = entries && entries[0];
      syncSize(entry && entry.contentRect);
    });
    if (typeof sizeObs.observe === "function") sizeObs.observe(back);
  }
  syncSize(null);

  const clearCanvas = () => {
    if (ctx && typeof ctx.clearRect === "function") {
      ctx.clearRect(0, 0, cssW, cssH);
    }
  };

  const stopLoop = () => {
    if (rafId !== null && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rafId);
    }
    rafId = null;
    hasDrawn = false;
    lastDrawAt = 0;
    clearCanvas();
  };

  const shouldAnimate = () => (
    !destroyed
    && !paused
    && !!ctx
    && CANVAS_VISUALS.has(currentVisual)
    && !(typeof document !== "undefined" && document.hidden)
    && !isReducedMotion()
  );

  const drawFrame = (dt) => {
    if (!ctx) return;
    clearCanvas();
    const scale = cssW < 600 ? 0.75 : 1;
    clockS += dt;

    // Rain / pouring / hail / storm / sleet: 2 batched stroke draw calls.
    if (particles.rain.length) {
      const activeCount = Math.max(1, Math.round(particles.rain.length * scale));
      const styles = particles.rain[0].hail
        ? ["rgba(200,228,255,0.52)", "rgba(235,246,255,0.88)"]
        : ["rgba(165,215,255,0.34)", "rgba(210,234,255,0.68)"];
      const widths = particles.rain[0].hail ? [1.6, 2.2] : [1.0, 1.5];
      for (let b = 0; b < 2; b++) {
        ctx.beginPath();
        for (let i = 0; i < activeCount; i++) {
          const p = particles.rain[i];
          if (p.bucket !== b) continue;
          if (b === 0 || i < activeCount) {
            const x0 = p.x * cssW;
            const y0 = p.y * cssH;
            ctx.moveTo(x0, y0);
            ctx.lineTo(x0 + p.dx * p.len, y0 + p.dy * p.len);
          }
        }
        ctx.strokeStyle = styles[b];
        ctx.lineWidth = widths[b];
        ctx.lineCap = "round";
        ctx.stroke();
      }
      for (let i = 0; i < activeCount; i++) {
        const p = particles.rain[i];
        p.x += p.dx * p.speed * dt * 0.45;
        p.y += p.dy * p.speed * dt;
        if (p.y > 1.12 || p.x < -0.18) {
          p.y = -0.06 - (p.y > 1.12 ? p.y - 1.12 : 0) * 0.2;
          p.x = (p.x + 1.38) % 1.32;
        }
      }
    }

    // Snow / sleet: 2 batched arc+fill draw calls.
    if (particles.snow.length) {
      const activeCount = Math.max(1, Math.round(particles.snow.length * scale));
      const snowStyles = ["rgba(225,240,255,0.48)", "rgba(255,255,255,0.86)"];
      for (let b = 0; b < 2; b++) {
        ctx.beginPath();
        for (let i = 0; i < activeCount; i++) {
          const p = particles.snow[i];
          if (p.bucket !== b) continue;
          const x = (p.x + Math.sin(clockS * p.freq + p.phase) * p.sway) * cssW;
          const y = p.y * cssH;
          ctx.moveTo(x + p.radius, y);
          ctx.arc(x, y, p.radius, 0, Math.PI * 2);
        }
        ctx.fillStyle = snowStyles[b];
        ctx.fill();
      }
      for (let i = 0; i < activeCount; i++) {
        const p = particles.snow[i];
        p.y += p.vy * dt;
        if (p.y > 1.06) p.y = -0.04;
      }
    }

    // Wind ribbons: single batched stroke pass with soft edge fade.
    if (particles.wind.length) {
      const activeCount = Math.max(1, Math.round(particles.wind.length * scale));
      const slope = -Math.tan(4 * Math.PI / 180);
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      for (let i = 0; i < activeCount; i++) {
        const p = particles.wind[i];
        const edgeFade = Math.max(0, Math.min(1, Math.min((p.x + 0.25) / 0.25, (1.15 - p.x) / 0.25)));
        if (edgeFade > 0.01) {
          const x0 = p.x * cssW;
          const y0 = p.y * cssH;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0 + p.len, y0 + p.len * slope);
          ctx.strokeStyle = "rgba(180,226,248," + (p.alpha * edgeFade).toFixed(3) + ")";
          ctx.stroke();
        }
        p.x += p.speed * dt;
        if (p.x > 1.2) p.x = -0.25 - (p.len / Math.max(1, cssW));
      }
    }
  };

  const tick = (now) => {
    rafId = null;
    if (!shouldAnimate()) {
      stopLoop();
      return;
    }
    const ts = typeof now === "number" ? now : Date.now();
    if (hasDrawn && ts - lastDrawAt < FRAME_MS) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    const dt = hasDrawn
      ? Math.min(MAX_DT_S, Math.max(0, (ts - lastDrawAt) / 1000))
      : (1 / CANVAS_FPS);
    hasDrawn = true;
    lastDrawAt = ts;
    drawFrame(dt);
    rafId = requestAnimationFrame(tick);
  };

  const syncLoop = () => {
    if (!shouldAnimate()) {
      stopLoop();
      return;
    }
    if (rafId === null && typeof requestAnimationFrame === "function") {
      rafId = requestAnimationFrame(tick);
    }
  };

  const onMotionChange = () => syncLoop();
  if (motionMq) {
    if (typeof motionMq.addEventListener === "function") motionMq.addEventListener("change", onMotionChange);
    else if (typeof motionMq.addListener === "function") motionMq.addListener(onMotionChange);
  }
  const onVisibilityChange = () => syncLoop();
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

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
    if (typeof document !== "undefined" && document.hidden) return;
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

  function setPaused(next) {
    paused = Boolean(next);
    syncLoop();
  }

  function update(hass, day) {
    if (destroyed) return;
    const st = (hass && hass.states && hass.states[entity]) || null;
    const meta = weatherMeta(st ? st.state : "unavailable", st ? st.attributes : null, day);
    const renderKey = [
      meta.key, meta.visual, meta.icon, meta.temp, meta.label, meta.metaText, meta.aria, meta.tip,
    ].join("\u001f");

    if (renderKey !== lastRenderKey) {
      lastRenderKey = renderKey;
      const visualChanged = meta.visual !== currentVisual;
      currentVisual = meta.visual;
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

      if (visualChanged) {
        particles = buildParticles(meta.visual);
        clockS = 0;
        hasDrawn = false;
        lastDrawAt = 0;
        syncLoop();
      }
    }

    maybeFetchForecast(hass, st);
  }

  function destroy() {
    destroyed = true;
    stopLoop();
    if (sizeObs && typeof sizeObs.disconnect === "function") sizeObs.disconnect();
    sizeObs = null;
    if (motionMq) {
      if (typeof motionMq.removeEventListener === "function") motionMq.removeEventListener("change", onMotionChange);
      else if (typeof motionMq.removeListener === "function") motionMq.removeListener(onMotionChange);
    }
    if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    }
  }

  return { bar, pill, forecast: forecastEl, back, front, canvas, update, setPaused, destroy };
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
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.38);
  font: 500 12.5px/18px var(--paper-font-body1_-_font-family, sans-serif);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.cw-pill:hover {
  border-color: rgba(255, 255, 255, 0.34);
  background: rgba(24, 30, 42, 0.94);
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
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.36);
  font: 500 11px/13px var(--paper-font-body1_-_font-family, sans-serif);
  font-variant-numeric: tabular-nums;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.cw-forecast:hover {
  border-color: rgba(255, 255, 255, 0.3);
  background: rgba(24, 30, 42, 0.94);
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

/* --- full-bleed weather layers (never isolate .cl-content/.stage/.plane) - */
.cl-shell.cw-host { position: relative; overflow: hidden; }
ha-card:not(.narrow) .cl-shell.cw-host {
  min-height: calc(100dvh - var(--header-height, 56px));
}
.cl-shell.cw-host > .cl-toolbar { position: relative; z-index: 1; }
.cl-shell.cw-host > .cl-content {
  position: relative;
  display: flex; flex-direction: column; justify-content: center;
}
.cw-scene-back, .cw-scene-front {
  position: absolute; inset: 0; pointer-events: none; overflow: hidden;
  contain: layout style paint;
}
.cw-sky {
  display: none; position: absolute; inset: 0; opacity: 0;
  transition: opacity 0.65s ease, background 0.65s ease;
}
.cw-stars {
  display: none; position: absolute; inset: 0; opacity: 0;
  transition: opacity 0.65s ease;
  background-image:
    radial-gradient(1.2px 1.2px at 4% 14%, rgba(230, 240, 255, 0.7), transparent),
    radial-gradient(1.3px 1.3px at 9% 38%, rgba(220, 235, 255, 0.55), transparent),
    radial-gradient(1.1px 1.1px at 6% 68%, rgba(255, 255, 255, 0.6), transparent),
    radial-gradient(1.2px 1.2px at 14% 88%, rgba(215, 232, 255, 0.52), transparent),
    radial-gradient(1.1px 1.1px at 16% 24%, rgba(230, 240, 255, 0.5), transparent),
    radial-gradient(1.3px 1.3px at 31% 7%, rgba(220, 235, 255, 0.5), transparent),
    radial-gradient(1px 1px at 56% 5%, rgba(255, 255, 255, 0.58), transparent),
    radial-gradient(1.2px 1.2px at 78% 9%, rgba(210, 230, 255, 0.6), transparent),
    radial-gradient(1.2px 1.2px at 85% 22%, rgba(255, 255, 255, 0.58), transparent),
    radial-gradient(1.3px 1.3px at 93% 16%, rgba(225, 238, 255, 0.68), transparent),
    radial-gradient(1.1px 1.1px at 96% 42%, rgba(220, 235, 255, 0.5), transparent),
    radial-gradient(1.2px 1.2px at 91% 66%, rgba(215, 232, 255, 0.55), transparent),
    radial-gradient(1.1px 1.1px at 87% 87%, rgba(230, 240, 255, 0.5), transparent),
    radial-gradient(1px 1px at 42% 95%, rgba(215, 232, 255, 0.42), transparent);
}
.cw-clouds {
  display: none; position: absolute; inset: 0; opacity: 0; overflow: hidden;
  transition: opacity 0.6s ease;
}
.cw-cloud {
  position: absolute; border-radius: 999px;
  animation: cw-drift-cloud ease-in-out infinite;
  animation-play-state: paused;
}
.cw-cloud.c1 {
  top: -8%; left: -10%; width: 44%; height: 34%;
  background: radial-gradient(ellipse closest-side, rgba(155, 175, 200, 0.22) 0%, rgba(155, 175, 200, 0.08) 52%, transparent 100%);
  animation-duration: 34s;
}
.cw-cloud.c2 {
  top: -2%; right: -12%; width: 46%; height: 36%;
  background: radial-gradient(ellipse closest-side, rgba(135, 155, 180, 0.2) 0%, rgba(135, 155, 180, 0.07) 52%, transparent 100%);
  animation-duration: 42s; animation-delay: -12s;
}
.cw-cloud.c3 {
  bottom: -4%; left: 50%; width: 50%; height: 34%;
  background: radial-gradient(ellipse closest-side, rgba(115, 135, 160, 0.16) 0%, rgba(115, 135, 160, 0.05) 54%, transparent 100%);
  animation-duration: 48s; animation-delay: -22s;
}
.cw-cloud.c4 {
  bottom: 4%; left: -14%; width: 42%; height: 34%;
  background: radial-gradient(ellipse closest-side, rgba(145, 165, 190, 0.18) 0%, rgba(145, 165, 190, 0.06) 54%, transparent 100%);
  animation-duration: 38s; animation-delay: -7s;
}
.cw-cloud.c5 {
  top: 30%; right: -14%; width: 40%; height: 36%;
  background: radial-gradient(ellipse closest-side, rgba(140, 162, 188, 0.15) 0%, rgba(140, 162, 188, 0.05) 54%, transparent 100%);
  animation-duration: 44s; animation-delay: -18s;
}
@keyframes cw-drift-cloud {
  0%, 100% { transform: translate3d(-6%, 0, 0); }
  50% { transform: translate3d(6%, 0, 0); }
}

.cw-flash {
  display: none; position: absolute; inset: 0; opacity: 0;
  background:
    radial-gradient(ellipse at 90% 18%, rgba(220, 236, 255, 0.88) 0%, rgba(130, 170, 255, 0.34) 30%, transparent 66%),
    radial-gradient(ellipse at 12% 16%, rgba(165, 200, 255, 0.48) 0%, transparent 48%);
}
.cw-flash-rim {
  display: none; position: absolute; inset: 0; opacity: 0;
  background: linear-gradient(135deg, rgba(165, 205, 255, 0.16) 0%, transparent 42%, rgba(205, 228, 255, 0.2) 100%);
}
.cw-bolt { display: none; position: absolute; opacity: 0; overflow: visible; }
.cw-bolt-main { top: 0; right: 5%; width: 13%; height: 48%; }
.cw-bolt-sec { top: 2%; left: 6%; width: 10%; height: 34%; }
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

.cw-canvas {
  display: none; position: absolute; inset: 0; width: 100%; height: 100%;
  pointer-events: none;
}

.cw-fog {
  display: none; position: absolute; inset: 0; opacity: 0; overflow: hidden;
  transition: opacity 0.55s ease;
}
.cw-fog-band {
  position: absolute; left: -20%; width: 140%; border-radius: 999px;
  animation: cw-fog-drift ease-in-out infinite;
  animation-play-state: paused;
}
.cw-fog-band.f1 {
  bottom: -14%; height: 42%;
  background: radial-gradient(ellipse closest-side, rgba(205, 216, 228, 0.28) 0%, rgba(195, 210, 224, 0.12) 55%, transparent 100%);
  animation-duration: 18s;
}
.cw-fog-band.f2 {
  top: -12%; height: 36%;
  background: radial-gradient(ellipse closest-side, rgba(198, 212, 226, 0.22) 0%, rgba(188, 204, 220, 0.08) 55%, transparent 100%);
  animation-duration: 24s; animation-direction: reverse;
}
.cw-fog-band.f3 {
  bottom: 12%; height: 32%;
  background:
    radial-gradient(ellipse 35% 100% at 15% 50%, rgba(208, 218, 230, 0.15), transparent 100%),
    radial-gradient(ellipse 35% 100% at 85% 50%, rgba(208, 218, 230, 0.15), transparent 100%);
  animation-duration: 21s; animation-delay: -6s;
}
@keyframes cw-fog-drift {
  0%, 100% { transform: translate3d(-5%, 0, 0); }
  50% { transform: translate3d(5%, 0, 0); }
}

/* --- purposeful state mappings ------------------------------------------- */
/* Clear day: virtually clean normal render (no sun orb, no pulsing ring). */
.cw-scene-back[data-weather="clear"] .cw-sky {
  display: block; opacity: 1;
  background: radial-gradient(circle at 92% 6%, rgba(255, 226, 170, 0.06), transparent 32%);
}
/* Clear night: subtle pinpoint stars around open dark margins. */
.cw-scene-back[data-weather="clear-night"] .cw-stars { display: block; opacity: 0.72; }

/* Partly cloudy / cloudy */
.cw-scene-back[data-weather="partlycloudy"] .cw-sky {
  display: block; opacity: 1;
  background: radial-gradient(circle at 75% 10%, rgba(165, 184, 206, 0.09), transparent 48%);
}
.cw-scene-back[data-weather="partlycloudy"] .cw-clouds { display: block; opacity: 0.55; }
.cw-scene-back[data-weather="partlycloudy"] .cw-cloud { animation-play-state: running; }
.cw-scene-back[data-weather="cloudy"] .cw-sky {
  display: block; opacity: 1;
  background:
    radial-gradient(circle at 75% 10%, rgba(165, 184, 206, 0.12), transparent 50%),
    linear-gradient(175deg, rgba(23, 29, 38, 0.55) 0%, rgba(17, 21, 28, 0.35) 100%);
}
.cw-scene-back[data-weather="cloudy"] .cw-clouds { display: block; opacity: 0.85; }
.cw-scene-back[data-weather="cloudy"] .cw-cloud { animation-play-state: running; }

/* Rain / pouring / hail */
.cw-scene-back[data-weather="rain"] .cw-sky,
.cw-scene-back[data-weather="pouring"] .cw-sky,
.cw-scene-back[data-weather="hail"] .cw-sky {
  display: block; opacity: 1;
  background:
    radial-gradient(circle at 82% 8%, rgba(88, 128, 178, 0.18), transparent 52%),
    linear-gradient(175deg, rgba(18, 26, 38, 0.7) 0%, rgba(13, 18, 26, 0.45) 100%);
}
.cw-scene-back[data-weather="rain"] .cw-clouds,
.cw-scene-back[data-weather="pouring"] .cw-clouds,
.cw-scene-back[data-weather="hail"] .cw-clouds { display: block; opacity: 0.65; }
.cw-scene-back[data-weather="rain"] .cw-cloud,
.cw-scene-back[data-weather="pouring"] .cw-cloud,
.cw-scene-back[data-weather="hail"] .cw-cloud { animation-play-state: running; }
.cw-scene-back[data-weather="rain"] .cw-canvas,
.cw-scene-back[data-weather="pouring"] .cw-canvas,
.cw-scene-back[data-weather="hail"] .cw-canvas { display: block; }

/* Thunderstorm / dry lightning */
.cw-scene-back[data-weather="storm"] .cw-sky,
.cw-scene-back[data-weather="storm-dry"] .cw-sky {
  display: block; opacity: 1;
  background:
    radial-gradient(circle at 85% 8%, rgba(102, 122, 192, 0.24), transparent 50%),
    linear-gradient(175deg, rgba(13, 17, 30, 0.82) 0%, rgba(8, 11, 19, 0.58) 100%);
}
.cw-scene-back[data-weather="storm"] .cw-clouds,
.cw-scene-back[data-weather="storm-dry"] .cw-clouds { display: block; opacity: 0.85; }
.cw-scene-back[data-weather="storm"] .cw-cloud,
.cw-scene-back[data-weather="storm-dry"] .cw-cloud { animation-play-state: running; }
.cw-scene-back[data-weather="storm"] .cw-canvas { display: block; }
.cw-scene-back[data-weather="storm"] .cw-flash,
.cw-scene-back[data-weather="storm-dry"] .cw-flash,
.cw-scene-front[data-weather="storm"] .cw-flash-rim,
.cw-scene-front[data-weather="storm-dry"] .cw-flash-rim {
  display: block;
  animation: cw-thunder-sky 3.6s linear infinite;
}
.cw-scene-back[data-weather="storm"] .cw-bolt-main,
.cw-scene-back[data-weather="storm-dry"] .cw-bolt-main {
  display: block;
  animation: cw-thunder-a 3.6s linear infinite;
}
.cw-scene-back[data-weather="storm"] .cw-bolt-sec,
.cw-scene-back[data-weather="storm-dry"] .cw-bolt-sec {
  display: block;
  animation: cw-thunder-b 3.6s linear infinite;
}

/* Snow / sleet */
.cw-scene-back[data-weather="snow"] .cw-sky,
.cw-scene-back[data-weather="sleet"] .cw-sky {
  display: block; opacity: 1;
  background:
    radial-gradient(circle at 80% 10%, rgba(185, 215, 245, 0.16), transparent 50%),
    linear-gradient(175deg, rgba(22, 31, 44, 0.65) 0%, rgba(14, 20, 30, 0.4) 100%);
}
.cw-scene-back[data-weather="snow"] .cw-canvas,
.cw-scene-back[data-weather="sleet"] .cw-canvas { display: block; }

/* Fog */
.cw-scene-back[data-weather="fog"] .cw-sky {
  display: block; opacity: 1;
  background:
    radial-gradient(circle at 50% 45%, rgba(176, 188, 202, 0.14), transparent 62%),
    linear-gradient(180deg, rgba(28, 34, 41, 0.5) 0%, rgba(19, 23, 29, 0.35) 100%);
}
.cw-scene-front[data-weather="fog"] .cw-fog { display: block; opacity: 1; }
.cw-scene-front[data-weather="fog"] .cw-fog-band { animation-play-state: running; }

/* Wind */
.cw-scene-back[data-weather="wind"] .cw-sky,
.cw-scene-back[data-weather="wind-cloudy"] .cw-sky {
  display: block; opacity: 1;
  background:
    radial-gradient(circle at 18% 20%, rgba(105, 175, 205, 0.12), transparent 48%),
    linear-gradient(165deg, rgba(19, 32, 42, 0.52) 0%, rgba(13, 20, 26, 0.34) 100%);
}
.cw-scene-back[data-weather="wind"] .cw-clouds { display: block; opacity: 0.35; }
.cw-scene-back[data-weather="wind-cloudy"] .cw-clouds { display: block; opacity: 0.7; }
.cw-scene-back[data-weather="wind"] .cw-cloud,
.cw-scene-back[data-weather="wind-cloudy"] .cw-cloud { animation-play-state: running; }
.cw-scene-back[data-weather="wind"] .cw-canvas,
.cw-scene-back[data-weather="wind-cloudy"] .cw-canvas { display: block; }

/* Exceptional */
.cw-scene-back[data-weather="exceptional"] .cw-sky {
  display: block; opacity: 1;
  background: radial-gradient(circle at 80% 10%, rgba(255, 166, 0, 0.14), transparent 52%);
}

/* Mobile room zoom stays completely unobstructed. */
.narrow.zoomed .cw-scene-front { display: none; }

/* Outage alert keeps priority over ambient weather visuals. */
ha-card.outage .cw-scene-front,
ha-card.outage .cw-sky {
  opacity: 0.15;
}
ha-card.outage .cw-flash,
ha-card.outage .cw-flash-rim,
ha-card.outage .cw-bolt {
  opacity: 0 !important;
  animation: none !important;
}

@media (prefers-reduced-motion: reduce) {
  .cw-pill, .cw-forecast, .cw-sky, .cw-stars, .cw-clouds, .cw-fog { transition: none; }
  .cw-cloud, .cw-fog-band, .cw-flash, .cw-flash-rim, .cw-bolt {
    animation: none !important;
  }
  .cw-flash, .cw-flash-rim, .cw-bolt { opacity: 0 !important; }
  .cw-canvas { display: none !important; }
}
`;
