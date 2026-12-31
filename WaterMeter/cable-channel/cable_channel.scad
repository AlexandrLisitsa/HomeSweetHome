// Low-profile 45-degree corner cable channel for bathroom tile seam (90 deg).
// Sized for up to 6.5 mm spliced USB/charger cable, printed flat on the visible
// 45-degree face on Textured PEI (100% support-free, zero stair-stepping).
// Seamless 500 mm modular run (2 x 250 mm) locked by hidden dual tapered
// bow-tie keys recessed in the floor and wall gluing wings.
//
// Render: Prints/tools/scad_render.ps1 WaterMeter/cable-channel/cable_channel.scad -Part <name>
//   STL parts: seg_250, test_seg, key_tight, key_std, key_loose
//   Previews:  assembly, assembly_section

include <BOSL2/std.scad>

part = "assembly";
$fn = 64;

SQ2 = sqrt(2);

/* [Cable & Cross-Section] */
cable_max_d  = 6.5;   // largest splice / heat-shrink bulge diameter (mm)
cable_clr    = 0.5;   // radial+diametral room -> 7.0 mm bore
corner_shift = 0.4;   // extra corner relief behind splice for tile silicone bead (~2.85 mm leg)
leg          = 14.5;  // footprint along wall & floor tiles (mm)
toe_h        = 0.6;   // blunt architectural micro-step (sets Layer 1 0.42 mm off tile planes)

/* [Lengths] */
seg_len  = 250.0;     // 2 segments = 500 mm run with 1 seam
test_len = 40.0;      // short fit & cable test stub

/* [Hidden Tapered Bow-Tie Keys (floor wing + wall wing)] */
key_u_mid       = 9.80;   // centerline along u/v wings (mm from tile corner)
pocket_depth    = 2.0;    // depth into wing from tile plane
pocket_mouth_ch = 0.20;   // mouth entry chamfer (depth & outward flare)
draft_deg       = 12.0;   // 12 deg draft -> support-free self-centering wedge lock
key_head_w      = 3.80;   // wide end width at d = 0 (nominal pocket)
key_neck_w      = 2.50;   // waist width at d = 0 (nominal pocket)
key_flare_len   = 4.50;   // waist-to-head flare length (~16.4 deg included draw wedge)
key_half_len    = 15.0;   // pocket depth along Y into each segment (30 mm total)
key_end_trim    = 0.40;   // axial clearance per key tip so tips never bottom out
key_recess      = 0.30;   // top wide face recess below tile plane
key_t           = 1.45;   // key thickness (d = 0.30 .. 1.75 mm -> 0.25 mm floor clearance)
key_nose_ch     = 0.20;   // 45 deg nose lead-in chamfer on entering face

slop_tight = 0.06;        // 1 dot: tightest fit
slop_std   = 0.10;        // 2 dots: standard fit
slop_loose = 0.14;        // 3 dots: looser fit for over-extruded filaments

/* [Derived Values] */
cav_d   = cable_max_d + cable_clr;             // 7.0
cav_r   = cav_d / 2;                           // 3.5
S       = leg + toe_h;                         // 15.1
uc      = cav_r + corner_shift;                // 3.9
z_c     = (S - 2 * uc) / SQ2;                  // 5.1619 (crown wall = 1.66 mm)
td      = tan(draft_deg);                      // 0.2126
hw_head = key_head_w / 2;                      // 1.90
hw_neck = key_neck_w / 2;                      // 1.25
alpha   = atan2(hw_head - hw_neck, key_flare_len);

bowtie_radii = [0.8, 0.8, 0.55, 0.55, 0.8, 0.8, 0.8, 0.55, 0.55, 0.8];

// Print coordinates: visible 45 deg face at z = 0, tile corner apex at z = S/SQ2.
module profile_2d() {
    half_face = (leg - toe_h) / SQ2;
    half_body = leg / SQ2;
    difference() {
        polygon([
            [-half_face, 0],
            [ half_face, 0],
            [ half_body, toe_h / SQ2],
            [ 0,         S / SQ2],
            [-half_body, toe_h / SQ2]
        ]);
        union() {
            translate([0, z_c]) circle(r = cav_r);
            translate([-cav_r, z_c]) square([2 * cav_r, S]);
        }
    }
}

// Analytical normal inset of the 10-vertex symmetric bow-tie (fixed vertex count for skin()).
function bowtie_profile_2d(delta, end_trim = 0) =
    let(
        n   = hw_neck - delta / cos(alpha),
        h   = hw_head - delta,
        qf  = key_flare_len + delta * tan(alpha / 2),
        qe  = key_half_len - delta - end_trim,
        pts = [
            [ n,   0],
            [ h,  qf],
            [ h,  qe],
            [-h,  qe],
            [-h,  qf],
            [-n,   0],
            [-h, -qf],
            [-h, -qe],
            [ h, -qe],
            [ h, -qf]
        ]
    )
    round_corners(pts, radius = bowtie_radii, $fn = 16);

