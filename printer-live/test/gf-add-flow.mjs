// Add-flow check with the bin-queue call mocked. Never lets an add reach the network.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const L = require("../gf-logic.js");
const outDir = process.env.SHOT_DIR || "/opt/cursor/artifacts";
const example = L.exampleParams();

const fixture = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    created_at: "2026-12-16T00:00:00Z",
    kind: "custom",
    catalog_id: null,
    title: "Custom bin 3x3 76.2 mm, dividers 1+1 at 50%",
    source_url: null,
    variant: null,
    printer: "P1P",
    qty: 1,
    infill_pattern: "lightning",
    infill_pct: 8,
    params: example,
    status: "new",
    fail_reason: null,
    est_min: null,
    grams: null
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    created_at: "2026-12-16T00:01:00Z",
    kind: "catalog",
    catalog_id: "mw-47599",
    title: "Ultimate Gridfinity Bins Collection + Parametric",
    source_url: "https://makerworld.com/en/models/47599-ultimate-gridfinity-bins-collection-parametric",
    variant: "49320",
    printer: "U1",
    qty: 2,
    infill_pattern: "lightning",
    infill_pct: 8,
    params: null,
    status: "processing",
    fail_reason: null,
    est_min: null,
    grams: null
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    created_at: "2026-12-16T00:02:00Z",
    kind: "custom",
    catalog_id: null,
    title: "Custom bin 3x3 76.2 mm, dividers 1+1 at 50%",
    source_url: null,
    variant: null,
    printer: "P1P",
    qty: 1,
    infill_pattern: "lightning",
    infill_pct: 8,
    params: example,
    status: "queued",
    fail_reason: null,
    est_min: 132.8,
    grams: 99.3
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    created_at: "2026-12-16T00:03:00Z",
    kind: "catalog",
    catalog_id: "th-60721",
    title: "Gridfinity Divider Bins",
    source_url: "https://thangs.com/m/60721",
    variant: null,
    printer: "P1P",
    qty: 1,
    infill_pattern: "lightning",
    infill_pct: 8,
    params: null,
    status: "failed",
    fail_reason: "Thangs needs a logged-in account to download this file.",
    est_min: null,
    grams: null
  },
  {
    id: "55555555-5555-4555-8555-555555555555",
    created_at: "2026-12-16T00:04:00Z",
    kind: "catalog",
    catalog_id: "pr-184201",
    title: "Canceled sample",
    source_url: "https://www.printables.com/",
    variant: null,
    printer: "P1P",
    qty: 1,
    infill_pattern: "lightning",
    infill_pct: 8,
    params: null,
    status: "canceled",
    fail_reason: null,
    est_min: null,
    grams: null
  }
];

const seen = [];
let leaked = 0;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome-stable",
  headless: true,
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"]
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true
});
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));

await page.route(/bin-queue/, async (route) => {
  const req = route.request();
  const body = req.postDataJSON();
  seen.push({
    url: req.url(),
    headers: req.headers(),
    body
  });
  if (!body || body.action === "add" || body.action === "cancel" || body.action === "list") {
    const payload = body && body.action === "list"
      ? { ok: true, requests: fixture }
      : { ok: true, requests: (body.items || []).map((item, i) => Object.assign({
          id: "aaaaaaaa-aaaa-4aaa-8aaa-" + String(i + 1).padStart(12, "0"),
          created_at: "2026-12-16T00:10:00Z",
          status: "new",
          fail_reason: null,
          est_min: null,
          grams: null,
          catalog_id: null,
          source_url: null,
          variant: null,
          params: null
        }, item)) };
    if (body && body.action === "cancel") payload.requests = [{ id: body.id, status: "canceled" }];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(payload) });
    return;
  }
  leaked += 1;
  await route.abort();
});
page.on("request", (req) => {
  if (req.url().includes("bin-queue") && req.resourceType() === "xhr") {
    /* routed above; counted in seen */
  }
});

