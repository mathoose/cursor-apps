# Print-in-Place Pin Test

Suggested calibration coupons for print-in-place (PIP) hinges. Built for Mattheus’s Bambu Lab P1P and Snapmaker U1, Elegoo PLA, **Standard 0.20 mm**. Seventeen small two-leaf hinges print already assembled, with no supports.

Latest files: `pip-pin-test-plate.3mf` (the one to slice), `preview.png`, the per-coupon STLs in `stls/`, `results-tally.csv`, and `pip-pin-test.zip`.

## What “height” and “depth” mean here

- **Pin height** is interpreted as **pin diameter** (Ø). With the hinge axis horizontal, that diameter is also how large the joint is in Z, so it is the practical “minimum height” of a working pin.
- **Pin depth** is **engagement length**: how far the pin reaches into the female socket, measured along the hinge axis.

## Overhang-angle convention

Series A compares **45° and 65° overhangs measured from vertical** — the usual 3D-printing convention, and the same one BOSL2 uses for print-in-place cone hinges. 0° is a vertical wall; 90° is a horizontal ceiling. A 45° cone is the common starting point; a 65° cone is pointier and a steeper overhang. This is **not** the angle from the bed / horizontal. The P1P already clears overhang tests to 70°, so 65° is a fair, slightly aggressive pin tip.

## Print orientation

The hinge axis is **horizontal** (parallel to the bed) and the leaves lie flat. Snapmaker recommends this for pin strength: the layers run along the pin instead of across it, so opening the hinge does not peel layer bonds. It is also the orientation in which the cone tip is actually an overhang, which is what Series A is for. A vertical pin prints a rounder hole and can hold a tighter clearance (see the sources below), but it is weaker and would not test these overhangs.

The pin sits in a housing, so the clearance is **off the first layer**. A 0.40 mm bottom chamfer on the housings and a 0.20 mm elephant-foot compensation in the slicer are still recommended so first-layer squish does not creep inward.

## Baseline and the four series

One-factor-at-a-time. The shared baseline is **Ø4 mm, 6 mm engagement, 45° from vertical, 0.20 mm clearance per side**.

| Series | What changes | Coupons | Why these values |
| --- | --- | --- | --- |
| A  overhang | Cone tip 45° vs 65° from vertical | `A-oh45`, `A-oh65` | BOSL2’s default PIP cone is 45° from vertical; 65° is a steeper, pointier cone within the P1P’s 70° overhang range. |
| B  clearance | 0.20, 0.175, 0.15, 0.125, 0.10 mm **per side** (radial) | `B-c020` … `B-c010` | Snapmaker’s PIP sweet spot is a 0.2–0.3 mm gap; well-tuned Bambu users often report 0.15–0.20 mm; 0.10 mm is the tight end of popular MakerWorld / Printables PIP tolerance tests. |
| C  diameter (“height”) | Ø 2, 3, 4, 5, 6 mm at 0.20 mm clearance | `C-d2` … `C-d6` | Published guidance clusters at 4–6 mm as reliable; 2–3 mm check the minimum that still works. |
| D  engagement (“depth”) | 2, 3, 4, 6, 8 mm at Ø4 and 45° | `D-l2` … `D-l8` | A common published rule of thumb is **at least 1.5× the pin diameter** (6 mm for a 4 mm pin). The sweep brackets that number so you can feel it yourself. |

`A-oh45`, `B-c020`, `C-d4` and `D-l6` are identical baseline copies. Use them as plate-to-plate controls, or just score one of them.

Clearance is **per side** (the radial gap around the pin). A 0.20 mm clearance on a 4 mm pin means a 4.40 mm bore (0.40 mm on the diameter). The same gap is applied along the cone and as extra room at the tip. The two knuckle faces are held 0.40 mm apart so the leaves do not fuse, independent of the pin clearance being tested.

Each pin is a captured head: a narrower neck, a flare at the test overhang angle (this is the printed overhang), an optional land, then a taper to a blunt tip. Leaf B’s socket is the same shape plus clearance, closed at the end, so the pin cannot pull out.

