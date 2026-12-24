# Bambu Lab P2S

The P2S Combo (printer + AMS 2 Pro) is in Home Assistant through
[ha-bambulab](https://github.com/greghesp/ha-bambulab), installed from the
Marketplace. It sends alerts to the household's phones and has its own
**3D printer** dashboard.

## How it is connected

- **Local MQTT, cloud still on.** The integration was added in *Bambu Lab
  cloud* mode with **Connect directly to printer mqtt** switched on. Status
  comes straight from the printer over the LAN (`sensor.p2s_mqtt_connection_mode`
  reads `local`, with a 10 s offline debounce added in `ha-bambulab` v3.0.0),
  and the Bambu account is used only for the job name, the
  cover image and print history. The Handy app and cloud printing keep working;
  LAN-only mode is off.
- **HA watches, it doesn't drive.** The P2S firmware signs its MQTT commands
  while the printer is linked to the cloud, so the only thing HA can control
  is the chamber light. Pause, stop, temperatures and fans go through the
  screen or Bambu Handy. The integration raises an *MQTT Encryption Enabled*
  repair about it; the repair was dismissed on purpose. Full control would need
  Developer LAN mode, which cuts off the cloud, Handy and remote printing.
  Status, alerts, the camera and the AMS are unaffected.
- **Address.** The integration takes the printer's IP from the Bambu cloud and
  keeps it in the config entry. The printer is on DHCP for now; since
  `ha-bambulab` v3.0.1 it listens on UDP 2021 for SSDP announcements when local
  MQTT becomes unreachable, verifies the printer's serial and TLS certificate,
  and updates the stored host automatically. Once the router pins it, add it to
  the network table in the root README.
- **Camera.** The P2S streams over RTSP only when **LAN Mode Liveview** is on
  in the printer's network settings. Until then `camera.p2s_camera` is
  `unavailable`. Since `ha-bambulab` v3.0.0, RTSP uses wallclock timestamps
  (preventing P2S timestamp-jump stream aborts) and refreshes `go2rtc`/WebRTC
  providers automatically when Liveview turns on. `ha-bambulab` v3.0.1 adds
  `image.p2s_print_snapshot` and `number.p2s_print_snapshot_interval` (set to
  `30` s here): a server-side still taken while printing and kept in memory
  after the job ends. If the P2S RTSP feed ever stutters under concurrent
  viewers, upstream documents relaying it through an external `go2rtc`
  (`>= 1.9.11`) with `preload:`.
- **Print cache.** Starting in `ha-bambulab` v3.0.0, cached 3MF files, thumbnails
  and timelapses live under `/media/ha-bambulab` (persistent on HAOS and included
  in Proxmox VM backups) rather than `/config/www/media/ha-bambulab`, and are
  served through authenticated `/api/bambu_lab/file_cache/` endpoints.
- **Access code.** If the printer's access code changes (after a reset, or by
  hand on its screen), re-run *Configure* on the integration; the cloud hands
  over the new one.

## Entities

