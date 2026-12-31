# The camera firmware

`firmware/gas-cam/` is an AI-Thinker ESP32-CAM (OV2640, 4 MB PSRAM) on PlatformIO
with the Arduino core. It has one build, `src/main.cpp`. The board-specific
pins are in `include/board.h`; secrets and tunables are in `include/config.h`,
which is gitignored and copied from `include/config.h.example`.

## Wiring

| What | Pin | Notes |
| --- | --- | --- |
| Left LED | **IO14** | white, anode to the pin, cathode to GND, **no resistor** |
| Right LED | **IO13** | same |
| On-board flash | IO4 | never lit; held LOW, including through deep sleep |
| GND | either GND pin | |

On the AI-Thinker's left header, top to bottom, the pins are: 5V · **GND** ·
IO12 · **IO13** · IO15 · **IO14** · IO2 · IO4.

- **No resistors, white LEDs only.** A white LED drops 3.0–3.2 V against the
  pin's 3.3 V, so the pin's own driver limits the current, and the LEDs are lit
  about a second per wake. A red or yellow LED (about 2 V) wired the same way
  draws as much as the pin can give, roughly 40 mA, which is the ESP32's
  absolute maximum. Red is wrong here anyway: under red light the red decimal
  drums wash out.
- **Why 13 and 14.** With no SD card the free pins are 2, 4, 12, 13, 14 and
  15. 16 is PSRAM chip-select. 2, 12 and 15 are strapping pins: IO12 held high
  at reset selects the wrong flash voltage and the board looks dead. 4 is the
  on-axis flash.
- **Why not the on-board flash.** It sits beside the lens and fires down the
  optical axis, so its reflection off the meter's glass lands on the digits.
  The two LEDs sit on the lid rim either side of the slot's short axis, which
  puts their hotspots on the black mask instead.

## Building

```powershell
cd MeterCam\firmware\gas-cam
copy include\config.h.example include\config.h   # once: WiFi, MeterCam's address, token
pio run
```

**Build from PowerShell, never Git Bash.** PlatformIO refuses MSys/Mingw and
leaves a half-installed esptool behind that every later build trips over. The
output is `.pio\build\gas-cam\firmware.bin` (the OTA image) and
`firmware.factory.bin` (bootloader, partition table, OTA data and app, written
at 0x0).

## Versions

`FIRMWARE_VERSION` in `config.h` is `gas-cam-<n>`. **Bump `n` for every build
that is published.** The board compares numbers, not strings: it updates only
to a higher `n`.

## Publishing an update (over the air)

The board must already run a build that updates itself, gas-cam-5 or later.
On the box, in `/opt/metercam/data/firmware/`:

1. Copy the new `firmware.bin` there as `gas-cam-<n>.bin`. Keep the previous one:
   it is the rollback.
2. `cp gas-cam-<n>.bin gas-cam.bin.new && mv gas-cam.bin.new gas-cam.bin`
3. `printf gas-cam-<n> > version.txt.new && mv version.txt.new version.txt`

Binary first, then version, so a board never sees the new version paired with
the old binary. On its next wake the board sees the offer in the `/read`
answer, downloads `gas-cam.bin`, reboots, and runs a wake on the new build
straight away. The service logs `firmware gas-cam.bin served`, and the next
`read gas fw=gas-cam-<n>` line confirms it.

If the image does not report the version it was published as, the board does
not loop: it tries each offered version once, then again only after 12 wakes
(six hours).

## Rolling back

Republish the old image under a **higher** number: rebuild the old source with
`FIRMWARE_VERSION "gas-cam-<n+1>"`, then publish it as above. Copying an old
`.bin` over `gas-cam.bin` does nothing, because its version is lower than what
the board runs.

## The water board: same source, its own channel

The cold-water camera ([`WaterMeter/`](../../WaterMeter/README.md)) runs this
firmware too. `platformio.ini`'s `water-cam` env sets `METERCAM_METER`,
`FIRMWARE_VERSION` and `FIRMWARE_BINARY` with `-D` flags. `config.h` guards
those three with `#ifndef`, so the one `config.h` serves both boards: WiFi,
token, LEDs and sleep are shared.

```powershell
pio run -e water-cam                 # .pio\build\water-cam\firmware.bin
pio run -e water-cam -t upload       # first flash, over the MB shield
```

A bare `pio run` is still the gas board only (`default_envs`).

MeterCam offers each board its own meter's version file, because the board
compares numbers only. Offered `gas-cam-7`, a `water-cam-1` board would fetch
`water-cam.bin`, still be 1, and fetch it again every six hours.

| Board | Version file | Binary |
|---|---|---|
| gas | `version-gas.txt`, else the old `version.txt` | `gas-cam.bin` |
| water | `version-water.txt` only | `water-cam.bin` |

Publishing a water build follows the steps above with `water-cam` in place of
`gas-cam` and `version-water.txt` in place of `version.txt`. A meter with no
version file is offered nothing. `tests/test_firmware_config.py` pins the two
envs, and `tests/test_routes.py` and `tests/test_reader.py` section 9 pin the
channels.

### The setup build: 15 s wakes while the lens is focused

`water-cam-setup` is the water build with `SLEEP_SECONDS=15` (guarded with
`#ifndef` in `config.h` like the three above), so the panel's Live tab follows
the lens while it is turned and the holder slid. It is **water-cam-0** on
purpose. Once `version-water.txt` names `water-cam-1`, the board fetches the
production `water-cam.bin` on its next wake and is back on 30 minutes by
itself. It is flashed once over USB (`pio run -e water-cam-setup -t upload`)
and never published.

### Sensor support: OV2640, OV3660 and GC2145

- **OV2640** (gas board): hardware JPEG at UXGA (`1600×1200`), 20 MHz XCLK.
- **OV3660** (`TY-OV3660-21MM-V3.0`, water board): hardware JPEG at UXGA
  (`1600×1200`), 20 MHz XCLK. Out of reset the OV3660 image is vertically
  inverted and slightly dark/oversaturated compared to the OV2640, so
  `cameraBegin()` detects `OV3660_PID` (`0x3660`) and applies `vflip=0`,
  `hmirror=1` (a pure 180° rotation for the water board's mounting orientation
  under the KV-1.5 dial), `brightness=0`, `contrast=1` and `saturation=-2`.
  The water build runs `LED_BRIGHTNESS=120` (vs default `255` on gas) with
  LEDC PWM bumped to **20 kHz** (8-bit) to eliminate rolling-shutter banding.
  Production build `water-cam-2` uses `SLEEP_SECONDS=1800` (30 min).
- **GC2145** (`RHYX M21-45`): has no JPEG encoder (`esp_camera_init` returns
  `0x106`, `ESP_ERR_NOT_SUPPORTED`). `cameraBegin()` falls back to raw RGB565 at
  `1280×720`, one buffer, XCLK **10 MHz**, and every frame is encoded on the
  ESP32 with `frame2jpg` (quality `RAW_JPEG_QUALITY`, 90, where higher is
  better). At 20 MHz the GC2145 outruns DMA (`FB-SIZE` short), and a raw
  `1600×1200` buffer (3.84 MB) leaves no room in the 4 MB PSRAM for the two
  encoded frames.

## Flashing over USB

Needed only for the first flash, a partition-table change, or a board that can
no longer update itself. Put the board on the MB programmer shield.

```powershell
pio run -t upload
```

**Publish the same version on the server first.** If `version.txt` offers a
higher number than the build being flashed, the freshly flashed board updates
itself to the server's build on its first wake.

Partitions are `min_spiffs`: two 1.875 MB app slots, which is what OTA needs.
The build is about 1.08 MB.
