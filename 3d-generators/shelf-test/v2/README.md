# v2 tapered bowtie test coupon

Printable test pieces for a 20 mm-pitch interlocking shelf. The bowtie keys and pockets taper through their thickness: the top face is larger, the bottom face is smaller. Each key drops in narrow-end-down and seats on the pocket floor, like a tapered table key.

v1 (constant-thickness keys, four XY clearances) is unchanged in the parent folder `/workspace/shelf-test/`.

## What is new

- Keys and pockets have a through-thickness draft (Z taper), not just a plan-view dovetail.
- The three pockets on side A and side B use different inward drafts: **2°, 4°, and 6° per wall**, left to right when the part sits upright (wide end up). Matching keys are labeled the same way.
- Every label is engraved on the **bottom / bed face only**, 4.5 mm tall and 0.5 mm deep, mirrored so it reads correctly when you look at the underside. There is no text on the top. A 0.8 mm chamfer on the top outer edge of each side is a finger-feel “this is the top” cue.

## Why 2°, 4°, and 6°

All three are easy FDM overhangs when the keys are printed narrow-end-down (the walls lean out by only 2–6° from vertical).

- **2°** is a gentle, easy-to-remove draft.
- **4°** is a middle value in the common 3–5° furniture-wedge range.
- **6°** is more self-locking, with about 0.50 mm of flare per side over the 4.8 mm key.

Clearance is a uniform **0.15 mm per side at every height**, so the three angles are the only variable. A matching draft with uniform clearance seats on the pocket floor rather than locking mid-travel. If a key rattles after this coupon, tighten the bottom clearance in a later revision (for example 0.10 mm at the bottom and 0.15 mm at the top).

## Files

| File | Size (mm) | Notes |
| --- | --- | --- |
| `bowtie_key_2deg.stl` | top 11.93 × 12.34 × 4.8 | Gentle draft. Bottom (narrow) is 11.60 × 12.00 |
| `bowtie_key_4deg.stl` | top 12.26 × 12.67 × 4.8 | Mid draft. Bottom 11.60 × 12.00 |
| `bowtie_key_6deg.stl` | top 12.60 × 13.01 × 4.8 | Stronger draft. Bottom 11.60 × 12.00 |
| `side_A_lower_lip.stl` | 64 × 26 × 8 | Half-pockets at 12 / 32 / 52 mm (2° / 4° / 6°), 2 mm bottom lip |
| `side_B_upper_rebate.stl` | 64 × 22 × 8 | Matching half-pockets and a 0.20 mm rebate for the lip |
| `plate.stl` / `plate.3mf` | 136 × 47 × 8 plate | All five parts, already laid out on the bed |
| `preview.png` | — | Assembly, taper cross-section, and bottom-view labels |
| `generate.py` | — | Rebuilds everything |
| `fit-report.json` | — | Watertight checks and measured clearances |

The whole plate is about 22 cm³, roughly 27 g of PLA.

## Dimensions (shared)

- Plan-view flank: 25°
- Bottom (narrow) waist: 6.0 mm, wings: 6.0 mm, length: 12.0 mm, tip: 11.60 mm
- Key thickness: 4.8 mm; pocket depth: 5.0 mm; shelf: 8.0 mm (0.2 mm Z play above the key)
- 0.5 mm × 45° chamfer on the bed face of each key and on each pocket mouth
- 1.0 mm waist fillet
- Pitch 20 mm, end margin 12 mm, side length 64 mm
- Labels: 4.5 mm tall, 0.5 mm deep, bottom face only

Flare per side:

- 2°: 0.168 mm over the 4.8 mm key, 0.175 mm over the 5.0 mm pocket
- 4°: 0.336 mm over the key, 0.350 mm over the pocket
- 6°: 0.505 mm over the key, 0.526 mm over the pocket

## Fit (computed)

Each key sits in its matching pocket with no intersection. XY clearance at both the bottom (just above the chamfer) and the top of the key is 0.150 mm per side (about 0.1498 to 0.1502 mm). The two sides do not interpenetrate; designed lip/rebate clearance is 0.20 mm.

Source meshes are watertight volumes (Euler number 2). Binary STL is a triangle soup, so reload with vertex welding (`process=True` in trimesh) or prefer `plate.3mf`.

## Print settings

- Material: Elegoo PLA, or the PLA you will use for production
- 0.4 mm nozzle, 0.20 mm layers, 3 walls, 5 top and bottom layers, 15% infill
- No supports
- **Keys:** narrow end and label on the bed (small face down). Walls flare outward 2°, 4°, or 6° — no supports. The 0.5 mm chamfer is on the bed face and is the insertion lead-in.
- **Sides:** labels on the bed, pockets facing up (wide opening on top). Pocket walls flare 2–6° into the cavity; still no supports.
- Leave the slicer’s elephant-foot compensation at its default. The models already have the bed-face and pocket-mouth chamfers.
- A brim is optional and usually unnecessary.

When the parts are upright, pockets are 2°, 4°, 6° left to right. Flipping a piece to read the underside labels reverses left and right.

Assemble A against B so the lip tucks under the rebate, then drop each key in from the top, narrow end first, into the pocket with the same angle. Start with whichever angle seats most cleanly; that is the draft to lock into the parametric shelf.
