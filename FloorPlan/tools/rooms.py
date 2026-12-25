"""The rooms the dashboard knows, and where things sit in them. One list for every tool.

A room is found in the model by any plan point inside it (cm, plan y pointing down).
LIGHTS are the lamps that get a light-only overlay: the photo each is lit in
(renders/<key>.png, taken by render.sh), its room, and a brightness gain that needs no
re-render. SPOTS are the plan points (x, y, height) where dashboard icons go.
An A/C's `flow` names its piece in the model: the card draws its air leaving the unit.
POWER names the inverter's entities; the power path runs from its spot along the wall tops.
A printer is one icon reading many entities (`printer`): its state, progress, heat, door,
chamber light and errors; its `overlay` is the chamber light's, its `flow` the piece its
heat drifts out of while the door is open.
A `panel` (on a printer or a device) is the custom card a tap opens in a modal over the plan,
set up with `panel_config`: the console of its own `dashboard`, where the tap goes if that
card is missing. `panel_fill` gives it a fixed box to fill instead of its own height.
"""

ROOMS = {
    "kitchen":  {"name": "Kitchen",     "point": (665, 450)},
    "hallway":  {"name": "Hallway",     "point": (300, 700)},
    "bedroom":  {"name": "Bedroom",     "point": (630, 690)},
    "living":   {"name": "Living room", "point": (400, 968)},
    "bathroom": {"name": "Bathroom",    "point": (330, 370)},
    # Behind the entrance door; HA calls this area "vestibule".
    "vestibule": {"name": "Vestibule",  "point": (130, 630)},
}

LIGHTS = {
    "kitchen_led":     {"room": "kitchen",  "gain": 0.75},
    "kitchen_ceiling": {"room": "kitchen",  "gain": 1.17},  # the ceiling lamps: their shapes
    "hallway":         {"room": "hallway",  "gain": 0.83},  # are specks in the render copy, and
    "bathroom":        {"room": "bathroom", "gain": 0.83},  # no longer block ~20% of their light
    "living_ceiling":  {"room": "living",   "gain": 1.40, "cct": True},
    "living_tv":       {"room": "living",   "gain": 1.0},   # the screen's glow
    "p2s_chamber":     {"room": "bedroom",  "gain": 1.0},   # the P2S's chamber LED
}

# Icons float at the height given: a point on a floor the walls hide would land on the
# wall in front of it, which is why badges sit mid-room at 130 cm.
SPOTS = {
    "kitchen_ceiling":   (665.3, 451.6, 244.0),
    "kitchen_led":       (650.0, 386.0, 145.0),
    "kitchen_climate":   (560.0, 450.0, 130.0),
    "kitchen_fridge_plug":  (865.0, 505.0, 125.0),
    "kitchen_freezer_plug": (795.0, 525.0, 75.0),
    "hallway_light":     (299.0, 610.0, 120.0),   # the bulb is at 209; that reads as the next room
    "hallway_presence":  (300.0, 690.0, 120.0),
    "bathroom_light":    (340.0, 375.0, 150.0),
    "bathroom_presence": (380.0, 420.0, 120.0),
    # Both A/Cs hang on the wall between the bedroom and the living room, back to back.
    # At their real height their icons would sit over that wall and read as the other
    # room's, so they are pulled half a metre into their own room, each with its plug
    # beside it rather than under its label.
    "bedroom_ac":        (842.0, 760.0, 150.0),
    "bedroom_ac_plug":   (842.0, 700.0, 110.0),
    "bedroom_router":    (860.0, 640.0, 90.0),
    "bedroom_climate":   (620.0, 745.0, 130.0),   # clear of the printer's heat
    # Over the P2S (right) and the air purifier (left) on the 80 cm cabinet by the north wall.
    "bedroom_printer":   (590.0, 625.0, 136.0),
    "bedroom_purifier":  (520.0, 595.0, 152.0),
    "living_ac":         (725.0, 870.0, 150.0),
    "living_ac_plug":    (680.0, 935.0, 110.0),
    "living_ceiling":    (520.0, 995.0, 150.0),
    "living_tv":         (713.0, 1110.0, 133.0),
    "living_climate":    (403.5, 1030.0, 130.0),
    # South of the entrance door: left of it, seen from the hallway.
    "inverter":          (205.0, 737.0, 138.0),
    "inverter_battery":  (205.0, 810.0, 100.0),   # clear of the inverter's label
    # Where the supply comes in: on the wall top over the entrance door, where the grid wire starts.
    "grid_in":           (130.0, 454.0, 120.0),
}

