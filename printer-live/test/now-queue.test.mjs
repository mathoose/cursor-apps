import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = read("index.html"), ready = read("ready.js"), tabs = read("tabs.js");
const modeler = readFileSync(new URL("../../mathoose-modeler/index.html", import.meta.url), "utf8");
const drawer = readFileSync(new URL("../../mathoose-modeler/drawer.html", import.meta.url), "utf8");
const projects = JSON.parse(readFileSync(new URL("../../mathoose-modeler/projects.json", import.meta.url), "utf8"));
// Now, Files, and Queue. Drawer stays in the modeler.
assert.equal((html.match(/data-tab=/g) || []).length, 3, "exactly three tabs");
assert.match(html, /Now \+ Queue/); assert.match(html, /Files to print/);
assert.match(html, /data-tab="queue"/); assert.match(html, /id="panel-queue"/);
assert.doesNotMatch(html, /panel-drawer|data-tab="drawer"|drawer-ui\.js/, "no drawer tab/panel/script in Printer");
assert.match(tabs, /mathoose-modeler\/drawer\.html/, "#drawer redirects to Modeler builder");
// Queue lives on Live first screen
assert.match(html, /id="live-queue"/);
assert.ok(html.indexOf('id="cards"') < html.indexOf('id="live-queue"'), "v28: Now cards before overnight/up-next");
assert.match(ready, /paintLiveQueue/); assert.match(ready, /Printing now/); assert.match(ready, /Up next/);
assert.match(ready, /data-live-start/); assert.match(ready, /data-live-printed/);
// One filter row in Files; dedupe plate-linked rows; queue buttons P1P/U1 only
assert.equal((html.match(/id="ready-filter"/g) || []).length, 1);
assert.doesNotMatch(html, /ready-view|ready-printers|ready-status|printer-strip/);
assert.match(ready, /linkedIds/, "plate-linked rows excluded from loose cards");
assert.doesNotMatch(ready, /Add set to queue|Add to queue/, "v29: no add-to-queue text"); assert.match(ready, /data-q-project/, "top buttons queue all plates"); assert.match(ready, /"p1p","u1","any"/, "P1P/U1/Any targets");
// Drawer builder hosted by Modeler, same storage key via shared scripts
assert.match(drawer, /panel-drawer/); assert.match(drawer, /printer-live\/drawer-ui\.js/);
assert.match(drawer, /Back to Mathoose Modeler/);
assert.equal(projects.projects.find(p => p.id === "drawer-designer").link, "drawer.html");
assert.match(modeler, /cat==='builder'/, "builder card opens builder directly");
console.log("now-queue ok");
