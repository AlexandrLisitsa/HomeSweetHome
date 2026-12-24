# Ribbon box

An AMS-style case for five satin ribbon rolls in a row, all printed in PETG. One base is split into five bays, and one clear lid is hinged at the back on two metal screws.

Each bay has:
- its own drop-in axle;
- a springy clamp tongue that keeps the cut ribbon end from slipping back inside;
- a pull slot in the front wall.

Model: [`RibbonBox/ribbon_box.scad`](../RibbonBox/ribbon_box.scad) (OpenSCAD + BOSL2), with Bambu Lab P2S slicer settings in [`RibbonBox/bambu.json`](../RibbonBox/bambu.json). Every size comes from the parameters at the top of the file.

> **Status:** updated for the measured Chinese M3×16 hardware, decorative flanged split-spring hinge caps (`0.12 mm` fine Plates 4–6), thin-wall / hollow-axle print optimization, and zero-warning 6-plate slicing (`out/RibbonBox-P2S-PETG.3mf`). Print **Plate 1** first (`hinge_test` + `clamp_test` together on one plate, ~23 min print / ~30 min total, 10.1 g) before printing production plates (Plates 2–6).

## Roll it is sized for

These sizes were measured from photos. **Check them with a caliper** and change `roll_*` / `core_*` if they differ.

| | mm |
|---|---|
| Roll outside diameter | 76 |
| Ribbon width | 50 |
| Core outside / inside | 24 / 18 |

## Parts and hardware

| Item | Qty | Notes |
|---|---|---|
| Base (with 5 hollow axles on the same plate) | 1 | PETG |
| Lid | 1 | clear PETG |
| M3×16 round-head screw | 2 | hinge pins (measured Ø2.8 mm thread, 16 mm under head, Ø6.9 × 2.0 mm flat-bottomed round head; no separate washer needed) |
| M3 hex nut | 2 | measured 5.44 mm across flats, up to 2.5 mm thick; held in a pocket in the base knuckle |
| Decorative hinge caps | 4 (+14 test/spare on Plate 4) | flanged split-spring plugs (`Ø10.0 × 1.0 mm` outer button matching the Ø10 hinge barrel) printed at `0.12 mm` on Plate 4 in 3 fit rows (`1` dot Loose / `2` dots Medium / `3` dots Snug) |
| Clear nail polish | a drop (optional) | removable thread lock on the screw tip inside the nut before pressing in the nut cap |

## The case

| | |
|---|---|
| Outside | 278.5 × 87.4 × 85.4 mm, plus the hinge and the clips |
| Bays | 5 × 51.5 mm |
| Walls | 1.68 mm base (`4 × 0.42 mm` lines), 1.26 mm lid (`3 × 0.42 mm` lines); 1.2 mm floor and lid top |
| Dividers | 1.26 mm base plates widening locally via 45° bevels to 4 mm cradle bosses; 0.84 mm braced lid dividers |
| Axle | Ø17 mm hollow double-cone tube (1.26 mm radial wall, Ø4.8 mm journal bore), Ø8 mm journals |
| Pull slot | 49.5–51.5 mm wide per bay (`r_out = 10 mm` matches existing lid; outer bays trimmed 2.0 mm clear of corners), low in the front wall: 45° down-sloped exit floor + 45° top corner haunches + flat bridged ceiling |
| Lid | clear, hinged at the back; two snap clips at the front; 0.84 mm 360° inner lip with 45° underside bevel |

- **Axle pockets:** each journal drops into its own U-shaped pocket, open at the top. Pockets in a divider boss are blind, 1.5 mm deep from each side, with a solid 1 mm web between neighbouring axles. The end walls widen locally around the axle cradles for 1.5 mm pockets (leaving a 1.02 mm solid outer skin).
  - Each axle can shift 0.3 mm sideways, and its journal reaches at most 1.4 mm into a pocket, so neighbouring axles never touch.
