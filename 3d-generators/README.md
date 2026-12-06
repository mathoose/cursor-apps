# 3D model generators

Parametric Python sources for MATHOOSE 3D PRINTS (Bambu Lab P1P and Snapmaker U1). These lived on the modeling box and in Drive; this folder is the copy a Cursor project can run without either.

This is **source**, not a launcher app. It is not listed on the GitHub Pages home screen. Generated STLs, `.gcode.3mf`, `.gcode`, zips, and large renders are not in the repo — run the scripts to rebuild them.

These are starting points, not locked templates. The Spool Core overhang-map style is the flexible default for model visuals. The ridge-test sheet is the flexible default for test instructions. Documents go out as **PDFs, not Pages**.

Numbers below are only those already measured or written down in the 30 November 2026 pipeline explainer (America/New_York).

## Pipeline

The modeling bots do not sculpt parts in a CAD GUI. They write a Python generator that builds every solid from named values (a clearance, a cone angle, a ridge bite, a label height). The same script then writes the STL, the preview images, and often the instruction PDF. CadQuery and OpenSCAD were not the generators for the printable files in these folders.

1. **Parametric script** — Python 3 / NumPy. Typical names: `build.py`, `build_v36.py`, `generate.py`.
2. **Solid model** — `manifold3d` (Manifold and CrossSection): extrudes, booleans, cones, threads, and chamfers.
3. **Labels on the bed** — text is debossed from glyph outlines (`glyphs.json`), X-mirrored so it reads after the part is flipped off the plate. Counters in 0, 4, and ° stay open. Typical style: DejaVu Sans Bold, large cap height (about 5–7.4 mm on recent tests), strokes kept thick enough to print at 0.20 mm.
4. **Mesh export** — `trimesh` writes the STL and checks that it is watertight and manifold (zero non-manifold edges).
5. **Print checks** — face-angle overhang map, a 0.2 mm layer-by-layer island check, and a look at bridges in the sliced G-code.
6. **Slice and pack** — OrcaSlicer writes a P1P `.gcode.3mf` or a U1 plain `.gcode`, plus a PDF instruction sheet and a hub review row.

OrcaSlicer is documented as **2.4.2** for the overhang-test slices. Use the built-in P1P and Snapmaker U1 0.4 mm nozzle profiles, **0.20 mm Standard**, supports off. OrcaSlicer is not bundled here. Set `ORCA_SLICER` to your binary (or AppRun). The slice shell scripts will also use `orca-slicer` on `PATH`, or the box path `/workspace/orca/squashfs-root/AppRun` if it exists.

For the U1, send the plain `.gcode`. Do not open the `.gcode.3mf` as a project on the U1 or in Snapmaker Orca and re-slice it — that 3mf is for inspection in OrcaSlicer only; opening it as a project can drop print-by-object. Bed used in the overhang tests: Textured PEI, 65 °C on the P1P and 55 °C on the U1.

Open a P1P `.gcode.3mf` in OrcaSlicer or Bambu Studio and print without switching the process to “by layer” when the plate was sliced print-by-object.

Renders use matplotlib, Pillow, and Shapely (build-plate views, cutaways, overhang-map color, instruction-page figures). Some PDF builders look for Inter at `/usr/share/fonts/truetype/sand-box/google/Inter/…`; most labels use DejaVu Sans Bold at `/usr/share/fonts/truetype/dejavu/`. Install those fonts, or edit the path, if a render fails to find them.

## Logged defaults

| Default | Value | Status |
| --- | --- | --- |
| Clean overhang limit | **75° from vertical** on both printers (30 Nov 2026). 80° and steeper failed (overhang test v4). | Measured |
| Ridge bite | **0.50 mm** | Logged as the ridge-test result and used on later Spool Cores |
| Screw / lid fit | **0.10 × 0.10 mm** (lid female +0.10, male top −0.10; 0.20 mm total gap) was snug. A 0.15 × 0.20 pair had more wiggle. Every tested pair screwed together. | Measured |
| GridShelf leg press-fit | **14.05 mm peg in a 13.95 mm hole** | Logged from an earlier coupon (29 Nov 2026). No result was on file for the later v6.3 five-peg plate. |
| GridShelf dovetail | **2.5° male in a 2.0° socket** | Measured 2 Dec 2026 on the top-matched plate. That press-in key did not lock the two plates, so the shelf no longer uses it. |
| Print-in-place pin clearance | **0.15 mm** | **Unproven** for hinge comb v2.2 (the results tally in that package is still blank). A 0.15 mm figure recorded on pin test v3.2 is not a result for the comb, and that cone-pin design was later rejected. |

Angles are measured **from vertical**, the same way the v4 overhang coupons are labeled: 0° is a wall, 45° is a 1:1 slope, 90° would be a flat ceiling. Overhang-map colors: ≤45° · 45–60° · 60–70° · 70–75° · >75° would need support.

### Design under 75°

Keep every downward-facing face at or under the 75° limit. The Spool Core v3.6 / v3.8 maps are the visual default: each part coloured by overhang angle, with a wall cross-section and callouts of the steepest angles. On v3.8 the steepest features are the 70° stop-ring undersides on the top screw and connector; thread flanks are 60°.

## Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Hueforge magnet and tile scripts also need OpenCV, SciPy, and scikit-image (already listed). `autoforge` is only used by `hueforge/hfp-research/OutputHelper.py` and is not in `requirements.txt`.

## How to run each generator

Run these from the folder named in each command. Scripts write STLs (and often previews or a PDF) next to the source. Slice scripts are optional if you will slice in OrcaSlicer yourself.

### Spool Core (current: v3.8)

