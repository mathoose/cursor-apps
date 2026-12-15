import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("../format.js");
const F = globalThis.PrinterFormat;

const row = (id, printer, kind, file, at, msg, extra) => Object.assign({ id, printer, kind, file, created_at: at, message: msg, image_url: null, raw: null }, extra || {});
const img = (n) => "https://example.supabase.co/storage/v1/object/public/printer-snapshots/p1p/" + n + ".jpg";
const FILE = "plier_bin_B_P1P_PLA_0.2mm";
const latest = { printer: "p1p", file: FILE + ".gcode.3mf", state: "running" };

// kind detection: explicit field wins, message text is the fallback, old rows are "early"
assert.equal(F.adhesionKind(row(1, "p1p", "adhesion_check", FILE, "2026-12-15T22:00:00Z", "x", { raw: { adhesion_layer: 2 } })), 2);
assert.equal(F.adhesionKind(row(1, "p1p", "adhesion_check", FILE, "2026-12-15T22:00:00Z", "layer 10 done (printer is on layer 11 of 158): adhesion check")), 10);
assert.equal(F.adhesionKind(row(1, "p1p", "adhesion_check", FILE, "2026-12-15T22:00:00Z", "layer 2 done (printer is on layer 3 of 158): adhesion check", { raw: JSON.stringify({ adhesion_layer: 2 }) })), 2);
assert.equal(F.adhesionKind(row(1, "p1p", "adhesion_check", FILE, "2026-12-15T22:00:00Z", "printing at 71.0%, layer 14, 6 min since the first real layer; check first-layer adhesion", { raw: { layer: 14 } })), "early");
assert.equal(F.adhesionKind(row(1, "p1p", "status", FILE, "2026-12-15T22:00:00Z", "layer 2 done")), null);
assert.equal(F.adhesionKind(row(1, "p1p", "adhesion_check", FILE, "2026-12-15T22:00:00Z", "layer 5 done (x): adhesion check")), null);

// before any photo: both slots empty, active
let p = F.adhesionPhotos([row(2, "p1p", "started", FILE, "2026-12-15T21:00:00Z", "started")], "p1p", latest);
assert.equal(p.layers[2], null); assert.equal(p.layers[10], null); assert.equal(p.active, true);
assert.equal(p.startedAt, "2026-12-15T21:00:00Z");

// layer 2 arrives, layer 10 not yet; a previous print of the same file and the other printer's photos are ignored
const rows = [
  row(10, "p1p", "adhesion_check", FILE + ".gcode.3mf", "2026-12-14T20:20:00Z", "layer 10 done (x): adhesion check", { image_url: img("old10"), raw: { adhesion_layer: 10 } }),
  row(11, "p1p", "started", FILE, "2026-12-15T21:00:00Z", "started"),
  row(12, "u1", "adhesion_check", FILE, "2026-12-15T21:05:00Z", "layer 2 done (x): adhesion check", { image_url: img("u1"), raw: { adhesion_layer: 2 } }),
  row(13, "p1p", "adhesion_check", FILE, "2026-12-15T21:06:00Z", "layer 2 done (printer is on layer 3 of 158): adhesion check", { image_url: img("new2"), raw: { adhesion_layer: 2 } }),
  row(14, "p1p", "adhesion_check", "other_file", "2026-12-15T21:06:30Z", "layer 2 done (x): adhesion check", { image_url: img("other"), raw: { adhesion_layer: 2 } })
];
p = F.adhesionPhotos(rows.concat(rows), "p1p", latest); // duplicates are fine
assert.equal(p.layers[2].url, img("new2"));
assert.equal(p.layers[10], null, "layer 10 of an older print is not shown");
assert.equal(p.early, null);

// layer 10 arrives (message-only row, no raw field)
rows.push(row(15, "p1p", "adhesion_check", FILE, "2026-12-15T21:30:00Z", "layer 10 done (printer is on layer 11 of 158): adhesion check", { image_url: img("new10") }));
p = F.adhesionPhotos(rows, "p1p", latest);
assert.equal(p.layers[10].url, img("new10"));
assert.match(F.stampET(p.layers[10].at), /Dec 15, 4:30 PM ET/);

// a row without a picture is reported as missing; a later row with a picture replaces it
const miss = row(16, "p1p", "adhesion_check", FILE, "2026-12-15T21:31:00Z", "layer 10 done (x): adhesion check", { raw: { adhesion_layer: 10 } });
p = F.adhesionPhotos([row(11, "p1p", "started", FILE, "2026-12-15T21:00:00Z", "s"), miss], "p1p", latest);
assert.equal(p.layers[10].missing, true);

// old print: only the "first-layer adhesion" row, shown as the early photo
const old = [row(20, "u1", "started", "old.gcode", "2026-12-10T10:00:00Z", "s"), row(21, "u1", "adhesion_check", "old.gcode", "2026-12-10T10:20:00Z", "printing at 5%, layer 2, 5 min since the first real layer; check first-layer adhesion", { image_url: img("early") })];
p = F.adhesionPhotos(old, "u1", { printer: "u1", file: "old.gcode", state: "finished" });
assert.equal(p.early.url, img("early")); assert.equal(p.layers[2], null); assert.equal(p.active, false);

// idle printer with no latest file: falls back to the most recent print row
p = F.adhesionPhotos(old, "u1", null);
assert.equal(p.file, "old.gcode");

// the page wires it up
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const app = read("app.js"), html = read("index.html"), css = read("styles.css");
assert.match(app, /data-adhesion/, "card button");
assert.match(app, /Not yet/, "missing photo says Not yet");
assert.match(html, /id="adhesion"/, "adhesion sheet exists");
assert.match(css, /\.adh-btn\{[^}]*width:40px;height:40px/, "tap-sized button");
console.log("adhesion ok");
