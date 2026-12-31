"""Render the Sweet Home 3D apartment export with Blender Cycles.

    FloorPlan/Blender/blender.exe --background --python FloorPlan/tools/render_blender.py -- [options]

Options (passed after `--`):
    --obj <path>      OBJ file exported by ExportObj.java (default: FloorPlan/build/obj/scene.obj)
    --sh3d <path>     Render-copy .sh3d for camera and light coords (default: FloorPlan/build/MySweetHome-render.sh3d)
    --out <dir>       Output directory (default: FloorPlan/renders_blender)
    --shots <list>    Comma-separated shots (default: base,base_day,kitchen_led,kitchen_ceiling,hallway,bathroom,living_tv,p2s_chamber)
    --samples <n>     Cycles samples per shot (default: 48)
    --res <WxH>       Render resolution (default: 2400x1800; matches Render.java / build_overlays.py)
    --check-only      Verify camera alignment and scene stats without rendering
"""
import argparse
import math
import os
import re
import sys
import time
import zipfile
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[1]
WALL_HEIGHT = 120.0
KITCHEN_ROOM_PREFIX = "room_1_"


def parse_args():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--obj", default=str(ROOT / "build" / "obj" / "scene.obj"))
    p.add_argument("--sh3d", default=str(ROOT / "build" / "MySweetHome-render.sh3d"))
    p.add_argument("--out", default=str(ROOT / "renders_blender"))
    p.add_argument("--shots", default="base,base_day,kitchen_led,kitchen_ceiling,hallway,bathroom,living_tv,p2s_chamber")
    p.add_argument("--samples", type=int, default=48)
    p.add_argument("--res", default="2400x1800")
    p.add_argument("--shadow-catcher", action="store_true",
                   help="Include a ground shadow catcher (may clip at tight crop edges)")
    p.add_argument("--check-only", action="store_true")
    return p.parse_args(argv)


