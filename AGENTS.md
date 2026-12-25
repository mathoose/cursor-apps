# Agent instructions (cursor-apps)

## Style spec (read before editing any web app)

Before creating or editing any web app in `mathoose/cursor-apps`, read [`style-lab/STYLE-SPEC.md`](style-lab/STYLE-SPEC.md) first and enforce its locked principles and tokens. Re-export that file from Style Lab (**Export STYLE-SPEC.md**) when the active look, ♥s, or comments change.

## Top-line app rule (Mattheus, 2026-12-12) — read first

Top and bottom bars must never cover app content/context. Every app: back-to-main-page control, Export, and visible version always accessible and never overlapping content, sheets, or each other; content gets safe padding/clearance for fixed bars, and tests assert no covered buttons at phone widths (320/390px) in every state (sheet open/closed, popups). Minimal empty space: captions beside titles, grids fill full width, squeeze rows/bars/cards by default, never overlap/clip, no round bubbles.

## White-page prevention (Printer Live v17, 2026-12-13) — read before shipping any app

Printer Live opened to a white page on Mattheus's phone while every asset
returned 200 and logic tests passed: ten parser-blocking scripts (a CDN
script plus a 154KB shared backup script) sat before first paint, there was
no static fallback, and several `localStorage` reads trusted parsed JSON to
be the right shape (`localUpdates().map` threw on a non-array). A throw or a
slow script therefore blanked the whole app with no error and no escape.

Rules for every app update:

- **First paint never waits on JS.** Inline critical CSS (background, ink)
  and a visible boot fallback with a Reload button in the static HTML;
  hide it only when the app actually boots. Defer every `src` script
  (CDN included) so a slow/failed script cannot white-screen the page.
- **Capture boot errors** (`window` error listener + timeout) and surface
  them in the fallback instead of failing silently.
- **Never trust stored shape.** `JSON.parse` success is not a type check:
  guard arrays/objects/entries from `localStorage` before `.map`/`.filter`.
- **Isolate sections.** One view's paint throw must not blank siblings;
  wrap render/paint entry points and leave a visible message in that section.
- **Boot smoke with a real DOM host** before shipping: load the page's
  scripts in order against the real HTML (jsdom or browser), with empty
  storage, corrupt/legacy storage shapes, and offline data; assert the
  header/first card actually rendered and no script threw. String-matching
  smoke tests alone missed this class twice (Style Lab v19/v25, Printer v17).
- **Align version signals** (build comment, cache-bust `?v=`, registry)
  and fetch every asset URL the new index references, asserting 200.

## 3D printing hubs: batched updates by Printer Hub (Mattheus, 2026-12-25)

Modeling, slicing, and printing bots (`Modeler #1`, `Modeler #2`, `Gridfinity Modeler`, `Printer Control`, `Printer Files`, `3d researcher`, `Hueforge`, and similar) must **not** run inline 3D Printing Hub updates during modeling, revisions, or printing. That means no repo clone, no pull request, and no Drive or Supabase sync in those runs.

Whenever a bot creates or updates a 3D printing project, it appends one compact JSON line to `/workspace/printer-hub-feed/pending-sync.jsonl` on the box:

```json
{"ts": "<ISO-8601>", "project": "<name>", "dir": "/workspace/<project-dir>", "bot": "<bot-name>", "status": "draft|final|printed", "notes": "<short summary>"}
```

`@Printer Hub` runs a scheduled routine three times a day (12:00 PM, 5:00 PM, and 10:00 PM ET). It reads `/workspace/printer-hub-feed/pending-sync.jsonl`, batches every pending project into **one** pull request in `mathoose/cursor-apps` (plus Drive and Supabase sync), merges that PR once checks pass, and clears the processed entries from the queue.

Keep the two-stage preview rule. Draft design edits stay off the live hubs. On the first go and on every geometry edit, write the STL and the three fast unsliced CAD previews only. Do not slice, do not render G-code grids, and do not treat a draft as a finished hub project until Mattheus approves the geometry and explicitly says to slice. After that, slice once and use the fast 2-panel preview. The 21-panel sliced contact sheets stay off by default and are opt-in on the final render. Exact steps: [3d-printing-library/HOW-TO-UPDATE.md](3d-printing-library/HOW-TO-UPDATE.md).

