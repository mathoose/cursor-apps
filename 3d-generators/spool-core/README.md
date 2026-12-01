# Spool Core Container v3.6 — full set on one plate

Built 2026-11-30 from your screw lid test result: every pair screwed together, the
0.15 x 0.2 pair had more wiggle, and the **0.1 x 0.1 pair was snug**. That pair is now
the default on both ends of the screw. Ridges use the **0.50 mm** bite from the ridge fit test.

## What to print
- `spoolcore_v3.6_plate.stl` — ONE STL, 4 separate bodies already in print orientation:
  lid, top screw, bottom, connector. Footprint 185.7 x 185.9 mm, 26.0 mm tall.
  Fits the P1P (256 x 256) and the U1 (270 x 270) with room to spare.
- `spoolcore_v3.6_plate_P1P_PLA_0.2mm.gcode.3mf` — sliced for the P1P (Bambu PLA Basic profile,
  0.20 Standard, supports off). About 3 h 04 min, about 102 g.
- `spoolcore_v3.6_plate_U1_PLA_0.2mm.gcode` — sliced for the Snapmaker U1 (Generic PLA,
  0.20 Standard, supports off). About 3 h 25 min, about 95 g. Send the plain .gcode to the U1.
- `spoolcore_v3.6_parts_STLs.zip` — each part alone (centred at 128,128) plus the source scripts.
- Settings: PLA, 0.4 nozzle, 0.2 mm layers, **supports OFF**. Brim optional.

## How each part sits on the bed (and its steepest overhang)
Angles are measured from vertical, the same way your v4 overhang test measures them
(0 = wall, 90 = flat ceiling). Your clean limit on both printers is 75.

| Part | On the bed | Steepest overhang | Where |
| --- | --- | --- | --- |
| Lid | flat top down, threaded mouth up | **60** | female thread groove flanks |
| Top screw | ridged plug mouth down, thread up | **70** | underside of the stop ring (cone) |
| Bottom | floor down, ridged plug up | **55** | sloped roofs of the bed-face letters |
| Connector | lower ridged plug down, upper plug up | **70** | underside of the divider ring (cone) |

Other features: male thread flanks 60, letter-pocket roofs 55, teardrop grip divots 49,
lid bed chamfer 40, rim chamfer 44, ridge lead-ins and plug mouths 41.

Checked on every face of every part: 0 faces over 75, no flat bridges, and no
floating islands (every 0.2 mm layer sits on the layer below). All four STLs and the
plate are watertight and manifold (0 non-manifold edges).

## Screw (tested design from the screw fit test v2)
- 4.0 mm pitch, single start, right-hand, 1.5 mm deep, 30 deg flanks (60 overhang upright)
- Nominal male major 83.40 / minor 80.40
- **Lid female grown 0.10 mm, top male shrunk 0.10 mm, on every thread face (0.20 mm total gap)**
- 12 mm threaded neck, thread fades in over 120 deg, 45 deg chamfer on the male top end,
  45 deg lead-in at the lid mouth
- Checked in the assembled position: the lid seats on the stop ring with zero overlap
  and about 0.5 mm of axial play from the thread gap

## What changed from v3.5
1. **Thread:** the MakerWorld 5 mm / 45 deg / 0.20 mm recipe is replaced by the thread you
   tested, at 0.1 x 0.1.
2. **Top screw:** the flat 1.4 mm flange is replaced by the 70 deg cone stop ring from the
   joiner plan (OD 88.4). The old flange underside was a ~2.4 mm flat ledge when printed
   mouth-down. The thread now starts right on the ring, like the test's stop base.
3. **Connector:** same change. It is the joiner-plan part (70 deg cone divider ring, OD 88.4)
   instead of the flat flange.
4. **Lid:** same v3.5 lid (flat top, 8 teardrop divots, 50 deg bed chamfer, LID label), cut
   with the new female thread. 12.6 mm deep inside so it clears the 12 mm male neck. The
   divot top is now pointed (it was about 77 deg at the wall in v3.5), and the outer rim
   fillet is 0.8 mm (was 1.6) so the rim has a flat seat on the ring.
5. **Labels:** bed-face letters (BASE 82, TOP 82, JOIN 82, LID) use the screw test's sloped
   pocket roofs (55) instead of flat 0.5 mm ceilings.
6. **Bottom:** v3.5 geometry, 0.50 mm bite (same as the v3.6 bottom you already have).

Unchanged: 82 ID / 89 OD core, 116 ridges, 1.1 mm ridge width, 0.20 mm buffer,
20% lead-in taper, 12 mm plugs, 2.4 mm walls.

## Previews
- `build_plate_top.png`, `build_plate_iso.png` — the plate with each part labeled
- `overhang_heatmap.png` — each part coloured by overhang angle, with a wall cross-section
  and callouts of the steepest angles

## Source
`build_v36.py` (geometry, imports v3.5 `build.py`, the screw test `build_screw.py` and the
joiner plan), `report.py` / `islands.py` (overhang and island checks), `render.py`.
