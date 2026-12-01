# Modular storage leg press-fit test (GridShelf v6.3)

Latest press-fit test for the modular storage (GridShelf) legs.

- Source: `/workspace/gridshelf` — `STL/plate_fit_test.stl` and `PrintReady/1_fit_test_v63_5pegs_5holes_P1P_PLA_0.2mm.gcode.3mf`, exported by `v63_export.py` from the universal peg standard in `gridshelf_pegs.json`.
- Coupon holes: 13.85, 13.90, 13.95, 14.00, 14.05 mm (through 12.70 mm, 0.50 mm lead-in).
- Pegs (across crush ribs): 14.15, 14.10, 14.05, 14.00, 13.95 mm. Body always 13.40 mm. Peg length 6.00 mm.
- Default / v5 test winner: 14.05 peg in a 13.95 hole (ribs interfere 0.10 mm across, 0.05 mm per side).
- Labels are debossed 0.5 mm into the top as-printed face (not the bed), reading left to right from above. Coupon prints flat; pegs lie on their long flat face. Supports off.
- Print: P1P, 0.4 nozzle, 0.20 mm Standard, 2 walls, 15% infill, PLA. Existing 3MF was sliced with the Bambu PLA Basic @BBL P1P profile (~42.07 g, 1 h 21 min model / 1 h 27 min total). Elegoo PLA is the usual filament.
- Companion `GridShelf_v63_peg_gauge_P1P_PLA_0.2mm.gcode.3mf` is a smaller gauge of the default 13.95 hole + 14.05 peg only.
- Later GridShelf versions (v6.4–v6.6) did not replace this press-fit plate; they added joint/seam tests.
