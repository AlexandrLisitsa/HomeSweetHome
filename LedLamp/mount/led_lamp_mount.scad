// Parametric 3D mounting and 360-deg radial cooling layout ("Sunburst") for LedLamp (Luxel CLRR-72).
//
// Low-drop two-layer PETG + 24-ray radial architecture (500 x 54 mm straight-walled pan):
//   - Goal: keep total lamp drop at 90.0 mm (36.0 mm standoffs + 54.0 mm straight-walled pan)
//     while covering all regions of the steel pan (center hotspot, N behind PSU, S behind Moes,
//     E/W, and all 4 quadrants) uniformly using only the 6 existing heatsink tiles (0 % scrap).
//   - Why 24-ray 360-deg radial sunburst from 6 tiles (16 fins each, 5+6+5 split):
//       * 4 tiles ripped lengthwise twice along empty fin valleys (5+6+5 fins) -> 12 full
//         100.3 mm outer rays (8x 5-fin @ 29.76 mm + 4x 6-fin @ 38.33 mm).
//       * 2 tiles cut crosswise once in half (49.5 mm) then ripped lengthwise twice (5+6+5)
//         -> 12 short 49.5 mm inner/mid/corner rays (8x 5-fin + 4x 6-fin).
//       * Every narrow ray takes 1 centered 20 mm thermal tape strip (~52-67 % base contact),
//         orients all fins radially from (0, 0), and keeps every bare spot <= 46.3 mm (< 59 mm L_c).
//   - Monolithic 1-piece black PETG ceiling carrier + 100%-printed snap-fit retention (zero M3 hardware):
//       * Single-piece X-truss carrier mounts on the recessed 2-piece M5 ceiling hub cup
//         (hub_cup: OD 20.0 mm x 18.0 mm into the Ø 52 mm ceiling box for M5x16 bolt + Ø 9.8 mm washer,
//         45-deg self-centering cone flush in hub, conical Ø 6.2->8.0 mm bore for bar tilt/offset),
//         with off-center bays at +96 mm (Eurolamp PS-150W) and -92 mm (Moes ZLD-RCW), recessed to
//         1.2 mm from the ceiling so pan clearance stays 4.4 mm at 36.0 mm standoff height.
//       * Integrated 3-gang WAGO 221-412 ceiling dock + flat-printed 40 deg dovetail keeper bar
//         (clip_wago) beside the South-Left arm transitions 1.5 mm2 pan buses cleanly to flexible
//         0.75-1.0 mm2 Moes output tails (12.6 mm total drop -> 4.9 mm clear over 18.5 mm fins).
//       * 12 integrated snap-in black PETG cable channels ("bus saddles") molded on the X-truss arms
//         separate 230 V AC (North-Left), 24 V DC PSU->Moes (East arms + Hub-Right bypass), and
//         3-wire LED output -> WAGO/center wire hole (South-Left arm) cleanly above all heatsinks.
//       * Horizontal Inner N/S rays (y = +-48 mm) leave a 39 x 66 mm central hole window so an
//         off-center lamp wire hole (+-2 cm) fits cleanly with no rework.
//       * Side-printed U-clips (clip_psu x2, clip_moes x1) print flat in XY for continuous
//         perimeter fiber strength and lock with zero resting strain into bridged tower windows.
//       * Single-color black PETG print (all 10 parts: carrier + hub_cup + 2x clip_psu + clip_moes +
//         clip_wago + 4x standoff) on one Bambu Lab P2S build plate
//         (plate_all: 222.4 x 245.1 mm <= 256 x 256 mm, zero supports).
//         (Blue CAD color is used in renders solely for contrast against matte-black heatsinks.)
//
// Render any part or view:
//   Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part <name>
//   Printable parts: carrier, hub_cup, hub_test, clip_psu, clip_moes, clip_wago, standoff, plate_all, fit_template
//   Preview views:   assembly, section
//
// Coordinates:
//   - Printable parts: z = 0 is the Bambu Lab P2S build plate, +Z is up.
//   - Assembly/section: z = 0 is the top face of the steel lamp pan; +Z points
//     upward toward the ceiling at z = 36.0 mm; lamp bottom sits at z = -54.0 mm.

include <BOSL2/std.scad>

part = "assembly";

/* [Build configuration] */
// False (default): straight through-bore for 4 screws from pan to ceiling (~80 mm).
// True: adds a bottom captive M4 hex-nut pocket for two-stage installation.
standoff_two_stage = false;

/* [Lamp pan & diffuser (Luxel CLRR-72, measured: 500 x 54 mm straight-walled drum)] */
lamp_od         = 500.0;   // outer diameter, edge to edge
lamp_flat_od    = 464.0;   // flat back surface inside rolled outer rim
lamp_pan_t      = 1.0;     // steel pan thickness
lamp_rim_h      = 18.0;    // steel outer skirt height
lamp_total_h    = 54.0;    // total lamp height (pan top z=0 down to diffuser face z=-54)
lamp_mount_edge = 50.0;    // mounting hole distance from outer edge
lamp_mount_r    = lamp_od / 2 - lamp_mount_edge;  // 200.0 mm (400 mm across opposite holes)
lamp_center_d   = 20.0;    // center pass-through hole for 24 V + PE wires

/* [Eurolamp PS-150W power supply (measured: 214 x 52.3 x 27.30 mm)] */
psu_len      = 215.6;      // 214 mm measured + 1.6 mm fit clearance
psu_w        = 53.4;       // 52.3 mm real width (incl. cover flange) + 1.1 mm clearance (~53.0 mm printed)
psu_h        = 27.4;       // 27.30 mm measured + 0.10 mm clip match
psu_strap_x  = 79.0;       // lands on solid unperforated (INPUT)/(OUTPUT) border zones

/* [Moes ZLD-RCW Zigbee controller (90 x 40 x 24 mm)] */
moes_len = 91.0;           // 90 mm + 1.0 mm clearance
moes_w   = 40.8;           // 40 mm + 0.8 mm clearance
moes_h   = 24.0;           // 24 mm measured height

