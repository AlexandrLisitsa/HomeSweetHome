// Parametric 3D mounting and thermal layout for the LedLamp ceiling lamp rebuild.
//
// Ultra-low two-layer ceiling-mounted architecture for Luxel CLRR-72 (500 x 54 mm):
//   - Goal: mount the straight-walled 500 x 54 mm lamp as close to the ceiling
//     as physically possible (90.0 mm total drop = 36.0 mm standoffs + 54.0 mm
//     lamp), without overlapping the electronics carrier and the 6 heatsinks.
//   - Layer 1 (recessed flush to ceiling): monolithic PETG carrier holding the
//     Eurolamp PS-150W PSU (214 x 50.53 x 27.30 mm, recessed to 1.2 mm from
//     ceiling with an open center cooling window) and the Moes ZLD-RCW Zigbee
//     controller (90 x 40 x 24 mm) via slim 3.0 mm countersunk M3 straps.
//     Anchored at (0, 0) by the central ceiling bolt + 10 mm washer.
//   - Layer 2 (suspended 36.0 mm below ceiling): 4 PETG standoffs at R = 200 mm
//     (50 mm from the 500 mm outer edge) supporting the stripped steel pan, whose
//     interior holds ONLY dense COB strips + buses, and whose top face carries
//     ALL 6 matte-black aluminum heatsinks (4 uncut + 2 ripped once lengthwise
//     along a fin channel = 0 scrap, 0 vertical overlap with electronics).
//
// Render any part or assembly view (zero supports on all printable parts):
//   Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part <name>
//   Printable parts: carrier, strap_psu, strap_moes, standoff, plate_all
//   Preview views:   assembly, section
//
// Coordinates:
//   - Printable parts: z = 0 is the Bambu Lab P2S build plate, +Z is up.
//   - Assembly/section: z = 0 is the top face of the steel lamp pan; +Z points
//     upward toward the ceiling at z = standoff_h (36.0 mm); lamp bottom sits
//     at z = -lamp_total_h (-54.0 mm), total drop = 90.0 mm from ceiling.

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

/* [Eurolamp PS-150W power supply (measured: 214 x 50.53 x 27.30 mm)] */
psu_len      = 215.6;      // 214 mm measured + 1.6 mm fit clearance (215 mm nominal)
psu_w        = 51.4;       // 50.53 mm measured + 0.87 mm fit clearance
psu_h        = 27.5;       // 27.30 mm measured + 0.20 mm pillar match
psu_strap_x  = 79.0;       // hits solid unperforated (INPUT)/(OUTPUT) border zones

/* [Moes ZLD-RCW Zigbee controller (90 x 40 x 24 mm)] */
moes_len = 91.0;           // 90 mm + 1.0 mm clearance
moes_w   = 40.8;           // 40 mm + 0.8 mm clearance
moes_h   = 24.0;           // 24 mm measured height

/* [6x Heatsink tiles (measured: 100.3 x 100.1 x 18.2 mm, 17 fins, zero waste)] */
hs_w         = 100.1;      // width across the 17 fins
hs_l         = 100.3;      // extrusion length (along fins)
hs_h         = 18.2;       // total heatsink height
hs_base_t    = 2.73;       // base plate thickness
hs_fin_n     = 17;         // fin count across 100.1 mm width
hs_fin_t     = 1.45;       // single fin thickness
hs_fin_pitch = (hs_w - hs_fin_t) / (hs_fin_n - 1);  // 6.1656 mm center-to-center
hs_tape_t    = 0.3;        // 20 mm blue thermal tape thickness
hs_gap       = 5.0;        // air gap between adjacent tiles
hs_wing_x    = 138.0;      // inner X of left/right wing half-tiles (clears PSU wiring)

/* [Ultra-low PETG carrier & countersunk straps] */
floor_t        = 4.0;      // outer frame / spine thickness
shelf_t        = 1.2;      // recessed perimeter lip under PSU & Moes (near-flush to ceiling)
rail_h         = 7.5;      // corner locating wall height from z = 0 ceiling face
rail_t         = 2.8;      // corner locating wall thickness
pillar_w       = 11.0;     // M3 nut-pocket pillar width (Y)
pillar_l       = 12.0;     // M3 nut-pocket pillar length (X)
strap_w        = 13.0;     // clamping strap width
strap_t        = 3.0;      // slim flush strap for DIN 965/7991 M3x10 countersunk screws
m3_hole_d      = 3.4;      // M3 clearance bore
m3_csk_d       = 6.4;      // 90 deg M3 countersink diameter (head flush inside 3.0 mm strap)
m3_nut_w       = 5.8;      // DIN 934 M3 hex nut across flats (5.5 mm) + clearance
m3_nut_h       = 2.8;      // DIN 934 M3 hex nut thickness (2.4 mm) + clearance
m3_nut_drop    = 3.2;      // distance from pillar top to top of nut slot

