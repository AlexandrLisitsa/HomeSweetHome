/**
 * Floor plan card.
 *
 * The isometric render of the flat, with each lamp's own light added onto it
 * as the lamp switches on, and the rooms' devices pinned where they stand. The
 * images come out of FloorPlan/ (see its README): one lights-off base, and per
 * lamp an overlay that is black except where that lamp adds light. Overlays are
 * *added* onto the base (`plus-lighter`), so any combination of lamps looks the
 * way the real ones do together.
 *
 * WHY NOT picture-elements
 * ------------------------
 * The stock card was the first version and fell short three ways: in a panel
 * view it is as wide as the screen and therefore taller than a Full HD one;
 * its style cannot follow an attribute, so a dimmable strip could only be on
 * or off in the picture; and it has no place for a brightness control.
 *
 * HOW BRIGHTNESS IS SHOWN
 * -----------------------
 *   - the light itself: the overlay's opacity follows brightness, so the room
 *     glows dimmer or brighter. Added light is linear in power, which is what
 *     opacity under plus-lighter is. The overlay was rendered at the lamp's
 *     normal power, so 100% = what the photo showed; a floor keeps 1% visible.
 *   - a ring gauge round the icon that fills with the level, and a glow in the
 *     lamp's colour that grows with it;
 *   - the number, under the icon, and a slider beside it while the lamp is on.
 *     Dragging previews the glow live and sends one call on release.
 *
 * DEVICES
 * -------
 * Anything else in a room: an A/C shows its mode and target and tints with the
 * mode, a plug shows the power it draws, a TV on/off, a sensor its reading.
 * An A/C with a `flow` (streamlines in pixels of the image, from make_dashboard.py)
 * shows its air leaving the unit while it runs, in the colour of its mode.
 * Tapping toggles what can be toggled (lights, switches, the TV) and opens the
 * dialog for the rest; holding always opens the dialog. A device with a `panel`
 * opens that card in a modal over the plan instead, as the printer does, set up by
 * `panel_config`: each A/C its tab of climate-console-card, the inverter
 * powmr-inverter-console-card, the pack jkbms-battery-console-card. Its tooltip's
 * tap line is then PANEL_TAP, and on a phone its row's name opens the console too.
 *
 * A phone follows a tap with a click a few ms later, aimed at whatever is under the
 * finger by then. The modal opens on the finger lift, so that click would land on the
 * console and open whatever sits there (the inverter's "Grid down" pill). So a modal
 * swallows every click for its first GHOST_MS.
 *
 * CLIMATE BADGES
 * --------------
 * A badge shows a room's temperature and humidity ("24.3 °C · 48%"). On a phone's
 * whole-flat view that would crowd the 24 px icons, so it shrinks to a 10 px pill
 * with the rounded temperature ("24 °C"); zoomed into a room it is whole again.
 * With a `panel` (climate-console-card, its Rooms tab) a tap on it or its row opens
 * that console over the plan; holding opens the temperature's dialog.
 *
 * ROOM TINT
 * ---------
 * A room with a `tint` (its mask from build_overlays.py, as the alpha of a
 * white image) and a `temperature` entity washes its floor when that reading
 * leaves 20-26 °C, a little more with every degree: warm from 26, at its
 * fullest by 34, cool from 20, at its fullest by 14. Even at its fullest it
 * stays a soft wash (TINT, ALPHA), never a red alarm. A comfortable room is
 * not tinted at all. The tint sits under the lamps' light, so a lit room
 * still glows on top of it.
 *
 * POWER PATH AND OUTAGES
 * ----------------------
 * Everything in the flat runs through the inverter, so with a `power` block the
 * plan shows how: a stream from the grid's entry and one between the pack and
 * the inverter (backwards while it charges), and one from the inverter along
 * the tops of the walls, like real wiring, to every lamp, plug, screen, fan and
 * printer that is on.
 * The paths come from make_dashboard.py, in pixels like an A/C's air; width and
 * pace follow the watts. The inverter's label says what it gives the house and
 * from where ("274 W to the house · on battery"), the pack's which way its own
 * power goes ("47% · −300 W").
 *
 * The grid is down when the inverter says so (its grid sensor is on), never
 * because DTEK says so. Then the flat dims, a red chip reads "Grid down · on
 * battery · 3.4 h left" (amber "Grid returning" during the 5-minute wait), and
 * what load shedding stepped down or cut gets an amber or red ring and a word.
 * With the grid up, a DTEK window today shows as an amber "Outage 14:00–18:00".
 * With a `panel` in the power block (dtek-shutdowns-card), a tap on any of those
 * chips opens the Shutdowns console over the plan.
 *
 * DAY AND NIGHT
 * -------------
 * The base is a 22:00 render. With a `day_image` (the same view at noon, lamps
 * off) and a `sun` entity, the noon picture fades in over it as the sun rises:
 * none below -6° of elevation, all of it above +6°, in between through civil
 * twilight. Lamps look weaker by day, as real ones do, so their overlays are
 * added at half strength at full day; the ring round the icon still says on.
 *
 * 3D PRINTER
 * ----------
 * One icon reads the printer's many entities. Off (its `online` sensor off) is a grey,
 * dimmed icon and nothing else. On, its colour says what it does: green Ready; amber
 * breathing while it heats, the ring filling towards the target; blue pulsing while it
 * prints, the ring filling with the job and the label "42% · 1 h 10 m"; amber Paused;
 * ice-blue Cooling while the plate is 40 °C or more after a job (the ring drains as it
 * cools), then green "Take it off" for two hours; red Error, with a red chip on the plan
 * when nothing outranks it (a tap on the chip opens the console too). Its chamber light has an overlay like a lamp's. An open
 * door puts a door pip on the icon (amber while it prints or heats), and while the
 * printer is warm its heat drifts out of the front (`flow`, like an A/C's air). Tap:
 * its console (`panel`, the card of the printer's own dashboard) in a modal over the
 * plan; Esc, the cross or a click beside it closes it. The console card is made when
 * the modal opens and removed when it closes, so its camera refresh stops with it.
 * Without that card loaded the tap goes to `dashboard`, else to the camera. Hold: its
 * status.
 *
 * PRESENCE
 * --------
 * A `presence` sensor (a binary_sensor) sits where it hangs; while it sees
 * someone, rings ripple out from it. Tapping or holding opens its dialog.
 *
 * READABLE ON ANY PICTURE, UNDER ANY THEME
 * ----------------------------------------
 * The card is a dark scene whatever HA's theme: its colours are its own
 * (--fp-* on :host), never the theme's text colours, which are dark in the
 * light theme. Every word on the picture sits on a dark pill, so it reads the
 * same on the night render and the bright noon one. The tests check each pair
 * against WCAG AA (4.5:1), a pill as if over pure white.
 *
 * TWO LAYOUTS, ONE CONFIG
 * -----------------------
 * Wide (a desktop, a tablet): the whole flat, sized to fit the screen's height,
 * everything on the plan. Narrow (under NARROW px of card width, i.e. a phone):
 * the whole flat at phone width is a thumbnail, so a row of room chips picks
 * what to show -- a room zooms the picture to that room's `focus` and lists only
 * its controls, as full-width rows under the picture; "All" shows the flat with
 * every row, grouped by room. The choice is remembered per device.
 *
 *   type: custom:floorplan-card
 *   image: /local/floorplan/base.png?v=1
 *   rooms:
 *     - { id: kitchen, name: Kitchen, focus: { x0: 53.5, y0: 10.2, x1: 100, y1: 63.5 },
 *         tint: /local/floorplan/tint_kitchen.png?v=1, temperature: sensor.kitchen_temperature }
 *   lights:            # things with an overlay: light.*, switch.* (a relay), or a
 *                      # media_player.* whose screen glows; `color` sets the glow
 *     - { entity: light.kitchen, overlay: /local/floorplan/kitchen.png?v=1,
 *         x: 76.2, y: 21.6, room: kitchen, name: Ceiling, icon: mdi:ceiling-light }
 *   devices:           # everything else; `value` is an entity shown as the reading
 *     - { entity: climate.kitchen_ac, x: 80, y: 30, room: kitchen,
 *         flow: ["M 740 330 L 712 368 L 690 401", ...],
 *         panel: climate-console-card, panel_config: { tab: bedroom },
 *         dashboard: /dashboard-climate/bedroom }
 *     - { entity: switch.ac_plug, value: sensor.ac_plug_power, x: 82, y: 40, room: kitchen }
 *   badges:
 *     - { entities: [sensor.kitchen_temperature, sensor.kitchen_humidity],
 *         x: 70.8, y: 29.6, room: kitchen,
 *         panel: climate-console-card, panel_config: { tab: rooms }, dashboard: /dashboard-climate/rooms }
 *   presence:
 *     - { entity: binary_sensor.hallway_motion, x: 30, y: 40, room: hallway, name: Motion }
 *   printers:          # entity is its print status; every other entity is optional but online
 *     - { entity: sensor.p2s_print_status, online: binary_sensor.p2s_online, x: 40, y: 30,
 *         room: bedroom, overlay: /local/floorplan/p2s_chamber.png?v=1, flow: ["M ..."],
 *         progress, remaining, stage, bed, bed_target, nozzle, nozzle_target,
 *         door, light, error, hms, camera,
 *         panel: p2s-printer-console-card, panel_fill: true, dashboard: /dashboard-printer }
 *   day_image: /local/floorplan/base_day.png?v=1    # optional, with sun
 *   sun: sun.sun
 *
 *   power:             # optional; written by make_dashboard.py from rooms.py POWER
 *     hub_entity: sensor.inverter_output, battery_entity: sensor.battery_soc,
 *     grid: sensor.grid_power, battery_power: sensor.battery_power,
 *     down: binary_sensor.house_on_battery, returning: binary_sensor.grid_in_range,
 *     runtime: sensor.battery_runtime, shedding: sensor.load_shedding,
 *     priority: select.power_priority, dtek_start: sensor.next_start, dtek_end: sensor.next_end,
 *     panel: dtek-shutdowns-card, panel_config: { blocks: [hero, timeline, week, source] },
 *     dashboard: /dashboard-dtek/shutdowns,
 *     grid_path: "M ...", battery_path: "M ...",
 *     loads: [{ entity: light.kitchen, room: kitchen, path: "M ..." },
 *             { entity: switch.ac_plug, value: sensor.ac_plug_power, room: bedroom, path: "M ..." }]
 *
 * x and y are % of the image (a flow or power path alone is in its pixels); everything but
 * entity, x and y is optional.
 */

const CARD = "floorplan-card";
import { cardTip } from "./card-tip.js?v=1.0.1";
import { mix, ramp } from "./card-ramp.js?v=1.0.0";

const VERSION = "1.34.3";

// Glow colour for a lamp that reports none: the warm white it was rendered in.
const WARM = [255, 180, 107];
const KELVIN_STOPS = [
  [2000, [255, 162, 74]],
  [2700, [255, 184, 108]],
  [3500, [255, 210, 158]],
  [4500, [245, 232, 218]],
  [5500, [218, 232, 255]],
  [6500, [186, 216, 255]],
];
// Lowest overlay opacity for a lamp that is on. Linear would make 1% invisible,
// and "on but you cannot see it" reads as broken.
const FLOOR = 0.12;
const HOLD_MS = 500;
// Card width below which the phone layout takes over.
const NARROW = 600;
const ROOM_KEY = CARD + ":room";
const TOGGLES = ["light", "switch", "input_boolean", "fan", "media_player"];

const HVAC = {
  cool: ["Cool", [79, 195, 247]],
  heat: ["Heat", [255, 138, 101]],
  dry: ["Dry", [255, 213, 79]],
  fan_only: ["Fan", [176, 190, 197]],
  auto: ["Auto", [129, 199, 132]],
  heat_cool: ["Auto", [129, 199, 132]],
};
// Air purifier smooth AQI colour ramp (matches card-ramp.js / inverter scales).
const PUR_EDGES = [
  [16, "#4AD6C0", "#5BD48A"],
  [40, "#5BD48A", "#E3B341"],
  [72, "#E3B341", "#F2664A"],
];
const PUR_FADE = 8;

function purBandPct(pm) {
  const v = Math.max(0, pm);
  if (v <= 12) return (v / 12) * 16;
  if (v <= 35) return 16 + ((v - 12) / 23) * 24;
  if (v <= 75) return 40 + ((v - 35) / 40) * 32;
  return Math.min(100, 72 + ((Math.min(150, v) - 75) / 75) * 28);
}

function hexRgb(hex) {
  return [
    parseInt(hex.substr(1, 2), 16),
    parseInt(hex.substr(3, 2), 16),
    parseInt(hex.substr(5, 2), 16),
  ];
}
// The climate card's bands (climate-console-card.js `_comfort`), named in a
// badge's tooltip so both cards say the same about a room.
const COMFORT = [
  [(t) => t >= 32, "hot"],
  [(t) => t > 26, "warm"],
  [(t) => t < 20, "cool"],
];
// A room's floor tint: none at 20-26 °C, then a wash that deepens degree by
// degree to its fullest `span` degrees out, and no further. Its hue drifts from
// `from` to `to` on the way, and its opacity from ALPHA[0] to ALPHA[1] -- low
// on purpose: a very hot room reads as a warmer floor, never as a red alarm.
const TINT = {
  warm: { edge: 26, span: 8, from: [255, 179, 113], to: [236, 128, 98] },
  cool: { edge: 20, span: -6, from: [160, 205, 235], to: [120, 175, 225] },
};
const ALPHA = [0.05, 0.2];
// The power path: grid and battery in the inverter console card's colours. Its load
// blue would read here as an A/C's cool air, so loads are a lavender that no A/C mode
// or lamp uses. A stream's speed and width follow its watts against that card's scales.
const GRID_C = [174, 132, 70];
const BATT_C = [88, 149, 105];
const LOAD_C = [190, 170, 255];
const BAD_C = [187, 99, 91];
const MAX_LOAD_W = 2400;
const MAX_BATT_W = 1600;
// Below this a reading is noise or standby, not power moving.
const MOVING_W = 20;
// One dash plus its gap along a wire, in px of the picture; `.stream path.current` in STYLE.
const CURRENT_PERIOD = 60;
const PLUG_W = 5;
const ON_GREEN = [102, 187, 106];
const MEDIA = [186, 104, 200];
const NEUTRAL = [144, 164, 174];
const VG_BLUE = [90, 156, 255];
const VG_AMBER = [255, 166, 0];
const VG_RED = [219, 68, 55];
const VG_OVER = [192, 132, 252];
// A presence sensor's ripple: a mint no lamp, A/C mode or wire uses.
const PRESENCE_C = [77, 220, 190];
// The 3D printer: a blue for printing, the house amber for heat and pauses, ice for a
// plate cooling down, green when it is ready or the print can come off, red for a fault.
const PRINT_C = {
  printing: [100, 170, 255], heating: [255, 167, 38], paused: [255, 167, 38],
  cooling: [150, 210, 245], done: [102, 187, 106], ready: [102, 187, 106],
  error: [229, 83, 75], off: [144, 164, 174],
};
// Below this the print comes off the plate cleanly: p2s_plate_cool in bambu_printer.yaml.
const PLATE_COOL_C = 40;
// A nozzle this hot (or a plate at PLATE_COOL_C) still gives off heat through an open door.
const HOT_NOZZLE_C = 60;
// How long after a job "Take it off" shows; then the printer is just Ready.
const DONE_MS = 2 * 3600 * 1000;
// Sun elevation (°) at which the noon picture starts to show, and is all there is.
const DAWN = [-6, 6];
// A lamp's overlay at full day, as a share of its night strength.
const DAY_LAMP = 0.5;
const BLOOM_MS = 900;
const SVG = "http://www.w3.org/2000/svg";
// One puff's trip along a stream; keep in step with `.flow path` in STYLE.
const BLOW_S = 2.6;