/* [Integrated 3-gang WAGO 221-412 ceiling dock & 40-deg dovetail keeper] */
wago_n           = 3;       // +24 V, WW -, CW - (1.5 mm2 pan buses <-> Moes tails)
wago_w           = 13.1;    // WAGO 221-412 official width
wago_d           = 18.6;    // WAGO 221-412 official depth
wago_h           = 8.3;     // WAGO 221-412 official height (levers closed)
wago_slot_w      = 13.45;   // +0.35 mm slot width (friction ribs pinch to 13.01 mm)
wago_slot_d      = 19.0;    // +0.40 mm pocket depth
wago_div_t       = 1.6;     // internal divider wall thickness
wago_floor_t     = 1.8;     // ceiling-side floor (< slice_z = 2.0 mm in fit template)
wago_wall_h      = 6.2;     // pocket walls reach z = 8.0 mm (2.1 mm below WAGO top)
wago_back_t      = 2.2;     // closed outer rear stop (-V)
wago_front_t     = 1.8;     // front corner stops (+V, leaving 9.45 mm open wire window)
wago_cx          = -56.0;   // print-frame X center (same X in assembly)
wago_cy          = 37.0;    // print-frame Y center (-37.0 in assembly, beside S-Left arm)
wago_track_h     = 2.4;     // 39.8 deg support-free dovetail rail height
wago_track_z0    = wago_floor_t + wago_h + 0.1;  // 10.2 mm (+0.1 mm above 10.1 mm WAGO)
wago_track_z1    = wago_track_z0 + wago_track_h; // 12.6 mm -> +4.9 mm clear over 18.5 mm fins
wago_inner_u     = wago_n * wago_slot_w + (wago_n - 1) * wago_div_t;  // 43.55 mm
wago_u_pocket    = wago_inner_u / 2.0;                                 // 21.775 mm
wago_u_mouth     = wago_u_pocket + 0.225;                              // 22.00 mm (> pocket)
wago_u_groove    = wago_u_mouth + 2.0;                                 // 24.00 mm
wago_u_outer     = wago_u_groove + 2.5;                                // 26.50 mm (53.0 mm span)
wago_v_outer     = (wago_back_t + wago_slot_d + wago_front_t) / 2.0;   // 11.50 mm (23.0 mm deep)
wago_track_vend  = 6.5;     // 5.0 mm front end-stop cap spans V = +6.5..+11.5
wago_clip_len    = 11.0;    // dovetail keeper slide bar length along Y/V
wago_clip_h      = 2.1;     // keeper bar thickness (fits inside 2.4 mm track)

/* [6x Heatsink tiles -> 24 radial sunburst rays (100.3 x 100.1 x 18.2 mm, 16 fins)] */
hs_w          = 100.1;     // original width across 16 fins
hs_l          = 100.3;     // original extrusion length (full ray)
hs_half_l     = 49.5;      // half length after 1 crosswise saw kerf
hs_h          = 18.2;      // total heatsink height
hs_base_t     = 2.73;      // base plate thickness
hs_fin_n      = 16;        // fin count across 100.1 mm width
hs_fin_t      = 1.45;      // single fin thickness
hs_fin_pitch  = (hs_w - hs_fin_t) / (hs_fin_n - 1);  // 6.5767 mm center-to-center
hs_cut_margin = 2.0;       // half-valley saw flange left per cut edge (~5.13 mm valley / 2 - kerf)
hs_w5         = 4 * hs_fin_pitch + hs_fin_t + 1 * hs_cut_margin;  // 29.76 mm (5-fin outer segment)
hs_w6         = 5 * hs_fin_pitch + hs_fin_t + 2 * hs_cut_margin;  // 38.33 mm (6-fin middle segment)
hs_tape_t     = 0.3;       // 20 mm blue thermal tape thickness

/* [Monolithic PETG carrier & side-printed snap-fit U-clips] */
floor_t        = 4.0;      // bay frame thickness around recessed PSU/Moes pockets
shelf_t        = 1.2;      // recessed ceiling lip under PSU & Moes
wall_t         = 3.4;      // bay perimeter & snap-tower wall thickness
rail_h         = 8.0;      // corner locating L-guide height from ceiling face

clip_w         = 12.0;     // snap U-clip extrusion width (along bay X)
clip_t         = 3.0;      // flat bridge thickness (faces pan)
clip_xy_clear  = 0.3;      // sliding clearance inside guide cheeks
win_w          = clip_w + 2 * clip_xy_clear;  // 12.6 mm tower window width
tower_x        = 20.0;     // snap tower total width (win_w + 2*cheek_w + margin)
cheek_w        = 2.6;      // vertical guide cheek width per side
cheek_d        = 1.6;      // guide cheek outer depth

psu_tower_h    = 23.0;     // PSU snap tower height from ceiling face
psu_win_z0     = 6.0;      // top of bridged window (ceiling-side)
psu_win_z1     = 12.5;     // catch ledge height inside PSU tower window
psu_leg_t      = 2.2;      // U-clip cantilever arm thickness (prints flat in XY)
psu_tooth_d    = 1.6;      // inward catch tooth depth for PSU clip

moes_tower_h   = 20.0;     // Moes snap tower height from ceiling face
moes_win_z0    = 5.5;
moes_win_z1    = 11.5;     // catch ledge height inside Moes tower window
moes_leg_t     = 2.0;      // U-clip cantilever arm thickness (prints flat in XY)
moes_tooth_d   = 1.5;      // inward catch tooth depth for Moes clip

/* [Recessed 2-piece M5 ceiling hub cup (Ø 52.2 mm box, 21.8 mm deep bar, M5x16 + Ø 9.8 mm washer)] */
hub_d             = 30.0;  // central hub OD at (0, 0)
hub_h             = 7.0;   // hub & X-truss arm thickness from ceiling face
hub_cup_protrude  = 18.0;  // projects 18.0 mm up into ceiling box (~3.8 mm clear of steel bar)
hub_cup_h         = hub_cup_protrude + hub_h;  // 25.0 mm total (flush with room face of hub)
hub_cup_od        = 20.0;  // 14-17 mm radial clearance inside Ø 52.2 mm box around bolts & wires
hub_cup_id        = 13.6;  // 3.2 mm solid wall; fits Ø 9.8 mm washer + any Phillips screwdriver
hub_cup_flange_d  = 25.0;  // 45-deg self-centering cone flare flush into 30 mm carrier hub
hub_cup_cone_h    = 2.5;   // exact 45-deg cone height (support-free in both cup & carrier)
hub_cup_rim_h     = 1.0;   // top flush cylinder inside carrier hub
hub_cup_seat_t    = 4.0;   // solid washer floor (M5x16 + 1 mm washer -> 7.2 mm thread bite in bar)
hub_cup_bore_top  = 8.0;   // widened top exit toward bar for M5 thread tilt
hub_cup_bore_seat = 6.2;   // washer bearing bore (full 1.8 mm radial seat for Ø 9.8 mm washer)
hub_cup_fit_clear = 0.2;   // +0.20 mm radial fit clearance in hub socket (0.40 mm diametral)

/* [Off-center bay coordinates (assembly: PSU at +Y, Moes at -Y)] */
psu_assy_y     = 96.0;
moes_assy_y    = -92.0;
psu_cy         = -psu_assy_y;   // -96.0 in print frame (rotate([180,0,0]) -> +96.0)
moes_cy        = -moes_assy_y;  // +92.0 in print frame (rotate([180,0,0]) -> -92.0)

// 36.0 mm slim compression-sleeve standoffs (Ø 12 mm shaft, Ø 16 mm beveled end seats)
// Total ceiling-to-lamp-bottom drop = 36.0 + 54.0 = 90.0 mm.
standoff_h         = 36.0;
standoff_ceil_d    = 16.0;
standoff_lamp_d    = 16.0;
standoff_col_d     = 12.0;
standoff_bore_d    = 5.4;  // passes 4.5-5.0 mm ceiling screws (~80 mm long) cleanly
standoff_flange_h  = 2.5;

