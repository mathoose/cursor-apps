GridShelf dovetail fit test — TOP-MATCHED variant
=================================================

LOCAL ONLY. Not uploaded to Drive. Hub not touched.

Chosen top clearance
--------------------
+0.050000 mm/side  (reported as +0.0500 mm/side)
Defined at the identical socket mouth (z = 5.0 mm) against the shared key top.

Decision: keep the keys 4.8 mm tall and define +0.05 mm/side against the
identical socket mouth. The clearance is then exact and the same for every
pair at the hole's top. The physical clearance at the key top (z = 4.8 mm)
is 0.05 minus the socket's flare over the last 0.2 mm — a few thousandths
of a millimetre, differing only by female draft. Making the keys 5.0 mm
tall was rejected so the printed key height stays as it is (the 0.2 mm
extra pocket is intentional, so the seated key sits slightly recessed).
Matching +0.05 only at z = 4.8 mm was rejected because the mouths would
then differ, which is what he asked to fix.

Key dimensions (after the 1 mm waist fillet, 25° plan flank)
------------------------------------------------------------
Shared key top (all nine keys): waist 7.029 mm, tip 11.287 mm, span 12.671 mm, thickness 4.8 mm.

  0.0° key  floor waist 7.029 / tip 11.287 / span 12.671  →  top waist 7.029 / tip 11.287 / span 12.671  (floor offset +0.3356 mm/side)
  0.5° key  floor waist 6.945 / tip 11.287 / span 12.588  →  top waist 7.029 / tip 11.287 / span 12.671  (floor offset +0.2938 mm/side)
  1.0° key  floor waist 6.861 / tip 11.287 / span 12.504  →  top waist 7.029 / tip 11.287 / span 12.671  (floor offset +0.2519 mm/side)
  1.5° key  floor waist 6.777 / tip 11.287 / span 12.420  →  top waist 7.029 / tip 11.287 / span 12.671  (floor offset +0.2100 mm/side)
  2.0° key  floor waist 6.694 / tip 11.287 / span 12.336  →  top waist 7.029 / tip 11.287 / span 12.671  (floor offset +0.1680 mm/side)
  2.5° key  floor waist 6.610 / tip 11.287 / span 12.252  →  top waist 7.029 / tip 11.287 / span 12.671  (floor offset +0.1261 mm/side)
  3.0° key  floor waist 6.526 / tip 11.287 / span 12.168  →  top waist 7.029 / tip 11.287 / span 12.671  (floor offset +0.0841 mm/side)
  3.5° key  floor waist 6.441 / tip 11.287 / span 12.084  →  top waist 7.029 / tip 11.287 / span 12.671  (floor offset +0.0421 mm/side)
  4.0° key  floor waist 6.357 / tip 11.287 / span 12.000  →  top waist 7.029 / tip 11.287 / span 12.671  (floor offset +0.0000 mm/side)

Socket dimensions (identical at the mouth, z = 5.0 mm)
-----------------------------------------------------
Shared mouth (all four sockets): waist 7.129 mm, tip 11.287 mm, span 12.771 mm, depth 5.0 mm.

  0.5° socket  floor waist 7.042 / tip 11.287 / span 12.684  →  key-top waist 7.126  →  mouth waist 7.129 / tip 11.287 / span 12.771  (floor offset +0.3420 mm/side)
  1.0° socket  floor waist 6.955 / tip 11.287 / span 12.597  →  key-top waist 7.122  →  mouth waist 7.129 / tip 11.287 / span 12.771  (floor offset +0.2984 mm/side)
  1.5° socket  floor waist 6.867 / tip 11.287 / span 12.509  →  key-top waist 7.119  →  mouth waist 7.129 / tip 11.287 / span 12.771  (floor offset +0.2547 mm/side)
  2.0° socket  floor waist 6.780 / tip 11.287 / span 12.422  →  key-top waist 7.115  →  mouth waist 7.129 / tip 11.287 / span 12.771  (floor offset +0.2110 mm/side)

Overhang check (limit 75° from vertical, no flat 90° ceilings)
-------------------------------------------------------------
Max mesh overhang: 60.84°
Area past 75°: 0.00000 mm²
Flat ceilings (≥89°, not on the bed): 0.00000 mm²
Layer check worst area beyond a 0.746 mm (75°) reach: 0.00000 mm²
Pass: True

