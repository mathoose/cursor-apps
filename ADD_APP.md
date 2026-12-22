# Add a new app to this home screen

1. Create a folder: `your-app-name/` with `index.html` inside.
2. Add a **180×180 PNG** icon as `your-app-name/app-icon.png`. This file is used by the launcher **and** when users tap **Add to Home Screen** on iPhone — iOS does **not** use SVG for home-screen icons.
3. Optional: keep `app-icon.svg` as design source; rasterize before shipping:

```bash
./scripts/rasterize-app-icon.sh your-app-name
```

4. In `index.html` `<head>`, link the **PNG** (never SVG alone for home screen):

```html
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-title" content="Your App Name" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="theme-color" content="#…" />
<link rel="icon" href="app-icon.png" type="image/png" />
<link rel="apple-touch-icon" href="app-icon.png" />
```

5. Add an entry to **`apps.json`** (name + subtitle for the label under the icon). Seat the new app in **`hive/building.json`** in the same pull request.
6. In `index.html` `<head>`, include the shared back button to the launcher:

```html
<link rel="stylesheet" href="../apps-shell.css" />
```

In your header, add:

```html
<a href="https://mathoose.github.io/cursor-apps/" class="apps-home-back" data-apps-home aria-label="Back to Apps">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
</a>
```

Before `</body>`:

```html
<script src="../apps-backup.js"></script>
<script src="../apps-photo-picker.js"></script>
<script src="../apps-shell.js" defer></script>
```

7. Add the app to **`versions.json`** under `apps` with a starting version, e.g. `"your-app-name": "1 · Jul 1, 2026"`.
8. Open a pull request and squash-merge it yourself. Wait only for checks that have actually started. This repo has no pull_request CI today: if the combined status is pending with zero statuses and mergeable_state is clean after a short wait (~60–90 seconds), merge. Then send Mattheus the live link (`https://mathoose.github.io/cursor-apps/your-app-name/`) and a one-line summary. Do not push the new app straight to `main`, and do not ask Mattheus to merge. The home page lists the folder after that merge.

The launcher lists every folder that contains `index.html`. `apps.json` only customizes the display name.

## Photo picker (gallery + camera)

Whenever an app lets the user add a photo, **always offer both** “Choose from Photos” (gallery) and “Take Photo” (camera). Do not use a single `<input capture="environment">` as the only option.

Include **`apps-photo-picker.js`** (after `apps-backup.js`, before your app script). Styles ship in **`apps-shell.css`**.

**Action sheet** (one tap target, e.g. a photo area or “Add photo” button):

```javascript
AppsPhotoPicker.prompt({
  title: "Add photo",
  multiple: false, // true to allow multi-select from gallery only
  onFiles: function (files) { /* handle File[] */ },
  onInvalid: function () { /* not an image */ }
});
```

**Inline buttons** (two visible buttons):

```html
<button type="button" id="photo-library">Choose from Photos</button>
<button type="button" id="photo-camera">Take Photo</button>
<input type="file" id="photo-library-file" accept="image/*,.heic,.heif" hidden>
<input type="file" id="photo-camera-file" accept="image/*" capture="environment" hidden>
```

```javascript
AppsPhotoPicker.bind({
  libraryInput: document.getElementById("photo-library-file"),
  cameraInput: document.getElementById("photo-camera-file"),
  libraryBtn: document.getElementById("photo-library"),
  cameraBtn: document.getElementById("photo-camera"),
  multiple: false,
  onFiles: function (files) { /* ... */ }
});
```

Gallery inputs may use `multiple` for batch adds; camera stays single-photo.

## Version numbers

All version strings live in **`versions.json`**:

- `launcher` — home screen (`index.html`, `apps.json`, `apps-backup.js`, `apps-shell.*`)
- `apps.<app-id>` — each app folder

Every app that includes `apps-shell.css` / `apps-shell.js` shows its version at the bottom of the screen. The launcher shows `launcher` at the bottom.

The same shell adds a pill **Export** button just above the bottom bar. It must sit in its own row: never on top of tabs, toolbars, or the last row of content. Keep show/hide bars inside `.bottom-dock` / `.bottom-nav` / `.tabbar`, and don’t set `overflow: hidden` on that bar. See the add-app skill.

**When you change something, bump the matching version(s)** in `versions.json` (increment the number and update the date). Use the format `"N · Mon D, YYYY"`.

**End every commit message with the versions that changed**, for example:

```
Versions: launcher 10, adhd-task-tracker 12
```

**Saving data on iPhone:** Use one browser (Safari), normal (not Private) mode, and always the same URL (`mathoose.github.io`).

**Unified backup:** The Apps home screen has **Export all data** / **Import all data**. To include a new app in that bundle:

1. Add `storageKey` (and optional `legacyKeys`) under `backup.apps` in **`apps.json`**.
2. Register the app in **`apps-backup.js`** → `APP_REGISTRY` with `readSlice`, `writeSlice`, `isLegacy`, and `summarize`.
3. In the app’s import handler, accept unified files:

```javascript
var slice = parsed;
if (typeof AppsBackup !== 'undefined' && AppsBackup.isUnifiedBackup(parsed)) {
  slice = AppsBackup.getAppSlice(parsed, 'your-app-id');
  if (!slice) { /* toast: no data for this app */ return; }
}
// then validate and save slice as you do for app-only JSON
```

Per-app **Export JSON** / **Import JSON** can remain; they should accept either shape.
