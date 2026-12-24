// Parametric ultra-low-profile 3-wire snap-in cable channel for LedLamp.
//
// Sized for 3x 1.5 mm2 insulated wires (OD 2.70 mm each) inside a <= 9.15 mm gap
// between COB LED strips, mounted flat with liquid nails on the bottom face:
//   - Outer envelope: 8.96 mm wide (56 x 0.16 mm layers < 9.15 mm) x 4.52 mm tall.
//   - Print orientation: laid flat on the continuous 0.64 mm left spine (Z = 0..8.96 mm),
//     zero supports, zero overhangs > 45 deg, continuous XY perimeters along the bend arm.
//   - Retention: full-width segmented 10 mm G-shaped snap hooks (ending flush at 8.96 mm)
//     at ~25 mm pitch + continuous 0.48 mm right retaining curb with 45-deg entry funnel.
//
// Render any part or preview:
//   Prints\tools\scad_render.ps1 LedLamp\cable_channel\cable_channel.scad -Part <name>
//   Printable parts: fit_test, channel_240, flex_side_200
//   Preview views:   assembly, section, flex_assembly, flex_section

include <BOSL2/std.scad>

part = "assembly";

/* [Length & snap selection] */
// Channel length along Y in mm (clip count auto-scales at ~clip_pitch intervals).
channel_len = 240.0;
// Snap preset for fit_test and channel_240: "soft", "medium", or "firm".
snap_preset = "medium";

/* [Wire & channel dimensions (mm)] */
wire_d        = 2.70;
wire_count    = 3;
channel_w     = 8.96;  // exact 56 x 0.16 mm layers; 0.19 mm under 9.15 mm gap limit
floor_t       = 0.84;  // 2 x 0.42 mm walls in print orientation; flat bottom for adhesive
left_wall_t   = 0.64;  // 4 x 0.16 mm horizontal bottom layers on bed
cavity_h      = 2.84;  // wire_d + 0.14 mm vertical slide clearance
arm_t         = 0.84;  // 2 x 0.42 mm solid Arachne wall passes along flex arm
channel_h     = floor_t + cavity_h + arm_t;  // 4.52 mm total height

/* [Internal gussets & retaining curb (mm)] */
root_fillet        = 0.68;  // 45-deg stress-relief gussets at both left spine corners
curb_h             = 0.48;  // right retaining curb height above floor_t
curb_flat_x        = 0.48;  // 3 x 0.16 mm top layers on right curb
curb_outer_chamfer = 0.16;  // 45-deg entry bevel on outer top-right corner of curb

/* [Segmented G-clips & full-width hook geometry (mm)] */
clip_pitch    = 25.0;  // nominal center-to-center spacing along Y
clip_len      = 10.0;  // width of each G-clip segment along Y
hook_in_x     = 8.72;  // inner hook apex X (shifted outward along Wire 3 shoulder)
hook_flat_x   = 0.08;  // apex flat before 0.16 mm 45-deg entry bevel to channel_w

/* [Test coupons & build-plate layout (mm)] */
coupon_len    = 24.0;
plate_spacing = 14.0;
gap_envelope_w = 9.15;

/* [Flexible 3-channel side-wall strip (mm)] */
flex_len         = 200.0; // curved lamp skirt run length
flex_spine_t     = 0.64;  // 4 x 0.16 mm layers continuous flexible ribbon
flex_slot_w      = 2.82;  // wire_d + 0.12 mm per independent channel
flex_leg_t       = 0.80;  // 2 solid Arachne perimeters per spring leg (firmer hold)
flex_ch_gap      = 0.96;  // flex clearance gap between adjacent channels
flex_pedestal_w  = 1.50;  // raised center wire seat (0.66 mm relief slots on sides)
flex_seat_z      = 2.72;  // 17 x 0.16 mm layers -> 4.48 mm effective leg length
flex_barb_in     = 0.52;  // inward barb per side -> 1.78 mm throat (0.92 mm lock)
flex_barb_z0     = 4.60;  // 45-deg inward barb ramp starts here -> 5.12 mm
flex_barb_flat_z = 0.16;  // 1 crisp layer at barb apex (5.12..5.28 mm)
flex_top_z       = 6.08;  // 38 x 0.16 mm total height
flex_funnel_dx   = 0.60;  // 36.9-deg outer entry funnel (2.98 mm mouth, 0.72 mm top cap)
flex_clip_len    = 6.0;   // vertebra block length along Y (13.4 mm open flex gaps)
flex_clip_pitch  = 20.0;  // nominal spacing along 200 mm curve
lamp_skirt_h     = 18.0;  // steel lamp skirt width for preview reference