## How to print

1. Open `pip-pin-test-plate.3mf` in Bambu Studio or Snapmaker Orca.
2. Set **Standard 0.20 mm**. The 3MF carries that as metadata; if the slicer opens only the shapes, pick the 0.20 Standard preset yourself (3 walls, 15% infill, no supports).
3. **Do not auto-arrange.** Each male/female pair is already in its assembled print-in-place position. If you spread the parts apart, the hinges will not be captured.
4. Print with the engraved labels on the bed. The labels are mirrored so they read correctly on the underside.
5. Turn supports off. Enable about **0.20 mm elephant-foot compensation** if it is not already on.
6. Use the same Elegoo PLA and the same 0.20 mm profile you will use for real PIP parts. Dry filament helps these tight gaps.

## How to test

After the plate cools, work one coupon at a time and write the result on `results-tally.csv` (or the printed sheet):

1. **Break-free.** A gentle twist or flex should free the joint. Note whether it popped free, needed real force, or stayed fused. Do not pry with tools on the first try — that can break a 2 mm pin and hide a fused result.
2. **Swing.** Rotate the leaves through a full motion a few times. Feel for crunching (overhang droop or leftover strings) versus a smooth action.
3. **Wobble.** Hold one leaf and wiggle the other around the axis and along it. Score none / slight / lots.
4. **Pick a working set.** The tightest clearance that breaks free and swings cleanly is your number for this filament and 0.20 mm profile. For diameter and length, prefer the smallest pin that feels solid, and the shortest engagement that does not wobble more than you like. If 65° tips look ragged or lock the joint, stick to 45°.

## Sources (what other people recommend)

These are starting points, not a promise that one number will work on every printer. This plate is how you test them for yourself.

- **Snapmaker, “3D Printed Hinges” (10 Jun 2026):** 0.2–0.3 mm gap between pin and barrel on a well-calibrated FDM printer; 0.2 mm should be tight and smooth. Print the hinge flat so layers run along the pin; a vertical hinge is weak across layer bonds. Elephant’s foot is the usual reason the bottom of a hinge fuses. <https://blog.snapmaker.com/blog/3d-printed-hinges/>
- **Prusa Knowledge Base, “Modeling with 3D printing in mind”:** no universal tolerance; an initial good measurement for movable parts such as a hinge is **at least 0.3 mm**. FDM overhangs cleanly in about the 45–60° range (from vertical). <https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135>
- **BOSL2 `knuckle_hinge()`, print-in-place cones:** default cone is **45° measured from the vertical** (the overhang angle). A larger angle is a pointier cone, harder to print, and leaves a smaller clearance for the same gap value. Default gap is 0.2. Axis is modeled parallel to the bed, leaves flat. <https://github.com/BelfrySCAD/BOSL2/wiki/hinges.scad>
- **Maker’s Muse, “Incredibly Handy 3D Printed Hinges!”** (YouTube): for a bridged print-in-place butt hinge, Angus offsets faces by **0.3 mm** on a decent 0.4 mm-nozzle printer; he likes a flat pin bottom to help the bridge, and a teardrop bore with about a **70°** overhang. Plastic pins need to be fairly chunky for strength and will be sloppier than a metal pin. <https://www.youtube.com/watch?v=fbY7xHGaeNM>
- **MakerWorld / Printables, Windrose “Print in Place Tolerance Test”:** a widely used PIP hinge clearance comb from about **0.10 to 0.45 mm**. Bambu forum users often report 0.15–0.20 mm working on tuned X1/P1/A1 machines. <https://makerworld.com/en/models/388977-print-in-place-tolerance-test> · <https://www.printables.com/model/815843-print-in-place-tolerance-test> · <https://forum.bambulab.com/t/print-in-place-hinge-tolerances/111715>
- **“How to Design Print-in-Place Hinges”, 3D Printer Stuff:** start around 0.3 mm **per side**; recommended pin diameter **4–6 mm**; pin length **at least 1.5× diameter** (a 5 mm pin at least 7.5 mm long) to limit wobble. That length rule is written for a cylindrical pin, often standing up; it is the published number this Series D is built around, not a guarantee for a horizontal cone pin. <https://www.3dprinterstuff.com/workshop/design-print-in-place-hinges-that-work>
- **Bambu community rule of thumb (r/BambuLab):** at least 0.2 mm between moving parts, 0.3 mm under bridges, and stay near 45° for internal overhangs. <https://www.reddit.com/r/BambuLab/comments/1ajzww6/tips_for_designing_printinplace_parts/>
- **Research (Procedia CIRP, 2023):** print-in-place hinges aligned with the Z axis can hold tighter critical clearances and show less scatter than hinges printed with the axis in the XY plane. That is the tradeoff against the strength argument for a flat hinge. <https://doi.org/10.1016/j.procir.2023.08.024>

