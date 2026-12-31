// Aqara D1 wireless double rocker (WXKG07LM) wall holder for a Schneider
// metal support frame (blank cover plate, 71.11 x 70.94 x 1.0 mm, clamped
// inside a standard Soviet/EU flush box by its claws).
//
// 100% 3D-printed, two interlocking parts in white PETG (zero tape, zero screws):
//   1. `base` (85.7 x 85.7 mm, z = 0.25..3.00 mm in wall coords):
//      - sits flat on the 1.0 mm steel plate (rectangular 71.23 x 71.06 mm
//        pocket, 0.06 mm radial clearance; outer rim hovers 0.25 mm clear of
//        uneven plaster);
//      - two through-windows (16 x 12 mm at y = ±26.0) clear the protruding
//        claw screw heads (1.0-1.5 mm -> max z = 2.5 mm, >= 0.5 mm under Aqara);
//      - central Ø12 mm inspection/pull hole between the solid anchor spines;
//      - two straight, full-width (14.8 mm) monolithic Schneider-style strips
//        (±X, 48.76 mm tips behind 4.85 mm flanges at z_back = -3.85 mm) on
//        outward-anchored self-energizing 1.32 mm bed-flat XY flex tongues
//        (9.0 mm long, 4.9x net self-locking torque under +Z pull, 25 deg
//        support-free catch shelf) + 4 rigid non-flexing lateral guide fins
//        (45.80 mm CAD span) + 4 ±Y XY-flexing cross-brace wipers (41.60 mm
//        relaxed span flanking the claw windows to form a `+` cross);
//      - four stiffened perimeter snap latches (0/90/180/270 deg, 38 deg
//        catch ramp) lock `bezel` onto `base` against casual pulling (~4 kg),
//        while remaining safely below the permanent Schneider lock.
//   2. `bezel` (92.6 x 92.6 mm, 2.90 deg wedge: 12.5 mm top -> 17.2 mm bottom):
//      - seamless outer shroud with a 1.00 mm rear skirt (z = -1.00 mm, 1.25 mm
//        past base rim) so it sits flush to the wall over the 1.0 mm proud
//        steel frame, hiding `base` and the steel frame completely;
//      - captures the tapered Aqara stationary housing (85.9 x 85.9 mm rear,
//        7.11 mm thin top -> 11.46 mm thick bottom + 0.2 mm pads) in a tightened
//        86.10 x 86.10 mm cavity with 8 front centering ribs (85.56 mm span) and
//        0.15 mm axial clamping preload on the rear rubber pads under a uniform
//        1.50 mm retaining lip (82.7 x 82.7 mm window with 0.40 mm 45-deg front
//        bevel, 1.60 mm overlap onto the 1.95-2.30 mm stationary border,
//        0.35-0.70 mm clearance around the 81.44 x 81.52 mm moving paddles);
//      - four hidden catch pockets inside the side walls (0.90 mm deep, leaving
//        2.35 mm wall) with active 38-deg wedge clamping + a bottom (-Y) rear
//        pry notch for coin/card removal.
//
// `base` flips via `rotate([180, 0, 0])` and `bezel` rotates by `180 + tilt_ang`
// around X (never `mirror()`) so 4-fold latch symmetry matches identically off
// the print bed and the bezel's tilted front face sits dead-flat at z_print = 0.
// All latches flex in the XY print plane along continuous extrusion lines.
//
// Coordinates while modelling: z = 0 is the wall surface, +z points into the
// room, +Y is top (thin end), -Y is bottom (thick end). Printable parts are
// oriented so the front face lies dead-flat on the bed (z = 0).
//
// Render: Prints/tools/scad_render.ps1 Prints/AqaraRockerHolder/aqara_rocker_holder.scad -Part <name>
//   parts: base, bezel, fit_test_frame, fit_test_switch
//   views: assembly, assembly_sec_schneider, assembly_sec_bezel, assembly_sec_wedge

include <BOSL2/std.scad>

part = "assembly";

/* [Aqara D1 WXKG07LM (measured)] */
aq_w        = 85.9;   // outer square width/height (measured 85.90 / 85.91)
aq_r        = 2.5;    // housing corner radius (~2.6-2.8 mm measured on rear)
aq_body_top = 7.11;   // stationary body thickness at thin top +Y edge (measured 7.11)
aq_body_bot = 11.46;  // stationary body thickness at thick bottom -Y edge (measured 11.46)
aq_pad_h    = 0.20;   // rear rubber pads protrusion (measured 0.2)
aq_paddle_h = 3.65;   // uniform rocker paddle projection ahead of tilted body (ghost)
aq_paddle_x = 81.44;  // moving rocker paddles outer width (measured 81.44)
aq_paddle_y = 81.52;  // moving rocker paddles outer height (measured 81.52)
aq_border_w = 1.95;   // min stationary border around paddles (R=1.95, B=1.95, T=2.14, L=2.30)

