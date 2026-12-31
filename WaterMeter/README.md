# WaterMeter: Cold-Water Meter Camera (`KV-1.5`)

Autonomous camera built on **AI-Thinker ESP32-CAM + TY-OV3660-21MM-V3.0**, permanently mounted and sealed with neutral silicone beneath the cold-water meter (`KV-1.5`, bezel `Ø64.42 mm`) in the bathroom. It runs on the shared [`MeterCam`](../MeterCam/README.md) service (LXC 104) alongside the gas meter and publishes verified readings to Home Assistant.

> **Status:** **In production** — camera mounted, wiring routed through the 45° corner cable channel, `ref/water.jpg` reference and ROIs calibrated for the final install, publishing to `input_number.water_meter_cold_camera_reading` enabled (`write: true`), firmware `water-cam-2` (30 min deep sleep).

---

## System Architecture

| Component | Where it runs | Configuration |
|---|---|---|
| Camera and optics | Bathroom, under `KV-1.5` | `AI-Thinker ESP32-CAM` + `TY-OV3660-21MM-V3.0` (UXGA `1600×1200`, `vflip=0, hmirror=1, brightness=0, contrast=1, saturation=-2`), `2 × 5 mm` white LEDs on `IO14`/`IO13` (no resistors, PWM **20 kHz**, brightness `120/255`) |
| Enclosure and tools | [`enclosure/`](./enclosure/README.md) | 4-plate `.3mf` for Bambu Lab P2S, **100% Generic PLA**, neutral silicone seal, bottom angled `38°` lighting, `6` printed female sockets for uncut `7.8 mm` pins |
| Cable channel | [`cable-channel/`](./cable-channel/README.md) | 3-plate `.3mf` for Bambu Lab P2S, **Generic PETG**, `500 mm` span (`2 × 250 mm`), 45° profile for splices up to `Ø6.5 mm`, hidden double-butterfly lock |
| Firmware and OTA | [`MeterCam/firmware/gas-cam/`](../MeterCam/firmware/gas-cam) | env `water-cam`, version **`water-cam-2`**, channel `data/firmware/version-water.txt`, binary `water-cam.bin`, deep sleep **`SLEEP_SECONDS=1800`** (30 min), fast debug via `water-cam-setup` (15 s, `water-cam-0`) |
| Recognition and guards | MeterCam, LXC 104 (`cam.lan`, port `8770`) | `meters.water` block (template in [`config.example.json`](../MeterCam/service/config.example.json)), `4` whole-unit drums (`decimals=0, report_decimals=0`, `counter_type: "jump"`, `last_down_margin: 0.25`) |
| Home Assistant | [`water_meter.yaml`](../HomeAssistant/config/packages/water_meter.yaml) | `input_number.water_meter_cold_camera_reading` → `sensor.cold_water_meter_reading` (takes `max` of manual and camera values so Energy statistics stay continuous) |
| Monitoring (Watchdog) | [`metercam_watch.yaml`](../HomeAssistant/config/packages/metercam_watch.yaml) | `sensor.water_camera_last_accepted`, `sensor.water_camera_last_refusal`, `metercam_water_stale` alert after `6 h` and repeat after `24 h` with the refusal reason |
| Monthly submission | [`water_submit.yaml`](../HomeAssistant/config/packages/water_submit.yaml) + MeterBots (LXC 105) | **25th–28th** window, automatic camera mode via `/last_accepted.jpg?meter=water` (submits whole m³ to `dneprvoda.com.ua`) |

---

## Optical Layout and Final Calibration

