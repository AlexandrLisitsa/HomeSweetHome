/**
 * Air Purifier Console Card (v1.1.0)
 *
 * Compact floor-plan modal card for the bedroom Xiaomi / Mijia Smart Air
 * Purifier 6 (xiaomi.airp.mb5 over local LAN). Mirrors voltage-guard-console-card
 * in density and visual language so it fits cleanly inside floorplan-card's
 * compact <dialog>.
 *
 * Config:
 *   type: custom:air-purifier-console-card
 *   dashboard: /dashboard-climate/purifier
 */
import { cardTip } from "./card-tip.js?v=1.0.0";
import { ramp, rampCss } from "./card-ramp.js?v=1.0.0";

const CARD = "air-purifier-console-card";
const VERSION = "1.1.0";

const AQI_EDGES = [
  [16, "#4AD6C0", "#5BD48A"],
  [40, "#5BD48A", "#E3B341"],
  [72, "#E3B341", "#F2664A"],
];
const AQI_FADE = 8;

function hexToRgb(hex) {
  return [
    parseInt(hex.substr(1, 2), 16),
    parseInt(hex.substr(3, 2), 16),
    parseInt(hex.substr(5, 2), 16),
  ];
}

const DEFAULTS = {
  name: "Bedroom Air Purifier",
  subtitle: "Xiaomi Smart Air Purifier 6 · Local LAN",
  dashboard: "/dashboard-climate/purifier",
  fan: "fan.air_purifier",
  pm25: "sensor.air_purifier_pm25",
  pm1: "sensor.air_purifier_pm1",
  pm10: "sensor.air_purifier_pm10",
  aqi: "sensor.air_purifier_air_quality",
  temp: "sensor.air_purifier_temperature",
  hum: "sensor.air_purifier_humidity",
  rpm: "sensor.air_purifier_motor_rpm",
  filter: "sensor.air_purifier_filter_life",
  filter_left: "sensor.air_purifier_filter_left_time",
  filter_used: "sensor.air_purifier_filter_used_time",
  fault: "sensor.air_purifier_fault",
  fav_level: "select.air_purifier_favorite_level",
  brightness: "select.air_purifier_screen_brightness",
  uv: "switch.air_purifier_uv",
  anion: "switch.air_purifier_anion",
  screen: "switch.air_purifier_screen",
  buzzer: "switch.air_purifier_buzzer",
  child_lock: "switch.air_purifier_child_lock",
  reset_filter: "button.air_purifier_reset_filter",
  info: "button.air_purifier_info",
};

const AQI_META = {
  excellent: {
    label: "Excellent",
    c: "#4ad6c0",
    soft: "rgba(74, 214, 192, 0.14)",
    edge: "rgba(74, 214, 192, 0.44)",
    glow: "rgba(74, 214, 192, 0.35)",
  },
  good: {
    label: "Good",
    c: "#5bd48a",
    soft: "rgba(91, 212, 138, 0.14)",
    edge: "rgba(91, 212, 138, 0.44)",
    glow: "rgba(91, 212, 138, 0.35)",
  },
  moderate: {
    label: "Moderate",
    c: "#e3b341",
    soft: "rgba(227, 179, 65, 0.15)",
    edge: "rgba(227, 179, 65, 0.46)",
    glow: "rgba(227, 179, 65, 0.35)",
  },
  poor: {
    label: "Poor",
    c: "#f2664a",
    soft: "rgba(242, 102, 74, 0.16)",
    edge: "rgba(242, 102, 74, 0.48)",
    glow: "rgba(242, 102, 74, 0.38)",
  },
};

const MODES = [
  ["Auto", "Auto"],
  ["Sleep", "Sleep"],
  ["Favorite", "Favorite"],
  ["None", "Manual"],
];

const SPEEDS = [
  [33, "Level 1 · 33%"],
  [67, "Level 2 · 67%"],
  [100, "Level 3 · 100%"],
];

const FEATURES = [
  ["uv", "UV Lamp", "feat_uv"],
  ["anion", "Ionizer", "feat_anion"],
  ["buzzer", "Buzzer", "feat_buzzer"],
  ["child_lock", "Child Lock", "feat_child_lock"],
];

const SCREENS = ["Off", "Dim", "Normal"];

