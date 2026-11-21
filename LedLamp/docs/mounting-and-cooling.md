# Ceiling mount and top-side cooling

Because the `500 × 54 mm` pan is packed wall-to-wall with COB strip (`~37–40` stripes, `~13.5–14.5 m`, `~95–102 W` LED load), all mains and control electronics move **out of the diffuser** onto the ceiling, while the **back (ceiling-facing side)** of the steel pan carries **all 6 existing aluminum heatsinks** in open air — split into **12 narrow strips** focused directly on the central hotspot while keeping the lamp just **`90.0 mm` below the ceiling** (`36.0 mm` air gap + `54.0 mm` straight-walled lamp).

![Section view: off-center PSU and Moes at opposite rim chords, open center heatsinks radiating directly upward to the cool ceiling, 36 mm standoffs, 90 mm total drop](images/side-view.svg)

---

## 1. Thermodynamic rationale (why center heatsinks + edge electronics)

At full output (`~100 W` LED), the steel base dissipates `~70–75 W` (`~520 W/m²`), plus `~18 W` from the **Eurolamp PS-150W**:

1. **Thin steel (`0.7 mm`) cannot move center heat to the rim:** its lateral thermal spreading length is `L_c = sqrt(k·t/h) ≈ 59 mm`. Heatsinks placed only around the rim leave the central hotspot nearly uncooled.
2. **IR radiation dominates in a `36 mm` gap:** matte-black painted aluminum (`ε ≈ 0.92`) facing a `~22 °C` concrete ceiling radiates `~190 W/m²` directly upward — over half of total cooling. Putting the PSU and a solid PETG plate above the center with a `7.5 mm` gap traps stagnant air (`Ra ≈ 640 ≪ 1708`) and blocks radiation from the hottest spot.
3. **Edge-mounted electronics + two-piece V-truss carrier:** pushing **Eurolamp PS-150W** to the `+Y` rim chord (`y = +126 mm`, fresh `22 °C` intake air) and **Moes ZLD-RCW** to the opposite `-Y` chord (`y = -136 mm`, `215 mm` from PSU heat, strong Zigbee RF) leaves **the entire central hotspot open to radiate directly to the ceiling**. Only narrow `7 mm` PETG truss beams meet on the central bolt `(0, 0)`, passing **`10.5 mm` above** the center heatsink fins.
4. **Splitting 6 tiles into 12 strips beats whole `100 × 100` squares:**
   - Across a `12–20 mm` steel gap between two aluminum strips, lateral temperature rise in `0.7 mm` steel is `< 0.8 °C`, so 12 spaced strips keep the pan nearly isothermal while covering almost the entire active area.
   - A `10 mm` plenum between the center strips and rim wings resets the thermal boundary layer and feeds cool side air into the hotspot, while a **`20 mm` central chimney** over `(0, 0)` vents warm center air and passes the 24 V + PE leads cleanly.
   - Each `46–52 mm` strip takes **two parallel strips of `20 mm` thermal tape** (`40 mm` total = **77–87 % base contact area**, roughly halving interface thermal resistance compared to `40 %` on an uncut tile).

---

## 2. Measured hardware & `90.0 mm` vertical stack

| Part | Measured dimensions | Notes |
|---|---|---|
| **Lamp (Luxel CLRR-72)** | **Ø 500 × 54 mm** straight-walled cylinder · **Ø 464 mm** flat back · **4 holes at 50 mm from edge** (`R = 200 mm`) | `18 mm` steel skirt, vertical `54 mm` diffuser sides, `Ø 20 mm` center wire hole |
| **PSU: Eurolamp PS-150W** | **214.0 × 50.53 × 27.30 mm** | Bought. Recessed to `1.2 mm` from ceiling (`31.7 mm` bottom incl. `3.0 mm` strap → `4.3 mm` clear of pan) |
| **Controller: Moes ZLD-RCW** | **90 × 40 × 24 mm** | On hand. Recessed to `1.2 mm` (`28.2 mm` bottom incl. strap → `7.8 mm` clear of pan) |
| **Heatsink tiles (6 pcs total)** | **100.3 × 100.1 × 18.2 mm**, **17 fins** (`1.45 mm` fin, `4.63 mm` gap, `2.73 mm` base) | On hand. Ripped once lengthwise into **12 strips** (`6× 8-fin` + `6× 9-fin`), `17.5 mm` open air above fins |
| **Thermal tape** | **20.0 mm** wide | On hand. **2 strips side by side** per cut heatsink strip |

---

## 3. Hacksaw cutting & layout of all 6 tiles (12 strips, zero waste)

Make **6 straight lengthwise cuts** with a hacksaw — one down the empty `4.7 mm` valley between **fin 8 and fin 9** on each of the 6 tiles. Only the `2.73 mm` flat aluminum base is cut; neighboring fins guide the blade, **zero fins are sawn**, and there is **zero scrap**. Result: **`6× 8-fin` strips (`~46.0 × 100.3 mm`)** and **`6× 9-fin` strips (`~52.2 × 100.3 mm`)**.

