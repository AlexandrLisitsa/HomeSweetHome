# WaterMeter Monolithic Enclosure, Skeleton & Focus Keys (Bambu Lab P2S, 100% PLA)

Unified 4-plate print project [WaterMeter-Enclosure-P2S.3mf](./WaterMeter-Enclosure-P2S.3mf) for the cold-water meter (`KV-1.5`, measured bezel `Ø64.42 mm`) built around **AI-Thinker ESP32-CAM + TY-OV3660-21MM-V3.0** in **100% PLA** with no PETG or TPU (sealed with neutral silicone).

## Design and Precision Optics for Live Installation

Based on caliper measurements (`44.37 mm` from the bottom of the holder to the ring + `~2 mm` margin) and `44 mm` test shots:
- **Monolithic rigid construction (`camera_box-monolith.stl`):** the housing, reinforced slotless monolithic U-leg (`16 mm` with `3×7 mm` flanges and gussets), and clamp ring (`Ø64.4 mm`) are fused into one single rigid part (no slots, adjustment screws, or play).
- **Exact offset and aim:**
  - Camera offset: **`+6.5 mm` left** toward the left leg (`row_y = 6.5`), **`6.0 mm` up** toward 12 o'clock (`lens_x_cap = -6.0`).
  - Camera axis yaw: **`+2.0°` right** (`yaw_deg = 2.0`), shifting the frame center at the drum plane **`~1.80 mm` right** (centered on the middle digit, with margin for the rightmost 5th whole drum).
  - Depth from meter bezel to outer rear wall along lens axis: `47.2 mm`; rightmost rear edge from the front face of the ring lip: **`46.35 mm`** (strictly within the `44.37 + 2.0 = 46.37 mm` limit).
  - Distance from front lens to meter face: **`27.6 mm`** (`+3.6 mm` farther than the test rig; `1.4 mm` clearance before the glass lets the lens unscrew up to `+1.0 mm` during focusing).
  - The right wall stays at `Y = -15.09 mm` from the bezel center (`~5–7 mm` to the wooden batten); all 4 lid ears (`±X`) and the bottom cable gland (`6 o'clock`) align along the vertical axis.

---

## Project Contents: `WaterMeter-Enclosure-P2S.3mf`

Single filament across all 4 plates: **Generic PLA @BBL P2S** (`0.4 mm`, `0.20 mm Standard`, `Arachne`, `4` perimeters, `25%` Gyroid, `5` top/bottom layers; focus keys — `5` perimeters, `100%` infill).

| Plate | Purpose | Parts | Filament | Usage | Time (with prep) | Supports / Brim |
|---|---|---|---|---|---|---|
| **1** | Test skeleton (`skeleton.scad`) | `skeleton-ring.stl` (`69.4×71.1×52.0 mm`), `skeleton-holder.stl` (`24.3×43.0×14.0 mm`) | Generic PLA | `9.77 g` | `~54 min` | Ring: Tree auto + `5 mm` brim |
| **2** | Production monolithic enclosure (`camera_box.scad`) | `camera_box-monolith.stl` (`80.6×73.5×57.6 mm`), `camera_box-lid.stl` (`73.3×43.2×7.0 mm`) | Generic PLA | `57.57 g` | `~2h 29m` | Monolith: `tree(auto)` (`tree_strong`, `0.2 mm` top/bottom, `on_build_plate_only = 0`) + `5 mm` brim; lid — **no supports** |
| **3** | Thread-lock breakaway & focus keys (`focus_tools.scad`) | `focus_tools-counter_wrench.stl` (`61×17×3.0 mm`), `focus_tools-focus_key.stl` (`58×16×7.0 mm`, `7.15/7.35 mm`) | Generic PLA | `9.53 g` | `~37 min` | **Completely support-free** |
| **4** | Lid only — bottom angled 38° LEDs (`camera_box.scad`) | `camera_box-lid.stl` (`73.3×43.2×7.0 mm`) | Generic PLA | `8.38 g` | `~27 min` (`20 min` model) | **Completely support-free** |

