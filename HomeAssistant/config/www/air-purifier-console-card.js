/**
 * Air Purifier Console Card (v1.2.0)
 *
 * Compact floor-plan modal card for the bedroom Xiaomi / Mijia Smart Air
 * Purifier 6 (xiaomi.airp.mb5 over local LAN). Matches climate-console-card's
 * `/dashboard-climate/purifier` visual language (charcoal surfaces, AQI-lit
 * radial hero, glowing gradient dial, and glowing toggles) in compact modal
 * density inside floorplan-card's `<dialog>`.
 *
 * Config:
 *   type: custom:air-purifier-console-card
 *   dashboard: /dashboard-climate/purifier
 */
import { cardTip } from "./card-tip.js?v=1.0.3";
import { ramp, rampCss } from "./card-ramp.js?v=1.0.0";

const CARD = "air-purifier-console-card";
const VERSION = "1.2.4";

const BG = "#0f1214";
const PANEL = "#1a1e21";
const WELL = "#15191c";
const INPUT_BG = "#171b1e";
const INPUT_EDGE = "#2a3035";
const BTN_BG = "#1d2225";
const BTN_EDGE = "#33393f";
const EDGE = "#262b30";
const HAIR = "#23282c";
const TXT = "#e8eaed";
const TXT2 = "#c9ced3";
const MUTED = "#9aa0a6";
const DIM = "#7d838a";

const OK = "#5bd48a";
const WARN = "#e3b341";
const BAD = "#f2664a";

const AQI_EDGES = [
  [16, "#4AD6C0", "#5BD48A"],
  [40, "#5BD48A", "#E3B341"],
  [72, "#E3B341", "#F2664A"],
];
const SOFT_EDGES = [
  [16, "#0F3733", "#14321F"],
  [40, "#14321F", "#3A2C0C"],
  [72, "#3A2C0C", "#3A1A14"],
];
const HERO_TOP_EDGES = [
  [16, "#114A43", "#154527"],
  [40, "#154527", "#523B10"],
  [72, "#523B10", "#5A2117"],
];
const HERO_MID_EDGES = [
  [16, "#152422", "#15211B"],
  [40, "#15211B", "#262015"],
  [72, "#262015", "#291817"],
];
const AQI_FADE = 8;

const FONTS = [
  ["IBM Plex Mono", 400, "cyrillic", "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116"],
  ["IBM Plex Mono", 500, "cyrillic", "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116"],
  ["IBM Plex Mono", 600, "cyrillic", "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116"],
  ["IBM Plex Mono", 400, "latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF"],
  ["IBM Plex Mono", 500, "latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF"],
  ["IBM Plex Mono", 600, "latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF"],
  ["IBM Plex Mono", 400, "latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"],
  ["IBM Plex Mono", 500, "latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"],
  ["IBM Plex Mono", 600, "latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"],
  ["IBM Plex Sans", "400 600", "cyrillic", "U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116"],
  ["IBM Plex Sans", "400 600", "latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF"],
  ["IBM Plex Sans", "400 600", "latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"],
].map((f) => {
  const sans = f[0] === "IBM Plex Sans";
  const file = sans
    ? `ibm-plex-sans-${f[2]}.woff2`
    : `ibm-plex-mono-${f[1]}-${f[2]}.woff2`;
  return `@font-face{font-family:'${f[0]}';font-style:normal;font-weight:${f[1]}`
    + `;font-display:swap;src:url('/local/fonts/${file}') format('woff2');`
    + `unicode-range:${f[3]}}`;
}).join("\n");

const FONT_STYLE_ID = "ha-console-ibm-plex-fonts";

