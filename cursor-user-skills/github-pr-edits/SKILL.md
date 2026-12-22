---
name: github-pr-edits
description: Edit files on GitHub via pull requests — one PR per change round, version bumps for every edited component, squash-merge the PR yourself, then link the PR and end with the version change table. Use when editing a GitHub repository, creating or updating pull requests, pushing branches to GitHub, opening PRs, or when the user asks to change code on GitHub.
---

# GitHub edits (pull request workflow)

Use this skill when making **any code change destined for GitHub**. Do not push directly to the default branch. Do not reuse a branch after its PR has been merged.

## Always merge

**You always merge.** Squash-merge the pull request yourself, in every repository. Do not ask the user to merge, and do not leave the PR open.

- Push the feature branch so the PR exists (`git push -u origin <branch-name>`). Do not push code straight to `main`.
- If any required or started checks are in progress, wait until they succeed, then squash-merge. If checks fail, fix, push, and retry.
- If no check runs have been created and the PR is mergeable, squash-merge. A GitHub combined status of "pending" with zero statuses is not a reason to wait. On cursor-apps, Deploy Pages runs only after merge to main, and this repo has no pull_request CI today.
- Leave the PR open only when you are blocked. Say exactly why (failing checks and which ones, mergeable_state dirty or conflicts and which files if known, draft, or some other concrete blocker).

After the merge, **link the PR** and end with the **version change table** below. Also send the live link and a one-line summary of what changed.

**Exception — 3d print hub data only** (`mathoose/cursor-apps`). 3d Modeler, 3d researcher, Print Idea Bot, and any Cursor agent commit `3d-printing-library/review.json` and linked test files stored in that folder straight to `main`, with no pull request. Validate the JSON, change nothing outside that folder, and do not bump `versions.json` for a data-only commit. Message: `hub data: <entry id> <what changed>`. HTML, CSS, JS, catalog logic, and anything outside that folder still use a pull request, which you squash-merge once it is ready (do not wait on an empty pending status). Full rule: `3d-printing-library/README.md` and `AGENTS.md`.

## Workflow (required)

1. **Branch** — `git checkout <default-branch> && git pull && git checkout -b <branch-name>`
2. **Edit** — Make the smallest correct change. Match existing patterns in the repo.
3. **Version bump** — If the repo tracks versions (see below), bump every component you changed.
4. **Commit** — Clear message; end with `Versions: …` when versions were bumped.
5. **Push the feature branch** — `git push -u origin <branch-name>` (not `main`).
6. **Pull request** — Open a **new** PR to the default branch. One PR per round of work; if the previous PR merged, start a new branch and new PR. On `mathoose/cursor-apps`, file a Hive report with `node scripts/hive-report.js` and put that block at the top of the description. A new app also gets a room in `hive/building.json` in the same pull request.
7. **Merge** — Squash-merge it yourself once it is ready. Do not wait on a pending status with zero checks.
8. **Summarize** — Link the PR, then end your message with the **version change table** (see below).

## Version bumps

Check whether the repo has a version manifest. If it does, bump **every** component whose code you touched — even one-line fixes.

### `mathoose/cursor-apps` (`versions.json`)

Format: `"N · Mon D, YYYY"` (increment **N**, update date).

| You changed… | Bump in `versions.json` |
|--------------|-------------------------|
| `index.html`, `apps.json`, `apps-backup.js`, `apps-shell.js`, `apps-shell.css`, `apps-photo-picker.js` | `launcher` |
| Files inside `habit-journal/` | `apps.habit-journal` |
| Files inside `things-book/` | `apps.things-book` |
| Any other `your-app/` folder | `apps.your-app` (folder name = app id) |

Rules:

- If you change both an app and shared shell files, bump **both** `launcher` and that app.
- New app: add a new `apps.<id>` entry starting at `1 · <today>`.
- Optional: bump `?v=N` on the app’s `app.js` / `styles.css` query string in `index.html` for cache bust on GitHub Pages.

See `ADD_APP.md` and `versions.json` in that repo.

### Other repos

Look for `package.json`, `VERSION`, `CHANGELOG.md`, or similar. Follow the repo’s existing versioning convention. If none exists, note “no version file” in the version change table.

## Version change table (required every turn with code changes)

Always **link the PR**, then end your message with this table:

| PR | Summary | Versions | Live |
|----|---------|----------|------|
| [#N](https://github.com/owner/repo/pull/N) | One line: what shipped | `component` **N** — short note | [Open app](https://example.com/app/) |

### Column rules

1. **PR** — Link to the full GitHub PR URL. One row per PR you merged this turn. Still link it after the merge. Do not list an open PR as if it is waiting for the user. If you are blocked and the PR is still open, one row for that PR and name the blocker in the summary.
2. **Summary** — User-facing outcome (not implementation detail). One short sentence.
3. **Versions** — List every bumped id as `id` **N** with an optional ` — short note`. Use the **new** version number after your edit. If the repo has no version file, write `none`.
4. **Live** — A clickable HTTPS markdown link to each changed app. Do not paste a bare URL as plain text.

If multiple components changed in one PR, list them all in the Versions column.

For cursor-apps, also name the footer string to check (`vN · Mon D, YYYY`) and say to hard-refresh Safari or re-add the app to the Home Screen if the old build sticks.

## Commit message example

```
Fix Things Book import: snapshot iOS gallery files before async processing

Versions: things-book 5
```

## Remind the user

- After you squash-merge, link the PR, send the live link, and end with the version change table. Do not ask him to merge.
- For `mathoose/cursor-apps`: live site is `https://mathoose.github.io/cursor-apps/` (GitHub Pages from **`main`**). App data on device (`localStorage` / IndexedDB) is not affected by deploys. Name the footer string (`vN · Mon D, YYYY`). If the old build sticks, hard-refresh Safari or re-add the app to the Home Screen.

## Do not

- Leave a pull request open when you can merge it, or ask the user to merge. Do not wait on a combined status of "pending" when there are zero statuses and no check runs.
- Push to `main` / the default branch, except the 3d print hub data exception above.
- Skip version bumps for “small” fixes when the repo tracks versions.
- Fold unrelated work into one PR without user approval.
- Reuse a merged branch for new work — create a fresh branch and PR.
- Omit the PR link or the version change table at the end of the turn.
