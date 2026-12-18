# How to add or update a project on the 3D hubs

Mattheus's rule (Dec 18, 2026): update the hubs only when a project is locked and sliced, not on every draft CAD edit. The first go and every later design edit are Stage 1: write or update the `.stl` and the three fast unsliced previews, then stop. Do not slice, do not render G-code grids, do not upload to Drive, and do not touch either hub. Stage 2 starts only after Mattheus approves the geometry and explicitly says to slice. Then slice once, render the fast 2-panel preview, and update both hubs in that same run, without being asked again. There are two hubs. A locked, sliced project belongs on both.

| Hub | Live page | Shows | Data lives in |
|---|---|---|---|
| 3d print hub | https://mathoose.github.io/cursor-apps/3d-printing-library/ | every project: pictures, stats, files, links | `3d-printing-library/catalog.js` (projects), `review.json` (tests and pieces) |
| Printer hub, Ready tab | https://mathoose.github.io/cursor-apps/printer-live/ | print-ready plates (fast 2-panel preview; 21-panel grids only when asked) | Supabase `print_catalog` (project ezdurvqypjrnwvnrcjor) |

## Stage 1. First go and all design edits

No slicing. No hub updates.

1. Generate or update the `.stl` model only.
2. Render the three annotated unsliced previews (about 1.5 seconds each):

       python3 /workspace/printer-tools/render_cad_preview.py <model.stl> <outdir>

   That writes `01_cad_iso.png`, `02_cad_3angle_cutaway.png`, and `03_blueprint_2d.png` into `<outdir>`.
3. Stop. Do not slice. Do not render G-code grids. Do not upload to Drive. Do not edit `catalog.js`, `review.json`, or the Printer hub Ready tab.

Show Mattheus those three previews. A later geometry change repeats Stage 1 and nothing else, until he approves the geometry and explicitly says to slice.

## Stage 2. Slicing

Only after Mattheus approves the geometry and explicitly says to slice.

1. Slice once for the target printer.
2. Render the fast 2-panel 1x sliced preview. Do not render the 21-panel 2x grids:

       python3 /workspace/printer-tools/render_gcode.py <file> <outdir> --only 02,07 --ss 1 --no-contact

3. Update both hubs (sections 1 and 2) in this same run. Work in your own clone (section 0). The 21-panel grids stay off unless he explicitly asks for them.

## 0. Work in your own clone

The box checkout `/workspace/cursor-apps` is shared by all bots, and another bot's `git add -A` can pick up your half-finished files. Clone into your own folder and work there:

    git clone https://github.com/mathoose/cursor-apps.git /workspace/<your-task>/repo
    cd /workspace/<your-task>/repo && git checkout -b hub-<project-id>

`gh` is already logged in as mathoose.

## 1. 3d print hub (catalog.js)

Do this only in Stage 2, after the project is locked and sliced. A draft STL does not get a catalog row.

