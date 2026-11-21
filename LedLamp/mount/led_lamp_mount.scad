// Parametric 3D mounting and thermal layout for the LedLamp ceiling lamp rebuild.
//
// Two-layer ceiling-mounted architecture for Luxel CLRR-72 (500 mm pan):
//   Layer 1 (flush to ceiling): monolithic PETG electronics carrier holding the
//     Eurolamp PS-150W PSU (214 x 50.53 x 27.30 mm, no bottom mounting threads)
//     and the Moes ZLD-RCW Zigbee controller (90 x 40 x 24 mm) via bolted straps
//     that hit the solid unperforated borders of the PSU while leaving all vents
//     and both terminal blocks wide open. Anchored at (0, 0) by a central ceiling
//     bolt + 10 mm washer (with optional anti-rotation auxiliary dowel ears).
//   Layer 2 (suspended below): 4 PETG standoffs at R = 200 mm (50 mm from the
//     500 mm outer edge) supporting the stripped steel lamp pan, whose interior
//     holds ONLY dense 24 V COB strips + buses, and whose top (ceiling-facing)
//     face carries matte-black cut 100 x 100 x 18.2 mm aluminum heatsinks bonded
//     with 20 mm thermal tape.
//
// Render any part or assembly view (zero supports on all printable parts):
//   Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part <name>
//   Printable parts: carrier, strap_psu, strap_moes, standoff, plate_all
//   Preview views:   assembly, section
//
// Coordinates:
//   - Printable parts: z = 0 is the Bambu Lab P2S build plate, +Z is up.
//   - Assembly/section: z = 0 is the top face of the steel lamp pan; +Z points
//     upward toward the ceiling at z = standoff_h.

include <BOSL2/std.scad>

part = "assembly";

/* [Build configuration] */
// True: 12-tile Swiss-cross heatsink layout (full pan, including center) with
// 64 mm standoffs. False: 8 perimeter tiles around electronics with 44 mm standoffs.
radiators_under_electronics = true;

// False (default): straight through-bore for 4 long screws from pan to ceiling.
// True: adds a bottom captive M4 hex-nut pocket for two-stage installation.
standoff_two_stage = false;

/* [Lamp pan (Luxel CLRR-72, measured)] */
lamp_od         = 500.0;   // outer diameter, edge to edge
lamp_flat_od    = 464.0;   // flat back surface inside rolled outer rim
lamp_pan_t      = 1.0;     // steel pan thickness
lamp_rim_h      = 15.0;    // outer rim drop toward diffuser
lamp_mount_edge = 50.0;    // mounting hole distance from outer edge
lamp_mount_r    = lamp_od / 2 - lamp_mount_edge;  // 200.0 mm (400 mm across opposite holes)
lamp_center_d   = 20.0;    // center pass-through hole for 24 V + PE wires
diffuser_drop   = 50.0;    // opal diffuser dome depth below pan top

/* [Eurolamp PS-150W power supply (measured: 214 x 50.53 x 27.30 mm)] */
psu_len      = 215.6;      // 214 mm measured + 1.6 mm fit clearance (215 mm nominal)
psu_w        = 51.4;       // 50.53 mm measured + 0.87 mm fit clearance
psu_h        = 27.5;       // 27.30 mm measured + 0.20 mm pillar match
psu_strap_x  = 79.0;       // hits solid unperforated (INPUT)/(OUTPUT) border zones

/* [Moes ZLD-RCW Zigbee controller (90 x 40 x 24 mm)] */
moes_len = 91.0;           // 90 mm + 1.0 mm clearance
moes_w   = 40.8;           // 40 mm + 0.8 mm clearance
moes_h   = 24.0;           // 24 mm measured height

