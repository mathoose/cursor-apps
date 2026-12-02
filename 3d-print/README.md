# 3D Print — optimal settings

The **Optimal** tab reads `test-results.json` in this folder. That file is a copy of the Google Sheet **Printer Settings & Test Log**. Refresh the tab by replacing the JSON. The page does not call Google.

Sheet: https://docs.google.com/spreadsheets/d/1V82kEttkMTJf6YXFiqIA9vxWGfm8psxAWv2W5Flsz5g/edit

Tests folder (parent of every test folder): https://drive.google.com/drive/folders/1r4SllHrRMSqejXg4VDtJh0lkzexm8azh

This lives on the 3D Print app (`3d-print/`), the queue and printer page. The launcher entry named “3d print hub” is the model library in `3d-printing-library/`.

## What the page shows

Each test is a short card: the result, the test name, one line of printer, version and date, then its **Drive links**. Long text (result sentence, note, print settings, full version) is closed under **Details** until tapped.

- **Optimal settings** — each Test Log row with `status: "optimal"`. The headline is the Optimal result cell. An `earlier` row for the same test and printer is one line on that card (`Earlier: 70° · v3`), with its text under Details.
- **Pending results** — rows with no optimal result. The first sentence of the note is the status line (`Ready to test.`).
- **Printer profiles** — Printer Profiles rows, last on the page. Filament is shown as written (`Elegoo PLA (default)`). Blank cells stay empty in the JSON and are listed on one line as **Not set yet**.
- **Last synced** — `syncedAt` from the JSON, formatted on the page. The page does not invent a date.

Rows with a filled Optimal result whose Version cell contains `(earlier)` are not headline cards. If one of those does not match a current card, it is listed under Earlier results so the number is not dropped.

Cards show the start of a long cell, up to the first ` (`. `0.15 mm clearance (tightest that…)` is headlined as `0.15 mm clearance` with the bracketed part in small type below, and `v3.2 (45° cone; …)` is shown as `v3.2`. Nothing is reworded, and the whole cell is under Details.

## Drive links

The links come from the sheet’s **Test files** cell, split on ` | `:

- `Label: https://…` becomes a link named `Label`. Bracketed text in the label is the small second line (`Old box-sliced U1 .gcode` / `upstream OrcaSlicer, do not use`).
- A part with no URL is a folder name (`Overhang Test folder`). Its link comes from `test-folders.json`.

`test-folders.json` maps the sheet’s folder names to the subfolders of the Tests folder:

```json
{
  "checkedAt": "2026-12-01",
  "folders": {
    "Overhang Test folder": {
      "driveName": "Overhang Test",
      "url": "https://drive.google.com/drive/folders/…"
    }
  }
}
```

The key is the exact text in the sheet. `driveName` is the folder’s name in Drive. The sync script does not touch this file. A folder name with no entry opens the main Tests folder and says so on the link, and the sync script lists those names when it runs. To add one, list the Tests folder in Drive and copy the subfolder’s link.

To get one-tap links to single files, put them in the sheet’s Test files cell as `Label: URL | Label: URL`.

## JSON shape

`test-results.json`:

| Field | Meaning |
| --- | --- |
| `syncedAt` | Date the sheet was read, `YYYY-MM-DD`. |
| `sheetName` | `Printer Settings & Test Log`. |
| `sheetId` | Spreadsheet id. |
| `sheetUrl` | Edit link. Shown at the top and under each test’s Details. |
| `testsFolderUrl` | Parent Drive folder. Shown at the top, and used for a folder name that is not in `test-folders.json`. |
| `profiles[]` | One object per Printer Profiles row. |
| `tests[]` | One object per Test Log row, sheet order. |

Profile fields, copied from the columns and left `""` when the cell is blank: `printer`, `filament`, `nozzleTemp`, `bedTemp`, `speed`, `cooling`, `retraction`, `notes`.

Test fields: `date`, `printer`, `test`, `version`, `filament`, `nozzle`, `layerHeight`, `keySettings`, `result`, `optimalResult`, `notes`, `testFiles`, `status`.

`status` is one of:

- `optimal` — Optimal result is non-empty, and Version does not contain `(earlier)`. These are the headline cards.
- `earlier` — Optimal result is non-empty, and Version contains `(earlier)` (the sheet’s mark for a pass a later test replaced).
- `pending` — Optimal result is empty.

`testFiles` is the Test files cell as written: a folder name, or `Label: URL` parts joined by ` | `. See Drive links.

## Regenerate from the sheet

1. Read the spreadsheet with the Sheets API (values as CSV). Tabs: **Test Log** `A1:Z` and **Printer Profiles** `A1:Z`.
2. Save that payload as JSON. Shape:

```json
{
  "spreadsheetId": "1V82kEttkMTJf6YXFiqIA9vxWGfm8psxAWv2W5Flsz5g",
  "ranges": [
    { "sheet": "Test Log", "content": "Date,Printer,...\n..." },
    { "sheet": "Printer Profiles", "content": "Printer,Filament,...\n..." }
  ]
}
```

`content` is CSV, with quotes around cells that contain commas. Do not commit this export.

3. Rebuild the app file. `--synced-at` is the day the sheet was read. The script will not guess it, and it will not fill blank cells.

```bash
node 3d-print/sync-test-results.js sheet-export.json --synced-at YYYY-MM-DD
```

That overwrites `3d-print/test-results.json`. If it prints folder names with no Drive link, add them to `3d-print/test-folders.json`. Optional flags: `--out` and `--tests-folder-url` (only if the Drive folder moves).

4. Check the JSON. Optimal result, temperatures, and speeds must be exactly the cell text or `""`.
5. Ship it on a branch: bump `apps.3d-print` in `versions.json`, and keep `?v=` on `3d-print/app.js` and `3d-print/styles.css` equal to that integer. Open a pull request. Do not commit only this JSON straight to `main`.

The script’s status rule matches the table above. A new headline is any row with an Optimal result whose Version cell does not say `(earlier)`. To move an old pass off the headline cards, mark its Version cell with `(earlier)` in the sheet before regenerating.
