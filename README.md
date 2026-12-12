# HomeSweetHome

A working smart-home setup, kept in one repository: a Home Assistant
configuration mirrored into git, the firmware and apps that feed it, and the
tooling to change the live house through reviewable diffs.

Everything here runs in a real apartment, so it is written from practice rather
than as a template — but every module documents its setup, and every secret it
needs has a committed `*.example` counterpart.

```mermaid
flowchart LR
    subgraph LAN
        HA["Home Assistant OS<br/>(Proxmox KVM guest)"]
        PS["PowerStation<br/>ESP32 · ESPHome"] -- "native API" --> HA
        INV["PowMr inverter"] -- UART --> PS
        BMS["JK BMS"] -- BLE --> PS
        IR["IRBridge<br/>Android phone"] -- "HTTP /ir, /ac" --- HA
        AC["Daewoo A/C"] -. "infrared" .- IR
        Z2M["Zigbee2MQTT"] -- MQTT --> HA
        CAM["ESP32-CAM<br/>gas meter"] -- "photos" --> MC["MeterCam<br/>Proxmox LXC"]
        MC -- "readings" --> HA
        HA -- "monthly readings, on a tap" --> MB["MeterBots<br/>Proxmox LXC"]
        PVE["Proxmox"] -. "read-only API" .- TOOLS
    end
    HA -- "Google Assistant" --> GH["Google Home"]
    HA -. "outage schedule" .- DTEK["DTEK API"]
    MB -. "Telegram" .-> GRMU["Gazmerezhi<br/>Telegram bot"]
    MB -. "Telegram" .-> YASNO["YASNO<br/>Telegram bot"]
    TOOLS["tools in this repo<br/>(ssh, REST, WebSocket)"] -- "pull / push" --- HA
```

## Modules

| Module | What it is |
| --- | --- |
| [`HomeAssistant/`](HomeAssistant/README.md) | The live Home Assistant `/config`, mirrored so config changes are reviewable diffs; custom Lovelace cards (inverter, battery, climate, outage schedule, load shedding, floor plan); the DTEK outage-schedule poller; battery-driven load shedding during outages; and SSH/REST/WebSocket tooling to pull, push and inspect the box. |
| [`PowerStation/`](PowerStation/README.md) | ESPHome firmware for an ESP32 that drives a PowMr hybrid inverter over UART and reads a JK BMS over BLE, with tariff- and grid-fault-aware power-priority logic, a night-tariff-only charging mode, and a pre-charge that fills the battery before a scheduled DTEK outage, and at full current during a DTEK emergency. |
| [`IRBridge/`](IRBridge/README.md) | Android app that turns an old phone's IR blaster into an authenticated HTTP API, so Home Assistant can drive a "dumb" split A/C — including a protocol sweep to find which IR codec the unit speaks. |
| [`FloorPlan/`](FloorPlan/README.md) | Tooling that renders a Sweet Home 3D model from above and turns it into the isometric **Home** dashboard, where each lamp lights its own room. |
| [`MeterCam/`](MeterCam/README.md) | An ESP32-CAM that wakes every 30 minutes to photograph the gas meter's dial, and a service in a Proxmox LXC that reads the digits and hands Home Assistant a reading only when it can stand behind it. Cameras only: the water meter is next. |
| [`WaterMeter/`](WaterMeter/README.md) | A second ESP32-CAM, under the bathroom's cold-water meter, feeding the same MeterCam service. Parts chosen; not built yet. |
| [`MeterBots/`](MeterBots/README.md) | Files the monthly meter readings (gas to Gazmerezhi, electricity day/night to YASNO) with the suppliers' Telegram bots as the household's own Telegram user, and cold water through Dniprovodokanal's web cabinet (its bot is blocked), in its own Proxmox LXC, when someone taps *Submit* on the phone. Holds the Telegram session and the supplier logins, nothing else. Gas has gone in for real; YASNO's first real submission is the 30 Oct – 3 Nov 2026 window. |
| [`ElectricityMeter/`](ElectricityMeter/README.md) | A photodiode on the electricity meter's imp/kWh LED and an ESP8266 that counts its blinks, so Home Assistant gets the flat's power and consumption from the meter itself, split day / night. It is the Energy dashboard's grid source; the inverter alone misses the boiler's circuit. |
| [`Portal/`](Portal/README.md) | The house dashboard: one page with a card for every service (status, live numbers from Proxmox, AdGuard and Home Assistant), and `.lan` names (`home.lan`, `ha.lan`, `pve.lan`, ...) for every web UI. LAN and Tailscale only; built to cost no CPU while nobody is looking. |
| [`Proxmox/`](Proxmox/README.md) | The host and its guests, one doc each; read-only Proxmox API scripts that measure the Home Assistant guest's resource history; and the backup setup that keeps every guest and HA's backups on the host and, encrypted, on Google Drive ([`Proxmox/docs/backups.md`](Proxmox/docs/backups.md)). |
| [`Prints/`](Prints/README.md) | Things we design and 3D-print for the house that belong to no other project, each a parametric OpenSCAD model with a doc on how to print it: so far a five-roll satin ribbon case. |

