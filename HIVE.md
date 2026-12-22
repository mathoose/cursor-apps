# Hive handoff

This is the write-up for the cursor-apps agent. Mattheus is handing the Hive to that agent. Build it in this repo. Do not copy the work hive from his work PC. That page is a different thing: it tracks work agents, mail, and lot files, and none of that belongs in this public repo.

The first ship is the Hive in this repo: `hive/`, the home-screen Rooms view, `scripts/hive-report.js`, and the app-hive skill. A first unpublished build lived only on the work PC, on the local branch `hive-rooms-notes-reports`, which was never pushed. That branch is far behind `main` and it also carries Tracker Viewer changes. Do not merge that branch. Rebuild on current `main`. Use the notes below as the spec.

## What he asked for

One app where he looks over every cursor app at once.

- **Rooms.** Every app sits in a room. He can move an app, and add, rename, reorder, or remove a room. The layout every device starts from is `hive/building.json`.
- **Archive.** Archiving an app takes it off the home screen. He can put it back. `launcherHidden` in `apps.json` still archives an app on every device. An archive he does on one phone stays on that phone.
- **Notes.** He leaves a note on an app, or a general note. **Copy for agent** copies it with its id. The report on the pull request that does the note names that id, and the Hive closes the note.
- **Desk.** A short report comes back with every pull request: what changed, what is waiting on him, and the footer to check on his phone. The report is an entry in `project-hub/feed.json`, and the same text goes at the top of the pull request description.
- **Home screen.** A Rooms view groups the apps under the Hive's room names. One grid is still what opens first. An app archived in the Hive is hidden on that phone.

He chose this first ship, and he chose the next one separately. The next pull request, after the first Hive ship is merged, is a staff list of named agents by job, each with its own desk. Do not build that in the first pull request.

## What the first ship contains

1. A new app in `hive/`: Rooms, Notes, and the Desk. Phone layout and a desktop layout from 900 px. Icons are inline SVG, drawn the way Project Hub draws them. No emoji icons and no raster icon images.
2. `hive/building.json`, formatted by hand, one room and one seat per line. Every app in `apps.json` has a room. The starting rooms from the unpublished build were Daily, Home & food, Philly & trips, Media, 3D printing, Sports & games, and Work & tools. Seat each app with its neighbours. Do not add a room for one app.
3. The home screen reads that file for the Rooms view, and hides an app the Hive archived on that phone. The grid stays the view that opens first.
4. `scripts/hive-report.js`. It files the report, prints the block for the pull request description, writes the pull request number on the report, and checks the feed. It writes its own entry and leaves every other line of the feed as it was. The feed is restyled by other agents from time to time, so the script follows the form the file is already in.
5. A skill, `cursor-user-skills/app-hive/SKILL.md`, and a line in `AGENTS.md`, the add-app skill, and the pull-request skill: every pull request files a report, and a new app gets a room in the same pull request.
6. The Hive on the home screen, with its version in `versions.json`. Bump `launcher` too, because the home screen changes. Use the next numbers after whatever `main` has on the day you ship. Do not reuse 97 and 1 from the unpublished build. The date is the day the pull request opens.

The Tracker Viewer changes on the old branch are a separate job. Leave them out of the Hive pull request unless he asks for them.

## How he uses it

He opens the Hive on his phone. He sorts apps, archives one, or writes a note. **Copy for agent** is what he pastes into a chat. The chat does the note and files the report. He reads the report on the Desk, including what is waiting on him.

A note he pastes starts with `Hive notes for mathoose/cursor-apps` and carries ids like `n-4k2p9`. A layout he pastes starts with `Hive layout from my phone`.

## Rules that stay

- The repo is public. A report, a test, and a commit message say what changed in the app. They do not quote what an app holds, and they hold no work data.
- Every pull request is opened from a branch and squash-merged. Do not push to `main`.
- The report's Needs you line is only for something waiting on him. Do not write "merge" there when you are merging it yourself.
- Project Hub reads the same feed. A report is one more entry at the top. Project Hub already opens as a list of titles and dates.

## Done when

The Hive is on the home screen, a new pull request shows its report on the Desk, a copied note can be answered, and an archived app is off the home screen on that phone. Tell him the footer strings to check, and to hard-refresh Safari or re-add the app to the Home Screen if the old build sticks.
