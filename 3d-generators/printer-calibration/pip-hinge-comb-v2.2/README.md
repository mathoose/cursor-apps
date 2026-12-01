# Print-in-Place Hinge Comb  ·  v2.2 (latest)

This is the same comb as v2 / v2.1, with a quieter bar typography: the end-cap `45` / `70` marks are gone (angles already live on each leaf) and the remaining bar captions are about 23% smaller than v2.1. Hinge geometry, clearances, angles, depths, and the leaf angle labels are unchanged. Each leaf is a **full 3-knuckle print-in-place hinge** that should swing at least 90° off the bed, in the same comb layout as the Windrose / Bambu forum “Print in Place Tolerance Test,” but the variables are angle and engagement depth rather than clearance.

Latest file to slice: `pip-hinge-comb-plate.3mf`.

## Layout

- One central body bar, 6 paddle leaves on each long side (**12 hinges**).
- Each hinge is three barrels on a horizontal axis: body knuckle, leaf knuckle, body knuckle. The leaf knuckle has a male cone on each end that engages a female socket in the adjacent body knuckle, so the leaf is captured and can swing on its own.
- **Along a side**, neighbors are 45°, 50°, 55°, 60°, 65°, 70°.
- **Directly across** the bar, the two leaves share the same angle and differ only in how far the cone goes into the body knuckle: **shallow 1.5 mm** on one side, **deep 3.0 mm** on the other.
- **Clearance is 0.15 mm everywhere** that parts must stay separate: around the cones (true normal air gap), in the 0.15 mm axial gap between knuckle faces, and in the 0.15 mm gap between each leaf and the bar.

## Overhang-angle convention

The engraved angles are **overhang from vertical**, the usual 3D-printing convention and the same one BOSL2 uses for print-in-place cones. 0° is a vertical wall; 90° is a horizontal ceiling. The downward-facing side of the cone is what the printer has to hang, and that is the angle on the leaf. This is **not** the angle from the bed / horizontal.

A 45° cone is the common starting point. A 70° cone is pointier and a steeper overhang. The P1P already clears overhang tests to 70°, so the top of this range is a fair test.

## Why depth and why these two depths

For a cone, engagement depth into the adjacent knuckle is

    L = Δr × tan(α)

where α is the overhang from vertical and Δr is how much the radius shrinks from the cone base to the tip. A larger angle gives more depth for the same diameter — or the same depth in a smaller hinge, which is why a steeper cone is what lets you shrink later designs.

| | Shallow side | Deep side |
| --- | --- | --- |
| Engagement into the body knuckle | **1.5 mm** | **3.0 mm** |
| What it is testing | Short capture: does a stubby cone still swing cleanly? | Longer capture: less wobble, but more overhang surface to print |

Both sides use the **same cone base diameter (7.0 mm)** and the **same knuckle outside diameter (10.5 mm)** so size does not confound the comparison. Those diameters are set by the hardest fit: a 3.0 mm deep cone at 45°, which still ends in a 0.50 mm tip (Δr = 3.0 mm at 45°). At 70°, the same 3.0 mm depth only needs Δr = 1.09 mm — the extra diameter is unused, which is the “you could make this hinge smaller” lesson.

## Dimensions

| Quantity | Value |
| --- | --- |
| Clearance (radial / axial / leaf-to-bar) | 0.15 mm |
| Cone base diameter | 7.00 mm |
| Knuckle outside diameter | 10.50 mm |
| Wall around the socket | 1.60 mm |
| Leaf (middle) knuckle length | 5.00 mm |
| Body-knuckle back wall | 1.60 mm |
| Deep hinge length along the axis | 14.50 mm |
| Shallow hinge length along the axis | 11.50 mm |
| Leaf paddle | 14.50 × 16.00 × 3.60 mm |
| Bar thickness | 4.00 mm |
| Pitch along the bar | 17.80 mm |
| Bar length (plate X) | 124.80 mm |
| Plate width (Y, leaf tip to leaf tip) | 69.80 mm |

The plate is about 125 × 60 mm, under the 150 mm target, and fits the P1P and the U1 with room to spare. Plate size is unchanged from v2.

## Labels (v2.2 typography)

All labels are **DejaVu Sans Bold**, engraved 0.40 mm deep on the bed face and **mirrored** so they read correctly on the underside. Strokes are about 0.13 × font size (well above 0.6 mm at these sizes). Every glyph stays at least 1 mm from edges and from the barrels. Leaf angle labels are unchanged from v2.1 (no degree symbol, 9.75 mm type). The bar-end `45` / `70` marks from v2.1 are removed. The remaining bar captions (`0.15`, `SHAL 1.5`, `DEEP 3`) stay staggered along the bar but are scaled down about 23% so glyph height is ~5.0 mm instead of ~6.5 mm. Paddle and bar dimensions are the same as v2.

