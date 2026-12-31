// Parametric low-profile 3-lane interlocking cable channel with snap-on lid
// and rounded 90-degree right turn (flat in-plane).
//
// Designed for 3x 1.5 mm2 insulated wires (OD 2.70 mm each, same as LedLamp),
// mounted flat with liquid nails / double-sided tape (no screw holes):
//   - Outer closed envelope: 15.44 mm wide x 6.08 mm tall (38 x 0.16 mm layers).
//   - Three separate 3.00 mm wire lanes with 0.84 mm dividers and gentle
//     overhead-hold retaining nubs (2.64 mm throat) so wires stay put while
//     snapping the flush wrap-over lid closed.
//   - Flat floor dovetail joints (full 1.44 mm floor height, zero overhangs)
//     lock adjacent segments flush in X and Y; lid snaps securely over top.
//   - Rounded 90-degree right turn (R = 30.0 mm centerline, 10.0 mm tangent
//     stubs -> 40.0 mm reach per leg):
//       Leg 1 (to wall):   6 x 210 mm + 40 mm corner = 1300 mm
//       Leg 2 (from wall): 2 x 180 mm + 40 mm corner =  400 mm
//   - Every printable part sits flat on Z = 0 with zero supports and no
//     overhangs steeper than 45 degrees.
//
// Render any part or preview:
//   Prints\tools\scad_render.ps1 Prints\CableChannel90\cable_channel_90.scad -Part <name>
//   Printable parts: test_base_m, test_base_f, test_lid,
//                    seg_210, lid_210, seg_180, lid_180,
//                    seg_100, lid_100, seg_50, lid_50,
//                    corner_90_base, corner_90_lid, end_collar
//   Preview views:   assembly, assembly_corner, section, joint_preview

include <BOSL2/std.scad>

part = "assembly";

/* [Wire & cross-section dimensions (mm)] */
wire_d          = 2.70;  // 1.5 mm2 insulated wire OD (same as LedLamp)
wire_count      = 3;
lane_w          = 3.00;  // wire_d + 0.30 mm comfortable drop-in clearance
divider_t       = 0.84;  // 2 x 0.42 mm solid Arachne wall passes
side_wall_t     = 1.40;  // outer wall (0.92 mm solid behind 0.48 mm snap groove)
floor_t         = 1.44;  // 9 x 0.16 mm layers; rigid flat bottom + dovetail joint
cavity_h        = 3.68;  // 23 x 0.16 mm layers above floor -> wall top at 5.12 mm
div_h           = 3.20;  // divider height (top at 4.64 mm, 0.48 mm below lid ceiling)
wire_hold_nub   = 0.16;  // subtle 1-layer nub (2.68 mm throat) for overhead wiring

/* [Snap-on lid & groove geometry (mm)] */
lid_top_t       = 0.96;  // 6 x 0.16 mm layers
lid_wall_t      = 0.84;  // 2 x 0.42 mm solid Arachne wall passes (flexible skirt)
lid_gap         = 0.14;  // radial clearance between base wall and lid inner skirt
lid_chamfer     = 0.32;  // 2 x 0.16 mm 45-deg edge chamfer on visible lid top
groove_depth    = 0.48;  // 3 x 0.16 mm base outer groove depth
groove_z0       = 1.12;  // base groove bottom ramp starts (45 deg inward)
groove_flat_h   = 0.48;  // flat groove recess height
snap_preset     = "medium"; // "soft", "medium", or "firm"
lid_skirt_z0    = 0.80;  // bottom edge of lid skirt (0.80 mm reveal / pry lip)
lid_barb_flat_h = 0.32;  // 2 x 0.16 mm flat barb tip height
lid_barb_z_clr  = 0.14;  // axial gap between barb upper ramp & base catch ramp

/* [Interlocking flat dovetail joint (mm)] */
joint_len       = 6.50;  // axial tab/socket length along Y
joint_neck_w    = 5.20;  // narrow neck width at segment seam
joint_tip_w     = 8.00;  // flared dovetail tip width (14.3 deg wedge angle)
joint_taper_len = 5.50;  // length of flared taper
joint_clr_xy    = 0.15;  // per-side clearance in XY for smooth PETG press-fit
joint_clr_tip   = 0.20;  // end clearance so outer walls butt tightly flush
joint_bevel     = 0.30;  // lead-in chamfer on male tip corners / female mouth

