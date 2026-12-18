import assert from "node:assert";
import fs from "node:fs";
const read = p => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const app = read("../app.js"), ready = read("../ready.js"), css = read("../styles.css"), idx = read("../index.html");

// scroll: hud is scroll container, clearance, pan-y, feed not flex-squeezed
assert.match(css, /#panel-live \.hud\{overflow-y:auto[^}]*touch-action:pan-y[^}]*padding-bottom:18px\}/);
assert.match(css, /#panel-live \.timeline\{overflow:visible/);
// Plate | Camera side by side, labeled, placeholders
assert.match(css, /\.now-shots\{display:grid;grid-template-columns:1fr 1fr/);
assert.match(app, /now-shots/); assert.match(app, />Plate<\/figcaption>/); assert.match(app, />Camera/);
assert.match(app, /no slice image/); assert.match(app, /no picture yet/);
// dedupe idle
assert.doesNotMatch(ready, /Nothing printing/);
assert.match(ready, /v30 dedupe idle/); assert.match(ready, /no idle duplicate/);
// version alignment
assert.match(idx, /build: printer-live-v\d+/); assert.doesNotMatch(idx, /\?v=29/);

// fuzzy match: extract real functions from app.js
const seg = app.slice(app.indexOf("function normTokens"), app.indexOf("function paintCards"));
const rows = [
  { id:1, file_name:"tv-drawer-plate-2.gcode.3mf", title:"TV drawer · plate 2", project:"tv-drawer", filament_g:84, preview_iso_url:"https://x/p2.png" },
  { id:2, file_name:"tv-drawer-plate-4.gcode.3mf", title:"TV drawer · plate 4", project:"tv-drawer", filament_g:61, preview_iso_url:"https://x/p4.png" },
  { id:3, file_name:"milwaukee-plate-1.gcode.3mf", title:"Milwaukee · plate 1", project:"milwaukee", filament_g:117, preview_iso_url:"https://x/m1.png" },
];
const plates = [
  { id:11, project:"tv-drawer", label:"Plate 2 front-middle 5x3", file_name:"TVdrawer_plate_2_front-middle_5x3_P1P_PLA_0.2mm.gcode", thumb_url:"https://x/slice2.png" },
];
const catalogRows = () => rows;
const window = { PrinterReady: { plates: () => plates } };
const catalogMatch = eval(seg + "; catalogMatch");
let m = catalogMatch({ file:"TVdrawer_plate_2_front-middle_5x3_P1P_PLA_0.2mm.gcode" });
assert.equal(m.preview_iso_url, "https://x/slice2.png", "plate slice from tracker");
assert.equal(m.filament_g, 84, "grams from linked catalog row");
m = catalogMatch({ file:"TVdrawer_plate_4_back-left_4x3_U1_PLA_0.2mm.gcode" });
assert.equal(m.preview_iso_url, "https://x/p4.png"); assert.equal(m.filament_g, 61);
assert.equal(catalogMatch({ file:"unknown_thing_plate_9_PLA.gcode" }), null, "no false match");
console.log("now-v30 ok");
