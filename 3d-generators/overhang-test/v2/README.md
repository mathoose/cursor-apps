# Overhang chamfer test v2

v1, with the post below the ledge cut to half height. Six separate coupons,
9 mm ledges at 45, 50, 55, 60, 65, and 70 degrees from vertical. The angle
number is debossed on the bed face, X-mirrored so it reads after you flip
the part off the plate. Spool-core geometry is unchanged.

## Heights (mm)

| Angle | v1 base | v2 base (half) | Chamfer rise | Overall height |
|------:|--------:|---------------:|-------------:|---------------:|
|    45 |    13.6 |            6.8 |          9.0 |           18.2 |
|    50 |   15.05 |           7.52 |         7.55 |          17.48 |
|    55 |   16.30 |           8.15 |         6.30 |          16.85 |
|    60 |   17.40 |           8.70 |         5.20 |          16.30 |
|    65 |   18.40 |           9.20 |         4.20 |          15.80 |
|    70 |   19.32 |           9.66 |         3.28 |          15.34 |

## Slice (already done)

Both plates were sliced in OrcaSlicer 2.4.2, print-by-object, supports off,
0.2 mm layers, order 45 → 50 → 55 → 60 → 65 → 70.

- `overhang_test_v2_U1_PLA_0.2mm.gcode.3mf` — Snapmaker U1 (0.4 nozzle), Generic PLA @System
- `overhang_test_v2_P1P_PLA_0.2mm.gcode.3mf` — Bambu Lab P1P 0.4 nozzle, 0.20mm Standard @BBL P1P, Bambu PLA Basic @BBL P1P

Do not send these to a printer from here; they are files for Mattheus to print
when he chooses.