/* [90-degree right corner & modular run lengths (mm)] */
// Mounting orientation sets corner handedness so the male/female dovetail
// polarity matches a RIGHT turn when installed:
//   "ceiling": looking UP from below, Leg 1 runs away from you to the wall -> RIGHT.
//   "wall":    looking straight AT the wall, Leg 1 runs up -> RIGHT.
mount_surface   = "ceiling"; // "ceiling" or "wall"
corner_r        = 30.0;  // centerline arc radius (>8.6x wire OD even on inner lane)
corner_stub     = 10.0;  // straight tangent stub on each end -> 40.0 mm reach
corner_slit_w   = 0.80;  // flex-relief slit width on corner lid curved skirts
corner_slit_deg = 15.0;  // angular spacing of skirt relief slits along 90 deg arc

$fn = 96;

/* --- Derived constants --- */
inner_w     = wire_count * lane_w + (wire_count - 1) * divider_t;   // 10.68 mm
base_w      = inner_w + 2.0 * side_wall_t;                          // 13.48 mm
x_base      = base_w / 2.0;                                         //  6.74 mm
wall_top_z  = floor_t + cavity_h;                                   //  5.12 mm
div_top_z   = floor_t + div_h;                                      //  4.64 mm
total_h     = wall_top_z + lid_top_t;                               //  6.08 mm
x_lid_in    = x_base + lid_gap;                                     //  6.88 mm
x_lid_out   = x_lid_in + lid_wall_t;                                //  7.72 mm
lid_w       = 2.0 * x_lid_out;                                      // 15.44 mm
lane_pitch  = lane_w + divider_t;                                   //  3.84 mm
wire_z0     = floor_t + wire_d / 2.0;                               //  2.79 mm
corner_reach = corner_r + corner_stub;                              // 40.00 mm

// Snap engagement inside base outer wall (medium = 0.24 mm -> ~3.0% PETG strain).
function snap_engage(preset) =
  preset == "soft"   ? 0.18 :
  preset == "medium" ? 0.24 :
  preset == "firm"   ? 0.30 :
  assert(false, str("Unknown snap_preset: ", preset));

engage      = snap_engage(snap_preset);
assert(engage < groove_depth - 0.10, "Snap engage leaves too little groove bottom clearance");
assert(side_wall_t - groove_depth >= 0.84, "Base wall behind groove too thin (<2 perimeters)");

// Base outer groove Z breakpoints.
groove_z1 = groove_z0 + groove_depth;   // 1.60
groove_z2 = groove_z1 + groove_flat_h;  // 2.08
groove_z3 = groove_z2 + groove_depth;   // 2.56

// Lid barb breakpoints computed so upper barb ramp clears base catch ramp by lid_barb_z_clr.
barb_x      = x_base - engage;                       // 6.50 mm (medium)
barb_protr  = x_lid_in - barb_x;                     // 0.38 mm
barb_z_top  = groove_z2 + (barb_x - (x_base - groove_depth)) - lid_barb_z_clr;
barb_z_mid1 = barb_z_top;                            // top of flat apex
barb_z_mid0 = barb_z_mid1 - lid_barb_flat_h;         // bottom of flat apex
barb_z_bot  = barb_z_mid0 - barb_protr;              // bottom of 45-deg entry ramp
barb_z_end  = barb_z_top + barb_protr;               // top of 45-deg catch ramp

assert(barb_z_bot > lid_skirt_z0 + 0.30, str("Lid barb too close to skirt bottom: ", barb_z_bot));
assert(barb_z_end < wall_top_z - 1.00, str("Lid barb too high for clean flex: ", barb_z_end));

/* --- 2D Cross-section profiles (centered at X = 0, bottom Z = 0) --- */