$fn = 48;
eps = 0.02;

// ------------------------------------------------------------------ Helpers

module rounded_rect_2d(w, l, r) {
  offset(r = r) square([w - 2 * r, l - 2 * r], center = true);
}

module bar_2d(p1, p2, w) {
  hull() {
    translate(p1) circle(d = w, $fn = 24);
    translate(p2) circle(d = w, $fn = 24);
  }
}

// Corner L-guide around a rectangular pocket at (cx, cy), keeping central clip zones open.
module pocket_corner_guides(cx, cy, plen, pw, arm_x = 18.0, arm_y = 10.0) {
  for (sx = [-1, 1], sy = [-1, 1]) {
    x_out = cx + sx * (plen / 2 + wall_t);
    y_out = cy + sy * (pw / 2 + wall_t);
    linear_extrude(height = rail_h)
      polygon([
        [x_out - sx * arm_x, y_out - sy * wall_t],
        [x_out,              y_out - sy * wall_t],
        [x_out,              y_out],
        [x_out - sx * arm_x, y_out]
      ]);
    linear_extrude(height = rail_h)
      polygon([
        [x_out - sx * wall_t, y_out - sy * arm_y],
        [x_out,               y_out - sy * arm_y],
        [x_out,               y_out],
        [x_out - sx * wall_t, y_out]
      ]);
  }
}

// Snap-window tower body: solid wall + twin outer guide cheeks framing the clip channel.
module snap_tower_body(cx, cy_wall, dir_y, th) {
  translate([cx - tower_x / 2, cy_wall - wall_t / 2, 0])
    cube([tower_x, wall_t, th]);
  // Outer vertical cheeks on dir_y side overlap into wall core cleanly (no coplanar face, 0 overhangs)
  y_c0 = dir_y > 0 ? cy_wall : (cy_wall - wall_t / 2 - cheek_d);
  y_c1 = dir_y > 0 ? (cy_wall + wall_t / 2 + cheek_d) : cy_wall;
  for (sx = [-1, 1]) {
    cx_cheek = cx + sx * (win_w / 2 + cheek_w / 2);
    translate([cx_cheek - cheek_w / 2, y_c0, 0])
      cube([cheek_w, y_c1 - y_c0, th]);
  }
}

// Support-free snap-in PETG cable saddle fused into top of hub_h = 7.0 mm truss/tabs.
// Rises to z = 13.0 mm (4.5 mm air clearance above 18.5 mm heatsink fins at 36.0 mm standoffs).
module cable_saddle(pos, ang_deg, len_s = 11.0, slot_w = 6.4, wall_s = 1.8, h_s = 6.0, lip = 1.0) {
  u_in  = slot_w / 2.0;
  u_out = u_in + wall_s;
  u_lip = u_in - lip;
  z0    = hub_h - 0.2;
  z_top = hub_h + h_s;

  translate([pos[0], pos[1], 0])
    rotate([0, 0, ang_deg])
      rotate([90, 0, 90])
        linear_extrude(height = len_s, center = true)
          for (sx_m = [0, 1]) mirror([sx_m, 0, 0])
            polygon([
              [u_in,  z0],
              [u_out, z0],
              [u_out, z_top - 0.5],
              [u_out - 0.5, z_top],
              [u_lip + 0.4, z_top],
              [u_lip, z_top - 0.4],
              [u_lip, z_top - 0.4 - lip],
              [u_in,  z_top - 0.4 - 2.0 * lip]
            ]);
}

// Through-window punch for snap catch tooth.
module snap_tower_cut(cx, cy_wall, z0, z1) {
  cut_d = wall_t + 2 * cheek_d + 2.0;
  translate([cx - win_w / 2, cy_wall - cut_d / 2, z0])
    cube([win_w, cut_d, z1 - z0]);
}

// Integrated 3-gang WAGO 221-412 dock body (wire ports face +X inward; closed rear wall -X outward).
module wago_dock_body() {
  wall_top = wago_floor_t + wago_wall_h;
  v_front  = wago_v_outer - wago_front_t;
  step_u   = wago_slot_w + wago_div_t;
  track_len = wago_track_vend - (-wago_v_outer);

  translate([wago_cx, wago_cy, 0]) {
    // 1) Ceiling-side base floor (z = 0..1.8 mm)
    translate([-wago_v_outer, -wago_u_outer, 0])
      cube([2 * wago_v_outer, 2 * wago_u_outer, wago_floor_t]);

    // 2) Closed outer rear stop wall (-V = -X, stays below dovetail track at z = 8.0 mm)
    translate([-wago_v_outer, -wago_u_pocket - eps, 0])
      cube([wago_back_t + eps, wago_inner_u + 2 * eps, wall_top]);

    // 3) Internal divider walls between the 3 WAGO 221-412 pockets
    for (i = [1 : wago_n - 1]) {
      u_div = -wago_u_pocket + i * wago_slot_w + (i - 1) * wago_div_t;
      translate([-wago_v_outer + wago_back_t - eps, u_div - eps, 0])
        cube([wago_slot_d + wago_front_t + eps, wago_div_t + 2 * eps, wall_top]);
    }

    // 4) Front corner stops (+V = +X) leaving a 9.45 mm open wire-entry window per slot
    for (i = [0 : wago_n - 1], su = [-1, 1]) {
      u_c = (i - (wago_n - 1) / 2) * step_u;
      stop_w = 2.0;
      u0 = su < 0 ? (u_c - wago_slot_w / 2 - eps) : (u_c + wago_slot_w / 2 - stop_w);
      translate([v_front, u0, 0])
        cube([wago_front_t, stop_w + eps, wall_top]);
    }

    // 5) Gentle vertical parking friction ribs (~0.22 mm/side pinch) hold WAGOs during wiring
    for (i = [0 : wago_n - 1], su = [-1, 1]) {
      u_c = (i - (wago_n - 1) / 2) * step_u;
      translate([-2.8, u_c + su * (wago_slot_w / 2 + 0.45 - 0.22), wago_floor_t - eps])
        cylinder(r = 0.45, h = 5.6, $fn = 16);
    }

    // 6) Twin outer 39.8-deg dovetail keeper rails (V = -11.5..+6.5) + 5 mm front end-stop caps
    for (m = [0, 1]) mirror([0, m, 0]) {
      translate([-wago_v_outer, 0, 0])
        rotate([90, 0, 90])
          linear_extrude(height = track_len + 0.1)
            polygon([
              [wago_u_pocket, 0.0],
              [wago_u_outer,  0.0],
              [wago_u_outer,  wago_track_z1],
              [wago_u_mouth,  wago_track_z1],
              [wago_u_groove, wago_track_z0],
              [wago_u_pocket, wago_track_z0]
            ]);
      translate([wago_track_vend, wago_u_pocket, 0])
        cube([wago_v_outer - wago_track_vend, wago_u_outer - wago_u_pocket, wago_track_z1]);
    }
  }
}

