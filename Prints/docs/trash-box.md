# Trash box

Parametric desktop boxes in **white PETG** with a separate, vertical lift-off **flush-recessed ("in-pocket") lid** and a **closed (blind) recessed 1-finger pull pocket**. No exterior overhang or wraparound flange—the lid drops straight down onto an internal shoulder, keeps the box fully enclosed with no open through-hole, and sits `0.28 mm` recessed below the `130.0 mm` top rim.

Model: [`TrashBox/trash_box.scad`](../TrashBox/trash_box.scad) (OpenSCAD + BOSL2 `std.scad`)
Ready-to-print project: [`TrashBox/TrashBox-P2S-PETG.3mf`](../TrashBox/TrashBox-P2S-PETG.3mf)

## Dimensions

| Feature | Large box (`150`) | Small box (`100`) | Test coupon (`Plate 1`) |
|---|---|---|---|
| External (`L × W × H`) | `150.0 × 65.0 × 130.0 mm` | `100.0 × 65.0 × 130.0 mm` | `65.0 × 65.0 × 21.28 mm` |
| Outer corner radius (`r_out`) | `4.0 mm` | `4.0 mm` | `4.0 mm` |
| Lower cellular hollow wall / solid floor (`wall_t` / `floor_t`) | `3.0 mm` / `1.68 mm` | `3.0 mm` / `1.68 mm` | `3.0 mm` / `1.68 mm` |
| Main interior cavity (`L × W × H_under_ledge`) | `144.0 × 59.0 × 125.5 mm` | `94.0 × 59.0 × 125.5 mm` | `59.0 × 59.0 × 16.8 mm` |
| Clear top throat opening (inside ledge) | `140.8 × 55.8 mm` | `90.8 × 55.8 mm` | `55.8 × 55.8 mm` |
| Flush lid overall (`L × W × H_total`) | `145.4 × 60.4 × 15.40 mm` | `95.4 × 60.4 × 15.40 mm` | `60.4 × 60.4 × 15.40 mm` |
| Lid flange plate thickness (`lid_t`) | `2.52 mm` | `2.52 mm` | `2.52 mm` |
| Top 1-finger entry opening (`slot_l × slot_w`) | `28.0 × 17.0 mm` | `28.0 × 17.0 mm` | `28.0 × 17.0 mm` |
| Blind pocket cavity (`cup_in_l × cup_in_w × depth`) | `32.0 × 25.0 × 11.48 mm` | `32.0 × 25.0 × 11.48 mm` | `32.0 × 25.0 × 11.48 mm` |

## Cellular hollow walls, flush rabbet, and blind pull pocket

- **Monocoque cellular hollow walls (`wall_t = 3.0 mm`):** Explicitly modeled inside OpenSCAD (`wall_cells`) so the printer lays clean, uninterrupted perimeter skins with zero sparse infill inside the walls and minimal travel:
  - `0.84 mm` solid outer skin + `0.84 mm` solid inner skin (exact `2 × 0.42 mm` walls);
  - `1.32 mm` continuous concentric air chamber wrapping all four walls and rounded corners;
  - `0.84 mm` solid vertical web ribs at `X = ±L / 5` on the `150 mm` and `100 mm` long walls;
  - `1.12 mm` (`4 × 0.28 mm` layers) solid horizontal diaphragm cross-bridges separating `4` vertical tiers every `~30 mm` on the `130 mm` boxes (`1` tier on `test_box`)—each bridge spans only `1.32 mm` across the air gap for maximum rigidity without droop or supports.
- **Flush fit (`"в потай"`):** The upper `2.80 mm` (`10 × 0.28 mm` layers) of the box wall steps down to `rim_wall_t = 2.0 mm`, forming a `2.6 mm` internal shelf (`ledge_w`) around all four sides. With `lid_fit = 0.30 mm` radial clearance and `lid_t = 2.52 mm`, the lid drops in cleanly, overlaps the shelf by `2.30 mm` per side, and rests `0.28 mm` below the outer rim crest. Beneath the shelf, the inner wall tapers smoothly over `2.24 mm` (`ledge_ramp_h`) at `35.5°` on straight walls (`44.2°` at inner corners), followed by a `0.56 mm` (`2`-layer) vertical collar.
- **Top-down lid orientation & closed 1-finger undercut pocket:** Each lid prints upside-down (`Z = 0` visible top face on the **Textured PEI Plate**) with `0.4 mm` top and `0.56 mm` underside perimeter chamfers. A compact `28.0 × 17.0 mm` stadium opening leads into an enclosed underside cup (`36.0 × 29.0 mm` outer, protruding `12.88 mm` into the box) with symmetric **`4.0 mm` undercut hook lips** (`cup_lip`), `11.48 mm` clear depth under the `2.52 mm` plate, a `4.48 mm` `45°` bowl taper narrowing the ceiling bridge to `16.04 mm`, and a solid `1.40 mm` (`5`-layer) closed floor (`cup_floor`).

