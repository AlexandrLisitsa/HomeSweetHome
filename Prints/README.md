# Prints

Things we design and 3D-print for the house that belong to no other project. A printed part that serves a project lives in that project instead, such as an enclosure.

Every print is a parametric model in **OpenSCAD + BOSL2**: code you can diff, where each size is a named parameter. The printer is a Bambu Lab P2S (256 × 256 × 256 mm bed).

## Prints

| Print | What it is | Model | Doc |
|---|---|---|---|
| Aqara rocker holder | Two-piece white PETG snap-on housing (`base` + `bezel`, zero tape) holding an Aqara D1 `WXKG07LM` switch flush on a Schneider in-wall metal frame | [`AqaraRockerHolder/aqara_rocker_holder.scad`](AqaraRockerHolder/aqara_rocker_holder.scad) | [docs/aqara-rocker-holder.md](docs/aqara-rocker-holder.md) |
| Cable channel 90° | Modular white PETG 3-lane interlocking trunking (`15.44 × 6.08 mm`) with snap-on lid, dovetail base joints, and rounded 90° right turn (`1300 × 400 mm` for `3 × 1.5 mm²` wires) | [`CableChannel90/cable_channel_90.scad`](CableChannel90/cable_channel_90.scad) | [docs/cable-channel-90.md](docs/cable-channel-90.md) |
| Curtain hooks | PETG spring-clasp curtain hooks (`29.8 mm`) sized for printed `50 mm` ID / `2 mm` thick curtain rings (`Ø5.4 mm` cavity, `2.61 mm` throat) | [`CurtainHooks/curtain_hooks.scad`](CurtainHooks/curtain_hooks.scad) | [docs/curtain-hooks.md](docs/curtain-hooks.md) |
| Ribbon box | AMS-style case for five satin ribbon rolls: PLA base with five bays and pull slots, clear PETG hinged lid | [`RibbonBox/ribbon_box.scad`](RibbonBox/ribbon_box.scad) | [docs/ribbon-box.md](docs/ribbon-box.md) |
| Ribbed vase | Seamless Spiral Vase Mode `Ø200 × 250 mm` 12-rib flower vase in PETG (`0.80 mm` continuous wall, `0` seams, `0.4 mm` nozzle) | [`RibbedVase/ribbed_vase.scad`](RibbedVase/ribbed_vase.scad) | [docs/ribbed-vase.md](docs/ribbed-vase.md) |
| Spool desiccant | Perforated silica gel canisters with flush screw-in lids (`Ø51.0 × 57.6 mm` compact & `Ø54.0 × 64.0 mm` SUNLU Gen 3) | [`SpoolDesiccant/spool_desiccant.scad`](SpoolDesiccant/spool_desiccant.scad) | [docs/spool-desiccant.md](docs/spool-desiccant.md) |
| Portal Gun | Unified 15-plate Portal Gun kit (Plates 1–13 untouched, Plate 14: `3×` claw with welded `Ø2.15 mm` bores & gussets, Plate 15: cable socket widened to `Ø6.20 × 6.50 mm`, per-object `0.12 mm` HQ PETG) | [`PortalGun/portal_gun_claw.scad`](PortalGun/portal_gun_claw.scad), [`PortalGun/portal_gun_cable_socket.scad`](PortalGun/portal_gun_cable_socket.scad) | [docs/portal-gun.md](docs/portal-gun.md) |
| Trash box | Parametric white PETG desktop boxes (\150\ & \100 mm\) with cellular hollow walls and flush recessed lid with blind 1-finger pull pocket | [\TrashBox/trash_box.scad\](TrashBox/trash_box.scad) | [docs/trash-box.md](docs/trash-box.md) |
| Zigbee dongle case | Vertical slide-in PLA cabinet-wall holster for the SONOFF \ZBDongle-P\ (3M VHB tape mount, open USB bottom slot, vented & solid variants + fit coupons) | [\ZigbeeDongleCase/zigbee_dongle_case.scad\](ZigbeeDongleCase/zigbee_dongle_case.scad) | [docs/zigbee-dongle-case.md](docs/zigbee-dongle-case.md) |

## Layout

```text
Prints/
├── README.md            this file
├── tools/               scripts for every print
├── docs/<print>.md      one doc per print: what it is, sizes, how to print and assemble
└── <Print>/             one folder per print
    ├── <print>.scad     the model
    ├── bambu.json       per-print Bambu Studio P2S settings packaged into every .3mf
    ├── <Name>.3mf       optional: the saved Bambu Studio project, ready to reprint
    └── out/             render output (STLs, pre-configured .3mf files, PNG views), git-ignored
```