// Vertical detent notch in the -U dovetail rail groove catching clip_wago's compliant nib.
module wago_dock_cut() {
  translate([wago_cx, wago_cy, 0])
    translate([-4.4, -(wago_u_groove + 1.05), wago_track_z0 - eps])
      cube([3.6, 1.15, wago_track_h + 2 * eps]);
}

// 45-deg countersunk central hub socket matching hub_cup_part() (zero overhangs in print frame).
module hub_socket_cut() {
  r_shaft = hub_cup_od / 2.0 + hub_cup_fit_clear;      // 10.20 mm (Ø 20.4 mm)
  r_rim   = hub_cup_flange_d / 2.0 + hub_cup_fit_clear; // 12.70 mm (Ø 25.4 mm)
  z_cone0 = hub_h - hub_cup_rim_h - hub_cup_cone_h;   // 3.5 mm
  z_rim0  = hub_h - hub_cup_rim_h;                    // 6.0 mm

  rotate_extrude($fn = 64)
    polygon([
      [0.0,     -eps],
      [r_shaft, -eps],
      [r_shaft, z_cone0],
      [r_rim,   z_rim0],
      [r_rim,   hub_h + eps],
      [0.0,     hub_h + eps]
    ]);
}

// Side-printed PETG snap-fit U-clip (prints flat in XY for continuous fiber strength).
module snap_clip_part(comp_w, comp_h, win_z1, leg_t, tooth_d) {
  u_in    = comp_w / 2 + wall_t + clip_xy_clear;
  u_out   = u_in + leg_t;
  v_catch = (shelf_t + comp_h + clip_t) - (win_z1 - 0.3);
  v_nose  = v_catch + 1.8;
  v_ramp  = v_nose + tooth_d / tan(30);
  v_end   = v_ramp + 3.0;
  c_out   = 1.8;  // outer bridge corner chamfer
  f_r     = 1.5;  // inner root stress-relief fillet

  linear_extrude(height = clip_w)
    polygon([
      // Bottom bridge (v = 0) & right leg outer contour (CCW)
      [-(u_out - c_out), 0.0],
      [ (u_out - c_out), 0.0],
      [ u_out, c_out],
      [ u_out, v_end - 0.6],
      [ u_out - 0.5, v_end],
      [ u_in  + 0.3, v_end],
      // Right tooth (30 deg lead-in ramp at tip + 90 deg load-bearing catch shelf)
      [ u_in, v_end - 0.4],
      [ u_in, v_ramp],
      [ u_in - tooth_d, v_nose],
      [ u_in - tooth_d, v_catch],
      [ u_in, v_catch],
      // Right inner root fillet & bridge top face (touches component base at v = clip_t)
      [ u_in, clip_t + f_r],
      [ u_in - f_r * 0.4, clip_t + f_r * 0.4],
      [ u_in - f_r, clip_t],
      [-(u_in - f_r), clip_t],
      [-(u_in - f_r * 0.4), clip_t + f_r * 0.4],
      [-u_in, clip_t + f_r],
      // Left tooth mirror
      [-u_in, v_catch],
      [-(u_in - tooth_d), v_catch],
      [-(u_in - tooth_d), v_nose],
      [-u_in, v_ramp],
      [-u_in, v_end - 0.4],
      // Left leg outer contour mirror
      [-(u_in  + 0.3), v_end],
      [-(u_out - 0.5), v_end],
      [-u_out, v_end - 0.6],
      [-u_out, c_out]
    ]);
}

// ------------------------------------------------------------------ Printable Parts

module carrier_part() {
  // Monolithic 1-piece PETG carrier in print frame:
  //   PSU bay at psu_cy (-96.0), Moes bay at moes_cy (+92.0), central bolt hub at (0, 0).
  //   Total print envelope: 222.4 x 245.1 mm (fits straight on 256 x 256 mm P2S plate).
  psu_bay_x  = psu_len + 2 * wall_t;   // 222.4 mm
  psu_bay_y  = psu_w + 2 * wall_t;     // 60.2 mm
  moes_bay_x = moes_len + 2 * wall_t;  // 97.8 mm
  moes_bay_y = moes_w + 2 * wall_t;    // 47.6 mm
  psu_arm_y  = psu_cy + psu_w / 2 + wall_t / 2;
  psu_tab_y  = psu_cy + psu_w / 2 + wall_t + 3.4;  // clear of pocket wall, fused to outer frame