The device is **P2S**, plus **P2S AMS** and **P2S External Spool**. The
integration names entities after the serial number (and newly added entities in
HA upgrades pick up the device's `bedroom` area prefix); they were renamed to
drop both, so every entity id is `*.p2s_*` and the serial stays out of git.
The ones this repo uses:

| Entity | What |
| --- | --- |
| `sensor.p2s_print_status` | `idle`, `prepare`, `running`, `pause`, `finish`, `failed`, `offline` |
| `sensor.p2s_print_progress`, `sensor.p2s_remaining_time`, `sensor.p2s_print_elapsed_time`, `sensor.p2s_end_time` | progress, hours left, elapsed print time (frozen on end), finish time |
| `sensor.p2s_task_name`, `image.p2s_cover_image`, `image.p2s_pick_image` | the job (MakerWorld `designTitle` in v3.0.1+), its sliced plate and its object-pick image (read over TCP 6000 on P2S) |
| `image.p2s_print_snapshot`, `number.p2s_print_snapshot_interval` | server-side camera still refreshed while printing and kept after end; interval in s (`30` here, `0` = off) |
| `sensor.p2s_last_timelapse`, `sensor.p2s_serial_number` | newest cached timelapse filename (`path` attribute) and printer serial (read by card only to filter `/api/bambu_lab/videos`) |
| `sensor.p2s_bed_temperature` | the bed, °C |
| `binary_sensor.p2s_hms_errors` | the printer's health system; attributes `1-Error`, `1-Severity`, `1-Code`, `1-Wiki`, … and `Count` |
| `binary_sensor.p2s_print_error` | the print error; attributes `code`, `error` |
| `sensor.p2s_ams_1_tray_1` … `_4`, `sensor.p2s_external_spool` | filament per slot; `type`, `color`, `color_name`, `empty`, `in_extruder` and `remain` (RFID %, else -1) in the attributes |
| `sensor.p2s_ams_status`, `sensor.p2s_filament_change_status` | AMS and overall filament-change state (including external spool) |
| `sensor.p2s_ams_1_drying_blocked_by` | reason AMS drying cannot start (`ha-bambulab` v3.0.2+; `none` when ready) |
| `sensor.p2s_cooling_fan_speed`, `_heatbreak_fan_speed`, `_aux_fan_speed`, `_secondary_aux_fan_speed`, `_chamber_fan_speed` | fans, %; see *Fans* below |
| `sensor.p2s_airduct_mode` | `cooling` or `heating`; the printer picks it from the filament (PETG and up get `heating`) |

### Fans

Worked out from ha-bambulab's code and HA's history of four prints
(10-12.11.2026):

| Sensor | MQTT field | The fan |
| --- | --- | --- |
| `cooling_fan_speed` | `cooling_fan_speed` | part cooling, the toolhead's front fan |
| `heatbreak_fan_speed` | `heatbreak_fan_speed` | the hotend fan, on the toolhead |
| `aux_fan_speed` | `big_fan1_speed` | the air-duct fan in the right wall, 20-90 % through every print |
| `secondary_aux_fan_speed` | `airduct.parts` id 160 | the optional aux fan in the left wall, sold separately: 0 % on every print here, and most likely not fitted. The card leaves it out (picture, FANS tag, strip) unless it ever reports more than 0 % |
| `chamber_fan_speed` | `big_fan2_speed` | equal to `aux_fan_speed` at every one of its 31 changes: the firmware repeats the duct fan, there is no separate chamber fan to see |

The air duct, after the ha-bambulab issue #1617 and owners' reports: in
**cooling** mode the right fan pulls outside air in and blows it on the
print from an upper outlet; in **heating** mode the duct closes, the fan
pulls chamber air through a filter and lets it out of a bottom outlet, so
the air goes round inside. The P2S has no rear exhaust fan.

Since `ha-bambulab` v3.0.1, `sensor.p2s_print_progress` resets to `0` during
`prepare`/`slicing` (preventing stale 100 % readings from the previous job) and
custom filament preset names are learned automatically from print metadata
(including over TCP 6000 on P2S).

Starting in `ha-bambulab` v3.0.2:
- Fan speeds read preferentially from `airduct.parts` rather than legacy MQTT
  fields, so percentages are more accurate; entity IDs on P2S are unchanged
  (display names align with upstream's left/right auxiliary and exhaust naming,
  matching the right-side `aux` / left-side `secondary_aux` mapping above).
- `sensor.p2s_ams_1_drying_blocked_by` reports why AMS drying cannot start
  (e.g. `task_occupied`, `insufficient_power`, `filament_at_ams_outlet`).
- External storage capacity sensors (`external_storage_total/used/free`) are
  now created on P2S when a USB stick is fitted and the printer reports
  `tl_external_*_kb` counters.
- G-code download entities are disabled once on upgrade so large G-code files
  are no longer cached under `/media/ha-bambulab` unless re-enabled.
- Cached 3MF lookup falls back to matching the 3MF `Title` when no filename
  matches (helpful for reprints started from the printer).

`IRBridge/tools/check_ha_entities.py` treats `sensor.p2s_`, `binary_sensor.p2s_`
and `image.p2s_` as external, like the other config-entry devices.

## Alerts

`config/packages/bambu_printer.yaml`, all to `notify.household`, channel
*3D printer*:

| Automation | When | Says |
| --- | --- | --- |
| `p2s_print_finished` | status goes from running/pause/prepare to `finish` | the job name, weight and elapsed time (`sensor.p2s_print_elapsed_time`), with a fresh `image.p2s_print_snapshot` (else the plate image) |
| `p2s_plate_cool` | after `finish`, once the bed is below 40 °C (at most an hour) | the print is ready to take off, with a fresh `image.p2s_print_snapshot` (else the plate image) |
| `p2s_print_paused` | status goes from `running` to `pause` for 5 s | the job name, layer (`L / T`), and cleaned stage reason, with a fresh `image.p2s_print_snapshot` (else the plate image) |
| `p2s_print_failed` | the same, to `failed` | the job name, elapsed time (when > 0), printer error text and error code, with a fresh `image.p2s_print_snapshot` (else the plate image) |
| `p2s_hms_error` | `binary_sensor.p2s_hms_errors` turns on | each HMS error sorted by severity (`fatal` → `serious` → `common` → `info`) with its `[Code]`, a fresh snapshot while printing/paused/failed, and an **Open Wiki** URI action when a valid `http(s)` Wiki URL is present |

Done, plate cool, paused and failed share the tag `p2s_print`, so each replaces
the last on the phone.

Plate cool waits on the bed rather than a timer because prints release from
the PEI once the plastic has shrunk on cooling: 40 °C is right for PETG, a few
minutes conservative for PLA and safe for ABS, so one threshold covers every
filament. A new job starting cancels it; a failed job gets none, so its error
text stays. The `from:` states keep a restart from firing them: after a restart
the status comes back from `unknown` straight to the last job's end state.

## Filament left

The P2S knows what is left only on RFID Bambu spools: the tray's `remain`
attribute is a percentage there and `-1` on anything else (the Generic PLA in
A1 reads `-1`). So the same package keeps HA's own count, in grams:

| Entity | What |
| --- | --- |
| `input_number.p2s_filament_a1` … `_a4`, `input_number.p2s_filament_ext` | grams left per slot; no `initial:`, so they survive restarts |
| `input_number.p2s_spool_size` | what a fresh spool counts as (1000 g) |

| Automation | When | Does |
| --- | --- | --- |
| `p2s_filament_used` | status goes from running/pause/prepare to `finish` or `failed` | takes the job's sliced grams per slot (`sensor.p2s_print_weight`'s `AMS 1 Tray N` attributes) off each counter; a failed job takes its share up to the progress it reached; never below 0. A job that reports no grams changes nothing and sends "Filament not counted" to `notify.household` |
| `p2s_spool_loaded` | a tray's `empty` attribute goes `true` → `false`, after the slot sat empty for at least 60 s, unless it is a reconnect read (the slot emptied within 2 min of the printer coming online and stayed empty under 10 min) | sets that slot to `p2s_spool_size` and asks on the phone, "🧵 New spool in A1?", with the old count and an **Undo** button |
| `p2s_spool_undo` | the Undo button on that notice | puts the old count back (only the five counters are accepted) and says so |