# The power path: the inverter every socket runs through, what feeds it, and what it says
# about the grid. `hub` and `battery` are SPOTS keys; every light, plug, TV, fan and
# printer in ITEMS gets a stream from the hub. An A/C draws through its plug, so the plug's stream is its.
POWER = {
    "hub": "inverter",
    "hub_entity": "sensor.powmr_inverter_ac_output_power",
    "grid_in": "grid_in",
    "battery": "inverter_battery",
    "grid": "sensor.powmr_inverter_grid_real_power_calculated",
    "battery_power": "sensor.jkbms_gateway_bms_power",
    "priority": "select.powmr_inverter_power_priority",
    "down": "binary_sensor.house_on_battery",   # on = the grid put the house on the pack
    "returning": "binary_sensor.powmr_inverter_grid_voltage_in_range",
    "runtime": "sensor.battery_runtime_remaining",
    "shedding": "sensor.load_shedding",
    "dtek_start": "sensor.dtek_next_outage_start",
    "dtek_end": "sensor.dtek_next_outage_end",
    # A tap on the outage chip ("Grid down", "Grid returning", a DTEK window) opens the
    # Shutdowns console in a modal, its whole view in one card.
    "panel": "dtek-shutdowns-card",
    "panel_config": {"blocks": ["hero", "timeline", "week", "source"]},
    "dashboard": "/dashboard-dtek/shutdowns",
}

# The noon photo (renders/base_day.png, render.sh's base_day shot) and the sun entity whose
# elevation fades it in over the night base.
DAY = {"image": "base_day", "sun": "sun.sun"}

# Outside weather entity shown in the independent toolbar pill and stage ambience.
WEATHER = "weather.forecast_home_assistant"

