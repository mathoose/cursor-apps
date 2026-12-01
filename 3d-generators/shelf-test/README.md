# 20 mm bowtie shelf — test print

Starting dimensions from the 20 mm Interlocking Shelf System page. Not a published standard: print this coupon and keep the clearance that fits.

## Files

| File | What it is |
| --- | --- |
| `bowtie_key.stl` | Nominal key, 0.15 mm per-side clearance in the pockets, label `0.15` |
| `bowtie_key_c010.stl` | Tighter key (0.10 mm clearance in the same pockets) |
| `bowtie_key_c020.stl` | Looser key (0.20 mm) |
| `bowtie_key_c025.stl` | Loosest key (0.25 mm) |
| `side_A_lower_lip.stl` | Short shelf-edge block, 3 half-pockets, 2 mm lip on the bottom of the mating edge |
| `side_B_upper_rebate.stl` | Matching block, 3 half-pockets, rebate for the lip |
| `plate.stl` / `plate.3mf` | All six parts laid out on one plate |
| `preview.png` | Labeled assembly and plate |
| `generate.py` | Source, so you can change a dimension and rebuild |

Sit A and B edge-to-edge (A's lip tucks under B). The three half-pockets meet as three full bowtie sockets. Drop in the 0.15 mm keys first.

## Dimensions

- Pitch 20 mm, pocket centers at 12, 32, and 52 mm
- Each side 64 × 22 mm in plan (A is 26 mm deep including the 4 mm lip), 8 mm thick
- Key: 25° flank, 6 mm waist, 12 mm long, 4.8 mm thick, 0.5 mm × 45° chamfers, 1 mm waist fillet
- Pocket: 5 mm deep, 0.15 mm clearance per side, 0.5 mm mouth chamfer, 0.2 mm of Z play above the key
- Shallow 2 mm bottom lip, not a 4 mm half-lap: a half-thickness lap would leave almost no pocket in the lower tongue under a 5 mm pocket

## Print settings

- Elegoo PLA (or the PLA you will use for production)
- 0.4 mm nozzle, 0.20 mm layers, 3 walls, 5 top/bottom layers, 15% infill
- No supports
- Keys: flat on the bed, bowtie profile in XY, engraved label facing up (the 0.5 mm chamfer is on the bed face)
- Sides: flat, pockets facing up
- Leave the slicer's elephant-foot compensation at its default; the models already have the bed-face and pocket-mouth chamfers
- Optional brim on the keys if the first layer lifts

Use `plate.3mf` or `plate.stl` to print everything in one job, or print the two sides plus `bowtie_key.stl` first.
