/**
 * Offline unit tests for HomeAssistant/config/www/card-weather.js.
 *
 *     node HomeAssistant/tools/test_card_weather.js
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { Element, WWW, fire, flush } = require("./fake_dom");

let pass = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++;
  else failures.push(label + (detail !== undefined ? ": " + JSON.stringify(detail) : ""));
}
function eq(label, got, want) {
  check(label, JSON.stringify(got) === JSON.stringify(want), { got, want });
}

function loadWeather() {
  const src = fs.readFileSync(path.join(WWW, "card-weather.js"), "utf8").replace(/^export /gm, "");
  const sandbox = {
    document: {
      createElement: (t) => new Element(t),
      createElementNS: (_ns, t) => new Element(t),
    },
    console,
    Date,
    Math,
    Number,
    JSON,
    Promise,
    Set,
  };
  vm.createContext(sandbox);
  vm.runInContext(
    src + "\n;globalThis.__exports = { VERSION, WEATHER_HELP, weatherMeta, CARD_WEATHER_CSS, createWeatherComponent };",
    sandbox,
    { filename: "card-weather.js" }
  );
  return sandbox.__exports;
}

const mod = loadWeather();
const css = mod.CARD_WEATHER_CSS;

check("VERSION is semver", /^\d+\.\d+\.\d+$/.test(mod.VERSION), mod.VERSION);

/* --- WEATHER_HELP format --------------------------------------------------- */
{
  const lines = mod.WEATHER_HELP.split("\n");
  eq("WEATHER_HELP has 3 lines", lines.length, 3);
  check("WEATHER_HELP line 2 starts with E.g.", /^E\.g\. \S/.test(lines[1]), lines[1]);
  check("WEATHER_HELP lines are <= 90 chars", lines.every((l) => l.length <= 90), lines.map((l) => l.length));
}

/* --- CSS invariants -------------------------------------------------------- */
{
  const barRule = (/\n\.cw-bar \{([^}]*)\}/.exec(css) || [])[1] || "";
  const pillRule = (/\n\.cw-pill \{([^}]*)\}/.exec(css) || [])[1] || "";
  const fcRule = (/\n\.cw-forecast \{([^}]*)\}/.exec(css) || [])[1] || "";
  check(".cw-bar is normal flow (no position: absolute)", !!barRule && !/position:\s*absolute/.test(barRule));
  check(".cw-bar docks right on desktop via margin-left: auto", /margin-left:\s*auto/.test(barRule));
  check(".cw-pill uses --fp-pill and --fp-on-plan",
    /background:\s*var\(--fp-pill\)/.test(pillRule) && /color:\s*var\(--fp-on-plan\)/.test(pillRule));
  check(".cw-forecast uses --fp-pill and --fp-on-plan",
    /background:\s*var\(--fp-pill\)/.test(fcRule) && /color:\s*var\(--fp-on-plan\)/.test(fcRule));
  check("zero repeating-linear-gradient stripes anywhere", !/repeating-linear-gradient/.test(css));
  check("no forbidden HA theme text variables", !/--(primary|secondary|disabled)-text-color/.test(css));
  check(".narrow .cw-bar gets its own full-width row",
    /\.narrow \.cw-bar \{[^}]*flex:\s*1 1 100%[^}]*width:\s*100%/.test(css));
  check("mobile zoomed room hides .cw-scene-front",
    /\.narrow\.zoomed \.cw-scene-front \{\s*display:\s*none;\s*\}/.test(css));
  check("prefers-reduced-motion disables weather animations",
    /@media \(prefers-reduced-motion: reduce\)/.test(css));
  check("outage hides lightning bolts and flashes completely",
    /ha-card\.outage \.cw-bolt \{\s*opacity:\s*0 !important;/.test(css));
  check("rain and snow travel full viewport height (115dvh)",
    /translate\(-180px, 115dvh\)/.test(css) && /translate\(-320px, 115dvh\)/.test(css)
      && /translate\(-16px, 115dvh\)/.test(css));
  check("no giant sun orb rules", !/\.cw-sun|celestial|pulse-ring/.test(css));
}

