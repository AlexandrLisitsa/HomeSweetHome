# Aqara D1 rocker holder

A 100% 3D-printed, two-piece snap-together white PETG housing (`base` + `bezel`) that mounts an Aqara D1 wireless double rocker (`WXKG07LM`) flush to the wall on the metal mounting frame of a Schneider blank cover in a standard Soviet/EU flush box — no double-sided tape and no extra hardware.

Model: [`AqaraRockerHolder/aqara_rocker_holder.scad`](../AqaraRockerHolder/aqara_rocker_holder.scad). Project file: [`AqaraRockerHolder/AqaraRockerHolder-P2S-PETG.3mf`](../AqaraRockerHolder/AqaraRockerHolder-P2S-PETG.3mf). Slicer settings: [`AqaraRockerHolder/bambu.json`](../AqaraRockerHolder/bambu.json). Home Assistant integration & button automation: [`HomeAssistant/docs/living-room-light.md`](../../HomeAssistant/docs/living-room-light.md).

## How it works

![Assembly: two-piece bezel + base clamping Aqara D1 WXKG07LM onto the Schneider frame flush to the wall](images/aqara-holder-assembly.png)

![Cross-section: base monolithic hook catching the 4.85 mm Schneider folded flange while bezel compresses the Aqara body](images/aqara-holder-section-schneider.png)

```text
 wall | steel (1.0) | base (2.0) | Aqara pads (0.2 -> 0.05) + wedge body (7.11 -> 11.46) | bezel lip (1.50)
 -1.0 |<-- z=0..1 ->|<-- z=1..3 ->|<------------------ 2.90 deg tapered ------------------>|
  ^   |                                                                                    |
  +--- bezel rear skirt reaches z = -1.00 mm (1.25 mm past base rim, 12.5 -> 17.2 mm), hides steel + base
```

