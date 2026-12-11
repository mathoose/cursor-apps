import { chromium } from "playwright";
import path from "node:path";

const outDir = process.env.SHOT_DIR || "/tmp/printer-live-shots";
const base = process.env.APP_URL || "http://127.0.0.1:8080/printer-live/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox"]
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true
});
const failures = [];
function check(cond, message) {
  if (!cond) failures.push(message);
  else console.log("ok", message);
}

await page.goto(base, { waitUntil: "domcontentloaded" });
await page.waitForSelector("#cards .card h2", { timeout: 20000 });
const names = await page.locator("#cards .card h2").allTextContents();
check(names.some(function (n) { return n.indexOf("P1P") >= 0; }), "live shows P1P");
check(names.some(function (n) { return n.indexOf("U1") >= 0; }), "live shows U1");
await page.waitForTimeout(800);
check(await page.locator(".card[data-printer=p1p] .slice-previews").count() === 0, "P1P has no slice previews while none are published");
await page.screenshot({ path: path.join(outDir, "live-tab.png") });

await page.locator(".bottom-nav [data-tab=ready]").click();
await page.waitForSelector(".ready-card", { timeout: 20000 });
const readyCount = await page.locator(".ready-card").count();
check(readyCount === 4, "four catalog cards, saw " + readyCount);
const samples = await page.locator(".sample").count();
check(samples === 4, "four sample tags, saw " + samples);
const summary = await page.locator("#ready-summary").innerText();
check(summary.indexOf("P1P ready 2") >= 0, "P1P ready count");
check(summary.indexOf("U1 ready 1") >= 0, "U1 ready count");
check(summary.indexOf("3.7 h") >= 0, "ready hours " + summary);
await page.locator("#ready-printers [data-printer=p1p]").click();
check(await page.locator(".ready-card").count() === 2, "P1P filter");
await page.locator(".ready-card [data-copy]").first().click();
await page.waitForTimeout(300);
const copied = await page.evaluate(function () { return window.__copied || ""; });
check(/^Print .+ \(.+\) on the P1P$/.test(copied), "copy line " + copied);
await page.screenshot({ path: path.join(outDir, "ready-tab.png") });

await page.evaluate(function () {
  var toast = document.getElementById("copy-toast");
  if (toast) toast.hidden = true;
  return window.PrinterReady.matchDrawer("Drawer base plate 1 (sample)", "Drawer_base_plate_1_sample.gcode.3mf");
}).then(function (row) {
  check(row && row.status === "ready" && row.project === "drawer", "drawer catalog row matches by title");
});
await page.locator(".bottom-nav [data-tab=drawer]").click();
await page.waitForSelector("#drawer-stage[data-ready='1']", { timeout: 20000 });
const stacked = await page.locator("#drawer-stage").getAttribute("data-stacked");
check(stacked === "1", "one stacked bin, saw " + stacked);
await page.evaluate(function () {
  var toast = document.getElementById("copy-toast");
  if (toast) toast.hidden = true;
});
await page.screenshot({ path: path.join(outDir, "drawer-3d-stacked.png") });
await page.locator("#view-add").click();
await page.locator("[data-type='mm150']").click();
await page.waitForSelector("#height-mm");
const heightLine = await page.locator("#height-mm").innerText();
check(heightLine.indexOf("mm") >= 0, "height prompt shows mm");
await page.screenshot({ path: path.join(outDir, "drawer-add-height.png") });
await page.locator("[data-act=close-sheet]").click();
await page.locator("#view-joints").click();
await page.waitForFunction(function () {
  return document.getElementById("drawer-stage").getAttribute("data-joints") === "hidden";
});
await page.screenshot({ path: path.join(outDir, "drawer-joints-hidden.png") });
await page.locator("#view-joints").click();
await page.waitForFunction(function () {
  return document.getElementById("drawer-stage").getAttribute("data-joints") === "shown";
});
await page.screenshot({ path: path.join(outDir, "drawer-joints-shown.png") });
await page.locator("#drawer-steps [data-step=list]").click();
await page.waitForSelector("#print-progress");
const progress = await page.locator("#print-progress").innerText();
check(progress.indexOf("0 / ") === 0, "print progress " + progress);
const listText = await page.locator("#drawer-body").innerText();
check(listText.indexOf("stacked") >= 0, "print list includes stacked bins");
await page.locator(".part-card [data-copy]").first().click();
await page.waitForTimeout(200);
const partCopy = await page.evaluate(function () { return window.__copied || ""; });
check(/^Print Drawer-Example Base A1 on the P1P$/.test(partCopy), "part copy " + partCopy);

await browser.close();
if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("ui ok");
