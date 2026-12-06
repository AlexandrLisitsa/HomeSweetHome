# DTEK monitor

Українською: **INSTRUKTSIIA.md** у цій самій папці (detailed guide in Ukrainian).

This bundle adds one dashboard, **Shutdowns**, to your Home Assistant. It shows
the outage situation and schedule without needing an inverter or an electricity
meter:
- the current status card and a 24-hour clock ring with countdown for your queue;
- an interactive map of Dnipropetrovsk region and Dnipro city (hromadas, city
  districts, microzones) with quick queue pills so you can inspect any queue;
- today's and tomorrow's schedule as rows of light bulbs (plus the weekly
  table, when DTEK publishes one);
- Ukrenergo's emergency outages, when they are announced;
- automatic fallback to YASNO's public schedule feed if DTEK blocks polling.

It checks DTEK/YASNO every five minutes and silently refreshes the map's queue
assignments once per day (04:30) or if your queue changes.

It only monitors. It adds no automations and sends no notifications, and it
doesn't need an inverter or anything else in your house.

This bundle is built for your Home Assistant at `{{HOST}}`, through
**Advanced SSH & Web Terminal** as user `{{USER}}`. The building's address, the
box's address, the username and the add-on's password are built in. You type
nothing.

If an earlier version is installed (including older bulbs-only versions),
**Install.cmd** backs it up, removes the old deployment cleanly (old dashboard,
card files, captures), and installs this version with a single Home Assistant
restart. Your DTEK session (when compatible) and any fresher map data are kept.

## Before you start

In Home Assistant, go to **Settings > Add-ons > Advanced SSH & Web Terminal >
Configuration**:
- under **ssh**, `username` must be `{{USER}}` and `password` must be
  `{{PASSWORD}}`;
- under **Network**, keep the port at `22`.

If you changed anything, Save, then **Restart** the add-on.

## Install or upgrade

1. **Unzip.** Right-click the zip > **Extract All**. Running it from inside the
   ZIP won't work.
2. **Run it.** Double-click **Install.cmd** in the extracted `dtek-monitor`
   folder.
3. **Wait** for `installed`. Home Assistant restarts once in the middle.
4. **Open Shutdowns** in the sidebar (and press **F5** / **Ctrl+Shift+R** in
   your browser to reload the updated card).

If the built-in password is refused, OpenSSH asks for it instead (the screen
stays blank while you type, and it may ask twice).

Running **Install.cmd** from a newer bundle updates in place. **Uninstall.cmd**
removes everything this bundle installed.

Options, run from a command prompt in this folder:
- `Install.cmd -User <name>` if the add-on's username isn't `{{USER}}`;
- `Install.cmd -HaHost <address>` if Home Assistant's address changed;
- `Install.cmd -AskPassword` to type the password instead of using the built-in one;
- `Install.cmd -CleanCache` to also clear cached DTEK session and map data;
- `Install.cmd -DryRun` shows what it would connect to and stops.

With the official **Terminal & SSH** add-on instead, use `-User root`.

## If something goes wrong

Every step is logged, in two places:
- **On your PC:** `dtek-monitor-install-<time>.log` in this folder. It holds
  everything the installer did on both sides, plus OpenSSH's connection log.
- **On Home Assistant:** `/config/.dtek-monitor/logs/`.

Send the file from your PC to whoever gave you the bundle. It contains the
building's address but no passwords.

Before it changes anything, the installer backs up every file it is about to
touch into `/config/.dtek-monitor/backup-<time>/`. If it fails while Home
Assistant is stopped, it puts the dashboard files back and starts Home
Assistant again by itself.

The add-on's password is inside this bundle's files: don't pass the zip on.
