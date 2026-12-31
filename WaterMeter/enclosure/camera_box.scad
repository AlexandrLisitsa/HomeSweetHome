// WaterMeter Monolithic Silicone-Sealed Enclosure (Bambu Lab P2S, 0.4 mm nozzle, Black PLA)
// Redesigned to rigid, slot-free 1-piece body+ring construction matching caliper measurement (44.37 mm
// + max 2.0 mm setback -> 46.35 mm from ring lip) and cam.lan 44 mm test images (2.0 deg rightward aim).
//
// Right-handed coordinate frames (verified against caliper_zoom.jpg & meter install photos):
//   Cap frame:   Z_cap = 0 on cap front face (+Z_cap into meter, -Z_cap outward toward bath panel),
//                +Y_cap = LEFT (9 o'clock, leg between hot & cold meters), -Y_cap = RIGHT (3 o'clock, batten),
//                +X_cap = DOWN (6 o'clock, open bottom), -X_cap = UP (12 o'clock, digit row & upper pipe).
//   Box/Print:   Z_box = 0 FLAT ON BUILD PLATE (exterior back wall); (0, 0) = OV3660 lens axis.
//                -X_box = UP (12 o'clock, SD/lens end -8.7 mm), +X_box = DOWN (6 o'clock, antenna +31.8 mm, gland),
//                +Y_box = LEFT (9 o'clock, rigid leg), -Y_box = RIGHT (3 o'clock, flush clear of wooden batten).
//
// part: assembly | monolith | lid

part = "assembly";
$fn = 96;

/* ---------- Meter (cold KV-1.5, caliper-measured 64.42 mm) ---------- */
cap_d = 64.4;
cap_depth = 10.0;
row_w = 38.0;
row_h = 7.0;
panel_gap = 48.0;

/* ---------- Caliper & Optical Placement (Monolithic Fixed Geometry) ---------- */
lens_x_cap = -6.0;      // 6.0 mm UP toward 12 o'clock (matches cam.lan test dial + GOST ring framing)
row_y = 6.5;            // +6.5 mm LEFT of cap centre (toward hot meter)
yaw_deg = 2.0;          // rotate([+yaw_deg, 0, 0]) in cap coords -> aims 2.0 deg RIGHT toward Digit 5
box_back_z = 47.2;      // lens-axis exterior back wall at Z_cap = -47.2 (right corner = -47.95 mm from cap = 46.35 mm from lip)

/* ---------- Ring ---------- */
ring_clr = 0.4;         // r_in = 32.6 (65.2 mm ID before zip-tie pull)
band_t = 1.6;
band_w = 9.0;
ridge = 1.2;
ridge_w = 1.2;
lip_w = 3.0;
lip_t = 1.6;
lip_pads = [45, 135, 225, 315];
lip_pad_w = 15.0;
split_w = 5.0;
split_angle = 0;        // +X_cap = BOTTOM (6 o'clock, easy zip-tie pull)
relief_angle = 180;     // -X_cap = TOP (12 o'clock, pipe/seal relief)
relief_w = 30.0;
relief_d = 2.0;

/* ---------- Rigid Monolithic U-Beam Leg ---------- */
leg_y = cap_d/2 + ring_clr + band_t + ridge + 0.05;   // 35.45 mm
leg_t = 2.6;
leg_w = 16.0;           // X_cap = -8.0 .. +8.0 -> X_box = -2.0 .. +14.0
flange_t = 3.0;
flange_d = 7.0;         // Y_cap = 28.45 .. 35.45

