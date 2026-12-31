#!/usr/bin/env python3
"""Merge modified Plate 14 (claw_215) and Plate 15 (socket_620) into the
original 15-plate Portal Gun Bambu Studio .3mf project without touching
Plates 1-13 or any shared meshes (object_17.model, object_9.model).
"""
from __future__ import annotations

import argparse
import json
import struct
import uuid
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

M_NS = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02"
P_NS = "http://schemas.microsoft.com/3dmanufacturing/production/2015/06"
BBL_NS = "http://schemas.bambulab.com/package/2021"
RELS_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
REL_TYPE_3DMODEL = "http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"

STALE_THUMBNAILS = {
    "Metadata/plate_14.png",
    "Metadata/plate_14_small.png",
    "Metadata/plate_no_light_14.png",
    "Metadata/top_14.png",
    "Metadata/pick_14.png",
    "Metadata/plate_15.png",
    "Metadata/plate_15_small.png",
    "Metadata/plate_no_light_15.png",
    "Metadata/top_15.png",
    "Metadata/pick_15.png",
}

THUMBNAIL_META_KEYS = {
    "thumbnail_file",
    "thumbnail_no_light_file",
    "top_file",
    "pick_file",
}


def parse_stl_centered(
    path: Path,
) -> tuple[list[tuple[float, float, float]], list[tuple[int, int, int]], tuple[float, float, float]]:
    """Read binary STL, deduplicate vertices, center around [0, 0, 0], return size_xyz."""
    raw = path.read_bytes()
    if len(raw) < 84:
        raise ValueError(f"STL too short: {path}")
    cnt = struct.unpack_from("<I", raw, 80)[0]
    if len(raw) != 84 + cnt * 50:
        raise ValueError(f"Not a valid binary STL (size mismatch): {path}")

    vmap: dict[tuple[float, float, float], int] = {}
    verts: list[tuple[float, float, float]] = []
    tris: list[tuple[int, int, int]] = []
    min_x = min_y = min_z = float("inf")
    max_x = max_y = max_z = float("-inf")

    def add_v(pt: tuple[float, float, float]) -> int:
        nonlocal min_x, max_x, min_y, max_y, min_z, max_z
        k = (round(pt[0], 5), round(pt[1], 5), round(pt[2], 5))
        idx = vmap.get(k)
        if idx is None:
            idx = len(verts)
            vmap[k] = idx
            verts.append(pt)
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

    for i in range(cnt):
        floats = struct.unpack_from("<12f", raw, 84 + i * 50)
        i0, i1, i2 = add_v(floats[3:6]), add_v(floats[6:9]), add_v(floats[9:12])
        if i0 != i1 and i1 != i2 and i2 != i0:
            tris.append((i0, i1, i2))

    if not tris:
        raise ValueError(f"STL contains no non-degenerate triangles: {path}")

    cx = 0.5 * (min_x + max_x)
    cy = 0.5 * (min_y + max_y)
    cz = 0.5 * (min_z + max_z)
    cverts = [(x - cx, y - cy, z - cz) for (x, y, z) in verts]
    size_xyz = (max_x - min_x, max_y - min_y, max_z - min_z)
    return cverts, tris, size_xyz


def build_object_model_xml(
    part_id: str,
    obj_uuid: str,
    verts: list[tuple[float, float, float]],
    tris: list[tuple[int, int, int]],
) -> bytes:
    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        (
            f'<model unit="millimeter" xml:lang="en-US" xmlns="{M_NS}" '
            f'xmlns:BambuStudio="{BBL_NS}" xmlns:p="{P_NS}" requiredextensions="p">'
        ),
        ' <metadata name="BambuStudio:3mfVersion">1</metadata>',
        " <resources>",
        f'  <object id="{part_id}" p:UUID="{obj_uuid}" type="model">',
        "   <mesh>",
        "    <vertices>",
    ]
    for x, y, z in verts:
        lines.append(f'     <vertex x="{x:.6g}" y="{y:.6g}" z="{z:.6g}"/>')
    lines.append("    </vertices>")
    lines.append("    <triangles>")
    for a, b, c in tris:
        lines.append(f'     <triangle v1="{a}" v2="{b}" v3="{c}"/>')
    lines.extend(
        [
            "    </triangles>",
            "   </mesh>",
            "  </object>",
            " </resources>",
            " <build/>",
            "</model>",
        ]
    )
    return "\n".join(lines).encode("utf-8")