  difference() {
    union() {
      // 1) PSU bay outer frame (4.0 mm) with central ceiling ventilation cutout
      linear_extrude(height = floor_t)
        difference() {
          translate([0, psu_cy])
            rounded_rect_2d(psu_bay_x, psu_bay_y, 4.0);
          translate([0, psu_cy])
            rounded_rect_2d(156.0, 32.0, 6.0);
        }

      // 2) Moes bay outer frame (4.0 mm) with ceiling ventilation cutout
      linear_extrude(height = floor_t)
        difference() {
          translate([0, moes_cy])
            rounded_rect_2d(moes_bay_x, moes_bay_y, 4.0);
          translate([0, moes_cy])
            rounded_rect_2d(62.0, 22.0, 5.0);
        }

      // 3) Open X-truss, central bolt hub (h = 7.0 mm) & WAGO end-tie struts (h = 4.0 mm)
      linear_extrude(height = floor_t) {
        bar_2d([-54.0, 60.5], [-44.0, 69.9], 10.0);
        bar_2d([-47.0, 60.5], [-26.0, 64.0], 9.0);
        bar_2d([-54.0, 12.5], [-11.0, 12.5], 8.0);
      }
      wago_dock_body();
      linear_extrude(height = hub_h) {
        circle(d = hub_d, $fn = 48);
        // Cable-saddle support tabs (Hub-Right 24 V bypass, Hub-Left center drop, PSU corners)
        translate([ 19.5,   0.0]) rounded_rect_2d(12.0, 15.0, 3.0);
        translate([-19.5,   4.0]) rounded_rect_2d(12.0, 14.0, 3.0);
        for (sx = [-1, 1]) {
          // Twin North arms tying hub to PSU bay
          bar_2d([sx * 6.0, -8.0], [sx * 54.0, psu_arm_y], 12.0);
          translate([sx * 100.0, psu_tab_y]) rounded_rect_2d(14.0, 11.0, 2.5);
          // Twin South arms tying hub to Moes bay
          bar_2d([sx * 5.0,  8.0], [sx * 28.0, moes_cy - moes_w / 2 - wall_t / 2], 10.0);
        }
      }

      // 3b) 12 integrated snap-in PETG cable saddles (230 V, 24 V PSU->Moes, 3-wire LED->center)
      for (sx = [-1, 1]) {
        ang_n = sx > 0 ? atan2(psu_arm_y + 8.0, 54.0 - 6.0) : atan2(psu_arm_y + 8.0, -54.0 + 6.0);
        ang_s = sx > 0 ? atan2(69.9 - 8.0, 28.0 - 5.0) : atan2(69.9 - 8.0, -28.0 + 5.0);
        cable_saddle([sx * 18.5, -23.8], ang_n);
        cable_saddle([sx * 45.4, -57.7], ang_n);
        cable_saddle([sx * 100.0, psu_tab_y + 0.5], 0.0);
        cable_saddle([sx * 12.4,  27.8], ang_s);
        cable_saddle([sx * 22.9,  56.3], ang_s);
      }
      cable_saddle([ 19.5, 0.0], 90.0, len_s = 12.0);  // Hub-Right 24 V bypass saddle
      cable_saddle([-19.5, 4.0], 90.0, len_s = 11.0);  // Hub-Left center-drop saddle

      // 4) Corner locating L-guides around PSU & Moes pockets (clear of snap clip zones)
      pocket_corner_guides(0, psu_cy,  psu_len,  psu_w,  arm_x = 22.0, arm_y = 10.0);
      pocket_corner_guides(0, moes_cy, moes_len, moes_w, arm_x = 14.0, arm_y = 8.0);

      // 5) 4x PSU snap-window towers at solid (INPUT)/(OUTPUT) border zones (x = +-79 mm)
      for (sx = [-1, 1], sy = [-1, 1]) {
        snap_tower_body(sx * psu_strap_x, psu_cy + sy * (psu_w / 2 + wall_t / 2), sy, psu_tower_h);
      }

      // 6) 2x Moes snap-window towers at x = 0
      for (sy = [-1, 1]) {
        snap_tower_body(0, moes_cy + sy * (moes_w / 2 + wall_t / 2), sy, moes_tower_h);
      }
    }

    // Subtract AFTER union:
    // 1) Recess PSU & Moes pocket floors to shelf_t = 1.2 mm
    translate([0, psu_cy, shelf_t])
      linear_extrude(height = hub_h - shelf_t + eps)
        square([psu_len, psu_w], center = true);
    translate([0, moes_cy, shelf_t])
      linear_extrude(height = hub_h - shelf_t + eps)
        square([moes_len, moes_w], center = true);

    // 2) Recessed 45-deg countersunk hub socket at (0, 0) matching hub_cup_part()
    hub_socket_cut();

    // 3) Bridged snap-window cutouts through all 6 towers
    for (sx = [-1, 1], sy = [-1, 1]) {
      snap_tower_cut(sx * psu_strap_x, psu_cy + sy * (psu_w / 2 + wall_t / 2), psu_win_z0, psu_win_z1);
    }
    for (sy = [-1, 1]) {
      snap_tower_cut(0, moes_cy + sy * (moes_w / 2 + wall_t / 2), moes_win_z0, moes_win_z1);
    }

    // 5) Detent notch inside -U dovetail rail for clip_wago
    wago_dock_cut();
  }
}

module clip_psu_part() {
  snap_clip_part(psu_w, psu_h, psu_win_z1, psu_leg_t, psu_tooth_d);
}

module clip_moes_part() {
  snap_clip_part(moes_w, moes_h, moes_win_z1, moes_leg_t, moes_tooth_d);
}

module clip_wago_part() {
  // Support-free flat-printed 39.8-deg dovetail keeper bar locking all 3 WAGO 221-412 units.
  slope = 2.0 / wago_track_h;
  u_bot = 23.35;
  c_ef  = 0.30;
  u_top = u_bot - (wago_clip_h - c_ef) * slope;

  module nib_slice(dx) {
    linear_extrude(height = 0.04, center = true)
      polygon([
        [20.2,              0.0],
        [u_bot - c_ef + dx, 0.0],
        [u_bot + dx,        c_ef],
        [u_top + dx,        wago_clip_h],
        [20.2,              wago_clip_h]
      ]);
  }

  difference() {
    union() {
      translate([0, wago_clip_len / 2, 0])
        rotate([90, 0, 0])
          linear_extrude(height = wago_clip_len)
            polygon([
              [-(u_bot - c_ef), 0.0],
              [ (u_bot - c_ef), 0.0],
              [ u_bot,          c_ef],
              [ u_top,          wago_clip_h],
              [-u_top,          wago_clip_h],
              [-u_bot,          c_ef]
            ]);

      // Compliant click nib on +X bevel (aligns with -U rail detent notch when rotated -90 deg)
      hull() {
        translate([0, -5.2, 0]) rotate([90, 0, 0]) nib_slice(0.0);
        translate([0, -4.2, 0]) rotate([90, 0, 0]) nib_slice(0.85);
      }
      hull() {
        translate([0, -4.2, 0]) rotate([90, 0, 0]) nib_slice(0.85);
        translate([0, -2.8, 0]) rotate([90, 0, 0]) nib_slice(0.85);
      }
      hull() {
        translate([0, -2.8, 0]) rotate([90, 0, 0]) nib_slice(0.85);
        translate([0, -1.8, 0]) rotate([90, 0, 0]) nib_slice(0.0);
      }

      // Rear finger pull ear centered on -Y trailing edge
      linear_extrude(height = wago_clip_h)
        translate([0, -wago_clip_len / 2 - 1.5])
          rounded_rect_2d(10.0, 4.0, 1.0);
    }

    // Y-axis spring relief slot behind +X detent nib (leaves 1.75..3.25 mm flex beam)
    translate([18.8, -wago_clip_len / 2 - 0.1, -eps])
      cube([1.3, 9.6, wago_clip_h + 2 * eps]);
    translate([19.45, 4.0, -eps])
      cylinder(d = 1.3, h = wago_clip_h + 2 * eps, $fn = 16);
  }
}

module fit_template_part() {
  // Elevated 36.0 mm dry-fit & heatsink-positioning jig (~15 cm3 PETG, zero supports):
  //   - 1.2 mm carrier silhouette with hollow PSU, Moes, WAGO, and Ø 20.4 mm hub openings;
  //   - 4x 36.0 mm C-channel legs on PSU/Moes end walls stand on the steel pan at true height;
  //   - 6x 22.0 mm U-channel clip gauges (z = 14 mm above pan) match exact clip_psu/clip_moes overhangs;
  //   - 3x saddle/WAGO height pins (13.0 / 12.6 mm) mark lowest bus clearance over inner heatsinks.
  template_h = 1.2;
  clip_drop_h = 22.0;  // 36.0 - 22.0 = 14.0 mm above pan (4.5 mm below 18.5 mm heatsink fins)
  leg_t  = 1.2;
  wall_g = 1.1;

  module jig_c_leg(cx, cy, sx, len_y, w_x) {
    translate([cx + sx * (w_x / 2.0 - leg_t / 2.0), cy, standoff_h / 2.0])
      cube([leg_t, len_y, standoff_h], center = true);
    for (sy = [-1, 1]) {
      translate([cx, cy + sy * (len_y / 2.0 - leg_t / 2.0), standoff_h / 2.0])
        cube([w_x, leg_t, standoff_h], center = true);
    }
  }

