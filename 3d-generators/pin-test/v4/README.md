# Print-in-Place Pin Test v4.1 (replaces v4)

Requested 2026-11-30 (ET). Mattheus: "the 0.15mm depth holes work and aren't loose as all ... i'm ok making this hinge tighter and having the top be only 1mm like the 3mm deep hole has only a 1mm tall pin. then on the next test we keep the top and bottom 1.5mm starts before the overhang but then with 0.15 and 0.2mm clearances have 45, 55, 65 and 75 degree overhangs so then the 75 degree will be the thinnest". The earlier v4 (one side, 2.0 mm deep, Ø7 / Ø4 pins) is kept in `old/` in Drive and on the box.

## How his words map onto the v3.2 geometry
- **"top only 1 mm, like the 3 mm deep hole has only a 1 mm tall pin"**: v3.2's 3.0 mm deep pin ends in a Ø1.0 tip (1 mm tall). Every v4.1 pin ends in a Ø1.0 tip.
- **"keep the top and bottom 1.5 mm before the overhang"**: in v3.2 the knuckle is Ø10 and the pin base is Ø7, which leaves 1.5 mm of straight knuckle wall above and below the pin (z 0–1.5 and 8.5–10) before the cone overhang starts. That 1.5 mm wall is kept on all 8 hinges, so the knuckle Ø = pin base Ø + 3.0 mm and every pin underside starts 1.5 mm above the bed.
- **One pin depth of 1.5 mm** (the newer message replaces the 2.0 / 1.5 two-depth idea). Base radius = 0.5 + 1.5 × cot(angle). That makes the 75° pin the thinnest because it drops the least height over 1.5 mm of travel, and every hinge shrinks to match.
- **8 hinges**: 45 / 55 / 65 / 75° along the bar. Side A (back, teal) is 0.20 and side B (front, purple) is 0.15, as in v3.2. Straight across the bar is the same angle.

| Side | Angle | Pin base → tip | Knuckle | Depth | Vertical gap (pin underside / socket ceiling) | Gap square to cone | Tip, knuckle ends, barrel | Layer-step margin |
|---|---|---|---|---|---|---|---|---|
| 0.20 | 45° | Ø4.00 → Ø1.0 | Ø7.0 | 1.5 | 0.283 | 0.200 | 0.20 | +0.083 |
| 0.20 | 55° | Ø3.10 → Ø1.0 | Ø6.1 | 1.5 | 0.283 | 0.232 | 0.20 | +0.118 |
| 0.20 | 65° | Ø2.40 → Ø1.0 | Ø5.4 | 1.5 | 0.283 | 0.256 | 0.20 | +0.178 |
| 0.20 | 75° | Ø1.80 → Ø1.0 | Ø4.8 | 1.5 | 0.283 | 0.273 | 0.20 | +0.309 |
| 0.15 | 45° | Ø4.00 → Ø1.0 | Ø7.0 | 1.5 | 0.212 | 0.150 | 0.15 | +0.012 |
| 0.15 | 55° | Ø3.10 → Ø1.0 | Ø6.1 | 1.5 | 0.212 | 0.174 | 0.15 | +0.017 |
| 0.15 | 65° | Ø2.40 → Ø1.0 | Ø5.4 | 1.5 | 0.212 | 0.192 | 0.15 | +0.026 |
| 0.15 | 75° | Ø1.80 → Ø1.0 | Ø4.8 | 1.5 | 0.212 | 0.205 | 0.15 | +0.045 |

## Clearance rule (same as v3.2)
v3.2 applied 0.20 / 0.15 square to a 45° cone. That gave 0.283 / 0.212 mm of air straight up and down, just over one 0.2 mm layer. v4.1 keeps that same vertical layer gap on every cone, and 0.20 / 0.15 on every vertical mating face, so the 45° hinges have exactly the v3.2 fit.
- **Plain statement:** taking "0.15 mm" literally as the vertical gap fails on every hinge of the 0.15 side (layer-step overlap of −0.05 / −0.07 / −0.11 / −0.19 mm for 45–75°). At 0.20 it would sit exactly on one layer, with zero margin.
- Taking 0.15 mm literally square to the cone fails at 55 / 65 / 75° (−0.024 / −0.074 / −0.167 mm). Neither literal reading is used.
- On the chosen rule every combination clears. The 0.15 × 75° hinge clears by +0.045 mm in the model and by +0.028 (U1) / +0.047 (P1P) mm in the sliced G-code.

