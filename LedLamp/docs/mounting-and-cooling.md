# Ceiling mount and top-side cooling

Because the `500 × 54 mm` pan is packed wall-to-wall with COB strip (`~37–40` stripes, `~13.5–14.5 m`, `~95–102 W` LED load), all mains and control electronics move **out of the diffuser** onto the ceiling, while the **back (ceiling-facing side)** of the steel pan carries **all 6 existing aluminum heatsinks** cut into a **24-ray 360° radial "Sunburst"** layout — covering every quadrant and the central hotspot uniformly while keeping the lamp just **`90.0 mm` below the ceiling** (`36.0 mm` air gap + `54.0 mm` straight-walled lamp).

![Section view: monolithic 1-piece PETG snap-fit carrier, inner and outer Y sunburst heatsinks radiating directly to the cool ceiling, 36 mm standoffs, 90 mm total drop](images/side-view.svg)

---

## 1. Thermodynamic rationale (360° radial sunburst + open X-truss)

At full output (`~100 W` LED), the steel base dissipates `~70–75 W` (`~510–520 W/m²`), plus `~18 W` from the **Eurolamp PS-150W**:

1. **Thin steel (`0.7 mm`) cannot move heat across large bare zones:** its lateral thermal spreading length is `L_c = sqrt(k·t/h) ≈ 59 mm`. Any uncooled zone wider than `~60 mm` runs noticeably hotter than cooled zones. Splitting the **6 tiles (`100.3 × 100.1 mm`, 16 fins)** into **24 narrow radial rays (`12× 100.3 mm` + `12× 49.5 mm`)** brings the **mean distance from any COB-heated point (`R ≤ 215 mm`) to an aluminum fin down to `8.7 mm`** (`p95 = 31.5 mm`, worst bare spot `46.3 mm < L_c`), compared to `21.2 mm` mean / `127.4 mm` worst spot in a clustered layout.
2. **IR radiation dominates in a `36 mm` gap:** matte-black painted aluminum (`ε ≈ 0.92`) facing a `~22 °C` concrete ceiling radiates `~190 W/m²` directly upward — over half of total cooling.
3. **Balanced off-center placement (`+96 / −92 mm`) with open center & north rim:** pushing **Eurolamp PS-150W** to `y = +96.0 mm` and **Moes ZLD-RCW** to `y = −92.0 mm` opens the **center wire hole (`R = 10..69 mm`)** for 4 inner hotspot rays AND leaves `~102–115 mm` behind PSU (`y = +130..+230 mm`) and Moes (`y = −224..−124 mm`) so full-width North (`90°`, `71.5°`, `108.5°`), NE/NW (`56°`, `124°`), and South rays surround both components completely.
4. **360° radial fins & X-truss clearance:** every ray's fins align **radially from `(0, 0)`** so warm air convects cleanly outward along ceiling streamlines without dead cross-flow pockets. An open **PETG X-truss** ties both bays to the single central ceiling bolt `(0, 0)`, leaving `x = 0` above the inner N/S heatsink fins unobstructed to radiate straight up.
5. **Thermal tape contact:** narrowing each strip to `29.76 mm` (`5-fin` outer segments, `67 %` single-strip coverage with `20.0 mm` tape) or `38.33 mm` (`6-fin` center segments, `52 %` single-strip or trimmed `2×` strips) improves thermal interface conductance over an uncut `100 × 100 mm` block and eliminates wide-plate warp sensitivity.

---

## 2. Measured hardware & `90.0 mm` vertical stack

