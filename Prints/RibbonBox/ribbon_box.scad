// Satin ribbon case: five rolls in a row, AMS style.
// One PETG base split into 5 bays, one clear PETG lid hinged at the back. All PETG.
// Both parts are ~278.5 mm long and print flat, turned -45 deg on the 256 mm P2S plate.
//
// Render: Prints/tools/scad_render.ps1 Prints/RibbonBox/ribbon_box.scad -Part <name>
//   parts: base, lid, axle, nut_cap, head_cap
//   plates: plate_base, lid45, clamp_test, hinge_test, caps
//   views: assembly, open, exploded, section, clamp, clamp_iso, hinge_section
// Coordinates: the inner cavity starts at x=0, y=0 (front wall at y<0), z=floor.

include <BOSL2/std.scad>

part = "assembly";

/* [Roll, measured from photos: confirm with a caliper] */
roll_d   = 76;    // outer diameter of a full roll
roll_w   = 50;    // ribbon width
core_od  = 24;    // cardboard core, outside
core_id  = 18;    // cardboard core, inside

/* [Case] */
n_bays    = 5;
side_gap  = 0.75;  // roll side to divider cradle boss, each side
div_t     = 4;     // axle cradle boss width: two 1.5 mm pockets + 1 mm web (keeps bay pitch)
div_thin  = 1.26;  // base divider wall (3 x 0.42 mm lines) outside the cradle boss
div_lid_t = 0.84;  // lid divider wall (2 x 0.42 mm lines)
W         = 1.68;  // base walls (4 x 0.42 mm lines = 2 loops, zero gap-fill)
W_lid     = 1.26;  // lid walls (3 x 0.42 mm lines, clearer & lighter)
We        = 2.52;  // end-wall outer offset: keeps 1.02 mm solid skin behind 1.5 mm axle pockets
F         = 1.2;   // floor (5 layers @ 0.24 mm or 6 @ 0.20 mm)
T         = 1.2;   // lid top (thinner clear PETG = higher clarity & faster print)
r_out     = 10;    // outer vertical corner rounding (matches already-printed lid)
fit       = 0.30;  // sliding clearance (lip); PETG prints a little fat
bot_gap   = 4;     // floor to full roll
top_gap   = 3;     // full roll to lid ceiling: keeps the axle in its cradle
fb_gap    = 4;     // roll to front/back wall

BW = roll_w + 2 * side_gap;                       // bay width 51.5
IX = n_bays * BW + (n_bays - 1) * div_t;          // 273.5
IY = roll_d + 2 * fb_gap;                         // 84
IZ = roll_d + bot_gap + top_gap;                  // 83
ax_y = IY / 2;
ax_z = F + bot_gap + roll_d / 2;                  // axle centre height (43.2)
function bay_x0(i) = i * (BW + div_t);            // left inner face of bay i (at cradle boss)
function div_x0(j) = bay_x0(j) - div_t;           // left face of divider j cradle boss (1..n-1)

/* [Axle] */
axle_d    = core_id - 1;   // 17, roll spins freely on it
jr        = 4;             // journal radius
slot_w    = 2 * jr + 0.6;  // cradle slot width
body_l    = BW - 0.6;      // 0.3 mm to each cradle boss face: little side play
jl        = 1.4;           // journal: 0.3 gap + 1.1 into its pocket; reaches at most 1.4 of 1.5 mm
pocket_d  = 1.5;           // journal pocket depth in the end walls (leaves 1.02 mm outer skin)
pocket_div = 1.5;          // journal pocket depth from each side of a divider (web = 1.0 mm)
cone      = (axle_d - 2 * jr) / 2;   // 45 deg shoulder, prints standing without support
axle_wall = 1.26;          // hollow tube radial wall (3 x 0.42 mm lines, zero infill)
axle_bore = 4.8;           // through-bore in Ø8 journals (1.6 mm wall)
boss_w    = slot_w + 4.4;  // 13.0 mm flat cradle boss along Y
boss_ramp = 2.5;           // ~29 deg front/back ramp into the thin divider plate
boss_z1   = ax_z - slot_w / 2 - 2.5;                  // bottom of full-width boss (2.5 mm below cradle)
boss_z0   = boss_z1 - (div_t - div_thin) / 2;         // 45 deg underside bevel start (zero supports)

/* [Lid joint] */
z_s      = ax_z + jr + 6;              // base wall top / lid bottom (53.2)
lip_t    = 0.84;                       // inner alignment lip (2 x 0.42 mm lines)
lip_h    = 4.5;
lip_step = (W_lid + fit + lip_t) - W;  // 0.72 mm inward step, supported by a 45 deg inner bevel
top_z    = F + IZ + T;                 // outer top of the lid (85.4)