/* [Schneider metal frame (measured)] */
frame_wx    = 71.11;  // outer width along ±X / across folded flanges (measured 71.11)
frame_wy    = 70.94;  // outer height along ±Y / across claws (measured 70.94)
sheet_t     = 1.0;    // flat steel plate thickness (measured 1.0)
flange_d    = 4.85;   // 90-deg folded latch flange depth from steel front to rear catch edge (measured 4.85)
ap_w        = 45.46;  // aperture width between folded steel inner faces (measured 45.46)
ap_straight = 20.0;   // straight folded-flange engagement length on ±X (measured 20.0)
screw_y     = 26.0;   // claw screw center offset from center along Y
screw_win_w = 16.0;   // screw head relief window width (x = -8..+8)
screw_win_h = 12.0;   // screw head relief window height (y = ±20..±32)
screw_win_r = 3.0;    // window corner radius
screw_head_h = 1.5;   // max screw head protrusion above steel plate (1.0-1.5 mm)

/* [Base plate & steel pocket] */
base_w        = 85.70;  // outer width (0.20 mm radial clearance inside 86.10 bezel cavity)
base_r        = 2.0;    // outer corner radius
base_wall_gap = 0.25;   // rear rim clearance above wall so base seats on steel plate
base_top      = 3.00;   // front face of base (Aqara rubber pads sit here)
frame_clr     = 0.06;   // radial clearance around 71.11 x 70.94 steel -> 71.23 x 71.06 pocket
pocket_r      = 2.0;    // steel pocket corner radius
center_hole_d = 12.0;   // central pull-loop & inspection hole inside anchor spine

/* [Schneider monolithic straight-strip clips (2x at ±X) + 4 rigid guide fins] */
sch_w         = 14.80;  // full monolithic strip & hook width along Y (y = -7.40..+7.40)
sch_wall_t    = 2.20;   // rigid vertical monolithic strip thickness (x = 20.58..22.78)
sch_arm_len   = 9.00;   // outward-anchored self-energizing XY flex tongue (x = 22.78..31.78)
sch_arm_t     = 1.32;   // flex tongue thickness (11 layers @ 0.12 mm, z = 1.68..3.00)
sch_gusset    = 0.45;   // 45-deg support-free XZ root gussets (z = 1.23..1.68, 0.23 above steel)
sch_slot_y    = 0.80;   // Y relief slot on top/bottom of clip (cuts y = -8.20..+8.20)
sch_slot_in   = 1.10;   // inner X relief slot inside x_in = 20.58 (down to x = 19.48)
sch_barb      = 1.60;   // full-width hook reach behind flange (x_tip = 24.38 -> 48.76 span)
sch_catch_ang = 25;     // 25 deg catch shelf (support-free; 4.9x net self-locking with outward anchor)
sch_preload   = 0.15;   // axial wedge preload behind 4.85 mm flange edge (z_root = -3.70)
sch_lead_ang  = 55;     // insertion ramp angle (35 deg from Z)
sch_tip_h     = 0.30;   // flat land at hook peak
sch_guide_w   = 1.50;   // rigid lateral guide fin width (y = ±8.20..±9.70)
sch_guide_x   = 22.90;  // ap_e + 0.17 -> 45.80 mm CAD outer span across guide fins
sch_guide_t   = 2.32;   // guide fin thickness in X (x = 20.58..22.90)
sch_guide_z   = -2.80;  // 3.80 mm engagement depth inside 4.85 mm steel flange

/* [Schneider ±Y cross-brace XY-flexing wipers (4x flanking claw windows)] */
yb_x0         = 4.50;   // root anchor X on central 9.0 mm T-bridge (x = -4.5..+4.5)
yb_len        = 10.50;  // XY cantilever arm length -> free tip at x = ±15.00
yb_arm_t      = 1.20;   // beam thickness in Y (3 walls @ 0.42 mm)
yb_y_in       = 17.20;  // arm inner Y (arm occupies ±[17.20, 18.40], clear of claw cage >= 19.5)
yb_nose_w     = 3.50;   // contact nose width at free tip (x = ±11.50..±15.00, clear of ±8.5 claw & ±16.5 step)
yb_nose_y     = 20.80;  // relaxed outer crest -> 41.60 mm span (self-centers 39.4-41.5 mm ±Y steel edge)
yb_tip_y      = 19.40;  // 45-deg lead-in entry tip (38.80 mm span at z = yb_bot)
yb_lead_z     = -1.20;  // end of 45-deg lead-in ramp (straight crest spans z = -1.20..+3.00)
yb_bot        = -2.60;  // tip Z depth (3.60 mm below steel front, 5.60 mm total continuous XY height)
yb_slot_in    = 1.60;   // inner flex clearance slot width (y = ±15.60..±17.20)
yb_slot_out   = 0.70;   // outer clearance slot beyond nose (to y = ±21.50)
yb_slot_tip   = 0.80;   // tip clearance slot beyond x = ±15.00 (to x = ±15.80)