### Support Removal After Printing Plate 2
`tree_strong` tree supports hold the overhanging ring lip and all 4 internal tabs from every side (`warning_message = ""` in Bambu Studio):
- Outer tree trunks break away cleanly from the outside; the thin branch on the front SD shelf lifts off upward with tweezers. **All 6 printed female sockets and the entire under-PCB bay print clean with no supports inside the shafts.**
- A short 1-layer support sliver remains in each of the 4 side slots for the captive `M2` lid-ear nuts — clear them with tweezers or a small flathead screwdriver before inserting the nuts.

---

## OV3660 Thread-Lock Breakaway & Focus Keys (`focus_tools.scad`)

Designed specifically for the `TY-OV3660-21MM-V3.0` module **already glued to the metal microSD shield** — the compound is cracked free by counter-torquing two hand wrenches in mid-air:
1. Seat the **`counter_wrench`** (`8.2` flat for an `~8.0 mm` square, or `8.7` with clearance for glue drops; `1.2 mm` bridge cutout clearing the yellow ribbon) over the glued square block.
2. Seat the double-ended **`focus_key`** sized for the **`Ø7.0 mm`** barrel: side `7.1` (`7.15 mm` with PLA shrinkage, primary snug fit) or `7.3` (`7.35 mm`, slightly looser) with 4 radial teeth (`0.60 × 1.00 mm`) and a `Ø4.6 mm` through-window. Only **2 parts** are printed (`counter_wrench` + `focus_key`).
3. After peeling the red protective film and nicking the lacquer drop on the thread, gently break the compound free by counter-torquing the two wrenches without twisting the PCB/ribbon, then set focus live at `~30–32 mm` to the drums.

---

## Bill of Materials (BOM), Printed Sockets, Pinout, and Sealing

- **Window:** `18 × 20 × 2.0 mm` glass / clear acrylic (`13 × 15 mm` aperture with `2.5 mm` ledge for neutral silicone).
- **Illumination:** `2 × 5 mm` white LEDs with no resistors in the bottom half of the lid (`X = +28 mm, Y = ±10 mm`, tilted `38°` upward toward the digits — specular glare off the flat glass reflects below the OV3660 frame, `14.55 mm` opaque baffle to the window; `Ø5.2 mm` bores, 45°-chamfered flange stop at `6.0 mm` depth, and `Ø6.1 mm` rear silicone pocket).
- **Fasteners and cable gland:** `4 × M2×10..12 mm` screws + `4 × M2` nuts for the lid; `1 ×` zip-tie for the clamp ring (`Ø64.4 mm`); `1 ×` mini zip-tie (`≤ 2.6 × 2.0 mm`) through the self-supporting 45° strain-relief arch; 2-core cable `Ø3–4 mm` through the bottom (`6 o'clock`) drip gland (`Ø6.6 mm` funnel potted with silicone).
- **Internal PCB retention (no wire channels, same `pcb_z = 10.6 mm` height):**
  - **6 printed female sockets matching `skeleton.scad`** (`1.0 × 1.0 mm`, `Z = 1.6..8.1 mm` below the black header, 45° top entry chamfer, `0.5 mm` clearance beneath the `5.3 mm` pin tip) + **2 rear clips** (`X = +28.5 mm`, `0.4 mm` soft clearance) + front SD rest (`X = -8.5..-7.0 mm`). The board locks rigidly inside the monolith with no screws or play.
  - **`≥ 1` free-pin (`3.81 mm`) buffer on either side of every heat-shrunk wire:**
    - **`-Y` row (batten side):** printed socket on **`IO4` (`Pin 7`)**; pins **`0..6`** (`5V, GND, IO12, IO13, IO15, IO14, IO2`) stay completely open (`IO12`, `IO15`, `IO2` act as buffers flanking `5V/GND`, `IO13`, and `IO14`).
    - **`+Y` row (leg side):** 2-pin block on **`3V3, IO16` (`Pins 0, 1`)** + 3-pin block on **`U0R, U0T, GND/R` (`Pins 5, 6, 7`)**; **`IO0` (`Pin 2`)** and **`VCC` (`Pin 4`)** remain completely empty flanking **`LED GND` (`Pin 3`)**.
  - **Open wire routing under the PCB:** the entire center bay between pin rows (`18.26 mm`) and side margins (`4.7 mm`) stay completely open — all 5 bent heat-shrunk Dupont terminals slide onto the board by hand beforehand, and wires tuck straight underneath into the deep floor cavity.