/* ---------- AI-Thinker ESP32-CAM + TY-OV3660-21MM-V3.0 ---------- */
// In box coordinates (-X = SD/lens UP, +X = ESP-S antenna DOWN):
//   RIGHT row (-Y = -11.43, batten side): 0:5V(-5.4), 1:GND, 2:IO12, 3:IO13(LED2), 4:IO15, 5:IO14(LED1), 6:IO2, 7:IO4(+12.38)
//   LEFT  row (+Y = +11.43, leg side):    0:3V3(-5.4), 1:IO16, 2:IO0, 3:GND(LED1 GND), 4:VCC, 5:U0R, 6:U0T, 7:GND/R(+12.38)
board_l = 40.5;
board_w = 27.0;
board_t = 1.0;
pcb_clr = 0.3;
hdr_h = 2.5;
pin_below = 5.3;        // 7.8 mm total under PCB
pin_row_gap = 22.86;
hdr_first = 3.3;        // pin 0 at X_box = -8.7 + 3.3 = -5.4 .. pin 7 at +12.38
lens_from_sd_end = 8.7; // PCB spans X_box = -8.7 .. +31.8
lens_top = 8.0;         // lens front face above PCB top (measured on caliper_zoom.jpg)

/* ---------- Enclosure Body (box coords, Z=0 flat on build plate) ---------- */
cav_x0 = -12.5;         // UP above SD edge (-8.7) -> 3.8 mm clearance
cav_x1 = 40.0;          // DOWN wire bay below antenna (+31.8) -> 8.2 mm bay
cav_y = 18.4;           // +-18.4 -> 4.9 mm wire/Dupont channels on both sides
wall = 3.2;
corner_r = 2.0;

floor_t = 1.6;
under_gap = 9.0;        // 7.8 mm intact pins + 1.2 mm for bent Duponts
lens_gap = 1.4;         // allows +1.0 mm focus screw-out without touching glass
pcb_z = floor_t + under_gap;                        // 10.6
body_h = pcb_z + board_t + lens_top + lens_gap;     // 21.0
lid_t = 3.4;                                        // total box = 24.4 mm; lens front at Z_box = 19.6

out_x0 = cav_x0 - wall; // -15.7 (UP)
out_x1 = cav_x1 + wall; // +43.2 (DOWN -> length = 58.9 mm)
out_y = cav_y + wall;   // 21.6  (width = 43.2 mm)

/* ---------- Silicone Labyrinth Seal (NO TPU) ---------- */
groove_w = 1.4;
groove_d = 1.6;
tongue_w = 0.85;
tongue_h = 0.8;

/* ---------- 4 x M2 Lid-Clamping Ears (+-X ONLY, zero +-Y protrusion) ---------- */
ear_r = 4.2;
ear_y = 13.5;
ear_x0 = out_x0 - 3.0;  // -18.7 (UP)
ear_x1 = out_x1 + 3.0;  // +46.2 (DOWN)
ear_bore = 2.3;
lid_bore = 2.4;
nut_w = 4.3;
nut_h = 2.0;
nut_z = body_h - 6.0;   // Z=15.0 (compatible with M2x10 and M2x12)

/* ---------- Bottom (+X_box = DOWN) Waterproof Cable Gland ---------- */
gland_od = 9.5;
gland_len = 8.0;        // X_box = +43.2 .. +51.2
gland_z = floor_t + 5.0;// 6.6
cable_d = 4.2;
funnel_d = 6.6;
funnel_depth = 3.0;

/* ---------- Glass Window & 2 x 5 mm Isolated LEDs (lid coords, Z=0 face-down on bed) ---------- */
pane_y = 18.0;          // 18 mm horizontal along Y
pane_x = 20.0;          // 20 mm vertical along X
pane_t = 2.0;
pane_clr = 0.3;
ap_y = 13.0;            // 2.5 mm silicone glue ledge all around
ap_x = 15.0;
ap_r = 1.5;
pocket_floor_z = 1.2;

