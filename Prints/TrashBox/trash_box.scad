// Parametric boxes with separate vertical lift-off flush ("in-pocket") lids
// and a closed (blind) recessed 1-finger pull pocket.
// Designed for white PETG on a Bambu Lab P2S (0.4 mm nozzle, 0.28 mm draft layers,
// 3.0 mm cellular hollow walls with 1.12 mm solid horizontal bridges and 0.84 mm vertical web ribs).
//
// Render:
//   Prints/tools/scad_render.ps1 Prints/TrashBox/trash_box.scad -Part <name>
//   parts: test_box, test_lid, box_150, lid_150, box_100, lid_100
//   views: assembly, open, section, section_pull
//
// Coordinates (printable parts):
//   Centered in X/Y around (0, 0), resting on Z = 0.
//   Lids print top-face-down on Z = 0 for a uniform Textured PEI finish.

include <BOSL2/std.scad>

part = "assembly";

/* [Outer Box Dimensions] */
box_w     = 65.0;   // outer width (Y for 150 mm box)
box_h     = 130.0;  // outer height (Z)
box_l_150 = 150.0;  // large box outer length
box_l_100 = 100.0;  // small box outer length
test_l    = 65.0;   // Plate 1 test coupon length
test_h    = 21.28;  // Plate 1 test coupon height (76 x 0.28 mm layers; 3.92 mm cup-to-floor gap)
r_out     = 4.0;    // outer vertical corner radius

/* [Walls, Floor & Internal Flush-Lid Ledge (0.28 mm layer multiples)] */
wall_t       = 3.0;  // cellular hollow double-skin wall (0.84 outer + 1.32 cell + 0.84 inner)
floor_t      = 1.68; // solid floor thickness (6 layers)
floor_cove   = 0.84; // internal 45 deg floor-to-wall strengthening chamfer (3 layers)
rim_wall_t   = 2.0;  // upper solid rim wall surrounding the flush lid
ledge_w      = 2.6;  // horizontal shelf width supporting the lid
ledge_wall   = rim_wall_t + ledge_w;  // 4.6 mm total wall thickness at shelf
ledge_ramp_h = 2.24; // internal transition height (35.5 deg walls, 44.2 deg corners)
ledge_flat_h = 0.56; // vertical throat collar directly beneath shelf (2 layers)
lid_recess   = 2.80; // pocket depth from top rim to shelf (10 layers)

bot_ch     = 0.56;   // outer bottom chamfer (2 layers, elephant-foot relief)
top_ch_out = 0.4;    // outer top rim chamfer
top_ch_in  = 0.4;    // inner top rim lead-in chamfer (leaves 1.2 mm rim crest)

r_cav        = r_out - wall_t;            // 1.0 mm inner cavity corner radius
r_floor_cove = max(0.4, r_cav - floor_cove); // 0.4 mm minimum corner radius at floor cove
r_rim        = r_out - rim_wall_t;        // 2.0 mm upper pocket corner radius
r_thr        = 0.8;                       // throat corner radius inside ledge_wall

/* [Cellular Hollow Wall Structure (explicit air ring + solid cross-bridges)] */
cell_skin      = 0.84; // 2 x 0.42 mm solid outer and inner skins
cell_mid       = wall_t / 2; // 1.50 mm centerline inset from outer face
cell_rib_w     = 0.84; // 2 x 0.42 mm solid vertical web rib on long walls
cell_bridge_h  = 1.12; // solid horizontal diaphragm bridge height (4 x 0.28 mm layers)
cell_z_bot_pad = 0.84; // solid wall band above floor cove (cells start at Z = 3.36 mm)
cell_z_top_pad = 1.12; // solid wall band directly beneath ledge ramp

/* [Flush Lift-Off Lid (prints top-face-down at Z = 0..lid_t)] */
lid_fit    = 0.30;  // radial clearance per side inside upper rim pocket
lid_t      = 2.52;  // lid plate thickness (9 layers -> sits 0.28 mm flush below rim)
lid_ch_top = 0.4;   // chamfer on visible top face (Z = 0 in print orientation)
lid_ch_bot = 0.56;  // self-centering lead-in chamfer on underside (2 layers, Z = lid_t)

