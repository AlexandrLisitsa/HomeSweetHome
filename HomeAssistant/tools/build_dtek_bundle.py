#!/usr/bin/env python3
"""Build the dtek-monitor bundle: the Shutdowns dashboard for someone else's
Home Assistant, installed by double-clicking Install.cmd on a Windows PC.

    python HomeAssistant/tools/build_dtek_bundle.py \\
        --from-zip "<an earlier dtek-monitor.zip>" --save-profile friend

    python HomeAssistant/tools/build_dtek_bundle.py --profile friend

    python HomeAssistant/tools/build_dtek_bundle.py --host 192.0.2.50 --user hassio \\
        --city "..." --street "..." --house "..." --out bundle.zip

The target box, credentials and building address are never committed to git:
they come from CLI flags, an earlier bundle (--from-zip), or a local profile
stored outside git (~/.config/dtek-monitor/profiles/<name>.json).

What goes in, all from this checkout:

  config/dtek/dtek_poll.py             verbatim (with YASNO address fallback)
  config/dtek/dtek_map_refresh.py      verbatim
  config/dtek/dtek_map_anchors.json    verbatim
  config/packages/dtek_shutdowns.yaml  portable cut: command_line + template,
                                       without Grid outage unscheduled or
                                       automation: block
  config/packages/dtek_map_refresh.yaml portable cut: daily 04:30 refresh,
                                       without notify.household alert rules
  config/www/dtek-shutdowns-card.js    verbatim, plus card-tip.js,
                                       card-modal.js, dtek-map-data.json,
                                       and exact FONTS
  tools/dtek_bundle/*                  the installer, the dashboard, the guides

The payload is checksummed in bundle.json and install.sh verifies it on the
box. tools/test_dtek_bundle.py checks the result. docs/dtek-monitor-bundle.md
explains the bundle.
"""

import argparse
import datetime
import hashlib
import io
import json
import re
import subprocess
import sys
import tarfile
import zipfile
from pathlib import Path

HA = Path(__file__).resolve().parent.parent
CONFIG = HA / "config"
SRC = HA / "tools" / "dtek_bundle"
CARD = CONFIG / "www" / "dtek-shutdowns-card.js"
MAP_DATA = CONFIG / "www" / "dtek-map-data.json"
REPO_PROFILES_DIR = SRC / "profiles"
USER_PROFILES_DIR = Path.home() / ".config" / "dtek-monitor" / "profiles"
FOLDER = "dtek-monitor"

# What cmd's `echo` in the askpass file can print as-is.
SAFE_PASSWORD = re.compile(r"^[A-Za-z0-9._@#$+=:,~-]{1,128}$")
ENTITY = re.compile(
    r"\b(?:sensor|binary_sensor|input_[a-z_]+|switch|notify|light|number|select|automation)\.[a-z0-9_]+"
)
SERVICE = re.compile(r"\b(?:notify|persistent_notification)\.[a-z0-9_]+")
BUILTIN_SERVICES = frozenset(("input_boolean.turn_on", "input_boolean.turn_off", "input_boolean.toggle"))


def _check_portable_entities(out, source_label):
    code = "\n".join(l for l in out.split("\n") if not l.strip().startswith("#"))
    foreign = sorted({e for e in ENTITY.findall(code) if ".dtek_" not in e and e not in BUILTIN_SERVICES})
    if foreign:
        raise SystemExit("%s still references %s -- teach the portable cutter to drop it"
                         % (source_label, ", ".join(foreign)))
    services = sorted(set(SERVICE.findall(code)))
    if services:
        raise SystemExit("%s still references notification service(s) %s"
                         % (source_label, ", ".join(services)))


def portable_package(text):
    """dtek_shutdowns.yaml without what only this house has."""
    lines = text.split("\n")

    # 1. The automation: block, to the next top-level key or the end.
    start = next((i for i, l in enumerate(lines) if l.startswith("automation:")), None)
    if start is not None:
        end = next((i for i in range(start + 1, len(lines))
                    if lines[i] and not lines[i][0].isspace() and not lines[i].startswith("#")), len(lines))
        lines = lines[:start] + lines[end:]

    # 2. The "Grid outage unscheduled" template entity, with its comment block.
    at = next((i for i, l in enumerate(lines) if l.strip() == '- name: "Grid outage unscheduled"'), None)
    if at is not None:
        first = at
        while first > 0 and lines[first - 1].strip().startswith("#"):
            first -= 1
        last = at
        while last + 1 < len(lines) and lines[last + 1].strip():
            last += 1
        # Keep one blank line between the neighbours.
        lines = lines[:first] + lines[last + 2:]

    out = "\n".join(lines).rstrip() + "\n"
    note = ("# PORTABLE CUT, built by tools/build_dtek_bundle.py for the dtek-monitor\n"
            "# bundle: no automations, no inverter, nothing but sensor.dtek_shutdowns and\n"
            "# what is derived from it. Edit config/packages/dtek_shutdowns.yaml, not this.\n#\n")
    out = note + out

    _check_portable_entities(out, "portable package")
    if "\nautomation:" in out or "Grid outage unscheduled" in out:
        raise SystemExit("portable package still has the automation block or the unscheduled sensor")
    return out


