// Vertical slide-in cabinet-wall case for the SONOFF Zigbee 3.0 USB Dongle Plus (ZBDongle-P).
// One-piece, support-free PLA sleeve designed for double-sided tape (3M VHB / Command strip)
// mounting inside or on the side wall of a cabinet, antenna pointing up and USB cable down.
//
// Render: Prints/tools/scad_render.ps1 Prints/ZigbeeDongleCase/zigbee_dongle_case.scad -Part <name>
//   printable: fit_tight, fit_nom, fit_loose, case_vented, case_solid, case
//   views:     assembly, assembly_solid, section

include <BOSL2/std.scad>

part = "assembly";

/* [SONOFF ZBDongle-P aluminum shell] */
dongle_w = 25.5;   // aluminum extrusion width
dongle_t = 13.5;   // aluminum extrusion thickness
dongle_l = 65.0;   // aluminum shell length (87 mm overall with USB-A plug & SMA bulkhead)
dongle_r = 1.2;    // approximate corner radius of aluminum body

/* [Fit & Clearance] */
fit_gap  = 0.35;   // per-side clearance (coupons test 0.25, 0.35, 0.45 mm)
cav_r    = 0.8;    // inner cavity corner radius (<= dongle_r so shell edges never bind)
lead_in  = 0.9;    // 45-deg top entry funnel chamfer on case cavity

/* [Case Walls & Height] */
back_t   = 3.0;    // dead-flat adhesive backplate thickness
side_t   = 2.6;    // side wall thickness
front_t  = 2.4;    // front wall thickness
bottom_h = 3.0;    // bottom support ledge height
cav_h    = 62.0;   // cavity height above ledges (total_h = 65.0 mm)
ledge_w  = 2.6;    // left & right bottom shelf width leaving centered USB clearance

/* [Outer Edge Styling] */
r_front  = 3.2;    // vertical fillet radius on front corners (+Y)
ch_back  = 0.8;    // vertical chamfer on back wall corners (Y=0) for clean tape land & seam
ch_bot   = 0.5;    // bottom perimeter chamfer
ch_top   = 0.6;    // top perimeter chamfer (leaves >= 0.90 mm flat top land on front wall)
bot_relief = 0.4;  // bottom USB opening edge relief chamfer & ledge top inner chamfer

/* [Top Finger-Access Notch (front wall)] */
notch_w     = 13.0;
notch_d     = 9.0;
notch_top_r = 2.0;  // G1 corner fillet blending notch into top rim

/* [Support-Free 45-deg Ventilation Slots (case_vented)] */
vented           = true;
front_vent_w     = 3.0;
front_vent_pitch = 6.2;
side_vent_w      = 4.6;
vent_z0          = 11.0;
vent_z1          = 47.0;
vent_corner_r    = 0.35;

/* [Fit-Test Coupons] */
coupon_h       = 10.0;
coupon_lead_in = 0.8;
coupon_label_d = 0.6;
coupon_font    = "Liberation Sans:style=Bold";

$fn = 64;
eps = 0.05;

// Helper dimensions for a given per-side fit clearance
function cav_w_of(gap)   = dongle_w + 2 * gap;
function cav_d_of(gap)   = dongle_t + 2 * gap;
function outer_w_of(gap) = cav_w_of(gap) + 2 * side_t;
function outer_d_of(gap) = back_t + cav_d_of(gap) + front_t;
function cav_yc_of(gap)  = back_t + cav_d_of(gap) / 2;

total_h = bottom_h + cav_h;

// Outer 2D contour: X centered, flat back mounting face at y = 0, front face at y = outer_d.
// BOSL2 rect() quadrants: [Q1(+X,+Y), Q2(-X,+Y), Q3(-X,-Y), Q4(+X,-Y)].
function outer_path_2d(gap) =
  rect(
    [outer_w_of(gap), outer_d_of(gap)],
    rounding = [r_front, r_front, 0, 0],
    chamfer  = [0, 0, ch_back, ch_back],
    anchor   = FRONT
  );

// Inner cavity 2D profile shifted to y = back_t .. back_t + cav_d.
module cavity_2d(gap, grow = 0) {
  cw = cav_w_of(gap) + 2 * grow;
  cd = cav_d_of(gap) + 2 * grow;
  translate([0, cav_yc_of(gap)])
    rect([cw, cd], rounding = cav_r + grow, anchor = CENTER);
}

// Centered bottom USB opening 2D profile leaving left/right support ledges of width ledge_w.
module usb_slot_2d(gap, grow_x = 0, grow_y = 0) {
  uw = cav_w_of(gap) - 2 * ledge_w + 2 * grow_x;
  ud = cav_d_of(gap) + 2 * grow_y;
  translate([0, cav_yc_of(gap)])
    rect([uw, ud], rounding = max(0.2, cav_r + min(grow_x, grow_y)), anchor = CENTER);
}