function shot(name) {
  return page.screenshot({ path: outDir + "/" + name + ".png" });
}
async function layout() {
  return page.evaluate(() => {
    const nav = document.querySelector(".bottom-nav").getBoundingClientRect();
    const foot = document.querySelector(".app-version-footer");
    const fr = foot ? foot.getBoundingClientRect() : null;
    const problems = [];
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
      problems.push("page wider than viewport " + document.documentElement.scrollWidth);
    }
    const bar = document.getElementById("gf-bar");
    document.querySelectorAll("#drawer-steps button, #gf-bar button").forEach((btn) => {
      const r = btn.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      if (r.right > window.innerWidth + 1 || r.left < -1) problems.push("offscreen " + btn.innerText.replace(/\s+/g, " ").slice(0, 40));
      if (fr && r.top < fr.bottom - 1 && r.bottom > fr.top + 1) problems.push("footer covers " + btn.innerText.replace(/\s+/g, " ").slice(0, 40));
      if (r.top < nav.bottom - 1 && r.bottom > nav.top + 1) problems.push("nav covers " + btn.innerText.replace(/\s+/g, " ").slice(0, 40));
    });
    const br = bar && !bar.hidden ? bar.getBoundingClientRect() : null;
    return { problems, barBottom: br && Math.round(br.bottom), footTop: fr && Math.round(fr.top), navTop: Math.round(nav.top) };
  });
}