function installFonts() {
  if (typeof document === "undefined" || !document.head) return;
  if (typeof document.getElementById === "function" && document.getElementById(FONT_STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = FONT_STYLE_ID;
  style.textContent = FONTS;
  document.head.appendChild(style);
}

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
  excellent: { label: "Excellent", c: "#4ad6c0", soft: "#0f3733", top: "#114a43", mid: "#152422" },
  good:      { label: "Good",      c: "#5bd48a", soft: "#14321f", top: "#154527", mid: "#15211b" },
  moderate:  { label: "Moderate",  c: "#e3b341", soft: "#3a2c0c", top: "#523b10", mid: "#262015" },
  poor:      { label: "Poor",      c: "#f2664a", soft: "#3a1a14", top: "#5a2117", mid: "#291817" },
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
  link:
    "Local UDP miio link between Home Assistant and the purifier.\n"
    + "E.g. Local LAN means direct LAN control without Xiaomi cloud.\n"
    + "Tap: opens fan.air_purifier details.",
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
    --pm-bg: ${BG};
    --pm-panel: ${PANEL};
    --pm-well: ${WELL};
    --pm-edge: ${EDGE};
    --pm-ink: ${TXT};
    --pm-ink2: ${TXT2};
    --pm-mute: ${MUTED};
    --pm-dim: ${DIM};
    --pm-acc: #4ad6c0;
    --pm-soft: #0f3733;
    --pm-edge-a: rgba(74, 214, 192, 0.53);
    --pm-ring: rgba(74, 214, 192, 0.2);
    --pm-glow: rgba(74, 214, 192, 0.35);
    --pm-ctl: #4ad6c0;
    --pm-ctl-soft: #0f3733;
    --pm-ctl-edge: rgba(74, 214, 192, 0.47);
    --pm-ctl-ring: rgba(74, 214, 192, 0.18);
    --pm-ctl-glow: rgba(74, 214, 192, 0.35);
    --pm-act-edge: rgba(74, 214, 192, 0.24);
    --pm-ok: ${OK};
    --pm-warn: ${WARN};
    --pm-bad: ${BAD};
    font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
    color: ${TXT};
  }
  ha-card {
    --mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
    background: ${BG} !important;
    --ha-card-background: ${BG};
    --ha-card-border-color: ${EDGE};
    --ha-card-border-radius: 16px;
    --ha-card-box-shadow: none;
    color: ${TXT};
    border: 1px solid ${EDGE};
    border-radius: 16px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    box-shadow: none;
    overflow: hidden;
    -webkit-font-smoothing: antialiased;
  }

  .hero {
    border: 1px solid ${EDGE};
    border-radius: 16px;
    overflow: hidden;
    transition: background 0.6s ease;
  }
  .hero-body {
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .hero-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    padding-right: 26px;
  }
  .title-wrap {
    min-width: 0;
    flex: 1 1 auto;
    cursor: pointer;
  }
  .title {
    margin: 0;
    font-size: 18px;
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.2;
    color: ${TXT};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title-wrap:hover .title {
    text-decoration: underline;
    text-decoration-color: ${DIM};
    text-underline-offset: 3px;
  }
  .sub {
    margin: 4px 0 0;
    font-size: 12px;
    color: ${MUTED};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .badges {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    justify-content: flex-end;
    flex-shrink: 0;
  }
  .badge {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    padding: 4px 9px;
    border-radius: 6px;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    display: inline-flex;
    align-items: center;
  }
  .badge[data-more] { cursor: pointer; }
  #statusPill {
    background: var(--pm-soft);
    color: var(--pm-acc);
  }
  ha-card[data-off="1"] #statusPill,
  ha-card[data-dead="1"] #statusPill {
    background: #1c2024;
    color: ${MUTED};
  }
  ha-card[data-dead="1"] .pwr,
  ha-card[data-dead="1"] .step-btn,
  ha-card[data-dead="1"] .ctl-panel {
    opacity: 0.45;
  }

  .banner {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 16px;
    font-size: 12.5px;
    line-height: 1.35;
    border-top: 1px solid #3d2e12;
    background: #2a1f0c;
    color: #f0d79a;
  }
  .banner.bad {
    border-top-color: #4a201d;
    background: #2e1514;
    color: #fecaca;
  }
  .banner.hidden { display: none; }
  .banner-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: ${WARN};
    flex-shrink: 0;
  }
  .banner.bad .banner-dot { background: ${BAD}; }

  .hero-row {
    display: grid;
    grid-template-columns: 174px 1fr;
    gap: 14px;
    align-items: center;
  }
  .dial-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }
  .dial-card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  .dial-box {
    position: relative;
    width: 152px;
    height: 152px;
  }
  .dial-box::before {
    content: "";
    position: absolute;
    inset: 6%;
    border-radius: 50%;
    pointer-events: none;
    background: radial-gradient(circle, var(--pm-glow), transparent 68%);
    opacity: 0.35;
  }
  .dial-box svg {
    position: relative;
    width: 100%;
    height: 100%;
    display: block;
    overflow: visible;
  }
  .fx-ring {
    opacity: 0;
    transform-box: fill-box;
    transform-origin: center;
    transition: opacity 0.4s ease;
  }
  .fx-ring.on {
    opacity: 0.55;
    will-change: transform;
    animation: purSpin var(--spin-s, 14s) linear infinite;
  }
  @keyframes purSpin {
    to { transform: rotate(360deg); }
  }
  :host([paused]) *, :host([paused]) *::before, :host([paused]) *::after { animation-play-state: paused !important; }
  #dialArc {
    transition: opacity 0.3s ease;
  }
  .dial-c {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 0 13%;
    gap: 2px;
  }
  .dial-k {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.02em;
    color: var(--pm-ctl);
  }
  ha-card[data-off="1"] .dial-k { color: ${TXT2}; }
  ha-card[data-dead="1"] .dial-k { color: ${MUTED}; }
  .dial-vrow {
    display: flex;
    align-items: baseline;
    gap: 2px;
  }
  .dial-v {
    font-family: var(--mono);
    font-size: 40px;
    font-weight: 500;
    line-height: 1;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
  }
  .dial-u {
    font-size: 11px;
    color: ${MUTED};
    align-self: flex-start;
    margin-top: 0.35em;
  }
  .dial-sub {
    font-family: var(--mono);
    font-size: 11px;
    color: ${MUTED};
    margin-top: 2px;
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .steps {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .step-btn {
    appearance: none;
    width: 34px;
    height: 36px;
    border-radius: 12px;
    border: 1px solid ${BTN_EDGE};
    background: ${BTN_BG};
    color: ${TXT};
    font-family: inherit;
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    user-select: none;
    flex-shrink: 0;
    transition: background 0.15s ease;
  }
  .step-btn:hover { background: #262c30; }
  .pwr {
    appearance: none;
    height: 36px;
    padding: 0 14px;
    border-radius: 12px;
    border: 1px solid ${BTN_EDGE};
    background: ${BTN_BG};
    color: ${MUTED};
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    user-select: none;
    flex-shrink: 0;
    transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
  }
  .pwr.on {
    background: var(--pm-soft);
    color: var(--pm-acc);
    border-color: var(--pm-edge-a);
    box-shadow: 0 0 0 1px var(--pm-ring), 0 4px 14px var(--pm-glow);
  }
  .pdot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex: none;
    background: #555b61;
  }
  .pwr.on .pdot { background: var(--pm-acc); }

  .tiles-2x2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    align-self: stretch;
  }
  .tile {
    background: rgba(21, 25, 28, 0.82);
    border: 1px solid ${EDGE};
    border-radius: 10px;
    padding: 10px 12px;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    cursor: pointer;
    transition: border-color 0.15s ease;
  }
  .tile:hover { border-color: #39404a; }
  .tile-k {
    font-size: 10.5px;
    color: ${DIM};
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .tile-v {
    font-family: var(--mono);
    font-size: 17px;
    font-weight: 500;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
    margin-top: 5px;
    color: ${TXT};
  }
  .tile-s {
    margin-top: 3px;
    font-size: 11px;
    color: ${MUTED};
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .gauge-card {
    background: rgba(21, 25, 28, 0.82);
    border: 1px solid ${EDGE};
    border-radius: 10px;
    padding: 10px 12px;
  }
  .gauge-head {
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: ${MUTED};
    margin-bottom: 6px;
  }
  .gauge-wrap {
    position: relative;
    padding: 5px 0 15px;
  }
  .gauge-track {
    height: 10px;
    border-radius: 999px;
    background: ${rampCss(AQI_EDGES, AQI_FADE)};
    opacity: 0.9;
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
    font-family: var(--mono);
    font-size: 10px;
    color: ${DIM};
  }
  .tick-lbl {
    position: absolute;
    transform: translateX(-50%);
    white-space: nowrap;
  }
  .tick-lbl.first { transform: translateX(0); }
  .tick-lbl.last { transform: translateX(-100%); }

  .ctl-panel,
  .panel {
    background: ${PANEL};
    border: 1px solid ${EDGE};
    border-radius: 14px;
    padding: 14px 16px;
  }
  .ctl-panel {
    display: flex;
    flex-direction: column;
    gap: 13px;
    transition: opacity 0.2s ease;
  }
  ha-card[data-off="1"] .ctl-panel { opacity: 0.72; }
  .ctl-hd,
  .panel-hd {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }
  .panel-hd { margin-bottom: 10px; }
  .panel-t {
    font-size: 14px;
    font-weight: 600;
    color: ${TXT};
  }
  .panel-n {
    font-size: 12px;
    color: ${DIM};
  }
  .ctl-lbl {
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: ${DIM};
  }
  .ctl-meta {
    font-family: var(--mono);
    font-size: 12px;
    color: ${MUTED};
  }

  .seg-4 {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  .seg-3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    padding: 4px;
    background: ${INPUT_BG};
    border: 1px solid ${INPUT_EDGE};
    border-radius: 12px;
  }
  .pill-btn {
    appearance: none;
    border: 1px solid #2e3439;
    background: #191d20;
    color: ${TXT2};
    border-radius: 11px;
    padding: 9px 6px;
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
    text-align: center;
  }
  .pill-btn:hover { color: ${TXT}; border-color: #3f464c; }
  .pill-btn.active {
    background: var(--pm-soft);
    border-color: var(--pm-edge-a);
    color: var(--pm-acc);
    box-shadow: 0 0 0 1px var(--pm-ring), 0 4px 14px var(--pm-glow);
  }

  .seg-item {
    appearance: none;
    border: 0;
    background: transparent;
    color: ${MUTED};
    border-radius: 9px;
    padding: 8px 6px;
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.18s ease, color 0.18s ease;
    text-align: center;
  }
  .seg-item:hover { color: ${TXT}; }
  .seg-item.active {
    background: var(--pm-ctl-soft);
    color: var(--pm-ctl);
  }

  .fine-wrap {
    padding: 10px 0 2px;
  }
  .fav-range {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 6px;
    border-radius: 6px;
    background: linear-gradient(90deg, var(--pm-ctl) var(--fav-pct, 0%), #22282c var(--fav-pct, 0%));
    outline: none;
    cursor: pointer;
    display: block;
  }
  .fav-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid ${BG};
    box-shadow: none;
    cursor: grab;
  }
  .fav-range::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid ${BG};
    box-shadow: none;
    cursor: grab;
  }

  .feat-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .feat-btn {
    appearance: none;
    background: ${WELL};
    border: 1px solid ${INPUT_EDGE};
    border-radius: 12px;
    padding: 11px 12px;
    color: ${MUTED};
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 10px;
    transition: background 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease, color 0.18s ease;
    text-align: left;
  }
  .feat-btn:hover { border-color: #3f464c; color: ${TXT}; }
  .feat-btn.on {
    background: var(--pm-ctl-soft);
    border-color: var(--pm-ctl-edge);
    color: ${TXT};
    box-shadow: 0 0 0 1px var(--pm-ctl-ring), 0 3px 12px var(--pm-ctl-glow);
  }
  .mini-pill {
    width: 30px;
    height: 18px;
    border-radius: 18px;
    background: #3a4146;
    padding: 2.5px;
    display: flex;
    align-items: center;
    justify-content: flex-start;
    position: relative;
    flex: none;
    transition: background 0.2s ease;
  }
  .mini-pill::after {
    content: "";
    width: 13px;
    height: 13px;
    border-radius: 50%;
    background: #ffffff;
    transition: transform 0.2s ease;
  }
  .feat-btn.on .mini-pill { background: var(--pm-ctl); }
  .feat-btn.on .mini-pill::after { transform: translateX(12px); }
  .feat-label {
    flex: 1 1 auto;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .feat-state {
    font-family: var(--mono);
    font-size: 10.5px;
    color: ${DIM};
    flex-shrink: 0;
  }
  .feat-btn.on .feat-state { color: var(--pm-ctl); }

  .panel.drawer {
    padding: 12px 16px;
  }
  .drawer-toggle {
    appearance: none;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: transparent;
    border: 0;
    color: ${TXT};
    font-family: inherit;
    font-size: 14px;
    font-weight: 600;
    padding: 2px 0;
    cursor: pointer;
  }
  .drawer-summary {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  #drawerArrow {
    color: ${MUTED};
    font-family: var(--mono);
    font-size: 14px;
  }
  .drawer-body {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid ${HAIR};
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .drawer-body.hidden { display: none; }
  .fcard {
    background: ${WELL};
    border: 1px solid ${EDGE};
    border-radius: 10px;
    padding: 11px 12px;
    cursor: pointer;
    transition: border-color 0.15s ease;
  }
  .fcard:hover { border-color: #39404a; }
  .fcard-hd {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 12px;
    color: ${TXT2};
    margin-bottom: 8px;
  }
  .fbar {
    height: 7px;
    border-radius: 7px;
    background: #22282c;
    overflow: hidden;
  }
  .fbar > div {
    height: 100%;
    border-radius: 7px;
    transition: width 0.4s ease, background 0.3s ease;
  }
  .maint-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .mwell {
    background: ${WELL};
    border: 1px solid ${EDGE};
    border-radius: 10px;
    padding: 9px 11px;
    cursor: pointer;
    transition: border-color 0.15s ease;
  }
  .mwell:hover { border-color: #39404a; }
  .mwell-k {
    font-size: 10.5px;
    color: ${DIM};
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .mwell-v {
    font-family: var(--mono);
    font-size: 13.5px;
    font-weight: 500;
    color: ${TXT};
    margin-top: 4px;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  button.btn {
    flex: 1 1 auto;
    min-height: 36px;
    border-radius: 11px;
    border: 1px solid ${INPUT_EDGE};
    background: #191d20;
    color: ${TXT2};
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 500;
    padding: 8px 12px;
    cursor: pointer;
    transition: background 0.18s ease, color 0.18s ease, border-color 0.18s ease;
  }
  button.btn:hover { background: #1f2429; border-color: #4d565c; color: ${TXT}; }
  button.btn.confirm {
    background: #3a1414;
    border-color: rgba(242, 102, 74, 0.55);
    color: #fecaca;
  }
  button.btn.primary {
    border-color: var(--pm-act-edge);
    color: var(--pm-ctl);
  }
  button.btn.primary:hover {
    background: var(--pm-ctl-soft);
    border-color: var(--pm-ctl);
  }

  @media (prefers-reduced-motion: reduce) {
    .fx-ring.on { animation: none !important; }
  }
  @media (max-width: 540px) {
    ha-card { padding: 10px; gap: 10px; }
    .hero-body { padding: 12px; gap: 10px; }
    .hero-top { gap: 8px; padding-right: 26px; }
    .title { font-size: 15px; }
    .sub { font-size: 11px; }
    .badges { gap: 4px; }
    .badge { font-size: 10px; padding: 3px 6px; }
    .hero-row { grid-template-columns: 116px 1fr; gap: 10px; }
    .dial-col { gap: 7px; }
    .dial-box { width: 108px; height: 108px; }
    .dial-k { font-size: 9.5px; }
    .dial-v { font-size: 27px; }
    .dial-u { font-size: 9px; margin-top: 2px; }
    .dial-sub { font-size: 9.5px; }
    .steps { gap: 4px; }
    .step-btn { width: 26px; height: 28px; border-radius: 9px; font-size: 15px; }
    .pwr { height: 28px; padding: 0 9px; border-radius: 9px; font-size: 11px; gap: 5px; }
    .pdot { width: 6px; height: 6px; }
    .tiles-2x2 { gap: 6px; }
    .tile { padding: 7px 8px; }
    .tile-k { font-size: 9.5px; }
    .tile-v { font-size: 13px; margin-top: 3px; }
    .tile-s { font-size: 9.5px; margin-top: 2px; }
    .gauge-card { padding: 8px 10px; }
    .ctl-panel, .panel { padding: 12px; }
    .ctl-panel { gap: 10px; }
    .pill-btn { padding: 8px 4px; font-size: 11.5px; }
    .seg-item { padding: 6px 3px; font-size: 11px; white-space: nowrap; }
    .feat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
    .feat-btn { padding: 9px 9px; gap: 7px; font-size: 11px; }
    .mini-pill { width: 24px; height: 14px; padding: 2px; }
    .mini-pill::after { width: 10px; height: 10px; }
    .feat-btn.on .mini-pill::after { transform: translateX(10px); }
    .maint-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .mwell { padding: 7px 8px; }
    .mwell-k { font-size: 9.5px; }
    .mwell-v { font-size: 11.5px; }
    button.btn { font-size: 11.5px; padding: 7px 8px; min-height: 32px; }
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
    this._tipCtl = cardTip(this, this.shadowRoot);
    this._config = Object.assign({}, DEFAULTS);
    this._hass = null;
    this._built = false;
    this._drawerOpen = false;
    this._favDraft = null;
    this._resetArmUntil = 0;
    this._resetTimer = null;
    this._els = null;
    this._offscreen = false;
    this._deferredRender = false;
    this._lastHassKey = null;
    this._seen = null;
    this._onVisibility = () => this._pause();
  }

  get _paused() {
    return this._offscreen || !!(typeof document !== "undefined" && document.hidden);
  }

  _hassKey() {
    const c = this._config;
    if (!c || !this._hass) return "";
    const keys = this._apKeys || (this._apKeys = Object.keys(DEFAULTS).filter(
      (k) => k !== "dashboard" && typeof DEFAULTS[k] === "string" && DEFAULTS[k].indexOf(".") > 0
    ));
    const prev = this._lastRefs;
    if (this._built && this._lastHassKey && prev && prev.length === keys.length) {
      let same = true;
      for (let i = 0; i < keys.length; i++) {
        const st = this._st(c[keys[i]]);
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
      const st = this._st(c[keys[i]]);
      nextRefs.push(st
        ? { ref: st, state: st.state, upd: st.last_updated, attr: st.attributes }
        : { ref: null, state: null, upd: null, attr: null });
      parts.push(st ? [st.state, st.attributes] : null);
    }
    this._lastRefs = nextRefs;
    return JSON.stringify(parts);
  }

  _pause() {
    const paused = this._paused;
    this.toggleAttribute("paused", paused);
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
    this._config = Object.assign({}, DEFAULTS, config || {});
    this._lastHassKey = null;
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
  }

  disconnectedCallback() {
    this._clearResetArm();
    if (this._seen) this._seen.disconnect();
    if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", this._onVisibility);
    }
    if (this._tipCtl) this._tipCtl.disconnect();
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
    installFonts();
    const c = this._config;
    const root = this.shadowRoot;
    root.innerHTML = `<style>${STYLE}</style>`;

    const card = document.createElement("ha-card");
    card.innerHTML = `
      <div class="hero" id="purHero">
        <div class="hero-body">
          <div class="hero-top">
            <div class="title-wrap" data-more="${c.fan}">
              <h2 class="title"></h2>
              <div class="sub"></div>
            </div>
            <div class="badges">
              <span class="badge pill" id="statusPill">—</span>
              <span class="badge" id="linkBadge" data-more="${c.fan}">—</span>
            </div>
          </div>

          <div class="hero-row">
            <div class="dial-col">
              <div class="dial-card" id="dialCard" data-more="${c.pm25}">
                <div class="dial-box">
                  <svg viewBox="0 0 220 220">
                    <defs>
                      <linearGradient id="purGrad" gradientUnits="userSpaceOnUse" x1="22" y1="198" x2="198" y2="22">
                        <stop offset="0%" stop-color="#4AD6C0"></stop>
                        <stop offset="35%" stop-color="#5BD48A"></stop>
                        <stop offset="70%" stop-color="#E3B341"></stop>
                        <stop offset="100%" stop-color="#F2664A"></stop>
                      </linearGradient>
                    </defs>
                    <circle id="fxRing" class="fx-ring" cx="110" cy="110" r="102" fill="none" stroke="#4ad6c0" stroke-width="1.5" stroke-dasharray="3 9"></circle>
                    <path id="dialTrack" fill="none" stroke="#2b3137" stroke-width="14" stroke-linecap="round"></path>
                    <path id="dialArc" fill="none" stroke="url(#purGrad)" stroke-width="14" stroke-linecap="round"></path>
                    <circle id="dialKnob" r="9" fill="${TXT}" stroke="${BG}" stroke-width="3"></circle>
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

              <div class="steps" id="stepRow">
                <button type="button" class="step-btn" id="favMinus" aria-label="Decrease favorite level">−</button>
                <button type="button" class="pwr" id="btnPower" role="switch" aria-checked="false" aria-label="Power">
                  <span class="pdot" id="pwrDot"></span>
                  <span id="pwrLabel">—</span>
                </button>
                <button type="button" class="step-btn" id="favPlus" aria-label="Increase favorite level">+</button>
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
        </div>

        <div class="banner hidden" id="banner">
          <span class="banner-dot"></span>
          <span id="bannerText"></span>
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
            <span class="ctl-lbl">Manual speed</span>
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
            <span class="ctl-lbl">Favorite level (0–11)</span>
            <span class="ctl-meta" id="favMeta">—</span>
          </div>
          <div class="fine-wrap">
            <input type="range" class="fav-range" id="favSlider" min="0" max="11" step="1" value="11" aria-label="Favorite level">
          </div>
        </div>

        <div>
          <div class="ctl-hd">
            <span class="ctl-lbl">Screen brightness</span>
            <span class="ctl-meta" id="screenMeta">—</span>
          </div>
          <div class="seg-3" id="screenBar">
            ${SCREENS.map((opt) =>
              `<button type="button" class="seg-item" data-screen="${opt}">${opt}</button>`
            ).join("")}
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-hd">
          <div class="panel-t">Unit features</div>
          <div class="panel-n" id="featCount">—</div>
        </div>
        <div class="feat-grid" id="featGrid">
          ${FEATURES.map(([key, lbl]) => `
            <button type="button" class="feat-btn" data-feat="${key}">
              <span class="mini-pill"></span>
              <span class="feat-label">${lbl}</span>
              <span class="feat-state">—</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="panel drawer">
        <button type="button" class="drawer-toggle" id="drawerToggle" aria-expanded="false">
          <span class="drawer-summary">
            <span>Filter &amp; maintenance</span>
            <span class="badge pill" id="drawerPill">—</span>
          </span>
          <span id="drawerArrow">+</span>
        </button>
        <div class="drawer-body hidden" id="drawerBody">
          <div class="fcard" id="filterCard" data-more="${c.filter}">
            <div class="fcard-hd">
              <span>HEPA + carbon filter life</span>
              <span id="filterPct" style="font-family:var(--mono);font-weight:600">—</span>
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
      purHero: q("#purHero"),
      titleWrap: q(".title-wrap"),
      title: q(".title"),
      sub: q(".sub"),
      statusPill: q("#statusPill"),
      linkBadge: q("#linkBadge"),
      btnPower: q("#btnPower"),
      pwrLabel: q("#pwrLabel"),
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
      screenMeta: q("#screenMeta"),
      screenBtns: qa("#screenBar .seg-item"),
      featCount: q("#featCount"),
      featBtns: qa("#featGrid .feat-btn"),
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

    const pct = pm25 !== null && !dead ? bandPct(Math.max(0, pm25)) : null;
    const accHex = pct !== null ? ramp(pct, AQI_EDGES, AQI_FADE) : meta.c;
    const softHex = pct !== null ? ramp(pct, SOFT_EDGES, AQI_FADE) : meta.soft;
    const topHex = pct !== null ? ramp(pct, HERO_TOP_EDGES, AQI_FADE) : meta.top;
    const midHex = pct !== null ? ramp(pct, HERO_MID_EDGES, AQI_FADE) : meta.mid;
    const [ar, ag, ab] = hexToRgb(accHex);

    els.card.setAttribute("data-dead", dead ? "1" : "0");
    els.card.setAttribute("data-off", !dead && !on ? "1" : "0");

    els.purHero.style.background = dead
      ? "linear-gradient(180deg, #17191c 0%, #121517 100%)"
      : !on
        ? "linear-gradient(180deg, #191d20 0%, #131619 100%)"
        : `radial-gradient(130% 150% at 12% -10%, ${topHex} 0%, ${midHex} 45%, #14181b 100%)`;

    if (on) {
      els.card.style.setProperty("--pm-acc", accHex);
      els.card.style.setProperty("--pm-soft", softHex);
      els.card.style.setProperty("--pm-edge-a", `rgba(${ar}, ${ag}, ${ab}, 0.53)`);
      els.card.style.setProperty("--pm-ring", `rgba(${ar}, ${ag}, ${ab}, 0.2)`);
      els.card.style.setProperty("--pm-glow", `rgba(${ar}, ${ag}, ${ab}, 0.35)`);
    } else {
      els.card.style.setProperty("--pm-acc", dead ? "#5c616b" : DIM);
      els.card.style.setProperty("--pm-soft", dead ? "#1c2024" : "#1f2428");
      els.card.style.setProperty("--pm-edge-a", "rgba(255, 255, 255, 0.14)");
      els.card.style.setProperty("--pm-ring", "rgba(0, 0, 0, 0)");
      els.card.style.setProperty("--pm-glow", "rgba(0, 0, 0, 0)");
    }

    if (dead) {
      els.card.style.setProperty("--pm-ctl", "#5c616b");
      els.card.style.setProperty("--pm-ctl-soft", "#1c2024");
      els.card.style.setProperty("--pm-ctl-edge", "rgba(255, 255, 255, 0.14)");
      els.card.style.setProperty("--pm-ctl-ring", "rgba(0, 0, 0, 0)");
      els.card.style.setProperty("--pm-ctl-glow", "rgba(0, 0, 0, 0)");
      els.card.style.setProperty("--pm-act-edge", INPUT_EDGE);
    } else {
      els.card.style.setProperty("--pm-ctl", accHex);
      els.card.style.setProperty("--pm-ctl-soft", softHex);
      els.card.style.setProperty("--pm-ctl-edge", `rgba(${ar}, ${ag}, ${ab}, 0.47)`);
      els.card.style.setProperty("--pm-ctl-ring", `rgba(${ar}, ${ag}, ${ab}, 0.18)`);
      els.card.style.setProperty("--pm-ctl-glow", `rgba(${ar}, ${ag}, ${ab}, 0.35)`);
      els.card.style.setProperty("--pm-act-edge", `rgba(${ar}, ${ag}, ${ab}, 0.24)`);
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
    els.linkBadge.textContent = dead ? "Offline" : "Local LAN";
    els.linkBadge.style.background = dead ? "#3a1414" : "#14321f";
    els.linkBadge.style.color = dead ? BAD : OK;

    els.btnPower.classList.toggle("on", on);
    els.btnPower.setAttribute("aria-checked", on ? "true" : "false");
    els.pwrLabel.textContent = dead ? "Offline" : on ? "On" : "Off";

    this._tip(els.titleWrap, c.name, pillText, "brand");
    this._tip(els.statusPill, "Status", pillText, "pill");
    this._tip(els.linkBadge, "Link", els.linkBadge.textContent, "link");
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
    const track = arcPath(110, 110, 86, 1);
    if (els.dialTrack.getAttribute("d") !== track.d) els.dialTrack.setAttribute("d", track.d);
    const frac = pm25 === null ? 0 : Math.min(1, Math.max(0.05, Math.log1p(Math.max(0, pm25)) / Math.log1p(150)));
    const arc = arcPath(110, 110, 86, frac);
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
    els.gaugeBandText.style.color = on ? accHex : MUTED;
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
    const favLive = this._live(c.fav_level);
    const liveFav = this._num(c.fav_level);
    const fav = this._favDraft !== null ? this._favDraft : liveFav;
    const favTxt = fav === null ? "—" : `Level ${fav.toFixed(0)} / 11 · ${rpmTxt}`;
    const favPct = fav === null ? 0 : Math.max(0, Math.min(100, (fav / 11) * 100));
    els.favMeta.textContent = favTxt;
    els.favSlider.style.setProperty("--fav-pct", `${favPct.toFixed(1)}%`);
    if (fav !== null && this.shadowRoot.activeElement !== els.favSlider) {
      els.favSlider.value = String(fav);
    }
    els.favMinus.setAttribute("data-dead", dead || !favLive ? "1" : "0");
    els.favPlus.setAttribute("data-dead", dead || !favLive ? "1" : "0");
    this._tip(els.favSlider, "Favorite level", favTxt, "fav_slider");
    this._tip(els.favMinus, "Favorite level down", fav === null ? "—" : `level ${fav.toFixed(0)}`, "fav_step");
    this._tip(els.favPlus, "Favorite level up", fav === null ? "—" : `level ${fav.toFixed(0)}`, "fav_step");

    // Features
    let onFeats = 0;
    els.featBtns.forEach((btn, idx) => {
      const [key, label, helpKey] = FEATURES[idx];
      const live = this._live(c[key]);
      const isOn = live && this._st(c[key]).state === "on";
      if (isOn) onFeats++;
      btn.classList.toggle("on", isOn);
      btn.querySelector(".feat-state").textContent = live ? (isOn ? "ON" : "OFF") : "—";
      this._tip(btn, label, live ? (isOn ? "on" : "off") : "offline", helpKey);
    });
    els.featCount.textContent = dead
      ? "unit offline — nothing to report"
      : `${onFeats} of ${FEATURES.length} on`;

    // Screen brightness
    const scrLive = this._live(c.screen);
    const scrOn = this._st(c.screen) && this._st(c.screen).state === "on";
    const activeScreen = scrLive && !scrOn
      ? "Off"
      : (this._live(c.brightness) ? String(this._st(c.brightness).state) : "");
    els.screenMeta.textContent = activeScreen || "—";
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
    const fCol = flife === null ? MUTED : flife <= 5 ? "var(--pm-bad)" : flife <= 15 ? "var(--pm-warn)" : "var(--pm-ok)";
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
    els.valFault.style.color = !faultLive ? MUTED : cleanFault ? "var(--pm-ok)" : "var(--pm-bad)";

    const dStatus = !cleanFault ? "Fault" : lowFilter ? "Low" : "OK";
    els.drawerPill.textContent = `${fPctTxt} · ${dStatus}`;
    const dColor = !cleanFault ? BAD : lowFilter ? WARN : OK;
    els.drawerPill.style.color = dColor;
    els.drawerPill.style.background = !cleanFault
      ? "#3a1414"
      : lowFilter
        ? "#3a2c0c"
        : "#14321f";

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
  "background:#0f1214;color:#4ad6c0;font-weight:600",
  "background:#1a1e21;color:#9aa0a6");