/* [Heatsink tiles (measured: 100.3 x 100.1 x 18.2 mm, 17 fins)] */
hs_w         = 100.1;      // width across the 17 fins
hs_l         = 100.3;      // extrusion length (uncut tile)
hs_outer_l   = 95.0;       // trimmed radial length for the 8 outer Swiss-cross tiles
hs_wing_l    = 70.0;       // trimmed wing length when radiators_under_electronics = false
hs_h         = 18.2;       // total heatsink height
hs_base_t    = 2.73;       // base plate thickness
hs_fin_n     = 17;         // fin count across 100.1 mm width
hs_fin_t     = 1.45;       // single fin thickness
hs_tape_t    = 0.3;        // 20 mm blue thermal tape thickness
hs_gap       = 5.0;        // air gap between adjacent tiles
hs_chamfer   = 14.0;       // inner-corner chamfer on the 4 center tiles for center wires

/* [PETG carrier & straps] */
floor_t        = 4.0;      // ceiling-side carrier base thickness
rail_h         = 7.5;      // corner locating wall height above floor
rail_t         = 2.8;      // corner locating wall thickness
pillar_w       = 11.0;     // M3 nut-pocket pillar width (Y)
pillar_l       = 12.0;     // M3 nut-pocket pillar length (X)
strap_w        = 13.0;     // clamping strap width
strap_t        = 4.5;      // clamping strap thickness
m3_hole_d      = 3.4;      // M3 clearance bore
m3_head_d      = 6.2;      // M3 socket head clearance
m3_nut_w       = 5.8;      // DIN 934 M3 hex nut across flats (5.5 mm) + clearance
m3_nut_h       = 2.8;      // DIN 934 M3 hex nut thickness (2.4 mm) + clearance
m3_nut_drop    = 5.5;      // distance from pillar top to top of nut slot

/* [Ceiling central bolt & optional anti-rotation ears] */
ceiling_bolt_d = 6.5;      // central through-bore (M6 clearance; use 8.5 for M8)
washer_pad_d   = 26.0;     // boss OD around (0, 0) (accommodates 10-18 mm washer + socket)
hub_h          = 7.0;      // solid thickness at (0, 0) from ceiling face
aux_dowel_x    = 105.0;    // optional anti-rotation dowel hole X on spine (y = 0)
aux_dowel_d    = 4.8;      // 4.5 mm screw / dowel clearance

/* [Derived layout & Z-stack] */
psu_cy        = -44.0;     // print-frame Y center for PSU (flips to +44.0 in assembly)
moes_cy       = 47.0;      // print-frame Y center for Moes (flips to -47.0 in assembly)
carrier_x_min = -114.5;
carrier_x_max = 114.5;
carrier_y_min = psu_cy - psu_w / 2 - pillar_w - 2.0;   // -82.7 mm
carrier_y_max = moes_cy + moes_w / 2 + pillar_w + 2.0; // +80.4 mm

psu_pillar_dy   = psu_w / 2 + pillar_w / 2;   // 31.2 mm from psu_cy (62.4 mm span)
moes_pillar_dy  = moes_w / 2 + pillar_w / 2;  // 25.9 mm from moes_cy (51.8 mm span)
psu_strap_span  = 2 * psu_pillar_dy;          // 62.4 mm between M3 holes
moes_strap_span = 2 * moes_pillar_dy;         // 51.8 mm between M3 holes

standoff_h         = radiators_under_electronics ? 64.0 : 44.0;
standoff_ceil_d    = 32.0;
standoff_lamp_d    = 26.0;
standoff_col_d     = 19.0;
standoff_bore_d    = 5.4;  // passes 4.5-5.0 mm ceiling screws cleanly
standoff_flange_h  = 4.5;

$fn = 48;
eps = 0.02;

// ------------------------------------------------------------------ Helpers

module rounded_rect_2d(w, l, r) {
  offset(r = r) square([w - 2 * r, l - 2 * r], center = true);
}