const DEFAULT_ICON = {
  light: "mdi:lightbulb", switch: "mdi:power-socket-eu", climate: "mdi:air-conditioner",
  media_player: "mdi:television", sensor: "mdi:router-wireless", fan: "mdi:fan",
  binary_sensor: "mdi:motion-sensor",
};

// Lines 2-4 of every tooltip (HomeAssistant/docs/dashboard-tooltips.md); line 1,
// the name and its state, is built as the card renders. Keep in step with the
// header above and FloorPlan/README.md.
const PRESS = "Tap the icon: on or off. Hold it for 500 ms: opens its dialog.";
const PRESS_PANEL = "Tap the icon: on or off. Hold it for 500 ms: opens presets & palette.";
const HELP = {
  lamp: "A lamp; its room on the plan lights up with it, dimmer at a lower brightness.\n"
    + "E.g. the LED strip at 25 %: the kitchen glows faintly and its ring is a quarter full.\n"
    + PRESS,
  cct_lamp: "Ceiling lamp; room brightness and Kelvin colour warmth follow live on the plan.\n"
    + "E.g. 60 % · 3200 K: balanced warm light capped safely below 100 % thermal boost.\n"
    + PRESS_PANEL,
  screen: "The TV; while it is on, its screen lights the living room on the plan.\n"
    + "E.g. On while it plays or sits idle; Off or standby leaves the room dark.\n"
    + PRESS,
  slider: "Sets the lamp's brightness; the room on the plan glows to match as you drag.\n"
    + "E.g. drag the LED strip to 25 % for a soft kitchen light; at 0 % it turns off.\n"
    + "The level is sent once, when you let go.",
  slider_capped: "Sets brightness within the active cap; room glow updates live as you drag.\n"
    + "E.g. capped at 60 % by default; unlock 100 % boost in the lamp console.\n"
    + "The level is sent once, when you let go.",
  switch: "Switches it on or off, the same as a tap on its icon.\n"
    + "E.g. off on a lamp darkens its room on the plan; off on an A/C plug cuts that A/C.",
  ac: "The room's A/C: its mode and target; while it runs, air streams out in the mode's colour.\n"
    + "E.g. Cool 23°: blue streams, Heat orange; the living room unit shows its last sent mode.",
  purifier: "The bedroom air purifier: mode, PM2.5 and clean-air streams in the air-quality colour.\n"
    + "E.g. Auto · 4 μg/m³: mint streams for clean air, amber or coral when particles climb.",
  plug: "A switched device; with a meter on it, the power it draws right now.\n"
    + "E.g. an A/C plug at 25–60 W: the A/C's fan alone; from about 150 W, its compressor.\n"
    + "Tap or hold: opens its dialog (direct click toggle disabled to prevent misclicks).",
  vg_plug: "Voltage-protected plug showing live power draw or restore countdown.\n"
    + "E.g. blue = normal, amber = waiting idle, red = cut, ticking ring = restore.\n"
    + PRESS,
  reading: "A live reading from the device pinned here.\n"
    + "E.g. Battery: the 8S 280 Ah pack's charge in %; Router: its current download speed.",
  presence: "A presence sensor where it hangs; rings ripple out from it while it sees someone.\n"
    + "E.g. the hallway's motion sensor: ripples for 30 s after you walk past, then Clear.\n"
    + "Tap or hold: opens its dialog.",
  badge: "Temperature and humidity from the room's Aqara sensor; outside 20–26 °C its floor tints.\n"
    + "E.g. 27 °C: a faint warm wash, deeper each degree up to 34 °C; under 20 °C, a cool one.\n"
    + "Tap: opens the temperature's dialog.",
  hub: "The inverter every socket runs through: the power it gives the house, and its source.\n"
    + "E.g. 274 W to the house · on battery while the pack gives 300 W: the inverter uses 26 W.",
  down: "The inverter sees no mains, so the whole flat runs on the 280 Ah pack.\n"
    + "E.g. 3.4 h left at the current draw; load shedding steps the A/Cs down at 80 % and 60 %.",
  returning: "Mains is back in 185–250 V; the inverter waits 5 steady minutes before using it.\n"
    + "E.g. a flicker during the wait starts it again; the house stays on the pack meanwhile.",
  dtek: "DTEK's schedule says the power will be off then; the plan turns red if it really goes.\n"
    + "E.g. 14:00–18:00: the pack is charged up beforehand so the house rides it out.",
  printer: "The 3D printer: its colour says what it does; the ring fills with heat or the print.\n"
    + "E.g. blue 42% · 1 h 10 m: printing; amber: heating; ice-blue: cooling; green: Take it off.\n"
    + "Tap: opens the printer console over the plan. Hold it for 500 ms: opens its status.",
  chamber: "Switches the light inside the 3D printer; the corner round it lights up on the plan.\n"
    + "E.g. on to look at a print through the door or on the camera; it uses a couple of watts.",
  printer_error: "The 3D printer reports a fault: a failed print or an HMS error.\n"
    + "E.g. a filament runout or a clogged nozzle; the message is on the printer's screen.\n"
    + "Tap: opens the printer console over the plan.",
  chip: "Zooms the plan to this room and lists only its controls below it.\n"
    + "E.g. Bedroom: its A/C and plug, the router, the 3D printer and the room's climate.\n"
    + "This phone remembers the choice.",
  all: "Shows the whole flat, with every control listed below under its room.\n"
    + "E.g. 5 lights and 8 devices across six rooms, each room under its own heading.\n"
    + "This phone remembers the choice.",
};

// What a tap does on anything with a console (`panel`): it replaces the help's own tap line.
const PANEL_TAP = "Tap: opens its console over the plan. Hold it for 500 ms: opens its dialog.";

// What a tap on the outage chip does when the power block names a console.
const CHIP_TAP = "Tap: opens the Shutdowns console over the plan.";
// How long a new modal ignores clicks: a phone's click after the opening tap.
const GHOST_MS = 600;
const POWER_CHIPS = ["down", "returning", "dtek"];

/** HELP[kind] for this item: with a `panel`, its tap line is PANEL_TAP. */
function helpFor(kind, item) {
  const lines = HELP[kind].split("\n");
  if (!item || !item.panel) return lines.join("\n");
  return lines.filter((l) => !/^Tap\b/.test(l)).concat(PANEL_TAP).join("\n");
}

class FloorplanCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tipCtl = cardTip(this, this.shadowRoot);
    this._fingerprint = null;
    this._dragging = null;
    this._narrow = false;
    this._ar = null;
    this._day = 0;
    // Off screen or in a hidden tab, nothing on the plan needs to move.
    this._offscreen = false;
    this._onVisibility = () => this._pause();
    try {
      this._room = window.localStorage.getItem(ROOM_KEY) || "all";
    } catch (e) {
      this._room = "all";
    }
  }

  setConfig(config) {
    if (!config || !config.image) throw new Error(CARD + ": image is required");
    const lights = config.lights || [];
    const devices = config.devices || [];
    const badges = config.badges || [];
    const presence = config.presence || [];
    const printers = config.printers || [];
    const rooms = (config.rooms || []).slice();
    for (const l of lights) {
      if (!l.entity || !l.overlay || l.x == null || l.y == null) {
        throw new Error(CARD + ": every light needs entity, overlay, x and y");
      }
    }
    for (const d of devices) {
      if (!d.entity || d.x == null || d.y == null) {
        throw new Error(CARD + ": every device needs entity, x and y");
      }
    }
    for (const b of badges) {
      if (!Array.isArray(b.entities) || !b.entities.length || b.x == null || b.y == null) {
        throw new Error(CARD + ": every badge needs entities (a list), x and y");
      }
    }
    for (const p of presence) {
      if (!p.entity || p.x == null || p.y == null) {
        throw new Error(CARD + ": every presence sensor needs entity, x and y");
      }
    }
    for (const p of printers) {
      if (!p.entity || !p.online || p.x == null || p.y == null) {
        throw new Error(CARD + ": every printer needs entity, online, x and y");
      }
    }
    if (!!config.day_image !== !!config.sun) {
      throw new Error(CARD + ": day_image and sun go together");
    }
    // The single-room config of 1.1 (a top-level focus) still works: it is one room.
    if (!rooms.length && config.focus) rooms.push({ id: "main", name: "Rooms", focus: config.focus });
    for (const r of rooms) {
      const f = r.focus;
      if (!r.id || !f || !(f.x1 > f.x0 && f.y1 > f.y0)) {
        throw new Error(CARD + ": every room needs an id and a focus with x0 < x1, y0 < y1");
      }
    }
    const power = config.power || null;
    if (power && (!Array.isArray(power.loads) || power.loads.some((l) => !l.entity || !l.path))) {
      throw new Error(CARD + ": power needs loads, each with entity and path");
    }
    const links = Array.isArray(config.links) ? config.links : [];
    this._config = {
      image: config.image, rooms, lights, devices, badges, presence, printers, power, links,
      dayImage: config.day_image || null, sun: config.sun || null,
    };
    if (this._room !== "all" && !rooms.some((r) => r.id === this._room)) this._room = "all";
    this._built = false;
    this._fingerprint = null;
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._panel) {
      for (const c of this._panel.cards) c.hass = hass;
    }
    if (this._config) this._render();
  }

  connectedCallback() {
    if (this._tipCtl) this._tipCtl.connect();
    if (!this._resize && window.ResizeObserver) {
      this._resize = new ResizeObserver((entries) => {
        const width = entries[0].contentRect.width;
        const narrow = width > 0 && width < NARROW;
        if (narrow !== this._narrow) {
          this._narrow = narrow;
          this._layout();
        }
      });
    }
    if (this._resize) this._resize.observe(this);
    if (!this._seen && window.IntersectionObserver) {
      this._seen = new window.IntersectionObserver((entries) => {
        this._offscreen = !entries[entries.length - 1].isIntersecting;
        this._pause();
      });
    }
    if (this._seen) this._seen.observe(this);
    if (typeof document.addEventListener === "function") {
      document.addEventListener("visibilitychange", this._onVisibility);
    }
  }

  disconnectedCallback() {
    this._syncVgTimer(false);
    this._closePanel();
    if (this._tipCtl) this._tipCtl.disconnect();
    if (this._resize) this._resize.disconnect();
    if (this._seen) this._seen.disconnect();
    if (typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", this._onVisibility);
    }
  }

  /** Every animation on the plan holds still while no one can see it. */
  _pause() {
    const hidden = this._offscreen || !!(typeof document !== "undefined" && document.hidden);
    if (this._card) this._card.classList.toggle("paused", hidden);
    this._syncVgTimer(!hidden && Boolean(this._vgActive));
  }

  getCardSize() {
    return 12;
  }

  static getStubConfig() {
    return { image: "/local/floorplan/base.png", lights: [], devices: [], badges: [] };
  }

  // --- state reading -------------------------------------------------------

  _stateObj(id) {
    return (this._hass && this._hass.states && this._hass.states[id]) || null;
  }

  /** 0..1 for a lamp that is on, 0 for one that is not. Relays are 1 when on. */
  _level(st) {
    if (!this._isOn(st)) return 0;
    const b = st.attributes.brightness;
    return typeof b === "number" ? Math.max(0, Math.min(1, b / 255)) : 1;
  }

  _dimmable(st) {
    const modes = (st && st.attributes.supported_color_modes) || [];
    return modes.some((m) => m !== "onoff");
  }

  /** A lamp or relay is on when "on"; a TV lit as a lamp, whenever it is not off. */
  _isOn(st) {
    if (!st) return false;
    if ((st.entity_id || "").startsWith("media_player.")) {
      return ["off", "standby", "unavailable", "unknown"].indexOf(st.state) < 0;
    }
    return st.state === "on";
  }

  _kelvin(st) {
    if (!st || !st.attributes) return null;
    const k = st.attributes.color_temp_kelvin;
    if (typeof k === "number" && isFinite(k) && k > 0) return k;
    const m = st.attributes.color_temp;
    return typeof m === "number" && isFinite(m) && m > 0 ? Math.round(1e6 / m) : null;
  }

  _kelvinRgb(kelvin) {
    const k = Math.max(KELVIN_STOPS[0][0], Math.min(KELVIN_STOPS[KELVIN_STOPS.length - 1][0], kelvin));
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

  _coolMix(st) {
    const raw = this._kelvin(st);
    if (raw != null) {
      const k = Math.max(2500, Math.min(6500, raw));
      return Math.max(0, Math.min(1, (1 / 2500 - 1 / k) / (1 / 2500 - 1 / 6500)));
    }
    const c = st && st.attributes && st.attributes.rgb_color;
    if (Array.isArray(c) && c.length === 3) {
      const warmCool = (c[2] - c[0]) / Math.max(1, Math.max(c[0], c[1], c[2]));
      return Math.max(0, Math.min(1, 0.5 + warmCool * 0.65));
    }
    const k = 3200;
    return Math.max(0, Math.min(1, (1 / 2000 - 1 / k) / (1 / 2000 - 1 / 6500)));
  }

  _lightMaxPct(cfgItem) {
    if (!cfgItem || !(cfgItem.cap_pct > 0)) return 100;
    const boost = cfgItem.boost_entity && this._stateObj(cfgItem.boost_entity);
    return boost && boost.state === "on" ? 100 : cfgItem.cap_pct;
  }

  _rgb(st) {
    const c = st && st.attributes.rgb_color;
    if (Array.isArray(c) && c.length === 3 && st.attributes.color_mode !== "color_temp") return c;
    const k = this._kelvin(st);
    return k != null ? this._kelvinRgb(k) : WARM;
  }

  _domain(id) {
    return id.split(".")[0];
  }

  _name(cfgItem, entityId) {
    const st = this._stateObj(entityId);
    return cfgItem.name || (st && st.attributes.friendly_name) || entityId;
  }

  _number(st, digits) {
    if (!st || st.state === "" || isNaN(Number(st.state))) return "—";
    const unit = st.attributes.unit_of_measurement || "";
    const d = digits != null ? digits : unit === "%" || unit === "W" || /bit|B\/s/.test(unit) ? 0 : 1;
    return Number(st.state).toFixed(d) + (unit === "%" ? "%" : unit ? " " + unit : "");
  }

  /** What a device shows: short reading, whether it counts as active, its colour. */
  _deviceLook(cfgItem) {
    const st = this._stateObj(cfgItem.entity);
    const domain = this._domain(cfgItem.entity);
    const value = cfgItem.value ? this._stateObj(cfgItem.value) : null;
    if (!st || st.state === "unavailable") return { text: "Unavailable", active: false, rgb: NEUTRAL };
    if (domain === "climate") {
      if (st.state === "off") return { text: "Off", active: false, rgb: NEUTRAL };
      const [label, rgb] = HVAC[st.state] || [st.state, NEUTRAL];
      const t = st.attributes.temperature;
      return { text: label + (t != null ? " " + Math.round(t) + "°" : ""), active: true, rgb };
    }
    if (domain === "fan") {
      if (st.state !== "on") return { text: "Off", active: false, rgb: NEUTRAL, hex: "#90A4AE", blowS: BLOW_S };
      const preset = st.attributes.preset_mode;
      const pct = Number(st.attributes.percentage);
      const mode = ["Auto", "Sleep", "Favorite"].indexOf(preset) >= 0 ? preset
        : Number.isFinite(pct) && pct > 0 ? (pct <= 34 ? "Level 1" : pct <= 67 ? "Level 2" : "Level 3") : "On";
      const pm = value && value.state !== "" && !isNaN(Number(value.state)) ? Number(value.state) : null;
      const hex = pm == null ? "#4AD6C0" : ramp(purBandPct(pm), PUR_EDGES, PUR_FADE);
      const rgb = hexRgb(hex);
      const blowS = preset === "Sleep" ? 3.8 : preset === "Auto" ? 2.6
        : !Number.isFinite(pct) || pct <= 0 ? 2.6 : pct >= 90 ? 1.4 : pct >= 60 ? 1.9 : pct >= 30 ? 2.5 : 3.0;
      return { text: mode + (pm != null ? " · " + Math.round(pm) + " μg/m³" : ""), active: true, rgb, hex, blowS };
    }
    if (domain === "media_player") {
      const on = st.state !== "off" && st.state !== "standby";
      return { text: on ? "On" : "Off", active: on, rgb: MEDIA };
    }
    if (TOGGLES.indexOf(domain) >= 0) {
      const on = st.state === "on";
      return { text: value ? this._number(value) : on ? "On" : "Off", active: on, rgb: ON_GREEN };
    }
    return { text: this._number(value || st), active: true, rgb: NEUTRAL };
  }

  _vgRemaining(rec, timerSt) {
    if (rec && rec.stabilize_ends_at) {
      const endMs = new Date(rec.stabilize_ends_at).getTime();
      if (Number.isFinite(endMs)) return Math.max(0, (endMs - Date.now()) / 1000);
    }
    if (timerSt && timerSt.attributes && timerSt.attributes.finishes_at) {
      const endMs = new Date(timerSt.attributes.finishes_at).getTime();
      if (Number.isFinite(endMs)) return Math.max(0, (endMs - Date.now()) / 1000);
    }
    return 0;
  }

  _vgInfo(cfg, look) {
    const id = cfg.voltage_guard;
    const baseRgb = Array.isArray(cfg.color) && cfg.color.length === 3 ? cfg.color : VG_BLUE;
    const enSt = this._stateObj("input_boolean." + id + "_voltage_protection");
    const enabled = !enSt || enSt.state === "on";
    const vpSt = this._stateObj("sensor.voltage_protection");
    const devs = vpSt && vpSt.attributes && vpSt.attributes.devices;
    const rec = devs && typeof devs === "object" ? devs[id] : null;
    const mode = enabled && rec && rec.mode ? rec.mode : "idle";
    if (mode === "stabilizing") {
      const timerSt = this._stateObj("timer." + id + "_voltage_stabilize");
      const stabSt = this._stateObj("input_number." + id + "_stabilize_minutes");
      const totalSec = (stabSt && Number.isFinite(Number(stabSt.state)) ? Number(stabSt.state) : 10) * 60;
      const remSec = this._vgRemaining(rec, timerSt);
      const frac = Math.max(0.02, Math.min(1, remSec / Math.max(1, totalSec)));
      const whole = Math.max(0, Math.ceil(remSec));
      const clock = `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
      return { mode, rgb: baseRgb, active: true, level: frac, label: clock, tipVal: `Restoring ${clock}` };
    }
    if (mode === "waiting_idle") {
      return { mode, rgb: VG_AMBER, active: true, level: 1, label: look.text, tipVal: `Waiting idle (${look.text})` };
    }
    if (mode === "cut") {
      const vSt = this._stateObj("sensor." + id + "_plug_voltage");
      const vTxt = vSt && Number.isFinite(Number(vSt.state)) ? `${Math.round(Number(vSt.state))} V` : "";
      return { mode, rgb: VG_RED, active: false, level: 1, label: "Cut", tipVal: vTxt ? `Cut off (${vTxt})` : "Cut off" };
    }
    if (mode === "override") {
      return { mode, rgb: VG_OVER, active: look.active, level: look.active ? 1 : 0, label: look.text, tipVal: `Override (${look.text})` };
    }
    return {
      mode: "idle",
      rgb: baseRgb,
      active: look.active,
      level: look.active ? 1 : 0,
      label: look.text === "Off" ? "" : look.text,
      tipVal: look.text,
    };
  }

  _syncVgTimer(active) {
    if (this._vgInterval === undefined) this._vgInterval = null;
    if (active && this.isConnected !== false && !(typeof document !== "undefined" && document.hidden)) {
      if (this._vgInterval == null) {
        this._vgInterval = window.setInterval(() => {
          if (this.isConnected === false || (typeof document !== "undefined" && document.hidden)) {
            this._syncVgTimer(false);
            return;
          }
          this._render();
        }, 1000);
      }
    } else if (this._vgInterval != null) {
      window.clearInterval(this._vgInterval);
      this._vgInterval = null;
    }
  }

  /** What is heating, {what, now, target}, or null: the plate first, then the nozzle. */
  _heating(c) {
    for (const [what, nowId, targetId] of [["Plate", c.bed, c.bed_target], ["Nozzle", c.nozzle, c.nozzle_target]]) {
      const now = this._num(nowId);
      const target = this._num(targetId);
      if (now != null && target != null && target > 0 && target - now > 5) return { what, now, target };
    }
    return null;
  }

  /** The job finished less than DONE_MS ago. */
  _recentFinish(c) {
    const st = this._stateObj(c.entity);
    if (!st || st.state !== "finish") return false;
    const since = Date.parse(st.last_changed);
    return !isNaN(since) && Date.now() - since < DONE_MS;
  }

  /**
   * What the printer's icon shows: `state` (off, ready, heating, printing, paused,
   * cooling, done, error), its label, colour, ring `level` and motion; whether its door
   * is open (`pip`, amber while `busy`), its heat drifts out (`puffs`), its light is on.
   */
  _printerLook(c) {
    const on = (id) => {
      const st = id && this._stateObj(id);
      return !!st && st.state === "on";
    };
    const st = this._stateObj(c.entity);
    const status = st ? st.state : "unavailable";
    const light = on(c.light);
    if (!on(c.online) || ["offline", "unavailable", "unknown"].indexOf(status) >= 0) {
      return { state: "off", text: "Off", rgb: PRINT_C.off, level: 0, motion: "", pip: "", busy: false, puffs: false, light };
    }
    const bed = this._num(c.bed);
    const nozzle = this._num(c.nozzle);
    const progress = this._num(c.progress);
    const pct = progress != null ? Math.max(0, Math.min(100, Math.round(progress))) : null;
    const heat = this._heating(c);
    let look;
    if (on(c.error) || on(c.hms) || status === "failed") {
      look = { state: "error", text: status === "failed" ? "Failed" : "Error", level: 1, motion: "alert" };
    } else if (status === "pause") {
      look = { state: "paused", text: "Paused" + (pct != null ? " " + pct + "%" : ""), level: (pct || 0) / 100, motion: "" };
    } else if (heat) {
      look = { state: "heating", text: "Heating " + Math.round(heat.now) + "→" + Math.round(heat.target) + "°",
        level: Math.max(0, Math.min(1, heat.now / heat.target)), motion: "breathe", heat };
    } else if (status === "prepare") {
      look = { state: "heating", text: "Preparing", level: 0, motion: "breathe" };
    } else if (status === "running") {
      const left = hoursText(this._num(c.remaining));
      look = { state: "printing", text: [pct != null ? pct + "%" : null, left].filter(Boolean).join(" · ") || "Printing",
        level: (pct || 0) / 100, motion: "pulse" };
    } else if (status === "finish" && bed != null && bed >= PLATE_COOL_C) {
      look = { state: "cooling", text: "Cooling " + Math.round(bed) + "°",
        level: Math.max(0.05, Math.min(1, (bed - PLATE_COOL_C) / 30)), motion: "halo" };
    } else if (this._recentFinish(c)) {
      look = { state: "done", text: "Take it off", level: 1, motion: "" };
    } else {
      look = { state: "ready", text: "Ready", level: 1, motion: "" };
    }
    look.rgb = PRINT_C[look.state];
    look.busy = ["printing", "heating", "paused"].indexOf(look.state) >= 0;
    look.pip = on(c.door) ? "door" : look.state === "done" ? "done" : "";
    look.puffs = on(c.door) && ((bed != null && bed >= PLATE_COOL_C) || (nozzle != null && nozzle >= HOT_NOZZLE_C));
    look.light = light;
    return look;
  }

  /** The COMFORT band a temperature entity is in, or null: comfortable, or no reading. */
  _comfort(id) {
    const st = id && this._stateObj(id);
    if (!st || st.state === "" || isNaN(Number(st.state))) return null;
    const t = Number(st.state);
    return COMFORT.find(([test]) => test(t)) || null;
  }

  /** Smooth day/twilight/night ambient backdrop behind the plan, driven by sun.sun. */
  _paintAtmosphere() {
    if (!this._card) return;
    const d = this._day || 0;
    const st = this._config.sun && this._stateObj(this._config.sun);
    const elev = st ? Number(st.attributes.elevation) : NaN;
    const dusk = !isNaN(elev) ? Math.max(0, 1 - Math.abs(elev) / 14) : 0;
    const mix = (a, b, t) => Math.round(a + (b - a) * t);
    const rgb = (c1, c2, t) => `rgb(${mix(c1[0], c2[0], t)}, ${mix(c1[1], c2[1], t)}, ${mix(c1[2], c2[2], t)})`;
    const dayInner = [36, 48, 66];
    const nightInner = [16, 22, 34];
    const duskInner = [60, 42, 42];
    const baseIn = [mix(nightInner[0], dayInner[0], d), mix(nightInner[1], dayInner[1], d), mix(nightInner[2], dayInner[2], d)];
    const inner = rgb(baseIn, duskInner, dusk * 0.55);
    const outer = rgb([9, 12, 18], [20, 26, 36], d);
    this._card.style.setProperty("--fp-bg-inner", inner);
    this._card.style.setProperty("--fp-bg-outer", outer);
  }

  /** 0 at night, 1 by day: how much of the noon picture shows, by the sun's elevation. */
  _daylight() {
    if (!this._config.dayImage) return 0;
    const st = this._stateObj(this._config.sun);
    const e = st && Number(st.attributes.elevation);
    if (!st || isNaN(e)) return 0;
    return Math.max(0, Math.min(1, (e - DAWN[0]) / (DAWN[1] - DAWN[0])));
  }

  /** A number from an entity's state, or null. */
  _num(id) {
    const st = id && this._stateObj(id);
    return st && st.state !== "" && !isNaN(Number(st.state)) ? Number(st.state) : null;
  }

  /**
   * The house's power, read once per render. `down` is the inverter's own verdict
   * (its grid sensor is on when the grid is NOT safe), never DTEK's: DTEK is a
   * claim about the schedule, the inverter is the measurement.
   */
  _powerState() {
    const P = this._config.power;
    const on = (id) => {
      const st = id && this._stateObj(id);
      return !!st && st.state === "on";
    };
    const down = on(P.down);
    const gridW = down ? 0 : this._num(P.grid) || 0;
    const battW = this._num(P.battery_power) || 0;
    const hours = this._num(P.runtime);
    // What load shedding did, by entity: "cut" (its plug switched off) beats "shed".
    const shed = {};
    const sh = this._stateObj(P.shedding);
    const loads = (sh && sh.attributes.loads) || {};
    for (const rec of Object.values(loads)) {
      if (!rec) continue;
      if (rec.entity && rec.step_soc != null && rec.override_soc == null && !shed[rec.entity]) {
        shed[rec.entity] = { kind: "shed", soc: rec.step_soc };
      }
      if (rec.plug && rec.plug_cut) shed[rec.plug] = { kind: "cut", soc: rec.step_soc };
    }
    // DTEK's current or next scheduled window for today. The two sensors are
    // the next light->dark (start) and dark->light (end) edges: outside a
    // window `start < end`, while inside one `end` is when THIS window lifts
    // and `start` has moved on to the FOLLOWING window (`end < start`, or
    // `start` is unknown if no further window is published).
    let dtek = null;
    const start = Date.parse((this._stateObj(P.dtek_start) || {}).state);
    const end = Date.parse((this._stateObj(P.dtek_end) || {}).state);
    const hasStart = !isNaN(start);
    const hasEnd = !isNaN(end);
    const now = new Date();
    const nowMs = now.getTime();
    const todayStr = now.toDateString();
    const startToday = hasStart && new Date(start).toDateString() === todayStr;
    if (hasEnd && end > nowMs && (!hasStart || end < start)) {
      // Inside a scheduled outage window (mains still up).
      const next = hasStart && start > nowMs && startToday ? new Date(start) : null;
      dtek = { active: true, start: null, end: new Date(end), next };
    } else if (hasStart && hasEnd && start <= nowMs && end > nowMs && start < end) {
      // Just crossed `start` before the next 5-min poll flips the edge sensors.
      dtek = { active: true, start: new Date(start), end: new Date(end), next: null };
    } else if (hasStart && start > nowMs && startToday) {
      // Upcoming scheduled window later today. Ignore a stale `end <= start`
      // left over during the brief gap after a previous window ended.
      const winEnd = hasEnd && end > start ? new Date(end) : null;
      dtek = { active: false, start: new Date(start), end: winEnd, next: null };
    }
    return { down, returning: down && on(P.returning), gridW, battW, hours, shed, dtek };
  }

  /** One power stream: a faint track, so its route reads, and two puffs along it. */
  _stream(parent, path, room, i) {
    const g = document.createElementNS(SVG, "g");
    g.setAttribute("class", "stream");
    g.dataset.room = room || "";
    // A cable: a dark casing so it reads on the light wall tops, the coloured core over it.
    for (const cls of ["casing", "track"]) {
      const el = document.createElementNS(SVG, "path");
      el.setAttribute("class", cls);
      el.setAttribute("d", path);
      g.appendChild(el);
    }
    // The current: dashes every CURRENT_PERIOD px marching along the whole wire, so a long
    // run reads as busy as a short one (two puffs per wire thinned out on the long ones).
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("class", "current");
    p.setAttribute("d", path);
    p.style.animationDelay = -((i * 0.29) % 1) + "s";
    g.appendChild(p);
    parent.appendChild(g);
    return { g, paths: [p] };
  }

  /**
   * Shows a stream or not. `watts` against `max` sets its width and speed; with no
   * meter (null) it is a thin, steady one. `back` runs it the other way.
   */
  _paintStream(S, on, watts, max, rgb, back) {
    S.g.classList.toggle("on", on);
    if (!on) return;
    const f = watts == null ? 0.15 : Math.max(0.1, Math.min(1, Math.abs(watts) / max));
    S.g.style.setProperty("--glow", `rgb(${rgb.join(", ")})`);
    S.g.style.setProperty("--width", (1.5 + 3 * f).toFixed(1));
    // Pace in px per second, so every wire carrying the same watts moves alike.
    for (const p of S.paths) {
      p.style.animationDuration = (CURRENT_PERIOD / (30 + 90 * f)).toFixed(2) + "s";
      p.style.animationDirection = back ? "reverse" : "normal";
    }
  }

  /**
   * Everything that can change what is drawn, in one string. `set hass` fires
   * on every state change in the house; without this an unrelated sensor
   * would restyle the plan.
   */
  _fingerprintOf() {
    const cfg = this._config;
    const s = (id) => {
      const st = id && this._stateObj(id);
      return st ? st.state : null;
    };
    return JSON.stringify([
      cfg.lights.map((l) => {
        const st = this._stateObj(l.entity);
        return [
          st ? [st.state, st.attributes.brightness, st.attributes.rgb_color,
            st.attributes.color_temp_kelvin, st.attributes.color_mode] : null,
          l.boost_entity ? s(l.boost_entity) : null,
        ];
      }),
      cfg.devices.map((d) => {
        const st = this._stateObj(d.entity);
        const vp = d.voltage_guard ? this._stateObj("sensor.voltage_protection") : null;
        const vrec = vp && vp.attributes && vp.attributes.devices && vp.attributes.devices[d.voltage_guard];
        return [
          s(d.entity), st && st.attributes.temperature, st && st.attributes.hvac_action,
          st && st.attributes.preset_mode, st && st.attributes.percentage, s(d.value),
          vp && vp.state, vrec && vrec.mode, vrec && vrec.stabilize_ends_at,
          vrec && vrec.mode === "stabilizing" ? Math.floor(Date.now() / 1000) : null,
          d.voltage_guard ? s("input_boolean." + d.voltage_guard + "_voltage_protection") : null,
          d.voltage_guard ? s("timer." + d.voltage_guard + "_voltage_stabilize") : null,
        ];
      }),
      cfg.badges.map((b) => b.entities.map(s)),
      cfg.rooms.map((r) => s(r.temperature)),
      cfg.presence.map((p) => [s(p.entity), s(p.auto_entity)]),
      cfg.printers.map((p) => [p.entity, p.online, p.stage, p.progress, p.door, p.light, p.error, p.hms,
        p.bed_target, p.nozzle_target].map(s)
        .concat([p.bed, p.nozzle].map((id) => Math.round(this._num(id) || 0)),
          Math.round((this._num(p.remaining) || 0) * 60), this._recentFinish(p))),
      // The sun to the degree: the picture fades over twelve of them.
      cfg.sun && Math.round(Number((this._stateObj(cfg.sun) || { attributes: {} }).attributes.elevation)),
      // Power to the nearest 10 W, so the streams do not restyle on every watt.
      cfg.power && [
        [cfg.power.grid, cfg.power.battery_power].map((id) => Math.round((this._num(id) || 0) / 10)),
        [cfg.power.down, cfg.power.returning, cfg.power.runtime, cfg.power.priority,
          cfg.power.dtek_start, cfg.power.dtek_end].map(s),
        [Date.now() >= Date.parse(s(cfg.power.dtek_start)), Date.now() >= Date.parse(s(cfg.power.dtek_end))],
        JSON.stringify((this._stateObj(cfg.power.shedding) || { attributes: {} }).attributes.loads || null),
        new Date().toDateString(),
      ],
    ]);
  }

  // --- interaction ---------------------------------------------------------

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent("hass-more-info", {
      detail: { entityId: entityId }, bubbles: true, composed: true,
    }));
  }

  /**
   * A printer's console in a modal over the plan: a <dialog> in the top layer, so no
   * dashboard layout or z-index can cover it. The card lives only while it is open.
   */
  _canMountPanelTab(tab) {
    if (!window.customElements) return false;
    if (Array.isArray(tab.cards) && tab.cards.length) {
      return tab.cards.some((c) => c.panel && window.customElements.get(c.panel));
    }
    return !!tab.panel && !!window.customElements.get(tab.panel);
  }

  _openPanel(p) {
    const tabs = Array.isArray(p.panel_tabs) && p.panel_tabs.length ? p.panel_tabs : null;
    const activeTab = tabs ? (tabs.find((t) => t.id === p.panel_tab) || tabs[0]) : null;
    const tag = activeTab ? activeTab.panel : p.panel;
    const canMount = activeTab
      ? tabs.some((t) => this._canMountPanelTab(t))
      : (!!tag && !!window.customElements && !!window.customElements.get(tag));
    if (!canMount) {
      if (p.dashboard && window.history && typeof window.history.pushState === "function") {
        window.history.pushState(null, "", p.dashboard);
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
      } else {
        this._moreInfo(p.camera || p.entity);
      }
      return;
    }
    this._closePanel();
    const isFill = !!(activeTab ? activeTab.panel_fill : p.panel_fill);
    const isCompact = !tabs && !!p.panel_compact;
    const cls = "panel" + (isFill ? " fill" : "") + (isCompact ? " compact" : "") + (tabs ? " tabbed" : "");
    const dialog = this._el("dialog", cls, this.shadowRoot);
    dialog.setAttribute("aria-label", p.panel_title || p.name || "Console");

    let head = null;
    const tabBtns = [];
    if (tabs) {
      head = this._el("div", "panel-head", dialog);
      const hLeft = this._el("div", "panel-head-left", head);
      if (p.panel_icon) {
        const ico = this._el("ha-icon", "panel-head-icon", hLeft);
        ico.setAttribute("icon", p.panel_icon);
      }
      const title = this._el("span", "panel-head-title", hLeft);
      title.textContent = p.panel_title || p.name || "";
      const tabBar = this._el("div", "panel-tabs", head);
      tabBar.setAttribute("role", "tablist");
      for (const t of tabs) {
        const btn = this._el("button", "panel-tab", tabBar);
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.dataset.tab = t.id;
        btn.textContent = t.label;
        btn.addEventListener("click", () => mountTab(t));
        tabBtns.push({ id: t.id, btn });
      }
    }

    const close = this._el("button", "panel-close", head || dialog);
    close.type = "button";
    close.setAttribute("aria-label", "Close");
    this._el("ha-icon", null, close).setAttribute("icon", "mdi:close");
    close.addEventListener("click", () => this._closePanel());

    // A phone's click after the opening tap lands on whatever is under the finger by
    // now: the console. Swallow every click for GHOST_MS, before anything inside sees it.
    const opened = Date.now();
    const fresh = () => Date.now() - opened < GHOST_MS;
    dialog.addEventListener("click", (ev) => {
      if (!fresh()) return;
      if (head && ev.target && typeof head.contains === 'function' && head.contains(ev.target)) return;
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
      ev.preventDefault();
    }, true);

    const body = this._el("div", "panel-body", dialog);
    const panelState = { dialog, card: null, cards: [] };

    const mountTab = (tab) => {
      body.innerHTML = "";
      panelState.cards = [];
      panelState.card = null;
      dialog.classList.toggle("fill", !!tab.panel_fill);
      for (const tb of tabBtns) {
        const active = tb.id === tab.id;
        tb.btn.classList.toggle("active", active);
        tb.btn.setAttribute("aria-selected", active ? "true" : "false");
      }
      const defs = Array.isArray(tab.cards) && tab.cards.length
        ? tab.cards
        : [{ panel: tab.panel, panel_config: tab.panel_config }];
      const container = defs.length > 1 ? this._el("div", "panel-stack", body) : body;
      for (const def of defs) {
        if (!def.panel || !window.customElements || !window.customElements.get(def.panel)) continue;
        const c = document.createElement(def.panel);
        c.addEventListener("close-panel", () => this._closePanel());
        if (typeof c.setConfig === "function") c.setConfig(def.panel_config || {});
        container.appendChild(c);
        if (this._hass) c.hass = this._hass;
        panelState.cards.push(c);
      }
      panelState.card = panelState.cards[0] || null;
      body.scrollTop = 0;
    };

    if (activeTab) {
      mountTab(activeTab);
    } else {
      mountTab({ id: "main", panel: p.panel, panel_config: p.panel_config, panel_fill: p.panel_fill });
    }

    // A click on the backdrop lands on the dialog itself; one inside lands on the body.
    dialog.addEventListener("click", (ev) => { if (ev.target === dialog && !fresh()) this._closePanel(); });
    // Esc closes a modal dialog by itself; the card still has to go. The event comes a
    // task later, also after _closePanel's own close(): by then another modal may be
    // open, so it only ever closes its own.
    dialog.addEventListener("close", () => {
      if (this._panel && this._panel.dialog === dialog) this._closePanel();
    });
    this._panel = panelState;
    if (this._stage) this._stage.classList.add("panel-open");
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }

  _closePanel() {
    const P = this._panel;
    if (!P) return;
    this._panel = null;
    if (this._stage) this._stage.classList.remove("panel-open");
    if (P.dialog.open && typeof P.dialog.close === "function") P.dialog.close();
    if (P.dialog.parentNode) P.dialog.parentNode.removeChild(P.dialog);
  }

  _call(domain, service, data) {
    if (this._hass) this._hass.callService(domain, service, data);
  }

  /** Toggle what can be; open the dialog for the rest (an A/C, a TV, a sensor). */
  _tap(entityId) {
    const dom = this._domain(entityId);
    if (TOGGLES.indexOf(dom) >= 0 && dom !== "switch") {
      this._call("homeassistant", "toggle", { entity_id: entityId });
    } else {
      this._moreInfo(entityId);
    }
  }

  /** Tap acts, hold opens the dialog (or custom panel). One pointer path for mouse and touch. */
  _bindPress(el, entityId, onTap, onHold) {
    const tap = onTap || (() => this._tap(entityId));
    const hold = onHold || (() => this._moreInfo(entityId));
    let timer = null;
    let held = false;
    const cancel = () => { if (timer) window.clearTimeout(timer); timer = null; };
    el.addEventListener("pointerdown", (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      held = false;
      cancel();
      timer = window.setTimeout(() => { held = true; timer = null; hold(); }, HOLD_MS);
    });
    el.addEventListener("pointerup", () => {
      const wasTap = timer !== null && !held;
      cancel();
      if (wasTap) tap();
    });
    el.addEventListener("pointerleave", cancel);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      if (onHold) hold();
    });
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        tap();
      }
    });
  }

  _bindSlider(input, index, entityId) {
    input.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    input.addEventListener("input", () => {
      const maxPct = this._lightMaxPct(this._lights[index].cfg);
      const pct = Math.min(Number(input.value), maxPct);
      this._dragging = index;
      this._paintLight(index, pct / 100, true);
    });
    input.addEventListener("change", () => {
      const maxPct = this._lightMaxPct(this._lights[index].cfg);
      const pct = Math.min(Number(input.value), maxPct);
      this._dragging = null;
      if (pct <= 0) this._call("light", "turn_off", { entity_id: entityId });
      else this._call("light", "turn_on", { entity_id: entityId, brightness_pct: pct });
    });
  }

  _slider(index, entityId, cls) {
    const s = document.createElement("input");
    s.type = "range";
    s.min = "0";
    s.max = "100";
    s.step = "1";
    s.className = cls;
    this._bindSlider(s, index, entityId);
    return s;
  }

  _selectRoom(id) {
    this._room = id;
    try {
      window.localStorage.setItem(ROOM_KEY, id);
    } catch (e) { /* private window: the choice just is not remembered */ }
    this._layout();
  }

  // --- drawing -------------------------------------------------------------

  _el(tag, cls, parent) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (parent) parent.appendChild(e);
    return e;
  }

  /** An icon button, on the plan (`small` false) or in a row; `onTap` replaces the toggle. */
  _button(entityId, small, onTap, onHold) {
    const btn = this._el("div", small ? "lamp small" : "lamp");
    btn.tabIndex = 0;
    btn.setAttribute("role", "button");
    const icon = this._el("ha-icon", null, btn);
    this._bindPress(btn, entityId, onTap, onHold);
    return { btn, icon };
  }

  /** A phone row: icon, name, value, and a switch when the thing can be toggled. */
  _row(item, withSwitch, onTap, onHold) {
    const row = this._el("div", "row");
    row.dataset.room = item.room || "";
    const head = this._el("div", "head", row);
    const b = this._button(item.entity, true, onTap, onHold);
    head.appendChild(b.btn);
    const name = this._el("div", "name", head);
    // With a tap action (a console) or a lamp console on hold, the name opens it.
    name.addEventListener("click", () => (onTap ? onTap() : onHold ? onHold() : this._moreInfo(item.entity)));
    const value = this._el("div", "value", head);
    let sw = null;
    if (withSwitch) {
      sw = this._el("button", "switch", head);
      sw.setAttribute("role", "switch");
      sw.addEventListener("click", () => this._call("homeassistant", "toggle", { entity_id: item.entity }));
    }
    return { row, head, rowLamp: b.btn, rowIcon: b.icon, name, value, sw };
  }

  _build() {
    const cfg = this._config;
    const root = this.shadowRoot;
    this._closePanel();
    root.innerHTML = "";
    this._el("style", null, root).textContent = STYLE;

    const card = this._el("ha-card", null, root);
    this._card = card;
    // The stage is the window onto the picture; the plane is the picture with
    // everything pinned to it. Zooming moves and scales the plane, so the icons
    // and badges, placed in % of the plane, stay on the pixels they belong to.
    const stage = this._el("div", "stage", card);
    const plane = this._el("div", "plane", stage);
    const base = this._el("img", "base", plane);
    base.src = cfg.image;
    base.alt = "";
    base.addEventListener("load", () => {
      if (base.naturalWidth && base.naturalHeight) {
        this._ar = base.naturalWidth / base.naturalHeight;
        this._air.setAttribute("viewBox", `0 0 ${base.naturalWidth} ${base.naturalHeight}`);
        this._layout();
      }
    });
    // The noon picture over the night one, faded in by the sun; same crop, same size.
    this._dayBase = null;
    if (cfg.dayImage) {
      this._dayBase = this._el("img", "base day", plane);
      this._dayBase.src = cfg.dayImage;
      this._dayBase.alt = "";
    }
    // Under the lamps' light: a tint is the room's colour, shown through its mask.
    this._tints = cfg.rooms.filter((r) => r.tint && r.temperature).map((r) => {
      const el = this._el("div", "tint", plane);
      for (const p of ["mask-image", "-webkit-mask-image"]) el.style.setProperty(p, `url("${r.tint}")`);
      return { cfg: r, el };
    });

    const chips = this._el("div", "chips", card);
    this._chips = [{ id: "all", name: "All" }].concat(cfg.rooms).map((r) => {
      const c = this._el("button", "chip", chips);
      c.textContent = r.name || r.id;
      c.dataset.tip = (r.name || r.id) + "\n" + HELP[r.id === "all" ? "all" : "chip"];
      c.addEventListener("click", () => this._selectRoom(r.id));
      return { id: r.id, el: c };
    });
    const controls = this._el("div", "controls", card);
    // Rows are grouped under a header per room; unassigned things go last.
    const groups = {};
    const group = (roomId) => {
      const key = roomId || "";
      if (!groups[key]) {
        const g = this._el("div", "group", controls);
        g.dataset.room = key;
        const room = cfg.rooms.find((r) => r.id === roomId);
        this._el("div", "group-title", g).textContent = room ? room.name || room.id : "";
        groups[key] = g;
      }
      return groups[key];
    };
    for (const r of cfg.rooms) group(r.id);

    this._lights = cfg.lights.map((l, i) => {
      const overlay = this._el("img", "overlay", plane);
      overlay.src = l.overlay;
      overlay.alt = "";
      let overlayCool = null;
      if (l.overlay_cool) {
        overlayCool = this._el("img", "overlay", plane);
        overlayCool.src = l.overlay_cool;
        overlayCool.alt = "";
      }
      const spot = this._el("div", "spot", plane);
      spot.style.left = l.x + "%";
      spot.style.top = l.y + "%";
      spot.dataset.room = l.room || "";
      // The flash of a lamp switching on, behind its icon.
      const bloom = this._el("span", "bloom", spot);
      bloom.addEventListener("animationend", () => spot.classList.remove("blooming"));
      const open = l.panel ? () => this._openPanel(l) : undefined;
      const onTap = l.tap_panel ? open : undefined;
      const onHold = l.tap_panel ? undefined : open;
      const b = this._button(l.entity, false, onTap, onHold);
      spot.appendChild(b.btn);
      if (open) {
        const tune = this._el("button", "pip lamp-tune", b.btn);
        tune.type = "button";
        tune.setAttribute("aria-label", (l.name || "Light") + " controls");
        tune.dataset.tip = (l.name || "Light") + " — Lamp controls\n"
          + "Opens the lamp console for presets, colour warmth, and brightness boost.\n"
          + "E.g. pick Night (1 % · 2700 K), drag the 2D Kelvin pad, or unlock 100 % boost.\n"
          + "Tap to open the compact lamp console.";
        this._el("ha-icon", null, tune).setAttribute("icon", "mdi:tune");
        tune.addEventListener("pointerdown", (ev) => ev.stopPropagation());
        tune.addEventListener("click", (ev) => { ev.stopPropagation(); open(); });
      }
      const pct = this._el("div", "pct" + (open ? " pct-btn" : ""), spot);
      if (open) pct.addEventListener("click", (ev) => { ev.stopPropagation(); open(); });
      const slider = this._slider(i, l.entity, "slider");
      spot.appendChild(slider);
      const r = this._row(l, true, onTap, onHold);
      const rowSlider = this._slider(i, l.entity, "row-slider");
      r.row.appendChild(rowSlider);
      group(l.room).appendChild(r.row);
      return Object.assign({ cfg: l, overlay, overlayCool, spot, btn: b.btn, icon: b.icon, pct, slider, rowSlider, wasOn: null }, r);
    });

    // Air sits over the picture and under every icon, which are added after it.
    // Its viewBox is the picture's own size once that is known, so a stream scales
    // evenly with the picture and its dash is a share of its own length.
    const air = document.createElementNS(SVG, "svg");
    air.setAttribute("class", "air");
    plane.appendChild(air);
    this._air = air;

    // The power path, under the A/Cs' air: what feeds the inverter, and a stream
    // from it to every load. A status chip over the stage, not the plane, so it
    // stays put when a phone zooms to a room.
    this._streams = null;
    if (cfg.power) {
      const P = cfg.power;
      const g = document.createElementNS(SVG, "g");
      g.setAttribute("class", "power");
      air.appendChild(g);
      this._streams = {
        grid: this._stream(g, P.grid_path, "vestibule", 0),
        battery: this._stream(g, P.battery_path, "vestibule", 1),
        loads: P.loads.map((l, i) => Object.assign({ cfg: l }, this._stream(g, l.path, l.room, i + 2))),
      };
      this._topBar = this._el("div", "top-bar", stage);
      this._status = this._el("div", "status", this._topBar);
      this._status.tabIndex = 0;
      this._status.setAttribute("role", "button");
      this._status.addEventListener("click", () => {
        const s = this._status.dataset.kind;
        const entity = s === "printer_error" ? this._printerChip : s === "dtek" ? P.dtek_start : s ? P.runtime : P.down;
        const fault = this._printerFault;
        if ((P.panel || (Array.isArray(P.panel_tabs) && P.panel_tabs.length)) && POWER_CHIPS.indexOf(s) >= 0) {
          this._openPanel({ panel: P.panel, panel_config: P.panel_config, dashboard: P.dashboard,
            panel_tabs: P.panel_tabs, panel_tab: P.panel_tab, panel_title: P.panel_title,
            panel_icon: P.panel_icon, entity: entity, name: "Shutdowns" });
        } else if (s === "printer_error" && fault && fault.panel) {
          // The faulty printer's console; without it, its dashboard, else the HMS dialog.
          this._openPanel({ panel: fault.panel, panel_config: fault.panel_config, panel_fill: fault.panel_fill,
            dashboard: fault.dashboard, entity: entity, name: fault.name });
        } else {
          this._moreInfo(entity);
        }
      });
    }

    if (Array.isArray(cfg.links) && cfg.links.length) {
      const bar = this._topBar || this._el("div", "top-bar", stage);
      this._topBar = bar;
      const nav = this._el("nav", "quick-links", bar);
      nav.setAttribute("aria-label", "Quick links");
      for (const link of cfg.links) {
        if (!link || !link.label || !link.path) continue;
        const a = this._el("a", "quick-link", nav);
        a.href = link.path;
        if (link.icon) {
          const ico = this._el("ha-icon", null, a);
          ico.setAttribute("icon", link.icon);
        }
        const lbl = this._el("span", null, a);
        lbl.textContent = link.label;
        a.dataset.tip = link.label + " — Quick link\n"
          + "Opens the " + link.label + " dashboard panel from the Home plan.\n"
          + "E.g. navigate directly without cluttering the sidebar.\n"
          + "Tap to open " + link.label + ".";
        a.addEventListener("click", (ev) => {
          if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return;
          ev.preventDefault();
          if (window.history && typeof window.history.pushState === "function") {
            window.history.pushState(null, "", link.path);
            window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
          } else {
            window.location.href = link.path;
          }
        });
      }
    }

    this._devices = cfg.devices.map((d) => {
      const domain = this._domain(d.entity);
      let flow = null;
      let flowStops = null;
      if (Array.isArray(d.flow) && d.flow.length) {
        if (domain === "fan") {
          const pts = d.flow.map((s) => s.match(/-?[\d.]+/g) || []).filter((a) => a.length >= 4);
          if (pts.length) {
            const x1 = pts.reduce((a, pt) => a + Number(pt[0]), 0) / pts.length;
            const y1 = pts.reduce((a, pt) => a + Number(pt[1]), 0) / pts.length;
            const x2 = pts.reduce((a, pt) => a + Number(pt[pt.length - 2]), 0) / pts.length;
            const y2 = pts.reduce((a, pt) => a + Number(pt[pt.length - 1]), 0) / pts.length;
            const defs = document.createElementNS(SVG, "defs");
            const grad = document.createElementNS(SVG, "linearGradient");
            grad.setAttribute("id", "fp-pur-grad");
            grad.setAttribute("gradientUnits", "userSpaceOnUse");
            grad.setAttribute("x1", x1.toFixed(1));
            grad.setAttribute("y1", y1.toFixed(1));
            grad.setAttribute("x2", x2.toFixed(1));
            grad.setAttribute("y2", y2.toFixed(1));
            flowStops = [
              ["0%", "0.95"],
              ["55%", "0.78"],
              ["100%", "0.14"],
            ].map(([off, op]) => {
              const st = document.createElementNS(SVG, "stop");
              st.setAttribute("offset", off);
              st.setAttribute("stop-color", "#4AD6C0");
              st.setAttribute("stop-opacity", op);
              grad.appendChild(st);
              return st;
            });
            defs.appendChild(grad);
            air.appendChild(defs);
          }
        }
        flow = document.createElementNS(SVG, "g");
        flow.setAttribute("class", domain === "fan" ? "flow purifier" : "flow");
        flow.dataset.room = d.room || "";
        d.flow.forEach((path, i) => {
          // Two puffs per stream, half a cycle apart, each stream a little out of step.
          for (const half of [0, 0.5]) {
            const p = document.createElementNS(SVG, "path");
            p.setAttribute("d", path);
            p.setAttribute("pathLength", "100");
            p.style.animationDelay = -((i * 0.37 + half) % 1) * BLOW_S + "s";
            flow.appendChild(p);
          }
        });
        air.appendChild(flow);
      }
      const spot = this._el("div", domain === "fan" ? "spot purifier" : "spot", plane);
      spot.style.left = d.x + "%";
      spot.style.top = d.y + "%";
      spot.dataset.room = d.room || "";
      const open = d.panel ? () => this._openPanel(d) : undefined;
      const b = this._button(d.entity, false, open);
      b.btn.classList.add("device");
      spot.appendChild(b.btn);
      const vgRing = d.voltage_guard ? this._el("div", "vg-ring", b.btn) : null;
      const label = this._el("div", "pct", spot);
      const r = this._row(d, TOGGLES.indexOf(domain) >= 0 && domain !== "switch" && !d.voltage_guard, open);
      r.rowLamp.classList.add("device");
      group(d.room).appendChild(r.row);
      return Object.assign({ cfg: d, spot, btn: b.btn, icon: b.icon, label, flow, flowStops, vgRing }, r);
    });

    this._badges = cfg.badges.map((b) => {
      const el = this._el("div", "badge", plane);
      el.style.left = b.x + "%";
      el.style.top = b.y + "%";
      el.dataset.room = b.room || "";
      el.tabIndex = 0;
      el.setAttribute("role", "button");
      // The whole text, and the rounded temperature a phone's whole-flat view shows instead.
      const full = this._el("span", "full", el);
      const short = this._el("span", "short", el);
      // With a console: tap opens it, hold the temperature's dialog. Without: tap opens that.
      const open = b.panel ? () => this._openPanel(Object.assign({ entity: b.entities[0] }, b)) : null;
      if (open) this._bindPress(el, b.entities[0], open);
      else el.addEventListener("click", () => this._moreInfo(b.entities[0]));
      const row = this._el("div", "row info");
      row.dataset.room = b.room || "";
      const rowIcon = this._el("ha-icon", "info-icon", row);
      rowIcon.setAttribute("icon", "mdi:thermometer");
      const rowName = this._el("div", "name", row);
      const rowValue = this._el("div", "value", row);
      if (open) this._bindPress(row, b.entities[0], open);
      else row.addEventListener("click", () => this._moreInfo(b.entities[0]));
      group(b.room).appendChild(row);
      return { cfg: b, el, full, short, row, rowName, rowValue };
    });

    // Presence sensors: an icon with two rings behind it that ripple out while it sees someone.
    this._presence = cfg.presence.map((p) => {
      const spot = this._el("div", "spot presence", plane);
      spot.style.left = p.x + "%";
      spot.style.top = p.y + "%";
      spot.dataset.room = p.room || "";
      spot.style.setProperty("--glow", `rgb(${PRESENCE_C.join(", ")})`);
      for (let i = 0; i < 2; i++) this._el("span", "ripple", spot);
      const open = p.panel ? () => this._openPanel(p) : undefined;
      const b = this._button(p.entity, false, open);
      b.btn.classList.add("device");
      spot.appendChild(b.btn);
      const autoPip = p.auto_entity ? this._el("span", "pip auto-pip", b.btn) : null;
      const r = this._row(p, false, open);
      r.rowLamp.classList.add("device");
      r.row.style.setProperty("--glow", `rgb(${PRESENCE_C.join(", ")})`);
      group(p.room).appendChild(r.row);
      return Object.assign({ cfg: p, spot, btn: b.btn, icon: b.icon, autoPip }, r);
    });

    // The 3D printer: its chamber light's overlay goes in with the lamps' (under the air and
    // every icon), its heat wisps into the air, then one icon with a pip for the door.
    this._printers = cfg.printers.map((p) => {
      let overlay = null;
      if (p.overlay) {
        overlay = this._el("img", "overlay");
        overlay.src = p.overlay;
        overlay.alt = "";
        plane.insertBefore(overlay, air);
      }
      let flow = null;
      if (Array.isArray(p.flow) && p.flow.length) {
        flow = document.createElementNS(SVG, "g");
        flow.setAttribute("class", "flow heat");
        flow.dataset.room = p.room || "";
        flow.style.setProperty("--glow", `rgb(${PRINT_C.heating.join(", ")})`);
        p.flow.forEach((path, i) => {
          for (const half of [0, 0.5]) {
            const el = document.createElementNS(SVG, "path");
            el.setAttribute("d", path);
            el.setAttribute("pathLength", "100");
            el.style.animationDelay = -((i * 0.37 + half) % 1) * BLOW_S + "s";
            flow.appendChild(el);
          }
        });
        air.appendChild(flow);
      }
      const camera = () => this._openPanel(p);
      const spot = this._el("div", "spot printer", plane);
      spot.style.left = p.x + "%";
      spot.style.top = p.y + "%";
      spot.dataset.room = p.room || "";
      const b = this._button(p.entity, false, camera);
      b.btn.classList.add("device");
      spot.appendChild(b.btn);
      const pip = this._el("span", "pip", b.btn);
      const pipIcon = this._el("ha-icon", null, pip);
      const label = this._el("div", "pct", spot);
      const r = this._row(p, false, camera);
      r.rowLamp.classList.add("device");
      r.row.classList.add("printer");
      let sw = null;
      if (p.light) {
        sw = this._el("button", "switch", r.head);
        sw.setAttribute("role", "switch");
        sw.addEventListener("click", () => this._call("homeassistant", "toggle", { entity_id: p.light }));
      }
      group(p.room).appendChild(r.row);
      return Object.assign({ cfg: p, overlay, flow, spot, btn: b.btn, icon: b.icon, pip, pipIcon, label, look: null }, r, { sw });
    });

    this._card = card;
    this._stage = stage;
    this._plane = plane;
    this._groups = groups;
    this._built = true;
    this._pause();
    this._layout();
  }

  /** Wide: the whole flat, fitted to the screen. Narrow: the chosen room, zoomed. */
  _layout() {
    if (!this._built) return;
    const ar = this._ar || 1.4928;
    const room = this._config.rooms.find((r) => r.id === this._room);
    const zoomed = this._narrow && !!room;
    this._card.classList.toggle("narrow", this._narrow);
    this._card.classList.toggle("zoomed", zoomed);
    this._card.classList.toggle("has-rooms", this._config.rooms.length > 0);
    for (const c of this._chips) c.el.classList.toggle("active", c.id === (room ? room.id : "all"));

    const s = this._stage.style;
    const p = this._plane.style;
    if (zoomed) {
      const f = room.focus;
      const fw = (f.x1 - f.x0) / 100;
      const fh = (f.y1 - f.y0) / 100;
      s.setProperty("--ar", String((ar * fw) / fh));
      p.width = 100 / fw + "%";
      p.height = 100 / fh + "%";
      p.left = (-f.x0 / fw) + "%";
      p.top = (-f.y0 / fh) + "%";
    } else {
      s.setProperty("--ar", String(ar));
      p.width = "100%";
      p.height = "100%";
      p.left = "0";
      p.top = "0";
    }
    // On a phone with a room chosen, only that room's rows (and its group title
    // hidden, the chip already says it); with "All", every group with its title.
    const only = zoomed ? room.id : null;
    for (const [key, g] of Object.entries(this._groups)) {
      g.hidden = only !== null && key !== only;
      g.classList.toggle("titled", only === null && !!key);
    }
    // A zoom box is a rectangle and rooms are not, so neighbours show at its edges:
    // their icons would be controls for a room that is not the one chosen.
    for (const el of this._plane.querySelectorAll(".spot, .badge, .flow, .stream")) {
      el.classList.toggle("elsewhere", only !== null && el.dataset.room !== only);
    }
  }

  /** Overlay, rings, glow, numbers and sliders for one lamp at `level` (0..1). */
  _paintLight(index, level, preview) {
    const L = this._lights[index];
    const st = this._stateObj(L.cfg.entity);
    const on = preview ? level > 0 : this._isOn(st);
    const dimmable = this._dimmable(st);
    const maxPct = this._lightMaxPct(L.cfg);
    // A configured colour wins: the TV's glow is blue whatever the TV reports.
    const [r, g, b] = Array.isArray(L.cfg.color) ? L.cfg.color : this._rgb(st);
    // By day the same lamp adds less to what the eye sees; keep CCT warmth/coolness readable.
    const dayScale = L.overlayCool ? Math.max(DAY_LAMP, 0.72) : DAY_LAMP;
    const daylight = 1 - (1 - dayScale) * this._day;
    const alpha = on ? (FLOOR + (1 - FLOOR) * level) * daylight : 0;
    if (L.overlayCool) {
      const cool = on ? this._coolMix(st) : 0;
      L.overlay.style.opacity = on ? String(+(alpha * (1 - cool)).toFixed(3)) : "0";
      L.overlayCool.style.opacity = on ? String(+(alpha * cool).toFixed(3)) : "0";
    } else {
      L.overlay.style.opacity = on ? String(+alpha.toFixed(3)) : "0";
    }
    // Switching on flashes once: not on the first paint, not while a slider is dragged.
    if (!preview) {
      if (on && L.wasOn === false && !reducedMotion()) {
        L.spot.classList.remove("blooming");
        void L.spot.offsetWidth;
        L.spot.classList.add("blooming");
        // animationend can be missed (a hidden tab); the class must not stick.
        window.setTimeout(() => L.spot.classList.remove("blooming"), BLOOM_MS + 100);
      }
      L.wasOn = on;
    }
    // On the spot and the row, not the buttons: the sliders take the colour too.
    for (const el of [L.spot, L.row]) {
      el.style.setProperty("--level", String(on ? level : 0));
      el.style.setProperty("--glow", `rgb(${r}, ${g}, ${b})`);
    }
    L.btn.classList.toggle("on", on);
    L.rowLamp.classList.toggle("on", on);
    const pct = Math.round(level * 100);
    const kelvin = L.overlayCool ? this._kelvin(st) : null;
    L.pct.textContent = on && dimmable ? pct + "%" + (kelvin != null ? " · " + Math.round(kelvin) + " K" : "") : "";
    L.value.textContent = !st || st.state === "unavailable" ? "Unavailable"
      : on ? (dimmable ? pct + "%" + (kelvin != null ? " · " + Math.round(kelvin) + " K" : "") : "On") : "Off";
    L.sw.classList.toggle("on", on);
    L.sw.setAttribute("aria-checked", on ? "true" : "false");
    if (!preview) {
      const sVal = String(Math.min(pct, maxPct));
      L.slider.value = sVal;
      L.rowSlider.value = sVal;
    }
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._built) this._build();
    const fp = this._fingerprintOf();
    if (fp === this._fingerprint) return;
    this._fingerprint = fp;

    this._day = this._daylight();
    if (this._dayBase) this._dayBase.style.opacity = String(+this._day.toFixed(3));
    this._paintAtmosphere();

    this._lights.forEach((L, i) => {
      const st = this._stateObj(L.cfg.entity);
      const name = this._name(L.cfg, L.cfg.entity);
      const icon = L.cfg.icon || (st && st.attributes.icon) || "mdi:lightbulb";
      L.icon.setAttribute("icon", icon);
      L.rowIcon.setAttribute("icon", icon);
      L.name.textContent = name;
      L.sw.setAttribute("aria-label", name);
      for (const el of [L.btn, L.rowLamp]) el.setAttribute("aria-label", name);
      const unavailable = !st || st.state === "unavailable";
      // One tooltip for the plan icon, its number and the row head (icon, name, value);
      // the switch and the sliders mean something else and carry their own.
      const on = this._isOn(st);
      const dimmable = this._dimmable(st);
      const pct = Math.round(this._level(st) * 100);
      const kelvin = this._kelvin(st);
      const maxPct = this._lightMaxPct(L.cfg);
      const state = unavailable ? "Unavailable" : !on ? "Off"
        : dimmable ? "On " + pct + " %" + (L.overlayCool && kelvin != null ? " · " + Math.round(kelvin) + " K" : "") : "On";
      const kind = this._domain(L.cfg.entity) === "media_player" ? "screen"
        : (L.cfg.panel && L.cfg.overlay_cool) ? "cct_lamp" : "lamp";
      L.btn.dataset.tip = L.pct.dataset.tip = L.head.dataset.tip = name + " — " + state + "\n" + HELP[kind];
      L.sw.dataset.tip = name + " — " + (on ? "On" : "Off") + "\n" + HELP.switch;
      const capTag = L.cfg.cap_pct > 0 ? (maxPct > L.cfg.cap_pct ? " (boost 100 %)" : " (cap " + L.cfg.cap_pct + " %)") : "";
      L.slider.dataset.tip = L.rowSlider.dataset.tip = name + " brightness" + capTag + " — " + (on ? pct + " %" : "Off")
        + "\n" + HELP[L.cfg.cap_pct > 0 ? "slider_capped" : "slider"];
      L.slider.max = L.rowSlider.max = String(maxPct);
      L.btn.classList.toggle("unavailable", unavailable);
      L.row.classList.toggle("unavailable", unavailable);
      const lightDim = dimmable && this._domain(L.cfg.entity) === "light";
      L.spot.classList.toggle("dimmable", lightDim && !!st && st.state === "on");
      L.row.classList.toggle("dimmable", lightDim);
      if (this._dragging !== i) this._paintLight(i, this._level(st), false);
    });

    let anyStab = false;
    this._devices.forEach((D) => {
      const st = this._stateObj(D.cfg.entity);
      const name = this._name(D.cfg, D.cfg.entity);
      const icon = D.cfg.icon || (st && st.attributes.icon) || DEFAULT_ICON[this._domain(D.cfg.entity)] || "mdi:help-circle";
      const domain = this._domain(D.cfg.entity);
      const look = this._deviceLook(D.cfg);
      if (Array.isArray(D.cfg.color) && D.cfg.color.length === 3 && TOGGLES.indexOf(domain) >= 0) {
        look.rgb = D.cfg.color;
      }
      const vg = D.cfg.voltage_guard ? this._vgInfo(D.cfg, look) : null;
      if (vg) {
        if (vg.mode === "stabilizing") anyStab = true;
        look.rgb = vg.rgb;
        look.active = vg.active;
      }
      const rgb = `rgb(${look.rgb[0]}, ${look.rgb[1]}, ${look.rgb[2]})`;
      D.icon.setAttribute("icon", icon);
      D.rowIcon.setAttribute("icon", icon);
      D.name.textContent = name;
      const kind = D.cfg.voltage_guard ? "vg_plug" : domain === "climate" ? "ac" : domain === "fan" ? "purifier" : TOGGLES.indexOf(domain) >= 0 ? "plug" : "reading";
      const tipState = vg ? vg.tipVal : look.text;
      D.btn.dataset.tip = D.label.dataset.tip = D.head.dataset.tip = name + " — " + spaced(tipState) + "\n" + helpFor(kind, D.cfg);
      for (const el of [D.btn, D.rowLamp]) {
        el.setAttribute("aria-label", name);
        el.classList.toggle("on", look.active);
        el.classList.toggle("unavailable", !st || st.state === "unavailable");
      }
      for (const el of [D.spot, D.row]) {
        el.style.setProperty("--level", vg ? String(vg.level) : (look.active ? "1" : "0"));
        el.style.setProperty("--glow", rgb);
        el.classList.toggle("vg-wait", Boolean(vg && vg.mode === "waiting_idle"));
        el.classList.toggle("vg-cut", Boolean(vg && vg.mode === "cut"));
        el.classList.toggle("vg-stab", Boolean(vg && vg.mode === "stabilizing"));
        el.classList.toggle("vg-over", Boolean(vg && vg.mode === "override"));
      }
      if (D.vgRing) {
        D.vgRing.style.setProperty("--vg-frac", vg && vg.mode === "stabilizing" ? String(vg.level) : "0");
      }
      if (D.flow) {
        // Blowing whenever it is on, unless it says it is not: a unit resting at its
        // target still moves air. Only some integrations report hvac_action.
        const action = st && st.attributes.hvac_action;
        const blowing = look.active && ((domain === "climate" && action !== "off") || domain === "fan");
        D.flow.classList.toggle("on", blowing);
        D.flow.style.setProperty("--glow", rgb);
        if (look.blowS) D.flow.style.setProperty("--blow-s", look.blowS + "s");
        if (D.flowStops && look.hex) {
          D.flowStops[0].setAttribute("stop-color", look.hex);
          D.flowStops[1].setAttribute("stop-color", mix(look.hex, "#E6FFFA", 0.35));
          D.flowStops[2].setAttribute("stop-color", mix(look.hex, "#E6FFFA", 0.65));
        }
      }
      D.label.textContent = vg ? vg.label : (look.text === "Off" ? "" : look.text);
      D.value.textContent = vg ? (vg.mode === "stabilizing" ? vg.label : vg.mode === "cut" ? "Cut" : look.text) : look.text;
      if (D.sw) {
        // look.active, not state === "on": a TV that is playing is on too.
        D.sw.classList.toggle("on", look.active);
        D.sw.setAttribute("aria-checked", look.active ? "true" : "false");
        D.sw.setAttribute("aria-label", name);
        D.sw.dataset.tip = name + " — " + (look.active ? "On" : "Off") + "\n" + HELP.switch;
      }
    });
    this._vgActive = anyStab;
    const paused = this._offscreen || !!(typeof document !== "undefined" && document.hidden);
    this._syncVgTimer(anyStab && !paused);

    this._tints.forEach((T) => {
      const tint = tintOf(this._num(T.cfg.temperature));
      T.el.classList.toggle("on", !!tint);
      if (tint) {
        T.el.style.setProperty("--tint", `rgb(${tint.rgb.join(", ")})`);
        T.el.style.setProperty("--alpha", tint.alpha.toFixed(3));
      }
    });

    this._badges.forEach((B) => {
      const text = B.cfg.entities.map((id) => this._number(this._stateObj(id))).join(" · ");
      B.full.textContent = text;
      B.short.textContent = this._number(this._stateObj(B.cfg.entities[0]), 0);
      B.el.setAttribute("aria-label", (B.cfg.name || "Climate") + " " + text);
      B.rowValue.textContent = text;
      B.rowName.textContent = B.cfg.name || "Climate";
      const room = this._config.rooms.find((r) => r.id === B.cfg.room);
      const label = room ? (room.name || room.id) + " climate" : B.cfg.name || "Climate";
      const band = room && room.tint ? this._comfort(room.temperature) : null;
      B.el.dataset.tip = B.row.dataset.tip = label + " — " + spaced(text) + (band ? " · " + band[1] : "")
        + "\n" + helpFor("badge", B.cfg);
    });

    this._presence.forEach((X) => {
      const st = this._stateObj(X.cfg.entity);
      const name = this._name(X.cfg, X.cfg.entity);
      const unavailable = !st || st.state === "unavailable";
      const seen = !unavailable && st.state === "on";
      const text = unavailable ? "Unavailable" : seen ? "Detected" : "Clear";
      const icon = X.cfg.icon || DEFAULT_ICON.binary_sensor;
      X.icon.setAttribute("icon", icon);
      X.rowIcon.setAttribute("icon", icon);
      X.name.textContent = name;
      X.value.textContent = text;
      const autoSt = X.cfg.auto_entity ? this._stateObj(X.cfg.auto_entity) : null;
      const autoOn = autoSt ? autoSt.state === "on" : null;
      const modeText = autoOn === null ? "" : (autoOn ? " · Auto" : " · Manual");
      X.value.textContent = text + modeText;
      X.spot.classList.toggle("on", seen);
      X.spot.classList.toggle("manual", autoOn === false);
      X.row.classList.toggle("manual", autoOn === false);
      if (X.autoPip) {
        X.autoPip.textContent = autoOn ? "A" : "M";
        X.autoPip.classList.toggle("manual", !autoOn);
      }
      for (const el of [X.spot, X.row]) el.style.setProperty("--level", seen ? "1" : "0");
      for (const el of [X.btn, X.rowLamp]) {
        el.setAttribute("aria-label", name);
        el.classList.toggle("on", seen);
        el.classList.toggle("unavailable", unavailable);
      }
      const tapHint = X.cfg.panel
        ? "Tracks occupancy and drives this room's automated light.\n"
          + "E.g. A = auto light enabled, M = manual mode (sensor paused).\n"
          + "Tap: open motion controls. Hold: details."
        : HELP.presence;
      X.btn.dataset.tip = X.head.dataset.tip = name + " — " + text + modeText + "\n" + tapHint;
    });

    this._printers.forEach((R) => this._paintPrinter(R));

    if (this._streams) this._renderPower();
  }

  /** The printer's icon, ring, label, pip, light, heat and row, from _printerLook. */
  _paintPrinter(R) {
    const c = R.cfg;
    const look = this._printerLook(c);
    R.look = look;
    const name = this._name(c, c.entity);
    const icon = c.icon || "mdi:printer-3d-nozzle";
    const rgb = `rgb(${look.rgb.join(", ")})`;
    R.icon.setAttribute("icon", icon);
    R.rowIcon.setAttribute("icon", icon);
    R.name.textContent = name;
    for (const el of [R.spot, R.row]) {
      el.style.setProperty("--level", String(+look.level.toFixed(3)));
      el.style.setProperty("--glow", rgb);
      el.dataset.state = look.state;
      for (const m of ["pulse", "breathe", "alert", "halo"]) el.classList.toggle(m, look.motion === m);
    }
    for (const el of [R.btn, R.rowLamp]) {
      el.setAttribute("aria-label", name);
      el.classList.toggle("on", look.state !== "off");
      el.classList.toggle("off", look.state === "off");
    }
    R.label.textContent = look.text;
    R.value.textContent = look.text;
    R.pip.hidden = !look.pip;
    R.pip.classList.toggle("amber", look.pip === "door" && look.busy);
    R.pip.classList.toggle("done", look.pip === "done");
    R.pipIcon.setAttribute("icon", look.pip === "done" ? "mdi:check-bold" : "mdi:door-open");
    if (R.overlay) {
      // The chamber LED is a relay: on is the rendered strength, a little less by day.
      R.overlay.style.opacity = look.light ? String(+(1 - (1 - DAY_LAMP) * this._day).toFixed(3)) : "0";
    }
    if (R.flow) R.flow.classList.toggle("on", look.puffs);
    const notes = [];
    if (look.pip === "door") notes.push(look.busy ? "door open while it works" : "door open");
    if (look.puffs) notes.push("warm air drifting out");
    if (look.light) notes.push("chamber light on");
    const first = name + " — " + spaced(look.text) + (notes.length ? " · " + notes.join(" · ") : "");
    R.btn.dataset.tip = R.label.dataset.tip = R.head.dataset.tip = first + "\n" + HELP.printer;
    if (R.sw) {
      const lightName = this._name({}, c.light);
      R.sw.classList.toggle("on", look.light);
      R.sw.setAttribute("aria-checked", look.light ? "true" : "false");
      R.sw.setAttribute("aria-label", lightName);
      R.sw.dataset.tip = lightName + " — " + (look.light ? "On" : "Off") + "\n" + HELP.chamber;
    }
  }

  /** The power path, the inverter's label, and what an outage changes. */
  _renderPower() {
    const P = this._config.power;
    const S = this._powerState();
    const charging = S.battW > MOVING_W;
    this._paintStream(this._streams.grid, S.gridW > MOVING_W, S.gridW, MAX_LOAD_W, GRID_C, false);
    // The battery path runs pack -> inverter; charging runs it backwards.
    this._paintStream(this._streams.battery, Math.abs(S.battW) > MOVING_W, S.battW, MAX_BATT_W,
      S.down ? BAD_C : BATT_C, charging);
    for (const L of this._streams.loads) {
      const printer = this._printers.find((R) => R.cfg.entity === L.cfg.entity);
      const st = this._stateObj(L.cfg.entity);
      const watts = L.cfg.value ? this._num(L.cfg.value) : null;
      const active = printer ? !!(printer.look && printer.look.state !== "off") : this._isOn(st);
      const on = active && (watts == null || watts > PLUG_W);
      this._paintStream(L, on, watts, MAX_LOAD_W, LOAD_C, false);
    }

    // The inverter says what it delivers and where from, and in an outage for how long.
    // Its number is AC out, so it is lower than the pack's: the inverter uses some itself.
    const hub = this._devices.find((D) => D.cfg.entity === P.hub_entity);
    if (hub) {
      const load = this._num(P.hub_entity);
      const onBattery = S.down || (S.gridW <= MOVING_W && S.battW < -MOVING_W);
      // "to the house", not "out from battery": the number is what the inverter delivers,
      // and the battery's own (larger) figure is on the pack.
      let text = (load != null ? watt(load) + " to the house · " : "") + "on " + (onBattery ? "battery" : "grid");
      if (S.down && S.hours != null) text += " · " + S.hours.toFixed(1) + " h";
      // On battery alone, what the pack gives minus what comes out is the inverter's own use.
      const own = onBattery && load != null ? -S.battW - load : null;
      const mode = (this._stateObj(P.priority) || {}).state;
      // Beside its icon, not under it: the pack's icon sits just below-left.
      hub.spot.classList.add("side");
      hub.label.textContent = hub.value.textContent = text;
      hub.btn.dataset.tip = hub.label.dataset.tip = hub.head.dataset.tip = this._name(hub.cfg, hub.cfg.entity)
        + " — " + text + (own > 0 ? " · uses " + watt(own) + " itself" : "") + (mode ? " (" + mode + ")" : "")
        + "\n" + helpFor("hub", hub.cfg);
    }
    // The pack says which way its power goes: + charging, − feeding the house.
    const pack = this._devices.find((D) => D.cfg.entity === P.battery_entity);
    if (pack && Math.abs(S.battW) > MOVING_W) {
      const flow = (S.battW > 0 ? "+" : "−") + watt(S.battW);
      pack.label.textContent += " · " + flow;
      pack.value.textContent += " · " + flow;
      for (const el of [pack.btn, pack.label, pack.head]) {
        const [first, ...rest] = el.dataset.tip.split("\n");
        el.dataset.tip = [first + (S.battW > 0 ? " · charging " : " · feeding the house ") + watt(S.battW)]
          .concat(rest).join("\n");
      }
    }

    // An outage dims the flat, so what the battery still lights stands out.
    this._stage.classList.toggle("outage", S.down);
    if (this._card) this._card.classList.toggle("outage", S.down);
    const hhmm = (d) => d.toTimeString().slice(0, 5);
    let status = null;
    if (S.returning) {
      status = { kind: "returning", text: "Grid returning · on battery", tip: "Grid returning — on battery" };
    } else if (S.down) {
      const left = S.hours != null ? S.hours.toFixed(1) + " h left" : null;
      status = { kind: "down", text: "Grid down · on battery" + (left ? " · " + left : ""),
        tip: "Grid down — on battery" + (left ? ", " + left : "") };
    } else if (S.dtek) {
      if (S.dtek.active) {
        const until = hhmm(S.dtek.end);
        const tip = S.dtek.start
          ? "DTEK outage — scheduled " + hhmm(S.dtek.start) + "–" + until
          : "DTEK outage — scheduled until " + until + (S.dtek.next ? " · next at " + hhmm(S.dtek.next) : "");
        status = { kind: "dtek", text: "Outage until " + until, tip };
      } else if (S.dtek.end) {
        const span = hhmm(S.dtek.start) + "–" + hhmm(S.dtek.end);
        status = { kind: "dtek", text: "Outage " + span, tip: "DTEK outage — today " + span };
      } else {
        const from = hhmm(S.dtek.start);
        status = { kind: "dtek", text: "Outage from " + from, tip: "DTEK outage — today from " + from };
      }
    }
    // A printer fault, when nothing about the house's power outranks it.
    const faulty = this._printers.find((R) => R.look && R.look.state === "error");
    this._printerChip = faulty ? faulty.cfg.hms || faulty.cfg.error || faulty.cfg.entity : null;
    this._printerFault = faulty ? faulty.cfg : null;
    if (!status && faulty) {
      const name = this._name(faulty.cfg, faulty.cfg.entity);
      status = { kind: "printer_error", text: name + ": " + faulty.look.text.toLowerCase(),
        tip: name + " — " + faulty.look.text };
    }
    this._status.hidden = !status;
    this._status.dataset.kind = status ? status.kind : "";
    this._status.className = "status" + (status ? " " + status.kind : "");
    this._status.textContent = status ? status.text : "";
    this._status.dataset.tip = status ? status.tip + "\n" + HELP[status.kind]
      + (P.panel && POWER_CHIPS.indexOf(status.kind) >= 0 ? "\n" + CHIP_TAP : "") : "";

    // What load shedding did, on the icon and its row: amber when stepped down,
    // red when its plug was cut, and said in the first line of its tooltip.
    for (const X of this._lights.concat(this._devices)) {
      const mark = S.shed[X.cfg.entity];
      for (const el of [X.spot, X.row]) {
        el.classList.toggle("shed", !!mark && mark.kind === "shed");
        el.classList.toggle("cut", !!mark && mark.kind === "cut");
      }
      if (!mark) continue;
      for (const el of [X.label || X.pct, X.value]) {
        el.textContent = (el.textContent ? el.textContent + " · " : "") + mark.kind;
      }
      const note = mark.kind === "cut" ? " · plug cut by load shedding"
        : " · stepped down" + (mark.soc != null ? " at " + mark.soc + " %" : "");
      for (const el of [X.btn, X.head, X.label, X.pct]) {
        if (!el || !el.dataset.tip) continue;
        const [first, ...rest] = el.dataset.tip.split("\n");
        el.dataset.tip = [first + note].concat(rest).join("\n");
      }
    }
  }
}

/** A temperature's floor tint, {rgb, alpha}, or null inside 20-26 °C or with no reading. */
function tintOf(t) {
  if (t == null) return null;
  const side = t > TINT.warm.edge ? TINT.warm : t < TINT.cool.edge ? TINT.cool : null;
  if (!side) return null;
  const k = Math.min(1, (t - side.edge) / side.span);
  return {
    rgb: side.from.map((c, i) => Math.round(c + (side.to[i] - c) * k)),
    alpha: ALPHA[0] + (ALPHA[1] - ALPHA[0]) * k,
  };
}

/** The viewer asked for less motion: no one-off flashes either. */
function reducedMotion() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** 380 W, 1.2 kW: a power, unsigned. */
function watt(w) {
  const a = Math.abs(w);
  return a >= 1000 ? (a / 1000).toFixed(1) + " kW" : Math.round(a) + " W";
}

/** 1.17 h → "1 h 10 m", 0.4 h → "24 min"; nothing for none left. */
function hoursText(h) {
  if (h == null || !(h > 0)) return "";
  const m = Math.round(h * 60);
  return m >= 60 ? Math.floor(m / 60) + " h " + (m % 60) + " m" : m + " min";
}

/** "48%" as the tooltips write it, "48 %"; the plan keeps the tighter form. */
function spaced(text) {
  return text.replace(/(\d)%/g, "$1 %");
}

const STYLE = `
/* The card's own colours: a dark scene under any HA theme. The tests read these
   and check every text/background pair for 4.5:1, a pill as if over pure white. */
:host {
  display: block;
  --fp-surface: #1c1c1c;
  --fp-text: #ececec;
  --fp-text-dim: #b4b4b4;
  --fp-on-plan: #ffffff;
  --fp-pill: rgba(0, 0, 0, 0.62);
  --fp-rim: rgba(255, 255, 255, 0.2);
  --fp-line: rgba(255, 255, 255, 0.08);
  --fp-chip-active: #e8e8e8;
  --fp-chip-active-text: #141414;
}
/* display: block here, not left to ha-card's own styles: an inline card paints its
   surface behind the text alone, and the light page shows between the lines. */
ha-card {
  display: block; overflow: hidden;
  background: var(--fp-surface);
  background-image: radial-gradient(ellipse 90% 80% at 50% 45%, var(--fp-bg-inner, #1c222e) 0%, var(--fp-bg-outer, #0b0e14) 78%);
  color: var(--fp-text);
  transition: background-image 1.2s ease;
}
ha-card.outage {
  background-image: radial-gradient(ellipse 85% 75% at 45% 42%, rgba(92, 34, 30, 0.52) 0%, #090608 78%);
}
.stage {
  --ar: 1.4928;
  position: relative;
  overflow: hidden;
  /* Whichever is smaller: the card's width, or the width at which the whole
     picture fits the height left under the toolbar. */
  width: min(100%, calc((100vh - var(--header-height, 56px) - 16px) * var(--ar)));
  aspect-ratio: var(--ar);
  margin: 0 auto;
  user-select: none;
  -webkit-user-select: none;
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), filter 0.28s ease;
}
.stage.panel-open { transform: scale(1.025); filter: blur(5px) brightness(0.65); }
.narrow .stage { width: 100%; }
.plane { position: absolute; left: 0; top: 0; width: 100%; height: 100%; }
/* Off screen or in a hidden tab: every loop holds where it is. */
.paused *, .paused *::before, .paused *::after { animation-play-state: paused !important; }
/* The noon picture: opacity set from the sun, faded slowly so a dawn never jumps. */
.base.day { opacity: 0; transition: opacity 2s ease, filter 0.8s ease; }
.base, .overlay {
  position: absolute; inset: 0; width: 100%; height: 100%;
  display: block; pointer-events: none;
}
.overlay {
  mix-blend-mode: plus-lighter;
  opacity: 0;
  transition: opacity 0.6s ease;
}
@supports not (mix-blend-mode: plus-lighter) {
  .overlay { mix-blend-mode: screen; }
}
.tint {
  position: absolute; inset: 0; pointer-events: none;
  background: var(--tint);
  mask-size: 100% 100%; -webkit-mask-size: 100% 100%;
  opacity: 0;
  transition: opacity 0.6s ease, background-color 0.6s ease;
}
.tint.on { opacity: var(--alpha, 0.1); }
/* An outage: the flat dims and the battery's light stands out. */
.base, .tint { transition: filter 0.8s ease, opacity 0.6s ease, background-color 0.6s ease; }
.stage.outage .base, .stage.outage .tint { filter: brightness(0.6); }
.top-bar {
  position: absolute; left: 10px; top: 10px; right: 10px; z-index: 2;
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  pointer-events: none;
}
.status {
  pointer-events: auto;
  padding: 5px 13px; border-radius: 14px; cursor: pointer;
  color: var(--fp-on-plan); background: var(--fp-pill);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  font: 600 13px/18px var(--paper-font-body1_-_font-family, sans-serif);
  font-variant-numeric: tabular-nums;
  border: 1px solid var(--status, rgba(255, 255, 255, 0.14));
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.38), 0 0 10px var(--status, transparent);
}
.status[hidden] { display: none; }
.status.down { --status: var(--error-color, #db4437); }
.status.returning, .status.dtek { --status: var(--warning-color, #ffa600); }
.status.printer_error { --status: var(--error-color, #db4437); }
.quick-links {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px;
  pointer-events: none;
}
.quick-link {
  pointer-events: auto;
  display: inline-flex; align-items: center; gap: 5px;
  padding: 5px 12px; border-radius: 14px; cursor: pointer;
  text-decoration: none;
  color: var(--fp-on-plan); background: var(--fp-pill);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  font: 600 12.5px/18px var(--paper-font-body1_-_font-family, sans-serif);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.38);
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.quick-link ha-icon { --mdc-icon-size: 15px; opacity: 0.88; pointer-events: none; }
.quick-link:hover { border-color: rgba(255, 255, 255, 0.34); background: rgba(30, 36, 48, 0.88); transform: translateY(-1px); }
.quick-link:focus-visible { outline: 2px solid var(--fp-on-plan); outline-offset: 2px; }
.narrow .top-bar { left: 6px; top: 6px; right: 6px; gap: 4px; }
.narrow .status { padding: 2px 10px; font-size: 12px; }
.narrow .quick-link { padding: 3px 9px; font-size: 11px; gap: 4px; }
.narrow .quick-link ha-icon { --mdc-icon-size: 13px; }
.air {
  position: absolute; inset: 0; width: 100%; height: 100%;
  overflow: visible; pointer-events: none;
}
/* A stream is a short dash travelling its path, fading in off the outlet and out
   into the room. pathLength is 100 on every path, so the dash is a share of it. */
.flow { opacity: 0; transition: opacity 0.8s ease; }
.flow.on { opacity: 1; }
.flow.elsewhere { display: none; }
.flow path {
  fill: none;
  stroke: var(--glow);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 22 178;
  stroke-dashoffset: 22;
  filter: drop-shadow(0 0 3px var(--glow));
  opacity: 0;
  animation: blow var(--blow-s, 2.6s) linear infinite;
  animation-play-state: paused;
}
.flow.on path { animation-play-state: running; }
@keyframes blow {
  0%   { stroke-dashoffset: 22;  opacity: 0; }
  15%  { opacity: 0.9; }
  70%  { opacity: 0.6; }
  100% { stroke-dashoffset: -100; opacity: 0; }
}
/* Without motion: the streams stand still, faint, so the mode still shows. */
/* Power streams: a wire (the track) with current marching along it, dash after dash,
   its width and pace set per stream. One period is CURRENT_PERIOD (60) px: keep in step. */
.stream { opacity: 0; transition: opacity 0.8s ease; }
.stream.on { opacity: 0.9; }
.stream.elsewhere { display: none; }
.stream path { fill: none; stroke: var(--glow); stroke-linecap: round; }
.stream path.current {
  stroke-width: var(--width, 2);
  stroke-dasharray: 12 48;
  filter: drop-shadow(0 0 2px var(--glow));
  animation: march 1s linear infinite;
  animation-play-state: paused;
}
.stream.on path.current { animation-play-state: running; }
.stream path.casing { stroke: rgba(15, 15, 25, 0.6); stroke-width: calc(var(--width, 2) + 3px); stroke-linejoin: round; }
.stream path.track { stroke-width: 1.5; opacity: 0.6; stroke-linejoin: round; }
@keyframes march {
  from { stroke-dashoffset: 60; }
  to   { stroke-dashoffset: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .flow path { animation: none; stroke-dasharray: none; opacity: 0.45; }
  .stream path.current { animation: none; }
}
.narrow:not(.zoomed) .flow path { stroke-width: 4; }
/* A console over the plan. By default the dialog is as tall as its card, up to 90% of
   the screen, and scrolls past that (the climate console). A .fill one is a fixed box
   its card fills: --p2s-height sets the printer console's height. */
dialog.panel {
  position: fixed; inset: 0; margin: 0;
  width: 100vw; height: 100dvh;
  max-width: none; max-height: none;
  padding: 0; border: 0; border-radius: 0;
  overflow: hidden; background: var(--fp-surface); color: var(--fp-text);
  box-shadow: none;
  opacity: 1; transform: scale(1);
  transition: opacity 0.2s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}
@starting-style {
  dialog.panel[open] { opacity: 0; transform: scale(0.985); }
}
dialog.panel[open] { display: flex; flex-direction: column; }
dialog.panel.fill { height: 100dvh; max-height: none; }
dialog.panel.compact {
  inset: 0; margin: auto;
  width: min(600px, 94vw); height: fit-content; max-height: 92dvh;
  border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 18px;
  background: #0f1214;
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.72);
}
dialog.panel.compact .panel-close { top: 10px; right: 12px; width: 32px; height: 32px; }
dialog.panel::backdrop {
  background: rgba(5, 7, 12, 0.72);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
}
.panel-head {
  flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  gap: 10px 16px; padding: 10px 18px;
  background: rgba(12, 15, 22, 0.96);
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
}
.panel-head-left {
  display: flex; align-items: center; gap: 9px; min-width: 0;
  color: var(--fp-text);
  font: 600 15px/20px var(--paper-font-body1_-_font-family, sans-serif);
}
.panel-head-icon { --mdc-icon-size: 20px; color: rgba(255, 255, 255, 0.78); flex: none; }
.panel-head-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.panel-tabs {
  display: flex; align-items: center; gap: 4px; padding: 3px;
  border-radius: 11px; overflow-x: auto; scrollbar-width: none;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.panel-tabs::-webkit-scrollbar { display: none; }
.panel-tab {
  appearance: none; border: 0; border-radius: 8px; padding: 6px 14px;
  background: transparent; color: rgba(255, 255, 255, 0.66); cursor: pointer;
  white-space: nowrap; font: 500 13px/18px var(--paper-font-body1_-_font-family, sans-serif);
  transition: background 0.15s ease, color 0.15s ease;
}
.panel-tab:hover { color: #fff; background: rgba(255, 255, 255, 0.08); }
.panel-tab.active { background: rgba(255, 255, 255, 0.16); color: #fff; font-weight: 600; }
.panel-tab:focus-visible { outline: 2px solid var(--fp-on-plan); outline-offset: 1px; }
.panel-body { flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain; }
.panel-body > * { display: block; width: 100%; }
dialog.panel.tabbed:not(.fill) .panel-body { padding: 12px 16px 24px; box-sizing: border-box; }
.panel-stack { display: flex; flex-direction: column; gap: 12px; width: 100%; }
.panel-stack > * { display: block; width: 100%; }
.fill .panel-body { --p2s-height: 100%; overflow: hidden; padding: 0; }
.fill .panel-body > * { height: 100%; }
.panel-close {
  position: absolute; top: 10px; right: 20px; z-index: 2; /* clear of a scrollbar */
  width: 36px; height: 36px; border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.16); cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  background: var(--fp-pill); color: var(--fp-on-plan);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
  transition: background 0.15s ease, transform 0.15s ease, border-color 0.15s ease;
}
.panel-head .panel-close { position: static; flex: none; width: 34px; height: 34px; box-shadow: none; }
.panel-close:hover { background: rgba(255, 255, 255, 0.16); border-color: rgba(255, 255, 255, 0.32); transform: scale(1.06); }
.panel-close:focus-visible { outline: 2px solid var(--fp-on-plan); outline-offset: 2px; }
@media (max-width: 720px) {
  .panel-head { padding: 8px 12px; gap: 8px; }
  .panel-tabs { order: 3; width: 100%; }
  dialog.panel.tabbed:not(.fill) .panel-body { padding: 8px 8px 20px; }
}
@media (max-width: 600px) {
  dialog.panel.compact { width: min(560px, calc(100vw - 16px)); height: fit-content; max-height: 92dvh; border-radius: 16px; }
}
.spot, .row {
  --level: 0;
  --glow: rgb(255, 180, 107);
}
.spot {
  position: absolute;
  transform: translate(-50%, -50%);
  display: flex; flex-direction: column; align-items: center;
}
.lamp {
  position: relative;
  width: 40px; height: 40px; border-radius: 50%;
  display: grid; place-items: center; flex: none;
  cursor: pointer; touch-action: manipulation;
  color: rgba(255, 255, 255, 0.78);
  /* Glass: a disc lit from above-left over the level ring, and a soft shadow that
     lifts it off the picture, light or dark. */
  background:
    radial-gradient(circle at 38% 30%, rgba(62, 62, 70, 0.9), rgba(16, 16, 19, 0.9) 61%, transparent 63%),
    conic-gradient(var(--glow) calc(var(--level) * 360deg), var(--fp-rim) 0);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
  transition: box-shadow 0.6s ease, color 0.3s ease, transform 0.16s ease;
}
@media (hover: hover) {
  .lamp:hover { transform: scale(1.07); }
}
.lamp.on {
  color: var(--glow);
  box-shadow: 0 0 calc(4px + var(--level) * 22px) calc(var(--level) * 6px) var(--glow);
}
/* A device is not a light source: its colour says its state, it does not glow. */
.lamp.device { width: 34px; height: 34px; }
.lamp.device.on { box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.35), 0 2px 6px rgba(0, 0, 0, 0.45); }
.lamp.device ha-icon { --mdc-icon-size: 19px; }
/* A lamp switching on: one soft burst in its colour behind the icon. */
.bloom {
  position: absolute; left: 50%; top: 20px; z-index: -1;
  width: 40px; height: 40px; margin: -20px 0 0 -20px; border-radius: 50%;
  background: radial-gradient(circle, var(--glow) 0, transparent 70%);
  opacity: 0; pointer-events: none;
}
.spot.blooming .bloom { animation: bloom 0.9s ease-out; }
@keyframes bloom {
  from { transform: scale(0.6); opacity: 0.75; }
  to   { transform: scale(2.4); opacity: 0; }
}
/* A presence sensor that sees someone: two rings rippling out, half a beat apart. */
.spot.presence .ripple {
  position: absolute; left: 50%; top: 17px; z-index: -1;
  width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%;
  border: 2px solid var(--glow); box-sizing: border-box;
  box-shadow: 0 0 6px var(--glow), inset 0 0 4px rgba(0, 0, 0, 0.4);
  opacity: 0; pointer-events: none;
}
.spot.presence.on .ripple { animation: ripple 2.4s ease-out infinite; }
.spot.presence.on .ripple + .ripple { animation-delay: -1.2s; }
@keyframes ripple {
  from { transform: scale(1); opacity: 0.9; }
  to   { transform: scale(3.2); opacity: 0; }
}
.spot.presence.manual .lamp {
  box-shadow: 0 0 0 2px #d8a254, 0 2px 6px rgba(0, 0, 0, 0.45);
}
.pip.auto-pip {
  width: 15px; height: 15px; right: -5px; top: -5px;
  font: 700 9px/15px 'IBM Plex Mono', monospace;
  text-align: center;
  background: #4ddcbe; color: #06211c;
  box-shadow: 0 0 0 1.5px rgba(10, 14, 20, 0.85);
}
.pip.auto-pip.manual {
  background: #d8a254; color: #1f1404;
}
.narrow:not(.zoomed) .spot.presence .ripple { top: 12px; width: 24px; height: 24px; margin: -12px 0 0 -12px; }
.narrow:not(.zoomed) .bloom { top: 12px; }
@media (prefers-reduced-motion: reduce) {
  .stage, .stage.panel-open, dialog.panel, .lamp, .badge, .panel-close, .panel-tab, .quick-link { transition: none; }
  .stage.panel-open { transform: none; }
  .spot.presence.on .ripple { animation: none; opacity: 0.6; transform: scale(1.7); }
  .spot.presence.on .ripple + .ripple { opacity: 0; }
  .spot.blooming .bloom { animation: none; }
  .spot.printer.pulse .lamp, .spot.printer.breathe .lamp, .spot.printer.alert .lamp,
  .spot.purifier .lamp.device.on {
    animation: none; box-shadow: 0 0 12px 3px var(--glow);
  }
  .vg-stab .vg-ring { animation: none; }
}
.lamp.unavailable, .row.unavailable { opacity: 0.4; }
/* The 3D printer. Off: grey and faded, so it reads as switched off at a glance. On: its
   state's colour in the ring, and a glow that pulses while it prints, breathes while it
   heats, blinks on a fault and holds while the plate cools. */
.lamp.off { filter: grayscale(1); color: rgba(255, 255, 255, 0.35); }
.spot.printer.pulse .lamp { animation: printer-glow 3s ease-in-out infinite; }
.spot.printer.breathe .lamp { animation: printer-glow 1.6s ease-in-out infinite; }
.spot.printer.alert .lamp { animation: printer-glow 0.9s ease-in-out infinite; }
.spot.printer.halo .lamp { box-shadow: 0 0 calc(6px + var(--level) * 14px) calc(1px + var(--level) * 4px) var(--glow); }
@keyframes printer-glow {
  0%, 100% { box-shadow: 0 0 4px 0 var(--glow); }
  50%      { box-shadow: 0 0 18px 5px var(--glow); }
}
.pip {
  position: absolute; right: -5px; top: -5px;
  width: 17px; height: 17px; border-radius: 50%;
  display: grid; place-items: center;
  background: #e8e8e8; color: #1a1a1a;
  box-shadow: 0 0 0 1.5px rgba(0, 0, 0, 0.55);
  pointer-events: none;
}
.pip[hidden] { display: none; }
.pip.lamp-tune {
  pointer-events: auto; cursor: pointer; border: 0; padding: 0;
  width: 19px; height: 19px; right: -6px; top: -6px;
  background: rgba(20, 24, 34, 0.94); color: rgba(255, 255, 255, 0.9);
  box-shadow: 0 0 0 1.5px rgba(255, 255, 255, 0.28), 0 2px 6px rgba(0, 0, 0, 0.5);
  transition: transform 0.14s ease, background 0.14s ease;
}
.pip.lamp-tune:hover { background: rgba(255, 255, 255, 0.22); transform: scale(1.12); }
.pip.lamp-tune ha-icon { --mdc-icon-size: 11px; }
.pct-btn { cursor: pointer; }
.pct-btn:hover { border-color: rgba(255, 255, 255, 0.36); }
.pip ha-icon { --mdc-icon-size: 11px; }
.pip.amber { background: var(--warning-color, #ffa600); color: #1a1a1a; }
.pip.done { background: rgb(102, 187, 106); color: #10240f; }
.narrow:not(.zoomed) .pip { width: 12px; height: 12px; right: -4px; top: -4px; }
.narrow:not(.zoomed) .pip ha-icon { --mdc-icon-size: 8px; }
/* A printer's heat: fewer, slower, softer wisps than an A/C's air. */
.flow.heat path { stroke-width: 2.5; animation-duration: 3.4s; }
/* Clean-air gradient streams and subtle breathing halo on an active air purifier. */
.flow.purifier path { stroke: url(#fp-pur-grad); stroke-width: 2.8; }
.spot.purifier .lamp.device.on { animation: printer-glow 3.6s ease-in-out infinite; }
/* The inverter's label goes beside its icon: the pack's icon sits just below-left. */
.spot.side .pct {
  position: absolute; left: calc(100% + 6px); top: 50%;
  transform: translateY(-50%); margin: 0;
}
/* Load shedding's marks: amber stepped down, red its plug cut. */
.shed .lamp { box-shadow: 0 0 0 2px var(--warning-color, #ffa600) !important; }
.cut .lamp { box-shadow: 0 0 0 2px var(--error-color, #db4437) !important; }

/* Voltage guard marks & ticking stabilization bezel */
.vg-wait .lamp { box-shadow: 0 0 0 2px #ffa600, 0 0 10px rgba(255, 166, 0, 0.45) !important; }
.vg-cut .lamp { box-shadow: 0 0 0 2px #db4437, 0 0 10px rgba(219, 68, 55, 0.45) !important; }
.vg-over .lamp { box-shadow: 0 0 0 2px #c084fc !important; }
.vg-stab .lamp { box-shadow: 0 0 10px rgba(90, 156, 255, 0.35) !important; }
.vg-ring { display: none; }
.vg-stab .vg-ring {
  display: block;
  position: absolute;
  inset: -5px;
  border-radius: 50%;
  pointer-events: none;
  border: 1.5px dashed rgba(157, 196, 255, 0.85);
  animation: vg-tick-spin 12s steps(12, end) infinite;
}
.paused .vg-stab .vg-ring { animation-play-state: paused; }
@keyframes vg-tick-spin {
  to { transform: rotate(360deg); }
}
.lamp:focus-visible, .switch:focus-visible, .chip:focus-visible {
  outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px;
}
.lamp ha-icon { --mdc-icon-size: 22px; pointer-events: none; }
.pct {
  margin-top: 3px; min-height: 14px; white-space: nowrap;
  font: 600 11px/14px 'IBM Plex Mono', var(--paper-font-body1_-_font-family, sans-serif);
  font-variant-numeric: tabular-nums;
  color: var(--fp-on-plan);
}
/* A label sits on the same dark pill as a badge, so it reads on the bright noon
   picture as well as the night one; an empty one keeps its line but shows nothing. */
.pct:not(:empty) {
  padding: 1px 7px; border-radius: 8px;
  background: var(--fp-pill);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
}
.slider { display: none; }
.spot.dimmable .slider {
  display: block;
  position: absolute; left: calc(100% + 6px); top: 12px;
  width: 110px; margin: 0;
  accent-color: var(--glow, #ffb46b);
  cursor: pointer;
}
/* On a phone the controls live in the rows; the plan keeps icons and numbers. */
.narrow .spot.dimmable .slider { display: none; }
.narrow:not(.zoomed) .lamp:not(.small) { width: 24px; height: 24px; }
.narrow:not(.zoomed) .lamp:not(.small) ha-icon { --mdc-icon-size: 14px; }
.narrow:not(.zoomed) .pct { display: none; }
/* A badge: the whole text, except on a phone's whole-flat view, where it shrinks to a
   small pill with the rounded temperature that clears the 24 px icons. */
.badge .short { display: none; }
.narrow:not(.zoomed) .badge { padding: 1px 5px; border-radius: 8px; font-size: 10px; line-height: 14px; }
.narrow:not(.zoomed) .badge .full { display: none; }
.narrow:not(.zoomed) .badge .short { display: inline; }
.badge:focus-visible { outline: 2px solid var(--fp-on-plan); outline-offset: 2px; }
.spot.elsewhere, .badge.elsewhere { display: none; }
.badge {
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 3px 10px; border-radius: 12px;
  background: var(--fp-pill);
  border: 1px solid rgba(255, 255, 255, 0.12);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
  color: var(--fp-on-plan); white-space: nowrap; cursor: pointer;
  font: 600 12.5px/18px 'IBM Plex Mono', var(--paper-font-body1_-_font-family, sans-serif);
  font-variant-numeric: tabular-nums;
  transition: transform 0.16s ease, border-color 0.16s ease;
}
@media (hover: hover) {
  .badge:hover { transform: translate(-50%, -50%) scale(1.05); border-color: rgba(255, 255, 255, 0.3); }
}

/* --- the phone chips and rows ------------------------------------------ */
.chips, .controls { display: none; }
.narrow.has-rooms .chips {
  display: flex; gap: 8px; overflow-x: auto; padding: 10px 12px 2px;
  scrollbar-width: none;
}
.chips::-webkit-scrollbar { display: none; }
.chip {
  flex: none; border: 1px solid var(--fp-rim); border-radius: 16px;
  padding: 6px 14px; background: transparent; cursor: pointer;
  color: var(--fp-text);
  font: 500 14px/18px var(--paper-font-body1_-_font-family, sans-serif);
}
/* Not the theme's primary colour: white on its default blue is 2.6:1. */
.chip.active { background: var(--fp-chip-active); border-color: transparent; color: var(--fp-chip-active-text); }
.narrow .controls { display: block; padding: 4px 12px 8px; }
.group[hidden] { display: none; }
.group-title { display: none; }
.group.titled .group-title {
  display: block; padding: 14px 0 2px;
  color: var(--fp-text-dim);
  font: 600 12px/16px var(--paper-font-body1_-_font-family, sans-serif);
  text-transform: uppercase; letter-spacing: 0.06em;
}
.row {
  padding: 8px 0;
  border-top: 1px solid var(--fp-line);
  color: var(--fp-text);
  font: 400 15px/20px var(--paper-font-body1_-_font-family, sans-serif);
}
.group-title + .row, .group > .row:first-child { border-top: 0; }
.head { display: flex; align-items: center; gap: 12px; min-height: 44px; }
.lamp.small { width: 36px; height: 36px; }
.lamp.small ha-icon { --mdc-icon-size: 20px; }
.name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.value { color: var(--fp-text-dim); font-variant-numeric: tabular-nums; white-space: nowrap; }
.switch {
  position: relative; flex: none;
  width: 48px; height: 28px; border-radius: 14px; border: 0; padding: 0;
  background: rgba(255, 255, 255, 0.22); cursor: pointer;
  transition: background 0.2s ease;
}
.switch::after {
  content: ""; position: absolute; left: 3px; top: 3px;
  width: 22px; height: 22px; border-radius: 50%; background: #fff;
  transition: transform 0.2s ease;
}
.switch.on { background: var(--glow); }
.switch.on::after { transform: translateX(20px); }
.row-slider { display: none; }
.row.dimmable .row-slider {
  display: block; width: 100%; margin: 10px 0 2px; height: 28px;
  accent-color: var(--glow, #ffb46b); cursor: pointer;
}
.row.info { display: flex; align-items: center; gap: 12px; min-height: 44px; cursor: pointer; }
.info-icon { --mdc-icon-size: 20px; width: 36px; display: grid; place-items: center; color: var(--fp-text-dim); }
.row.info .value { color: var(--fp-text); font-weight: 600; }
`;

if (!customElements.get(CARD)) customElements.define(CARD, FloorplanCard);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD)) {
  window.customCards.push({
    type: CARD,
    name: "Floor plan",
    description: "Isometric render of the flat; each lamp lights its room as it "
      + "switches on, dimmable ones in proportion, devices where they stand, and "
      + "room-by-room zoom on a phone.",
    preview: false,
  });
}
console.info(`%c ${CARD} %c ${VERSION} `, "background:#ffb46b;color:#000", "");