Top-matched dovetail pairing matrix — clearance per side (mm).
Clearance at the identical socket mouth (z = 5.0 mm) vs the shared key top = +0.0500 mm/side. Keys stay 4.8 mm tall.
Each cell is floor 0.0 / mid 2.4 / key top 4.8 / mouth 5.0 mm. The previously printed 4-in-2 pair is marked *. Negative = press.

| male \ female | 0.5° | 1.0° | 1.5° | 2.0° |
| --- | --- | --- | --- | --- |
| **0.0°** | +0.0064 / +0.0273 / +0.0483 / +0.0500 | -0.0373 / +0.0046 / +0.0465 / +0.0500 | -0.0809 / -0.0181 / +0.0448 / +0.0500 | -0.1246 / -0.0408 / +0.0430 / +0.0500 |
| **0.5°** | +0.0483 / +0.0483 / +0.0483 / +0.0500 | +0.0046 / +0.0256 / +0.0465 / +0.0500 | -0.0390 / +0.0029 / +0.0448 / +0.0500 | -0.0827 / -0.0198 / +0.0430 / +0.0500 |
| **1.0°** | +0.0901 / +0.0692 / +0.0483 / +0.0500 | +0.0465 / +0.0465 / +0.0465 / +0.0500 | +0.0029 / +0.0238 / +0.0448 / +0.0500 | -0.0408 / +0.0011 / +0.0430 / +0.0500 |
| **1.5°** | +0.1321 / +0.0902 / +0.0483 / +0.0500 | +0.0884 / +0.0675 / +0.0465 / +0.0500 | +0.0448 / +0.0448 / +0.0448 / +0.0500 | +0.0011 / +0.0221 / +0.0430 / +0.0500 |
| **2.0°** | +0.1740 / +0.1111 / +0.0483 / +0.0500 | +0.1303 / +0.0884 / +0.0465 / +0.0500 | +0.0867 / +0.0657 / +0.0448 / +0.0500 | +0.0430 / +0.0430 / +0.0430 / +0.0500 |
| **2.5°** | +0.2159 / +0.1321 / +0.0483 / +0.0500 | +0.1723 / +0.1094 / +0.0465 / +0.0500 | +0.1286 / +0.0867 / +0.0448 / +0.0500 | +0.0850 / +0.0640 / +0.0430 / +0.0500 |
| **3.0°** | +0.2579 / +0.1531 / +0.0483 / +0.0500 | +0.2143 / +0.1304 / +0.0465 / +0.0500 | +0.1706 / +0.1077 / +0.0448 / +0.0500 | +0.1270 / +0.0850 / +0.0430 / +0.0500 |
| **3.5°** | +0.2999 / +0.1741 / +0.0483 / +0.0500 | +0.2563 / +0.1514 / +0.0465 / +0.0500 | +0.2127 / +0.1287 / +0.0448 / +0.0500 | +0.1690 / +0.1060 / +0.0430 / +0.0500 |
| **4.0°** | +0.3420 / +0.1951 / +0.0483 / +0.0500 | +0.2984 / +0.1724 / +0.0465 / +0.0500 | +0.2547 / +0.1497 / +0.0448 / +0.0500 | +0.2110 / +0.1270 / +0.0430 / +0.0500* |

Plate fit
---------
Packed 10 bodies, 129.3×92.8×6.4 mm, origin-side margin 6.0 mm.
  P1P 256×256 mm: fits=True, with 6 mm margin=True, clearance right 120.7 mm / top 157.2 mm.
  U1 270×270 mm: fits=True, with 6 mm margin=True, clearance right 134.7 mm / top 171.2 mm.

Slice
-----
P1P: {'path': '/workspace/shelf-test/top-matched/PrintReady/slice_p1p/plate_1.gcode', 'bytes': 1648884, 'support_feature_blocks': 0, 'overhang_wall_blocks': 0, 'bridge_blocks': 26, 'used_for_support': False, 'time': '31m 14s', 'grams': 11.1, 'layers': 32, 'xy_min_mm': [81.805, 61.543], 'xy_max_mm': [174.128, 190.461]}
U1:  {'path': '/workspace/shelf-test/top-matched/PrintReady/GridShelf_dovetail_top_matched_U1_PLA_0.2mm.gcode', 'bytes': 1801145, 'support_feature_blocks': 0, 'overhang_wall_blocks': 87, 'bridge_blocks': 35, 'used_for_support': False, 'time': '26m 17s', 'grams': 11.23, 'layers': 32, 'xy_min_mm': [89.305, 71.541], 'xy_max_mm': [181.686, 200.461]}

