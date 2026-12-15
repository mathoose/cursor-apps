import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const P = require("../plates.js");
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");

// file matching: same rules as the plate-status Edge Function
assert.equal(P.normFile("/gcodes/My Plate-1.gcode"), "my_plate_1");
assert.equal(P.normFile("My Plate-1.gcode.3mf"), "my_plate_1");
assert.equal(P.normFile("my plate 1"), "my_plate_1");

const plates = [
  { id: 1, project: "drawer", plate_key: "1", position: 1, label: "Plate 1", status: "printed", printer: "any", file_name: null },
  { id: 2, project: "drawer", plate_key: "2", position: 2, label: "Plate 2", status: "remaining", printer: "u1", file_name: "plate-2.gcode" },
  { id: 3, project: "drawer", plate_key: "3", position: 3, label: "Plate 3", status: "remaining", printer: "u1", file_name: "plate-2.gcode" },
  { id: 4, project: "drawer", plate_key: "4", position: 4, label: "Plate 4", status: "remaining", printer: "any", file_name: null },
  { id: 5, project: "other", plate_key: "a", position: 1, label: "A", status: "remaining", printer: "any" },
];
assert.deepEqual(Object.keys(P.byProject(plates)), ["drawer", "other"]);
let dec = P.decorate(plates.slice(0, 4), []);
let pr = P.progress(dec);
assert.equal(pr.text, "1 of 4 printed");
assert.equal(pr.pct, 25);
// live job matching a plate's file lights up exactly one remaining plate (the first), and only on the right printer
dec = P.decorate(plates.slice(0, 4), [{ printer: "u1", file: "plate-2", state: "running" }]);
assert.deepEqual(dec.map((p) => p.eff), ["printed", "printing", "remaining", "remaining"]);
assert.equal(P.progress(dec).printing, 1);
dec = P.decorate(plates.slice(0, 4), [{ printer: "p1p", file: "plate-2.gcode", state: "running" }]);
assert.equal(dec[1].eff, "remaining", "other printer does not match");
dec = P.decorate(plates.slice(0, 4), [{ printer: "u1", file: "plate-2.gcode", state: "complete" }]);
assert.equal(dec[1].eff, "remaining", "finished job does not show printing");
// stored status wins: an already-printing plate of that file is not duplicated
const withPrinting = plates.slice(0, 4).map((p) => (p.id === 2 ? { ...p, status: "printing" } : p));
dec = P.decorate(withPrinting, [{ printer: "u1", file: "plate-2", state: "printing" }]);
assert.deepEqual(dec.map((p) => p.eff), ["printed", "printing", "remaining", "remaining"]);
// toggle target
assert.equal(P.nextStatus("remaining"), "printed");
assert.equal(P.nextStatus("printing"), "printed");
assert.equal(P.nextStatus("printed"), "remaining");
// linked catalog row (sliced file) by normalised file name + printer
const rows = [{ id: 9, printer: "u1", file_name: "Plate-2.gcode", est_minutes: 68, filament_g: 34.6, preview_iso_url: "https://x/y.png" }];
assert.equal(P.linkedRow(plates[1], rows).id, 9);
assert.equal(P.linkedRow(plates[3], rows), null);
// html: thin row, square image left, one toggle; escapes labels; progress text
const html = P.panelHtml("drawer", [{ ...plates[1], label: "<b>x</b>", thumb_url: "https://x/t.png" }, plates[0]], { rows, live: [], printerName: (x) => x.toUpperCase() });
assert.match(html, /1 of 2 printed/);
assert.match(html, /class="rthumb"/);
assert.match(html, /data-plate-toggle="2" data-plate-next="printed"/);
assert.match(html, /data-plate-toggle="1" data-plate-next="remaining"/);
assert.doesNotMatch(html, /<b>x<\/b>/, "label escaped");
assert.match(html, /sliced/);
assert.match(html, /not sliced|sliced/);

// wiring
const ready = read("ready.js"), index = read("index.html"), css = read("styles.css");
assert.match(index, /plates\.js\?v=20/, "plates.js loaded");
assert.ok(index.indexOf("plates.js") < index.indexOf("ready.js"), "plates.js before ready.js");
assert.match(ready, /functions\/v1\/plate-status/, "writes go through the Edge Function");
assert.doesNotMatch(ready, /from\("project_plates"\)\.(insert|update|upsert|delete)/, "browser never writes the table directly");
assert.match(ready, /toggle: \{ id: Number\(id\), status: next \}/, "toggle payload");
assert.match(ready, /project_plates/, "reads project_plates");
assert.match(css, /\.plate-row\{display:grid;grid-template-columns:44px/, "thin plate row, 44px square image left");
console.log("plates ok");
