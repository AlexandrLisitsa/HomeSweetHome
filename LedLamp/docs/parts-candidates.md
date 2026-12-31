# All candidates found

## CCT COB strip, 24 V, 3-wire

| Product | Shop | UAH/m | Specs | Notes |
|---|---|---|---|---|
| LEDTech 24v COB/FCOB CCT 2700–6500K | [prom.ua](https://prom.ua/ua/p2655960753-svetodiodnaya-lenta-ledtech.html) | 225 | 14 W/m, 608 LED/m, Ra>90, 10 mm | **Pick** |
| LT COB-24-MW-608, 7+7 W/m | [svetum.com.ua](https://svetum.com.ua/ua/catalog/svetodiodnaya-lenta/led-lenta-lt-cob-608sht-m-7-7w-m-24v-ip20-2700-6500k-multi-white-10mm-cob-24-mw-608-91106/) | 216 | 14 W/m, CRI 90, 10 mm, IP20 | Sold in 5 m steps only |
| RISHANG RM0821MC-L 2700/6500K | [prom.ua](https://prom.ua/ua/p3183914534-svetodiodnaya-lenta-cct.html) | 213 | 10 W/m, Ra>90, 8 mm | A third less light per metre |
| RISHANG RM0831MC-A-1 2700/5700K | [prom.ua](https://prom.ua/ua/p2305934391-svetodiodnaya-lenta-cct.html) | 181 | 10 W/m, 950 lm/m | Only to 5700 K |
| ISOBO V-PRO COB 608 CCT | [prom.ua (VOLT)](https://prom.ua/ua/p2726360045-svetodiodnaya-lenta-cob.html) | 275 | 7 W/m, CRI≥90 | Half the light per metre |
| COLORS D8140SWW, 2835 SMD, 19.2 W/m | [lightland.com.ua](https://lightland.com.ua/catalog/svitlodiodna-strichka/led-strichka-colors-140-2835-24v-ip33-19-2w-1710lm-2700-6000k-5m-d8140sww-24v-10mm/) | 311 | 1710 lm/m, CRI 90 | Most light per metre, but 1553 per reel breaks the budget; SMD, not COB |

## Zigbee CCT controllers

| Product | Shop | UAH | Specs | Zigbee2MQTT |
|---|---|---|---|---|
| **Moes ZLD-RCW** RGB+CCT (pick) | [prom.ua (SELLBOT)](https://prom.ua/ua/p2985124892-kontroler-svitlodiodnih-strichok.html) · [Ledenerho, 985](https://prom.ua/ua/p3002089686-kontroler-svitlodiodnih-strichok.html) | 849 | 12–24 V, 6 A/ch, 90×40×24 mm | [ZLD-RCW_1](https://www.zigbee2mqtt.io/devices/ZLD-RCW_1.html) |
| MiBoxer E2-ZR W+CCT 2-in-1 (first pick) | [prom.ua (OPTSVET)](https://prom.ua/ua/p2560711030-kontroller-light-tunable.html) · [VITRINA, 1342](https://prom.ua/ua/p3204911948-kontroler-tunable-white.html) | 1210 | 12–24 V, 12 A, 17.6 mm thick, + RF | [E2-ZR](https://www.zigbee2mqtt.io/devices/E2-ZR.html) |
| MiBoxer FUT037Z+ 3-in-1 RGB/RGBW/RGB+CCT | [OLX, Poltava](https://www.olx.ua/d/uk/obyavlenie/svtlododniy-kontroler-mi-light-fut037z-dlya-keruvannya-rgb-rgbw-ta-rgb-cct-led-strchkami-ID10QSv3.html), private seller, ~807 delivered | 679 | 12–24 V, 6 A/ch, 12 A, 74.5×36×17 mm, 16 kHz, + RF | [FUT037Z+](https://www.zigbee2mqtt.io/devices/FUT037Z_.html) |
| Tuya C02Z (BTF-Lighting and others), dual white | [prom.ua (sxemki)](https://prom.ua/ua/p2372158782-svetodiodnyj-kontroller-zigbee.html) | 600 | 5–24 V, 7.5 A/ch, 74.5×35.6×16.5 mm | [TS0502B](https://www.zigbee2mqtt.io/devices/TS0502B.html). **Out of stock** on 2026-10-03 |
| LEDLIGHT CCT 10A (Tuya) | [prom.ua](https://prom.ua/p1895615627-kontroller-cct-24v.html) | 670 | 12–24 V, 53×23×9 mm | **Out of stock** on 2026-10-03 |
| Aqara Dimming Module T1 (ZNDDMK11LM) | [prom.ua (SELLBOT)](https://prom.ua/ua/p1635906039-kontroler-svitlodiodnih-strichok.html) | 1599 | 12/24 V, 75×33×19 mm | [ZNDDMK11LM](https://www.zigbee2mqtt.io/devices/ZNDDMK11LM.html): warmest ≈ 2700 K |
| Gledopto GL-C-203P (= GL-C-006P) | [prom.ua](https://prom.ua/ua/p2362622820-led-kontroler-gledopto.html) | 780 | Pro+ CCT | [GL-C-006P](https://www.zigbee2mqtt.io/devices/GL-C-006P.html). **Out of stock** |
| Sunricher SR-ZG9101CS (single channel) | [svl.ua](https://svl.ua/kontroleri-prijmachi-zigbee/1475-sr-zg9101cs-dimmer.html) | 1578 | 12–36 V, 8 A | [SR-ZG9101CS](https://www.zigbee2mqtt.io/devices/SR-ZG9101CS.html); only for the two-dimmer route |

## 24 V power supplies (bought & superseded candidates)

### Ceiling-layer open-frame PSU (bought — final pick)

Because the full `500 mm` pan holds ~37–40 COB stripes (`~13.5–14.5 m`, drawing **~95–102 W** at full single-channel output), a 100 W supply would run near 100 % load. Moving electronics onto the ceiling removed the slim stick height constraint inside the diffuser, allowing a larger open-frame perforated PSU with ~30–35 % thermal headroom:

| Product | Status | Specs | Measured size, mm | Notes |
|---|---|---|---|---|
| **Eurolamp PS-150W** | **Bought** | 24 V, 6.25 A, 150 W, IP20 perforated metal, `η = 85%`, `ta = 45 °C`, `tc = 85 °C`, 3-year warranty | **214.0 × 52.3 × 27.30** | ~65–70 % load at full output. No bottom mounting threads; held on ceiling PETG carrier (`215.6 × 53.4 mm` pocket) by two printed snap U-clips across solid end zones |

### Superseded 100 W stick power supplies (tried inside diffuser)

Previously tested or evaluated while electronics still sat inside the lamp pan (retired because `~14 m` of strip reaches `~100 W` and sticking electronics inside the diffuser blocks light and traps heat):

Searched on prom.ua, Epicentr and led-story.ua on **2026-10-11**. Rozetka refused automated lookups (HTTP 403);
its [Diasha 24V 100W listing](https://build.rozetka.com.ua/compensators-diasha-155325695/p557758671/) is probably the
same stick as below, with compound filling and soft start, but its size and case couldn't be checked.

| Product | Shop | UAH | Size, mm | Notes |
|---|---|---|---|---|
| Diasha PPF-SL-C-24V-120W "pencil" | [prom.ua (EcoLed, 98 %)](https://prom.ua/ua/p2638245727-ultratonkij-blok-pitaniya.html), Smart | 320 | 340×17×18 | Previous 28-stripe pick before full-pan upgrade and ceiling-mount move |
| Diasha PPF-SL-C-24V-100W "pencil" | [prom.ua (Art-Studio, 97 %)](https://prom.ua/ua/p2608848531-ultratonkij-blok-zhivlennya.html) · [prom.ua (EcoLed)](https://prom.ua/ua/p2638245725-ultratonkij-blok-pitaniya.html), Smart | 240 | 340×17×18 | Same stick at 100 W, 1-year warranty (Art-Studio); 76–83 % load, too tight with a stripe heating it |
| PROLUM Series-UTF 100W 24V 4.17 A | [Epicentr](https://epicentrk.ua/shop/mplc-blok-zivlenna-prolum-series-utf-100w-24v-4-17a-28542068-1f0868ae-9ece-6d06-8086-1948ee52c82a.html) (free to Epicentr lockers) · [prom.ua (Infolight), 564](https://prom.ua/ua/p2722187405-blok-pitaniya-ultratonkij.html) | 512 | 264×21.5×20 | **Swap**: sealed aluminium, IP67, short-circuit/overload/overheat/overvoltage, 24 months. No Smart |
| LED STORY Profi 24V 4.1A 100W | [led-story.ua](https://led-story.ua/blok-zhivlennja-24v-41a-100w-ip20-ultratonkij-dovgij-korpus-led-story-profi/) | 390 | 317×17×17 | Metal, overload/short-circuit/overheat, 2 years; not on prom.ua or Epicentr; stock unclear |
| LED STORY Profi 100W IP67 | [led-story.ua](https://led-story.ua/blok-zhivlennja-100vt-24v-41a-ip67-tonkij-metalevij-germetichnij-led-story-profi/) | 509 | 317×20×20 | Metal, sealed; reaches 60–70 °C at full load per the shop |
| BIOM STICK BPBLS-72-24 | [prom.ua (LedDiod, 98 %)](https://prom.ua/p2930574859-blok-pitaniya-biom.html) | 402 | 313×15×18 | BIOM's largest 24 V stick: 72 W covers only ~24 stripes. Two of them (0 V joined, +24 V never joined) would do |
| LUMINARIA S-24V-72W | [prom.ua](https://prom.ua/p2432183285-blok-pitaniya-luminaria.html) | 395 | 312×18×18 | 72 W, too small |
| Voltronic "PSW24-100" | [prom.ua (Brooklyn)](https://prom.ua/p3157972390-impulsnyj-blok-pitaniya.html) | 333 | 312×18×18 | **Rejected**: plastic, no short-circuit or overload protection |

Epicentr's BIOM sticks go up to 36 W at 24 V only.

## 24 V power supplies, 100–150 W, not stick-shaped

Searched on prom.ua on **2026-10-11**, after the layout changed to 27–30 stripes laid edge to edge
(≈ 11–12 m, at most ≈ 83 W / 3.5 A). Any unit up to about 50 mm wide and 24 mm tall fits in a rim segment
outside the strip band.

| Product | Shop | UAH | Size, mm | Notes |
|---|---|---|---|---|
| BIOM BPTH-24-150, 24 V 6.25 A | [prom.ua (Elektra&Eko, 99 %)](https://prom.ua/ua/p3036358367-blok-pitaniya-biom.html) | 557 | 154×34×13 | Not a stick (picked briefly on 2026-10-11): IP44, short-circuit and overload protection, 24-month warranty; ~55 % load. There is no 100 W BIOM slim |
| Mi-light SSGL-100-24, 24 V 100 W | [prom.ua (OPTSVET, 96 %)](https://prom.ua/p2456680778-blok-pitaniya-light.html) | 771 | 145×48×24 | Best true 100 W: metal, IP20, 36-month warranty. Title says 4.2 A, spec table says 2.5 A, so ask the seller |
| BIOM LED-24-100, 24 V 4.2 A | [prom.ua (OPTSVET)](https://prom.ua/p2119697587-blok-pitaniya-biom.html) | 201 | 138×50×23 | Budget fallback: BIOM's cheap line, not Professional; protections not listed; 83 % load |
| Mean Well LPV-100-24, 24 V 4.2 A | [prom.ua (Baza Elektryky, 99 %)](https://prom.ua/p2577344719-blok-pitaniya-mean.html) | 1035 | 190×37×52 | Best documented (88 %, short/overload/OVP), but 52 mm tall, so it lies on its side; heavy and pricey |
| Mean Well LRS-100-24 | [prom.ua (Baza Elektryky)](https://prom.ua/p2577344712-blok-pitaniya-mean.html) | 675 | 129×97×30 | **Rejected**: 97 mm too wide for a rim segment |

## Slim 24 V power supplies, 60 W (the old 16-stripe layout)

| Product | Shop | UAH | Size, mm | Notes |
|---|---|---|---|---|
| LED STORY Profi 60W slim | [led-story.ua](https://led-story.ua/blok-24v-zhivlennja-led-strichok-60w-25a-tonkij-korpus-ip20-led-story-profi/) | 218 | 297×17×17 | Fallback; house brand, in stock |
| **BIOM STICK BPBLS-60-24** | [prom.ua (MaxiLight)](https://prom.ua/ua/p1368494384-blok-pitaniya-biom.html) · [prom.ua (LedSpectr), 353](https://ledspectr.com.ua/ua/p1368396659-blok-pitaniya-biom.html) | 327 | 313×15×18 | First pick, too small for the dense layout; known brand. Out of stock at biom.ua (358), svetum and 5watt on 2026-10-03; samsnab (315) only by Viber inquiry |
| COXO DS-60-24 | [lightland](https://lightland.com.ua/catalog/bloky-zhyvlennya/ds-60-24/) | 585 | 130×53×27 | CE/CQC, 85 %, 3-year warranty; over budget |
| EUROLAMP PS 60W 24V 2.5A | [eurolamp.ua](https://eurolamp.ua/shop/product/eurolamp-blok-zhyvlennia-dlia-svitlodiodnoi-strichky-60w-24v-2-5a/) | 469 | 116×53×27 | Out of stock; rated only to +40 °C |
| No-name XJK-60-24 | [prom.ua](https://prom.ua/ua/p2718370633-blok-pitaniya-24v.html) | 206 | 123×34×22 | Risky: ripple and inflated rating |

---