1. Put pictures in `3d-printing-library/prints/<project-id>/` as JPEG (1600 px wide is plenty). Make `thumb.jpg` square (about 800 x 800); it is the small square image on the left of the row.
2. Add ONE object at the top of the `projects` array in `catalog.js` (newest first). Copy `desk-drawer-organizer` or `milwaukee-toilet-paper-holder`. Fields are in `README.md` in this folder: `id`, `title`, `blurb`, `added`, `updated`, `image`, `gallery` (`{src, alt, caption, w, h}`), `print` (printer, plates, time, grams), `files`, `links`.
3. `files[].kind` is `stl`, `3mf`, `pdf`, `folder` (a Drive folder) or `zip`. Link files in the Drive folder "Absolutely Print Next" (https://drive.google.com/drive/folders/1qY7W6GLJakiRmFt0rZo7J28Xcvg1fEr7). Only STL (or 3MF when multi-color) and the instruction PDF go there. **Never upload gcode or .gcode.3mf.**
4. Third-party models under a no-redistribution license (MakerWorld standard license): commit preview images, `print` stats and `links.makerworld` only. No STL, 3MF or gcode in the repo.
5. To change an existing project: edit its object and set `updated` to now.
6. Bump the version: `?v=` on the three asset lines and the `build:` comment in `3d-printing-library/index.html`, plus `"3d-printing-library"` in the repo-root `versions.json`.
7. Check it parses: `cd 3d-printing-library && node -e "global.window={};require('./catalog.js');console.log(window.PRINT_HUB.projects.length)"`.
8. Open a PR, then squash-merge it yourself as soon as it is mergeable (no PR CI exists here; wait about 60 to 90 seconds for checks, then merge). Send Mattheus the live link and a one-line summary.

Test prints and review items (a piece or a test someone should print and report on) are in `review.json` instead. That file is data-only and goes straight to `main` with the commit message `hub data: <id> <what changed>` (see `README.md` > Review requests).

## 2. Printer hub, Ready tab (Supabase print_catalog)

Needs a sliced `.gcode` or `.gcode.3mf` on the box. It stays on the box; only PNG/JPEG images are uploaded. Everything is in `/workspace/printer-hub-feed/` (full reference: `/workspace/printer-hub-feed/README.md`, v2 and v3 sections). The ingest token is in `/workspace/printer-hub-feed/.env` (mode 600): never print it and never put it in chat or git.

Run this only in Stage 2. The sliced preview for a normal plate is the fast 2-panel 1x render, not the 21-panel 2x grids:

    python3 /workspace/printer-tools/render_gcode.py <file> <outdir> --only 02,07 --ss 1 --no-contact

`publish.py catalog` upserts the row and uploads images. It leaves the 21-panel grids (`slice_grids.py`) **off by default**. Pass `--with-grids` only when Mattheus explicitly asks for the full 12-panel numbered preview grid plus the 9-panel cross-section grid (colored by line type, with legend). Those grids take 3 to 5 minutes per plate. Without `--with-grids` the command does not run `slice_grids.py`.

    python3 /workspace/printer-hub-feed/publish.py catalog \
      --from-file /path/to/PLATE.gcode.3mf --printer p1p|u1 \
      --file-name "NAME.gcode.3mf" --title "Short title" --project my-project \
      --label "PRINT: Bambu Lab P1P, 0.20 mm PLA" \
      [--with-grids] \
      [--instructions Instruction_sheet.pdf] [--notes "one or two lines"]

- Re-run the same command (same `--file-name`) to update a row. Assets merge, nothing is lost.
- Do not run `slice_grids.py` unless he asked for the full grids. If you already rendered them: `python3 /workspace/printer-hub-feed/slice_grids.py PLATE.gcode OUTDIR`, then add `--no-grids --asset grid_a=OUTDIR/GRID_A.jpg --asset grid_b=OUTDIR/GRID_B.jpg --preview-iso OUTDIR/THUMB.png --est-minutes N --filament-g G`.
- Status changes: `publish.py catalog --status "<file>" printing|done|ready|archived --printer p1p`.
- `--dry-run` prints the row and sends nothing.
- Use `--project drawer` for drawer-organizer plates; the Drawer tab matches plate labels to rows of that project.
- Live tab (what is printing now) is fed by the Mac updater, not by hand.

Ready rows do not need the 21-panel grids. When those grids are included, colors are: outer wall orange, inner wall blue, internal solid infill purple, top surface green, bottom surface dark green, gap infill white. Layout is tight thin rows: one square image on the left, details on the right, tap opens a viewer. No tall strips.

## 2b. Plate tracker (per-project plates, Printer hub > Ready tab)

Any project that prints as several plates (drawer base plates, multi-plate sets) gets a plate list on the Ready tab: one thin row per plate with a square image on the left, status (remaining, printing, printed) and a "Mark printed" toggle on the right, plus "1 of 6 printed" and a progress bar. Mattheus taps the toggle himself. Bots set up the plates and keep them in sync. Data: Supabase table `project_plates` (public read). Writes only through the Edge Function `plate-status`: the web page may only flip printed or remaining; everything else needs the ingest token, which `publish.py` already uses (same `.env`).

Set up a project (do this when you design or slice a multi-plate project; use the same `--project` as the catalog rows):

    cd /workspace/printer-hub-feed
    python3 publish.py plates --project my-project --upsert 1 --label "Plate 1 · back-left" --detail "est 1h 08m · 35 g" --position 1 --printer any --thumb square.png
    python3 publish.py plates --seed plates.json       # many at once: [{project, plate_key, label, detail, position, printer, file_name, thumb_path}]

- `plate_key` is stable per project ("1", "2", "5a"). Re-running with the same key updates only the fields you pass.
- Unsliced plates are fine: leave `--file-name` out and the row shows "not sliced". After you slice and publish the catalog row, link it with `--upsert KEY --project P --file-name "<catalog file_name>"` (same name as the catalog row; the row then shows "sliced", time and grams, and opens the grids in the viewer).
- `--thumb` is a square PNG/JPEG (a plate-position map works well: the drawer plates use a drawer outline with the plate highlighted).
- If a file is printed twice ("2 per drawer"), create one plate row per copy with the same `--file-name`.

Keep status in sync:

    python3 publish.py plates --project my-project --set 3 printed        # or remaining | printing
    python3 publish.py plates --list [--project my-project]                # "N of M printed"
    python3 publish.py plates --project my-project --delete 3 | --delete   # one plate | whole project

Automatic: `publish.py catalog --status "<file>" printing|done|ready --printer p1p` (the existing start / finish / fail calls) also moves the first matching plate (remaining to printing, printing to printed, printing back to remaining on ready). The page also shows a plate as "printing · live" while a running job's file matches the plate's `--file-name`. Files match by name without folder or extension, case and punctuation ignored.

When a plate is printed outside these calls (Mattheus says "plate 2 is done"), run `--set KEY printed`. Plate-only projects (nothing sliced yet) still get a block on the Ready tab; it opens by default while plates remain.

## 3. Checklist

- [ ] Stage 1 (draft, or he has not said to slice): `.stl` updated and the three unsliced previews rendered (`01_cad_iso.png`, `02_cad_3angle_cutaway.png`, `03_blueprint_2d.png`). No slice, no Drive upload, no hub edit.
- [ ] Stage 2 (he approved the geometry and said to slice): sliced once, fast 2-panel preview rendered (`render_gcode.py --only 02,07 --ss 1 --no-contact`), project is in `catalog.js` (and `review.json` if there is a test to print)
- [ ] Ready plates are in `print_catalog`. Leave the 21-panel grids off unless he explicitly asked (`--with-grids`)
- [ ] Multi-plate project: plates are in the plate tracker (section 2b) and their status is current
- [ ] PR merged, live page checked on a phone-size screen
- [ ] No gcode on Drive, no token in the repo