def portable_map_refresh_package(text):
    """dtek_map_refresh.yaml keeping only the silent daily 04:30 refresh."""
    lines = text.split("\n")
    start = next((i for i, l in enumerate(lines) if l.startswith("automation:")), None)
    if start is not None:
        end = next((i for i in range(start + 1, len(lines))
                    if lines[i] and not lines[i][0].isspace() and not lines[i].startswith("#")), len(lines))
        auto_block = lines[start + 1:end]
        cand = [(len(l) - len(l.lstrip(" ")), i) for i, l in enumerate(auto_block)
                if re.match(r"^\s*-\s+id:\s*", l)]
        top_indent = min((ind for ind, _ in cand), default=None)
        item_starts = [i for ind, i in cand if ind == top_indent]
        kept_auto = [lines[start]]
        if item_starts:
            kept_auto.extend(auto_block[:item_starts[0]])
        for idx, pos in enumerate(item_starts):
            nxt = item_starts[idx + 1] if idx + 1 < len(item_starts) else len(auto_block)
            item_id = auto_block[pos].split(":", 1)[1].strip().strip("'\"")
            if item_id == "dtek_map_refresh_auto":
                kept_auto.extend(auto_block[pos:nxt])
        lines = lines[:start] + kept_auto + lines[end:]

    out = "\n".join(lines).rstrip() + "\n"
    note = ("# PORTABLE CUT, built by tools/build_dtek_bundle.py for the dtek-monitor\n"
            "# bundle: keeps daily 04:30 map sync (and zero-network --status-only on boot),\n"
            "# drops notify.household and persistent_notification alerts.\n"
            "# Edit config/packages/dtek_map_refresh.yaml, not this.\n#\n")
    out = note + out

    _check_portable_entities(out, "portable map refresh package")
    if "dtek_map_refresh_auto" not in out:
        raise SystemExit("portable map refresh package is missing dtek_map_refresh_auto")
    if not re.search(r"^\s+trigger:\s*$", out, re.M) or not re.search(r"^\s+action:\s*$", out, re.M):
        raise SystemExit("portable map refresh package truncated dtek_map_refresh_auto")
    if "dtek_map_refresh_failed" in out or "dtek_map_refresh_recovered" in out:
        raise SystemExit("portable map refresh package still contains alert automations")
    return out


def card_version():
    js = CARD.read_text(encoding="utf-8")
    m = re.search(r'const VERSION = "(\d+\.\d+\.\d+)";', js)
    if not m:
        raise SystemExit("could not find VERSION in %s" % CARD)
    return m.group(1), js


def card_files():
    """The card, card-tip.js, map JSON, and the fonts the card's FONTS list loads."""
    version, js = card_version()
    fonts = sorted(set(re.findall(r'"(ibm-plex-[a-z0-9-]+\.woff2)"', js)))
    if not fonts:
        raise SystemExit("found no font files in the card's FONTS list")
    if not MAP_DATA.is_file():
        raise SystemExit("%s is missing (www/dtek-map-data.json)" % MAP_DATA)
    try:
        map_obj = json.loads(MAP_DATA.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise SystemExit("%s is unreadable: %s" % (MAP_DATA, exc))
    if not isinstance(map_obj, dict) or not isinstance(map_obj.get("hromadas"), list) or not map_obj["hromadas"]:
        raise SystemExit("%s has no hromadas array" % MAP_DATA)

    files = {
        "www/dtek-shutdowns-card.js": CARD,
        "www/card-tip.js": CONFIG / "www" / "card-tip.js",
        "www/card-modal.js": CONFIG / "www" / "card-modal.js",
        "www/dtek-map-data.json": MAP_DATA,
        "www/fonts/OFL.txt": CONFIG / "www" / "fonts" / "OFL.txt",
    }
    for f in fonts:
        files["www/fonts/" + f] = CONFIG / "www" / "fonts" / f
    for rel, path in files.items():
        if not path.is_file():
            raise SystemExit("%s is missing (%s)" % (path, rel))
    return version, files


def commit():
    try:
        sha = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=HA, capture_output=True,
                             text=True, check=True).stdout.strip()
        dirty = subprocess.run(["git", "status", "--porcelain", "--", "config", "tools/dtek_bundle",
                                "tools/build_dtek_bundle.py"], cwd=HA, capture_output=True, text=True).stdout.strip()
        return sha + ("-dirty" if dirty else "")
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def fill(text, values):
    for k, v in values.items():
        text = text.replace("{{%s}}" % k, v)
    left = re.findall(r"\{\{[A-Z]+\}\}", text)
    if left:
        raise SystemExit("unfilled placeholders: %s" % ", ".join(sorted(set(left))))
    return text