/* [Closed Blind Recessed 1-Finger Pull Pocket] */
slot_l             = 28.0; // top entry opening length (1 finger)
slot_w             = 17.0; // top entry opening width (R8.5 mm ends)
slot_ch_top        = 0.56; // 45 deg chamfer on visible top face (2 layers)
slot_ch_bot        = 0.84; // 45 deg inner finger-hook lip bevel on lid underside (3 layers)
cup_lip            = 4.0;  // symmetric undercut hook lip along both +/-Y long edges
cup_end_gap        = 2.0;  // end clearance past slot_ch_bot so cup walls sit on flat plate
cup_wall           = 2.0;  // enclosed cup perimeter wall thickness
cup_floor          = 1.40; // closed pocket floor thickness (5 solid 0.28 mm layers)
cup_depth_straight = 7.00; // straight vertical cavity wall inside cup (25 layers)
cup_taper_h        = 4.48; // 45 deg bowl taper narrowing bridge span to 16.04 mm (16 layers)

cup_in_l        = slot_l + 2 * cup_end_gap;          // 32.0 mm
cup_in_w        = slot_w + 2 * cup_lip;              // 25.0 mm
r_cup_in        = slot_w / 2;                        // 8.5 mm
cup_out_l       = cup_in_l + 2 * cup_wall;           // 36.0 mm
cup_out_w       = cup_in_w + 2 * cup_wall;           // 29.0 mm
r_cup_out       = r_cup_in + cup_wall;               // 10.5 mm
cup_in_taper_z  = lid_t + cup_depth_straight;        // 9.52 mm
cup_cav_top_z   = cup_in_taper_z + cup_taper_h;      // 14.00 mm (11.48 mm clear under lip)
cup_total_h     = cup_cav_top_z + cup_floor;         // 15.40 mm (55 layers, 12.88 mm below plate)
cup_out_taper_z = cup_total_h - cup_taper_h;         // 10.92 mm

$fn = 64;
eps = 0.02;

// ---------------------------------------------------------------- 2D paths
// Counter-clockwise rounded rectangle path with constant point count for skin().
function rrect_path(l, w, r, n = 16) =
  let(
    rr = max(0.05, r),
    hx = l / 2 - rr,
    hy = w / 2 - rr
  )
  assert(hx > 0 && hy > 0, str("Invalid rrect_path dimensions: ", l, " x ", w, " r=", rr))
  concat(
    [for (i = [0 : n]) let(a = -90 + 90 * i / n) [ hx + rr * cos(a), -hy + rr * sin(a)]],
    [for (i = [0 : n]) let(a =   0 + 90 * i / n) [ hx + rr * cos(a),  hy + rr * sin(a)]],
    [for (i = [0 : n]) let(a =  90 + 90 * i / n) [-hx + rr * cos(a),  hy + rr * sin(a)]],
    [for (i = [0 : n]) let(a = 180 + 90 * i / n) [-hx + rr * cos(a), -hy + rr * sin(a)]]
  );

// Counter-clockwise stadium (oval) path centered at (0, 0) along X.
function stadium_path(l, w, n = 32) =
  let(
    r  = w / 2,
    cx = (l - w) / 2
  )
  assert(cx >= 0, str("Invalid stadium_path: l=", l, " w=", w))
  concat(
    [for (i = [0 : n]) let(a = -90 + 180 * i / n) [ cx + r * cos(a), r * sin(a)]],
    [for (i = [0 : n]) let(a =  90 + 180 * i / n) [-cx + r * cos(a), r * sin(a)]]
  );

// Lift a 2D path to constant Z for BOSL2 skin().
function z_slice(pts, z) = [for (p = pts) [p.x, p.y, z]];

// ---------------------------------------------------------------- Box body
module box_outer(l, w, h) {
  skin([
    z_slice(rrect_path(l - 2 * bot_ch,     w - 2 * bot_ch,     r_out - bot_ch),     0),
    z_slice(rrect_path(l,                  w,                  r_out),              bot_ch),
    z_slice(rrect_path(l,                  w,                  r_out),              h - top_ch_out),
    z_slice(rrect_path(l - 2 * top_ch_out, w - 2 * top_ch_out, r_out - top_ch_out), h)
  ], slices = 0, method = "direct");
}

