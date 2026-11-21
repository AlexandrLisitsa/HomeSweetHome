# Ceiling mount and top-side cooling

Because the `500 × 54 mm` pan is packed wall-to-wall with COB strip (`~37–40` stripes, `~13.5–14.5 m`, `~95–102 W` LED load), all mains and control electronics move **out of the diffuser** onto the ceiling, while the **back (ceiling-facing side)** of the steel pan carries **all 6 existing aluminum heatsinks** cut into a **24-ray 360° radial "Sunburst"** layout — covering every quadrant and the central hotspot uniformly while keeping the lamp just **`90.0 mm` below the ceiling** (`36.0 mm` air gap + `54.0 mm` straight-walled lamp).

![Section view: monolithic 1-piece PETG snap-fit carrier, inner and outer Y sunburst heatsinks radiating directly to the cool ceiling, 36 mm standoffs, 90 mm total drop](images/side-view.svg)

---

## 1. Thermodynamic rationale (360° radial sunburst + open X-truss)

At full output (`~100 W` LED), the steel base dissipates `~70–75 W` (`~510–520 W/m²`), plus `~18 W` from the **Eurolamp PS-150W**:

1. **Thin steel (`0.7 mm`) cannot move heat across large bare zones:** its lateral thermal spreading length is `L_c = sqrt(k·t/h) ≈ 59 mm`. Any uncooled zone wider than `~60 mm` runs noticeably hotter than cooled zones. Splitting the **6 tiles (`100.3 × 100.1 mm`, 17 fins)** into **24 narrow radial rays (`12× 100.3 mm` + `12× 49.5 mm`)** brings the **mean distance from any COB-heated point (`R ≤ 215 mm`) to an aluminum fin down to `8.7 mm`** (`p95 = 31.2 mm`, worst bare spot `47.0 mm < L_c`), compared to `21.2 mm` mean / `127.4 mm` worst spot in a clustered layout.
2. **IR radiation dominates in a `36 mm` gap:** matte-black painted aluminum (`ε ≈ 0.92`) facing a `~22 °C` concrete ceiling radiates `~190 W/m²` directly upward — over half of total cooling.
3. **Balanced off-center placement (`+96 / −92 mm`) with open center & north rim:** pushing **Eurolamp PS-150W** to `y = +96.0 mm` and **Moes ZLD-RCW** to `y = −92.0 mm` opens the **center wire hole (`R = 10..69 mm`)** for 4 inner hotspot rays AND leaves `~102–115 mm` behind PSU (`y = +130..+230 mm`) and Moes (`y = −224..−124 mm`) so full-width North (`90°`, `71.5°`, `108.5°`), NE/NW (`56.5°`, `123.5°`), and South rays surround both components completely.
4. **360° radial fins & X-truss clearance:** every ray's fins align **radially from `(0, 0)`** so warm air convects cleanly outward along ceiling streamlines without dead cross-flow pockets. An open **PETG X-truss** ties both bays to the single central ceiling bolt `(0, 0)`, leaving `x = 0` above the inner N/S heatsink fins unobstructed to radiate straight up.
5. **Single `20 mm` thermal tape strip per ray:** narrowing each strip to `34.08 mm` (6 fins) or `29.71 mm` (5 fins) lets **one centered `20.0 mm` thermal tape strip** cover **59–67 %** of the contact base, improving thermal interface conductance over an uncut `100 × 100 mm` block (`40 %` with two strips) and removing wide-plate warp sensitivity.

---

## 2. Measured hardware & `90.0 mm` vertical stack

