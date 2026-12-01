# Overhang chamfer test v4

Steeper follow-up after v3 passed 45–70° on the Bambu P1P. Same geometry as v3: 6.8 mm base on every coupon, 12.8 mm back, 9 mm ledge. This does not change the spool core.

Angles are measured from vertical. 90° would be a flat overhang. At 84° the underside rises only 0.95 mm over the 9 mm ledge, so it is just 6° from flat. The jut was not shortened.

## Printer sets

- **Snapmaker U1 (S):** 65°, 70°, 75°, 80°, 82°, 84°. Each bed face is debossed with the angle and an **S**. Print by object, 65° first.
- **Bambu P1P (B):** 75°, 80°, 82°, 84°. Each bed face is debossed with the angle and a **B**. Print by object, 75° first.

Labels are X-mirrored so they read after you flip the part off the plate. The letter sits next to the number, fully inside the 12.8 × 20 mm face with a 1.5 mm margin.

## Overall heights

65° 13.40 mm, 70° 12.48 mm, 75° 11.61 mm, 80° 10.79 mm, 82° 10.47 mm, 84° 10.15 mm.

## How to print

Supports off. Generic PLA, 0.20 mm Standard, 0.4 mm nozzle.

### Snapmaker U1 — use the plain `.gcode`

Send **`overhang_test_v4_S_U1_PLA_0.2mm.gcode`** to the U1 (USB or upload). That file already has print-by-object baked in, 65→84.

Do **not** open the `.gcode.3mf` as a project on the U1 or in Snapmaker Orca and re-slice. The 3mf is included if you want to inspect the project in OrcaSlicer. Bed: Textured PEI, 55 °C.

### Bambu Lab P1P

Open **`overhang_test_v4_B_P1P_PLA_0.2mm.gcode.3mf`** in Orca or Bambu Studio and print without changing the process to by layer. Filament is Generic PLA, Textured PEI, 65 °C.

## Files

- `overhang_test_v4_S_U1_PLA_0.2mm.gcode` — send this to the U1
- `overhang_test_v4_S_U1_PLA_0.2mm.gcode.3mf` — U1 project (inspect in Orca; do not re-slice on the U1)
- `overhang_test_v4_B_P1P_PLA_0.2mm.gcode.3mf`
- `overhang_test_v4_STLs.zip` — S and B bodies, separate files
