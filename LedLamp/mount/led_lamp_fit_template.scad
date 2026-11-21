// Minimal-filament dry-fit & heatsink-marking template derived from carrier_part().
//
// Purpose:
//   Prints a thin (1.6 mm) exact XY footprint of the monolithic ceiling carrier so
//   you can test-fit the Eurolamp PS-150W and Moes ZLD-RCW, check center-hole
//   alignment on the lamp pan, and glue/trace all 24 heatsinks around the exact
//   carrier keepout before printing the full-height mount.
//
// How it stays 100 % in sync with led_lamp_mount.scad:
//   Slices carrier_part() at z = 2.0 mm (above the 1.2 mm recessed bay floor, below
//   the 4.0 mm bay frame and 5.5 mm snap windows), yielding the identical 222.4 x 244.1 mm
//   outer envelope with open PSU (215.6 x 51.4 mm) and Moes (91.0 x 40.8 mm) pockets.
//
// Render (zero supports, ~12 g PETG/PLA on Bambu Lab P2S):
//   Prints\tools\scad_render.ps1 LedLamp\mount\led_lamp_fit_template.scad

include <BOSL2/std.scad>
use <led_lamp_mount.scad>

template_h = 1.6;  // 8 layers @ 0.20 mm: rigid enough for dry-fit, minimal plastic
slice_z    = 2.0;  // cross-section plane through hollow pockets + full outer profile

translate([0, 4.65, 0])
  linear_extrude(height = template_h)
    projection(cut = true)
      translate([0, 0, -slice_z])
        carrier_part();
