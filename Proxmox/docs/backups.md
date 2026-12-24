# Backups

What is backed up, where it goes, how long it is kept, and how to get it back.
Set up 2026-09-27. Every guest and the Home Assistant configuration have a copy
on the host **and** an encrypted copy on Google Drive, so neither a bad change
nor the loss of the host's only disk loses the home.

## What is kept where

| What | Where | When | Kept | Size (measured) |
| --- | --- | --- | --- | --- |
| Home Assistant full backup: config, add-ons, database, `media`, `share` | HA's own disk (`hassio.local`) | daily, HA's automatic backup | 3 | ~175 MB each |
| the same backup | Google Drive, folder `Home Assistant` | same run | 14 | 150–189 MB each |
| LXC 101, 102, 103 dumps | host, storage `local` | weekly, Sun 03:30 (job `offsite-lxc`) | 2 per guest | 227–261 MB each |
| the same dumps + host config tarball + MeterCam and MeterBots state | Drive `proxmox/weekly/` (encrypted) | after each weekly run | 4 runs (count-based; trimmed to ≥2 if Drive > 80%) | ~740 MB per run |
| MeterCam (LXC 104) state: `.env`, ROIs, reference, firmware, models | inside the LXC run above, as `metercam-state-*.tar.zst` | weekly, with `offsite-lxc` | as `weekly/` and `monthly/` | ~3.4 MB |
| MeterBots (LXC 105) state: `.env`, Telegram session | inside the LXC run above, as `meterbots-state-*.tar.zst` | weekly, with `offsite-lxc` | as `weekly/` and `monthly/` | a few KB |
| the same, first Sunday of the month | Drive `proxmox/monthly/` (encrypted) | copied in the same run | 3 runs (count-based; trimmed to ≥1 if Drive > 80%) | ~740 MB per run |
| VM 100 (Home Assistant OS) dump | host, storage `local` | weekly, Sun 04:00 (job `ha-vm`) | 1 (local only) | 3.6–5.8 GB |

At steady state Drive holds about **7.2–7.6 GiB (~48–50 %)** of the account's free
15 GiB, peaking around **~58–60 %** on the first Sunday of the month before
old runs are pruned: HA 14 × ~160–180 MB ≈ 2.2–2.5 GB, `weekly/` 4 × ~740 MB ≈
2.9 GB, `monthly/` 3 × ~740 MB ≈ 2.2 GB. The 15 GiB quota is shared with the
account's Gmail and Photos, so `vzdump-offsite.sh` enforces a hard **80 %**
ceiling (`DRIVE_MAX_PCT=80`): before and after each upload it checks `rclone
about` and trims the oldest `monthly/` runs down to 1, then the oldest
`weekly/` runs down to 2, whenever usage (including the pending upload) would
exceed 80 %. `monthly-vm/` was retired on 2026-12-11 because VM 100 dumps grew
to 5.6–5.8 GB — too large for safe two-copy atomic replacement inside 15 GiB —
while HA's daily Drive backups already cover everything inside Home Assistant.

**Retention really frees space on Drive.** Drive normally moves deleted files to
the Trash, where they keep counting against the quota for 30 days. HA's Drive
integration deletes permanently, and the rclone remote is configured with
`use_trash = false`, so both prunes delete for good (verified: a deleted test
file left nothing in the Trash).

**MeterCam is not dumped, on purpose.** A full LXC 104 dump is ~400 MB, almost
all of it a Docker image that `deploy.sh` rebuilds from git, and Drive is close
to its limit. What cannot be rebuilt is in `metercam-state-*.tar.zst`: the
`.env` (the Home Assistant token), `config.json` with its matching
`data/ref/`, the OTA firmware and the models. The archived photos are left out. To restore,
provision a fresh LXC (`MeterCam/docs/deployment.md`), unpack the archive into
`/opt/metercam`, and run `deploy.sh`. To see what goes off-site without a
backup run: `vzdump-offsite.sh metercam-state /tmp`. If the archive can't be
made, for example because 104 is stopped, the other guests are still uploaded
and the job is marked failed.

