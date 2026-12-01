# Monthly gas reading to Gazmerezhi

Once a month the phone asks whether to send the gas reading. It shows the
photo the reading came from, and when you press a button it sends the reading
to Gazmerezhi's Telegram bot, `@mygrmu_bot`.

| piece | where |
| --- | --- |
| the ask and the buttons | `config/packages/gas_submit.yaml` |
| the photo, the value, which month went in | `config/gas/gas_submit.py` (`prepare`, `record`) |
| the calls to the bot | `rest_command.gas_bot_status` / `gas_bot_submit` in the same package, 5-minute timeout |
| the Telegram conversation | MeterBots `service/gasbot.py`, routes `/gas/bot/status` and `/gas/bot/submit` ([`MeterBots/docs/gas-bot.md`](../../MeterBots/docs/gas-bot.md)) |
| the photo | MeterCam `GET /last_accepted.jpg?meter=gas` |
| secrets | `gasbot_token` (MeterBots' `GASBOT_TOKEN`), `gasbot_status_url`, `gasbot_submit_url` (MeterBots), `metercam_url` and `metercam_token` (the photo; MeterCam's `METERCAM_TOKEN`) in `secrets.yaml` |

## Why a Telegram bot

Every web channel for this operator is closed to code: the cabinets and the
public form sit behind Cloudflare challenges and captchas, and none of that is
worked around here. `@mygrmu_bot` is an official Gazmerezhi channel, and
MeterBots talks to it as the household's own Telegram user.
[`MeterBots/docs/gas-bot.md`](../../MeterBots/docs/gas-bot.md) has the reasons
channel by channel, the conversation, the checks made before each step, the
Telegram login and what to do when the bot's menu changes.

## What happens

1. **1st at 21:00; 2nd–5th at 10:00 and 21:00 (plus 18:00 on the 5th).** `script.gas_submit_ask` does two things:
   - **`gas_submit.py prepare`** saves the frame MeterCam last *accepted* as
     `www/gas_meter/<YYYY-MM-DD-HH-MM>-<random>.jpg`, updates cached photo
     metadata, and reads this month's entry in the state file.
   - **`rest_command.gas_bot_status`** asks MeterBots for a dry run of the bot
     on the first ask of the month (or when `force: true` / `refresh: true`),
     caches the previous reading in `.state.json`, and backs out without
     sending. Scheduled retries and `Later +2h` snoozes reuse the cache so
     notifications arrive immediately.
2. **The phone** (`notify.meter_readings`, tag `gas-submit`, `persistent: true`, `ttl: 0`, `priority: high`, `clickAction: "/dashboard-home?meter_popup=gas"`) shows:
   - the title `Gas reading 2026-11-01 20-57` (prefixed with `Last day — ` on the 5th)
   - the photo
   - `Send 2290 m³? Camera 2290.47. Last sent 2262.`
   - three buttons: **Submit 2290**, **Correct & submit** (text field in the
     notification), and **Later +2h** (`GAS_SNOOZE_2H`, snoozes for 2 h during
     daytime; manual swipe during `09:00–20:30` also schedules a 2 h retry).
3. **The button** runs `rest_command.gas_bot_submit`, which asks MeterBots to
   send the reading. That takes about a minute, `gas_submit.py record`
   records the month (and bot reply), cancels any active snooze timer, and
   updates `sensor.meter_readings_status`. The notification is replaced with ✅
   and the bot's own reply («Ваші показання успішно прийняті»), or with ❌ and
   the reason plus *Try again* / *Later +2h*.
4. **Global Home Assistant popup:** while the window is open and unsubmitted,
   admins see the reading and photo inside the centered modal popup across any
   Home Assistant page (`meter-reading-popup.js`).
   Run `script.gas_submit_ask` with `force: true, refresh: true` to re-query
   the bot anyway.

## Why rest_command, not shell_command

Walking the bot takes 40–60 s, and HA's `shell_command` has a fixed 60 s
limit that cannot be changed. The first live submit hit it: the bot answered,
but the phone showed a timeout. So the two bot calls are `rest_command`s with
`timeout: 300`. Only the quick local work (the photo and the state file) runs
as a shell command. If MeterBots gives no answer at all, the ❌ says to check
the chat with `@mygrmu_bot` before retrying, because the reading may have
gone through anyway.

## The rules it applies

- **Whole m³, rounded down.** 2290.47 is sent as 2290. The branch asks for the
  first five digits, and the remainder lands in next month's reading.
- **1st to 5th only.** This is the Dniprovska filiia's rule. Outside it the
  notification has no buttons.
- **Typed values are checked before the bot is touched.** The value must be a
  whole number, no more than the camera reading + 50, and no less than the
  previous reading (`gasbot.py` refuses that too).
- **No buttons for a doubtful photo.** If the photo is more than 6 h old, or
  the camera reads below the previous reading, only *Correct & submit* is
  offered.
- **No entities.**

## Setting it up, and when it breaks

- **MeterBots side:** the `.env` keys, the one-time Telegram login, and the
  bot's own errors. See [`MeterBots/docs/gas-bot.md`](../../MeterBots/docs/gas-bot.md).
- **HA side:** `gasbot_token` in `secrets.yaml`. It must equal MeterBots'
  `GASBOT_TOKEN`; if they differ, MeterBots answers 401 and the notification
  says `MeterBots did not answer, or refused`. `metercam_url` must be set for
  the photo.
- **Every failure reaches the phone.** If the bot cannot be reached, the
  notification still arrives with the photo and says why.

By hand, the reading can always go in through the bot itself, the Kub app, or
my.grmu.com.ua.