| Part | Measured dimensions | Notes |
|---|---|---|
| **Lamp (Luxel CLRR-72)** | **Ø 500 × 54 mm** straight-walled cylinder · **Ø 464 mm** flat back · **4 holes at 50 mm from edge** (`R = 200 mm`) | `18 mm` steel skirt, vertical `54 mm` diffuser sides, `Ø 20 mm` center wire hole |
| **PSU: Eurolamp PS-150W** | **214.0 × 52.3 × 27.30 mm** | Bought. Recessed to `1.2 mm` in a **`215.6 × 53.4 mm`** pocket (`31.6 mm` bottom incl. U-clip → `4.4 mm` clear of pan) |
| **Controller: Moes ZLD-RCW** | **90 × 40 × 24 mm** | On hand. Recessed to `1.2 mm` (`28.2 mm` bottom incl. `3.0 mm` U-clip → `7.8 mm` clear of pan) |
| **Heatsink tiles (6 pcs total)** | **100.3 × 100.1 × 18.2 mm**, **16 fins** (`1.45 mm` fin, `~5.1 mm` pitch gap, `2.73 mm` base) | On hand. Split `5+6+5` into **24 radial rays** (`0 %` scrap), `17.5 mm` open air above fins |
| **Thermal tape** | **20.0 mm** wide | On hand. Centered along every radial ray (`52–67 %` single-strip contact) |

---

## 3. Step-by-step hacksaw cutting & 24-ray "Sunburst" layout (all 6 tiles, zero waste)

### Ordered printable cutting sheets (`01 → 04`, follow in order!)

| Order & PDF | Output (`pcs` · size) | Starts from | Explicit prerequisite |
|---|---|---|---|
| **1. `01-cut-type-A.pdf`** ([`cut-01-type-a.md`](cut-01-type-a.md)) | **`8× Type A`** (`5 fins · 29.76 × 100.3 mm`) | **`4` stock `10 × 10 cm` blocks (`#1–#4`)** | **NONE — start here!** Save `4` leftover centers for Sheet 02 |
| **2. `02-cut-type-B.pdf`** ([`cut-02-type-b.md`](cut-02-type-b.md)) | **`4× Type B`** (`6 fins · 38.33 × 100.3 mm`) | Leftover middle strips of **`#1–#4`** | **MUST complete Sheet 01 first** (`0` new saw cuts) |
| **3. `03-cut-type-C.pdf`** ([`cut-03-type-c.md`](cut-03-type-c.md)) | **`8× Type C`** (`5 fins · 29.76 × 49.5 mm`) | **`2` remaining `10 × 10 cm` blocks (`#5–#6`)** | Cross-cut first at `50.15 mm`; save `4` short centers for Sheet 04 |
| **4. `04-cut-type-D.pdf`** ([`cut-04-type-d.md`](cut-04-type-d.md)) | **`4× Type D`** (`6 fins · 38.33 × 49.5 mm`) | Leftover short middle strips of **`#5–#6`** | **MUST complete Sheet 03 first** (`0` new saw cuts) |

![Visual step-by-step hacksaw cutting blueprint: 16-fin valley guide cuts (5+6+5), Group 1 full tiles to Piles A/B, Group 2 halved tiles to Piles C/D, deburring, base masking, painting and thermal tape](images/heatsink-cutting-guide.svg)

All **6 tiles** (`100.3 × 100.1 × 18.2 mm`, **16 fins**) are ripped lengthwise **twice** along empty `~5.1 mm` fin valleys — after **fin 5** and after **fin 11** (`5 + 6 + 5` fins per tile). Only the flat `2.73 mm` aluminum base is cut; neighboring fins guide the blade naturally, **zero fins are sawn**, and there is **0 % scrap**:

1. **Tools needed:** standard hacksaw with a fine **`24–32 TPI` bi-metal blade**, C-clamp + scrap wood board, flat metal file, painter's masking tape (`≥ 38 mm` wide), matte-black spray paint, isopropyl alcohol (IPA), and your `20 mm` blue thermal tape roll.
2. **Group 1 — 4 full tiles (`×4`) → Piles A & B (`8` base-only rip cuts):**
   - Clamp each whole tile **fins UP** onto scrap wood. Add a drop of soapy water or WD-40 along valleys **`5|6`** (`~30 mm` from left edge) and **`11|12`** (`~70 mm`), keep the blade shallow (`~15°`), and rip along the base.
   - Sort into **Pile A (`8×` full 5-fin: `29.76 × 100.3 mm`)** and **Pile B (`4×` full 6-fin: `38.33 × 100.3 mm`)**.