$fn = 48;

// Derived cross-section constants in mounted coordinates (X_m in [0, channel_w], Z_m in [0, channel_h]).
ceil_z       = floor_t + cavity_h;
curb_z       = floor_t + curb_h;
x_curb       = channel_w - curb_flat_x;
curb_ramp_x0 = x_curb - curb_h;

// Derived constants for flexible 3-channel side-wall strip.
flex_ch_w     = flex_slot_w + 2.0 * flex_leg_t;                              // 4.42 mm
flex_ch_pitch = flex_ch_w + flex_ch_gap;                                     // 5.38 mm
flex_total_w  = wire_count * flex_ch_w + (wire_count - 1) * flex_ch_gap;     // 15.18 mm
flex_wire_z   = flex_seat_z + wire_d / 2.0;                                  // 4.07 mm

// Wire center coordinates in mounted frame (seated against floor_t and spine fillet).
wire_r       = wire_d / 2.0;
wire_z0      = floor_t + wire_r;
wire_x0      = left_wall_t + wire_r + 0.01;
wire_pitch_x = wire_d + 0.01;

// Deep full-width snap hook presets against Wire 3 centered at (7.42, 2.19) and curb (8.48, 1.32):
//   soft:   drop = 0.80 mm -> hook_z = 2.88 mm, vertical throat = 1.56 mm
//   medium: drop = 0.94 mm -> hook_z = 2.74 mm (+0.32 mm = 2 layers deeper), throat = 1.42 mm
//   firm:   drop = 1.04 mm -> hook_z = 2.64 mm, vertical throat = 1.32 mm
function snap_hook_drop(preset) =
  preset == "soft"   ? 0.80 :
  preset == "medium" ? 0.94 :
  preset == "firm"   ? 1.04 :
  assert(false, str("Unknown snap_preset: ", preset));

function clip_centers(len, eff_clip, flush_ends = true) =
  flush_ends
    ? let(
        span   = len - eff_clip,
        n_gaps = max(1, round(span / clip_pitch)),
        step   = span / n_gaps
      )
      [for (i = [0 : n_gaps]) eff_clip / 2.0 + i * step]
    : let(n = max(1, round(len / clip_pitch)), step = len / n)
      [for (i = [0 : n - 1]) (i + 0.5) * step];

function base_profile_2d() = [
  [0, 0],
  [channel_w, 0],
  [channel_w, curb_z - curb_outer_chamfer],
  [channel_w - curb_outer_chamfer, curb_z],
  [x_curb, curb_z],
  [curb_ramp_x0, floor_t],
  [left_wall_t + root_fillet, floor_t],
  [left_wall_t, floor_t + root_fillet],
  [left_wall_t, channel_h],
  [0, channel_h]
];

function clip_arm_profile_2d(hook_drop) =
  let(
    hook_z       = ceil_z - hook_drop,
    hook_ramp_x0 = hook_in_x - hook_drop,
    hook_out_x   = hook_in_x + hook_flat_x,
    entry_bevel  = channel_w - hook_out_x,
    tip_z        = hook_z + entry_bevel
  )
  assert(hook_out_x < channel_w, str("Hook flat exceeds channel_w: ", hook_out_x))
  assert(tip_z < channel_h - 0.50, str("Hook tip leaves outer wall too thin: ", tip_z))
  [
    [0, ceil_z - root_fillet],
    [left_wall_t, ceil_z - root_fillet],
    [left_wall_t + root_fillet, ceil_z],
    [hook_ramp_x0, ceil_z],
    [hook_in_x, hook_z],
    [hook_out_x, hook_z],
    [channel_w, tip_z],
    [channel_w, channel_h],
    [0, channel_h]
  ];

