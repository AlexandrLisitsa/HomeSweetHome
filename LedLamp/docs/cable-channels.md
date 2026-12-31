# Translucent PETG cable channels (`cable_channel/cable_channel.scad`)

Two ultra-low-profile transparent PETG cable organizers hold the `3× 1.5 mm²` insulated LED bus wires (`+24 V`, `WW −`, `CW −`, `Ø 2.70 mm` OD each) cleanly without casting shadows inside the pan or obstructing the `18 mm` steel lamp skirt:

1. **Pan 3-wire snap channel (`channel_240` + `fit_test`):** runs flat inside a `≤ 9.15 mm` gap between `2.0 mm` tall COB strips (`8.96 × 4.52 mm` outer envelope, `240 mm` production length + `24 mm` single-clip test coupon), bonded flat with liquid nails.
2. **Flexible 3-channel side-wall strip (`flex_side_200`):** hugs the curved `18 mm` steel outer lamp skirt (`15.18 × 6.08 mm` envelope, `200 mm` length; print two strips per lamp).

Model: [`cable_channel/cable_channel.scad`](../cable_channel/cable_channel.scad). Project file: [`cable_channel/LedLamp-CableChannel-P2S-ClearPETG.3mf`](../cable_channel/LedLamp-CableChannel-P2S-ClearPETG.3mf). Slicer settings: [`cable_channel/bambu.json`](../cable_channel/bambu.json).

---

## 1. Pan 3-wire bus channel (`channel_240` & `fit_test`)

![Assembly: 240 mm 3-wire snap channel seated inside the 9.15 mm gap between 2 mm COB strips](images/cable-channel-assembly.png)

![Cross-section: three 2.70 mm wires locked under the full-width G-hook and 0.48 mm retaining curb](images/cable-channel-section.png)

- **Envelope & mounting:** `8.96 mm` wide (`56 × 0.16 mm` layers, `0.19 mm` under the `9.15 mm` inter-strip gap) by `4.52 mm` tall, with a continuous `0.84 mm` flat bottom for liquid nails adhesive.
- **Print orientation:** laid flat on its continuous `0.64 mm` left spine (`4 × 0.16 mm` horizontal layers on the bed, `4.5 × 240.0 × 9.0 mm` STL bounds) so the `0.84 mm` flex arm prints as continuous XY perimeters with zero supports and no overhangs above `45°`.
- **Full-width G-hook retention:** `10` segmented `10.0 mm` clips along `240 mm` (`~25 mm` nominal pitch, flush at both ends) reach all the way across the channel flush with `8.96 mm`, trapping the third wire positively above a continuous `0.48 mm` right retaining curb with a `45°` entry bevel.
- **Single-clip prototype (`fit_test`):** `24.0 mm` coupon with `1` centered G-clip to verify wire snap force in clear PETG before printing the full `240 mm` strip.
- **Tunable snap presets (`snap_preset`):** `soft` (`0.80 mm` drop → `1.56 mm` vertical throat), `medium` (default, `0.94 mm` drop → `1.42 mm` throat), and `firm` (`1.04 mm` drop → `1.32 mm` throat).

![Plate 1 printable prototype: 24 mm single-clip fit_test coupon resting on its left spine](images/cable-channel-fit-test.png)

---

## 2. Flexible 3-channel side-wall strip (`flex_side_200`)

![Assembly: 200 mm flexible 3-channel strip with 11 snap-in vertebra blocks along the 18 mm steel skirt](images/cable-flex-assembly.png)

![Cross-section: three independent 2.82 mm wire slots with raised center seats, side relief slots, and 45-deg inward barbs](images/cable-flex-section.png)

- **Curved-skirt flexibility:** `11` short `6.0 mm` clip vertebrae at `~20 mm` pitch sit on a continuous `0.64 mm` (`4 × 0.16 mm` layers) flat ribbon spine (`15.18 × 200.0 × 6.08 mm`), leaving `13.4 mm` open flex gaps so the strip bends smoothly around the curved `18.0 mm` steel lamp skirt.
- **Individual wire locks:** each of the three `2.82 mm` slots (`wire_d + 0.12 mm`, spaced on `5.38 mm` centers with `0.96 mm` flex gaps between channels) seats its `2.70 mm` wire on a `1.50 mm` pedestal (`z = 2.72 mm`, `0.66 mm` relief slots beside the seat) between twin `0.80 mm` spring legs with `45°` `0.52 mm` inward barbs (`1.78 mm` throat, `0.92 mm` retention interference) and `36.9°` entry funnels (`2.98 mm` mouth).
- **Quantity needed:** two `200 mm` strips per lamp (Plate 3 holds `1× flex_side_200`; duplicate on Plate 3 or print Plate 3 twice).

---

## 3. Printing (`LedLamp-CableChannel-P2S-ClearPETG.3mf` — 3 plates on Bambu Lab P2S)

Configured in [`cable_channel/bambu.json`](../cable_channel/bambu.json) for **Bambu Lab P2S (`0.4 mm` nozzle)** on a **Textured PEI Plate** using **Bambu PETG Translucent** (`#E8F4FA`, `0.16 mm` layer height, `3` Arachne walls, `100% alignedrectilinear` infill & solid patterns for light transmission, `255 °C / 250 °C` nozzle, `70 °C / 75 °C` bed, `10 mm³/s` max volumetric flow, cooling fan `10–25%`, zero supports, no brim, aligned seams):

| Plate | Part (`-Part`) | Envelope on bed, mm | Time (model / total est.) | Clear PETG | Purpose |
|---|---|---|---|---|---|
| 1 | `fit_test` | `4.5 × 24.0 × 9.0` | `7m 13s` / `~14 min` | `0.40 g` | **Print first:** `24 mm` 1-clip snap-force test coupon |
| 2 | `channel_240` | `4.5 × 240.0 × 9.0` | `17m 46s` / `~25 min` | `4.02 g` | Full `240 mm` pan channel (`10` flush-end G-hooks) |
| 3 | `flex_side_200` | `15.2 × 200.0 × 6.1` | `28m 33s` / `~36 min` | `5.46 g` | `200 mm` flexible 3-channel side strip (`×1`; print 2 total) |

### Rendering STLs & Bambu Studio 3MF

```powershell
# Rebuilds STLs, PNG views and unified 3-plate LedLamp-CableChannel-P2S-ClearPETG.3mf:
.\Prints\tools\scad_render.ps1 LedLamp\cable_channel\cable_channel.scad -Part fit_test
.\Prints\tools\scad_render.ps1 LedLamp\cable_channel\cable_channel.scad -Part channel_240
.\Prints\tools\scad_render.ps1 LedLamp\cable_channel\cable_channel.scad -Part flex_side_200
.\Prints\tools\scad_render.ps1 LedLamp\cable_channel\cable_channel.scad -Part assembly
.\Prints\tools\scad_render.ps1 LedLamp\cable_channel\cable_channel.scad -Part section
.\Prints\tools\scad_render.ps1 LedLamp\cable_channel\cable_channel.scad -Part flex_assembly
.\Prints\tools\scad_render.ps1 LedLamp\cable_channel\cable_channel.scad -Part flex_section
```

Copy `LedLamp\cable_channel\out\LedLamp-CableChannel-P2S-ClearPETG.3mf` back to `LedLamp\cable_channel\LedLamp-CableChannel-P2S-ClearPETG.3mf` and validate with `bambu-studio.exe --slice 0` when updating parameters.
