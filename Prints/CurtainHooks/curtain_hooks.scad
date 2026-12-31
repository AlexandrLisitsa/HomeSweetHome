// Parametric PETG curtain hook ("sponka" spring-clasp style) matched to
// printed 50 mm ID / 2 mm thick curtain rings (CurtainRing_hole50mm_hook7_2mm.stl).
//
// Original MakerWorld WarVad 28 mm hooks had a 1.85 mm entry throat and Ø 3.91 mm
// cavity, which could not accept the ring's 3.50 x 2.00 mm (4.03 mm diagonal)
// eyelet bridge. This model widens the top cavity to Ø 5.40 mm and the entry
// throat to ~2.60 mm while keeping the compact ~29.8 mm height, flat bed-printable
// orientation (zero supports), and locking rear-webbed clasp pocket.
//
// Render:
//   Prints/tools/scad_render.ps1 Prints/CurtainHooks/curtain_hooks.scad -Part hook
//   Prints/tools/scad_render.ps1 Prints/CurtainHooks/curtain_hooks.scad -Part assembly
//   Prints/tools/scad_render.ps1 Prints/CurtainHooks/curtain_hooks.scad -Part section
//
// Coordinates (hook part, print bed orientation):
//   X: 0 at outer left spine, +X toward clasp arm (~14.6 mm total width)
//   Y: 0 at outer bottom U-bend, +Y toward top hook crown (~29.8 mm total height)
//   Z: 0 on print bed, +Z up to hook_t = 2.60 mm

include <BOSL2/std.scad>

part = "assembly";

/* [Overall & Z Layer Dimensions (multiples of 0.16 mm after 0.20 mm first layer)] */
hook_t    = 2.60;   // total Z thickness (0.20 + 15 * 0.16)
web_t     = 0.68;   // rear catch-pocket backing web thickness (0.20 + 3 * 0.16)
arm_tip_z = 1.20;   // spring-arm Z thickness along clasp region (leaves 0.72 mm lip lock)

/* [Top Hook Head (sized for 3.50 x 2.00 mm ring eyelet bridge, Ø 7.00 mm hole)] */
cavity_d     = 5.40;  // internal hook cavity diameter (fits 4.03 mm bar diag + FDM tol)
cavity_r     = cavity_d / 2;
cavity_cx    = 5.30;
cavity_cy    = 25.00;
arch_w       = 2.10;  // top arch & tip radial width (2.10 x 2.60 -> 3.34 mm diag << Ø 7.0 hole)
arch_tip_ang = 195;   // CCW sweep from -25 deg (right root) past crown to downward beak
arch_r_mid   = cavity_r + arch_w / 2;  // 3.75 mm centerline radius

/* [Body, Spine & Catch Pocket] */
spine_w      = 2.50;  // left vertical spine width
body_w       = 11.60; // X coordinate of outer right face of catch lip
catch_w      = 1.25;  // right catch lip wall width (3 Arachne walls)
catch_y_bot  = 15.80; // bottom Y of catch lip (rounded r = 0.45 mm)
neck_p0      = [0.0, 19.15];   // left end of sloping neck top edge
neck_p1      = [7.45, 22.75];  // right end of sloping neck top edge (gives ~2.61 mm throat)
neck_t       = 2.25;  // perpendicular thickness of sloping neck bridge
web_y_bot    = catch_y_bot;
web_y_top    = 23.00; // extends smoothly inside neck so pocket backing has no gap

/* [Bottom U-Bend & Open PETG Spring Arm] */
ubend_cx       = 5.80;
ubend_cy       = 5.80;
ubend_r_out    = 5.80;  // touches Y = 0
ubend_r_in     = 3.30;  // 2.50 mm bottom wall; ~13.3 mm vertical curtain-tape opening
arm_gap        = 1.50;  // print clearance between catch lip outer face and open spring arm (>=1.35 mm at Y=16)
arm_w_base     = 2.50;  // XY width of spring arm leaving U-bend (matches ubend wall)
arm_w_tip      = 1.45;  // XY width at spring-arm tip
arm_tip_y      = 18.20; // +2.40 mm vertical overlap behind catch lip when closed
arm_z_taper_y0 = 4.50;  // Y where spring arm begins tapering down in Z
arm_z_taper_y1 = 14.50; // Y where spring arm reaches flat arm_tip_z