module box_cavity(l, w, h) {
  ledge_z_top  = h - lid_recess;
  ledge_z_flat = ledge_z_top - ledge_flat_h;
  ledge_z_bot  = ledge_z_flat - ledge_ramp_h;
  assert(ledge_z_bot > floor_t + floor_cove, "Box height too small for floor cove and ledge ramp");

  union() {
    // Lower cavity + internal ledge ramp + vertical throat collar.
    skin([
      z_slice(rrect_path(l - 2 * (wall_t + floor_cove), w - 2 * (wall_t + floor_cove), r_floor_cove), floor_t),
      z_slice(rrect_path(l - 2 * wall_t,                w - 2 * wall_t,                r_cav),              floor_t + floor_cove),
      z_slice(rrect_path(l - 2 * wall_t,                w - 2 * wall_t,                r_cav),              ledge_z_bot),
      z_slice(rrect_path(l - 2 * ledge_wall,            w - 2 * ledge_wall,            r_thr),              ledge_z_flat),
      z_slice(rrect_path(l - 2 * ledge_wall,            w - 2 * ledge_wall,            r_thr),              ledge_z_top + eps)
    ], slices = 0, method = "direct");

    // Upper flush-lid pocket + inner lead-in chamfer (strictly wider than throat).
    skin([
      z_slice(rrect_path(l - 2 * rim_wall_t, w - 2 * rim_wall_t, r_rim), ledge_z_top),
      z_slice(rrect_path(l - 2 * rim_wall_t, w - 2 * rim_wall_t, r_rim), h - top_ch_in),
      z_slice(
        rrect_path(
          l - 2 * (rim_wall_t - top_ch_in - eps),
          w - 2 * (rim_wall_t - top_ch_in - eps),
          r_rim + top_ch_in + eps
        ),
        h + eps
      )
    ], slices = 0, method = "direct");
  }
}

module wall_cells(l, w, h) {
  ledge_z_bot = h - lid_recess - ledge_flat_h - ledge_ramp_h;
  z0 = floor_t + floor_cove + cell_z_bot_pad;
  z1 = ledge_z_bot - cell_z_top_pad;
  z_span = z1 - z0;
  n_tiers = max(1, round(z_span / 30));
  tier_h = (z_span - (n_tiers - 1) * cell_bridge_h) / n_tiers;

  if (z_span > 2.0 && tier_h > 0) {
    for (t = [0 : n_tiers - 1]) {
      let(zt = z0 + t * (tier_h + cell_bridge_h))
      translate([0, 0, zt])
        linear_extrude(height = tier_h)
          difference() {
            polygon(rrect_path(l - 2 * cell_skin, w - 2 * cell_skin, r_out - cell_skin));
            polygon(rrect_path(l - 2 * (wall_t - cell_skin), w - 2 * (wall_t - cell_skin), r_cav + cell_skin));
            if (l >= 95) {
              for (sx = [-1, 1], sy = [-1, 1])
                translate([sx * (l / 5), sy * (w / 2 - cell_mid)])
                  square([cell_rib_w, wall_t], center = true);
            }
          }
    }
  }
}

module box_body(l, w, h) {
  difference() {
    box_outer(l, w, h);
    union() {
      box_cavity(l, w, h);
      wall_cells(l, w, h);
    }
  }
}

// ---------------------------------------------------------------- Flush lid
module lid_part(l, w) {
  lid_l = l - 2 * (rim_wall_t + lid_fit);
  lid_w = w - 2 * (rim_wall_t + lid_fit);
  r_lid = r_rim - lid_fit;

