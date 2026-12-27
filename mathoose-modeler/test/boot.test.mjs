import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);
let JSDOM;
try {
  ({ JSDOM } = require(process.env.JSDOM_PATH || "jsdom"));
} catch (e) {
  ({ JSDOM } = require("/tmp/hive-jsdom/node_modules/jsdom"));
}

const html = readFileSync(new URL("../drawer.html", import.meta.url), "utf8");
assert.match(html, /id="boot-fallback"/);
assert.match(html, /drawer-ui\.js\?v=20/);
assert.doesNotMatch(html, /printer-live\//);
assert.match(html, /<script defer src="drawer-geometry\.js/);

const windows = [];
function boot(storage) {
  const stripped = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const dom = new JSDOM(stripped, {
    url: "http://127.0.0.1:8080/mathoose-modeler/drawer.html",
    pretendToBeVisual: true,
    runScripts: "outside-only"
  });
  const { window } = dom;
  Object.keys(storage || {}).forEach((k) => window.localStorage.setItem(k, storage[k]));
  window.fetch = async (url) => {
    const href = String(url);
    if (href.includes("catalog.json")) {
      const catalog = readFileSync(new URL("../gridfinity/catalog.json", import.meta.url), "utf8");
      return { ok: true, status: 200, json: async () => JSON.parse(catalog) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  window.AppsBackup = {
    isUnifiedBackup: () => false,
    getAppSlice: () => null
  };
  const ctx = dom.getInternalVMContext();
  for (const file of ["drawer-geometry.js", "gf-logic.js", "gf-shop.js", "drawer-ui.js"]) {
    vm.runInContext(readFileSync(new URL("../" + file, import.meta.url), "utf8"), ctx);
  }
  if (window.DrawerApp) window.DrawerApp.show();
  const fallback = window.document.getElementById("boot-fallback");
  if (fallback && window.DrawerApp) fallback.hidden = true;
  windows.push(dom);
  return window;
}

const empty = boot({});
assert.equal(empty.document.querySelector("h1").textContent, "Drawer builder");
assert.ok(empty.DrawerApp, "DrawerApp started");
assert.equal(empty.document.getElementById("boot-fallback").hidden, true);
assert.ok(empty.document.getElementById("drawer-lwh"), "size fields rendered");

const corrupt = boot({ "mathoose-modeler-drawers-v1": "{not json", "printer-live-drawers-v1": "[]" });
assert.ok(corrupt.DrawerApp, "corrupt storage still boots");
assert.equal(corrupt.document.querySelector("h1").textContent, "Drawer builder");

const legacy = boot({
  "printer-live-drawers-v1": JSON.stringify({
    version: 1,
    app: "printer-live",
    activeId: "d1",
    drawers: [{ id: "d1", name: "Shop drawer", width: 335, depth: 350, height: 80, bins: [] }]
  })
});
assert.equal(legacy.DrawerApp.active().name, "Shop drawer");
assert.ok(legacy.localStorage.getItem("mathoose-modeler-drawers-v1"), "legacy drawers migrate");

console.log("drawer boot smoke ok");
process.exit(0);
