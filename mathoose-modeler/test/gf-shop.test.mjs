import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../gf-logic.js");
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = readFileSync(new URL("../drawer.html", import.meta.url), "utf8");
const shop = read("gf-shop.js");

const params = L.exampleParams();
assert.equal(L.outerMm(3), 125.5);
assert.deepEqual(L.expandedDividers(params).map((d) => d.pos), [0.5, 0.5]);
assert.equal(L.dividerTopMm(params, 50), 38.1);
assert.equal(L.describeCustom(params), "3x3 76.2 mm, dividers 1+1 at 50%");
assert.equal(L.fmtStat(53741), "53.7k");
assert.equal(L.fmtStat(592), "592");
assert.equal(L.fmtMinutes(132), "2h 12m");
assert.equal(L.mmToIn(76.2), 3);
assert.equal(L.inToMm(3), 76.2);

const form = L.paramsToForm(params, "mm");
const roundTrip = L.formToParams(form);
assert.equal(roundTrip.grid_x, 3);
assert.equal(roundTrip.height_mm, 76.2);
assert.deepEqual(roundTrip.dividers, params.dividers);
assert.equal(L.validateParams(roundTrip, "P1P").ok, true);
assert.match(L.validateParams({ ...roundTrip, grid_x: 6 }, "P1P").error, /grid_x must be a number from 1 to 5/);
assert.equal(L.validateParams({ ...roundTrip, grid_x: 6 }, "U1").ok, true);
assert.match(L.validateParams({ ...roundTrip, height_mm: 10 }, "P1P").error, /height_mm/);
assert.equal(L.validateParams({ ...roundTrip, stacking_lip: false, height_mm: 10 }, "P1P").ok, true);

const custom = L.buildCustomItem(params, "P1P", 1, { pattern: "lightning", pct: 8 });
assert.deepEqual(custom, {
  kind: "custom",
  printer: "P1P",
  qty: 1,
  infill_pattern: "lightning",
  infill_pct: 8,
  title: "Custom bin 3x3 76.2 mm, dividers 1+1 at 50%",
  params: params
});
assert.equal(L.validateJob(custom), "");
assert.deepEqual(
  { action: "add", items: [custom] }.items[0].params.dividers,
  [{ axis: "x", count: 1, height_pct: 50 }, { axis: "y", count: 1, height_pct: 50 }]
);
assert.match(L.topViewSvg(params), /gf-top-svg/);
assert.match(L.sideViewSvg(params), / A /);

const catalog = JSON.parse(read("gridfinity/catalog.json"));
assert.equal(catalog.entries.length, 100);
const files = readdirSync(new URL("../gridfinity/previews/", import.meta.url));
assert.equal(files.filter((name) => name.endsWith(".jpg")).length, 100);
assert.equal(files.some((name) => /\.(stl|3mf|gcode)$/i.test(name)), false);
const thangs = catalog.entries.find((e) => e.site === "thangs");
const printable = catalog.entries.find((e) => e.id === "pr-184201");
assert.equal(L.canQueue(thangs), false);
assert.equal(L.canQueue(printable), true);
const item = L.buildCatalogItem(printable, L.defaultChoice(printable), "U1", { pattern: "lightning", pct: 8 });
assert.equal(item.kind, "catalog");
assert.equal(item.catalog_id, "pr-184201");
assert.equal(item.printer, "U1");
assert.equal(item.infill_pattern, "lightning");
assert.equal(item.infill_pct, 8);
assert.match(item.source_url, /^https:\/\/www\.printables\.com\//);
assert.equal(L.validateJob(item), "");

assert.match(html, /data-step="shop"/);
assert.match(html, /data-step="build"/);
assert.match(html, /data-step="queue"/);
assert.match(html, /id="gf-root"/);
assert.match(html, /gf-shop\.js\?v=20/);
assert.doesNotMatch(html, /printer-live\//);
assert.doesNotMatch(shop, /supabase\.co/);
assert.doesNotMatch(shop, /bin-queue/);
assert.match(shop, /data-act="plate-add"/);
assert.match(shop, /Press and hold/);
assert.match(shop, /no brim/i);
assert.match(shop, /Two tones is only on the Snapmaker U1/);
assert.match(shop, /new URL\("gridfinity\/catalog\.json/);
assert.match(shop, /Array\.isArray/);
assert.match(shop, /action:"add"|action: "add"/);
assert.match(shop, /action: "cancel"|action:"cancel"/);
assert.match(shop, /15000/);
assert.match(shop, /30000/);
assert.doesNotMatch(shop, /x-ingest-token/);
assert.match(read("drawer-ui.js"), /GridfinityShop/);
const tools = catalog.entries.filter((e) => e.category === "tool-holders");
assert.equal(tools.length, 30);
assert.ok(tools.every((e) => e.site === "makerworld" && e.tool && e.default_variant_id && e.preview_file));
for (const t of ["pliers", "glue sticks", "tape measure", "screwdrivers"]) assert.ok(tools.some((e) => e.tool.startsWith(t)), t);
assert.ok(!tools.some((e) => /bolt|baseplate|base plate/i.test(e.title)));
assert.match(shop, /\["tool-holders", "Tool holders"\]/);
console.log("gf shop ok");