function right_outer_wall_2d() =
  let(x_in = inner_w / 2.0)
  [
    [x_in,                 0],
    [x_base,               0],
    [x_base,               groove_z0],
    [x_base - groove_depth, groove_z1],
    [x_base - groove_depth, groove_z2],
    [x_base,               groove_z3],
    [x_base,               wall_top_z - groove_depth],
    [x_base - groove_depth, wall_top_z],
    [x_in,                 wall_top_z],
    // Subtle overhead-hold nub on inner wall face (zero overhang: 45 deg ramp).
    [x_in,                 div_top_z - 0.16],
    [x_in - wire_hold_nub, div_top_z - 0.16 - wire_hold_nub],
    [x_in - wire_hold_nub, div_top_z - 0.32 - wire_hold_nub],
    [x_in,                 div_top_z - 0.32 - 2.0 * wire_hold_nub],
    [x_in,                 floor_t]
  ];

function divider_rib_2d(cx) =
  let(hw = divider_t / 2.0, n = wire_hold_nub, z_n = div_top_z - 0.16)
  [
    [cx - hw,     floor_t],
    [cx + hw,     floor_t],
    [cx + hw,     z_n - 0.16 - 2.0 * n],
    [cx + hw + n, z_n - 0.16 - n],
    [cx + hw + n, z_n - n],
    [cx + hw,     z_n],
    [cx + hw,     div_top_z],
    [cx - hw,     div_top_z],
    [cx - hw,     z_n],
    [cx - hw - n, z_n - n],
    [cx - hw - n, z_n - 0.16 - n],
    [cx - hw,     z_n - 0.16 - 2.0 * n]
  ];

module base_floor_2d() {
  translate([-x_base, 0])
    square([base_w, floor_t]);
}

module base_walls_2d() {
  polygon(right_outer_wall_2d());
  scale([-1, 1]) polygon(right_outer_wall_2d());
}

module base_dividers_2d() {
  for (i = [0 : wire_count - 2]) {
    cx = (i - (wire_count - 2) / 2.0) * lane_pitch;
    polygon(divider_rib_2d(cx));
  }
}

module base_profile_full_2d() {
  base_floor_2d();
  base_walls_2d();
  base_dividers_2d();
}

module base_profile_no_dividers_2d() {
  base_floor_2d();
  base_walls_2d();
}

function lid_profile_2d() =
  [
    [-x_lid_out + lid_chamfer, total_h],
    [ x_lid_out - lid_chamfer, total_h],
    [ x_lid_out,               total_h - lid_chamfer],
    [ x_lid_out,               lid_skirt_z0],
    [ x_lid_in,                lid_skirt_z0],
    [ x_lid_in,                barb_z_bot],
    [ barb_x,                  barb_z_mid0],
    [ barb_x,                  barb_z_mid1],
    [ x_lid_in,                barb_z_end],
    [ x_lid_in,                wall_top_z],
    [-x_lid_in,                wall_top_z],
    [-x_lid_in,                barb_z_end],
    [-barb_x,                  barb_z_mid1],
    [-barb_x,                  barb_z_mid0],
    [-x_lid_in,                barb_z_bot],
    [-x_lid_in,                lid_skirt_z0],
    [-x_lid_out,               lid_skirt_z0],
    [-x_lid_out,               total_h - lid_chamfer]
  ];

/* --- 2D Dovetail shape in XY plane (protruding in +Y from Y = 0) --- */

function dovetail_2d(clr_xy = 0, clr_tip = 0, mouth_flare = 0) =
  let(
    h_neck = joint_neck_w / 2.0 + clr_xy,
    h_tip  = joint_tip_w  / 2.0 + clr_xy,
    l_end  = joint_len + clr_tip,
    l_tap0 = joint_len - joint_taper_len,
    b      = joint_bevel
  )
  [
    [-(h_neck + mouth_flare), -0.02],
    [ (h_neck + mouth_flare), -0.02],
    [ h_neck,                  l_tap0],
    [ h_tip,                   l_end - b],
    [ h_tip - b,               l_end],
    [-(h_tip - b),             l_end],
    [-h_tip,                   l_end - b],
    [-h_neck,                  l_tap0]
  ];

/* --- Extrusion helpers --- */

module extrude_y(y0, len) {
  translate([0, y0 + len, 0])
    rotate([90, 0, 0])
      linear_extrude(height = len, convexity = 6)
        children();
}

