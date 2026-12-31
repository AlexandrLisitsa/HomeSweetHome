# Ribbed vase

A parametric, seamless single-manifold **Ø200 × 250 mm** decorative vase with 12 stacked ribs, engineered in OpenSCAD + BOSL2 for fast, watertight **Spiral Vase Mode** **PETG** printing on a **Bambu Lab P2S (0.4 mm nozzle, 0.80 mm spiral wall)**.

Model: [`RibbedVase/ribbed_vase.scad`](../RibbedVase/ribbed_vase.scad) (OpenSCAD + BOSL2 `std.scad`). Ready-to-print project: [`RibbedVase/RibbedVase-P2S-PETG.3mf`](../RibbedVase/RibbedVase-P2S-PETG.3mf). Slicer settings: [`RibbedVase/bambu.json`](../RibbedVase/bambu.json). Every dimension comes from the named parameters at the top of the `.scad` file.

## Why it was remodeled (before vs. after)

Scaling a thick-walled desktop organizer (`74 × 74 × 92.5 mm`) by `270.3%` to `200 × 200 × 250 mm` inflates the walls to `19–27 mm`, fills the interior shell with `~607 g` of grid infill and `~104 g` of solid transitions, leaves a visible vertical Z-seam that can weep water, and creates a steep `65.4°` overhang on the bottom millimeters.

Modeling the vase as a **single watertight solid manifold** and slicing in **Spiral Vase Mode** with a **`0.80 mm` continuous wall** (`200%` of the `0.4 mm` nozzle) eliminates the Z-seam and every retraction above the solid floor while cutting filament and print time dramatically.

| Metric | Scaled original (`270.3%`) | Seamless Spiral [`ribbed_vase.scad`](../RibbedVase/ribbed_vase.scad) | Improvement |
|---|---|---|---|
| Outer dimensions | `200.0 × 200.0 × 250.0 mm` | `200.0 × 200.0 × 250.0 mm` | Identical size & 12-rib silhouette |
| Wall architecture | `19–27 mm` hollow shell + `15% Grid` infill | **Single continuous `0.80 mm` spiral wall** (`200%` of `0.4 mm` nozzle) | **0% infill**, zero bridges, zero Z-seam |
| Floor thickness | `5.4 mm` | `1.64 mm` (8 solid layers: `0.24 + 7 × 0.20 mm`) | Leak-free base without excess weight |
| Worst overhang above bed | `65.4°` (`Z = 0..1 mm`), `48.6°` grooves | **`<= 40.2°`** above the `0.4 mm` (`45°`) elephant-foot chamfer (`~79%` layer overlap @ `0.20 × 0.80 mm`) | Clean PETG ribs without supports or brim |
| Retractions above floor | Thousands per print (visible vertical seam) | **`0`** (`Z = 1.84..250.00 mm`, single end-of-print retract on layer 1250 only) | Truly seamless, `0.12 min` (`~7 s`) travel |
| Solid volume / PETG mass | `~759 cm³` / **`964.1 g`** | `152.7 cm³` extruded / **`193.9 g`** (`1.27 g/cm³`, `0.93` flow, sliced in Bambu Studio) | **`-79.9%` filament (`-770.2 g`)** |
| Estimated print time | **`23h 51m`** (`12 mm³/s`) | **`5h 05m`** (`4h 58m 23s` model time @ `65 mm/s`, `<= 10 mm³/s`, sliced in Bambu Studio) | **`-78.7%` time (`-18h 46m`)** |

*(For reference, the earlier double-walled seamed version used `324.3 g` PETG and `7h 07m` with `50.7 m` of travel.)*

## Geometry & dimensions

| Parameter | mm / count | Notes |
|---|---|---|
| Outer rib crest diameter (`outer_d`) | `200.0 mm` | 12 stacked circular-arc ribs |
| Total height (`total_h`) | `250.0 mm` | `ring_pitch = 21.0 mm`, lowest crest at `10.6 mm` |
| Groove depth (`groove_d`) | `3.8 mm` | Smooth `<= 40.1°` slopes; gentle interior wave (`Ø192+ mm` opening fits hand/sponge) |
| Top rim (`Z = 250.0 mm`) | `~Ø195.4 mm` outer | Smooth `30.8°` inward-tapered edge capping Ring 12 |
| Spiral wall (`line_width` / `wall_preview`) | `0.80 mm` | Continuous single perimeter (`200%` of `0.4 mm` nozzle) |
| Floor (`floor_preview`) | `1.64 mm` | 8 solid layers (`0.24 + 7 × 0.20 mm`), `0.40 mm` `45°` elephant-foot chamfer at bed contact |
| Mesh resolution (`$fn`, `seg_per_ring`) | `360` / `28` | `1°` circumferential facets for smooth spiral circles (`enable_arc_fitting = 0`) |

## Printing (Bambu Lab P2S, 0.4 mm nozzle, PETG)

Render the STL, rebuild `RibbedVase/out/RibbedVase-P2S-PETG.3mf` from [`RibbedVase/bambu.json`](../RibbedVase/bambu.json) via [`tools/scad_render.ps1`](../tools/scad_render.ps1) + [`tools/bambu_3mf.py`](../tools/bambu_3mf.py), and inspect the four PNG views in `RibbedVase/out/`:

