import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { buildBinMesh, buildBinParts, meshToStl, meshReport } from "../drawer-mesh.mjs";

const require = createRequire(import.meta.url);
const L = require("../gf-logic.js");

const base = { height_mm: 76.2, stacking_lip: true, wall_mm: 1.2, divider_mm: 1.2 };
const full = L.cavityMm(base);
assert.ok(full > 60 && full < 70, "cavity " + full);

function paramsFrom(id, cuts) {
  const layout = L.presetLayout(id, full);
  assert.ok(layout, id);
  let next = layout;
  if (cuts) next = L.setCuts(layout, cuts.ids, cuts.mm, full);
  const form = L.defaultForm();
  form.layout = next;
  form.x = { mode: "count", count: 0, height_pct: 100, positions: [] };
  form.y = { mode: "count", count: 0, height_pct: 100, positions: [] };
  return L.formToParams(form);
}

const plain = L.formToParams(L.defaultForm());
assert.equal(plain.compartments, undefined);
assert.equal(L.validateParams(plain, "P1P").ok, true);
assert.equal(L.describeCustom(L.exampleParams()), "3x3 76.2 mm, dividers 1+1 at 50%");

const grid = paramsFrom("2x2");
assert.equal(grid.compartments.length, 4);
assert.ok(grid.compartments.every((c) => c.cut_mm === full));
assert.equal(grid.walls.length, 2, "2×2 collapses to one cross");
assert.ok(grid.walls.every((w) => w.s0 === 0 && w.s1 === 1));
assert.equal(grid.dividers.length, 2);
assert.equal(L.validateParams(grid, "P1P").ok, true, L.validateParams(grid, "P1P").error);
const areas = grid.compartments.reduce((s, c) => s + (c.x1 - c.x0) * (c.y1 - c.y0), 0);
assert.ok(Math.abs(areas - 1) < 0.02, "2×2 fills the bin " + areas);

const six = paramsFrom("3x2");
assert.equal(six.compartments.length, 6);
const eight = paramsFrom("4x2");
assert.equal(eight.compartments.length, 8);
assert.equal(L.validateParams(eight, "P1P").ok, true, L.validateParams(eight, "P1P").error);

const long2 = paramsFrom("long2");
assert.equal(long2.compartments.length, 3);
assert.ok(long2.compartments.some((c) => c.y1 - c.y0 > 0.95 && c.x1 - c.x0 < 0.6));
assert.equal(long2.compartments.filter((c) => c.y1 - c.y0 < 0.6).length, 2);
assert.ok(long2.walls.some((w) => w.s1 - w.s0 < 0.95), "short divider stays");

const tsplit = paramsFrom("t");
assert.equal(tsplit.compartments.length, 3);
assert.ok(tsplit.compartments.some((c) => c.x1 - c.x0 > 0.95));
const one3 = paramsFrom("one3");
assert.equal(one3.compartments.length, 4);
assert.ok(one3.compartments.some((c) => c.x1 - c.x0 > 0.45 && c.y1 - c.y0 > 0.95));
assert.equal(paramsFrom("pocket").compartments.length, 4);
assert.equal(paramsFrom("strips").compartments.length, 3);
assert.equal(paramsFrom("halves").compartments.length, 2);
assert.equal(paramsFrom("open").compartments.length, 1);

const ids = L.leafIds(grid.layout);
const oneCut = L.setCuts(grid.layout, [ids[0]], 21, full);
const oneFlat = L.flattenLayout(oneCut);
assert.equal(oneFlat.leaves.filter((leaf) => leaf.cut === 21).length, 1);
assert.equal(oneFlat.leaves.filter((leaf) => leaf.cut === full).length, 3);
const allCut = L.setCuts(grid.layout, ids, 28, full);
assert.ok(L.flattenLayout(allCut).leaves.every((leaf) => leaf.cut === 28));

