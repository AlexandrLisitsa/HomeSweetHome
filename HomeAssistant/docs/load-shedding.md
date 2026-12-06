# Load shedding

During a grid outage the house runs on a 280 Ah pack. With an air conditioner
running, that lasts about 7 h; at idle, a day and a half. Load shedding steps
devices down one by one as the battery drains: it switches them off, dims them,
raises a setpoint, or does anything else they support. It does this in the order
and at the percentages you set, warns you one step ahead, and puts everything
back when the grid returns.

The rules are built on the **Load shedding** tab of the Shutdowns dashboard,
which works as a constructor. Nothing about the devices is hard-coded.

| File | What it holds |
| --- | --- |
| `config/packages/load_shedding.yaml` | the engine: two stores, the scripts, and four automations |
| `config/www/load-shedding-card.js` | the constructor, in four blocks: `hero`, `upcoming`, `rules`, `backup` |
| `dashboards/lovelace.dashboard_dtek.json` | the tab: a `sections` view laid out like the Shutdowns tab |
| `tools/test_load_shedding.py` | renders the engine's templates against fake states |

## Reading the tab

The card is drawn in the house's console palette, like the Shutdowns tab next
to it: graphite panels, muted sage / amber / red, IBM Plex from
`config/www/fonts/`. Its colours are its own (`--ls-*`), not the HA theme's, so
it reads the same under the light theme; `tools/test_power_cards.js` holds every
text colour to 4.5:1.

The hero's pill and glow say the state: grey **Off**, green **Standing by**
(grid up, so nothing will fire), red **Armed** (the house on battery). Arming
follows `binary_sensor.house_on_battery`; the **Grid** tile says what the mains
itself is doing, from `binary_sensor.grid_down` and the inverter's
`grid_voltage_in_range`: red **down** (no mains), amber **unsafe** (mains outside
185–250 V under protection), amber **returning** (back in range, the inverter's
5 steady minutes still running), green **up**. Under it, the battery bar shows
the battery against the steps:

- the **fill** is green above every step, amber between the highest and the
  lowest, red at or below the lowest; a white marker gives the level;
- the **danger zone**, hatched red, runs from 0 to the lowest step;
- a **step marker** is grey while ahead, lights amber once the battery is within
  10 % above it (and pulses while armed), and turns red once taken. Devices that
  step at the same percentage share one marker. On a narrow card a marker shows
  only its percentage; the names are in its tooltip.

## Only during an outage

