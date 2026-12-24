import assert from "node:assert/strict";

async function loadChromium() {
  try {
    return (await import("playwright")).chromium;
  } catch (e) {
    return (await import("/tmp/pwtest/node_modules/playwright/index.mjs")).chromium;
  }
}
const chromium = await loadChromium();

const base = process.env.APP_URL || "http://127.0.0.1:8080/printer-live/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox"]
});

async function openAt(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: width < 900,
    hasTouch: width < 900
  });
  const inserts = [];
  let lastRow = null;
  const jpeg = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64");
  await page.route("**/printer-snapshots/**", async (route) => {
    await route.fulfill({ status: 200, contentType: "image/jpeg", body: jpeg });
  });
  await page.route("**/rest/v1/p1p_jog_commands**", async (route) => {
    const req = route.request();
    if (req.method() === "POST") {
      const payload = JSON.parse(req.postData() || "{}");
      inserts.push(payload);
      const printer = payload.printer === "u1" ? "u1" : "p1p";
      lastRow = {
        id: "11111111-1111-1111-1111-111111111111",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        printer,
        action: payload.action || "snapshot",
        dx: payload.dx || 0, dy: payload.dy || 0, dz: payload.dz || 0,
        feedrate: payload.feedrate || 600,
        status: "done",
        message: "mocked",
        snapshot_url: "https://ezdurvqypjrnwvnrcjor.supabase.co/storage/v1/object/public/printer-snapshots/" + printer + "/live_latest.jpg"
      };
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(Object.assign({}, lastRow, { status: "queued", snapshot_url: null, message: null }))
      });
      return;
    }
    const url = req.url();
    const wantsOne = /id=eq\./.test(url);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(wantsOne ? lastRow : (lastRow ? [lastRow] : []))
    });
  });
  await page.addInitScript(() => {
    try {
      localStorage.setItem("printer-local-updates", "{not-an-array");
      localStorage.setItem("printer-live-queue-v1", "null");
    } catch (e) {}
  });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#cards .card h2", { timeout: 20000 });
  return { page, inserts };
}

function overflow(page) {
  return page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
    body: document.body.scrollWidth
  }));
}

const mobile = await openAt(390, 844);
const page = mobile.page;
assert.equal(await page.locator(".card[data-printer=p1p] [data-p1p-jog]").count(), 1, "P1P card has Jog");
assert.equal(await page.locator(".card[data-printer=u1] [data-p1p-jog]").count(), 0, "U1 card has no Jog");
assert.equal(await page.locator(".card[data-printer=p1p] [data-live-refresh]").count(), 1, "P1P card has Refresh");
assert.equal(await page.locator(".card[data-printer=u1] [data-live-refresh]").count(), 1, "U1 card has Refresh");
assert.equal(await page.locator("#boot-fallback").isHidden(), true, "boot fallback hidden after paint");
assert.ok((await page.locator("#cards .card h2").count()) >= 2, "cards rendered");

const closed = await overflow(page);
assert.ok(closed.scroll <= closed.client + 1, "closed panel no horizontal overflow: " + JSON.stringify(closed));

await page.locator(".card[data-printer=p1p] [data-p1p-jog]").click();
await page.waitForSelector("#p1p-jog[open], dialog.p1p-jog[open]");
await page.waitForSelector("[data-jog-move]");

const labels = await page.locator("#p1p-jog").innerText();
for (const need of ["P1P Manual Jog", "+Y Back", "−X Left", "+X Right", "−Y Front", "Bed Down (+Z)", "Bed Up (−Z)", "Home XY", "Home All", "Stop", "Refresh", "5 mm", "Slow 600"]) {
  assert.ok(labels.toLowerCase().indexOf(need.toLowerCase()) >= 0, "panel shows " + need);
}

const geom = await page.evaluate(() => {
  const dialog = document.getElementById("p1p-jog");
  const box = dialog.getBoundingClientRect();
  const buttons = [...dialog.querySelectorAll("button")].map((btn) => {
    const r = btn.getBoundingClientRect();
    const style = getComputedStyle(btn);
    return {
      text: (btn.textContent || "").trim(),
      x: r.x, y: r.y, w: r.width, h: r.height,
      radius: style.borderRadius,
      overflow: btn.scrollWidth > btn.clientWidth + 1
    };
  });
  return {
    dialog: { x: box.x, y: box.y, w: box.width, h: box.height, right: box.right, bottom: box.bottom },
    buttons,
    pageScroll: document.documentElement.scrollWidth,
    pageClient: document.documentElement.clientWidth
  };
});

assert.ok(geom.pageScroll <= geom.pageClient + 1, "open panel no horizontal overflow");
assert.ok(geom.dialog.x >= -1 && geom.dialog.right <= 391, "dialog stays in 390px viewport");
for (const btn of geom.buttons) {
  assert.ok(btn.w > 0 && btn.h > 0, btn.text + " has size");
  assert.ok(btn.x >= -1 && btn.x + btn.w <= 391, btn.text + " not clipped horizontally");
  assert.equal(btn.overflow, false, btn.text + " text not clipped");
  assert.ok(!/^50%|999/.test(btn.radius), btn.text + " is not a pill: " + btn.radius);
}