**This is the `ledlamp` branch**: `master` plus the LedLamp project, which isn't
merged until it is finished:

| Module | What it is |
| --- | --- |
| [`LedLamp/`](LedLamp/README.md) | A ceiling lamp rebuilt as a Zigbee tunable-white COB light: parts, wiring, sizing, a wall switch, and a printable guide built from the Markdown. |

Unfinished projects live on branches of their own until they are:

- [`ledlamp`](../../tree/ledlamp): **LedLamp**, a ceiling lamp rebuilt as a Zigbee
  tunable-white COB light, with its parts list, wiring and a printable guide.
  Waiting for parts.

## Getting started

Each module is self-contained; start from its README. The common prerequisites:

- **Home Assistant OS** with the Terminal & SSH add-on, reachable over SSH as the
  alias `ha` (see [HomeAssistant → Access](HomeAssistant/README.md#access-once)).
- **Python 3.11+**, `sh`, `ssh` and `tar` for the tooling (`pip install -r
  HomeAssistant/tools/requirements.txt`).
- **Docker** for building the ESPHome firmware; **JDK 17+ and the Android SDK** for the
  IRBridge app.

## Network

One flat `/24` behind the router. Everything that others connect to has a
fixed address in a block at the bottom of the range, set on the device itself;
the rest (phones, the ESP32-CAM, the inverter's ESP32) take DHCP. Real
addresses are never committed (see [`MANIFEST.md`](MANIFEST.md) §4), so
`192.0.2.0/24` stands in for the house subnet below. The host numbers are the
real ones.

| Address | What | Fixed in |
| --- | --- | --- |
| `192.0.2.1` | the router, gateway and DHCP | the router |
| `192.0.2.2` | Proxmox host | `/etc/network/interfaces` on the host |
| `192.0.2.3` | Home Assistant OS (VM 100) | Settings → System → Network |
| `192.0.2.4` | AdGuard (CT 101) | the container's `net0` |
| `192.0.2.5` | Tailscale (CT 102) | the container's `net0` |
| `192.0.2.6` | Cloudflare tunnel (CT 103) | the container's `net0` |
| `192.0.2.7` | taken by a device outside this repo | |
| `192.0.2.8` | MeterCam service (CT 104) | `MeterCam/deploy/lxc.env` |
| `192.0.2.9` | ElectricityMeter board | `STATIC_IP` in its `config.h` |
| `192.0.2.10` | MeterBots service (CT 105) | `MeterBots/deploy/lxc.env` |
| `192.0.2.11` | Portal: dashboard and `.lan` names (CT 106) | `Portal/deploy/lxc.env` |

**A new fixed address takes the next number after the block** (`.12` next),
after checking that nothing answers on it: no ping reply and no ARP entry.
Then add it to this table. The router's DHCP pool has to stay clear of the
block.

## Secrets and private files

Nothing secret is committed. Each real file below is git-ignored and has an
example next to it (or in [`HomeAssistant/examples/`](HomeAssistant/examples)):

| Real file (never committed) | Template | Holds |
| --- | --- | --- |
| `HomeAssistant/secrets.env` | `HomeAssistant/secrets.env.example` | HA URL and long-lived token for the tools |
| HA box `/config/secrets.yaml` | `HomeAssistant/examples/secrets.yaml.example` | IRBridge token and URLs, DTEK address, the MeterBots tokens and URLs, MeterCam's URL and token, the backup alert's webhook id |
| HA box `/config/google_key.json` | — (a Google Cloud service-account key) | Google Assistant credentials |
| `HomeAssistant/config/google_assistant.yaml` | `HomeAssistant/examples/google_assistant.example.yaml` | Google Home names and aliases in the household's language |
| `HomeAssistant/config/packages/household_notify.yaml` | `HomeAssistant/examples/household_notify.example.yaml` | the phones behind `notify.household` |
| `PowerStation/secrets.yaml` | `PowerStation/secrets.yaml.example` | Wi-Fi, API key, OTA password, BMS MAC |
| `Proxmox/secrets.env` | `Proxmox/secrets.env.example` | read-only Proxmox API token |
| `IRBridge/local.properties` | `IRBridge/local.properties.example` | Android SDK path |
| `ElectricityMeter/firmware/electricity-meter/include/config.h` | `config.h.example` next to it | Wi-Fi, OTA and MQTT passwords, the board's fixed address |
| MeterCam LXC `/opt/metercam/.env` | `MeterCam/.env.example` | MeterCam's token, its Home Assistant token |
| MeterCam LXC `/opt/metercam/config.json` | `MeterCam/service/config.example.json` | the meter's ROIs, Home Assistant's address |
| `MeterCam/deploy/lxc.env` | `MeterCam/deploy/lxc.env.example` | the LXC's address and gateway |
| `MeterCam/firmware/gas-cam/include/config.h` | `config.h.example` next to it | the camera's Wi-Fi and MeterCam's token |
| MeterBots LXC `/opt/meterbots/.env` | `MeterBots/.env.example` | Telegram API credentials, the bots' tokens and account numbers |
| MeterBots LXC `/opt/meterbots/data/telegram/telegram.session` | — (made by the login, [`MeterBots/docs/deployment.md`](MeterBots/docs/deployment.md)) | the household's logged-in Telegram account |
| `MeterBots/deploy/lxc.env` | `MeterBots/deploy/lxc.env.example` | the LXC's address and gateway |
| Portal LXC `/opt/portal/.env` | `Portal/.env.example` | the services' addresses, the read-only Proxmox token `root@pam!homepage`, an AdGuard login, a Home Assistant token |
| `Portal/deploy/lxc.env` | `Portal/deploy/lxc.env.example` | the LXC's address and gateway |
| Proxmox host `/root/.config/rclone/rclone.conf` | — (see [`Proxmox/docs/backups.md`](Proxmox/docs/backups.md#credentials)) | Google Drive token and the crypt password for the off-site backups |
| Proxmox host `/etc/default/vzdump-offsite` | — (see [`Proxmox/docs/backups.md`](Proxmox/docs/backups.md#how-it-works)) | the Home Assistant webhook URL the backup hook alerts through |

See [SECURITY.md](SECURITY.md) for how this is enforced and how to report a leak.

## Rules

How the repository is organised — the layout every project follows, where
documentation goes, the English-only and secrets rules, versioning and the git
workflow — is written down in [MANIFEST.md](MANIFEST.md). Read it before adding
a project or a document.

## License

[MIT](LICENSE). The bundled web fonts are under the SIL Open Font License 1.1
([`HomeAssistant/config/www/fonts/OFL.txt`](HomeAssistant/config/www/fonts/OFL.txt)).
