// Parametric Portal Gun Claw ("Snail") with coaxial round antenna-tip holes
// and a matching upright fit-test coupon for Bambu Lab P2S (0.4 mm nozzle, PETG).

part = "claw_215";  // "claw_215" | "claw_200" | "fit_coupon" | "assembly"

// Outer boss center & dimensions measured from Plate-14 upright claw_base.stl
boss_y = 14.8013;
boss_z = 13.2338;
boss_od = 4.62;
boss_thick = 2.01;

// Bore diameters: 2.15 mm CAD compensates PETG horizontal hole shrinkage toward ~2.00 mm ID;
// 2.00 mm gives exact CAD nominal diameter.
hole_d_compensated = 2.15;
hole_d_exact = 2.00;
gusset_d = 1.96;  // Matches Ø2.01 mm stalk/ring tube smoothly with zero side protrusion
coupon_holes = [2.00, 2.15, 2.30];
coupon_labels = ["2.0", "2.15", "2.3"];
coupon_xs = [-10.5, 0.0, 10.5];

$fn = 96;

module boss_weld_core() {
    for (sx = [-1, 1]) {
        hull() {
            translate([sx * 6.20, boss_y, boss_z])
                rotate([0, 90, 0])
                    cylinder(d = 3.80, h = 1.30, center = true);
            translate([sx * 6.35, boss_y, boss_z])
                rotate([0, 90, 0])
                    cylinder(d = 4.40, h = 0.80, center = true);
        }
    }
}

module stalk_ring_gusset() {
    for (sx = [-1, 1]) {
        hull() {
            translate([sx * 5.305, 9.214, 5.500])
                sphere(d = gusset_d, $fn = 48);
            translate([sx * 5.994, 12.139, 11.000])
                sphere(d = gusset_d, $fn = 48);
            translate([sx * 6.350, 15.724, 12.311])
                sphere(d = gusset_d, $fn = 48);
        }
    }
}

module claw_with_hole(d) {
    difference() {
        union() {
            import("claw_base.stl", convexity = 6);
            boss_weld_core();
            stalk_ring_gusset();
        }
        translate([0, boss_y, boss_z])
            rotate([0, 90, 0])
                cylinder(d = d, h = 24, center = true);
    }
}

module fit_coupon() {
    base_len = 32.0;
    base_w = 13.5;
    base_h = 2.0;
    ear_y = 3.0;
    ear_z = 6.5;

    difference() {
        union() {
            // Base plate
            translate([-base_len / 2, -base_w / 2, 0])
                cube([base_len, base_w, base_h]);

            // Three upright ears matching claw boss thickness and vertical print orientation
            for (x = coupon_xs) {
                hull() {
                    translate([x - boss_thick / 2, ear_y - boss_od / 2, base_h - 0.4])
                        cube([boss_thick, boss_od, 0.4]);
                    translate([x, ear_y, ear_z])
                        rotate([0, 90, 0])
                            cylinder(d = boss_od, h = boss_thick, center = true);
                }
            }

            // Raised index pips on front rim (1, 2, 3 ribs) separated from text labels
            for (idx = [0 : len(coupon_xs) - 1]) {
                n_pips = idx + 1;
                pitch = 1.6;
                x0 = coupon_xs[idx] - (n_pips - 1) * pitch / 2;
                for (p = [0 : n_pips - 1]) {
                    translate([x0 + p * pitch - 0.4, -6.0, base_h - 0.1])
                        cube([0.8, 1.2, 0.7]);
                }
            }
        }

        // Horizontal through-holes along X (same print orientation as claw antenna tips)
        for (idx = [0 : len(coupon_xs) - 1]) {
            translate([coupon_xs[idx], ear_y, ear_z])
                rotate([0, 90, 0])
                    cylinder(d = coupon_holes[idx], h = boss_thick + 2.0, center = true);
        }

        // Recessed 0.4 mm deep size labels on top of base plate
        for (idx = [0 : len(coupon_xs) - 1]) {
            translate([coupon_xs[idx], -2.0, base_h - 0.4])
                linear_extrude(height = 0.6)
                    text(
                        coupon_labels[idx],
                        size = 2.8,
                        font = "Liberation Sans:style=Bold",
                        halign = "center",
                        valign = "center"
                    );
        }
    }
}

module assembly() {
    color("#262626")
        claw_with_hole(hole_d_compensated);
    color("#00d4ff", 0.65)
        translate([0, boss_y, boss_z])
            rotate([0, 90, 0])
                cylinder(d = hole_d_exact, h = 20, center = true);
}

if (part == "claw_215") {
    claw_with_hole(hole_d_compensated);
} else if (part == "claw_200") {
    claw_with_hole(hole_d_exact);
} else if (part == "fit_coupon") {
    fit_coupon();
} else if (part == "assembly") {
    assembly();
} else {
    assert(false, str("Unknown part: ", part));
}