def tar_add(tar, name, data):
    info = tarfile.TarInfo(name)
    info.size = len(data)
    info.mode = 0o644
    info.mtime = int(datetime.datetime.now().timestamp())
    tar.addfile(info, io.BytesIO(data))


def build(target, address, password, out):
    version, www = card_files()
    payload = {
        "address.json": (json.dumps(address, ensure_ascii=False, indent=2) + "\n").encode("utf-8"),
        "dtek-monitor.json": (SRC / "dtek-monitor.json").read_bytes(),
        "dtek_poll.py": (CONFIG / "dtek" / "dtek_poll.py").read_bytes(),
        "dtek_map_refresh.py": (CONFIG / "dtek" / "dtek_map_refresh.py").read_bytes(),
        "dtek_map_anchors.json": (CONFIG / "dtek" / "dtek_map_anchors.json").read_bytes(),
        "dtek_shutdowns.yaml": portable_package(
            (CONFIG / "packages" / "dtek_shutdowns.yaml").read_text(encoding="utf-8")).encode("utf-8"),
        "dtek_map_refresh.yaml": portable_map_refresh_package(
            (CONFIG / "packages" / "dtek_map_refresh.yaml").read_text(encoding="utf-8")).encode("utf-8"),
        # The box runs it with sh: LF only.
        "install.sh": (SRC / "install.sh").read_bytes().replace(b"\r\n", b"\n"),
    }
    for rel, path in www.items():
        payload[rel] = path.read_bytes()
    manifest = {
        "name": "dtek-monitor",
        "built_at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "commit": commit(),
        "card_version": version,
        "files": {k: hashlib.sha256(v).hexdigest() for k, v in sorted(payload.items())},
    }
    payload["bundle.json"] = (json.dumps(manifest, indent=2) + "\n").encode("utf-8")

    tgz = io.BytesIO()
    with tarfile.open(fileobj=tgz, mode="w:gz") as tar:
        for name in sorted(payload):
            tar_add(tar, name, payload[name])

    t = {"host": target["host"], "port": int(target["port"]), "user": target["user"]}
    if password:
        t["password"] = password
    values = {"HOST": target["host"], "USER": target["user"],
              "PASSWORD": password or "(the one you set)"}
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(FOLDER + "/target.json", json.dumps(t, indent=2) + "\n")
        # CRLF whatever the checkout did to them: cmd misreads a batch file
        # with bare LFs, and git stores these with LF.
        for name in ("Install.cmd", "Uninstall.cmd", "install.ps1"):
            data = (SRC / name).read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")
            z.writestr(FOLDER + "/" + name, data)
        for name in ("README.md", "INSTRUKTSIIA.md"):
            doc_path = SRC / name
            if name == "README.md" or doc_path.is_file():
                z.writestr(FOLDER + "/" + name, fill(doc_path.read_text(encoding="utf-8"), values).encode("utf-8"))
        z.writestr(FOLDER + "/payload.tgz", tgz.getvalue())
    return manifest


def from_zip(path):
    with zipfile.ZipFile(path) as z:
        target = json.loads(z.read(FOLDER + "/target.json"))
        with tarfile.open(fileobj=io.BytesIO(z.read(FOLDER + "/payload.tgz"))) as tar:
            address = json.loads(tar.extractfile("address.json").read())
    return target, address


def resolve_profile_path(name_or_path):
    p = Path(name_or_path)
    if p.is_file():
        return p
    if p.suffix.lower() == ".json" or "/" in name_or_path or "\\" in name_or_path:
        return p if p.is_file() else None
    for d in (REPO_PROFILES_DIR, USER_PROFILES_DIR):
        cand = d / (name_or_path + ".json")
        if cand.is_file():
            return cand
    return None


