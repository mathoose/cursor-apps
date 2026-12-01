# Spool Core screw fit test (v2, thread only)

Two lid rings x two threaded tops = four thread gaps from one plate.
PLA, 0.2 mm, supports off, labels on the bed. Four separate bodies.
v2 (30 Nov 2026): no cardboard ridges, no inner lips, nothing steeper than 75 deg anywhere.

| Part | Label (bed face) | Share of the gap |
| --- | --- | --- |
| Lid ring | L 0.10 | lid female grown 0.10 mm |
| Lid ring | L 0.20 | lid female grown 0.20 mm |
| Threaded top | T 0.10 | male shrunk 0.10 mm |
| Threaded top | T 0.15 | male shrunk 0.15 mm |

Gap between a lid and a top = L + T, square to every thread face (crest, both flanks, root):
0.20 (L0.10+T0.10), 0.25 (L0.10+T0.15), 0.30 (L0.20+T0.10), 0.35 (L0.20+T0.15).

## Thread (own design, nothing copied)
- 4.0 mm pitch, single start, right-hand, about 2.5 turns to the stop
- 1.5 mm deep, flat crest and flat root 1.134 mm each
- symmetric flanks 30 deg from flat -> printed upright the downward flank is a 60 deg overhang
  (15 deg inside the 75 deg max from overhang test v4 on P1P and U1)
- zero-gap thread: male major 83.40, minor 80.40
- male top end 45 deg chamfer, male start fades in over 120 deg, 45 deg lead-in at both lid ends

## Parts
- Threaded top: flat stop base Ø88.4 x 3 mm on the bed, threaded neck 12 mm, straight Ø70 bore (no lip). 15 mm tall.
- Lid ring: plain threaded sleeve Ø104 x 11 mm, no band or lip. Screws down until it sits on the top's base.
  Printed with its label end on the bed.
- Labels: DejaVu Sans Bold, 5.2 mm caps, mirrored on the bed face, counters open. Pocket walls 0.6 mm,
  then the pocket ceiling rises 35 deg from flat to the middle of each stroke (55 deg overhang), so no flat ceilings.

## Files
- `screw_fit_explainer.pdf` / `.png` - one-page instructions (ridge-test format)
- `Previews/build_plate.png` - top-down build plate
- `spoolcore_screw_fit_test_P1P_PLA_0.2mm.gcode.3mf` - Bambu P1P plate
- `spoolcore_screw_fit_test_U1_PLA_0.2mm.gcode` - Snapmaker U1 plain G-code (send this, not a 3mf)
- `spoolcore_screw_fit_test_STLs.zip` - the four parts + plate
- `build_screw.py`, `verify.py`, `render_screw.py`, `render_screw_explainer.py`
- `verify.json` - measured gaps, screw-path overlap, overhangs (every face), label checks
