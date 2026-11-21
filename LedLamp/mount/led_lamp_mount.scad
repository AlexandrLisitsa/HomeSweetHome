// Parametric 3D mounting and thermodynamic cooling layout for LedLamp (Luxel CLRR-72).
//
// Thermodynamic & low-drop two-layer architecture (500 x 54 mm straight-walled pan):
//   - Goal: mount the lamp as close to the ceiling as possible (90.0 mm total drop
//     = 36.0 mm standoffs + 54.0 mm lamp) while actively cooling the central hotspot.
//   - Why off-center electronics + 12 split heatsink strips:
//       1) 0.7 mm painted steel has a ~59 mm thermal spreading length, so perimeter
//          heatsinks alone cannot cool the center hotspot.
//       2) In a 36 mm ceiling gap, >50 % of cooling is direct IR radiation from matte-
//          black aluminum to the ~22 C ceiling. Moving the PSU and Moes out to opposite
//          rim chords clears the entire center hotspot to radiate directly upward.
//       3) Ripping all 6 tiles (100.3 x 100.1 x 18.2 mm, 17 fins) lengthwise ONCE down
//          the empty 4.7 mm valley between fin 8 and fin 9 yields 6x 8-fin (~46 mm) +
//          6x 9-fin (~52.2 mm) strips (0 fins sawn, 0 scrap) with 2x 20 mm thermal tape
//          strips per strip (~77-87 % contact area) and rim-to-rim X-airflow highways.
//   - Two-piece interlocking PETG ceiling carrier (carrier_psu + carrier_moes + hub_collar):
//       Mates at (0, 0) on the single central ceiling bolt + 10 mm washer via a keyed
//       full-height S-joint, with 7 mm V-truss / spine arms passing 10.5 mm above the
//       central heatsink fins. Both component bays recess to 1.2 mm from the ceiling and
//       use 3.0 mm flush countersunk DIN 965/7991 M3x10 straps.
//
// Render any part or view (zero supports on all printable parts):
//   Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_mount.scad -Part <name>
//   Printable parts: carrier_psu, carrier_moes, hub_collar, strap_psu, strap_moes,
//                    standoff, plate_1_psu, plate_2_moes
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

/* [Eurolamp PS-150W power supply (measured: 214 x 50.53 x 27.30 mm)] */
psu_len      = 215.6;      // 214 mm measured + 1.6 mm fit clearance (215 mm nominal)
psu_w        = 51.4;       // 50.53 mm measured + 0.87 mm fit clearance
psu_h        = 27.5;       // 27.30 mm measured + 0.20 mm pillar match
psu_strap_x  = 79.0;       // hits solid unperforated (INPUT)/(OUTPUT) border zones

/* [Moes ZLD-RCW Zigbee controller (90 x 40 x 24 mm)] */
moes_len = 91.0;           // 90 mm + 1.0 mm clearance
moes_w   = 40.8;           // 40 mm + 0.8 mm clearance
moes_h   = 24.0;           // 24 mm measured height

/* [6x Heatsink tiles -> 12 split strips (100.3 x 100.1 x 18.2 mm, 17 fins)] */
hs_w         = 100.1;      // original width across 17 fins
hs_l         = 100.3;      // extrusion length (along fins)
hs_h         = 18.2;       // total heatsink height
hs_base_t    = 2.73;       // base plate thickness
hs_fin_n     = 17;         // fin count across 100.1 mm width
hs_fin_t     = 1.45;       // single fin thickness
hs_fin_pitch = (hs_w - hs_fin_t) / (hs_fin_n - 1);  // 6.1656 mm center-to-center
hs_cut_margin= 1.4;        // saw-kerf base flange left on the cut edge
hs_w8        = 7 * hs_fin_pitch + hs_fin_t + hs_cut_margin;  // ~46.01 mm (8 fins)
hs_w9        = 8 * hs_fin_pitch + hs_fin_t + hs_cut_margin;  // ~52.17 mm (9 fins)
hs_tape_t    = 0.3;        // 20 mm blue thermal tape thickness

