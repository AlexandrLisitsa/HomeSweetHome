# LedLamp — rebuilding a Chinese ceiling lamp as a Zigbee tunable-white light

Keep the lamp's **metal case** and diffuser; strip all electronics out of the interior so the diffuser holds **only COB strip and power buses**, move the PSU and Zigbee controller into a **monolithic two-layer PETG ceiling mount** above the pan, and stick **matte-black aluminum heatsinks** in a **24-ray radial "Sunburst"** onto the top (ceiling-facing) side of the steel base:

1. **COB LED strip, tunable white (CCT)** *(bought, with surplus kept for a second lamp on the loggia)*: warm 2700 K to cool 6500 K, dot-free under the diffuser.
2. **Zigbee CCT controller** *(on hand)*: **Moes ZLD-RCW**, paired with Zigbee2MQTT so HA gets brightness + colour temperature.
3. **24 V power supply** *(bought)*: **Eurolamp PS-150W** (24 V / 6.25 A, 150 W, perforated IP20 metal housing), snapped flush to the ceiling on a 1-piece PETG carrier.
4. **Top-side aluminum heatsinks** *(on hand, 6 pcs)*: extruded `100.3 × 100.1 × 18.2 mm` finned blocks, cut into 24 radial rays, painted matte black, and bonded with `20 mm` thermal tape.

**Constraints:** living room (IP20 parts are fine), **Zigbee only**, clean shadow-free diffuser interior, and generous brightness & thermal margin.

**The lamp:** Luxel **CLRR-72**, a straight-walled round steel ceiling fitting, **500 × 54 mm** (measured edge to edge; `~464 mm` flat back inside the `18 mm` steel skirt, vertical diffuser walls down to `54 mm`). Four mounting holes sit **`50 mm` from the outer edge** (`Ø 400 mm` bolt circle, `R = 200 mm`). Previously tested inside with ~36–37 COB stripes (~13–14 m) and a 100 W stick PSU + Moes controller along the left edge; in the final build those internal electronics move out to the recessed ceiling layer so the pan holds strips and buses only and hangs just **`90 mm` below the ceiling** (`36 mm` standoffs + `54 mm` lamp).

A printable guide with drawings, [`LedLamp.pdf`](LedLamp.pdf), is built from this README and [`docs/`](docs) by `tools/build_pdf.py`, and the 3D-printed PETG ceiling mount + cooling layout is modeled parametrically in [`mount/led_lamp_mount.scad`](mount/led_lamp_mount.scad).

![Exploded view: Layer 1 monolithic 1-piece PETG ceiling carrier holding Eurolamp PS-150W and Moes ZLD-RCW via 3 printed snap U-clips, Layer 2 four 36 mm PETG standoffs, 24-ray matte-black radial sunburst on the 500 mm pan, COB strips only inside, and straight-walled 54 mm opal diffuser](docs/images/exploded-view.svg)

---

## 1. Hardware & parts status