- Open the ready-to-print Bambu Studio project [`RibbedVase/RibbedVase-P2S-PETG.3mf`](../RibbedVase/RibbedVase-P2S-PETG.3mf) directly in the **Bambu Studio GUI** and click **Slice plate** — all P2S printer, process, and PETG Spiral Vase Mode settings below are already embedded from `bambu.json` (and validated with `bambu-studio.exe --slice 0`: `0` warnings, `425,673` continuous Z-ramping spiral moves, `0` retractions across `L8..L1249`, `3` retractions on floor top `L7`).
- **Slice in the Bambu Studio app, not bare STL CLI:** as noted in [`Prints/README.md`](../README.md), raw CLI slicing without an embedded `.3mf` ignores system P2S printer/filament profiles.

### Verified Spiral Vase Mode PETG settings

| Setting | Value | Why |
|---|---|---|
| Printer / Plate | `Bambu Lab P2S 0.4 nozzle` / `Textured PEI Plate` | Target machine (`256 × 256 × 256 mm`) |
| Process preset | `0.20mm Standard @BBL P2S` | Base machine kinematics |
| Spiral Vase Mode | `Enabled` (`spiral_mode = 1`, `spiral_mode_smooth = 0`) | Continuous `Z`-ramping spiral from `Z = 1.84 mm` to `250.00 mm` with zero Z-seam and zero retractions |
| Layer height | `0.20 mm` (`0.24 mm` initial layer, `1251` layers) | Thick enough for strong fusion + `0.24 mm` layer 1 avoids Textured PEI over-squish |
| Line width (all features) | `0.80 mm` (`200%` of `0.4 mm` nozzle) | Watertight thick spiral wall with `~79%` inter-layer overlap on `40°` ribs |
| Wall generator / loops | `Classic` / `1` loop (`0%` infill, `0` top layers) | Clean uninterrupted spiral path with zero Arachne width splits |
| Floor layers & patterns | `8` layers (`1.64 mm`), `Concentric` bottom, `Monotonic` solid & top (`55 mm/s`), `12%` overlap | Eliminates `Gap infill` bursts on `L7` (only `3` retracts) and keeps floor extrusion calm (`~8.3 mm³/s`) |
| Outer wall speed | `65 mm/s` (`G1 F3900`, uniform across all 1243 spiral layers) | Consistent gloss and watertight `~9.8 mm³/s` flow — safe margin below `10 mm³/s` for hardened-steel `0.4 mm` nozzle |
| Filament profile | `Bambu PETG Basic @BBL P2S 0.4 nozzle` | `10 mm³/s` max volumetric flow (caps printing + `M620.10` purge at `F249`) + `G29.1 Z0.03` (`+0.02 mm` PETG Textured PEI Z-clearance) |
| Nozzle / Bed temperature | `255 °C` (`250 °C` layer 1) / `70 °C` (`75 °C` layer 1) Textured PEI | Prevents hardened-steel `0.4 mm` PETG melt viscosity overload (`HMS_0300_0900_0002_0001`) and ensures watertight fusion |
| Filament / Layer 1 Flow | `0.93` (`0.96` initial layer flow ratio) | Default baseline; plug in your calibrated `Flow ratio` after drying/calibrating any third-party PETG spool |
| Cooling / Overhang fan | `30–55%` part fan from layer 2 (`close_fan_the_first_x_layers = 1`), `70%` overhang (`25%` threshold), `0%` Aux | Keeps `40°` ribs crisp at `255 °C` without weakening spiral layer-to-layer bonding |
| First layer speeds | `30 mm/s` wall / `35 mm/s` bottom infill | Calm, low-torque deposition on the `Ø192 mm` bottom disc |
| Arc fitting / Brim / Support | `OFF` / `No brim` / `OFF` | Smooth `$fn = 360` spiral polyline; `Ø192 mm` flat base grips Textured PEI securely |

> **Chamber ventilation note:** On 4–5 h PETG runs the P2S `heating` recirculation mode can push chamber temperature to `45–46 °C`, causing heat creep and extruder overload. Slightly crack the front door or top glass to keep chamber temperature **below `40 °C`**.

## Tuning parameters

| Goal | Parameter in [`ribbed_vase.scad`](../RibbedVase/ribbed_vase.scad) or `bambu.json` |
|---|---|
| Thicker / heavier single spiral wall | Adjust `line_width` (`0.75–0.85 mm`) in `bambu.json` and `wall_preview` in `ribbed_vase.scad` |
| Thicker floor for heavy bouquets | Increase `bottom_shell_layers` / `bottom_shell_thickness` (`8` / `1.64 mm`) and `floor_preview` |
| Shallower or deeper ribs | Adjust `groove_d` (`3.8`) |
| Scale diameter or height | Adjust `outer_d` (`200.0`) and `total_h` (`250.0`) or `n_rings` (`12`) |

## Render parts

| Part name | What it is |
|---|---|
| `vase` | Print-ready watertight solid manifold for Spiral Vase Mode (`Z = 0` at bottom) |
| `assembly` | Hollowed preview vase with translucent water level ghost for proportion checks |
| `section` | Half cutaway along X–Z showing the preview `0.80 mm` spiral wall and `1.64 mm` floor |

## Post-print leak check

Before placing the finished vase on wood furniture, fill it to the top with water and set it on a dry paper towel for **12–24 hours** to confirm the `1.64 mm` floor-to-spiral transition is 100% dry.