led_x = 28.0;           // lower half (+X_box = DOWN) so flat-glass glare lands +25..31 deg BELOW OV3660 VFOV (<=19.6 deg)
led_y_front = 10.0;     // Y at lid front Z=0 (evenly illuminates left 0-2-8 and right 8-9-2)
led_tilt = 38.0;        // tilted UP (-X_box) toward digit row (52 deg from bed -> prints cleanly without supports)
led_bore = 5.2;         // prints ~5.0-5.05 mm ID for 5 mm LEDs
led_flange_d = 6.1;     // rear silicone potting pocket
led_cup_od = 8.6;       // >= 1.25 mm wall around 6.1 mm rear potting pocket
led_cup_h = 3.6;        // Z_lid = 3.4 .. 7.0 (Z_box = 17.4 .. 21.0 -> +3.6 mm above clips, +5.8 mm above PCB)
led_shoulder_z = 6.0;   // local axis stop for 5 mm LED flange (Z_lid = 2.85..6.61 -> 0 front breakout, full 360-deg pocket)

/* ---------- Sanity Echoes ---------- */
back_right_cap_z = box_back_z + out_y * sin(yaw_deg);
lip_to_back_right = back_right_cap_z - lip_t;
lens_to_cap_z = box_back_z - (pcb_z + board_t + lens_top);
drums_hit_y_cap = row_y - (box_back_z + 4.5) * tan(yaw_deg);
right_wall_cap_y = row_y - out_y * cos(yaw_deg);
baffle_min_x = (led_x - (led_bore/2)/cos(led_tilt)) - (pane_x + pane_clr)/2;
led_boss_xmax = led_x + (lid_t + led_cup_h) * tan(led_tilt) + (led_cup_od/2)/cos(led_tilt);

echo(str("MONOLITH outer box X=[", out_x0, "..", out_x1, "] (", out_x1 - out_x0, " mm), Y=[", -out_y, "..", out_y, "] (", 2*out_y, " mm), H=", body_h + lid_t, " mm"));
echo(str("MONOLITH back_right from cap=", back_right_cap_z, " mm; from ring lip=", lip_to_back_right, " mm (caliper limit 44.37+2 = 46.37 mm)"));
echo(str("MONOLITH lens front to cap=", lens_to_cap_z, " mm; right wall Y_cap=", right_wall_cap_y, " mm; drums aim Y_cap=", drums_hit_y_cap, " mm"));
echo(str("MONOLITH min opaque PLA baffle (glass pocket to lower LED bores)=", baffle_min_x, " mm; LED boss Xmax=", led_boss_xmax, " mm (cav_x1=", cav_x1, "), Z_box=", body_h - led_cup_h, " mm"));

/* ================= Coordinate Helpers ================= */
module to_ring_frame() {
  // Exact inverse of assembly box placement -> puts ring concentric in cap coords when assembly transforms back
  rotate([-yaw_deg, 0, 0]) translate([-lens_x_cap, -row_y, box_back_z]) children();
}

module round_rect_2d(x0, x1, y0, y1, r) {
  translate([x0 + r, y0 + r]) offset(r = r)
    square([x1 - x0 - 2*r, y1 - y0 - 2*r]);
}

module outer_wall_2d() {
  round_rect_2d(out_x0, out_x1, -out_y, out_y, corner_r);
}

module cavity_2d() {
  offset(delta = -wall) outer_wall_2d();
}

module lid_ears_2d() {
  for (sx = [ear_x0, ear_x1], sy = [-ear_y, ear_y]) {
    hull() {
      translate([sx, sy]) circle(r = ear_r);
      translate([sx > 0 ? out_x1 - 1.0 : out_x0 + 1.0, sy]) circle(r = ear_r);
    }
  }
}

module clip_prism_x(len_x, w_y, h_z, overhang, nose = 0) {
  rotate([90, 0, 90]) linear_extrude(len_x, center = true)
    polygon(nose > 0
      ? [[0, 0], [w_y, 0], [w_y, h_z], [-overhang, h_z - overhang],
         [-overhang, h_z - overhang - nose], [0, h_z - 2*overhang - nose]]
      : [[0, 0], [w_y, 0], [w_y, h_z], [-overhang, h_z - overhang], [0, h_z - 2*overhang]]);
}

