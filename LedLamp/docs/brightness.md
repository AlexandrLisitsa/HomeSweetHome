# How bright will it be?

**About 7500–8300 lm out of the diffuser at any colour temperature, from about 115–122 W at the wall** (full `500 mm` pan packed edge to edge: ~37–40 stripes, `~13.5–14.5 m`).

![Light out of the diffuser: the old lamp's label, a realistic estimate of it, and the rebuild stages](images/brightness-chart.svg)

How the numbers are worked out:

![How a Zigbee controller shares warm and cool: the two duties always add up to 100 %](images/cct-mixing.svg)

- **Strip:** 1400 lm/m at 14 W/m, but that is **both** channels at 100 %. A Zigbee colour-temperature controller mixes
  the two whites so they add up to 100 %: at 2700 K only WW is on, at 6500 K only CW, in between both share. So the
  usable maximum is **one channel's worth: 700 lm/m at 7 W/m**. No Zigbee CCT controller found can change this:
  MiBoxer confirms its controllers [keep 50 % + 50 % at neutral and "it can not be changed"](https://forum.miboxer.com/t/fut035z-setting-both-channels-to-100-in-dual-white-color-mode/249).
- **Diffuser:** an opal cover passes about 80 %.
- **Power supply + controller:** Eurolamp PS-150W (`η = 85%`) × Moes ZLD-RCW (`~98%`) ≈ `83%`.

| | LED power | From the wall | Light out of the diffuser |
|---|---|---|---|
| **Final `500 mm` pan, 37–40 stripes (`~13.5–14.5 m`), any CCT** | **95–102 W** | **≈ 115–122 W** | **≈ 7500–8300 lm** |
| Previous 28-stripe plan (`~10.8–11.9 m`, 480 mm estimate) | 76–83 W | ≈ 90–100 W | ≈ 6000–6700 lm |
| First plan, 16 stripes (`~5.7 m`) | 40 W | 48 W | ≈ 3200 lm |
| Luxel, label | — | 72 W | 5400 lm |
| Luxel, realistic guess | — | ~45–55 W | ~3000–4000 lm |

**The Luxel's real output:** a "72 W" Chinese fitting usually draws 45–55 W, and at 70–75 lm per wall-watt that is
**3000–4000 lm** with both colour channels on (neutral). Against it, filling the full `500 mm` pan gives **more than twice the usable light** at any colour temperature (and even more at the warm and cool extremes, where the original fixture only drove half its LEDs). For an 18–20 m² living room, ~3000 lm is comfortable general light, so the lamp will normally run dimmed with ample headroom and lower operating temperature.

**Why the 100 W PSU was replaced:** at `~13.5–14.5 m`, single-channel LED load reaches `~95–102 W` (`~4.0–4.3 A` at 24 V) — right at a 100 W supply's continuous limit. Stepping up to the **Eurolamp PS-150W (150 W / 6.25 A)** keeps PSU load at `~65–70%`, well inside its `ta = 45 °C` ceiling rating.

**Measure instead of guessing:** put a phone lux-meter app on the floor under the lamp, and write down readings at warm, neutral and cool before and after the rebuild at the same spot.