await page.goto("http://127.0.0.1:8080/printer-live/", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#cards .card h2", { timeout: 20000 });
await page.locator(".bottom-nav [data-tab=drawer]").click();
await page.waitForSelector("#drawer-stage[data-ready='1']", { timeout: 20000 });
await page.locator("#drawer-steps [data-step=shop]").click();
await page.waitForSelector(".gf-card", { timeout: 15000 });
await page.waitForTimeout(300);
const shopLayout = await layout();
assert.deepEqual(shopLayout.problems, [], "shop layout " + JSON.stringify(shopLayout));
await shot("gf-shop");

await page.locator(".gf-pick").first().click();
await page.waitForTimeout(150);
const selectedId = await page.locator(".gf-card.is-on").getAttribute("data-id");
const variantLabel = await page.locator(".gf-card.is-on .gf-var").innerText();
assert.equal(await page.locator("#gf-add").innerText(), "Add 1 to queue");
await shot("gf-shop-selected");
const addsBefore = () => seen.filter((s) => s.body && s.body.action === "add").length;
const shopAdds = addsBefore();
await page.locator("#gf-add").click();
await page.waitForFunction(() => {
  const f = document.getElementById("gf-flash");
  return f && !f.hidden && f.textContent.indexOf("Added") >= 0;
}, null, { timeout: 10000 });

await page.locator("#drawer-steps [data-step=build]").click();
await page.waitForSelector("#gf-readout");
await page.waitForFunction(() => {
  const c = document.getElementById("gf-canvas");
  return c && c.width > 400;
}, null, { timeout: 15000 });
await page.waitForTimeout(400);
const buildLayout = await layout();
assert.deepEqual(buildLayout.problems, [], "build layout " + JSON.stringify(buildLayout));
assert.match(await page.locator("#gf-readout").innerText(), /125\.5 × 125\.5 × 76\.2 mm/);
await shot("gf-build");
await page.locator("#gf-add").click();
const waitStart = Date.now();
while (seen.filter((s) => s.body && s.body.action === "add").length < 2 && Date.now() - waitStart < 8000) {
  await page.waitForTimeout(100);
}

const adds = seen.filter((s) => s.body && s.body.action === "add");
assert.equal(adds.length, 2, "two mocked adds, saw " + adds.length + " " + JSON.stringify(adds.map((a) => a.body)));
for (const call of adds) {
  assert.equal(call.body.action, "add");
  assert.ok(Array.isArray(call.body.items) && call.body.items.length >= 1);
  const headers = call.headers;
  assert.equal(headers["content-type"], "application/json");
  assert.ok(headers.apikey && headers.authorization && headers.authorization.startsWith("Bearer "));
  assert.equal(headers["x-ingest-token"], undefined);
  assert.doesNotMatch(call.url, /x-ingest/);
}

const catalogJson = JSON.parse(readFileSync(new URL("../gridfinity/catalog.json", import.meta.url), "utf8"));
const entry = catalogJson.entries.find((row) => row.id === selectedId);
const catalogItem = adds[0].body.items[0];
assert.ok(entry, "selected catalog id " + selectedId);
assert.equal(catalogItem.kind, "catalog");
assert.equal(catalogItem.catalog_id, entry.id);
assert.equal(catalogItem.printer, "P1P");
assert.equal(catalogItem.qty, 1);
assert.equal(catalogItem.infill_pattern, "lightning");
assert.equal(catalogItem.infill_pct, 8);
assert.equal(catalogItem.source_url, entry.url);
assert.equal(catalogItem.title, String(entry.title).slice(0, 200));
assert.equal(catalogItem.variant || "", L.variantValue(entry, null));
assert.ok(variantLabel.trim().length > 0);
assert.equal(L.validateJob(catalogItem), "");

const customItem = adds[1].body.items[0];
assert.equal(customItem.kind, "custom");
assert.equal(customItem.printer, "P1P");
assert.equal(customItem.qty, 1);
assert.equal(customItem.infill_pattern, "lightning");
assert.equal(customItem.infill_pct, 8);
assert.equal(customItem.params.grid_x, 3);
assert.equal(customItem.params.grid_y, 3);
assert.equal(customItem.params.height_mm, 76.2);
assert.equal(customItem.params.fillet_mm, 5);
assert.deepEqual(customItem.params.dividers, [
  { axis: "x", count: 1, height_pct: 50 },
  { axis: "y", count: 1, height_pct: 50 }
]);
assert.equal(customItem.title, "Custom bin 3x3 76.2 mm, dividers 1+1 at 50%");
assert.equal(L.validateJob(customItem), "");

await page.locator("#drawer-steps [data-step=queue]").click();
await page.waitForSelector("#gf-queue .gf-qrow", { timeout: 10000 });
const queueText = await page.locator("#gf-queue").innerText();
assert.match(queueText, /Waiting/);
assert.match(queueText, /Slicing/);
assert.match(queueText, /In P1P backlog/);
assert.match(queueText, /about 2h 13m, 99\.3 g|about 2h 13m, 99 g/);
assert.match(queueText, /Thangs needs a logged-in account/);
assert.match(queueText, /Canceled/);
assert.match(queueText, /Say clear in chat/);
const queueLayout = await layout();
assert.deepEqual(queueLayout.problems, [], "queue layout " + JSON.stringify(queueLayout));
await shot("gf-queue");

const cancelBefore = seen.filter((s) => s.body && s.body.action === "cancel").length;
await page.locator("#gf-queue [data-act=cancel]").click();
await page.waitForTimeout(300);
const cancels = seen.filter((s) => s.body && s.body.action === "cancel");
assert.equal(cancels.length, cancelBefore + 1);
assert.equal(cancels[cancels.length - 1].body.action, "cancel");
assert.match(cancels[cancels.length - 1].body.id, /^[0-9a-f-]{36}$/);

await page.setViewportSize({ width: 320, height: 700 });
await page.waitForTimeout(200);
for (const step of ["shop", "build", "queue"]) {
  await page.locator("#drawer-steps [data-step=" + step + "]").click();
  await page.waitForTimeout(250);
  const info = await layout();
  assert.deepEqual(info.problems, [], step + " 320 " + JSON.stringify(info));
}
await page.locator("#drawer-steps [data-step=shop]").click();
await shot("gf-shop-320");
await page.locator("#drawer-steps [data-step=build]").click();
await page.waitForTimeout(500);
await shot("gf-build-320");
await page.locator("#drawer-steps [data-step=view]").click();
await page.waitForSelector("#drawer-stage[data-ready='1']");

assert.equal(leaked, 0);
assert.ok(seen.length >= 2);
assert.equal(errors.filter((e) => /bin-queue|add/.test(e)).length, 0, errors.join("\n"));
console.log("mocked bin-queue calls", seen.length, "adds", adds.length, "no request continued");
await browser.close();
console.log("add flow ok");
