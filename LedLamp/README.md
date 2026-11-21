# LedLamp — rebuilding a Chinese ceiling lamp as a Zigbee tunable-white light

Keep the lamp's **metal case** and diffuser; strip all electronics out of the interior so the diffuser holds **only COB strip and power buses**, move the PSU and Zigbee controller into a **two-layer PETG ceiling mount** above the pan, and stick **matte-black aluminum heatsinks** onto the top (ceiling-facing) side of the steel base:

1. **COB LED strip, tunable white (CCT)** *(bought, with surplus kept for a second lamp on the loggia)*: warm 2700 K to cool 6500 K, dot-free under the diffuser.
2. **Zigbee CCT controller** *(on hand)*: **Moes ZLD-RCW**, paired with Zigbee2MQTT so HA gets brightness + colour temperature.
3. **24 V power supply** *(bought)*: **Eurolamp PS-150W** (24 V / 6.25 A, 150 W, perforated IP20 metal housing), mounted flush to the ceiling on a 3D-printed PETG carrier.
4. **Top-side aluminum heatsinks** *(on hand)*: extruded `100.3 × 100.1 × 18.2 mm` finned blocks, cut to fit, painted matte black, and bonded with `20 mm` thermal tape.

**Constraints:** living room (IP20 parts are fine), **Zigbee only**, clean shadow-free diffuser interior, and generous brightness & thermal margin.

**The lamp:** Luxel **CLRR-72**, a straight-walled round steel ceiling fitting, **500 × 54 mm** (measured edge to edge; `~464 mm` flat back inside the `18 mm` steel skirt, vertical diffuser walls down to `54 mm`). Four mounting holes sit **`50 mm` from the outer edge** (`Ø 400 mm` bolt circle, `R = 200 mm`). Previously tested inside with ~36–37 COB stripes (~13–14 m) and a 100 W stick PSU + Moes controller along the left edge; in the final build those internal electronics move out to the recessed ceiling layer so the pan holds strips and buses only and hangs just **`90 mm` below the ceiling** (`36 mm` standoffs + `54 mm` lamp).

A printable guide with drawings, [`LedLamp.pdf`](LedLamp.pdf), is built from this README and [`docs/`](docs) by `tools/build_pdf.py`, and the 3D-printed PETG ceiling mount + cooling layout is modeled parametrically in [`mount/led_lamp_mount.scad`](mount/led_lamp_mount.scad).

![Exploded view: Layer 1 recessed PETG ceiling carrier holding Eurolamp PS-150W and Moes ZLD-RCW, Layer 2 four 36 mm PETG standoffs, 6 matte-black heatsinks flanking center on the 500 mm pan, COB strips only inside, and the straight-walled 54 mm opal diffuser](docs/images/exploded-view.svg)

---

## 1. Hardware & parts status