| Zone | Strips used | Fin direction | Center `(x, y)` in mm | Notes & clearances |
|---|---|---|---|---|
| **Hot center Row 1 (`+Y`)** | **2× 8-fin** (`46.0 × 100.3`) | Along **X** | `(±60.15, +60.0)` | `y = +37..+83`, `6.3 mm` clear of PSU inner pillar, `20 mm` center chimney |
| **Hot center Row 2 (center)** | **2× 9-fin** (`52.2 × 100.3`) | Along **X** | `(±60.15, 0.0)` | `y = −26.1..+26.1`, straddles `(0, 0)` center wire hole (`±10 mm`) |
| **Hot center Row 3 (`−Y`)** | **2× 8-fin** (`46.0 × 100.3`) | Along **X** | `(±60.15, −62.0)` | `y = −85..−39`, `12.9 mm` channel to Row 2, `19.6 mm` clear of Moes |
| **Upper rim wings (`+Y`)** | **2× 8-fin** (`46.0 × 100.3`) | Along **X** | `(±170.45, +31.0)` | `\|x\| = 120.3..220.6` (`10 mm` reset plenum from center), `R_max = 227.1 mm` |
| **Lower rim wings (`−Y`)** | **2× 9-fin** (`52.2 × 100.3`) | Along **X** | `(±170.45, −34.1)` | `16 mm` channel between wings, `R_max = 228.7 mm`, `>68 mm` clear of standoffs |
| **Lower flanks (beside Moes)** | **2× 9-fin** (`52.2 × 100.3`) | Along **Y** | `(±87.09, −146.15)` | `\|x\| = 61..113.2` (`9.5 mm` clear of Moes), `15.2 mm` clear of standoffs |

- **Mask before painting matte black:** deburr cut edges, **cover every flat bottom face completely with painter's tape**, and spray the fin tops matte black (`ε ≈ 0.92`). Remove masking tape and bond to IPA-cleaned steel using **two parallel `20 mm` thermal tape strips** under each strip.

---

## 4. 3D-printed two-piece PETG mount (`mount/led_lamp_mount.scad`)

Because the PSU and Moes sit at opposite edges of the `500 mm` pan while still clamping onto the **single central ceiling bolt `(0, 0)`**, the PETG ceiling carrier splits into two **zero-support** flat-printed halves (`carrier_psu` and `carrier_moes`) that interlock via a full-height keyed S-joint at `(0, 0)` and are locked down by a `hub_collar` (`Ø 30 × 2.5 mm`) under the `10 mm` washer + bolt head.

### Printable parts (`Bambu Lab P2S`, `256 × 256 mm` bed)

| Part (`-Part`) | Qty | Size, mm | Purpose |
|---|---|---|---|
| `carrier_psu` | 1 | `229.0 × 195.5 × 28.7` | Recessed `1.2 mm` PSU bay at `+Y` chord (`y = +126 mm`), V-truss to `(0, 0)`, 4 M3 pillars |
| `carrier_moes` | 1 | `103.0 × 198.5 × 25.2` | Recessed `1.2 mm` Moes bay at `−Y` chord (`y = −136 mm`), spine beam to `(0, 0)`, 2 M3 pillars |
| `hub_collar` | 1 | `30.0 × 30.0 × 2.5` | Bridges both interlocking halves under the steel washer + central ceiling bolt |
| `strap_psu` | 2 | `75.4 × 13.0 × 3.0` | Flush countersunk clamps across solid `(INPUT)` / `(OUTPUT)` PSU borders |
| `strap_moes` | 1 | `64.8 × 13.0 × 3.0` | Flush countersunk clamp across Moes ZLD-RCW center |
| `standoff` | 4 | `32.0 × 32.0 × 36.0` | Suspends `Ø 500 mm` pan at `R = 200 mm` (`Ø 32 mm` ceiling flange, `Ø 26 mm` pan seat) |
| **`plate_1_psu`** | 1 | `229.0 × 217.0 × 36.0` | Plate 1: `carrier_psu` + `2× strap_psu` + `4× standoff` + `hub_collar` |
| **`plate_2_moes`** | 1 | `134.0 × 198.5 × 25.2` | Plate 2: `carrier_moes` + `strap_moes` |

**Fasteners & print settings:**
- **6× `M3 × 10` 90° countersunk screws** (`DIN 965` / `DIN 7991`, flush inside `3.0 mm` straps) + **6× `M3` DIN 934 hex nuts**.
- **4× ceiling screws + anchors** (`Ø 4.5–5.0 mm`, length ~`75–85 mm` through pan and `36 mm` standoffs). *Optional:* `standoff_two_stage = true` adds captive M4 pockets for separate pan attachment.
- **Central ceiling bolt + 10 mm washer** (`ceiling_bolt_d = 6.5 mm` for M6; use `8.5 mm` for M8), plus 3 optional anti-rotation ceiling dowel ears at `(±79, +173.5)` and `(0, −176.5)`.
- **Print in PETG** (`0.4 mm` nozzle, `0.20 mm` layers, **4 walls**, **25 % gyroid infill**, **supports off**). During the 1-hour closed full-power check, verify that all 12 heatsink strips warm evenly, the PSU stays within `ta = 45 °C` / `tc = 85 °C`, and PETG parts stay comfortably below ~65 °C.

### Rendering STLs & previews

```powershell
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part plate_1_psu
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part plate_2_moes
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part assembly
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part section
```

Output lands in `LedLamp/mount/out/` (git-ignored).
