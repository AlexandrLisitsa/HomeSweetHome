#!/usr/bin/env python3
"""Package OpenSCAD STL outputs into Bambu Studio 3MF files with embedded P2S settings."""

from __future__ import annotations

import argparse
import copy
import datetime
import json
import math
import os
import re
import struct
import sys
import uuid
import zipfile
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape, quoteattr

BAMBU_APP_VERSION = "BambuStudio-02.09.01.70"
BAMBU_CLIENT_VERSION = "02.09.01.70"
BED_CENTER = 128.0
PLATE_STRIDE = 307.2


def plate_grid_cols(plate_count: int) -> int:
    """Match Bambu Studio's multi-plate grid column count: ceil(sqrt(N))."""
    return max(1, math.ceil(math.sqrt(max(1, plate_count))))

# Single-value-per-filament list keys (length N in Metadata/project_settings.config).
FILAMENT_1X_KEYS: tuple[str, ...] = (
    "activate_air_filtration",
    "additional_cooling_fan_speed",
    "additional_fan_full_speed_layer",
    "chamber_temperatures",
    "circle_compensation_speed",
    "close_additional_fan_first_x_layers",
    "close_fan_the_first_x_layers",
    "close_optional_fan_first_x_layers",
    "complete_print_exhaust_fan_speed",
    "cool_plate_temp",
    "cool_plate_temp_initial_layer",
    "cooling_perimeter_transition_distance",
    "cooling_slowdown_logic",
    "counter_coef_1",
    "counter_coef_2",
    "counter_coef_3",
    "counter_limit_max",
    "counter_limit_min",
    "default_filament_colour",
    "diameter_limit",
    "during_print_exhaust_fan_speed",
    "enable_overhang_bridge_fan",
    "enable_pressure_advance",
    "eng_plate_temp",
    "eng_plate_temp_initial_layer",
    "fan_cooling_layer_time",
    "fan_max_speed",
    "fan_min_speed",
    "filament_adhesiveness_category",
    "filament_change_length",
    "filament_change_length_nc",
    "filament_colour",
    "filament_colour_type",
    "filament_cost",
    "filament_density",
    "filament_dev_chamber_drying_bed_temperature",
    "filament_dev_chamber_drying_time",
    "filament_dev_drying_cooling_temperature",
    "filament_diameter",
    "filament_diameter_map",
    "filament_end_gcode",
    "filament_extruder_compatibility",
    "filament_ids",
    "filament_is_support",
    "filament_map",
    "filament_metal_stickiness",
    "filament_minimal_purge_on_wipe_tower",
    "filament_multi_colour",
    "filament_nozzle_map",
    "filament_pre_heating_enabled",
    "filament_prime_volume",
    "filament_prime_volume_nc",
    "filament_printable",
    "filament_scarf_gap",
    "filament_scarf_height",
    "filament_scarf_length",
    "filament_scarf_seam_type",
    "filament_settings_id",
    "filament_shrink",
    "filament_soluble",
    "filament_start_gcode",
    "filament_tower_interface_pre_extrusion_dist",
    "filament_tower_interface_pre_extrusion_length",
    "filament_tower_interface_print_temp",
    "filament_tower_interface_purge_volume",
    "filament_tower_ironing_area",
    "filament_type",
    "filament_velocity_adaptation_factor",
    "filament_vendor",
    "filament_volume_map",
    "first_x_layer_fan_speed",
    "first_x_layer_optional_fan_speed",
    "full_fan_speed_layer",
    "hole_coef_1",
    "hole_coef_2",
    "hole_coef_3",
    "hole_limit_max",
    "hole_limit_min",
    "hot_plate_temp",
    "hot_plate_temp_initial_layer",
    "impact_strength_z",
    "no_slow_down_for_cooling_on_outwalls",
    "nozzle_temperature_range_high",
    "nozzle_temperature_range_low",
    "optional_cooling_fan_speed",
    "optional_fan_full_speed_layer",
    "overhang_fan_speed",
    "overhang_fan_threshold",
    "overhang_threshold_participating_cooling",
    "pressure_advance",
    "reduce_fan_stop_start_freq",
    "required_nozzle_HRC",
    "slow_down_for_layer_cooling",
    "slow_down_layer_time",
    "supertack_plate_temp",
    "supertack_plate_temp_initial_layer",
    "temperature_vitrification",
    "textured_plate_temp",
    "textured_plate_temp_initial_layer",
)