## Plates and printing (Bambu Lab P2S, 0.4 mm nozzle)

Generated via [`tools/scad_render.ps1`](../tools/scad_render.ps1) + [`tools/bambu_3mf.py`](../tools/bambu_3mf.py) from [`TrashBox/bambu.json`](../TrashBox/bambu.json) and validated with `bambu-studio.exe --slice 0` (`0.24mm Standard @BBL P2S` overridden to **`0.28 mm` maximum layer height**, `Bambu PETG Basic @BBL P2S 0.4 nozzle`, `#FFFFFF` white PETG, `250 °C` / `245 °C` nozzle, `75 °C` Textured PEI bed, `15 mm³/s` max volumetric flow, **2 `0.42 mm` Arachne walls**, **3 top/bottom shells**, **15% gyroid infill** in lid core/shelf, `180 mm/s` outer wall, **`0.15 mm` elephant-foot compensation**, **precise outer wall**, **no supports**, **no brim**).

Compared to the earlier `0.20 mm` solid-wall baseline (`5h 30m 41s` / `202.33 g` on Plate 2 and `9h 35m 03s` / `351.99 g` on Plate 4), the `0.28 mm` cellular hollow-wall revision cuts print time by **~46%** and PETG usage by **~31%**:

| Plate | Contents | Est. time (P2S) | White PETG |
|---|---|---|---|
| **Plate 1** | Test coupon: `test_box` (`65 × 65 × 21.28 mm`) + `test_lid` (`60.4 × 60.4 × 15.40 mm`) — print first to verify fit & 1-finger pocket | `0h 48m 07s` | `29.28 g` (`9.59 m`) |
| **Plate 2** | Large box (`150 × 65 × 130 mm`) + matching flush lid | `2h 57m 56s` | `139.59 g` (`45.70 m`) |
| **Plate 3** | Small box (`100 × 65 × 130 mm`) + matching flush lid | `2h 18m 31s` | `102.89 g` (`33.68 m`) |
| **Plate 4** | Combined single-plate job: **both** boxes (`150` + `100 mm`) + **both** lids on one `256 × 256 mm` plate | `5h 09m 39s` | `242.48 g` (`79.38 m`) |

- **Single-plate vs. separate plates:** Print **Plate 2** and **Plate 3** separately if you prefer shorter batches or want each box centered on the bed; print **Plate 4** to produce the complete pair in one unattended run (all four objects sit inside `X = 15.0..242.5 mm`, `Y = 22.0..229.7 mm`, clear of the P2S rear wrapping-detection zone).

## Tuning after the Plate 1 test

| Symptom | Parameter |
|---|---|
| Lid feels tight or binds against the rim wall | Increase `lid_fit` (`0.30` -> `0.35–0.40`) |
| Lid rattles loosely in the pocket | Decrease `lid_fit` (`0.30` -> `0.20–0.25`) |
| Lid sits too deep or slightly proud of `130.0 mm` | Adjust `lid_t` (`2.52`) or `lid_recess` (`2.80`) in `0.28 mm` steps |
| 1-finger grip feels shallow or tight | Adjust `cup_lip` (`4.0`), `cup_depth_straight` (`7.00`), or `slot_l` / `slot_w` (`28.0 × 17.0`) |

## Render parts

| Part names | What they are |
|---|---|
| `test_box`, `test_lid` | Plate 1 full-width fit and closed 1-finger pocket test coupon |
| `box_150`, `lid_150` | Large box (`150 × 65 × 130 mm`) and matching flush lid |
| `box_100`, `lid_100` | Small box (`100 × 65 × 130 mm`, rotated `90°` in `XY`) and matching flush lid |
| `assembly`, `open`, `section`, `section_pull` | Closed, vertically lifted (`+35 mm`), `Y = 0` longitudinal cutaway, and `X = 0` pull-pocket undercut cutaway views |