/* [Ceiling central bolt & optional anti-rotation ears] */
ceiling_bolt_d = 6.5;      // central through-bore (M6 clearance; use 8.5 for M8)
washer_pad_d   = 26.0;     // boss OD around (0, 0) (accommodates 10-18 mm washer + socket)
hub_h          = 7.0;      // solid thickness at (0, 0) from ceiling face
aux_dowel_x    = 105.0;    // optional anti-rotation dowel hole X on spine (y = 0)
aux_dowel_d    = 4.8;      // 4.5 mm screw / dowel clearance

/* [Derived layout & minimum Z-stack] */
psu_cy        = -42.0;     // print-frame Y center for PSU (flips to +42.0 in assembly)
moes_cy       = 46.0;      // print-frame Y center for Moes (flips to -46.0 in assembly)
carrier_x_min = -114.5;
carrier_x_max = 114.5;
carrier_y_min = psu_cy - psu_w / 2 - pillar_w - 1.3;   // -80.0 mm
carrier_y_max = moes_cy + moes_w / 2 + pillar_w + 1.6; // +79.0 mm

psu_pillar_dy   = psu_w / 2 + pillar_w / 2;   // 31.2 mm from psu_cy (62.4 mm span)
moes_pillar_dy  = moes_w / 2 + pillar_w / 2;  // 25.9 mm from moes_cy (51.8 mm span)
psu_strap_span  = 2 * psu_pillar_dy;          // 62.4 mm between M3 holes
moes_strap_span = 2 * moes_pillar_dy;         // 51.8 mm between M3 holes

// 36.0 mm standoffs = 31.7 mm (1.2 recessed + 27.5 PSU + 3.0 flush strap) + 4.3 mm pan clearance
// Total ceiling-to-lamp-bottom drop = 36.0 + 54.0 = 90.0 mm.
standoff_h         = 36.0;
standoff_ceil_d    = 32.0;
standoff_lamp_d    = 26.0;
standoff_col_d     = 19.0;
standoff_bore_d    = 5.4;  // passes 4.5-5.0 mm ceiling screws (~80 mm long) cleanly
standoff_flange_h  = 4.0;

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

// M3 captive nut pillar rising from carrier floor up to shelf_t + ph.
module nut_pillar_body(px, py, ph) {
  z_top = shelf_t + ph;
  translate([px, py, floor_t - eps])
    linear_extrude(height = z_top - floor_t + eps)
      rounded_rect_2d(pillar_l, pillar_w, 2.2);
}

// Cuts M3 vertical bore + horizontal side-entry hex-nut slot opening along dir_y (+1 or -1).
module nut_pillar_cut(px, py, ph, dir_y) {
  z_top = shelf_t + ph;
  // Vertical M3 through-bore down 9.5 mm from pillar top (fits M3x10 flush screw cleanly)
  translate([px, py, z_top - 9.5])
    cylinder(d = m3_hole_d, h = 9.5 + eps, $fn = 24);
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