/* [Pull slots] */
slot_len    = roll_w + 1.5; // 51.5 (outer bays trimmed 2.0 mm clear of r_out=10 corner pillars -> 49.5 mm clear)
slot_gap    = 2.4;          // full-width lower vertical opening inside (4.08 mm at outer face via 45 deg exit floor)
slot_haunch = 3.0;          // 45 deg upper corner haunches narrowing the flat bridged ceiling by 6 mm
slot_in_z   = F + 2.4;      // bottom of the inner opening = floor of the clamp pocket (3.6)
// Each slot has a 45 deg down-sloped exit floor (faces up, zero overhang), full-width lower opening,
// 45 deg upper corner haunches, and a flat bridged ceiling (4 parallel lines @ 25 mm/s PETG bridge speed),
// eliminating the down-sloped hanging outer lip that Studio flags as a "floating cantilever".

/* [Ribbon clamp: a springy tongue inside each bay, in front of the slot] */
// From the roll the ribbon goes up over the tongue's top, down the 2 mm pocket
// between the tongue and the front wall, and out of the slot at its bottom.
// In the pocket it snakes inside a nose on the tongue and outside a ridge on the
// wall. Pulling the end slides it out; anything pulling it back in (the roll
// turning back) tightens the S-bend and the wrap over the tongue, so it grips.
// Ridge and nose never touch (0.5 mm print gaps): they overlap by 1 mm sideways
// and sit 1 mm apart in height, so it prints without supports. To thread a new
// roll, open the lid, pull the tongue's top tab toward the roll and drop the
// ribbon down the pocket into the slot.
clamp_w   = 44;                   // narrower than the ribbon: clear of the rounded end corners
clamp_gap = 2.2;                  // pocket, wall face to tongue (overlap = gap - 2 * cl = 1.0)
clamp_t   = 1.4;                  // tongue thickness: PETG at 1.4 is as stiff as PLA at 1.2 (E * t^3)
clamp_h   = F + 19;               // tongue top (20.2); a full roll is >= 11 mm away up there
clamp_cl  = 0.6;                  // print gap at the nose and the ridge tips (PETG fuses tighter gaps)
ridge_z   = F + 9;                // ridge on the wall: z 10.2..13.2
nose_z    = F + 13;               // nose on the tongue: z 14.2..17.2
clamp_lip = 1.5;                  // finger tab on the tongue's top, toward the roll

/* [Snap] */
snap_bump = 1.0;          // PETG tabs are softer: a bigger catch keeps the lid shut
bump_w    = 10;
tab_w     = 16;
tab_t     = 1.6;
snap_x    = [IX * 0.2, IX * 0.8];