| # | Part | Pick & specs | Status | Notes |
|---|---|---|---|---|
| 1 | CCT COB strip (~13.5–14.5 m in pan + surplus) | **LEDTech 24V COB/FCOB CCT 2700–6500K Multi White**: 14 W/m (7+7), 1400 lm/m, 608 LED/m, Ra>90, **10 mm** wide | **Bought** (in excess) | ~36–37 stripes already installed; leftover strip saved for a loggia lamp rebuild later |
| 2 | Power supply | **Eurolamp PS-150W**: 24 V / 6.25 A, **150 W**, IP20 perforated metal, `η = 85%`, `ta = 45 °C`, `tc = 85 °C`, measured **214.0 × 50.53 × 27.30 mm** | **Bought** | No bottom threaded holes; recessed to `1.2 mm` from ceiling with flush countersunk PETG straps across solid ends |
| 3 | Zigbee controller | **Moes ZLD-RCW** RGB+CCT (R, G, B left empty): Zigbee 3.0 (Tuya), DC 12–24 V, 6 A/ch, 2700–6500 K, **90 × 40 × 24 mm** | **On hand** | Z2M [ZLD-RCW_1](https://www.zigbee2mqtt.io/devices/ZLD-RCW_1.html); sits in the open ceiling air gap (good Zigbee RF) |
| 4 | Heatsink tiles (**6 pcs**) & thermal tape | Extruded aluminum **100.3 × 100.1 × 18.2 mm**, 17 fins (`1.45 mm` fin, `4.63 mm` gap, `2.73 mm` base) + **20.0 mm** thermal tape | **On hand** | Cut lengthwise once down empty fin valley into **12 strips** (0 scrap); 6 strips on center hotspot, tops matte black ([`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md)) |
| 5 | Ceiling mount & standoffs | 3D-printed **PETG** (`mount/led_lamp_mount.scad`, 2 plates on Bambu Lab P2S): 2-piece interlocking carrier (`carrier_psu` + `carrier_moes` + `hub_collar`), 3× `3.0 mm` flush straps, 4× **`36 mm`** standoffs | **To print** | Needs `6× M3×10` 90° countersunk screws + `6× M3` hex nuts, `4×` `~80 mm` ceiling screws/dowels, central bolt + `10 mm` washer |
| 6 | Wiring & wall switch | 0.75 / 0.5 mm² wire, heat-shrink, WAGO 221-412 + **Aqara E1 WXKG17LM** + **Schneider Asfora EPH5600121** blank | See [`docs/wall-switch.md`](docs/wall-switch.md) | 24 V disconnect at center hole makes the lamp pan detachable |

**Why these choices work together:**
- **150 W PSU headroom:** filling the entire 500 mm pan (~37–40 stripes, ~13.5–14.5 m) draws **~95–102 W** at full single-channel CCT brightness (~4.0–4.3 A at 24 V). That drove a 100 W supply right to its ceiling; **Eurolamp PS-150W** runs at **~65–70 % load**, backed by a 3-year warranty, and dissipates its ~17–18 W of heat in open ceiling air rather than inside the enclosed diffuser.
- **Clean interior & strong Zigbee signal:** removing the PSU and controller from inside the pan eliminates dark rim shadows and moves the **Moes ZLD-RCW** out of the steel enclosure into the `64 mm` ceiling air gap, where it also acts as a stronger Zigbee router.
- **Gravity-assisted top cooling:** sticking the matte-black aluminum heatsinks onto the **top** of the steel pan lets gravity press them onto the `20 mm` thermal tape (they cannot drop off if adhesive creeps with age), while open air drafts between the pan and ceiling cool the fins continuously.

---

## 2. How it fits together

```mermaid
flowchart LR
    M["230 V mains<br/>L (brown) · N (blue) · PE"] --> PSU["Layer 1 (ceiling carrier)<br/>Eurolamp PS-150W · 24 V, 150 W"]
    M -. "PE (Wago split)" .-> CASE["Layer 2: Ø 500 mm steel pan<br/>(earthed · heatsinks on top)"]
    PSU -- "+24 V / 0 V" --> ZB["Layer 1 (ceiling carrier)<br/>Moes ZLD-RCW (Zigbee)"]
    ZB -- "+24 V · WW − · CW −<br/>(Wago disconnect)" --> LED["Inside diffuser ONLY<br/>~37–40 COB stripes (~14 m)"]
    ZB <-. "Zigbee 3.0 (open air gap)" .-> Z2M["Zigbee2MQTT → Home Assistant"]
```

### Wiring

![Wiring: ceiling layer (Eurolamp PS-150W and Moes ZLD-RCW on the PETG carrier) feeding the stripped lamp pan via a 3-wire 24 V disconnect and PE lead](docs/images/wiring.svg)

- **Check mains polarity:** verify **brown → `AC L`** and **blue → `AC N`** at the Eurolamp `INPUT` terminal block (the bench-test photo had blue/brown swapped). Connect `PE` both to the PSU `⏚` terminal and, via a WAGO splitter, down through the pan's center `Ø 20 mm` hole to the steel pan's earth screw.
- **Common-anode COB strip:** one `+24 V` pad and two negative pads (`WW`, `CW`). Leave `R`, `G` and `B` empty on the **Moes ZLD-RCW** (it is RGB+CCT only, so there is no mode to set).
- **Use colour temperature only in HA:** picking an RGB colour drives only the unconnected R/G/B outputs, turning the lamp off.
- **Detachable pan drop:** join the 3 low-voltage wires (`+24 V`, `WW −`, `CW −`, 0.75 mm²) from the Moes output to the pan's center-hole bus drop using a compact 3-pole connector or 3× WAGO 221-412 so the pan can be unbolted without touching ceiling mains wiring.
- **Parallel strip groups:** feed stripes in groups of 4 (`< 0.6 A` per group) from the perimeter 3-wire bus (`0.75–1.0 mm²` bus, `0.5 mm²` jumpers). Solder pads with heat-shrink/Kapton insulation so nothing shorts to the steel pan.

![Strip end: cut only through the copper pads, three soldered tails, adhesive straight onto the metal](docs/images/strip-end.svg)

### Two-layer mechanical layout (`500 × 54 mm` lamp, `90 mm` total drop from ceiling)

![Layout to scale: top of the 500 mm pan with 12 split heatsink strips cooling the central hotspot, off-center PSU and Moes on the 2-piece ceiling carrier, 4 standoffs at R=200 mm; next to the clean COB-only pan interior](docs/images/layout-top-view.svg)

![Side view: off-center PSU and Moes at opposite chords, open center heatsinks radiating directly upward to the cool ceiling, 36 mm standoffs, 500 x 54 mm lamp at 90 mm drop](docs/images/side-view.svg)

- **Off-center two-piece ceiling carrier (Layer 1):** pushes **Eurolamp PS-150W** to the `+Y` edge (`y = +126 mm`) and **Moes ZLD-RCW** to the `-Y` edge (`y = -136 mm`), both recessed to **`1.2 mm`** from the ceiling and clamped by **`3.0 mm`** flush countersunk straps (`31.7 mm` lowest ceiling-side point). Both halves interlock on the **central ceiling bolt + 10 mm washer** (`(0, 0)`, `Ø 6.5 mm` bore + `hub_collar`) with slim `7 mm` V-truss beams passing `10.5 mm` above the center heatsink fins, leaving the central hotspot open to radiate directly to the `22 °C` ceiling. Details and thermodynamics are in [`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md).
- **Standoffs & low drop (`36 mm` gap → `90 mm` total):** four **`36 mm`** PETG standoffs align with the pan's four mounting holes **`50 mm` from the outer edge** (`R = 200 mm`, `400 mm` diameter across opposite holes). That leaves `4.3 mm` clearance under the PSU straps (`7.5 mm` air gap to the PSU cover) and sets the straight-walled `54 mm` diffuser bottom at **`90.0 mm`** from the ceiling.
- **6 tiles cut into 12 heatsink strips (zero scrap, active center cooling):** all 6 tiles are ripped once lengthwise down the empty channel between fin 8 and fin 9 (`6× ~46 mm` + `6× ~52 mm`). Six strips cool the central hotspot directly (fins along X, `20 mm` center chimney over `(0, 0)`), four form left/right rim wings after a `10 mm` boundary-layer reset gap, and two flank Moes radially along Y. Bottom faces stay bare aluminum under **two parallel strips of `20 mm` thermal tape** (77–87 % base contact area); top fins are painted matte black.
- **Clean pan interior:** once the old stick PSU and Moes are moved to the ceiling, fill the vacated left-edge lanes with leftover COB strip (~37–40 stripes total, ~13.5–14.5 m), leaving only COB strip and buses inside the straight-walled `54 mm` diffuser.

---

## 3. Build checklist

1. **Before tearing down the old lamp** (or during bench comparison), record phone lux-meter readings under the fixture at warm, neutral and cool ([`docs/brightness.md`](docs/brightness.md)).
2. **Inspect the central ceiling bolt** (measure thread M6/M8 and protruding length) and verify `ceiling_bolt_d` in [`mount/led_lamp_mount.scad`](mount/led_lamp_mount.scad) before slicing.
3. **3D-print both PETG plates** (`-Part plate_1_psu` and `-Part plate_2_moes` on Bambu Lab P2S, zero supports, 4 walls, 25 % gyroid infill) and slip `6× M3` hex nuts into the horizontal pillar slots.
4. **Prepare the 6 heatsinks:** saw all 6 tiles lengthwise once down the empty valley between fin 8 and fin 9 (`6× ~46 mm` + `6× ~52 mm`, zero fins cut); deburr edges, **mask every flat bottom face completely**, and spray the fin sides matte black.
5. **Rework the pan interior:** remove the temporary 100 W stick PSU, Moes controller, and center terminal block from inside the `500 mm` pan; fill the vacated left lanes with COB strip, bring the 3 bus tails (`+24 V`, `WW −`, `CW −`) + `PE` earth screw lead out through the center `Ø 20 mm` hole, and clean the top steel face with isopropyl alcohol.
6. **Bond the 12 heatsink strips** onto the top of the steel pan (6 on the central hotspot around `(0, 0)`, 4 on the left/right wings, 2 flanking Moes) using **two side-by-side `20 mm` thermal tape strips** under every piece.
7. **Bench test before ceiling install:** fix mains polarity (`brown → L`, `blue → N`) on the Eurolamp PS-150W, connect Moes ZLD-RCW + pan, verify both warm/cool channels and current draw (`~4.0–4.4 A` at 24 V full brightness), pair Moes in Zigbee2MQTT, and enable **`do_not_disturb`** so power outages keep an off lamp off.
8. **Mount Layer 1 on the ceiling:** mate `carrier_psu`, `carrier_moes`, and `hub_collar` on the central ceiling bolt + 10 mm washer (add optional outer ceiling dowels if desired), bolt in the Eurolamp PSU and Moes with the 3 slim `3.0 mm` PETG straps (`6× M3×10` 90° countersunk screws), and wire 230 V + PE (routing the 24 V output pair along the spine/chord to Moes).
9. **Hang Layer 2 (the pan):** connect the detachable 24 V WAGO drop and PE lead through the center hole, align the 4 **`36 mm`** PETG standoffs over the `R = 200 mm` pan holes, drive the 4 ceiling screws (`~80 mm`), and snap on the `54 mm` straight-walled diffuser.
10. **One-hour thermal check:** run at full power for 1 hour with the diffuser closed; verify all 12 heatsink strips warm evenly, the PSU stays within `ta = 45 °C` / `tc = 85 °C`, and PETG parts stay comfortably below ~65 °C.
11. **Fit the wall switch** and HA automation ([`docs/wall-switch.md`](docs/wall-switch.md)), then repeat the floor lux-meter measurement.

---

## Tools

| Script | Does |
| --- | --- |
| `tools/build_pdf.py` | builds `LedLamp.pdf` from this README and `docs/*.md` with headless Chrome (needs `pip install -r tools/requirements.txt`) |
| `../Prints/tools/scad_render.ps1` | renders `mount/led_lamp_mount.scad` parts (`carrier_psu`, `carrier_moes`, `hub_collar`, `strap_psu`, `strap_moes`, `standoff`, `plate_1_psu`, `plate_2_moes`, `assembly`, `section`) to STL, 3MF and PNG views |

## Docs

| Doc | About |
| --- | --- |
| [`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md) | two-layer PETG ceiling mount (`mount/led_lamp_mount.scad`), measured dimensions, heatsink cutting/painting and thermal check |
| [`docs/brightness.md`](docs/brightness.md) | how bright the rebuild will be, against the old lamp, and the numbers behind it |
| [`docs/parts-candidates.md`](docs/parts-candidates.md) | every strip, controller and power supply evaluated, including the bought Eurolamp PS-150W |
| [`docs/option-b-mains-driver.md`](docs/option-b-mains-driver.md) | the fewer-parts option (a mains Zigbee driver) and why it was not chosen |
| [`docs/wall-switch.md`](docs/wall-switch.md) | the wireless rocker switch fixed into the old wall box, and its automation |