# Three-variant-per-filament list keys (length 3*N in Metadata/project_settings.config).
FILAMENT_3X_KEYS: tuple[str, ...] = (
    "filament_adaptive_volumetric_speed",
    "filament_bridge_speed",
    "filament_cooling_before_tower",
    "filament_deretraction_speed",
    "filament_enable_overhang_speed",
    "filament_extruder_variant",
    "filament_flow_ratio",
    "filament_flush_temp",
    "filament_flush_temp_fast",
    "filament_flush_volumetric_speed",
    "filament_long_retractions_when_cut",
    "filament_max_volumetric_speed",
    "filament_overhang_1_4_speed",
    "filament_overhang_2_4_speed",
    "filament_overhang_3_4_speed",
    "filament_overhang_4_4_speed",
    "filament_overhang_totally_speed",
    "filament_pre_cooling_temperature",
    "filament_pre_cooling_temperature_nc",
    "filament_preheat_temperature_delta",
    "filament_ramming_travel_time",
    "filament_ramming_travel_time_nc",
    "filament_ramming_volumetric_speed",
    "filament_ramming_volumetric_speed_nc",
    "filament_retract_before_wipe",
    "filament_retract_length_nc",
    "filament_retract_restart_extra",
    "filament_retract_when_changing_layer",
    "filament_retraction_distances_when_cut",
    "filament_retraction_length",
    "filament_retraction_minimum_travel",
    "filament_retraction_speed",
    "filament_self_index",
    "filament_wipe",
    "filament_wipe_distance",
    "filament_z_hop",
    "filament_z_hop_types",
    "long_retractions_when_ec",
    "nozzle_temperature",
    "nozzle_temperature_initial_layer",
    "override_process_overhang_speed",
    "retraction_distances_when_ec",
    "slow_down_min_speed",
    "volumetric_speed_coefficients",
)


def parse_stl(path: Path) -> tuple[list[tuple[float, float, float]], list[tuple[int, int, int]], tuple[float, ...]]:
    """Read binary or ASCII STL into deduplicated vertices, triangles, and bounds."""
    raw = path.read_bytes()
    tri_iter: list[tuple[tuple[float, float, float], tuple[float, float, float], tuple[float, float, float]]] = []

    is_binary = False
    if len(raw) >= 84:
        count = struct.unpack_from("<I", raw, 80)[0]
        if len(raw) == 84 + count * 50:
            is_binary = True
            for i in range(count):
                floats = struct.unpack_from("<12f", raw, 84 + i * 50)
                tri_iter.append((floats[3:6], floats[6:9], floats[9:12]))

    if not is_binary:
        text = raw.decode("utf-8", errors="replace")
        verts_buf: list[tuple[float, float, float]] = []
        for line in text.splitlines():
            parts = line.strip().split()
            if len(parts) == 4 and parts[0].lower() == "vertex":
                verts_buf.append((float(parts[1]), float(parts[2]), float(parts[3])))
                if len(verts_buf) == 3:
                    tri_iter.append((verts_buf[0], verts_buf[1], verts_buf[2]))
                    verts_buf.clear()

    if not tri_iter:
        raise ValueError(f"STL contains no triangles: {path}")

    vert_map: dict[tuple[float, float, float], int] = {}
    vertices: list[tuple[float, float, float]] = []
    triangles: list[tuple[int, int, int]] = []
    min_x = min_y = min_z = float("inf")
    max_x = max_y = max_z = float("-inf")

    def add_vert(pt: tuple[float, float, float]) -> int:
        nonlocal min_x, max_x, min_y, max_y, min_z, max_z
        key = (round(pt[0], 5), round(pt[1], 5), round(pt[2], 5))
        idx = vert_map.get(key)
        if idx is None:
            idx = len(vertices)
            vert_map[key] = idx
            vertices.append(pt)
            x, y, z = pt
            if x < min_x:
                min_x = x
            if x > max_x:
                max_x = x
            if y < min_y:
                min_y = y
            if y > max_y:
                max_y = y
            if z < min_z:
                min_z = z
            if z > max_z:
                max_z = z
        return idx

    for p0, p1, p2 in tri_iter:
        i0, i1, i2 = add_vert(p0), add_vert(p1), add_vert(p2)
        if i0 != i1 and i1 != i2 and i2 != i0:
            triangles.append((i0, i1, i2))

    if not triangles:
        raise ValueError(f"STL contains only degenerate triangles: {path}")

    return vertices, triangles, (min_x, max_x, min_y, max_y, min_z, max_z)