module stadium_2d(len, w) {
  r = w / 2;
  hull() {
    translate([-(len / 2 - r), 0]) circle(r = r, $fn = 32);
    translate([ (len / 2 - r), 0]) circle(r = r, $fn = 32);
  }
}

// Corner L-guide around a rectangular pocket at (cx, cy), keeping central ends open.
module pocket_corner_guides(cx, cy, plen, pw, arm_x = 18.0, arm_y = 10.0) {
  for (sx = [-1, 1], sy = [-1, 1]) {
    x_out = cx + sx * (plen / 2 + rail_t);
    y_out = cy + sy * (pw / 2 + rail_t);
    // Side arm along X
    linear_extrude(height = rail_h)
      polygon([
        [x_out - sx * arm_x, y_out - sy * rail_t],
        [x_out,              y_out - sy * rail_t],
        [x_out,              y_out],
        [x_out - sx * arm_x, y_out]
      ]);
    // End tab along Y (leaves terminal blocks in middle completely open)
    linear_extrude(height = rail_h)
      polygon([
        [x_out - sx * rail_t, y_out - sy * arm_y],
        [x_out,               y_out - sy * arm_y],
        [x_out,               y_out],
        [x_out - sx * rail_t, y_out]
      ]);
  }
}

// M3 captive nut pillar solid body; slot direction (+1 or -1 in Y) is cut later.
module nut_pillar_body(px, py, ph) {
  translate([px, py, floor_t - eps])
    linear_extrude(height = ph + eps)
      rounded_rect_2d(pillar_l, pillar_w, 2.2);
}

// Cuts M3 vertical bore + horizontal side-entry hex-nut slot opening along dir_y (+1 or -1).
module nut_pillar_cut(px, py, ph, dir_y) {
  z_top = floor_t + ph;
  // Vertical M3 through-bore down 10.5 mm from pillar top
  translate([px, py, z_top - 10.5])
    cylinder(d = m3_hole_d, h = 10.5 + eps, $fn = 24);
  // Side-entry captive hex-nut slot opening away from the component bay
  slot_len = pillar_w / 2 + m3_nut_w / 2 + 0.6;
  slot_cy  = py + dir_y * (slot_len / 2 - m3_nut_w / 2);
  translate([px - m3_nut_w / 2, slot_cy - slot_len / 2, z_top - m3_nut_drop - m3_nut_h])
    cube([m3_nut_w, slot_len + eps, m3_nut_h]);
}

// ------------------------------------------------------------------ Printable Parts

module carrier_part() {
  w_plate = carrier_x_max - carrier_x_min;
  l_plate = carrier_y_max - carrier_y_min;
  cx_plate = (carrier_x_min + carrier_x_max) / 2;
  cy_plate = (carrier_y_min + carrier_y_max) / 2;

  psu_z_top  = floor_t + psu_h;
  moes_z_top = floor_t + moes_h;