## Merge your own pull request

After you open or update a cursor-apps pull request, squash-merge it yourself. Do not ask Mattheus to merge.

If any required or started checks are in progress, wait until they succeed, then squash-merge.

If checks fail, fix, push, and retry. Do not leave the failed PR for Mattheus.

This repo has no pull_request CI today. Deploy Pages runs only after merge to main. GitHub combined status is "pending" when there are zero statuses — that is not a reason to wait. If mergeable_state is clean (or the PR is mergeable) and no check runs have been created after a short wait (~60–90 seconds), squash-merge.

Never end a run with your PR still open unless you are blocked. If blocked, say exactly why (failing checks and which ones, mergeable_state dirty / conflicts and which files if known, draft, or some other concrete blocker). Then keep going until it is merged or the blocker is clearly reported.

Exception unchanged: 3d print hub data-only edits to files inside `3d-printing-library/` (`review.json` and linked test files or exports in that folder) go straight to `main`, with no pull request and no `versions.json` bump. Commit message: `hub data: <id> <what changed>`. Modeling, slicing, and printing bots do not make those edits inline; `@Printer Hub` applies them in the scheduled batch. HTML, CSS, JS, catalog, and feature work still uses a pull request, which you merge once ready.

Instructions for Cloud Agents and other automated contributors working in this repo.

**Cursor user skills:** install to `~/.cursor/skills/` with the scripts below. They auto-apply in matching tasks, not for unrelated local work.

| Skill | Install | When it applies |
|-------|---------|-----------------|
| [github-pr-edits](cursor-user-skills/github-pr-edits/SKILL.md) | [`scripts/install-github-pr-edits-skill.sh`](scripts/install-github-pr-edits-skill.sh) | PRs, pushes, repo changes on GitHub |
| [add-app](cursor-user-skills/add-app/SKILL.md) | [`scripts/install-add-app-skill.sh`](scripts/install-add-app-skill.sh) | Creating a new app, scaffolding app folders, home-screen icon setup |
| [app-hive](cursor-user-skills/app-hive/SKILL.md) | [`scripts/install-app-hive-skill.sh`](scripts/install-app-hive-skill.sh) | Every pull request files a Hive report; a new app gets a room in the same pull request |
| [icon-redesign](cursor-user-skills/icon-redesign/SKILL.md) | [`scripts/install-icon-redesign-skill.sh`](scripts/install-icon-redesign-skill.sh) | Redesigning Home Screen icons — Current vs tone/PixelPot/DayCity/Passage export before any PR |
| [mobile-canvas-plot-inspect](cursor-user-skills/mobile-canvas-plot-inspect/SKILL.md) | [`scripts/install-mobile-canvas-plot-inspect-skill.sh`](scripts/install-mobile-canvas-plot-inspect-skill.sh) | Canvas plot press-and-hold scrub, tooltips, crosshairs (especially Habit Journal Stats plot) |

## Pull requests

**Create a new PR for each round of changes** (do not reuse a branch after its PR has been merged).

**Open a pull request for code.** Do not push code or layout straight to `main`. Push the feature branch and open the PR.

