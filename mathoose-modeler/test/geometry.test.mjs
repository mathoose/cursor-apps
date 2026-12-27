import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { buildPlateMesh, buildBinMesh, buildBinParts, meshToStl, meshReport, build3mf, buildProject3mf } from "../drawer-mesh.mjs";

const require = createRequire(import.meta.url);
const G = require("../drawer-geometry.js");

const plan = G.planDrawer({
  name: "Example",
  width: 400,
  depth: 300,
  height: 70,
  clearance: 0.5,
  bed: "smaller",
  bedMargin: 5,
  align: "even",
  filler: "half",
  puzzleFit: 1
});

assert.equal(plan.ok, true, plan.errors && plan.errors.join("; "));
assert.equal(plan.plate.w, 399);
assert.equal(plan.plate.d, 299);
assert.ok(plan.pieces.length >= 2, "expected a split plate");

const width = plan.pieces.filter(function (p) { return p.row === 0; }).reduce(function (s, p) { return s + p.w; }, 0);
const depths = {};
plan.pieces.forEach(function (p) { depths[p.col] = (depths[p.col] || 0) + p.d; });
assert.ok(Math.abs(width - plan.plate.w) < 0.05, "assembled width " + width);
Object.keys(depths).forEach(function (col) {
  assert.ok(Math.abs(depths[col] - plan.plate.d) < 0.05, "assembled depth col " + col);
});

plan.pieces.forEach(function (piece) {
  const extent = G.pieceExtent(piece, 1);
  const limit = 256 - 2 * 5;
  assert.ok(extent.w <= limit + 0.05, piece.id + " width " + extent.w);
  assert.ok(extent.d <= limit + 0.05, piece.id + " depth " + extent.d);
});

const tight = G.headGapLocal(1);
const loose = G.headGapLocal(0);
assert.ok(tight > 0 && tight < 0.05, "tight puzzle gap " + tight);
assert.ok(loose > tight, "loose fit should open the gap");

G.profileSlopeDeg().forEach(function (deg) {
  assert.ok(deg <= 75, "overhang " + deg);
});

const bin = { x: 0, y: 0, w: 2, h: 1, u: 6, divX: 2, divY: 0, label: false, scoop: false };
assert.equal(G.binFits(plan, bin), true);
assert.equal(G.binFileStem(bin), "2x1x6u_div2");
assert.equal(G.cellsForMm(150), 3);
assert.equal(G.unitsForMm(150), 21);
assert.equal(G.fitsTwoDeep(300, 150, 0.5), true);
const tall = G.planDrawer({ name: "Tall", width: 300, depth: 300, height: 300, clearance: 0.5, bed: "smaller", bedMargin: 5 });
assert.equal(tall.ok, true);
const lower = G.placeBin(tall, [], { x: 0, y: 0, w: 1, h: 3, u: 21, snap: true }, null);
assert.equal(lower.ok, true, lower.warning);
const upper = G.placeBin(tall, [lower.bin], { x: 0, y: 0, w: 1, h: 3, u: 21, snap: true }, null);
assert.equal(upper.ok, true, upper.warning);
assert.equal(upper.bin.z, 21);
const third = G.placeBin(tall, [lower.bin, upper.bin], { x: 0, y: 0, w: 1, h: 3, u: 21, snap: true }, null);
assert.equal(third.ok, false);
assert.match(third.warning, /300 mm/);
const beside = G.placeBin(tall, [lower.bin], { x: 0, y: 3, w: 1, h: 3, u: 21, snap: true }, null);
assert.equal(beside.ok, true, beside.warning);
assert.equal(beside.bin.z, 0);
assert.equal(G.binsOverlap([bin], { x: 1, y: 0, w: 1, h: 1 }), true);
assert.equal(G.binsOverlap([bin], { x: 2, y: 0, w: 1, h: 1 }), false);

const reports = [];
for (const piece of plan.pieces) {
  const solid = await buildPlateMesh(piece, 1);
  const stl = meshToStl(solid.getMesh());
  const report = meshReport(stl);
  assert.equal(report.nonManifold, 0, piece.id + " non-manifold edges");
  assert.ok(report.volume > 100, piece.id + " volume");
  assert.ok(report.size[2] > 4.4 && report.size[2] < 4.9, piece.id + " height " + report.size[2]);
  assert.ok(report.size[0] <= 256 - 10 + 0.2, piece.id + " bed width");
  assert.ok(report.size[1] <= 256 - 10 + 0.2, piece.id + " bed depth");
  reports.push({ id: piece.id, report: report });
  solid.delete();
}

const binSolid = await buildBinMesh({ w: 2, h: 1, u: 6, divX: 2, divY: 0, label: true, scoop: true });
const binReport = meshReport(meshToStl(binSolid.getMesh()));
assert.equal(binReport.nonManifold, 0, "bin non-manifold");
assert.ok(Math.abs(binReport.size[2] - 42) < 0.2, "bin height");
const box = binSolid.boundingBox();
const threemf = build3mf([{
  name: "bin",
  mesh: binSolid.getMesh(),
  x: 0,
  y: 0,
  z: 0
}]);
const bytes = new Uint8Array(threemf);
assert.equal(String.fromCharCode(bytes[0], bytes[1]), "PK");
const text = new TextDecoder().decode(bytes);
assert.ok(text.includes("3dmodel.model") || text.includes("vertex"));
binSolid.delete();

const parts = await buildBinParts({ w: 2, h: 1, u: 6, hmm: 42, divX: 1, divY: 0, divHeightPct: 50, label: false, scoop: false });
const bodyReport = meshReport(meshToStl(parts.body.getMesh()));
assert.equal(bodyReport.nonManifold, 0, "two-tone body non-manifold");
assert.ok(parts.accent, "lip and divider solid");
const accentReport = meshReport(meshToStl(parts.accent.getMesh()));
assert.equal(accentReport.nonManifold, 0, "two-tone accent non-manifold");
assert.ok(bodyReport.volume > accentReport.volume, "body is the larger piece");
assert.ok(parts.body.boundingBox().max[2] < 38.2, "body stops at the lip");
assert.ok(parts.accent.boundingBox().max[2] > 41, "accent reaches the lip");
assert.equal(parts.brim, "no_brim");
const toneFile = buildProject3mf([
  { name: "body", mesh: parts.body.getMesh(), x: 10, y: 12, z: 0, extruder: 1 },
  { name: "lip", mesh: parts.accent.getMesh(), x: 10, y: 12, z: 0, extruder: 2 }
], { title: "Gridfinity bins U1", twoTone: true });
const toneText = new TextDecoder().decode(new Uint8Array(toneFile));
assert.match(toneText, /"brim_type":"no_brim"/);
assert.match(toneText, /"brim_width":"0"/);
assert.match(toneText, /extruder" value="1"/);
assert.match(toneText, /extruder" value="2"/);
assert.match(toneText, /offset="0 0 0"/);
assert.doesNotMatch(toneText, /brim_type":"(?!no_brim)/);
parts.body.delete();
parts.accent.delete();

console.log(JSON.stringify({
  pieces: plan.pieces.map(function (p) { return { id: p.id, w: p.w, d: p.d }; }),
  plate: plan.plate,
  pad: plan.pad,
  tightGap: tight,
  looseGap: loose,
  meshes: reports.map(function (row) {
    return { id: row.id, mm: row.report.size.map(function (n) { return Math.round(n * 10) / 10; }), bad: row.report.nonManifold };
  }),
  binBad: binReport.nonManifold
}, null, 2));
