---
name: app-hive
description: File a Hive report on every cursor-apps pull request, seat a new app in a Hive room in that same pull request, and close a Hive note by naming its id. Use when opening or updating a mathoose/cursor-apps pull request, adding an app, or answering a pasted Hive note.
---

# Hive reports and rooms

Use this skill for every pull request in `mathoose/cursor-apps`.

## Every pull request files a report

After the pull request exists, file the Desk report and put the same block at the top of the pull request description.

```bash
node scripts/hive-report.js \
  --title "Hive v1: rooms, notes, and desk" \
  --changed "What changed in the app." \
  --footer "Hive v1 · Dec 22, 2026" \
  --needs-you ""
node scripts/hive-report.js --pr 538
node scripts/hive-report.js --check
```

- `--changed` says what changed in the app. Do not quote what an app holds, and do not put work data in the report.
- `--needs-you` is only for something waiting on Mattheus. Leave it empty when nothing is waiting. Do not write merge there when you are merging the pull request yourself.
- `--footer` is the version string he should see on his phone.
- `--note n-4k2p9` when the pull request does a pasted Hive note. The Hive closes that note when it reads the report.
- The script writes its own entry at the top of `project-hub/feed.json` and leaves every other line as it was. Bump `project-hub` in `versions.json` when the feed changes.

Paste the printed block at the top of the pull request description.

## A new app gets a room

When you add an app, seat it in `hive/building.json` in the same pull request. Put it with its neighbours. Do not add a room for one app. Keep the file hand-formatted, one room and one seat per line.

## Pasted notes and layouts

A note he pastes starts with `Hive notes for mathoose/cursor-apps` and carries ids like `n-4k2p9`. Do the note, then name that id on the report.

A layout he pastes starts with `Hive layout from my phone`.

## First ship vs next ship

The first Hive pull request builds Rooms, Notes, the Desk, the home-screen Rooms view, and this report path. Named agents with their own desks are the next pull request. Do not build that staff list until he asks.