/* [Ultra-low PETG two-piece carrier & countersunk straps] */
floor_t        = 4.0;      // outer frame around component bays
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

/* [Central interlocking bolt joint & optional outer ceiling ears] */
ceiling_bolt_d = 6.5;      // central through-bore (M6 clearance; use 8.5 for M8)
hub_d          = 30.0;     // mated central hub OD at (0, 0)
hub_h          = 7.0;      // thickness of interlocking hub & V-truss arms
hub_collar_h   = 2.5;      // clamping collar under the 10 mm washer + bolt head
joint_clear    = 0.25;     // XY clearance on interlocking S-key teeth
aux_dowel_d    = 4.8;      // optional anti-rotation 4.5 mm screw / dowel clearance

/* [Off-center bay coordinates (assembly frame: PSU at +Y, Moes at -Y)] */
psu_assy_y     = 126.0;    // PSU pushed to +Y chord (outside central hotspot)
moes_assy_y    = -136.0;   // Moes pushed to -Y chord (opposite PSU)
psu_cy         = -psu_assy_y;   // -126.0 in print frame (rotate([180,0,0]) -> +126.0)
moes_cy        = -moes_assy_y;  // +136.0 in print frame (rotate([180,0,0]) -> -136.0)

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

module bar_2d(p1, p2, w) {
  hull() {
    translate(p1) circle(d = w, $fn = 24);
    translate(p2) circle(d = w, $fn = 24);
  }
}

// Corner L-guide around a rectangular pocket at (cx, cy), keeping central ends open.
module pocket_corner_guides(cx, cy, plen, pw, arm_x = 18.0, arm_y = 10.0) {
  for (sx = [-1, 1], sy = [-1, 1]) {
    x_out = cx + sx * (plen / 2 + rail_t);
    y_out = cy + sy * (pw / 2 + rail_t);
    linear_extrude(height = rail_h)
      polygon([
        [x_out - sx * arm_x, y_out - sy * rail_t],
        [x_out,              y_out - sy * rail_t],
        [x_out,              y_out],
        [x_out - sx * arm_x, y_out]
      ]);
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
  translate([px, py, z_top - 9.5])
    cylinder(d = m3_hole_d, h = 9.5 + eps, $fn = 24);
  slot_len = pillar_w / 2 + m3_nut_w / 2 + 0.6;
  slot_cy  = py + dir_y * (slot_len / 2 - m3_nut_w / 2);
  translate([px - m3_nut_w / 2, slot_cy - slot_len / 2, z_top - m3_nut_drop - m3_nut_h])
    cube([m3_nut_w, slot_len + eps, m3_nut_h]);
}

// Full-height interlocking S-key hub half centered at (0, 0).
// side = -1 keeps y <= 0 + tongue on x < -5.5; side = +1 keeps y >= 0 + tongue on x > 5.5.
module interlocking_hub_cutout(side) {
  c = joint_clear / 2;
  key_x1 = 5.5;
  key_y  = 5.5;
  translate([0, 0, -eps])
    linear_extrude(height = hub_h + 2 * eps) {
      if (side < 0) {
        polygon([
          [-25, key_y - c], [-key_x1 + c, key_y - c], [-key_x1 + c, -c],
          [ key_x1 - c, -c], [ key_x1 - c, -key_y - c], [ 25, -key_y - c],
          [ 25, 25], [-25, 25]
        ]);
      } else {
        polygon([
          [-25, key_y + c], [-key_x1 - c, key_y + c], [-key_x1 - c, c],
          [ key_x1 + c, c], [ key_x1 + c, -key_y + c], [ 25, -key_y + c],
          [ 25, -25], [-25, -25]
        ]);
      }
    }
}

// ------------------------------------------------------------------ Printable Parts

module carrier_psu_part() {
  // Print frame: PSU bay at y = psu_cy (-126.0), hub at (0, 0), V-truss in between.
  // Plate spans x = -114.5..+114.5, y = -164.5..-89.3 (h = floor_t = 4.0 mm).
  bay_y_min = psu_cy - psu_w / 2 - pillar_w - 1.8;   // -164.5 mm
  bay_y_max = psu_cy + psu_w / 2 + pillar_w;         // -89.3 mm
  bay_l     = bay_y_max - bay_y_min;                 // 75.2 mm
  bay_cy    = (bay_y_min + bay_y_max) / 2;           // -126.9 mm
  ear_y     = bay_y_min - 9.0;                       // -173.5 mm (outer dowel ears)