The guards come from two false resets. When the printer comes back online,
its first report has the AMS slots empty, and they fill as the AMS reads them:
on 10.11.2026 slot 1 read empty for 5 s, on 11.11.2026 for 3 s, and both times
A1 jumped to 1000 g (on 11.11 from 824.8 g). The 60 s rule ignores a short
blip; the reconnect rule ignores slower ones, since on a reconnect "online"
and "empty" start together and the AMS fills its slots within minutes. A slot
that stays empty for 10 minutes or more is always a real load: on 12.11.2026
the first version of this rule (online for 2 min before the slot emptied, with
no time limit) refused three new spools. HA had restarted at 12:28, which
stamps every entity "changed at 12:28", online and empty alike; the spools went
in 3 h later and A2-A4 stayed at 0 g. The card now always draws a loaded spool
with at least a sliver, so a 0 g count shows as a red "0 g" plate, never as an
empty slot. The same day two jobs sliced from the Bambu Studio command line
carried a filament density of 0, so they reported 0 g and were skipped without
a word; now that case raises a notification.

A spool put back half-used is the one case a reset gets wrong on purpose:
tap **Undo** on the notice, or tap the slot on the console card and type the
right figure into its counter. Counting began
on 07.11.2026 with A1 at 984 g (a 1 kg spool less two door handles, about
16 g). The sliced weight is the slicer's estimate, so the count drifts a few
percent per spool; weigh a spool now and then and correct it. When a spool has
an RFID figure, the card shows that instead of the count. The external spool's
attribute key in `print_weight` has not been seen yet; the automation takes any
key that mentions "xternal". `tools/check_automations.py` section 14 pins both
automations.

## Dashboard

`dashboards/lovelace.dashboard_printer.json`, at `/dashboard-printer`: one
**panel** view holding the console card below, nothing else. Push it with:

```sh
python tools/ha_dashboard.py --create dashboard-printer --title "3D printer" --icon mdi:printer-3d
python tools/ha_dashboard.py --push dashboards/lovelace.dashboard_printer.json --url-path dashboard-printer
```

The integration also installs its own Lovelace cards (`ha-bambulab-cards`,
registered as a resource automatically); they are not used here.

## Console card