- **No axle clips needed:** the lid ceiling is 3 mm above a full roll and the pockets are 6 mm deep above each journal, so an axle can't climb out with the lid shut.

### Ribbon clamp

From the roll, the ribbon goes **over the top of a springy tongue** standing just inside the front wall. It then runs **down the 2.2 mm pocket** between the tongue and the wall and **out of the slot** at the bottom.

In the pocket the ribbon snakes around a **nose** on the tongue, then around a **ridge** on the wall. These overlap by 1 mm but never touch: there's a 0.6 mm print gap at each tip and they sit 1 mm apart in height.

- **Pulling the end:** it slides through the S-bend.
- **Anything pulling it back in** (the roll turning back, the lid closing on it): the S-bend and the wrap over the tongue tighten and grip, so the end stays outside.

| Piece | Size |
|---|---|
| Tongue | 44 mm wide, 1.4 mm thick (as stiff in PETG as 1.2 mm PLA), 21 mm tall |
| Finger tab | 1.5 mm, on the tongue's top |

Everything slopes at 45° or steeper, so it prints without supports.

**Threading a roll:**
1. Open the lid.
2. Pull the tongue's tab toward the roll. The pocket opens and the S-bend straightens out.
3. Drape the ribbon over the tongue and feed the end down the pocket until it comes out of the slot. The pocket floor is level with the slot.
4. Let go.

### Hinges

Each end of the back has one short hinge: a base knuckle on the outside and a lid knuckle just inside it, so the lid can't slide sideways. Both knuckles extend inward to accept decorative press-in PETG caps while leaving the outer corner untouched for the 45° bed fit.

| Knuckle | Size | Holes |
|---|---|---|
| Base | Ø10 × 9.8 mm | 3.3 mm through; 5.7 mm AF × 5.3 mm deep hex channel holding the M3 nut (2.5 mm) plus the 2.5 mm `nut_cap` stem (with 0.3 mm seating margin), corner up so it prints without support |
| Lid | Ø10 × 13.6 mm | 3.3 mm through; Ø7.4 × 5.1 mm round recess holding the Ø6.9 × 2.0 mm screw head (2.3 mm pocket) plus the 2.5 mm `head_cap` stem (with 0.3 mm seating margin) |

**Screw length:** under the flat-bottomed head, the stack is lid bearing 8.5 + gap 0.5 + base bearing 4.5 + nut 2.5 = 16.0 mm. So the 16 mm screw fills the nut flush.

**Decorative flanged split-spring caps:**
- Both `nut_cap` and `head_cap` have a `Ø10.0 × 1.0 mm` outer button (with a `0.35 mm` 45° bed bevel) matching the Ø10 knuckle barrel edge-to-edge, hiding any rough `0.24 mm` bore edge around the pocket.
- Instead of solid crush-rib plugs (which can split thin horizontal PETG knuckle walls when pressed into rough `0.24 mm` bores), the `2.5 mm` stem uses thin `0.84 mm` split spring legs/jaws with a `0.22 mm` retention bulge and `0.55 mm` tip lead-in chamfer so they flex easily into rough pockets without straining layer lines.
- `nut_cap` leaves an open `>= 3.18 mm` center channel (`2.5 mm` deep) between its flat legs for generous M3 screw-tip / thread-lock clearance.
- `head_cap` uses two opposing `55°` curved jaws leaving `125°` wide open gaps top/bottom so the jaws grip the clean horizontal bore side walls and clear any drooping bore roof.
- **Dedicated fine Plates 4–6:**
  - **Plate 4 (`18` caps in `3` fits):** prints at `0.12 mm` layer height (`0.20 mm` first layer) in filament slot 1 with `1` / `2` / `3` hidden recessed dots on the inner flange face marking **Loose** (`1` dot), **Medium** (`2` dots), and **Snug** (`3` dots) — `3` `nut_cap` + `3` `head_cap` per row (`1` test pair for `hinge_test` plus `2` pairs for the box).
  - **Plate 5 (`2 × head_cap`, Medium `2`-dot fit):** dedicated clear-PETG plate (filament slot 2, `0.12 mm` layer height, `alignedrectilinear` solid infill) for the two round screw-head pockets on the clear lid.
  - **Plate 6 (`2 × nut_cap`, Medium `2`-dot fit):** dedicated base-PETG plate (filament slot 1, `0.12 mm` layer height) for the two hex nut pockets on the base.

