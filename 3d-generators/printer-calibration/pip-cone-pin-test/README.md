# Print-in-Place Pin Test v3.2 (45° cone)

v3.2: side B clearance changed 0.30 → 0.15 mm at Mattheus' request (side A stays 0.20). Everything else as v3.1.

One print, nine separate bodies already assembled: a body bar with four full 3-knuckle hinge leaves on each long side. Every pin is a **45° cone** on the bar's knuckle pointing into a matching **45° cone socket** in the leaf's knuckle (the layout in youtu.be/wFejArLliwg). Built for the Bambu P1P and Snapmaker U1, PLA, 0.20 mm, supports off, labels on the bed.

Base: the v2 hinge comb layout (bar + leaves on both sides). v3 fixes the pin to a 45° cone and makes the two sides differ by **clearance**:

| | Side A (back, teal in renders) | Side B (front, purple) |
|---|---|---|
| Clearance (normal to every mating face) | **0.20 mm** | **0.15 mm** |
| Bar label | `0.20` | `0.15` |

Along each side the cone depth (how far the pin reaches into the leaf knuckle) steps **1.5 / 2.0 / 2.5 / 3.0 mm** (leaf labels). Leaves straight across share a depth.

## Design values
- Knuckle Ø10 with a 45° teardrop foot (no barrel surface hangs steeper than 45°), bar and leaf 5 mm thick (= knuckle radius, like the video).
- Cone: base Ø7.0, half-angle 45°, truncated tip Ø4.0 / 3.0 / 2.0 / 1.0 for depths 1.5 / 2.0 / 2.5 / 3.0.
- Leaf knuckle 9.0 mm long with a socket in each end; hinge pitch 18 mm; leaves 16 × 20 mm.
- Clearance c applied as a normal offset: cone flank (radial c·√2 = normal c), cone tip (axial c), knuckle end faces (axial c), leaf/bar edges vs barrels (radial c). 0.4 mm 45° chamfer on the bed edge of every knuckle gap (anti elephant-foot).
- Plate 77.6 × 67.0 × 10 mm.
- Labels: DejaVu Sans Bold, cap 5.6 mm, no outward offset, debossed into the bed face and mirrored: straight walls 0.4 mm, then the pocket ceiling rises at 60° to a ridge (30° overhang, closes in 0.12 mm steps per layer, no flat ceiling). Every digit keeps ≥0.8 mm strokes (erosion test); counters in 0 verified open on the mesh.

## Verification (verify.json, gcode_check.json)
- Bar–leaf overlap 0 mm³ for all 8 hinges; min gap = 0.20 (A) / 0.15 (B) mm.
- Sampled gaps: cone flank, cone tip and knuckle end faces all exactly 0.20 / 0.15 mm.
- Captured: free play before contact is 0.28 / 0.21 mm up or away from the bar and 0.20 / 0.15 mm along the bar; displacing any leaf 1 mm in any direction collides with the bar.
- Swing: each leaf rotated 0–150° about its axis never touches the bar (min gap stays 0.20 / 0.15).
- Overhangs (face normals): max 45.0° on every body, labels included (label pocket ceilings 30°, 37° on facets). Faces >75° are only numerical slivers (<1e-5 mm² total per body).
- Overhangs (slicer view, layer_check.json): every 0.2 mm layer, every body: 0 mm² hangs past the layer below by more than 0.746 mm (75°); steepest step 0.25 mm (51°) at the corner where a knuckle foot meets its bed V-groove; everything else ≤45°.
- Bed: every body sits at z = 0 with a flat bed face; 9 separate bodies; neighbouring leaves 2.0 mm apart.
- G-code: no extrusion crosses any knuckle gap or barrel-edge gap on either printer (P1P 0 / U1 0).

## How it slices (rev 3.1, after Mattheus' 75° check)
- v3 first cut: the label pocket ceilings were only ~0.3 mm tall, so Orca printed them as flat ceilings: P1P 16 Bridge + 4 Overhang wall blocks, U1 70 Bridge + 208 Overhang wall blocks, all over the labels (z 1.0–1.4). Hinges, cones and sockets had no flags.
- 3.1: label pockets 0.4 mm deep with a 60° roof. Orca now: **0 Overhang wall, 0 supports** on both printers. Remaining **Bridge** blocks (v3.2: P1P 63, U1 131) are only the closing layers over the bed labels (z 1.4–1.85): 98% (P1P) / 97% (U1) of those lines sit directly on the layer below, widest gap under any of them 0.15 / 0.15 mm (bridge_support.json). Internal Bridge (P1P 21, U1 13) = first solid skin over sparse infill under the top surfaces (z 4.2 and knuckle tops), not a model overhang.
- No extrusion crosses any hinge gap (gcode_check.json).
- Explainer section 3 shows six layers and two side cuts with every overhang in red and its angle.

## Do the gaps survive slicing? (gap_survival.json, v3.2)
Every extrusion of both G-codes (straight moves and arcs, with Orca's own line widths) was assigned to the bar or a leaf, and per hinge the plastic-to-plastic gap was measured.
- No extrusion line crosses or sits in any gap on either printer (0 lines outside a body).
- Same layer, smallest gap between bar and leaf beads: side A 0.185 (P1P) / 0.183 (U1) mm; side B 0.137 / 0.134 mm. Vertical faces keep their gap.
- Layer above vs layer below (the stair steps on the 45° cones): side A steps clear each other by 0.070 / 0.061 mm. **Side B steps meet edge to edge**: P1P +0.002 mm, U1 −0.003 mm (a few µm overlap at 4 short spots on each B hinge's cone flanks, z 3.05 and 7.45–8.25). On a 45° face a 0.15 mm clearance leaves 0.15×√2 = 0.212 mm across each layer, only 0.012 mm more than the 0.2 mm step itself.
- Modelled as rounded beads, the air left there is about 0.08 mm on side B (0.13 on side A). So side B is not bridged by any line, but on the cones it relies on bead rounding: expect it stiff and possibly needing a snap to break free. Smallest value that keeps the steps clearly apart: about 0.18 mm (≈0.05 mm step margin); 0.17 gives ≈0.04.

## Files
- `PIP_cone_pin_test_v3_P1P_PLA_0.2mm.gcode.3mf` — Bambu P1P, 0.20 Standard, supports off.
- `PIP_cone_pin_test_v3_U1_PLA_0.2mm.gcode` — Snapmaker U1, send the plain .gcode.
- `PIP_cone_pin_test_v3_explainer.pdf` / `.png` — ridge-format instructions.
- `PIP_cone_pin_test_v3_build_plate.png` — top-down build plate.
- `PIP_cone_pin_test_v3_STLs.zip` — plate + every body.
Do not auto-arrange or split to objects: the leaves are already inside the bar's knuckles.