/* [Hinge] */
hk_r          = 5;                      // knuckle radius: Ø10 leaves ~1.7 mm of PETG around the M3 nut
hy            = IY + W + 0.3 + hk_r;    // hinge axis y (z = z_s)
// Hinge pin = Chinese M3x16 round-head screw (Ø2.8 thread, Ø6.9 x ~2.0 flat-bottomed head)
// + M3 hex nut (5.44 AF x <=2.5 thick), locked behind flush press-fit PETG caps at both ends.
// Stack under the screw head: lid_bearing 8.5 + gap 0.5 + base_bearing 4.5 + nut 2.5 = 16.0 mm.
// Both knuckles extend inward for the caps so hk_x0 stays at 14 mm and the 45 deg bed fit is unchanged.
pin_free      = 3.3;                    // clearance bore for Ø2.8 mm thread; PETG holes print ~0.2 mm small
nut_af        = 5.7;                    // hex pocket for 5.44 mm nut (snug in PETG)
nut_h         = 2.5;                    // nut thickness (up to 2.5 mm)
head_d        = 7.4;                    // recess for Ø6.9 mm round screw head (0.5 mm PETG clearance)
head_h        = 2.3;                    // head height (~2.0 mm) + 0.3 mm margin before cap backstop
cap_h         = 2.8;                    // pocket depth allowance (keeps nut_pocket_d = 5.3 / head_pocket_d = 5.1 unchanged)
cap_flange_d  = 2 * hk_r;               // decorative outer button Ø matching Ø10 knuckle face completely
cap_flange_h  = 1.0;                    // decorative button thickness outside knuckle face
cap_c_bot     = 0.35;                   // 45 deg bottom bevel on bed (clean button edge + zero elephant's foot)
cap_stem_h    = 2.5;                    // split-spring stem length inside pocket (0.3 mm margin so flange seats flush)
cap_leg_t     = 0.84;                   // spring jaw radial wall (2 x 0.42 mm lines, compliant without splitting knuckle)
cap_bump      = 0.22;                   // outward retention bulge near jaw tip (<33 deg self-supporting ramp)
cap_lead_h    = 0.55;                   // tip lead-in bevel height
cap_lead_in   = 0.45;                   // tip lead-in radial taper for effortless blind insertion
cap_nut_span  = nut_af - 0.20;          // 5.50 mm nominal tip-to-tip span across vertical hex flats (Medium)
cap_head_d    = head_d - 0.20;          // 7.20 mm nominal tip-to-tip Ø across horizontal bore walls (Medium)
cap_jaw_ang   = 55;                     // head_cap curved jaw arc (deg); leaves 125 deg open at top/bottom clearing bore droop
cap_nut_w     = 2.8;                    // nut_cap leg width along X (fits inside flat vertical walls, clears 60 deg hex peaks)
hk_gap        = 0.5;                    // between knuckles: PETG must not fuse them
base_bearing  = 4.5;                    // solid base knuckle bearing behind the nut
lid_bearing   = 8.5;                    // solid lid knuckle bearing behind the screw head
nut_pocket_d  = nut_h + cap_h;          // 5.3 mm total hex channel (nut + flush nut cap)
head_pocket_d = head_h + cap_h;         // 5.1 mm total round recess (head + flush head cap)
hk_base       = base_bearing + nut_pocket_d;   // 9.8 mm
hk_lid        = lid_bearing + head_pocket_d;   // 13.6 mm
hk_x0         = 14;                     // outer base knuckle starts here, clear of the rounded corner
// Two short hinges, one per end. The base knuckles sit outside, the lid knuckles
// inside, so the lid is trapped between them and can't slide sideways.
base_hk_x = [hk_x0, IX - hk_x0 - hk_base];
lid_hk_x  = [hk_x0 + hk_base + hk_gap, IX - hk_x0 - hk_base - hk_gap - hk_lid];

$fn = 64;
eps = 0.01;

// ---------------------------------------------------------------- 2D outlines
module rrect(x0, y0, x1, y1, r) {
  translate([x0 + r, y0 + r]) offset(r = r) square([x1 - x0 - 2 * r, y1 - y0 - 2 * r]);
}
module outer2d() { rrect(-We, -W, IX + We, IY + W, r_out); }
module base_cav2d(grow = 0) { offset(delta = grow - W) outer2d(); }
module lid_cav2d(grow = 0)  { offset(delta = grow - W_lid) outer2d(); }
module lip_out2d()          { offset(delta = -(W_lid + fit)) outer2d(); }
module lip_in2d()           { offset(delta = -(W_lid + fit + lip_t)) outer2d(); }
module slab(z0, z1) { translate([0, 0, z0]) linear_extrude(z1 - z0) children(); }

module both_faces() { children(); translate([0, IY, 0]) mirror([0, 1, 0]) children(); }