await page.locator("#p1p-jog [data-jog-refresh]").first().click();
await page.waitForFunction(() => {
  const status = document.querySelector("[data-jog-status]");
  return status && /mocked/i.test(status.textContent || "");
}, null, { timeout: 8000 });
assert.equal(mobile.inserts.length, 1, "Refresh queues one mocked snapshot command");
assert.equal(mobile.inserts[0].action, "snapshot");
assert.equal(mobile.inserts[0].status, "queued");
assert.equal(mobile.inserts[0].printer, "p1p");
const refreshSrc = await page.locator("[data-jog-frame]").getAttribute("src");
assert.match(refreshSrc || "", /[?&]t=\d+/, "jog refresh cache-busts the frame");
assert.match(await page.locator("[data-jog-when]").innerText(), /Captured /);

await page.locator("#p1p-jog [data-dir='x+']").click();
await page.waitForFunction(() => {
  const status = document.querySelector("[data-jog-status]");
  return status && /move/i.test(status.textContent || "") && /mocked/i.test(status.textContent || "");
}, null, { timeout: 8000 });
assert.equal(mobile.inserts.length, 2, "jog move queues a second command");
assert.equal(mobile.inserts[1].action, "move");
const moveSrc = await page.locator("[data-jog-frame]").getAttribute("src");
assert.match(moveSrc || "", /live_latest\.jpg\?t=\d+/, "move auto-refreshes the jog frame");
assert.notEqual(moveSrc, refreshSrc, "move uses a fresh cache-bust stamp");

await page.locator("#p1p-jog-close").click();
await page.waitForFunction(() => !document.getElementById("p1p-jog").open);
assert.equal(await page.locator("#p1p-jog").evaluate((el) => el.open), false, "Close hides jog panel");
const cardSrc = await page.locator(".card[data-printer=p1p] .now-pic img").getAttribute("src");
assert.match(cardSrc || "", /live_latest\.jpg\?t=\d+/, "closing jog shows the fresh P1P card photo");
assert.match(await page.locator(".card[data-printer=p1p] .now-pic figcaption").innerText(), /Camera/i);

await page.locator("#p1p-jog-close").click().catch(() => {});
await page.screenshot({ path: "/tmp/p1p-jog-closed-390.png" });
await page.locator(".card[data-printer=p1p] [data-p1p-jog]").click();
await page.waitForSelector("#p1p-jog[open]");
await page.waitForTimeout(400);
await page.screenshot({ path: "/tmp/p1p-jog-open-390.png" });

const locked = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true
});
await locked.route("**/rest/v1/printer_latest**", async (route) => {
  const url = route.request().url();
  const row = {
    printer: "p1p",
    state: "RUNNING",
    image_url: "https://example.com/p1p.jpg",
    image_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  const single = /printer=eq\.p1p/.test(url);
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(single ? row : [row, { printer: "u1", state: "idle" }])
  });
});
await locked.route("**/rest/v1/p1p_jog_commands**", async (route) => {
  await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
});
await locked.goto(base, { waitUntil: "domcontentloaded" });
await locked.waitForSelector("#cards .card h2", { timeout: 20000 });
await locked.locator(".card[data-printer=p1p] [data-p1p-jog]").click();
await locked.waitForSelector("#p1p-jog[open]");
await locked.waitForSelector("[data-jog-lock]:not([hidden])");
assert.equal(await locked.locator("[data-jog-lock]").innerText(), "P1P is printing — manual jog locked");
assert.equal(await locked.locator("[data-jog-move]").first().isDisabled(), true, "move locked while printing");
assert.equal(await locked.locator("[data-jog-stop]").isDisabled(), false, "Stop stays clickable while locked");
await locked.screenshot({ path: "/tmp/p1p-jog-locked-390.png" });
await locked.close();

const phone320 = await openAt(320, 844);
await phone320.page.locator(".card[data-printer=p1p] [data-p1p-jog]").click();
await phone320.page.waitForSelector("#p1p-jog[open]");
const ov320 = await overflow(phone320.page);
assert.ok(ov320.scroll <= ov320.client + 1, "320px no horizontal overflow");
assert.equal(await phone320.page.locator("[data-live-refresh]").count(), 2, "both cards keep Refresh at 320px");
await phone320.page.screenshot({ path: "/tmp/p1p-jog-open-320.png" });

const desktop = await openAt(1280, 800);
await desktop.page.locator(".card[data-printer=p1p] [data-p1p-jog]").click();
await desktop.page.waitForSelector("#p1p-jog[open]");
const desk = await overflow(desktop.page);
assert.ok(desk.scroll <= desk.client + 1, "1280px no horizontal overflow");
await desktop.page.screenshot({ path: "/tmp/p1p-jog-open-1280.png" });

await browser.close();
console.log("jog ui ok");