  difference() {
    union() {
      // Recessed PSU bay frame plate (4.0 mm thick) with open ceiling window
      linear_extrude(height = floor_t)
        difference() {
          translate([0, bay_cy])
            rounded_rect_2d(229.0, bay_l, 8.0);
          translate([0, psu_cy])
            rounded_rect_2d(156.0, 32.0, 6.0);
        }

      // Open V-truss & central spine from (0, 0) to PSU bay (h = 7.0 mm, leaves center clear)
      linear_extrude(height = hub_h) {
        circle(d = hub_d, $fn = 48);
        // Central spine beam along x = 0 (passes 10.5 mm above center heatsink chimney)
        bar_2d([0, -5.0], [0, psu_cy + psu_pillar_dy], 16.0);
        // Twin diagonal V-ribs tying hub to inner PSU pillars
        for (sx = [-1, 1]) {
          bar_2d([sx * 6.0, -10.5], [sx * psu_strap_x, psu_cy + psu_pillar_dy], 10.0);
        }
        // Optional anti-rotation outer dowel ears at (x = +-79, y = -173.5)
        for (sx = [-1, 1]) {
          hull() {
            translate([sx * psu_strap_x, bay_y_min + 4.0]) circle(d = 14.0, $fn = 32);
            translate([sx * psu_strap_x, ear_y]) circle(d = 14.0, $fn = 32);
          }
        }
      }

      // PSU corner locating guides + 4 M3 nut-pocket pillars
      pocket_corner_guides(0, psu_cy, psu_len, psu_w, arm_x = 22.0, arm_y = 8.0);
      for (sx = [-1, 1], sy = [-1, 1]) {
        nut_pillar_body(sx * psu_strap_x, psu_cy + sy * psu_pillar_dy, psu_h);
      }
    }

    // Carve exact interlocking S-key pocket across hub + V-ribs
    interlocking_hub_cutout(-1);

    // Recess PSU pocket floor to shelf_t = 1.2 mm and keep spine flush at bay edge
    translate([0, psu_cy, shelf_t])
      linear_extrude(height = hub_h - shelf_t + eps)
        square([psu_len, psu_w], center = true);

    // Central bolt bore
    translate([0, 0, -eps])
      cylinder(d = ceiling_bolt_d, h = hub_h + 2 * eps, $fn = 32);

    // Optional outer ceiling dowel bores
    for (sx = [-1, 1]) {
      translate([sx * psu_strap_x, ear_y, -eps])
        cylinder(d = aux_dowel_d, h = hub_h + 2 * eps, $fn = 24);
    }

    // M3 bores and side-entry nut slots on PSU pillars
    for (sx = [-1, 1], sy = [-1, 1]) {
      nut_pillar_cut(sx * psu_strap_x, psu_cy + sy * psu_pillar_dy, psu_h, sy);
    }
  }
}

module carrier_moes_part() {
  // Print frame: Moes bay at y = moes_cy (+136.0), hub at (0, 0), spine beam in between.
  // Plate spans x = -51.5..+51.5, y = +104.6..+169.0 (h = floor_t = 4.0 mm).
  bay_y_min = moes_cy - moes_w / 2 - pillar_w;        // +104.6 mm
  bay_y_max = moes_cy + moes_w / 2 + pillar_w + 1.6;  // +169.0 mm
  bay_l     = bay_y_max - bay_y_min;                  // 64.4 mm
  bay_cy    = (bay_y_min + bay_y_max) / 2;            // +136.8 mm
  ear_y     = bay_y_max + 7.5;                        // +176.5 mm