/* --- weatherMeta across all 15 HA states + unavailable --------------------- */
{
  const expected = {
    sunny: ["clear", "Sunny", "mdi:weather-sunny"],
    "clear-night": ["clear-night", "Clear", "mdi:weather-night"],
    partlycloudy: ["partlycloudy", "Partly cloudy", "mdi:weather-partly-cloudy"],
    cloudy: ["cloudy", "Cloudy", "mdi:weather-cloudy"],
    rainy: ["rain", "Rainy", "mdi:weather-rainy"],
    pouring: ["pouring", "Pouring", "mdi:weather-pouring"],
    lightning: ["storm-dry", "Lightning", "mdi:weather-lightning"],
    "lightning-rainy": ["storm", "Thunderstorm", "mdi:weather-lightning-rainy"],
    snowy: ["snow", "Snowy", "mdi:weather-snowy"],
    "snowy-rainy": ["sleet", "Sleet", "mdi:weather-snowy-rainy"],
    hail: ["hail", "Hail", "mdi:weather-hail"],
    fog: ["fog", "Fog", "mdi:weather-fog"],
    windy: ["wind", "Windy", "mdi:weather-windy"],
    "windy-variant": ["wind-cloudy", "Windy", "mdi:weather-windy-variant"],
    exceptional: ["exceptional", "Exceptional", "mdi:alert-circle-outline"],
  };
  for (const [state, want] of Object.entries(expected)) {
    const m = mod.weatherMeta(state, { temperature: 3.5, humidity: 86, wind_speed: 13.0, wind_speed_unit: "km/h" }, 1);
    eq("state " + state, [m.visual, m.label, m.icon], want);
    const tipLines = m.tip.split("\n");
    check("tip format for " + state,
      tipLines.length === 4 && tipLines.every((l) => l.length <= 90) && /^E\.g\. /.test(tipLines[2]),
      tipLines);
  }
  const nightSun = mod.weatherMeta("sunny", { temperature: 10 }, 0);
  eq("sunny at night switches visual to clear-night", nightSun.visual, "clear-night");
  const nightPartly = mod.weatherMeta("partlycloudy", { temperature: 8 }, 0);
  eq("partlycloudy at night uses night icon", nightPartly.icon, "mdi:weather-night-partly-cloudy");
  const unavail = mod.weatherMeta("unavailable", {}, 1);
  eq("unavailable maps cleanly", [unavail.key, unavail.visual, unavail.label, unavail.temp],
    ["unavailable", "none", "Unavailable", ""]);
  const unknown = mod.weatherMeta("unknown", null, 1);
  eq("unknown maps cleanly", unknown.visual, "none");
}

