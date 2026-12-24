# Wall switch: classic rockers, for a family member with dementia

The ceiling lamp's Zigbee controller (`light.living_room_ceiling_light`) must stay continuously powered, so the old mechanical wall switch goes: its two wires are permanently joined in a WAGO 221-412 inside the flush box, and an **Aqara D1 Zigbee wireless double rocker (`WXKG07LM`)** takes its place on the wall using a **snap-fit 3D-printed white PETG holder** ([`Prints/docs/aqara-rocker-holder.md`](../../Prints/docs/aqara-rocker-holder.md)) clipped onto the metal frame of a Schneider Asfora blank cover — zero double-sided tape and zero extra screws.

![Assembly: two-piece white PETG bezel + base clamping Aqara D1 WXKG07LM onto the Schneider frame flush to the wall](../../Prints/docs/images/aqara-holder-assembly.png)

![Cross-section: base monolithic hook catching the 4.85 mm Schneider folded flange while bezel compresses the Aqara body](../../Prints/docs/images/aqara-holder-section-schneider.png)

## Installed hardware

| Part | Installed pick | Model / Print files | Notes |
|---|---|---|---|
| Switch | **Aqara Wireless Remote Switch D1, two rockers** (`WXKG07LM` / `lumi.remote.b286acn02`), `85.9 × 85.9 mm` tapered wedge (`7.11 → 11.46 mm`), CR2032, Zigbee 3.0 | Z2M [WXKG07LM](https://www.zigbee2mqtt.io/devices/WXKG07LM.html) | IEEE `0x00158d00078e0d89`, Z2M & HA friendly name **Living room light button** (`living_room`) |
| Wall holder (3D-printed) | Two-piece white PETG housing (**`base` + `bezel`**) latching directly onto the Schneider metal frame's `4.85 mm` folded flanges | [`aqara_rocker_holder.scad`](../../Prints/AqaraRockerHolder/aqara_rocker_holder.scad) · [`AqaraRockerHolder-P2S-PETG.3mf`](../../Prints/AqaraRockerHolder/AqaraRockerHolder-P2S-PETG.3mf) | Full sizing, P2S print settings & fit notes in [`Prints/docs/aqara-rocker-holder.md`](../../Prints/docs/aqara-rocker-holder.md) |
| Box adapter | **Schneider Asfora blank `EPH5600121`** (`71.11 × 70.94 mm` galvanized steel mounting frame with spreading claws kept; factory plastic plate discarded) | — | Soviet-era boxes have **no screw lugs**, so spreading claws anchor the steel frame firmly in plaster while `base` clips onto its inner `+` aperture |
| Box splice | **1× WAGO 221-412** + spare CR2032 | — | Permanently bridges live `L` and switched live `L'` at the back of the `60 mm` box |

*Note: the earlier draft planned an Aqara E1 (`WXKG17LM`) bonded with 3M VHB foam tape onto an intact Asfora blank ([concept front SVG](images/wall-switch-front.svg), [concept section SVG](images/wall-switch-section.svg)); the finished installation replaced both with the Aqara D1 (`WXKG07LM`) and the tape-free printed PETG holder above.*

## Mounting

1. **Power off** at the breaker. Remove the old mechanical switch.
2. Join the two wires (`L` and switched `L'`) permanently in a **WAGO 221-412** and push it to the back of the `60 mm` box.
3. Disassemble the **Schneider Asfora blank**, keep only the galvanized steel frame + claws, insert it into the box, and tighten its claw screws evenly.
4. Snap **`base`** onto the Schneider frame's `45.46 mm` folded-flange aperture, seat the **Aqara D1 `WXKG07LM`** face-down into **`bezel`**, and snap `bezel` onto `base` flush to the wall (if an early print fits loosely, reprint `base`/`bezel` with tightened latch tolerances per [`Prints/docs/aqara-rocker-holder.md`](../../Prints/docs/aqara-rocker-holder.md#installed-fit-note-follow-up-reprint)).
5. Power back on (the ceiling controller stays continuously energized) and verify **Living room light button** events in Zigbee2MQTT (`zigbee2mqtt/Living room light button`).

## Home Assistant automation (`Night` toggle + `10 s` debounce)

Implemented in [`HomeAssistant/config/packages/living_room_light.yaml`](../../HomeAssistant/config/packages/living_room_light.yaml) and documented in full in [`HomeAssistant/docs/living-room-light.md`](../../HomeAssistant/docs/living-room-light.md):

- **Any rocker action triggers the same predictable toggle:** `single_left`, `single_right`, `single_both`, `double_left`, `double_right`, `double_both`, `hold_left`, `hold_right`, or `hold_both` (ignoring battery heartbeats and `release_*` payloads).
- **Gentle Night light on wake-up:**
  - If `light.living_room_ceiling_light` is `off` → applies `script.living_room_light_apply_preset` with `preset: Night` (**`1 %` brightness · `2700 K`** warm white), avoiding blinding glare at night while keeping LED temperature minimal. Higher daytime/work brightness levels and `100 %` Boost are controlled from the Home Assistant Floor Plan / console card.
  - If `light.living_room_ceiling_light` is `on` → turns the lamp `off`.
- **10-second non-extending lockout (`timer.living_room_light_button_cooldown`):**
  - Because the switch sits in a room used by a family member with dementia who may repeatedly mash or hold the rockers, every accepted toggle starts a **`10 s` cooldown timer** (non-restoring across HA restarts) plus a `1 s` `mode: single` delay.
  - Any repeated press within those `10 s` is silently ignored **without** extending the cooldown, and presses while the ceiling light is `unavailable`/`unknown` do nothing so the cooldown is never wasted.

## Practical notes for caregivers

- **One action only:** both rockers and single/double/hold gestures perform the exact same toggle, so there is no wrong button to press.
- **After a power cut:** Moes ZLD-RCW stays off if it was off (`do_not_disturb` / `power_on_behavior`), preventing unexpected full-brightness wake-ups when grid power returns.
- **Battery & fallback:** monitor `sensor.living_room_light_button_battery` and swap the CR2032 annually (pry gently at the bottom `-Y` notch of `bezel`). Keep Home Assistant / Zigbee2MQTT on a UPS, with the HA Floor Plan card as the caregiver's full-featured control interface.
