# Bedroom air purifier (Xiaomi / Mijia Smart Air Purifier 6)

The bedroom **Xiaomi / Mijia Smart Air Purifier 6** (`AC-M25-SC`, MIoT model `xiaomi.airp.mb5`) sits on the left half of the 80 × 55 × 90 cm bedroom chest beside the [Bambu Lab P2S](bambu-printer.md). It is integrated over the local Wi-Fi LAN with [al-one/hass-xiaomi-miot](https://github.com/al-one/hass-xiaomi-miot) (`updater: local`), without routing live control through the Xiaomi cloud once configured.

## Pairing and entity naming

- **Custom component:** `al-one/hass-xiaomi-miot` installed via HACS (`custom_components/xiaomi_miot`).
- **Config entry options:** Mi Account discovery filtered to the bedroom unit with **auto / local LAN** mode (`miio` UDP `54321`).
- **Area and device name:** area `bedroom`, device name `Bedroom Air Purifier`.
- **Renamed entity IDs:** `hass-xiaomi-miot` creates entities prefixed `xiaomi_mb5_<mac>_*`. Every entity was renamed in the HA registry following [`renaming-entities.md`](renaming-entities.md) so dashboards, alerts and checks use clean, stable names without hardware MAC fragments.

| Role | Entity ID | Notes |
| --- | --- | --- |
| Main fan & power | `fan.air_purifier` | Presets `Auto`, `Sleep`, `Favorite`, `None`; steps `Level1`–`Level3` (`33` / `67` / `100 %`) |
| PM2.5 | `sensor.air_purifier_pm25` | Laser particle sensor (`μg/m³`) |
| PM1 | `sensor.air_purifier_pm1` | Fine smoke/fumes (`μg/m³`) |
| PM10 | `sensor.air_purifier_pm10` | Dust/pollen (`μg/m³`) |
| Air quality | `sensor.air_purifier_air_quality` | `excellent`, `good`, `moderate`, `poor` |
| Temperature | `sensor.air_purifier_temperature` | Built-in thermometer (`°C`) |
| Humidity | `sensor.air_purifier_humidity` | Built-in hygrometer (`%`) |
| Filter life | `sensor.air_purifier_filter_life` | Remaining HEPA + carbon life (`%`) |
| Filter left time | `sensor.air_purifier_filter_left_time` | Estimated remaining hours (see quirk note below) |
| Filter used time | `sensor.air_purifier_filter_used_time` | Accumulated operating hours (`h`) |
| Motor speed | `sensor.air_purifier_motor_rpm` | Live brushless motor RPM (`rpm`) |
| Fault code | `sensor.air_purifier_fault` | `no faults` when clear |
| Favorite fan level | `select.air_purifier_favorite_level` | `0`–`11` manual RPM curve used in `Favorite` mode |
| Screen brightness | `select.air_purifier_screen_brightness` | `Dim` or `Normal` |
| UV sterilization | `switch.air_purifier_uv` | Internal UVC lamp |
| Ionizer | `switch.air_purifier_anion` | Negative-ion generator |
| Front display | `switch.air_purifier_screen` | OLED screen & AQI ring on/off |
| Prompt tone | `switch.air_purifier_buzzer` | Audible chime on button/mode change |
| Child lock | `switch.air_purifier_child_lock` | Disables touch buttons on the purifier |
| Reset filter | `button.air_purifier_reset_filter` | Resets cartridge hours after replacement |
| Air purifier info | `button.air_purifier_info` | Diagnostic refresh action |

> **Filter left time quirk:** `sensor.air_purifier_filter_left_time` starts at `1 h` on a brand-new cartridge until Xiaomi's internal estimator accumulates enough usage history. Low-filter alerts and dashboard banners therefore evaluate `sensor.air_purifier_filter_life` (`%`), not `filter_left_time`.

## Dashboards and visual effects

- **Climate dashboard (`tab: "purifier"`):** the fourth view (`Air purifier`, path `purifier`) in [`climate-dashboard.md`](climate-dashboard.md) renders `climate-console-card.js` with [`gradient_dial`](dashboard-effects.md). The dial shows live PM2.5 (`μg/m³`), tints the gradient arc by AQI category, and spins the dashed outer ring (`#pur-fxring`) faster as motor RPM increases. Controls cover power, preset pills (`Auto`, `Sleep`, `Favorite`, `Manual`), manual speeds (`Level 1`–`3`), the `0–11` Favorite drag slider + `−`/`+` steppers, OLED brightness (`Off` / `Dim` / `Normal`), the 5 feature switches, a **PM2.5 vs PM1** history chart, and filter/sensor wells.
- **Home floor plan (`floorplan-card.js` + `air-purifier-console-card.js`):** [`../../FloorPlan/README.md`](../../FloorPlan/README.md) places the white purifier on the left side of the 80 × 55 × 90 cm bedroom cabinet. While running, animated streamlines rise across the unit in AQI colours (mint → green → amber → coral) with cycle speed (`--blow-s`) driven by motor RPM (falling back to mode/percentage) and a subtle AQI halo behind the spot. Tapping opens the dedicated compact modal card (`air-purifier-console-card`, sized to `panel_compact`) with an animated PM2.5 dial, 4-zone Air Quality Band gauge, mode/manual/Favorite controls, 4 switch toggles, OLED screen brightness (`Off`/`Dim`/`Normal`), a collapsible **Filter & Maintenance** drawer (with `Refresh info`, 2-step 4 s `Reset filter` confirmation, and a shortcut that closes the modal and jumps to `/dashboard-climate/purifier`). Holding opens HA `more-info`.

## Alerts (`packages/air_purifier.yaml`)

Both automations push to `notify.household` on channel `Air purifier` and ignore `unknown` / `unavailable` state transitions across restarts:

- `air_purifier_filter_low` — fires when `sensor.air_purifier_filter_life` stays below `15 %` (`warn`) or below `5 %` (`critical`) for `10 minutes`.
- `air_purifier_fault` — fires when `sensor.air_purifier_fault` leaves `no faults` for a real fault string and holds for `1 minute`.

## Google Home exposure

`fan.air_purifier`, `switch.air_purifier_uv`, `switch.air_purifier_anion`, and `switch.air_purifier_screen` are exposed directly in Google Assistant (`examples/google_assistant.example.yaml`, with Russian spoken names kept in the git-ignored live `google_assistant.yaml`). Because Home Assistant strips `sensor` units without a supported Google trait, `configuration.yaml` also creates `/30` temperature-device shims (`sensor.google_air_purifier_pm25` and `sensor.google_air_purifier_filter`) so Google Home reads PM2.5 and filter life %.