# What the dashboard shows, room by room. `spot` is a SPOTS key; a light names its
# overlay (a LIGHTS key); a device may name a `value` entity to show as its reading.
# A presence item is a binary_sensor that ripples on the plan while it sees someone.
ITEMS = [
    # Kitchen
    {"kind": "light", "room": "kitchen", "spot": "kitchen_ceiling", "overlay": "kitchen_ceiling",
     "entity": "light.kitchen_relay", "name": "Ceiling", "icon": "mdi:ceiling-light"},
    {"kind": "light", "room": "kitchen", "spot": "kitchen_led", "overlay": "kitchen_led",
     "entity": "light.led_ambient", "name": "LED strip", "icon": "mdi:led-strip-variant"},
    {"kind": "badge", "room": "kitchen", "spot": "kitchen_climate",
     "entities": ["sensor.0xa4c1383900dd497c_temperature", "sensor.0xa4c1383900dd497c_humidity"],
     "panel": "climate-console-card", "panel_config": {"tab": "rooms", "fx": ["tinted_rooms"]},
     "dashboard": "/dashboard-climate/rooms"},
    {"kind": "device", "room": "kitchen", "spot": "kitchen_fridge_plug",
     "entity": "switch.fridge_plug", "value": "sensor.fridge_plug_power",
     "name": "Fridge", "icon": "mdi:fridge-outline",
     "color": [90, 156, 255], "voltage_guard": "fridge",
     "panel": "voltage-guard-console-card", "panel_config": {"device": "fridge"}},
    {"kind": "device", "room": "kitchen", "spot": "kitchen_freezer_plug",
     "entity": "switch.freezer_plug", "value": "sensor.freezer_plug_power",
     "name": "Freezer", "icon": "mdi:snowflake",
     "color": [90, 156, 255], "voltage_guard": "freezer",
     "panel": "voltage-guard-console-card", "panel_config": {"device": "freezer"}},
    # Hallway
    {"kind": "light", "room": "hallway", "spot": "hallway_light", "overlay": "hallway",
     "entity": "light.hallway_relay", "name": "Light", "icon": "mdi:lightbulb"},
    {"kind": "presence", "room": "hallway", "spot": "hallway_presence",
     "entity": "binary_sensor.0xa4c1386081a8a521_occupancy", "name": "Motion", "icon": "mdi:motion-sensor"},
    # Bathroom: one relay, both downlights
    {"kind": "light", "room": "bathroom", "spot": "bathroom_light", "overlay": "bathroom",
     "entity": "light.bathroom_relay", "name": "Light", "icon": "mdi:lightbulb-group"},
    {"kind": "presence", "room": "bathroom", "spot": "bathroom_presence",
     "entity": "binary_sensor.0xa4c138bd02b6c32c_presence", "name": "Presence", "icon": "mdi:motion-sensor"},
    # Bedroom
    {"kind": "device", "room": "bedroom", "spot": "bedroom_ac",
     "entity": "climate.153931629566331_climate", "name": "A/C", "icon": "mdi:air-conditioner",
     "flow": "Bedroom A/C",
     "panel": "climate-console-card", "panel_config": {"tab": "bedroom", "fx": ["gradient_dial"]},
     "dashboard": "/dashboard-climate/bedroom"},
    {"kind": "device", "room": "bedroom", "spot": "bedroom_ac_plug",
     "entity": "switch.0xa4c13820fe9ec412", "value": "sensor.0xa4c13820fe9ec412_power",
     "name": "A/C plug", "icon": "mdi:power-socket-eu"},
    {"kind": "device", "room": "bedroom", "spot": "bedroom_router",
     "entity": "sensor.archer_c80_ac1900_mu_mimo_wi_fi_router_download_speed",
     "name": "Router", "icon": "mdi:router-wireless",
     "panel": "router-console-card", "panel_config": {}, "dashboard": "/dashboard-network/router"},
    {"kind": "badge", "room": "bedroom", "spot": "bedroom_climate",
     "entities": ["sensor.0xa4c138437ae3f5a6_temperature", "sensor.0xa4c138437ae3f5a6_humidity"],
     "panel": "climate-console-card", "panel_config": {"tab": "rooms", "fx": ["tinted_rooms"]},
     "dashboard": "/dashboard-climate/rooms"},
    {"kind": "device", "room": "bedroom", "spot": "bedroom_purifier",
     "entity": "fan.air_purifier", "value": "sensor.air_purifier_pm25",
     "name": "Air purifier", "icon": "mdi:air-purifier",
     "flow": "Air purifier",
     "panel": "air-purifier-console-card", "panel_config": {"dashboard": "/dashboard-climate/purifier"},
     "dashboard": "/dashboard-climate/purifier"},
    # The 3D printer: unmetered power wire while online; off is p2s_online off.
    {"kind": "printer", "room": "bedroom", "spot": "bedroom_printer", "entity": "sensor.p2s_print_status",
     "name": "3D printer", "icon": "mdi:printer-3d-nozzle", "overlay": "p2s_chamber", "flow": "3D printer P2S",
     "panel": "p2s-printer-console-card", "panel_fill": True, "dashboard": "/dashboard-printer",
     "printer": {
         "online": "binary_sensor.p2s_online",
         "stage": "sensor.p2s_current_stage",
         "progress": "sensor.p2s_print_progress",
         "remaining": "sensor.p2s_remaining_time",
         "bed": "sensor.p2s_bed_temperature",
         "bed_target": "sensor.p2s_bed_target_temperature",
         "nozzle": "sensor.p2s_nozzle_temperature",
         "nozzle_target": "sensor.p2s_nozzle_target_temperature",
         "door": "binary_sensor.p2s_door",
         "light": "light.p2s_chamber_light",
         "error": "binary_sensor.p2s_print_error",
         "hms": "binary_sensor.p2s_hms_errors",
         "camera": "camera.p2s_camera",
     }},
    # Living room
    {"kind": "light", "room": "living", "spot": "living_ceiling", "overlay": "living_ceiling",
     "entity": "light.living_room_ceiling_light", "name": "Ceiling", "icon": "mdi:ceiling-light",
     "boost_entity": "input_boolean.living_room_light_boost", "cap_pct": 60,
     "panel": "living-light-console-card",
     "panel_config": {
         "entity": "light.living_room_ceiling_light",
         "boost_entity": "input_boolean.living_room_light_boost",
         "preset_entity": "input_select.living_room_light_preset",
         "preset_script": "living_room_light_apply_preset",
         "cap_pct": 60,
     }},
    {"kind": "device", "room": "living", "spot": "living_ac",
     "entity": "climate.daewoo_a_c", "name": "A/C", "icon": "mdi:air-conditioner",
     "flow": "Living room A/C",
     "panel": "climate-console-card", "panel_config": {"tab": "hall", "fx": ["gradient_dial"]},
     "dashboard": "/dashboard-climate/living-room"},
    {"kind": "device", "room": "living", "spot": "living_ac_plug",
     "entity": "switch.0x70b3d52b600fddcb", "value": "sensor.0x70b3d52b600fddcb_power",
     "name": "A/C plug", "icon": "mdi:power-socket-eu"},
    # The TV is a light too: its screen glows blue on the plan while it is on.
    {"kind": "light", "room": "living", "spot": "living_tv", "overlay": "living_tv",
     "entity": "media_player.living_room_tv_samsung_7_series_43", "name": "TV", "icon": "mdi:television",
     "color": [90, 156, 255],
     "panel": "tv-console-card", "panel_fill": True, "tap_panel": True,
     "panel_config": {
         "entity": "media_player.living_room_tv_samsung_7_series_43",
         "prefix": "living_room_tv_samsung_7_series_43",
         "name": "Samsung TV · 43\"",
         "subtitle": "Living room · UE43NU7090 · Samstream",
     }},
    {"kind": "badge", "room": "living", "spot": "living_climate",
     "entities": ["sensor.0xa4c13858c97f07f8_temperature", "sensor.0xa4c13858c97f07f8_humidity"],
     "panel": "climate-console-card", "panel_config": {"tab": "rooms", "fx": ["tinted_rooms"]},
     "dashboard": "/dashboard-climate/rooms"},
    # Vestibule: the power station
    {"kind": "device", "room": "vestibule", "spot": "inverter",
     "entity": "sensor.powmr_inverter_ac_output_power", "name": "Inverter output", "icon": "mdi:flash",
     "panel": "powmr-inverter-console-card", "panel_config": {"fx": ["power_glow", "chart_polish"]},
     "dashboard": "/dashboard-inverter/0"},
    {"kind": "device", "room": "vestibule", "spot": "inverter_battery",
     "entity": "sensor.jkbms_gateway_bms_state_of_charge", "name": "Battery", "icon": "mdi:battery",
     "panel": "jkbms-battery-console-card",
     "panel_config": {"fx": ["power_glow", "liquid_soc", "balance_pulse", "chart_polish"]},
     "dashboard": "/dashboard-inverter/battery"},
]