/* [Base <-> Bezel perimeter snap latches (4x at 0/90/180/270 deg, stiff ~4 kg hold)] */
bz_beam_t   = 1.90;   // stiffened cantilever beam thickness
bz_y0       = -7.0;   // root anchor Y
bz_y1       = 6.5;    // free beam tip Y (L = 13.5 mm)
bz_gap_in   = 1.50;   // inner flex relief slot width
bz_gap_tip  = 0.60;   // tip clearance slot beyond y1
bz_root_r   = 0.80;   // inner root fillet radius
bz_nub_len  = 3.50;   // tip-only nub length (y = +3.0..+6.5, L_min = 10.0 mm)
bz_nub_tip_x = 43.80; // nub peak X (0.75 mm past bezel inner wall 43.05)
bz_nub_z_bot = 0.65;  // nub bottom root Z at x = 42.85 (38 deg slope to 1.39 at 43.80)
bz_nub_z_bflat = 1.39;// nub flat lower corner Z at x = 43.80
bz_nub_z_tflat = 1.65;// nub flat upper corner Z at x = 43.80
bz_nub_z_top = 2.60;  // nub top root Z at x = 42.85 (45 deg slope)

/* [Bezel shroud] */
bz_w        = 92.6;   // outer size (3.25 mm side walls around 86.10 cavity)
bz_r        = 3.5;    // outer corner radius
bz_skirt    = 1.00;   // rear wall skirt below z = 0 (1.25 mm past base rim, closes 1 mm wall gap)
bz_ch_front = 0.50;   // front outer edge chamfer (bed side)
bz_ch_rear  = 0.40;   // rear outer edge chamfer (wall side)
cav_clr     = 0.10;   // radial clearance around 85.9 Aqara body -> 86.10 cavity
cav_r       = 2.0;    // inner cavity corner radius (zero corner pinch on R2.5 body)
cav_lead    = 0.50;   // rear inner lead-in chamfer (z = -bz_skirt..-bz_skirt+0.5)
aq_clamp    = 0.15;   // axial preload compressing 0.20 mm rear rubber pads (0.05 mm stop margin)
bz_lip_t    = 1.50;   // uniform front retaining lip thickness normal to front face
win_overlap = 1.60;   // lip overlap onto Aqara's 1.95-2.30 mm border -> 82.70 window
win_r       = 1.6;    // front window corner radius
win_bevel   = 0.40;   // 45 deg front inner reveal chamfer (83.50 at front face)
rib_w       = 5.0;    // front locating rib width along side wall (2x per side at ±22 mm)
rib_h       = 0.27;   // rib inward step -> 85.56 mm CAD span (zero X/Y rattle on front draft)
rib_off     = 22.0;   // rib center offset along side wall (clear of corners & pockets)
rib_len     = 3.50;   // straight vertical rib land inside front cavity
rib_ramp    = 0.80;   // support-free 18.6 deg entry ramp from cavity wall to rib land

/* [Bezel hidden catch pockets & pry notch] */
pkt_y0      = 2.4;    // pocket start Y (0.6 mm clearance behind nub at y = 3.0)
pkt_y1      = 7.1;    // pocket end Y (0.6 mm clearance ahead of nub tip at y = 6.5)
pkt_depth   = 0.90;   // depth into bezel wall from 43.05 -> 43.95 (leaves 2.35 mm wall)
pkt_z_bot   = 0.96;   // +0.154 mm above nub lower slope at x = 43.05 (active 38 deg wedge preload)
pkt_z_bflat = 1.66;   // 38 deg catch slope
pkt_z_tflat = 2.01;   // 0.35 mm Z-clearance at pocket back
pkt_z_top   = 2.91;   // 45 deg upper slope (support-free printing)
pry_w       = 12.0;   // bottom (-Y) rear pry notch width
pry_d       = 1.50;   // depth from outer -Y face (leaves 0.85 mm behind -Y pocket)
pry_h       = 1.50;   // height from rear skirt rim z = -bz_skirt

/* [Fit test coupons (Plate 1)] */
ft_frame_wall   = 1.70; // outer margin around 71.23 x 71.06 steel pocket -> 74.63 x 74.46
ft_frame_top    = base_top; // exact 3.00 mm floor so snap stiffness matches base 1:1
ft_switch_t     = 6.50; // front test slice (1.50 lip + 5.00 deep cavity + front centering ribs)

