# Overhang chamfer test

Standalone calibration coupons for the flat-top ridge overhang on the spool-core
plug. This folder does **not** change spool-core geometry.

The top of each crush ridge currently ends in a flat shelf, so the printer lays
plastic in air. These coupons test a chamfered underside at six angles so we can
pick a maximum that still prints cleanly on the Snapmaker U1.

## The coupons

Six separate posts, 20 mm wide and 25 mm tall (under the U1’s 27.5 mm
by-object rod clearance). A 9 mm ledge sticks out with its underside at
**45, 50, 55, 60, 65, or 70 degrees from vertical**.

- 45° is the usual safe FDM chamfer (a 1:1 slope).
- 70° is only 20° from a flat overhang — the failure case.

The angle number is **debossed on the bed face**, X-mirrored so it reads after
you flip the part off the plate. No raised text and no name plates. Each
coupon is its own body.

STLs live in `STL/`:

- `overhang_test_45deg.stl` … `overhang_test_70deg.stl` (individuals)
- `overhang_test_plate_visual.stl` (tight visual row, not the print layout)

## Slice (already done)

`overhang_test_U1_PLA_0.2mm.gcode.3mf` was sliced in **OrcaSlicer 2.4.2** with:

- Printer: built-in **Snapmaker U1 (0.4 nozzle)**
- Process: **0.20 Standard @Snapmaker U1 (0.4 nozzle)**, 0.2 mm layers, supports off
- Filament: **Generic PLA @System** (Orca filament library)
- **Print sequence: by object**
- Order: **45 → 50 → 55 → 60 → 65 → 70**
- Auto-arranged for the U1’s **72.5 mm** toolhead clearance radius

Do not send this to the printer from here; it is a file for Mattheus to print
when he chooses.

To re-slice: `bash slice/slice.sh`

## Renders

In `Previews/`:

- `overhang_test_hero.png` — all six coupons
- `overhang_test_profile.png` — side elevations, angle callouts, bed-face labels
- `overhang_test_build_plate.png` — U1 270 × 270 mm plate with print order