| # | Part | Pick & specs | Status | Notes |
|---|---|---|---|---|
| 1 | CCT COB strip (~13.5–14.5 m in pan + surplus) | **LEDTech 24V COB/FCOB CCT 2700–6500K Multi White**: 14 W/m (7+7), 1400 lm/m, 608 LED/m, Ra>90, **10 mm** wide | **Bought** (in excess) | ~36–37 stripes already installed; leftover strip saved for a loggia lamp rebuild later |
| 2 | Power supply | **Eurolamp PS-150W**: 24 V / 6.25 A, **150 W**, IP20 perforated metal, `η = 85%`, `ta = 45 °C`, `tc = 85 °C`, measured **214.0 × 52.3 × 27.30 mm** | **Bought** | No bottom threaded holes; recessed to `1.2 mm` in a **`215.6 × 53.4 mm`** bay and held by 2 printed PETG snap U-clips across solid ends |
| 3 | Zigbee controller | **Moes ZLD-RCW** RGB+CCT (R, G, B left empty): Zigbee 3.0 (Tuya), DC 12–24 V, 6 A/ch, 2700–6500 K, **90 × 40 × 24 mm** | **On hand** | Z2M [ZLD-RCW_1](https://www.zigbee2mqtt.io/devices/ZLD-RCW_1.html); held by 1 printed PETG snap U-clip in the `36 mm` ceiling air gap |
| 4 | Heatsink tiles (**6 pcs**) & thermal tape | Extruded aluminum **100.3 × 100.1 × 18.2 mm**, 16 fins (`1.45 mm` fin, `~5.1 mm` pitch gap, `2.73 mm` base) + **20.0 mm** thermal tape | **On hand** | Cut into **24 radial rays** (`5+6+5` fins: 12 full `100.3 mm` + 12 half `49.5 mm`, 0 % scrap), tops matte black ([`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md)) |
| 5 | Ceiling mount & standoffs | Single-color **black PETG** (`mount/led_lamp_mount.scad` + `mount/bambu.json` → `LedLamp-P2S-PETG.3mf`): `carrier`, recessed `hub_cup`, `2× clip_psu`, `1× clip_moes`, `1× clip_wago`, `4× standoff` | **To print** | Single-color print (blends invisibly into `36 mm` gap). Zero M3 hardware! Fits recessed **`M5 × 16`** ceiling bolt + `Ø 9.8 mm` washer + `4× ~80 mm` screws |
| 6 | Wiring & wall switch | 0.75 / 0.5 mm² wire, heat-shrink, WAGO 221-412 + **Aqara E1 WXKG17LM** + **Schneider Asfora EPH5600121** blank | See [`docs/wall-switch.md`](docs/wall-switch.md) | 24 V disconnect at center hole makes the lamp pan detachable |

**Why these choices work together:**
- **150 W PSU headroom:** filling the entire 500 mm pan (~37–40 stripes, ~13.5–14.5 m) draws **~95–102 W** at full single-channel CCT brightness (~4.0–4.3 A at 24 V). That drove a 100 W supply right to its ceiling; **Eurolamp PS-150W** runs at **~65–70 % load**, backed by a 3-year warranty, and dissipates its ~17–18 W of heat in open ceiling air rather than inside the enclosed diffuser.
- **Clean interior & strong Zigbee signal:** removing the PSU and controller from inside the pan eliminates dark rim shadows and moves the **Moes ZLD-RCW** out of the steel enclosure into the `36 mm` ceiling air gap, where it also acts as a stronger Zigbee router.
- **Gravity-assisted 360° "Sunburst" cooling:** sticking the 24 matte-black radial rays onto the **top** of the steel pan lets gravity press them onto the `20 mm` thermal tape (they cannot drop off if adhesive creeps with age), while leaving no bare spot farther than `47 mm` from an aluminum fin.

---

## 2. How it fits together

```mermaid
flowchart LR
    M["230 V mains<br/>L (brown) · N (blue) · PE"] --> PSU["Layer 1 (ceiling carrier)<br/>Eurolamp PS-150W · 24 V, 150 W"]
    M -. "PE (Wago split)" .-> CASE["Layer 2: Ø 500 mm steel pan<br/>(earthed · 24-ray sunburst on top)"]
    PSU -- "+24 V / 0 V" --> ZB["Layer 1 (ceiling carrier)<br/>Moes ZLD-RCW (Zigbee)"]
    ZB -- "+24 V · WW − · CW −<br/>(Wago disconnect)" --> LED["Inside diffuser ONLY<br/>~37–40 COB stripes (~14 m)"]
    ZB <-. "Zigbee 3.0 (open air gap)" .-> Z2M["Zigbee2MQTT → Home Assistant"]
```

### Wiring

![Wiring: ceiling layer (Eurolamp PS-150W and Moes ZLD-RCW on the PETG carrier) feeding the stripped lamp pan via a 3-wire 24 V disconnect and PE lead](docs/images/wiring.svg)

- **Check mains polarity:** verify **brown → `AC L`** and **blue → `AC N`** at the Eurolamp `INPUT` terminal block (the bench-test photo had blue/brown swapped). Connect `PE` both to the PSU `⏚` terminal and, via a WAGO splitter, down through the pan's center `Ø 20 mm` hole to the steel pan's earth screw.
- **Common-anode COB strip:** one `+24 V` pad and two negative pads (`WW`, `CW`). Leave `R`, `G` and `B` empty on the **Moes ZLD-RCW** (it is RGB+CCT only, so there is no mode to set).
- **Use colour temperature only in HA:** picking an RGB colour drives only the unconnected R/G/B outputs, turning the lamp off.
- **Detachable pan drop (`1.5 mm²` pan buses → `3× WAGO 221-412` → `0.75–1.0 mm²` Moes tails):** join the three **`1.5 mm²` pan bus leads** (`+24 V`, `WW −`, `CW −`) entering through the center `Ø 20 mm` hole to short flexible **`0.75–1.0 mm²` tails** from the Moes output inside the carrier's **integrated 3-gang WAGO 221-412 ceiling dock**, then lock them with the slide-in dovetail keeper (`clip_wago`). That keeps rigid `1.5 mm²` cable out of the compact Moes screw terminals and `6.4 mm` cable channels while keeping the pan detachable without touching 230 V wiring.
- **Parallel strip groups:** feed stripes in groups of 4 (`< 0.6 A` per group) from the perimeter 3-wire bus (`0.75–1.0 mm²` bus, `0.5 mm²` jumpers). Solder pads with heat-shrink/Kapton insulation so nothing shorts to the steel pan.

![Strip end: cut only through the copper pads, three soldered tails, adhesive straight onto the metal](docs/images/strip-end.svg)

### Two-layer mechanical layout (`500 × 54 mm` lamp, `90 mm` total drop from ceiling)

![Layout to scale: top of the 500 mm pan with 24 radial sunburst rays, off-center PSU and Moes on the 1-piece snap-fit ceiling carrier, 4 standoffs at R=200 mm; next to the clean COB-only pan interior](docs/images/layout-top-view.svg)

![Side view: 1-piece PETG snap carrier, inner and outer Y sunburst heatsinks radiating directly to the cool ceiling, 36 mm standoffs, 500 x 54 mm lamp at 90 mm drop](docs/images/side-view.svg)

- **Monolithic 1-piece ceiling carrier + recessed M5 hub cup, cable channels & WAGO 221-412 dock (Layer 1):** mounts onto the recessed `21.8 mm` deep steel cross-bar via a separate support-free **`hub_cup`** (`Ø 20 × 18 mm` into the `Ø 52.2 mm` box for **`M5 × 16`** Phillips bolt + `Ø 9.8 × 1.0 mm` washer, `3.8 mm` clearance below bar, `Ø 6.2→8.0 mm` conical bore for bar tilt/offset, `45°` self-centering cone flush in hub). An open **X-truss** holds **Eurolamp PS-150W** at `y = +96 mm` and **Moes ZLD-RCW** at `y = −92 mm`, both recessed to **`1.2 mm`** and locked by **3 side-printed PETG snap U-clips** (`31.6 mm` lowest point), plus the **3-gang WAGO 221-412 dock** locked by **`clip_wago`** (`12.6 mm` drop → `4.9 mm` clear over heatsinks). All **10 production parts** fit onto **one `222.4 × 245.1 mm` Bambu Lab P2S build plate (`plate_all`)** inside **`LedLamp-P2S-PETG.3mf`** (plus a separate fast `hub_test` ceiling test plate). Details and cutting coordinates are in [`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md).
- **Standoffs & low drop (`36 mm` gap → `90 mm` total):** four **`36 mm`** PETG standoffs align with the pan's four mounting holes **`50 mm` from the outer edge** (`R = 200 mm`, `400 mm` diameter across opposite holes). That leaves `4.4 mm` clearance under the PSU U-clips (`7.4 mm` air gap below the PSU cover) and sets the straight-walled `54 mm` diffuser bottom at **`90.0 mm`** from the ceiling.
- **6 tiles cut into a 24-ray 360° "Sunburst" (`0 %` scrap):** 4 tiles ripped twice lengthwise (`5+6+5` fins along empty valleys) yield 12 full `100.3 mm` outer rays, and 2 tiles halved crosswise (`49.5 mm`) + ripped twice yield 12 short inner/corner rays. Bottom faces stay bare aluminum under **centered `20 mm` thermal tape** (52–67 % single-strip contact); fin sides are painted matte black.
- **Clean pan interior:** once the old stick PSU and Moes are moved to the ceiling, fill the vacated left-edge lanes with leftover COB strip (~37–40 stripes total, ~13.5–14.5 m), leaving only COB strip and buses inside the straight-walled `54 mm` diffuser.

---

## 3. Build checklist

1. **Before tearing down the old lamp** (or during bench comparison), record phone lux-meter readings under the fixture at warm, neutral and cool ([`docs/brightness.md`](docs/brightness.md)).
2. **Verify ceiling bar clearance with Plate 1 (`hub_test`) & print `LedLamp-P2S-PETG.3mf`:** open `LedLamp/mount/out/LedLamp-P2S-PETG.3mf` (generated from `mount/bambu.json` with all Bambu Lab P2S black PETG settings). Print **Plate 1 (`hub_test`) first** (~15 min): test-fit `hub_cup` + the `Ø 68 mm` ceiling plate onto the recessed steel bar with your **`M5 × 16 mm`** Phillips bolt + **`Ø 9.8 mm`** washer, checking that 230 V wires exit cleanly through the side notches and the disc pulls tight to the plaster ceiling before committing the full print.
3. **Dry-fit & print full production mount:** **Plate 3 (`fit_template`, `222.4 × 246.7 × 36.0 mm`, `15.4 cm³` / `~19.6 g` PETG)** prints a lightweight elevated 3D jig (2 walls, 10 % infill, 0 supports): it stands directly on the pan at exact `36.0 mm` standoff height on 4× C-channel legs and physically shows PSU/Moes clip overhang stops (`22 mm` drop → `14 mm` over pan) plus saddle/WAGO clearance pins (`13 / 12.6 mm`) while gluing the 24 heatsinks. **Plate 2 (`plate_all`, `222.4 × 245.1 × 36.0 mm`)** prints all **10 production parts** (`1× carrier`, `1× hub_cup`, `2× clip_psu`, `1× clip_moes`, `1× clip_wago`, `4× standoff`, single-color **black PETG**, zero supports, 4 walls, 25 % gyroid infill). Plate 4 holds a spare `clip_wago`.
4. **Prepare the 6 heatsinks:** cut 2 tiles crosswise in half (`49.5 mm`), then rip all full tiles and halves twice down the empty fin valleys (`5+6+5` fins, zero fins cut) to get 24 radial rays (`0 %` scrap); deburr edges, **mask every flat bottom face completely**, and spray the fin sides matte black.
5. **Rework the pan interior:** remove the temporary 100 W stick PSU, Moes controller, and center terminal block from inside the `500 mm` pan; fill the vacated left lanes with COB strip, bring the three **`1.5 mm²` bus leads** (`+24 V`, `WW −`, `CW −`) + `PE` earth screw lead out through the center `Ø 20 mm` hole, and clean the top steel face with isopropyl alcohol.
6. **Bond the 24 radial sunburst rays** onto the top of the steel pan per the angle/radius table in [`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md), using **one centered `20 mm` thermal tape strip** under every ray.
7. **Bench test before ceiling install:** fix mains polarity (`brown → L`, `blue → N`) on the Eurolamp PS-150W, fit `0.75–1.0 mm²` (`12–15 cm`) tails into the Moes `OUTPUT` (`+V`, `WW`, `CW`), verify both warm/cool channels and current draw (`~4.0–4.4 A` at 24 V full brightness), pair Moes in Zigbee2MQTT, and enable **`do_not_disturb`** so power outages keep an off lamp off.
8. **Mount Layer 1 on the ceiling:** drop **`hub_cup`** from below into the `45°` hub socket of `carrier`, pull 230 V leads aside out of the `Ø 52 mm` ceiling box, and tighten the **`M5 × 16 mm`** Phillips bolt + `Ø 9.8 mm` washer straight into the recessed cross-bar until `carrier` sits flush against the ceiling. Seat Eurolamp PS-150W and Moes ZLD-RCW into their recessed bays, press `2× clip_psu` and `1× clip_moes` upward until they click, wire 230 V + PE, park `3× WAGO 221-412` in the dock, and connect the Moes tails.
9. **Hang Layer 2 (the pan) & drill 4 perimeter holes on site:** clamp the three `1.5 mm²` pan bus leads into the empty WAGO 221-412 levers, slide **`clip_wago`** inward until it clicks, connect `PE`, align the 4 **`36 mm`** PETG standoffs at `R = 200 mm` to mark/drill the 4 ceiling anchor holes on site (`~80 mm` screws), bolt up the pan, and snap on the `54 mm` diffuser.
10. **One-hour thermal check:** run at full power for 1 hour with the diffuser closed; verify all 24 rays warm evenly, the PSU stays within `ta = 45 °C` / `tc = 85 °C`, and PETG parts stay comfortably below ~65 °C.
11. **Fit the wall switch** and HA automation ([`docs/wall-switch.md`](docs/wall-switch.md)), then repeat the floor lux-meter measurement.

---

## Tools

| Script | Does |
| --- | --- |
| `tools/build_pdf.py` | builds `LedLamp.pdf` and ordered cutting sheets `01-cut-type-A.pdf`..`04-cut-type-D.pdf` from Markdown with headless Chrome (`pip install -r tools/requirements.txt`) |
| `../Prints/tools/scad_render.ps1` | renders `mount/led_lamp_mount.scad` (`hub_test`, `plate_all`, `hub_cup`, `carrier`, `clip_psu`, `clip_moes`, `clip_wago`, `standoff`, `fit_template`, `assembly`, `section`) + `mount/bambu.json` into `LedLamp-P2S-PETG.3mf` |

## Docs

| Doc | About |
| --- | --- |
| [`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md) | 1-piece snap-fit PETG ceiling mount (`mount/led_lamp_mount.scad`), 24-ray "Sunburst" cutting & layout, thermal check |
| [`docs/cut-01-type-a.md`](docs/cut-01-type-a.md) | Cutting Sheet 01 of 4 (`01-cut-type-A.pdf`): `8× Type A` rays from 4 stock blocks `#1–#4` (saves centers for Sheet 02) |
| [`docs/cut-02-type-b.md`](docs/cut-02-type-b.md) | Cutting Sheet 02 of 4 (`02-cut-type-B.pdf`): `4× Type B` rays from leftover `#1–#4` centers (**requires Sheet 01 first**) |
| [`docs/cut-03-type-c.md`](docs/cut-03-type-c.md) | Cutting Sheet 03 of 4 (`03-cut-type-C.pdf`): `8× Type C` rays from last 2 stock blocks `#5–#6` (cross-cut first) |
| [`docs/cut-04-type-d.md`](docs/cut-04-type-d.md) | Cutting Sheet 04 of 4 (`04-cut-type-D.pdf`): `4× Type D` rays from leftover short `#5–#6` centers (**requires Sheet 03 first**) |
| [`docs/brightness.md`](docs/brightness.md) | how bright the rebuild will be, against the old lamp, and the numbers behind it |
| [`docs/parts-candidates.md`](docs/parts-candidates.md) | every strip, controller and power supply evaluated, including the bought Eurolamp PS-150W |
| [`docs/option-b-mains-driver.md`](docs/option-b-mains-driver.md) | the fewer-parts option (a mains Zigbee driver) and why it was not chosen |
| [`docs/wall-switch.md`](docs/wall-switch.md) | the wireless rocker switch fixed into the old wall box, and its automation |