$fn = 72;
eps = 0.01;

// Derived geometry & tapered wedge (7.11 mm top +Y -> 11.46 mm bottom -Y)
pocket_x     = frame_wx + 2 * frame_clr;                      // 71.23
pocket_y     = frame_wy + 2 * frame_clr;                      // 71.06
cav_w        = aq_w + 2 * cav_clr;                            // 86.10
win_w        = aq_w - 2 * win_overlap;                        // 82.70
tilt_k       = (aq_body_bot - aq_body_top) / aq_w;            // 0.050640
tilt_ang     = atan(tilt_k);                                  // 2.8990 deg
aq_body_mid  = (aq_body_top + aq_body_bot) / 2;               // 9.285
bz_lip_mid   = base_top + aq_pad_h + aq_body_mid - aq_clamp;  // 12.335 (10.16 top -> 14.51 bot)
bz_front_mid = bz_lip_mid + bz_lip_t / cos(tilt_ang);         // 13.837 (11.49 top -> 16.18 bot outer)
ap_e         = ap_w / 2;                                      // 22.73
bw2          = base_w / 2;                                    // 42.85
cw2          = cav_w / 2;                                     // 43.05

// Schneider monolithic clip, outward anchor, hook & ±Y cross-brace coordinates
sch_x_out     = ap_e + 0.05;                                            // 22.78
sch_x_in      = sch_x_out - sch_wall_t;                                 // 20.58
sch_x_anc     = sch_x_out + sch_arm_len;                                // 31.78 (outward anchor!)
z_flange_back = sheet_t - flange_d;                                     // -3.85
z_sch_root    = z_flange_back + sch_preload;                            // -3.70
z_sch_tip     = z_sch_root - sch_barb * tan(sch_catch_ang);             // -4.45
z_sch_lead    = z_sch_tip - sch_tip_h - sch_barb * tan(sch_lead_ang);   // -7.03
sch_bot       = z_sch_lead - 0.22;                                      // -7.25
yb_x1         = yb_x0 + yb_len;                                         // 15.00
yb_y_out      = yb_y_in + yb_arm_t;                                     // 18.40

// Engineering checks
assert(base_top - (sheet_t + screw_head_h) >= 0.45, "screw heads too close to Aqara back");
assert(aq_clamp >= 0 && aq_clamp <= aq_pad_h - 0.03, "bezel axial preload must compress only the rear rubber pads");
assert(bz_lip_mid - tilt_k * (aq_w / 2) >= base_top + aq_body_top, "bezel lip crushes rigid Aqara top body");
assert(bz_lip_mid + tilt_k * (aq_w / 2) >= base_top + aq_body_bot, "bezel lip crushes rigid Aqara bottom body");
assert(win_w > aq_w - 2 * aq_border_w + 0.5, "bezel window impinges on moving rocker paddles");
assert(rib_len + rib_ramp + cav_lead <= ft_switch_t - bz_lip_t, "front locating ribs overlap fit_test_switch rear chamfer");
assert(cw2 - rib_h > win_w / 2 + win_bevel + 0.5, "locating ribs encroach on front window bevel");
assert(max(pocket_x, pocket_y) / 2 + 3.0 < bw2 - bz_beam_t - bz_gap_in, "bezel latch slot cuts too close to steel pocket");
assert(sch_x_in - sch_slot_in >= center_hole_d / 2 + 3.0, "central anchor spine too narrow around center hole");
assert(sch_x_anc <= pocket_x / 2 - 3.5, "outward clip anchor leaves too little steel seating rim");
assert(sch_w / 2 + sch_slot_y + sch_guide_w <= ap_straight / 2 - 0.25, "guide fins exceed straight flange length");
assert(sch_w / 2 + sch_slot_y < yb_y_in - yb_slot_in - 4.0, "Schneider clip cutout collides with Y cross-brace");
assert(base_top - sch_arm_t - sch_gusset >= sheet_t + 0.15, "flex arm gusset protrudes into steel plane");
assert(yb_y_out <= screw_y - screw_win_h / 2 - 1.2, "Y cross-brace arm collides with screw window");
assert(yb_x1 - yb_nose_w >= screw_win_w / 2 + 2.5, "Y cross-brace contact nose too close to claw bracket");
assert(yb_x1 + yb_slot_tip <= sch_x_in - sch_slot_in - 2.0, "Y cross-brace slot too close to Schneider clip");
assert(bz_y1 - bz_nub_len - bz_y0 >= 9.5, "Bezel latch cantilever too short for elastic PETG flex");
assert(cw2 + pkt_depth < bz_w / 2 - 2.0, "Bezel catch pocket leaves side wall too thin");
assert(pry_d < bz_w / 2 - cw2 - pkt_depth - 0.5, "Pry notch cuts into -Y catch pocket");

