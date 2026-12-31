# WaterMeter: камера для счётчика холодной воды (`КВ-1,5`)

Автономная камера на **AI-Thinker ESP32-CAM + TY-OV3660-21MM-V3.0**, постоянно установленная и герметично заклеенная нейтральным силиконом под счётчиком холодной воды (`КВ-1,5`, крышка `Ø64,42 мм`) в ванной комнате. Работает на общем сервисе [`MeterCam`](../MeterCam/README.md) (LXC 104) параллельно с газовым счётчиком и передаёт проверенные показания в Home Assistant.

> **Статус:** **В бою (production)** — камера смонтирована, проводка проложена через угловой 45° кабель-канал, эталон `ref/water.jpg` и ROI откалиброваны под финальный монтаж, запись в `input_number.water_meter_cold_camera_reading` включена (`write: true`), прошивка `water-cam-2` (сон 30 мин).

---

## Архитектура системы

| Компонент | Где живёт | Конфигурация |
|---|---|---|
| Камера и оптика | Ванная, под `КВ-1,5` | `AI-Thinker ESP32-CAM` + `TY-OV3660-21MM-V3.0` (UXGA `1600×1200`, `vflip=0, hmirror=1, brightness=0, contrast=1, saturation=-2`), `2 × 5 мм` белых LED на `IO14`/`IO13` (без резисторов, PWM **20 кГц**, яркость `120/255`) |
| Корпус и оснастка | [`enclosure/`](./enclosure/README.md) | 4-стольный `.3mf` для Bambu Lab P2S, **100% Generic PLA**, герметизация нейтральным силиконом, нижняя косая подсветка `38°`, `6` печатных гнёзд «мама» под нерезаные пины `7,8 мм` |
| Кабель-канал | [`cable-channel/`](./cable-channel/README.md) | 3-стольный `.3mf` для Bambu Lab P2S, **Generic PETG**, пролёт `500 мм` (`2 × 250 мм`), профиль 45° под спайку до `Ø6,5 мм`, скрытый замок «двойная бабочка» |
| Прошивка и OTA | [`MeterCam/firmware/gas-cam/`](../MeterCam/firmware/gas-cam) | env `water-cam`, версия **`water-cam-2`**, канал `data/firmware/version-water.txt`, бинарник `water-cam.bin`, сон **`SLEEP_SECONDS=1800`** (30 мин), буст-отладка через `water-cam-setup` (15 с, `water-cam-0`) |
| Распознавание и защита | MeterCam, LXC 104 (`192.168.0.8:8770`) | Блок `meters.water` (шаблон в [`config.example.json`](../MeterCam/service/config.example.json)), `4` целых барабана (`decimals=0, report_decimals=0`, `counter_type: "jump"`, `last_down_margin: 0.25`) |
| Home Assistant | [`water_meter.yaml`](../HomeAssistant/config/packages/water_meter.yaml) | `input_number.water_meter_cold_camera_reading` → `sensor.cold_water_meter_reading` (берёт `max` между ручным и камерным значением, статистика Energy непрерывна) |
| Мониторинг (Watchdog) | [`metercam_watch.yaml`](../HomeAssistant/config/packages/metercam_watch.yaml) | `sensor.water_camera_last_accepted`, `sensor.water_camera_last_refusal`, алерт `metercam_water_stale` через `6 ч` и повторный через `24 ч` с причиной отказа |
| Ежемесячная подача | [`water_submit.yaml`](../HomeAssistant/config/packages/water_submit.yaml) + MeterBots (LXC 105) | Окно **25–28** число, автоматический camera-режим через `/last_accepted.jpg?meter=water` (отправка целых м³ в `dneprvoda.com.ua`) |

---

## Оптическая схема и финальная калибровка

- **Кадр:** `1600×1200` (UXGA JPEG), видны 4 активных целых барабана (`2 8 9 x`); крайний левый `0` и красные литровые барабаны физически выходят за пределы кадра.
- **Смещение и наводка корпуса (`camera_box.scad`):**
  - Крышка счётчика по штангенциркулю: `Ø64,42 мм` (внутренний диаметр кольца `Ø65,2 мм` под стяжку).
  - Смещение линзы: `X = −6,0 мм` (к 12 часам), `Y = +6,5 мм` (влево, к горячему счётчику), разворот оси `+2,0°` вправо (`~1,8 мм` на плоскости цифр).
  - Дистанция от передней линзы до крышки: `27,6 мм` (зазор `1,4 мм` перед стеклом `18×20×2,0 мм`).
  - Габарит от губки кольца до дальней правой кромки: `46,35 мм` (предел замера `44,37 + 2,0 = 46,37 мм`).
