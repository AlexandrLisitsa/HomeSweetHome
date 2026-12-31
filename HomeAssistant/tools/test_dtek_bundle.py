#!/usr/bin/env python3
"""Local checks for tools/build_dtek_bundle.py and the bundle it produces.

Builds a bundle into a temporary folder with fake target/address/password and
verifies the zip layout, line endings, ASCII PowerShell wrappers, SHA-256
manifest, fonts, map data, portable package cuts, dashboard configuration,
profile round-tripping, and (when sh and jq are available) sandboxed install,
legacy upgrade cleanup, and uninstall via install.sh.
"""

import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import zipfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_dtek_bundle as B  # noqa: E402

failed = 0
passed = 0


def ok(label, cond, detail=""):
    global failed, passed
    if cond:
        passed += 1
    else:
        failed += 1
        print("  FAIL %s %s" % (label, detail))


def find_sh():
    cand = shutil.which("sh")
    if cand:
        return cand
    for p in (r"C:\Program Files\Git\bin\sh.exe", r"C:\Program Files\Git\usr\bin\sh.exe"):
        if Path(p).is_file():
            return p
    return None


PASSWORD = "T3st.pass-only"
with tempfile.TemporaryDirectory() as tmp:
    tmp_path = Path(tmp)
    out = tmp_path / "b.zip"
    B.main([
        "--host", "192.0.2.50", "--user", "hassio", "--city", "м. Тест",
        "--street", "вул. Тестова", "--house", "1", "--password", PASSWORD, "--out", str(out),
    ])
    z = zipfile.ZipFile(out)
    names = sorted(z.namelist())
    expected_docs = ("README.md", "INSTRUKTSIIA.md") if (B.SRC / "INSTRUKTSIIA.md").is_file() else ("README.md",)
    print("the zip")
    ok("the folder and its files", names == sorted("dtek-monitor/" + n for n in (
        "target.json", "Install.cmd", "Uninstall.cmd", "install.ps1", *expected_docs,
        "payload.tgz")), names)
    target = json.loads(z.read("dtek-monitor/target.json"))
    ok("target.json carries host, port, user and the password",
       target == {"host": "192.0.2.50", "port": 22, "user": "hassio", "password": PASSWORD}, target)
    ps1 = z.read("dtek-monitor/install.ps1")
    ok("install.ps1 is ASCII (PowerShell 5.1 reads it as ANSI)", all(b < 128 for b in ps1))
    packager_ps1 = (Path(__file__).resolve().parent / "Build-DtekBundle.ps1").read_bytes()
    ok("Build-DtekBundle.ps1 is ASCII", all(b < 128 for b in packager_ps1))
    ok("install.ps1 masks the password when it logs target.json", b'"password": "***"' in ps1)
    for name in ("Install.cmd", "Uninstall.cmd", "install.ps1"):
        data = z.read("dtek-monitor/" + name)
        ok(name + " has CRLF endings", data.count(b"\n") == data.count(b"\r\n") > 0)
    for doc in expected_docs:
        text = z.read("dtek-monitor/" + doc).decode("utf-8")
        ok(doc + ": placeholders filled", not re.search(r"\{\{[A-Z]+\}\}", text))
        ok(doc + ": names the host", "192.0.2.50" in text)

    print("the payload")
    tar = tarfile.open(fileobj=io.BytesIO(z.read("dtek-monitor/payload.tgz")))
    files = {m.name: tar.extractfile(m).read() for m in tar.getmembers() if m.isfile()}
    manifest = json.loads(files["bundle.json"])
    ok("every file but bundle.json is checksummed, and matches",
       {k: hashlib.sha256(v).hexdigest() for k, v in files.items() if k != "bundle.json"} == manifest["files"])
    card = files["www/dtek-shutdowns-card.js"].decode("utf-8")
    ok("card version recorded", re.search(r'VERSION = "([^"]+)"', card).group(1) == manifest["card_version"])
    fonts = set(re.findall(r'"(ibm-plex-[a-z0-9-]+\.woff2)"', card))
    shipped = {k[len("www/fonts/"):] for k in files if k.startswith("www/fonts/") and k.endswith(".woff2")}
    ok("exactly the fonts the card loads", fonts == shipped, (fonts ^ shipped))
    ok("card-tip.js, which the card imports", "www/card-tip.js" in files)
    ok("card-modal.js, which the card imports", "www/card-modal.js" in files)
    ok("map data shipped and valid",
       "www/dtek-map-data.json" in files
       and len(json.loads(files["www/dtek-map-data.json"]).get("hromadas") or []) > 0)
    ok("map refresh script and anchors shipped",
       "dtek_map_refresh.py" in files and "dtek_map_anchors.json" in files)
    ok("install.sh has LF endings", b"\r" not in files["install.sh"])
    ok("the address, as given", json.loads(files["address.json"]) ==
       {"city": "м. Тест", "street": "вул. Тестова", "house": "1"})
    ok("the password stays off the box", not any(PASSWORD.encode() in v for v in files.values()))

    print("the portable packages")
    import yaml  # noqa: E402
    pkg = files["dtek_shutdowns.yaml"].decode("utf-8")
    doc = yaml.safe_load(pkg)
    ok("dtek_shutdowns top level is command_line and template only",
       sorted(doc) == ["command_line", "template"], sorted(doc))
    names_ent = [e.get("name") for block in doc["template"] for kind in block.values() if isinstance(kind, list)
                 for e in kind]
    ok("no Grid outage unscheduled", "Grid outage unscheduled" not in names_ent)
    ok("the emergency sensor is there", "DTEK emergency shutdowns" in names_ent)
    code = "\n".join(l for l in pkg.split("\n") if not l.strip().startswith("#"))
    ok("dtek_shutdowns references only dtek entities", all(".dtek_" in e for e in B.ENTITY.findall(code)),
       sorted({e for e in B.ENTITY.findall(code) if ".dtek_" not in e}))

    mpkg = files["dtek_map_refresh.yaml"].decode("utf-8")
    mdoc = yaml.safe_load(mpkg)
    ok("dtek_map_refresh parses cleanly", isinstance(mdoc, dict))
    auto_list = mdoc.get("automation") or []
    auto_ids = [a.get("id") for a in auto_list]
    ok("dtek_map_refresh keeps only dtek_map_refresh_auto automation",
       auto_ids == ["dtek_map_refresh_auto"], auto_ids)
    auto_main = auto_list[0] if auto_list else {}
    trigs = auto_main.get("trigger") or []
    acts = auto_main.get("action") or []
    ok("dtek_map_refresh_auto has 04:30:00 time trigger",
       isinstance(trigs, list) and len(trigs) == 1
       and trigs[0].get("platform") == "time" and trigs[0].get("at") == "04:30:00",
       trigs)
    ok("dtek_map_refresh_auto action updates sensor.dtek_map_refresh",
       isinstance(acts, list) and len(acts) >= 1
       and any(a.get("service") == "homeassistant.update_entity"
               and (a.get("target") or {}).get("entity_id") == "sensor.dtek_map_refresh"
               for a in acts),
       acts)
    mr_sensor = mdoc["command_line"][0]["sensor"]
    ok("dtek_map_refresh command_line uses --status-only and 1800s timeout",
       "--status-only" in mr_sensor.get("command", "") and mr_sensor.get("command_timeout") == 1800,
       mr_sensor)
    mcode = "\n".join(l for l in mpkg.split("\n") if not l.strip().startswith("#"))
    ok("dtek_map_refresh references only dtek entities",
       all(".dtek_" in e or e in B.BUILTIN_SERVICES for e in B.ENTITY.findall(mcode)),
       sorted({e for e in B.ENTITY.findall(mcode) if ".dtek_" not in e and e not in B.BUILTIN_SERVICES}))
    ok("dtek_map_refresh drops notify and persistent_notification services",
       not B.SERVICE.findall(mcode))

    # Regression test: nested `- id:` inside trigger must not split or truncate automation
    nested_sample = """command_line:
  - sensor:
      name: "DTEK map refresh"
      command: "python3 /config/dtek/dtek_map_refresh.py --status-only"

automation:
  - id: dtek_map_refresh_auto
    alias: "Daily refresh"
    mode: single
    trigger:
      - id: daily
        platform: time
        at: "04:30:00"
      - id: extra
        platform: state
        entity_id: sensor.dtek_queue
    action:
      - service: homeassistant.update_entity
        target:
          entity_id: sensor.dtek_map_refresh

  - id: dtek_map_refresh_failed
    alias: "Alert"
    trigger:
      - platform: state
        entity_id: sensor.dtek_map_refresh
    action:
      - service: notify.household
        data:
          message: "err"
"""
    cut_nested = B.portable_map_refresh_package(nested_sample)
    cut_doc = yaml.safe_load(cut_nested)
    ok("portable_map_refresh_package preserves nested trigger ids without truncation",
       len(cut_doc.get("automation") or []) == 1
       and [t.get("id") for t in cut_doc["automation"][0].get("trigger") or []] == ["daily", "extra"]
       and len(cut_doc["automation"][0].get("action") or []) == 1,
       cut_doc)

    print("the dashboard")
    dash = json.loads(files["dtek-monitor.json"])
    view_cards = [c for s in dash["views"][0]["sections"] for c in s["cards"]]
    cards = [c for c in view_cards if c["type"] == "custom:dtek-shutdowns-card"]
    ok("single dtek-shutdowns-card on the dashboard", len(cards) == 1 and len(view_cards) == 1)
    ok("every card runs without an inverter or meter",
       all(c.get("grid_entity", "x") is None
           and c.get("unscheduled_entity", "x") is None
           and c.get("light_entity", "x") is None for c in cards))
    ok("blocks are hero and week only (map + clock + bulbs)",
       cards[0]["blocks"] == ["hero", "week"], cards[0]["blocks"])
    ok("no history-graph on the dashboard",
       not any(c.get("type") == "history-graph" for c in view_cards))

    print("profiles and --from-zip")
    prof_path = tmp_path / "friend.json"
    out_from_zip = tmp_path / "from-zip.zip"
    B.main(["--from-zip", str(out), "--save-profile", str(prof_path), "--out", str(out_from_zip)])
    prof_data = json.loads(prof_path.read_text(encoding="utf-8"))
    ok("save-profile persists host, user, address, and password",
       prof_data == {
           "host": "192.0.2.50", "port": 22, "user": "hassio", "password": PASSWORD,
           "city": "м. Тест", "street": "вул. Тестова", "house": "1",
       }, prof_data)
    out_from_prof = tmp_path / "from-prof-nopw.zip"
    B.main(["--profile", str(prof_path), "--no-password", "--out", str(out_from_prof)])
    with zipfile.ZipFile(out_from_prof) as z2:
        t2 = json.loads(z2.read("dtek-monitor/target.json"))
        ok("--profile + --no-password omits password from target.json",
           t2 == {"host": "192.0.2.50", "port": 22, "user": "hassio"}, t2)

    sh_bin = find_sh()
    if sh_bin:
        print("install.sh syntax")
        sh_path = tmp_path / "check_install.sh"
        sh_path.write_bytes(files["install.sh"])
        res = subprocess.run([sh_bin, "-n", str(sh_path)], capture_output=True, text=True)
        ok("install.sh passes sh -n", res.returncode == 0, res.stderr)

    jq_bin = shutil.which("jq")
    if sh_bin and jq_bin and os.name != "nt":
        print("sandboxed install.sh upgrade & uninstall")
        pay_dir = tmp_path / "payload"
        pay_dir.mkdir()
        tar.extractall(pay_dir)
        cfg = tmp_path / "ha_config"
        (cfg / "dtek" / "captures").mkdir(parents=True)
        (cfg / "packages").mkdir(parents=True)
        (cfg / "www").mkdir(parents=True)
        (cfg / ".storage").mkdir(parents=True)
        (cfg / ".dtek-monitor").mkdir(parents=True)
        (cfg / "configuration.yaml").write_text("homeassistant:\n", encoding="utf-8")
        (cfg / "dtek" / "dtek_poll.py").write_text("# old\n", encoding="utf-8")
        (cfg / "dtek" / "captures" / "old.json").write_text("{}", encoding="utf-8")
        (cfg / "dtek" / ".cache.json").write_text(
            json.dumps({"last_good": {"address": "вул. Тестова, 1"}, "cookies": {"k": "v"}}),
            encoding="utf-8",
        )
        (cfg / "packages" / "dtek_shutdowns.yaml").write_text("# old\n", encoding="utf-8")
        (cfg / "www" / "dtek-shutdowns-card.js").write_text('const VERSION = "2.8.0";\n', encoding="utf-8")
        (cfg / "www" / "obsolete.woff2").write_bytes(b"old")
        (cfg / ".dtek-monitor" / "www-files").write_text(
            "www/dtek-shutdowns-card.js\nwww/obsolete.woff2\n", encoding="utf-8"
        )
        (cfg / ".storage" / "lovelace_resources").write_text(json.dumps({
            "version": 1, "minor_version": 1, "key": "lovelace_resources",
            "data": {"items": [{"id": "old1", "url": "/local/dtek-shutdowns-card.js?v=2.8.0", "type": "module"}]},
        }), encoding="utf-8")
        (cfg / ".storage" / "lovelace_dashboards").write_text(json.dumps({
            "version": 1, "minor_version": 1, "key": "lovelace_dashboards",
            "data": {"items": [{"id": "dashboard_dtek", "url_path": "dashboard-dtek", "title": "Shutdowns"}]},
        }), encoding="utf-8")
        (cfg / ".storage" / "lovelace.dashboard_dtek").write_text(
            '{"version":1,"data":{"config":{"views":[{"sections":[{"cards":[{"type":"history-graph"}]}]}]}}}',
            encoding="utf-8",
        )
        env = dict(os.environ, CONFIG_DIR=str(cfg), HA_CLI="true", HA_API="")
        r1 = subprocess.run([sh_bin, str(pay_dir / "install.sh")], env=env, capture_output=True, text=True)
        ok("legacy v2.8.0 upgrade succeeds", r1.returncode == 0, r1.stdout + r1.stderr)
        ok("obsolete www file and captures removed",
           not (cfg / "www" / "obsolete.woff2").exists() and not (cfg / "dtek" / "captures").exists())
        ok("compatible .cache.json kept across upgrade", (cfg / "dtek" / ".cache.json").is_file())
        ok("new map & package files installed",
           (cfg / "dtek" / "dtek_map_refresh.py").is_file()
           and (cfg / "dtek" / "dtek_map_anchors.json").is_file()
           and (cfg / "packages" / "dtek_map_refresh.yaml").is_file()
           and (cfg / "www" / "dtek-map-data.json").is_file())
        res_items = json.loads((cfg / ".storage" / "lovelace_resources").read_text(encoding="utf-8"))["data"]["items"]
        ok("card resource url carries version + sha8",
           len(res_items) == 1 and manifest["files"]["www/dtek-shutdowns-card.js"][:8] in res_items[0]["url"],
           res_items)
        dash_cfg = json.loads((cfg / ".storage" / "lovelace.dashboard_dtek").read_text(encoding="utf-8"))["data"]["config"]
        ok("dashboard replaced with hero+week only",
           dash_cfg["views"][0]["sections"][0]["cards"][0]["blocks"] == ["hero", "week"])

        # Reinstall with fresher box map data -> kept
        newer_map = json.loads((cfg / "www" / "dtek-map-data.json").read_text(encoding="utf-8"))
        newer_map["generated_at"] = "2099-01-01T00:00:00+02:00"
        (cfg / "www" / "dtek-map-data.json").write_text(json.dumps(newer_map), encoding="utf-8")
        r2 = subprocess.run([sh_bin, str(pay_dir / "install.sh")], env=env, capture_output=True, text=True)
        ok("reinstall keeps fresher box map data",
           r2.returncode == 0
           and json.loads((cfg / "www" / "dtek-map-data.json").read_text(encoding="utf-8"))["generated_at"]
           == "2099-01-01T00:00:00+02:00")

        # Uninstall cleans everything
        r3 = subprocess.run([sh_bin, str(pay_dir / "install.sh"), "--uninstall"], env=env, capture_output=True, text=True)
        ok("uninstall succeeds", r3.returncode == 0, r3.stdout + r3.stderr)
        ok("uninstall removes files, dashboard and resource",
           not (cfg / "dtek" / "dtek_poll.py").exists()
           and not (cfg / "packages" / "dtek_map_refresh.yaml").exists()
           and not (cfg / "www" / "dtek-map-data.json").exists()
           and not (cfg / ".storage" / "lovelace.dashboard_dtek").exists()
           and json.loads((cfg / ".storage" / "lovelace_resources").read_text(encoding="utf-8"))["data"]["items"] == [])

    tar.close()
    z.close()  # Windows cannot delete the temp folder while it is open

print("refused inputs")
for bad in ("pa ss", "x&y", "100%", "^"):
    try:
        B.main(["--host", "h", "--city", "c", "--street", "s", "--house", "1", "--password", bad,
                "--out", str(Path(tempfile.gettempdir()) / "never.zip")])
        ok("password %r refused" % bad, False)
    except SystemExit as e:
        ok("password %r refused" % bad, "mangle" in str(e))

print("test_dtek_bundle: " + ("%d FAILED, %d passed" % (failed, passed) if failed else "ok — %d checks passed" % passed))
sys.exit(1 if failed else 0)
