# Ceiling mount and top-side cooling

Because the `500 mm` pan is packed wall-to-wall with COB strip (`~37–40` stripes, `~13.5–14.5 m`, `~95–102 W` LED load), all mains and control electronics move **out of the diffuser** onto the ceiling, while the **back (ceiling-facing side)** of the steel pan carries cut, matte-black aluminum heatsinks in open air.

![Section view: ceiling carrier with Eurolamp PS-150W and Moes ZLD-RCW, air gap, black heatsinks on top of the 500 mm pan, COB strips only inside](images/side-view.svg)

---

## 1. Two-layer architecture

- **Layer 1 — Flush against the ceiling:** a monolithic 3D-printed **PETG carrier** (`229 × 163.1 × 31.5 mm`) holding the **Eurolamp PS-150W** power supply and **Moes ZLD-RCW** Zigbee controller side by side with bolted PETG straps.
  - Both the **perforated lid/sides** of the PSU and its **input/output terminal blocks** remain completely open: the two clamping straps sit strictly across the solid unperforated `(INPUT)` and `(OUTPUT)` label borders (`x = ±79 mm`).
  - Anchored at `(0, 0)` by the **central ceiling bolt + 10 mm washer**, with two optional anti-rotation auxiliary dowel ears (`x = ±105 mm, y = 0`) along the spine.
- **Layer 2 — Suspended below (`64 mm` standoffs):** four 3D-printed **PETG standoffs** at `R = 200 mm` (`50 mm` from the `500 mm` outer edge, `400 mm` across opposite holes) carry the steel pan.
  - Inside the diffuser: **only COB LED strips and 24 V buses** — no PSU shadows, no Zigbee radio attenuation behind metal, and no trapped PSU heat.
  - On top of the steel pan: **12 matte-black aluminum heatsink tiles** bonded with `20 mm` thermal tape, with gravity pressing them against the steel base.

---

## 2. Measured hardware dimensions

| Part | Measured dimensions | Notes |
|---|---|---|
| **Lamp pan (Luxel CLRR-72)** | **Ø 500 mm** OD · **Ø 464 mm** flat back · **4 holes at 50 mm from edge** (`R = 200 mm`) | `15 mm` rolled rim, `~50 mm` total pan + diffuser depth, `Ø 20 mm` center wire hole |
| **PSU: Eurolamp PS-150W** | **214.0 × 50.53 × 27.30 mm** | Bought. Perforated grey metal case, **no threaded mounting holes**, `η = 85%`, `ta = 45 °C`, `tc = 85 °C` |
| **Controller: Moes ZLD-RCW** | **90 × 40 × 24 mm** | On hand. Terminals on both short ends (`V+/V−` in, `V+/WW/CW` out) |
| **Heatsink tiles** | **100.3 × 100.1 × 18.2 mm** | On hand. **17 fins**, `1.45 mm` fin thickness, `4.63 mm` fin gap, `2.73 mm` base plate |
| **Thermal tape** | **20.0 mm** wide | On hand. Blue double-sided thermally conductive tape (2 strips per tile) |

---

## 3. Heatsink cutting and matte-black painting

Two heatsink layouts are modeled in [`mount/led_lamp_mount.scad`](../mount/led_lamp_mount.scad) via the top-level boolean `radiators_under_electronics`:

| Mode | `standoff_h` | Heatsink tiles | Total finned area | Air gap to PSU strap / PSU case |
|---|---|---|---|---|
| **Full Swiss cross (`true`, default)** | **64.0 mm** | **12 tiles:** 4 uncut `100 × 100` center tiles (14 mm chamfer at `(0, 0)`) + 8 outer tiles trimmed to `95 × 100 mm` | `~11.6 dm²` footprint | **`9.7 mm`** to lowest strap · **`14.2 mm`** to PSU |
| Slim perimeter (`false`) | `44.0 mm` | **8 tiles:** 4 top/bottom (`95 × 100 mm`) + 4 left/right wings (`70 × 95 mm`), center left open | `~6.5 dm²` footprint | `~8.2 mm` to pan |