## Strength caveat (said plainly)
The 75° pin is Ø1.8 at the root with a Ø1.0 tip (about 5 layers tall), and the 65° pin is Ø2.4. They print with no supports and fit the spec, but they are small. The 75° pin's root is about 2.5 mm², roughly 50–60 N in shear. That is fine for swinging a test leaf, but it can snap if the leaf is pried. The pins lie flat, so their lines run along the pin, which is the strong direction. Break the small ones free gently.

## Other geometry
- Hinge pitch 18 mm, leaf knuckle 9 mm long, leaf paddles 16 mm wide, thickness = knuckle radius (top at the axis, like v3.2).
- The bar plate is the same thickness as the knuckle radius next to it, so leaves swing past 150°. A 6 mm wide, 5 mm tall spine runs down the middle for stiffness.
- 45° teardrop knuckle feet. 0.4 mm bed chamfers at every knuckle gap.
- Labels: DejaVu Sans Bold, cap 5.6 mm, debossed and mirrored with 60° roofs. Leaves show the angle; the bar shows `0.20` + `V4.1` on side A and `0.15` twice on side B.
- Plate 77.6 × 67.0 × 7.0 mm, one STL, 9 bodies.

## Verification (verify.json, gap_survival.json, feature_locations.json)
- Bar–leaf overlap is 0 on all 8 hinges. Minimum gap is 0.20 / 0.15 mm.
- Free play: lift, drop and pull 0.283 / 0.212 mm; slide 0.20 / 0.15 mm. Every leaf swings 0–150° with no contact.
- Steepest real faces are 74.94° on the 75° pin undersides (bar, z ≈ 1.6–1.8) and the 75° socket ceilings (leaves, z ≈ 3.2–3.4). The cone line itself is 75.0°, exactly on the limit. The other leaves reach 65.0 / 55.0 / 45.0°.
- Past 75° there is only mesh slivers, under 1.4e-6 mm² per body, where label pocket walls meet their roofs.
- Every 0.2 mm layer: 0 mm² past 75°. The biggest reach is 0.744 mm (75.0°), on the 75° pins.
- Sliced G-code: 0 extrusion lines in any gap and 0 supports on both printers. The only edge-touch is the U1 0.15 × 45° hinge (z 1.85). That is the same spot v3.2's 0.15 side had, and it broke free with a light push.
- Orca "overhang wall" moves (slower, more fan, not support) appear only on the 65° and 75° pins and sockets. "Bridge" moves are only the closing layers over the bed labels, plus 1 short line each on three U1 hinges.

## Slicing
- **P1P:** Bambu Lab P1P 0.4, 0.20mm Standard @BBL P1P, Bambu PLA Basic @BBL P1P, supports off. 49 m 14 s total (42 m 59 s model), 16.96 g.
- **U1:** Snapmaker U1 0.4, 0.20 Standard, Generic PLA, plain G-code for the 270 mm bed. 40 m 34 s, 14.88 g.
- These are the same profiles every earlier test used. Elegoo's starter presets inherit Generic PLA, so these are the closest match to Elegoo PLA.

## Files
Pin_test_v4.1_plate.stl, Pin_test_v4.1_P1P_PLA_0.2mm.gcode.3mf, Pin_test_v4.1_U1_PLA_0.2mm.gcode, Pin_test_v4.1_overhang_heatmap.png, Pin_test_v4.1_build_plate.png, Pin_test_v4.1_instructions.pdf/.png, Pin_test_v4.1_STLs.zip. Source: build_v41.py, verify_v41.py, gap_survival_v41.py, render_v41.py, render_plate_v41.py, render_explainer_v41.py.