### Changing one roll (e.g. the middle one)

1. Press the two front clips out and swing the lid back. It opens past 90°.
2. Lift that bay's axle and roll straight up, and swap the roll.
3. Drop it back in and re-thread the clamp.

The other four rolls are never touched.

## Printing (Bambu P2S, 0.4 nozzle, PETG, Textured PEI plate)

Both parts are about 279 mm long, more than the 256 mm bed, so they print flat **turned −45°**. The −45° keeps the corners clear of the P2S wrapping-detection zone at the back edge (x 153–216, y 235–256).

### Print optimization (before vs. after)

Every wall, divider, lip, and hollow axle wall is sized to an exact multiple of `0.42 mm` perimeter lines (`2–4` lines) with 45° self-supporting transitions instead of thick blocks or 100%-infill walls, and packaged directly into `.3mf` files via [`RibbonBox/bambu.json`](../RibbonBox/bambu.json) and [`tools/bambu_3mf.py`](../tools/bambu_3mf.py):

| Plate | Previous (`ribbon_box.scad`) | Optimized (`bambu-studio.exe --slice 0`) | Change |
|---|---|---|---|
| `base45` + `axles45` (base + 5 axles) | `278.24 cm³` solid (`~265 g` sliced @ 15%, `~6 h 55 min`) | **`141.06 cm³`** solid (**`162.4 g`** sliced, **`3 h 41 min`** model / `3 h 48 min` total) | **−49.3% solid vol / −39% mass / −47% time** |
| `lid45` (lid, top face down) | `138.88 cm³` solid (`~176 g` @ 100%, `~4 h 00 min`) | **`69.14 cm³`** solid (**`82.7 g`** sliced, **`2 h 05 min`** model / `2 h 12 min` total) | **−50.2% solid vol / −53% mass / −48% time** |
| **Combined total** | `417.12 cm³` (`~441 g` sliced, `~10 h 55 min`) | **`210.20 cm³`** solid (**`245.1 g`** sliced, **`5 h 46 min`** model / `6 h 00 min` total) | **−49.6% solid vol / −44% mass / −47% time** |

### Unified 6-plate project (`RibbonBox-P2S-PETG.3mf`)

All parts and tests live in one pre-configured Bambu Studio project [`out/RibbonBox-P2S-PETG.3mf`](../RibbonBox/out/RibbonBox-P2S-PETG.3mf) (built automatically by `tools/scad_render.ps1` / `python tools/bambu_3mf.py --project RibbonBox/bambu.json --out RibbonBox/out/RibbonBox-P2S-PETG.3mf`):