// ---------------------------------------------------------------- base (PETG)
// Catch for the lid's clip: a long lead-in ramp on top, and a 50 deg catch face
// underneath instead of a flat ledge (a flat 1 mm ledge in mid-air is what Studio
// flags as a "floating cantilever"; 50 deg prints clean and still holds the clip).
module snap_bump(x) {
  hull() {
    translate([x - bump_w / 2, -W - eps, z_s - 8]) cube([bump_w, eps, eps]);
    translate([x - bump_w / 2, -W - snap_bump, z_s - 8 + snap_bump * tan(50)]) cube([bump_w, snap_bump, eps]);
    translate([x - bump_w / 2, -W - eps, z_s - 4]) cube([bump_w, eps, eps]);
  }
}
module base_knuckle(x) {
  difference() {
    hull() {
      translate([x, hy, z_s]) rotate([0, 90, 0]) cylinder(r = hk_r, h = hk_base);
      translate([x, IY + W - eps, z_s - 14]) cube([hk_base, eps, 14]);   // 45 deg gusset
    }
    // screw clearance all the way through
    translate([x - 1, hy, z_s]) rotate([0, 90, 0]) cylinder(d = pin_free, h = hk_base + 2, $fn = 24);
    // hex nut + flush cap channel at the outer end (toward the case's end), a corner up:
    // its roof is 60 deg, so it prints without support
    outer = x < IX / 2 ? x - 1 : x + hk_base - nut_pocket_d;
    translate([outer, hy, z_s]) rotate([0, 90, 0]) cylinder(d = nut_af / cos(30), h = nut_pocket_d + 1, $fn = 6);
  }
}
module cradle_cut(x0, w) {   // U-slot open at the top, through w in x
  hull() {
    translate([x0, ax_y, ax_z]) rotate([0, 90, 0]) cylinder(r = slot_w / 2, h = w);
    translate([x0, ax_y - slot_w / 2, z_s]) cube([w, slot_w, lip_h + 2]);
  }
}
module divider(j) {   // 1.26 mm plate with local 4 mm cradle boss (45 deg underside, zero support)
  xc = div_x0(j) + div_t / 2;
  translate([xc - div_thin / 2, -0.4, F - eps]) cube([div_thin, IY + 0.8, z_s - F + eps]);
  hull() {
    translate([xc - div_thin / 2, ax_y - boss_w / 2 - boss_ramp, boss_z0])
      cube([div_thin, boss_w + 2 * boss_ramp, z_s - boss_z0]);
    translate([div_x0(j), ax_y - boss_w / 2, boss_z1])
      cube([div_t, boss_w, z_s - boss_z1]);
  }
}
module end_cradle_boss_left() {   // steps recessed end wall inward to x = 0 around outer axle pocket
  hull() {
    translate([-(We - W) - 0.4, ax_y - boss_w / 2 - boss_ramp, boss_z0])
      cube([0.4, boss_w + 2 * boss_ramp, z_s - boss_z0]);
    translate([-(We - W) - 0.4, ax_y - boss_w / 2, boss_z1])
      cube([(We - W) + 0.4, boss_w, z_s - boss_z1]);
  }
}
module end_cradle_bosses() {
  end_cradle_boss_left();
  translate([IX, 0, 0]) mirror([1, 0, 0]) end_cradle_boss_left();
}
module base() {
  difference() {
    union() {
      difference() {
        slab(0, z_s) outer2d();
        slab(F, z_s + 1) base_cav2d();
      }
      // 360 deg inner alignment lip with self-supporting 45 deg underside bevel
      difference() {
        slab(z_s - lip_step, z_s + eps) offset(delta = -W + 0.4) outer2d();
        hull() {
          translate([0, 0, z_s - lip_step - eps]) linear_extrude(eps) base_cav2d();
          translate([0, 0, z_s - eps]) linear_extrude(2 * eps) lip_in2d();
        }
      }
      slab(z_s - eps, z_s + lip_h) difference() { lip_out2d(); lip_in2d(); }
      for (j = [1 : n_bays - 1]) divider(j);
      end_cradle_bosses();
      for (x = snap_x) snap_bump(x);
      for (i = [0 : n_bays - 1]) clamp(i);
      for (x = base_hk_x) base_knuckle(x);
    }
    // cradles: blind pockets from each side of a divider (1 mm web) and in the end-wall bosses
    for (j = [1 : n_bays - 1]) {
      cradle_cut(div_x0(j) - 1, pocket_div + 1);
      cradle_cut(div_x0(j) + div_t - pocket_div, pocket_div + 1);
    }
    cradle_cut(-pocket_d, pocket_d + 1);
    cradle_cut(IX - 1, pocket_d + 1);
    // one pull slot per bay: 45 deg down-sloped exit floor, 45 deg top corner haunches, flat bridged roof
    for (i = [0 : n_bays - 1]) {
      sx0  = max(2.0, bay_x0(i) + BW / 2 - slot_len / 2);
      sx1  = min(IX - 2.0, bay_x0(i) + BW / 2 + slot_len / 2);
      sw   = sx1 - sx0;
      y_in = clamp_gap - 0.05;
      hull() {
        translate([sx0, y_in, slot_in_z]) cube([sw, eps, slot_gap]);
        translate([sx0, -eps, slot_in_z]) cube([sw, 2 * eps, slot_gap]);
        translate([sx0, -W - eps, slot_in_z - W]) cube([sw, 2 * eps, slot_gap + W]);
      }
      hull() {
        translate([sx0, -W - eps, slot_in_z + slot_gap - eps]) cube([sw, W + y_in + eps, eps]);
        translate([sx0 + slot_haunch, -W - eps, slot_in_z + slot_gap + slot_haunch]) cube([sw - 2 * slot_haunch, W + y_in + eps, eps]);
      }
    }
    // clearance for the lid's knuckles
    for (x = lid_hk_x)
      translate([x - hk_gap, hy, z_s]) rotate([0, 90, 0]) cylinder(r = hk_r + hk_gap, h = hk_lid + 2 * hk_gap);
  }
}