// Extrude a 2D (x_m, z_m) profile cleanly along Y_m in [y0, y0 + depth].
module extrude_along_y(y0, depth) {
  translate([0, y0 + depth, 0])
    rotate([90, 0, 0])
      linear_extrude(height = depth, convexity = 4)
        children();
}

// Support-free 45-deg V-notches on the Y_m = 0 floor face (1 = soft, 2 = medium, 3 = firm).
module floor_id_notches(count) {
  xs = [2.6, 4.4, 6.2];
  w_half = 0.6;
  depth  = 0.6;
  for (i = [0 : count - 1]) {
    cx = xs[i];
    translate([0, 0, -0.1])
      linear_extrude(height = floor_t + 0.2)
        polygon([
          [cx - w_half, -0.05],
          [cx,           depth],
          [cx + w_half, -0.05]
        ]);
  }
}

// Mounted upright channel: X_m in [0, channel_w], Y_m in [0, len], Z_m in [0, channel_h].
module channel_mounted(len, preset, id_notches = 0, flush_ends = true) {
  eff_clip_len = min(clip_len, len - 4.0);
  assert(len >= eff_clip_len + 4.0, str("Channel too short for clips: ", len));
  hook_drop = snap_hook_drop(preset);
  centers = clip_centers(len, eff_clip_len, flush_ends);

  difference() {
    union() {
      extrude_along_y(0, len)
        polygon(base_profile_2d());

      for (cy = centers) {
        extrude_along_y(cy - eff_clip_len / 2.0, eff_clip_len)
          polygon(clip_arm_profile_2d(hook_drop));
      }
    }

    if (id_notches > 0)
      floor_id_notches(id_notches);
  }
}

// Print orientation: laid flat on left spine (X_m = 0 -> Z_p = 0), centered at X = 0, Y = 0.
module channel_printable(len, preset, id_notches = 0, flush_ends = true) {
  translate([channel_h / 2.0, -len / 2.0, 0])
    rotate([0, -90, 0])
      channel_mounted(len, preset, id_notches, flush_ends);
}

// Preview helper: 3x 1.5 mm2 insulated wires (OD 2.70 mm) at given X positions and Z center.
module preview_wires_at(xs, z_c, y0, len) {
  wire_colors = [
    [0.85, 0.22, 0.18, 0.95],  // +24 V (red)
    [0.92, 0.64, 0.16, 0.95],  // WW -  (warm amber)
    [0.18, 0.52, 0.88, 0.95]   // CW -  (cool blue)
  ];
  for (i = [0 : len(xs) - 1]) {
    color(wire_colors[i])
      translate([xs[i], y0 + len, z_c])
        rotate([90, 0, 0])
          cylinder(d = wire_d, h = len, $fn = 48);
  }
}

module preview_wires(y0, len) {
  xs = [for (i = [0 : wire_count - 1]) wire_x0 + i * wire_pitch_x];
  preview_wires_at(xs, wire_z0, y0, len);
}

/* --- Flexible 3-separate-channel side-wall strip --- */

function flex_pedestal_2d() = [
  [-flex_pedestal_w / 2.0, 0],
  [ flex_pedestal_w / 2.0, 0],
  [ flex_pedestal_w / 2.0, flex_seat_z],
  [-flex_pedestal_w / 2.0, flex_seat_z]
];

function flex_right_leg_2d() =
  let(
    x_in     = flex_slot_w / 2.0,
    x_out    = x_in + flex_leg_t,
    x_barb   = x_in - flex_barb_in,
    z_barb1  = flex_barb_z0 + flex_barb_in,
    z_barb2  = z_barb1 + flex_barb_flat_z,
    x_funnel = x_barb + flex_funnel_dx
  )
  assert(x_funnel < x_out - 0.45, str("Top cap too narrow: ", x_out - x_funnel))
  assert(z_barb2 < flex_top_z - 0.20, str("Entry funnel too short: ", flex_top_z - z_barb2))
  [
    [x_in,     0],
    [x_out,    0],
    [x_out,    flex_top_z],
    [x_funnel, flex_top_z],
    [x_barb,   z_barb2],
    [x_barb,   z_barb1],
    [x_in,     flex_barb_z0]
  ];

