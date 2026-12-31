// OV3660 Focus & Glue-Break Handheld Wrenches for ESP32-CAM (100% PLA, 0 supports)
// Engineered for TY-OV3660-21MM-V3.0 (Ø7.0 mm barrel) glued onto the microSD card cage:
//   - counter_wrench: 3 mm low-profile dog-bone wrench (8.25 / 8.75 mm) holding the glued square
//                     housing against twist torque with 1.2 mm flex-ribbon bridge (printed upside-down)
//   - focus_key:      Single double-ended 4-tooth Ø7 mm focus key (7.15 / 7.35 mm bore; 5.95 / 6.15 mm across teeth)
//
// part: assembly | counter_wrench | focus_key

part = "assembly";
$fn = 72;

/* ---------- ESP32-CAM + TY-OV3660-21MM-V3.0 Reference Dimensions ---------- */
board_l = 40.5;
board_w = 27.0;
board_t = 1.0;
hdr_h = 2.5;
pin_below = 5.3;          // 7.8 mm total under PCB
pin_row_gap = 22.86;
hdr_first = 3.3;
lens_from_sd_end = 8.7;

sd_w = 14.5;              // microSD steel cage width
sd_l = 15.0;
sd_h = 2.4;               // cage height above PCB top
cam_sq = 8.0;             // square housing base (~8.0 mm nominal; counter-wrench 8.25 / 8.75 mm covers glue/tolerance)
cam_sq_h = 3.4;           // square housing height above microSD cage
barrel_d = 7.0;           // round M7 focus barrel (caliper-measured 7.0 mm)
barrel_h = 2.5;           // barrel height above square housing
pcb_z_ref = 10.1;         // visual preview height

/* ---------- 1. Anti-Rotation Counter-Wrench (printed upside-down at Z=0) ---------- */
cw_len = 64.0;
cw_w = 16.0;
cw_h = 3.0;               // low enough to clear the protruding round lens barrel above it!
cw_cx = 22.0;
cw_sq_a = 8.25;           // for ~8.0 mm camera blocks
cw_sq_b = 8.75;           // for ~8.4-8.5 mm camera blocks (primary match to photo)
cw_corner_r = 0.45;       // dog-bone relief at 4 inside corners so square block corners never bind
cw_ribbon_w = 10.0;       // open-top bridge notch on -Y wall for yellow flex ribbon
cw_ribbon_clr = 1.2;      // Z = 1.8 .. 3.0 mm (0.9 mm clear over ~0.3 mm flex ribbon)

/* ---------- 2. 4-Tooth Focus Keys ---------- */
key_cx = 21.0;            // boss centers at +/-21 mm (overall length = 58 mm)
key_boss_d = 16.0;
key_waist_w = 11.2;
key_h = 7.0;
key_view_d = 4.6;         // central through-hole clears Ø3.6 mm lens, leaves solid annular floor for Ø7 mm teeth
key_sock_depth = 2.4;     // top socket Z = 4.6 .. 7.0 mm
tooth_depth = 0.60;       // radial inward engagement into the 4 notches (0, 90, 180, 270 deg)

/* ================= Helpers ================= */
module dogbone_square_2d(s, cr) {
  union() {
    square([s, s], center = true);
    for (sx = [-1, 1], sy = [-1, 1])
      translate([sx * (s/2 - cr*0.25), sy * (s/2 - cr*0.25)]) circle(r = cr, $fn = 20);
  }
}

