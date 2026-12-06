// Desiccant canister & flush screw-in lid for filament spools and dry boxes.
// Perforated wall + bottom with bead-safe 45-deg diamond openings and a recessed
// finger-grip screw lid. Supports two built-in presets:
//   - Compact 51 x 57.6 mm exact outer size (*_51)
//   - SUNLU Gen 3 1 kg spool core: Ø55 x 65 mm -> Ø54 x 64 mm canister (*_54)
// Plus generic canister/lid parts driven by outer_d & total_h (-D overrides).
//
// Render: Prints/tools/scad_render.ps1 Prints/SpoolDesiccant/spool_desiccant.scad -Part <name>
//   parts: canister_51, lid_51, canister_54, lid_54, canister, lid
//   views: assembly, assembly_51, assembly_54, section_51, section_54

include <BOSL2/std.scad>
include <BOSL2/threading.scad>

part = "assembly";

/* [Preset 1: SUNLU Gen 3 1kg (switch to 63 for Gen 2, 72.5 for Gen 1)] */
sunlu_spool_id = 55.0;   // spool center hole diameter (Gen 3: 55, Gen 2: 63, Gen 1: 72-73)
spool_od       = 200.0;  // spool flange outer diameter (ghost only)
sunlu_spool_w  = 65.0;   // spool width / height (6.5 cm)
spool_gap      = 1.0;    // diametral clearance inside spool hole (0.5 mm per side)
height_gap     = 1.0;    // axial recess inside spool flanges (0.5 mm per side)

sunlu_outer_d  = sunlu_spool_id - spool_gap;   // 54.0 mm
sunlu_total_h  = sunlu_spool_w - height_gap;   // 64.0 mm

/* [Preset 2: Compact exact-size canister (final outer dimensions)] */
compact_outer_d = 51.0;  // exact outer diameter (mm)
compact_total_h = 57.6;  // exact outer height (mm)

/* [Custom part defaults (used when part == "canister" or "lid")] */
outer_d = sunlu_outer_d;
total_h = sunlu_total_h;

/* [Body & Walls] */
wall_t       = 1.2;   // cylindrical side wall thickness
bottom_t     = 2.0;   // bottom floor thickness
bottom_rim_h = 4.0;   // solid lower collar height below perforations
outer_ch     = 0.4;   // bottom & top outer edge chamfer

/* [Thread & Lid (45-deg trapezoidal, support-free)] */
lid_h              = 6.0;    // lid height (2.4 turns at 2.5 mm pitch)
thread_wall_radial = 2.0;    // radial wall outside nominal thread major diameter
thread_pitch       = 2.5;
thread_depth       = 1.0;
thread_angle       = 90;     // 45-deg flanks for clean overhang printing
thread_slop        = 0.12;   // BOSL2 internal clearance (+0.48 mm diametral)
relief_h           = 0.6;    // undercut at thread base so lid seats on shelf
stop_h             = 1.0;    // unthreaded seat ledge below thread
stop_seat_margin   = 1.6;    // stop_d = thread_d - 2*thread_depth - 1.6 (0.8 mm radial seat)
neck_ramp_h        = 3.0;    // internal ~49-deg transition cone (support-free)

lid_floor_t  = 1.6;
lid_rim_t    = 2.0;
lid_bar_w    = 4.4;   // central finger-grip bar width
lid_corner_r = 1.5;   // 2D rounding on finger pockets

/* [Silica Gel Perforations (sized for 2-4 mm beads)] */
dia_w          = 1.45;                    // perpendicular opening width of each 45-deg diamond
r_dia          = dia_w / sqrt(2);         // 1.025 mm circumradius
target_pitch_c = PI * 54.0 / 48;          // 3.534 mm target circumferential pitch

slot_w       = 1.4;   // bottom concentric slot radial width
slot_pitch   = 2.8;   // radial center-to-center pitch (1.4 mm rib)
slot_spoke_w = 1.4;   // radial spoke width separating arc slots
slot_arc_tgt = 6.2;   // target circumferential arc pitch
slot_r_start = 4.5;
slot_rim_pad = 3.5;   // solid perimeter ring inside inner wall

$fn = 96;
eps = 0.05;

function calc_thread_d(out_d) = out_d - 2 * thread_wall_radial;
function calc_n_circ(out_d)   = 2 * round(PI * out_d / (2 * target_pitch_c));

module bottom_slots_2d(in_d) {
  r_end   = in_d / 2 - slot_rim_pad;
  n_rings = floor((r_end - slot_r_start) / slot_pitch) + 1;
  for (i = [0 : n_rings - 1]) {
    r_mid   = slot_r_start + i * slot_pitch;
    n_arcs  = max(4, round(2 * PI * r_mid / slot_arc_tgt));
    ang_off = (i % 2) * (180 / n_arcs);
    difference() {
      difference() {
        circle(r = r_mid + slot_w / 2);
        circle(r = r_mid - slot_w / 2);
      }
      for (k = [0 : n_arcs - 1])
        rotate([0, 0, k * 360 / n_arcs + ang_off])
          translate([r_mid, 0])
            square([slot_w + 2, slot_spoke_w], center = true);
    }
  }
}

module side_diamonds_cut(out_d, in_d, z_cav_top) {
  n_circ       = calc_n_circ(out_d);
  pitch_c      = PI * out_d / n_circ;
  row_dz       = pitch_c / 2;
  z_perf_0     = bottom_rim_h + r_dia + 0.6;
  z_perf_1     = z_cav_top - r_dia - 0.6;
  n_perf_rows  = floor((z_perf_1 - z_perf_0) / row_dz) + 1;
  z_perf_mid   = (z_perf_0 + z_perf_1) / 2;
  z_perf_start = z_perf_mid - ((n_perf_rows - 1) * row_dz) / 2;