  module jig_clip_gauge(cx, cy_out, sy, w_x, depth_y) {
    y_tab_c = cy_out + sy * (depth_y - 0.6) / 2.0;
    translate([cx, y_tab_c, template_h / 2.0])
      cube([w_x, depth_y + 0.6, template_h], center = true);
    y_face_c = cy_out + sy * (depth_y - wall_g / 2.0);
    translate([cx, y_face_c, clip_drop_h / 2.0])
      cube([w_x, wall_g, clip_drop_h], center = true);
    for (sx = [-1, 1]) {
      translate([cx + sx * (w_x / 2.0 - wall_g / 2.0), y_tab_c, clip_drop_h / 2.0])
        cube([wall_g, depth_y + 0.6, clip_drop_h], center = true);
    }
  }

  module jig_l_pin(cx, cy, arm, h_p) {
    translate([cx, cy + (arm / 2.0 - leg_t / 2.0), h_p / 2.0])
      cube([arm, leg_t, h_p], center = true);
    translate([cx - (arm / 2.0 - leg_t / 2.0), cy, h_p / 2.0])
      cube([leg_t, arm, h_p], center = true);
  }

  translate([0, 5.15, 0]) {
    linear_extrude(height = template_h)
      projection(cut = true)
        translate([0, 0, -2.0])
          carrier_part();

    // 4x 36.0 mm pan legs sitting strictly on the 3.4 mm PSU & Moes short end walls
    for (sx = [-1, 1]) {
      jig_c_leg(sx * (psu_len  / 2.0 + wall_t / 2.0), psu_cy,  sx, 18.0, wall_t);
      jig_c_leg(sx * (moes_len / 2.0 + wall_t / 2.0), moes_cy, sx, 16.0, wall_t);
    }

    // 6x 22.0 mm clip-outer-edge overhang gauges (4x PSU at +-79 mm, 2x Moes at 0 mm)
    for (sx = [-1, 1], sy = [-1, 1]) {
      jig_clip_gauge(sx * psu_strap_x, psu_cy + sy * (psu_w / 2.0 + wall_t), sy, clip_w, clip_xy_clear + psu_leg_t);
    }
    for (sy = [-1, 1]) {
      jig_clip_gauge(0.0, moes_cy + sy * (moes_w / 2.0 + wall_t), sy, clip_w, clip_xy_clear + moes_leg_t);
    }

    // 3x low-point clearance pins: N-Right saddle (13 mm), S-Left saddle (13 mm), WAGO rear wall (12.6 mm)
    jig_l_pin( 18.5, -23.8, 5.0, hub_h + 6.0);
    jig_l_pin(-12.4,  27.8, 5.0, hub_h + 6.0);
    translate([wago_cx - wago_v_outer + 1.0, wago_cy, wago_track_z1 / 2.0])
      cube([2.0, 8.0, wago_track_z1], center = true);
  }
}

module hub_cup_part() {
  // Support-free recessed M5 ceiling hub cup (prints bar-side down at z = 0).
  chamf_h = 0.8;
  z_cone0 = hub_cup_h - hub_cup_rim_h - hub_cup_cone_h;  // 21.5 mm
  z_rim0  = hub_cup_h - hub_cup_rim_h;                   // 24.0 mm

  rotate_extrude($fn = 64)
    polygon([
      [hub_cup_bore_top  / 2.0, 0.0],
      [hub_cup_od / 2.0 - chamf_h, 0.0],
      [hub_cup_od        / 2.0, chamf_h],
      [hub_cup_od        / 2.0, z_cone0],
      [hub_cup_flange_d  / 2.0, z_rim0],
      [hub_cup_flange_d  / 2.0, hub_cup_h],
      [hub_cup_id        / 2.0, hub_cup_h],
      [hub_cup_id        / 2.0, hub_cup_seat_t],
      [hub_cup_bore_seat / 2.0, hub_cup_seat_t]
    ]);
}

module hub_test_part() {
  // Dedicated fast-printing ceiling test coupon (98.5 x 68.0 x 25.0 mm):
  //   Left: Ø 68 mm ceiling flange matching carrier hub_h = 7 mm + hub_socket_cut() + twin 20 mm 230 V wire notches.
  //   Right: 1x hub_cup_part() for test-fitting M5x16 + Ø 9.8 mm washer on the ceiling before printing plate_all.
  translate([-18.0, 0, 0])
    difference() {
      union() {
        cylinder(d = 68.0, h = 3.0, $fn = 64);
        cylinder(d = hub_d, h = hub_h, $fn = 48);
      }
      hub_socket_cut();
      for (sx = [-1, 1]) {
        translate([sx * 25.5, 0, 1.5])
          cube([18.0, 20.0, 3.2], center = true);
      }
    }

  translate([34.0, 0, 0])
    hub_cup_part();
}

module standoff_part() {
  col_r    = standoff_col_d / 2;
  ceil_r   = standoff_ceil_d / 2;
  lamp_r   = standoff_lamp_d / 2;
  taper_ce = ceil_r - col_r;   // 2.0 mm (45 deg support-free chamfer)
  taper_la = lamp_r - col_r;   // 2.0 mm (45 deg support-free flare)
  z_col0   = standoff_flange_h + taper_ce;
  col_h    = standoff_h - standoff_flange_h - taper_ce - taper_la - standoff_flange_h;
  z_flare  = standoff_h - standoff_flange_h - taper_la;

  difference() {
    union() {
      cylinder(r = ceil_r, h = standoff_flange_h, $fn = 48);
      translate([0, 0, standoff_flange_h - eps])
        cylinder(r1 = ceil_r, r2 = col_r, h = taper_ce + eps, $fn = 48);
      translate([0, 0, z_col0 - eps])
        cylinder(r = col_r, h = col_h + 2 * eps, $fn = 48);
      translate([0, 0, z_flare - eps])
        cylinder(r1 = col_r, r2 = lamp_r, h = taper_la + eps, $fn = 48);
      translate([0, 0, standoff_h - standoff_flange_h])
        cylinder(r = lamp_r, h = standoff_flange_h, $fn = 48);
    }

    translate([0, 0, -eps])
      cylinder(d = standoff_bore_d, h = standoff_h + 2 * eps, $fn = 32);

    if (standoff_two_stage) {
      translate([0, 0, standoff_h - 8.5])
        cylinder(d = 8.4, h = 4.5, $fn = 6);
    }
  }
}

