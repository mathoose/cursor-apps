# v4 simple dovetail test

One male dovetail pin and one female through-socket. This is a single-pair fit coupon, not the earlier 3-pocket bowtie sides.

Both parts taper along the full 8.00 mm vertical height: wide at the top, narrow at the bottom, at 4° per wall, so the male drops in from above. Plan-view flanks are 25°. Clearance is 0.15 mm per side at every height.

Labels are engraved on the bottom (bed) face only, mirrored so they read correctly when you look at the underside. The male says **MALE**. The female says **FEMALE** and **4°  .15**. There is no text on the top; the taper itself shows orientation.

## Files

| File | Notes |
| --- | --- |
| `male_dovetail.stl` | Tapered male pin, `MALE` on the bed face |
| `female_dovetail.stl` | 44 × 40 × 8 mm block with a through dovetail socket |
| `plate.3mf` | Both parts laid out bed-ready, labels down. Metadata recommends Standard 0.20 mm |
| `plate.stl` | Same layout, 80 × 40 × 8 mm |
| `preview.png` | Exploded iso, taper section, plan, and underside labels |
| `print-settings-standard-0.20.json` | Recommended Bambu/Orca process values |
| `generate.py` | Rebuilds everything |
| `fit-report.json` | Watertight checks and measured clearances |

The two parts together are about 14 cm³, roughly 17 g of PLA.

## Dimensions

- Height: 8.00 mm (exactly 40 layers at 0.20 mm), through-hole in the female
- Draft: 4° per wall. Flare over 8.00 mm = 0.559 mm per side
- Plan angle: 25°
- Clearance: 0.15 mm per side, uniform
- Male bottom (narrow end): 8.00 mm narrow × 24.79 mm wide × 18.00 mm long
- Male top (wide end): 9.12 mm narrow × 25.91 mm wide × 19.12 mm long
- Female block: 44 × 40 × 8 mm
- Bed chamfer and label depth: 0.40 mm (2 × 0.20 mm layers)
- Corner fillet: 1.0 mm
- Labels: 4.5 mm tall, on the bottom face only

## Fit (computed)

The male sits in the female with no intersection. XY clearance at both the bottom (just above the chamfer) and the top is 0.150 mm per side. The male’s narrow end enters the female’s wide top. The male’s wide top does not fit in the female’s narrow bottom, so it will not go in upside-down.

Source meshes are watertight volumes. The male is a simple solid (Euler number 2). The female is a solid with one through-hole (Euler number 0). Prefer `plate.3mf` if a slicer complains about an STL reload; binary STL is a triangle soup.

## Print settings

- Preset: **Standard 0.20 mm** (this is the default noted in the 3MF)
- Elegoo PLA, or the PLA you will use for production
- 0.4 mm nozzle, 0.20 mm layers, 0.20 mm first layer
- 3 walls, 5 top and bottom layers, 15% infill
- No supports
- **Male:** narrow end and the MALE label on the bed. Walls flare out 4° — no supports.
- **Female:** FEMALE label on the bed, wide opening of the through-hole facing up. 4° flare into the cavity — no supports.
- Leave elephant-foot compensation at the slicer default; the models already have the 0.40 mm bed and pocket-mouth chamfers.

`plate.3mf` carries this recommendation as 3MF metadata and in `Metadata/recommended_process.json`. A complete Bambu Studio project profile is version-specific, so choose **Standard 0.20** in the slicer if the file opens as geometry only.

## Caveat: through-hole will slide through

Matching 4° draft with uniform 0.15 mm clearance on a through hole means the male can slide all the way through once it is started. The taper still enforces orientation (wide end up). It does not self-wedge. If you want a locking table-key fit, tighten the bottom clearance in a later revision (for example 0.15 mm at the top and 0.00–0.05 mm at the bottom).