module rsq(w, r) {
  sz = is_list(w) ? w : [w, w];
  offset(r) square([sz[0] - 2 * r, sz[1] - 2 * r], center = true);
}

// Outer shell with top/bottom chamfers spanning z in [z0, z0 + h].
module chamfered_shell(w, r, z0, h, ch_bot, ch_top) {
  sz = is_list(w) ? w : [w, w];
  translate([0, 0, z0]) hull() {
    if (ch_bot > 0) {
      linear_extrude(eps) rsq([sz[0] - 2 * ch_bot, sz[1] - 2 * ch_bot], max(r - ch_bot, 0.4));
      translate([0, 0, ch_bot]) linear_extrude(h - ch_bot - ch_top) rsq(sz, r);
    } else {
      linear_extrude(h - ch_top) rsq(sz, r);
    }
    if (ch_top > 0)
      translate([0, 0, h - eps]) linear_extrude(eps) rsq([sz[0] - 2 * ch_top, sz[1] - 2 * ch_top], max(r - ch_top, 0.4));
  }
}

// Concave root fillet placed with corner at [cx, cy]; sx, sy in {-1, +1} point into open quadrant.
module corner_fillet_z(cx, cy, sx, sy, r, z0, h) {
  translate([cx, cy, z0]) linear_extrude(h)
    difference() {
      translate([sx < 0 ? -r : 0, sy < 0 ? -r : 0]) square([r, r]);
      translate([sx * r, sy * r]) circle(r = r);
    }
}

// One straight monolithic Schneider-style clip on +X (+ 2 rigid lateral guide fins),
// driven by an outward-anchored self-energizing XY flex tongue.
module sch_clip_solid(top) {
  z_arm0 = top - sch_arm_t;
  // Bed-flat outward-anchored horizontal XY flex tongue (x = sch_x_out .. sch_x_anc)
  translate([sch_x_out - eps, -sch_w / 2, z_arm0])
    cube([sch_x_anc - sch_x_out + 2 * eps, sch_w, sch_arm_t]);
  // Two support-free 45-deg XZ root gussets on tongue underside (z_arm0 - sch_gusset .. z_arm0)
  translate([0, sch_w / 2, 0]) rotate([90, 0, 0]) linear_extrude(sch_w) {
    polygon([
      [sch_x_out - eps,        z_arm0 - sch_gusset],
      [sch_x_out + sch_gusset, z_arm0 + eps],
      [sch_x_out - eps,        z_arm0 + eps],
    ]);
    polygon([
      [sch_x_anc + eps,        z_arm0 - sch_gusset],
      [sch_x_anc + eps,        z_arm0 + eps],
      [sch_x_anc - sch_gusset, z_arm0 + eps],
    ]);
  }
  // Rigid straight monolithic vertical strip
  translate([sch_x_in, -sch_w / 2, sch_bot])
    cube([sch_wall_t, sch_w, top - sch_bot]);
  // Full-width monolithic end hook
  translate([0, sch_w / 2, 0]) rotate([90, 0, 0]) linear_extrude(sch_w)
    polygon([
      [sch_x_out - eps,      z_sch_root],
      [sch_x_out + sch_barb, z_sch_tip],
      [sch_x_out + sch_barb, z_sch_tip - sch_tip_h],
      [sch_x_out - eps,      z_sch_lead],
    ]);
  // Two rigid non-flexing lateral guide fins flanking the clip (y = ±[8.20, 9.70])
  for (sy = [-1, 1]) {
    y_g = sy > 0 ? (sch_w / 2 + sch_slot_y + sch_guide_w) : (-sch_w / 2 - sch_slot_y);
    translate([0, y_g, 0]) rotate([90, 0, 0]) linear_extrude(sch_guide_w)
      polygon([
        [sch_guide_x - sch_guide_t, top],
        [sch_guide_x,               top],
        [sch_guide_x,               sch_guide_z + 0.60],
        [sch_guide_x - 0.60,        sch_guide_z],
        [sch_guide_x - sch_guide_t, sch_guide_z],
      ]);
  }
}

module sch_clip_cutout(z0, top) {
  translate([sch_x_in - sch_slot_in, -sch_w / 2 - sch_slot_y, z0 - eps])
    cube([sch_x_anc - (sch_x_in - sch_slot_in), sch_w + 2 * sch_slot_y, top - z0 + 2 * eps]);
}