3. **Group 2 — 2 halved tiles (`×2`) → Cross-cut FIRST, then rip → Piles C & D (`2 + 8` cuts):**
   - Wrap painter's tape across the fins to damp vibration and saw **2 whole tiles once crosswise at midpoint (`50.15 mm`)** while they are still rigid (`4` halves of `49.5 × 100.1 mm`).
   - Rip each of the 4 halves twice down valleys `5|6` and `11|12` into **Pile C (`8×` short 5-fin: `29.76 × 49.5 mm`)** and **Pile D (`4×` short 6-fin: `38.33 × 49.5 mm`)**.
4. **Deburr, mask base, paint & tape:** file every sawn bottom edge completely flat, **cover 100 % of every flat underside with painter's tape**, spray the fins matte black (`ε ≈ 0.92`, two light passes), let cure, peel masking, degrease with IPA, and apply **one centered `20.0 mm` thermal tape strip** down every ray (`67 %` contact on Piles `A`/`C`, `52 %` single-strip on `B`/`D`).

![Color-coded 24-ray bonding map (Piles A, B, C, D) and 5-step zero-protractor marking guide using the pan mounting holes and printed carrier](images/sunburst-placement-map.svg)

Angle `0°` points East (`+X`), `90°` North (`+Y`, PSU side), `180°` West (`−X`), `270°` South (`−Y`, Moes side). Orient all fin channels **radially** away from `(0, 0)`:

| Group | Pile & qty | Size (mm) | Angles (`deg`) | Radial span `r_in..r_out` (mm) | Notes |
|---|---|---|---|---|---|
| **Outer N, S, E, W cardinals** | **Pile B (`4×` full 6-fin)** | `38.33 × 100.3` | `90° (N)`, `270° (S)`, `0° (E)`, `180° (W)` | `130..230.3` (N), `124..224.3` (S), `128..228.3` (E/W) | Directly behind PSU, behind Moes, and E/W |
| **Outer E / W flanks & SSE / SSW** | **Pile A (`6×` full 5-fin)** | `29.76 × 100.3` | `±20°, 160°, 200°, 250°, 290°` | `129..229.3` | Clear of standoffs and `R_flat = 232 mm` |
| **SE / SW diagonals** | **Pile A (`2×` full 5-fin)** | `29.76 × 100.3` | `222.5°, 317.5°` | `82.5..182.8` | Flanks Moes cleanly (`+2.4 mm`) & stops `4 mm` from standoffs |
| **Inner N & S hotspot** | **Pile C (`2×` short 5-fin)** | `29.76 × 49.5` | **Horizontal (`0°`)** at `(0, ±48.0)` | `y = ±33.1..±62.9`, `x = ±24.8` | Leaves a **39 × 66 mm** center window (`±23 mm` Y hole offset OK!) |
| **Inner E & W hotspot** | **Pile D (`2×` short 6-fin)** | `38.33 × 49.5` | `0° (E)`, `180° (W)` | `19.5..69.0` | Starts right outside center wire hole |
| **Mid E/W flanks** | **Pile C (`4×` short 5-fin)** | `29.76 × 49.5` | `21°, 159°, -19.5°, 199.5°` | `74.0..123.5` | Cools under PSU flanks & bridges inner-to-outer ring |
| **North NNE / NNW (behind PSU)** | **Pile C (`2×` short 5-fin)** | `29.76 × 49.5` | `71.5°, 108.5°` | `147.0..196.5` | Directly cools steel pan behind PSU ends |
| **NE & NW outer corners** | **Pile D (`2×` short 6-fin)** | `38.33 × 49.5` | `56°, 124°` | `168.0..217.5` | Fills outer corners between PSU (`+2.5 mm`) & standoffs |

