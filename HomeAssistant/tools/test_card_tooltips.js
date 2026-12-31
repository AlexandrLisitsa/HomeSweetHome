/**
 * Every meaningful element on every custom card has a tooltip in the house
 * format (docs/dashboard-tooltips.md, MANIFEST.md §8):
 *
 *     <Name> — <live state>
 *     <What it is or does.>
 *     E.g. <a concrete example>
 *     <optional: a limit or a non-obvious tap>
 *
 *     node HomeAssistant/tools/test_card_tooltips.js            fail on any miss
 *     node HomeAssistant/tools/test_card_tooltips.js --list     also print every tooltip
 *
 * Each card is rendered with the config the dashboards really use
 * (dashboards/*.json) against a fake `hass` in which every entity exists: a
 * plausible state by domain, overridden per card in FIXTURES where a card needs
 * more than that to draw everything. Then every element in scope is checked:
 *
 *   - in scope: anything you can tap or type into ([data-more], [data-act],
 *     [role=button], [role=switch], button, select, input, textarea), plus the
 *     read-only selectors each card lists in READ_ONLY;
 *   - its tooltip is its own `data-tip`, or else the nearest ancestor's (the
 *     card's tooltip box shows that one);
 *   - three or four lines, none over 90 characters, the third starting "E.g.".
 *
 * Every string in a card's HELP map is checked on its own as well (lines 2-4
 * of a tooltip: two or three lines, the second starting "E.g."), so a
 * description for a state the fixtures never draw is still held to the format.
 * A second `set hass` must leave every tooltip as it was: none may stack.
 *
 * The tooltips are drawn by the shared config/www/card-tip.js, never by a native
 * `title`: a browser closes a native tooltip the moment its text changes, and
 * line 1 carries a live state. So no rendered element may carry `title` or an
 * SVG <title>, every card must import the module at its current VERSION, and a tooltip
 * opened over a tile must stay open, with the new text, across a sensor
 * update -- on a card that patches in place and on one that redraws whole.
 *
 * Exit status is 0 when everything passes, 1 otherwise.
 */

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { WWW, Element, loadCard, mkHass, S } = require("./fake_dom");

const DASH = path.join(__dirname, "..", "dashboards");
const LIST = process.argv.includes("--list");
const MAX_LINE = 90;

const FILES = {
  "custom:floorplan-card": "floorplan-card.js",
  "custom:climate-console-card": "climate-console-card.js",
  "custom:powmr-inverter-console-card": "powmr-inverter-console-card.js",
  "custom:jkbms-battery-console-card": "jkbms-battery-console-card.js",
  "custom:dtek-shutdowns-card": "dtek-shutdowns-card.js",
  "custom:load-shedding-card": "load-shedding-card.js",
  "custom:p2s-printer-console-card": "p2s-printer-console-card.js",
  "custom:router-console-card": "router-console-card.js",
};

const INTERACTIVE = "[data-more], [data-act], [role=button], [role=switch], button, select, input, textarea";

/** Elements that show something without being tappable, per card. */
const READ_ONLY = {
  "powmr-inverter-console-card.js": [".tile", ".pill", ".erow", ".stat", ".t-state", ".ret", ".hname .w"],
  "jkbms-battery-console-card.js": [".meter", ".fcard", ".ttile", ".trow", ".stat"],
  "load-shedding-card.js": ["h1", ".tile", ".mark", ".st", "tbody tr"],
  "climate-console-card.js": [".badge", ".tile", ".well", ".row", ".fval", ".zone", ".vbox",
    ".st-v", ".ch-name", ".win", ".dial", ".dial-v", ".rmark", ".fine", "#bed-fan-fine",
    "#pur-fan-fine", ".fcard", ".cost-c", ".feat-l"],
  "dtek-shutdowns-card.js": [".eyebrow", ".ident", ".banner", "h1", ".reason", ".tile", ".c", ".bulb", ".dtot", ".dlit", ".lc-win", ".lc-stat",
    ".legend span", ".stamp", ".kv div", ".arc", ".ctr", ".tlname", ".blk"],
  "floorplan-card.js": [".badge", ".row .value", ".pct"],
  "p2s-printer-console-card.js": [".pill", ".doorchip", ".kv", ".slot", ".tag", ".vpbox", ".cambox", ".pct", ".pbar"],
  "router-console-card.js": [".pill", ".tile", ".plot"],
  "voltage-guard-console-card.js": [".tile-volt", ".tile-power", ".tile-state", ".gauge"],
  "air-purifier-console-card.js": [".pill", ".dial-card", ".tile", ".gauge-card", ".fcard", ".mwell"],
  "living-light-console-card.js": [".pill", ".pad"],
};

/** Selectors that are in scope by the rules above but exempt by the standard. */
const EXEMPT = {
  "powmr-inverter-console-card.js": [],
  "jkbms-battery-console-card.js": [],
  "load-shedding-card.js": [],
  "climate-console-card.js": [],
  "dtek-shutdowns-card.js": [],
  "floorplan-card.js": [],
  "p2s-printer-console-card.js": [],
  "router-console-card.js": [],
  "voltage-guard-console-card.js": [],
  "air-purifier-console-card.js": [],
  "living-light-console-card.js": [],
};

/**
 * Per-card state overrides on top of the domain defaults, so the card draws
 * its full layout. Return a map of entity id -> state object.
 */