// Pair of ±Y XY-flexing cross-brace wipers on +Y (replicated to -Y via rotate(180)).
module yb_cutout(z0, top) {
  for (sx = [-1, 1]) {
    x_a = sx > 0 ? yb_x0 : -(yb_x1 + yb_slot_tip);
    w_x = (yb_x1 + yb_slot_tip) - yb_x0;
    translate([x_a, yb_y_in - yb_slot_in, z0 - eps])
      cube([w_x, (yb_nose_y + yb_slot_out) - (yb_y_in - yb_slot_in), top - z0 + 2 * eps]);
  }
}

module yb_solid(top) {
  for (sx = [-1, 1]) {
    x_b = sx > 0 ? (yb_x0 - eps) : (-yb_x1);
    translate([x_b, yb_y_in, yb_bot])
      cube([yb_len + eps, yb_arm_t, top - yb_bot]);
    // Inner root fillet above steel sheet (z = sheet_t .. top)
    corner_fillet_z(sx * yb_x0, yb_y_in, sx, -1, 0.80, sheet_t, top - sheet_t);
    // Outer contact nose at free tip with 45-deg Z lead-in
    x_n = sx > 0 ? (yb_x1 - yb_nose_w) : (-yb_x1);
    translate([x_n, 0, 0]) rotate([0, 0, 90]) rotate([90, 0, 0])
      linear_extrude(yb_nose_w) polygon([
        [yb_y_out - eps, top],
        [yb_nose_y,      top],
        [yb_nose_y,      yb_lead_z],
        [yb_tip_y,       yb_bot],
        [yb_y_out - eps, yb_bot],
      ]);
  }
}

// One perimeter base<->bezel latch on +X (replicated 4x for 90-deg symmetry).
module bz_latch_solid(top) {
  x_out = bw2;
  x_in  = x_out - bz_beam_t;
  // flexing beam
  translate([x_in, bz_y0, base_wall_gap])
    cube([bz_beam_t, bz_y1 - bz_y0, top - base_wall_gap]);
  // inner root fillet at (x_in, bz_y0)
  corner_fillet_z(x_in, bz_y0, -1, +1, bz_root_r, base_wall_gap, top - base_wall_gap);
  // tip-only outward nub (y = bz_y1 - bz_nub_len .. bz_y1)
  translate([0, bz_y1, 0]) rotate([90, 0, 0])
    linear_extrude(bz_nub_len) polygon([
      [x_out - eps,  bz_nub_z_top],
      [bz_nub_tip_x, bz_nub_z_tflat],
      [bz_nub_tip_x, bz_nub_z_bflat],
      [x_out - eps,  bz_nub_z_bot],
    ]);
}

module bz_latch_slot(z0, top) {
  x_in = bw2 - bz_beam_t;
  translate([x_in - bz_gap_in, bz_y0, z0 - eps])
    cube([bz_gap_in + bz_beam_t + 0.30, (bz_y1 - bz_y0) + bz_gap_tip, top - z0 + 2 * eps]);
}

// Base plate (or fit_test_frame coupon when ft_frame = true) in wall coordinates.
module base_wall(ft_frame = false) {
  w   = ft_frame ? [pocket_x + 2 * ft_frame_wall, pocket_y + 2 * ft_frame_wall] : [base_w, base_w];
  r   = ft_frame ? (pocket_r + ft_frame_wall) : base_r;
  top = ft_frame ? ft_frame_top : base_top;

  difference() {
    chamfered_shell(w, r, base_wall_gap, top - base_wall_gap, 0.25, 0.25);
    // Steel frame pocket (ceiling at z = sheet_t = 1.00 mm)
    translate([0, 0, base_wall_gap - eps])
      linear_extrude(sheet_t - base_wall_gap + eps) rsq([pocket_x, pocket_y], pocket_r);
    // Claw screw head through-windows on ±Y
    for (sy = [-1, 1])
      translate([0, sy * screw_y, base_wall_gap - eps])
        linear_extrude(top - base_wall_gap + 2 * eps)
          offset(screw_win_r) square([screw_win_w - 2 * screw_win_r, screw_win_h - 2 * screw_win_r], center = true);
    // Central finger-release & inspection hole
    translate([0, 0, base_wall_gap - eps])
      cylinder(d = center_hole_d, h = top - base_wall_gap + 2 * eps);
    // Schneider clip pocket cutouts (cut floor above sheet_t)
    for (a = [0, 180]) rotate(a) sch_clip_cutout(sheet_t, top);
    // ±Y cross-brace wiper cutouts (cut floor above sheet_t)
    for (a = [0, 180]) rotate(a) yb_cutout(sheet_t, top);
    // Perimeter bezel-latch relief slots
    if (!ft_frame)
      for (a = [0, 90, 180, 270]) rotate(a) bz_latch_slot(base_wall_gap, top);
  }
  for (a = [0, 180]) rotate(a) sch_clip_solid(top);
  for (a = [0, 180]) rotate(a) yb_solid(top);
  if (!ft_frame)
    for (a = [0, 90, 180, 270]) rotate(a) bz_latch_solid(top);
}

