import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const ready = read("ready.js");
const app = read("app.js");

assert.match(ready, /catalog_id/, "archive/printed updates store the catalog id");
assert.match(ready, /function logReadyUpdate/, "new ready events are written with the item");
assert.match(ready, /openItem/, "Ready can open an item from the live feed");
assert.match(app, /data-open-ready/, "update square links to the file");
assert.doesNotMatch(ready, /ready item",created_at/, "generic ready-item filler is gone");

require("../format.js");
const F = globalThis.PrinterFormat;
const catalog = [{
  id: 8,
  title: "Milwaukee plate 3",
  file_name: "ToiletPaperHolder_Milwaukee_U1_PLA_0.2mm_plate3_red-white.gcode",
  printer: "u1",
  est_minutes: 4.7,
  filament_g: 2.15,
  preview_iso_url: "https://example.com/iso.png"
}];
const named = F.feedRows([{
  printer: "u1",
  kind: "ready_archived",
  catalog_id: 8,
  title: "Milwaukee plate 3",
  file: catalog[0].file_name,
  est_minutes: 4.7,
  filament_g: 2.15,
  preview_iso_url: "https://example.com/iso.png",
  created_at: "2026-12-13T10:00:00Z"
}], catalog);
assert.equal(named[0].kindText, "Archived");
assert.match(named[0].text, /Milwaukee plate 3/);
assert.match(named[0].text, /5m/);
assert.match(named[0].text, /2\.2g/);
assert.equal(named[0].catalogId, 8);
assert.equal(named[0].thumbMode, "file");
assert.equal(named[0].thumbUrl, "https://example.com/iso.png");

const old = F.feedRows([
  { printer: "both", kind: "ready_added", message: "Archived ready item", created_at: "2026-12-13T10:00:00Z" },
  { printer: "both", kind: "ready_added", message: "Archived ready item", created_at: "2026-12-13T09:59:30Z" },
  { printer: "both", kind: "ready_added", message: "Archived ready item", created_at: "2026-12-13T09:40:00Z" },
  { printer: "both", kind: "ready_added", message: "Printed ✓ ready item", created_at: "2026-12-13T09:59:00Z" }
], catalog);
assert.equal(old.length, 3, "same-minute archives collapse; a later archive and a print stay separate");
assert.equal(old[0].kindText, "Archived ×2");
assert.match(old[0].text, /weren't saved/);
assert.equal(old[0].thumbMode, "none-file");
assert.equal(old[0].catalogId, null);
assert.equal(old[1].kindText, "Printed");
assert.match(old[1].text, /wasn't saved/);
assert.equal(old[2].kindText, "Archived");

const job = F.feedRows([{
  printer: "p1p",
  kind: "finished",
  file: "Pork3D_Foldable_Phone_Stand_V2.gcode",
  message: "P1P job ended with state FINISH",
  image_url: "https://example.com/cam.jpg",
  layer: 50,
  total_layers: 50,
  created_at: "2026-12-11T19:56:18Z"
}], []);
assert.match(job[0].text, /Pork3D_Foldable_Phone_Stand_V2/);
assert.match(job[0].text, /50\/50/);
assert.equal(job[0].thumbMode, "camera");
assert.equal(job[0].thumbUrl, "https://example.com/cam.jpg");
assert.equal(job[0].catalogId, null);

const matched = F.feedRows([{
  printer: "u1",
  kind: "finished",
  file: "ToiletPaperHolder_Milwaukee_U1_PLA_0.2mm_plate3_red-white.gcode",
  message: "U1 job ended with state FINISH",
  created_at: "2026-12-13T10:00:00Z"
}], catalog);
assert.equal(matched[0].catalogId, 8);
assert.equal(matched[0].thumbMode, "file");
assert.match(matched[0].text, /Milwaukee plate 3/);
assert.match(matched[0].text, /5m/);

const status = F.feedRows([{
  printer: "p1p",
  kind: "status",
  file: "Pork3D_Foldable_Phone_Stand_V2.gcode",
  message: "running · Pork3D_Foldable_Phone_Stand_V2.gcode · 100.0% · layer 50/50",
  created_at: "2026-12-13T10:00:00Z"
}], []);
assert.match(status[0].text, /100\.0%/);
assert.equal(status[0].thumbMode, "none-cam");

const adhesion = F.feedRows([{
  printer: "p1p",
  kind: "adhesion_check",
  file: "Pork3D_Foldable_Phone_Stand_V2.gcode",
  message: "printing at 84.0%, layer 24; check first-layer adhesion",
  image_url: "https://example.com/cam.jpg",
  created_at: "2026-12-13T10:00:00Z"
}], []);
assert.match(adhesion[0].text, /^Pork3D_Foldable_Phone_Stand_V2\.gcode — /);
assert.equal(adhesion[0].thumbMode, "camera");
console.log("feed ok");
