# Living room ceiling light and wall button

The living room ceiling lamp and its wireless wall rocker live in
[`config/packages/living_room_light.yaml`](../config/packages/living_room_light.yaml).

## Hardware

- **Ceiling controller:** `light.living_room_ceiling_light` — Moes ZLD-RCW /
  Tuya `TS0505B_1` (`0xd44867fffeb0a364`), paired with Zigbee2MQTT as
  **Living room ceiling light** in area `living_room`. Physically, only the
  warm-white (`WW`) and cool-white (`CW`) CCT channels are wired to COB strips;
  the `R`/`G`/`B` outputs are unconnected, so sending `rgb_color` / `xy_color`
  turns the ceiling dark.
- **Wall button:** Aqara D1 wireless double rocker (`WXKG07LM`,
  `lumi.remote.b286acn02`), IEEE `0x00158d00078e0d89`, paired with Zigbee2MQTT
  as **Living room light button** in area `living_room`
  (`sensor.living_room_light_button_battery`,
  `sensor.living_room_light_button_voltage`), mounted on a flush box with the
  3D-printed holder in
  [`Prints/docs/aqara-rocker-holder.md`](../../Prints/docs/aqara-rocker-holder.md).

## Wall button (Night toggle + 10 s lockout)

The button is mounted in a room occupied by a person with dementia, so any
rocker press has a single predictable effect and ignores rapid repeated
mashing:

- **Triggers on any press:** `single_left`, `single_right`, `single_both`,
  `double_left`, `double_right`, `double_both`, `hold_left`, `hold_right`, or
  `hold_both` on MQTT topic `zigbee2mqtt/Living room light button` (battery/voltage
  heartbeats and `release_*` payloads are ignored).
- **Action:**
  - If `light.living_room_ceiling_light` is `off` → runs
    `script.living_room_light_apply_preset` with `preset: Night`
    (**`1%` · `2700 K`**).
  - If `light.living_room_ceiling_light` is `on` → turns
    `light.living_room_ceiling_light` off.
- **10-second debouncing:** every accepted press starts
  `timer.living_room_light_button_cooldown` (`duration: 00:00:10`,
  non-restoring across HA restarts) and ends with a `1 s` `mode: single` delay.
  Any further presses during those `10 s` are ignored without extending the
  timer. If the lamp is `unavailable` or `unknown`, presses do nothing so the
  cooldown is not wasted.

## Presets & 60% thermal cap

`script.living_room_light_apply_preset` applies five CCT presets:

| Preset | Brightness | Colour temperature | 100% Boost (`input_boolean.living_room_light_boost`) |
| --- | --- | --- | --- |
| `Night` | `1%` | `2700 K` | `off` |
| `Relax` | `30%` | `2700 K` | `off` |
| `Normal` | `60%` | `3200 K` | `off` |
| `Work` | `60%` | `5000 K` | `off` |
| `Max` | `100%` | `4000 K` | `on` (auto-enabled first) |

- **Thermal ceiling (`60%`):** keeps the LED strip at or below `~42 °C`.
  Whenever `input_boolean.living_room_light_boost` is `off`,
  `living_room_light_brightness_cap` clamps any brightness above `155/255` (`> 60%`)
  back to `60%`; turning Boost `off` while bright clamps immediately to `60%`;
  turning the lamp `off` (`on -> off`, ignored on `unavailable` blips) resets
  Boost back to `off`.
- **CCT-only guard:** `living_room_light_cct_only_guard` watches `color_mode`
  and immediately switches the lamp back to `color_temp_kelvin: 3200` if any
  external integration puts the controller into `xy` mode.

## Floor plan & console card

On the Home dashboard (`custom:floorplan-card` v1.29.0):
- Dual additive overlays ([`living_ceiling.png`](../config/www/floorplan/living_ceiling.png)
  and [`living_ceiling_cool.png`](../config/www/floorplan/living_ceiling_cool.png))
  cross-fade by `color_temp_kelvin` and `brightness`, and the inline slider cap
  tracks `input_boolean.living_room_light_boost` (`60%` vs `100%`).
- **Tap icon:** toggles on/off. **Hold (500 ms) or tap mobile row name:**
  opens [`living-light-console-card.js`](../config/www/living-light-console-card.js)
  (`v1.0.0`) with the 5 presets, Paint-style 2D Kelvin × Brightness palette pad,
  quick warmth swatches (`2700 / 3500 / 4500 / 6000 K`), fine sliders, and Boost
  toggle.

## Renaming & re-pairing the button

`living_room_light_button` subscribes to `zigbee2mqtt/Living room light button`,
which uses Zigbee2MQTT's friendly name. Renaming the switch in **Zigbee2MQTT**
requires updating that `topic:` in `living_room_light.yaml`; renaming only the
device name in **Home Assistant** leaves MQTT intact. To re-pair, enable
*Permit join* in Zigbee2MQTT, hold the left rocker for ~5 s until its LED blinks,
keep tapping a rocker until the interview finishes, and ensure its Zigbee2MQTT
friendly name is `Living room light button`.
