# Printer Calibration

Suggested tests and the calibration guide for the Bambu Lab P1P and Snapmaker U1, aimed at Elegoo PLA, functional parts, lithophanes, and dovetail / interlocking shelf fits.

The printable tests live in **Suggested Tests**. The full order of operations is in **calibration-guide.pdf** (a copy; the original also remains in Calibration Guide - P1P & U1). Tune at 0.12 mm for extra-detailed work, 0.16 mm for regular detail, and 0.24 mm for large parts. The dovetail coupon and the print-in-place pin test are small tests set up for **0.20 mm Standard**.

## Suggested tests

### In this folder

| Test | What it checks |
| --- | --- |
| [Dovetail Fit Test](Suggested-Tests/Dovetail-Fit-Test) | Two adjacent blocks: an integral tapered tail on block A fits a matching edge socket on block B (current coupon: v5). Checks 0.15 mm per-side XY clearance, the 4° through-height taper (wide top, narrow bottom), and that the male only goes in the right way up. Print labels on the bed, no supports, Standard 0.20 mm. This is a fit coupon, not a first-layer or flow test. The older v4 single-pin coupon is archived in that folder. |
| [Print-in-Place Hinge Comb (v2, latest)](Suggested-Tests/Print-in-Place-Pin-Test/v2-hinge-comb-latest) | One body bar with 12 full 3-knuckle PIP hinges (6 leaves per side). Along each side, angles go 45–70° from vertical; across the bar, the same angle with 1.5 mm vs 3.0 mm cone depth into the body knuckle. Clearance is 0.15 mm. Standard 0.20 mm, labels on the bed, no supports. Slice `pip-hinge-comb-plate.3mf`. Do not auto-arrange. The v1 separate-coupon pin test is archived and should not be printed for this. |

### Run in the slicer (see the guide; files are not in this folder yet)

| Test | What it checks |
| --- | --- |
| First layer / skirt | Bed height and elephant’s foot. Too close welds interlocking parts. |
| Temperature tower | Overhangs, stringing, and wall finish for that Elegoo PLA variant, at the layer height you will use. |
| Max volumetric speed | The flow where gloss is lost, walls deform, or extrusion fails. Save 10–20% below the defect point. |
| Pressure advance / Flow Dynamics (K) | Corner sharpness during acceleration. On the P1P use Manual, Pattern, 0.002 K steps. |
| Flow ratio (extrusion multiplier) | Solid-top quality: gaps vs. the nozzle plowing. Use the built-in flow patches, not a single-wall cube. |
| Retraction | Stringing and blobs, after PA and flow are set. |
| Large size / shrinkage (e.g. CaliFlower) | Dimensional accuracy and shrinkage. Do not tune steps/mm from a 20 mm cube. |
| Lithophane sample | Backlit quality at 0.12 mm Extra Fine, 100% infill, upright, after flow is rechecked at 0.12 mm. |

Use this order: dry the filament, check belts, run vibration compensation, then get a good first layer. For each Elegoo PLA variant, run temperature, max volumetric speed, pressure advance, flow ratio, then retraction. Finish with a large size test, the dovetail fit print, and this print-in-place pin test if you are designing moving joints — not a 20 mm cube.

If flow ratio changes by more than about 0.02–0.025, run pressure advance once more.