const FIXTURES = {
  // A made-up address in the CGNAT range: the real one never goes in git.
  "router-console-card.js": () => ({
    "sensor.archer_c80_ac1900_mu_mimo_wi_fi_router_download_speed": S("2311.4", { unit_of_measurement: "KiB/s" }),
    "sensor.archer_c80_ac1900_mu_mimo_wi_fi_router_upload_speed": S("187.2", { unit_of_measurement: "KiB/s" }),
    "sensor.archer_c80_ac1900_mu_mimo_wi_fi_router_external_ip": S("100.64.0.10"),
  }),
  // A night charge two minutes into a grid return: both plans charging, so
  // the AC charge chip's sub-labels draw, and the pill's countdown runs.
  "powmr-inverter-console-card.js": () => {
    const until = new Date(Date.now() + 6 * 3600000).toISOString();
    return {
      "sensor.powmr_inverter_grid_voltage": S("231.4"),
      "binary_sensor.powmr_inverter_grid_voltage_in_range": S("on", {},
        { last_changed: new Date(Date.now() - 120000).toISOString() }),
      "sensor.jkbms_gateway_bms_power": S("1450"),
      "sensor.jkbms_gateway_bms_state_of_charge": S("62"),
      "select.powmr_inverter_max_ac_charge_current": S("30", { options: ["02", "10", "20", "30", "40", "50", "60"] }),
      "select.powmr_inverter_power_priority": S("Utility First", { options: ["Utility First", "Solar First", "SBU Battery"] }),
      "select.powmr_inverter_inverter_ac_input_mode": S("APL", { options: ["APL", "UPS"] }),
      "sensor.adaptive_charge_plan": S("charging", { current: 30, until: until, reason: "needs 21.5 A to be full by 06:30" }),
      "sensor.outage_pre_charge_plan": S("charging", { current: 30, until: until, reason: "filling within the night tariff" }),
    };
  },
  "jkbms-battery-console-card.js": () => ({}),
  // Mid-print: the camera, every HUD tag and the feeding slot draw.
  "p2s-printer-console-card.js": () => ({
    "sensor.p2s_print_status": S("running"),
    "sensor.p2s_print_progress": S("46"),
    "sensor.p2s_task_name": S("Cable clips x8"),
    "sensor.p2s_current_layer": S("66"),
    "sensor.p2s_total_layer_count": S("142"),
    "sensor.p2s_ams_1_tray_1": S("Generic PLA", { active: true, color: "#898989FF", empty: false,
      name: "Generic PLA", type: "PLA", remain: -1 }),
    "camera.p2s_camera": S("streaming", { entity_picture: "/api/camera_proxy/camera.p2s_camera?token=x" }),
  }),
  // The seeded rules (packages/load_shedding.yaml), with the hall A/C's +3°
  // step from docs/load-shedding.md, mid-outage at 61 %: the hall A/C stepped
  // down, the bedroom A/C about to, LED ambient held.
  "load-shedding-card.js": () => {
    const since = new Date(Date.now() - 40 * 60000).toISOString();
    return {
      "sensor.load_shedding_config": S("ok", { override_step: 10, warn_margin: 1, devices: [
        { id: "hall_ac", name: "Hall A/C", entity: "climate.daewoo_a_c", enabled: true,
          guard: { plug: "switch.0x70b3d52b600fddcb", running: "binary_sensor.a_c_running",
            online: "binary_sensor.ir_bridge_online" },
          steps: [{ soc: 80, action: "climate.adjust_temperature", data: { by: 3 } },
            { soc: 60, action: "climate.set_hvac_mode", data: { hvac_mode: "off" } }] },
        { id: "bedroom_ac", name: "Bedroom A/C", entity: "climate.153931629566331_climate", enabled: true,
          guard: { plug: "switch.0xa4c13820fe9ec412", running: "binary_sensor.bedroom_a_c_running" },
          steps: [{ soc: 60, action: "climate.set_hvac_mode", data: { hvac_mode: "off" } }] },
        { id: "led_ambient", name: "LED ambient", entity: "light.led_ambient", enabled: true,
          steps: [{ soc: 80, action: "light.turn_on", data: { brightness_pct: 30 } },
            { soc: 50, action: "light.turn_off", data: {} }] },
        { id: "fridge_plug", name: "Fridge", entity: "switch.fridge_plug", enabled: true,
          wait_idle: { sensor: "sensor.fridge_plug_power", below: 5 },
          steps: [{ soc: 45, action: "switch.turn_off", data: {} }] },
      ] }),
      "sensor.load_shedding": S("2", { loads: {
        hall_ac: { entity: "climate.daewoo_a_c", name: "Hall A/C", since: since, soc: 79, step_soc: 80,
          plug_cut: false, override_soc: null },
        led_ambient: { entity: "light.led_ambient", name: "LED ambient", since: since, soc: 79,
          step_soc: 80, plug_cut: false, override_soc: 70 },
      } }),
      "input_boolean.load_shedding_enabled": S("on"),
      "binary_sensor.house_on_battery": S("on"),
      "sensor.jkbms_gateway_bms_state_of_charge": S("61"),
      "sensor.battery_runtime_remaining": S("4.3"),
      "switch.fridge_plug": S("on", { friendly_name: "Fridge plug" }),
      "sensor.fridge_plug_power": S("40", { unit_of_measurement: "W" }),
    };
  },
  // A summer night on the night tariff: the hall A/C cooling with the room
  // above the setpoint, and the bedroom unit in Fan only, so its banner (and
  // the frozen dial it explains) draws. Rates are ac_tariffs.yaml's.
  "climate-console-card.js": () => {
    const bed = { hvac_modes: ["off", "auto", "cool", "heat", "dry", "fan_only"],
      fan_modes: ["silent", "low", "medium", "high", "full", "auto"], fan_mode: "low",
      swing_modes: ["off", "vertical", "horizontal", "both"], swing_mode: "off",
      current_temperature: 24.6, temperature: 23, min_temp: 16, max_temp: 30, target_temp_step: 0.5 };
    return {
      "climate.daewoo_a_c": S("cool", { hvac_modes: ["off", "cool", "heat", "heat_cool", "fan_only", "dry"],
        fan_modes: ["low", "mid", "high"], fan_mode: "mid", swing_modes: ["off", "on"], swing_mode: "off",
        current_temperature: 25.8, current_humidity: 52, temperature: 23, min_temp: 18, max_temp: 30,
        target_temp_step: 1 }),
      "climate.153931629566331_climate": S("fan_only", bed),
      "sensor.a_c_activity": S("Cooling"),
      "sensor.bedroom_a_c_activity": S("Fan only"),
      "sensor.153931629566331_indoor_temperature": S("24.6"),
      "sensor.153931629566331_indoor_humidity": S("48"),
      "sensor.electricity_tariff_zone": S("night"),
      "input_number.electricity_tariff_day": S("4.32", { min: 0, max: 100, step: 0.01 }),
      "input_number.electricity_tariff_night": S("2.16", { min: 0, max: 100, step: 0.01 }),
      "sensor.a_c_cost_today": S("11.23", { day_kwh: 1.2, night_kwh: 2.8, battery_kwh: 0.0 }),
      "fan.air_purifier": S("on", {
        preset_modes: ["Auto", "Sleep", "Favorite", "None"], preset_mode: "Auto",
        percentage: 100, speed_list: ["Level1", "Level2", "Level3"], supported_features: 57,
      }),
      "sensor.air_purifier_pm25": S("5.0", { unit_of_measurement: "μg/m³" }),
      "sensor.air_purifier_pm1": S("5", { unit_of_measurement: "μg/m³" }),
      "sensor.air_purifier_pm10": S("1", { unit_of_measurement: "μg/m³" }),
      "sensor.air_purifier_air_quality": S("excellent"),
      "sensor.air_purifier_temperature": S("22.7", { unit_of_measurement: "°C" }),
      "sensor.air_purifier_humidity": S("37.0", { unit_of_measurement: "%" }),
      "sensor.air_purifier_filter_life": S("100", { unit_of_measurement: "%" }),
      "sensor.air_purifier_filter_left_time": S("1", { unit_of_measurement: "hours" }),
      "sensor.air_purifier_filter_used_time": S("1", { unit_of_measurement: "hours" }),
      "sensor.air_purifier_motor_rpm": S("380.0", { unit_of_measurement: "rpm" }),
      "sensor.air_purifier_fault": S("no faults"),
      "select.air_purifier_favorite_level": S("11", {
        options: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"],
      }),
      "select.air_purifier_screen_brightness": S("Normal", { options: ["Dim", "Normal"] }),
      "switch.air_purifier_uv": S("on"),
      "switch.air_purifier_anion": S("on"),
      "switch.air_purifier_screen": S("on"),
      "switch.air_purifier_buzzer": S("on"),
      "switch.air_purifier_child_lock": S("off"),
    };
  },
  // DTEK's 29.09.2026 emergency notice while mains is present, with a live
  // recurring week (16 possible-outage hours and two half hours a day), a
  // drift warning, and a placeholder address -- MANIFEST.md §4.
  "dtek-shutdowns-card.js": () => {
    const now = Date.now();
    const day = "mmmmmFyyyyyySmmmmmmmmmmm";
    const week = [day, "mmmmmfyyyyyysnnnmmmmmmmm", day, day, day, day, day];
    return {
      "sensor.dtek_shutdowns": S("outage_emergency", {
        friendly_name: "DTEK shutdowns", address: "Example St, 1",
        queue: "3.1", queue_code: "GPV3.1", queues: ["GPV3.1"], multi_line: false,
        cek: false, voluntarily: false, outage_active: true, outage_type: "2",
        outage_reason: "Аварійні ремонтні роботи",
        outage_start: new Date(now - 36e5).toISOString(),
        outage_end: new Date(now + 72e5).toISOString(),
        outage_start_raw: "11:05 29.09.2026", outage_end_raw: "15:25 29.09.2026",
        street_outages: 1, street_houses: 288, updated_at: "14:01 29.09.2026",
        warnings: ["unknown outage type '3'"],
        schedule_in_effect: true, schedule_update: "17.10.2026 10:41",
        today: "yyyyyyyyyyyyysnnnyyyyyyy", tomorrow: null,
        next_outage_start: null, next_outage_end: null,
        week: week, week_in_effect: true, schedule_visible: false, hidden_reason: null,
        fetched_at: new Date(now).toISOString(), stale: false, error: null,
        banner_title: "Шановні клієнти!", banner_scope: "city", banner_emergency: true,
        banner_text: "За рішенням Укренерго запроваджено екстрені відключення по місту Дніпро.",
        banner_checked_at: new Date(now).toISOString(), banner_error: null,
        all_queues: {
          "1.1": { t: "nnnnnnyyyyyyyyyyyyyyyyyy", m: null, y: null },
          "3.1": { t: "yyyyyyyyyyyyysnnnyyyyyyy", m: null, y: null },
          "8.1": { t: "yyyyyyyynnnnyyyyyyyyyyyy", m: null, y: null },
          "14.1": { t: "yyyyyyyyyyyyyyyyynnnnyyy", m: null, y: "EmergencyShutdowns" },
        },
      }),
      "binary_sensor.dtek_emergency_shutdowns": S("on", {}),
      "binary_sensor.grid_down": S("off", {}),
      "binary_sensor.grid_outage_unscheduled": S("off", {}),
      "binary_sensor.dtek_data_stale": S("off", {}),
      // Today's light at the meter: the hero tile, and today's week row.
      "sensor.grid_light_today": S("14.3333", { friendly_name: "Grid light today",
        unit_of_measurement: "h", state_class: "measurement" }),
    };
  },
  // A dimmable lamp at 25 %, relays on/off only, readings with their units.
  "floorplan-card.js": (cfg) => {
    const out = {};
    (cfg.lights || []).forEach((l) => {
      if (!l.entity.startsWith("light.")) return;
      out[l.entity] = /relay/.test(l.entity) ? S("on", { supported_color_modes: ["onoff"] })
        : S("on", { supported_color_modes: ["brightness"], brightness: 64 });
    });
    (cfg.devices || []).forEach((d) => {
      if (d.entity.startsWith("fan.")) {
        out[d.entity] = S("on", { preset_mode: "Auto", percentage: 100 });
        if (d.value) out[d.value] = S("5", { unit_of_measurement: "μg/m³" });
        if (d.quality) out[d.quality] = S("excellent");
        if (d.rpm) out[d.rpm] = S("380", { unit_of_measurement: "rpm" });
        return;
      }
      if (d.value) out[d.value] = S("40", { unit_of_measurement: "W" });
      if (!d.entity.startsWith("sensor.")) return;
      out[d.entity] = /state_of_charge/.test(d.entity) ? S("80", { unit_of_measurement: "%" })
        : /download/.test(d.entity) ? S("12", { unit_of_measurement: "Mbit/s" })
          : S("450", { unit_of_measurement: "W" });
    });
    // One room too warm, so its tint and the band in its badge's tooltip show.
    (cfg.badges || []).forEach((b, i) => {
      out[b.entities[0]] = S(i ? "24.3" : "28.4", { unit_of_measurement: "°C" });
      if (b.entities[1]) out[b.entities[1]] = S("48", { unit_of_measurement: "%" });
    });
    // Someone in the hallway, so a presence sensor's "Detected" tooltip is checked.
    (cfg.presence || []).forEach((p, i) => { out[p.entity] = S(i ? "off" : "on", {}); });
    // The printer mid-job with its door open and its light on, so every note shows.
    (cfg.printers || []).forEach((p) => {
      Object.assign(out, {
        [p.entity]: S("running", {}), [p.online]: S("on", {}), [p.door]: S("on", {}), [p.light]: S("on", {}),
        [p.progress]: S("42", { unit_of_measurement: "%" }), [p.remaining]: S("1.2", { unit_of_measurement: "h" }),
        [p.bed]: S("65", { unit_of_measurement: "°C" }), [p.nozzle]: S("220", { unit_of_measurement: "°C" }),
      });
    });
    if (cfg.sun) out[cfg.sun] = S("above_horizon", { elevation: 25 });
    if (cfg.weather) {
      out[cfg.weather] = S("rainy", {
        temperature: 3.5, temperature_unit: "°C", humidity: 86,
        wind_speed: 13, wind_speed_unit: "km/h",
      });
    }
    // An outage: on battery with hours left, the LED strip stepped down and an
    // A/C plug cut by load shedding, so every outage tooltip is checked.
    const P = cfg.power;
    if (P) {
      const plug = (cfg.devices || []).find((d) => d.entity.startsWith("switch."));
      Object.assign(out, {
        [P.down]: S("on", {}),
        [P.returning]: S("off", {}),
        [P.grid]: S("0", { unit_of_measurement: "W" }),
        [P.battery_power]: S("-450", { unit_of_measurement: "W" }),
        [P.runtime]: S("3.4", { unit_of_measurement: "h" }),
        [P.priority]: S("SBU Battery", {}),
        [P.dtek_start]: S("unknown", {}),
        [P.dtek_end]: S("unknown", {}),
        [P.shedding]: S("2", { loads: {
          led: { entity: "light.led_ambient", step_soc: 80, override_soc: null, plug_cut: false },
          ac: { entity: "climate.x", plug: plug && plug.entity, plug_cut: true, step_soc: 60, override_soc: null },
        } }),
      });
    }
    Object.assign(out, {
      "light.living_room_ceiling_light": S("on", {
        supported_color_modes: ["color_temp", "xy"],
        color_mode: "color_temp",
        brightness: 153,
        color_temp_kelvin: 3200,
      }),
      "input_boolean.living_room_light_boost": S("off"),
      "input_boolean.freezer_voltage_protection": S("on"),
      "input_boolean.fridge_voltage_protection": S("on"),
      "input_number.freezer_stabilize_minutes": S("10"),
      "sensor.freezer_plug_voltage": S("215", { unit_of_measurement: "V" }),
      "sensor.fridge_plug_voltage": S("222", { unit_of_measurement: "V" }),
      "timer.freezer_voltage_stabilize": S("active", { finishes_at: new Date(Date.now() + 420000).toISOString() }),
      "sensor.voltage_protection": S("stabilizing", {
        devices: {
          freezer: { mode: "stabilizing", stabilize_ends_at: new Date(Date.now() + 420000).toISOString() },
          fridge: { mode: "idle" },
        },
      }),
    });
    return out;
  },
};

