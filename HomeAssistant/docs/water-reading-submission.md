# Monthly cold-water reading submission

Once a month the household files the cold-water reading to Dniprovodokanal's
web cabinet ([dneprvoda.com.ua](https://dneprvoda.com.ua)), either from the
global Home Assistant modal popup (admin-only) or from a persistent phone
notification.

| Piece | Where |
| --- | --- |
| The ask, buttons and snooze | `config/packages/water_submit.yaml` |
| Photo (when ready), window, cache and state | `config/water/water_submit.py` (`prepare`, `record`, `cache`, `error`) |
| Shared status sensor & global modal | `config/packages/meter_readings_popup.yaml`, `config/meters/meter_readings_status.py`, `config/www/meter-reading-popup.js` |
| Cabinet HTTP walk | MeterBots `service/waterweb.py`, routes `/water/web/status` and `/water/web/submit` ([`MeterBots/docs/water-web.md`](../../MeterBots/docs/water-web.md)) |
| Photo (optional) | MeterCam `GET /last_accepted.jpg?meter=water` |
| Secrets | `waterweb_token`, `waterweb_status_url`, `waterweb_submit_url` (plus optional `metercam_url` / `metercam_token`) in `secrets.yaml` |

## Reporting window

Dniprovodokanal's official deadline is the **28th of each month** (so billing
uses metered consumption rather than estimated norms). Reminders run on the
**25th–28th**:

| When | What happens |
| --- | --- |
| 25th, 21:20 (staggered 20 min after gas, 10 min after electricity) | `automation.water_reading_monthly_ask` runs `script.water_submit_ask` |
| 26th–28th, 10:20 and 21:20 | Morning and evening reminders until this month is recorded |
| 28th, 18:20 | Extra final-day escalation reminder before the deadline |

The previous reading from `dneprvoda.com.ua` is cached in
`/config/water/.state.json` on the first ask, so scheduled retries and
`Later +2h` snoozes do not re-login to the web cabinet unless `refresh: true`
is passed.

## Manual mode vs camera mode

- **Manual mode** (before the `WaterMeter/` camera publishes accepted frames):
  - `water_submit.py prepare` handles a missing `metercam_url` or a `404` from
    MeterCam gracefully instead of failing.
  - The global Home Assistant popup opens directly on an input box showing the
    last cabinet reading and current `sensor.cold_water_meter_reading`.
  - Clicking **Save & submit** updates `input_number.water_meter_cold_manual_reading`
    with the full value (keeping decimals for the Energy dashboard) if it is
    higher than the stored manual reading, and files the integer `floor` m³ to
    `dneprvoda.com.ua`.
  - From the Android notification shade, **Enter & submit** accepts up to 3
    decimal places (e.g. `2875.42`).
- **Camera mode** (once `input_number.water_meter_cold_camera_reading > 0` and
  MeterCam serves a fresh `/last_accepted.jpg?meter=water`):
  - The popup and phone notification automatically switch to showing the photo,
    timestamp, and a 1-tap **Submit** button, matching gas.

## Phone notification and global popup

- Notifications use `persistent: true`, `ttl: 0`, `priority: high`, a
  `clickAction` deep-link (`/dashboard-home?meter_popup=water`), and a third
  **Later +2h** button (`WATER_SNOOZE_2H`).
- Manually swiping an unsubmitted notification out of the Android shade during
  daytime (`09:00–20:30`) schedules a 2-hour retry (`automation.meter_readings_notification_cleared`).
- On any Home Assistant view, admins see the global centered modal whenever a
  window is open and pending (`sensor.meter_readings_status`), and can snooze
  it for `+2h` or until `Tomorrow 10:00` (`timer.meter_popup_snooze`) while
  leaving a corner pill to reopen on demand.

## Tests

`HomeAssistant/tools/test_water_submit.py` covers `water_submit.py` (window
25th–28th, manual fallback on 404, fake MeterCam camera mode, cache/record/error),
`meter_readings_status.py` aggregation, and `water_submit.yaml` window and
button parsing. `HomeAssistant/tools/test_meter_popup.js` covers the global
popup UI in Node via `fake_dom.js`.