- **Mask before painting matte black:** double-check bare undersides are clean before sticking thermal tape, and press every ray against the IPA-cleaned steel pan for ~30 seconds.
- **Off-center lamp wire hole (`±1–2 cm`):** orient the 4-hole pan so the offset runs toward `±Y` (the N/S axis) and it fits right inside the open **`39 × 66 mm` central window** with zero changes (`±23 mm` max Y offset clear). If an offset also leans toward `±X`, simply slide that side's `Inner E/W` (`Pile D`) ray outward or slightly tilt it by eye before sticking.

---

## 4. Monolithic 1-piece black PETG mount, snap-fit clips, cable buses & WAGO dock (`mount/led_lamp_mount.scad`)

The ceiling electronics carrier prints as **one single monolithic piece (`carrier`)** mounted via a **recessed 2-piece M5 ceiling hub cup (`hub_cup`)**, with **100 % 3D-printed snap-fit retention clips (`clip_psu`, `clip_moes`)**, an **integrated 3-gang WAGO 221-412 ceiling dock + flat dovetail keeper bar (`clip_wago`)**, and **12 integrated snap-in cable channels ("bus saddles")** — **zero M3 screws, zero brass inserts, and zero supports**. All **10 production parts** print in **single-color black PETG** on **one Bambu Lab P2S build plate (`plate_all`: `222.4 × 245.1 × 36.0 mm` ≤ `256 × 256 mm`)**, packaged alongside the ceiling hub test coupon, dry-fit silhouette, and spare clip into [`../mount/LedLamp-P2S-PETG.3mf`](../mount/LedLamp-P2S-PETG.3mf) via [`../mount/bambu.json`](../mount/bambu.json), hiding invisibly inside the shaded `36 mm` ceiling gap alongside the matte-black heatsinks (note: 3D/SVG drawings tint PETG blue/teal solely for visual contrast against black aluminum).

![Assembly view: X-truss carrier with recessed Eurolamp PS-150W, Moes ZLD-RCW, 24-ray matte-black sunburst heatsinks, and 4x 36 mm standoffs on the 500 mm pan](images/mount-assembly-iso.png)

![Cross-section: recessed M5 hub_cup into the ceiling box, WAGO dock above heatsinks, snap clips, and 54 mm lamp pan with LED strips inside](images/mount-section-iso.png)

- **Recessed 2-piece M5 ceiling hub cup (`hub_cup`, zero supports):** inside the ceiling's `Ø 52.2 mm` opening, the threaded M5 mounting bar is recessed **`21.8 mm`** deep (slightly off-center at `24/27 mm` and slightly tilted, with 3 fixed rim bolts and 230 V wires beside it). Printing `hub_cup` separately top-down preserves a flat, support-free `carrier` bed face while reaching **`18.0 mm`** up into the ceiling box (`3.8 mm` air gap below the cross-bar so the carrier always pulls flush against plaster). Its narrow **`Ø 20.0 mm`** outer barrel clears the rim bolts and 230 V wires with `14–17 mm` radial margin, a **`45°` (`Ø 20 → 25 mm`) flange** seats flush inside the `7 mm` carrier hub, the **`4.0 mm`** seat floor carries a **`Ø 6.2 → 8.0 mm` conical bore** (`±20°` bolt-tilt clearance while preserving a full `1.8 mm` bearing ring for the **`Ø 9.8 × 1.0 mm`** washer), and the **`Ø 13.6 mm`** well fits any Phillips screwdriver for the **`M5 × 16 mm`** bolt (**`7.2 mm`** thread bite into the steel bar).
- **Zero-creep side-printed U-clips:** instead of vertical snap hooks loaded across Z-layers, each U-clip prints **flat on its side in the XY plane** so continuous PETG perimeter loops wrap around the U-arch and legs. When snapped upward into the carrier's bridged tower windows (`psu_tower_h = 23.0 mm`, `moes_tower_h = 20.0 mm`), the `90°` catch shelves rest solidly on the lower tower bridges in pure compression (`0 %` resting bending creep), while twin vertical guide cheeks constrain any lateral tilt.
- **Integrated 3-gang WAGO 221-412 ceiling dock (`clip_wago` dovetail keeper):** sits beside the South-Left LED arm (`(-56.0, -37.0) mm` in assembly, `12.6 mm` ceiling drop → **`4.9 mm` clear air gap above all `18.5 mm` heatsink fins**). Three open-front pockets (`13.45 × 19.0 × 8.3 mm` slots on a `1.8 mm` ceiling floor, facing inward toward the center wire hole with open `9.45 mm` wire-entry ports and gentle friction ribs) hold **`3× WAGO 221-412`** (`+24 V`, `WW −`, `CW −`) upside-down while terminating rigid **`1.5 mm²` pan buses** into flexible **`0.75–1.0 mm²` (`12–15 cm`) Moes output tails**. A flat-printed `39.8°` support-free dovetail bar (`clip_wago`) slides horizontally inward from the open left edge until its compliant spring nib clicks into the outer rail notch, positively locking all three closed levers without touching any wire.
- **12 integrated snap-in cable channels (`6.4 mm` wide, `45°` support-free retention barbs, `4.5 mm` clear above heatsink fins):**
  - **230 V AC mains (`−X` North-Left arm):** 3 saddles route mains cables away from `24 V` cleanly into PSU `INPUT`.
  - **24 V DC PSU → Moes (`+X` East arms + Hub-Right bypass):** 6 saddles lead `+24 V / 0 V` from PSU `OUTPUT` down the North-Right arm, around the central hub via the Hub-Right bridge saddle (`(+19.5, 0)`), and down the South-Right arm into Moes `INPUT`.
  - **3-wire LED output → WAGO dock / Pan hole (`−X` South-Left arm):** 3 saddles guide the `0.75–1.0 mm²` Moes output tails and pan bus transition along the South-Left arm (`(−19.5, −4)`) straight into the docked `3× WAGO 221-412` and open `39 × 66 mm` center-hole window.

