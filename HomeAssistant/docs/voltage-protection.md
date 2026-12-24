# Voltage Protection (`packages/voltage_protection.yaml`)

Automated undervoltage, overvoltage, and locked-rotor stall guard for the kitchen cooling appliances using each smart plug's own voltage sensor.

- **Freezer (`switch.freezer_plug`)** — Scopia non-inverter chest freezer (`sensor.freezer_plug_voltage`, `sensor.freezer_plug_power`)
- **Fridge (`switch.fridge_plug`)** — LG GW-B509SLKM Smart Inverter (`Volt Control 187-253 V`, `sensor.fridge_plug_voltage`, `sensor.fridge_plug_power`)

Reading voltage solely from the plugs preserves protection even when the inverter is bypassed physically in hardware. Both Z2M `TS011F_plug_3` plugs use `measurement_poll_interval: 10` so voltage and power changes arrive within 10 s while continuing to report voltage when the relay is open.

## Thresholds & Defaults

Seeded once via `script.voltage_protection_seed_defaults` and tunable from the FloorPlan modal card (`custom:voltage-guard-console-card`):

| Parameter | Freezer (non-inverter) | Fridge (`LG GW-B509SLKM`) | Purpose |
| --- | --- | --- | --- |
| Soft cut voltage (`_cut_voltage`) | `200 V` | `185 V` | Waits for idle before cutting (`20 s` debounce) |
| Emergency low cut (`_emergency_low_voltage`) | `182 V` | `172 V` | Cuts immediately even mid-cycle (`3 s` debounce) |
| High voltage cut (`_high_voltage`) | `253 V` | `253 V` | Overvoltage immediate cut (`3 s` debounce) |
| Safe restore band (`_recover_voltage` .. `_recover_high_voltage`) | `207-245 V` | `194-245 V` | Hysteresis band required continuously before restore |
| Idle power ceiling (`_idle_power`) | `<= 5 W` | `<= 5 W` | Compressor considered off after `15 s` at/below ceiling |
| Stabilize wait (`_stabilize_minutes`) | `10 min` | `10 min` | Continuous safe time before auto-restore |
| Locked-rotor stall (`_stall_power`) | `> 250 W` @ `<= 205 V` (`25 s`) | — | Immediate cut on stalled non-inverter compressor |
| Long-off reminder (`_long_off_hours`) | `8 h` | `4 h` | Single extra phone alert if left off for prolonged outage |

## State Machine

Runtime state per appliance is stored in `sensor.voltage_protection` (updated atomically via `event: voltage_protection_set`):

1. **`idle`**: Plug is ON and voltage is above soft-cut, or plug is OFF externally (for example shed on battery).
2. **`waiting_idle`**: Soft low voltage triggered while compressor is running (`binary_sensor.<id>_idle == 'off'`, or power telemetry unavailable). Cuts as soon as compressor reaches idle; cancels back to `idle` if voltage recovers above soft cut for `20 s`.
3. **`cut`**: Plug switched OFF safely (or adopted from Load Shedding via `script.voltage_protection_handoff`). Starts the stabilization timer once `binary_sensor.<id>_voltage_safe` enters `on`.
4. **`stabilizing`**: `timer.<id>_voltage_stabilize` counts down continuously while voltage remains in `[recover_voltage .. recover_high_voltage]`. Brief `unavailable` voltage gaps do **not** cancel an active timer; real out-of-band voltage resets to `cut`.
5. **`override`**: Manual `Force turn ON` (`script.voltage_protection_force_on`, dashboard button, or phone notification action `VP_FORCE_ON_<id>`), or physical plug switch-on while guarded. Pauses low-voltage cuts until voltage returns inside the safe restore band or `script.voltage_protection_reset_override` is invoked.

## Telemetry Safety Rules

- Every voltage/power template requires `| is_number` so `unavailable` or `unknown` sensors never evaluate as `0 V` or `0 W`.
- `binary_sensor.<id>_idle` defaults to `'off'` if power telemetry is unavailable while the switch is ON, avoiding blind cuts on an active compressor.
- `binary_sensor.<id>_voltage_safe` omits `availability` lockouts so it cleanly reports `'off'` during missing voltage while protection is enabled.

## Load Shedding Coordination

- **Off plugs stay untouched**: While `mode == 'idle'`, an OFF plug is ignored.
- **Grid return with bad voltage**: `script.load_shed_restore_one` checks `binary_sensor.<id>_voltage_safe`. If `'off'`, it defers to `script.voltage_protection_handoff` instead of energizing the plug, and `load_shedding_restore` summarizes `"held off by voltage protection"`.
- **Stabilization complete on low battery**: Before powering ON after stabilization, `voltage_protection_evaluate_one` checks `input_boolean.load_shedding_enabled`, `binary_sensor.house_on_battery`, `sensor.jkbms_gateway_bms_state_of_charge`, and `sensor.load_shedding_config`. If an off step is reached on battery, ownership transfers back to `event: load_shedding_set` instead of turning ON.

## Dashboard & Mobile UX

- Normal FloorPlan icon color for guarded kitchen plugs is blue (`rgb(90, 156, 255)`).
- `waiting_idle` adds an amber ring; `cut` adds a red ring; `stabilizing` animates a draining blue bezel ring with dashed tick marks and `MM:SS` countdown; `override` adds a violet ring.
- Phone list rows omit bare one-tap switches (`voltage_guard` set) to prevent accidental shutoff; tapping opens `custom:voltage-guard-console-card` with two-step OFF confirmation.

## Verification

```bash
python IRBridge/tools/check_ha_entities.py
python HomeAssistant/tools/test_voltage_protection.py
python HomeAssistant/tools/test_load_shedding.py
node HomeAssistant/tools/test_floorplan_card.js
node HomeAssistant/tools/test_card_tooltips.js
python FloorPlan/tools/check_rooms.py
```