  difference() {
    union() {
      // Flat ceiling base plate with trimmed outer Moes corners to save material
      linear_extrude(height = floor_t)
        difference() {
          translate([cx_plate, cy_plate])
            rounded_rect_2d(w_plate, l_plate, 8.0);
          // Trim unused outer corners next to Moes bay (outside x = +-62, y > 18)
          for (sx = [-1, 1]) {
            translate([sx * 92.0, 56.0])
              rounded_rect_2d(56.0, 62.0, 6.0);
          }
          // Ventilation cutouts under PSU (leaving strong diagonal webs from hub to pillars)
          for (sx = [-1, 1]) {
            translate([sx * 44.0, psu_cy])
              rounded_rect_2d(54.0, 30.0, 6.0);
          }
          // Ventilation cutout under Moes body
          translate([0, moes_cy])
            rounded_rect_2d(62.0, 22.0, 5.0);
        }

      // Central ceiling bolt hub at (0, 0) for 10-18 mm washer + bolt head
      cylinder(d = washer_pad_d, h = hub_h, $fn = 48);

      // Spine stiffening ribs tying central hub to PSU and Moes pillars & dowel ears
      linear_extrude(height = hub_h) {
        // Longitudinal spine rib
        translate([0, 0])
          square([2 * aux_dowel_x, 5.0], center = true);
        // Cross ribs tying hub to PSU pillar X positions
        for (sx = [-1, 1]) {
          hull() {
            circle(d = 8.0, $fn = 24);
            translate([sx * psu_strap_x, psu_cy + psu_pillar_dy])
              circle(d = 7.0, $fn = 24);
          }
        }
        // Optional anti-rotation auxiliary dowel pads at x = +-aux_dowel_x, y = 0
        for (sx = [-1, 1]) {
          translate([sx * aux_dowel_x, 0])
            circle(d = 14.0, $fn = 32);
        }
      }

      // PSU corner guides + 4 M3 nut-pocket pillars at x = +-psu_strap_x
      pocket_corner_guides(0, psu_cy, psu_len, psu_w, arm_x = 22.0, arm_y = 8.0);
      for (sx = [-1, 1], sy = [-1, 1]) {
        nut_pillar_body(sx * psu_strap_x, psu_cy + sy * psu_pillar_dy, psu_h);
      }

      // Moes corner guides + 2 M3 nut-pocket pillars at x = 0
      pocket_corner_guides(0, moes_cy, moes_len, moes_w, arm_x = 14.0, arm_y = 8.0);
      for (sy = [-1, 1]) {
        nut_pillar_body(0, moes_cy + sy * moes_pillar_dy, moes_h);
      }
    }

    // Central bolt bore
    translate([0, 0, -eps])
      cylinder(d = ceiling_bolt_d, h = hub_h + 2 * eps, $fn = 32);

    // Auxiliary anti-rotation dowel bores
    for (sx = [-1, 1]) {
      translate([sx * aux_dowel_x, 0, -eps])
        cylinder(d = aux_dowel_d, h = hub_h + 2 * eps, $fn = 24);
    }

    // Two oval cable pass-through slots on spine for 230 V ceiling feed and tie-downs
    for (sx = [-1, 1]) {
      translate([sx * 34.0, 0, -eps])
        linear_extrude(height = hub_h + 2 * eps)
          stadium_2d(26.0, 12.0);
    }

    // M3 bores and side-entry nut slots on PSU pillars (slots face away from PSU bay)
    for (sx = [-1, 1], sy = [-1, 1]) {
      nut_pillar_cut(sx * psu_strap_x, psu_cy + sy * psu_pillar_dy, psu_h, sy);
    }

    // M3 bores and side-entry nut slots on Moes pillars (slots face away from Moes bay)
    for (sy = [-1, 1]) {
      nut_pillar_cut(0, moes_cy + sy * moes_pillar_dy, moes_h, sy);
    }
  }
}

module strap_part(hole_span) {
  total_len = hole_span + strap_w;
  difference() {
    linear_extrude(height = strap_t)
      stadium_2d(total_len, strap_w);
    for (sy = [-1, 1]) {
      translate([sy * hole_span / 2, 0, -eps]) {
        cylinder(d = m3_hole_d, h = strap_t + 2 * eps, $fn = 24);
        // Shallow 1.8 mm counterbore for neat M3 socket/pan screw seating
        translate([0, 0, strap_t - 1.8])
          cylinder(d = m3_head_d, h = 1.8 + 2 * eps, $fn = 24);
      }
    }
  }
}

module standoff_part() {
  col_r    = standoff_col_d / 2;
  ceil_r   = standoff_ceil_d / 2;
  lamp_r   = standoff_lamp_d / 2;
  flare_h  = 4.0;
  z_flare  = standoff_h - flare_h;

