import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const G = require("../drawer-geometry.js");
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = read("index.html"), ui = read("drawer-ui.js"), view = read("drawer-view.mjs"), ready = read("ready.js");

// Navigation traps: every panel/sheet has a visible exit
assert.match(html, /id="drawer-backdrop"/, "sheet backdrop exists");
assert.match(ui, /sheet-x[^>]*data-act="close-sheet"/, "sheet has fixed ✕");
assert.match(ui, /drawer-backdrop"\)\.addEventListener\("click"/, "backdrop tap closes sheet");
assert.match(ui, /e\.key === "Escape"/, "Esc closes sheet/selection");
assert.match(ui, /data-bar="close"/, "bin bar has ✕ deselect");
for (const tab of ["live", "ready", "drawer"]) assert.match(html, new RegExp(`data-tab="${tab}"`), tab + " tab reachable");
for (const step of ["view", "measure", "files", "list"]) assert.match(html, new RegExp(`data-step="${step}"`), step + " step reachable");

// Locked camera: drag must not orbit
assert.doesNotMatch(view, /cam\.yaw -=/, "no orbit on drag");
assert.match(view, /Camera LOCKED/, "locked camera noted");

// L W H line + catalogue + arrows
for (const id of ["lwh-l", "lwh-w", "lwh-h", "bin-catalogue", "bin-bar"]) assert.match(html, new RegExp(`id="${id}"`), id);
for (const dir of ["left", "right", "up", "down"]) assert.match(ui, new RegExp(`data-bar="${dir}"`), "arrow " + dir);
assert.match(ui, /moveSelected\(-1, 0\)/, "left moves one square");
assert.match(ui, /bins: \[\]/, "opens on empty drawer");

// Ready: collapsed project rows, bold headers
assert.match(ready, /project-head/, "project header row");
assert.match(ready, /aria-expanded/, "collapsed state exposed");
assert.match(read("styles.css"), /\.project-name\{[^}]*font-weight:900/, "bold project headers");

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
console.log("smoke ok");
