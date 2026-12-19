import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = read("app.js"), css = read("styles.css"), ready = read("ready.js"), qt = read("queue-tab.js"), html = read("index.html");

// --- Now tab All / P1P / U1 filter hides the other printer's card ---
assert.match(app, /function applyPrinterFilter\(\)/, "filter applied to the Now panel");
assert.match(app, /panel\.setAttribute\("data-printer-filter", state\.filter \|\| "all"\)/, "panel carries the chosen printer");
const click = app.slice(app.indexOf('document.querySelector("#panel-live .filters")'));
assert.match(click.slice(0, 500), /state\.filter = btn\.getAttribute\("data-filter"\)[\s\S]*applyPrinterFilter\(\);[\s\S]*render\(\);/, "clicking a filter updates the panel attribute");
assert.match(app, /applyPrinterFilter\(\);\s*\n\s*function render/, "attribute set on load");
for (const [f, other] of [["p1p", "u1"], ["u1", "p1p"]]) {
  assert.ok(css.includes('#panel-live[data-printer-filter="' + f + '"] #cards .card[data-printer="' + other + '"]'), f + " hides the " + other + " card");
  assert.ok(css.includes('#panel-live[data-printer-filter="' + f + '"] #live-queue .live-q-card[data-live-printer="' + other + '"]'), f + " hides the " + other + " queue card");
}
assert.ok(!css.includes('[data-printer-filter="all"] #cards'), "All hides nothing");
assert.match(app, /<article class="card' \+ alertClass \+ '" data-printer="/, "cards carry data-printer");
// filter bar exists with all three choices
for (const f of ["all", "p1p", "u1"]) assert.ok(html.includes('data-filter="' + f + '"'), "filter button " + f);

// --- Newest files first ---
const seg = ready.slice(ready.indexOf("/* v37: newest files first."), ready.indexOf("  function visible() {"));
const { newestFirst, projectsNewestFirst } = eval(seg + "; ({ newestFirst, projectsNewestFirst })");
const rows = [
  { id: 1, created_at: "2026-12-11T15:12:00+00:00" },
  { id: 176, created_at: "2026-12-18T23:59:00+00:00" },
  { id: 168, created_at: "2026-12-18T17:51:00+00:00" },
  { id: 4, created_at: "2026-12-11T15:12:00+00:00" },
  { id: 200 },
];
assert.deepEqual(newestFirst(rows).map((r) => r.id), [176, 168, 4, 1, 200], "files newest first, id breaks ties; undated rows last");
assert.equal(rows[0].id, 1, "input not mutated");
const groups = {
  drawer: [{ id: 34, created_at: "2026-12-14T19:46:00+00:00" }],
  "branch-hanger": [{ id: 176, created_at: "2026-12-18T23:59:00+00:00" }],
  "printer calibration": [{ id: 126, created_at: "2026-12-15T22:20:00+00:00" }, { id: 132, created_at: "2026-12-15T22:21:00+00:00" }],
  "plates-only": [],
};
assert.deepEqual(
  projectsNewestFirst(["drawer", "branch-hanger", "printer calibration", "plates-only"], groups, { "plates-only": [{ created_at: "2026-12-16T00:00:00+00:00" }] }),
  ["branch-hanger", "plates-only", "printer calibration", "drawer"],
  "projects ordered by their newest file");
assert.match(ready, /order = projectsNewestFirst\(order, groups, platesBy\);/, "Files projects newest first");
assert.doesNotMatch(ready, /\n    order\.sort\(\);\n/, "Files projects no longer alphabetical");
assert.match(ready, /var loose = newestFirst\(/, "files inside a project newest first");
assert.match(qt, /r\.status === "ready"; \}\)\.sort\(function \(a, b\) \{[\s\S]*return rec\(b\) - rec\(a\)/, "Queue tab Ready to print newest first");

// version
assert.match(html, /build: printer-live-v37/);
console.log("v37 filter + order ok");