| Plate | Contents | Footprint / Volume | Sliced PETG (`--slice 0`) | Sliced time (model / total) |
|---|---|---|---|---|
| **Plate 1** | **Tests together:** `hinge_test` + `clamp_test` | `55.5 × 87.8 × 23.0 mm` (`9.77 cm³`) | **`10.08 g`** | **`22m 49s`** / `30m 17s` |
| **Plate 2** | `base45` (`no_brim`) + `axles45` (`4 mm` outer brim) | `250.4 × 250.4 × 58.2 mm` (`141.06 cm³`) | **`162.41 g`** | **`3h 40m`** / `3h 48m` |
| **Plate 3** | `lid45`: lid, top face down (slot 2 clear PETG) | `250.4 × 250.4 × 44.2 mm` (`69.14 cm³`) | **`82.69 g`** | **`2h 05m`** / `2h 12m` |
| **Plate 4** | `caps`: 18 decorative hinge caps (`0.12 mm` fine, 3 fits × 3+3) | `82.0 × 38.0 × 3.5 mm` (`1.60 cm³`) | **`1.94 g`** | **`14m 16s`** / `21m 44s` |
| **Plate 5** | `2 × head_cap`: clear lid hinge caps (Medium, slot 2 clear PETG, `0.12 mm`) | `26.0 × 10.0 × 3.5 mm` (`0.18 cm³`) | **`0.23 g`** | **`2m 12s`** / `9m 40s` |
| **Plate 6** | `2 × nut_cap`: base hinge caps (Medium, slot 1 PETG, `0.12 mm`) | `26.0 × 10.0 × 3.5 mm` (`0.18 cm³`) | **`0.22 g`** | **`2m 10s`** / `9m 38s` |

### Embedded Bambu Studio P2S settings (`bambu.json`)

| Setting | Value | Why |
|---|---|---|
| Printer / Bed | `Bambu Lab P2S 0.4 nozzle` / `Textured PEI Plate` | Exact target machine and build plate |
| Process preset | `0.24mm Standard @BBL P2S` (`0.24 mm` layer, `0.20 mm` layer 1) | 20% fewer layers than `0.20 mm` with clean 45° overhangs on Plates 1–3 |
| Filament slots | Slot 1 (`250 °C`, flow `0.95`), Slot 2 clear PETG (`255 °C`, flow `1.00`), both `Bambu PETG Basic @BBL P2S 0.4 nozzle` (`15 mm³/s`, `70 °C` bed) | High flow rate with slightly elevated temp/flow on slot 2 for clearer PETG |
| Wall generator / loops / width | `Arachne`, `2` wall loops, `0.42 mm` line width (`0.50 mm` layer 1) | `0.84` / `1.26` / `1.68 mm` walls print as pure perimeter loops with minimal gap-fill |
| Sparse infill | `10%` `gyroid` (`100%` on Plates 4–6 `caps`) | Only inside small local hinge/boss zones; walls, dividers, and axles are solid perimeters |
| Ensure vertical shell thickness | `Disabled` | Avoids slow extra internal solid infill on curved corners and ramps |
| Arc fitting (`G2/G3`) | `Enabled` | Smooth moves around rounded corners and hollow axles |
| Tall axles brim (`axles45` on Plate 2) | `outer_only`, `4 mm` width, `0.15 mm` gap (`no_brim` on `base45`) | Anchors the five 53.7 mm tall standing axles without putting brim inside the tight `250.4 mm` base footprint |
| Lid top window (`lid45` object overrides) | `5` bottom shell layers (`1.2 mm`), `alignedrectilinear` bottom/internal solid pattern, `outer_wall_speed = 80 mm/s` | Clear `1.2 mm` viewing window without needing 100% infill on walls |
| Decorative caps (Plates 4–6 object overrides) | `layer_height = 0.12`, `wall_loops = 3`, `outer_wall_speed = 50`, `inner_wall_speed = 80`, `top_surface_speed = 50`, `precise_outer_wall = 1`, `seam_position = nearest`, `100%` infill (`alignedrectilinear` on Plate 5 `head_cap`) | Crisp `Ø10.0 mm` button appearance and clean spring jaws without slowing Plates 1–3 |

- **No supports needed — zero slicer warnings across all 6 plates.** Every feature prints cleanly without supports:
  - the pull slots use a 45° down-sloped exit floor, 45° upper corner haunches, and a flat bridged ceiling (`4` straight lines at `25 mm/s`);
  - the base snap catches (`50°` catch faces);
  - the lid snap tabs (45° thumb-grip chamfer plus 45° root ramp where the tab meets the lid wall when printed upside down);
  - the 45° inner lip bevel and cradle boss undersides;
  - the hollow axle internal cones (45°);
  - the knuckle gussets;
  - the nut pocket roof;
  - the `<33°` spring retention bulges on both hinge caps (printed face-down on `z = 0`).
  - *(Verified: all 6 plates pass `bambu-studio.exe --slice 0` with `return_code = 0` and zero warnings.)*