module bottom_label(txt, x, y, sz = 4.0) {
  // Recessed 0.4 mm on Z=0 print face, mirrored across Y so it reads cleanly left-to-right when flipped (rotate [180,0,0])
  translate([x, y, -0.05]) linear_extrude(0.45) mirror([0, 1, 0])
    text(txt, size = sz, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
}

/* ================= Part 1: counter_wrench ================= */
module counter_wrench_part() {
  difference() {
    // Dog-bone handle with flared Ø17 mm sockets on ends (overall 61 x 17 x 3.0 mm)
    linear_extrude(cw_h) hull() {
      translate([-cw_cx, 0]) circle(d = cw_w + 1.0);
      translate([ cw_cx, 0]) circle(d = cw_w + 1.0);
      square([32.0, 11.5], center = true);
    }

    // Two square sockets with dog-bone corner reliefs
    for (spec = [[-cw_cx, cw_sq_a], [cw_cx, cw_sq_b]]) {
      cx = spec[0];
      sq = spec[1];
      translate([cx, 0, -1]) linear_extrude(cw_h + 2) dogbone_square_2d(sq, cw_corner_r);

      // Flex-ribbon bridge cutout on -Y wall (open TOP during upside-down printing -> 0 overhang!)
      translate([cx - cw_ribbon_w/2, -cw_w, cw_h - cw_ribbon_clr])
        cube([cw_ribbon_w, cw_w - sq/2 + 0.5, cw_ribbon_clr + 0.5]);
    }

    // Recessed size markings on Z=0 face
    bottom_label("8.2", -9.0, 0, 3.6);
    bottom_label("8.7",  9.0, 0, 3.6);
  }
}

/* ================= Part 2 & 3: Focus Keys ================= */
module focus_key_part(d_a, lbl_a, d_b, lbl_b, tooth_w = 1.00) {
  sock_z = key_h - key_sock_depth;
  difference() {
    union() {
      // Flat handle with two Ø16 mm flared bosses
      linear_extrude(key_h) hull() {
        translate([-key_cx, 0]) circle(d = key_boss_d);
        translate([ key_cx, 0]) circle(d = key_boss_d);
        square([28.0, key_waist_w], center = true);
      }
    }

    for (spec = [[-key_cx, d_a], [key_cx, d_b]]) {
      cx = spec[0];
      d_bore = spec[1];
      // Central sight bore (clears Ø3.6 mm lens glass for live focusing)
      translate([cx, 0, -1]) cylinder(d = key_view_d, h = key_h + 2);

      // Barrel socket on TOP (Z = sock_z .. key_h), keeping 4 inward radial drive teeth!
      translate([cx, 0, sock_z]) difference() {
        union() {
          cylinder(d = d_bore, h = key_sock_depth + 0.5);
          // Slight 0.3 mm lead-in chamfer at top mouth
          translate([0, 0, key_sock_depth - 0.3])
            cylinder(d1 = d_bore, d2 = d_bore + 0.6, h = 0.45);
        }
        // Keep 4 radial teeth at 0, 90, 180, 270 deg spanning r = (d_bore/2 - tooth_depth) .. (d_bore/2 + 0.8)
        for (ang = [0, 90, 180, 270]) rotate([0, 0, ang]) {
          r_tip = d_bore/2 - tooth_depth;
          len_r = tooth_depth + 1.0;
          translate([r_tip, -tooth_w/2, -0.1]) cube([len_r, tooth_w, key_sock_depth + 0.7]);
        }
      }
    }

    // Back-face size markings (readable while turning top-down)
    bottom_label(lbl_a, -7.8, 0, 3.6);
    bottom_label(lbl_b,  7.8, 0, 3.6);
  }
}

/* ================= Assembly Preview ================= */
module dummy_esp32_cam() {
  z_pcb = pcb_z_ref;
  // Gold pins & black headers below PCB
  hdr_cx = board_l/2 - hdr_first - 3.5*2.54;
  color("#222") for (sy = [-1, 1])
    translate([hdr_cx, sy * pin_row_gap/2, z_pcb - hdr_h])
      linear_extrude(hdr_h) square([8*2.54, 2.5], center = true);
  color("gold") for (sy = [-1, 1], i = [0:7])
    translate([board_l/2 - hdr_first - i*2.54 - 0.32, sy * pin_row_gap/2 - 0.32, z_pcb - hdr_h - pin_below])
      cube([0.64, 0.64, pin_below]);

  // PCB + ESP-S bottom shield
  color("#181818") translate([-board_l/2, -board_w/2, z_pcb]) cube([board_l, board_w, board_t]);
  color("silver") translate([-11.5, -8.0, z_pcb - 3.2]) cube([16.0, 16.0, 3.2]);

  // microSD steel cage + yellow flex ribbon + glued 8.5x8.5 square camera housing + 4-notch OV3660 barrel
  z_sd = z_pcb + board_t;
  color("lightgray") translate([board_l/2 - sd_l, -sd_w/2, z_sd]) cube([sd_l, sd_w, sd_h]);
  cam_x = board_l/2 - lens_from_sd_end;
  cam_y = -0.8;   // slight hand-glued offset matching macro photo
  color("orange") translate([cam_x - 7.5, cam_y - 4.0, z_sd + sd_h]) cube([7.5, 8.0, 0.3]);
  color("#111") translate([cam_x - cam_sq/2, cam_y - cam_sq/2, z_sd + sd_h]) cube([cam_sq, cam_sq, cam_sq_h]);
  color("#222") translate([cam_x, cam_y, z_sd + sd_h + cam_sq_h]) difference() {
    cylinder(d = barrel_d, h = barrel_h);
    for (a = [0, 90, 180, 270]) rotate([0, 0, a])
      translate([barrel_d/2 - 0.7, -0.7, -0.5]) cube([1.2, 1.4, barrel_h + 1]);
  }
  color("crimson") translate([cam_x, cam_y, z_sd + sd_h + cam_sq_h + 0.1]) cylinder(d = 3.6, h = barrel_h);
}

module assembly() {
  dummy_esp32_cam();

  cam_x = board_l/2 - lens_from_sd_end;
  cam_y = -0.8;
  z_sd_top = pcb_z_ref + board_t + sd_h;
  z_barrel_top = z_sd_top + cam_sq_h + barrel_h;

  // Counter-wrench (End A = 8.25 mm) sitting upside-down on SD shield; -Y ribbon cutout maps to -X via 180°X + 90°Z
  translate([cam_x, cam_y, z_sd_top + cw_h]) rotate([0, 0, 90]) rotate([180, 0, 0])
    translate([+cw_cx, 0, 0]) color("steelblue", 0.9) counter_wrench_part();

  // Focus key (End A = 7.15 mm) dropped onto the Ø7 mm barrel above counter_wrench with handle opposite (-Y)
  translate([cam_x, cam_y, z_barrel_top + key_h - key_sock_depth + 0.2]) rotate([0, 0, -90]) rotate([180, 0, 0])
    translate([+key_cx, 0, 0])
      color("limegreen", 0.9) focus_key_part(7.15, "7.1", 7.35, "7.3", 1.00);
}

/* ================= Part Dispatch ================= */
if (part == "counter_wrench") counter_wrench_part();
else if (part == "focus_key") focus_key_part(7.15, "7.1", 7.35, "7.3", 1.00);
else if (part == "assembly") assembly();