| Part | Measured dimensions | Notes |
|---|---|---|
| **Lamp (Luxel CLRR-72)** | **Ø 500 × 54 mm** straight-walled cylinder · **Ø 464 mm** flat back · **4 holes at 50 mm from edge** (`R = 200 mm`) | `18 mm` steel skirt, vertical `54 mm` diffuser sides, `Ø 20 mm` center wire hole |
| **PSU: Eurolamp PS-150W** | **214.0 × 50.53 × 27.30 mm** | Bought. Recessed to `1.2 mm` from ceiling (`31.6 mm` bottom incl. `3.0 mm` U-clip → `4.4 mm` clear of pan) |
| **Controller: Moes ZLD-RCW** | **90 × 40 × 24 mm** | On hand. Recessed to `1.2 mm` (`28.2 mm` bottom incl. `3.0 mm` U-clip → `7.8 mm` clear of pan) |
| **Heatsink tiles (6 pcs total)** | **100.3 × 100.1 × 18.2 mm**, **17 fins** (`1.45 mm` fin, `4.63 mm` gap, `2.73 mm` base) | On hand. Split into **24 radial rays** (`0 %` scrap), `17.5 mm` open air above fins |
| **Thermal tape** | **20.0 mm** wide | On hand. **1 centered strip** along every radial ray (`59–67 %` base contact) |

---

## 3. Hacksaw cutting & 24-ray "Sunburst" layout (all 6 tiles, zero waste)

All **6 tiles** are ripped lengthwise **twice** along empty `4.7 mm` fin valleys — after **fin 6** and after **fin 11** (`6 + 5 + 6` fins per tile, only the `2.73 mm` flat aluminum base is cut; neighboring fins guide the blade, **zero fins are sawn**):

- **4 full-length tiles (`4 × 3 = 12` full rays, `100.3 mm` long):** rip lengthwise into `8× 6-fin` (`34.08 × 100.3 mm`) + `4× 5-fin` (`29.71 × 100.3 mm`).
- **2 halved tiles (`2 × 2 × 3 = 12` short rays, `49.5 mm` long):** first make **1 crosswise cut at midpoint (`49.5 mm`)** on 2 tiles, then rip each half lengthwise twice (`6 + 5 + 6`) into `8× 6-fin` (`34.08 × 49.5 mm`) + `4× 5-fin` (`29.71 × 49.5 mm`).

Angle `0°` points East (`+X`), `90°` North (`+Y`, PSU side), `180°` West (`−X`), `270°` South (`−Y`, Moes side). Orient all fin channels **radially** away from `(0, 0)`:

| Group | Qty & size | Angles (`deg`) | Radial span `r_in..r_out` (mm) | Notes |
|---|---|---|---|---|
| **Outer E / W + flanks** | **6× 6-fin full** (`34.1 × 100.3`) | `0°, ±20°, 180°, 160°, 200°` | `128..228.3` (`0°/180°`), `129..229.3` (flanks) | Clear of standoffs and `R_flat = 232 mm` |
| **Outer N & S cardinals** | **2× 6-fin full** (`34.1 × 100.3`) | `90° (N)`, `270° (S)` | `130..230.3` (N), `124..224.3` (S) | Directly behind PSU (`+4.9 mm`) & Moes |
| **Outer SSE / SSW & SE / SW** | **4× 5-fin full** (`29.7 × 100.3`) | `250°, 290°, 222.5°, 317.5°` | `129..229.3` (`250°/290°`), `82.5..182.8` (diag) | Flanks Moes cleanly (`+2.4 mm`) & stops `≥4 mm` from standoffs |
| **Inner N & S hotspot** | **2× 5-fin short** (`29.7 × 49.5`) | `90° (N)`, `270° (S)` | `12.5..62.0` | Straddles center hole (`+2.5 mm`), under open X-truss |
| **Inner E & W hotspot** | **2× 6-fin short** (`34.1 × 49.5`) | `0° (E)`, `180° (W)` | `19.5..69.0` | Starts right outside center wire hole |
| **Mid E/W flanks** | **2× 5-fin + 2× 6-fin short** | `21°, 159°` (`5-fin`), `-19°, 199°` (`6-fin`) | `74.0..123.5` | Cools under PSU flanks & bridges inner-to-outer ring |
| **North NNE / NNW (behind PSU)** | **2× 6-fin short** (`34.1 × 49.5`) | `71.5°, 108.5°` | `147.0..196.5` | Directly cools steel pan behind PSU ends |
| **NE & NW outer corners** | **2× 6-fin short** (`34.1 × 49.5`) | `56.5°, 123.5°` | `168.0..217.5` | Fills outer corners between PSU & `45°/135°` standoffs |