- **Opening the file:** open `RibbonBox/out/RibbonBox-P2S-PETG.3mf` directly in Bambu Studio — all 6 plates, printer/filament/process/object settings, and bed coordinates are already embedded, so don't let Studio re-arrange the plates.
- **Fit:** PETG prints a little fat and fuses small gaps, so the clearances are set for it:
  - lid rim on the base lip: 0.3 mm;
  - between knuckles: 0.5 mm;
  - clamp tips: 0.6 mm;
  - screw holes: 3.3 mm (for measured Ø2.8 mm thread).

> When embedding settings via `bambu_3mf.py`, `bambu-studio.exe --slice 0` uses the embedded profiles cleanly. Keep `RibbonBox/out/RibbonBox-P2S-PETG.3mf` as the single entry point rather than importing raw STLs manually.

## Assembly

1. Push one M3 hex nut all the way into the hex channel at each end of the base, from the case's outer end.
2. Put the lid on the base so the knuckles line up.
3. From inside the back (between the hinges), insert an M3×16 screw into each lid knuckle recess and thread it through the base knuckle into the nut.
4. Tighten until the Ø6.9 mm head seats against the bearing face, then **back off a quarter turn** so the lid swings freely.
5. *(Optional)* Put a drop of clear nail polish on the screw tip inside the nut (nail glue/cyanoacrylate works too, but makes the joint permanent).
6. Print **Plate 4** (`caps`) to test the 3 fit rows (`1` dot Loose / `2` dots Medium / `3` dots Snug) and pick the cleanest hand-push fit — or, if you already want matching-colour Medium (`2`-dot) caps, print **Plate 5** (`2 × head_cap`, clear PETG slot 2) for the lid and **Plate 6** (`2 × nut_cap`, base PETG slot 1) for the base. Align each `head_cap` with its open jaw slot oriented vertically (top/bottom) so the curved jaws grip the clean horizontal bore side walls and clear any drooping bore roof; add a tiny drop of clear nail polish or glue on the jaw tips if you prefer a looser fit locked permanently.
7. Load the rolls and thread the clamps.

## Tuning after the first print

| Symptom | Parameter |
|---|---|
| Lid snaps too hard or too soft | `snap_bump` (1.0) |
| Lid rim too tight or loose on the base lip | `fit` (0.30) |
| Clamp grips too weakly | `clamp_cl` (0.6): smaller makes more overlap; or `clamp_t` (1.4): thicker is stiffer |
| Threading too stiff | `clamp_t` thinner, or `clamp_gap` (2.2) larger |
| Ribbon drags in the slot | `slot_gap` (2.4 vertical / 4.08 outer) |
| Screw drags or wobbles in the hinge bore | `pin_free` (3.3) |
| Nut too tight or loose in its pocket | `nut_af` (5.7) |
| Nut cap too tight or loose | `cap_nut_span` (`nut_af - 0.20`), or `cap_bump` (0.22) |
| Head cap too tight or loose | `cap_head_d` (`head_d - 0.20`), or `cap_bump` (0.22) |
| Axle too loose in the core | `axle_d` (core − 1) |

## Render parts

| Part names | What they are |
|---|---|
| `base`, `lid`, `axle`, `nut_cap`, `head_cap` | single parts |
| `base45`, `axles45`, `plate_base`, `lid45`, `clamp_test`, `hinge_test`, `caps` | print-ready, in bed coordinates |
| `assembly`, `open`, `exploded`, `section`, `hinge_section`, `clamp`, `clamp_iso` | views |