## Toolchain

- **OpenSCAD:** a 2025+ nightly with the Manifold backend. It is about 20× faster than 2021.01.
- **BOSL2:** cloned into your OpenSCAD `libraries` folder.
  - If Documents is redirected (OneDrive), point `OPENSCADPATH` at that folder.
- **Bambu Studio 3MF packaging:** every deliverable `.3mf` embeds optimal Bambu Lab P2S (0.4 mm nozzle) slicer settings — printer, bed type, filament profiles/temperatures/volumetric flow, layer height, wall generator/loops/widths, infill, shell layers, and multi-plate grid layout — via `tools/bambu_3mf.py` (using `tools/p2s_project_base.json` and `<Print>/bambu.json`), never bare geometry-only `.3mf` files from OpenSCAD.
  - **One unified multi-plate `.3mf` per project:** prefer one project `.3mf` containing all plates (test coupons grouped together on Plate 1 alongside production and spare plates) over multiple separate `.3mf` files. When `<Print>/bambu.json` defines `project_plates`, `tools/scad_render.ps1` keeps STLs as intermediate geometry and automatically rebuilds the single multi-plate `<Print>/out/<project_out>` once all plate STLs exist (pass `-Standalone3mf` only if you specifically want a single-part `.3mf`).
  - You can also rebuild a project directly with `python tools/bambu_3mf.py --project <Print>/bambu.json --out <Print>/out/<Name>.3mf`.
  - When importing raw STLs manually or verifying full system defaults, slice in the Bambu Studio GUI (the CLI does not apply system printer profiles unless they are embedded in the `.3mf`).

## Tools

| Script | What it does | Changes anything live? |
|---|---|---|
| [`tools/scad_render.ps1`](tools/scad_render.ps1) | Renders one part of a `.scad` to STL, automatically updates the multi-plate project `.3mf` (or writes a standalone `.3mf` for single-plate prints / `-Standalone3mf`), and writes four PNG views (`iso`, `top`, `front`, `side`) in `out/`. Fails on any OpenSCAD warning. Example: `tools/scad_render.ps1 RibbonBox/ribbon_box.scad -Part plate_pla` | No |
| [`tools/bambu_3mf.py`](tools/bambu_3mf.py) | Packages single STLs or multi-plate/multi-object `<Print>/bambu.json` projects into Bambu Studio `.3mf` files with embedded P2S slicer settings (`tools/p2s_project_base.json` + overrides). | No |

## Docs

- [docs/aqara-rocker-holder.md](docs/aqara-rocker-holder.md): the two-piece Aqara D1 `WXKG07LM` holder (`base` + `bezel`) for a Schneider metal frame, measured sizes, fit coupons, P2S PETG plates
- [docs/cable-channel-90.md](docs/cable-channel-90.md): modular white PETG 3-lane interlocking cable channel with snap-on lid and rounded 90° right turn (`1300 × 400 mm`, 4-plate P2S project)
- [docs/curtain-hooks.md](docs/curtain-hooks.md): PETG curtain hooks sized for the printed `50 mm` ID / `2 mm` thick curtain rings (`2 + 20 + 40` multi-plate project)
- [docs/ribbon-box.md](docs/ribbon-box.md): the ribbon box, sizing, printing at 45°, changing a roll, tuning
- [docs/ribbed-vase.md](docs/ribbed-vase.md): the seamless Spiral Vase Mode 12-rib PETG vase (`Ø200 × 250 mm`), `0.80 mm` continuous wall, zero-seam P2S settings
- [docs/spool-desiccant.md](docs/spool-desiccant.md): the spool desiccant canisters (`51×57.6` and SUNLU `54×64`), P2S PLA plates, tuning
- [docs/portal-gun.md](docs/portal-gun.md): unified 15-plate Portal Gun project (Plates 1–13 original, Plate 14 welded `Ø2.15 mm` claws with gussets, Plate 15 `Ø6.20 × 6.50 mm` bed-aligned cable socket)
- [docs/trash-box.md](docs/trash-box.md): the cellular-wall trash boxes, flush lid & blind pull pocket, 4-plate P2S PETG project
- [docs/zigbee-dongle-case.md](docs/zigbee-dongle-case.md): the SONOFF \ZBDongle-P\ cabinet-wall holster, fit coupons, P2S PLA plates, mounting & tuning