/* --- the fake house -------------------------------------------------------- */

const ON_DOMAINS = new Set(["switch", "light", "fan", "input_boolean", "binary_sensor", "automation", "script"]);

function defaultState(id) {
  const domain = id.split(".")[0];
  const name = id.split(".")[1].replace(/_/g, " ");
  const a = { friendly_name: name.charAt(0).toUpperCase() + name.slice(1) };
  if (ON_DOMAINS.has(domain)) return S("on", a);
  if (domain === "select" || domain === "input_select") return S("one", Object.assign(a, { options: ["one", "two"] }));
  if (domain === "climate") {
    return S("cool", Object.assign(a, { hvac_modes: ["off", "cool", "heat", "auto", "dry", "fan_only"],
      current_temperature: 24, temperature: 23, fan_mode: "auto", fan_modes: ["auto", "low", "medium", "high"],
      swing_mode: "off", swing_modes: ["off", "vertical", "horizontal", "both"], min_temp: 16, max_temp: 30 }));
  }
  if (domain === "input_number" || domain === "number") return S("50", Object.assign(a, { min: 0, max: 100, step: 1 }));
  if (domain === "input_text" || domain === "text") return S("", a);
  if (domain === "media_player") return S("playing", a);
  return S("12.5", a);
}

/** States where every entity id exists: the fixture's, or a default by domain. */
function house(overrides) {
  const fixed = Object.assign({}, overrides);
  Object.keys(fixed).forEach((k) => { if (fixed[k]) fixed[k].entity_id = k; });
  return new Proxy(fixed, {
    get: (t, k) => {
      if (typeof k !== "string") return t[k];
      if (k in t) return t[k];
      if (!/^[a-z_]+\.[a-z0-9_]+$/.test(k)) return undefined;
      t[k] = Object.assign(defaultState(k), { entity_id: k });
      return t[k];
    },
    has: (t, k) => typeof k === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(k) ? true : k in t,
  });
}