### Printable parts ([`LedLamp-P2S-PETG.3mf`](../mount/LedLamp-P2S-PETG.3mf) — 4 plates on Bambu Lab P2S)

![Production Plate 2: all 10 black PETG parts nested onto one 222.4 x 245.1 mm Bambu Lab P2S bed](images/mount-plate-all.png)

![Plate 1 ceiling test coupon (hub_test): Ø 68 mm test flange with twin 230 V wire notches + recessed M5 hub_cup](images/mount-hub-test.png)

![Plate 3 elevated 36 mm dry-fit jig (fit_template): checks PSU/Moes clip overhang stops and heatsink placement in one step](images/mount-fit-template.png)

| Part (`-Part`) | Qty | Size, mm | Purpose |
|---|---|---|---|
| **`hub_test`** | **1** | **`97.0 × 68.0 × 25.0`** | **Plate 1 (print first!): `Ø 68 mm` ceiling test disc (`7 mm` hub socket + twin `20 mm` 230 V wire slots) + `1× hub_cup` to verify `M5 × 16` + washer clamping on the ceiling box** |
| `carrier` | 1 | `222.4 × 245.1 × 23.0` | Monolithic X-truss ceiling carrier, `1.2 mm` recessed PSU (`215.6 × 53.4 mm` at `+96 mm`) & Moes (`−92 mm`) bays, 6 snap towers, 3-gang WAGO dock, `Ø 20.4→25.4 mm` `45°` central hub socket |
| `hub_cup` | 1 | `25.0 × 25.0 × 25.0` | Support-free recessed M5 cup (`Ø 20 × 18 mm` into ceiling box, `Ø 13.6 mm` well, conical `Ø 6.2→8.0 mm` tilt bore) |
| `clip_psu` | 2 | `65.2 × 27.0 × 12.0` | Side-printed PETG snap U-clip across solid `(INPUT)` / `(OUTPUT)` PSU borders (`3.0 mm` bottom bridge) |
| `clip_moes` | 1 | `52.2 × 24.4 × 12.0` | Side-printed PETG snap U-clip across Moes ZLD-RCW center (`3.0 mm` bottom bridge) |
| `clip_wago` | 1 | `47.6 × 14.5 × 2.1` | Support-free flat `39.8°` dovetail keeper bar with compliant click nib locking all `3× WAGO 221-412` |
| `standoff` | 4 | `16.0 × 16.0 × 36.0` | Sleek `Ø 12 mm` screw sleeve (`Ø 16 mm` beveled ends, `Ø 5.4 mm` bore) at `R = 200 mm` (`9 mm` clear on SE/SW) |
| **`plate_all`** | **1** | **`222.4 × 245.1 × 36.0`** | **Plate 2: all 10 production parts (`1× carrier` + `1× hub_cup` + `2× clip_psu` + `1× clip_moes` + `1× clip_wago` + `4× standoff`) in 1 print job** |
| **`fit_template`** | 1 | `222.4 × 246.7 × 36.0` | Plate 3: lightweight **elevated 3D jig**: `1.2 mm` base silhouette + 4× `36 mm` C-channel pan legs + 6× `22 mm` clip overhang stops (`z = 14 mm`) + 3× saddle/WAGO height pins (`13 / 12.6 mm`); also in [`mount/led_lamp_fit_template.scad`](../mount/led_lamp_fit_template.scad) |

