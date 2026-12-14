import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = read("index.html");
// White-page prevention (v29): first paint must never wait on scripts/CSS.
assert.match(html, /id="boot-fallback"/, "visible boot fallback in static HTML");
assert.match(html, /background:#000/, "inline critical dark background");
assert.match(html, /__stepsBootErrors/, "boot error capture");
assert.match(html, /boot-reload/, "reload escape hatch");
assert.match(html, /rel="preload" as="style"/, "CSS loads async so fallback can paint");
const scripts = [...html.matchAll(/<script([^>]*)src=/g)].map((m) => m[1]);
assert.ok(scripts.length >= 5, "scripts present");
for (const attrs of scripts) assert.match(attrs, /defer/, "every src script deferred: " + attrs);
const build = html.match(/build: step-target-v(\d+)/)[1];
for (const m of html.matchAll(/(?:app\.js|styles\.css|apps-shell\.(?:js|css))\?v=(\d+)/g)) assert.equal(m[1], build, "cache-bust matches build");
// Storage shape guards + missing-calc guard + isolated sections.
const app = read("app.js");
assert.match(app, /Array\.isArray\(raw\)/, "stored root array guard");
assert.match(app, /!Array\.isArray\(raw\.days\)/, "days object guard");
assert.match(app, /if \(!C\)/, "missing calc guard");
assert.match(app, /one section must not blank/, "section isolation");
assert.match(app, /boot-fallback/, "fallback hidden only on boot");
console.log("steps boot ok");
