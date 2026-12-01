# Dovetail Fit Test

Current coupon: **v5 dovetail test** — two adjacent blocks that join at an edge, the way a shelf joint would.

- **dovetail-test-male.stl** — block A, with an integral tapered dovetail tail on its mating edge
- **dovetail-test-female.stl** — block B, with a matching tapered socket on its mating edge
- **dovetail-test-plate.3mf** — both blocks, bed-ready, Standard 0.20 mm
- **dovetail-test-preview.png** — assembled and exploded views, taper section, plan, underside labels
- **dovetail-test.zip** — everything in one archive

## What it checks

- 0.15 mm per-side XY clearance on a 25° dovetail
- 4° through-height taper (wide top, narrow bottom) so the male drops in from above
- Orientation: the male’s wide top will not enter the female’s narrow bottom
- A practical adjacent-piece joint, not a loose pin in a hole

Print labels on the bed, no supports, Standard 0.20 mm. See the coupon README in this folder for dimensions and the fit report.

Matching draft with uniform clearance on a through-height socket means the male can slide through once started; it does not self-wedge vertically. The 25° flanks still lock the joint against being pulled apart in the plane of the table.

## Older version

The earlier v4 “single pin in a hole” coupon is kept in **old - v4 single pin**. It was not a practical adjacent-piece joint and is not the suggested test anymore.