  difference() {
    union() {
      // Base frame (floor_t = 4.0 mm) with open ceiling windows under PSU & Moes
      linear_extrude(height = floor_t)
        difference() {
          translate([cx_plate, cy_plate])
            rounded_rect_2d(w_plate, l_plate, 8.0);
          // Trim unused outer corners next to Moes bay
          for (sx = [-1, 1]) {
            translate([sx * 92.0, 56.0])
              rounded_rect_2d(56.0, 62.0, 6.0);
          }
          // Open ceiling window under PSU (leaves 1.2 mm perimeter shelf for PSU)
          translate([0, psu_cy])
            rounded_rect_2d(156.0, 32.0, 6.0);
          // Open ceiling window under Moes (leaves 1.2 mm perimeter shelf for Moes)
          translate([0, moes_cy])
            rounded_rect_2d(62.0, 22.0, 5.0);
        }

      // Central ceiling bolt hub at (0, 0) for 10-18 mm washer + bolt head
      cylinder(d = washer_pad_d, h = hub_h, $fn = 48);

      // Spine stiffening ribs tying central hub to PSU pillars & dowel ears
      linear_extrude(height = hub_h) {
        square([2 * aux_dowel_x, 5.0], center = true);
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

    // Recess PSU and Moes pockets down to shelf_t = 1.2 mm (saves 2.8 mm ceiling height)
    translate([0, psu_cy, shelf_t])
      linear_extrude(height = floor_t - shelf_t + eps)
        square([psu_len, psu_w], center = true);
    translate([0, moes_cy, shelf_t])
      linear_extrude(height = floor_t - shelf_t + eps)
        square([moes_len, moes_w], center = true);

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
  csk_h = (m3_csk_d - m3_hole_d) / 2;  // 1.5 mm for 90 deg DIN 965/7991 head flush in 3.0 mm strap
  difference() {
    linear_extrude(height = strap_t)
      stadium_2d(total_len, strap_w);
    for (sy = [-1, 1]) {
      translate([sy * hole_span / 2, 0, -eps]) {
        cylinder(d = m3_hole_d, h = strap_t + 2 * eps, $fn = 24);
        translate([0, 0, strap_t - csk_h + eps])
          cylinder(d1 = m3_hole_d, d2 = m3_csk_d, h = csk_h + eps, $fn = 24);
      }
    }
  }
}

module standoff_part() {
  col_r    = standoff_col_d / 2;
  ceil_r   = standoff_ceil_d / 2;
  lamp_r   = standoff_lamp_d / 2;
  flare_h  = 3.5;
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
  translate([-76.0, 56.0, 0]) strap_part(psu_strap_span);
  translate([  5.0, 56.0, 0]) strap_part(psu_strap_span);
  translate([ 81.0, 56.0, 0]) strap_part(moes_strap_span);

  // 4x standoffs along back row
  for (i = [0 : 3]) {
    translate([-75.0 + i * 50.0, 86.0, 0])
      standoff_part();
  }
}

// ------------------------------------------------------------------ Assembly Mockups

// Models an extruded heatsink tile of length lx and fin_n fins (supports uncut 17-fin
// tiles as well as 8-fin and 9-fin halves ripped once down the middle gap).
module heatsink_tile_geom(lx, fin_n, cut_margin = 0.0) {
  wy = (fin_n - 1) * hs_fin_pitch + hs_fin_t + cut_margin;
  // Center fin array inside wy (offset slightly when cut_margin > 0)
  y0 = -wy / 2;
  // Base plate
  translate([-lx / 2, y0, 0])
    cube([lx, wy, hs_base_t]);
  // Parallel fins running along X (lx)
  for (i = [0 : fin_n - 1]) {
    fy = y0 + i * hs_fin_pitch;
    translate([-lx / 2, fy, hs_base_t - eps])
      cube([lx, hs_fin_t, hs_h - hs_base_t + eps]);
  }
}

module thermal_tape_strips(lx, wy) {
  color("#2e90e8")
    if (wy >= 75.0) {
      for (sy = [-1, 1]) {
        translate([-lx / 2 + 2.0, sy * (wy / 4) - 10.0, 0])
          cube([lx - 4.0, 20.0, hs_tape_t]);
      }
    } else {
      // Single centered 20 mm strip along length of a cut half-tile
      translate([-lx / 2 + 2.0, -10.0, 0])
        cube([lx - 4.0, 20.0, hs_tape_t]);
    }
}

module place_tile(cx, cy, lx, fin_n, rot_deg = 0, cut_margin = 0.0) {
  wy = (fin_n - 1) * hs_fin_pitch + hs_fin_t + cut_margin;
  translate([cx, cy, 0])
    rotate([0, 0, rot_deg]) {
      thermal_tape_strips(lx, wy);
      color("#22262b")
        translate([0, 0, hs_tape_t])
          heatsink_tile_geom(lx, fin_n, cut_margin = cut_margin);
    }
}

module heatsink_array_geom() {
  // Exact 6-tile non-overlapping perimeter layout (0 scrap, 0 fins sawn):
  //   - 4 FULL UNCUT tiles (100.3 x 100.1 mm): 2 at top (+Y), 2 at bottom (-Y)
  //   - 2 tiles cut lengthwise ONCE down the gap between fin 8 and fin 9:
  //       -> 2x 8-fin halves (~46.0 x 100.3 mm) at upper-left & upper-right
  //       -> 2x 9-fin halves (~52.2 x 100.3 mm) at lower-left & lower-right
  // All 8 pieces sit strictly outside the carrier (y in [-79, +80], |x| < 114.5)
  // and clear every standoff by > 25 mm.

  // Top pair (2 uncut tiles, y = +86.0 .. +186.3, fins running along Y)
  for (sx = [-1, 1]) {
    place_tile(sx * (hs_gap / 2 + hs_w / 2),
               86.0 + hs_l / 2,
               hs_l, 17, rot_deg = 90);
  }

  // Bottom pair (2 uncut tiles, y = -185.3 .. -85.0, fins running along Y)
  for (sx = [-1, 1]) {
    place_tile(sx * (hs_gap / 2 + hs_w / 2),
               -(85.0 + hs_l / 2),
               hs_l, 17, rot_deg = 90);
  }

  // Left & Right wings (fins running vertically along Y, placed at |x| >= 138.0)
  w_half8 = 7 * hs_fin_pitch + hs_fin_t + 1.4;  // ~46.0 mm (8 fins + cut kerf flange)
  w_half9 = 8 * hs_fin_pitch + hs_fin_t + 1.4;  // ~52.2 mm (9 fins + cut kerf flange)
  for (sx = [-1, 1]) {
    // Upper wing (+Y): 8-fin half
    place_tile(sx * (hs_wing_x + w_half8 / 2),
               hs_gap / 2 + hs_l / 2,
               hs_l, 8, rot_deg = 90, cut_margin = 1.4);
    // Lower wing (-Y): 9-fin half
    place_tile(sx * (hs_wing_x + w_half9 / 2),
               -(hs_gap / 2 + hs_l / 2),
               hs_l, 9, rot_deg = 90, cut_margin = 1.4);
  }
}

module lamp_pan_geom() {
  // Real Luxel CLRR-72 geometry: straight-walled 500 x 54 mm cylindrical drum.
  // Top face of steel pan is z = 0; bottom diffuser face is z = -lamp_total_h (-54 mm).
  wall_t = 2.0;
  bevel  = 2.5;

  // Painted white steel pan + upper rim (z = -lamp_rim_h .. 0)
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

  // Straight-walled hollow opal diffuser drum (z = -54 .. -16 mm, vertical walls)
  diff_top = -(lamp_rim_h - 2.0);  // overlaps steel rim by 2 mm
  diff_h   = lamp_total_h + diff_top;
  color([0.96, 0.97, 0.99, 0.35])
    translate([0, 0, -lamp_total_h])
      difference() {
        union() {
          // Small bottom chamfer transitioning straight side wall into flat face
          cylinder(d1 = lamp_od - 2 * bevel, d2 = lamp_od, h = bevel, $fn = 72);
          translate([0, 0, bevel - eps])
            cylinder(d = lamp_od, h = diff_h - bevel + eps, $fn = 72);
        }
        // Hollow interior cavity (leaves wall_t = 2.0 mm bottom & sides)
        translate([0, 0, wall_t])
          cylinder(d = lamp_od - 2 * wall_t, h = diff_h, $fn = 72);
      }
}

module psu_mockup() {
  // Eurolamp PS-150W in assembly coordinates (centered at x=0, y=-psu_cy=+42.0)
  // Recessed to shelf_t = 1.2 mm from ceiling (z = standoff_h - shelf_t)
  z_top = standoff_h - shelf_t;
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
  z_top = standoff_h - shelf_t;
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

  // Slim 3.0 mm bolted PETG clamping straps (bottom sits at 36.0 - 31.7 = 4.3 mm above pan)
  color("#2c5d7c") {
    for (sx = [-1, 1]) {
      translate([sx * psu_strap_x, -psu_cy, standoff_h - shelf_t - psu_h - strap_t])
        rotate([0, 0, 90])
          strap_part(psu_strap_span);
    }
    translate([0, -moes_cy, standoff_h - shelf_t - moes_h - strap_t])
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
  // and Moes (-Y) recessed in the carrier, the air gap, straight 54 mm lamp
  // walls, and 90.0 mm total ceiling-to-lamp-bottom height.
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