  r_in_cut = in_d / 2 - 1.0;
  cut_len  = wall_t + 2.0;
  for (row = [0 : n_perf_rows - 1]) {
    z_row = z_perf_start + row * row_dz;
    a_off = (row % 2) * (180 / n_circ);
    for (k = [0 : n_circ - 1]) {
      ang = k * 360 / n_circ + a_off;
      rotate([0, 0, ang])
        translate([r_in_cut, 0, z_row])
          rotate([0, 90, 0])
            cylinder(r = r_dia, h = cut_len, $fn = 4);
    }
  }
}

module canister(out_d, tot_h) {
  in_d         = out_d - 2 * wall_t;
  thr_d        = calc_thread_d(out_d);
  stop_d       = thr_d - 2 * thread_depth - stop_seat_margin;
  z_lid_bot    = tot_h - lid_h;
  z_stop_bot   = z_lid_bot - stop_h;
  z_cavity_top = z_stop_bot - neck_ramp_h;

  difference() {
    cyl(d = out_d, h = tot_h, chamfer = outer_ch, anchor = BOTTOM);

    // Main interior bore
    translate([0, 0, bottom_t])
      cylinder(d = in_d, h = z_cavity_top - bottom_t + eps);

    // Internal ~49-deg transition cone to stop shelf
    translate([0, 0, z_cavity_top])
      cylinder(d1 = in_d, d2 = stop_d, h = neck_ramp_h + eps);

    // Unthreaded stop-ledge bore
    translate([0, 0, z_stop_bot])
      cylinder(d = stop_d, h = stop_h + eps);

    // Thread relief undercut at base of internal thread
    translate([0, 0, z_lid_bot - eps])
      cylinder(d = thr_d + 4 * thread_slop, h = relief_h + eps);

    // Internal 45-deg trapezoidal thread
    translate([0, 0, z_lid_bot])
      trapezoidal_threaded_rod(
        d = thr_d,
        l = lid_h + 0.3,
        pitch = thread_pitch,
        thread_angle = thread_angle,
        thread_depth = thread_depth,
        internal = true,
        bevel = false,
        blunt_start = true,
        anchor = BOTTOM,
        $slop = thread_slop
      );

    // Top internal lead-in chamfer at mouth
    translate([0, 0, tot_h - 0.8])
      cylinder(
        d1 = thr_d - 2 * thread_depth + 4 * thread_slop,
        d2 = thr_d + 4 * thread_slop + 0.8,
        h = 1.0
      );

    // Bottom concentric arc slots
    translate([0, 0, -eps])
      linear_extrude(bottom_t + 2 * eps)
        bottom_slots_2d(in_d);

    // Side staggered 45-deg diamond perforations
    side_diamonds_cut(out_d, in_d, z_cavity_top);
  }
}

module lid_pockets_2d(pocket_d) {
  offset(r = lid_corner_r)
    offset(delta = -lid_corner_r)
      difference() {
        circle(d = pocket_d);
        square([pocket_d + 2, lid_bar_w], center = true);
      }
}

module lid(out_d) {
  thr_d    = calc_thread_d(out_d);
  pocket_d = thr_d - 2 * thread_depth - 2 * lid_rim_t;

  difference() {
    trapezoidal_threaded_rod(
      d = thr_d,
      l = lid_h,
      pitch = thread_pitch,
      thread_angle = thread_angle,
      thread_depth = thread_depth,
      internal = false,
      bevel = true,
      blunt_start = true,
      anchor = BOTTOM
    );

    translate([0, 0, lid_floor_t])
      linear_extrude(lid_h - lid_floor_t + 0.2)
        lid_pockets_2d(pocket_d);
  }
}

module spool_ghost(id = sunlu_spool_id, w = sunlu_spool_w) {
  translate([0, 0, -height_gap / 2])
    difference() {
      cylinder(d = spool_od, h = w);
      translate([0, 0, -eps])
        cylinder(d = id, h = w + 2 * eps);
    }
}

module assembled_pair(out_d, tot_h) {
  color("dimgray") canister(out_d, tot_h);
  color("steelblue") translate([0, 0, tot_h - lid_h]) lid(out_d);
}

module section_pair(out_d, tot_h) {
  difference() {
    assembled_pair(out_d, tot_h);
    translate([-out_d, -out_d, -1])
      cube([2 * out_d, out_d, tot_h + 2]);
  }
}

if (part == "canister_51") {
  canister(compact_outer_d, compact_total_h);
} else if (part == "lid_51") {
  lid(compact_outer_d);
} else if (part == "canister_54") {
  canister(sunlu_outer_d, sunlu_total_h);
} else if (part == "lid_54") {
  lid(sunlu_outer_d);
} else if (part == "canister") {
  canister(outer_d, total_h);
} else if (part == "lid") {
  lid(outer_d);
} else if (part == "assembly") {
  translate([-35, 0, 0]) assembled_pair(sunlu_outer_d, sunlu_total_h);
  translate([ 35, 0, 0]) assembled_pair(compact_outer_d, compact_total_h);
} else if (part == "assembly_51") {
  assembled_pair(compact_outer_d, compact_total_h);
} else if (part == "assembly_54") {
  assembled_pair(sunlu_outer_d, sunlu_total_h);
  color("silver", 0.22) spool_ghost();
} else if (part == "section_51" || part == "section") {
  section_pair(compact_outer_d, compact_total_h);
} else if (part == "section_54") {
  section_pair(sunlu_outer_d, sunlu_total_h);
} else {
  assert(false, str("Unknown part: ", part));
}