| Label | v2.1 (bold) | v2.2 (bold) | Glyph height v2.1 → v2.2 |
| --- | --- | --- | --- |
| Leaf angles | `70` at 9.75 mm | unchanged, 9.75 mm | 7.38 → 7.38 mm |
| Clearance on the bar | `0.15` at 8.58 mm | `0.15` at 6.61 mm | 6.49 → 5.00 mm |
| Deep / shallow on the bar | `DEEP 3` / `SHAL 1.5` at 8.56 mm | same strings at 6.61 mm | 6.47 → 5.00 mm |
| Bar-end 45 / 70 | `45` / `70` at 5.48 mm | **removed** | — |


## Angle / depth table

| Leaf | Side | Angle (from vertical) | Depth | Tip radius at 7 mm base |
| --- | --- | --- | --- | --- |
| S45 | shallow | 45° | 1.5 mm | 2.00 mm |
| S50 | shallow | 50° | 1.5 mm | 2.24 mm |
| S55 | shallow | 55° | 1.5 mm | 2.45 mm |
| S60 | shallow | 60° | 1.5 mm | 2.63 mm |
| S65 | shallow | 65° | 1.5 mm | 2.80 mm |
| S70 | shallow | 70° | 1.5 mm | 2.95 mm |
| D45 | deep | 45° | 3 mm | 0.50 mm |
| D50 | deep | 50° | 3 mm | 0.98 mm |
| D55 | deep | 55° | 3 mm | 1.40 mm |
| D60 | deep | 60° | 3 mm | 1.77 mm |
| D65 | deep | 65° | 3 mm | 2.10 mm |
| D70 | deep | 70° | 3 mm | 2.41 mm |

## How to print

1. Open `pip_hinge_comb_v2.2_P1P_PLA_0.2mm.gcode.3mf` in Bambu Studio or Snapmaker Orca.
2. Use **Standard 0.20 mm**. If the slicer opens only the shapes, pick that preset yourself (3 walls, 15% infill, no supports).
3. **Do not auto-arrange.** The body and the 12 leaves are already in their assembled positions. Spreading them apart will ruin the hinges.
4. Print with the engraved labels on the bed. They are mirrored so they read correctly on the underside: the angle (without a degree symbol) is on each leaf; `SHAL 1.5`, `0.15`, and `DEEP 3` are staggered along the bar.
5. Turn supports off. Enable about **0.20 mm elephant-foot compensation**. The knuckle faces also have a small bottom chamfer so the first layer is less likely to weld the 0.15 mm axial gaps.
6. Use the same Elegoo PLA and the same 0.20 mm profile you will use for real PIP parts.

## How to test

After the plate cools, work one leaf at a time and write the result on `results-tally.csv`:

1. **Break-free.** A gentle lift or twist should free the joint. Note fused / hard / medium / easy. Do not pry with tools on the first try.
2. **Swing.** Lift the paddle at least 90° off the bed, then back. Feel for crunching (droop or strings) versus a smooth action.
3. **Wobble.** Hold the bar and wiggle the leaf around and along the axis. Score none / slight / lots.
4. **Compare.** At each angle, is 3.0 mm clearly steadier than 1.5 mm? Along a side, does 45° print cleaner than 70°, and does 70° still clear? The working pair (angle + depth) is what you should use when you start shrinking a hinge.

## Files

- `pip_hinge_comb_v2.2_P1P_PLA_0.2mm.gcode.3mf` — the plate to slice (body + 12 leaves, pre-assembled; Standard 0.20 mm metadata)
- `hinge_comb_explainer.pdf` / `hinge_comb_explainer.png` — one-page print-and-report instructions (ridge-test format)
- `stls/` — `body.stl` and one STL per leaf (`deep-45.stl`, `shallow-45.stl`, …), already in position
- `preview.png` — labeled comb preview used in the explainer
- `results-tally.csv` / `results-tally.md` — optional score sheet
- `generate.py` — this generator
- `pip-hinge-comb-v2.2.zip` — everything in one archive

The previous v2.1 comb (same hinges, larger bar type and end-cap 45 / 70 marks) sits next to this folder as `v2.1 - hinge comb big labels`. v2 is `v2 - hinge comb`. The v1 separate-coupon pin test is archived as `old - v1 coupons`. It was not a full hinge and should not be printed for this purpose.

## Caveats

- 70° is a steep overhang on the underside of the cone. If those leaves droop and lock, use 60° or 65° in real parts, or keep the deeper 3.0 mm engagement only at shallower angles.
- 1.5 mm at 70° is a very slight taper (tip radius almost the full 3.5 mm). It may feel looser or be easier to pull than the same depth at 45°.
- Horizontal barrels are slightly faceted by layer lines, so the clearance is not a perfect circle.
- The 3MF stores the 0.20 mm setting as metadata. If Bambu Studio opens it as only the shapes, pick Standard 0.20 yourself.
- This comb is a motion test, not a first-layer or flow test. Tune those first if tight hinges fuse at the bed.

