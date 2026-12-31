// Prototype skeleton: an open PLA frame for finding where the camera has to sit. It is not sealed.
// A ring clamps onto the meter's clear cap with a zip tie. One slotted leg (left) hangs in front of it.
// The holder carries the bare ESP32-CAM, lens toward the meter, and slides
// along the leg on 2 x M2 screws.
//
// Units: mm. Cap coordinates: Z = 0 on the cap's front face, +Z into the meter, -Z toward the bath
// panel. XY origin = cap centre. +Y = toward the leg (the hot meter), X along the drum row.
//
// part: ring | holder | assembly
//   One holder, board's long side along the drum row. If the image runs the other way,
//   the meter's register turns, so the row is lined up with the board, not the other way round.

part = "assembly";
$fn = 96;

/* ---------- Meter (cold KV-1.5; the hot one is the same size) ---------- */
cap_d = 63.7;          // clear ribbed cap, from a 20 cm circumference (2026-11-09, approximate)
cap_depth = 10;        // clear part in front of the black ring
row_y = 6.5;           // drum row centre above the cap centre (scaled from photos)
row_w = 38;            // whole drum row, 5 black + 3 red (scaled from photos)
row_h = 7;
lens_dx = 0;           // lens along the row from the cap centre. -8 centres the five black drums
panel_gap = 45;        // cap face to the bath panel, at most

/* ---------- Ring ---------- */
ring_clr = 0.5;        // radial: slides on, then the zip tie pulls the split closed
band_t = 1.2;          // thin: the zip tie pulls it onto the cap anyway
band_w = 9;            // of the 10 mm clear cap; 1 mm stays clear of the black ring
lip_w = 3;             // rests on the edge of the cap face: the distance is measured from here
lip_t = 1.6;
lip_pads = [45, 135, 225, 315];   // the lip is only 4 pads (angles in the ring frame): less plastic, less overhang
lip_pad_w = 15;
ridge = 1.2;           // zip-tie channel between two ridges
ridge_w = 1.2;
split_w = 5;
// Angles in the ring's own frame, where the leg is at 90. Seen from below with the leg to the LEFT
// (toward the hot meter): 180 = up (pipe side), 270 = right (wall, batten), 0 = front.
split_angle = 0;       // front: the zip-tie head points into the open space, away from the wall
relief_angle = 180;    // up, the pipe side: shallow relief on the back edge, clear of the cap seal
relief_w = 30;
relief_d = 2;

/* ---------- Legs ---------- */
// ONE leg, on the left, between the two meters: the right side (wall, batten) has no room.
// A U-channel: a 1.5 mm plate, right against the zip-tie ridges, with two flanges on its inner side.
// It sticks out about 5 mm past the cap's edge (plus the M2 screw heads).
// Turn the meter's register so the drums run across the leg, offset toward it (row_y).
leg_y = cap_d/2 + ring_clr + band_t + ridge + 0.05;   // inner face of the plate: just outside the ridges
leg_t = 1.5;
flange_t = 1.5;
flange_d = 5;          // inward from the plate
leg_w = 14;
leg_end = 43;          // legs stop 43 mm in front of the cap face: 2 mm under the panel
slot_w = 2.4;          // M2
slot_top = 19;         // highest screw position, mm in front of the cap face (clears the gussets and the lip)

/* ---------- Board (measured 2026-11-09) ---------- */
board_l = 40.5;
board_w = 27.0;
board_t = 1.0;
hdr_h = 2.5;           // the board's own male-header plastic; it sits on top of the pin blocks
pin_below = 5.3;       // pin length below that plastic (7.8 under the PCB in all)
pin_row_gap = 22.86;   // the two header rows, 0.9 inch apart
hdr_first = 3.3;       // first pin centre from the SD-socket end (photo, 2026-11-09)
lens_from_sd_end = 8.7;
lens_top = 8.0;        // above the PCB top

/* ---------- Holder: the board's own pins push into two printed 1 x 8 blocks (as in MakerWorld 21133) ----------
   Friction holds the board. The stripped ends of the power wires lie in a channel under the holes,
   and the 5V and GND pins press onto them: nothing soldered, nothing bought. */
base_t = 2;
pin_hole = 1.0;        // square; the pins are 0.64 square. 1.1 if too tight, 0.9 if loose
blk_w = 5;             // across the row
blk_h = 6;             // block height above the base
wire_ch = 1.6;         // width of the slot under each pin (fins 0.94 between them)
dupont_pins = [6, 7];  // pin index from the SD end (0..7): 5V and GND are the two farthest from the SD card.
                       // Opened on both rows, so the side does not matter (the other row has 3V3, IO16 there)