I looked for a CNC Kitchen or Teaching Tech video that states a best PIP pin length. I did not find a dedicated recommendation to cite, so Series D is built around the 1.5×-diameter rule above rather than a CNC Kitchen number.

## Coupon list

| File | Series | Ø mm | L mm | Overhang (from vert.) | Clearance / side | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `A-oh45` | A overhang | 4 | 6 | 45° | 0.2 mm | — |
| `A-oh65` | A overhang | 4 | 6 | 65° | 0.2 mm | — |
| `B-c020` | B clearance | 4 | 6 | 45° | 0.2 mm | — |
| `B-c0175` | B clearance | 4 | 6 | 45° | 0.175 mm | — |
| `B-c015` | B clearance | 4 | 6 | 45° | 0.15 mm | — |
| `B-c0125` | B clearance | 4 | 6 | 45° | 0.125 mm | — |
| `B-c010` | B clearance | 4 | 6 | 45° | 0.1 mm | — |
| `C-d2` | C diameter | 2 | 6 | 45° | 0.2 mm | — |
| `C-d3` | C diameter | 3 | 6 | 45° | 0.2 mm | — |
| `C-d4` | C diameter | 4 | 6 | 45° | 0.2 mm | — |
| `C-d5` | C diameter | 5 | 6 | 45° | 0.2 mm | — |
| `C-d6` | C diameter | 6 | 6 | 45° | 0.2 mm | — |
| `D-l2` | D length | 4 | 2 | 45° | 0.2 mm | blunt tip r=1.20 (no full taper) |
| `D-l3` | D length | 4 | 3 | 45° | 0.2 mm | blunt tip r=0.40 (no full taper) |
| `D-l4` | D length | 4 | 4 | 45° | 0.2 mm | — |
| `D-l6` | D length | 4 | 6 | 45° | 0.2 mm | — |
| `D-l8` | D length | 4 | 8 | 45° | 0.2 mm | — |

Per-coupon STLs are in `stls/` as a `*-male.stl` / `*-female.stl` pair, already in the assembled position. Import both and do not auto-arrange, or just use the plate 3MF.

## Caveats

- 0.10–0.125 mm is tight for FDM at 0.20 mm layer height. If those coupons fuse, that is a useful result, not a failed plate. Try 0.15–0.20 mm on real parts, or reprint Series B after flow / elephant-foot is tightened up.
- A 2 mm pin has thin walls around a 0.20 mm gap and can snap if you force it. Treat fused C-d2 coupons gently.
- Short engagement (L2, and sometimes L3) uses a truncated, blunter head so the 4 mm pin still fits in the short socket. That changes the shape slightly, which is called out in the table.
- Horizontal pins are slightly faceted by layer lines, so clearance is not a perfect circle. That is expected.
- Published “per side” vs “total gap” language is inconsistent across blogs. Every number on this plate is **per side**.
- The 3MF stores the 0.20 mm setting as metadata. If Bambu Studio opens it as only the shapes, pick Standard 0.20 yourself.

