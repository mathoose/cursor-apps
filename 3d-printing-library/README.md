# 3d print hub

Phone home screen for designers and downloads. The home tab is a live feed (newest first). Reminders are test prints that were asked for and never marked printed, skipped, or snoozed.

Marks stay on the phone in `localStorage` under `3d-printing-library-v1`. That key is in the unified backup (`apps.json` and `apps-backup.js`).

## Layout

Every list is one short row per item: a title and one line of status. The point is to fit as many items on the screen as possible. Tapping a row opens it in place, and only one row is open at a time.

- A project row shows its picture, then the title and one status line. It opens to the blurb, the first three files, and Archive. The rest of the files are on its detail page.
- A Review row shows its photo, then the title and one status line. It opens to the project folder, one Fit test file link when the row is a fit test, the adjuster buttons, one line for the last change, and "Not printed yet" until he prints it. The long print steps stay in the instructions file. `notes` and the `files` list are for the next bot and are not shown.
- A Reminders row opens to Printed it, Skip, Snooze, Archive, and Details.

Keep titles short enough to tell entries apart on their own. `latestRequest` is the one line he sees, so keep it to the last change (about one sentence). A request longer than that is hidden; the print steps belong in the instructions file.

## Adding a model

Add one object to the `projects` array in `catalog.js`.

```js
{
  id: "example",
  title: "Example",
  blurb: "One line.",
  added: "2026-11-29T16:00:00Z",   // first time it showed up
  updated: "2026-11-29T16:00:00Z", // bump this when the files change
  thumb: "box",                    // CSS preview: beads, stripes, clip, box, wrap, shelf, razor, bag, ornament
  image: "",                       // optional preview URL
  designer: "",                    // designer page URL, if there is one
  href: "",                        // same-site page, if the tool lives in this repo
  preview: false,                  // true while the designer is still on a branch
  links: {
    makerworld: "",                // only set a real URL
    bambuHandy: ""                 // only set a real URL
  },
  files: [
    { label: "Fit test", kind: "stl", href: "https://…" },
    { label: "Plate, P1P", kind: "3mf", href: "https://…" }
  ],
  testPrint: { requested: "2026-11-29T16:00:00Z", by: "agent" },
  archivedAt: ""                   // set an ISO date, or archived: true, to hide it for everyone
}
```

`kind` is `stl`, `3mf`, or `zip`. The feed uses the first STL or 3MF as the quick download.

## Test prints

Set `testPrint` when a person or an agent wants a print and a yes/no back.

- `requested` is an ISO date.
- `by` is `"agent"` when an agent added the model, or a name when a person asked.

Leave `testPrint` off only when nobody is waiting on a print. A model with `testPrint` and no saved mark shows on Reminders until it is marked:

- **Printed it** — optional 1–5 rating and a short note. No photo.
- **Skip** — not needed.
- **Snooze** — tomorrow, 3 days, or next week. It comes back when that time passes.

Existing models with no recorded result are seeded with `testPrint`, so they start as reminders.

## Archive

A person can archive a project on the phone. It leaves the feed, the reminders list and badge, and the library, and shows up under Archived with Restore. That choice is stored in `3d-printing-library-v1` as:

```json
"archived": {
  "example": { "at": "2026-11-29T21:00:00-05:00" }
}
```

Export includes this list. When you apply someone's exported archive so it is hidden for everyone, set `archivedAt` on that catalog entry to the exported `at` (or set `archived: true`). Take the field off to bring it back in the shared library. A Restore on one phone still shows it there until they archive it again.

## Review requests

Bot requests that still need a look sit in `review.json`, and the hub shows them at the top of the home feed. A phone status override is stored in `3d-printing-library-v1` under `review` and is included in Export. `tested ok` and `done` fold out of the open list. If an entry `id` matches a library project, that project stays off the Reminders tab so the same test is not listed twice. Marking it tested ok there also marks the reminder printed.

### How a bot adds or updates an entry

