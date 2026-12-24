// Seamless single-manifold 12-ring ribbed vase (Ø200 x 250 mm) for live
// flowers and water, engineered in OpenSCAD + BOSL2 for fast, watertight
// Spiral Vase Mode printing in PETG on a Bambu Lab P2S (0.4 mm nozzle,
// 0.80 mm spiral line width).
//
// Design highlights:
//   - Single watertight solid manifold (part = "vase") so Bambu Studio slices
//     in true Spiral Vase Mode with zero Z-seam and zero retractions above the
//     1.64 mm solid floor.
//   - Identical Ø200 x 250 mm 12-rib circular-arc silhouette (<= 40.2 deg
//     overhangs -> 79.2% layer-to-layer overlap at 0.20 x 0.80 mm, zero
//     supports, zero brim).
//   - Gentle inward-tapered top rim (30.8 deg at Z = 250.0 mm, Ø195.4 mm
//     opening) and 0.40 mm 45-deg elephant-foot chamfer at bed contact.
//
// Render: Prints/tools/scad_render.ps1 Prints/RibbedVase/ribbed_vase.scad -Part <name>
//   parts: vase (print-ready solid for Spiral Vase Mode); views: assembly, section

include <BOSL2/std.scad>

part = "assembly";

/* [Overall Dimensions] */
outer_d    = 200.0;   // outer crest diameter across the 12 ribs
total_h    = 250.0;   // total vase height
n_rings    = 12;      // number of stacked ribs
ring_pitch = 21.0;    // center-to-center vertical spacing between ribs
z_c0       = 10.6;    // height of the lowest rib crest (<= 40.2 deg start at bed)
groove_d   = 3.8;     // radial depth of outer rib grooves
base_ch    = 0.40;    // 45-deg elephant-foot chamfer at bed contact

/* [Preview Parameters (section & assembly views only; vase is solid for Spiral Mode)] */
wall_preview  = 0.80; // spiral wall thickness in Bambu Studio (200% of 0.4 mm nozzle)
floor_preview = 1.64; // 8 solid floor layers (0.24 + 7 x 0.20 mm)

/* [Resolution] */
seg_per_ring = 28;    // vertical arc subdivisions per rib
$fn = 360;            // circumferential segments (1-deg facets for smooth spiral circles)

/* [Derived Geometry] */
R_max    = outer_d / 2;
h_half   = ring_pitch / 2;
r_arc    = (h_half * h_half + groove_d * groove_d) / (2 * groove_d);
cx_a     = R_max - r_arc;
R_groove = R_max - groove_d;
z_c11    = z_c0 + (n_rings - 1) * ring_pitch;

function r_ring_arc(z, zc) =
  cx_a + sqrt(max(0, r_arc * r_arc - (z - zc) * (z - zc)));

function vase_outer_pts() =
  let(
    r_base_ch = r_ring_arc(base_ch, z_c0),
    pts_r0 = [
      for (k = [0 : seg_per_ring - 1])
        let(z = base_ch + (z_c0 + h_half - base_ch) * k / seg_per_ring)
          [r_ring_arc(z, z_c0), z]
    ],
    pts_mid = [
      for (i = [1 : n_rings - 2])
        let(zc = z_c0 + i * ring_pitch, z0 = zc - h_half, z1 = zc + h_half)
          for (k = [0 : seg_per_ring - 1])
            let(z = z0 + (z1 - z0) * k / seg_per_ring)
              [r_ring_arc(z, zc), z]
    ],
    z_11_0 = z_c11 - h_half,
    seg_11 = 24,
    pts_r11 = [
      for (k = [0 : seg_11])
        let(z = z_11_0 + (total_h - z_11_0) * k / seg_11)
          [r_ring_arc(z, z_c11), z]
    ]
  )
  concat([[r_base_ch - base_ch, 0]], pts_r0, pts_mid, pts_r11);

module vase() {
  outer_pts = vase_outer_pts();
  rotate_extrude(angle = 360, convexity = 10)
    polygon(concat([[0, 0]], outer_pts, [[0, total_h]]));
}

module _inner_cavity_preview() {
  outer_pts = vase_outer_pts();
  inner_pts = [
    for (p = outer_pts)
      if (p[1] > floor_preview)
        [max(1, p[0] - wall_preview), p[1]]
  ];
  r_fl = r_ring_arc(floor_preview, z_c0) - wall_preview;
  r_top = r_ring_arc(total_h, z_c11) - wall_preview;
  rotate_extrude(angle = 360, convexity = 10)
    polygon(concat(
      [[0, floor_preview], [r_fl, floor_preview]],
      inner_pts,
      [[r_top, total_h + 1], [0, total_h + 1]]
    ));
}

module assembly() {
  color("mistyrose", 0.9)
    render(convexity = 10)
      difference() {
        vase();
        _inner_cavity_preview();
      }
  color("deepskyblue", 0.22)
    translate([0, 0, floor_preview + 0.5])
      cylinder(r = R_groove - wall_preview - 0.5, h = total_h - 35.0);
}

module section() {
  difference() {
    vase();
    _inner_cavity_preview();
    translate([-outer_d, -outer_d, -1])
      cube([2 * outer_d, outer_d, total_h + 2]);
  }
}

if (part == "vase") {
  vase();
} else if (part == "assembly") {
  assembly();
} else if (part == "section") {
  section();
} else {
  assert(false, str("Unknown part: ", part));
}