module plate_all_part() {
  // ALL 10 printed parts fit on ONE single Bambu Lab P2S build plate (222.4 x 245.1 mm <= 256 x 256)!
  // Shift raw carrier Y [-127.7, +117.4] by +5.15 mm so plate is centered at (0, 0).
  translate([0, 5.15, 0]) {
    carrier_part();

    // 1x recessed M5 ceiling hub cup nested in open East window (+7.5 mm Moes, +5.7 mm standoff, +5.4 mm clip_moes)
    translate([63.0, 54.0, 0])
      hub_cup_part();

    // 4x standoffs nested symmetrically beside the Moes bay & truss arms
    for (sx = [-1, 1], py = [62.0, 99.0]) {
      translate([sx * 88.0, py, 0])
        standoff_part();
    }

    // 2x PSU snap U-clips nested flat on the outer flanks clear of North truss arms
    for (sx = [-1, 1]) {
      translate([sx * 95.0, -4.0, 0])
        rotate([0, 0, sx > 0 ? 90 : -90])
          translate([0, -13.5, 0])
            clip_psu_part();
    }

    // 1x Moes snap U-clip nested flat in the right inner truss window
    translate([54.0, 10.0, 0])
      rotate([0, 0, 90])
        translate([0, -12.2, 0])
          clip_moes_part();

    // 1x WAGO 221-412 dovetail keeper nested flat between the North arms (+5.9 mm clear of PSU bay)
    translate([0.0, -54.5, 0])
      rotate([0, 0, 180])
        clip_wago_part();
  }
}

// ------------------------------------------------------------------ Assembly Mockups

module heatsink_tile_geom(lx, fin_n, cut_edges = 1) {
  wy = (fin_n - 1) * hs_fin_pitch + hs_fin_t + cut_edges * hs_cut_margin;
  y0 = -wy / 2;
  // 5-fin outer cuts keep one factory flush edge; 6-fin middle cuts have margins on both sides
  fin_y0 = cut_edges == 1 ? y0 : (y0 + hs_cut_margin);
  translate([-lx / 2, y0, 0])
    cube([lx, wy, hs_base_t]);
  for (i = [0 : fin_n - 1]) {
    fy = fin_y0 + i * hs_fin_pitch;
    translate([-lx / 2, fy, hs_base_t - eps])
      cube([lx, hs_fin_t, hs_h - hs_base_t + eps]);
  }
}

module thermal_tape_strip(lx) {
  // Centered 20 mm blue thermal tape strip (~52-67 % single-strip coverage across 38.3 / 29.8 mm rays)
  color("#2e90e8")
    translate([-(lx - 3.0) / 2, -10.0, 0])
      cube([lx - 3.0, 20.0, hs_tape_t]);
}

module place_ray(r_in, lx, fin_n, cut_edges, ang_deg) {
  rotate([0, 0, ang_deg])
    translate([r_in + lx / 2, 0, 0]) {
      thermal_tape_strip(lx);
      color("#22262b")
        translate([0, 0, hs_tape_t])
          heatsink_tile_geom(lx, fin_n, cut_edges = cut_edges);
    }
}

module place_strip_xy(cx, cy, lx, fin_n, cut_edges, ang_deg = 0) {
  translate([cx, cy, 0])
    rotate([0, 0, ang_deg]) {
      thermal_tape_strip(lx);
      color("#22262b")
        translate([0, 0, hs_tape_t])
          heatsink_tile_geom(lx, fin_n, cut_edges = cut_edges);
    }
}

module heatsink_array_geom() {
  // Exact 6x 16-fin tiles -> 24 rays (5+6+5 split, 0 % scrap):
  //   - 4 tiles ripped lengthwise twice (5+6+5 fins) -> 8x 5-fin + 4x 6-fin full (100.3 mm) rays
  //   - 2 tiles halved crosswise (49.5 mm) + ripped twice -> 8x 5-fin + 4x 6-fin short (49.5 mm) rays

  // === OUTER 360-DEG RING: 12 FULL-LENGTH (100.3 mm) RAYS ===
  place_ray(130.0, hs_l, 6, 2,  90.0);   // N center (6-fin, behind PSU)
  place_ray(124.0, hs_l, 6, 2, 270.0);   // S center (6-fin, behind Moes)
  place_ray(128.0, hs_l, 6, 2,   0.0);   // E center (6-fin)
  place_ray(128.0, hs_l, 6, 2, 180.0);   // W center (6-fin)
  place_ray(129.0, hs_l, 5, 1, 250.0);   // SSW (5-fin, behind Moes left)
  place_ray(129.0, hs_l, 5, 1, 290.0);   // SSE (5-fin, behind Moes right)
  place_ray(129.0, hs_l, 5, 1,  20.0);   // ENE (5-fin)
  place_ray(129.0, hs_l, 5, 1, -20.0);   // ESE (5-fin)
  place_ray(129.0, hs_l, 5, 1, 160.0);   // WNW (5-fin)
  place_ray(129.0, hs_l, 5, 1, 200.0);   // WSW (5-fin)
  place_ray( 82.5, hs_l, 5, 1, 222.5);   // SW diagonal (5-fin, flanks Moes toward 225 standoff)
  place_ray( 82.5, hs_l, 5, 1, 317.5);   // SE diagonal (5-fin, flanks Moes toward 315 standoff)

  // === INNER HOTSPOT (39 x 66 mm center wire-hole window) + NORTH CORNERS: 12 SHORT (49.5 mm) RAYS ===
  place_strip_xy(0.0,  48.0, hs_half_l, 5, 1, 0.0);  // Inner N horizontal (clears +-23 mm Y hole offset)
  place_strip_xy(0.0, -48.0, hs_half_l, 5, 1, 0.0);  // Inner S horizontal (clears +-23 mm Y hole offset)
  place_ray( 19.5, hs_half_l, 6, 2,   0.0);  // Inner E (6-fin)
  place_ray( 19.5, hs_half_l, 6, 2, 180.0);  // Inner W (6-fin)
  place_ray( 74.0, hs_half_l, 5, 1,  21.0);  // Mid ENE (5-fin, under PSU E flank)
  place_ray( 74.0, hs_half_l, 5, 1, 159.0);  // Mid WNW (5-fin, under PSU W flank)
  place_ray( 74.0, hs_half_l, 5, 1, -19.5);  // Mid ESE (5-fin)
  place_ray( 74.0, hs_half_l, 5, 1, 199.5);  // Mid WSW (5-fin)
  place_ray(147.0, hs_half_l, 5, 1,  71.5);  // NNE (5-fin, behind PSU)
  place_ray(147.0, hs_half_l, 5, 1, 108.5);  // NNW (5-fin, behind PSU)
  place_ray(168.0, hs_half_l, 6, 2,  56.0);  // NE outer corner (6-fin)
  place_ray(168.0, hs_half_l, 6, 2, 124.0);  // NW outer corner (6-fin)
}

module lamp_pan_geom() {
  wall_t_diff = 2.0;
  bevel  = 2.5;