// One hidden catch pocket in bezel's +X inner wall (replicated 4x).
module bz_catch_pocket() {
  translate([0, pkt_y1, 0]) rotate([90, 0, 0])
    linear_extrude(pkt_y1 - pkt_y0) polygon([
      [cw2 - eps,       pkt_z_top],
      [cw2 + pkt_depth, pkt_z_tflat],
      [cw2 + pkt_depth, pkt_z_bflat],
      [cw2 - eps,       pkt_z_bot],
    ]);
}

// Shear horizontal planes z = z0 to tilted wedge planes z = z0 - tilt_k * y
// while keeping all X/Y walls strictly vertical.
module tilt_shear() {
  multmatrix([
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, -tilt_k, 1, 0],
    [0, 0, 0, 1]
  ]) children();
}

// Bezel shroud (or front ft_switch_t fit coupon when ft_switch = true) in wall coords.
module bezel_wall(ft_switch = false) {
  difference() {
    if (ft_switch) {
      tilt_shear() chamfered_shell(bz_w, bz_r, bz_front_mid - ft_switch_t, ft_switch_t, 0.25, bz_ch_front);
    } else {
      intersection() {
        chamfered_shell(bz_w, bz_r, -bz_skirt, 24 + bz_skirt, bz_ch_rear, 0);
        tilt_shear() chamfered_shell(bz_w, bz_r, -5, bz_front_mid + 5, 0, bz_ch_front);
      }
    }

    // Inner cavity (up to tilted front retaining lip underside z_local = bz_lip_mid)
    tilt_shear() translate([0, 0, -5])
      linear_extrude(bz_lip_mid + 5) rsq(cav_w, cav_r);

    // Rear inner lead-in chamfer (at rear skirt rim z = -bz_skirt for bezel, rear slice for fit_test_switch)
    if (ft_switch)
      tilt_shear() hull() {
        translate([0, 0, bz_front_mid - ft_switch_t - eps]) linear_extrude(eps) rsq(cav_w + 2 * cav_lead, cav_r + cav_lead);
        translate([0, 0, bz_front_mid - ft_switch_t + cav_lead]) linear_extrude(eps) rsq(cav_w, cav_r);
      }
    else
      hull() {
        translate([0, 0, -bz_skirt - eps]) linear_extrude(eps) rsq(cav_w + 2 * cav_lead, cav_r + cav_lead);
        translate([0, 0, -bz_skirt + cav_lead]) linear_extrude(eps) rsq(cav_w, cav_r);
      }

    // Front retaining window (vertical cut through tilted lip)
    translate([0, 0, -5])
      linear_extrude(25) rsq(win_w, win_r);

    // 45-deg front inner reveal bevel parallel to tilted front face
    tilt_shear() hull() {
      translate([0, 0, bz_front_mid - win_bevel]) linear_extrude(eps) rsq(win_w, win_r);
      translate([0, 0, bz_front_mid + eps]) linear_extrude(eps) rsq(win_w + 2 * win_bevel, win_r + win_bevel);
    }

    if (!ft_switch) {
      // Four hidden snap catch pockets
      for (a = [0, 90, 180, 270]) rotate(a) bz_catch_pocket();
      // Subtle bottom (-Y, thick edge) rear pry notch (stays clear of -Y catch pocket)
      translate([-pry_w / 2, -bz_w / 2 - eps, -bz_skirt - eps])
        cube([pry_w, pry_d + eps, pry_h + eps]);
    }
  }
  // Eight front locating ribs (2 per wall) compensating slight Aqara front draft
  tilt_shear() for (a = [0, 90, 180, 270]) rotate(a)
    for (sy = [-1, 1])
      translate([0, sy * rib_off + rib_w / 2, 0]) rotate([90, 0, 0]) linear_extrude(rib_w)
        polygon([
          [cw2 + 0.50,  bz_lip_mid + 0.20],
          [cw2 - rib_h, bz_lip_mid + 0.20],
          [cw2 - rib_h, bz_lip_mid - rib_len],
          [cw2 + eps,   bz_lip_mid - rib_len - rib_ramp],
          [cw2 + 0.50,  bz_lip_mid - rib_len - rib_ramp],
        ]);
}

// Rigid 180-deg flip around X (never mirror) so front face lies on print bed z = 0.
module to_print(top) { translate([0, 0, top]) rotate([180, 0, 0]) children(); }

// Rigid rotation placing the tilted front plane (z + tilt_k * y = bz_front_mid)
// dead-flat on the print bed at z_print = 0 (never mirror).
module to_print_bezel() {
  translate([0, 0, bz_front_mid * cos(tilt_ang)])
    rotate([180 + tilt_ang, 0, 0])
      children();
}