  difference() {
    union() {
      // Flat flush lid plate (top face down on Z = 0).
      skin([
        z_slice(rrect_path(lid_l - 2 * lid_ch_top, lid_w - 2 * lid_ch_top, r_lid - lid_ch_top), 0),
        z_slice(rrect_path(lid_l,                  lid_w,                  r_lid),              lid_ch_top),
        z_slice(rrect_path(lid_l,                  lid_w,                  r_lid),              lid_t - lid_ch_bot),
        z_slice(rrect_path(lid_l - 2 * lid_ch_bot, lid_w - 2 * lid_ch_bot, r_lid - lid_ch_bot), lid_t)
      ], slices = 0, method = "direct");

      // Enclosed underside finger-cup outer shell (overlaps plate by eps).
      skin([
        z_slice(rrect_path(cup_out_l,                   cup_out_w,                   r_cup_out),               lid_t - eps),
        z_slice(rrect_path(cup_out_l,                   cup_out_w,                   r_cup_out),               cup_out_taper_z),
        z_slice(rrect_path(cup_out_l - 2 * cup_taper_h, cup_out_w - 2 * cup_taper_h, r_cup_out - cup_taper_h), cup_total_h)
      ], slices = 0, method = "direct");
    }

    union() {
      // Top 1-finger entry opening with inner undercut hook-lip bevel.
      skin([
        z_slice(stadium_path(slot_l + 2 * (slot_ch_top + eps), slot_w + 2 * (slot_ch_top + eps)), -eps),
        z_slice(stadium_path(slot_l, slot_w), slot_ch_top),
        z_slice(stadium_path(slot_l, slot_w), lid_t - slot_ch_bot),
        z_slice(stadium_path(slot_l + 2 * (slot_ch_bot + eps), slot_w + 2 * (slot_ch_bot + eps)), lid_t + eps)
      ], slices = 0, method = "direct");

      // Blind internal finger-hook cavity closed by cup_floor at Z = cup_cav_top_z..cup_total_h.
      skin([
        z_slice(rrect_path(cup_in_l,                   cup_in_w,                   r_cup_in),               lid_t),
        z_slice(rrect_path(cup_in_l,                   cup_in_w,                   r_cup_in),               cup_in_taper_z),
        z_slice(rrect_path(cup_in_l - 2 * cup_taper_h, cup_in_w - 2 * cup_taper_h, r_cup_in - cup_taper_h), cup_cav_top_z)
      ], slices = 0, method = "direct");
    }
  }
}

// Flip lid upside-down from print orientation and seat on the box ledge (or lift by z_lift).
module lid_installed(l, w, h, z_lift = 0) {
  translate([0, 0, h - lid_recess + lid_t + z_lift])
    rotate([180, 0, 0])
      lid_part(l, w);
}

// ---------------------------------------------------------------- Inspection views
module show_pair(z_lift = 0) {
  // Align both boxes on X = -75 mm with a 19 mm gap between them.
  translate([0, -42, 0]) {
    color("#F2F4F7") box_body(box_l_150, box_w, box_h);
    color("#8CBCE8") lid_installed(box_l_150, box_w, box_h, z_lift);
  }
  translate([-25, 42, 0]) {
    color("#F2F4F7") box_body(box_l_100, box_w, box_h);
    color("#8CBCE8") lid_installed(box_l_100, box_w, box_h, z_lift);
  }
}

module show_section() {
  // Slice the 150 mm box + seated lid along Y = 0, keeping Y >= 0.
  module half_y() {
    difference() {
      children();
      translate([-box_l_150, -box_w, -1])
        cube([box_l_150 * 2, box_w, box_h + 10]);
    }
  }
  color("#F2F4F7") half_y() box_body(box_l_150, box_w, box_h);
  color("#8CBCE8") half_y() lid_installed(box_l_150, box_w, box_h, 0);
}

module show_section_pull() {
  // Slice the 150 mm box + seated lid along X = 0, keeping X >= 0,
  // exposing both +/-Y undercut hook lips and the closed pocket floor.
  module half_x() {
    difference() {
      children();
      translate([-box_l_150, -box_w, -1])
        cube([box_l_150, box_w * 2, box_h + 10]);
    }
  }
  color("#F2F4F7") half_x() box_body(box_l_150, box_w, box_h);
  color("#8CBCE8") half_x() lid_installed(box_l_150, box_w, box_h, 0);
}

// ---------------------------------------------------------------- Part selector
if      (part == "test_box")     box_body(test_l, box_w, test_h);
else if (part == "test_lid")     lid_part(test_l, box_w);
else if (part == "box_150")      box_body(box_l_150, box_w, box_h);
else if (part == "lid_150")      lid_part(box_l_150, box_w);
else if (part == "box_100")      rotate([0, 0, 90]) box_body(box_l_100, box_w, box_h);
else if (part == "lid_100")      rotate([0, 0, 90]) lid_part(box_l_100, box_w);
else if (part == "assembly")     show_pair(0);
else if (part == "open")         show_pair(35);
else if (part == "section")      show_section();
else if (part == "section_pull") show_section_pull();
else assert(false, str("Unknown part: ", part));