// ---------------------------------------------------------------- lid (clear PETG)
module snap_tab(x) {
  difference() {
    union() {
      translate([x - tab_w / 2, -W - tab_t, z_s - 12]) cube([tab_w, tab_t, 20]);
      translate([x - tab_w / 2, -W - tab_t, z_s]) cube([tab_w, tab_t + 0.3, 8]);   // fuse into lid wall
      // 45 deg ramp at top of tab root: lid prints upside down so a square end would be a flat 1.6 mm overhang
      hull() {
        translate([x - tab_w / 2, -W - tab_t, z_s + 8 - eps]) cube([tab_w, tab_t + 0.3, eps]);
        translate([x - tab_w / 2, -W, z_s + 8 + tab_t]) cube([tab_w, 0.3, eps]);
      }
      // thumb grip, chamfered 45 deg on its upper side: the lid prints upside down,
      // so a square grip would be a flat 1 mm ledge in mid-air
      hull() {
        translate([x - tab_w / 2, -W - tab_t - eps, z_s - 12]) cube([tab_w, 2 * eps, 2.6]);
        translate([x - tab_w / 2, -W - tab_t - 1, z_s - 12]) cube([tab_w, eps, 1.6]);
      }
    }
    translate([x - (bump_w + 1) / 2, -W - tab_t - 2, z_s - 8.3]) cube([bump_w + 1, tab_t + 3, 4.8]);
  }
}
module lid_knuckle(x) {
  difference() {
    hull() {
      translate([x, hy, z_s]) rotate([0, 90, 0]) cylinder(r = hk_r, h = hk_lid);
      translate([x, IY + W - eps, z_s]) cube([hk_lid, eps, 14]);          // gusset, prints upside down
    }
    translate([x - 1, hy, z_s]) rotate([0, 90, 0]) cylinder(d = pin_free, h = hk_lid + 2, $fn = 24);
    // recess for the round screw head + flush cap at the inner end (toward the middle of the case)
    inner = x < IX / 2 ? x + hk_lid - head_pocket_d : x - 1;
    translate([inner, hy, z_s]) rotate([0, 90, 0]) cylinder(d = head_d, h = head_pocket_d + 1, $fn = 32);
  }
}
module lid_divider(j) {   // 0.84 mm bay divider clearing the inner lip, braced into lid walls at 45 deg
  xc = div_x0(j) + div_t / 2;
  z_lip = z_s + lip_h + 0.5;
  translate([xc - div_lid_t / 2, 1.2, z_s + 0.4])
    cube([div_lid_t, IY - 2.4, F + IZ - (z_s + 0.4) + eps]);
  hull() {
    translate([xc - div_lid_t / 2, 1.2, z_lip])
      cube([div_lid_t, IY - 2.4, F + IZ - z_lip + eps]);
    translate([xc - div_lid_t / 2, -0.2, z_lip + 1.6])
      cube([div_lid_t, IY + 0.4, F + IZ - (z_lip + 1.6) + eps]);
  }
}
module lid() {
  difference() {
    union() {
      difference() {
        slab(z_s, top_z) outer2d();
        slab(z_s - 1, F + IZ) lid_cav2d();
      }
      // dividers that close each bay up to the ceiling
      for (j = [1 : n_bays - 1]) lid_divider(j);
      for (x = snap_x) snap_tab(x);
      for (x = lid_hk_x) lid_knuckle(x);
    }
    // clearance for the base's knuckles
    for (x = base_hk_x)
      translate([x - hk_gap, hy, z_s]) rotate([0, 90, 0]) cylinder(r = hk_r + hk_gap, h = hk_base + 2 * hk_gap);
  }
}

// ---------------------------------------------------------------- axle (PETG)
module axle_raw() {   // hollow double-cone tube along Z, centred; zero infill, <=45 deg overhangs
  inner_d = axle_d - 2 * axle_wall;
  inner_c = (inner_d - axle_bore) / 2;
  body_h = body_l - 2 * cone;
  difference() {
    union() {
      cylinder(d = axle_d, h = body_h, center = true);
      for (s = [0, 1]) mirror([0, 0, s]) {
        translate([0, 0, body_h / 2]) cylinder(d1 = axle_d, d2 = 2 * jr, h = cone + eps);
        translate([0, 0, body_l / 2]) cylinder(r = jr, h = jl);
      }
    }
    cylinder(d = inner_d, h = body_h + eps, center = true);
    cylinder(d = axle_bore, h = body_l + 2 * jl + 2, center = true);
    for (s = [0, 1]) mirror([0, 0, s])
      translate([0, 0, body_h / 2]) cylinder(d1 = inner_d, d2 = axle_bore, h = inner_c + eps);
  }
}
module axle_placed(i) { translate([bay_x0(i) + BW / 2, ax_y, ax_z]) rotate([0, 90, 0]) axle_raw(); }

