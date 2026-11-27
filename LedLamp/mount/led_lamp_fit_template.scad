// Elevated 36.0 mm dry-fit & heatsink-positioning jig derived from carrier_part().
//
// Purpose:
//   Prints an ultra-lightweight (~19 g PETG, zero supports) 3D test jig that stands
//   on the steel lamp pan at the exact 36.0 mm standoff height so you can dry-fit
//   Eurolamp PS-150W, Moes ZLD-RCW, and all 3x WAGO 221-412 units, physically check
//   PSU/Moes clip overhang stops (22.0 mm -> z = 14 mm above pan) and saddle/WAGO
//   height pins (13.0 / 12.6 mm), and bond all 24 heatsinks cleanly in one step.
//
// Single source of truth: delegates directly to fit_template_part() in led_lamp_mount.scad
// (identical to Plate 3 of LedLamp/mount/out/LedLamp-P2S-PETG.3mf).

include <BOSL2/std.scad>
use <led_lamp_mount.scad>

fit_template_part();