// Local pocket frame: d = 0 on tile surface, +d inward into wing, q along segment length.
module bowtie_pocket_3d() {
    ds     = [-0.60, 0.00, pocket_mouth_ch, pocket_depth];
    deltas = [-pocket_mouth_ch, -pocket_mouth_ch, pocket_mouth_ch * td, pocket_depth * td];
    profs  = [for (dl = deltas) bowtie_profile_2d(dl, 0)];
    skin(profs, z = ds, slices = 0, method = "direct");
}

module floor_pocket_transform(y_end) {
    translate([key_u_mid / SQ2, y_end, (S - key_u_mid) / SQ2])
        rotate([0, -135, 0])
            children();
}

module place_wing_pockets(y_end) {
    floor_pocket_transform(y_end) bowtie_pocket_3d();
    mirror([1, 0, 0]) floor_pocket_transform(y_end) bowtie_pocket_3d();
}

module channel_segment(L, both_ends = true, diag_bed = true) {
    rotate([0, 0, diag_bed ? -45 : 0])
        difference() {
            rotate([90, 0, 0])
                linear_extrude(height = L, center = true)
                    profile_2d();
            place_wing_pockets( L / 2);
            if (both_ends)
                place_wing_pockets(-L / 2);
        }
}

// Key printed flat wide-face down on Z = 0, nose up at Z = key_t.
module bowtie_key(slop, dots = 0) {
    zs = [0.00, key_t - key_nose_ch, key_t];
    deltas = [
        key_recess * td + slop,
        (key_recess + key_t - key_nose_ch) * td + slop,
        (key_recess + key_t) * td + slop + key_nose_ch
    ];
    profs = [for (dl = deltas) bowtie_profile_2d(dl, key_end_trim)];
    difference() {
        skin(profs, z = zs, slices = 0, method = "direct");
        if (dots > 0)
            for (i = [0 : dots - 1])
                translate([0, 7.0 + i * 2.2, key_t - 0.32])
                    cylinder(d = 0.90, h = 0.45, $fn = 20);
    }
}

// Map print frame (x_p, y_p, z_p) -> installed tile-corner frame (X=floor u, Y=run, Z=wall v).
module to_installed() {
    translate([S / 2, 0, S / 2])
        rotate([180, 0, 0])
            rotate([0, -45, 0])
                children();
}

module preview_scene(section = false) {
    seg_preview_len = 45.0;
    difference() {
        union() {
            // Segment A (Y <= 0) and Segment B (Y >= 0), mated dead flush at Y = 0
            to_installed() {
                color([0.88, 0.88, 0.86])
                    translate([0, seg_preview_len / 2, 0])
                        channel_segment(seg_preview_len, both_ends = true, diag_bed = false);
                color([0.78, 0.81, 0.84])
                    translate([0, -seg_preview_len / 2, 0])
                        channel_segment(seg_preview_len, both_ends = true, diag_bed = false);

                // Seated bow-tie keys in both wings (recessed 0.30 mm below tile planes)
                color([0.92, 0.42, 0.14]) {
                    floor_pocket_transform(0)
                        translate([0, 0, key_recess])
                            bowtie_key(slop_std, 2);
                    mirror([1, 0, 0])
                        floor_pocket_transform(0)
                            translate([0, 0, key_recess])
                                bowtie_key(slop_std, 2);
                }
            }

            // Ghost 6.5 mm spliced cable seated in the 90-degree corner
            color([0.16, 0.16, 0.18, 0.85])
                translate([uc, 0, uc])
                    rotate([90, 0, 0])
                        cylinder(d = cable_max_d, h = seg_preview_len * 2 + 12, center = true);
        }

        if (section) {
            // Cut away everything for Y < 0 (shows joint plane + cable) and slice a window
            // around the middle of the pocket so wall thicknesses & 12 deg wedge lock show clearly.
            translate([-5, -80, -5]) cube([40, 80, 40]);
            translate([-5, 8, -5]) cube([40, 80, 40]);
        }
    }

    if (!section) {
        // Ghost bathroom floor & wall tiles
        %color([0.72, 0.78, 0.82, 0.25]) {
            translate([0, -seg_preview_len - 5, -4]) cube([36, seg_preview_len * 2 + 10, 4]);
            translate([-4, -seg_preview_len - 5, -4]) cube([4, seg_preview_len * 2 + 10, 40]);
        }
    }
}

if (part == "seg_250") {
    channel_segment(seg_len, both_ends = true, diag_bed = true);
} else if (part == "test_seg") {
    channel_segment(test_len, both_ends = true, diag_bed = true);
} else if (part == "key_tight") {
    bowtie_key(slop_tight, 1);
} else if (part == "key_std") {
    bowtie_key(slop_std, 2);
} else if (part == "key_loose") {
    bowtie_key(slop_loose, 3);
} else if (part == "assembly") {
    preview_scene(section = false);
} else if (part == "assembly_section") {
    preview_scene(section = true);
} else {
    assert(false, str("Unknown part: ", part));
}