/* ================= Ring + Rigid Beam Components (in Cap Coords) ================= */
module ring_solids(r_in, r_out) {
  // Build band + ridges + outer lip ALREADY HOLLOW (r >= r_in) so no coplanar disk cap sits inside the rotated ring!
  difference() {
    union() {
      cylinder(r = r_out, h = band_w);
      cylinder(r = r_out + ridge, h = ridge_w);
      translate([0, 0, band_w - ridge_w]) cylinder(r = r_out + ridge, h = ridge_w);
      translate([0, 0, -lip_t]) cylinder(r = r_out + ridge, h = lip_t + 0.05);
    }
    translate([0, 0, -lip_t - 1]) cylinder(r = r_in, h = band_w + lip_t + 2);
  }

  // 4 retaining pads reaching inward over the cap front face (overlap +0.8 mm into ring wall)
  for (a = lip_pads) rotate([0, 0, a]) intersection() {
    translate([0, 0, -lip_t]) difference() {
      cylinder(r = r_in + 0.8, h = lip_t);
      translate([0, 0, -1]) cylinder(r = r_in - lip_w, h = lip_t + 2);
    }
    translate([0, -lip_pad_w/2, -lip_t - 1]) cube([r_in + 5, lip_pad_w, lip_t + 2]);
  }

  // Rigid ear joining ring outer wall (r >= r_in + 0.2) to monolithic spine (+Y_cap = 9 o'clock)
  translate([-leg_w/2, r_in + 0.2, -lip_t]) cube([leg_w, leg_y + leg_t - (r_in + 0.2), lip_t]);

  // Rigid U-beam spine & side flanges down to Z_cap = -45.5 (solid block into box bridge below Z_box=20.4)
  beam_z0 = -45.5;
  beam_h = -beam_z0 - lip_t + 0.1;
  translate([-leg_w/2, leg_y, beam_z0]) cube([leg_w, leg_t, beam_h]);
  for (fx = [-leg_w/2, leg_w/2 - flange_t])
    translate([fx, leg_y - flange_d, beam_z0]) cube([flange_t, flange_d + 0.01, beam_h]);

  // Twin structural gussets tying the ring ear down into the beam flanges
  for (gx = [-leg_w/2, leg_w/2 - flange_t]) hull() {
    translate([gx, leg_y, -lip_t - 0.01]) cube([flange_t, leg_t, 0.01]);
    translate([gx, leg_y - flange_d, -lip_t - 0.01]) cube([flange_t, 0.01, 0.01]);
    translate([gx, leg_y, -lip_t - 12.0]) cube([flange_t, leg_t, 0.01]);
  }
}

module ring_cuts(r_in, r_out) {
  // Bottom (6 o'clock, split_angle=0) split for zip-tie clamping
  rotate([0, 0, split_angle]) translate([r_in - 5, -split_w/2, -lip_t - 1])
    cube([20, split_w, band_w + lip_t + 2]);
  // Top (12 o'clock, relief_angle=180) rear seal/pipe relief
  rotate([0, 0, relief_angle]) translate([r_in - 1, -relief_w/2, band_w - relief_d])
    cube([band_t + ridge + 2, relief_w, relief_d + 1]);
}

/* ================= Monolithic Body + Leg + Ring (Box Coords, Z=0 on bed) ================= */
module monolith_part() {
  r_in = cap_d/2 + ring_clr;
  r_out = r_in + band_t;
  leg_x_box0 = -lens_x_cap - leg_w/2;   // -2.0 mm
  leg_x_box1 = -lens_x_cap + leg_w/2;   // +14.0 mm
  bridge_h = body_h - 0.6;              // 20.4 mm (strictly below lid Z=21.0..24.4!)