const HELP = {
  brand:
    "Xiaomi Smart Air Purifier 6 over local LAN (UDP miio).\n"
    + "E.g. Auto keeps fan quiet near 380 rpm until PM2.5 climbs.\n"
    + "Tap: opens fan.air_purifier history and controls.",
  pill:
    "Current operating mode combined with device AQI category.\n"
    + "E.g. Auto · Excellent when PM2.5 stays at or below 12 μg/m³.",
  power:
    "Turns the bedroom air purifier fan on or off over the LAN.\n"
    + "E.g. Off stops the motor while particle sensors stay awake.\n"
    + "Tap: toggles power.",
  banner:
    "Active alert from the purifier: offline, fault, or low filter.\n"
    + "E.g. replace HEPA cartridge once filter life drops below 15 %.",
  dial:
    "Live PM2.5 reading (μg/m³) with gradient arc and RPM-paced halo.\n"
    + "E.g. 5 μg/m³ is Excellent mint; 76+ turns Poor coral.\n"
    + "Tap: opens PM2.5 sensor history.",
  pm1:
    "Ultrafine particles (<= 1 μm), including smoke and printer fumes.\n"
    + "E.g. rises first when the 3D printer door opens after PETG/ABS.\n"
    + "Tap: opens PM1 sensor history.",
  pm10:
    "Coarser dust and pollen particles (<= 10 μm).\n"
    + "E.g. climbs when bedding is shaken or a window opens wide.\n"
    + "Tap: opens PM10 sensor history.",
  climate:
    "Air temperature and relative humidity measured at the purifier.\n"
    + "E.g. 22.7 °C · 37 % right next to the bedroom chest cabinet.\n"
    + "Tap: opens temperature sensor history.",
  rpm:
    "Live brushless fan motor speed in revolutions per minute.\n"
    + "E.g. ~380 rpm in quiet Auto idle; up to ~1500 rpm on Level 3.\n"
    + "Tap: opens motor RPM history.",
  gauge:
    "Shows Excellent, Good, Moderate, and Poor PM2.5 density bands.\n"
    + "E.g. white needle inside mint Excellent means <= 12 μg/m³.",
  mode:
    "Selects purifier operating mode over local LAN.\n"
    + "E.g. Sleep stays silent; Favorite uses the 0–11 speed curve.\n"
    + "Tap: switches to this preset.",
  speed:
    "Sets fixed manual fan percentage (33 %, 67 %, or 100 %).\n"
    + "E.g. Level 3 clears 3D printer odors or heavy dust quickly.\n"
    + "Tap: sets manual fan speed.",
  fav_step:
    "Steps Favorite speed (0–11) by 1 and switches to Favorite mode.\n"
    + "E.g. raise from level 5 to 6 for extra flow without full noise.\n"
    + "Tap: steps Favorite level.",
  fav_slider:
    "Fine speed level (0–11) for Favorite mode.\n"
    + "E.g. level 7 runs near 1050 rpm for steady bedroom circulation.\n"
    + "Drag and release to apply.",
  feat_uv:
    "Toggles internal UVC lamp that sanitises air passing the filter.\n"
    + "E.g. keep ON during occupancy; light stays shielded inside.\n"
    + "Tap: toggles UV sterilization.",
  feat_anion:
    "Toggles negative-ion generator alongside HEPA filtration.\n"
    + "E.g. helps suspended fine dust settle and freshen bedroom air.\n"
    + "Tap: toggles ionizer.",
  feat_buzzer:
    "Toggles audible beep played on button presses and mode changes.\n"
    + "E.g. turn OFF overnight so HA automations switch silently.\n"
    + "Tap: toggles prompt tone.",
  feat_child_lock:
    "Locks physical touch buttons on the purifier body and OLED ring.\n"
    + "E.g. turn ON to prevent pets or accidental brushes changing mode.\n"
    + "Tap: toggles child lock.",
  screen:
    "Sets front OLED display state (Off, Dim, or Normal brightness).\n"
    + "E.g. choose Off at bedtime to remove all light from the cabinet.\n"
    + "Tap: applies screen state.",
  drawer:
    "Shows HEPA + carbon filter life, fault status, and maintenance.\n"
    + "E.g. expand to check hours used or reset a newly fitted filter.\n"
    + "Tap: expands or collapses drawer.",
  filter_card:
    "Remaining HEPA + activated carbon filter cartridge life (%).\n"
    + "E.g. 100 % when new; plan replacement once it drops below 15 %.\n"
    + "Tap: opens filter life history.",
  used_time:
    "Accumulated operating hours logged on the current filter.\n"
    + "E.g. counts upward from 0 h until Filter reset is confirmed.\n"
    + "Tap: opens used-hours sensor.",
  left_time:
    "Estimated remaining filter hours (starts at 1 h until calibrated).\n"
    + "E.g. grows more accurate after a few days of runtime data.\n"
    + "Tap: opens remaining-hours sensor.",
  fault:
    "Hardware or filter-door fault reported by the purifier.\n"
    + "E.g. OK when clear; names fan jam or open cover in red.\n"
    + "Tap: opens fault sensor history.",
  refresh:
    "Asks the purifier to refresh diagnostic properties over LAN.\n"
    + "E.g. tap after reseating the rear filter cover or clearing dust.\n"
    + "Tap: sends diagnostic refresh.",
  reset_step1:
    "Resets filter life counter back to 100 % with 2-step safeguard.\n"
    + "E.g. use only right after installing a fresh filter cartridge.\n"
    + "Tap: arms reset for 4 seconds.",
  reset_step2:
    "Second tap sends filter reset to the purifier immediately.\n"
    + "E.g. wait 4 seconds to cancel if you tapped by mistake.\n"
    + "Tap now to confirm filter reset.",
  full_tab:
    "Opens the full Climate Air Purifier view with PM2.5/PM1 charts.\n"
    + "E.g. inspect 24 h or 7 d particle spikes during 3D printing.\n"
    + "Tap: closes modal and jumps to tab.",
};