  difference() {
    union() {
      // Wide ceiling bearing flange (z = 0..standoff_flange_h)
      cylinder(r = ceil_r, h = standoff_flange_h, $fn = 48);

      // 45-degree gussets between ceiling flange and main column (zero supports)
      for (a = [0, 90, 180, 270]) {
        rotate([0, 0, a])
          translate([0, -1.75, standoff_flange_h - eps])
            linear_extrude(height = ceil_r - col_r + eps, scale = [col_r / ceil_r, 1])
              translate([col_r, 0])
                square([ceil_r - col_r, 3.5]);
      }

      // Main cylindrical column
      cylinder(r = col_r, h = z_flare + eps, $fn = 48);

      // 45-degree flared seat for the steel lamp pan (prints cleanly without supports)
      translate([0, 0, z_flare])
        cylinder(r1 = col_r, r2 = lamp_r, h = flare_h, $fn = 48);
    }

    // Central screw bore
    translate([0, 0, -eps])
      cylinder(d = standoff_bore_d, h = standoff_h + 2 * eps, $fn = 32);

    // Optional two-stage captive M4 hex nut pocket near the lamp end
    if (standoff_two_stage) {
      translate([0, 0, standoff_h - 8.5])
        cylinder(d = 8.4, h = 4.5, $fn = 6);
    }

    // Shallow concentric thermal-relief groove on the lamp-pan contact face
    translate([0, 0, standoff_h - 0.8])
      linear_extrude(height = 0.8 + eps)
        difference() {
          circle(r = lamp_r - 2.2, $fn = 48);
          circle(r = lamp_r - 5.2, $fn = 48);
        }
  }
}

module plate_all_part() {
  // Fits on a single 256 x 256 mm Bambu Lab P2S build plate
  translate([0, -34.0, 0])
    carrier_part();

  // 2x PSU straps + 1x Moes strap neatly above carrier (>= 5.5 mm spacing)
  translate([-76.0, 58.0, 0]) strap_part(psu_strap_span);
  translate([  5.0, 58.0, 0]) strap_part(psu_strap_span);
  translate([ 81.0, 58.0, 0]) strap_part(moes_strap_span);

  // 4x standoffs along back row
  for (i = [0 : 3]) {
    translate([-75.0 + i * 50.0, 88.0, 0])
      standoff_part();
  }
}

// ------------------------------------------------------------------ Assembly Mockups

module heatsink_tile_geom(lx, wy, chamfer_q1 = false) {
  fin_pitch = (wy - hs_fin_t) / (hs_fin_n - 1);
  // Build tile centered at (0, 0), base sitting at z = 0..hs_h
  intersection() {
    union() {
      // Base plate
      translate([-lx / 2, -wy / 2, 0])
        cube([lx, wy, hs_base_t]);
      // 17 extruded fins running along X (lx)
      for (i = [0 : hs_fin_n - 1]) {
        fy = -wy / 2 + i * fin_pitch;
        translate([-lx / 2, fy, hs_base_t - eps])
          cube([lx, hs_fin_t, hs_h - hs_base_t + eps]);
      }
    }
    if (chamfer_q1) {
      // Trim (-lx/2, -wy/2) inner corner nearest (0, 0) for center wire clearance
      linear_extrude(height = hs_h + 1)
        polygon([
          [-lx / 2 + hs_chamfer, -wy / 2],
          [ lx / 2,              -wy / 2],
          [ lx / 2,               wy / 2],
          [-lx / 2,               wy / 2],
          [-lx / 2,              -wy / 2 + hs_chamfer]
        ]);
    }
  }
}

module thermal_tape_strips(lx, wy) {
  color("#2e90e8")
    for (sy = [-1, 1]) {
      translate([-lx / 2 + 2.0, sy * (wy / 4) - 10.0, 0])
        cube([lx - 4.0, 20.0, hs_tape_t]);
    }
}

module place_tile(cx, cy, lx, wy, rot_deg = 0, chamfer_corner = false) {
  translate([cx, cy, 0])
    rotate([0, 0, rot_deg]) {
      thermal_tape_strips(lx, wy);
      color("#22262b")
        translate([0, 0, hs_tape_t])
          heatsink_tile_geom(lx, wy, chamfer_q1 = chamfer_corner);
    }
}