  difference() {
    union() {
      // 1. Enclosure main shell + 4 M2 ears
      linear_extrude(body_h) outer_wall_2d();
      linear_extrude(body_h) lid_ears_2d();

      // 2. Monolithic horizontal bridge from +Y box wall into U-beam base (Z=0..20.4 -> 0.8 mm clear of lid!)
      translate([leg_x_box0, out_y - 0.6, 0])
        cube([leg_w, 32.5 - (out_y - 0.6), bridge_h]);
      // Side buttress ribs along +Y box wall (Z=0..19.5, well clear of ears and lid rim)
      for (sx = [-1, 1]) hull() {
        translate([sx > 0 ? leg_x_box1 : leg_x_box0 - 0.01, out_y - 0.4, 0])
          cube([0.01, 5.5, bridge_h - 1.0]);
        translate([sx > 0 ? leg_x_box1 + 5.5 : leg_x_box0 - 5.5, out_y - 0.4, 0])
          cube([0.01, 0.4, bridge_h - 1.0]);
      }

      // 3. Monolithic clamping ring & U-beam angled directly onto meter cap frame
      to_ring_frame() ring_solids(r_in, r_out);

      // 4. Bottom (+X_box = DOWN) waterproof cable gland, hull-buttressed straight to Z=0 bed
      hull() {
        translate([out_x1 - 0.2, 0, gland_z]) rotate([0, 90, 0])
          cylinder(d = gland_od, h = gland_len + 0.2);
        translate([out_x1 - 0.2, -gland_od*0.42, 0])
          cube([gland_len + 0.2, gland_od*0.84, 0.2]);
      }
    }

    // Subtract ring bore / split / seal relief cleanly AFTER arm union
    to_ring_frame() ring_cuts(r_in, r_out);

    // Trim any beam tail below Z = 0 build plate
    translate([-150, -150, -50]) cube([300, 300, 50]);

    // Hollow main interior cavity + silicone labyrinth groove
    translate([0, 0, floor_t]) linear_extrude(body_h + 1) cavity_2d();
    translate([0, 0, body_h - groove_d]) linear_extrude(groove_d + 1) difference() {
      offset(delta = -(wall - groove_w)/2) outer_wall_2d();
      offset(delta = -(wall + groove_w)/2) outer_wall_2d();
    }

    // 4 x M2 ear clearance holes + side-entry captive hex nut slots
    for (sx = [ear_x0, ear_x1], sy = [-ear_y, ear_y]) {
      translate([sx, sy, 10.0]) cylinder(d = ear_bore, h = body_h + 1, $fn = 24);
      x_start = sx > 0 ? sx - 2.2 : sx - 6.0;
      translate([x_start, sy - nut_w/2, nut_z - nut_h/2]) cube([8.2, nut_w, nut_h]);
    }

    // Bottom (+X_box) cable gland through-bore + outer silicone funnel
    translate([cav_x1 - 0.5, 0, gland_z]) rotate([0, 90, 0])
      cylinder(d = cable_d, h = wall + gland_len + 1.5, $fn = 32);
    translate([out_x1 + gland_len - funnel_depth, 0, gland_z]) rotate([0, 90, 0])
      cylinder(d1 = cable_d, d2 = funnel_d, h = funnel_depth + 0.2, $fn = 32);
  }

  /* ---- Wide-open interior + 6 x 1.0 mm female pin sockets (1-pin heatshrink clearance) ---- */
  // 1. Printed 1 x N female socket blocks (Z=1.6..8.1 = pcb_z - hdr_h, shaft Z=2.3..8.1 -> 0.5 mm pin tip margin)
  //    Unused pin slots only, keeping >= 1 empty pin (3.81 mm) on BOTH sides of every heatshrink Dupont:
  //      +Y row: Pins 0..1 (3V3, IO16) & Pins 5..7 (U0R, U0T, GND/R); Pin 3 (LED GND) stays open with Pins 2,4 free
  //      -Y row: Pin 7 (IO4); Pins 0,1,3,5 (5V, GND, IO13, IO14) stay open with Pins 2,4,6 free
  sock_top_z = pcb_z - hdr_h;       // 8.1 mm
  sock_floor_z = floor_t + 0.7;     // 2.3 mm (5.8 mm hole depth for 5.3 mm pin)
  sock_h = sock_top_z - floor_t + 0.01;
  pin_x0 = -lens_from_sd_end + hdr_first; // -5.40 mm
  blk_w = 4.6;
  blk_half = blk_w / 2;

