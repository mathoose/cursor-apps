# Spool Core Container v3.8 = v3.6 with the inner floor ring removed

Built 2026-11-30 after Mattheus's note at 4:42 PM ET: "Go back to original. Then just remove the highlighted part here."
v3.7 is set aside. This version starts from v3.6 exactly. v3.6 and v3.7 are unchanged in their own folders.

## The only change from v3.6
On the **top screw** and the **connector**, I removed the flat inner bed-level ring, the 2 mm-tall
label land that ran inward from the plug wall (about r 31 to 38.8 mm). The bore is now fully open,
and the 2.4 mm plug wall goes straight down to the bed. The TOP 82 and JOIN 82 labels were on that
ring, so those two parts no longer have labels.

Unchanged: the 88.4 mm 70° stop ring, the lid, the bottom, the 0.1 x 0.1 thread
(lid +0.10 / top −0.10, 4 mm pitch, 30° flanks) and the 0.50 mm ridges.

## What to print
- `spoolcore_v3.8_plate.stl`: one STL with 4 separate bodies, already in print orientation.
  Footprint 185.7 x 185.9 mm, 26.0 mm tall. Fits the P1P (256 x 256) and the U1 (270 x 270).
- `spoolcore_v3.8_plate_P1P_PLA_0.2mm.gcode.3mf`: P1P, Bambu PLA Basic profile, 0.20 Standard,
  supports off, auto brim. About 2 h 49 min and 94 g.
- `spoolcore_v3.8_plate_U1_PLA_0.2mm.gcode`: U1, Generic PLA, 0.20 Standard, supports off,
  auto brim. About 3 h 10 min and 87 g. Send the plain .gcode to the U1.
- `spoolcore_v3.8_parts_STLs.zip`: each part on its own, plus the source scripts.

## First layer
The top screw and connector now touch the bed with the plug mouth ring: about Ø76.8 to Ø81.6,
roughly 536 mm². The ridge lead-ins taper in, so they don't touch the bed. That is plenty for
PLA. The sliced files use the slicer's auto brim (5 mm) as extra hold. You can turn it off if
your plate grips well.

## Steepest overhang per part, as printed
Angles are from vertical, the same way the v4 overhang test measures them. Your clean limit is 75°.

| Part | On the bed | Steepest | Where |
| --- | --- | --- | --- |
| Lid | flat top down, threaded mouth up | 60° | female thread groove flanks |
| Top screw | ridged plug mouth down, thread up | 70° | stop ring underside (cone) |
| Bottom | floor down, ridged plug up | 55° | sloped roofs of the bed-face letters |
| Connector | lower plug mouth down | 70° | divider ring underside (cone) |

Other angles: male thread flanks 60°, grip divots 49°, rim chamfer 44°,
ridge lead-ins and plug mouths 41°, lid bed chamfer 40°.

No faces over 75° except numerical slivers totaling under 0.004 mm². No bridges. No floating
islands (I checked every 0.2 mm layer). All STLs are watertight and manifold. The slicer
generated no support.