module base_print()            { to_print(base_top) base_wall(false); }
module bezel_print()           { to_print_bezel() bezel_wall(false); }
module fit_test_frame_print()  { to_print(ft_frame_top) base_wall(true); }
module fit_test_switch_print() { to_print_bezel() bezel_wall(true); }

// Ghosts for assembly & section views -----------------------------------------
module frame_ghost() {
  color("silver") {
    difference() {
      union() {
        linear_extrude(sheet_t) rsq([frame_wx, frame_wy], 3);
        // Stamped circular collar projecting into flush box (-Z)
        translate([0, 0, z_flange_back])
          difference() {
            cylinder(d = 58, h = flange_d - sheet_t + eps);
            translate([0, 0, -1]) cylinder(d = 54, h = flange_d - sheet_t + 2);
          }
      }
      translate([0, 0, z_flange_back - 1]) linear_extrude(flange_d + 3) square([ap_w, 40.8], center = true);
    }
    // Two 90-deg folded straight steel latch flanges on ±X (x = ±[22.73, 23.73], z = -3.85..1.0)
    for (sx = [-1, 1])
      translate([sx > 0 ? ap_e : -ap_e - sheet_t, -ap_straight / 2, z_flange_back])
        cube([sheet_t, ap_straight, flange_d]);
    // Two claw screw heads on ±Y protruding 1.5 mm above plate
    for (sy = [-1, 1])
      translate([0, sy * screw_y, sheet_t]) cylinder(d = 7.0, h = screw_head_h);
  }
}

module wall_ghost() {
  color("burlywood", 0.35) difference() {
    translate([-70, -70, -12 - bz_skirt]) cube([140, 140, 12]);
    translate([0, 0, -13 - bz_skirt]) cylinder(d = 66, h = 14);
  }
}

module aqara_ghost() {
  z0 = base_top;
  // Rear rubber pads (0.2 mm)
  color("gainsboro") for (sy = [-1, 1])
    translate([-35, sy * 29 - 5, z0]) cube([70, 10, aq_pad_h]);
  // Stationary tapered housing (7.11 mm top +Y -> 11.46 mm bottom -Y)
  color("whitesmoke", 0.9) intersection() {
    translate([0, 0, z0 + aq_pad_h]) linear_extrude(20) rsq(aq_w, aq_r);
    tilt_shear() translate([0, 0, -5]) linear_extrude(bz_lip_mid + aq_clamp + 5) rsq(aq_w + 1, aq_r);
  }
  // Dual rocker paddles projecting uniformly ahead of tilted front face
  color("white", 0.95) tilt_shear() for (sx = [-1, 1])
    translate([sx * (aq_paddle_x / 4 + 0.2), 0, bz_lip_mid + aq_clamp])
      linear_extrude(aq_paddle_h / cos(tilt_ang))
        offset(0.6) square([aq_paddle_x / 2 - 0.4 - 1.2, aq_paddle_y - 1.2], center = true);
}

// Dispatcher ------------------------------------------------------------------
if (part == "base") base_print();
else if (part == "bezel") bezel_print();
else if (part == "fit_test_frame") fit_test_frame_print();
else if (part == "fit_test_switch") fit_test_switch_print();
else if (part == "assembly_sec_schneider") {
  // Cut at y = 0.0 to inspect +X flex tongue, 45-deg gussets, monolithic clip behind 4.85 mm flange, and bezel
  intersection() {
    union() {
      frame_ghost();
      color("dodgerblue", 0.9) base_wall(false);
      color("white", 0.75) bezel_wall(false);
    }
    translate([4, 0, -9]) cube([44, 20, 26]);
  }
}
else if (part == "assembly_sec_bezel") {
  // Cut at y = +4.8 to inspect +X base<->bezel nub in pocket + Aqara paddle overlap
  intersection() {
    union() {
      color("dodgerblue", 0.9) base_wall(false);
      color("white", 0.85) bezel_wall(false);
      aqara_ghost();
    }
    translate([33, 4.8, -2]) cube([16, 20, 23]);
  }
}
else if (part == "assembly_sec_wedge") {
  // YZ cross-section cutting at x = +20 showing 2.91 deg tapered switch + bezel from +Y to -Y
  intersection() {
    union() {
      wall_ghost();
      frame_ghost();
      color("dodgerblue", 0.9) base_wall(false);
      color("white", 0.85) bezel_wall(false);
      aqara_ghost();
    }
    translate([20, -55, -5]) cube([30, 110, 26]);
  }
}
else {   // assembly
  wall_ghost();
  frame_ghost();
  color("dodgerblue", 0.85) base_wall(false);
  color("white", 0.7) bezel_wall(false);
  aqara_ghost();
}