- **Освещение:** `2 × 5 мм` белых LED в нижней части крышки (`X = +28 мм, Y = ±10 мм`, наклон `38°` вверх). Зеркальный блик от плоского стекла уходит вниз за границу кадра OV3660; сплошная перегородка PLA до стекла — `14,55 мм`.
- **Финальные координаты (`config.json`, эталон `/data/ref/water.jpg` от `2026-12-31-02-02-2898.jpg`):**
  - `rois`: `D0 {305, 83, 230×340}`, `D1 {666, 62, 230×340}`, `D2 {1032, 75, 230×340}`, `D3 {1365, 74, 235×340}`
  - `align.mask_regions`: `[{x: 786, y: 482, w: 814, h: 718}]` (маскирует вращающуюся звёздочку)
  - `align.refine`: `{x: 248, y: 429, w: 520, h: 120, search_px: 20, min_score: 0.85}` (статичная нижняя рамка окна барабанов)

---

## Конвейер распознавания и 5 слоёв защиты (`decimals=0`)

Так как при `report_decimals=0` одна ошибка равна **`1 m³`**, в `MeterCam` внедрён полный 5-блочный комплекс защиты:

1. **Двухэтапное выравнивание и геометрия (`reader.align` + `digits.align_gate`):**
   - ORB с маской барабанов и звёздочки как на эталоне, так и на входящем кадре (`mask_rois: true`, `mask_query: true`, `mask_regions`).
   - 2-й этап точной доводки сдвига по неподвижной нижней рамке окна (`matchTemplate`, **единый** финальный warp без двойного размытия).
   - Контроль: `min_inliers: 80`, `min_inlier_ratio: 0.45`, `max_shift_px: 80`, `max_rotation_deg: 5.0`, `min_scale/max_scale: 0.95..1.05`, `max_reproj_rmse: 2.5`, `min_inlier_span_px: 200`, `max_roi_oob_px: 35`, `refine.min_score: 0.85`.
2. **Контроль качества и нормализация тени (`check_roi_quality` + `row_normalize`):**
   - По сырым кропам до нормализации: `min_laplacian_var: 3.5`, `min_mean: 30`, `max_mean: 215`, `max_clip_high: 0.15`, `max_clip_low: 0.40`.
   - Построчная нормализация `row_normalize` (`p15`/`p97`, вертикальный `GaussianBlur`, нижний пол контраста `span >= 35.0`) убирает тень нижней рамки без раздувания шума на запотевших или тёмных кадрах.
3. **Кворум 3 моделей и TTA:**
   - Основная `dig-class100-0182-s2_q.tflite` + подтверждающие `dig-class100-0180-s2-q.tflite` и `dig-cont_0900_s3_q.tflite`.
   - Требуется совпадение итогового значения 3/3, побарабанное круговое расхождение `<= 0.35`, `confirm_model_min_confidence >= 0.5`.
   - TTA-проверка стабильности на сдвигах `±4 px` (`max_spread <= 0.30`).
4. **Механика барабанов и проверка серии:**
   - `counter_type: "jump"`, `round_last_drum_down: true`, `last_down_margin: 0.25` (переход на следующий куб около `.75`).
   - `max_upper_phase_offset: 0.30` — отклоняет кадры, где старшие барабаны `D0..D2` застигнуты в середине переноса.
   - `confirm.samples: 2`, `max_last_digit_step: 0`; `gate()` проверяет `min_confidence` (`0.8` для `D0..D2`, `0.5` для `D3`) по **каждому** кадру пачки.
5. **Ворота, межпробужденческое подтверждение и целостность состояния:**
   - `gate`: `max_delta: 1.0`, `max_rate_per_hour: 0.5`, `max_delta_cap: 5.0`, `tolerance_down: 0.0`, `require_prevalue: true`.
   - `confirm.wakes: 2` (`pending_max_age_s: 10800`): рост принимается только после **2 последовательных** согласных пробуждений (`pending.json`).
   - `elapsed_s` учитывается только при совпадении `last_accepted.json.value == prevalue`; `last_accepted.json` обновляется только **после** успешного `ha_publish()`.

