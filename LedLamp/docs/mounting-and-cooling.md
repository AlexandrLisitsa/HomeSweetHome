# Ceiling mount and top-side cooling

Because the `500 × 54 mm` pan is packed wall-to-wall with COB strip (`~37–40` stripes, `~13.5–14.5 m`, `~95–102 W` LED load), all mains and control electronics move **out of the diffuser** onto the ceiling, while the **back (ceiling-facing side)** of the steel pan carries **all 6 existing aluminum heatsinks** in open air — arranged strictly **around** the ceiling carrier so the lamp hugs the ceiling at just **`90.0 mm` total drop** (`36.0 mm` air gap + `54.0 mm` straight-walled lamp).

![Section view: ultra-low recessed ceiling carrier with Eurolamp PS-150W and Moes ZLD-RCW, 36 mm standoffs, 6 black heatsinks flanking center, straight-walled 500 x 54 mm lamp, 90 mm total ceiling drop](images/side-view.svg)

---

## 1. Why `90.0 mm` total drop (`36 mm` gap + `54 mm` lamp)

Mounting heatsinks directly underneath the `27.3 mm` power supply would push the lamp down to `~118 mm` below the ceiling (`64 mm` standoffs + `54 mm` lamp). Placing the **6 heatsinks** in a ring **around** the central carrier eliminates vertical overlap and lets the lamp rise **`28 mm` higher** — within ~3 mm of the physical thickness of the Eurolamp PS-150W itself:

- **Layer 1 — Recessed flush against the ceiling:** the monolithic **PETG carrier** (`229.0 × 159.0 × 28.7 mm`) recesses both the **Eurolamp PS-150W** and **Moes ZLD-RCW** down to a **`1.2 mm`** perimeter lip with open central ceiling cutouts, and clamps them with **`3.0 mm`** slim straps using **flush 90° countersunk `M3 × 10` screws**.
  - Lowest point of the ceiling assembly = `1.2 mm` shelf + `27.5 mm` PSU bay + `3.0 mm` flush strap = **`31.7 mm`** from the ceiling.
  - Both the **perforated lid/sides** of the PSU and its **input/output terminal blocks** remain 100 % unobstructed (`x = ±79 mm` straps land strictly on the solid `(INPUT)` and `(OUTPUT)` borders).
  - Anchored at `(0, 0)` by the **central ceiling bolt + 10 mm washer**, with two optional anti-rotation auxiliary dowel ears (`x = ±105 mm, y = 0`) along the spine.
- **Layer 2 — Suspended `36.0 mm` below ceiling:** four **PETG standoffs** (`Ø 32 / 26 mm × 36.0 mm`) at `R = 200 mm` (`50 mm` from the `500 mm` outer edge, `400 mm` across opposite holes) suspend the stripped steel pan.
  - Clearance from pan top to lowest PSU strap = **`4.3 mm`** (`7.5 mm` air gap between the perforated PSU cover and the steel pan).
  - Inside the diffuser: **only COB LED strips and 24 V buses** — no PSU shadows, no Zigbee radio attenuation behind metal, and no trapped PSU heat.
  - Lowest point of the straight-walled `54 mm` lamp = `36.0 + 54.0 =` **`90.0 mm`** below the ceiling.

---

## 2. Measured hardware dimensions

| Part | Measured dimensions | Notes |
|---|---|---|
| **Lamp (Luxel CLRR-72)** | **Ø 500 × 54 mm** straight-walled cylinder · **Ø 464 mm** flat back · **4 holes at 50 mm from edge** (`R = 200 mm`) | `18 mm` steel skirt, vertical `54 mm` diffuser sides, `Ø 20 mm` center wire hole |
| **PSU: Eurolamp PS-150W** | **214.0 × 50.53 × 27.30 mm** | Bought. Perforated grey metal case, **no threaded mounting holes**, `η = 85%`, `ta = 45 °C`, `tc = 85 °C` |
| **Controller: Moes ZLD-RCW** | **90 × 40 × 24 mm** | On hand. Terminals on both short ends (`V+/V−` in, `V+/WW/CW` out) |
| **Heatsink tiles (6 pcs total)** | **100.3 × 100.1 × 18.2 mm**, **17 fins** (`1.45 mm` fin, `4.63 mm` gap, `2.73 mm` base) | On hand. Exact count: **6 tiles**, zero additional purchases |
| **Thermal tape** | **20.0 mm** wide | On hand. Blue double-sided thermally conductive tape |

---

## 3. Exact 6-tile zero-waste heatsink cutting & painting plan

All **6 existing tiles** sit around the `229 × 159 mm` carrier footprint with **zero vertical overlap**, **`17.5 mm` open air above every fin tip**, **`25.6+ mm` clearance** around all four `Ø 26 mm` standoffs, and `R_max = 216.2 mm` well inside the `232 mm` flat back:

| Zone | Qty & cut | Size, mm | Position on pan top |
|---|---|---|---|
| **Top (`+Y`)** | **2× uncut** tiles (17 fins each) | `100.1 × 100.3` | `x = ±(2.5 .. 102.6)`, `y = +86.0 .. +186.3` (`6 mm` clear of carrier) |
| **Bottom (`−Y`)** | **2× uncut** tiles (17 fins each) | `100.1 × 100.3` | `x = ±(2.5 .. 102.6)`, `y = −185.3 .. −85.0` (`6 mm` clear of carrier) |
| **Upper wings (`±X, +Y`)** | **2× 8-fin halves** (from 2 ripped tiles) | `~46.0 × 100.3` | `\|x\| = 138.0 .. 184.0`, `y = +2.5 .. +102.8` (`23.5 mm` clear of carrier ends) |
| **Lower wings (`±X, −Y`)** | **2× 9-fin halves** (other half of the 2 ripped tiles) | `~52.2 × 100.3` | `\|x\| = 138.0 .. 190.2`, `y = −102.8 .. −2.5` (`23.5 mm` clear of carrier ends) |

- **Only two straight cuts total:** take 2 of the 6 tiles and saw each one lengthwise **down the empty `4.7 mm` valley between fin 8 and fin 9** (cutting only the `2.73 mm` flat aluminum base). Zero fins sawn, zero aluminum wasted, and all 8 resulting pieces fit cleanly with fins running vertically for convective airflow.
- **Mask before painting matte black:** matte-black paint increases radiative cooling (`ε ≈ 0.92` vs `~0.1` for raw aluminum) and hides the tiles in the narrow `36 mm` shadow gap. **Cover every flat bottom face completely with painter's tape before spraying** — paint insulates heat, so the `20 mm` thermal tape must bond directly to **bare aluminum** on the heatsinks and **IPA-cleaned steel** on the lamp pan.

---

## 4. 3D-printed PETG mounting system

All structural parts are defined parametrically in [`mount/led_lamp_mount.scad`](../mount/led_lamp_mount.scad) (OpenSCAD + BOSL2). Every printable part lies flat at `z = 0` and prints with **zero supports** on a **Bambu Lab P2S** (`256 × 256 × 256 mm` bed).

### Parts list & hardware

| Part name (`-Part`) | Qty | Size, mm | Purpose |
|---|---|---|---|
| `carrier` | 1 | `229.0 × 159.0 × 28.7` | Recessed `1.2 mm` PSU & Moes bays + corner guides + 6 M3 nut pillars + central bolt hub |
| `strap_psu` | 2 | `75.4 × 13.0 × 3.0` | Flush countersunk clamps across solid `(INPUT)` / `(OUTPUT)` PSU ends |
| `strap_moes` | 1 | `64.8 × 13.0 × 3.0` | Flush countersunk clamp across Moes ZLD-RCW center |
| `standoff` | 4 | `32.0 × 32.0 × 36.0` | Suspends `Ø 500 mm` pan at `R = 200 mm` (`Ø 32 mm` ceiling flange, `Ø 26 mm` pan seat) |
| `plate_all` | 1 | `229.0 × 216.0 × 36.0` | All 8 parts laid out on a single Bambu Lab P2S build plate |

**Fasteners needed:**
- **6× `M3 × 10` 90° countersunk screws** (`DIN 965` or `DIN 7991`, heads sit flush inside the `3.0 mm` straps) + **6× `M3` DIN 934 hex nuts** (slipped into the horizontal side-entry slots of the carrier pillars).
- **4× ceiling screws + wall/ceiling anchors** (`Ø 4.5–5.0 mm`, length ~`75–85 mm` to pass through the pan, `36 mm` standoff, and `~35–45 mm` into the ceiling). *Alternative:* set `standoff_two_stage = true` in `.scad` for captive M4 nuts if you prefer bolting the pan on separately with short `M4 × 10` bolts.
- **Central ceiling bolt + 10 mm washer** (`ceiling_bolt_d = 6.5 mm` by default; adjust to `8.5 mm` if the ceiling bolt is M8). Two optional anti-rotation dowel ears (`Ø 4.8 mm`) sit at `x = ±105 mm, y = 0` along the spine.

### Print settings & thermal check

- **Material:** **PETG** (do not use PLA — PLA softens near ~55 °C).
- **Slicer settings:** `0.4 mm` nozzle, `0.20 mm` layers, **4 perimeters (walls)**, **25 % gyroid infill**, **supports off**.
- **Thermal burn-in check:** during the 1-hour closed test at full power, check both the PSU housing temperature (`ta = 45 °C` / `tc = 85 °C`) and the center of the steel pan directly beneath the PSU (`7.5 mm` air gap) as well as the PETG carrier/standoff seats (keep PETG below ~65 °C). Note that in normal living-room use (`~3000 lm` dimmed to ~40 % of the `~7500–8300 lm` max), total heat dissipation drops below half.

### Rendering STLs & previews

From the repo root, use the shared OpenSCAD helper:

```powershell
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part plate_all
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part assembly
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part section
```

Output lands in `LedLamp/mount/out/` (git-ignored). Open `led_lamp_mount-plate_all.3mf` or individual STLs directly in Bambu Studio.