module heatsink_array_geom() {
  if (radiators_under_electronics) {
    // 4 central tiles (uncut 100 x 100, chamfered at center (0, 0) hole)
    for (sx = [-1, 1], sy = [-1, 1]) {
      rot = (sx > 0 && sy > 0) ? 0 :
            (sx < 0 && sy > 0) ? 90 :
            (sx < 0 && sy < 0) ? 180 : 270;
      place_tile(sx * (hs_gap / 2 + hs_l / 2),
                 sy * (hs_gap / 2 + hs_w / 2),
                 hs_l, hs_w, rot_deg = rot, chamfer_corner = true);
    }
    // Top and bottom outer pairs (trimmed 95 mm radial)
    for (sy = [-1, 1], sx = [-1, 1]) {
      place_tile(sx * (hs_gap / 2 + hs_w / 2),
                 sy * (hs_gap + hs_w + hs_gap / 2 + hs_outer_l / 2),
                 hs_outer_l, hs_w, rot_deg = 90);
    }
    // Left and right outer pairs (trimmed 95 mm radial, fins pointing outward along X)
    for (sx = [-1, 1], sy = [-1, 1]) {
      place_tile(sx * (hs_gap + hs_l + hs_gap / 2 + hs_outer_l / 2),
                 sy * (hs_gap / 2 + hs_w / 2),
                 hs_outer_l, hs_w, rot_deg = 0);
    }
  } else {
    // Slim 8-tile option around electronics footprint
    for (sy = [-1, 1], sx = [-1, 1]) {
      place_tile(sx * (hs_gap / 2 + hs_w / 2),
                 sy * (hs_gap + hs_w + hs_gap / 2 + hs_outer_l / 2),
                 hs_outer_l, hs_w, rot_deg = 90);
    }
    for (sx = [-1, 1], sy = [-1, 1]) {
      place_tile(sx * (135.0 + hs_wing_l / 2),
                 sy * (hs_gap / 2 + hs_w / 2 - 2.0),
                 hs_wing_l, 95.0, rot_deg = 0);
    }
  }
}

module lamp_pan_geom() {
  // Painted white steel pan (z = -lamp_pan_t..0) + outer rim + COB strips + diffuser
  color("#e8ecef")
    difference() {
      union() {
        translate([0, 0, -lamp_pan_t])
          cylinder(d = lamp_od, h = lamp_pan_t, $fn = 72);
        // Rolled outer rim wall pointing down (-Z)
        translate([0, 0, -lamp_rim_h])
          linear_extrude(height = lamp_rim_h)
            difference() {
              circle(d = lamp_od, $fn = 72);
              circle(d = lamp_flat_od, $fn = 72);
            }
      }
      // Central wire pass-through hole
      translate([0, 0, -lamp_pan_t - eps])
        cylinder(d = lamp_center_d, h = lamp_pan_t + 2 * eps, $fn = 32);
      // 4 mounting holes at R = 200 mm (50 mm from edge)
      for (a = [45, 135, 225, 315]) {
        rotate([0, 0, a])
          translate([lamp_mount_r, 0, -lamp_pan_t - eps])
            cylinder(d = standoff_bore_d, h = lamp_pan_t + 2 * eps, $fn = 24);
      }
    }

