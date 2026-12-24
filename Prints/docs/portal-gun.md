# Portal Gun — Unified 15-Plate Project (Bambu Lab P2S, PETG)

Single consolidated **15-plate** `.3mf` project containing the entire original Portal Gun kit (**Plates 1–13** untouched at `0.20 mm Standard @BBL P2S`) plus the upgraded **Plate 14** claw ("snail") and **Plate 15** widened cable socket with per-object `0.12 mm` HQ PETG settings (`extruder 3`, Black `Generic PETG @BBL P2S`, `0.4 mm` nozzle, Textured PEI Plate).

Ready-to-print project: [`PortalGun/PortalGun-P2S-PETG.3mf`](../PortalGun/PortalGun-P2S-PETG.3mf) (identical to `C:\Users\WyPik\Downloads\Protal_Gun_PETG_2h.3mf`)  
Models & build tools:
- [`PortalGun/portal_gun_claw.scad`](../PortalGun/portal_gun_claw.scad) (wraps [`PortalGun/claw_base.stl`](../PortalGun/claw_base.stl))
- [`PortalGun/portal_gun_cable_socket.scad`](../PortalGun/portal_gun_cable_socket.scad) (wraps [`PortalGun/socket_base.stl`](../PortalGun/socket_base.stl))
- [`PortalGun/bambu.json`](../PortalGun/bambu.json) (per-object slicer overrides for Plates 14 & 15)
- [`PortalGun/build_portal_gun_3mf.py`](../PortalGun/build_portal_gun_3mf.py) (idempotent 15-plate merger)

## Why separate object meshes are used

In the original `Protal_Gun_PETG_2h.3mf`, Plate 14 (`oid=55,56,57`) shared `/3D/Objects/object_17.model` with Plate 1 (`oid=42,43,44`), and Plate 15 (`oid=58`) shared `/3D/Objects/object_9.model` with Plate 2 (`oid=34`). To keep Plates 1–13 completely untouched, `build_portal_gun_3mf.py` injects dedicated meshes (`/3D/Objects/object_92.model` and `/3D/Objects/object_93.model`) and repoints only `oid=55,56,57` (Plate 14) and `oid=58` (Plate 15), along with object-level overrides in `Metadata/model_settings.config`. Global `Metadata/project_settings.config` stays untouched (`0.20 mm Standard @BBL P2S`).

## Plate overview & verified slices (`bambu-studio.exe --slice`)

| Plate | Contents | Layer height & supports | Est. time (P2S) | PETG usage | Warnings |
|---|---|---|---|---|---|
| **Plates 1–13** | Original full Portal Gun kit (untouched) | `0.20 mm Standard` (original settings; control Plate 1: `1h 29m 06s`, `24.19 g`; control Plate 2: `1h 18m 39s`, `20.93 g`) | Original | Original | `0` (verified on Plates 1 & 2) |
| **Plate 14** | `3× portal_gun_claw-claw_215.stl` (`35 mm` pitch) | **`0.12 mm`**, 3 Arachne walls, 25% gyroid, 4 mm outer brim, **100% support-free** | `0h 25m 27s` | `1.45 g` (`0.48 m`) | `0` |
| **Plate 15** | `1× portal_gun_cable_socket-socket_620.stl` | **`0.12 mm`**, 3 Arachne walls, 20% gyroid, 5 mm outer brim, **`normal(auto)` + `snug` build-plate-only supports** (`Z = 0.20–21.80 mm`, **0 support above `Z = 24 mm`**) | `0h 57m 33s` | `3.41 g` (`1.12 m`) | `0` |

## Geometry upgrades on Plates 14 & 15

### Plate 14 — Portal Gun Claw (`claw_215`)
- **Watertight 360° eyelets (`boss_weld_core`):** heals the internal curled-wire seam inside the `Ø4.62 mm` bosses and drills coaxial round **`Ø2.15 mm` CAD** through-holes (compensating PETG horizontal shrinkage toward a snug `Ø2.0 mm` printed bore; `≥ 1.22 mm` radial wall all around, genus-2 manifold).
- **Sculpted stiffening gusset ribs (`stalk_ring_gusset`):** bridges each slanted stalk to the lower-front `-45°` tangent of the ring (`1.96 mm` hull, `~44.1°` overhang), removing the floating boss pole and enabling **100% support-free** printing.
- **Additional parametric targets** in `portal_gun_claw.scad`: `claw_200` (exact `Ø2.00 mm` CAD), `fit_coupon` (`2.0 / 2.15 / 2.3 mm`), `assembly`.

### Plate 15 — Cable Socket (`socket_620`)
- **Widened coaxial cable bore:** blind pocket enlarged from `Ø4.76 × 6.35 mm` to **`Ø6.20 × 6.50 mm`** (`0.20 mm` PETG clearance for a `Ø6.0 mm` cable; `1.658 mm` main barrel wall, `0.391 mm` top chamfer lip, `~7.8 mm` above the lower neck taper).
- **Bed-alignment upgrade (`bed_align_rot = [-6.3293, -19.1935, 1.0712]`):** seats the concave glue-on bottom flat on a stable 4-corner footprint (`10.8 × 16.6 mm`), cuts `>55°` overhangs 3× to `80.8 mm²`, and places the bore at a self-supporting `40.5°` tilt (**zero support enters the bore**).
- **Support fix:** switching from `tree(auto)` to `normal(auto)` + `snug` (build-plate-only) eliminates Bambu Studio's *"1 overhang region(s) that could not get support"* warning while stopping cleanly at `Z = 21.80 mm`.
- **Additional parametric targets** in `portal_gun_cable_socket.scad`: `socket_600` (exact `Ø6.00 mm` CAD), `fit_coupon` (`6.0 / 6.2 / 6.4 mm`), `assembly`.

## Rebuilding

```powershell
# Re-render modified STLs if you tune parameters in either .scad file:
.\Prints\tools\scad_render.ps1 Prints\PortalGun\portal_gun_claw.scad -Part claw_215 -Standalone3mf
.\Prints\tools\scad_render.ps1 Prints\PortalGun\portal_gun_cable_socket.scad -Part socket_620 -Standalone3mf

# Merge into the unified 15-plate project .3mf (using your untouched 15-plate base backup):
python Prints\PortalGun\build_portal_gun_3mf.py `
  --base <path-to-original-Protal_Gun_PETG_2h.3mf> `
  --config Prints\PortalGun\bambu.json `
  --claw-stl Prints\PortalGun\out\portal_gun_claw-claw_215.stl `
  --socket-stl Prints\PortalGun\out\portal_gun_cable_socket-socket_620.stl `
  --out Prints\PortalGun\out\PortalGun-P2S-PETG.3mf
```

> [!TIP]
> Delete the intermediate standalone `.3mf` files written by `-Standalone3mf` if you re-render individual STLs, keeping `PortalGun-P2S-PETG.3mf` as the single 15-plate project.
