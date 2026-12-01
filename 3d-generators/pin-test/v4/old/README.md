# Print-in-Place Pin Test v4 (45 / 55 / 65 / 75° pins)

Requested 2026-11-30 (ET) after v3.2: "all of them swing. All of the 0.2 mm clearances were good off the start and the 0.15 ones all needed a little push but move smoothly." He asked for a 4-piece test with 45°, 55°, 65° and 75° pins, with the 75° pin thinner.

## Layout
One body bar plus 4 hinge leaves on one side, already assembled. It is built on the v3.2 hinge: Ø10 knuckle with a 45° teardrop foot, 5 mm bar and leaves, 9 mm leaf knuckle, 18 mm pitch, cone pins on the bar knuckles pointing into cone sockets in the leaf knuckle. Labels are debossed and mirrored on the bed with 60° pocket roofs: leaf = angle (45 / 55 / 65 / 75), bar = `0.15` and `V4`. Plate size is 77.6 × 33.5 × 10 mm, as one STL with 5 bodies.

| Leaf | Cone overhang (from vertical) | Pin base → tip | Depth | Gap up/down (radial) | Gap square to cone | Tip / knuckle ends / barrel |
|---|---|---|---|---|---|---|
| 45 | 45° | Ø7.0 → Ø3.00 | 2.0 | 0.212 | 0.150 | 0.15 |
| 55 | 55° | Ø7.0 → Ø4.20 | 2.0 | 0.212 | 0.174 | 0.15 |
| 65 | 65° | Ø7.0 → Ø5.13 | 2.0 | 0.212 | 0.192 | 0.15 |
| 75 | 75° | Ø4.0 → Ø2.93 | 2.0 | 0.212 | 0.205 | 0.15 |

## Why the gap on the cones is 0.212 mm up and down instead of 0.15 mm square to the face
On v3.2's 0.15 side, 0.15 mm square to a 45° cone left 0.15 × √2 = 0.212 mm of air straight up and down. That is just over one 0.2 mm layer, so the layer steps of the pin and the socket only just missed each other, which is why that side needed a push. On a steeper cone, a 0.15 mm gap square to the face leaves less than one layer up and down: 0.183 mm at 55°, 0.166 mm at 65°, 0.155 mm at 75°. Each pin layer would then land on the socket layer below it. The overlap per step works out to −0.024, −0.074 and −0.167 mm, so 55, 65 and 75 would weld. v4 keeps v3.2's 0.15-side layer gap (0.212 mm up and down) on every cone and 0.15 mm on every vertical mating face. That way the 45° leaf is exactly the v3.2 0.15 / 2.0 hinge (the control), and only the angle changes. The step margins are +0.012 / +0.017 / +0.026 / +0.045 mm.

## Why the 75° pin is thinner (Ø4.0) and still strong
- A 75° cone narrows only cot 75° = 0.27 mm in radius per mm of depth. A 45° cone narrows 1 mm. A Ø4.0 base still ends in a Ø2.93 tip at 2.0 mm, which matches the Ø3.0 tip of the 45° / 2.0 mm pin that already holds and swings. Ø4.0 is about the smallest base that keeps that tip.
- The pin lies flat (its axis is along X, on the bed plane), so its perimeters run along the pin and bending loads pull along the lines, not between layers. At Ø4 with 4 walls (0.42 mm lines) it is essentially solid. The 12.6 mm² root takes roughly 300 N in shear, far above what a test leaf sees.
- The knuckle stays Ø10, so the only thing that changes is the pin. Smaller knuckles can come after the result.
- 45 / 55 / 65 keep the v3.2 Ø7.0 base so that angle is the only variable. Steeper cones at the same base get fatter tips (Ø4.2 / Ø5.1), so they are stronger than the 45° pin, not weaker.

## Verification (verify.json, gap_survival.json, feature_locations.json)
- Bar–leaf overlap 0 mm³ on all 4. Min gap 0.150 mm. Free play: lift/drop/pull 0.212 mm, slide ±0.150 mm. Swing 0–150° with no contact.
- Face normals: the steepest real faces are 74.9° on the 75° pin undersides (bar, z 3.2–3.4) and the 75° socket ceiling (leaf, z 6.8–7.0). The cone line itself is 75.0°, right on the limit. The other leaves top out at 65.0 / 55.0 / 45.0°. Area past 75°: only mesh slivers under 1e-6 mm² where label pocket walls meet their roofs, which no slicer sees.
- Slicer view, every 0.2 mm layer: 0 mm² hangs more than 0.746 mm (75°) past the layer below on any body. The largest reach is 0.746 mm (75.0°) on the bar's 75° pins.
- Sliced G-code (arcs included): 0 extrusion lines in any gap on either printer.
  - Bead gap in the same layer: 0.134–0.144 mm.
  - Layer to layer: 55 / 65 / 75 clear by +0.000 to +0.036 mm.
  - 45° on the U1: the same µm edge-touch at z 3.05 as v3.2's 0.15 side, which broke free with a push.
- Orca: 0 supports. "Overhang wall" moves (slower, more fan) appear only on the 65° and 75° pin and socket walls. "Bridge" moves are only the closing layers over the bed labels, plus 1 short line on the U1 where the 45° socket starts.

## Slicing
- Bambu Lab P1P 0.4, 0.20mm Standard @BBL P1P, Bambu PLA Basic @BBL P1P (the same profiles as every earlier test), supports off: 36 m 35 s total (30 m 20 s model), 13.17 g.
- Snapmaker U1 (0.4 nozzle), 0.20 Standard, Generic PLA (270 mm bed, plain G-code): 27 m 31 s, 10.53 g.
- Elegoo PLA: the Elegoo starter presets in slicer-profiles/ inherit Generic PLA. These profiles are the closest match, and Elegoo PLA prints within their temperature ranges.

## Files
Pin_test_v4_plate.stl, Pin_test_v4_P1P_PLA_0.2mm.gcode.3mf, Pin_test_v4_U1_PLA_0.2mm.gcode, Pin_test_v4_overhang_heatmap.png, Pin_test_v4_build_plate.png, Pin_test_v4_instructions.pdf/.png, Pin_test_v4_STLs.zip. Source: build_v4.py, verify_v4.py, gap_survival_v4.py, render_v4.py, render_explainer_v4.py.
