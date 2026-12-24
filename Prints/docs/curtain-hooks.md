# Curtain hooks

Parametric PETG spring-clasp ("sponka") curtain hooks tailored to fit already-printed **Ø50 mm ID / 2.0 mm thick** curtain rings ([`CurtainRing_hole50mm_hook7_2mm.stl`](../CurtainHooks/CurtainRing_hole50mm_hook7_2mm.stl)).

Model: [`CurtainHooks/curtain_hooks.scad`](../CurtainHooks/curtain_hooks.scad) (OpenSCAD + BOSL2 `std.scad`)
Ready-to-print project: [`CurtainHooks/CurtainHooks-P2S-PETG.3mf`](../CurtainHooks/CurtainHooks-P2S-PETG.3mf)

## Why the stock hook did not fit

The MakerWorld `Curtain hooks ~ 28 mm` model (`curtain_hook_WarVad.3mf`) was sized for thin wire/stamped metal curtain rings, whereas the printed `CurtainRing_hole50mm_hook7_2mm.stl` ring has a rectangular **3.50 × 2.00 mm** bottom eyelet bridge (`4.03 mm` diagonal) beneath an **Ø7.00 mm** eyelet hole:

| Interface | Printed ring (`CurtainRing_hole50mm_hook7_2mm.stl`) | Original WarVad 28 mm hook | Redesigned hook (`curtain_hooks.scad`) |
|---|---|---|---|
| Entry throat gap | `2.00 mm` ring thickness | `1.85 mm` (`-0.15 mm` interference) | **`2.61 mm`** (`+0.61 mm` nominal, `< 3.50 mm` anti-slip) |
| Top hook cavity | `3.50 × 2.00 mm` bar (`4.03 mm` diag) | `Ø3.91 mm` (`3.35 mm` vert. play, binds) | **`Ø5.40 mm`** (`5.25 mm` vert. play, rotates 360°) |
| Hook tip passing eyelet hole | `Ø7.00 mm` hole | `2.0 × 2.5 mm` (`3.18 mm` diag) | **`2.10 × 2.60 mm`** (`3.34 mm` diag) |
| Overall hook size | — | `28.0 × 15.7 × 2.50 mm` | **`29.8 × 14.7 × 2.60 mm`** |

## Key parameters

| Parameter | mm | Notes |
|---|---|---|
| `cavity_d` | `5.40` | Top cavity diameter; fits `3.50 × 2.00 mm` bridge at any angle even with `+0.30 mm` FDM tolerance |
| `arch_w` | `2.10` | Top arch & rounded tip width (`4` Arachne walls = solid PETG) |
| `arch_tip_ang` | `195°` | Downward anti-slip beak (entry gap `2.61 mm` to sloping neck) |
| `hook_t` | `2.60` | Total Z thickness (`0.20` initial + `15 × 0.16 mm` layers) |
| `web_t` | `0.68` | Rear catch-pocket backing web (`0.20 + 3 × 0.16 mm`) |
| `arm_tip_z` | `1.20` | Spring-arm Z thickness along clasp; leaves `0.72 mm` vertical catch-lip lock (`2.60 - 0.68 - 1.20`) |
| `arm_gap` | `1.50` | Nominal open spring-arm clearance (`>= 1.35 mm` at `Y = 16.0 mm`) so arm never fuses to catch lip |

## Plates and printing (Bambu Lab P2S, 0.4 mm nozzle)

Generated via [`tools/scad_render.ps1`](../tools/scad_render.ps1) + [`tools/bambu_3mf.py`](../tools/bambu_3mf.py) from [`CurtainHooks/bambu.json`](../CurtainHooks/bambu.json) and validated with `bambu-studio.exe --slice 0` (`0.16mm High Quality @BBL P2S`, `Bambu PETG Basic @BBL P2S 0.4 nozzle`, **4 Arachne walls**, **5 top/bottom shells**, **25% gyroid infill**, **`0.15 mm` elephant-foot compensation**, **no supports**, **no brim**).

| Plate | Contents | Est. time (P2S) | PETG filament |
|---|---|---|---|
| **Plate 1** | 2 test hooks (print and snap-test on a ring first) | `10m 55s` | `0.95 g` |
| **Plate 2** | 20 hooks (`5 × 4` grid, individual objects for Skip Object) | `42m 11s` | `9.52 g` |
| **Plate 3** | 40 hooks (`8 × 5` grid, individual objects for Skip Object) | `1h 17m 8s` | `19.03 g` |

- **Material:** **PETG** (required so the living spring arm flexes cleanly into the catch pocket without permanent creep or snapping; avoid brittle standard PLA).

## Tuning after the test pair

| Symptom | Parameter |
|---|---|
| Hook feels tight sliding onto the `2.00 mm` ring bridge | Increase `neck_p0`/`neck_p1` downward by `0.2–0.3 mm` (widens entry throat) |
| Spring arm latches too stiffly or loosely | Adjust `arm_w_tip` (`1.45`) or `arm_tip_z` (`1.20`) |
| Arm tip tries to fuse toward the catch lip on first layer | Increase `arm_gap` (`1.50`) or `elefant_foot_compensation` |

## Render parts

| Part names | What they are |
|---|---|
| `hook` | Single printable hook in flat bed orientation (`Z = 0` on bed) |
| `assembly` | Fit check with hook hanging on [`CurtainRing_hole50mm_hook7_2mm.stl`](../CurtainHooks/CurtainRing_hole50mm_hook7_2mm.stl) |
| `section` | Top hook head with `3.50 × 2.00 mm` eyelet bar seated in cavity and passing through the `2.61 mm` throat |
