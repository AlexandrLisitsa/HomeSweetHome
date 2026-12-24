// Parametric Portal Gun Plate-15 cable socket (Body-Black-Portal-Gun-7.stl)
// Widens the tilted blind cable bore from Ø4.76 mm (3/16") to Ø6.00 / Ø6.20 mm x 6.50 mm deep,
// seats the concave glue-on base flat on the bed, and provides a matching 40°-tilt fit coupon.

part = "socket_620";  // "socket_620" | "socket_600" | "fit_coupon" | "assembly"

// Bore diameters: 6.20 mm CAD gives PETG clearance for a Ø6.0 mm cable;
// 6.00 mm is exact nominal CAD bore.
bore_d_compensated = 6.20;
bore_d_exact = 6.00;
pocket_depth = 6.50;  // 0.15 mm deeper than original 6.35 mm floor (avoids coplanar faces, 7.8 mm above neck taper)

// Measured socket geometry on un-rotated socket_base.stl (Z_min = 0)
top_center = [0.0011, 9.2087, 41.5666];
barrel_tilt_x = -30.0;
barrel_od = 9.525;

// Best-fit bottom-face bed alignment (cuts >55° overhangs 3× and places socket at 40.5° self-supporting tilt)
bed_align_rot = [-6.3293, -19.1935, 1.0712];
bed_z_offset = -2.561738;

// Fit-test coupon matching barrel OD and ~40° print tilt
coupon_bores = [6.00, 6.20, 6.40];
coupon_labels = ["6.0", "6.2", "6.4"];
coupon_xs = [-12.5, 0.0, 12.5];

$fn = 96;

module socket_unrotated(d) {
    difference() {
        import("socket_base.stl", convexity = 6);
        translate(top_center)
            rotate([barrel_tilt_x, 0, 0])
                translate([0, 0, -pocket_depth])
                    cylinder(d = d, h = pocket_depth + 3.0);
    }
}

module socket_part(d) {
    translate([0, 0, bed_z_offset])
        rotate(bed_align_rot)
            socket_unrotated(d);
}

module fit_coupon() {
    base_len = 38.0;
    base_w = 20.0;
    base_h = 2.2;
    y_min = -11.5;
    barrel_y_root = 2.0;
    barrel_z_root = 1.0;
    barrel_len = 10.5;
    tilt = -40.0;

    difference() {
        intersection() {
            // Trim tilted barrel roots cleanly flat at Z = 0
            translate([-25, -16, 0])
                cube([50, 36, 25]);
            union() {
                translate([-base_len / 2, y_min, 0])
                    cube([base_len, base_w, base_h]);

                for (x = coupon_xs) {
                    translate([x, barrel_y_root, barrel_z_root])
                        rotate([tilt, 0, 0])
                            cylinder(d = barrel_od, h = barrel_len);
                }

                // 1, 2, 3 raised index ribs along front edge, clearly separated from text
                for (idx = [0 : len(coupon_xs) - 1]) {
                    n_ribs = idx + 1;
                    pitch = 1.8;
                    x0 = coupon_xs[idx] - (n_ribs - 1) * pitch / 2;
                    for (r = [0 : n_ribs - 1]) {
                        translate([x0 + r * pitch - 0.45, -10.3, base_h - 0.1])
                            cube([0.9, 1.4, 0.7]);
                    }
                }
            }
        }

        // Coaxial blind cable sockets tilted identically to the production part
        for (idx = [0 : len(coupon_xs) - 1]) {
            translate([coupon_xs[idx], barrel_y_root, barrel_z_root])
                rotate([tilt, 0, 0])
                    translate([0, 0, barrel_len - pocket_depth])
                        cylinder(d = coupon_bores[idx], h = pocket_depth + 2.0);
        }

        // Recessed 0.4 mm deep bold labels
        for (idx = [0 : len(coupon_xs) - 1]) {
            translate([coupon_xs[idx], -6.2, base_h - 0.4])
                linear_extrude(height = 0.6)
                    text(
                        coupon_labels[idx],
                        size = 3.0,
                        font = "Liberation Sans:style=Bold",
                        halign = "center",
                        valign = "center"
                    );
        }
    }
}

module assembly() {
    color("#262626")
        socket_part(bore_d_compensated);
    color("#00d4ff", 0.65)
        translate([0, 0, bed_z_offset])
            rotate(bed_align_rot)
                translate(top_center)
                    rotate([barrel_tilt_x, 0, 0])
                        translate([0, 0, -pocket_depth])
                            cylinder(d = bore_d_exact, h = 16.0);
}

if (part == "socket_620") {
    socket_part(bore_d_compensated);
} else if (part == "socket_600") {
    socket_part(bore_d_exact);
} else if (part == "fit_coupon") {
    fit_coupon();
} else if (part == "assembly") {
    assembly();
} else {
    assert(false, str("Unknown part: ", part));
}
