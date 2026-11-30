# 3D Print — optimal settings

The **Optimal** tab reads `test-results.json` in this folder. That file is a copy of the Google Sheet **Printer Settings & Test Log**. Refresh the tab by replacing the JSON. The page does not call Google.

Sheet: https://docs.google.com/spreadsheets/d/1V82kEttkMTJf6YXFiqIA9vxWGfm8psxAWv2W5Flsz5g/edit

Tests folder (every test links here; the sheet names a subfolder but does not include its URL): https://drive.google.com/drive/folders/1r4SllHrRMSqejXg4VDtJh0lkzexm8azh

This lives on the 3D Print app (`3d-print/`), the queue and printer page. The launcher entry named “3d print hub” is the model library in `3d-printing-library/`.

## What the page shows

- **Optimal settings** — each Test Log row with `status: "optimal"`. The headline is the Optimal result cell, plus printer, version, date, and the note. An `earlier` row for the same test and printer is nested on that card (the v3 overhang at 70°, under the v4 card at 75°).
- **Printer profiles** — Printer Profiles rows. Filament is shown as written (`Elegoo PLA (default)`). Empty number cells stay empty in the JSON and the page prints **not set yet**.
- **Pending results** — rows with no optimal result. Smaller list, same Tests folder and sheet links.
- **Last synced** — `syncedAt` from the JSON, formatted on the page. The page does not invent a date.

Rows with a filled Optimal result whose Version cell contains `(earlier)` are not headline cards. If one of those does not match a current card, it is listed under Earlier results so the number is not dropped.

Empty test fields (nozzle, layer height, key settings, and the rest) are omitted. They appear once the sheet has a value. Profile temperature, speed, cooling, and retraction are always shown, using **not set yet** when the cell is blank.

## JSON shape

`test-results.json`:

| Field | Meaning |
| --- | --- |
| `syncedAt` | Date the sheet was read, `YYYY-MM-DD`. |
| `sheetName` | `Printer Settings & Test Log`. |
| `sheetId` | Spreadsheet id. |
| `sheetUrl` | Edit link. Every test links here. |
| `testsFolderUrl` | Drive folder link. Every test links here. |
| `profiles[]` | One object per Printer Profiles row. |
| `tests[]` | One object per Test Log row, sheet order. |

Profile fields, copied from the columns and left `""` when the cell is blank: `printer`, `filament`, `nozzleTemp`, `bedTemp`, `speed`, `cooling`, `retraction`, `notes`.

Test fields: `date`, `printer`, `test`, `version`, `filament`, `nozzle`, `layerHeight`, `keySettings`, `result`, `optimalResult`, `notes`, `testFiles`, `status`.

`status` is one of:

- `optimal` — Optimal result is non-empty, and Version does not contain `(earlier)`. These are the headline cards.
- `earlier` — Optimal result is non-empty, and Version contains `(earlier)` (the sheet’s mark for a pass a later test replaced).
- `pending` — Optimal result is empty.

`testFiles` is the folder name from the sheet, shown as text. It is not a URL.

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

That overwrites `3d-print/test-results.json`. Optional flags: `--out` and `--tests-folder-url` (only if the Drive folder moves).

4. Check the JSON. Optimal result, temperatures, and speeds must be exactly the cell text or `""`.
5. Ship it on a branch: bump `apps.3d-print` in `versions.json`, and keep `?v=` on `3d-print/app.js` and `3d-print/styles.css` equal to that integer. Open a pull request. Do not commit only this JSON straight to `main`.

The script’s status rule matches the table above. A new headline is any row with an Optimal result whose Version cell does not say `(earlier)`. To move an old pass off the headline cards, mark its Version cell with `(earlier)` in the sheet before regenerating.
