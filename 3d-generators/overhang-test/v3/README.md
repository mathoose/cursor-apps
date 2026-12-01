# Overhang chamfer test v3

Standalone coupons to find the steepest printable chamfer for flat ridge tops. This does not change the spool core.

Six separate pieces, 45° / 50° / 55° / 60° / 65° / 70° from vertical. 45° is the usual safe FDM chamfer (a 1:1 slope). 70° is only 20° from a flat overhang.

## Geometry

- Common base under the ledge: **6.8 mm** on all six (the v2 45° stem height). Overall height then follows the angle.
- Back of the post (non-overhang depth): **12.8 mm**, 20% smaller than the 16 mm v1/v2 post. The 9 mm ledge and the overhang face are unchanged.
- Width (Y): 20 mm. Top slab: 2.4 mm.
- Overall heights: 45° 18.2 mm, 50° 16.75 mm, 55° 15.50 mm, 60° 14.40 mm, 65° 13.40 mm, 70° 12.48 mm.
- Labels: angle number debossed on the bed face, X-mirrored so it reads after you flip the part off the plate. Cap 5.0 mm, depth 0.50 mm, 1.5 mm margin, fully inside the 12.8 × 20 mm face.

## How to print (one at a time, 45° first)

Supports off. Generic PLA, 0.20 mm Standard, 0.4 mm nozzle.

### Snapmaker U1 — use the plain `.gcode`

Send **`overhang_test_v3_U1_PLA_0.2mm.gcode`** to the U1 (USB or upload). That file already has print-by-object baked in: each coupon finishes, Z returns to the first layer, then the next one starts, in order 45→70.

Do **not** open the `.gcode.3mf` as a project on the U1 or in Snapmaker Orca and re-slice. Upstream Orca writes that 3mf with BambuStudio application metadata. Opening it as a project loads the models and applies the printer's default process, which is by layer, so all six print together. The 3mf is included if you want to inspect the project in OrcaSlicer; the reliable path on the U1 is the plain gcode.

Bed: Textured PEI, 55 °C (Generic PLA).

### Bambu Lab P1P

Open **`overhang_test_v3_P1P_PLA_0.2mm.gcode.3mf`** in Orca or Bambu Studio and print (or send) without changing the process to by layer. Filament is Generic PLA (for Elegoo PLA), Textured PEI, 65 °C.

## Files

- `overhang_test_v3_U1_PLA_0.2mm.gcode` — send this to the U1
- `overhang_test_v3_U1_PLA_0.2mm.gcode.3mf` — U1 project (inspect in Orca; do not re-slice on the U1)
- `overhang_test_v3_P1P_PLA_0.2mm.gcode.3mf`
- `overhang_test_v3_STLs.zip` — six separate bodies
- Previews: profile, U1 plate, P1P plate