def load_profile(name_or_path):
    path = resolve_profile_path(name_or_path)
    if path is None:
        return None, None
    data = json.loads(path.read_text(encoding="utf-8"))
    target = {k: data[k] for k in ("host", "port", "user", "password") if data.get(k) not in (None, "")}
    address = {k: data[k] for k in ("city", "street", "house") if data.get(k) not in (None, "")}
    return path, (target, address, data.get("out_dir"))


def save_profile(name_or_path, target, address, password, out_dir=None):
    p = Path(name_or_path)
    if p.suffix.lower() == ".json" or "/" in name_or_path or "\\" in name_or_path:
        dest = p
    else:
        dest = USER_PROFILES_DIR / (name_or_path + ".json")
    dest.parent.mkdir(parents=True, exist_ok=True)
    doc = {
        "host": target["host"],
        "port": int(target["port"]),
        "user": target["user"],
        "password": password or "",
        "city": address["city"],
        "street": address["street"],
        "house": address["house"],
    }
    if out_dir:
        doc["out_dir"] = str(out_dir)
    dest.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return dest


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--profile", help="profile name (in ~/.config/dtek-monitor/profiles) or path to JSON")
    ap.add_argument("--save-profile", metavar="NAME",
                    help="save resolved target/address/password as a user profile outside git")
    ap.add_argument("--from-zip", type=Path, help="take target, password and address from an earlier bundle")
    ap.add_argument("--host")
    ap.add_argument("--port", type=int)
    ap.add_argument("--user")
    ap.add_argument("--city")
    ap.add_argument("--street")
    ap.add_argument("--house")
    ap.add_argument("--password", help="the SSH add-on's password, built into the bundle")
    ap.add_argument("--no-password", action="store_true",
                    help="omit password from target.json even if the profile or source zip had one")
    ap.add_argument("--out", type=Path,
                    help="output zip path or directory (default: ~/Downloads/dtek-monitor-v<card_version>.zip)")
    a = ap.parse_args(argv)

    target, address = {}, {}
    profile_out_dir = None
    if a.profile:
        prof_path, prof = load_profile(a.profile)
        if prof is None:
            if not a.from_zip and not a.host:
                raise SystemExit("profile %r not found (looked in %s and %s)"
                                 % (a.profile, REPO_PROFILES_DIR, USER_PROFILES_DIR))
        else:
            pt, pa, profile_out_dir = prof
            target.update(pt)
            address.update(pa)

    if a.from_zip:
        zt, za = from_zip(a.from_zip)
        for k in ("host", "port", "user", "password"):
            if zt.get(k) not in (None, ""):
                target[k] = zt[k]
        for k in ("city", "street", "house"):
            if za.get(k) not in (None, ""):
                address[k] = za[k]

    for k in ("host", "port", "user"):
        if getattr(a, k):
            target[k] = getattr(a, k)
    for k in ("city", "street", "house"):
        if getattr(a, k):
            address[k] = getattr(a, k)
    target.setdefault("port", 22)
    target.setdefault("user", "hassio")

    password = target.pop("password", None)
    if a.password is not None:
        password = a.password
    if a.no_password or password == "":
        password = None

    missing = [k for k in ("host",) if not target.get(k)] + [k for k in ("city", "street", "house")
                                                              if not address.get(k)]
    if missing:
        raise SystemExit("missing: %s (pass --profile, --from-zip, or explicit flags)" % ", ".join(missing))
    if password and not SAFE_PASSWORD.match(password):
        raise SystemExit("the password has characters cmd's echo would mangle; use letters, digits "
                         "and . _ @ # $ + = : , ~ -")

    ver, _ = card_version()
    default_name = "dtek-monitor-v%s.zip" % ver
    if a.out is None:
        base_dir = Path(profile_out_dir) if profile_out_dir else (Path.home() / "Downloads")
        out_path = base_dir / default_name
    elif a.out.is_dir() or str(a.out).endswith(("/", "\\")):
        out_path = a.out / default_name
    else:
        out_path = a.out

    m = build(target, address, password, out_path)
    saved_prof = None
    if a.save_profile:
        saved_prof = save_profile(a.save_profile, target, address, password, out_dir=profile_out_dir)

    sys.stdout.reconfigure(encoding="utf-8")
    print("built %s" % out_path)
    print("  for %s@%s:%s, card %s, commit %s, %d payload files, password %s"
          % (target["user"], target["host"], target["port"], m["card_version"], m["commit"],
             len(m["files"]) + 1, "built in" if password else "typed at install"))
    if saved_prof:
        print("  saved profile %s" % saved_prof)


if __name__ == "__main__":
    main()
