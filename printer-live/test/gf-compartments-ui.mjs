// Phone-width check: multi-compartment layout, one pocket height, Select all.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright-core");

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
page.on("pageerror", (err) => errors.push("page: " + err.message));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push("console: " + msg.text());
});

await page.goto("http://127.0.0.1:8080/mathoose-modeler/drawer.html", { waitUntil: "domcontentloaded" });
await page.waitForSelector("#drawer-steps [data-step=build]", { timeout: 15000 });
await page.locator("#drawer-steps [data-step=build]").click();
await page.waitForSelector("#gf-compartments", { timeout: 10000 });
await page.locator('#gf-comp-presets [data-preset="2x2"]').click();
await page.waitForFunction(() => document.querySelectorAll('#gf-top-svg [data-act="pick-cut"]').length === 4);
const labels = () => page.locator("#gf-top-svg text").allTextContents();
const before = await labels();
assert.equal(before.length, 4);
assert.ok(before.every((t) => t === before[0]), "equal full cuts " + before.join(","));

await page.locator('#gf-top-svg [data-act="pick-cut"]').nth(0).click();
await page.waitForFunction(() => document.querySelectorAll('#gf-top-svg [aria-pressed="true"]').length === 1);
const cut = page.locator("#gf-cut");
await cut.fill("21");
await cut.dispatchEvent("input");
await page.waitForFunction(() => {
  const texts = Array.from(document.querySelectorAll("#gf-top-svg text")).map((n) => n.textContent);
  return texts.filter((t) => t === "21").length === 1 && texts.filter((t) => t !== "21").length === 3;
});

await page.locator("#gf-cut-multi").click();
await page.waitForFunction(() => document.getElementById("gf-cut-multi").getAttribute("aria-pressed") === "true");
await page.locator('#gf-top-svg [data-act="pick-cut"]').nth(1).click();
await page.waitForFunction(() => document.querySelectorAll('#gf-top-svg [aria-pressed="true"]').length === 2);
await cut.fill("35");
await cut.dispatchEvent("input");
await page.waitForFunction(() => {
  const texts = Array.from(document.querySelectorAll("#gf-top-svg text")).map((n) => n.textContent);
  return texts.filter((t) => t === "35").length === 2 && texts.filter((t) => t === "66.4").length === 2;
});
await page.locator("#gf-cut-multi").click();

await page.locator("#gf-select-all").click();
await page.waitForFunction(() => document.getElementById("gf-select-all").getAttribute("aria-pressed") === "true");
await cut.fill("28");
await cut.dispatchEvent("input");
await page.waitForFunction(() => {
  const texts = Array.from(document.querySelectorAll("#gf-top-svg text")).map((n) => n.textContent);
  return texts.length === 4 && texts.every((t) => t === "28");
});

const box = await page.evaluate(() => {
  const problems = [];
  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
    problems.push("page wider than viewport " + document.documentElement.scrollWidth);
  }
  document.querySelectorAll("#gf-compartments button, #gf-select-all, #drawer-steps button").forEach((btn) => {
    const r = btn.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    if (r.right > window.innerWidth + 1 || r.left < -1) problems.push("offscreen " + btn.textContent.replace(/\s+/g, " ").slice(0, 40));
  });
  const pressed = document.querySelectorAll('#gf-top-svg [aria-pressed="true"]').length;
  return { problems, pressed, readout: document.getElementById("gf-readout2").textContent };
});
assert.deepEqual(box.problems, [], JSON.stringify(box));
assert.equal(box.pressed, 4);
assert.match(box.readout, /28 mm/);
await page.screenshot({ path: "/opt/cursor/artifacts/gf-compartments-390.png", fullPage: false });
assert.deepEqual(errors, [], errors.join("\n"));
await browser.close();
console.log("compartment ui ok");
