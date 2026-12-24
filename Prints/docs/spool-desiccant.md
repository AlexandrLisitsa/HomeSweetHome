# Spool desiccant canisters

Perforated silica gel desiccant canisters with flush screw-in finger-grip lids in two ready-to-print sizes for filament spool cores and dry boxes:

1. **Compact `Ø51.0 × 57.6 mm`** (`canister_51` + `lid_51`) — exact outer dimensions for Ø52+ × 58.6+ mm spool bores or compact containers.
2. **SUNLU Gen 3 `Ø54.0 × 64.0 mm`** (`canister_54` + `lid_54`) — sized for a Ø55 × 65 mm SUNLU Gen 3 / Bambu Lab 1 kg reusable spool core (`1.0 mm` diametral & axial clearance).

Model: [`SpoolDesiccant/spool_desiccant.scad`](../SpoolDesiccant/spool_desiccant.scad) (OpenSCAD + BOSL2 `std.scad` & `threading.scad`)
Ready-to-print project: [`SpoolDesiccant/SpoolDesiccant-P2S-PLA.3mf`](../SpoolDesiccant/SpoolDesiccant-P2S-PLA.3mf)

## Comparison & sizing

| Feature | Compact (`*_51`) | SUNLU Gen 3 (`*_54`) | Notes |
|---|---|---|---|
| External size (`outer_d × total_h`) | `Ø51.0 × 57.6 mm` | `Ø54.0 × 64.0 mm` | Exact final dimensions, `0.4 mm` outer chamfers |
| Inner bore (`inner_d`) | `48.6 mm` | `51.6 mm` | `1.2 mm` side wall, `2.0 mm` floor |
| Side perforations (`dia_w`) | `1.45 mm` (`46 × 24` grid) | `1.45 mm` (`48 × 27` grid) | Staggered 45° diamonds (holds 2–4 mm beads) |
| Bottom slots (`slot_w`) | `1.40 mm` (`6` rings) | `1.40 mm` (`7` rings) | Concentric arc slots with `1.4 mm` ribs & spokes |
| Screw lid (`thread_d × lid_h`) | `Ø47.0 × 6.0 mm` (`41.0 mm` pocket) | `Ø50.0 × 6.0 mm` (`44.0 mm` pocket) | 45° trapezoidal thread (`pitch = 2.5 mm`, `$slop = 0.12`) |
| Internal capacity | `~91 cm³` (`~63–66 g` beads) | `~116 cm³` (`~80–84 g` beads) | Orange indicating silica gel beads |

- **Support-free:** 45° diamond mesh, 45° trapezoidal threads, and a `~49°` internal neck transition ramp print cleanly without supports.

## Plates and printing (Bambu Lab P2S, 0.4 mm nozzle)

Generated via [`tools/scad_render.ps1`](../tools/scad_render.ps1) + [`tools/bambu_3mf.py`](../tools/bambu_3mf.py) from [`SpoolDesiccant/bambu.json`](../SpoolDesiccant/bambu.json) and validated with `bambu-studio.exe --slice 0` (`0.16mm High Quality @BBL P2S`, `Generic PLA @BBL P2S`, `220 °C` nozzle, `55 °C` Textured PEI bed, `12 mm³/s` max volumetric flow, **2 `0.42 mm` Arachne walls**, **6 top / 4 bottom shells**, **15% gyroid infill**, `60 mm/s` outer wall, **precise outer wall**, **arc fitting**, **no supports**, **no brim**).

| Plate | Contents | Est. time (P2S) | PLA usage |
|---|---|---|---|
| **Plate 1** | `canister_51` + `lid_51` (`Ø51.0 × 57.6 mm`) | `2h 31m 26s` | `18.76 g` (`6.29 m`) |
| **Plate 2** | `canister_54` + `lid_54` (`Ø54.0 × 64.0 mm` SUNLU Gen 3) | `2h 58m 20s` | `21.25 g` (`7.12 m`) |
| **Plate 3** | Batch: `4× canister_51` + `4× lid_51` (`Ø51.0 × 57.6 mm`) | `9h 45m 31s` | `75.05 g` (`25.16 m`) |
| **Plate 4** | Combined: both `51×57.6` and `54×64` canisters + lids | `5h 22m 55s` | `40.01 g` (`13.42 m`) |

- **Material note:**
  - **PLA** is configured in `SpoolDesiccant-P2S-PLA.3mf` for ambient dry boxes, vacuum bags, and unheated AMS storage.
  - **PETG, ABS, or ASA** is required if you leave the canister inside a spool during active heated filament drying (`55–70 °C`).

## Custom & other SUNLU spool sizes

To render a one-off custom outer diameter/height using the generic `canister` / `lid` targets, pass `-D` overrides to OpenSCAD (or change `sunlu_spool_id` / `compact_outer_d` at the top of [`spool_desiccant.scad`](../SpoolDesiccant/spool_desiccant.scad)):

| SUNLU 1 kg generation | Spool core Ø (`sunlu_spool_id`) | Resulting `outer_d` (`-1.0 mm`) |
|---|---|---|
| Gen 3 (new reusable, Ø200 mm) | `55.0 mm` | `54.0 mm` |
| Gen 2 (reusable plastic, Ø195 mm) | `63.0 mm` | `62.0 mm` |
| Gen 1 (older solid/cutout plastic) | `72.5 mm` | `71.5 mm` |

## Tuning after the first print

| Symptom | Parameter |
|---|---|
| Lid threads too tight or loose | `thread_slop` (`0.12`, adds `4 × thread_slop` diametral clearance) |
| Smaller silica beads (< 2 mm) try to wedge in holes | `dia_w` (`1.45`) and `slot_w` (`1.4`) |
| Canister slides too loosely or tightly in SUNLU spool | `spool_gap` (`1.0`) or `compact_outer_d` (`51.0`) |

## Render parts

| Part names | What they are |
|---|---|
| `canister_51`, `lid_51` | Compact `Ø51.0 × 57.6 mm` canister and `Ø47.0 × 6.0 mm` flush lid |
| `canister_54`, `lid_54` | SUNLU Gen 3 `Ø54.0 × 64.0 mm` canister and `Ø50.0 × 6.0 mm` flush lid |
| `canister`, `lid` | Custom-size canister and lid driven by `outer_d` and `total_h` |
| `assembly`, `assembly_51`, `assembly_54` | Side-by-side comparison, compact assembly, and SUNLU assembly inside ghost spool |
| `section_51`, `section_54` | Vertical `Y = 0` cross-section cutaways of each size with lid seated |