def resolve_system_profile(profiles_dir: Path, sub: str, name: str) -> dict[str, Any]:
    """Resolve a Bambu Studio JSON profile via include/inherits if installed."""
    target = profiles_dir / sub / f"{name}.json"
    if not target.exists():
        return {}
    data = json.loads(target.read_text(encoding="utf-8"))
    resolved: dict[str, Any] = {}
    for inc in data.get("include", []):
        inc_path = profiles_dir / sub / f"{inc}.json"
        if inc_path.exists():
            resolved.update(json.loads(inc_path.read_text(encoding="utf-8")))
    if "inherits" in data:
        resolved.update(resolve_system_profile(profiles_dir, sub, data["inherits"]))
    resolved.update(data)
    return resolved


def fmt_num(val: float) -> str:
    """Format coordinate concisely for 3MF XML."""
    s = f"{val:.7f}".rstrip("0").rstrip(".")
    return "0" if s in ("", "-0") else s


def sanitize_bambu_name(name: str) -> str:
    """Strip characters Bambu Studio forbids in project, plate, and object names."""
    cleaned = name.replace(":", " -")
    cleaned = re.sub(r'[<>:/\\|?*"]+', " ", cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def det_uuid(tag: str) -> str:
    """Deterministic UUID string for 3MF object/part/build identifiers."""
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"https://bambulab.local/3mf/{tag}"))


def normalize_to_triple(val: Any) -> list[str]:
    """Normalize scalar or short list to a 3-element string list."""
    if isinstance(val, list):
        items = [str(v) for v in val]
        if not items:
            return ["0", "0", "0"]
        while len(items) < 3:
            items.append(items[-1])
        return items[:3]
    return [str(val), str(val), str(val)]


def build_project_settings(
    base_path: Path,
    config: dict[str, Any],
    single_part_cfg: dict[str, Any] | None,
) -> dict[str, Any]:
    """Assemble Bambu Studio Metadata/project_settings.config from base + overrides."""
    base = json.loads(base_path.read_text(encoding="utf-8"))
    settings = copy.deepcopy(base)
    profiles_dir = Path(
        os.environ.get("BAMBU_PROFILES_DIR", r"C:\Program Files\Bambu Studio\resources\profiles\BBL")
    )

    if config.get("printer"):
        settings["printer_settings_id"] = config["printer"]
    if config.get("bed_type"):
        settings["curr_bed_type"] = config["bed_type"]

    proc_name = config.get("process")
    if proc_name and proc_name != base.get("print_settings_id"):
        sys_proc = resolve_system_profile(profiles_dir, "process", proc_name)
        for k, v in sys_proc.items():
            if k in settings:
                settings[k] = v
        settings["print_settings_id"] = proc_name

    proc_override_keys: set[str] = set()

    def apply_process_kv(k: str, v: Any) -> None:
        proc_override_keys.add(k)
        existing = settings.get(k)
        if isinstance(existing, list) and not isinstance(v, list):
            settings[k] = [str(v)] * len(existing)
        else:
            settings[k] = v

    for k, v in config.get("process_overrides", {}).items():
        apply_process_kv(k, v)

    all_filaments = config.get("filaments") or [
        {"profile": base["filament_settings_id"][0], "colour": base["filament_colour"][0]}
    ]

    # Single-part mode keeps 1 filament matching that part's assigned extruder slot.
    if single_part_cfg is not None:
        slot_idx = max(0, int(single_part_cfg.get("extruder", 1)) - 1)
        slot_idx = min(slot_idx, len(all_filaments) - 1)
        filaments = [all_filaments[slot_idx]]
        for k, v in single_part_cfg.get("object_settings", {}).items():
            apply_process_kv(k, v)
    else:
        filaments = list(all_filaments)

    n_fil = len(filaments)
    base_fil_profile = base["filament_settings_id"][0]

    # Expand base filament keys to N slots first.
    for k in FILAMENT_1X_KEYS:
        val0 = settings[k][0] if isinstance(settings[k], list) and settings[k] else ""
        settings[k] = [val0] * n_fil
    for k in FILAMENT_3X_KEYS:
        if k == "filament_self_index":
            settings[k] = [str(i + 1) for i in range(n_fil) for _ in range(3)]
        else:
            triple = normalize_to_triple(settings[k])
            settings[k] = triple * n_fil

    filament_override_keys: list[set[str]] = [set() for _ in range(n_fil)]

    for i, fil in enumerate(filaments):
        prof = fil.get("profile", base_fil_profile)
        if prof != base_fil_profile:
            sys_fil = resolve_system_profile(profiles_dir, "filament", prof)
            for k, v in sys_fil.items():
                if k in FILAMENT_1X_KEYS:
                    settings[k][i] = str(v[0]) if isinstance(v, list) else str(v)
                elif k in FILAMENT_3X_KEYS and k != "filament_self_index":
                    settings[k][3 * i : 3 * i + 3] = normalize_to_triple(v)
            if "filament_id" in sys_fil:
                settings["filament_ids"][i] = str(sys_fil["filament_id"])
        settings["filament_settings_id"][i] = prof

        colour = fil.get("colour")
        if colour:
            settings["filament_colour"][i] = colour
            settings["filament_multi_colour"][i] = colour

        for k, v in fil.get("overrides", {}).items():
            filament_override_keys[i].add(k)
            if k in FILAMENT_1X_KEYS:
                settings[k][i] = str(v[0]) if isinstance(v, list) else str(v)
            elif k in FILAMENT_3X_KEYS:
                settings[k][3 * i : 3 * i + 3] = normalize_to_triple(v)
            else:
                settings[k] = v

    settings["flush_volumes_matrix"] = [
        "0" if r == c else "140" for r in range(n_fil) for c in range(n_fil)
    ]
    settings["flush_volumes_vector"] = ["140"] * (2 * n_fil)
    settings["different_settings_to_system"] = [
        ";".join(sorted(proc_override_keys)),
        "",
    ] + [";".join(sorted(ks)) for ks in filament_override_keys]

    return settings