/* [Reference Printed Curtain Ring (CurtainRing_hole50mm_hook7_2mm.stl)] */
ring_stl      = "CurtainRing_hole50mm_hook7_2mm.stl";
ring_t        = 2.00;  // Z thickness in original STL
ring_bar_h    = 3.50;  // radial height of bottom eyelet bridge (Y = -44.5 .. -41.0)
ring_bar_ytop = -41.0; // bottom edge of Ø 7.00 mm eyelet hole in original STL

$fn = 48;
eps = 0.02;

// 2D rounded-cap arc swept along centerline radius r_mid from ang0 to ang1.
module hook_arch_2d(cx, cy, r_mid, w, ang0, ang1) {
  n = max(20, ceil(abs(ang1 - ang0) / 4));
  pts = [
    for (i = [0 : n])
      let(a = ang0 + (ang1 - ang0) * i / n)
      [cx + (r_mid + w / 2) * cos(a), cy + (r_mid + w / 2) * sin(a)],
    for (i = [n : -1 : 0])
      let(a = ang0 + (ang1 - ang0) * i / n)
      [cx + (r_mid - w / 2) * cos(a), cy + (r_mid - w / 2) * sin(a)]
  ];
  union() {
    polygon(pts);
    // Semicircular tip cap at ang1
    translate([cx + r_mid * cos(ang1), cy + r_mid * sin(ang1)])
      circle(r = w / 2);
  }
}

// Lower U-bend on the left/bottom side up to the straight vertical spine.
module bottom_ubend_2d() {
  ang0 = 180;
  ang1 = 348;
  n = 36;
  pts = [
    for (i = [0 : n])
      let(a = ang0 + (ang1 - ang0) * i / n)
      [ubend_cx + ubend_r_out * cos(a), ubend_cy + ubend_r_out * sin(a)],
    for (i = [n : -1 : 0])
      let(a = ang0 + (ang1 - ang0) * i / n)
      [ubend_cx + ubend_r_in * cos(a), ubend_cy + ubend_r_in * sin(a)]
  ];
  polygon(pts);
}

// Main full-height body (2.60 mm Z): spine, sloping neck, top hook arch, catch lip, bottom U-bend.
module hook_body_full_2d() {
  dx = neck_p1[0] - neck_p0[0];
  dy = neck_p1[1] - neck_p0[1];
  L  = norm([dx, dy]);
  nx = dy / L;
  ny = -dx / L;

  b0 = [neck_p0[0] + neck_t * nx, neck_p0[1] + neck_t * ny];
  slope = dy / dx;
  xb_l = spine_w - 0.5;
  xb_r = body_w - catch_w + 0.3;
  yb_l = b0[1] + slope * (xb_l - b0[0]);
  yb_r = b0[1] + slope * (xb_r - b0[0]);

  catch_x0 = body_w - catch_w;
  catch_r  = 0.45;
  spine_r  = 1.10;
  arch_outer_r = cavity_r + arch_w;  // 4.80 mm