- **Two interlocking printed parts:**
  1. **`base` (`85.7 × 85.7 mm`, `z = 0.25..3.00 mm`):** seats flat on the `1.0 mm` Schneider steel plate (rectangular `71.23 × 71.06 mm` pocket, `0.06 mm` radial clearance) while its outer rim stops `0.25 mm` above the wall so uneven plaster cannot rock it.
     - **Screw clearance & claw access:** two `16.0 × 12.0 mm` (`R3.0`) through-windows at `y = ±26.0 mm` clear the `1.0–1.5 mm` protruding claw screw heads by `≥ 0.5 mm` under the Aqara back and let you unscrew the Schneider claws directly if you ever remove `base` + frame together.
     - **Schneider `+` cross retention (`±X` self-energizing clips + `±Y` cross-brace wipers + rigid guide fins):**
       - Two rigid vertical `2.20 mm` monolithic strips (`14.8 mm` wide, `45.56 mm` outer span) with `25°` catch shelves (`1.60 mm` reach → `48.76 mm` across tips vs `48.77 mm` on the factory Schneider cover, `0.15 mm` axial preload behind the `4.85 mm` folded flange edge at `z = -3.85 mm`).
       - Each `±X` clip is driven by an **outward-anchored self-energizing** `1.32 mm` bed-flat horizontal XY flex tongue (`9.0 mm` long from `x = 22.78` to `31.78`, `0.45 mm` `45°` root gussets clearing the steel sheet by `0.23 mm`): any upward pull (`+Z`) on `base` produces a **`4.9×` net self-locking torque** that wedges the hooks deeper outward behind the steel flanges rather than opening them (`~20 kg/mm` pull stiffness), while still flexing cleanly in continuous XY print lines during installation.
       - Four rigid non-flexing `±X` lateral guide fins (`1.50 mm` wide at `y = ±8.20..±9.70`, `45.80 mm` CAD outer span, `3.80 mm` deep with `45°` lead-in) lock position between the folded flanges.
       - Four `±Y` XY-flexing cross-brace wipers (two per side flanking the claw screw windows at `x = ±11.50..±15.00`, `10.5 × 1.2 mm` cantilevers, `41.60 mm` relaxed nose span with `45°` lead-in) form a `+` cross with the `±X` clips and elastically center `base` inside the `~40.5–41.2 mm` flat `±Y` steel aperture without jamming.
     - **Perimeter bezel latches (`4×` at `0°/90°/180°/270°`, stiffened ~4 kg pull-off):** deeper `0.75 mm` outward nubs (`tip X = 43.80`) on `1.90 mm` beams with `38°` catch ramps (`L_min = 10.0 mm`) lock `bezel` onto `base` against bare-handed tampering, while still popping free cleanly with a screwdriver/card in the bottom rear notch when replacing CR2032.
  2. **`bezel` (`92.6 × 92.6 mm`, `2.90°` wedge: `12.5 mm` top `+Y` → `17.2 mm` bottom `-Y`):** seamless outer shroud with a **`1.00 mm` rear wall skirt** (`bz_skirt = 1.00`, reaching `z = -1.00 mm`, `1.25 mm` past `base`'s rear rim) so it closes the `1.0 mm` gap around the proud Schneider steel plate flush to the wall.
     - Matches the `2.90°` wedge profile of the Aqara stationary body (`7.11 mm` at the thin top edge → `11.46 mm` at the thick bottom edge) inside a tightened `86.10 × 86.10 mm` (`R2.0`) cavity with **8 front locating ribs** (`0.27 mm` tall → `85.56 mm` CAD span, `3.5 mm` land + `0.80 mm` `18.6°` entry ramp) that eliminate X/Y rattle on the Aqara housing's front draft while keeping rear entry effortless, plus `0.15 mm` axial clamping preload compressing the `0.20 mm` rear rubber pads solidly against `base`.
     - Uniform `1.50 mm` front retaining lip (`82.7 × 82.7 mm` opening with a `0.40 mm` `45°` reveal bevel, `1.60 mm` overlap onto the `1.95–2.30 mm` stationary border, `0.35–0.70 mm` clearance around the `81.44 × 81.52 mm` moving rocker paddles).
     - Four hidden `38°` catch pockets (`0.90 mm` deep, leaving `2.35 mm` outer wall and `0.85 mm` behind the bottom pry notch) apply `0.154 mm` active `38°` wedge clamping preload with `0.35 mm` Z-tolerance for uneven walls, plus a pry notch (`12 × 1.5 × 1.5 mm`) on the thicker bottom (`-Y`) rear edge for tool removal.
- **Print orientation & flex:** `base` flips `180°` around X (`rotate([180, 0, 0])`) and `bezel` rotates `180° + 2.90°` (`rotate([180 + tilt_ang, 0, 0])`, never `mirror()`) so the tilted front face prints **dead-flat on the Textured PEI bed (`z_print = 0`)** with zero supports and zero stair-stepping on the visible front surface, while every latch flexes in the XY print plane along continuous extrusion lines.

## Measured sizes

| Feature | Measured | Parameter |
|---|---|---|
| Aqara `WXKG07LM` width / height | 85.90 / 85.91 mm | `aq_w = 85.9` (`aq_r = 2.5`) |
| Aqara moving rocker paddles (width / height) | 81.44 / 81.52 mm | `aq_paddle_x = 81.44`, `aq_paddle_y = 81.52` |
| Aqara stationary front border around paddles | R 1.95, B 1.95, T 2.14, L 2.30 mm | `aq_border_w = 1.95`, `win_overlap = 1.60` (`82.70` window) |
| Aqara stationary body thickness (top `+Y` → bottom `-Y`) | 7.11 → 11.46 mm (`2.90°`) | `aq_body_top = 7.11`, `aq_body_bot = 11.46` |
| Aqara rear rubber pads | +0.20 mm | `aq_pad_h = 0.20`, `aq_clamp = 0.15` |
| Schneider frame outline (`±X` flanges / `±Y` claws) | 71.11 / 70.94 mm | `frame_wx = 71.11`, `frame_wy = 70.94` |
| Schneider flat steel sheet thickness | 1.0 mm | `sheet_t = 1.0` |
| Folded steel latch flange depth (front to rear edge) | 4.85 mm | `flange_d = 4.85` |
| Claw screw heads above steel plate | 1.0–1.5 mm | `screw_head_h = 1.5` |
| Aperture width between folded flange inner faces (`±X`) | 45.46 mm | `ap_w = 45.46` |
| Straight folded-flange length on `±X` | 20.0 mm | `ap_straight = 20.0` |
| Factory Schneider blank cover across barb tips | 48.77 mm | reference (`48.76 mm` on holder) |

## Printing

One unified project [`AqaraRockerHolder-P2S-PETG.3mf`](../AqaraRockerHolder/AqaraRockerHolder-P2S-PETG.3mf), three plates on a Bambu Lab P2S (`0.4 mm` nozzle, Textured PEI Plate, `Bambu PETG Basic` white `#FFFFFF`, `0.12 mm High Quality`, `3` Arachne walls, `25%` gyroid, `255 °C / 70 °C`, `10 mm³/s` max volumetric flow, fan `30–60%`, `90%` overhang fan, zero supports, no brim):

| Plate | What | Time (est.) | PETG |
|---|---|---|---|
| 1 | Fit test coupons: `fit_test_frame` (74.6×74.5×10.3, identical 3.0 mm floor + `+` cross retention) + `fit_test_switch` (92.6×93.0×6.5, 5.0 mm deep pocket + `85.56 mm` ribs) | ~1 h 26 min (~1 h 33 min total) | 21.1 g |
| 2 | Full holder: `base` (87.6×87.6×10.3) + `bezel` (92.6×93.3×17.1) | ~2 h 22 min (~2 h 30 min total) | 36.0 g |
| 3 | Batch: `2× base` + `2× bezel` | ~4 h 45 min (~4 h 52 min total) | 72.0 g |

![Plate 1 fit test coupons: Schneider frame snap test (left) and Aqara 5 mm bezel pocket window test (right)](images/aqara-holder-fit-coupons.png)

![Base part: 85.7 x 85.7 mm plate with Schneider + cross clips, claw screw windows, and four perimeter latches](images/aqara-holder-base.png)

![Bezel part: 2.90-deg wedge shroud printed face-down with 1.00 mm rear wall skirt and four 38-deg catch pockets](images/aqara-holder-bezel.png)

Rebuild STLs and the unified `.3mf` from OpenSCAD:

```powershell
foreach ($p in 'fit_test_frame','fit_test_switch','base','bezel') {
  Prints/tools/scad_render.ps1 Prints/AqaraRockerHolder/aqara_rocker_holder.scad -Part $p
}
```

## Assembly & battery replacement

1. Disassemble the Schneider blank cover, keeping only the `71.1 × 70.9 mm` galvanized metal frame with its claws, and clamp it inside the flush box as usual (folded flanges facing into the box; screws protruding `≤ 1.5 mm` forward).
2. Print **Plate 1** first and verify both fits:
   - Press `fit_test_frame` onto the installed metal frame — the `±X` monolithic clips should slide inside the `45.46 mm` opening and click behind the `4.85 mm` folded flange edges (`z = -3.85 mm`) while the 4 `±Y` cross-brace wipers center into the `+` aperture, locking solidly against manual pull-out and sitting flat on the steel without hitting the screw heads.
   - Lay the Aqara switch **face-down into the `5.0 mm` stepped pocket** of `fit_test_switch` — the body should seat firmly onto the `85.56 mm` front locating ribs with zero X/Y rattle while both `81.44 × 81.52 mm` rocker paddles click freely inside the `82.7 mm` window.
3. Print **Plate 2** (`base` + `bezel`).
4. Press `base` onto the Schneider metal frame until both latches click behind the steel plate.
5. Place the Aqara switch face-down into `bezel` (LED pinhole / thicker edge matching the thicker `-Y` side with the rear pry notch), then press `bezel` over `base` onto the wall until all four perimeter latches click flush and clamp the rear rubber pads snugly against `base`.
6. **To change the CR2032 battery:** pry firmly at the thicker bottom rear notch (`-Y`) with a flat screwdriver (protecting the wall with folded paper) or rigid card to pop `bezel` off `base`, lift out the switch, swap the battery, and snap `bezel` back on. To remove `base` itself, unscrew the two Schneider claw screws directly through the `16 × 12 mm` windows and pull `base` + steel frame out together.

## Tuning

| Symptom | Change |
|---|---|
| Steel pocket tight on `71.11 × 70.94 mm` frame | `frame_clr` (`0.06`, `+0.05` if tight) |
| Schneider snap-in too hard / pull hold too soft | `sch_arm_t` (`1.32`, range `1.20–1.44`), `sch_arm_len` (`9.0`), or `sch_preload` (`0.15–0.35`) |
| Lateral play between steel flanges (`±X`) or claws (`±Y`) | `sch_guide_x` (`22.90`, `45.80 mm` span) or `yb_nose_y` (`20.80`, `41.60 mm` span) |
| Aqara body tight or loose inside `bezel` cavity | `rib_h` (`0.27` → `85.56 mm` front ribs) or `cav_clr` (`0.10` → `86.10 mm` main pocket) |
| Aqara rattles axially (`base` ↔ `bezel` lip) or pinches paddles | `aq_clamp` (`0.15` on `0.20 mm` rear rubber pads) or `aq_body_top` / `aq_body_bot` |
| Bezel rocks or leaves gap to wall | Adjust `bz_skirt` (`1.00` default for `1.0 mm` steel), `base_wall_gap` `+0.15`, or `pkt_z_bot` (`0.96`) `-0.08` |
| Rocker paddles rub window edges | `win_overlap` `-0.15` (`win_w` widens from `82.7` toward `83.0`) |
| `bezel` snaps off too easily / too tightly | `bz_nub_tip_x` (`43.70–43.95`, default `43.80`) or `bz_beam_t` (`1.65–2.00`) |

## Installed fit note (follow-up reprint)

- Mounted on the living room wall with the Aqara D1 switch active in Home Assistant; the `base` held on the Schneider frame, while the switch / `bezel` fit in `base` felt loose in the first installed print and was temporarily secured with a drop of super glue. Before printing another copy, tighten the `base` ↔ `bezel` latch / perimeter clamping (`bz_nub_tip_x` / `pkt_depth` / `base_w`) and re-verify Plate 1 / Plate 2 tolerances.