- **ESP32-CAM pinout** (uncut `7.8 mm` pins, `9.0 mm` clearance under PCB):
  - **Right row (`-Y`, batten side):** Pin 0 = `5V`, Pin 1 = `GND` (input cable `−`), Pin 3 = `IO13` (right LED `+`), Pin 5 = `IO14` (left LED `+`).
  - **Left row (`+Y`, leg side):** Pin 3 = `GND` (common cathode `−` for both LEDs).
- **Assembly and sealing sequence:** glue the glass and pot the LED pockets with silicone -> feed 1 cable (`+5V / −GND`) and cinch the mini zip-tie inside the 45° arch -> crimp/seat all 5 bent heat-shrunk Dupont terminals onto the board pins -> verify live on `cam.lan` -> tuck wires beneath the PCB and snap the ESP32-CAM vertically straight into the **6 female sockets + 2 rear clips** -> dress LED slack along the open sides, apply silicone to the `1.4 × 1.6 mm` groove, tighten `4 × M2`, and pot the gland funnel.

## Digital Blueprints and 3D Renders (No Photographs)

### Vector Blueprints (SVG)
- [enclosure-blueprint.svg](./drawings/enclosure-blueprint.svg) — optical cross-section, lid layout, clearances, depths, and `camera_box.scad` parameter table
- [wiring-pinout.svg](./drawings/wiring-pinout.svg) — ESP32-CAM pinout, 6 printed female sockets, heat-shrink buffers, and assembly order
- [focus-tools-blueprint.svg](./drawings/focus-tools-blueprint.svg) — dimensioned drawing of `counter_wrench` and 4-tooth `focus_key` for the `Ø7.0 mm` lens

![Monolithic enclosure blueprint](./drawings/enclosure-blueprint.svg)
![Wiring and pinout diagram](./drawings/wiring-pinout.svg)
![Focus keys blueprint](./drawings/focus-tools-blueprint.svg)

### Digital CAD Views (OpenSCAD)
| Enclosure Assembly | Monolith (`camera_box-monolith`) | 38° Lid (`camera_box-lid`) |
|---|---|---|
| ![Assembly ISO](./drawings/camera_box-assembly-iso.png) | ![Monolith ISO](./drawings/camera_box-monolith-iso.png) | ![Lid ISO](./drawings/camera_box-lid-iso.png) |
| ![Assembly Side](./drawings/camera_box-assembly-side.png) | ![Monolith Front](./drawings/camera_box-monolith-front.png) | ![Lid Top](./drawings/camera_box-lid-top.png) |
| ![Assembly Top](./drawings/camera_box-assembly-top.png) | ![Monolith Side](./drawings/camera_box-monolith-side.png) | ![Lid Side](./drawings/camera_box-lid-side.png) |

| Focus Keys (`focus_tools.scad`) | Test Skeleton (`skeleton.scad`) |
|---|---|
| ![Focus Tools ISO](./drawings/focus_tools-assembly-iso.png) | ![Skeleton ISO](./drawings/skeleton-assembly-iso.png) |
| ![Counter Wrench Top](./drawings/focus_tools-counter_wrench-top.png) | ![Skeleton Ring ISO](./drawings/skeleton-ring-iso.png) |
| ![Focus Key Top](./drawings/focus_tools-focus_key-top.png) | ![Skeleton Holder ISO](./drawings/skeleton-holder-iso.png) |

---

## Rebuilding STL / `.3mf`

```powershell
foreach ($p in @("lid", "monolith")) {
  .\Prints\tools\scad_render.ps1 WaterMeter\enclosure\camera_box.scad -Part $p
}
foreach ($p in @("counter_wrench", "focus_key")) {
  .\Prints\tools\scad_render.ps1 WaterMeter\enclosure\focus_tools.scad -Part $p
}
Copy-Item -Force WaterMeter\enclosure\out\WaterMeter-Enclosure-P2S.3mf WaterMeter\enclosure\WaterMeter-Enclosure-P2S.3mf
```