  difference() {
    union() {
      // Top hook arch starting at -48 deg so inner cavity flows smoothly into neck_p1
      hook_arch_2d(cavity_cx, cavity_cy, arch_r_mid, arch_w, -48, arch_tip_ang);

      // Left vertical spine smoothly filleted into top-left slope start
      hull() {
        translate([0, ubend_cy])
          square([spine_w, 1.0]);
        translate([spine_r, neck_p0[1] - spine_r * 0.4])
          circle(r = spine_r);
        translate([spine_w - 0.5, neck_p0[1] + slope * (spine_w - 0.5)])
          circle(r = 0.01);
        translate([xb_l, yb_l])
          circle(r = 0.01);
      }

      // Sloping neck bridge extending smoothly into the right arch root
      polygon([
        [spine_r, neck_p0[1] + slope * spine_r],
        neck_p1,
        [cavity_cx + cavity_r + 0.6, cavity_cy + 0.4],
        [cavity_cx + arch_outer_r, cavity_cy],
        [body_w, 21.80],
        [body_w, yb_r],
        [xb_r, yb_r],
        [xb_l, yb_l]
      ]);

      // Smooth outer-right shoulder tangent blend from arch root down to vertical catch wall
      hull() {
        translate([cavity_cx + (arch_outer_r - 0.8) * cos(0), cavity_cy + (arch_outer_r - 0.8) * sin(0)])
          circle(r = 0.8);
        translate([cavity_cx + (arch_outer_r - 0.8) * cos(-20), cavity_cy + (arch_outer_r - 0.8) * sin(-20)])
          circle(r = 0.8);
        translate([body_w - 0.8, 21.80])
          circle(r = 0.8);
        translate([catch_x0 + 0.4, 21.80])
          circle(r = 0.4);
      }

      // Right catch lip (vertical wall down to catch_y_bot with rounded snag-free bottom)
      hull() {
        translate([catch_x0, 21.80])
          square([catch_w, 0.5]);
        translate([catch_x0 + catch_r, catch_y_bot + catch_r])
          circle(r = catch_r);
        translate([body_w - catch_r, catch_y_bot + catch_r])
          circle(r = catch_r);
      }

      // Bottom U-bend
      bottom_ubend_2d();
    }

    // Ensure top cavity circle remains unobstructed across the entire Ø 5.40 mm bore
    translate([cavity_cx, cavity_cy])
      circle(r = cavity_r);
  }
}

// Rear backing web (Z = 0..web_t) fully closing the back of the catch pocket
// while staying strictly inside the sloping neck top edge so the throat stays clear.
module catch_backing_web_2d() {
  dx = neck_p1[0] - neck_p0[0];
  dy = neck_p1[1] - neck_p0[1];
  slope = dy / dx;
  x_l = spine_w - 0.5;
  x_r = body_w - 0.3;
  // Mid-neck line (1.0 mm below top edge of neck) so web merges seamlessly inside full-Z neck
  y_top_l = neck_p0[1] + slope * x_l - 1.0;
  y_top_r = min(22.20, neck_p0[1] + slope * x_r - 1.0);
  polygon([
    [x_l, web_y_bot],
    [x_r, web_y_bot],
    [x_r, y_top_r],
    [x_l, y_top_l]
  ]);
}

// Open flexible spring arm using smooth cubic Bezier centerline + tapered width.
module spring_arm_2d() {
  x_in_mid  = body_w + arm_gap;          // 12.95 mm (1.35 mm clear of catch lip)
  x_in_tip  = body_w + arm_gap + 0.15;   // 13.10 mm at tip (gentle flare)
  tip_r     = 0.35;

  // Smooth centerline from U-bend root (344 deg, tangent to bottom_ubend_2d) up to vertical tip
  a0 = 344;
  r_mid0 = (ubend_r_in + ubend_r_out) / 2;
  p0 = [ubend_cx + r_mid0 * cos(a0), ubend_cy + r_mid0 * sin(a0)];
  p1 = [ubend_cx + r_mid0 * cos(358) + 0.65, 8.60];
  p2 = [x_in_mid + arm_w_tip / 2 - 0.1, 13.60];
  p3 = [x_in_tip + arm_w_tip / 2, arm_tip_y - tip_r];