dupont_sq = 2.7;       // square pocket right through block and base: a Dupont female plugs on from below
roof_t = 1.7;          // the holes go through this roof; the slots are under it (as in MakerWorld 21133)
wire_z = blk_h - pin_below - 0.4;   // channel floor above the base: the pin tip ends 0.4 mm above it and squeezes a 1 mm stripped end
tab_t = 1.5;           // as thin as the leg; the ribs keep it square to the base
tab_h = 14;
tab_hole_z = 3.5;      // lower screw
hole_gap = 8;          // upper screw above it: two screws in the one slot, so the holder cannot swing
m2 = 2.4;

/* ---------- Derived ---------- */
lx = board_l/2 - lens_from_sd_end;           // lens from the board centre, toward the SD end
ty_top = leg_y - row_y;                      // leg inner face, in holder coordinates
tab_w = leg_w - 2*flange_t - 0.6;            // the tab sits between the flanges
pcb_z = base_t + blk_h + hdr_h;              // PCB underside, holder coordinates
lens_above_base = pcb_z + board_t + lens_top;
row_x = board_l/2 - hdr_first - 3.5*2.54;    // pin-row centre from the board centre, toward the SD end
screw_low = -(leg_end - tab_hole_z);         // cap Z of the lowest screw position
lens_far = leg_end - lens_above_base;        // lens top to cap face, holder all the way out
lens_near = slot_top + tab_hole_z + hole_gap - lens_above_base;

echo(str("SKELETON lens top to cap face: ", lens_near, " .. ", lens_far, " mm (plus the drums' depth behind the face)"));
echo(str("SKELETON ring fits a cap of about ", cap_d - 1.0, " .. ", cap_d + 2*ring_clr, " mm"));

/* ================= Ring + legs (cap coordinates) ================= */
module ring_part() {
  r_in = cap_d/2 + ring_clr;
  r_out = r_in + band_t;
  difference() {
    union() {
      cylinder(r = r_out, h = band_w);
      cylinder(r = r_out + ridge, h = ridge_w);
      translate([0, 0, band_w - ridge_w]) cylinder(r = r_out + ridge, h = ridge_w);
      // lip: a full ring only as wide as the band, plus 4 pads reaching in over the cap's edge
      translate([0, 0, -lip_t]) difference() { cylinder(r = r_out + ridge, h = lip_t); translate([0, 0, -1]) cylinder(r = r_in, h = lip_t + 2); }
      for (a = lip_pads) rotate([0, 0, a]) intersection() {
        translate([0, 0, -lip_t]) difference() { cylinder(r = r_in + 0.5, h = lip_t); translate([0, 0, -1]) cylinder(r = r_in - lip_w, h = lip_t + 2); }
        translate([0, -lip_pad_w/2, -lip_t - 1]) cube([r_in + 5, lip_pad_w, lip_t + 2]);
      }
      {
        translate([lens_dx - leg_w/2, leg_y, -leg_end]) cube([leg_w, leg_t, leg_end]);
        for (fx = [-leg_w/2, leg_w/2 - flange_t])
          translate([lens_dx + fx, leg_y - flange_d, -leg_end]) cube([flange_t, flange_d + 0.01, leg_end]);
        // ear: lip to leg
        translate([lens_dx - leg_w/2, r_in, -lip_t]) cube([leg_w, leg_y + leg_t - r_in, lip_t]);
        // gussets in line with the flanges, so the leg stays square to the lip
        for (gx = [-leg_w/2, leg_w/2 - 2]) hull() {
          translate([lens_dx + gx, leg_y, -lip_t - 0.01]) cube([2, leg_t, 0.01]);
          translate([lens_dx + gx, leg_y - 8, -lip_t - 0.01]) cube([2, 0.01, 0.01]);
          translate([lens_dx + gx, leg_y, -lip_t - 12]) cube([2, leg_t, 0.01]);
        }
      }
    }
    cylinder(r = r_in, h = band_w + 1);
    rotate([0, 0, split_angle]) translate([r_in - 5, -split_w/2, -lip_t - 1]) cube([20, split_w, band_w + lip_t + 2]);
    rotate([0, 0, relief_angle]) translate([r_in - 1, -relief_w/2, band_w - relief_d]) cube([band_t + ridge + 2, relief_w, relief_d + 1]);
    {
      translate([lens_dx, leg_y - 1, screw_low]) rotate([-90, 0, 0]) cylinder(d = slot_w, h = leg_t + 2, $fn = 24);
      translate([lens_dx, leg_y - 1, -slot_top]) rotate([-90, 0, 0]) cylinder(d = slot_w, h = leg_t + 2, $fn = 24);
      translate([lens_dx - slot_w/2, leg_y - 1, screw_low]) cube([slot_w, leg_t + 2, screw_low * -1 - slot_top]);
    }
  }
}

/* ================= Holder (holder coordinates: lens on the Z axis, Z = 0 under the base) ================= */
module at_board(rot) { rotate([0, 0, rot]) translate([-lx, 0]) children(); }
// children get a Y axis pointing outward, away from the board centre
module at_rows(rot) { at_board(rot) for (sy = [1, -1]) translate([row_x, sy*pin_row_gap/2]) mirror([0, sy < 0 ? 1 : 0, 0]) children(); }

