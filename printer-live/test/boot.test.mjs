import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = read("index.html");

// White-page prevention (v17): first paint must never wait on scripts/CDN/CSS.
assert.match(html, /id="boot-fallback"/, "visible boot fallback in static HTML");
assert.match(html, /background:#05070d/, "inline critical dark background");
assert.match(html, /__printerBootErrors/, "boot error capture");
assert.match(html, /boot-reload/, "reload escape hatch");
const scripts = [...html.matchAll(/<script([^>]*)src=/g)].map((m) => m[1]);
assert.ok(scripts.length >= 8, "scripts present");
for (const attrs of scripts) assert.match(attrs, /defer/, "every src script deferred: " + attrs);
// Version alignment: build comment + every cache-bust agree.
const build = html.match(/build: printer-live-v(\d+)/)[1];
for (const m of html.matchAll(/\?v=(\d+)/g)) assert.equal(m[1], build, "cache-bust matches build");
// Storage shape guards: parsed JSON is not trusted to be the right type.
assert.match(read("app.js"), /Array\.isArray\(parsed\)/, "localUpdates array guard");
assert.match(read("queue.js"), /Array\.isArray\(q && q\[p\]\)/, "queue normalize array guard");
assert.match(read("ready.js"), /!Array\.isArray\(_ls\)/, "localStatus object guard");
assert.match(read("drawer-ui.js"), /Array\.isArray\(drawer\.bins\)/, "drawer bins guard");
// Section isolation: one paint throw cannot blank the app.
assert.match(read("app.js"), /function render\(\) \{\s*try \{ renderInner\(\)/, "live render isolated");
assert.match(read("ready.js"), /function paint\(\) \{\s*try \{ paintLiveQueue\(\)/, "ready paint isolated");
assert.match(read("ready.js"), /try \{ paintInner\(\)/, "ready list isolated");
// v18: a card never shows a previous project's camera picture.
assert.match(read("app.js"), /String\(item\.file \|\| ""\) !== file/, "photo fallback limited to the same file");
assert.match(read("app.js"), /photoAgeHtml/, "old camera pictures carry a capture-time tag");
assert.match(html, /jog\.js\?v=/, "jog script is on the page");
assert.match(html, /id="p1p-jog"/, "jog dialog exists in static HTML");
assert.match(read("jog.js"), /function paint\(\) \{[\s\S]*try \{[\s\S]*paintInner\(\)/, "jog paint isolated");
console.log("boot ok");
