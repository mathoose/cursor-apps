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
assert.equal(named[0].thumbMode, "preview");
assert.equal(named[0].thumbUrl, "https://example.com/iso.png");

const old = F.feedRows([
  { printer: "both", kind: "ready_added", message: "Archived ready item", created_at: "2026-12-13T10:00:00Z" },
  { printer: "both", kind: "ready_added", message: "Archived ready item", created_at: "2026-12-13T09:59:30Z" },
  { printer: "both", kind: "ready_added", message: "Archived ready item", created_at: "2026-12-13T09:40:00Z" },
  { printer: "both", kind: "ready_added", message: "Printed ✓ ready item", created_at: "2026-12-13T09:59:00Z" }
], catalog);
assert.equal(old.length, 3, "same-minute archives collapse; a later archive and a print stay separate");
assert.equal(old[0].kindText, "Archived ×2");
assert.match(old[0].text, /names weren't saved/);
assert.equal(old[0].thumbMode, "icon"); assert.equal(old[0].icon, "🗄️");
assert.equal(old[0].catalogId, null);
assert.equal(old[1].kindText, "Printed");
assert.match(old[1].text, /Name wasn't saved/);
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
assert.equal(matched[0].thumbMode, "preview");
assert.match(matched[0].text, /Milwaukee plate 3/);
assert.match(matched[0].text, /5m/);

const status = F.feedRows([{
  printer: "p1p",
  kind: "status",
  file: "Pork3D_Foldable_Phone_Stand_V2.gcode",
  message: "running · Pork3D_Foldable_Phone_Stand_V2.gcode · 100.0% · layer 50/50",
  created_at: "2026-12-13T10:00:00Z"
}], []);
assert.equal(status[0].kind, "started", "lone status running becomes started");
assert.equal(status[0].thumbMode, "icon"); assert.equal(status[0].icon, "▶️");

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

// v15: icons always, status dedupe, grouped names, test/added events, source link
const v15 = F.feedRows([
  { printer:"both", kind:"ready_archived", message:"Archived ready item", created_at:"2026-12-13T10:00:00Z" },
  { printer:"both", kind:"ready_archived", message:"Archived ready item", created_at:"2026-12-13T09:59:30Z" },
  { printer:"p1p", kind:"status", file:"A.gcode", message:"running · A.gcode", created_at:"2026-12-13T09:00:00Z" },
  { printer:"p1p", kind:"started", file:"A.gcode", message:"P1P started", created_at:"2026-12-13T08:59:00Z" },
  { printer:"p1p", kind:"status", file:"A.gcode", message:"finish · A.gcode", created_at:"2026-12-13T09:30:00Z" },
  { printer:"p1p", kind:"finished", file:"A.gcode", message:"job ended", duration_minutes:31, layer:50, total_layers:50, created_at:"2026-12-13T09:31:00Z" },
  { printer:"u1", kind:"test_result", catalog_id:8, title:"Milwaukee plate 3", result:"pass", note:"fits", created_at:"2026-12-13T11:00:00Z" },
  { printer:"u1", kind:"ready_added", catalog_id:8, title:"milwaukee", project:"milwaukee", plates:3, est_minutes:300, filament_g:150, source_url:"https://makerworld.com/en/models/3533829", finished_photo_url:"https://example.com/finished.png", created_at:"2026-12-13T12:00:00Z" },
], catalog);
assert.ok(v15.every(v=>v.icon), "every entry has an icon");
assert.ok(!v15.some(v=>v.kind==="status"), "status polls deduped into started/ended");
assert.equal(v15.filter(v=>v.kind==="started").length,1);
assert.equal(v15.filter(v=>v.kind==="finished").length,1);
assert.match(v15.find(v=>v.kind==="finished").text,/31m/);
const arch=v15.find(v=>v.kind==="ready_archived");
assert.equal(arch.icon,"🗄️"); assert.equal(arch.thumbMode,"icon"); assert.equal(arch.entries.length,2);
const test=v15.find(v=>v.kind==="test_result");
assert.equal(test.icon,"🧪"); assert.match(test.kindText,/pass/); assert.match(test.text,/fits/);
const added=v15.find(v=>v.kind==="ready_added");
assert.equal(added.icon,"📦"); assert.equal(added.thumbMode,"photo"); assert.match(added.text,/3 plates/);
assert.equal(added.sourceUrl,"https://makerworld.com/en/models/3533829");
const groupedNamed=F.feedRows([
 {printer:"u1",kind:"ready_printed",catalog_id:8,title:"Milwaukee plate 3",created_at:"2026-12-13T10:00:00Z"},
 {printer:"u1",kind:"ready_printed",title:"Other plate",created_at:"2026-12-13T09:59:00Z"}],catalog);
assert.equal(groupedNamed.length,1); assert.deepEqual(groupedNamed[0].names,["Milwaukee plate 3","Other plate"]);
assert.equal(groupedNamed[0].entries[0].catalogId,8);
assert.doesNotMatch(app,/No file|No cam|No pic/,"no NO FILE/NO CAM boxes");
assert.match(app,/data-open-project/,"project entries clickable");
assert.match(ready,/checkAddedProjects/,"added-to-ready detection");
assert.match(ready,/test_result/,"test result logging");
console.log("v15 feed ok");

const css=read("styles.css"), shell=read("../apps-shell.js");
assert.match(css,/\.app-version-footer\{[^}]*bottom:var\(--apps-dock-lift/,"export/version row sits above nav");
assert.match(css,/\.stage \{[\s\S]*?bottom: calc\(var\(--apps-dock-lift, 52px\) \+ 30px\)/,"content clears version/export row + nav");
assert.match(css,/\.apps-quick-export\{min-height:24px/,"small export bubble like other apps");
assert.match(shell,/querySelector\("\.app-version-footer"\)/,"shell reuses one footer for version+export");
console.log("v15 export ok");