**MeterBots is not dumped either**, for the same reason: its image rebuilds
from git. What cannot be rebuilt is `meterbots-state-*.tar.zst`: the `.env`
(Telegram `api_id`/`api_hash`, the bots' tokens and account numbers) and
`data/telegram/telegram.session`, a logged-in Telegram account, which is why it
only ever travels encrypted. To restore, provision a fresh LXC 105
(`MeterBots/docs/deployment.md`), unpack the archive into `/opt/meterbots`,
and run `deploy.sh`. Restore the session only after making sure nothing else is
running it. By hand: `vzdump-offsite.sh meterbots-state /tmp`.

**Not backed up:** the Proxmox host OS itself. vzdump can't image it and it
doesn't need to be imaged: a fresh Proxmox install plus the host config tarball
(below) rebuilds it.

## How it works

```mermaid
flowchart LR
    subgraph ha[VM 100: Home Assistant]
        habk[daily automatic backup] --> hal[(hassio.local<br/>keep 3)]
    end
    subgraph host[Proxmox host]
        vzl[vzdump job<br/>offsite-lxc] --> loc[(local storage<br/>keep 2 / keep 1)]
        vzv[vzdump job<br/>ha-vm] --> loc
        vzl -- "backup-end, job-end" --> hook[vzdump-offsite.sh]
        hook --> rc[rclone, crypt remote]
    end
    subgraph drive[Google Drive, infra account]
        dha[Home Assistant/<br/>keep 14]
        dpx["proxmox/ (encrypted)<br/>weekly/ monthly/"]
    end
    habk -- "Google Drive integration" --> dha
    rc --> dpx
```

- **Home Assistant** uploads through its own *Google Drive* integration, which is
  set as a second location of the automatic backup. HA applies the retention per
  location (3 local, 14 on Drive). Both copies are encrypted with HA's backup
  encryption key.
- **Proxmox** runs two vzdump jobs (Datacenter → Backup): `ha-vm` keeps 1 weekly
  VM 100 snapshot locally on `local` with no off-site hook, while `offsite-lxc`
  calls [`../tools/vzdump-offsite.sh`](../tools/vzdump-offsite.sh), installed as
  `/usr/local/bin/vzdump-offsite.sh`. At `backup-end` it notes each finished
  archive; at `job-end` it:
  1. builds a host config tarball (`/etc/pve`, network, hosts, apt sources,
     `vzdump.conf`, the hook itself) and the MeterCam and MeterBots state
     archives;
  2. checks Google Drive quota (`rclone about`) against `DRIVE_MAX_PCT=80` with
     the pending upload bytes included, trimming oldest off-site runs
     (`monthly/` down to 1, then `weekly/` down to 2) **before** uploading so
     uploads do not push Drive past 80 %;
  3. copies the LXC dumps (with their `.log` and `.notes`), host config tarball
     and state archives to `weekly/`, and on the month's first run (day 1–7) to
     `monthly/` as well;
  4. prunes by run count (`WEEKLY_KEEP=4`, `MONTHLY_KEEP=3`, grouped by
     `YYYY_MM_DD`), **not from a folder that missed an upload this run** (that
     would trade an old copy for nothing), then runs a post-prune quota check
     against 80 % (again skipping missed folders).
- **A failed upload doesn't stop the others.** Every guest, the host config
  and both state archives are still tried; only then does the hook exit
  non-zero, and **vzdump marks the whole job as failed** (red in Datacenter →
  Backup and in the task log).
- **The household hears about it.** A failure, an aborted job, any quota trim
  at the 80 % cap, Drive still above 80 % after trimming, or Drive past 75 % full
  goes to Home Assistant's `notify.household`, through a webhook
  ([`HomeAssistant/config/packages/backup_alerts.yaml`](../../HomeAssistant/config/packages/backup_alerts.yaml)).
  The hook reads optional overrides from `/etc/default/vzdump-offsite` on the
  host (root-only, not in git):

  ```sh
  HA_WEBHOOK_URL=http://<ha-ip>:8123/api/webhook/<backup_alert_webhook_id>
  DRIVE_WARN_PCT=75     # optional, the default
  DRIVE_MAX_PCT=80      # optional, the default
  ```

  The id is the webhook's only protection: a long random string, also in HA's
  `secrets.yaml` as `backup_alert_webhook_id`. Without the file the hook works
  as before, just silently. Drive is shared with Gmail and Photos, so "full" is
  measured as total minus free, not by what rclone uploaded.
- Retention on Drive is by run count (not file age), so a failed run never
  causes extra deletions or off-by-one leftovers; the next successful run catches
  up cleanly, and `vzdump-offsite.sh prune` can enforce retention and the 80 %
  cap on demand.

### The rclone remotes

`/root/.config/rclone/rclone.conf` on the host (root-only, never committed):

```ini
[gdrive]
type = drive
client_id = <Proxmox rclone client id>
client_secret = <its secret>
scope = drive.file
use_trash = false
token = <written by the OAuth sign-in>

[gdrive-crypt]
type = crypt
remote = gdrive:proxmox
filename_encryption = standard
directory_name_encryption = true
password = <rclone obscure of the crypt password>
password2 = <rclone obscure of the salt>
```

The host runs Debian's rclone 1.60. Its `rclone config update` starts a new
OAuth sign-in and waits for a browser forever; edit the file directly instead
(rclone rewrites only the `token` line when it refreshes).

## Credentials

| Secret | Lives in | Needed for |
| --- | --- | --- |
| Google account for the infrastructure | the household password manager (2-Step Verification on) | everything on Drive |
| Google Cloud project *HomeSweetHome Infra*, OAuth clients *Home Assistant Google Drive* (web) and *Proxmox rclone* (desktop), both limited to the `drive.file` scope | the infra account | re-linking HA or rclone |
| HA backup encryption key | HA (Settings → System → Backups) **and** the password manager | restoring any HA backup |
| rclone Drive token and the crypt password + salt | host `/root/.config/rclone/rclone.conf` (root-only) **and** the password manager | reading anything under `proxmox/` |

**Without the crypt password and salt, the Drive copies of the Proxmox backups
cannot be decrypted by anyone**, including us. They are not in this repository
and must never be.

The consent screen of *HomeSweetHome Infra* is **In production**. In *Testing*,
Google expires refresh tokens after 7 days, and both uploads would stop without
an error you'd notice.

## Restore

### An LXC, from the host

Datacenter → the node → `local` → Backups → pick the dump → **Restore**, or:

```sh
pct restore 101 /var/lib/vz/dump/vzdump-lxc-101-<date>.tar.zst --storage local-lvm --force
```

### An LXC, from Drive

On any Proxmox host with rclone configured with the same crypt password + salt:

```sh
rclone lsf gdrive-crypt:weekly/                  # or monthly/
rclone copy gdrive-crypt:weekly/ /var/lib/vz/dump/ --include "vzdump-lxc-101-<date>.*"
pct restore 101 /var/lib/vz/dump/vzdump-lxc-101-<date>.tar.zst --storage local-lvm
```

To test one: restore to a spare ID with `--unique 1`, **delete its network
before starting it** (`pct set 901 --delete net0`: the copy has the original's
static address), start it, look inside, then `pct destroy 901 --purge`. The
record of the last test is under [Restore tests](#restore-tests).

### Home Assistant, from Drive

1. Install a fresh Home Assistant OS VM (the community-scripts helper, as for
   VM 100, see [100-home-assistant.md](100-home-assistant.md)).
2. On the onboarding screen choose **Restore from backup**, upload the newest
   file from Drive's `Home Assistant` folder, and enter the backup encryption key.
3. Pass the Zigbee coordinator through again (USB) before starting Zigbee2MQTT.

If only VM 100 needs rolling back while the Proxmox host is intact, restore the
weekly local dump directly with `qmrestore /var/lib/vz/dump/vzdump-qemu-100-*.vma.zst 100 --force`.

### The host

1. Install Proxmox VE, same node name (`proxmox`).
2. Configure rclone again (Drive remote + `gdrive-crypt` with the saved password
   and salt), copy the newest `pve-host-config-*.tar.zst` from `weekly/`.
3. Restore from it what the new host is missing: `/etc/network/interfaces`, the
   storage and backup-job definitions in `/etc/pve/storage.cfg` and
   `/etc/pve/jobs.cfg`, `/usr/local/bin/vzdump-offsite.sh`. Don't copy the old
   `/etc/pve` over wholesale: it holds the old node's keys.
4. Restore the guests as above.

## Restore tests

A backup nobody has restored is a hope. Results go here, newest first.

<!-- restore-tests -->

**2026-10-04, from Drive, on this host.** Off tonight's scheduled run (the
first with the failure-tolerant hook, which logged `done, Drive 59% used`):

- `vzdump-lxc-101-2026_10_04-03_30_08` (AdGuard) copied back from
  `gdrive-crypt:weekly/`: byte-identical to the local dump, so the crypt
  remote decrypts. `pct restore 901 … --unique 1`, `net0` deleted, started:
  booted, Debian 13, `/opt/AdGuardHome` present. Stopped and destroyed.
- `meterbots-state`, `metercam-state` and `pve-host-config` copied back and
  listed (not extracted): the Telegram session and `.env`; MeterCam's `.env`,
  `config.json` and `gas-cam-7.bin`; `/etc/pve/jobs.cfg` and the hook.

Not tested: `qmrestore` of a VM 100 dump (needs a spare ID with 64 GB of thin
space; `monthly-vm/` was later retired on 2026-12-11), and decrypting on a
machine other than this host with the crypt password from the password manager.
The second is the one that matters if the host itself is lost.

## Checks

- **HA:** Settings → System → Backups shows both locations and the last
  successful automatic backup; Drive's `Home Assistant` folder has at most 14.
- **Alerts:** `sh Proxmox/tools/test_vzdump_offsite.sh` runs the hook against
  a stateful fake Drive and a fake Proxmox in Docker (CI runs it too; pass
  `--local` to run without Docker). To send one real alert: `.
  /etc/default/vzdump-offsite; curl -X POST -H 'Content-Type: application/json'
  -d '{"message": "test"}' "$HA_WEBHOOK_URL"` on the host.
- **Proxmox:** Datacenter → Backup shows the last run of each job; on the host,
  `rclone lsf -R gdrive-crypt:` lists the off-site files by their real names,
  `rclone lsf -R gdrive:proxmox` only by encrypted ones, and
  `/usr/local/bin/vzdump-offsite.sh prune` applies run-count retention and the
  80 % quota cap on demand.
- **Test the monthly paths** without waiting for the first Sunday: `touch
  /run/vzdump-offsite.force-monthly` on the host, then run the job (Datacenter →
  Backup → **Run now**). The hook removes the flag when it finishes.
- Keep an eye on free space on the host (`df -h /`): Proxmox never removes old
  kernels by itself (see [host.md](host.md#disk-space)).
