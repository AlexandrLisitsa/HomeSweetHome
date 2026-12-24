# LedLamp — rebuilding a Chinese ceiling lamp as a Zigbee tunable-white light

A **built, installed, and live Home Assistant** living-room ceiling lamp rebuild: we kept the lamp's **metal case** and diffuser, stripped all electronics out of the interior so the diffuser holds **only COB strip, translucent PETG cable channels, and power buses**, moved the PSU and Zigbee controller into a **monolithic two-layer PETG ceiling mount** above the pan, and bonded **matte-black aluminum heatsinks** in a **24-ray radial "Sunburst"** onto the top (ceiling-facing) side of the steel base:

1. **COB LED strip, tunable white (CCT):** warm `2700 K` to cool `6500 K`, dot-free under the diffuser (measured peak strip temperature **`≤ 42 °C`** at the default **`60 %`** daily brightness cap; `100 %` Boost unlockable in HA).
2. **Zigbee CCT controller (`light.living_room_ceiling_light`):** **Moes ZLD-RCW**, paired with Zigbee2MQTT + Home Assistant presets, CCT-interpolated Floor Plan lighting, and modal control console ([`../HomeAssistant/docs/living-room-light.md`](../HomeAssistant/docs/living-room-light.md)).
3. **24 V power supply:** **Eurolamp PS-150W** (`24 V / 6.25 A`, `150 W`, perforated IP20 metal housing), snapped flush to the ceiling on a 1-piece PETG carrier.
4. **Top-side aluminum heatsinks (6 pcs):** extruded `100.3 × 100.1 × 18.2 mm` finned blocks cut into 24 radial rays, painted matte black, and bonded with `20 mm` thermal tape.
5. **Wall switch:** **Aqara D1 `WXKG07LM`** wireless double rocker snapped onto the Schneider blank's steel frame with a **tape-free 2-piece white PETG holder** ([`../Prints/docs/aqara-rocker-holder.md`](../Prints/docs/aqara-rocker-holder.md)), toggling **Night (`1 % · 2700 K`)** with a **10 s non-extending lockout** for a family member with dementia.

**The lamp:** Luxel **CLRR-72**, a straight-walled round steel ceiling fitting, **500 × 54 mm** (measured edge to edge; `~464 mm` flat back inside the `18 mm` steel skirt, vertical diffuser walls down to `54 mm`). Four mounting holes sit **`50 mm` from the outer edge** (`Ø 400 mm` bolt circle, `R = 200 mm`). In the finished build the pan holds strips, low-profile clear PETG cable organizers, and buses only, hanging **`90 mm` below the ceiling** (`36 mm` standoffs + `54 mm` lamp).

A printable guide with drawings, [`LedLamp.pdf`](LedLamp.pdf), is built from this README and [`docs/`](docs) by `tools/build_pdf.py`. Parametric 3D models live in [`mount/`](mount), [`cable_channel/`](cable_channel), and [`../Prints/AqaraRockerHolder/`](../Prints/AqaraRockerHolder).

![Exploded view: Layer 1 monolithic 1-piece PETG ceiling carrier holding Eurolamp PS-150W and Moes ZLD-RCW via 3 printed snap U-clips, Layer 2 four 36 mm PETG standoffs, 24-ray matte-black radial sunburst on the 500 mm pan, COB strips only inside, and straight-walled 54 mm opal diffuser](docs/images/exploded-view.svg)

---

## 1. Hardware & parts status