function flex_clip_centers(len) =
  let(
    span   = len - flex_clip_len,
    n_gaps = max(1, round(span / flex_clip_pitch)),
    step   = span / n_gaps
  )
  [for (i = [0 : n_gaps]) flex_clip_len / 2.0 + i * step];

// Flexible 3-channel strip centered at X = 0, Y in [-len/2, +len/2], flat back at Z = 0.
module flex_channel(len) {
  assert(len >= flex_clip_len + 4.0, str("Flex channel too short: ", len));
  centers = flex_clip_centers(len);

  union() {
    translate([-flex_total_w / 2.0, -len / 2.0, 0])
      cube([flex_total_w, len, flex_spine_t]);

    for (cy = centers) {
      y0 = cy - len / 2.0 - flex_clip_len / 2.0;
      extrude_along_y(y0, flex_clip_len)
        for (i = [0 : wire_count - 1]) {
          cx = (i - 1) * flex_ch_pitch;
          translate([cx, 0]) {
            polygon(flex_pedestal_2d());
            polygon(flex_right_leg_2d());
            scale([-1, 1]) polygon(flex_right_leg_2d());
          }
        }
    }
  }
}

module part_fit_test() {
  channel_printable(coupon_len, snap_preset, id_notches = 0, flush_ends = false);
}

module part_channel_240() {
  channel_printable(channel_len, snap_preset, 0);
}

module part_flex_side_200() {
  flex_channel(flex_len);
}

module part_flex_assembly() {
  xs = [for (i = [0 : wire_count - 1]) (i - 1) * flex_ch_pitch];
  color([0.78, 0.90, 0.98, 0.55])
    flex_channel(flex_len);
  preview_wires_at(xs, flex_wire_z, -flex_len / 2.0 - 6.0, flex_len + 12.0);

  // Translucent ghost backing representing the 18 mm steel lamp side skirt.
  %translate([0, 0, -0.5])
    cube([lamp_skirt_h, flex_len + 12.0, 1.0], center = true);
}

module part_flex_section() {
  xs       = [for (i = [0 : wire_count - 1]) (i - 1) * flex_ch_pitch];
  slice_y0 = -flex_len / 2.0;
  slice_cy = slice_y0 + flex_clip_len / 2.0;

  translate([0, -slice_cy, 0]) {
    color([0.78, 0.90, 0.98, 0.70])
      intersection() {
        flex_channel(flex_len);
        translate([-flex_total_w / 2.0 - 1.0, slice_y0, -1.0])
          cube([flex_total_w + 2.0, flex_clip_len, flex_top_z + 2.0]);
      }
    preview_wires_at(xs, flex_wire_z, slice_y0 - 1.0, flex_clip_len + 2.0);
  }
}

module part_assembly() {
  translate([-channel_w / 2.0, -channel_len / 2.0, 0]) {
    color([0.78, 0.90, 0.98, 0.55])
      channel_mounted(channel_len, snap_preset, 0);
    preview_wires(-6.0, channel_len + 12.0);
  }

  // Translucent ghost guides showing the 9.15 mm gap between 2.0 mm tall COB strips.
  for (sx = [-1, 1]) {
    %translate([sx * (gap_envelope_w / 2.0 + 2.5), 0, 1.0])
      cube([5.0, channel_len + 12.0, 2.0], center = true);
  }
}

module part_section() {
  slice_y0 = 2.0;
  slice_len = 6.0;
  slice_cy = slice_y0 + slice_len / 2.0;

  translate([-channel_w / 2.0, -slice_cy, 0]) {
    color([0.78, 0.90, 0.98, 0.70])
      intersection() {
        channel_mounted(channel_len, snap_preset, 0);
        translate([-1.0, slice_y0, -1.0])
          cube([channel_w + 2.0, slice_len, channel_h + 2.0]);
      }
    preview_wires(slice_y0 - 1.0, slice_len + 2.0);
  }
}

if      (part == "fit_test")      part_fit_test();
else if (part == "channel_240")   part_channel_240();
else if (part == "flex_side_200") part_flex_side_200();
else if (part == "assembly")      part_assembly();
else if (part == "section")       part_section();
else if (part == "flex_assembly") part_flex_assembly();
else if (part == "flex_section")  part_flex_section();
else assert(false, str("Unknown part: ", part));
