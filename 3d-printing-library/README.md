# 3d print hub

Phone home screen for designers and downloads. The home tab is a live feed (newest first). Reminders are test prints that were asked for and never marked printed, skipped, or snoozed.

Marks stay on the phone in `localStorage` under `3d-printing-library-v1`. That key is in the unified backup (`apps.json` and `apps-backup.js`).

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