def build_object_model_xml(
    mesh_id: int,
    vertices: list[tuple[float, float, float]],
    triangles: list[tuple[int, int, int]],
    center: tuple[float, float, float],
    tag: str,
) -> str:
    """Serialize 3D/Objects/object_<k>.model centered around (0, 0, 0)."""
    cx, cy, cz = center
    v_lines = [
        f'     <vertex x="{fmt_num(x - cx)}" y="{fmt_num(y - cy)}" z="{fmt_num(z - cz)}"/>'
        for x, y, z in vertices
    ]
    t_lines = [
        f'     <triangle v1="{a}" v2="{b}" v3="{c}"/>'
        for a, b, c in triangles
    ]
    return "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">',
        ' <metadata name="BambuStudio:3mfVersion">1</metadata>',
        " <resources>",
        f'  <object id="{mesh_id}" p:UUID="{det_uuid(tag + ":mesh")}" type="model">',
        "   <mesh>",
        "    <vertices>",
        *v_lines,
        "    </vertices>",
        "    <triangles>",
        *t_lines,
        "    </triangles>",
        "   </mesh>",
        "  </object>",
        " </resources>",
        "</model>",
        "",
    ])


def build_3dmodel_xml(title: str, objs_meta: list[dict[str, Any]], plate_count: int) -> str:
    """Serialize root 3D/3dmodel.model referencing every object and its plate grid transform."""
    today = datetime.date.today().isoformat()
    plate_cols = plate_grid_cols(plate_count)
    res_lines: list[str] = []
    build_lines: list[str] = []
    for o in objs_meta:
        bx, by, bz = o["bed_center"]
        res_lines.extend([
            f'  <object id="{o["obj_id"]}" p:UUID="{det_uuid(o["tag"] + ":obj")}" type="model">',
            "   <components>",
            f'    <component p:path="/3D/Objects/object_{o["obj_idx"]}.model" objectid="{o["mesh_id"]}" p:UUID="{det_uuid(o["tag"] + ":comp")}" transform="1 0 0 0 1 0 0 0 1 {fmt_num(bx)} {fmt_num(by)} {fmt_num(bz)}"/>',
            "   </components>",
            "  </object>",
        ])
        col = (o["plate_idx"] - 1) % plate_cols
        row = (o["plate_idx"] - 1) // plate_cols
        plate_x = col * PLATE_STRIDE
        plate_y = -row * PLATE_STRIDE
        build_lines.append(
            f'  <item objectid="{o["obj_id"]}" p:UUID="{det_uuid(o["tag"] + ":item")}" transform="1 0 0 0 1 0 0 0 1 {fmt_num(plate_x)} {fmt_num(plate_y)} 0" printable="1"/>'
        )

    return "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">',
        f' <metadata name="Application">{BAMBU_APP_VERSION}</metadata>',
        ' <metadata name="BambuStudio:3mfVersion">1</metadata>',
        ' <metadata name="Copyright"></metadata>',
        f' <metadata name="CreationDate">{today}</metadata>',
        ' <metadata name="Description"></metadata>',
        ' <metadata name="Designer"></metadata>',
        ' <metadata name="DesignerCover"></metadata>',
        ' <metadata name="DesignerUserId"></metadata>',
        ' <metadata name="License"></metadata>',
        f' <metadata name="ModificationDate">{today}</metadata>',
        ' <metadata name="Origin"></metadata>',
        ' <metadata name="ProfileCover"></metadata>',
        ' <metadata name="ProfileDescription"></metadata>',
        ' <metadata name="ProfileTitle"></metadata>',
        f' <metadata name="Title">{escape(sanitize_bambu_name(title))}</metadata>',
        " <resources>",
        *res_lines,
        " </resources>",
        f' <build p:UUID="{det_uuid(title + ":build")}">',
        *build_lines,
        " </build>",
        "</model>",
        "",
    ])