// Verify arc coordinates explicitly:
// translate([r, 0, 0]) rotate([0, 0, 90]) rotate_extrude(angle = 90) translate([r, 0, 0]):
//   angle 90 deg -> local (-r, 0) -> world (0, 0) heading +Y
//   angle  0 deg -> local (0, +r) -> world (r, r) heading +X
module arc_right_90(r) {
  translate([r, 0, 0])
    rotate([0, 0, 90])
      rotate_extrude(angle = 90, convexity = 8)
        translate([r, 0, 0])
          children();
}

/* --- Straight channel segments (centered in Y: [-len/2, +len/2]) --- */
// -Y end: female dovetail pocket (optional)
// +Y end: male dovetail tab (optional)
module straight_base(len, has_female = true, has_male = true) {
  div_y0 = has_female ? (-len / 2.0 + joint_len + joint_clr_tip + 0.50) : (-len / 2.0);
  div_len = len / 2.0 - div_y0;
  assert(div_len >= 4.0, str("Segment too short for dividers + joint: ", len));

  difference() {
    union() {
      extrude_y(-len / 2.0, len)
        base_profile_no_dividers_2d();

      extrude_y(div_y0, div_len)
        base_dividers_2d();

      if (has_male) {
        translate([0, len / 2.0, 0])
          linear_extrude(height = floor_t, convexity = 4)
            polygon(dovetail_2d(clr_xy = -joint_clr_xy, clr_tip = -joint_clr_tip));
      }
    }

    if (has_female) {
      translate([0, -len / 2.0, -0.1])
        linear_extrude(height = floor_t + 0.2, convexity = 4)
          polygon(dovetail_2d(clr_xy = joint_clr_xy, clr_tip = joint_clr_tip, mouth_flare = joint_bevel));
    }
  }
}

module straight_lid_mounted(len) {
  extrude_y(-len / 2.0, len)
    polygon(lid_profile_2d());
}

// Print lid upside-down so flat visible outer cap sits directly on Textured PEI bed.
module lid_printable() {
  translate([0, 0, total_h])
    rotate([180, 0, 0])
      children();
}

/* --- Rounded 90-degree right corner (mounted frame) --- */
// Entry (-Y) end at (0, -corner_stub) heading +Y with FEMALE socket.
// Exit  (+X) end at (corner_r + corner_stub, corner_r) heading +X with MALE tab.
module corner_90_base_mounted() {
  div_start = -corner_stub + joint_len + joint_clr_tip + 0.50;
  assert(div_start < 0.0, "corner_stub too short for female dovetail + dividers");

  difference() {
    union() {
      // Entry straight stub (-Y)
      extrude_y(-corner_stub, corner_stub)
        base_profile_no_dividers_2d();
      extrude_y(div_start, -div_start)
        base_dividers_2d();

      // Smooth 90-degree right arc
      arc_right_90(corner_r)
        base_profile_full_2d();

      // Exit straight stub (+X)
      translate([corner_r, corner_r, 0])
        rotate([0, 0, -90])
          extrude_y(0, corner_stub)
            base_profile_full_2d();

      // Exit male dovetail tab (+X)
      translate([corner_r + corner_stub, corner_r, 0])
        rotate([0, 0, -90])
          linear_extrude(height = floor_t, convexity = 4)
            polygon(dovetail_2d(clr_xy = -joint_clr_xy, clr_tip = -joint_clr_tip));
    }

    // Entry female dovetail pocket (-Y)
    translate([0, -corner_stub, -0.1])
      linear_extrude(height = floor_t + 0.2, convexity = 4)
        polygon(dovetail_2d(clr_xy = joint_clr_xy, clr_tip = joint_clr_tip, mouth_flare = joint_bevel));
  }
}