- **Mask before painting matte black:** deburr cut edges, **cover every flat bottom face completely with painter's tape**, and spray the fin sides matte black (`ε ≈ 0.92`). Peel tape and bond to IPA-cleaned steel using **one centered `20 mm` thermal tape strip** under every ray.

---

## 4. Monolithic 1-piece PETG mount & snap-fit clips (`mount/led_lamp_mount.scad`)

The ceiling electronics carrier prints as **one single monolithic piece (`carrier`)** with **100 % 3D-printed snap-fit retention clips (`clip_psu`, `clip_moes`)** — **zero M3 screws, zero brass inserts, and zero supports**. Every component (**all 8 parts**) nests simultaneously onto **one single Bambu Lab P2S build plate (`plate_all`: `222.4 × 244.1 × 36.0 mm` ≤ `256 × 256 mm`)**:

- **Zero-creep side-printed U-clips:** instead of vertical snap hooks loaded across Z-layers, each U-clip prints **flat on its side in the XY plane** so continuous PETG perimeter loops wrap around the U-arch and legs. When snapped upward into the carrier's bridged tower windows (`psu_tower_h = 23.0 mm`, `moes_tower_h = 20.0 mm`), the `90°` catch shelves rest solidly on the lower tower bridges in pure compression (`0 %` resting bending creep), while twin vertical guide cheeks constrain any lateral tilt.

### Printable parts (single `plate_all` job on Bambu Lab P2S)

| Part (`-Part`) | Qty | Size, mm | Purpose |
|---|---|---|---|
| `carrier` | 1 | `222.4 × 244.1 × 23.0` | Monolithic X-truss ceiling carrier, `1.2 mm` recessed PSU (`+96 mm`) & Moes (`−92 mm`) bays, 6 snap-window towers |
| `clip_psu` | 2 | `63.2 × 27.0 × 12.0` | Side-printed PETG snap U-clip across solid `(INPUT)` / `(OUTPUT)` PSU borders (`3.0 mm` bottom bridge) |
| `clip_moes` | 1 | `52.2 × 24.4 × 12.0` | Side-printed PETG snap U-clip across Moes ZLD-RCW center (`3.0 mm` bottom bridge) |
| `standoff` | 4 | `32.0 × 32.0 × 36.0` | Suspends `Ø 500 mm` pan at `R = 200 mm` (`Ø 32 mm` ceiling flange, `Ø 26 mm` pan seat) |
| **`plate_all`** | **1** | **`222.4 × 244.1 × 36.0`** | **All 8 printed parts (`1× carrier` + `2× clip_psu` + `1× clip_moes` + `4× standoff`) in 1 print job** |

**Fasteners & print settings:**
- **Zero M3 hardware required** for PSU or Moes retention — snaps lock strictly by printed geometry.
- **4× ceiling screws + anchors** (`Ø 4.5–5.0 mm`, length ~`75–85 mm` through pan and `36 mm` standoffs). *Optional:* `standoff_two_stage = true` adds captive M4 hex pockets for separate pan attachment.
- **Central ceiling bolt + 10 mm washer** (`ceiling_bolt_d = 6.5 mm` for M6; use `8.5 mm` for M8), plus 2 optional anti-rotation ceiling dowel bores integrated into the North X-truss arms at `(±34, +40)` mm.
- **Print in PETG** (`0.4 mm` nozzle, `0.20 mm` layers, **4 walls** so clip legs are solid perimeters, **25 % gyroid infill**, **supports off**). During the 1-hour closed full-power check, verify that all 24 rays warm evenly, the PSU stays within `ta = 45 °C` / `tc = 85 °C`, and PETG parts stay comfortably below ~65 °C.

### Rendering STLs & previews

```powershell
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part plate_all
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part carrier
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part clip_psu
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part clip_moes
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part assembly
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part section
```

Output lands in `LedLamp/mount/out/` (git-ignored).