def update_rels(data: bytes, entries: list[tuple[str, str]]) -> bytes:
    ET.register_namespace("", RELS_NS)
    root = ET.fromstring(data)
    existing_targets = {el.attrib.get("Target") for el in root}
    existing_ids = {el.attrib.get("Id") for el in root}
    for rel_id, target in entries:
        if target in existing_targets:
            continue
        if rel_id in existing_ids:
            raise ValueError(f"Conflicting Relationship Id={rel_id} for target={target}")
        ET.SubElement(root, f"{{{RELS_NS}}}Relationship", {"Target": target, "Id": rel_id, "Type": REL_TYPE_3DMODEL})
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def merge_3mf(base_path: Path, config_path: Path, claw_stl: Path, socket_stl: Path, out_path: Path) -> None:
    cfg = json.loads(config_path.read_text(encoding="utf-8"))
    p14 = cfg["overrides"]["plate_14"]
    p15 = cfg["overrides"]["plate_15"]

    cv_claw, tr_claw, sz_claw = parse_stl_centered(claw_stl)
    cv_sock, tr_sock, sz_sock = parse_stl_centered(socket_stl)
    print(f"Loaded claw STL:   verts={len(cv_claw)} tris={len(tr_claw)} size={tuple(round(v, 3) for v in sz_claw)}")
    print(f"Loaded socket STL: verts={len(cv_sock)} tris={len(tr_sock)} size={tuple(round(v, 3) for v in sz_sock)}")

    # Map object_id -> (plate_cfg, face_count, (x, y, z))
    obj_specs: dict[str, tuple[dict, int, tuple[float, float, float]]] = {}
    for pcfg, tris, sz in [(p14, tr_claw, sz_claw), (p15, tr_sock, sz_sock)]:
        oids = pcfg["object_ids"]
        positions = pcfg["positions_xy"]
        if len(oids) != len(positions):
            raise ValueError(f"object_ids / positions_xy length mismatch on plate {pcfg['plater_id']}")
        z_center = sz[2] / 2.0
        for oid, (x, y) in zip(oids, positions):
            obj_specs[oid] = (pcfg, len(tris), (x, y, z_center))

    plate_name_by_id = {
        p14["plater_id"]: p14["plater_name"],
        p15["plater_id"]: p15["plater_name"],
    }
    new_model_paths = {
        p14["model_path"].lstrip("/"),
        p15["model_path"].lstrip("/"),
    }
    rel_entries = [
        (p14["rel_id"], p14["model_path"]),
        (p15["rel_id"], p15["model_path"]),
    ]

    ET.register_namespace("", M_NS)
    ET.register_namespace("p", P_NS)
    ET.register_namespace("BambuStudio", BBL_NS)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = out_path.with_suffix(".3mf.tmp")
    with zipfile.ZipFile(base_path, "r") as zin, zipfile.ZipFile(tmp_path, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            name = item.filename
            if name in STALE_THUMBNAILS or name in new_model_paths:
                continue
            data = zin.read(name)

            if name == "3D/_rels/3dmodel.model.rels":
                data = update_rels(data, rel_entries)

            elif name == "3D/3dmodel.model":
                root = ET.fromstring(data)
                for obj in root.findall(f".//{{{M_NS}}}resources/{{{M_NS}}}object"):
                    oid = obj.attrib.get("id")
                    if oid in obj_specs:
                        pcfg, _, _ = obj_specs[oid]
                        comp = obj.find(f".//{{{M_NS}}}component")
                        if comp is None:
                            raise ValueError(f"Expected component element on object id={oid}")
                        comp.attrib[f"{{{P_NS}}}path"] = pcfg["model_path"]
                        comp.attrib["objectid"] = pcfg["part_id"]
                        comp.attrib["transform"] = "1 0 0 0 1 0 0 0 1 0 0 0"
                for it in root.findall(f".//{{{M_NS}}}build/{{{M_NS}}}item"):
                    oid = it.attrib.get("objectid")
                    if oid in obj_specs:
                        _, _, (x, y, z) = obj_specs[oid]
                        it.attrib["transform"] = f"1 0 0 0 1 0 0 0 1 {x:.6g} {y:.6g} {z:.6g}"
                data = ET.tostring(root, encoding="utf-8", xml_declaration=True)

            elif name == "Metadata/model_settings.config":
                ms = ET.fromstring(data)
                seen_oids: set[str] = set()
                for obj in ms.findall("object"):
                    oid = obj.attrib.get("id")
                    if oid in obj_specs:
                        seen_oids.add(oid)
                        pcfg, face_cnt, _ = obj_specs[oid]
                        obj.clear()
                        obj.attrib["id"] = oid
                        ET.SubElement(obj, "metadata", {"key": "name", "value": pcfg["name"]})
                        for k, v in pcfg["object_settings"].items():
                            ET.SubElement(obj, "metadata", {"key": k, "value": str(v)})
                        ET.SubElement(obj, "metadata", {"face_count": str(face_cnt)})
                        pt = ET.SubElement(
                            obj,
                            "part",
                            {"id": pcfg["part_id"], "subtype": "normal_part", "uuid": str(uuid.uuid4())},
                        )
                        ET.SubElement(pt, "metadata", {"key": "name", "value": pcfg["name"]})
                        ET.SubElement(pt, "metadata", {"key": "matrix", "value": "1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"})
                        ET.SubElement(pt, "metadata", {"key": "source_file", "value": pcfg["name"]})
                        ET.SubElement(pt, "metadata", {"key": "source_object_id", "value": "0"})
                        ET.SubElement(pt, "metadata", {"key": "source_volume_id", "value": "0"})
                        ET.SubElement(
                            pt,
                            "mesh_stat",
                            {
                                "face_count": str(face_cnt),
                                "edges_fixed": "0",
                                "degenerate_facets": "0",
                                "facets_removed": "0",
                                "facets_reversed": "0",
                                "backwards_edges": "0",
                            },
                        )
                missing = set(obj_specs) - seen_oids
                if missing:
                    raise ValueError(f"Object IDs missing in model_settings.config: {sorted(missing)}")

                for pl in ms.findall("plate"):
                    pid = next(
                        (m.attrib.get("value") for m in pl.findall("metadata") if m.attrib.get("key") == "plater_id"),
                        None,
                    )
                    if pid in plate_name_by_id:
                        has_name = False
                        for m in list(pl.findall("metadata")):
                            k = m.attrib.get("key")
                            if k == "plater_name":
                                m.attrib["value"] = plate_name_by_id[pid]
                                has_name = True
                            elif k in THUMBNAIL_META_KEYS:
                                pl.remove(m)
                        if not has_name:
                            ET.SubElement(pl, "metadata", {"key": "plater_name", "value": plate_name_by_id[pid]})
                data = ET.tostring(ms, encoding="utf-8", xml_declaration=True)

            zout.writestr(name, data)

        zout.writestr(
            p14["model_path"].lstrip("/"),
            build_object_model_xml(p14["part_id"], str(uuid.uuid4()), cv_claw, tr_claw),
        )
        zout.writestr(
            p15["model_path"].lstrip("/"),
            build_object_model_xml(p15["part_id"], str(uuid.uuid4()), cv_sock, tr_sock),
        )

    # Verify archive integrity before replacing output
    with zipfile.ZipFile(tmp_path, "r") as zchk:
        bad = zchk.testzip()
        if bad is not None:
            raise RuntimeError(f"Corrupted ZIP member: {bad}")

    tmp_path.replace(out_path)
    print(f"Wrote {out_path} ({out_path.stat().st_size} bytes)")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, type=Path, help="Original 15-plate .3mf backup")
    parser.add_argument("--config", required=True, type=Path, help="PortalGun/bambu.json")
    parser.add_argument("--claw-stl", required=True, type=Path, help="Rendered claw_215 STL")
    parser.add_argument("--socket-stl", required=True, type=Path, help="Rendered socket_620 STL")
    parser.add_argument("--out", required=True, type=Path, help="Output unified 15-plate .3mf")
    args = parser.parse_args()
    merge_3mf(args.base, args.config, args.claw_stl, args.socket_stl, args.out)


if __name__ == "__main__":
    main()