module corner_90_lid_mounted() {
  difference() {
    union() {
      // Entry straight stub (-Y)
      extrude_y(-corner_stub, corner_stub)
        polygon(lid_profile_2d());

      // Smooth 90-degree right arc
      arc_right_90(corner_r)
        polygon(lid_profile_2d());

      // Exit straight stub (+X)
      translate([corner_r, corner_r, 0])
        rotate([0, 0, -90])
          extrude_y(0, corner_stub)
            polygon(lid_profile_2d());
    }

    // Flex-relief slits ONLY through the vertical skirt walls on the curved section
    // (stop below wall_top_z so the visible top cap stays 100% solid and seamless).
    for (ang = [corner_slit_deg : corner_slit_deg : 90.0 - corner_slit_deg]) {
      translate([corner_r, 0, 0])
        rotate([0, 0, 180.0 - ang])
          translate([corner_r, 0, (wall_top_z - 0.16 + lid_skirt_z0 - 0.2) / 2.0])
            cube([lid_w + 2.0, corner_slit_w, wall_top_z - lid_skirt_z0 + 0.04], center = true);
    }
  }
}

// Flush open-ended finishing collar (hides final male dovetail at Leg 2 end).
module end_collar_mounted() {
  collar_len = joint_len + 3.00;
  difference() {
    extrude_y(-collar_len / 2.0, collar_len)
      base_profile_no_dividers_2d();
    translate([0, -collar_len / 2.0, -0.1])
      linear_extrude(height = floor_t + 0.2, convexity = 4)
        polygon(dovetail_2d(clr_xy = joint_clr_xy, clr_tip = joint_clr_tip, mouth_flare = joint_bevel));
  }
}

/* --- Mounting handedness helper --- */
// For ceiling mounting (flipped 180 deg around Y onto the ceiling so adhesive
// faces UP and open slots face DOWN), local -X maps to room RIGHT (+R).
module orient_corner() {
  if (mount_surface == "ceiling")
    mirror([1, 0, 0]) children();
  else
    children();
}

/* --- Centering helper for printable corner parts --- */
module centered_xy(cx, cy) {
  translate([-cx, -cy, 0]) children();
}

/* --- Preview helpers --- */
module preview_wires_straight(y0, len) {
  wire_colors = [
    [0.85, 0.22, 0.18, 0.95],  // +24 V (red)
    [0.92, 0.64, 0.16, 0.95],  // WW -  (amber)
    [0.18, 0.52, 0.88, 0.95]   // CW -  (blue)
  ];
  for (i = [0 : wire_count - 1]) {
    wx = (i - 1) * lane_pitch;
    color(wire_colors[i])
      translate([wx, y0 + len, wire_z0])
        rotate([90, 0, 0])
          cylinder(d = wire_d, h = len, $fn = 36);
  }
}

module preview_wires_arc() {
  wire_colors = [
    [0.85, 0.22, 0.18, 0.95],
    [0.92, 0.64, 0.16, 0.95],
    [0.18, 0.52, 0.88, 0.95]
  ];
  for (i = [0 : wire_count - 1]) {
    wx = (i - 1) * lane_pitch;
    color(wire_colors[i])
      arc_right_90(corner_r)
        translate([wx, wire_z0])
          circle(d = wire_d, $fn = 24);
  }
}

/* --- Printable part dispatchers --- */
module part_test_base_m() { straight_base(30.0, has_female = false, has_male = true); }
module part_test_base_f() { straight_base(30.0, has_female = true,  has_male = false); }
module part_test_lid()    { lid_printable() straight_lid_mounted(30.0); }

module part_seg_210() { straight_base(210.0); }
module part_lid_210() { lid_printable() straight_lid_mounted(210.0); }

module part_seg_180() { straight_base(180.0); }
module part_lid_180() { lid_printable() straight_lid_mounted(180.0); }

module part_seg_100() { straight_base(100.0); }
module part_lid_100() { lid_printable() straight_lid_mounted(100.0); }

module part_seg_50()  { straight_base(50.0); }
module part_lid_50()  { lid_printable() straight_lid_mounted(50.0); }

module part_corner_90_base() {
  orient_corner()
    centered_xy((corner_reach + joint_len - x_base) / 2.0, (corner_r + x_base - corner_stub) / 2.0)
      corner_90_base_mounted();
}

module part_corner_90_lid() {
  // Rotate upside-down around X (so flat visible lid top rests on Z = 0).
  lid_printable()
    orient_corner()
      centered_xy((corner_reach - x_lid_out) / 2.0, (corner_r + x_lid_out - corner_stub) / 2.0)
        corner_90_lid_mounted();
}