  difference() {
    union() {
      // Recessed Moes bay frame plate (4.0 mm) with open ceiling window
      linear_extrude(height = floor_t)
        difference() {
          translate([0, bay_cy])
            rounded_rect_2d(103.0, bay_l, 7.0);
          translate([0, moes_cy])
            rounded_rect_2d(62.0, 22.0, 5.0);
        }

      // Spine beam from (0, 0) to Moes bay + outer ceiling dowel ear
      linear_extrude(height = hub_h) {
        circle(d = hub_d, $fn = 48);
        bar_2d([0, 5.0], [0, moes_cy - moes_pillar_dy], 16.0);
        hull() {
          translate([0, bay_y_max - 4.0]) circle(d = 14.0, $fn = 32);
          translate([0, ear_y]) circle(d = 14.0, $fn = 32);
        }
      }

      // Moes corner locating guides + 2 M3 nut-pocket pillars
      pocket_corner_guides(0, moes_cy, moes_len, moes_w, arm_x = 14.0, arm_y = 8.0);
      for (sy = [-1, 1]) {
        nut_pillar_body(0, moes_cy + sy * moes_pillar_dy, moes_h);
      }
    }

    // Carve exact interlocking S-key pocket across hub + spine
    interlocking_hub_cutout(1);

    // Recess Moes pocket floor to shelf_t = 1.2 mm and keep spine flush at bay edge
    translate([0, moes_cy, shelf_t])
      linear_extrude(height = hub_h - shelf_t + eps)
        square([moes_len, moes_w], center = true);

    // Central bolt bore
    translate([0, 0, -eps])
      cylinder(d = ceiling_bolt_d, h = hub_h + 2 * eps, $fn = 32);

    // Optional outer ceiling dowel bore
    translate([0, ear_y, -eps])
      cylinder(d = aux_dowel_d, h = hub_h + 2 * eps, $fn = 24);

    // M3 bores and side-entry nut slots on Moes pillars
    for (sy = [-1, 1]) {
      nut_pillar_cut(0, moes_cy + sy * moes_pillar_dy, moes_h, sy);
    }
  }
}

module hub_collar_part() {
  // Rigid washer collar bridging both interlocking halves under the 10 mm steel washer.
  difference() {
    cylinder(d = hub_d, h = hub_collar_h, $fn = 48);
    translate([0, 0, -eps])
      cylinder(d = ceiling_bolt_d, h = hub_collar_h + 2 * eps, $fn = 32);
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
      cylinder(r = ceil_r, h = standoff_flange_h, $fn = 48);
      for (a = [0, 90, 180, 270]) {
        rotate([0, 0, a])
          translate([0, -1.75, standoff_flange_h - eps])
            linear_extrude(height = ceil_r - col_r + eps, scale = [col_r / ceil_r, 1])
              translate([col_r, 0])
                square([ceil_r - col_r, 3.5]);
      }
      cylinder(r = col_r, h = z_flare + eps, $fn = 48);
      translate([0, 0, z_flare])
        cylinder(r1 = col_r, r2 = lamp_r, h = flare_h, $fn = 48);
    }

    translate([0, 0, -eps])
      cylinder(d = standoff_bore_d, h = standoff_h + 2 * eps, $fn = 32);

    if (standoff_two_stage) {
      translate([0, 0, standoff_h - 8.5])
        cylinder(d = 8.4, h = 4.5, $fn = 6);
    }