const STYLE = `
  *, *::before, *::after { box-sizing: border-box; }
  :host {
    display: block;
    --pm-bg: #11151d;
    --pm-panel: #181e29;
    --pm-tile: #141a24;
    --pm-line: rgba(255, 255, 255, 0.08);
    --pm-ink: #eef2f8;
    --pm-mute: #8b95a7;
    --pm-acc: #4ad6c0;
    --pm-soft: rgba(74, 214, 192, 0.14);
    --pm-edge: rgba(74, 214, 192, 0.44);
    --pm-glow: rgba(74, 214, 192, 0.35);
    --pm-ok: #46b978;
    --pm-warn: #ffa600;
    --pm-bad: #e05252;
    font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
    color: var(--pm-ink);
  }
  ha-card {
    background: var(--pm-bg) !important;
    --ha-card-background: var(--pm-bg);
    --ha-card-border-color: var(--pm-line);
    --ha-card-border-radius: 14px;
    --ha-card-box-shadow: none;
    color: var(--pm-ink);
    border: 1px solid var(--pm-line);
    border-radius: 14px;
    padding: 16px;
    box-shadow: none;
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-right: 40px;
    margin-bottom: 14px;
  }
  .title-wrap {
    min-width: 0;
    cursor: pointer;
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
    background: var(--pm-acc);
    box-shadow: 0 0 8px var(--pm-glow);
    flex-shrink: 0;
    transition: background 0.25s ease, box-shadow 0.25s ease;
  }
  ha-card[data-off="1"] .dot,
  ha-card[data-dead="1"] .dot {
    background: #64748b;
    box-shadow: none;
  }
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
    color: var(--pm-mute);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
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
    border: 1px solid var(--pm-edge);
    background: var(--pm-soft);
    color: var(--pm-acc);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  ha-card[data-off="1"] .pill,
  ha-card[data-dead="1"] .pill {
    border-color: var(--pm-line);
    background: rgba(255, 255, 255, 0.05);
    color: var(--pm-mute);
  }
  .pwr-sw {
    position: relative;
    width: 40px;
    height: 22px;
    border-radius: 999px;
    border: 1px solid var(--pm-line);
    background: rgba(255, 255, 255, 0.1);
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
    padding: 0;
    flex-shrink: 0;
  }
  .pwr-sw::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #ffffff;
    transition: transform 0.15s ease;
  }
  .pwr-sw.on {
    background: var(--pm-acc);
    border-color: var(--pm-acc);
  }
  .pwr-sw.on::after {
    transform: translateX(18px);
  }
  ha-card[data-dead="1"] .pwr-sw,
  ha-card[data-dead="1"] .ctl-panel {
    opacity: 0.45;
  }

  .banner {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    border-radius: 10px;
    margin-bottom: 12px;
    font-size: 12px;
    line-height: 1.35;
    border: 1px solid rgba(255, 166, 0, 0.38);
    background: rgba(255, 166, 0, 0.12);
    color: #fde68a;
  }
  .banner.bad {
    border-color: rgba(224, 82, 82, 0.45);
    background: rgba(224, 82, 82, 0.14);
    color: #fecaca;
  }
  .banner.hidden { display: none; }
  .banner-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
    flex-shrink: 0;
  }

  .hero-row {
    display: grid;
    grid-template-columns: 164px 1fr;
    gap: 12px;
    margin-bottom: 12px;
    align-items: stretch;
  }
  .dial-card {
    position: relative;
    background: var(--pm-panel);
    border: 1px solid var(--pm-line);
    border-radius: 12px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    cursor: pointer;
  }
  .dial-card::before {
    content: "";
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 50% 45%, var(--pm-soft), transparent 72%);
    pointer-events: none;
    transition: opacity 0.3s ease;
  }
  ha-card[data-off="1"] .dial-card::before,
  ha-card[data-dead="1"] .dial-card::before {
    opacity: 0.2;
  }
  .dial-box {
    position: relative;
    width: 140px;
    height: 140px;
  }
  .dial-box svg {
    width: 100%;
    height: 100%;
    display: block;
    overflow: visible;
  }
  .fx-ring {
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    transition: opacity 0.35s ease;
  }
  .fx-ring.on {
    opacity: 0.65;
    animation: purSpin var(--spin-s, 14s) linear infinite;
  }
  @keyframes purSpin {
    to { transform: rotate(360deg); }
  }
  .dial-c {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 0 14%;
  }
  .dial-k {
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--pm-acc);
    margin-bottom: 1px;
  }
  ha-card[data-off="1"] .dial-k,
  ha-card[data-dead="1"] .dial-k { color: var(--pm-mute); }
  .dial-vrow {
    display: flex;
    align-items: baseline;
    gap: 2px;
  }
  .dial-v {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 34px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
  }
  .dial-u {
    font-size: 10.5px;
    color: var(--pm-mute);
    align-self: flex-start;
    margin-top: 3px;
  }
  .dial-sub {
    font-size: 11px;
    color: var(--pm-mute);
    margin-top: 4px;
  }

  .tiles-2x2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .tile {
    background: var(--pm-panel);
    border: 1px solid var(--pm-line);
    border-radius: 10px;
    padding: 10px 11px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    cursor: pointer;
    transition: border-color 0.15s ease;
  }
  .tile:hover { border-color: rgba(255, 255, 255, 0.2); }
  .tile-k {
    font-size: 10.5px;
    color: var(--pm-mute);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin-bottom: 4px;
  }
  .tile-v {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 18px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
  }
  .tile-s {
    margin-top: 3px;
    font-size: 11px;
    color: var(--pm-mute);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .gauge-card {
    background: var(--pm-panel);
    border: 1px solid var(--pm-line);
    border-radius: 10px;
    padding: 11px 12px;
    margin-bottom: 12px;
  }
  .gauge-head {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: var(--pm-mute);
    margin-bottom: 7px;
  }
  .gauge-wrap {
    position: relative;
    padding: 5px 0 16px;
  }
  .gauge-track {
    height: 10px;
    border-radius: 999px;
    background: ${rampCss(AQI_EDGES, AQI_FADE)};
    opacity: 0.88;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  }
  .needle {
    position: absolute;
    top: 1px;
    width: 3px;
    height: 18px;
    border-radius: 2px;
    background: #ffffff;
    box-shadow: 0 0 8px rgba(255, 255, 255, 0.9);
    transform: translateX(-50%);
    transition: left 0.25s ease;
    pointer-events: none;
  }
  .needle.hidden { display: none; }
  .ticks {
    position: relative;
    height: 13px;
    margin-top: 3px;
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    color: var(--pm-mute);
  }
  .tick-lbl {
    position: absolute;
    transform: translateX(-50%);
    white-space: nowrap;
  }
  .tick-lbl.first { transform: translateX(0); }
  .tick-lbl.last { transform: translateX(-100%); }

  .ctl-panel {
    background: var(--pm-panel);
    border: 1px solid var(--pm-line);
    border-radius: 10px;
    padding: 12px;
    margin-bottom: 12px;
    display: flex;
    flex-direction: column;
    gap: 11px;
    transition: opacity 0.2s ease;
  }
  ha-card[data-off="1"] .ctl-panel { opacity: 0.65; }
  .ctl-hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
  }
  .ctl-lbl {
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--pm-mute);
  }
  .ctl-meta {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 11.5px;
    color: var(--pm-mute);
  }

  .seg-4 {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .seg-3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px;
    padding: 4px;
    background: var(--pm-tile);
    border: 1px solid var(--pm-line);
    border-radius: 10px;
  }
  .pill-btn {
    appearance: none;
    border: 1px solid var(--pm-line);
    background: var(--pm-tile);
    color: var(--pm-mute);
    border-radius: 9px;
    padding: 8px 6px;
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.15s ease;
    text-align: center;
  }
  .pill-btn:hover { color: var(--pm-ink); border-color: rgba(255, 255, 255, 0.18); }
  .pill-btn.active {
    background: var(--pm-soft);
    border-color: var(--pm-edge);
    color: var(--pm-acc);
  }

  .seg-item {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--pm-mute);
    border-radius: 7px;
    padding: 7px 6px;
    font-family: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
    text-align: center;
  }
  .seg-item:hover { color: var(--pm-ink); }
  .seg-item.active {
    background: var(--pm-soft);
    color: var(--pm-acc);
  }

  .fav-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .step-btn {
    appearance: none;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    border: 1px solid var(--pm-line);
    background: var(--pm-tile);
    color: var(--pm-ink);
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  .step-btn:hover { background: #202838; }
  .fav-range {
    -webkit-appearance: none;
    appearance: none;
    flex: 1;
    height: 6px;
    border-radius: 999px;
    background: #232c3b;
    outline: none;
    cursor: pointer;
  }
  .fav-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid var(--pm-bg);
    box-shadow: 0 0 6px var(--pm-glow);
    cursor: grab;
  }
  .fav-range::-moz-range-thumb {
    width: 15px;
    height: 15px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid var(--pm-bg);
    box-shadow: 0 0 6px var(--pm-glow);
    cursor: grab;
  }

  .feat-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 10px;
  }
  .feat-btn {
    appearance: none;
    background: var(--pm-panel);
    border: 1px solid var(--pm-line);
    border-radius: 10px;
    padding: 9px 8px;
    color: var(--pm-mute);
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    transition: all 0.15s ease;
    text-align: left;
  }
  .feat-btn:hover { border-color: rgba(255, 255, 255, 0.18); color: var(--pm-ink); }
  .feat-btn.on {
    background: var(--pm-soft);
    border-color: var(--pm-edge);
    color: var(--pm-ink);
  }
  .feat-top {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .mini-pill {
    width: 24px;
    height: 13px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.14);
    position: relative;
    transition: background 0.15s ease;
  }
  .mini-pill::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #ffffff;
    transition: transform 0.15s ease;
  }
  .feat-btn.on .mini-pill { background: var(--pm-acc); }
  .feat-btn.on .mini-pill::after { transform: translateX(11px); }
  .feat-state {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 10px;
    color: var(--pm-mute);
  }
  .feat-btn.on .feat-state { color: var(--pm-acc); }

  .screen-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    background: var(--pm-panel);
    border: 1px solid var(--pm-line);
    border-radius: 10px;
    padding: 8px 11px;
    margin-bottom: 12px;
  }
  .screen-row .seg-3 {
    flex: 0 0 210px;
    padding: 3px;
  }
  .screen-row .seg-item { padding: 5px 6px; font-size: 11.5px; }

  .drawer {
    border-top: 1px solid var(--pm-line);
    padding-top: 10px;
  }
  .drawer-toggle {
    appearance: none;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: transparent;
    border: 0;
    color: var(--pm-mute);
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    padding: 4px 2px;
    cursor: pointer;
  }
  .drawer-toggle:hover { color: var(--pm-ink); }
  .drawer-summary {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .drawer-body {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .drawer-body.hidden { display: none; }
  .fcard {
    background: var(--pm-tile);
    border: 1px solid var(--pm-line);
    border-radius: 10px;
    padding: 10px 12px;
    cursor: pointer;
  }
  .fcard:hover { border-color: rgba(255, 255, 255, 0.2); }
  .fcard-hd {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 12px;
    margin-bottom: 7px;
  }
  .fbar {
    height: 7px;
    border-radius: 999px;
    background: #222834;
    overflow: hidden;
  }
  .fbar > div {
    height: 100%;
    border-radius: 999px;
    transition: width 0.3s ease, background 0.25s ease;
  }
  .maint-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .mwell {
    background: var(--pm-tile);
    border: 1px solid var(--pm-line);
    border-radius: 8px;
    padding: 7px 9px;
    cursor: pointer;
  }
  .mwell:hover { border-color: rgba(255, 255, 255, 0.2); }
  .mwell-k { font-size: 10.5px; color: var(--pm-mute); }
  .mwell-v {
    font-family: "IBM Plex Mono", ui-monospace, monospace;
    font-size: 13px;
    font-weight: 600;
    margin-top: 2px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  button.btn {
    flex: 1 1 auto;
    min-height: 34px;
    border-radius: 9px;
    border: 1px solid var(--pm-line);
    background: var(--pm-tile);
    color: var(--pm-ink);
    font-family: inherit;
    font-size: 12px;
    font-weight: 500;
    padding: 7px 10px;
    cursor: pointer;
    transition: background 0.15s ease, border-color 0.15s ease;
  }
  button.btn:hover { background: #202838; }
  button.btn.confirm {
    background: rgba(224, 82, 82, 0.22);
    border-color: rgba(224, 82, 82, 0.65);
    color: #fecaca;
  }
  button.btn.primary {
    background: var(--pm-soft);
    border-color: var(--pm-edge);
    color: var(--pm-acc);
  }

  @media (prefers-reduced-motion: reduce) {
    .fx-ring.on { animation: none !important; }
  }
  @media (max-width: 540px) {
    ha-card { padding: 12px; }
    .head { padding-right: 34px; gap: 8px; margin-bottom: 10px; }
    .title { font-size: 14px; }
    .sub { font-size: 11px; margin-left: 16px; }
    .head-right { gap: 7px; }
    .pill { font-size: 10px; padding: 3px 7px; }
    .pwr-sw { width: 36px; height: 20px; }
    .pwr-sw::after { width: 14px; height: 14px; }
    .pwr-sw.on::after { transform: translateX(16px); }
    .hero-row { grid-template-columns: 118px 1fr; gap: 8px; margin-bottom: 10px; }
    .dial-card { padding: 6px; }
    .dial-box { width: 104px; height: 104px; }
    .dial-k { font-size: 9.5px; }
    .dial-v { font-size: 25px; }
    .dial-u { font-size: 9px; margin-top: 2px; }
    .dial-sub { font-size: 9.5px; margin-top: 2px; }
    .tiles-2x2 { gap: 6px; }
    .tile { padding: 7px 8px; }
    .tile-k { font-size: 9.5px; margin-bottom: 2px; }
    .tile-v { font-size: 14px; }
    .tile-s { font-size: 10px; margin-top: 2px; }
    .gauge-card { padding: 9px 10px; margin-bottom: 10px; }
    .ctl-panel { padding: 10px; gap: 9px; margin-bottom: 10px; }
    .pill-btn { padding: 7px 4px; font-size: 11.5px; }
    .seg-item { padding: 6px 3px; font-size: 10.5px; white-space: nowrap; }
    .feat-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; margin-bottom: 8px; }
    .feat-btn { padding: 7px 6px; font-size: 10px; gap: 4px; }
    .feat-top { gap: 3px; }
    .mini-pill { width: 20px; height: 11px; flex-shrink: 0; }
    .mini-pill::after { width: 7px; height: 7px; }
    .feat-btn.on .mini-pill::after { transform: translateX(9px); }
    .screen-row { flex-direction: row; align-items: center; padding: 7px 10px; gap: 8px; margin-bottom: 10px; }
    .screen-row .seg-3 { flex: 0 1 180px; }
    .maint-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .mwell { padding: 6px 7px; }
    .mwell-k { font-size: 9.5px; }
    .mwell-v { font-size: 11.5px; }
    button.btn { font-size: 11px; padding: 6px 8px; min-height: 32px; }
  }
`;