The battery level alone doesn't mean there's an outage. By day, Auto Tariff mode
runs the house off the pack on purpose
([PowerStation architecture, rule 4](../../PowerStation/docs/architecture.md#3-the-logic-brain--evaluate_power_mode)).
So nothing happens unless the grid has put the house on the pack:
`binary_sensor.house_on_battery` (`packages/grid_state.yaml`) is `on`. That is
no mains (under 150 V), or a grid outside 185–250 V while grid protection is on,
because the firmware then moves the house to battery. A low grid with
protection off does not count: the house still runs on it. The master switch is
`input_boolean.load_shedding_enabled`, the toggle in the hero.

## The rules

```json
{
  "override_step": 10,
  "warn_margin": 1,
  "devices": [
    { "id": "hall_ac", "name": "Hall A/C", "entity": "climate.daewoo_a_c", "enabled": true,
      "guard": { "plug": "switch.0x70b3d52b600fddcb", "running": "binary_sensor.a_c_running",
                 "online": "binary_sensor.ir_bridge_online" },
      "steps": [
        { "soc": 80, "action": "climate.adjust_temperature", "data": { "by": 3 } },
        { "soc": 60, "action": "climate.set_hvac_mode", "data": { "hvac_mode": "off" } } ] }
  ]
}
```

- **Device:** any entity whose domain has actions: climate, light, switch, fan,
  cover, media player, and so on. The **+ Add device** list searches them all.
- **Step:** "at N % battery, do this action". The action is any service of the
  device's own domain, and the panel draws its fields from Home Assistant's own
  service descriptions:
  - a choice of the device's own modes (`hvac_modes`, `fan_modes`, `effect_list`, …)
  - a number with its range and unit
  - a checkbox
  - text, or JSON for anything else

  Only the fields the device supports are shown. **more fields** reveals the
  advanced ones.
- **Three actions are the panel's own**, each a real service underneath, and
  each only ever reduces:
  - **Change temperature by** (`climate.adjust_temperature`) sets the setpoint
    to what it was *before the first step* plus `by`, so "+3°" never stacks;
  - **Fan only** (`climate.fan_only`) is fan-only mode;
  - **Dim to** (`light.dim_to`) sets the brightness to at most that %: a lamp
    already dimmer stays as it is. It never brightens, unlike "Turn on 30 %".
- **The deepest step reached wins.** At 70 % the device above is 3° warmer, and
  at 60 % it's off. If an outage starts at 55 %, it goes straight to off.
  Devices go in the order of their first step.
- **Nothing is ever switched on.** A step runs only while its device is on,
  and where the device has a guard `running` sensor, that measurement decides
  alone. The IR hall A/C only *believes* its mode: switched off by its remote,
  it still believes "cool", and a "Fan only" step would switch it back on. The
  engine checks this when it decides, and again right before it acts. The
  editor says so under every device ("Applies only while it is on…"), and a
  step that would switch an off device on carries an "only while on" note.
- **A meter can only add an "off".** The other half of the rule: when the
  device itself reports `off` but its meter reads running (an IR "off" that did
  not take), only a step that switches it off (`turn_off`, or HVAC mode off)
  runs. Fan only, a setpoint or a dim on a device that reports off would switch
  it on, so they never run — in the decision, and again right before acting.
  On 7 Nov the bedroom A/C was off, its plug's 6–7 W standby pulse (above the
  5 W standby threshold) read as "running" at the minute the outage was
  evaluated, and a 100 % fan-only test step woke it up.

Rules live in `sensor.load_shedding_config`, a trigger-based template sensor
that HA restores across restarts. The panel writes them only through
`script.load_shedding_save_config`. That script checks them and answers
`{ok, errors}`; the panel shows the errors and keeps your draft:
- steps need a battery % of 1–100;
- one device can't have two steps at the same %;
- actions must be of the device's own domain;
- ids must be unique.

Edits happen on a draft. Nothing reaches HA until **Save**.

## Making sure it's really off: the guard

This is optional, per device, for a device whose "off" might not arrive. The hall A/C is
infrared and write-only. After a step that switches the device off, the plug is
cut in either of two cases:
- `running` still says on 90 s later;
- `online` (the IR bridge) is down.

When the grid returns, the plug comes back on first, then the device.

## Waiting for a cycle to finish: `wait_idle`

Optional, per device, for appliances like a fridge or chest freezer that should
finish a compressor or defrost cycle before an off step cuts power:

```json
"wait_idle": { "sensor": "sensor.fridge_plug_power", "below": 5 }
```

- When `sensor` is a `binary_sensor.*`, off steps wait until its state is
  `off`.
- Otherwise `sensor` is read as watts and off steps wait until it is at or below
  `below` (default `5` W). An `unknown` or `unavailable` reading counts as busy
  so a dropped sensor never cuts a running compressor.
- Checked both in the 1-minute evaluation and again right before `load_shed_apply`
  acts. Non-off steps (such as dimming or raising a setpoint) are not delayed.
- One-step-ahead warnings (`warn_margin`) still fire on schedule while the
  appliance is busy, and holds / **Keep on** behave as usual: once a hold
  expires, the step still waits until the sensor reads idle.

## Warned one step ahead, and holding a device

When an armed device is within `warn_margin` % of its next step, the phones get
one notification for that step (`notify.household`, *Load shedding* channel).
With the default 1 %, a step at 50 % warns at 51 %. The notification has a
**Keep it on** button.

The **Coming up** table on the tab shows every armed device's next step, how far
away it is, and highlights those inside the margin. It has three buttons:

| Button | When | What it does |
| --- | --- | --- |
| **Keep on** | before a step | holds the device: its steps wait until the battery has fallen `override_step` further |
| **Put back** | after a step | restores the device the way it was, then holds it the same way |
| **Release** | while held | ends the hold, so the deepest step reached applies at the next evaluation |

The buttons work only during an outage. The phone button and the table call the
same `script.load_shedding_hold`.

## Overrides

Thirty seconds after a step, the device's state is recorded as `applied`. If,
more than 3 minutes after the step, the device no longer looks like that, it's
an override: you put the setpoint back, raised the lamp, or switched it on.
Numbers get a tolerance: brightness ±3, temperature ±0.5, percentage ±2. An
override wins until the battery has fallen `override_step` further. Then the
deepest step reached is applied again. A hold from the table is the same thing,
placed in advance.

## When the grid returns

The trigger is the grid sensor's unsafe → safe edge, which already includes the
firmware's 5 minutes of stable voltage. Every device the system changed, and
you didn't override or hold, is put back with `scene.apply` from the snapshot
taken before its first step. That is Home Assistant's own reproduce-state, so it
restores any domain correctly. The same check runs when HA starts, so an outage
that ended while HA was down is still cleaned up.

It never switches on what you switched off. A device that is off now (by its
`running` sensor where it has one) is put back only if a step switched it off:
an off step, or its plug cut. An A/C you switched off by its remote during the
outage stays off. One message lists what was put back and what was left off.

## Backup

The rules aren't in git, because the panel edits them in HA. **Settings and
backup** has:
- **Export:** show, copy or download the JSON.
- **Import:** paste JSON into the editor as unsaved changes, then **Save**.

`script.load_shedding_seed` writes the starting rules again. The
`load_shedding_seed_when_empty` automation runs it at HA start when there are
no rules at all.

## Bookkeeping

`sensor.load_shedding`, fed by the `load_shedding_set` event:
- **`loads` attribute:** `id → {entity, name, since, soc, step_soc, snapshot,
  applied, plug, plug_cut, override_soc}`. A hold placed before any step has no
  snapshot and a null `step_soc`.
- **`warned` attribute:** the `id@soc` warnings already sent this outage.

Both are wiped when the grid returns. The wipe field is `reset`, not `clear`:
in Jinja, `d.clear` resolves to the dict's own `.clear` method before the key.

## Not built yet: DTEK-aware shedding

During a scheduled outage, `sensor.dtek_next_outage_end` says when the power
comes back. If `sensor.battery_runtime_remaining` already covers that with
margin, a step could be skipped. This is worth adding once DTEK publishes
schedules again ([dtek-outage-schedule.md](dtek-outage-schedule.md)).
