# Dovetail test (v5)

Two adjacent blocks that join at an edge, the way a shelf joint would:

- **Block A (male)** — a 40 × 40 × 8 mm block with an integral tapered dovetail tail on its mating edge
- **Block B (female)** — a matching 40 × 40 × 8 mm block with a tapered socket cut into its mating edge

The male tail drops in from above. Both the tail and the socket taper along the full 8.00 mm height (wide at the top, narrow at the bottom) at 4° per wall. Plan-view flanks are 25°. Clearance is 0.15 mm per side.

Labels are engraved on the bottom (bed) face only, mirrored so they read correctly from below: **MALE** and **4°  .15** on block A, **FEMALE** and **4°  .15** on block B. There is no text on the top.

This replaces the v4 “single pin in a hole” coupon, which was not a practical adjacent-piece joint. v4 is kept for reference.

## Files

| File | Notes |
| --- | --- |
| `dovetail-test-male.stl` | Block A, integral tail, labels on the bed |
| `dovetail-test-female.stl` | Block B, edge socket, labels on the bed |
| `dovetail-test-plate.3mf` | Both blocks laid out bed-ready. Metadata recommends Standard 0.20 mm |
| `dovetail-test-plate.stl` | Same layout, about 103 × 40 × 8 mm |
| `dovetail-test-preview.png` | Assembled and exploded isos, taper section, plan, underside labels |
| `print-settings-standard-0.20.json` | Recommended Bambu/Orca process values |
| `generate.py` | Rebuilds everything |
| `fit-report.json` | Watertight checks and measured clearances |

The two blocks together are about 25.5 cm³, roughly 32 g of PLA.

## Dimensions

- Each block body: 40 × 40 × 8.00 mm (8.00 mm is 40 layers at 0.20 mm)
- Tail projection: 12.0 mm from the mating face
- Draft: 4° per wall. Flare over 8.00 mm = 0.559 mm per side
- Plan angle: 25°
- Clearance: 0.15 mm per side, uniform
- Male tail at the bottom (narrow end): 10.00 mm neck × 21.19 mm tip × 12.00 mm long
- Male tail at the top (wide end): 11.12 mm neck × 22.31 mm tip
- Bed chamfer and label depth: 0.40 mm (2 × 0.20 mm layers)
- Corner fillet: 1.0 mm
- Assembled pair: 80 × 40 × 8 mm

## Fit (computed)

The tail sits in the socket with no intersection. XY clearance at both the bottom (just above the chamfer) and the top is 0.150 mm per side. The male’s narrow end enters the female’s wide top. The male’s wide top does not fit in the female’s narrow bottom, so it will not go in upside-down. The 25° flanks lock the joint against being pulled apart in the plane of the table.

Source meshes are watertight volumes (Euler number 2). Prefer `dovetail-test-plate.3mf` if a slicer complains about an STL reload.

## Print settings

- Preset: **Standard 0.20 mm**, first layer 0.20 mm
- Elegoo PLA, or the PLA you will use for production
- 0.4 mm nozzle, 3 walls, 5 top and bottom layers, 15% infill
- No supports
- **Male:** narrow tail and the MALE label on the bed; the tail flares out 4° — no supports
- **Female:** FEMALE label on the bed, wide socket opening up
- Leave elephant-foot compensation at the slicer default; the models already have the 0.40 mm bed and socket-mouth chamfers
- Choose Standard 0.20 in the slicer if the 3MF opens as geometry only

## Caveat

Matching 4° draft with uniform 0.15 mm clearance on a through-height edge socket means the male can slide all the way through once it is started. The taper still enforces orientation (wide end up), and the 25° flanks lock the joint sideways. It does not self-wedge vertically. If you want a locking table-key fit, tighten the bottom clearance in a later revision (for example 0.15 mm at the top and 0.00–0.05 mm at the bottom).