module roll_ghost(i) {
  translate([bay_x0(i) + BW / 2, ax_y, ax_z]) rotate([0, 90, 0]) difference() {
    cylinder(d = roll_d, h = roll_w, center = true);
    cylinder(d = core_id, h = roll_w + 1, center = true);
  }
}

// ---------------------------------------------------------------- hinge caps (PETG)
// Decorative flanged split-spring plugs: the outer Textured PEI button (Ø10.0 x 1.0 mm) covers
// the entire Ø10 knuckle face edge-to-edge while compliant 0.84 mm jaws grip inside without splitting.
module cap_flange(dots = 0) {
  dot_pts = dots == 1 ? [[0, 0]] :
            dots == 2 ? [[-1.1, 0], [1.1, 0]] :
            dots == 3 ? [[-1.6, 0], [0, 0], [1.6, 0]] : [];
  difference() {
    union() {
      cylinder(d1 = cap_flange_d - 2 * cap_c_bot, d2 = cap_flange_d, h = cap_c_bot + eps, $fn = 48);
      translate([0, 0, cap_c_bot]) cylinder(d = cap_flange_d, h = cap_flange_h - cap_c_bot, $fn = 48);
    }
    for (p = dot_pts)
      translate([p[0], p[1], cap_flange_h - 0.36]) cylinder(d = 1.0, h = 0.36 + eps, $fn = 16);
  }
}

module nut_cap(delta = 0, dots = 0) {   // standing on z = 0: decorative flange at z = 0..1, split legs at ±Y
  y_tip  = (cap_nut_span + delta) / 2;
  y_base = y_tip - cap_bump;
  y_in   = y_base - cap_leg_t;
  y_lead = max(y_in + 0.45, y_tip - cap_lead_in);
  z0 = cap_flange_h - eps;
  z1 = cap_flange_h + 0.90;
  z2 = cap_flange_h + 1.25;
  z3 = cap_flange_h + cap_stem_h - cap_lead_h;
  z4 = cap_flange_h + cap_stem_h;
  cap_flange(dots);
  for (a = [0, 180]) rotate([0, 0, a]) intersection() {
    rotate([90, 0, 90]) linear_extrude(cap_nut_w, center = true)
      polygon([[y_in, z0], [y_base, z0], [y_base, z1], [y_tip, z2], [y_tip, z3], [y_lead, z4], [y_in, z4]]);
    hull() {
      translate([-cap_nut_w / 2, y_in - 1, z0]) cube([cap_nut_w, y_tip - y_in + 2, z3 - z0]);
      translate([-(cap_nut_w - 0.6) / 2, y_in - 1, z4 - eps]) cube([cap_nut_w - 0.6, y_tip - y_in + 2, eps]);
    }
  }
}

module head_cap(delta = 0, dots = 0) {   // standing on z = 0: decorative flange + 55 deg jaws at ±Y (clear bore droop)
  r_tip  = (cap_head_d + delta) / 2;
  r_base = r_tip - cap_bump;
  r_in   = r_base - cap_leg_t;
  r_lead = max(r_in + 0.45, r_tip - cap_lead_in);
  z0 = cap_flange_h - eps;
  z1 = cap_flange_h + 0.90;
  z2 = cap_flange_h + 1.25;
  z3 = cap_flange_h + cap_stem_h - cap_lead_h;
  z4 = cap_flange_h + cap_stem_h;
  w_y = r_tip + 2;
  w_x = w_y * tan(cap_jaw_ang / 2);
  cap_flange(dots);
  for (a = [0, 180]) rotate([0, 0, a]) intersection() {
    rotate_extrude($fn = 48)
      polygon([[r_in, z0], [r_base, z0], [r_base, z1], [r_tip, z2], [r_tip, z3], [r_lead, z4], [r_in, z4]]);
    translate([0, 0, z0 - 0.5]) linear_extrude(z4 - z0 + 1)
      polygon([[0, 0], [-w_x, w_y], [w_x, w_y]]);
  }
}

module nut_caps_placed() {
  translate([base_hk_x[0] - cap_flange_h, hy, z_s]) rotate([0, 90, 0]) nut_cap(0, 2);
  translate([base_hk_x[1] + hk_base + cap_flange_h, hy, z_s]) rotate([0, -90, 0]) nut_cap(0, 2);
}