def hex_to_rgb(s):
    s = s.lstrip("#")
    if len(s) == 8:
        s = s[2:]
    return tuple(int(s[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def srgb_to_linear(rgb):
    def conv(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(conv(c) for c in rgb)


def sh3d_to_blender(x, y, z):
    """Map SH3D plan coords (cm: x east, y south/down, z up) to Blender world coords
    matching OBJ import with forward_axis='NEGATIVE_Z', up_axis='Y' (1 unit = 1 cm)."""
    return Vector((x, -y, z))


def load_sh3d_meta(sh3d_path):
    xml = zipfile.ZipFile(sh3d_path).read("Home.xml").decode("utf-8")
    cam_tag = re.search(r"<camera attribute='topCamera'[^>]*>", xml).group(0)
    get = lambda k: float(re.search(rf" {k}='([^']*)'", cam_tag).group(1))
    cam = dict(
        x=get("x"), y=get("y"), z=get("z"),
        yaw=get("yaw"), pitch=get("pitch"), fov=get("fieldOfView"),
    )
    lights = {}
    for m in re.finditer(r"<light ([^>]+)>(.*?)</light>", xml, re.S):
        a = dict(re.findall(r"(\w+)='([^']*)'", m.group(1)))
        name = a.get("name", "")
        lx, ly, lz = float(a["x"]), float(a["y"]), float(a.get("elevation", 0))
        lw, ld, lh = float(a["width"]), float(a["depth"]), float(a["height"])
        ang = float(a.get("angle", 0))
        ca, sa = math.cos(ang), math.sin(ang)
        sources = []
        for s_str in re.findall(r"<lightSource ([^>]+)/>", m.group(2)):
            sa_d = dict(re.findall(r"(\w+)='([^']*)'", s_str))
            sx = (float(sa_d["x"]) - 0.5) * lw
            sy = (float(sa_d["y"]) - 0.5) * ld
            sz = float(sa_d["z"]) * lh
            wx = lx + sx * ca - sy * sa
            wy = ly + sx * sa + sy * ca
            wz = lz + sz
            sources.append((wx, wy, wz, hex_to_rgb(sa_d["color"])))
        lights[name] = sources
    return cam, lights


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_camera(cam_meta, width, height):
    """Exact pinhole camera matching FloorPlan/tools/sh3d_camera.py."""
    cam_data = bpy.data.cameras.new("SH3DCam")
    cam_data.type = "PERSP"
    cam_data.sensor_fit = "HORIZONTAL"
    cam_data.angle = cam_meta["fov"]
    cam_data.clip_start = 1.0
    cam_data.clip_end = 10000.0

    cam_obj = bpy.data.objects.new("SH3DCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)

    pos = sh3d_to_blender(cam_meta["x"], cam_meta["y"], cam_meta["z"])
    yaw, p = cam_meta["yaw"], cam_meta["pitch"]
    forward = Vector((-math.sin(yaw) * math.cos(p), -math.cos(yaw) * math.cos(p), -math.sin(p))).normalized()
    right = Vector((forward.y, -forward.x, 0.0)).normalized()
    up = right.cross(forward).normalized()

    # Blender camera looks along local -Z with local +Y up and +X right.
    rot = Matrix((
        (right.x, up.x, -forward.x, 0.0),
        (right.y, up.y, -forward.y, 0.0),
        (right.z, up.z, -forward.z, 0.0),
        (0.0, 0.0, 0.0, 1.0),
    ))
    cam_obj.matrix_world = Matrix.Translation(pos) @ rot
    bpy.context.scene.camera = cam_obj
    return cam_obj


def make_wall_cap_material():
    mat = bpy.data.materials.get("ArchWallCap")
    if mat:
        return mat
    mat = bpy.data.materials.new("ArchWallCap")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*srgb_to_linear((0x1C / 255, 0x1F / 255, 0x26 / 255)), 1.0)
    bsdf.inputs["Roughness"].default_value = 0.86
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.25
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def rgba_mix(nt, blend_type, factor, a, b):
    """Blender 4.2 ShaderNodeMix with RGBA sockets (indices 6, 7 -> output 2)."""
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = blend_type
    mix.inputs[0].default_value = factor
    if hasattr(a, "node"):
        nt.links.new(a, mix.inputs[6])
    else:
        mix.inputs[6].default_value = a
    if hasattr(b, "node"):
        nt.links.new(b, mix.inputs[7])
    else:
        mix.inputs[7].default_value = b
    return mix.outputs[2]


def make_kitchen_oak_laminate_material():
    """Procedural warm natural oak laminate matching the approved preview style.
    Applied ONLY to the kitchen floor; living room and bedroom floors remain untouched."""
    mat = bpy.data.materials.get("KitchenOakLaminate")
    if mat:
        return mat
    mat = bpy.data.materials.new("KitchenOakLaminate")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    # Use world-space Position so planks lie flat in world XY regardless of OBJ axis rotation.
    geom = nt.nodes.new("ShaderNodeNewGeometry")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (0.012, 0.012, 0.012)

    # Plank layout via Brick texture (long warm natural oak laminate boards)
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.37
    brick.offset_frequency = 2
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = 0.010
    brick.inputs["Mortar Smooth"].default_value = 0.18
    brick.inputs["Bias"].default_value = 0.0
    brick.inputs["Brick Width"].default_value = 2.2
    brick.inputs["Row Height"].default_value = 0.30
    brick.inputs["Color1"].default_value = (*srgb_to_linear((0.80, 0.63, 0.44)), 1.0)
    brick.inputs["Color2"].default_value = (*srgb_to_linear((0.65, 0.48, 0.31)), 1.0)
    brick.inputs["Mortar"].default_value = (*srgb_to_linear((0.36, 0.25, 0.16)), 1.0)

    # Fine elongated wood grain noise
    grain_map = nt.nodes.new("ShaderNodeMapping")
    grain_map.inputs["Scale"].default_value = (0.025, 0.36, 0.1)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5.5
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.62
    noise.inputs["Distortion"].default_value = 0.85

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.22
    ramp.color_ramp.elements[0].color = (0.82, 0.78, 0.74, 1.0)
    ramp.color_ramp.elements[1].position = 0.78
    ramp.color_ramp.elements[1].color = (1.06, 1.02, 0.96, 1.0)

    # Soft corner AO so cabinet toe-kicks and fridge anchor naturally
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 8
    ao.inputs["Distance"].default_value = 22.0

    # Subtle satin laminate roughness variation
    r_map = nt.nodes.new("ShaderNodeMapRange")
    r_map.inputs["From Min"].default_value = 0.2
    r_map.inputs["From Max"].default_value = 0.8
    r_map.inputs["To Min"].default_value = 0.28
    r_map.inputs["To Max"].default_value = 0.44

    # Delicate plank seam bump
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.08
    bump.inputs["Distance"].default_value = 0.3

    nt.links.new(geom.outputs["Position"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], brick.inputs["Vector"])
    nt.links.new(geom.outputs["Position"], grain_map.inputs["Vector"])
    nt.links.new(grain_map.outputs["Vector"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])

    grained = rgba_mix(nt, "MULTIPLY", 0.75, brick.outputs["Color"], ramp.outputs["Color"])
    ao_out = rgba_mix(nt, "MULTIPLY", 0.35, grained, ao.outputs["Color"])
    nt.links.new(ao_out, bsdf.inputs["Base Color"])

    nt.links.new(noise.outputs["Fac"], r_map.inputs["Value"])
    nt.links.new(r_map.outputs["Result"], bsdf.inputs["Roughness"])
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.14
        bsdf.inputs["Coat Roughness"].default_value = 0.32
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def enhance_existing_material(mat, is_wall=False, is_room=False):
    """Add soft Cycles AO and realistic roughness to imported SH3D materials without altering room floor hues."""
    if not mat or not mat.use_nodes or mat.name in ("ArchWallCap", "KitchenOakLaminate"):
        return
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf:
        return
    if not any(n.type == "AMBIENT_OCCLUSION" for n in nt.nodes):
        ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
        ao.samples = 8
        ao.inputs["Distance"].default_value = 20.0
        fac = 0.30 if is_wall else 0.22
        if bsdf.inputs["Base Color"].is_linked:
            src_sock = bsdf.inputs["Base Color"].links[0].from_socket
            ao_out = rgba_mix(nt, "MULTIPLY", fac, src_sock, ao.outputs["Color"])
        else:
            col = tuple(bsdf.inputs["Base Color"].default_value)
            ao_out = rgba_mix(nt, "MULTIPLY", fac, col, ao.outputs["Color"])
        nt.links.new(ao_out, bsdf.inputs["Base Color"])

    if is_wall:
        bsdf.inputs["Roughness"].default_value = 0.86
    elif is_room:
        # Leave living room / bedroom color identical; just give a subtle realistic floor satin finish.
        bsdf.inputs["Roughness"].default_value = max(0.38, min(0.68, bsdf.inputs["Roughness"].default_value))
    else:
        low_name = mat.name.lower()
        if "mirror" in low_name or "glass" in low_name or "pane" in low_name:
            bsdf.inputs["Roughness"].default_value = 0.08
        elif "metal" in low_name or "steel" in low_name or "chrome" in low_name or "inox" in low_name:
            bsdf.inputs["Metallic"].default_value = 0.88
            bsdf.inputs["Roughness"].default_value = 0.28
        elif "sofa" in low_name or "fabric" in low_name or "bed" in low_name:
            bsdf.inputs["Roughness"].default_value = 0.88
        else:
            bsdf.inputs["Roughness"].default_value = max(0.34, min(0.76, bsdf.inputs["Roughness"].default_value))


def apply_materials_and_cuts():
    cap_mat = make_wall_cap_material()
    kitchen_oak = make_kitchen_oak_laminate_material()
    touched_mats = set()
    # Deduplicate overlapping SH3D wall definitions (e.g. wall_0/wall_1, wall_7/wall_8)
    # that cause pure-black Z-fighting in Cycles.
    wall_bboxes = {}
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or not obj.name.startswith("wall_"):
            continue
        m = re.match(r"(wall_\d+)_", obj.name)
        if not m:
            continue
        wid = m.group(1)
        cs = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        bb = [
            min(v.x for v in cs), min(v.y for v in cs),
            max(v.x for v in cs), max(v.y for v in cs),
        ]
        if wid not in wall_bboxes:
            wall_bboxes[wid] = bb
        else:
            o = wall_bboxes[wid]
            wall_bboxes[wid] = [min(o[0], bb[0]), min(o[1], bb[1]), max(o[2], bb[2]), max(o[3], bb[3])]

    hidden_wall_ids = set()
    kept_boxes = []
    for wid in sorted(wall_bboxes.keys(), key=lambda w: int(w.split("_")[1])):
        b = wall_bboxes[wid]
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        wx, wy = max(1.0, b[2] - b[0]), max(1.0, b[3] - b[1])
        is_dup = False
        for kb in kept_boxes:
            ox = max(0.0, min(b[2], kb[2]) - max(b[0], kb[0]))
            oy = max(0.0, min(b[3], kb[3]) - max(b[1], kb[1]))
            area_b = wx * wy
            if (ox * oy) / area_b > 0.75:
                is_dup = True
                break
        if is_dup:
            hidden_wall_ids.add(wid)
        else:
            kept_boxes.append(b)

    hidden_dup_walls = 0
    kitchen_faces = 0
    cap_faces = 0

    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        name = obj.name
        is_wall = name.startswith("wall_")
        is_room = name.startswith("room_")
        is_kitchen = name.startswith(KITCHEN_ROOM_PREFIX)

        if is_wall:
            m = re.match(r"(wall_\d+)_", name)
            if m and m.group(1) in hidden_wall_ids:
                obj.hide_render = True
                obj.hide_viewport = True
                hidden_dup_walls += 1
                continue

        # Hide ceilings so they never block the top-down cutaway.
        if is_room:
            world_zs = [(obj.matrix_world @ v.co).z for v in obj.data.vertices]
            if world_zs and min(world_zs) > 100.0:
                obj.hide_render = True
                obj.hide_viewport = True
                continue

        # Replace ONLY kitchen floor faces (z < 10 cm, facing up) with oak laminate.
        if is_kitchen:
            if kitchen_oak.name not in [m.name for m in obj.data.materials if m]:
                obj.data.materials.append(kitchen_oak)
            oak_idx = [m.name for m in obj.data.materials].index(kitchen_oak.name)
            for poly in obj.data.polygons:
                wz = (obj.matrix_world @ poly.center).z
                wn = (obj.matrix_world.to_3x3() @ poly.normal).normalized()
                if wz < 10.0 and wn.z > 0.5:
                    poly.material_index = oak_idx
                    kitchen_faces += 1
            continue

        # Cap cut walls at z = 120 cm with matte dark charcoal (#1c1f26).
        if is_wall:
            if cap_mat.name not in [m.name for m in obj.data.materials if m]:
                obj.data.materials.append(cap_mat)
            cap_idx = [m.name for m in obj.data.materials].index(cap_mat.name)
            for poly in obj.data.polygons:
                wz = (obj.matrix_world @ poly.center).z
                wn = (obj.matrix_world.to_3x3() @ poly.normal).normalized()
                if wz >= WALL_HEIGHT - 2.0 and wn.z > 0.7:
                    poly.material_index = cap_idx
                    cap_faces += 1

        for mat in obj.data.materials:
            if mat and mat.name not in touched_mats:
                enhance_existing_material(mat, is_wall=is_wall, is_room=is_room)
                touched_mats.add(mat.name)

    print(f"Materials polished: {len(touched_mats)} existing | dup walls hidden: {sorted(hidden_wall_ids)} ({hidden_dup_walls} meshes) | kitchen oak faces: {kitchen_faces} | wall cap faces: {cap_faces}")


def add_shadow_catcher():
    """Subtle ground plane beneath the apartment so transparent renders keep soft contact shadows."""
    bpy.ops.mesh.primitive_plane_add(size=6000.0, location=(470.0, -700.0, -0.5))
    plane = bpy.context.active_object
    plane.name = "StudioGround"
    plane.is_shadow_catcher = True
    return plane


def configure_cycles(width, height, samples):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.threads_mode = "AUTO"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.cycles.transparent_max_bounces = 6

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = True

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0


def set_world(color_rgb, strength):
    scene = bpy.context.scene
    if not scene.world:
        scene.world = bpy.data.worlds.new("StudioWorld")
    scene.world.use_nodes = True
    nt = scene.world.node_tree
    bg = nt.nodes.get("Background") or nt.nodes.new("ShaderNodeBackground")
    out = nt.nodes.get("World Output") or nt.nodes.new("ShaderNodeOutputWorld")
    bg.inputs["Color"].default_value = (*srgb_to_linear(color_rgb), 1.0)
    bg.inputs["Strength"].default_value = strength
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def make_sun(name, rot_deg, color_rgb, energy, angle_deg):
    ld = bpy.data.lights.new(name, type="SUN")
    ld.color = srgb_to_linear(color_rgb)
    ld.energy = energy
    ld.angle = math.radians(angle_deg)
    obj = bpy.data.objects.new(name, ld)
    obj.rotation_euler = tuple(math.radians(a) for a in rot_deg)
    bpy.context.collection.objects.link(obj)
    return obj


def make_practical_lights(meta_lights):
    """Create Cycles lights matching every LAMP group in Home.xml."""
    groups = {}
    def add_pt(group_key, x, y, z, color_rgb, power_w, radius=10.0):
        ld = bpy.data.lights.new(f"lamp_{group_key}_{len(groups.get(group_key, []))}", type="POINT")
        ld.color = srgb_to_linear(color_rgb)
        ld.energy = power_w
        ld.shadow_soft_size = radius
        obj = bpy.data.objects.new(ld.name, ld)
        obj.location = sh3d_to_blender(x, y, z)
        bpy.context.collection.objects.link(obj)
        groups.setdefault(group_key, []).append(obj)

    for lname, srcs in meta_lights.items():
        if lname.startswith("Kitchen LED strip"):
            for (wx, wy, wz, col) in srcs:
                add_pt("kitchen_led", wx, wy, wz - 3.0, col, power_w=24000.0, radius=8.0)
        elif lname.startswith("Kitchen ceiling light"):
            for (wx, wy, wz, col) in srcs:
                add_pt("kitchen_ceiling", wx, wy, wz - 20.0, col, power_w=160000.0, radius=24.0)
        elif lname.startswith("Hallway light"):
            for (wx, wy, wz, col) in srcs:
                add_pt("hallway", wx, wy, wz - 20.0, col, power_w=120000.0, radius=22.0)
        elif lname.startswith("Bathroom light"):
            for (wx, wy, wz, col) in srcs:
                add_pt("bathroom", wx, wy, wz - 20.0, col, power_w=95000.0, radius=18.0)
        elif lname.startswith("TV screen"):
            for (wx, wy, wz, col) in srcs:
                add_pt("living_tv", wx, wy - 14.0, wz - 8.0, col, power_w=65000.0, radius=18.0)
        elif lname.startswith("3D printer chamber light"):
            for (wx, wy, wz, col) in srcs:
                add_pt("p2s_chamber", wx, wy + 2.0, wz - 2.0, col, power_w=26000.0, radius=6.0)
    return groups


def verify_bbox(cam_obj):
    xs, ys, zs = [], [], []
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or obj.name == "StudioGround" or obj.hide_render:
            continue
        for c in obj.bound_box:
            wc = obj.matrix_world @ Vector(c)
            xs.append(wc.x); ys.append(wc.y); zs.append(wc.z)
    print(f"Scene bbox X=[{min(xs):.1f}, {max(xs):.1f}] Y=[{min(ys):.1f}, {max(ys):.1f}] Z=[{min(zs):.1f}, {max(zs):.1f}]")
    print(f"Camera pos={tuple(round(v, 1) for v in cam_obj.location)} fov={math.degrees(cam_obj.data.angle):.2f} deg")


def main():
    args = parse_args()
    out_dir = os.path.abspath(args.out)
    w, h = (int(v) for v in args.res.lower().split("x"))
    os.makedirs(out_dir, exist_ok=True)

    cam_meta, meta_lights = load_sh3d_meta(args.sh3d)
    clear_scene()
    bpy.ops.wm.obj_import(
        filepath=os.path.abspath(args.obj),
        forward_axis="NEGATIVE_Z",
        up_axis="Y",
        use_split_objects=True,
        use_split_groups=True,
    )

    cam_obj = setup_camera(cam_meta, w, h)
    apply_materials_and_cuts()
    if args.shadow_catcher:
        add_shadow_catcher()
    configure_cycles(w, h, args.samples)
    verify_bbox(cam_obj)

    if args.check_only:
        return

    night_sun = make_sun("NightMoon", (48.0, 12.0, -35.0), (0.62, 0.72, 0.94), energy=0.20, angle_deg=20.0)
    day_sun = make_sun("DaySun", (42.0, -18.0, 145.0), (1.0, 0.94, 0.85), energy=2.9, angle_deg=12.0)
    practicals = make_practical_lights(meta_lights)

    def set_lamps(active_key):
        for k, objs in practicals.items():
            on = (k == active_key)
            for o in objs:
                o.hide_render = not on

    shots = [s.strip() for s in args.shots.split(",") if s.strip()]
    for shot in shots:
        t0 = time.time()
        if shot == "base_day":
            set_world((0.76, 0.83, 0.92), strength=0.68)
            day_sun.hide_render = False
            night_sun.hide_render = True
            set_lamps(None)
            bpy.context.scene.view_settings.exposure = -0.32
        else:
            # Deep velvety charcoal-indigo night moonlight so practical warm lamps pop cleanly.
            set_world((0.20, 0.24, 0.35), strength=0.13)
            day_sun.hide_render = True
            night_sun.hide_render = False
            set_lamps(None if shot == "base" else shot)
            bpy.context.scene.view_settings.exposure = 0.08

        out_path = os.path.join(out_dir, f"{shot}.png")
        bpy.context.scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)
        print(f"Rendered {shot}.png in {time.time() - t0:.1f} s", flush=True)


if __name__ == "__main__":
    main()
