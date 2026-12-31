# Zigbee dongle cabinet wall case

One-piece, support-free vertical slide-in PLA holster for the **SONOFF Zigbee 3.0 USB Dongle Plus (`ZBDongle-P`)**, designed to stick to a cabinet wall with double-sided mounting tape (3M VHB, foam tape, or Command strip). The dongle slides in from the top with its SMA antenna pointing up and its USB extension cable exiting through a wide centered bottom slot, so the dongle can be lifted out upward without detaching the case from the cabinet.

- Model: [`ZigbeeDongleCase/zigbee_dongle_case.scad`](../ZigbeeDongleCase/zigbee_dongle_case.scad) (OpenSCAD + BOSL2 `std.scad`)
- Ready-to-print project: [`ZigbeeDongleCase/ZigbeeDongleCase-P2S-PLA.3mf`](../ZigbeeDongleCase/ZigbeeDongleCase-P2S-PLA.3mf)

## Device compatibility & sizing

Sized specifically for the **SONOFF `ZBDongle-P`** (TI CC2652P aluminum shell, `87.0 × 25.5 × 13.5 mm` overall including USB-A plug and SMA bulkhead; `~65.0 mm` aluminum body).

| Feature | Dimension | Notes |
|---|---|---|
| Outer case (`outer_w × outer_d × total_h`) | `31.4 × 19.6 × 65.0 mm` | Rounded front (`r = 3.2 mm`), chamfered back (`0.8 mm`) & top/bottom (`0.6 / 0.5 mm`) |
| Inner cavity (`cav_w × cav_d × cav_h`) | `26.2 × 14.2 × 62.0 mm` | `fit_gap = 0.35 mm` per side, `cav_r = 0.8 mm` corners, `0.9 mm` 45° top entry funnel |
| Wall thicknesses (`back / side / front`) | `3.0 / 2.6 / 2.4 mm` | Rigid `3.0 mm` backplate keeps the SMA collar and USB hood clear of the cabinet wall |
| Adhesive backplate (`y = 0`) | `29.8 × 63.9 mm` flat area | Fits `19–25 mm` 3M VHB / Command strips or dual `12 mm` strips |
| Bottom USB slot (`usb_slot_w × cav_d`) | `21.0 × 14.2 mm` | `2.6 mm` wide × `3.0 mm` tall left/right ledges leave room for molded USB extension hoods |
| Top finger notch (`notch_w × notch_d`) | `13.0 × 9.0 mm` | Smooth U-cutout (`2.0 mm` top fillets) on the front wall for lifting the dongle out |
| Side & front vents (`case_vented`) | `3× 3.0 mm` front, `2× 4.6 mm` side | `36.0 mm` tall slots (`z = 11..47 mm`) with 45° pointed ends — zero overhangs or bridges |

- **Bottom USB clearance:** The dongle's aluminum body rests on two `2.6 mm` edge shelves (`bottom_h = 3.0 mm`, `0.4 mm` edge relief chamfers), leaving a `21.0 × 14.2 mm` centered bottom cutout so standard overmolded USB-A female extension plugs seat fully against the dongle housing without hitting PLA.
- **Support-free:** All chamfers, 45°-capped vent slots, and the `0.9 mm` top entry funnel print cleanly without supports or brims.

## Plates and printing (Bambu Lab P2S, 0.4 mm nozzle)

Generated via [`tools/scad_render.ps1`](../tools/scad_render.ps1) + [`tools/bambu_3mf.py`](../tools/bambu_3mf.py) from [`ZigbeeDongleCase/bambu.json`](../ZigbeeDongleCase/bambu.json) and validated with `bambu-studio.exe --slice 0` (`0.16mm High Quality @BBL P2S`, `Generic PLA @BBL P2S`, `220 °C` nozzle, `55 °C` Textured PEI bed, `12 mm³/s` max volumetric flow, **3 `0.42 mm` Arachne walls**, **6 top / 5 bottom shells**, **15% gyroid infill**, `60 mm/s` outer wall, **aligned seam**, **precise outer wall**, **arc fitting**, **no supports**, **no brim**).

| Plate | Contents | Est. time (P2S) | PLA usage |
|---|---|---|---|
| **Plate 1** | Fit-test coupons: `fit_tight` (`0.25`), `fit_nom` (`0.35`), `fit_loose` (`0.45 mm`) | `33m 58s` | `7.97 g` (`2.67 m`) |
| **Plate 2** | `case_vented` — vented holster (`0.35 mm` per-side fit) | `1h 14m 26s` | `15.79 g` (`5.29 m`) |
| **Plate 3** | `case_solid` — solid-front holster (`0.35 mm` per-side fit) | `1h 10m 7s` | `17.66 g` (`5.92 m`) |

## Recommended print & mounting workflow

1. **Print Plate 1 first (`33m 58s`, `7.97 g`):** Slide the three `10 mm` open-ended coupons (`0.25`, `0.35`, `0.45` debossed on the front) along your ZBDongle-P to pick the snugness you prefer. `0.35 mm` is the default smooth slide-in fit on a calibrated P2S.
2. **Print Plate 2 or Plate 3:** Plate 2 (`case_vented`) lets air circulate along the aluminum shell; Plate 3 (`case_solid`) gives a clean unbroken front face. If you preferred `0.25` or `0.45 mm` on Plate 1, re-render with `-D "fit_gap=0.25"` (or `0.45`).
3. **Mount to the cabinet wall:** Wipe both the back of the case (`y = 0`) and the cabinet panel with isopropyl alcohol, apply `19–25 mm` 3M VHB / mounting tape vertically, press firmly for ~30 seconds, then drop the dongle in from the top with the antenna up and USB extension exiting below.

## Tuning after the test print

| Symptom | Parameter | Default |
|---|---|---|
| Dongle slides too loosely or tightly | `fit_gap` (per-side clearance) | `0.35` |
| Aluminum shell batch width/thickness differs | `dongle_w`, `dongle_t` | `25.5`, `13.5` |
| Want more or less of the shell protruding at top | `cav_h` (`total_h = bottom_h + cav_h`) | `62.0` |
| Need a narrower or wider bottom USB hood opening | `ledge_w` (`usb_slot_w = cav_w - 2*ledge_w`) | `2.6` |
| Want extra standoff from cabinet wall for a thick cable/antenna | `back_t` | `3.0` |

## Render parts

| Part names | What they are |
|---|---|
| `fit_tight`, `fit_nom`, `fit_loose` | `10 mm` open-bottom fit-test sleeves (`0.25`, `0.35`, `0.45 mm` clearance) |
| `case_vented`, `case_solid` | Full `65 mm` cabinet-wall holsters (with / without 45° vents) |
| `case` | Generic holster driven by `fit_gap` and `vented` (`-D` overrides) |
| `assembly`, `assembly_solid` | Coloured preview with ghost ZBDongle-P, blue USB extension hood, SMA antenna, tape & cabinet wall |
| `section` | Vertical `X = 0` cross-section cutaway showing bottom ledge & USB clearance, top funnel, and wall thicknesses |