module part_end_collar() { end_collar_mounted(); }

/* --- Assembly & cross-section previews --- */
module part_assembly() {
  // Show scaled-down L-shaped run: 1x seg_210 + corner_90 + 1x seg_180 + end_collar,
  // with lids partially lifted/installed to reveal internal lanes & dovetails.
  color([0.96, 0.96, 0.95, 1.0]) {
    translate([0, -corner_stub - 105.0, 0]) straight_base(210.0);
    corner_90_base_mounted();
    translate([corner_reach + 90.0, corner_r, 0])
      rotate([0, 0, -90])
        straight_base(180.0);
    translate([corner_reach + 180.0 + (joint_len + 3.00) / 2.0, corner_r, 0])
      rotate([0, 0, -90])
        end_collar_mounted();
  }

  // Wires through the visible channel
  preview_wires_straight(-corner_stub - 216.0, 216.0);
  preview_wires_arc();
  translate([corner_r, corner_r, 0])
    rotate([0, 0, -90])
      preview_wires_straight(0, 200.0);

  // Translucent lids (closed on corner & far half of Leg 2, offset upward on Leg 1)
  color([0.90, 0.94, 0.98, 0.60]) {
    translate([0, -corner_stub - 105.0, 10.0]) straight_lid_mounted(210.0);
    corner_90_lid_mounted();
    translate([corner_reach + 90.0, corner_r, 0])
      rotate([0, 0, -90])
        straight_lid_mounted(180.0);
  }
}

module part_assembly_corner() {
  color([0.96, 0.96, 0.95, 1.0]) {
    translate([0, -corner_stub - 25.0, 0]) straight_base(50.0);
    corner_90_base_mounted();
    translate([corner_reach + 25.0, corner_r, 0])
      rotate([0, 0, -90])
        straight_base(50.0);
  }
  preview_wires_straight(-corner_stub - 55.0, 55.0);
  preview_wires_arc();
  translate([corner_r, corner_r, 0])
    rotate([0, 0, -90])
      preview_wires_straight(0, 55.0);

  color([0.85, 0.92, 0.98, 0.55])
    translate([0, 0, 8.0])
      corner_90_lid_mounted();
}

module part_section() {
  slice_len = 8.0;
  color([0.96, 0.96, 0.95, 0.85])
    extrude_y(-slice_len / 2.0, slice_len)
      base_profile_full_2d();
  color([0.80, 0.89, 0.98, 0.72])
    extrude_y(-slice_len / 2.0, slice_len)
      polygon(lid_profile_2d());
  preview_wires_straight(-slice_len / 2.0 - 1.5, slice_len + 3.0);
}

module part_joint_preview() {
  color([0.96, 0.96, 0.95, 1.0])
    translate([0, -15.0, 0])
      straight_base(30.0, has_female = false, has_male = true);
  color([0.86, 0.92, 0.98, 1.0])
    translate([0, 15.0 + 4.0, 0]) // 4 mm exploded gap to show dovetail clearly
      straight_base(30.0, has_female = true, has_male = false);
}

if      (part == "test_base_m")     part_test_base_m();
else if (part == "test_base_f")     part_test_base_f();
else if (part == "test_lid")        part_test_lid();
else if (part == "seg_210")         part_seg_210();
else if (part == "lid_210")         part_lid_210();
else if (part == "seg_180")         part_seg_180();
else if (part == "lid_180")         part_lid_180();
else if (part == "seg_100")         part_seg_100();
else if (part == "lid_100")         part_lid_100();
else if (part == "seg_50")          part_seg_50();
else if (part == "lid_50")          part_lid_50();
else if (part == "corner_90_base")  part_corner_90_base();
else if (part == "corner_90_lid")   part_corner_90_lid();
else if (part == "end_collar")      part_end_collar();
else if (part == "assembly")        part_assembly();
else if (part == "assembly_corner") part_assembly_corner();
else if (part == "section")         part_section();
else if (part == "joint_preview")   part_joint_preview();
else assert(false, str("Unknown part: ", part));