  color("#e8ecef")
    difference() {
      union() {
        translate([0, 0, -lamp_pan_t])
          cylinder(d = lamp_od, h = lamp_pan_t, $fn = 72);
        translate([0, 0, -lamp_rim_h])
          linear_extrude(height = lamp_rim_h)
            difference() {
              circle(d = lamp_od, $fn = 72);
              circle(d = lamp_flat_od, $fn = 72);
            }
      }
      translate([0, 0, -lamp_pan_t - eps])
        cylinder(d = lamp_center_d, h = lamp_pan_t + 2 * eps, $fn = 32);
      for (a = [45, 135, 225, 315]) {
        rotate([0, 0, a])
          translate([lamp_mount_r, 0, -lamp_pan_t - eps])
            cylinder(d = standoff_bore_d, h = lamp_pan_t + 2 * eps, $fn = 24);
      }
    }

  color("#f2b850")
    for (x = [-205.0 : 11.0 : 205.0]) {
      avail = sqrt(max(0, 218.0 * 218.0 - x * x));
      strip_len = floor((2 * avail) / 25.0) * 25.0;
      if (strip_len >= 125.0) {
        if (abs(x) < 12.0) {
          translate([x, 110.0, -lamp_pan_t - 1.2])
            cube([10.0, 175.0, 1.2], center = true);
          translate([x, -110.0, -lamp_pan_t - 1.2])
            cube([10.0, 175.0, 1.2], center = true);
        } else {
          translate([x, 0, -lamp_pan_t - 1.2])
            cube([10.0, strip_len, 1.2], center = true);
        }
      }
    }

  diff_top = -(lamp_rim_h - 2.0);
  diff_h   = lamp_total_h + diff_top;
  color([0.96, 0.97, 0.99, 0.35])
    translate([0, 0, -lamp_total_h])
      difference() {
        union() {
          cylinder(d1 = lamp_od - 2 * bevel, d2 = lamp_od, h = bevel, $fn = 72);
          translate([0, 0, bevel - eps])
            cylinder(d = lamp_od, h = diff_h - bevel + eps, $fn = 72);
        }
        translate([0, 0, wall_t_diff])
          cylinder(d = lamp_od - 2 * wall_t_diff, h = diff_h, $fn = 72);
      }
}

module psu_mockup() {
  z_top = standoff_h - shelf_t;
  z_bot = z_top - 27.3;
  color("#6d7176")
    translate([-107.0, psu_assy_y - 52.3 / 2, z_bot])
      cube([214.0, 52.3, 27.3]);
  color("#cfd6dc") {
    translate([-105.0, psu_assy_y - 14.0, z_bot + 6.0])
      cube([16.0, 28.0, 15.0]);
    translate([89.0, psu_assy_y - 10.0, z_bot + 6.0])
      cube([16.0, 20.0, 15.0]);
  }
}

module moes_mockup() {
  z_top = standoff_h - shelf_t;
  z_bot = z_top - moes_h;
  color("#f2f4f7")
    translate([-45.0, moes_assy_y - 20.0, z_bot])
      cube([90.0, 40.0, moes_h]);
}

module wago_mockup() {
  z_ceil = standoff_h - wago_floor_t;
  step_u = wago_slot_w + wago_div_t;
  v_mid  = (wago_back_t - wago_front_t) / 2.0;
  for (i = [0 : wago_n - 1]) {
    y_slot = -wago_cy - (i - (wago_n - 1) / 2) * step_u;
    color([0.76, 0.79, 0.83, 0.55])
      translate([wago_cx + v_mid - wago_d / 2, y_slot - wago_w / 2, z_ceil - 6.5])
        cube([wago_d, wago_w, 6.5]);
    color("#f26d21")
      translate([wago_cx + v_mid - 7.0, y_slot - 6.0, z_ceil - wago_h])
        cube([14.0, 12.0, 1.8]);
  }
}

module assembly_geom() {
  lamp_pan_geom();
  heatsink_array_geom();

  // 4 PETG standoffs at R = 200 mm (45, 135, 225, 315 deg)
  color("#3d7ea6")
    for (a = [45, 135, 225, 315]) {
      rotate([0, 0, a])
        translate([lamp_mount_r, 0, standoff_h])
          rotate([180, 0, 0])
            standoff_part();
    }

  // Monolithic 1-piece PETG ceiling carrier + recessed hub_cup + WAGO keeper flipped ceiling-side-up
  translate([0, 0, standoff_h])
    rotate([180, 0, 0]) {
      color("#3d7ea6")
        carrier_part();
      color("#2c5d7c")
        translate([0, 0, -hub_cup_protrude])
          hub_cup_part();
      color("#2c5d7c")
        translate([wago_cx + 1.0, wago_cy, wago_track_z0 + 0.15])
          rotate([0, 0, -90])
            clip_wago_part();
    }

  // Side-printed snap-fit PETG U-clips snapped onto carrier windows
  color("#2c5d7c") {
    for (sx = [-1, 1]) {
      translate([sx * psu_strap_x, psu_assy_y, standoff_h - shelf_t - psu_h - clip_t])
        rotate([90, 0, 90])
          translate([0, 0, -clip_w / 2])
            clip_psu_part();
    }
    translate([0, moes_assy_y, standoff_h - shelf_t - moes_h - clip_t])
      rotate([90, 0, 90])
        translate([0, 0, -clip_w / 2])
          clip_moes_part();
  }

  psu_mockup();
  moes_mockup();
  wago_mockup();

  // M5x16 Phillips bolt + Ø 9.8 x 1.0 mm washer seated inside recessed hub_cup (engages steel bar 7.2 mm)
  color("#c8ced6") {
    z_seat = standoff_h + hub_cup_protrude - hub_cup_seat_t;  // 50.0 mm
    translate([0, 0, z_seat - 1.0])
      cylinder(d = 9.8, h = 1.0, $fn = 32);
    translate([0, 0, z_seat - 1.0 - 3.2])
      cylinder(d = 9.0, h = 3.2, $fn = 32);
    translate([0, 0, z_seat - 1.0])
      cylinder(d = 5.0, h = 16.0, $fn = 24);
  }
}

module section_geom() {
  // Cut along x = 0 keeping x <= 0 so the +X side camera shows the recessed hub_cup + M5x16
  // bolt, Moes snap-fit U-clip, WAGO 221-412 dock, PSU at +Y,
  // all 4 Y-axis sunburst heatsinks, straight 54 mm lamp walls, and 90.0 mm drop.
  intersection() {
    assembly_geom();
    translate([-300, -300, -100])
      cube([300, 600, 200]);
  }
}

// ------------------------------------------------------------------ Dispatch

if (part == "carrier") {
  carrier_part();
} else if (part == "hub_cup") {
  hub_cup_part();
} else if (part == "hub_test") {
  hub_test_part();
} else if (part == "clip_psu") {
  clip_psu_part();
} else if (part == "clip_moes") {
  clip_moes_part();
} else if (part == "clip_wago") {
  clip_wago_part();
} else if (part == "standoff") {
  standoff_part();
} else if (part == "plate_all") {
  plate_all_part();
} else if (part == "fit_template") {
  fit_template_part();
} else if (part == "assembly") {
  assembly_geom();
} else if (part == "section") {
  section_geom();
} else {
  assert(false, str("Unknown part: ", part));
}