// Tapered 45-deg funnel cutter between two Z heights using convex 2D profiles.
module cavity_lead_in_cut(gap, z_top, lead) {
  hull() {
    translate([0, 0, z_top - lead - eps])
      linear_extrude(0.02)
        cavity_2d(gap, 0);
    translate([0, 0, z_top + 0.10])
      linear_extrude(0.02)
        cavity_2d(gap, lead + 0.10 + eps);
  }
}

// Bottom opening anti-elephant-foot chamfer at z = 0..bot_relief.
module usb_bottom_relief_cut(gap) {
  hull() {
    translate([0, 0, -eps])
      linear_extrude(0.02)
        usb_slot_2d(gap, bot_relief + eps, bot_relief + eps);
    translate([0, 0, bot_relief])
      linear_extrude(0.02)
        usb_slot_2d(gap, 0, 0);
  }
}

// Top inner 45-deg chamfer on left/right ledges at z = bottom_h (widens in X only so front/back walls stay flush).
module ledge_top_relief_cut(gap) {
  hull() {
    translate([0, 0, bottom_h - bot_relief])
      linear_extrude(0.02)
        usb_slot_2d(gap, 0, 0);
    translate([0, 0, bottom_h + eps])
      linear_extrude(0.02)
        usb_slot_2d(gap, bot_relief + eps, 0);
  }
}

// Vertical slot with 45-deg pointed bottom & top caps (zero overhangs > 45 deg, zero bridges).
module vent_slot_2d(w, h) {
  hw = w / 2;
  offset(r = vent_corner_r)
    offset(delta = -vent_corner_r)
      polygon([
        [  0,       0],
        [ hw,      hw],
        [ hw, h -  hw],
        [  0,       h],
        [-hw, h -  hw],
        [-hw,      hw]
      ]);
}

// Top front U-shaped finger-access notch with G1 corner fillets blending into z = total_h.
module front_notch_2d() {
  r_val = notch_w / 2;
  z_val = total_h - notch_d + r_val;
  z_c   = total_h - notch_top_r;
  x_c   = r_val + notch_top_r;

  union() {
    hull() {
      translate([0, z_val]) circle(r = r_val);
      translate([-r_val, z_c - 0.01]) square([notch_w, 0.02]);
    }
    difference() {
      translate([-x_c, z_c]) square([2 * x_c, notch_top_r + 2.0]);
      translate([-x_c, z_c]) circle(r = notch_top_r);
      translate([ x_c, z_c]) circle(r = notch_top_r);
    }
  }
}

module front_notch_cutter(gap) {
  y0 = back_t + cav_d_of(gap) - 0.5;
  y1 = outer_d_of(gap) + 2.0;
  // Rotate +X->+X, +Y_2d->+Z, +Z_extrude->-Y; start at y1 and extrude down to y0.
  translate([0, y1, 0])
    rotate([90, 0, 0])
      linear_extrude(y1 - y0)
        front_notch_2d();
}

module case_vents_cut(gap) {
  vh  = vent_z1 - vent_z0;
  yc  = cav_yc_of(gap);
  yf0 = back_t + cav_d_of(gap) - 0.5;
  yf1 = outer_d_of(gap) + 2.0;
  xs0 = -outer_w_of(gap) / 2 - 2.0;
  xs1 =  outer_w_of(gap) / 2 + 2.0;

  // Front face: 3 vertical slots centered at x = -pitch, 0, +pitch
  for (i = [-1 : 1]) {
    translate([i * front_vent_pitch, yf1, vent_z0])
      rotate([90, 0, 0])
        linear_extrude(yf1 - yf0)
          vent_slot_2d(front_vent_w, vh);
  }

  // Both narrow sides: 1 centered slot each (cuts right through both side walls cleanly above back_t)
  translate([xs0, yc, vent_z0])
    rotate([90, 0, 90])
      linear_extrude(xs1 - xs0)
        vent_slot_2d(side_vent_w, vh);
}

module dongle_case(gap = fit_gap, with_vents = vented) {
  difference() {
    offset_sweep(
      outer_path_2d(gap),
      height = total_h,
      bottom = os_chamfer(width = ch_bot),
      top    = os_chamfer(width = ch_top)
    );

    // Main cavity from top of bottom ledges upward
    translate([0, 0, bottom_h])
      linear_extrude(total_h - bottom_h - lead_in + eps)
        cavity_2d(gap, 0);

    // Top 45-deg entry funnel
    cavity_lead_in_cut(gap, total_h, lead_in);

    // Centered bottom USB clearance slot + edge chamfers
    translate([0, 0, -eps])
      linear_extrude(bottom_h + 2 * eps)
        usb_slot_2d(gap, 0, 0);
    usb_bottom_relief_cut(gap);
    ledge_top_relief_cut(gap);

    // Front top finger-access notch
    front_notch_cutter(gap);

    // Optional 45-deg capped ventilation slots
    if (with_vents)
      case_vents_cut(gap);
  }
}

