# The dtek-monitor bundle

A portable zip that installs (or upgrades) this house's **Shutdowns**
dashboard on someone else's Home Assistant: current status + 24-hour clock,
the interactive Dnipropetrovsk region / Dnipro city outage map with queue
pills, today/tomorrow lightbulb schedule (or recurring week when published),
YASNO schedule & address fallback when DTEK blocks polling, and silent daily
04:30 map queue synchronization (with zero-network `--status-only` on startup).
Monitoring only: no automations, no notifications,
no inverter or electricity meter required.

They unzip it on a Windows PC on their network and double-click `Install.cmd`.

## What is in it

```
dtek-monitor/
├── Install.cmd / Uninstall.cmd   double-click; both run install.ps1
├── install.ps1                   Windows side: copies payload.tgz over the SSH
│                                 add-on, runs install.sh there, logs everything
├── target.json                   the box, the SSH user, and optionally the add-on's password
├── README.md                     English guide, host and user filled in (plus optional local git-ignored Ukrainian guide if present)
└── payload.tgz
    ├── install.sh                box side: backup, clean old install, copy, register, restart
    ├── bundle.json               card version, commit, sha256 of every file
    ├── address.json              the building, as DTEK/YASNO spell it
    ├── dtek_poll.py              config/dtek/dtek_poll.py, verbatim
    ├── dtek_map_refresh.py       config/dtek/dtek_map_refresh.py, verbatim
    ├── dtek_map_anchors.json     config/dtek/dtek_map_anchors.json, verbatim
    ├── dtek_shutdowns.yaml       portable cut of packages/dtek_shutdowns.yaml
    ├── dtek_map_refresh.yaml     portable cut of packages/dtek_map_refresh.yaml
    ├── dtek-monitor.json         the dashboard: hero (map + clock + pills) + week bulbs
    └── www/                      the card, card-tip.js, dtek-map-data.json, and fonts
```

The sources live in `HomeAssistant/tools/dtek_bundle/` and this checkout's
`HomeAssistant/config/`. Recipient IPs, addresses, and SSH passwords are
**never committed to git** — they stay in user-level profiles under
`~/.config/dtek-monitor/profiles/<name>.json` (or `--from-zip` / CLI flags).

## Future upgrades in one command

Initialize a profile once from an existing bundle zip (stored outside git so
it persists across all worktrees and branches):

```powershell
.\HomeAssistant\tools\Build-DtekBundle.ps1 -FromZip "$env:USERPROFILE\Downloads\dtek-monitor-bulbs.zip" -SaveProfile
```

Whenever you update `dtek-shutdowns-card.js`, `dtek_poll.py`, or the map data
and want to package a new upgrade zip for your friend, run:

```powershell
.\HomeAssistant\tools\Build-DtekBundle.ps1
```

Optional flags:
- `-SyncMapFromHa` — pull the freshest `/config/www/dtek-map-data.json` from
  your own HA box before packing;
- `-OpenFolder` — open Windows Explorer on the finished zip;
- `-NoPassword` — omit the SSH password from `target.json`.

Or call Python directly:

```sh
python HomeAssistant/tools/build_dtek_bundle.py --profile friend
```

`python HomeAssistant/tools/test_dtek_bundle.py` verifies the portable cuts,
manifest checksums, assets, and upgrade logic locally; CI runs it on every push.

### Portable package cuts

- `dtek_shutdowns.yaml`: drops the `automation:` block and the inverter-based
  `Grid outage unscheduled` sensor, and fails the build if anything outside
  `.dtek_*` is still referenced.
- `dtek_map_refresh.yaml`: keeps `input_boolean`, `command_line`, `template`,
  `script`, and the silent daily `04:30` `dtek_map_refresh_auto`
  automation (while startup uses `--status-only`); drops `dtek_map_refresh_failed`
  and `dtek_map_refresh_recovered`
  (which reference `notify.household` and `persistent_notification`).

### No inverter or meter on the card

The bundle's dashboard (`tools/dtek_bundle/dtek-monitor.json`) renders a
single `custom:dtek-shutdowns-card` with:
- `"blocks": ["hero", "week"]`
- `"grid_entity": null`
- `"unscheduled_entity": null`
- `"light_entity": null`

With `grid_entity: null` and `light_entity: null`, the card hides the `Light
today` tile, measured bulb totals, and meter bar chart, and phrases the hero
strictly as DTEK/YASNO's report (`"No outage reported."`, `"Scheduled outage
until ..."`, `"Emergency outages announced."`, `"—"` in the clock center when
idle) with zero references to an inverter or mains measurement.

## Clean upgrade over an earlier install

`Install.cmd` replaces any earlier deployment cleanly in one Home Assistant
restart. Before copying the new files, `install.sh`:

- backs up every touched file (including the previous dashboard and `.storage`
  files) to `/config/.dtek-monitor/backup-<time>/`;
- removes obsolete files from earlier bundles (such as legacy `.dtek-monitor/www-files`,
  old `dtek/captures/`, and old dashboard layouts like `history-graph` / `source`);
- keeps `dtek/.cache.json` when `--clean-cache` is not passed and its saved
  address still matches the target address;
- keeps the box's `www/dtek-map-data.json` if its `generated_at` timestamp is
  already newer than the bundle's copy;
- busts the browser / HA Companion App ES module cache by tagging the Lovelace
  resource URL with `/local/dtek-shutdowns-card.js?v=<card_version>-<sha8>`.

`Uninstall.cmd` removes all installed files, caches, secrets keys, and
Lovelace entries cleanly.