const split = L.splitLeaf(paramsFrom("open").layout, L.leafIds(paramsFrom("open").layout)[0], "x");
assert.equal(split.ok, true, split.error);
assert.equal(L.flattenLayout(split.layout).leaves.length, 2);
assert.equal(split.select.length, 2);
const merged = L.mergeLeaf(split.layout, split.select[0]);
assert.equal(merged.ok, true, merged.error);
assert.equal(L.flattenLayout(merged.layout).leaves.length, 1);

const shareBefore = L.leafShare(split.layout, split.select[0]);
const shifted = L.setShare(split.layout, split.select[0], 0.7);
assert.ok(Math.abs(L.leafShare(shifted, split.select[0]) - 0.7) < 0.02);
assert.notEqual(shareBefore, L.leafShare(shifted, split.select[0]));

const form = L.paramsToForm(grid, "mm");
const round = L.formToParams(form);
assert.equal(round.compartments.length, 4);
assert.deepEqual(round.compartments.map((c) => c.cut_mm), grid.compartments.map((c) => c.cut_mm));
assert.equal(L.validateJob(L.buildCustomItem(grid, "P1P", 1, { pattern: "lightning", pct: 8 })), "");
assert.match(L.describeCustom(grid), /4 pockets/);
const mixed = paramsFrom("2x2");
mixed.layout = L.setCuts(mixed.layout, [L.leafIds(mixed.layout)[0]], 21, full);
const mixedParams = L.formToParams(Object.assign(L.defaultForm(), { layout: mixed.layout, x: form.x, y: form.y }));
assert.match(L.describeCustom(mixedParams), /cuts .*21/);
assert.match(L.topViewSvg(grid, { selected: [grid.compartments[0].id] }), /data-act="pick-cut"/);
assert.match(L.topViewSvg(grid, { selected: [grid.compartments[0].id] }), new RegExp(String(full)));
assert.match(L.topViewSvg(grid, { selected: [grid.compartments[0].id] }), /aria-pressed="true"/);
assert.match(L.sideViewSvg(mixedParams, { selected: [mixedParams.compartments[0].id] }), /21/);
assert.match(L.readout(grid)[1], /4 pockets/);

const legacy = L.paramsToForm(L.exampleParams(), "in");
assert.equal(legacy.layout, null);
assert.equal(L.formToParams(legacy).compartments, undefined);

assert.match(L.validateParams({ ...grid, compartments: [grid.compartments[0]] }, "P1P").error, /fill the bin/);

const bin = {
  w: 2, h: 2, u: 6, hmm: 76.2, label: false, scoop: false,
  compartments: grid.compartments.map((c, i) => Object.assign({}, c, { cut_mm: i === 0 ? 14 : full })),
  walls: grid.walls,
  divider_mm: 1.2
};
const open = await buildBinMesh({ w: 2, h: 2, u: 6, hmm: 76.2, label: false, scoop: false, divX: 0, divY: 0 });
const pocketed = await buildBinMesh(bin);
const openReport = meshReport(meshToStl(open.getMesh()));
const pocketReport = meshReport(meshToStl(pocketed.getMesh()));
assert.equal(openReport.nonManifold, 0, "open bin manifold");
assert.equal(pocketReport.nonManifold, 0, "pocket bin manifold");
assert.ok(pocketReport.volume > openReport.volume, "raised floor and divider add plastic");
assert.ok(Math.abs(pocketReport.size[2] - openReport.size[2]) < 0.3, "outer height stays");
const parts = await buildBinParts(bin);
assert.equal(meshReport(meshToStl(parts.body.getMesh())).nonManifold, 0, "body manifold");
assert.ok(parts.accent, "dividers ride with the lip");
assert.equal(meshReport(meshToStl(parts.accent.getMesh())).nonManifold, 0, "accent manifold");
assert.equal(parts.brim, "no_brim");
open.delete();
pocketed.delete();
parts.body.delete();
parts.accent.delete();

console.log("gf compartments ok", { full, pockets: grid.compartments.length, volume: Math.round(pocketReport.volume) });