module fit_coupon(gap, label) {
  od = outer_d_of(gap);
  difference() {
    offset_sweep(
      outer_path_2d(gap),
      height = coupon_h,
      bottom = os_chamfer(width = ch_bot),
      top    = os_chamfer(width = ch_top)
    );

    // Open through-sleeve cavity + bottom/top entry chamfers
    translate([0, 0, -eps])
      linear_extrude(coupon_h + 2 * eps)
        cavity_2d(gap, 0);
    hull() {
      translate([0, 0, -eps])
        linear_extrude(0.02)
          cavity_2d(gap, bot_relief + eps);
      translate([0, 0, bot_relief])
        linear_extrude(0.02)
          cavity_2d(gap, 0);
    }
    cavity_lead_in_cut(gap, coupon_h, coupon_lead_in);

    // Debossed fit clearance label on front (+Y) face, reading left-to-right when viewed from +Y
    translate([0, od - coupon_label_d, coupon_h / 2])
      rotate([90, 0, 180])
        linear_extrude(coupon_label_d + 1.0)
          text(label, size = 4.6, font = coupon_font, halign = "center", valign = "center");
  }
}

// Ghost reference assembly of SONOFF ZBDongle-P, USB-A extension plug, SMA antenna & cabinet wall.
module dongle_ghost(gap = fit_gap) {
  yc = cav_yc_of(gap);

  // Black anodized aluminum shell seated at z = bottom_h
  color("#1f2226")
    translate([0, yc, bottom_h])
      linear_extrude(dongle_l)
        rect([dongle_w, dongle_t], rounding = dongle_r, anchor = CENTER);

  // USB-A male plug protruding downward into extension socket
  color("silver")
    translate([0, yc, bottom_h - 11.5])
      linear_extrude(11.6)
        square([12.0, 4.5], center = true);

  // Typical overmolded blue USB extension female hood below dongle
  color("#1e6ec8", 0.55)
    translate([0, yc, bottom_h - 21.0])
      linear_extrude(20.0)
        rect([17.0, 9.5], rounding = 1.5, anchor = CENTER);

  // SMA female bulkhead collar + black articulating antenna on top
  color("#c8a858")
    translate([0, yc, bottom_h + dongle_l])
      cylinder(d = 8.0, h = 8.0, $fn = 32);
  color("#1d1f23")
    translate([0, yc, bottom_h + dongle_l + 6.5])
      cylinder(d1 = 10.0, d2 = 8.5, h = 28.0, $fn = 32);

  // VHB tape strip (0.8 mm) & cabinet wall slab behind y = 0
  color("#d8d8d8", 0.45)
    translate([-12.5, -0.8, 1.0])
      cube([25.0, 0.8, total_h - 2.0]);
  color("#c9a374", 0.25)
    translate([-28.0, -7.8, -24.0])
      cube([56.0, 7.0, 125.0]);
}

module section_view(gap = fit_gap, with_vents = true) {
  yc = cav_yc_of(gap);
  difference() {
    color("dimgray") dongle_case(gap, with_vents);
    translate([0, -20, -25])
      cube([40, 60, total_h + 45]);
  }
  difference() {
    union() {
      color("#1f2226")
        translate([0, yc, bottom_h])
          linear_extrude(dongle_l)
            rect([dongle_w, dongle_t], rounding = dongle_r, anchor = CENTER);
      color("silver")
        translate([0, yc, bottom_h - 11.5])
          linear_extrude(11.45)
            square([12.0, 4.5], center = true);
      color("#c8a858")
        translate([0, yc, bottom_h + dongle_l + 0.05])
          cylinder(d = 8.0, h = 7.95, $fn = 32);
    }
    translate([0, -20, -25])
      cube([40, 60, total_h + 45]);
  }
}

if (part == "fit_tight") {
  fit_coupon(0.25, "0.25");
} else if (part == "fit_nom") {
  fit_coupon(0.35, "0.35");
} else if (part == "fit_loose") {
  fit_coupon(0.45, "0.45");
} else if (part == "case_vented") {
  dongle_case(fit_gap, true);
} else if (part == "case_solid") {
  dongle_case(fit_gap, false);
} else if (part == "case") {
  dongle_case(fit_gap, vented);
} else if (part == "assembly") {
  color("dimgray") dongle_case(fit_gap, true);
  dongle_ghost(fit_gap);
} else if (part == "assembly_solid") {
  color("dimgray") dongle_case(fit_gap, false);
  dongle_ghost(fit_gap);
} else if (part == "section") {
  section_view(fit_gap, true);
} else {
  assert(false, str("Unknown part: ", part));
}