module head_caps_placed() {
  translate([lid_hk_x[0] + hk_lid + cap_flange_h, hy, z_s]) rotate([0, -90, 0]) head_cap(0, 2);
  translate([lid_hk_x[1] - cap_flange_h, hy, z_s]) rotate([0, 90, 0]) head_cap(0, 2);
}

// ---------------------------------------------------------------- views
module lid_on(angle = 0, lift = 0) {
  translate([0, hy, z_s + lift]) rotate([-angle, 0, 0]) translate([0, -hy, -z_s]) children();   // +angle opens the front upward
}
module assembly(angle = 0, lift = 0, ghost = true) {
  color("white") base();
  color("gold") nut_caps_placed();
  for (i = [0 : n_bays - 1]) {
    color("orange") axle_placed(i);
    if (ghost) color(["red", "gold", "royalblue", "green", "purple"][i], 0.7) roll_ghost(i);
  }
  color("lightblue", 0.45) lid_on(angle, lift) lid();
  color("orange") lid_on(angle, lift) head_caps_placed();
}
// ---------------------------------------------------------------- ribbon clamp (part of the base)
module clamp(i) {
  cx = bay_x0(i) + BW / 2;
  x0 = cx - clamp_w / 2;
  yi = clamp_gap;                    // tongue face toward the wall
  yo = yi + clamp_t;                 // tongue face toward the roll
  tooth = clamp_gap - clamp_cl;      // how far ridge and nose reach (1.5)
  // pocket floor raised to the slot's inner opening, clipped inside outer wall so it never pokes through front corners
  intersection() {
    translate([cx - slot_len / 2, -0.8, F - eps]) cube([slot_len, yi + 0.8 + eps, slot_in_z - F + eps]);
    slab(0, slot_in_z + 1) offset(delta = -0.4) outer2d();
  }
  // tongue, rooted in the bay floor
  translate([x0, yi, F - eps]) cube([clamp_w, clamp_t, clamp_h - F + eps]);
  // nose on the tongue, toward the wall, 45 deg both sides
  hull() {
    translate([x0, yi - eps, nose_z]) cube([clamp_w, 2 * eps, 3]);
    translate([x0, yi - tooth, nose_z + 1.5]) cube([clamp_w, eps, eps]);
  }
  // ridge on the wall's inner face, toward the tongue (rooted 0.8 mm into the 1.68 mm wall)
  hull() {
    translate([x0, -0.8, ridge_z]) cube([clamp_w, 0.8 + eps, 3]);
    translate([x0, tooth - eps, ridge_z + 1.5]) cube([clamp_w, eps, eps]);
  }
  // finger tab on the top, toward the roll, with a 53 deg underside
  hull() {
    translate([x0, yo - eps, clamp_h - 3.5]) cube([clamp_w, 2 * eps, 3.5]);
    translate([x0, yo + clamp_lip, clamp_h - 1.5]) cube([clamp_w, eps, 1.5]);
  }
}

// The ribbon's path from the roll through clamp and slot (pictures only).
module ribbon_path(i) {
  yi = clamp_gap;
  pts = [[23.9, 10.6],                                   // leaves the full roll, tangent to the tongue top
         [yi + clamp_t + 0.3, clamp_h + 0.4], [1.0, clamp_h + 0.6],   // over the tongue
         [clamp_cl / 2, nose_z + 1.5],                   // inside the nose
         [yi - clamp_cl / 2, ridge_z + 1.5],             // outside the ridge
         [1.0, slot_in_z + 4], [0, slot_in_z + slot_gap / 2],          // into the slot
         [-W, slot_in_z - W + slot_gap / 2], [-W - 2, slot_in_z - W],  // out of it
         [-W - 12, 0.2]];                                // the end on the table
  for (k = [0 : len(pts) - 2])
    hull() for (p = [pts[k], pts[k + 1]])
      translate([bay_x0(i) + BW / 2 - roll_w / 2, p[0], p[1]]) rotate([0, 90, 0]) cylinder(d = 0.25, h = roll_w, $fn = 8);
}

