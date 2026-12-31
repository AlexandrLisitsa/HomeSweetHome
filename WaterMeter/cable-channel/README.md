# WaterMeter — Low-Profile 45° Corner Cable Channel (500 mm, Bambu Lab P2S, PETG)

Unified 3-plate print project [WaterMeter-CableChannel-P2S.3mf](./WaterMeter-CableChannel-P2S.3mf) for routing the water-meter camera power cable (`Ø6.5 mm` at the thickest splice/heat-shrink point) straight along a 90° wall-to-floor tile seam.

## Geometry and Fit

- **Cross-section (`cable_channel.scad`):**
  - Wall and floor legs (`leg`): **`14.5 × 14.5 mm`**
  - Projection from the 90° corner along the bisector: **`10.68 mm`**
  - Visible 45° front face: **`19.66 mm`**
  - Flat tile-bonding pads: **`9.55 mm`** per side (easily fits `6–8 mm` double-sided tape or a bead of neutral silicone)
  - Edge micro-step (`toe_h`): **`0.6 mm`** (Layer 1 stands `0.42 mm` off the tile planes so elephant's foot never pushes the profile away from the tile)
- **Cable channel:** **`Ø7.0 mm`** (`6.5 mm` splice + `0.5 mm` clearance), with the center shifted **`0.4 mm`** away from the corner (`corner_shift`) to leave rear clearance for a grout/silicone bead along the tile seam (`~2.85 mm` even at the splice and `~5–6 mm` along normal thin wire).
- **Print orientation (support-free):** the channel lies **45° visible face down on Textured PEI**, along the `45°` bed diagonal. The visible face comes out evenly matte with no layer stair-stepping, and the `monotonic` first-layer lines run straight along the length of the channel. Both rear walls grow at 45° (`0` overhangs, `0` supports).

---

## Seamless Hidden Double-Butterfly Lock (2 Tapered Keys)

The `500 mm` span consists of two **`250 mm`** segments — only **one** joint over the entire length. Inside each joint, **two hidden tapered butterfly keys** (one in the floor wing, one in the wall wing) lock all 6 degrees of freedom:

- **Zero-gap seam pull:** the butterfly waist flares at **`~16.4°`** (`8.22°` per side, `4.5 mm` wedge zone), so seating the key mechanically pulls the segment ends tight together with no step on the visible 45° face.
- **Self-centering wedge (`draft_deg = 12°`):** pocket walls are drafted at 12° (completely support-free printing, plus a `0.2 mm` entry chamfer at the mouth).
- **Flush below the tile plane:** the wide rear face of the key sits recessed **`0.30 mm`** below the tile plane (`key_t = 1.45 mm` in a `2.0 mm` deep pocket, `0.25 mm` bottom clearance — the key seats on the wedge rather than bottoming out). Axial clearance is `0.40 mm` at each far end (`29.2 mm` key in a `30.0 mm` pocket).
- **Wall strength margins:** `≥ 1.29 mm` to the visible 45° face, `≥ 1.32 mm` to the `Ø7.0 mm` bore, `2.09 mm` to the U-slot, and `2.80 mm` to the outer leg edge.
- **Dot-coded fit markings** (recessed dimples on the wide head of the key):
  - **`1` dot — `key_tight`** (`slop = 0.06 mm`) — tightest fit;
  - **`2` dots — `key_std`** (`slop = 0.10 mm`) — baseline fit;
  - **`3` dots — `key_loose`** (`slop = 0.14 mm`) — slightly looser for thicker filament/over-extrusion.

---

## Project Contents: `WaterMeter-CableChannel-P2S.3mf`

Filament: **Generic PETG @BBL P2S** (`0.4 mm`, `255 °C`, Textured PEI bed `75 °C`, max volumetric flow `12 mm³/s`, `flow 0.95`, `0.20 mm Standard`, `Arachne`, `3` perimeters (`0.42 / 0.45 / 0.45 mm`), `15%` `zig-zag` (Rectilinear, `0.5 mm`), `concentric` internal solid infill (`0.48 mm`) along the rail length, `3` top/bottom layers (`0.6 mm`), `precise_z_height = 0` (`35` even layers with no fractional Z-steps), outer wall `120 mm/s` (`5000 mm/s²`) / inner wall `200 mm/s`, hidden internal bridge `120 mm/s` at `45°`, `reduce_crossing_wall = 1`, `0` supports; keys — `5` perimeters, `100%` infill, outer wall `60 mm/s`; `250 mm` segments add an outer `4 mm` brim with `0.18 mm` gap for clean PETG release). The visible 45° face rests on the build plate and prints at the same `0.20 mm` / `50 mm/s` first layer with no loss in surface quality. All 3 plates were validated by slicing in **Bambu Studio CLI (`--slice 0`)**: **`warning_message = ""`**, `0` overridden defaults lost (all `44` keys verified), `type = PETG`, `outside = false`, `support_used = false`, `overhangs = 0`.

| Plate | Purpose | Parts | Height | Filament | Time (model / total) | Brim / Supports |
|---|---|---|---|---|---|---|
| **1** | Fit and cable test | `2 × test_seg` (`40 mm`) + `6` keys (`2×tight`, `2×std`, `2×loose`) | `7.18 mm` | `5.60 g` | `15m 11s` / `22m 13s` | No brim, no supports |
| **2** | Production **500 mm** span | `2 × seg_250` (`250 mm`) + `6` keys (`2×tight`, `2×std`, `2×loose`) | `7.18 mm` | `30.88 g` | `51m 25s` / `58m 27s` | `4 mm` brim on segments, no supports |
| **3** | Optional **+250 mm** extension | `1 × seg_250` (`250 mm`) + `4` keys (`2×std`, `2×loose`) | `7.18 mm` | `15.56 g` | `26m 41s` / `33m 43s` | `4 mm` brim on segment, no supports |

---

## Assembly and Tile Mounting

1. Print **Plate 1** (`~22 min`), verify that the `Ø6.5 mm` splice clears the U-slot freely, and pick the tightest pair of keys (`1` → `2` → `3` dots) that seats firmly onto the wedge **without protruding** above the rear tile plane (check with a flat straightedge across the leg).
2. Print **Plate 2** (`2 × 250 mm`, plus **Plate 3** if needed). **Let the Textured PEI plate cool completely before removing** the long `250 mm` segments so they do not warp while warm (PETG is ideal for the bathroom — waterproof and tougher than PLA). Trim the `4 mm` brim with a utility knife.
3. **Pre-join the segments on a flat table** with the visible 45° face down — the ends should meet flush with no step. Press the two chosen keys into the floor and wall pockets (optionally add a tiny drop of cyanoacrylate inside the pocket without letting glue squeeze out).
4. Degrease the tile, lay the cable into the corner (or directly inside the channel), and bond the profile with **neutral sanitary silicone** (recommended for bathrooms) or **`6–8 mm` double-sided tape** along both `9.55 mm` flat pads.

---

## Digital Blueprints and 3D Renders (No Photographs)

### Vector Blueprint (SVG)
- [cable-channel-blueprint.svg](./drawings/cable-channel-blueprint.svg) — 45° profile cross-section at the tile seam, double-butterfly lock, and Bambu Studio plate table

![Cable channel blueprint](./drawings/cable-channel-blueprint.svg)

### Digital CAD Views (OpenSCAD)
| Assembly (500 mm) | Lock Section | `250 mm` Segment | Butterfly Key (`key_std`) |
|---|---|---|---|
| ![Assembly ISO](./drawings/cable_channel-assembly-iso.png) | ![Section ISO](./drawings/cable_channel-assembly_section-iso.png) | ![Seg 250 ISO](./drawings/cable_channel-seg_250-iso.png) | ![Key ISO](./drawings/cable_channel-key_std-iso.png) |
| ![Assembly Front](./drawings/cable_channel-assembly-front.png) | ![Section Front](./drawings/cable_channel-assembly_section-front.png) | ![Test Seg ISO](./drawings/cable_channel-test_seg-iso.png) | ![Key Top](./drawings/cable_channel-key_std-top.png) |

---

## Rebuilding STL / `.3mf` and Tuning Parameters

Key variables at the top of [cable_channel.scad](./cable_channel.scad): `cable_max_d` (`6.5`), `cable_clr` (`0.5`), `corner_shift` (`0.4`), `leg` (`14.5`), `seg_len` (`250.0`), `slop_tight` / `slop_std` / `slop_loose`.

```powershell
foreach ($p in @("test_seg", "seg_250", "key_tight", "key_std", "key_loose", "assembly", "assembly_section")) {
  .\Prints\tools\scad_render.ps1 WaterMeter\cable-channel\cable_channel.scad -Part $p
}
Copy-Item -Force WaterMeter\cable-channel\out\WaterMeter-CableChannel-P2S.3mf WaterMeter\cable-channel\WaterMeter-CableChannel-P2S.3mf
```
