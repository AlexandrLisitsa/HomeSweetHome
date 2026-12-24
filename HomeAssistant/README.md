# HomeAssistant

A live [Home Assistant](https://www.home-assistant.io/) configuration, mirrored
into git, plus the tooling to pull it down, push changes back and talk to the
box. It runs a Home Assistant OS install with the SSH add-on, Zigbee2MQTT,
ESPHome devices (see [`../PowerStation`](../PowerStation)), an Android phone used
as an IR blaster (see [`../IRBridge`](../IRBridge)) and Google Home.

The point of mirroring is that every change to the house is a `git diff` you can
read before it goes live, and a `git revert` if it was wrong.

## What's in it

- **`config/`**: the whole Home Assistant configuration: automations, packages and
  scripts, with every live entity id in English.
- **Custom Lovelace cards** in `config/www/`: the Power station (inverter and
  battery, [`docs/power-station-dashboard.md`](docs/power-station-dashboard.md)),
  Climate, Shutdowns (DTEK) and Home (floor plan, see
  [`../FloorPlan`](../FloorPlan)) dashboards, plus `card-tip.js`, the tooltip
  every card imports ([`docs/dashboard-tooltips.md`](docs/dashboard-tooltips.md)), and
  `card-ramp.js`, the colour fade the two power cards share.
  Each card is versioned (see [MANIFEST, Versions](../MANIFEST.md#6-versions)).
- **The DTEK outage schedule**: a poller for the distributor's queue and hourly
  schedule, so a planned outage can be told apart from a fault, plus
  Ukrenergo's emergency outages, which DTEK announces only in a popup on its
  home page, with an alert when they start and end
  ([`docs/dtek-outage-schedule.md`](docs/dtek-outage-schedule.md)).
- **Outage pre-charge**: when DTEK schedules an outage, the battery is charged
  to full before it starts, at the lowest current that makes it and at night
  rates when they suffice. While DTEK has an emergency outage on record, it
  charges on grid at full current instead
  ([`docs/outage-precharge.md`](docs/outage-precharge.md)).
- **Adaptive night charge**: the night-tariff charge runs at the lowest current
  that still fills the pack by 07:00, re-sized every 10 minutes
  ([`docs/adaptive-charge.md`](docs/adaptive-charge.md)).
- **Load shedding**: during an outage, devices step down one by one as the
  battery drains, with a warning one step ahead and everything put back when
  the grid returns. The rules are built on the Shutdowns dashboard: any device,
  any number of steps, any action it supports
  ([`docs/load-shedding.md`](docs/load-shedding.md)).
- **Voltage protection**: guards `switch.freezer_plug` (non-inverter chest
  freezer) and `switch.fridge_plug` (LG GW-B509SLKM Smart Inverter) using each
  plug's own voltage sensor (10 s Zigbee2MQTT poll), waits for running
  compressors on soft sags, cuts immediately on emergency low/high/stall, and
  restores after 10 continuous minutes inside the safe band in coordination
  with load shedding ([`docs/voltage-protection.md`](docs/voltage-protection.md)).
- **Electricity from the meter itself**: a photodiode on its imp/kWh LED,
  over MQTT, split day/night for the Energy dashboard
  ([`docs/electricity-meter.md`](docs/electricity-meter.md)).
- **Gas and water on the Energy dashboard**, from hand-read meters
  ([`docs/gas-and-water-meters.md`](docs/gas-and-water-meters.md)).
- **Monthly gas reading to Gazmerezhi**: on the 1st–5th the phone and global
  HA admin popup show the meter photo and number, and one button sends it
  through the operator's Telegram bot
  ([`docs/gas-reading-submission.md`](docs/gas-reading-submission.md)).
- **Monthly electricity reading to YASNO**: at the end of the month through the
  3rd the phone and global HA admin popup show the meter's day and night
  readings, and one button sends them through YASNO's Telegram bot
  ([`docs/electricity-reading-submission.md`](docs/electricity-reading-submission.md)).
  Every Monday `packages/meterbots_session.yaml` asks MeterBots whether its
  Telegram session is still logged in, and notifies if not, so a dead session
  is found before the month-end ask.
- **Monthly cold-water reading to Dniprovodokanal**: on the 25th–28th the
  global HA admin popup and phone notification accept manual dial readings (or
  the `WaterMeter` camera once active), update Energy, and file whole m³ to
  `dneprvoda.com.ua`
  ([`docs/water-reading-submission.md`](docs/water-reading-submission.md)).
- **Two air conditioners**: an infrared one through [`../IRBridge`](../IRBridge)
  and a networked one ([`docs/climate-dashboard.md`](docs/climate-dashboard.md)).
- **Bedroom air purifier**: the Xiaomi / Mijia Smart Air Purifier 6 over local
  LAN (`al-one/hass-xiaomi-miot`), shown on the **Air purifier** tab of the
  Climate dashboard and animated on the floor plan, with low-filter and fault
  phone alerts in `packages/air_purifier.yaml`
  ([`docs/air-purifier.md`](docs/air-purifier.md)).
- **Kitchen light button**: an Aqara double rocker. Left toggles the kitchen
  light, right toggles the LED strip, clicking both switches both, and holding
  a rocker glides the strip dimmer or brighter ([`docs/kitchen-button.md`](docs/kitchen-button.md)).
- **Living room ceiling light & button**: Moes CCT ceiling lamp (5 presets,
  60% thermal cap with temporary 100% Boost, dynamic warm/cool floor plan +
  2D palette modal) controlled by an Aqara D1 double rocker that toggles
  Off ↔ Night (`1% · 2700 K`) on any press with a 10 s dementia-safe lockout
  ([`docs/living-room-light.md`](docs/living-room-light.md)).
- **TV power-on**: the Samsung TV can't be woken over its own API, so
  `packages/tv_wake.yaml` turns it on with a wake-on-LAN packet. That is what
  lets a tap on the floor plan, or Google, switch it on.
- **3D printer**: the Bambu Lab P2S with its AMS, over local MQTT through
  ha-bambulab. The phones hear when a print is done or failed, or when the
  printer reports a problem, and a **3D printer** dashboard shows the job,
  camera, temperatures and filament ([`docs/bambu-printer.md`](docs/bambu-printer.md)).
- **Router**: the Archer C80 over UPnP. A **Network** dashboard shows its live
  download and upload, their history, and its WAN address
  ([`docs/router-dashboard.md`](docs/router-dashboard.md)).
- **Google Home and Gemini**: entities exposed through the Google Assistant
  integration, with the spoken names kept in a git-ignored file
  ([`docs/private-files.md`](docs/private-files.md)). Google reaches the box
  through a Cloudflare Tunnel ([`../Proxmox/docs/103-cloudflare.md`](../Proxmox/docs/103-cloudflare.md)).
- **`tools/`**: pulling the mirror, pushing cards and dashboards, reading and
  calling the API, and local checks (below).

## Prerequisites

- Home Assistant OS (or Supervised) with the **Terminal & SSH** add-on.
- An SSH key authorised in that add-on, and a long-lived access token (below).
- `sh`, `ssh`, `tar` and Python 3.11+ with `pip install -r tools/requirements.txt`.

| Thing | Value |
| --- | --- |
| Host | your HA box, e.g. `homeassistant.local` — HTTP on `8123`, SSH on `22` as root |
| SSH alias | `ha` in `~/.ssh/config`, with a dedicated key such as `~/.ssh/ha_ed25519` |
| Mirror | `config/` — committed, a verbatim copy of the box's `/config` |
| Dashboards | `dashboards/` — committed; the Lovelace configs out of `.storage` |
| Private files | see [`docs/private-files.md`](docs/private-files.md) and [`examples/`](examples) |
| Registry snapshots | `.state/` — gitignored, audit input only |
| Credentials | `secrets.env` — gitignored; see `secrets.env.example` |

## Access, once

Two credentials, both revocable, doing different jobs. SSH edits `/config`, runs
`ha core check` and restarts. The token reads live entity state and reloads
automations *without* a restart, which is the difference between a 5-second and
a 60-second iteration loop.

**1. SSH key.** Generate a dedicated key (`ssh-keygen -t ed25519 -f ~/.ssh/ha_ed25519`)
and add a `Host ha` entry to `~/.ssh/config`. To authorise it: Home Assistant →
Settings → Add-ons → the SSH add-on → Configuration → add the line from
`~/.ssh/ha_ed25519.pub` to `authorized_keys` → Save → Restart the add-on. If the
field is not shown, switch that panel to YAML mode (three dots → *Edit in YAML*).

Adding a key does **not** disable password login. Set a long random password (or
none) in the add-on as well.

**2. Long-lived access token.** Home Assistant → avatar (bottom-left) →
Security → Long-lived access tokens → Create token. Shown once. Paste it into
`secrets.env` (copy `secrets.env.example` first).

Verify both:

```sh
ssh -o BatchMode=yes ha "ha core info"
sh tools/ha_get.sh /api/config
```

## Tools

| Script | Does | Prompts? |
| --- | --- | --- |
| `tools/ha_pull.sh` | one `tar czf -` over SSH into `config/`, plus three registry snapshots and every Lovelace dashboard | no — read-only on the box |
| `tools/ha_get.sh` | GET against the REST API — `sh tools/ha_get.sh /api/states` | no — GET-only by construction |
| `tools/_ha_env.sh` | not a command: sourced by `ha_get.sh` and `ha_call.sh` to load `HA_URL` / `HA_TOKEN` from `secrets.env` | — |
| `tools/ha_call.sh` | calls a service — **changes the house** | yes, deliberately |
| `tools/ha_dashboard.py` | create / push / reorder Lovelace dashboards over the WebSocket API — **changes the house** | yes, deliberately |
| `tools/ha_registry.py` | lists orphaned registry rows and open repairs; `--remove` / `--clear-stats` **change the house** | reads: no. writes: yes |
| `tools/check_automations.py` | renders and shape-checks `automations.yaml` and the packages' automations: the tariff on start, the grid and battery alerts, the leak alarm, the kitchen helpers, the IR phone's charging, the weekly MeterBots session check | no — pure local |
| `tools/check_shared_constants.py` | the night tariff hours, the 280 Ah pack and the charge-current steps, in every file that repeats them, against their sources (the firmware's substitutions and select, `battery_runtime.yaml`) | no — pure local |
| `tools/check_dtek_templates.py` | renders every Jinja template in `packages/dtek_shutdowns.yaml` and the DTEK dashboard against fake states | no — pure local |
| `tools/check_climate_card.py` | cross-references every entity `climate-console-card.js` names against `/api/states` | no — GET-only |
| `tools/test_dtek_schedule.py` | fixture tests for `config/dtek/dtek_poll.py`'s schedule maths | no — no network |
| `tools/test_outage_precharge.py` | renders the outage pre-charge plan in `packages/outage_precharge.yaml` and runs its drive and started automations through the simulator | no — pure local |
| `tools/test_adaptive_charge.py` | renders the adaptive night charge plan in `packages/adaptive_charge.yaml` and runs its drive, outage-off and guard automations through the simulator, DST included | no — pure local |
| `tools/test_grid_state.py` | renders `packages/grid_state.yaml`: `grid_down` (no mains, under 150 V) and `house_on_battery` (no mains, or out of range with grid protection on), including the low-but-live grid of 31 Oct | no — pure local |
| `tools/test_battery_runtime.py` | renders `packages/battery_runtime.yaml`: runtime remaining, time to full and its edge triggers, against idle, unavailable, flat and full packs | no — pure local |
| `tools/test_tariff_switch.py` | runs the day/night tariff automations (`automations.yaml`, `electricity_meter.yaml`) at 07:00 / 23:00, on HA start and over DST weekends, and the A/C meters' day/night/battery switch (`ac_tariffs.yaml`) with its 30 s hold; also pins the simulator's `for:` | no — pure local |
| `tools/test_electricity_submit.py` | the monthly YASNO reading: `config/electricity/electricity_submit.py`'s window, cache and month, the same window in `packages/electricity_submit.yaml` for every day of three years, and its button handler's parsing | no — pure local |
| `tools/test_gas_submit.py` | `config/gas/gas_submit.py` against a fake MeterCam on localhost: where it finds MeterCam, the month, the photo, cache, the state file | no — localhost only |
| `tools/test_water_submit.py` | `config/water/water_submit.py`, `config/meters/meter_readings_status.py` and `packages/water_submit.yaml`: 25th–28th window, manual and camera modes, unified status aggregation | no — localhost only |
| `tools/test_meter_popup.js` | `config/www/meter-reading-popup.js`: admin-only gate, Electricity/Gas/Water manual & camera views, edit validation, submit service calls, snooze and deep-link handling | no — pure local |
| `tools/ha_automation_sim.py` | not a command: a small simulator the tests above use to run a package's `automation:` list against a fake house, `for:` timers on state triggers included (limits in its docstring) | — |
| `tools/test_power_cards.js` | render and logic tests for the inverter, battery and load-shedding cards against a fake `hass` and a small DOM | no — pure local |
| `tools/test_load_shedding.py` | renders the load-shedding engine's templates in `packages/load_shedding.yaml` (decision, warnings, validator, stores, restore) against fake states | no — pure local |
| `tools/test_voltage_protection.py` | simulates `packages/voltage_protection.yaml` templates, debounced binary sensors, stabilization timers, overrides, long-off alerts, and load-shedding handoff | no — pure local |
| `tools/test_climate_chart.js` | fixture tests for the climate card's chart and dial maths | no — no network |
| `tools/test_console_history.js` | the inverter and battery cards' history: raw states inside the recorder's window, hourly statistics past it | no — pure local |
| `tools/test_dtek_card.js` | the DTEK card's hero, Next window tile and today/tomorrow grid against the applied schedule, on a pinned clock | no — pure local |
| `tools/build_dtek_bundle.py` / `tools/Build-DtekBundle.ps1` | builds the portable dtek-monitor zip (map, clock, bulbs; no inverter or meter) for someone else's Home Assistant ([`docs/dtek-monitor-bundle.md`](docs/dtek-monitor-bundle.md)) | no — writes a local zip |
| `tools/test_dtek_bundle.py` | that zip: portable packages, payload checksums, fonts, map JSON, password handling, upgrade cleanup | no — pure local |
| `tools/test_card_fx.js` | `config/www/card-fx.js`, the cards' visual effects: the `fx` key, data-fx on the host, the off-screen pause | no — pure local |
| `tools/test_card_tooltips.js` | renders every custom card and checks each meaningful element's tooltip against [the standard](docs/dashboard-tooltips.md); `tools/fake_dom.js` is the small DOM it, `test_power_cards.js` and `test_floorplan_card.js` share | no — pure local |
| `tools/test_router_card.js` | the router console card: units, the status pill, the WAN address's kind, today's peak and average, the statistics ranges, no timer off the page | no — pure local |
| `tools/test_floorplan_card.js` | the Home floor plan card with its real config: room tints, the power path's streams and labels, the DTEK chip, outage mode with load shedding's marks, patching and taps | no — pure local |
| `tools/test_air_purifier_card.js` | `config/www/air-purifier-console-card.js` compact floor-plan modal: AQI dial + RPM ring spin, 4-zone gauge needle, modes/speed/Favorite controls, switches, OLED brightness, 2-step filter reset and close-panel jump | no — pure local |
| `tools/build_dtek_map.py` | builds the static `config/www/dtek-map-data.json` v2 regional geometry (86 hromadas, 8 Dnipro districts, clipped Voronoi microzones) from official borders, OSM, GeoNames and YASNO `addresses/v2` | one-off (network; caches under `.state/`) |
| `tools/ha_www_push.sh` | pushes `config/www/` (the custom cards) to the box over SSH; follow with `ha_dashboard.py --card` to bump the resource version — **changes the house** | yes, deliberately |

`ha_pull.sh` extracts to a temp dir and swaps, so a failed pull leaves the old
mirror intact, and a file deleted on the box shows up as a deletion in git
rather than lingering. It refuses to install a mirror containing anything from
the exclude list.

## Deploying a change

Edit `config/` here, never the box, so the change is a `git diff` first. Run the
local checks below, copy the changed file over (`ssh ha` does the transfer, the
same way `ha_www_push.sh` does for `/config/www`), then `ssh ha "ha core check"`
and restart or reload. Finish with `sh tools/ha_pull.sh`: an empty diff is the
proof the box now matches the repo.

The one-shot IRBridge installer (`ha_preflight.sh` → `ha_deploy.sh` →
`ha_verify.sh`, and its `DEPLOY.md` runbook) did the first install on
2026-08-23 and has since been removed; it is in git history if it is ever
needed again.

Local checks worth running before any transfer, all read-only. CI
(`.github/workflows/checks.yml`) runs every one of them on each push:

```sh
python ../IRBridge/tools/check_ha_entities.py config
python ../IRBridge/tools/check_ha_templates.py
python tools/check_automations.py
python tools/check_shared_constants.py
python tools/check_dtek_templates.py
python tools/test_dtek_schedule.py
python tools/test_outage_precharge.py
python tools/test_adaptive_charge.py
python tools/test_grid_state.py
python tools/test_battery_runtime.py
python tools/test_tariff_switch.py
python tools/test_gas_submit.py
python tools/test_electricity_submit.py
python tools/test_water_submit.py
python tools/test_load_shedding.py
python tools/test_voltage_protection.py
node tools/test_power_cards.js
node tools/test_meter_popup.js
node tools/test_dtek_card.js
node tools/test_console_history.js
node tools/test_climate_chart.js
node tools/test_card_fx.js
node tools/test_card_tooltips.js
node tools/test_floorplan_card.js
node tools/test_air_purifier_card.js
node tools/test_router_card.js
python ../FloorPlan/tools/check_rooms.py
```

The DTEK, pre-charge, adaptive-charge and load-shedding ones need `python -m pip install -r tools/requirements.txt`;
`ha_dashboard.py` needs it too, for `websocket-client`.

The first cross-references every entity id the YAML *references* against the
ones it *creates* — a template pointing at a nonexistent sensor is not a config
error, so it deploys fine and reads `unknown` forever. It also checks line
endings, which is why `.gitattributes` pins `*.sh` and `*.yaml` to LF: HAOS runs
BusyBox `ash`, which does not tolerate CRLF, and Git Bash hides the problem
locally.

## Backups

HA makes a full, encrypted backup every night and keeps it in two places: 3
copies on its own disk and 14 on Google Drive, through the *Google Drive*
integration (signed in as the household's infrastructure Google account). The
backup encryption key must also be in the household password manager: without
it no copy can be restored. Settings → System → Backups shows both locations.

The mirror in `config/` is not a backup: it leaves out the database,
`.storage` and every secret. What the whole home's backups look like, and how to
restore HA onto a fresh VM, is in
[`../Proxmox/docs/backups.md`](../Proxmox/docs/backups.md).

The Proxmox host's off-site backups report here: `packages/backup_alerts.yaml`
takes a webhook from the backup hook and passes a failed upload, an aborted
job or a nearly full Drive to `notify.household`.

## Docs

| Doc | About |
| --- | --- |
| [`docs/private-files.md`](docs/private-files.md) | what is never mirrored into git, and the household-language files kept out of it |
| [`docs/dtek-outage-schedule.md`](docs/dtek-outage-schedule.md) | the DTEK outage-schedule poller, its sensors and its card |
| [`docs/dtek-monitor-bundle.md`](docs/dtek-monitor-bundle.md) | the dtek-monitor bundle: portable Shutdowns dashboard (map + clock + bulbs) for another Home Assistant, built with `Build-DtekBundle.ps1` |
| [`docs/outage-precharge.md`](docs/outage-precharge.md) | charging the battery to full before a scheduled DTEK outage, at full current during a DTEK emergency, and its icon on the AC charge chip |
| [`docs/adaptive-charge.md`](docs/adaptive-charge.md) | the night charge at the lowest current that fills the pack by 07:00, and its icon on the AC charge chip |
| [`docs/load-shedding.md`](docs/load-shedding.md) | the load-shedding engine and its constructor tab: steps, warnings, holds, overrides, restore, backup |
| [`docs/voltage-protection.md`](docs/voltage-protection.md) | kitchen smart-plug under/overvoltage protection, wait-for-idle, 10-minute stabilize recovery, Load Shedding coordination, and FloorPlan card |
| [`docs/electricity-meter.md`](docs/electricity-meter.md) | the meter-reading board's entities, the day/night split, the Energy dashboard swap, correcting the register |
| [`docs/gas-and-water-meters.md`](docs/gas-and-water-meters.md) | hand-read gas and water meters on the Energy dashboard |
| [`docs/gas-reading-submission.md`](docs/gas-reading-submission.md) | the monthly gas reading to Gazmerezhi's Telegram bot, confirmed from the phone or global HA popup |
| [`docs/electricity-reading-submission.md`](docs/electricity-reading-submission.md) | the monthly day/night electricity reading to YASNO's Telegram bot: the T21/T22 registers, calibrating them, the ask, buttons and global HA popup |
| [`docs/water-reading-submission.md`](docs/water-reading-submission.md) | the monthly cold-water reading to Dniprovodokanal (`dneprvoda.com.ua`): manual entry, camera transition, 25th–28th window and global HA popup |
| [`docs/dashboard-effects.md`](docs/dashboard-effects.md) | the console cards' visual effects and the `fx` key that switches them on per card |
| [`docs/power-station-dashboard.md`](docs/power-station-dashboard.md) | the Power station dashboard: the inverter and battery cards, the grid-return countdown, the palette |
| [`docs/climate-dashboard.md`](docs/climate-dashboard.md) | the climate dashboard and its checker |
| [`docs/air-purifier.md`](docs/air-purifier.md) | the bedroom Xiaomi Smart Air Purifier 6: local LAN integration, renamed entities, visual effects, filter alerts and Google Home shims |
| [`docs/dashboard-tooltips.md`](docs/dashboard-tooltips.md) | the tooltip standard every custom card follows: format, scope, examples, the CI check |
| [`docs/ac-features.md`](docs/ac-features.md) | the inventory of both A/C units' features the climate card is built from |
| [`docs/router-dashboard.md`](docs/router-dashboard.md) | the router console and the Network dashboard: where its numbers come from, CGNAT, deploying |
| [`docs/bambu-printer.md`](docs/bambu-printer.md) | the Bambu Lab P2S: how it is connected, its entities, the print alerts and its dashboard |
| [`docs/renaming-entities.md`](docs/renaming-entities.md) | renaming entity ids across the registry, dashboards and YAML |
| [`docs/remote-access-security.md`](docs/remote-access-security.md) | how HA is reached from the internet: the traffic flow, and how each request is accepted or denied |