// Placed on the 256 mm P2S plate in bed coordinates: slice with --arrange 0,
// because auto-arrange keeps a margin that pushes a 251 mm part off the bed.
// -45 deg, not +45: the P2S keeps x 153..216, y 235..256 clear (wrapping_exclude_area).
module flat45() { translate([128, 128, 0]) rotate([0, 0, -45]) translate([-IX / 2, -IY / 2, 0]) children(); }
plate_axles = [[30, 30], [55, 30], [80, 30], [30, 55], [55, 55]];        // free corner beside the base
module axles45() { for (p = plate_axles) translate([p[0], p[1], body_l / 2 + jl]) axle_raw(); }
module caps_plate() {
  // 3 fit rows (1 dot Loose / 2 dots Medium / 3 dots Snug): each row has 3 nut + 3 head caps.
  rows = [
    [114, -0.20, -0.25, 1],
    [128,  0.00,  0.00, 2],
    [142,  0.15,  0.20, 3]
  ];
  for (r = rows) {
    for (x = [92, 106, 120])  translate([x, r[0], 0]) nut_cap(r[1], r[3]);
    for (x = [136, 150, 164]) translate([x, r[0], 0]) head_cap(r[2], r[3]);
  }
}

// Fast print coupon of one complete hinge (left end) + one pair of caps, centred on the bed.
module hinge_test() {
  // Base hinge coupon + 2.4 mm stabilizing floor tab
  translate([120 - 24, 112 - IY, -(z_s - 18)]) {
    intersection() {
      base();
      translate([8, IY - 6, z_s - 18]) cube([32, hy + hk_r + 2 - (IY - 6), 18 + lip_h + 1]);
    }
    translate([8, IY - 10, z_s - 18]) cube([32, 10.5, 2.4]);
  }
  // Lid hinge coupon (flipped top-down like lid45) + 2.4 mm stabilizing tab at its top
  translate([120 - 24, 150 + IY, z_s + 18]) rotate([180, 0, 0]) {
    intersection() {
      lid();
      translate([8, IY - 6, z_s - hk_r - 1]) cube([32, hy + hk_r + 2 - (IY - 6), hk_r + 19]);
    }
    translate([8, IY - 10, z_s + 15.6]) cube([32, 10 + W, 2.4]);
  }
  translate([150, 114, 0]) nut_cap(0, 2);
  translate([150, 138, 0]) head_cap(0, 2);
}

module hinge_section() {   // axial cut through the left hinge centerline (y = hy)
  module cut_box() { translate([10, hy, z_s - 16]) cube([32, hk_r + 2, 32]); }
  intersection() { color("white") base(); cut_box(); }
  intersection() { color("lightblue", 0.5) lid(); cut_box(); }
  intersection() { color("gold") nut_caps_placed(); cut_box(); }
  intersection() { color("orange") head_caps_placed(); cut_box(); }
}

if (part == "base") base();
else if (part == "base45") flat45() base();
else if (part == "lid") translate([0, 0, top_z]) rotate([180, 0, 0]) lid();      // top face on the plate
else if (part == "lid45") flat45() translate([0, IY, top_z]) rotate([180, 0, 0]) lid();
else if (part == "axle") translate([0, 0, body_l / 2 + jl]) axle_raw();       // standing
else if (part == "axles45") axles45();
else if (part == "nut_cap") nut_cap(0, 2);
else if (part == "head_cap") head_cap(0, 2);
else if (part == "caps") caps_plate();
else if (part == "plate_base") { flat45() base(); axles45(); }  // base + 5 hollow axles, one PETG plate
else if (part == "assembly") assembly();
else if (part == "open") assembly(angle = 100);
else if (part == "exploded") assembly(lift = 60);
else if (part == "section") difference() { assembly(); translate([bay_x0(2) + BW / 2, -50, -1]) cube([400, 200, 200]); }
else if (part == "clamp") {   // close-up section through the middle bay, ribbon in red
  cx = bay_x0(2) + BW / 2;
  intersection() { color("white") base(); translate([cx - 10, -12, -1]) cube([20, 30, 30]); }
  intersection() { color("red") ribbon_path(2); translate([cx - 10, -12, -1]) cube([20, 30, 30]); }
}
else if (part == "clamp_test")   // smallest test of slot + clamp: one bay's front strip, centred on the bed
  translate([128 - (bay_x0(2) + BW / 2), 128 - 3, 0]) intersection() {
    base();
    translate([bay_x0(2) - div_t / 2, -W - 1, -1]) cube([BW + div_t, W + 1 + 8, clamp_h + 1.5]);
  }
else if (part == "clamp_iso") {   // the front of the case with all five clamps and ribbons
  intersection() { color("white") base(); translate([-20, -15, -1]) cube([IX + 40, 40, 40]); }
  for (i = [0 : n_bays - 1]) color("red") ribbon_path(i);
}
else if (part == "hinge_test") hinge_test();
else if (part == "hinge_section") hinge_section();
