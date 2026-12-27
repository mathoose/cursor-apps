import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { buildProject3mf } from "../drawer-mesh.mjs";

const require = createRequire(import.meta.url);
const L = require("../gf-logic.js");

assert.equal(L.GRID_STEP, 1);
assert.equal(L.bedMm("P1P"), 256);
assert.equal(L.bedMm("U1"), 270);
assert.equal(L.wholeCell(1.5, 6).ok, false);
assert.match(L.wholeCell(0.5, 6).error, /whole grid cells/);
assert.equal(L.wholeCell(2, 5).value, 2);
assert.equal(L.wholeCell(6, 5).ok, false);
assert.equal(L.wholeCell(6, 6).ok, true);

const one = L.addPlateBin([], { grid_x: 1, grid_y: 1, height_mm: 42 }, "P1P");
assert.equal(one.ok, true, one.error);
assert.equal(one.bin.x, 1);
assert.equal(one.bin.y, 1);
assert.equal(one.bin.twoTone, false);
assert.deepEqual(L.plateBinSize(one.bin), { w: 41.5, d: 41.5 });

const two = L.addPlateBin(one.bins, { grid_x: 2, grid_y: 1, height_mm: 42, divX: 1, divY: 0, divHeightPct: 50 }, "P1P");
assert.equal(two.ok, true, two.error);
assert.equal(two.bin.x, 43);
assert.equal(two.bin.divX, 1);
assert.equal(two.bin.divHeightPct, 50);
assert.equal(L.plateHits(two.bins, { x: two.bin.x, y: two.bin.y, w: 83.5, d: 41.5 }, two.bin.id), false);

const crash = L.tryMovePlateBin(two.bins, two.bin.id, one.bin.x, one.bin.y, "P1P");
assert.equal(crash.ok, false);
assert.match(crash.error, /overlap/);
assert.equal(crash.bins[1].x, 43);

const slide = L.tryMovePlateBin(two.bins, two.bin.id, 43, 80, "P1P");
assert.equal(slide.ok, true, slide.error);
assert.equal(slide.bins[1].y, 80);

const off = L.tryMovePlateBin(two.bins, one.bin.id, -40, 500, "P1P");
assert.equal(off.ok, true, off.error);
assert.equal(off.bins[0].x, 1);
assert.ok(off.bins[0].y + 41.5 <= 255);

const grow = L.tryUpdatePlateBin(two.bins, one.bin.id, { grid_x: 2 }, "P1P");
assert.equal(grow.ok, true, grow.error);
assert.equal(grow.rotated, true);
assert.equal(grow.bin.grid_x, 1);
assert.equal(grow.bin.grid_y, 2);

const taller = L.tryUpdatePlateBin(two.bins, two.bin.id, { height_mm: 63, divY: 2 }, "U1");
assert.equal(taller.ok, true, taller.error);
assert.equal(taller.bin.height_mm, 63);
assert.equal(taller.bin.divY, 2);

const half = L.addPlateBin(two.bins, { grid_x: 1.5, grid_y: 1, height_mm: 42 }, "U1");
assert.equal(half.ok, false);

const wide = L.addPlateBin([], { grid_x: 6, grid_y: 1, height_mm: 42 }, "P1P");
assert.equal(wide.ok, false);
const wideU = L.addPlateBin([], { grid_x: 6, grid_y: 1, height_mm: 42, twoTone: true }, "U1");
assert.equal(wideU.ok, true, wideU.error);
assert.equal(wideU.bin.twoTone, true);

const stripped = L.sanitizePlate(wideU.bins, "P1P");
assert.equal(stripped.bins.length, 0);
assert.equal(stripped.dropped, 1);

const tone = L.addPlateBin([], { grid_x: 2, grid_y: 2, height_mm: 42, twoTone: true }, "U1");
const offTone = L.sanitizePlate(tone.bins, "P1P");
assert.equal(offTone.bins.length, 1);
assert.equal(offTone.bins[0].twoTone, false);
assert.equal(offTone.strippedTone, true);
const kept = L.sanitizePlate(tone.bins, "U1");
assert.equal(kept.bins[0].twoTone, true);
assert.equal(kept.strippedTone, false);

const junk = L.sanitizePlate([{ grid_x: "nope" }, null, tone.bins[0]], "U1");
assert.equal(junk.bins.length, 1);
assert.equal(junk.dropped, 2);

const mesh = {
  numProp: 3,
  vertProperties: [0, 0, 0, 1, 0, 0, 0, 1, 0],
  triVerts: [0, 1, 2]
};
const file = buildProject3mf([
  { name: "body", mesh: mesh, x: 4, y: 5, z: 0, extruder: 1 },
  { name: "lip", mesh: mesh, x: 4, y: 5, z: 0, extruder: 2 }
], { twoTone: true, title: "Gridfinity bins" });
const text = new TextDecoder().decode(new Uint8Array(file));
assert.match(text, /"brim_type":"no_brim"/);
assert.match(text, /"brim_width":"0"/);
assert.match(text, /extruder" value="2"/);
assert.match(text, /vertex x="4" y="5" z="0"/);
assert.match(text, /No brim/);
assert.doesNotMatch(text, /brim_width":"[1-9]/);

console.log("gf plate ok");