`config/www/p2s-printer-console-card.js` (`custom:p2s-printer-console-card`,
no required keys) draws the whole printer as one page. It follows the "P2S
dashboard" design (07.11.2026), with IBM Plex in place of Inter and JetBrains
Mono, since cards load no fonts from the internet. Tests:
`tools/test_printer_card.js`.

- **It fills the view.** Put it alone in a **panel** view. The card is the
  viewport's height minus HA's top bar (`--p2s-height` overrides that), and
  everything inside sizes itself from the card's own width and height, so
  resizing the window refits it. Nothing scrolls. Landscape (wider than
  1.15 × tall): virtual printer + AMS on the left, progress + camera on the
  right. Portrait: one column of printer, progress, camera, AMS, with the AMS
  shrunk to one line. Checked at 1740×845 down to 360×640.
- **Virtual printer, photo mode (the default, `art: photo`).** The P2S with
  the AMS 2 Pro on top, from Bambu's own renders, animated from live data:
  - **Where the pictures come from.** ha-bambulab serves the renders at
    `/bambu_lab/images/` under names with a content hash. The card reads the
    current names from the integration's card bundle
    (`/bambu_lab/ha-bambulab-cards.js`), once per page load. The renders are
    never in this repo, which is public. Keep `ha-bambulab`'s Advanced option
    **Add the Bambu Lab cards to the dashboard resources** (`register_cards`)
    enabled: starting in v3.0.0, disabling it stops registering the
    `/bambu_lab/` static path, which would drop Photo mode back to the line
    drawing. If the bundle or the P2S/AMS 2 names are missing, the card keeps
    the line drawing below.
  - **Bed and part.** The bed and toolhead are cut out of the render and
    moved over a patch of the chamber beside them. The bed rises to the nozzle
    while preparing and steps down with the layers. The job's plate image
    (`image.p2s_cover_image`, cropped to its opaque part) stands on the bed
    and is revealed bottom-up to layer ÷ layers, so its top always meets the
    nozzle. Without a plate image it is a block in the filament colour,
    `layer_height` (0.2 mm) tall per layer.
  - **Toolhead.** It sweeps along the rail while printing and parks
    otherwise. Its fan spins over 60 °C and the nozzle glows when hot.
  - **Spools.** Each spool shows edge-on through the AMS lid, the wound
    filament as tall as what is left on it (radius by mass: R² − r²). The
    feeding spool rolls and the PTFE tube runs.
  - **Touchscreen.** It shows the status: PRINTING with %, time left and
    layer; Heating with targets; PAUSED, DONE, ERROR with its code; Ready
    with temperatures; dark when offline.
  - **Light and door.** Chamber light on warms the glass, off darkens it. An
    open door swings its glass panel out.
- **The AMS lives in the picture** (photo mode on a landscape card at least
  1100 px wide):
  - **Slot plates.** Each AMS slot has a plate on its feeders: colour, A1…A4,
    material, grams, bar. It is blue while feeding, amber under 100 g or when
    the job needs more than the slot holds, and red at 0. Tapping it does
    what the slot card did.
  - **External spool.** It hangs on an arm left of the AMS, with its own
    plate and tube.
  - **AMS climate.** A tag with humidity, temperature and drying, one tap
    each; the lid glows while drying. When drying is off and
    `sensor.p2s_ams_1_drying_blocked_by` reports a blocking reason (`ha-bambulab`
    v3.0.2+), the drying cell shows **Blocked** in amber with the reason in the
    tooltip and opens that sensor on tap.
  - **Layout.** The AMS section is hidden and the printer gets the whole
    left column. Narrower, or in one column (phones), the picture is too small
    to read, so the AMS section stays as below.
- **Virtual printer, line drawing (`art: drawn`, and the fallback).** An SVG
  of the P2S drawn from live data:
  - The bed steps down and the part rises with progress, and the toolhead
    scans while printing.
  - The fan spins over 60 °C, and the AMS spools take their trays' colours.
  - The door, chamber light, front display and a failed print's spaghetti all
    follow the printer.
- **Tags.** In both modes the tags (nozzle, bed, chamber, layer, AMS) open
  their sensor on a tap. When the drawing is narrower than 600 px they become
  a strip under it.