### Bambu Studio plates (`bambu.json` → `LedLamp-P2S-PETG.3mf`)

| Plate | Contents | Time (model / total est.) | Black PETG |
|---|---|---|---|
| 1 | `hub_test` (ceiling test disc + `hub_cup`, print first) | `31m 44s` / `~39 min` | `14.75 g` |
| 2 | `plate_all` (all 10 production parts) | `3h 25m 33s` / `~3h 33m` | `106.80 g` |
| 3 | `fit_template` (`36 mm` dry-fit & heatsink alignment jig) | `58m 58s` / `~1h 06m` | `18.27 g` |
| 4 | `clip_wago` (spare dovetail keeper bar, `100%` infill) | `2m 43s` / `~10 min` | `1.26 g` |

**Fasteners & thermal result:**
- **Zero M3 hardware required** for PSU, Moes or WAGO retention — snaps and dovetail rails lock strictly by printed geometry.
- **Ceiling center bolt:** user's existing **`M5 × 16 mm`** Phillips bolt + **`Ø 9.8 × 1.0 mm`** washer inside `hub_cup` (fastens into the recessed cross-bar with **`7.2 mm`** thread bite and **`3.8 mm`** clearance below the bar).
- **4× ceiling screws + anchors** drilled fresh on site (`Ø 4.5–5.0 mm`, length ~`75–85 mm` through pan and `36 mm` standoffs). *Optional:* `standoff_two_stage = true` adds captive M4 hex pockets for separate pan attachment.
- **Print in single-color black PETG** (`Bambu PETG Basic @BBL P2S 0.4 nozzle`, `0.20 mm` layers, `Arachne` walls, **4 walls** so clip legs, dovetail beams and `hub_cup` are solid perimeters, **25 % gyroid infill**, **supports off**). All P2S slicer settings are pre-embedded in [`../mount/LedLamp-P2S-PETG.3mf`](../mount/LedLamp-P2S-PETG.3mf).
- **Measured live thermal performance:** in production ceiling operation inside the closed diffuser at the default **`60 %` Home Assistant brightness cap**, peak COB strip temperature reaches **`≤ 42 °C`** (full `100 %` Boost remains toggleable in HA when needed; see [`HomeAssistant/docs/living-room-light.md`](../../HomeAssistant/docs/living-room-light.md)).

### Rendering STLs & Bambu Studio 3MF

```powershell
# Rebuilds STLs, PNG views and unified 4-plate LedLamp-P2S-PETG.3mf in LedLamp/mount/out/:
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part hub_test
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part plate_all
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part fit_template
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part clip_wago
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part carrier
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part hub_cup
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part assembly
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part section
```

Copy `LedLamp\mount\out\LedLamp-P2S-PETG.3mf` back to [`LedLamp/mount/LedLamp-P2S-PETG.3mf`](../mount/LedLamp-P2S-PETG.3mf) and validate with `bambu-studio.exe --slice 0` when updating geometry.
