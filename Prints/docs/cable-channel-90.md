# 3-Lane Interlocking Cable Channel with Lid & 90° Right Turn (`CableChannel90`)

A modular, ultra-low-profile **white PETG** surface cable trunking system sized for the same **`3 × 1.5 mm²` insulated wires** (`Ø 2.70 mm` OD each) used in [`LedLamp`](../../LedLamp/docs/cable-channels.md), upgraded with:

- **Three separated wire lanes** (`3.00 mm` wide each) with `0.84 mm` internal dividers and subtle `0.16 mm` overhead-hold nubs (`2.68 mm` throat) so wires stay seated while working on a ceiling before snapping the cover shut.
- **Full snap-on wrap-over lid** printed flat-top-down on the Textured PEI bed (`0.96 mm` cap, `0.84 mm` spring skirts, `0.24 mm` snap engagement into recessed base grooves, zero overhangs `> 45°`).
- **Interlocking flat dovetail base joints** (`1.44 mm` full-floor height, `14.3°` wedge flare, `0.15 mm` XY clearance) that lock adjacent segments flush in X and Y with continuous outer walls.
- **Rounded in-plane 90° right turn (ceiling-handed):** `R = 30.0 mm` centerline radius (`> 8.6 × OD` even on the innermost wire), `10.0 mm` straight tangent stubs (`40.0 mm` reach per leg), and `mount_surface = "ceiling"` (default) so looking **UP** at the ceiling from below — Leg 1 running forward to the wall — turns **RIGHT** with matching male/female dovetail polarity. Set `mount_surface = "wall"` for a wall-mounted run viewed straight on. Radial flex-relief slits on the curved lid skirts let it snap closed smoothly with zero hoop stiffness.
- **Flat adhesive mounting bottom** (`Z = 0`, no screw holes) for liquid nails or double-sided tape.

Model: [`../CableChannel90/cable_channel_90.scad`](../CableChannel90/cable_channel_90.scad). Project file: [`../CableChannel90/CableChannel90-P2S-PETG.3mf`](../CableChannel90/CableChannel90-P2S-PETG.3mf). Slicer config: [`../CableChannel90/bambu.json`](../CableChannel90/bambu.json).

![Assembly preview: L-shaped run turning right 90 degrees with 3 wires and snap-on lids](images/cable-channel-90-assembly.png)

---

## 1. Dimensions & run layout (`1300 × 400 mm` centerline)

![Cross-section: three 2.70 mm wires inside separate lanes under the flush wrap-over snap lid](images/cable-channel-90-section.png)