    translate([0, 0, standoff_h - 0.8])
      linear_extrude(height = 0.8 + eps)
        difference() {
          circle(r = lamp_r - 2.2, $fn = 48);
          circle(r = lamp_r - 5.2, $fn = 48);
        }
  }
}

module plate_1_psu_part() {
  // Fits on Bambu Lab P2S (256 x 256 mm): carrier_psu + 2x strap_psu + 4x standoff + hub_collar
  translate([0, 66.0, 0])
    carrier_psu_part();

  // 4 standoffs tucked into the empty front-left / front-right corners beside the V-truss
  for (sx = [-1, 1], dy = [20.0, 62.0]) {
    translate([sx * 95.0, dy, 0])
      standoff_part();
  }

  // Clamping collar in left mid pocket clear of V-truss & standoffs
  translate([-54.0, 64.0, 0])
    hub_collar_part();

  // 2x PSU straps across the top row clear of central hub (y = 81)
  translate([-46.0, 96.0, 0]) strap_part(psu_strap_span);
  translate([ 46.0, 96.0, 0]) strap_part(psu_strap_span);
}

module plate_2_moes_part() {
  // Compact second plate: carrier_moes + strap_moes
  translate([-18.0, -92.0, 0])
    carrier_moes_part();
  translate([58.0, 0, 0])
    rotate([0, 0, 90])
      strap_part(moes_strap_span);
}

// ------------------------------------------------------------------ Assembly Mockups

module heatsink_tile_geom(lx, fin_n, cut_margin = 0.0) {
  wy = (fin_n - 1) * hs_fin_pitch + hs_fin_t + cut_margin;
  y0 = -wy / 2;
  translate([-lx / 2, y0, 0])
    cube([lx, wy, hs_base_t]);
  for (i = [0 : fin_n - 1]) {
    fy = y0 + i * hs_fin_pitch;
    translate([-lx / 2, fy, hs_base_t - eps])
      cube([lx, hs_fin_t, hs_h - hs_base_t + eps]);
  }
}

module thermal_tape_strips(lx, wy) {
  // Two parallel 20 mm thermal tape strips cover ~77-87 % of each 46/52 mm strip base!
  color("#2e90e8")
    for (sy = [-1, 1]) {
      translate([-lx / 2 + 2.0, sy * (wy / 4) - 10.0, 0])
        cube([lx - 4.0, 20.0, hs_tape_t]);
    }
}

module place_strip(cx, cy, lx, fin_n, rot_deg = 0) {
  wy = (fin_n - 1) * hs_fin_pitch + hs_fin_t + hs_cut_margin;
  translate([cx, cy, 0])
    rotate([0, 0, rot_deg]) {
      thermal_tape_strips(lx, wy);
      color("#22262b")
        translate([0, 0, hs_tape_t])
          heatsink_tile_geom(lx, fin_n, cut_margin = hs_cut_margin);
    }
}

module heatsink_array_geom() {
  // Exact 6 tiles -> 12 strips (6x 8-fin ~46.0 mm + 6x 9-fin ~52.2 mm), zero waste:
  //   - 6 strips directly over the central hotspot (fins along X left<->right,
  //     20 mm central air chimney over (0, 0), open radiation straight to ceiling)
  //   - 4 wing strips at |x| = 120.3..220.6 (10 mm boundary-layer reset gap from center)
  //   - 2 lower quadrant strips flanking Moes (fins along Y radially out bottom rim)

  // Hot center Zone: 3 rows x 2 strips (x = +-60.15, span +-(10.0..110.3), fins along X)
  for (sx = [-1, 1]) {
    place_strip(sx * (10.0 + hs_l / 2),  60.0, hs_l, 8, rot_deg = 0);  // Row 1 (+Y): 8-fin
    place_strip(sx * (10.0 + hs_l / 2),   0.0, hs_l, 9, rot_deg = 0);  // Row 2 (center): 9-fin
    place_strip(sx * (10.0 + hs_l / 2), -62.0, hs_l, 8, rot_deg = 0);  // Row 3 (-Y): 8-fin
  }