def build_model_settings_xml(
    objs_meta: list[dict[str, Any]],
    plates_meta: list[dict[str, Any]],
) -> str:
    """Serialize Metadata/model_settings.config with per-object overrides and multi-object plates."""
    obj_blocks: list[str] = []
    plate_blocks: list[str] = []

    for o in objs_meta:
        bx, by, bz = (fmt_num(c) for c in o["bed_center"])
        matrix = f"1 0 0 {bx} 0 1 0 {by} 0 0 1 {bz} 0 0 0 1"
        obj_name = sanitize_bambu_name(o["stl_name"])
        extra_meta = "".join(
            f'    <metadata key={quoteattr(str(k))} value={quoteattr(str(v))}/>\n'
            for k, v in o["object_settings"].items()
        )
        obj_blocks.append(
            f'  <object id="{o["obj_id"]}">\n'
            f'    <metadata key="name" value={quoteattr(obj_name)}/>\n'
            f'    <metadata key="extruder" value="{o["extruder"]}"/>\n'
            f"{extra_meta}"
            f'    <metadata face_count="{o["face_count"]}"/>\n'
            f'    <part id="{o["mesh_id"]}" subtype="normal_part" uuid="{det_uuid(o["tag"] + ":part")}">\n'
            f'      <metadata key="name" value={quoteattr(obj_name)}/>\n'
            f'      <metadata key="matrix" value="{matrix}"/>\n'
            f'      <metadata key="source_file" value={quoteattr(o["stl_name"])}/>\n'
            '      <metadata key="source_object_id" value="0"/>\n'
            '      <metadata key="source_volume_id" value="0"/>\n'
            f'      <metadata key="source_offset_x" value="{bx}"/>\n'
            f'      <metadata key="source_offset_y" value="{by}"/>\n'
            f'      <metadata key="source_offset_z" value="{bz}"/>\n'
            f'      <mesh_stat face_count="{o["face_count"]}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>\n'
            "    </part>\n"
            "  </object>"
        )

    for pl in plates_meta:
        pl_name = sanitize_bambu_name(pl["plate_name"])
        inst_blocks = "".join(
            "    <model_instance>\n"
            f'      <metadata key="object_id" value="{o["obj_id"]}"/>\n'
            '      <metadata key="instance_id" value="0"/>\n'
            f'      <metadata key="identify_id" value="{100 + o["obj_idx"]}"/>\n'
            "    </model_instance>\n"
            for o in pl["objects"]
        )
        plate_blocks.append(
            "  <plate>\n"
            f'    <metadata key="plater_id" value="{pl["plate_idx"]}"/>\n'
            f'    <metadata key="plater_name" value={quoteattr(pl_name)}/>\n'
            '    <metadata key="locked" value="false"/>\n'
            '    <metadata key="filament_map_mode" value="Auto For Flush"/>\n'
            f"{inst_blocks}"
            "  </plate>"
        )

    return "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        "<config>",
        *obj_blocks,
        *plate_blocks,
        "  <assemble>",
        "  </assemble>",
        "</config>",
        "",
    ])