- **Closed outer envelope:** **`15.44 × 6.08 mm`** (`38 × 0.16 mm` layers — matches `LedLamp`'s `flex_side_200` height).
- **Base width:** `13.48 mm` (`10.68 mm` inner span + `2 × 1.40 mm` side walls; `0.92 mm` solid behind the `0.48 mm` snap groove).
- **Internal floor:** `1.44 mm` thick (`9 × 0.16 mm` layers) — rigid flat bonding surface and full-thickness dovetail interlock.
- **Leg 1 (to wall, `+Y`):** `6 × 210 mm` (`seg_210` + `lid_210`) + `40 mm` corner = **`1300 mm`** centerline (`~1308 mm` to outer back edge).
- **Corner (right turn, `+Y → +X`):** `R = 30.0 mm` arc + `2 × 10.0 mm` straight tangent stubs (`40.0 mm` reach per leg). Female socket at entry (`-Y`), male dovetail at exit (`+X`).
- **Leg 2 (from wall, `+X`):** `40 mm` corner + `2 × 180 mm` (`seg_180` + `lid_180`) = **`400 mm`** centerline (`~408 mm` from outer back edge; `+9.5 mm` if using the flush `end_collar` over the final male tab).

![Exploded dovetail interlock between adjacent straight base segments](images/cable-channel-90-joint.png)

![Rounded 90-degree right turn with lifted lid showing flex-relief skirt slits](images/cable-channel-90-corner.png)

### Key tunable parameters (`cable_channel_90.scad`)

- `wire_d` (`2.70 mm`), `lane_w` (`3.00 mm`), `wire_hold_nub` (`0.16 mm` — set to `0` for completely open lanes).
- `snap_preset`: `"soft"` (`0.18 mm`), `"medium"` (default, `0.24 mm`, `~3.0%` PETG skirt strain), `"firm"` (`0.30 mm`).
- `joint_clr_xy` (`0.15 mm`), `joint_clr_tip` (`0.20 mm`): adjust if the dovetail press-fit feels too tight or loose on your filament.
- `mount_surface`: `"ceiling"` (default — right turn when mounted face-down on a ceiling, viewed from below) or `"wall"` (right turn when mounted facing you on a wall).
- `corner_r` (`30.0 mm`), `corner_stub` (`10.0 mm`).

---

## 2. Printing (`CableChannel90-P2S-PETG.3mf` — 4 plates on Bambu Lab P2S)

Configured in [`../CableChannel90/bambu.json`](../CableChannel90/bambu.json) for **Bambu Lab P2S (`0.4 mm` nozzle)** on a **Textured PEI Plate** using **Bambu PETG Basic** (`#FFFFFF` white, **`0.24 mm`** layer height — exact divisor of `0.48 / 0.96 / 1.44 mm`, `3` Arachne walls, `3` top/bottom shells, `100% alignedrectilinear` infill directed along the strips at **`90°`**, `180 / 230 / 250 mm/s` speeds, `255 °C / 250 °C` nozzle, `75 °C` bed, `16 mm³/s` max volumetric flow, `30–60%` cooling fan / `90%` overhang fan, zero supports, no brim, aligned seams).

All 4 plates were validated with `bambu-studio.exe --slice 0` (exit code `0`, zero warnings):

| Plate | Contents | White PETG | Time (model / total est.) | Purpose |
|---|---|---|---|---|
| 1 | `test_base_m` + `test_base_f` + `test_lid` (`30 mm`) | `3.07 g` | `5m 38s` / `~13 min` | **Print first:** test wire fit, dovetail press-fit & lid snap |
| 2 | `6× seg_210` + `6× lid_210` | `81.92 g` | `1h 35m` / `~1h 42m` | **Leg 1:** full `1260 mm` straight run (bases + lids) |
| 3 | `2× seg_180` + `2× lid_180` + `corner_90_base` + `corner_90_lid` + `end_collar` | `27.90 g` | `35m 24s` / `~43 min` | **Corner + Leg 2:** right 90° turn (ceiling) + `360 mm` run + end collar |
| 4 | `seg_210` + `lid_210` + `seg_100` + `lid_100` + `seg_50` + `lid_50` + `end_collar` | `23.55 g` | `29m 14s` / `~37 min` | Optional spares & `±50 / ±100 / +210 mm` length adjusters |

**Production total (Plates 2 + 3):** `109.82 g` white PETG, `~2h 25m` print time (down from `~6h 04m` at `0.16 mm`).

> **Ceiling handedness note:** On the slicer build plate, `corner_90_base` curves toward **−X (left)** and `corner_90_lid` (printed upside-down) curves toward **+X / bottom-left** — this is intentional! Once you flip `corner_90_base` face-down onto the ceiling (looking **up** from below, entry coming from the lamp toward the wall), it turns **RIGHT** and its female entry receives `seg_210 #6`'s male tab, while its male exit feeds `seg_180 #1`.

---

## 3. Assembly

1. **Test Plate 1 first.** Confirm the `1.5 mm²` wires press cleanly into all 3 lanes, the male dovetail drops smoothly into the female pocket with a snug fit, and the lid clicks firmly onto the base without stress-whitening.
2. **Dry-fit the L-shape on a table** before applying adhesive:
   - Leg 1: chain `6× seg_210` (`-Y` female end at lamp, `+Y` male end toward corner).
   - Corner: mate `seg_210 #6` male tab into `corner_90_base`'s female entry stub (turns right `+Y → +X`).
   - Leg 2: mate `corner_90_base`'s male exit tab into `seg_180 #1`, then `seg_180 #2`, and finish the open end with `end_collar`.
   - Use `seg_50` / `seg_100` from Plate 4 if your wall distance differs from `1300 / 400 mm`.
3. **Bond the bases** with liquid nails or VHB tape, keeping every dovetail seam flush and pressed tight.
4. **Press the 3 wires** into their dedicated lanes; the subtle side nubs hold them in place overhead.
5. **Snap the lids closed.** On `corner_90_lid`, press one curved edge in first and walk your thumb around the arc — the inner skirt slits let each section click cleanly. Tip: staggering straight lids halfway across base seams adds extra joint stiffness.

---

## 4. Re-rendering from OpenSCAD

```powershell
$scad = 'Prints\CableChannel90\cable_channel_90.scad'
foreach ($p in 'test_base_m','test_base_f','test_lid','seg_210','lid_210','seg_180','lid_180','seg_100','lid_100','seg_50','lid_50','corner_90_base','corner_90_lid','end_collar') {
  .\Prints\tools\scad_render.ps1 $scad -Part $p -NoImages
}
Copy-Item 'Prints\CableChannel90\out\CableChannel90-P2S-PETG.3mf' 'Prints\CableChannel90\CableChannel90-P2S-PETG.3mf' -Force
```