module holder(rot) {
  difference() {
    union() {
      linear_extrude(base_t) union() {
        at_board(rot) translate([row_x, 0]) difference() {
          square([8*2.54 + 4, pin_row_gap + blk_w + 2], center = true);
          // window between the pin rows: saves plastic, the blocks and the arm carry the board
          offset(r = 2) square([8*2.54 - 6, pin_row_gap - blk_w - 7], center = true);
        }
        // arm from the pin block into the tab: 1 mm narrower and ending inside it, so no faces coincide
        translate([-tab_w/2 + 0.5, pin_row_gap/2]) square([tab_w - 1, ty_top - 0.2 - tab_t/2 - pin_row_gap/2]);
      }
      // pin blocks
      at_rows(rot) translate([0, 0, base_t - 0.01]) linear_extrude(blk_h + 0.01) square([8*2.54 + 2, blk_w], center = true);
      // the tab, inside the leg's channel, with ribs so the arm does not bend under the board
      {
        translate([-tab_w/2, ty_top - 0.2 - tab_t, 0]) cube([tab_w, tab_t, tab_h]);
        for (rx = [-tab_w/2, tab_w/2 - 2]) hull() {
          translate([rx, ty_top - 0.2 - tab_t - 0.01, 0]) cube([2, 0.01, tab_h - 2]);
          translate([rx, ty_top - 0.2 - tab_t - 8, 0]) cube([2, 0.01, base_t]);
        }
      }
    }
    at_rows(rot) {
      // 8 pin holes, from the top down into the wire channel
      for (i = [0:7]) translate([(i - 3.5)*2.54, 0, base_t + wire_z]) linear_extrude(blk_h) square(pin_hole, center = true);
      // Dupont pockets: pin index i sits at (3.5 - i)*2.54 from the row centre, index 0 at the SD end
      for (i = dupont_pins) translate([(3.5 - i)*2.54, 0, -1]) linear_extrude(base_t + blk_h + 2) square(dupont_sq, center = true);
      // a slot under each pin, open toward the board centre (a comb): lay the stripped end in from the inside
      for (i = [0:7]) translate([(i - 3.5)*2.54 - wire_ch/2, -blk_w/2 - 1, base_t + wire_z])
        cube([wire_ch, blk_w/2 + 1 + wire_ch/2, blk_h - wire_z - roof_t]);
    }
    for (z = [tab_hole_z, tab_hole_z + hole_gap])
      translate([0, ty_top - 0.2 - tab_t/2, z]) rotate([90, 0, 0]) cylinder(d = m2, h = tab_t + 2, center = true, $fn = 24);
    translate([0, 0, -50]) cube(100, center = true);   // nothing below the bed
  }
}

/* ================= Preview ================= */
module ghost_meter() {
  color("lightblue", 0.35) cylinder(d = cap_d, h = cap_depth);
  color("#222", 0.6) translate([0, 0, cap_depth]) cylinder(d = cap_d + 8, h = 8);
  color("white") translate([lens_dx - row_w/2, row_y - row_h/2, 4]) cube([row_w, row_h, 0.5]);
  color("black") translate([lens_dx - row_w/2, row_y - row_h/2, 4.4]) cube([row_w*5/8, row_h, 0.3]);
  color("red") translate([lens_dx - row_w/2 + row_w*5/8, row_y - row_h/2, 4.4]) cube([row_w*3/8, row_h, 0.3]);
  color("ivory", 0.5) translate([-60, -60, -panel_gap - 2]) cube([120, 120, 2]);
}
module dummy_board(rot) {
  color("#222") at_rows(rot) translate([0, 0, pcb_z - hdr_h]) linear_extrude(hdr_h) square([8*2.54, 2.5], center = true);
  color("gold") at_rows(rot) for (i = [0:7]) translate([(i - 3.5)*2.54 - 0.32, -0.32, pcb_z - hdr_h - pin_below]) cube([0.64, 0.64, pin_below]);
  translate([0, 0, pcb_z]) at_board(rot) {
    color("#111") translate([-board_l/2, -board_w/2, 0]) cube([board_l, board_w, board_t]);
    color("silver") translate([lx - 6, -6, board_t]) cube([12, 12, 3]);
  }
  color("#333") translate([0, 0, pcb_z + board_t + 3]) cylinder(d = 8, h = lens_top - 3);
}
module assembly(rot) {
  ghost_meter();
  color("orange") ring_part();
  translate([lens_dx, row_y, -leg_end]) {
    color("dodgerblue") holder(rot);
    dummy_board(rot);
  }
}

if (part == "ring") translate([0, 0, band_w]) rotate([180, 0, 0]) ring_part();   // back edge on the bed, legs up
else if (part == "holder") holder(0);
else if (part == "assembly") assembly(0);