def write_3mf(
    out_path: Path,
    title: str,
    plate_groups: list[dict[str, Any]],
    project_settings: dict[str, Any],
) -> None:
    """Package parsed STLs and Bambu Studio metadata into a multi-plate/multi-object .3mf archive."""
    objs_meta: list[dict[str, Any]] = []
    plates_meta: list[dict[str, Any]] = []
    object_xmls: dict[str, str] = {}
    rels_lines: list[str] = []
    cut_lines: list[str] = []

    obj_idx = 0
    for plate_idx, group in enumerate(plate_groups, start=1):
        plate_objs: list[dict[str, Any]] = []
        for spec in group["items"]:
            obj_idx += 1
            stl_path: Path = spec["stl"]
            vertices, triangles, bounds = parse_stl(stl_path)
            min_x, max_x, min_y, max_y, min_z, max_z = bounds
            stl_cx = (min_x + max_x) / 2.0
            stl_cy = (min_y + max_y) / 2.0
            stl_cz = (min_z + max_z) / 2.0

            bed_cz = (max_z - min_z) / 2.0
            if spec.get("bed_xy") is not None:
                bed_cx, bed_cy = float(spec["bed_xy"][0]), float(spec["bed_xy"][1])
            elif spec.get("preserve_bed_xy", False):
                bed_cx, bed_cy = stl_cx, stl_cy
            else:
                bed_cx, bed_cy = BED_CENTER, BED_CENTER

            mesh_id = 2 * obj_idx - 1
            obj_id = 2 * obj_idx
            tag = f"{title}:{plate_idx}:{obj_idx}:{stl_path.name}"
            obj_rel_path = f"3D/Objects/object_{obj_idx}.model"
            object_xmls[obj_rel_path] = build_object_model_xml(
                mesh_id, vertices, triangles, (stl_cx, stl_cy, stl_cz), tag
            )
            rels_lines.append(
                f' <Relationship Target="/{obj_rel_path}" Id="rel-{obj_idx}" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>'
            )
            cut_lines.append(
                f' <object id="{mesh_id}">\n  <cut_id id="0" check_sum="1" connectors_cnt="0"/>\n </object>'
            )
            meta = {
                "obj_idx": obj_idx,
                "plate_idx": plate_idx,
                "mesh_id": mesh_id,
                "obj_id": obj_id,
                "tag": tag,
                "stl_name": stl_path.name,
                "face_count": len(triangles),
                "bed_center": (bed_cx, bed_cy, bed_cz),
                "extruder": spec.get("extruder", 1),
                "object_settings": spec.get("object_settings", {}),
            }
            objs_meta.append(meta)
            plate_objs.append(meta)

        plates_meta.append({
            "plate_idx": plate_idx,
            "plate_name": group.get("name", ""),
            "objects": plate_objs,
        })

    content_types = "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
        ' <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
        ' <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>',
        ' <Default Extension="png" ContentType="image/png"/>',
        ' <Default Extension="gcode" ContentType="text/x.gcode"/>',
        "</Types>",
        "",
    ])
    root_rels = "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
        ' <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>',
        "</Relationships>",
        "",
    ])
    model_rels = "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
        *rels_lines,
        "</Relationships>",
        "",
    ])
    cut_info = "\n".join([
        '<?xml version="1.0" encoding="utf-8"?>',
        "<objects>",
        *cut_lines,
        "</objects>",
        "",
    ])
    slice_info = "\n".join([
        '<?xml version="1.0" encoding="UTF-8"?>',
        "<config>",
        "  <header>",
        '    <header_item key="X-BBL-Client-Type" value="slicer"/>',
        f'    <header_item key="X-BBL-Client-Version" value="{BAMBU_CLIENT_VERSION}"/>',
        "  </header>",
        "</config>",
        "",
    ])
    filament_seq = json.dumps(
        {
            f"plate_{i}": {"nozzle_sequence": [], "optimal_assignment": [], "sequence": []}
            for i in range(1, len(plates_meta) + 1)
        },
        separators=(",", ":"),
    )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", content_types)
        zf.writestr("_rels/.rels", root_rels)
        zf.writestr("3D/_rels/3dmodel.model.rels", model_rels)
        for path_in_zip, xml_str in object_xmls.items():
            zf.writestr(path_in_zip, xml_str)
        zf.writestr("3D/3dmodel.model", build_3dmodel_xml(title, objs_meta, len(plates_meta)))
        zf.writestr("Metadata/model_settings.config", build_model_settings_xml(objs_meta, plates_meta))
        zf.writestr(
            "Metadata/project_settings.config",
            json.dumps(project_settings, indent=4, ensure_ascii=False) + "\n",
        )
        zf.writestr("Metadata/cut_information.xml", cut_info)
        zf.writestr("Metadata/slice_info.config", slice_info)
        zf.writestr("Metadata/filament_sequence.json", filament_seq)


