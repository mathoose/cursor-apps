# Spool Core Container v3.7: no lip on the connector or top screw

Built 2026-11-30 after Mattheus's note: "The connector and top screw shouldn't need that extra
lip on the base plate, it will take up space in the container."
v3.6 is unchanged in its own folder.

## What to print
- `spoolcore_v3.7_plate.stl`: one STL with 4 separate bodies, already in print orientation
  (lid, top screw, bottom, connector). Footprint 183.5 x 185.9 mm, 25.7 mm tall. Fits the
  P1P (256 x 256) and the U1 (270 x 270).
- `spoolcore_v3.7_plate_P1P_PLA_0.2mm.gcode.3mf`: P1P, Bambu PLA Basic profile, 0.20 Standard,
  supports off. About 2 h 59 min and 98 g.
- `spoolcore_v3.7_plate_U1_PLA_0.2mm.gcode`: Snapmaker U1, Generic PLA, 0.20 Standard, supports
  off. About 3 h 17 min and 91 g. Send the plain .gcode to the U1.
- `spoolcore_v3.7_parts_STLs.zip`: each part on its own, plus the source scripts.
- Print settings: PLA, 0.4 nozzle, 0.2 mm layers, **supports OFF**.

## How the parts stop and seat now
- **Connector:** a plain double-ended ridged sleeve, 24 mm long, with no divider. Push one core
  over each end until the two cardboard ends touch in the middle. The cores stop against each
  other. Nothing sits between them, and the sleeve is never wider than Ø83.0 (ridge tips),
  so it stays inside the cardboard.
- **Top screw:** the 88.4 mm ring is gone. A small Ø84.0 stop collar sits between the ridged
  plug and the thread. Its 45° underside catches the inner edge of the core rim, so the top
  can't go in too far. The collar sits on the 3.5 mm cardboard wall (Ø82 to Ø89), never
  reaches the outside of the core, and stands 1.5 mm above the core end. The lid covers it.
- **Lid:** it seats on the **cardboard core end** itself. The lid is Ø88.8 and the core is Ø89,
  so the lid lines up with the outside of the core. A Ø85.0 x 1.8 mm counterbore in the lid mouth
  fits over the collar with 0.3 mm to spare. Checked fully seated: the lid touches the
  cardboard before any thread binds, and it clears the collar and the male top end.
- **Bottom:** unchanged. The floor flange is the base of the container.

## Steepest overhang per part, as printed
Angles are from vertical, the same as the v4 overhang test (0 = wall, 90 = flat ceiling). Your clean limit is 75.

| Part | On the bed | Steepest | Where |
| --- | --- | --- | --- |
| Lid | flat top down, threaded mouth up | 60 | female thread groove flanks |
| Top screw | ridged plug mouth down, collar and thread up | 60 | male thread flanks |
| Bottom | floor down, ridged plug up | 55 | sloped roofs of the bed-face letters |
| Connector | either end down | 55 | sloped roofs of the bed-face letters |

Other angles: top collar underside 45, grip divots 49, ridge lead-ins and plug mouths 41,
lid bed chamfer 40, bottom rim chamfer 44.

Checks:
- 0 faces over 75. The only exceptions are numerical slivers totaling under 0.004 mm².
- No bridges.
- No floating islands. Every 0.2 mm layer sits on the layer below.
- All STLs are watertight and manifold.
- The slicer generated no support.

## Unchanged from v3.6
- Screw: the tested thread, 4 mm pitch, 1.5 mm deep, 30° flanks, 12 mm neck. Lid female
  +0.10 mm and top male -0.10 mm (the 0.1 x 0.1 pair).
- Ridges: 0.50 mm bite, 116 ridges, 20% lead-in.
- Lid: the same divots and LID label.

## What changed from v3.6
- The connector loses the 88.4 mm divider ring. It is 2 mm shorter, and the cores now butt together.
- The top screw loses the ring and gains the Ø84.0 collar. The part is 0.34 mm shorter and
  never wider than Ø84.0.
- The lid gains a 1.8 mm counterbore and is 1.5 mm taller (16.7 mm). It now seats on the
  cardboard instead of on a ring. The outer rim rounding is 0.4 mm so the rim sits flat on
  the cardboard.
