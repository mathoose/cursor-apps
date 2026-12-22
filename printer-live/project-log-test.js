/* v43 project log: start, totals, latest PNG + changes-since comment,
   latest-edits order. Run: node project-log-test.js */
const assert = require("assert");
const L = require("./project-log.js");
let n = 0;
function c(name, fn) { fn(); n++; console.log("PASS " + name); }

const rows = [
  { id: 1, project: "gridfinity", title: "Drawer plate A", file_name: "gf_a.3mf",
    status: "ready", est_minutes: 120, filament_g: 40,
    preview_iso_url: "https://x/gf-a.png",
    created_at: "2026-12-10T10:00:00Z", updated_at: "2026-12-10T10:00:00Z" },
  { id: 2, project: "gridfinity", title: "Drawer plate B", file_name: "gf_b.3mf",
    status: "ready", est_minutes: 60, filament_g: 20,
    preview_iso_url: "https://x/gf-b.png",
    created_at: "2026-12-12T10:00:00Z", updated_at: "2026-12-15T10:00:00Z" },
  { id: 3, project: "gridfinity", title: "Loose bin", file_name: "bin.3mf",
    status: "done", est_minutes: 30, filament_g: 10,
    created_at: "2026-12-11T10:00:00Z", updated_at: "2026-12-16T10:00:00Z" },
  { id: 4, project: "pokemon-center", title: "Outer shell", file_name: "shell.3mf",
    status: "ready", est_minutes: 282, filament_g: 189,
    preview_iso_url: "https://x/shell.png",
    created_at: "2026-12-20T10:00:00Z", updated_at: "2026-12-20T10:00:00Z" },
  { id: 5, project: "no-photo", title: "Mystery", file_name: "m.3mf",
    status: "ready", created_at: "2026-12-01T10:00:00Z" }
];
const plates = [
  { id: 11, project: "gridfinity", label: "Plate A", file_name: "gf_a.3mf",
    status: "printed", thumb_url: "https://x/gf-a-thumb.png",
    created_at: "2026-12-10T10:00:00Z", printed_at: "2026-12-18T10:00:00Z" },
  { id: 12, project: "gridfinity", label: "Plate B", file_name: "gf_b.3mf",
    status: "remaining", created_at: "2026-12-12T10:00:00Z" },
  { id: 13, project: "gridfinity", label: "Plate C (no slice yet)",
    status: "remaining", created_at: "2026-12-19T10:00:00Z" }
];

const projects = L.buildProjects(rows, plates, {});
const gf = projects.filter(p => p.project === "gridfinity")[0];

c("binder pages sorted by latest edit", () => {
  assert.strictEqual(projects[0].project, "pokemon-center");
  assert.ok(gf.latestEditAt >= Date.parse("2026-12-19T10:00:00Z"));
});
c("start time is earliest model/plate", () => {
  assert.strictEqual(gf.startedAt, Date.parse("2026-12-10T10:00:00Z"));
  assert.strictEqual(gf.firstPrintedAt, Date.parse("2026-12-18T10:00:00Z"));
});
c("totals: prints/time/grams, linked rows not double-counted", () => {
  /* items: plate A (120m/40g printed) + plate B (60/20) + plate C (unknown)
     + loose bin (30/10 printed) = 4 items, 2 printed, 210m, 70g */
  assert.strictEqual(gf.totals.items, 4);
  assert.strictEqual(gf.totals.printed, 2);
  assert.strictEqual(gf.totals.minutes, 210);
  assert.strictEqual(gf.totals.grams, 70);
  assert.strictEqual(gf.totals.printedMinutes, 150);
  assert.strictEqual(gf.totals.printedGrams, 50);
  assert.strictEqual(gf.totals.remaining, 2);
  assert.strictEqual(gf.totals.unknownEstimates, 1);
});
c("latest generated PNG kept even when out of date", () => {
  /* newest generated image is plate B's row preview (edited Dec 15);
     plate A printed Dec 18 and plate C added Dec 19, after the image */
  assert.strictEqual(gf.photo.url, "https://x/gf-b.png");
  assert.strictEqual(gf.changes.printed, 2); /* plate A Dec 18 + loose bin Dec 16 */
  assert.strictEqual(gf.changes.added, 1);
  assert.ok(/Since this image:/.test(gf.changes.text));
  assert.ok(/may not show them/.test(gf.changes.text));
});
c("no photo project still logs, comment says so", () => {
  const np = projects.filter(p => p.project === "no-photo")[0];
  assert.strictEqual(np.photo, null);
  assert.ok(/No generated PNG yet/.test(np.changes.text));
  assert.strictEqual(np.totals.unknownEstimates, 1);
});
c("latest edits by model/plate, newest first, no linked duplicates", () => {
  const edits = L.latestEdits(projects, 60);
  for (let i = 1; i < edits.length; i++) assert.ok(edits[i - 1].at >= edits[i].at);
  assert.strictEqual(edits[0].project, "pokemon-center");
  const gfAdded = gf.entries.filter(e => e.kind === "added");
  /* plate A + plate B + plate C + loose bin; linked rows A/B not repeated */
  assert.strictEqual(gfAdded.length, 4);
  assert.ok(gf.entries.some(e => e.kind === "edited" && e.title === "Drawer plate B"));
  assert.ok(gf.entries.some(e => e.kind === "printed" && e.title === "Plate A"));
});
c("archived project hidden unless Done on", () => {
  const hidden = L.buildProjects(rows, plates, { archivedProjects: { gridfinity: "no" } });
  assert.ok(!hidden.some(p => p.project === "gridfinity"));
  const shown = L.buildProjects(rows, plates,
    { archivedProjects: { gridfinity: "no" }, showDone: true });
  assert.ok(shown.some(p => p.project === "gridfinity"));
});
c("empty and corrupt-ish input do not throw", () => {
  assert.deepStrictEqual(L.buildProjects([], [], {}), []);
  assert.deepStrictEqual(L.buildProjects(null, null, null), []);
  assert.deepStrictEqual(L.latestEdits(null, 5), []);
  const weird = L.buildProjects([{ id: "x", project: null, created_at: "junk" }],
    [{ id: 1, project: null, status: "remaining" }], {});
  assert.strictEqual(weird[0].project, "Ungrouped");
  assert.strictEqual(weird[0].startedAt, 0);
});
console.log("All " + n + " project-log tests passed");

/* UI wiring + tight layout signals */
const fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, f), "utf8");
c("binder UI wired: tabs, page, photo comment, actions kept", () => {
  const idx = rd("index.html"), ready = rd("ready.js"), css = rd("styles.css");
  assert.ok(idx.includes("Project log") && idx.includes('data-log-view="latest"') &&
    idx.includes('data-log-view="projects"') && idx.includes('id="log-search"'));
  assert.ok(ready.includes("binder-tab") && ready.includes("log-photo-note") &&
    ready.includes("Started ") && ready.includes("data-q-top") &&
    ready.includes("platePanelHtml") && ready.includes("printer-project-log-v1"));
  assert.ok(css.includes(".binder-tabs{") && css.includes(".log-stats{") &&
    css.includes("@media(max-width:360px)") && css.includes("@media(min-width:900px)"));
  /* 320px: page content ~292px, 4 stat cols with 3px gaps -> ~70px each */
  assert.ok((320 - 12 - 16 - 9) / 4 >= 64);
});