/* --- createWeatherComponent DOM placement, click, forecast, destroy -------- */
(async () => {
  const shell = new Element("div");
  shell.classList.add("cl-shell");
  const toolbar = new Element("header");
  const content = new Element("div");
  content.classList.add("cl-content");
  const stage = new Element("div");
  const plane = new Element("div");
  stage.appendChild(plane);
  content.appendChild(stage);
  shell.appendChild(toolbar);
  shell.appendChild(content);

  let opens = 0;
  const comp = mod.createWeatherComponent({
    entity: "weather.test_home",
    shell,
    toolbar,
    content,
    stage,
    plane,
    onOpen: () => { opens++; },
  });

  check("shell gets cw-host class", shell.classList.contains("cw-host"));
  check("bar appended to toolbar", toolbar.children[0] === comp.bar);
  check("scene-back inserted into shell before toolbar (full-bleed)",
    shell.children[0] === comp.back && shell.children[1] === toolbar && shell.children[2] === content);
  check("scene-front appended to content after stage (full-bleed)",
    content.children[0] === stage && content.children[1] === comp.front);
  check("stage contains no weather nodes", !stage.querySelector(".cw-scene-back, .cw-scene-front"));
  check("no sun orb element in DOM", !comp.back.querySelector(".sun, .celestial, .cw-sun"));
  check("back rain drops span past 100% for slanted corner fill",
    comp.back.querySelectorAll(".cw-drop").length === 60
      && comp.back.querySelectorAll(".cw-drop").some((d) => parseFloat(d.style.left) > 100));
  check("front edge drops created", comp.front.querySelectorAll(".cw-drop").length === 10);
  check("lightning SVG bolts created", comp.back.querySelectorAll(".cw-bolt").length === 2);

  const now = new Date();
  now.setMinutes(0, 0, 0);
  const wsCalls = [];
  const hass = {
    states: {
      "weather.test_home": {
        state: "lightning-rainy",
        attributes: { temperature: 11.4, temperature_unit: "°C", humidity: 91, wind_speed: 31, wind_speed_unit: "km/h" },
      },
    },
    callWS: async (msg) => {
      wsCalls.push(msg);
      return {
        response: {
          "weather.test_home": {
            forecast: [1, 4, 7].map((h, i) => ({
              datetime: new Date(now.getTime() + h * 3600000).toISOString(),
              condition: ["rainy", "cloudy", "sunny"][i],
              temperature: [9, 7, 13][i],
            })),
          },
        },
      };
    },
  };

  comp.update(hass, 1);
  await flush();
  await flush();

  eq("data-weather synced on bar, back, front",
    [comp.bar.dataset.weather, comp.back.dataset.weather, comp.front.dataset.weather],
    ["storm", "storm", "storm"]);
  eq("pill shows temperature, condition and meta",
    [comp.pill.querySelector(".cw-temp").textContent,
      comp.pill.querySelector(".cw-cond").textContent,
      comp.pill.querySelector(".cw-meta").textContent],
    ["11.4 °C", "Thunderstorm", "31 km/h · 91%"]);
  eq("callWS called once for weather.get_forecasts",
    [wsCalls.length, wsCalls[0].domain, wsCalls[0].service, wsCalls[0].service_data],
    [1, "weather", "get_forecasts", { type: "hourly" }]);
  check("forecast strip rendered with 3 items and has-forecast class",
    !comp.forecast.hidden
      && comp.bar.classList.contains("has-forecast")
      && comp.forecast.querySelectorAll(".cw-fc-item").length === 3);

  // Throttling: second update within TTL does not re-fetch.
  comp.update(hass, 1);
  await flush();
  eq("forecast fetch throttled within TTL", wsCalls.length, 1);

  fire(comp.pill, "click");
  fire(comp.forecast, "click");
  eq("clicks on pill and forecast call onOpen", opens, 2);

  // Late WS response after destroy() does not mutate detached component.
  let resolveLate = null;
  const stage2 = new Element("div");
  const plane2 = new Element("div");
  stage2.appendChild(plane2);
  const comp2 = mod.createWeatherComponent({
    entity: "weather.late",
    toolbar: new Element("header"),
    stage: stage2,
    plane: plane2,
  });
  comp2.update({
    states: { "weather.late": { state: "rainy", attributes: { temperature: 5 } } },
    callWS: () => new Promise((r) => { resolveLate = r; }),
  }, 1);
  comp2.destroy();
  if (resolveLate) {
    resolveLate({
      response: {
        "weather.late": {
          forecast: [{ datetime: new Date(now.getTime() + 3600000).toISOString(), condition: "sunny", temperature: 8 }],
        },
      },
    });
  }
  await flush();
  await flush();
  check("destroyed component ignores late forecast response", comp2.forecast.hidden);

  if (failures.length) {
    console.log(failures.map((f) => "FAIL " + f).join("\n"));
    console.log("test_card_weather: " + failures.length + " failed, " + pass + " passed");
    process.exit(1);
  }
  console.log("test_card_weather: ok — " + pass + " checks");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
