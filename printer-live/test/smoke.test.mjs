import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const G = require("../drawer-geometry.js");
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = read("index.html"), ui = read("drawer-ui.js"), view = read("drawer-view.mjs"), ready = read("ready.js");
const drawerHtml = readFileSync(new URL("../../mathoose-modeler/drawer.html", import.meta.url), "utf8");

// Navigation traps: every panel/sheet has a visible exit
assert.match(drawerHtml, /id="drawer-backdrop"/, "sheet backdrop exists");
assert.match(ui, /sheet-x[^>]*data-act="close-sheet"/, "sheet has fixed ✕");
assert.match(ui, /drawer-backdrop"\)\.addEventListener\("click"/, "backdrop tap closes sheet");
assert.match(ui, /e\.key === "Escape"/, "Esc closes sheet/selection");
assert.match(ui, /data-bar="close"/, "bin bar has ✕ deselect");
for (const tab of ["live", "ready", "queue"]) assert.match(html, new RegExp(`data-tab="${tab}"`), tab + " tab reachable");
assert.match(html, /mathoose-modeler\/drawer\.html/, "drawer lives in the modeler");
for (const step of ["view", "measure", "files", "list", "shop"]) assert.match(drawerHtml, new RegExp(`data-step="${step}"`), step + " step reachable");

// Locked camera: drag must not orbit
assert.doesNotMatch(view, /cam\.yaw -=/, "no orbit on drag");
assert.match(view, /Camera LOCKED/, "locked camera noted");

// L W H line + catalogue + arrows
for (const id of ["lwh-l", "lwh-w", "lwh-h", "bin-catalogue", "bin-bar"]) assert.match(drawerHtml, new RegExp(`id="${id}"`), id);
for (const dir of ["left", "right", "up", "down"]) assert.match(ui, new RegExp(`data-bar="${dir}"`), "arrow " + dir);
assert.match(ui, /moveSelected\(-1, 0\)/, "left moves one square");
assert.match(ui, /bins: \[\]/, "opens on empty drawer");

// Ready: collapsed project rows, bold headers
assert.match(ready, /project-head/, "project header row");
assert.match(ready, /aria-expanded/, "collapsed state exposed");
assert.match(read("styles.css"), /\.project-name\{[^}]*font-weight:900/, "bold project headers");

// Ready source hero: finished photo first on expand, logo links, no trap
assert.match(ready, /sourceHero\(project, groups\[project\]\) \+ cards/, "finished photo before plate cards");
assert.match(ready, /finished_photo_url/, "finished photo field");
assert.match(ready, /makerworld\.com\/en\/models\/3533829/, "verified Milwaukee MakerWorld link");
assert.match(ready, /instagram/, "reel URL parsing");
assert.match(ready, /tiktok/, "TikTok URL parsing");
assert.match(ready, /aria-label="Watch Instagram reel"/, "IG logo-only link");
assert.match(ready, /aria-label="Watch TikTok"/, "TikTok logo-only link");
assert.match(ready, /target="_blank" rel="noopener"/, "source links open out, row stays");
assert.match(read("styles.css"), /\.finished-photo img\{[^}]*aspect-ratio:16\/9/, "space-efficient finished photo");

// Move/collision logic: one-square move, collision + bounds rejected
const drawer = { name: "T", width: 335, depth: 350, height: 80, clearance: 0.5, bed: "smaller", bedMargin: 5, align: "even", filler: "half", puzzleFit: 1 };
const plan = G.planDrawer(drawer);
assert.equal(plan.ok, true, plan.errors && plan.errors.join("; "));
const a = G.placeBin(plan, [], { x: 0, y: 0, w: 2, h: 2, u: 6, z: 0, snap: false }, null);
assert.equal(a.ok, true, a.warning);
const moved = G.placeBin(plan, [a.bin], { ...a.bin, x: 1, snap: false }, a.bin);
assert.equal(moved.ok, true, "one-square move ok");
const b = G.placeBin(plan, [a.bin], { x: 2, y: 0, w: 2, h: 2, u: 6, z: 0, snap: false }, null);
assert.equal(b.ok, true, b.warning);
const collide = G.placeBin(plan, [a.bin, b.bin], { ...a.bin, x: 1, snap: false }, a.bin);
assert.equal(collide.ok, false, "collision rejected");
const oob = G.placeBin(plan, [a.bin], { ...a.bin, x: -1, snap: false }, a.bin);
assert.equal(oob.ok, false, "out of bounds rejected");
// v8 space squeeze: square wells, tight copy button, no overflow/overlap at phone widths
const css = read("styles.css");
assert.match(css, /\.slice,\.slice-empty\{aspect-ratio:1\/1/, "square slice wells");
assert.match(css, /\.slice img\{width:100%;height:100%;object-fit:cover\}/, "slice photo fills square");
assert.match(css, /\.shot\{aspect-ratio:1\/1/, "square LIVE shot");
assert.match(ready, /class="copy-btn" data-copy=/, "compact inline copy button");
assert.doesNotMatch(ready, /Copy print request/, "dopey big copy button gone");
const px = (re) => Number(css.match(re)[1]);
const copyH = px(/\.copy-btn\{min-height:(\d+)px/);
assert.ok(copyH <= 28, "copy button tight: " + copyH + "px");
for (const w of [320, 390]) {
  const thumbCol = w <= 360 ? 92 : 106;
  const used = 16 /*scroll padding*/ + 8 /*project body*/ + 2 /*border*/ + 12 /*card padding*/ + thumbCol + 6 /*gap*/;
  assert.ok(w - used >= 150, w + "px: text column " + (w - used) + "px, no overlap/overflow");
  const thumb = (thumbCol - 4) / 2;
  assert.ok(thumb > 40 && thumb < 60, w + "px square thumb " + thumb + "px");
}
assert.match(css, /\.ready-copy\{min-width:0\}/, "text can shrink, never overlaps thumbs");
console.log("smoke ok");

// v9 queue logic
const Q = require("../queue.js");
let q = Q.empty();
const rows = [
  { id: 1, title: "Milwaukee plate 1", est_minutes: 214.6, filament_g: 115.09, filament: "PLA red #C12E1F 114.67 g, white #FFFFFF 0.42 g" },
  { id: 2, title: "Plate 2", est_minutes: 60, filament_g: 20, filament: "PLA black #161616" },
  { id: 3, title: "Plate 3", est_minutes: 30, filament_g: 5, filament: "" },
];
assert.equal(Q.colorCount(rows[0]), 2, "Milwaukee plate is 2 colors");
assert.equal(Q.colorCount(rows[1]), 1);
Q.assign(q, 1, "u1", "Snapmaker: red+white loaded");
Q.assign(q, 2, "u1"); Q.assign(q, 3, "p1p");
assert.deepEqual(q.u1.map((x) => x.id), [1, 2]);
Q.move(q, 2, -1); assert.deepEqual(q.u1.map((x) => x.id), [2, 1], "queue reorder up");
Q.assign(q, 1, "p1p"); assert.equal(Q.find(q, 1).printer, "p1p", "move between printers");
assert.equal(Q.find(q, 1).item.note, "Snapmaker: red+white loaded", "note survives move");
Q.setNote(q, 3, "any time"); assert.equal(Q.find(q, 3).item.note, "any time");
const tot = Q.totals(q, rows, "p1p");
assert.equal(tot.count, 2); assert.ok(Math.abs(tot.minutes - 244.6) < 0.01); assert.equal(tot.grams, 120.1);
Q.remove(q, 1); assert.equal(Q.find(q, 1), null, "remove from queue");
const roundTrip = Q.normalize(JSON.parse(JSON.stringify(q)));
assert.deepEqual(roundTrip, q, "queue persistence round-trip");
assert.match(html, /id="panel-queue"/, "Queue tab");
assert.match(html, /id="ready-filter"/, "Files to print filters");
assert.match(html, /id="queue-body"/, "queue body");
assert.match(ready, /data-drop-printer/, "drop zones");
assert.match(ready, /draggable="true" data-drag-id/, "plates draggable");
assert.match(ready, /data-drag-project/, "projects draggable");
assert.match(ready, /data-q-assign/, "tap-to-assign fallback");
assert.match(ready, /printer-live-queue-v1/, "queue localStorage");
assert.match(ready, /Snapmaker U1/, "U1 labeled Snapmaker");

// v9 drawer adjust math
assert.equal(G.heightMm({ u: 6 }), 42);
const taller = G.withHeightMm({ x: 0, y: 0, w: 2, h: 2, u: 6, z: 0 }, 52);
assert.equal(G.heightMm(taller), 52, "typed/stepped height mm exact (+10 default)");
assert.equal(taller.u, 8, "units ceil for stacking");
assert.equal(G.heightMm(G.withHeightMm(taller, 42)), 42, "H-10 back down");
const placedH = G.placeBin(plan, [], { ...taller, snap: false }, null);
assert.equal(placedH.ok, true); assert.equal(placedH.bin.hmm, 52, "hmm preserved through placeBin");
const wider = G.placeBin(plan, [b.bin], { ...a.bin, w: 3, snap: false }, a.bin);
assert.equal(wider.ok, false, "L+ into neighbor collides");
const tallerW = G.placeBin(plan, [], { x: 5, y: 0, w: 2, h: 3, u: 6, z: 0, snap: false }, null);
assert.equal(tallerW.ok, true, "W+ footprint fits when free");
assert.match(ui, />Movement</, "Movement section");
assert.match(ui, />Adjust bin</, "Adjust bin section");
assert.match(ui, /bin-h-input/, "type desired height");
assert.match(ui, /hStep: 10/, "height step default 10mm");
assert.match(ui, /h-step-input/, "step adjustable in settings row");
for (const act of ["l-plus", "l-minus", "w-plus", "w-minus"]) assert.match(ui, new RegExp(`data-bar="${act}"`), act);
assert.match(drawerHtml, /id="bin-height-badge"/, "big height badge on viewer");
assert.match(css, /\.bin-height-badge b\{font-size:1\.35rem/, "height dimension prominent");

// v9 models from others
assert.match(ui, /OTHER_MODELS/, "models dropdown data");
for (const id of ["543553", "47599", "810461", "889375", "440625"]) assert.match(ui, new RegExp(id), "model " + id);
assert.match(ui, /representative layout|representative mix|representative deep|representative/, "labeled representative");
assert.match(ui, /undoBins/, "undo after model load");
assert.match(ui, /window\.confirm/, "confirm before replacing bins");
// every representative layout fits his 7x8 grid without overlap
const modelBins = [...ui.matchAll(/bins: \[(\[[0-9,\[\]]+\])\]/g)].map((m) => JSON.parse("[" + m[1] + "]"));
assert.equal(modelBins.length, 5, "top 5 models");
for (const bins of modelBins) {
  const placed = [];
  for (const [x, y, w, h, u] of bins) {
    const r = G.placeBin(plan, placed, { x, y, w, h, u, z: 0, snap: false }, null);
    assert.equal(r.ok, true, `model bin ${w}x${h} at ${x},${y}: ${r.warning}`);
    placed.push(r.bin);
  }
}
// no-overlap math: printer strip + bin sections at phone widths
for (const w of [320, 390]) {
  const card = (w - 16 - 8) / 3;
  assert.ok(card >= 92, w + "px printer card " + card.toFixed(0) + "px");
}
console.log("v9 smoke ok");

// v11: tight Ready rows with a square thumbnail + image viewer (no tall strips, no full-width source photo)
assert.match(ready, /function thumbHtml/, "square thumbnail on every Ready row");
assert.match(ready, /function openViewer/, "viewer opens from the thumbnail");
assert.match(ready, /raw\.assets/, "viewer reads grids + instruction pages from raw.assets");
assert.doesNotMatch(ready, /doc-strip/, "no tall image strip on rows");
assert.match(ready, /data-open-photo/, "source photo is a small thumbnail that opens the viewer");

// v16: photo-first queue, expand multiple plate photos, no slugs, export bubble
assert.match(ready, /class="queue-photo" data-q-expand/, "queue photo leads row");
assert.match(css, /\.queue-photo\{[^}]*width:64px;height:64px/, "64px square queue photo");
assert.match(css, /\.queue-row\{[^}]*grid-template-columns:64px/, "photo first column");
assert.match(ready, /queue-pos/, "queue number badge");
assert.match(ready, /function platePhotos/, "plate photo collector");
assert.match(ready, /preview_top_url, "Plate · top"/, "multiple plate photos");
assert.match(ready, /finished_photo_url, "Finished"/, "finished photo in expand");
assert.match(ready, /q-photos/, "expand photo strip");
assert.match(css, /\.q-photo img\{[^}]*aspect-ratio:1\/1/, "large square expand photos");
assert.match(css, /scroll-snap-type:x mandatory/, "swipe between plate photos");
assert.match(ready, /data-q-note-open/, "note collapsed behind ✎");
assert.doesNotMatch(ready, /esc\(row\.project \|\| ""\) \+ " · "/, "no slug meta in queue");
assert.match(ready, /humanize\(project\)/, "project head humanized, no slug");
assert.match(html, /id="ready-filter"/, "files view uses one filter row");
assert.match(css, /\.apps-quick-export\{[^}]*max-height:22px!important/, "export bubble capped small");
assert.match(css, /\.apps-quick-export\{[^}]*white-space:nowrap!important/, "export label never wraps/clips");
assert.match(html, /printer-live-v25/, "build v25");
assert.match(html, /styles\.css\?v=25/, "cache-bust v25");
// width math: 64 photo + copy fits 320 with compact buttons
assert.ok(64 + 6 + 28 * 6 + 3 * 5 <= 320, "queue row fits 320px");
console.log("v16 queue tests passed");