v3.8 is v3.6 with the inner bed-level label land removed from the top screw and the connector. It imports v3.5 geometry, the screw-test thread, and the joiner plan from `spoolcore/`.

```bash
# Build the four-part plate (lid, top screw, bottom, connector)
python3 spool-core/build_v36.py
python3 spool-core/v3.8/build_v38.py

# Overhang + island checks, then the overhang-map / plate renders
python3 spool-core/v3.8/overhang.py
python3 spool-core/v3.8/islands.py
python3 spool-core/v3.8/report.py
python3 spool-core/v3.8/render.py
```

v3.6 lives at `spool-core/` (its `render.py` is the map style that was praised). v3.7 is set aside in `spool-core/v3.7/`.

Ridge-test instructions (the format default) are built from the v3.5 explainer:

```bash
python3 spoolcore/v3.5/build.py
python3 spoolcore/v3.5/render_explainer.py
```

Screw fit test v2:

```bash
python3 spoolcore/screw-test/build_screw.py
python3 spoolcore/screw-test/render_screw_explainer.py
```

### Overhang test (current: v4)

v4 is the plate that established the 75° limit (80°+ failed on both printers). `python build.py` is documented in the script.

```bash
python3 overhang-test/v4/build.py
python3 overhang-test/v4/render_previews.py
python3 overhang-test/v4/render_explainer.py
# optional: ./overhang-test/v4/slice/… or the v2-style slice_one.sh after setting ORCA_SLICER
```

Earlier coupons (root, `v2`, `v3`) are kept as source. v3 passed 45–70° on the P1P, which is why the steeper v4 plate exists.

### Printer calibration tests

```bash
# Hinge comb v2.2 — the print-in-place pin test to use (12 full 3-knuckle hinges,
# 45–70° along each side, 0.15 mm clearance, 1.5 mm vs 3.0 mm cone depth).
# Results tally is still blank; 0.15 mm is unproven on this comb.
python3 printer-calibration/pip-hinge-comb-v2.2/generate.py
python3 printer-calibration/pip-hinge-comb-v2.2/build_explainer.py

# Suggested-tests copy of the comb and the v5 two-block dovetail coupon
python3 printer-calibration/Suggested-Tests/Print-in-Place-Pin-Test/v2-hinge-comb-latest/generate.py
python3 printer-calibration/Suggested-Tests/Dovetail-Fit-Test/generate.py

# GridShelf leg press-fit v6.3 explainer (14.05 mm / 13.95 mm is the logged earlier coupon default)
python3 printer-calibration/gridshelf-leg-press-fit-v63/build_explainer.py
```

Later dovetail plates. The measured press-in pair was 2.5° male in a 2.0° socket. It did not lock the shelf plates, so the shelf generator uses a sliding joiner with a stop instead:

```bash
# Four-socket / earlier shelf coupons
python3 shelf-test/v5-dovetail-test/generate.py

# Nine-key top-matched plate (0–4°). Needs gridshelf-lib/ on sys.path (already patched).
python3 shelf-test/top-matched/generate.py

# The shelf itself: two 150×100 mm plates, three flat grid tiles, four Warren truss feet.
# Each tile drops into a window, then slides until the holes line up and a wall stops it.
python3 gridshelf-dovetail/build_shelf.py
```

Do **not** print the v1 separate-coupon pin test (`printer-calibration/pip-pin-test/`) or the 45° cone pin tests (`printer-calibration/pip-cone-pin-test/`, `pin-test/`). Those designs were rejected. Their source is here only for history. See `pin-test/README.md`.

### Hueforge

```bash
# Inventory used in the swap plans (measured TDs win)
python3 hueforge/filament-library/build_my_spools.py

# Pet magnets (Riri / Finley) and the One Piece tile — these expect source images
# that are not in this repo (personal photos and artwork were left out).
python3 hueforge/pet-magnets/build_magnets.py
python3 hueforge/onepiece-tile/build_tile.py
```

Swap plans are the `swaps.txt` files next to each piece. `my_spools.csv` is the spool list.

## Folder map

| Folder | What it is |
| --- | --- |
| `spool-core/` | Spool Core v3.6 (root), v3.7, v3.8, including the overhang-map renderer |
| `spoolcore/` | Dependencies: v3.5 (ridge test), screw-test, joiner-plan |
| `overhang-test/` | Overhang coupons, current v4 |
| `printer-calibration/` | Hinge comb, suggested dovetail and pin tests, leg press-fit |
| `shelf-test/` | Later dovetail plates (including top-matched 9-key) |
| `pin-test/` | Rejected cone-pin iterations (do not use as the pin test) |
| `hueforge/` | Filament library, swap plans, magnet/tile builders |
| `gridshelf-lib/` | The GridShelf Python modules that `shelf-test/top-matched` imports |
| `christmas-bulb/` | Ceiling cover: tape-on ring and a two-start twist-off bulb shell. `python3 christmas-bulb/build_bulb.py` |

The live review list for outstanding requests, last asks, exports, and instructions is https://mathoose.github.io/cursor-apps/3d-printing-library/.

## What was not copied

STL, 3MF, gcode, zips, large renders, caches, and virtualenvs. Hueforge source photos, cutouts, `.hfp` prints (except the small research samples in `hueforge/hfp-research/`), and scraped vendor HTML. Earlier superseded Spool Core versions (v1–v3.4). Taste-bot OpenSCAD image studies (those were not the printable generators). The full GridShelf app, other than the Python modules top-matched needs.

Absolute `/workspace/…` imports in the original scripts were rewritten to repo-relative paths so a Cursor checkout can run them.
