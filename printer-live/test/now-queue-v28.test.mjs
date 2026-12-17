import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Q = require("../queue.js");
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const ready = read("ready.js"), app = read("app.js"), css = read("styles.css"),
  qtab = read("queue-tab.js"), html = read("index.html");

// Overnight: longest wins, tag overrides, plan start/end
const cands = [{ key: "a", minutes: 60 }, { key: "b", minutes: 500 }, { key: "c", minutes: 0 }];
assert.equal(Q.overnightPick(cands, null).key, "b", "longest queued is overnight pick");
assert.equal(Q.overnightPick(cands, "a").key, "a", "tagged pick wins");
assert.equal(Q.overnightPick(cands, "gone").key, "b", "stale tag falls back to longest");
assert.equal(Q.overnightPick([], null), null);
const evening = new Date(2026, 11, 16, 20, 0).getTime();
const plan = Q.overnightPlan(500, evening);
assert.equal(new Date(plan.startMs).getHours(), 22, "starts tonight 22:00");
assert.equal(plan.endMs - plan.startMs, 500 * 60000, "end = start + duration");
const late = Q.overnightPlan(60, new Date(2026, 11, 16, 23, 30).getTime());
assert.equal(late.tonight, false, "after 22:00 starts now");

// Thin rows / no per-letter wrap
assert.match(css, /\.live-q-row\{display:grid;grid-template-columns:22px 36px minmax\(0,1fr\) auto/, "fixed controls, flexible title");
assert.match(css, /\.live-q-copy b\{[^}]*white-space:nowrap;overflow:hidden;text-overflow:ellipsis;overflow-wrap:normal/, "title ellipsizes, never per-letter");
assert.match(css, /\.live-q-btn\{min-height:26px/, "small buttons");
assert.match(css, /\.qcopy h3\{[^}]*white-space:nowrap/, "queue tab title nowrap");
assert.match(css, /\.oq-toprow\{display:flex/, "compact banner + copy row");
assert.ok(!ready.includes("Copy queue for grokbot</button>"), "copy button shrunk");

// Now hero: latest picture labeled, plate, start/done/%/grams/bar; cards above queue
assert.ok(html.indexOf('id="cards"') < html.indexOf('id="live-queue"'), "Now cards first");
for (const s of ["Latest picture", "Plate preview · no camera picture", "now-progress", "filament", ">Start<", ">Done<"])
  assert.ok(app.includes(s), "now card: " + s);
assert.ok(app.includes("adhesionPhotos"), "start time from started row, not invented");

// Overnight section + moon tag
for (const s of ["Overnight ready", "data-overnight", "overnightHtml", "longest queued"])
  assert.ok(ready.includes(s), "overnight: " + s);

// Queue page organize: drag handle + up/down, online and local, printing locked
for (const s of ["data-oq-drag", "data-q-drag", "data-oq-up", "data-q-up", "data-oq-down", "data-q-down", "live-q-card"])
  assert.ok(qtab.includes(s), "queue tab organize: " + s);
assert.ok(ready.includes('up.closest("#ready-list")'), "queue-tab up/down handled outside ready list");
// reorder logic still commits both ways
const q = Q.normalize({ u1: [{ id: 1 }, { id: 2 }, { id: 3 }] });
Q.move(q, 3, -1); assert.deepEqual(q.u1.map(x => x.id), [1, 3, 2], "up move");
Q.reorder(q, "u1", [2, 1, 3]); assert.deepEqual(q.u1.map(x => x.id), [2, 1, 3], "drag reorder");
console.log("now-queue-v28 ok");
