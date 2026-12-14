# How to add or update a project on the 3D hubs

Mattheus's rule (Dec 14, 2026): every bot that designs, slices, prints or changes a 3D printing project updates the hubs in the same run, without being asked. There are two hubs. Most projects belong on both.

| Hub | Live page | Shows | Data lives in |
|---|---|---|---|
| 3d print hub | https://mathoose.github.io/cursor-apps/3d-printing-library/ | every project: pictures, stats, files, links | `3d-printing-library/catalog.js` (projects), `review.json` (tests and pieces) |
| Printer hub, Ready tab | https://mathoose.github.io/cursor-apps/printer-live/ | print-ready plates with the two image grids | Supabase `print_catalog` (project ezdurvqypjrnwvnrcjor) |

## 0. Work in your own clone

The box checkout `/workspace/cursor-apps` is shared by all bots, and another bot's `git add -A` can pick up your half-finished files. Clone into your own folder and work there:

    git clone https://github.com/mathoose/cursor-apps.git /workspace/<your-task>/repo
    cd /workspace/<your-task>/repo && git checkout -b hub-<project-id>

`gh` is already logged in as mathoose.

## 1. 3d print hub (catalog.js)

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

One command renders the 12-panel numbered preview grid, the 9-panel cross-section grid (colored by line type, with legend) and the square thumbnail, uploads them, and upserts the row (takes 3 to 5 minutes per plate):

    python3 /workspace/printer-hub-feed/publish.py catalog \
      --from-file /path/to/PLATE.gcode.3mf --printer p1p|u1 \
      --file-name "NAME.gcode.3mf" --title "Short title" --project my-project \
      --label "PRINT: Bambu Lab P1P, 0.20 mm PLA" \
      [--instructions Instruction_sheet.pdf] [--notes "one or two lines"]

- Re-run the same command (same `--file-name`) to update a row. Assets merge, nothing is lost.
- If you already rendered the grids: `python3 /workspace/printer-hub-feed/slice_grids.py PLATE.gcode OUTDIR`, then add `--no-grids --asset grid_a=OUTDIR/GRID_A.jpg --asset grid_b=OUTDIR/GRID_B.jpg --preview-iso OUTDIR/THUMB.png --est-minutes N --filament-g G`.
- Status changes: `publish.py catalog --status "<file>" printing|done|ready|archived --printer p1p`.
- `--dry-run` prints the row and sends nothing.
- Use `--project drawer` for drawer-organizer plates; the Drawer tab matches plate labels to rows of that project.
- Live tab (what is printing now) is fed by the Mac updater, not by hand.

Ready rows need both grids. Colors: outer wall orange, inner wall blue, internal solid infill purple, top surface green, bottom surface dark green, gap infill white. Layout is tight thin rows: one square image on the left, details on the right, tap opens a viewer. No tall strips.

## 3. Checklist

- [ ] Project is in `catalog.js` (and `review.json` if there is a test to print)
- [ ] Ready plates are in `print_catalog` with both grids
- [ ] PR merged, live page checked on a phone-size screen
- [ ] No gcode on Drive, no token in the repo