function polar(cx, cy, r, frac) {
  const a = (135 + 270 * Math.max(0, Math.min(1, frac))) * Math.PI / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function arcPath(cx, cy, r, frac) {
  const f = Math.max(0, Math.min(1, frac));
  const [sx, sy] = polar(cx, cy, r, 0);
  if (f <= 0.001) return { d: "", x: sx, y: sy };
  const total = 270 * f;
  const segs = Math.max(1, Math.ceil(total / 90));
  let d = `M ${sx.toFixed(1)} ${sy.toFixed(1)}`;
  let ex = sx;
  let ey = sy;
  for (let i = 1; i <= segs; i++) {
    const end = polar(cx, cy, r, f * (i / segs));
    ex = end[0];
    ey = end[1];
    d += ` A ${r} ${r} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`;
  }
  return { d, x: ex, y: ey };
}

function bandPct(pm25) {
  if (pm25 <= 12) return (pm25 / 12) * 16;
  if (pm25 <= 35) return 16 + ((pm25 - 12) / 23) * 24;
  if (pm25 <= 75) return 40 + ((pm25 - 35) / 40) * 32;
  return Math.min(99, 72 + ((Math.min(150, pm25) - 75) / 75) * 28);
}

class AirPurifierConsoleCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    cardTip(this, this.shadowRoot);
    this._config = Object.assign({}, DEFAULTS);
    this._hass = null;
    this._built = false;
    this._drawerOpen = false;
    this._favDraft = null;
    this._resetArmUntil = 0;
    this._resetTimer = null;
    this._els = null;
  }

  setConfig(config) {
    this._config = Object.assign({}, DEFAULTS, config || {});
    if (this._built) {
      this._built = false;
      this.shadowRoot.innerHTML = "";
      this._els = null;
    }
    if (this._hass) this._render();
  }

  getCardSize() {
    return 6;
  }

  static getStubConfig() {
    return { dashboard: "/dashboard-climate/purifier" };
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  disconnectedCallback() {
    this._clearResetArm();
  }

  _clearResetArm() {
    this._resetArmUntil = 0;
    if (this._resetTimer != null) {
      window.clearTimeout(this._resetTimer);
      this._resetTimer = null;
    }
  }

  _st(entityId) {
    return this._hass && this._hass.states ? this._hass.states[entityId] : undefined;
  }

  _live(entityId) {
    const s = this._st(entityId);
    return Boolean(s && s.state !== "unavailable" && s.state !== "unknown");
  }

  _num(entityId) {
    const s = this._st(entityId);
    const v = s ? parseFloat(s.state) : NaN;
    return Number.isFinite(v) ? v : null;
  }

  _attr(entityId, key) {
    const s = this._st(entityId);
    return s && s.attributes ? s.attributes[key] : undefined;
  }

  _call(domain, service, data) {
    if (this._hass && this._hass.callService) {
      this._hass.callService(domain, service, data);
    }
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId },
      bubbles: true,
      composed: true,
    }));
  }

  _tip(el, name, state, key) {
    if (!el) return;
    const head = state === null || state === undefined || state === "" ? name : `${name} — ${state}`;
    const next = `${head}\n${HELP[key]}`;
    if (el.getAttribute("data-tip") !== next) el.setAttribute("data-tip", next);
  }

  _build() {
    const c = this._config;
    const root = this.shadowRoot;
    root.innerHTML = `<style>${STYLE}</style>`;

    const card = document.createElement("ha-card");
    card.innerHTML = `
      <div class="head">
        <div class="title-wrap" data-more="${c.fan}">
          <div class="title-row">
            <span class="dot"></span>
            <h2 class="title"></h2>
          </div>
          <div class="sub"></div>
        </div>
        <div class="head-right">
          <span class="pill" id="statusPill">—</span>
          <button type="button" class="pwr-sw" id="btnPower" role="switch" aria-checked="false" aria-label="Power"></button>
        </div>
      </div>

      <div class="banner hidden" id="banner">
        <span class="banner-dot"></span>
        <span id="bannerText"></span>
      </div>

      <div class="hero-row">
        <div class="dial-card" id="dialCard" data-more="${c.pm25}">
          <div class="dial-box">
            <svg viewBox="0 0 160 160">
              <defs>
                <linearGradient id="purGrad" gradientUnits="userSpaceOnUse" x1="16" y1="144" x2="144" y2="16">
                  <stop offset="0%" stop-color="#4AD6C0"></stop>
                  <stop offset="35%" stop-color="#5BD48A"></stop>
                  <stop offset="70%" stop-color="#E3B341"></stop>
                  <stop offset="100%" stop-color="#F2664A"></stop>
                </linearGradient>
              </defs>
              <circle id="fxRing" class="fx-ring" cx="80" cy="80" r="71" fill="none" stroke="#4ad6c0" stroke-width="1.5" stroke-dasharray="3 8"></circle>
              <path id="dialTrack" fill="none" stroke="#252c38" stroke-width="9" stroke-linecap="round"></path>
              <path id="dialArc" fill="none" stroke="url(#purGrad)" stroke-width="9" stroke-linecap="round"></path>
              <circle id="dialKnob" r="7" fill="#eef2f8" stroke="#11151d" stroke-width="2.5"></circle>
            </svg>
            <div class="dial-c">
              <div class="dial-k" id="dialAqi">—</div>
              <div class="dial-vrow">
                <span class="dial-v" id="dialPm25">—</span>
                <span class="dial-u">μg/m³</span>
              </div>
              <div class="dial-sub" id="dialModeSub">—</div>
            </div>
          </div>
        </div>

        <div class="tiles-2x2">
          <div class="tile" id="tilePm1" data-more="${c.pm1}">
            <div class="tile-k">PM1</div>
            <div class="tile-v" id="valPm1">—</div>
            <div class="tile-s">Ultrafine smoke</div>
          </div>
          <div class="tile" id="tilePm10" data-more="${c.pm10}">
            <div class="tile-k">PM10</div>
            <div class="tile-v" id="valPm10">—</div>
            <div class="tile-s">Dust &amp; pollen</div>
          </div>
          <div class="tile" id="tileClimate" data-more="${c.temp}">
            <div class="tile-k">Climate</div>
            <div class="tile-v" id="valClimate">—</div>
            <div class="tile-s">Built-in sensor</div>
          </div>
          <div class="tile" id="tileRpm" data-more="${c.rpm}">
            <div class="tile-k">Motor</div>
            <div class="tile-v" id="valRpm">—</div>
            <div class="tile-s" id="subMotor">Brushless fan</div>
          </div>
        </div>
      </div>

      <div class="gauge-card" id="gaugeCard">
        <div class="gauge-head">
          <span>Air Quality Band (PM2.5 μg/m³)</span>
          <span id="gaugeBandText">—</span>
        </div>
        <div class="gauge-wrap">
          <div class="gauge-track"></div>
          <div class="needle hidden" id="gaugeNeedle"></div>
          <div class="ticks">
            <span class="tick-lbl first" style="left: 0%">0</span>
            <span class="tick-lbl" style="left: 16%">12</span>
            <span class="tick-lbl" style="left: 40%">35</span>
            <span class="tick-lbl" style="left: 72%">75</span>
            <span class="tick-lbl last" style="left: 100%">150+</span>
          </div>
        </div>
      </div>

      <div class="ctl-panel">
        <div>
          <div class="ctl-hd">
            <span class="ctl-lbl">Mode</span>
            <span class="ctl-meta" id="modeMeta">—</span>
          </div>
          <div class="seg-4" id="modeBar">
            ${MODES.map(([val, lbl]) =>
              `<button type="button" class="pill-btn" data-mode="${val}">${lbl}</button>`
            ).join("")}
          </div>
        </div>

        <div>
          <div class="ctl-hd">
            <span class="ctl-lbl">Manual Speed</span>
            <span class="ctl-meta" id="speedMeta">—</span>
          </div>
          <div class="seg-3" id="speedBar">
            ${SPEEDS.map(([val, lbl]) =>
              `<button type="button" class="seg-item" data-speed="${val}">${lbl}</button>`
            ).join("")}
          </div>
        </div>

        <div>
          <div class="ctl-hd">
            <span class="ctl-lbl">Favorite Level (0–11)</span>
            <span class="ctl-meta" id="favMeta">—</span>
          </div>
          <div class="fav-row">
            <button type="button" class="step-btn" id="favMinus" aria-label="Decrease favorite level">−</button>
            <input type="range" class="fav-range" id="favSlider" min="0" max="11" step="1" value="11" aria-label="Favorite level">
            <button type="button" class="step-btn" id="favPlus" aria-label="Increase favorite level">+</button>
          </div>
        </div>
      </div>

      <div class="feat-grid" id="featGrid">
        ${FEATURES.map(([key, lbl]) => `
          <button type="button" class="feat-btn" data-feat="${key}">
            <div class="feat-top"><span>${lbl}</span><span class="mini-pill"></span></div>
            <span class="feat-state">—</span>
          </button>
        `).join("")}
      </div>

      <div class="screen-row">
        <span class="ctl-lbl">OLED Screen</span>
        <div class="seg-3" id="screenBar">
          ${SCREENS.map((opt) =>
            `<button type="button" class="seg-item" data-screen="${opt}">${opt}</button>`
          ).join("")}
        </div>
      </div>

      <div class="drawer">
        <button type="button" class="drawer-toggle" id="drawerToggle" aria-expanded="false">
          <span class="drawer-summary">
            <span>Filter &amp; Maintenance</span>
            <span class="pill" id="drawerPill">—</span>
          </span>
          <span id="drawerArrow">+</span>
        </button>
        <div class="drawer-body hidden" id="drawerBody">
          <div class="fcard" id="filterCard" data-more="${c.filter}">
            <div class="fcard-hd">
              <span>HEPA + Carbon Filter Life</span>
              <span id="filterPct" style="font-family:'IBM Plex Mono',monospace;font-weight:600">—</span>
            </div>
            <div class="fbar"><div id="filterBar" style="width:0%"></div></div>
          </div>

          <div class="maint-grid">
            <div class="mwell" id="wellUsed" data-more="${c.filter_used}">
              <div class="mwell-k">Used Time</div>
              <div class="mwell-v" id="valUsed">—</div>
            </div>
            <div class="mwell" id="wellLeft" data-more="${c.filter_left}">
              <div class="mwell-k">Est. Left</div>
              <div class="mwell-v" id="valLeft">—</div>
            </div>
            <div class="mwell" id="wellFault" data-more="${c.fault}">
              <div class="mwell-k">Fault Status</div>
              <div class="mwell-v" id="valFault">—</div>
            </div>
          </div>

          <div class="actions">
            <button type="button" class="btn btn-refresh" id="btnRefresh">Refresh info</button>
            <button type="button" class="btn btn-reset" id="btnReset">Reset filter</button>
            <button type="button" class="btn primary btn-history" id="btnHistory">Full history tab →</button>
          </div>
        </div>
      </div>
    `;

    root.appendChild(card);

    const q = (s) => card.querySelector(s);
    const qa = (s) => Array.from(card.querySelectorAll(s));

    this._els = {
      card,
      titleWrap: q(".title-wrap"),
      title: q(".title"),
      sub: q(".sub"),
      statusPill: q("#statusPill"),
      btnPower: q("#btnPower"),
      banner: q("#banner"),
      bannerText: q("#bannerText"),
      dialCard: q("#dialCard"),
      fxRing: q("#fxRing"),
      dialTrack: q("#dialTrack"),
      dialArc: q("#dialArc"),
      dialKnob: q("#dialKnob"),
      dialAqi: q("#dialAqi"),
      dialPm25: q("#dialPm25"),
      dialModeSub: q("#dialModeSub"),
      tilePm1: q("#tilePm1"),
      valPm1: q("#valPm1"),
      tilePm10: q("#tilePm10"),
      valPm10: q("#valPm10"),
      tileClimate: q("#tileClimate"),
      valClimate: q("#valClimate"),
      tileRpm: q("#tileRpm"),
      valRpm: q("#valRpm"),
      subMotor: q("#subMotor"),
      gaugeCard: q("#gaugeCard"),
      gaugeBandText: q("#gaugeBandText"),
      gaugeNeedle: q("#gaugeNeedle"),
      modeMeta: q("#modeMeta"),
      modeBtns: qa("#modeBar .pill-btn"),
      speedMeta: q("#speedMeta"),
      speedBtns: qa("#speedBar .seg-item"),
      favMeta: q("#favMeta"),
      favSlider: q("#favSlider"),
      favMinus: q("#favMinus"),
      favPlus: q("#favPlus"),
      featBtns: qa("#featGrid .feat-btn"),
      screenBtns: qa("#screenBar .seg-item"),
      drawerToggle: q("#drawerToggle"),
      drawerPill: q("#drawerPill"),
      drawerArrow: q("#drawerArrow"),
      drawerBody: q("#drawerBody"),
      filterCard: q("#filterCard"),
      filterPct: q("#filterPct"),
      filterBar: q("#filterBar"),
      wellUsed: q("#wellUsed"),
      valUsed: q("#valUsed"),
      wellLeft: q("#wellLeft"),
      valLeft: q("#valLeft"),
      wellFault: q("#wellFault"),
      valFault: q("#valFault"),
      btnRefresh: q("#btnRefresh"),
      btnReset: q("#btnReset"),
      btnHistory: q("#btnHistory"),
    };

    this._els.title.textContent = c.name;
    this._els.sub.textContent = c.subtitle;

    qa("[data-more]").forEach((node) => {
      node.addEventListener("click", () => this._moreInfo(node.getAttribute("data-more")));
    });

    this._els.btnPower.addEventListener("click", () => {
      const fanSt = this._st(c.fan);
      const isOn = Boolean(fanSt && fanSt.state === "on");
      this._call("fan", isOn ? "turn_off" : "turn_on", { entity_id: c.fan });
    });

    this._els.modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-mode");
        const fanSt = this._st(c.fan);
        if (!fanSt || fanSt.state === "off") {
          this._call("fan", "turn_on", { entity_id: c.fan });
        }
        this._call("fan", "set_preset_mode", { entity_id: c.fan, preset_mode: mode });
      });
    });

    this._els.speedBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const pct = Number(btn.getAttribute("data-speed"));
        const fanSt = this._st(c.fan);
        if (!fanSt || fanSt.state === "off") {
          this._call("fan", "turn_on", { entity_id: c.fan });
        }
        this._call("fan", "set_percentage", { entity_id: c.fan, percentage: pct });
      });
    });

    const applyFav = (val) => {
      const next = Math.max(0, Math.min(11, Math.round(val)));
      this._favDraft = null;
      this._call("select", "select_option", { entity_id: c.fav_level, option: String(next) });
      const fanSt = this._st(c.fan);
      if (!fanSt || fanSt.state === "off") {
        this._call("fan", "turn_on", { entity_id: c.fan });
      }
      if (this._attr(c.fan, "preset_mode") !== "Favorite") {
        this._call("fan", "set_preset_mode", { entity_id: c.fan, preset_mode: "Favorite" });
      }
    };

    this._els.favSlider.addEventListener("input", () => {
      this._favDraft = Number(this._els.favSlider.value);
      this._patch();
    });
    this._els.favSlider.addEventListener("change", () => {
      applyFav(Number(this._els.favSlider.value));
    });
    this._els.favMinus.addEventListener("click", () => {
      const cur = this._num(c.fav_level);
      applyFav((cur !== null ? cur : 0) - 1);
    });
    this._els.favPlus.addEventListener("click", () => {
      const cur = this._num(c.fav_level);
      applyFav((cur !== null ? cur : 0) + 1);
    });

    this._els.featBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-feat");
        this._call("switch", "toggle", { entity_id: c[key] });
      });
    });

    this._els.screenBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const opt = btn.getAttribute("data-screen");
        if (opt === "Off") {
          this._call("switch", "turn_off", { entity_id: c.screen });
          return;
        }
        const scrSt = this._st(c.screen);
        if (!scrSt || scrSt.state !== "on") {
          this._call("switch", "turn_on", { entity_id: c.screen });
        }
        this._call("select", "select_option", { entity_id: c.brightness, option: opt });
      });
    });

    this._els.drawerToggle.addEventListener("click", () => {
      this._drawerOpen = !this._drawerOpen;
      this._patch();
    });

    this._els.btnRefresh.addEventListener("click", () => {
      this._call("button", "press", { entity_id: c.info });
    });

    this._els.btnReset.addEventListener("click", () => {
      if (Date.now() < this._resetArmUntil) {
        this._clearResetArm();
        this._call("button", "press", { entity_id: c.reset_filter });
        this._patch();
        return;
      }
      this._resetArmUntil = Date.now() + 4000;
      if (this._resetTimer != null) window.clearTimeout(this._resetTimer);
      this._resetTimer = window.setTimeout(() => {
        this._clearResetArm();
        this._patch();
      }, 4050);
      this._patch();
    });

    this._els.btnHistory.addEventListener("click", () => {
      this.dispatchEvent(new CustomEvent("close-panel", { bubbles: true, composed: true }));
      if (c.dashboard && window.history && typeof window.history.pushState === "function") {
        window.history.pushState(null, "", c.dashboard);
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
      }
    });

    this._built = true;
  }

  _patch() {
    const c = this._config;
    const els = this._els;
    const fanSt = this._st(c.fan);
    const dead = !this._live(c.fan);
    const on = !dead && fanSt.state === "on";
    const preset = this._attr(c.fan, "preset_mode");

    const pm25 = this._num(c.pm25);
    const pm1 = this._num(c.pm1);
    const pm10 = this._num(c.pm10);
    const temp = this._num(c.temp);
    const hum = this._num(c.hum);
    const rpm = this._num(c.rpm);
    const flife = this._num(c.filter);
    const fleft = this._num(c.filter_left);
    const fused = this._num(c.filter_used);

    const aqiLive = this._live(c.aqi);
    const aqiRaw = aqiLive ? String(this._st(c.aqi).state).toLowerCase() : "";
    const aqiKey = AQI_META[aqiRaw]
      ? aqiRaw
      : pm25 === null
        ? "excellent"
        : pm25 <= 12
          ? "excellent"
          : pm25 <= 35
            ? "good"
            : pm25 <= 75
              ? "moderate"
              : "poor";
    const meta = AQI_META[aqiKey] || AQI_META.excellent;

    const accHex = pm25 !== null && !dead
      ? ramp(bandPct(Math.max(0, pm25)), AQI_EDGES, AQI_FADE)
      : meta.c;
    const [ar, ag, ab] = hexToRgb(accHex);

    els.card.setAttribute("data-dead", dead ? "1" : "0");
    els.card.setAttribute("data-off", !dead && !on ? "1" : "0");

    if (on) {
      els.card.style.setProperty("--pm-acc", accHex);
      els.card.style.setProperty("--pm-soft", `rgba(${ar}, ${ag}, ${ab}, 0.14)`);
      els.card.style.setProperty("--pm-edge", `rgba(${ar}, ${ag}, ${ab}, 0.45)`);
      els.card.style.setProperty("--pm-glow", `rgba(${ar}, ${ag}, ${ab}, 0.35)`);
    } else {
      els.card.style.setProperty("--pm-acc", "#8b95a7");
      els.card.style.setProperty("--pm-soft", "rgba(255,255,255,0.06)");
      els.card.style.setProperty("--pm-edge", "rgba(255,255,255,0.14)");
      els.card.style.setProperty("--pm-glow", "rgba(0,0,0,0)");
    }

    const modeName = dead
      ? "Offline"
      : !on
        ? "Off"
        : preset === "None"
          ? "Manual"
          : (preset || "On");
    const pillText = dead ? "Offline" : on ? `${modeName} · ${meta.label}` : "Standby · Off";
    els.statusPill.textContent = pillText;
    els.btnPower.classList.toggle("on", on);
    els.btnPower.setAttribute("aria-checked", on ? "true" : "false");

    this._tip(els.titleWrap, c.name, pillText, "brand");
    this._tip(els.statusPill, "Status", pillText, "pill");
    this._tip(els.btnPower, "Power", dead ? "offline" : on ? "on" : "off", "power");

    // Fault & filter alerts
    const faultLive = this._live(c.fault);
    const faultRaw = faultLive ? String(this._st(c.fault).state) : "";
    const faultLow = faultRaw.toLowerCase();
    const cleanFault = !faultLive || faultLow === "no faults" || faultLow === "0" || faultLow === "none" || faultLow === "";
    const lowFilter = flife !== null && flife <= 15;

    if (dead || !cleanFault || lowFilter) {
      els.banner.classList.remove("hidden");
      els.banner.classList.toggle("bad", dead || !cleanFault || (flife !== null && flife <= 5));
      const notes = [];
      if (dead) notes.push("Air purifier is offline on the local LAN.");
      if (!cleanFault) notes.push(`Fault: ${faultRaw}. Check fan intake and filter door.`);
      if (lowFilter) notes.push(`HEPA filter life is ${flife.toFixed(0)}% — replace cartridge soon.`);
      els.bannerText.textContent = notes.join(" ");
      this._tip(els.banner, "Alert", notes[0], "banner");
    } else {
      els.banner.classList.add("hidden");
    }

    // Dial + RPM ring
    const track = arcPath(80, 80, 62, 1);
    if (els.dialTrack.getAttribute("d") !== track.d) els.dialTrack.setAttribute("d", track.d);
    const frac = pm25 === null ? 0 : Math.min(1, Math.max(0.05, Math.log1p(Math.max(0, pm25)) / Math.log1p(150)));
    const arc = arcPath(80, 80, 62, frac);
    els.dialArc.setAttribute("d", arc.d);
    els.dialKnob.setAttribute("cx", arc.x.toFixed(1));
    els.dialKnob.setAttribute("cy", arc.y.toFixed(1));
    els.dialArc.style.opacity = pm25 !== null && !dead ? (on ? "1" : "0.38") : "0";
    els.dialKnob.style.opacity = pm25 !== null && !dead ? (on ? "1" : "0.45") : "0";

    els.fxRing.classList.toggle("on", on);
    els.fxRing.setAttribute("stroke", accHex);
    const spinSec = rpm !== null ? Math.max(6, Math.min(26, 26 - (rpm / 1500) * 20)) : 20;
    els.fxRing.style.setProperty("--spin-s", `${spinSec.toFixed(1)}s`);

    els.dialAqi.textContent = aqiLive || pm25 !== null ? meta.label : "—";
    els.dialPm25.textContent = pm25 === null ? "—" : pm25.toFixed(0);
    els.dialModeSub.textContent = modeName;
    const pm25Txt = pm25 === null ? "—" : `${pm25.toFixed(0)} μg/m³ · ${meta.label}`;
    this._tip(els.dialCard, "PM2.5", pm25Txt, "dial");

    // Telemetry 2x2 tiles
    const pm1Txt = pm1 === null ? "—" : `${pm1.toFixed(0)} μg/m³`;
    const pm10Txt = pm10 === null ? "—" : `${pm10.toFixed(0)} μg/m³`;
    const climTxt = temp === null && hum === null
      ? "—"
      : `${temp === null ? "—" : temp.toFixed(1)}°C · ${hum === null ? "—" : hum.toFixed(0)}%`;
    const rpmTxt = rpm === null ? "—" : `${rpm.toFixed(0)} rpm`;
    els.valPm1.textContent = pm1Txt;
    els.valPm10.textContent = pm10Txt;
    els.valClimate.textContent = climTxt;
    els.valRpm.textContent = rpmTxt;
    els.subMotor.textContent = !on ? "Idle" : rpm !== null && rpm >= 1000 ? "High airflow" : "Brushless fan";

    this._tip(els.tilePm1, "PM1", pm1Txt, "pm1");
    this._tip(els.tilePm10, "PM10", pm10Txt, "pm10");
    this._tip(els.tileClimate, "Bedroom climate", climTxt, "climate");
    this._tip(els.tileRpm, "Motor speed", rpmTxt, "rpm");

    // Air Quality Band Gauge
    els.gaugeBandText.textContent = pm25Txt;
    els.gaugeBandText.style.color = on ? accHex : "#8b95a7";
    if (pm25 !== null && !dead) {
      els.gaugeNeedle.classList.remove("hidden");
      els.gaugeNeedle.style.left = `${bandPct(Math.max(0, pm25)).toFixed(1)}%`;
    } else {
      els.gaugeNeedle.classList.add("hidden");
    }
    this._tip(els.gaugeCard, "Air quality band", pm25Txt, "gauge");

    // Modes & speeds
    els.modeMeta.textContent = modeName;
    els.modeBtns.forEach((btn) => {
      const m = btn.getAttribute("data-mode");
      const active = on && preset === m;
      btn.classList.toggle("active", active);
      this._tip(btn, btn.textContent, active ? "active" : null, "mode");
    });

    const pctRaw = Number(this._attr(c.fan, "percentage"));
    const speedActive = on && preset === "None" && Number.isFinite(pctRaw)
      ? (pctRaw <= 45 ? 33 : pctRaw <= 80 ? 67 : 100)
      : null;
    els.speedMeta.textContent = speedActive === 33 ? "Level 1"
      : speedActive === 67 ? "Level 2"
        : speedActive === 100 ? "Level 3" : "Auto / Preset";
    els.speedBtns.forEach((btn) => {
      const s = Number(btn.getAttribute("data-speed"));
      const active = s === speedActive;
      btn.classList.toggle("active", active);
      this._tip(btn, btn.textContent, active ? "active" : null, "speed");
    });

    // Favorite 0-11
    const liveFav = this._num(c.fav_level);
    const fav = this._favDraft !== null ? this._favDraft : liveFav;
    const favTxt = fav === null ? "—" : `Level ${fav.toFixed(0)} / 11 · ${rpmTxt}`;
    els.favMeta.textContent = favTxt;
    if (fav !== null && this.shadowRoot.activeElement !== els.favSlider) {
      els.favSlider.value = String(fav);
    }
    this._tip(els.favSlider, "Favorite level", favTxt, "fav_slider");
    this._tip(els.favMinus, "Favorite level down", fav === null ? "—" : `level ${fav.toFixed(0)}`, "fav_step");
    this._tip(els.favPlus, "Favorite level up", fav === null ? "—" : `level ${fav.toFixed(0)}`, "fav_step");

    // Features
    els.featBtns.forEach((btn, idx) => {
      const [key, label, helpKey] = FEATURES[idx];
      const live = this._live(c[key]);
      const isOn = live && this._st(c[key]).state === "on";
      btn.classList.toggle("on", isOn);
      btn.querySelector(".feat-state").textContent = live ? (isOn ? "ON" : "OFF") : "—";
      this._tip(btn, label, live ? (isOn ? "on" : "off") : "offline", helpKey);
    });

    // Screen brightness
    const scrLive = this._live(c.screen);
    const scrOn = this._st(c.screen) && this._st(c.screen).state === "on";
    const activeScreen = scrLive && !scrOn
      ? "Off"
      : (this._live(c.brightness) ? String(this._st(c.brightness).state) : "");
    els.screenBtns.forEach((btn) => {
      const opt = btn.getAttribute("data-screen");
      const active = opt === activeScreen;
      btn.classList.toggle("active", active);
      this._tip(btn, `OLED screen: ${opt}`, active ? "current" : null, "screen");
    });

    // Filter & maintenance drawer
    els.drawerBody.classList.toggle("hidden", !this._drawerOpen);
    els.drawerToggle.setAttribute("aria-expanded", this._drawerOpen ? "true" : "false");
    els.drawerArrow.textContent = this._drawerOpen ? "−" : "+";

    const fPctTxt = flife === null ? "—" : `${flife.toFixed(0)}%`;
    const fCol = flife === null ? "#8b95a7" : flife <= 5 ? "var(--pm-bad)" : flife <= 15 ? "var(--pm-warn)" : "var(--pm-ok)";
    els.filterPct.textContent = fPctTxt;
    els.filterPct.style.color = fCol;
    els.filterBar.style.width = `${flife === null ? 0 : Math.max(0, Math.min(100, flife)).toFixed(1)}%`;
    els.filterBar.style.background = fCol;

    const usedTxt = fused === null ? "—" : `${fused.toFixed(0)} h`;
    const leftTxt = fleft === null ? "—" : `${fleft.toFixed(0)} h`;
    const faultShow = !faultLive ? "—" : cleanFault ? "No faults" : faultRaw;
    els.valUsed.textContent = usedTxt;
    els.valLeft.textContent = leftTxt;
    els.valFault.textContent = faultShow;
    els.valFault.style.color = !faultLive ? "#8b95a7" : cleanFault ? "var(--pm-ok)" : "var(--pm-bad)";

    const dStatus = !cleanFault ? "Fault" : lowFilter ? "Low" : "OK";
    els.drawerPill.textContent = `${fPctTxt} · ${dStatus}`;
    const dColor = !cleanFault ? "var(--pm-bad)" : lowFilter ? "var(--pm-warn)" : "var(--pm-ok)";
    els.drawerPill.style.color = dColor;
    els.drawerPill.style.borderColor = !cleanFault
      ? "rgba(224, 82, 82, 0.45)"
      : lowFilter
        ? "rgba(255, 166, 0, 0.45)"
        : "rgba(70, 185, 120, 0.45)";
    els.drawerPill.style.background = !cleanFault
      ? "rgba(224, 82, 82, 0.14)"
      : lowFilter
        ? "rgba(255, 166, 0, 0.14)"
        : "rgba(70, 185, 120, 0.14)";

    this._tip(els.drawerToggle, "Filter & maintenance", `${fPctTxt} · ${dStatus}`, "drawer");
    this._tip(els.filterCard, "HEPA filter life", fPctTxt, "filter_card");
    this._tip(els.wellUsed, "Filter used", usedTxt, "used_time");
    this._tip(els.wellLeft, "Filter left", leftTxt, "left_time");
    this._tip(els.wellFault, "Fault status", faultShow, "fault");

    const armed = Date.now() < this._resetArmUntil;
    els.btnReset.classList.toggle("confirm", armed);
    els.btnReset.textContent = armed ? "Confirm reset filter?" : "Reset filter";
    this._tip(els.btnRefresh, "Refresh info", "ready", "refresh");
    this._tip(
      els.btnReset,
      "Reset filter",
      armed ? "confirm" : fPctTxt,
      armed ? "reset_step2" : "reset_step1"
    );
    this._tip(els.btnHistory, "Full history tab", c.dashboard, "full_tab");
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    this._patch();
  }
}

if (!customElements.get(CARD)) {
  customElements.define(CARD, AirPurifierConsoleCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD)) {
  window.customCards.push({
    type: CARD,
    name: "Air Purifier Console",
    description: "Compact FloorPlan modal console for the Xiaomi Smart Air Purifier 6.",
    preview: false,
  });
}

console.info("%c " + CARD + " %c " + VERSION + " ",
  "background:#11151d;color:#4ad6c0;font-weight:600",
  "background:#181e29;color:#8b95a7");
