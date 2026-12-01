# Finer bowtie taper test (v3)

Follow-up to the printed `/workspace/shelf-test/v2` coupon (2° / 4° / 6°).
Same geometry and the same through-thickness Z-draft definition: per wall,
from vertical, top larger, bottom narrower. Keys print narrow-end-down.
The plan-view bowtie flank is a separate constant 25°. Clearance is a
uniform 0.15 mm per side at every height. Chamfers, fillet, thickness,
and pocket sizes are unchanged.

Males are 2.5°, 3.0°, and 3.5°. Females are 0.5°, 1.0°, and 1.5°.
These ranges were swapped so the male is the steeper draft, matching the
direction of the printed press fits (4° male in 2° female, 6° male in 4° female).

## What to print

Five separate bodies, labels on the bed, supports off, Bambu P1P, 0.20 mm Standard, generic PLA.

- `side_A_lower_lip.stl` and `side_B_upper_rebate.stl` — female pockets 0.5°, 1°, 1.5° left-to-right when upright (wide opening up).
- `bowtie_key_2p5deg.stl`, `bowtie_key_3deg.stl`, `bowtie_key_3p5deg.stl` — male keys, narrow end and label on the bed.
- Or the already-arranged plate: `GridShelf_taper_test_v3_P1P_PLA_0.2mm.gcode.3mf`.

Flip a piece to read its label. Flipping reverses left and right, so 1.5° is on the left of the underside.

Bed-face labels are Barlow Condensed Black (no extra offset, so 2 / 3 / 5 stay open). Side text is 6.5 mm cap, 1.22 mm stem, 1 mm margin. Key text is 4.1 mm cap, 0.77 mm stem, rotated along the long axis of the chamfered bowtie so a 1 mm outline margin is kept; a 1.0 mm stem will not fit that face without clipping the waist.

Try every pair. The pair closest to the printed 4-in-2 press (−0.018 mm/side) is 3.5° male in the 1.5° female hole.

## Recorded v2 results

- 4° male in a 2° female hole: best fit, a press fit, could be just slightly tighter.
- 6° male in a 4° female hole: decent, still a little loose, also a press fit.

Both are the same mechanism: same narrow bottom, steeper male flares more than the shallower female and wedges at the top. Predicted interference at the 4.8 mm key top is 0.018 mm/side (4 in 2) and 0.019 mm/side (6 in 4).

## Predicted fits on this plate

A 2° mismatch (2.5° in 0.5°, 3° in 1°, 3.5° in 1.5°) is within 0.0004 mm/side of the 4-in-2 result — essentially the same press, not meaningfully tighter. The next tighter band is a 2.5–3° mismatch (3° in 0.5° and 3.5° in 1°) at −0.060 mm/side. 3.5° in 0.5° is the tightest at −0.102 mm/side. 2.5° in 1.5° is the loosest, a 0.066 mm/side top gap.

This angle is not the GridShelf Y-leg’s 22.62° plan-view bowtie. The Y-leg stays on the previous two short floored pockets until you give the exact test-model settings.