  difference() {
    union() {
      // Block 1: +Y SD-end (Pins 0, 1: 3V3, IO16)
      translate([-6.80, pin_row_gap/2 - blk_half, floor_t - 0.01]) cube([5.21, blk_w, sock_h]);
      // Block 2: +Y antenna-end (Pins 5, 6, 7: U0R, U0T, GND/R)
      translate([6.03,  pin_row_gap/2 - blk_half, floor_t - 0.01]) cube([7.75, blk_w, sock_h]);
      // Block 3: -Y antenna-end (Pin 7: IO4)
      translate([11.11, -pin_row_gap/2 - blk_half, floor_t - 0.01]) cube([2.67, blk_w, sock_h]);
    }
    for (p = [[0, 1], [1, 1], [5, 1], [6, 1], [7, 1], [7, -1]]) {
      px = pin_x0 + p[0] * 2.54;
      py = p[1] * pin_row_gap / 2;
      translate([px, py, sock_floor_z])
        linear_extrude(sock_top_z - sock_floor_z + 0.2) square(1.0, center = true);
      translate([px, py, sock_top_z - 0.35])
        linear_extrude(0.40, scale = 1.55) square(1.0, center = true);
    }
  }

  // 2. Rear antenna-end level ledges + forgiving 0.4 mm snap clips + SD top-center support ledge
  for (sy = [-1, 1]) {
    translate([26.5, sy > 0 ? 11.3 : -13.7, floor_t - 0.01]) cube([5.3, 2.4, under_gap + 0.01]);
    translate([26.5, sy > 0 ? 13.9 : -15.1, floor_t - 0.01]) cube([5.3, 1.2, under_gap + board_t + 2.2]);
    translate([28.5, sy > 0 ? 13.9 : -13.9, pcb_z])
      mirror([0, sy < 0 ? 1 : 0, 0])
        clip_prism_x(3.0, 1.2, board_t + 1.4, 0.55);
  }
  translate([-8.5, -4.5, floor_t - 0.01]) cube([1.5, 9.0, under_gap + 0.01]);

  // 3. Zip-tie strain-relief arch in bottom cable bay (self-supporting 45-deg pitched roof)
  difference() {
    translate([35.8, -5.0, floor_t - 0.01]) cube([4.0, 10.0, 4.6]);
    translate([0, 6.0, 0]) rotate([90, 0, 0]) linear_extrude(12.0)
      polygon([[36.5, 2.0], [39.1, 2.0], [39.1, 3.0], [37.8, 4.3], [36.5, 3.0]]);
    translate([35.3, 0, floor_t + 5.6]) rotate([0, 90, 0])
      cylinder(d = cable_d, h = 5.0, $fn = 24);
  }
}

/* ================= Waterproof Enclosure Lid (printed face-down at Z=0) ================= */
module at_led_ports() {
  for (sy = [-1, 1])
    translate([led_x, sy * led_y_front, 0])
      rotate([0, led_tilt, 0])   // +Y rotation: -Z_lid aims UP (-X_box) at digits; +Z_lid exits DOWN (+X_box) into bottom wire bay
        children();
}