- **Outer clearance:** in the 12-tile Swiss cross, every outer tile corner sits at `R = 227.0 mm` (inside the `232 mm` flat pan back), and every tile clears the four `Ø 26 mm` standoff seats by **`25.9 mm`**.
- **Painting rule:** matte-black paint improves radiative heat transfer (`ε ≈ 0.92` vs `~0.1` for raw aluminum) and hides the heatsinks in the shadow gap above the lamp. **Mask the flat bottom face with painter's tape before spraying** — paint is a thermal insulator, so the `20 mm` thermal tape must stick directly to **bare aluminum** on the heatsink side and **degreased (IPA) steel** on the lamp pan.

---

## 4. 3D-printed PETG mounting system

All structural parts are defined parametrically in [`mount/led_lamp_mount.scad`](../mount/led_lamp_mount.scad) (OpenSCAD + BOSL2). Every printable part lies flat at `z = 0` and prints with **zero supports** on a **Bambu Lab P2S** (`256 × 256 × 256 mm` bed).

### Parts list & hardware

| Part name (`-Part`) | Qty | Size, mm | Purpose |
|---|---|---|---|
| `carrier` | 1 | `229.0 × 163.1 × 31.5` | Ceiling plate + corner guides + 6 M3 nut-pocket pillars + central bolt hub |
| `strap_psu` | 2 | `75.4 × 13.0 × 4.5` | Clamps Eurolamp PS-150W across solid `(INPUT)` and `(OUTPUT)` zones |
| `strap_moes` | 1 | `64.8 × 13.0 × 4.5` | Clamps Moes ZLD-RCW across the center |
| `standoff` | 4 | `32.0 × 32.0 × 64.0` | Suspends pan at `R = 200 mm` (`Ø 32 mm` ceiling flange, `Ø 26 mm` pan seat) |
| `plate_all` | 1 | `229.0 × 220.7 × 64.0` | All 8 parts arranged on a single Bambu Lab P2S plate |

**Fasteners needed:**
- **6× `M3 × 12` screws** + **6× `M3` DIN 934 hex nuts** (slide into the horizontal side-entry slots of the carrier pillars).
- **4× ceiling screws + wall/ceiling anchors** (`Ø 4.5–5.0 mm`, length ~`100–110 mm` to pass through the pan, `64 mm` standoff, and `~35–40 mm` into the ceiling). *Alternative:* set `standoff_two_stage = true` in `.scad` for captive M4 nuts if you prefer screwing standoffs to the ceiling first and hanging the pan separately with short `M4 × 10` bolts.
- **Central ceiling bolt + 10 mm washer** (`ceiling_bolt_d = 6.5 mm` by default; adjust to `8.5 mm` if the existing ceiling bolt is M8). Two optional anti-rotation auxiliary ears (`Ø 4.8 mm`) sit at `x = ±105 mm, y = 0` along the spine.

### Print settings & thermal margin

- **Material:** **PETG** (do not use PLA — PLA softens near ~55 °C).
- **Slicer settings:** `0.4 mm` nozzle, `0.20 mm` layers, **4 perimeters (walls)**, **25 % gyroid infill**, **supports off**.
- **Thermal safety:** at ~65–70 % load (`~100 W` out of `150 W`), the Eurolamp PS-150W dissipates `~17–18 W` with its perforated lid and sides open into the `~10–14 mm` ceiling air gap. Keep an eye on PSU housing temperature and the PETG carrier/standoff seats during the 1-hour enclosed burn-in test (keep PETG comfortably below ~65 °C; the standoff pan face includes a concentric thermal-relief groove to limit conduction from the steel pan).

### Rendering STLs & previews

From the repo root, use the shared OpenSCAD helper:

```powershell
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part plate_all
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part assembly
.\Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part section
```

Output lands in `LedLamp/mount/out/` (git-ignored). Open the generated `.3mf` or `.stl` directly in Bambu Studio.