---

## Цифровые чертежи и 3D-документация (без фотографий)

### Корпус, скелет и ключи фокусировки ([`enclosure/README.md`](./enclosure/README.md))
- CAD-исходники: [`camera_box.scad`](./enclosure/camera_box.scad), [`focus_tools.scad`](./enclosure/focus_tools.scad), [`skeleton.scad`](./enclosure/skeleton.scad)
- Проект Bambu Studio (4 стола, PLA): [`WaterMeter-Enclosure-P2S.3mf`](./enclosure/WaterMeter-Enclosure-P2S.3mf), [`bambu.json`](./enclosure/bambu.json)
- Векторные чертежи:
  - [`enclosure-blueprint.svg`](./enclosure/drawings/enclosure-blueprint.svg) — оптическое сечение, крышка и таблица параметров
  - [`wiring-pinout.svg`](./enclosure/drawings/wiring-pinout.svg) — распиновка ESP32-CAM, 6 печатных гнёзд «мама» и порядок сборки
  - [`focus-tools-blueprint.svg`](./enclosure/drawings/focus-tools-blueprint.svg) — `counter_wrench` и 4-зубый `focus_key` под `Ø7,0 мм`

![Чертёж корпуса](./enclosure/drawings/enclosure-blueprint.svg)
![Схема проводки](./enclosure/drawings/wiring-pinout.svg)

### Угловой кабель-канал 45° ([`cable-channel/README.md`](./cable-channel/README.md))
- CAD-исходник: [`cable_channel.scad`](./cable-channel/cable_channel.scad)
- Проект Bambu Studio (3 стола, PETG): [`WaterMeter-CableChannel-P2S.3mf`](./cable-channel/WaterMeter-CableChannel-P2S.3mf), [`bambu.json`](./cable-channel/bambu.json)
- Векторный чертёж: [`cable-channel-blueprint.svg`](./cable-channel/drawings/cable-channel-blueprint.svg)

![Чертёж кабель-канала](./cable-channel/drawings/cable-channel-blueprint.svg)

---

## Материалы (BOM)

| Позиция | Спецификация |
|---|---|
| Контроллер + камера | `AI-Thinker ESP32-CAM` + `TY-OV3660-21MM-V3.0` (`Ø7,0 мм`, в комплекте с `ESP32-CAM-MB` для первой USB-прошивки) |
| Питание | Блок `LDNIO A2219` (`5 В, 2,4 А`) + 2-жильный кабель (`+5 V` / `GND`) |
| Подсветка | `2 × 5 мм` белых светодиода (без резисторов, `IO14` левый `+`, `IO13` правый `+`, общий `GND`) |
| Защитное стекло | `18 × 20 × 2,0 мм` прозрачное стекло / акрил |
| Крепёж и герметизация | `4 × M2×10..12 мм` винта + `4 × M2` гайки, стяжка на кольцо `Ø64,4 мм`, мини-стяжка `≤ 2,6 × 2,0 мм`, нейтральный санитарный силикон |
| Филамент | `Generic PLA` (корпус `57,57 г`, ключи `9,53 г`, скелет `9,77 г`, крышка `8,38 г`) + `Generic PETG` (кабель-канал `500 мм` — `30,88 г`) |

---

## Проверка и эксплуатация

- **MeterCam (тесты):**
  - `python MeterCam/tests/test_reader.py` (арифметика + в контейнере OpenCV/TFLite/Flask)
  - `python MeterCam/tests/test_routes.py`
  - `python MeterCam/tests/test_firmware_config.py`
  - `docker exec metercam python tests/test_panel.py`
- **Home Assistant (тесты):**
  - `python HomeAssistant/tools/check_automations.py`
  - `python HomeAssistant/tools/test_water_submit.py`
- **Прошивка:** сборка строго из PowerShell (`Set-Location MeterCam\firmware\gas-cam; pio run -e water-cam`), выкладка по OTA — сначала `water-cam-<n>.bin` → `water-cam.bin`, затем `version-water.txt`.
- **Веб-панель:** `http://192.168.0.8:8770/` (вкладка `water`) — живой кадр, статус `pending`, `align`, `quality`, `tta`, `confirm_models` и `Replay`.
