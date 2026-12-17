import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const store = new Map();
global.localStorage = {
  getItem(k) { return store.has(k) ? store.get(k) : null; },
  setItem(k, v) { store.set(k, String(v)); },
  removeItem(k) { store.delete(k); }
};

const C = require("../clears.js");
require("../format.js");
const F = global.PrinterFormat;

const auto = "U1 paused on the dirty-bed/foreign-object check; auto-continue #4";
assert.equal(C.isAutoClear({ message: auto }), true);
assert.equal(C.isAutoClear({ message: "status text mentions: detect", kind: "foreign_object" }), false);
assert.equal(C.isAutoClear({ message: "Mattheus confirmed U1 bed clear at 9:41 PM ET" }), false);
assert.equal(C.isAutoClear({ kind: "foreign_object_clear", message: "" }), true);
assert.equal(C.printerId({ message: auto }), "u1");
assert.equal(C.printerId({ printer: "p1p", message: "auto-continue #1 dirty bed" }), "p1p");

const rows = [
  { id: 1, at: "2026-12-17T03:00:00.000Z", printer: "u1", message: auto },
  { id: 2, at: "2026-12-17T03:00:05.000Z", message: auto },
  { id: 3, at: "2026-12-17T04:00:00.000Z", printer: "u1", message: "U1 paused on the dirty-bed/foreign-object check; auto-continue #5" },
  { id: 4, created_at: "2026-12-17T05:00:00.000Z", printer: "p1p", kind: "foreign_object_clear", message: "foreign_object_clear" },
  { id: 5, printer: "u1", kind: "foreign_object", message: "printer is paused (state PAUSED); status text mentions: detect" }
];
const logged = C.loggedRows(rows);
assert.equal(logged.length, 3, "duplicate auto-continue #4 collapsed; detections dropped");

store.clear();
const fresh = C.tally(rows);
assert.equal(fresh.u1.logged, 2);
assert.equal(fresh.u1.hand, 1, "U1 by-hand baseline");
assert.equal(fresh.u1.total, 3);
assert.equal(fresh.p1p.logged, 1);
assert.equal(fresh.p1p.hand, 0);
assert.equal(fresh.p1p.total, 1);
assert.equal(fresh.total, 4);
assert.equal(fresh.u1.latest, "2026-12-17T04:00:00.000Z");

const none = C.tally([]);
assert.equal(none.u1.total, 1);
assert.equal(none.u1.latest, C.BASELINE.u1.at);
assert.equal(F.stampET(none.u1.latest), "Dec 16, 9:55 PM ET");

const bumped = C.adjust("u1", 1, C.readOffsets());
assert.equal(bumped.u1, 2);
assert.equal(C.tally([]).u1.hand, 2);
const back = C.adjust("u1", -1, C.readOffsets());
assert.equal(back.u1, 1);
assert.equal(C.adjust("u1", -5, { p1p: 0, u1: 1 }).u1, 0, "by hand does not go below 0");
assert.equal(C.tally([]).u1.latest, "", "baseline time hides once the seed is cleared");

store.set(C.OFFSET_KEY, "not-json");
assert.deepEqual(C.readOffsets(), { p1p: 0, u1: 1 });
store.set(C.OFFSET_KEY, JSON.stringify([]));
assert.equal(C.readOffsets().u1, 1);
store.set("printer-live-names", "[]");
assert.equal(F.printerName("u1"), "Snapmaker U1");
store.set("printer-live-names", JSON.stringify({ u1: "  Shop   U1  ", p1p: 12, nope: "x" }));
assert.equal(F.printerName("u1"), "Shop U1");
assert.equal(F.printerName("p1p"), "Bambu P1P");
F.savePrinterName("p1p", "Bench P1P");
assert.equal(F.printerName("p1p"), "Bench P1P");
F.savePrinterName("p1p", "Bambu P1P");
assert.equal(F.printerName("p1p"), "Bambu P1P");
F.savePrinterName("u1", "");
assert.equal(F.printerName("u1"), "Snapmaker U1");

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const settings = readFileSync(new URL("../settings.js", import.meta.url), "utf8");
const sql = readFileSync(new URL("../supabase-foreign-clears.sql", import.meta.url), "utf8");
assert.match(html, /id="open-printer-settings"/);
assert.match(html, /id="printer-settings"/);
assert.match(html, /clears\.js\?v=/);
assert.match(html, /settings\.js\?v=/);
assert.match(settings, /foreign_object_clears/);
assert.match(settings, /logState = "error"/);
assert.match(settings, /\.catch\(function \(\) \{ return \{ rows: \[\], ok: false \}; \}\)/);
assert.match(sql, /revoke all on function public\.foreign_object_clears\(\) from public/i);
assert.match(sql, /auto-continue/);
assert.doesNotMatch(sql, /grant select on table public\.print_queue_events/i);

console.log("clears ok");