  // Rim wings: 2x 8-fin upper (+Y) + 2x 9-fin lower (-Y), fins along X
  for (sx = [-1, 1]) {
    place_strip(sx * (120.3 + hs_l / 2),  31.0, hs_l, 8, rot_deg = 0);  // Upper wing
    place_strip(sx * (120.3 + hs_l / 2), -34.1, hs_l, 9, rot_deg = 0);  // Lower wing
  }

  // Lower quadrants flanking Moes carrier: 2x 9-fin, fins radially along Y
  for (sx = [-1, 1]) {
    place_strip(sx * (61.0 + hs_w9 / 2), -(96.0 + hs_l / 2), hs_l, 9, rot_deg = 90);
  }
}

module lamp_pan_geom() {
  wall_t = 2.0;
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
        translate([0, 0, wall_t])
          cylinder(d = lamp_od - 2 * wall_t, h = diff_h, $fn = 72);
      }
}

module psu_mockup() {
  z_top = standoff_h - shelf_t;
  z_bot = z_top - 27.3;
  color("#6d7176")
    translate([-107.0, psu_assy_y - 50.53 / 2, z_bot])
      cube([214.0, 50.53, 27.3]);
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

  // Two-piece interlocking PETG ceiling carrier flipped ceiling-side-up at z = standoff_h
  translate([0, 0, standoff_h])
    rotate([180, 0, 0]) {
      color("#3d7ea6") carrier_psu_part();
      color("#4b90ba") carrier_moes_part();
      color("#2c5d7c")
        translate([0, 0, hub_h])
          hub_collar_part();
    }

  // Slim 3.0 mm countersunk PETG straps
  color("#2c5d7c") {
    for (sx = [-1, 1]) {
      translate([sx * psu_strap_x, psu_assy_y, standoff_h - shelf_t - psu_h - strap_t])
        rotate([0, 0, 90])
          strap_part(psu_strap_span);
    }
    translate([0, moes_assy_y, standoff_h - shelf_t - moes_h - strap_t])
      rotate([0, 0, 90])
        strap_part(moes_strap_span);
  }

  psu_mockup();
  moes_mockup();

  // Central ceiling bolt head + 10 mm washer below collar
  color("#c8ced6") {
    translate([0, 0, standoff_h - hub_h - hub_collar_h - 1.5])
      cylinder(d = 14.0, h = 1.5, $fn = 32);
    translate([0, 0, standoff_h - hub_h - hub_collar_h - 5.5])
      cylinder(d = 10.0, h = 4.0, $fn = 6);
  }
}

module section_geom() {
  // Cut along x = 0 keeping x <= 0 so the +X side camera shows the central bolt
  // joint, open-center heatsinks with 10.5 mm V-truss clearance, PSU at +Y rim,
  // Moes at -Y rim, straight 54 mm lamp walls, and 90.0 mm total ceiling drop.
  intersection() {
    assembly_geom();
    translate([-300, -300, -100])
      cube([300, 600, 200]);
  }
}

// ------------------------------------------------------------------ Dispatch

if (part == "carrier_psu") {
  carrier_psu_part();
} else if (part == "carrier_moes") {
  carrier_moes_part();
} else if (part == "hub_collar") {
  hub_collar_part();
} else if (part == "strap_psu") {
  strap_part(psu_strap_span);
} else if (part == "strap_moes") {
  strap_part(moes_strap_span);
} else if (part == "standoff") {
  standoff_part();
} else if (part == "plate_1_psu") {
  plate_1_psu_part();
} else if (part == "plate_2_moes") {
  plate_2_moes_part();
} else if (part == "assembly") {
  assembly_geom();
} else if (part == "section") {
  section_geom();
} else {
  assert(false, str("Unknown part: ", part));
}