- **Camera only while printing, snapshots, plate objects and timelapses.**
  During `prepare`, `running` and `pause` the camera box defaults to
  `camera_view: live` (mounting a `picture-entity` RTSP stream when
  `camera.p2s_camera` is available, or showing *Camera unavailable* when
  offline/off). A **Live / Snap / 10s** header button switches between live
  video and periodic stills (`camera_view: auto` sets stills as the default):
  when a fresh `image.p2s_print_snapshot` exists, the card displays it
  reactively without any client-side timer (**Snap**), falling back to 10 s
  `camera_proxy` stills otherwise. After `finish` or `failed`, a fresh snapshot
  is shown at full brightness by default with a **Photo / Plate** button to
  switch back to the dimmed sliced plate image; any other idle time the box
  shows the last plate image and costs nothing. When `image.p2s_pick_image` or
  `sensor.p2s_printable_objects` is populated, an **Objects** button toggles
  the plate object map and highlights skipped objects; a **Timelapses** button
  opens an in-card viewer backed by `/api/bambu_lab/videos` and signed
  `auth/sign_path` URLs under `/api/bambu_lab/file_cache/` with play, download
  and two-step delete/clear actions (`bambu_lab.delete_cached_file`,
  `bambu_lab.clear_file_cache`).
- **Progress and elapsed time.** The Progress section includes an **Elapsed**
  tile (`sensor.p2s_print_elapsed_time`, unit-aware for `h` or `min`) and adds
  the duration (`took ...`) to the `finish` subtitle.
- **Filament left.** Each AMS slot shows its grams left with a bar of the
  spool, amber under 100 g and red at 0; translucent filaments (`#00000000` on
  a loaded slot) render in `#DFE8EC` instead of dark grey. Non-printing slots
  with `in_extruder: true` note `Loaded · …`; `color_name` and `in_extruder`
  appear in the slot tooltip, and `sensor.p2s_filament_change_status` acts as
  fallback for the AMS tag when `ams_status` is idle (covering external spools).
  Tapping a slot opens its counter (or the tray, for an RFID spool). While a job
  runs, if the feeding slot holds less than the job still needs, the error line
  says so ("A1 has 80 g left; this job needs about 135 g more").
- **Errors.** HMS errors (sorted `fatal` → `serious` → `common` → `info`, with
  `[Code]` when present) and the print error show as one line under the header
  only while there is one, with a **Wiki ↗** button linking to the highest-severity
  valid `http(s)` Bambu Wiki URL.
- **Playground keys.** `debug_status: <status>` forces a status with mock
  numbers; nothing is sent to the printer. `debug_status_entity:
  input_select.…` follows a helper with the options `live` plus the seven
  statuses and shows the design's "Preview state" bar, with a door preview
  button that draws the door open or shut. Real dashboards set neither. The
  card was designed on such Playgrounds (a temporary dashboard and helper,
  deleted on 07.11.2026 and again on 12.11.2026 after photo mode); make a new
  one the same way to try changes. `debug_fans_entity: input_select.…` does
  the same for the fans, with the options `live`, `off`, `PLA print`,
  `PETG print`, `chamber heating` and `cool-down`, and adds a second row to
  the bar: those scenarios and an on/off toggle for each listed idea.
- **Ideas (`ideas:`, all on by default).** Layers drawn from sensors the
  card otherwise ignores. They were tried out on a Playground and went to
  production on 13.11.2026; `ideas: []` (or a shorter list) turns them off:
  - `fans`: each fan where it sits (table above), spinning at its %: part
    cooling and hotend on the toolhead, the duct fan high in the right wall,
    and the left aux fan only if it ever runs (see the table above). The part-cooling jet under the nozzle, and in cooling
    mode the side fans' air on the print. It replaces the "spins over 60 °C"
    guess. A fan at 0 % doesn't move, so an idle printer animates nothing.
  - `fan_tag`: a FANS tag with the fans and the air-duct mode; CHAMBER gets a
    row only if it ever differs from DUCT R, AUX L only if the left fan ever
    runs. A "Fans" cell (part · duct) in the narrow strip.
  - `airflow`: the air duct as moving air: outside air in through the right
    wall while cooling; down the duct, out of its bottom outlet and round the
    chamber while heating.
  - `thermal`: a bar under the nozzle and bed values showing how far they are
    to the target, and the glass warming with the chamber temperature.
  - `machine`: nozzle and plate under their tags, the extruder's filament
    sensor as a dot on the toolhead, the AMS status and humidity index, the job
    length in metres, skipped objects and start time.
  - `health`: REC while recording a timelapse, Wi-Fi bars, firmware update and
    SD card chips in the header (each only when it means something), and
    lifetime hours in the printer tooltip.

Register a new version with `python tools/ha_dashboard.py --card
p2s-printer-console-card.js`.