def resolve_plate_groups(
    config: dict[str, Any],
    stl_dir: Path,
) -> list[dict[str, Any]]:
    """Expand project_plates entries (string part names or multi-item dicts) into plate specs."""
    stem = config["model_stem"]
    parts_cfg = config.get("parts", {})
    raw_plates = config.get("project_plates") or list(parts_cfg.keys())
    groups: list[dict[str, Any]] = []

    for entry in raw_plates:
        if isinstance(entry, str):
            part_cfg = parts_cfg.get(entry, {})
            plate_name = part_cfg.get("plate_name", entry)
            raw_items = [{"part": entry}]
        elif isinstance(entry, dict):
            plate_name = entry.get("name", "")
            raw_items = entry.get("items", [])
        else:
            raise ValueError(f"Unsupported project_plates entry: {entry!r}")

        items: list[dict[str, Any]] = []
        for item in raw_items:
            part_name = item["part"]
            part_cfg = parts_cfg.get(part_name, {})
            stl_name = item.get("stl") or part_cfg.get("stl") or f"{stem}-{part_name}.stl"
            stl_path = stl_dir / stl_name
            if not stl_path.exists():
                raise FileNotFoundError(f"Missing rendered STL for part '{part_name}': {stl_path}")
            merged_obj_settings = dict(part_cfg.get("object_settings", {}))
            merged_obj_settings.update(item.get("object_settings", {}))
            items.append({
                "stl": stl_path,
                "bed_xy": item.get("bed_xy", part_cfg.get("bed_xy")),
                "preserve_bed_xy": bool(item.get("preserve_bed_xy", part_cfg.get("preserve_bed_xy", False))),
                "extruder": int(item.get("extruder", part_cfg.get("extruder", 1))),
                "object_settings": merged_obj_settings,
            })

        groups.append({"name": plate_name, "items": items})
    return groups


def main() -> int:
    parser = argparse.ArgumentParser(description="Package STL(s) into a Bambu Studio 3MF with embedded settings.")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--stl", type=Path, help="Single input STL path.")
    group.add_argument("--project", type=Path, help="Project bambu.json path for multi-plate 3MF.")
    parser.add_argument("--out", type=Path, required=True, help="Output .3mf path.")
    parser.add_argument("--config", type=Path, help="Optional bambu.json path for single-STL mode.")
    parser.add_argument("--part", type=str, help="Part name in bambu.json (single-STL mode).")
    parser.add_argument("--out-dir", type=Path, help="Directory holding rendered STLs (project mode).")
    args = parser.parse_args()

    base_path = Path(__file__).with_name("p2s_project_base.json")
    if not base_path.exists():
        raise FileNotFoundError(f"Missing base schema: {base_path}")

    if args.stl is not None:
        config = json.loads(args.config.read_text(encoding="utf-8")) if args.config else {}
        part_name = args.part or args.stl.stem
        part_cfg = config.get("parts", {}).get(part_name, {})
        settings = build_project_settings(base_path, config, part_cfg)
        title = config.get("title", args.stl.stem)
        spec = {
            "stl": args.stl,
            "bed_xy": part_cfg.get("bed_xy"),
            "preserve_bed_xy": bool(part_cfg.get("preserve_bed_xy", False)),
            "extruder": 1,  # single-part file assigns its selected filament to slot 1
            "object_settings": part_cfg.get("object_settings", {}),
        }
        plate = {"name": part_cfg.get("plate_name", part_name), "items": [spec]}
        write_3mf(args.out, f"{title} - {part_name}", [plate], settings)
        return 0

    cfg_path: Path = args.project
    config = json.loads(cfg_path.read_text(encoding="utf-8"))
    stl_dir = args.out_dir or (cfg_path.parent / "out")
    plate_groups = resolve_plate_groups(config, stl_dir)
    settings = build_project_settings(base_path, config, single_part_cfg=None)
    write_3mf(args.out, config.get("title", cfg_path.parent.name), plate_groups, settings)
    return 0


if __name__ == "__main__":
    sys.exit(main())