**Squash-merge it yourself.** Follow [Merge your own pull request](#merge-your-own-pull-request) at the top of this file. Wait only for checks that have actually started. This repo has no pull_request CI today. Deploy Pages runs only after merge to main. A GitHub combined status of "pending" with zero statuses is not a reason to wait: if mergeable_state is clean (or the PR is mergeable) and no check runs exist after about 60–90 seconds, squash-merge. If checks fail, fix, push, and retry. Do not ask Mattheus to merge, and do not end the turn with the PR still open unless you are blocked and have said exactly why. After the merge, send Mattheus the live GitHub Pages link and a one-line summary of what changed.

**Exception — 3d print hub data only.** `@Printer Hub` (and a Cursor agent doing a data-only hub edit that is not part of a modeling, slicing, or printing run) commits Review-list data straight to `main`, with no pull request. Modeling, slicing, and printing bots do not clone the repo or push Review-list data during those runs; they append a line to `/workspace/printer-hub-feed/pending-sync.jsonl` instead. The exception is only files inside `3d-printing-library/`: `review.json` (add, update, or status change) and test files or exports stored in that folder and linked from an entry. Validate `review.json` as JSON before pushing. Change nothing outside that folder. Do not bump `versions.json` on these commits, unless the page shows a data date that has to move. Commit message: `hub data: <entry id> <what changed>`. HTML, CSS, JS, catalog logic, version bumps for features, and anything outside that folder still need a pull request, which you squash-merge once it is ready (do not wait on an empty pending status). Details: [3d print hub](#3d-print-hub) and `3d-printing-library/README.md`.

At the **end of every turn** where code changed, include a **PR summary table** like this:

| PR | Summary | Versions |
|----|---------|----------|
| [#42](https://github.com/mathoose/cursor-apps/pull/42) | Short description of what changed | habit-journal **10**, launcher **11** |

### Table rules

1. **PR column** — PR number only, as a markdown link to the full GitHub URL (`https://github.com/mathoose/cursor-apps/pull/N`). One row per pull request you merged this turn. If a PR is still open, include it only when you are blocked, and say the blocker in the summary. Do not list an open PR as if it is waiting for Mattheus.
2. **Summary column** — One short line: what shipped (not implementation detail). If the row is a blocked PR, name the blocker.
3. **Versions column** — Every app or component whose version changed in `versions.json`, using the format `app-id **N**` (bold the version number). Include `launcher` when the home screen / shared shell changed. Use the post-merge version the user should see at the bottom of each app.

### Also do on every code change

- Bump matching entries in **`versions.json`** (`"N · Mon D, YYYY"`).
- End commit messages with `Versions: …` listing what changed.
- Push the **feature branch** (not `main`) and create/update the PR before finishing the turn.
- Squash-merge the PR yourself once it is ready (see the rule at the top). Then send Mattheus the live GitHub Pages link and a one-line summary of what changed. Do not leave it open for Mattheus.

## The Hive

The Hive is `hive/`: rooms, an archive that takes an app off the home screen on that phone, notes he copies for an agent, and a Desk report on Project Hub with every pull request. Every pull request files a report with `node scripts/hive-report.js`, and a new app gets a room in `hive/building.json` in the same pull request. Named agents with their own desks are the next pull request. Spec: [HIVE.md](HIVE.md). Skill: [app-hive](cursor-user-skills/app-hive/SKILL.md).

## Icon redesigns

When the user asks to **redesign** app icons: follow [docs/ICON_REDESIGN.md](docs/ICON_REDESIGN.md) and the **icon-redesign** skill. Generate four style options, run `./scripts/export-icon-style-options.sh`, attach the comparison PNG, and **do not open a PR** until they pick. `icon-options/` is gitignored.

## Version numbers

See [ADD_APP.md](ADD_APP.md#version-numbers). All display versions live in `versions.json`.

## Deploy model

- Live site: `https://mathoose.github.io/cursor-apps/` (GitHub Pages from **`main`**).
- Habit data and other app data stay on the user's phone (`localStorage`); app updates do not erase it.
- **Pages source must be GitHub Actions** (Settings → Pages → Build and deployment → Source: **GitHub Actions** → workflow **Deploy Pages**). Legacy “deploy from branch” conflicts with the Actions workflow and can wedge deploys.

## Quick export line

`apps-shell.js` pins an Export pill above the bottom bar on every app. It must not cover tabs, toolbars, or page content. Follow the **add-app** skill when adding or moving bottom chrome.

## UX changes — confirm first

Before **removing or simplifying** an existing user-facing interaction (tap cycles, states like yes/no/in-progress, tabs, labels), **ask the user to confirm**. Do not skip steps in multi-state flows (e.g. yes/no **ongoing** ◐ → ✓ → ✗) unless they explicitly request a shorter flow.

## Habit Journal — syntax check

After editing `habit-journal/index.html`, run `./scripts/verify-habit-journal-js.sh` before pushing. A syntax error in the inline script blanks the entire app.

## Cursor Cloud specific instructions

The apps are static HTML. There is no package install. Node and Python 3 are already on the image.

On boot, `start` serves this repository at http://127.0.0.1:8080/ (launcher at `/`, each app at `/<folder>/`). The home screen uses `apps.json` when the GitHub contents API is unreachable.

After editing `habit-journal/index.html`, run `./scripts/verify-habit-journal-js.sh` before pushing. A syntax error in the inline script blanks the entire app.

## Local Events — calendar files

`things-to-do/` is **Local Events**. After editing `things-to-do/events.json`, run `node things-to-do/build-ics.js` and commit `things-to-do/ics/`. The app links to those https `.ics` files so iPhone adds them as calendar events. Do not use `webcal:` links; those subscribe a calendar instead. `node things-to-do/build-ics.js --check` fails if they are stale.

## Coffee & Drinks map (canonical)

**Philly Dates** and **Coffee Map** are launcher-hidden (archived). Do not bump or edit them for map/pin work unless the user asks to un-archive.

- **App:** `coffee-drinks-map/`
- **Catalogs:** `coffee-drinks-map/drinks.json`, `coffee-drinks-map/coffee.json`
- **Pin/address/hours tooling:** `philly-dates/sync-google-locations.js`, `sync-google-addresses.js`, `fetch-google-hours.js` (they write the coffee-drinks catalogs), `scripts/align-all-map-pins.sh`, `scripts/sync-drink-catalog-locations.sh`
- **Docs:** `coffee-drinks-map/LOCATIONS.md`

## 3d print hub

`3d-printing-library/` is the phone hub. Home is a live feed. Reminders are test prints that were requested and never marked. Marks live in `localStorage` key `3d-printing-library-v1` (included in the unified backup).

When a model is added, `@Printer Hub` puts it in `3d-printing-library/catalog.js` during the scheduled batch and sets `testPrint` if someone should print it and report back. Modeling, slicing, and printing bots queue the project in `/workspace/printer-hub-feed/pending-sync.jsonl` and do not edit the catalog themselves. To hide a project for everyone, set `archivedAt` or `archived: true` from their exported archive list.

Always link the Google Drive files in the reply and on the hub card: the folder, each file to print, and the explainer. The explainer is the instruction sheet. A GitHub path is not a substitute when the file is on Drive. Drive uploads for a project happen in the Printer Hub batch, not during modeling, revisions, or printing.

Bot requests that he still has to review go in `3d-printing-library/review.json`. Add or update one object in `entries` (`id`, `title`, `fromBot`, `requestedAt`, `latestRequest`, `status`, `exportUrl`, `instructionsUrl`, `notes`, `referenceStandard`). Leave a URL as `""` until the file exists. The ridge test is the reference standard: match its instruction shape.

**Who pushes Review data straight to `main`:** `@Printer Hub` during the scheduled batch, and a Cursor agent doing a data-only hub edit that is not part of a modeling, slicing, or printing run. Modeling, slicing, and printing bots do not push that data inline. No pull request for that data. Commit only files inside `3d-printing-library/` (`review.json` and linked test files or exports kept in this folder). Check that `review.json` is valid JSON, leave every other folder alone, and do not bump `versions.json` unless a data date on the page has to move. Message: `hub data: <entry id> <what changed>`. A change to HTML, CSS, JS, `catalog.js`, or a feature version still goes through a pull request, which you squash-merge once it is ready (see the rule at the top of this file), then send Mattheus the live link and a one-line summary. Full rules: `3d-printing-library/README.md`.

## Guest Books — daily tracker (grokbot)

Mattheus only listens on Libby, Hoopla, or Spotify. Before adding a book to
`guest-books/books.json`, verify its **audiobook** on at least one of the
three — format explicitly verified (OverDrive `type.id`=audiobook and
owned at freelibrary, Hoopla kind=AUDIOBOOK, Spotify actual audiobook) —
and record only verified ids/links (`libby.audiobook`,
`hoopla.audiobook` title id, `spotify.url`). Ebook-only never counts and
never gets a bubble. No verified audiobook = not in
the main list (app files it under collapsed Audiobook not available). Hoopla links must
be `https://www.hoopladigital.com/title/<id>` (universal link, opens the
app) — never `/search` (opens browser) or `hoopla://`. Full rules:
`guest-books/DAILY-UPDATE.md`.
## SVG images + desktop (Mattheus, 2026-12-16)
Icons, previews and diagrams in every app are inline SVG (scalable, crisp phone→desktop) — no emoji icons, no raster icon/preview images; raster only for real photos. Every app gets a responsive desktop layout (max-width container, multi-column/larger cards ≥900px) as well as tight phone layout, tested at 320/390px and 1280px with no overlap.