/* --- reading tooltips ------------------------------------------------------ */

function ownTip(el) {
  return el.hasAttribute("data-tip") ? el.getAttribute("data-tip") : null;
}

/** The tooltip a browser shows over `el`: its own, or the nearest ancestor's. */
function tipOf(el) {
  for (let n = el; n && n.nodeType === 1; n = n.parentNode) {
    const t = ownTip(n);
    if (t !== null && t !== "") return t;
  }
  return null;
}

function describe(el) {
  const bits = [el.localName];
  const cls = el.className;
  if (cls) bits.push("." + cls.trim().split(/\s+/).join("."));
  ["data-ref", "id", "data-more", "data-act", "data-ent", "data-key"].forEach((a) => {
    if (el.hasAttribute(a)) bits.push("[" + a + "=" + el.getAttribute(a) + "]");
  });
  const text = el.textContent.replace(/\s+/g, " ").trim();
  return bits.join("") + (text ? " \"" + text.slice(0, 30) + "\"" : "");
}

/** Problems with a full tooltip, or [] when it meets the format. */
function tipProblems(t) {
  if (t === null) return ["no tooltip"];
  const lines = t.split("\n");
  const out = [];
  if (lines.length < 3 || lines.length > 4) out.push(lines.length + " lines, want 3-4");
  if (!lines[0] || !lines[0].trim()) out.push("line 1 empty");
  if (lines.length > 1 && (!lines[1].trim() || /^E\.g\./.test(lines[1]))) out.push("line 2 is not a description");
  if (lines.length > 2 && !/^E\.g\. \S/.test(lines[2])) out.push("line 3 does not start \"E.g.\"");
  lines.forEach((l, i) => { if (l.length > MAX_LINE) out.push("line " + (i + 1) + " is " + l.length + " chars"); });
  return out;
}

/** Problems with one HELP entry: lines 2-4 of a tooltip. */
function helpProblems(h) {
  const lines = h.split("\n");
  const out = [];
  if (lines.length < 2 || lines.length > 3) out.push(lines.length + " lines, want 2-3");
  if (!lines[0].trim() || /^E\.g\./.test(lines[0])) out.push("first line is not a description");
  if (lines.length > 1 && !/^E\.g\. \S/.test(lines[1])) out.push("second line does not start \"E.g.\"");
  lines.forEach((l, i) => { if (l.length > MAX_LINE) out.push("line " + (i + 2) + " is " + l.length + " chars"); });
  return out;
}

/* --- runner ---------------------------------------------------------------- */

function cardConfigs() {
  const out = [];
  const walk = (o, where) => {
    if (Array.isArray(o)) { o.forEach((x) => walk(x, where)); return; }
    if (!o || typeof o !== "object") return;
    if (typeof o.type === "string" && FILES[o.type]) out.push({ cfg: o, where: where });
    Object.keys(o).forEach((k) => walk(o[k], where));
  };
  fs.readdirSync(DASH).filter((f) => /^lovelace\.dashboard_.*\.json$/.test(f)).sort().forEach((f) => {
    const views = JSON.parse(fs.readFileSync(path.join(DASH, f), "utf8")).data.config.views || [];
    views.forEach((v) => walk(v, f.replace(/^lovelace\.|\.json$/g, "") + "/" + (v.path || v.title)));
  });
  return out;
}

const failures = [];
let checked = 0;

function fail(where, what, problems) {
  failures.push(where + ": " + what + " -- " + problems.join("; "));
}

function inScope(root, file) {
  const sel = [INTERACTIVE].concat(READ_ONLY[file] || []).join(", ");
  const exempt = EXEMPT[file] && EXEMPT[file].length ? root.querySelectorAll(EXEMPT[file].join(", ")) : [];
  return root.querySelectorAll(sel).filter((el) => exempt.indexOf(el) < 0);
}

function checkCard(entry) {
  const file = FILES[entry.cfg.type];
  const where = entry.where + " " + file + (entry.cfg.tab ? "#" + entry.cfg.tab : "");
  const L = loadCard(file);
  const card = new L.Card();
  card.setConfig(entry.cfg);
  const states = house(FIXTURES[file](entry.cfg));
  card.hass = mkHass(states);
  L.flushTimers();
  const root = card.shadowRoot || card;

  root.querySelectorAll("[title], title").forEach((el) => {
    fail(where, describe(el), ["a native title: it closes on every update, use data-tip"]);
  });

  const els = inScope(root, file);
  const first = new Map();
  els.forEach((el) => {
    checked++;
    const t = tipOf(el);
    first.set(el, t);
    const p = tipProblems(t);
    if (p.length) fail(where, describe(el), p);
    if (LIST) console.log(where + "  " + describe(el) + "\n    " + String(t).replace(/\n/g, "\n    "));
  });

  card.hass = mkHass(states);
  L.flushTimers();
  inScope(root, file).forEach((el) => {
    if (!first.has(el)) return;
    const t = tipOf(el);
    if (t !== first.get(el)) fail(where, describe(el), ["tooltip changed on a re-patch with the same states: "
      + JSON.stringify(t)]);
  });
  return L;
}

const helpSeen = new Set();
function checkHelp(file, L) {
  if (helpSeen.has(file)) return;
  helpSeen.add(file);
  let help = null;
  try { help = vm.runInContext("typeof HELP === 'undefined' ? null : HELP", L.sandbox); } catch (e) { help = null; }
  if (!help) { fail(file, "HELP", ["the card has no HELP map"]); return; }
  Object.keys(help).forEach((k) => {
    if (typeof help[k] !== "string") return;
    checked++;
    const p = helpProblems(help[k]);
    if (p.length) fail(file, "HELP." + k, p);
  });
}

const entries = cardConfigs();
Object.values(FILES).forEach((f) => {
  if (!entries.some((e) => FILES[e.cfg.type] === f)) fail(f, "card", ["not used on any dashboard"]);
});
entries.forEach((e) => {
  try {
    checkHelp(FILES[e.cfg.type], checkCard(e));
  } catch (err) {
    fail(e.where + " " + FILES[e.cfg.type], "render", ["threw " + (err && err.stack)]);
  }
});