- **Frame:** `1600×1200` (UXGA JPEG), showing 4 active whole-unit drums (`2 8 9 x`); the leftmost `0` and red liter drums sit physically outside the frame.
- **Enclosure offset and aim (`camera_box.scad`):**
  - Caliper-measured meter bezel: `Ø64.42 mm` (ring inner diameter `Ø65.2 mm` for zip-tie).
  - Lens offset: `X = −6.0 mm` (toward 12 o'clock), `Y = +6.5 mm` (left, toward the hot-water meter), axis yaw `+2.0°` right (`~1.8 mm` at the digit plane).
  - Front lens to bezel distance: `27.6 mm` (`1.4 mm` clearance before the `18×20×2.0 mm` glass).
  - Overall envelope from ring lip to far right edge: `46.35 mm` (measured limit `44.37 + 2.0 = 46.37 mm`).
- **Lighting:** `2 × 5 mm` white LEDs in the lower lid (`X = +28 mm, Y = ±10 mm`, angled `38°` up). Specular glare off the flat glass exits below the OV3660 frame; solid PLA baffle to the glass is `14.55 mm`.
- **Final coordinates (`config.json`, reference `/data/ref/water.jpg` from `2026-12-31-02-02-2898.jpg`):**
  - `rois`: `D0 {305, 83, 230×340}`, `D1 {666, 62, 230×340}`, `D2 {1032, 75, 230×340}`, `D3 {1365, 74, 235×340}`
  - `align.mask_regions`: `[{x: 786, y: 482, w: 814, h: 718}]` (masks the rotating flow star)
  - `align.refine`: `{x: 248, y: 429, w: 520, h: 120, search_px: 20, min_score: 0.85}` (static lower edge of the drum window)

---

## Recognition Pipeline and 5 Defense Layers (`decimals=0`)

Because a single error at `report_decimals=0` equals **`1 m³`**, `MeterCam` enforces a full 5-layer defense stack:

1. **Two-stage alignment and geometry (`reader.align` + `digits.align_gate`):**
   - ORB with drums and flow star masked on both reference and incoming frames (`mask_rois: true`, `mask_query: true`, `mask_regions`).
   - Stage-2 fine shift refinement against the static lower window bezel (`matchTemplate`, **single** final warp without double blur).
   - Gate: `min_inliers: 80`, `min_inlier_ratio: 0.45`, `max_shift_px: 80`, `max_rotation_deg: 5.0`, `min_scale/max_scale: 0.95..1.05`, `max_reproj_rmse: 2.5`, `min_inlier_span_px: 200`, `max_roi_oob_px: 35`, `refine.min_score: 0.85`.
2. **ROI quality check and shadow normalization (`check_roi_quality` + `row_normalize`):**
   - On raw crops prior to normalization: `min_laplacian_var: 3.5`, `min_mean: 30`, `max_mean: 215`, `max_clip_high: 0.15`, `max_clip_low: 0.40`.
   - Row-wise normalization `row_normalize` (`p15`/`p97`, vertical `GaussianBlur`, contrast floor `span >= 35.0`) removes the lower-bezel shadow without amplifying noise on fogged or dark frames.
3. **3-model quorum and TTA:**
   - Primary `dig-class100-0182-s2_q.tflite` + confirming `dig-class100-0180-s2-q.tflite` and `dig-cont_0900_s3_q.tflite`.
   - Requires 3/3 final-value agreement, circular per-drum diff `<= 0.35`, and `confirm_model_min_confidence >= 0.5`.
   - TTA stability check across `±4 px` shifts (`max_spread <= 0.30`).
4. **Drum mechanics and burst verification:**
   - `counter_type: "jump"`, `round_last_drum_down: true`, `last_down_margin: 0.25` (advances to the next m³ around `.75`).
   - `max_upper_phase_offset: 0.30` — rejects frames catching upper drums `D0..D2` mid-carry.
   - `confirm.samples: 2`, `max_last_digit_step: 0`; `gate()` checks `min_confidence` (`0.8` for `D0..D2`, `0.5` for `D3`) on **every** sample in the burst.
5. **Gate, cross-wake confirmation, and state integrity:**
   - `gate`: `max_delta: 1.0`, `max_rate_per_hour: 0.5`, `max_delta_cap: 5.0`, `tolerance_down: 0.0`, `require_prevalue: true`.
   - `confirm.wakes: 2` (`pending_max_age_s: 10800`): an increase is accepted only after **2 consecutive** agreeing wakes (`pending.json`).
   - `elapsed_s` is applied only when `last_accepted.json.value == prevalue`; `last_accepted.json` updates only **after** `ha_publish()` succeeds.

---

## Digital Blueprints and 3D Documentation (No Photographs)

### Enclosure, Skeleton, and Focus Keys ([`enclosure/README.md`](./enclosure/README.md))
- CAD sources: [`camera_box.scad`](./enclosure/camera_box.scad), [`focus_tools.scad`](./enclosure/focus_tools.scad), [`skeleton.scad`](./enclosure/skeleton.scad)
- Bambu Studio project (4 plates, PLA): [`WaterMeter-Enclosure-P2S.3mf`](./enclosure/WaterMeter-Enclosure-P2S.3mf), [`bambu.json`](./enclosure/bambu.json)
- Vector blueprints:
  - [`enclosure-blueprint.svg`](./enclosure/drawings/enclosure-blueprint.svg) — optical cross-section, lid, and parameter table
  - [`wiring-pinout.svg`](./enclosure/drawings/wiring-pinout.svg) — ESP32-CAM pinout, 6 printed female sockets, and assembly order
  - [`focus-tools-blueprint.svg`](./enclosure/drawings/focus-tools-blueprint.svg) — `counter_wrench` and 4-tooth `focus_key` for `Ø7.0 mm`

![Enclosure blueprint](./enclosure/drawings/enclosure-blueprint.svg)
![Wiring diagram](./enclosure/drawings/wiring-pinout.svg)

### 45° Corner Cable Channel ([`cable-channel/README.md`](./cable-channel/README.md))
- CAD source: [`cable_channel.scad`](./cable-channel/cable_channel.scad)
- Bambu Studio project (3 plates, PETG): [`WaterMeter-CableChannel-P2S.3mf`](./cable-channel/WaterMeter-CableChannel-P2S.3mf), [`bambu.json`](./cable-channel/bambu.json)
- Vector blueprint: [`cable-channel-blueprint.svg`](./cable-channel/drawings/cable-channel-blueprint.svg)

![Cable channel blueprint](./cable-channel/drawings/cable-channel-blueprint.svg)

---

## Bill of Materials (BOM)

| Item | Specification |
|---|---|
| Controller + camera | `AI-Thinker ESP32-CAM` + `TY-OV3660-21MM-V3.0` (`Ø7.0 mm`, bundled with `ESP32-CAM-MB` for initial USB flashing) |
| Power | `LDNIO A2219` adapter (`5 V, 2.4 A`) + 2-core cable (`+5 V` / `GND`) |
| Lighting | `2 × 5 mm` white LEDs (no resistors, `IO14` left `+`, `IO13` right `+`, common `GND`) |
| Protective window | `18 × 20 × 2.0 mm` clear glass / acrylic |
| Fasteners and sealing | `4 × M2×10..12 mm` screws + `4 × M2` nuts, clamp-ring zip-tie for `Ø64.4 mm`, mini zip-tie `≤ 2.6 × 2.0 mm`, neutral sanitary silicone |
| Filament | `Generic PLA` (enclosure `57.57 g`, keys `9.53 g`, skeleton `9.77 g`, lid `8.38 g`) + `Generic PETG` (`500 mm` cable channel — `30.88 g`) |

---

## Verification and Operation

- **MeterCam (tests):**
  - `python MeterCam/tests/test_reader.py` (arithmetic + in-container OpenCV/TFLite/Flask)
  - `python MeterCam/tests/test_routes.py`
  - `python MeterCam/tests/test_firmware_config.py`
  - `docker exec metercam python tests/test_panel.py`
- **Home Assistant (tests):**
  - `python HomeAssistant/tools/check_automations.py`
  - `python HomeAssistant/tools/test_water_submit.py`
- **Firmware:** build strictly from PowerShell (`Set-Location MeterCam\firmware\gas-cam; pio run -e water-cam`); deploy over OTA by uploading `water-cam-<n>.bin` → `water-cam.bin` first, then updating `version-water.txt`.
- **Web panel:** `http://cam.lan/` (tab `water`) — live frame, `pending` status, `align`, `quality`, `tta`, `confirm_models`, and `Replay`.
