import fs from "node:fs";
import assert from "node:assert";

const root = new URL("../../", import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, root), "utf8");
const html = read("style-lab/index.html");
const css = read("style-lab/styles.css");
const app = read("style-lab/app.js");
const spec = read("style-lab/STYLE-SPEC.md");
const versions = JSON.parse(read("versions.json"));
const ver = versions.apps["style-lab"].split(" ")[0];

assert.equal(ver, "30");
assert.ok(html.includes("style-lab-v" + ver), "build comment matches versions.json");
for (const m of html.matchAll(/\?v=(\d+)/g)) assert.equal(m[1], ver, "asset cache-bust matches version");
assert.ok(html.includes('id="labVersion"') && app.includes("versions.json"), "header version fetched from versions.json");
assert.ok(html.includes("boot-fallback") && html.includes("Reload"), "boot fallback with Reload");
assert.ok(html.includes('src="app.js?v=30" defer'), "app.js deferred");
assert.ok(!html.includes("grocery") && !html.includes("printer") && !html.includes("steps"), "only Jot Dates Habits");

const apps = [...html.matchAll(/data-app="([a-z]+)"/g)].map((m) => m[1]);
assert.deepEqual([...new Set(apps)].sort(), ["dates", "habits", "jot"]);
for (const id of ["rail", "bento", "deck", "rows", "board"]) assert.ok(html.includes('data-layout="' + id + '"'), "layout " + id);
assert.ok(html.includes('data-theme="light"') && html.includes('data-theme="dark"'), "light and dark");
assert.ok(html.includes("Export STYLE-SPEC.md") && html.includes("Copy style spec"), "export spec");
assert.ok(html.includes('id="commentList"') && html.includes("My comments"), "comments list");
assert.ok(html.includes('id="changesPanel"') && html.includes("Changes"), "changes panel");

assert.ok(app.includes('var KEY = "style-lab-v30"'), "fresh v30 storage key");
assert.ok(!app.includes("REVISION_SEED") && !app.includes("habits:bento ♥"), "no seeded comments or revisions");
assert.ok(app.includes("bindDrag") && app.includes("moveNote") && app.includes("jot:categories"), "jot drag into categories");
assert.ok(app.includes("Happy hour now") && app.includes("Previous comments") && app.includes("near "), "dates expanded card");
assert.ok(app.includes("Add graph") && app.includes("heatmap") && app.includes("heat-months") && app.includes("plotTip"), "habits builder plot heatmap");
assert.ok(app.includes("function styleSpecMarkdown") && app.includes("Locked principles") && app.includes("No round bubbles"), "spec export");
assert.ok(app.includes("JSON.parse") && app.includes("asArr") && app.includes("asObj"), "stored shape guards");

assert.ok(css.includes("overflow-x:clip"), "no horizontal overflow");
assert.ok(css.includes(".rail-wrap") && css.includes("grid-template-columns:78px"), "slim rail");
assert.ok(css.includes("repeat(3,minmax(0,1fr))"), "3-across post-its");
assert.ok(css.includes("border-radius:var(--chip)") || css.includes("--chip:3px"), "square chips");
assert.ok(!/border-radius:\s*999/.test(css), "no pill chips");
assert.ok(css.includes(".heat-months") && css.includes(".heat-dows"), "calendar labels");
assert.ok(css.includes("position:sticky") || css.includes("position: sticky"), "sticky header");

for (const r of ["# Style Lab spec", "## Locked principles", "Minimal empty space", "Tight rows", "Max info in one place", "No round bubbles", "Top/bottom bars never cover content", "## Theme tokens", "### Colors", "### Plot settings", "## Favorites and comments", "No ♥s or comments yet.", "#f4ebe3", "#c2410c"]) {
  assert.ok(spec.includes(r), "seed spec " + r);
}
assert.ok(!spec.includes("This calendar sucks") && !spec.includes("Love this"), "spec starts with zero comments");

const agents = read("AGENTS.md");
assert.ok(agents.includes("style-lab/STYLE-SPEC.md") && agents.includes("Before creating or editing any web app"), "AGENTS.md reads STYLE-SPEC.md");

for (const w of [320, 390]) {
  const post = (w - 16 - 8 - 6) / 3;
  assert.ok(post >= 88, `post-it ${post}px at ${w}`);
  const rail = 78;
  assert.ok(w - 16 - rail >= 210, `rail detail ${w - 16 - rail}px at ${w}`);
}

console.log("style-lab v30 smoke ok");