/* --- the tooltip box ------------------------------------------------------ */

const TIP_SRC = fs.readFileSync(path.join(WWW, "card-tip.js"), "utf8");
const TIP_VERSION = (TIP_SRC.match(/^export const VERSION = "([^"]+)";$/m) || [])[1];
checked++;
if (!TIP_VERSION) fail("card-tip.js", "VERSION", ["no `export const VERSION`"]);
Object.values(FILES).concat(["motion-console-card.js", "tv-console-card.js"]).forEach((f) => {
  const src = fs.readFileSync(path.join(WWW, f), "utf8");
  checked++;
  const m = src.match(/^import \{ cardTip \} from "\.\/card-tip\.js\?v=([^"]+)";$/m);
  if (!m) fail(f, "cardTip", ["does not import cardTip from ./card-tip.js"]);
  else if (m[1] !== TIP_VERSION) fail(f, "cardTip", ["imports card-tip.js?v=" + m[1] + ", but its VERSION is " + TIP_VERSION]);
  if (/function cardTip\(/.test(src)) fail(f, "cardTip", ["carries its own copy; import the shared one"]);
  if (src.indexOf("cardTip(this, this.shadowRoot);") < 0) fail(f, "cardTip", ["never started in the constructor"]);
});

/* Top-layer popover CSS overrides so UA [popover] styles never center or clip #card-tip. */
{
  const mustCss = [
    ["inset: auto", /inset:\s*auto\s*;/],
    ["margin: 0", /margin:\s*0\s*;/],
    ["overflow: visible", /overflow:\s*visible\s*;/],
    ["::backdrop", /#\$\{ID\}::backdrop\s*\{\s*display:\s*none\s*;\s*\}/],
  ];
  mustCss.forEach(([label, re]) => {
    checked++;
    if (!re.test(TIP_SRC)) fail("card-tip.js", "popover CSS", ["missing " + label]);
  });
}

/* Popover top-layer lifecycle: promote on open/switch, stay steady on live updates, hide on disconnect. */
{
  const calls = [];
  const body = new Element("body");
  const head = new Element("head");
  const timers = [];
  const observers = [];
  const addPopoverApi = (node) => {
    node._mockPopOpen = false;
    node.matches = (sel) => (sel === ":popover-open" ? node._mockPopOpen : false);
    node.showPopover = () => {
      calls.push(["show", node.getAttribute("popover"), node.style.display || ""]);
      node._mockPopOpen = true;
    };
    node.hidePopover = () => {
      calls.push(["hide", node.getAttribute("popover"), node.style.display || ""]);
      node._mockPopOpen = false;
    };
    return node;
  };
  const doc = {
    body,
    head,
    getElementById: (id) => body.querySelector("#" + id) || head.querySelector("#" + id),
    addEventListener: () => {},
    createElement: (t) => addPopoverApi(new Element(t)),
    createElementNS: (_ns, t) => new Element(t),
  };
  const sb = {
    document: doc,
    window: { innerWidth: 1280, innerHeight: 800 },
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => fn(),
    MutationObserver: class {
      constructor(cb) { this.cb = cb; this.observing = false; this.observeCalls = 0; observers.push(this); }
      observe() { this.observing = true; this.observeCalls++; }
      disconnect() { this.observing = false; this.disconnected = true; }
    },
  };
  vm.createContext(sb);
  vm.runInContext(TIP_SRC.replace(/^export /gm, "") + "\nthis.cardTip = cardTip;", sb);

  const mkHost = (tip1, tip2) => {
    const host = new Element("x-card");
    host.isConnected = true;
    const root = new Element("shadow-root");
    const t1 = new Element("div");
    t1.setAttribute("data-tip", tip1);
    root.appendChild(t1);
    let t2 = null;
    if (tip2) {
      t2 = new Element("div");
      t2.setAttribute("data-tip", tip2);
      root.appendChild(t2);
    }
    let hit = t1;
    root.elementFromPoint = () => hit;
    const ctl = sb.cardTip(host, root);
    const mo = observers[observers.length - 1];
    return { host, root, t1, t2, setHit: (n) => { hit = n; }, ctl, mo };
  };

  const c1 = mkHost("A — 1\nDesc\nE.g. x", "B — 2\nDesc\nE.g. y");
  const c2 = mkHost("C — 3\nDesc\nE.g. z");
  checked++;
  if (c1.mo.observeCalls !== 0 || c2.mo.observeCalls !== 0) {
    fail("card-tip.js", "lazy MutationObserver", ["expected 0 observe() calls before open, got " + JSON.stringify([c1.mo.observeCalls, c2.mo.observeCalls])]);
  }

  // 1. Open on c1.t1
  (c1.host._listeners.pointermove || []).forEach((fn) => fn({ pointerType: "mouse", clientX: 10, clientY: 10 }));
  if (timers.length) timers.pop()();
  const tipBox = doc.getElementById("card-tip");
  checked++;
  if (!c1.mo.observing || c1.mo.observeCalls !== 1) {
    fail("card-tip.js", "lazy MutationObserver open", ["expected mo.observe() once when tooltip opens"]);
  }
  checked++;
  if (!tipBox || tipBox.getAttribute("popover") !== "manual") {
    fail("card-tip.js", "popover attr", ["expected popover=\"manual\" on #card-tip"]);
  }
  checked++;
  if (!tipBox || !tipBox._mockPopOpen || tipBox.style.display !== "flex"
      || calls.length !== 1 || calls[0][0] !== "show" || calls[0][1] !== "manual") {
    fail("card-tip.js", "popover open", ["expected one showPopover() call and display=flex, got " + JSON.stringify(calls)]);
  }

  // 2. Live DOM update on the same element must not churn hide/show
  c1.t1.setAttribute("data-tip", "A — 2\nDesc\nE.g. x");
  c1.mo.cb();
  checked++;
  if (calls.length !== 1 || tipBox.getAttribute("data-text") !== "A — 2\nDesc\nE.g. x" || !tipBox._mockPopOpen) {
    fail("card-tip.js", "popover live update", ["expected no extra hide/show on same element, got " + JSON.stringify(calls)]);
  }

  // 3. Switching to another target element re-promotes via hide then show
  c1.setHit(c1.t2);
  (c1.host._listeners.pointermove || []).forEach((fn) => fn({ pointerType: "mouse", clientX: 20, clientY: 20 }));
  checked++;
  if (calls.length !== 3 || calls[1][0] !== "hide" || calls[2][0] !== "show" || !tipBox._mockPopOpen) {
    fail("card-tip.js", "popover switch element", ["expected hide then show on target switch, got " + JSON.stringify(calls)]);
  }

  // 4. Switching to a second card host (e.g. inside a modal) re-promotes via hide then show
  (c2.host._listeners.pointermove || []).forEach((fn) => fn({ pointerType: "mouse", clientX: 30, clientY: 30 }));
  if (timers.length) timers.pop()();
  checked++;
  if (calls.length !== 5 || calls[3][0] !== "hide" || calls[4][0] !== "show"
      || tipBox.getAttribute("data-text") !== "C — 3\nDesc\nE.g. z" || !tipBox._mockPopOpen) {
    fail("card-tip.js", "popover switch host", ["expected hide then show on host switch, got " + JSON.stringify(calls)]);
  }

  // 5. disconnect() hides the popover and leaves :popover-open false
  c2.ctl.disconnect();
  checked++;
  if (calls.length !== 6 || calls[5][0] !== "hide" || tipBox._mockPopOpen || tipBox.style.display !== "none" || !c2.mo.disconnected || c2.mo.observing) {
    fail("card-tip.js", "popover disconnect", ["expected hidePopover() and display=none, got " + JSON.stringify({ calls, popOpen: tipBox._mockPopOpen, display: tipBox.style.display })]);
  }
}

/* The parser that turns a data-tip string into the design's parts. */
{
  const sb = { document: undefined };
  vm.createContext(sb);
  vm.runInContext(TIP_SRC.replace(/^export /gm, "") + "\nthis.parseTip = parseTip;", sb);
  const cases = [
    ["Grid — 231.4 V · NOMINAL\nd\nE.g. e", { label: "Grid", value: "231.4 V", state: "NOMINAL", tone: "nominal" }],
    ["Grid — NO GRID\nd\nE.g. e", { label: "Grid", value: "", state: "NO GRID", tone: "fault" }],
    ["Grid — returning · APL\nd\nE.g. e", { value: "returning · APL", state: "" }],
    ["24 h\nd\nE.g. e", { label: "24 h", value: "", desc: "d", example: "e", note: "" }],
    ["P — on\nd\nE.g. e\nTap the icon: on or off.", { note: "Tap the icon: on or off.", noteKind: "tap" }],
    ["P — on\nd\nE.g. e\nCannot be on with Auto.", { noteKind: "rule" }],
  ];
  cases.forEach(([text, want]) => {
    checked++;
    const got = sb.parseTip(text);
    Object.keys(want).forEach((k) => {
      if (got[k] !== want[k]) fail("card-tip.js", "parseTip " + JSON.stringify(text), [k + " is " + JSON.stringify(got[k])]);
    });
  });
}

/**
 * Hover `sel` on `file`'s card, let the box open, change the house with
 * `change`, and check the box is still open and shows the element's new text.
 */
function hoverSurvivesUpdate(file, cfg, states, sel, change) {
  const where = file + " hover";
  const timers = [];
  let observed = null;
  const body = new Element("body");
  const doc = {
    body: body,
    head: null,
    getElementById: (id) => body.querySelector("#" + id),
    addEventListener: () => {},
    createElement: (t) => new Element(t),
    createElementNS: (_ns, t) => new Element(t),
  };
  const L = loadCard(file, {
    document: doc,
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    MutationObserver: class { constructor(cb) { observed = cb; } observe() {} },
  });
  const card = new L.Card();
  card.setConfig(cfg);
  card.hass = mkHass(house(states));
  L.flushTimers();
  const root = card.shadowRoot;
  root.elementFromPoint = () => root.querySelector(sel);
  checked++;
  if (!observed) { fail(where, sel, ["cardTip did not start"]); return; }
  (card._listeners.pointermove || []).forEach((fn) => fn({ pointerType: "mouse", clientX: 100, clientY: 100 }));
  if (timers.length) timers.pop()();
  const box = doc.getElementById("card-tip");
  const before = root.querySelector(sel) && root.querySelector(sel).getAttribute("data-tip");
  const shown = () => box.getAttribute("data-text");
  if (!box || box.style.display !== "flex" || shown() !== before) {
    fail(where, sel, ["the box did not open on hover with the element's text"]);
    return;
  }
  card.hass = mkHass(house(Object.assign({}, states, change)));
  L.flushTimers();
  observed();
  const after = root.querySelector(sel) && root.querySelector(sel).getAttribute("data-tip");
  if (after === before) { fail(where, sel, ["the change did not reach line 1; pick another"]); return; }
  if (box.style.display !== "flex") fail(where, sel, ["the box closed on a sensor update"]);
  else if (shown() !== after) fail(where, sel, ["the box kept the old text: " + JSON.stringify(shown())]);
  else if (box.querySelector(".ct-label").textContent !== after.split("\n")[0].split(" — ")[0]) {
    fail(where, sel, ["the header does not show the element's name"]);
  }
}

const cfgOf = (file) => (entries.find((e) => FILES[e.cfg.type] === file) || {}).cfg || {};
hoverSurvivesUpdate("powmr-inverter-console-card.js", cfgOf("powmr-inverter-console-card.js"),
  FIXTURES["powmr-inverter-console-card.js"](), ".tile.t-load",
  { "sensor.powmr_inverter_ac_output_power": S("1234") });
hoverSurvivesUpdate("load-shedding-card.js", cfgOf("load-shedding-card.js"),
  FIXTURES["load-shedding-card.js"](), ".tile",
  { "sensor.jkbms_gateway_bms_state_of_charge": S("47") });

// Verify interactive v2 region map + inspected queue mode tooltips on dtek-shutdowns-card.js.
{
  const L = loadCard("dtek-shutdowns-card.js");
  const card = new L.Card();
  card.setConfig({
    blocks: ["hero", "timeline", "week"],
    map_data: {
      version: 2,
      vb: [620, 400],
      dnipro_cam: { cx: 316.88, cy: 170.34, scale: 6.62 },
      raions: ["M0,0 L100,0 Z"],
      ob_rivers: ["M10,10 L100,10"],
      dn_rivers: ["M20,20 L80,20"],
      cities: [{ name: "Дніпро", x: 310, y: 200, tier: 1 }],
      hromadas: [
        { id: "h0", short: "Кам'янська", name: "Кам'янська міська громада", rayon: "Кам'янський", path: "M10,0 L30,0 L30,20 L10,20 Z", cx: 20, cy: 10, d: "8.1", s: { "8.1": 80, "14.1": 20 }, c: { "8.1": 4, "14.1": 1 }, n: 5 },
        { id: "h1", short: "Дніпровська", name: "Дніпровська міська громада", rayon: "Дніпровський", path: "M40,0 L60,0 L60,20 L40,20 Z", cx: 50, cy: 10, d: "14.1", s: { "14.1": 100 }, c: { "14.1": 4 }, n: 4 },
        { id: "h2", short: "Солонянська", name: "Солонянська громада", rayon: "Дніпровський", path: "M70,0 L90,0 L90,20 L70,20 Z", cx: 80, cy: 10, d: "3.1", s: { "3.1": 65, "8.1": 35 }, c: {}, n: 0 },
      ],
      districts: [
        { id: "d0", short: "Центральний", name: "Центральний район", bank: false, path: "M40,0 L60,0 L60,20 L40,20 Z", cx: 50, cy: 10, d: "14.1", s: { "14.1": 65, "3.1": 35 }, c: { "14.1": 6, "3.1": 3 }, n: 10 },
      ],
      quarters: [
        { id: "q0_0", name: "Центр", district: "Центральний", streets: "просп. Яворницького", path: "M45,5 L55,5 L55,15 L45,15 Z", cx: 50, cy: 10, d: "8.1", s: { "8.1": 100 }, c: { "8.1": 3 }, n: 3 },
      ],
    },
  });
  card.hass = mkHass(house(FIXTURES["dtek-shutdowns-card.js"]({})));
  L.flushTimers();
  const root = card.shadowRoot;
  if (root.querySelectorAll("[title], title").length) {
    fail("dtek-shutdowns-card.js#map-inspect", "title", ["native title rendered on map"]);
  }
  const pill8 = root.querySelector('.q-pill[data-val="8.1"]');
  if (pill8) pill8.click();
  inScope(root, "dtek-shutdowns-card.js").forEach((el) => {
    checked++;
    const p = tipProblems(tipOf(el));
    if (p.length) fail("dtek-shutdowns-card.js#map-inspect", describe(el), p);
  });
}

// Validate modal-only air-purifier-console-card.js (cardTip import/version, HELP map, scenarios, hover patch).
{
  const af = "air-purifier-console-card.js";
  const src = fs.readFileSync(path.join(WWW, af), "utf8");
  checked++;
  const m = src.match(/^import \{ cardTip \} from "\.\/card-tip\.js\?v=([^"]+)";$/m);
  if (!m) fail(af, "cardTip", ["does not import cardTip from ./card-tip.js"]);
  else if (m[1] !== TIP_VERSION) fail(af, "cardTip", ["imports card-tip.js?v=" + m[1] + ", but its VERSION is " + TIP_VERSION]);
  if (/function cardTip\(/.test(src)) fail(af, "cardTip", ["carries its own copy; import the shared one"]);
  if (src.indexOf("cardTip(this, this.shadowRoot);") < 0) fail(af, "cardTip", ["never started in the constructor"]);

  const { fire } = require("./fake_dom");
  const purStates = (over) => Object.assign({
    "fan.air_purifier": S("on", { preset_modes: ["Auto", "Sleep", "Favorite", "None"], preset_mode: "Auto", percentage: 100 }),
    "sensor.air_purifier_pm25": S("5.0", { unit_of_measurement: "μg/m³" }),
    "sensor.air_purifier_pm1": S("5", { unit_of_measurement: "μg/m³" }),
    "sensor.air_purifier_pm10": S("1", { unit_of_measurement: "μg/m³" }),
    "sensor.air_purifier_air_quality": S("excellent"),
    "sensor.air_purifier_temperature": S("22.7", { unit_of_measurement: "°C" }),
    "sensor.air_purifier_humidity": S("37", { unit_of_measurement: "%" }),
    "sensor.air_purifier_motor_rpm": S("380", { unit_of_measurement: "rpm" }),
    "sensor.air_purifier_filter_life": S("100", { unit_of_measurement: "%" }),
    "sensor.air_purifier_filter_left_time": S("1", { unit_of_measurement: "hours" }),
    "sensor.air_purifier_filter_used_time": S("1", { unit_of_measurement: "hours" }),
    "sensor.air_purifier_fault": S("no faults"),
    "select.air_purifier_favorite_level": S("11", { options: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11"] }),
    "select.air_purifier_screen_brightness": S("Normal", { options: ["Dim", "Normal"] }),
    "switch.air_purifier_uv": S("on"),
    "switch.air_purifier_anion": S("on"),
    "switch.air_purifier_screen": S("on"),
    "switch.air_purifier_buzzer": S("on"),
    "switch.air_purifier_child_lock": S("off"),
    "button.air_purifier_reset_filter": S("unknown"),
    "button.air_purifier_info": S("unknown"),
  }, over || {});

  const L = loadCard(af);
  checkHelp(af, L);
  const scenarios = [
    ["clean-auto", purStates(), (r) => { fire(r.querySelector("#drawerToggle"), "click"); }],
    ["low-filter-fault", purStates({
      "fan.air_purifier": S("on", { preset_mode: "None", percentage: 100 }),
      "sensor.air_purifier_pm25": S("96"),
      "sensor.air_purifier_air_quality": S("poor"),
      "sensor.air_purifier_filter_life": S("11"),
      "sensor.air_purifier_fault": S("Filter cover open"),
    }), null],
    ["off", purStates({ "fan.air_purifier": S("off"), "sensor.air_purifier_motor_rpm": S("0") }), null],
  ];
  scenarios.forEach(([label, stMap, act]) => {
    const SL = loadCard(af);
    const card = new SL.Card();
    card.setConfig({ dashboard: "/dashboard-climate/purifier" });
    const states = house(stMap);
    card.hass = mkHass(states);
    SL.flushTimers();
    const root = card.shadowRoot;
    if (act) act(root);
    root.querySelectorAll("[title], title").forEach((el) => {
      fail(af + "#" + label, describe(el), ["a native title: it closes on every update, use data-tip"]);
    });
    const els = inScope(root, af);
    const first = new Map();
    els.forEach((el) => {
      checked++;
      const t = tipOf(el);
      first.set(el, t);
      const p = tipProblems(t);
      if (p.length) fail(af + "#" + label, describe(el), p);
    });
    card.hass = mkHass(states);
    SL.flushTimers();
    inScope(root, af).forEach((el) => {
      if (!first.has(el)) return;
      const t = tipOf(el);
      if (t !== first.get(el)) fail(af + "#" + label, describe(el), ["tooltip changed on re-patch: " + JSON.stringify(t)]);
    });
    card.disconnectedCallback();
  });

  // Also check armed 2-step reset button tooltip without flushing its 4s auto-cancel timer
  {
    const SL = loadCard(af);
    const card = new SL.Card();
    card.setConfig({ dashboard: "/dashboard-climate/purifier" });
    const states = house(purStates());
    card.hass = mkHass(states);
    const root = card.shadowRoot;
    fire(root.querySelector("#drawerToggle"), "click");
    fire(root.querySelector("#btnReset"), "click");
    checked++;
    const p = tipProblems(tipOf(root.querySelector("#btnReset")));
    if (p.length) fail(af + "#reset-armed", "#btnReset", p);
    card.disconnectedCallback();
  }

  hoverSurvivesUpdate(af, { dashboard: "/dashboard-climate/purifier" }, purStates(), ".dial-card",
    { "sensor.air_purifier_pm25": S("18"), "sensor.air_purifier_air_quality": S("good") });
}

// Validate modal-only voltage-guard-console-card.js (module version, HELP map, all states, hover patch).
{
  const vf = "voltage-guard-console-card.js";
  const src = fs.readFileSync(path.join(WWW, vf), "utf8");
  checked++;
  const m = src.match(/^import \{ cardTip \} from "\.\/card-tip\.js\?v=([^"]+)";$/m);
  if (!m) fail(vf, "cardTip", ["does not import cardTip from ./card-tip.js"]);
  else if (m[1] !== TIP_VERSION) fail(vf, "cardTip", ["imports card-tip.js?v=" + m[1] + ", but its VERSION is " + TIP_VERSION]);
  if (/function cardTip\(/.test(src)) fail(vf, "cardTip", ["carries its own copy; import the shared one"]);
  if (src.indexOf("cardTip(this, this.shadowRoot);") < 0) fail(vf, "cardTip", ["never started in the constructor"]);

  const vgStates = (mode, plugState) => {
    const endIso = mode === "stabilizing" ? new Date(Date.now() + 300000).toISOString() : null;
    return {
      "input_boolean.freezer_voltage_protection": S("on"),
      "input_boolean.fridge_voltage_protection": S("on"),
      "switch.freezer_plug": S(plugState),
      "switch.fridge_plug": S(plugState),
      "sensor.freezer_plug_voltage": S(mode === "cut" ? "194" : "225", { unit_of_measurement: "V" }),
      "sensor.fridge_plug_voltage": S(mode === "cut" ? "180" : "225", { unit_of_measurement: "V" }),
      "sensor.freezer_plug_power": S(plugState === "off" ? "0" : "88", { unit_of_measurement: "W" }),
      "sensor.fridge_plug_power": S(plugState === "off" ? "0" : "60", { unit_of_measurement: "W" }),
      "input_number.freezer_cut_voltage": S("200"),
      "input_number.freezer_emergency_low_voltage": S("182"),
      "input_number.freezer_recover_voltage": S("207"),
      "input_number.freezer_recover_high_voltage": S("245"),
      "input_number.freezer_high_voltage": S("253"),
      "input_number.freezer_idle_power": S("5"),
      "input_number.freezer_stabilize_minutes": S("10"),
      "input_number.freezer_stall_power": S("250"),
      "input_number.freezer_long_off_hours": S("8"),
      "input_number.fridge_cut_voltage": S("185"),
      "input_number.fridge_emergency_low_voltage": S("172"),
      "input_number.fridge_recover_voltage": S("194"),
      "input_number.fridge_recover_high_voltage": S("245"),
      "input_number.fridge_high_voltage": S("253"),
      "input_number.fridge_idle_power": S("5"),
      "input_number.fridge_stabilize_minutes": S("10"),
      "input_number.fridge_long_off_hours": S("4"),
      "timer.freezer_voltage_stabilize": S(mode === "stabilizing" ? "active" : "idle", endIso ? { finishes_at: endIso } : {}),
      "timer.fridge_voltage_stabilize": S(mode === "stabilizing" ? "active" : "idle", endIso ? { finishes_at: endIso } : {}),
      "sensor.voltage_protection": S(mode === "idle" ? "ok" : mode, {
        devices: {
          freezer: { mode, reason: mode === "cut" ? "soft_low" : "", stabilize_ends_at: endIso },
          fridge: { mode, reason: mode === "cut" ? "soft_low" : "", stabilize_ends_at: endIso },
        },
      }),
    };
  };

  const L = loadCard(vf);
  checkHelp(vf, L);
  const scenarios = [
    ["freezer-idle", { device: "freezer" }, vgStates("idle", "on"), (r) => { r.querySelector(".drawer-toggle").click(); r.querySelector(".btn-power").click(); }],
    ["freezer-cut", { device: "freezer" }, vgStates("cut", "off"), null],
    ["freezer-stab", { device: "freezer" }, vgStates("stabilizing", "off"), null],
    ["freezer-over", { device: "freezer" }, vgStates("override", "on"), null],
    ["fridge-idle", { device: "fridge" }, vgStates("idle", "on"), (r) => { r.querySelector(".drawer-toggle").click(); }],
    ["fridge-cut", { device: "fridge" }, vgStates("cut", "off"), null],
  ];
  scenarios.forEach(([label, cfg, stMap, act]) => {
    const SL = loadCard(vf);
    const card = new SL.Card();
    card.setConfig(cfg);
    const states = house(stMap);
    card.hass = mkHass(states);
    SL.flushTimers();
    const root = card.shadowRoot;
    if (act) act(root);
    root.querySelectorAll("[title], title").forEach((el) => {
      fail(vf + "#" + label, describe(el), ["a native title: it closes on every update, use data-tip"]);
    });
    const els = inScope(root, vf);
    const first = new Map();
    els.forEach((el) => {
      checked++;
      const t = tipOf(el);
      first.set(el, t);
      const p = tipProblems(t);
      if (p.length) fail(vf + "#" + label, describe(el), p);
    });
    card.hass = mkHass(states);
    SL.flushTimers();
    inScope(root, vf).forEach((el) => {
      if (!first.has(el)) return;
      const t = tipOf(el);
      if (t !== first.get(el)) fail(vf + "#" + label, describe(el), ["tooltip changed on re-patch: " + JSON.stringify(t)]);
    });
    card.disconnectedCallback();
  });

  hoverSurvivesUpdate(vf, { device: "freezer" }, vgStates("idle", "on"), ".tile-volt",
    { "sensor.freezer_plug_voltage": S("215", { unit_of_measurement: "V" }) });
}

// Validate modal-only living-light-console-card.js (module version, HELP map, all states, hover patch).
{
  const lf = "living-light-console-card.js";
  const src = fs.readFileSync(path.join(WWW, lf), "utf8");
  checked++;
  const m = src.match(/^import \{ cardTip \} from "\.\/card-tip\.js\?v=([^"]+)";$/m);
  if (!m) fail(lf, "cardTip", ["does not import cardTip from ./card-tip.js"]);
  else if (m[1] !== TIP_VERSION) fail(lf, "cardTip", ["imports card-tip.js?v=" + m[1] + ", but its VERSION is " + TIP_VERSION]);
  if (/function cardTip\(/.test(src)) fail(lf, "cardTip", ["carries its own copy; import the shared one"]);
  if (src.indexOf("cardTip(this, this.shadowRoot);") < 0) fail(lf, "cardTip", ["never started in the constructor"]);

  const llStates = (onState, pct, kelvin, boost, preset) => ({
    "light.living_room_ceiling_light": onState
      ? S("on", {
        supported_color_modes: ["color_temp", "xy"],
        color_mode: "color_temp",
        brightness: Math.round((pct / 100) * 255),
        color_temp_kelvin: kelvin,
      })
      : S("off", { supported_color_modes: ["color_temp", "xy"] }),
    "input_boolean.living_room_light_boost": S(boost),
    "input_select.living_room_light_preset": S(preset, {
      options: ["Night", "Relax", "Normal", "Work", "Max", "Custom"],
    }),
  });
  const llCfg = {
    entity: "light.living_room_ceiling_light",
    boost_entity: "input_boolean.living_room_light_boost",
    preset_entity: "input_select.living_room_light_preset",
    preset_script: "living_room_light_apply_preset",
    cap_pct: 60,
  };

  const L = loadCard(lf);
  checkHelp(lf, L);
  const scenarios = [
    ["off", llCfg, llStates(false, 0, 3200, "off", "Normal")],
    ["on-capped-normal", llCfg, llStates(true, 60, 3200, "off", "Normal")],
    ["on-boost-max", llCfg, llStates(true, 100, 4000, "on", "Max")],
  ];
  scenarios.forEach(([label, cfg, stMap]) => {
    const SL = loadCard(lf);
    const card = new SL.Card();
    card.setConfig(cfg);
    const states = house(stMap);
    card.hass = mkHass(states);
    SL.flushTimers();
    const root = card.shadowRoot;
    root.querySelectorAll("[title], title").forEach((el) => {
      fail(lf + "#" + label, describe(el), ["a native title: it closes on every update, use data-tip"]);
    });
    const els = inScope(root, lf);
    const first = new Map();
    els.forEach((el) => {
      checked++;
      const t = tipOf(el);
      first.set(el, t);
      const p = tipProblems(t);
      if (p.length) fail(lf + "#" + label, describe(el), p);
    });
    card.hass = mkHass(states);
    SL.flushTimers();
    inScope(root, lf).forEach((el) => {
      if (!first.has(el)) return;
      const t = tipOf(el);
      if (t !== first.get(el)) fail(lf + "#" + label, describe(el), ["tooltip changed on re-patch: " + JSON.stringify(t)]);
    });
    card.disconnectedCallback();
  });

  hoverSurvivesUpdate(lf, llCfg, llStates(true, 60, 3200, "off", "Normal"), ".pill",
    { "light.living_room_ceiling_light": S("on", { color_mode: "color_temp", brightness: 77, color_temp_kelvin: 2700 }) });
}

if (failures.length) {
  console.log("test_card_tooltips: " + failures.length + " problem(s) in " + checked + " checks");
  failures.forEach((f) => console.log("  FAIL " + f));
  process.exit(1);
}
console.log("test_card_tooltips: ok — " + checked + " tooltips checked");