| # | Part | Pick & specs | Status | Notes |
|---|---|---|---|---|
| 1 | CCT COB strip (~13.5–14.5 m in pan + surplus) | **LEDTech 24V COB/FCOB CCT 2700–6500K Multi White**: 14 W/m (7+7), 1400 lm/m, 608 LED/m, Ra>90, **10 mm** wide | **Installed** | ~36–37 stripes inside pan (`≤ 42 °C` at default `60 %` HA cap); surplus saved for loggia |
| 2 | Power supply | **Eurolamp PS-150W**: 24 V / 6.25 A, **150 W**, IP20 perforated metal, `η = 85%`, `ta = 45 °C`, `tc = 85 °C`, measured **214.0 × 52.3 × 27.30 mm** | **Installed** | Recessed to `1.2 mm` in a **`215.6 × 53.4 mm`** ceiling bay and locked by 2 printed PETG snap U-clips |
| 3 | Zigbee controller | **Moes ZLD-RCW** RGB+CCT (R, G, B left empty): Zigbee 3.0 (`TS0505B_1`), DC 12–24 V, 6 A/ch, 2700–6500 K, **90 × 40 × 24 mm** | **Installed** | Live as `light.living_room_ceiling_light` in HA ([`HomeAssistant/docs/living-room-light.md`](../HomeAssistant/docs/living-room-light.md)) |
| 4 | Heatsink tiles (**6 pcs**) & thermal tape | Extruded aluminum **100.3 × 100.1 × 18.2 mm**, 16 fins (`1.45 mm` fin, `~5.1 mm` pitch gap, `2.73 mm` base) + **20.0 mm** thermal tape | **Installed** | Cut into **24 radial rays** (`5+6+5` fins: 12 full `100.3 mm` + 12 half `49.5 mm`, 0 % scrap), matte black ([`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md)) |
| 5 | Ceiling mount & standoffs | Black PETG ([`mount/led_lamp_mount.scad`](mount/led_lamp_mount.scad) → [`mount/LedLamp-P2S-PETG.3mf`](mount/LedLamp-P2S-PETG.3mf)): `carrier`, `hub_cup`, `2× clip_psu`, `1× clip_moes`, `1× clip_wago`, `4× standoff` | **Installed** | Zero M3 hardware! Fits recessed **`M5 × 16`** ceiling bolt + `Ø 9.8 mm` washer + `4× ~80 mm` screws |
| 6 | Translucent cable channels | Clear PETG ([`cable_channel/cable_channel.scad`](cable_channel/cable_channel.scad) → [`cable_channel/LedLamp-CableChannel-P2S-ClearPETG.3mf`](cable_channel/LedLamp-CableChannel-P2S-ClearPETG.3mf)): `240 mm` pan channel + `200 mm` flex side strip (×2) | **Installed** | Keeps `3× 1.5 mm²` bus wires (`OD 2.70 mm`) routed cleanly inside the `< 9.15 mm` pan gap & along the `18 mm` skirt ([`docs/cable-channels.md`](docs/cable-channels.md)) |
| 7 | Wall switch, holder & wiring | WAGO 221-412 + **Aqara D1 `WXKG07LM`** + **Schneider Asfora `EPH5600121`** steel frame + 3D-printed holder ([`AqaraRockerHolder-P2S-PETG.3mf`](../Prints/AqaraRockerHolder/AqaraRockerHolder-P2S-PETG.3mf)) | **Installed** | Live as **Living room light button**; see [`docs/wall-switch.md`](docs/wall-switch.md) & [`Prints/docs/aqara-rocker-holder.md`](../Prints/docs/aqara-rocker-holder.md) |

**Why these choices work together:**
- **150 W PSU headroom & 60 % thermal cap:** filling the entire 500 mm pan draws **~95–102 W** at `100 %`, whereas **Eurolamp PS-150W** runs effortlessly and dissipates its heat in open ceiling air rather than inside the enclosed diffuser. Daily HA automation caps brightness at **60 %** (strip peak **`≤ 42 °C`**), with a toggleable **Boost (`100 %`)** preset when maximum light is needed.
- **Clean interior & strong Zigbee signal:** removing the PSU and controller from inside the pan eliminates dark rim shadows and moves the **Moes ZLD-RCW** into the `36 mm` ceiling air gap, where it also acts as a stronger Zigbee router.
- **Gravity-assisted 360° "Sunburst" cooling:** sticking the 24 matte-black radial rays onto the **top** of the steel pan lets gravity press them onto the `20 mm` thermal tape, while leaving no bare spot farther than `47 mm` from an aluminum fin.

---

## 2. 3D Models, Print Files & Illustrations

Every parametric 3D mockup (`.scad`), Bambu Lab P2S slicer config (`bambu.json`), and ready-to-print multi-plate `.3mf` project for the lamp and wall switch is committed in git and illustrated below:

| Sub-assembly | OpenSCAD source | Slicer config | Ready-to-print `.3mf` (Bambu Lab P2S) | Detailed doc |
|---|---|---|---|---|
| **Ceiling mount & sunburst jig** (`black PETG`, 4 plates) | [`mount/led_lamp_mount.scad`](mount/led_lamp_mount.scad) · [`mount/led_lamp_fit_template.scad`](mount/led_lamp_fit_template.scad) | [`mount/bambu.json`](mount/bambu.json) | [`mount/LedLamp-P2S-PETG.3mf`](mount/LedLamp-P2S-PETG.3mf) | [`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md) |
| **3-wire cable channel & flex side strip** (`clear PETG`, 3 plates) | [`cable_channel/cable_channel.scad`](cable_channel/cable_channel.scad) | [`cable_channel/bambu.json`](cable_channel/bambu.json) | [`cable_channel/LedLamp-CableChannel-P2S-ClearPETG.3mf`](cable_channel/LedLamp-CableChannel-P2S-ClearPETG.3mf) | [`docs/cable-channels.md`](docs/cable-channels.md) |
| **Aqara D1 wall switch holder** (`white PETG`, 3 plates) | [`../Prints/AqaraRockerHolder/aqara_rocker_holder.scad`](../Prints/AqaraRockerHolder/aqara_rocker_holder.scad) | [`../Prints/AqaraRockerHolder/bambu.json`](../Prints/AqaraRockerHolder/bambu.json) | [`../Prints/AqaraRockerHolder/AqaraRockerHolder-P2S-PETG.3mf`](../Prints/AqaraRockerHolder/AqaraRockerHolder-P2S-PETG.3mf) | [`../Prints/docs/aqara-rocker-holder.md`](../Prints/docs/aqara-rocker-holder.md) |

### Ceiling mount (`LedLamp-P2S-PETG.3mf`)

![Ceiling mount assembly: monolithic X-truss carrier, Eurolamp PS-150W, Moes ZLD-RCW, 24-ray sunburst heatsinks, and 36 mm standoffs](docs/images/mount-assembly-iso.png)

![Production Plate 2: all 10 black PETG parts nested onto one 222.4 x 245.1 mm build plate](docs/images/mount-plate-all.png)

### Translucent PETG cable channels (`LedLamp-CableChannel-P2S-ClearPETG.3mf`)

![240 mm 3-wire pan cable channel assembly seated in a 9.15 mm inter-strip gap](docs/images/cable-channel-assembly.png)

![Cross-section of the 8.96 x 4.52 mm 3-wire G-hook pan channel](docs/images/cable-channel-section.png)

![200 mm flexible 3-channel side-wall strip along the 18 mm curved steel lamp skirt](docs/images/cable-flex-assembly.png)

![Cross-section of the 15.18 x 6.08 mm flexible 3-slot strip with inward retention barbs](docs/images/cable-flex-section.png)

### Aqara D1 wall switch holder (`AqaraRockerHolder-P2S-PETG.3mf`)

![Aqara D1 WXKG07LM wall holder assembly: bezel, base, and Schneider metal frame flush against the wall](../Prints/docs/images/aqara-holder-assembly.png)

---

## 3. How it fits together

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
- **Use colour temperature only in HA:** `automation.living_room_light_cct_only_guard` automatically restores `3200 K` CCT mode if an integration ever sends `xy` / RGB values.
- **Detachable pan drop (`1.5 mm²` pan buses → `3× WAGO 221-412` → `0.75–1.0 mm²` Moes tails):** join the three **`1.5 mm²` pan bus leads** (`+24 V`, `WW −`, `CW −`) entering through the center `Ø 20 mm` hole to short flexible **`0.75–1.0 mm²` tails** from the Moes output inside the carrier's **integrated 3-gang WAGO 221-412 ceiling dock**, then lock them with `clip_wago`. Inside the pan and along its outer skirt, use the translucent PETG [`cable_channel`](docs/cable-channels.md) organizers to bundle the `1.5 mm²` (`Ø 2.70 mm`) leads cleanly.
- **Parallel strip groups:** feed stripes in groups of 4 (`< 0.6 A` per group) from the perimeter 3-wire bus (`0.75–1.0 mm²` bus, `0.5 mm²` jumpers). Solder pads with heat-shrink/Kapton insulation so nothing shorts to the steel pan.

![Strip end: cut only through the copper pads, three soldered tails, adhesive straight onto the metal](docs/images/strip-end.svg)

### Two-layer mechanical layout (`500 × 54 mm` lamp, `90 mm` total drop from ceiling)

![Layout to scale: top of the 500 mm pan with 24 radial sunburst rays, off-center PSU and Moes on the 1-piece snap-fit ceiling carrier, 4 standoffs at R=200 mm; next to the clean COB-only pan interior](docs/images/layout-top-view.svg)

![Side view: 1-piece PETG snap carrier, inner and outer Y sunburst heatsinks radiating directly to the cool ceiling, 36 mm standoffs, 500 x 54 mm lamp at 90 mm drop](docs/images/side-view.svg)

- **Monolithic 1-piece ceiling carrier + recessed M5 hub cup, cable channels & WAGO 221-412 dock (Layer 1):** mounts onto the recessed `21.8 mm` deep steel cross-bar via **`hub_cup`** (`Ø 20 × 18 mm` into the `Ø 52.2 mm` box for **`M5 × 16`** Phillips bolt + `Ø 9.8 × 1.0 mm` washer). An open **X-truss** holds **Eurolamp PS-150W** at `y = +96 mm` and **Moes ZLD-RCW** at `y = −92 mm`, both recessed to **`1.2 mm`** and locked by **3 side-printed PETG snap U-clips**, plus the **3-gang WAGO 221-412 dock** locked by **`clip_wago`**. All **10 production parts** fit onto **one `222.4 × 245.1 mm` Bambu Lab P2S build plate (`plate_all`)** inside [`mount/LedLamp-P2S-PETG.3mf`](mount/LedLamp-P2S-PETG.3mf). Details and cutting coordinates are in [`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md).
- **Standoffs & low drop (`36 mm` gap → `90 mm` total):** four **`36 mm`** PETG standoffs align with the pan's four mounting holes **`50 mm` from the outer edge** (`R = 200 mm`, `400 mm` diameter across opposite holes), setting the straight-walled `54 mm` diffuser bottom at **`90.0 mm`** from the ceiling.
- **6 tiles cut into a 24-ray 360° "Sunburst" (`0 %` scrap):** 4 tiles ripped twice lengthwise (`5+6+5` fins) yield 12 full `100.3 mm` outer rays, and 2 tiles halved crosswise (`49.5 mm`) + ripped twice yield 12 short inner/corner rays. Bottom faces stay bare aluminum under **centered `20 mm` thermal tape**; fin sides are painted matte black.

---

## 4. Build & reprint checklist

1. **Before tearing down a fixture**, record baseline lux-meter readings ([`docs/brightness.md`](docs/brightness.md)).
2. **Verify ceiling bar clearance (`Plate 1: hub_test`) & print [`mount/LedLamp-P2S-PETG.3mf`](mount/LedLamp-P2S-PETG.3mf):** open `LedLamp/mount/LedLamp-P2S-PETG.3mf` (generated from [`mount/bambu.json`](mount/bambu.json) with Bambu Lab P2S black PETG settings). Print **Plate 1 (`hub_test`) first** (`~39 min`, `14.75 g`), test-fit `hub_cup` onto the recessed steel bar with your **`M5 × 16 mm`** bolt + **`Ø 9.8 mm`** washer, then print **Plate 3 (`fit_template`, `~1h 06m`, `18.27 g`)** and **Plate 2 (`plate_all`, all 10 production parts, `~3h 33m`, `106.80 g`)**. Plate 4 holds a spare `clip_wago` (`~10 min`, `1.26 g`).
3. **Print [`cable_channel/LedLamp-CableChannel-P2S-ClearPETG.3mf`](cable_channel/LedLamp-CableChannel-P2S-ClearPETG.3mf):** test snap force with **Plate 1 (`fit_test`, `~14 min`, `0.40 g`)**, then print **Plate 2 (`channel_240`, `~25 min`, `4.02 g`)** and **2× Plate 3 (`flex_side_200`, `~36 min`, `5.46 g` each)** in clear PETG ([`docs/cable-channels.md`](docs/cable-channels.md)).
4. **Prepare & bond the 24 radial heatsinks:** cut the 6 tiles per Cutting Sheets `01 → 04`, deburr, **mask every flat bottom face completely**, spray matte black, clean pan steel with IPA, and press every ray with centered `20 mm` thermal tape (`fit_template` aligns all 24 rays and checks `13 / 12.6 mm` + `22 mm` clearances in one step).
5. **Rework & wire the pan:** route the `1.5 mm²` bus wires (`+24 V`, `WW −`, `CW −`) cleanly through `channel_240` and `flex_side_200`, solder pads with insulation, and bring the leads + `PE` earth screw lead out through the center `Ø 20 mm` hole.
6. **Bench test & mount Layer 1 / Layer 2:** verify polarity (`brown → L`, `blue → N`) on the Eurolamp PS-150W, enable `do_not_disturb` on Moes ZLD-RCW in Z2M, mount `carrier` + `hub_cup` onto the ceiling cross-bar, click PSU & Moes into place, terminate pan buses into the `3× WAGO 221-412` dock (`clip_wago`), and fasten the 4× `36 mm` standoffs at `R = 200 mm`.
7. **Install the Aqara D1 wall switch & HA automations:** print [`../Prints/AqaraRockerHolder/AqaraRockerHolder-P2S-PETG.3mf`](../Prints/AqaraRockerHolder/AqaraRockerHolder-P2S-PETG.3mf), join the wall switch wires in a WAGO 221-412 behind the Schneider steel frame, snap on `base` + `bezel` ([`docs/wall-switch.md`](docs/wall-switch.md)), and deploy [`../HomeAssistant/docs/living-room-light.md`](../HomeAssistant/docs/living-room-light.md).

---

## Tools

| Script | Does | Changes anything live? |
|---|---|---|
| [`tools/build_pdf.py`](tools/build_pdf.py) | builds [`LedLamp.pdf`](LedLamp.pdf) and ordered cutting sheets [`01-cut-type-A.pdf`](01-cut-type-A.pdf)..[`04-cut-type-D.pdf`](04-cut-type-D.pdf) from Markdown with headless Chrome (`pip install -r tools/requirements.txt`) | No |
| [`../Prints/tools/scad_render.ps1`](../Prints/tools/scad_render.ps1) | renders [`mount/led_lamp_mount.scad`](mount/led_lamp_mount.scad), [`cable_channel/cable_channel.scad`](cable_channel/cable_channel.scad), and [`../Prints/AqaraRockerHolder/aqara_rocker_holder.scad`](../Prints/AqaraRockerHolder/aqara_rocker_holder.scad) into STLs, PNG views, and multi-plate Bambu Studio `.3mf` files | No |

## Docs

| Doc | About |
|---|---|
| [`docs/mounting-and-cooling.md`](docs/mounting-and-cooling.md) | 1-piece snap-fit PETG ceiling mount (`mount/led_lamp_mount.scad`), 24-ray "Sunburst" cutting & layout, thermal result (`≤ 42 °C` at `60 %`) |
| [`docs/cable-channels.md`](docs/cable-channels.md) | translucent clear PETG `240 mm` 3-wire pan channel & `200 mm` flexible skirt strip (`cable_channel/cable_channel.scad`, `LedLamp-CableChannel-P2S-ClearPETG.3mf`) |
| [`docs/cut-01-type-a.md`](docs/cut-01-type-a.md) | Cutting Sheet 01 of 4 (`01-cut-type-A.pdf`): `8× Type A` rays from 4 stock blocks `#1–#4` (saves centers for Sheet 02) |
| [`docs/cut-02-type-b.md`](docs/cut-02-type-b.md) | Cutting Sheet 02 of 4 (`02-cut-type-B.pdf`): `4× Type B` rays from leftover `#1–#4` centers (**requires Sheet 01 first**) |
| [`docs/cut-03-type-c.md`](docs/cut-03-type-c.md) | Cutting Sheet 03 of 4 (`03-cut-type-C.pdf`): `8× Type C` rays from last 2 stock blocks `#5–#6` (cross-cut first) |
| [`docs/cut-04-type-d.md`](docs/cut-04-type-d.md) | Cutting Sheet 04 of 4 (`04-cut-type-D.pdf`): `4× Type D` rays from leftover short `#5–#6` centers (**requires Sheet 03 first**) |
| [`docs/brightness.md`](docs/brightness.md) | how bright the rebuild is vs the old lamp, and the numbers behind it |
| [`docs/parts-candidates.md`](docs/parts-candidates.md) | every strip, controller and power supply evaluated, including the bought Eurolamp PS-150W |
| [`docs/option-b-mains-driver.md`](docs/option-b-mains-driver.md) | the fewer-parts option (a mains Zigbee driver) and why it was not chosen |
| [`docs/wall-switch.md`](docs/wall-switch.md) | installed Aqara D1 `WXKG07LM` wall rocker on Schneider metal frame, printed holder, and `10 s` Night toggle automation |
| [`../Prints/docs/aqara-rocker-holder.md`](../Prints/docs/aqara-rocker-holder.md) | 2-piece white PETG wall holder (`AqaraRockerHolder/aqara_rocker_holder.scad`, `AqaraRockerHolder-P2S-PETG.3mf`), fit coupons & tuning |
| [`../HomeAssistant/docs/living-room-light.md`](../HomeAssistant/docs/living-room-light.md) | live Home Assistant package (`living_room_light.yaml`), `60 %` cap + Boost, Night button cooldown, and Floor Plan console card |