  pts_center = bezier_curve([p0, p1, p2, p3], splinesteps = 28);
  n = len(pts_center);
  widths = [for (i = [0 : n - 1]) arm_w_base + (arm_w_tip - arm_w_base) * (i / (n - 1))];
  norms = path_normals(pts_center);

  poly = [
    for (i = [0 : n - 1]) pts_center[i] - (widths[i] / 2) * norms[i],
    for (i = [n - 1 : -1 : 0]) pts_center[i] + (widths[i] / 2) * norms[i]
  ];
  union() {
    polygon(poly);
    // Smooth rounded tip cap
    translate(p3)
      circle(d = arm_w_tip);
  }
}

// Smooth Z-taper envelope for the spring arm: full hook_t in U-bend, sloping flat to arm_tip_z.
module spring_arm_z_envelope() {
  rotate([90, 0, 90])
    linear_extrude(height = 22)
      polygon([
        [-1, 0],
        [arm_z_taper_y0, 0],
        [arm_z_taper_y1, 0],
        [35, 0],
        [35, arm_tip_z],
        [arm_z_taper_y1, arm_tip_z],
        [arm_z_taper_y0, hook_t],
        [-1, hook_t]
      ]);
}

module curtain_hook() {
  difference() {
    union() {
      // Full-thickness body (spine, neck, top hook arch, catch lip, bottom U-bend)
      linear_extrude(height = hook_t)
        hook_body_full_2d();

      // Thin rear backing web for catch pocket (Z = 0..web_t)
      linear_extrude(height = web_t)
        catch_backing_web_2d();

      // Independently Z-tapered spring arm joined at full thickness in the U-bend
      intersection() {
        linear_extrude(height = hook_t)
          spring_arm_2d();
        spring_arm_z_envelope();
      }
    }
    // Keep top cavity bore clean above the neck even where backing web extends upward
    translate([cavity_cx, cavity_cy, -eps])
      cylinder(r = cavity_r, h = hook_t + 2 * eps);
  }
}

// Reference curtain ring positioned upright in YZ so the rod axis runs along X
// and the bottom eyelet bridge (3.50 x 2.00 mm) sits in X=[-1, 1], Z=[-44.5, -41.0].
module ring_upright() {
  rotate([90, 0, 90])
    translate([0, 0, -ring_t / 2])
      import(ring_stl, convexity = 6);
}

// Section/fit verification: top hook head with ring eyelet bar (2.00 x 3.50 mm)
// both seated vertically inside the cavity and shown passing through the entry throat.
module section_view() {
  dx = neck_p1[0] - neck_p0[0];
  dy = neck_p1[1] - neck_p0[1];
  slope_deg = atan2(dy, dx);  // +25.8 deg

  // Upper section of the hook
  intersection() {
    curtain_hook();
    translate([-1, 14, -1])
      cube([20, 20, 5]);
  }
  // Ring eyelet bridge seated naturally inside top cavity (2.00 mm X by 3.50 mm Y)
  color("crimson", 0.75)
    translate([cavity_cx - ring_t / 2, cavity_cy - ring_bar_h / 2 + 0.65, 0.3])
      cube([ring_t, ring_bar_h, 2.0]);
  // Ring eyelet bridge aligned perpendicularly across the ~2.61 mm entry throat
  color("orange", 0.55)
    translate([2.47, 22.38, 0.3])
      rotate([0, 0, slope_deg])
        translate([-ring_bar_h / 2, -ring_t / 2, 0])
          cube([ring_bar_h, ring_t, 2.0]);
}

if (part == "hook") {
  curtain_hook();
} else if (part == "section") {
  section_view();
} else {
  // Assembly: printed ring in light gray with redesigned hook hanging on eyelet bar
  color("lightgray", 0.85)
    ring_upright();
  color("teal")
    translate([0, -hook_t / 2, ring_bar_ytop - (cavity_cy + cavity_r)])
      rotate([90, 0, 0])
        translate([-cavity_cx, 0, 0])
          curtain_hook();
}