module lid_part() {
  difference() {
    union() {
      linear_extrude(lid_t) union() {
        outer_wall_2d();
        lid_ears_2d();
      }
      translate([0, 0, lid_t - 0.01]) linear_extrude(tongue_h + 0.01) difference() {
        offset(delta = -(wall - tongue_w)/2) outer_wall_2d();
        offset(delta = -(wall + tongue_w)/2) outer_wall_2d();
      }
      intersection() {
        translate([cav_x0 + 0.3, -cav_y + 0.3, 0])
          cube([cav_x1 - cav_x0 - 0.6, 2 * (cav_y - 0.3), lid_t + led_cup_h]);
        at_led_ports() translate([0, 0, -4.0]) cylinder(d = led_cup_od, h = 18.0, $fn = 48);
      }
    }

    for (sx = [ear_x0, ear_x1], sy = [-ear_y, ear_y])
      translate([sx, sy, -1]) cylinder(d = lid_bore, h = lid_t + 2, $fn = 24);

    // Camera optical aperture (13 x 15 mm, zero OV3660 vignetting)
    translate([0, 0, -1]) linear_extrude(lid_t + 3)
      round_rect_2d(-ap_x/2, ap_x/2, -ap_y/2, ap_y/2, ap_r);

    // 18 x 20 x 2.0 mm glass/acrylic silicone bedding pocket
    translate([0, 0, pocket_floor_z]) linear_extrude(lid_t - pocket_floor_z + 1.5)
      round_rect_2d(-(pane_x + pane_clr)/2, (pane_x + pane_clr)/2,
                    -(pane_y + pane_clr)/2, (pane_y + pane_clr)/2, 0.6);

    // 2 x 5 mm lower angled LED through-bores + self-supporting 45-deg flange bevel + rear potting pockets
    at_led_ports() {
      translate([0, 0, -4.5]) cylinder(d = led_bore, h = 18.5, $fn = 48);
      translate([0, 0, led_shoulder_z]) cylinder(d1 = led_bore, d2 = led_flange_d, h = 0.6, $fn = 48);
      translate([0, 0, led_shoulder_z + 0.59]) cylinder(d = led_flange_d, h = 10.0, $fn = 48);
    }
  }
}

/* ================= Assembly Preview (in Cap Coords) ================= */
module ghost_meter() {
  color("lightblue", 0.30) cylinder(d = cap_d, h = cap_depth);
  color("#222", 0.55) translate([0, 0, cap_depth]) cylinder(d = cap_d + 8, h = 8);
  // Digit row is UP (-X_cap around -12..-19 mm)
  color("white") translate([-15.0 - row_h/2, -row_w/2, 4]) cube([row_h, row_w, 0.5]);
  color("ivory", 0.25) translate([-60, -60, -panel_gap - 2]) cube([120, 120, 2]);
  // Right-side wooden batten (-Y_cap ~ -20..-22 mm)
  color("burlywood", 0.35) translate([-70, -40, -55]) cube([140, 20, 28]);
}

module dummy_board() {
  // Header center at X_box = -8.7 + 3.3 + 3.5*2.54 = +3.49
  hdr_cx = -lens_from_sd_end + hdr_first + 3.5 * 2.54;
  color("#222") for (sy = [-1, 1])
    translate([hdr_cx, sy * pin_row_gap/2, pcb_z - hdr_h])
      linear_extrude(hdr_h) square([8*2.54, 2.5], center = true);
  color("gold") for (sy = [-1, 1], i = [0:7])
    translate([-lens_from_sd_end + hdr_first + i*2.54 - 0.32, sy * pin_row_gap/2 - 0.32, pcb_z - hdr_h - pin_below])
      cube([0.64, 0.64, pin_below]);
  color("#111") translate([-lens_from_sd_end, -board_w/2, pcb_z])
    cube([board_l, board_w, board_t]);
  color("silver") translate([13.5, -8.0, pcb_z - 3.0]) cube([16.0, 16.0, 3.0]);
  color("#333") translate([0, 0, pcb_z + board_t]) cylinder(d = 8, h = lens_top);
}

module assembly() {
  ghost_meter();
  translate([lens_x_cap, row_y, -box_back_z]) rotate([yaw_deg, 0, 0]) {
    color("dimgray") monolith_part();
    dummy_board();
    translate([0, 0, body_h + lid_t]) mirror([0, 0, 1]) {
      color("#222") lid_part();
      color("cyan", 0.35) translate([-pane_x/2, -pane_y/2, 1.3]) cube([pane_x, pane_y, pane_t]);
    }
  }
}

/* ================= Part Dispatch ================= */
if (part == "monolith") monolith_part();
else if (part == "lid") lid_part();
else if (part == "assembly") assembly();