  // Dense COB strips on underside of steel pan (no electronics inside)
  color("#f2b850")
    for (x = [-205.0 : 11.0 : 205.0]) {
      avail = sqrt(max(0, 218.0 * 218.0 - x * x));
      strip_len = floor((2 * avail) / 25.0) * 25.0;
      if (strip_len >= 125.0) {
        if (abs(x) < 12.0) {
          // Split around center wire hole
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

  // Opal diffuser shell (hollow 2 mm dome, total drop = diffuser_drop below pan top)
  dome_h = diffuser_drop - lamp_rim_h;
  color([0.96, 0.97, 0.99, 0.35])
    translate([0, 0, -lamp_rim_h])
      difference() {
        scale([lamp_od / 2, lamp_od / 2, dome_h])
          difference() {
            sphere(r = 1, $fn = 48);
            translate([-2, -2, 0]) cube([4, 4, 2]);
          }
        translate([0, 0, eps])
          scale([lamp_od / 2 - 2.0, lamp_od / 2 - 2.0, dome_h - 2.0])
            difference() {
              sphere(r = 1, $fn = 48);
              translate([-2, -2, 0]) cube([4, 4, 2]);
            }
      }
}

module psu_mockup() {
  // Eurolamp PS-150W in assembly coordinates (centered at x=0, y=-psu_cy=+44.0)
  // Top face at z = standoff_h - floor_t, extending downward by 27.3 mm
  z_top = standoff_h - floor_t;
  z_bot = z_top - 27.3;

  // Main perforated grey metallic chassis
  color("#6d7176")
    translate([-107.0, -psu_cy - 50.53 / 2, z_bot])
      cube([214.0, 50.53, 27.3]);

  // Input (L/N/PE) and Output (+V/-V) terminal blocks at ends
  color("#cfd6dc") {
    translate([-105.0, -psu_cy - 14.0, z_bot + 6.0])
      cube([16.0, 28.0, 15.0]);
    translate([89.0, -psu_cy - 10.0, z_bot + 6.0])
      cube([16.0, 20.0, 15.0]);
  }
}

module moes_mockup() {
  z_top = standoff_h - floor_t;
  z_bot = z_top - moes_h;
  color("#f2f4f7")
    translate([-45.0, -moes_cy - 20.0, z_bot])
      cube([90.0, 40.0, moes_h]);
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

  // PETG ceiling carrier flipped ceiling-side-up at z = standoff_h
  color("#3d7ea6")
    translate([0, 0, standoff_h])
      rotate([180, 0, 0])
        carrier_part();

  // Bolted PETG clamping straps
  color("#2c5d7c") {
    for (sx = [-1, 1]) {
      translate([sx * psu_strap_x, -psu_cy, standoff_h - floor_t - psu_h - strap_t])
        rotate([0, 0, 90])
          strap_part(psu_strap_span);
    }
    translate([0, -moes_cy, standoff_h - floor_t - moes_h - strap_t])
      rotate([0, 0, 90])
        strap_part(moes_strap_span);
  }

  psu_mockup();
  moes_mockup();

  // Central ceiling bolt head + 10 mm washer at (0, 0)
  color("#c8ced6") {
    translate([0, 0, standoff_h - hub_h - 1.5])
      cylinder(d = 12.0, h = 1.5, $fn = 32);
    translate([0, 0, standoff_h - hub_h - 5.5])
      cylinder(d = 10.0, h = 4.0, $fn = 6);
  }
}

module section_geom() {
  // Cut along x = 0 keeping x <= 0 so the +X side camera shows both PSU (+Y)
  // and Moes (-Y) inside the carrier, plus the air gap, heatsinks, pan & diffuser.
  intersection() {
    assembly_geom();
    translate([-300, -300, -100])
      cube([300, 600, 200]);
  }
}

// ------------------------------------------------------------------ Dispatch

if (part == "carrier") {
  carrier_part();
} else if (part == "strap_psu") {
  strap_part(psu_strap_span);
} else if (part == "strap_moes") {
  strap_part(moes_strap_span);
} else if (part == "standoff") {
  standoff_part();
} else if (part == "plate_all") {
  plate_all_part();
} else if (part == "assembly") {
  assembly_geom();
} else if (part == "section") {
  section_geom();
} else {
  assert(false, str("Unknown part: ", part));
}