3d Modeler, 3d researcher, Print Idea Bot, and any Cursor agent update this list by committing straight to `main`. No pull request for a data-only change. That is an explicit exception to the repo rule against pushing `main`.

Data-only means files inside `3d-printing-library/` only:

- `review.json` — add an entry, update the object with the same `id`, or change its status
- test files and exports stored in this folder and linked from an entry

Before pushing, check that `review.json` is valid JSON. Do not change files outside this folder. Do not bump `versions.json` for a data-only commit, unless the page shows a data date that has to move. Commit message: `hub data: <entry id> <what changed>`.

HTML, CSS, JS, catalog logic, version bumps for a feature, and anything outside this folder still go through a pull request. On this repo the bot merges that PR once checks pass, then sends Mattheus the live GitHub Pages link and a one-line summary.

Edit `review.json`. Add one object to `entries`, or update the object with the same `id`.

```json
{
  "id": "ridge-test",
  "title": "Ridge test",
  "fromBot": "3d Modeler",
  "requestedAt": "2026-11-29T19:50:05-05:00",
  "latestRequest": "The last change, in one short sentence.",
  "status": "ready to test",
  "image": "review-images/ridge-test.jpg",
  "exportUrl": "https://…/plate.3mf",
  "instructionsUrl": "https://…/explainer.pdf",
  "files": [
    { "label": "Lid", "url": "https://…" },
    { "label": "Top screw", "url": "https://…" }
  ],
  "projectFolder": { "label": "Spool Core Container", "url": "https://drive.google.com/drive/folders/…" },
  "adjusters": [
    { "label": "Spool Core designer", "url": "https://…" }
  ],
  "notes": "Optional context for the next bot. Not shown on the phone.",
  "referenceStandard": true
}
```

- `id` stays stable. Updating an entry means editing that object, not adding a second one.
- `fromBot` is the bot that owns the request.
- `requestedAt` is when this latest request was made.
- `latestRequest` is the one line under the links: the last change. Keep it to one short sentence. Longer text is not shown.
- `image` is optional. It is a path relative to this folder, such as `review-images/ridge-test.jpg`. The hub shows it as a thumbnail on the row: about 96px square, rounded corners, the picture contained on a light background. Tapping the thumbnail opens the full image. Leave the field off when there is no photo yet.
- `projectFolder` is the project's top-level Google Drive folder, so the phone can open the whole project directory. Shape: `{ "label": "GridShelf", "url": "https://drive.google.com/drive/folders/…" }`. The hub shows one button, **📁 GridShelf folder**, and it opens in a new tab. Use that top-level folder, not a subfolder that only holds one test. Leave the field off when there is no folder yet.
- `exportUrl` is the fit-test file. A fit-test row is one whose `id` ends in `-test`. That row shows one link, **Fit test file**, to `exportUrl`. Project rows do not end in `-test` (right now `gridshelf-dovetail-shelf` and `spool-core-v40`), so they show the folder and adjusters only.
- `adjusters` is the list of HTML adjuster pages for that project. Each item is `{ "label": "GridShelf designer", "url": "https://…" }`. The hub shows one button per item, **Adjust: GridShelf designer**, and each opens in a new tab. Leave the field off, or use `[]`, when the project has no adjuster.
- `files` stays in the JSON for the next bot. Each item has a short `label` and a `url`, and may include `p1p3mf`, `u1gcode`, and `stl`. The phone does not list those files, and it does not show a separate 3MF or Instructions button. `instructionsUrl` is the test page for the next bot and is not a button on the row. Leave `exportUrl` or `instructionsUrl` as `""` until the file exists.
- `status` is one of `not tested yet`, `in progress`, `ready to test`, `tested ok`, `needs changes`. His phone can change it later.
- `referenceStandard` is true only for the entry other tests should copy. That is the ridge test. Follow its instruction shape: what to print, a picture of the setup, the steps, and what to report back.
- When he exports an archive or a review mark and asks you to apply it for everyone, write the phone status back into this file.
