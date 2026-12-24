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

const jpeg = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=", "base64");

function overflow(page) {
  return page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth
  }));
}

async function openAt(width, height, opts) {
  opts = opts || {};
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: width < 900,
    hasTouch: width < 900
  });
  const inserts = [];
  const rows = {};
  const polls = {};
  await page.route("**/printer-snapshots/**", async (route) => {
    await route.fulfill({ status: 200, contentType: "image/jpeg", body: jpeg });
  });
  await page.route("**/rest/v1/printer_latest**", async (route) => {
    const body = [
      {
        printer: "p1p",
        state: "idle",
        image_url: "https://ezdurvqypjrnwvnrcjor.supabase.co/storage/v1/object/public/printer-snapshots/p1p/old.jpg",
        image_at: "2026-12-24T12:00:00.000Z",
        updated_at: "2026-12-24T12:00:00.000Z"
      },
      {
        printer: "u1",
        state: "idle",
        image_url: "https://ezdurvqypjrnwvnrcjor.supabase.co/storage/v1/object/public/printer-snapshots/u1/old.jpg",
        image_at: "2026-12-24T12:00:00.000Z",
        updated_at: "2026-12-24T12:00:00.000Z"
      }
    ];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.route("**/rest/v1/p1p_jog_commands**", async (route) => {
    const req = route.request();
    if (req.method() === "POST") {
      const payload = JSON.parse(req.postData() || "{}");
      inserts.push(payload);
      const printer = payload.printer === "u1" ? "u1" : "p1p";
      const id = printer === "u1"
        ? "22222222-2222-2222-2222-222222222222"
        : "11111111-1111-1111-1111-111111111111";
      rows[id] = {
        id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        printer,
        action: payload.action || "snapshot",
        status: "queued",
        message: null,
        snapshot_url: null
      };
      polls[id] = 0;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(rows[id])
      });
      return;
    }
    const url = req.url();
    const match = url.match(/id=eq\.([0-9a-f-]+)/i);
    if (match) {
      const id = match[1];
      polls[id] = (polls[id] || 0) + 1;
      const row = rows[id];
      if (!row) {
        await route.fulfill({ status: 200, contentType: "application/json", body: "null" });
        return;
      }
      const delay = opts.holdPolls || 0;
      if (polls[id] <= delay) {
        row.status = "running";
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(row) });
        return;
      }
      row.status = "done";
      row.message = "mocked";
      row.snapshot_url = "https://ezdurvqypjrnwvnrcjor.supabase.co/storage/v1/object/public/printer-snapshots/" + row.printer + "/live_latest.jpg";
      row.updated_at = new Date().toISOString();
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(row) });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(Object.values(rows))
    });
  });
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#cards .card h2", { timeout: 20000 });
  return { page, inserts };
}

const mobile = await openAt(390, 844, { holdPolls: 3 });
const page = mobile.page;

assert.equal(await page.locator("[data-live-refresh=p1p]").count(), 1);
assert.equal(await page.locator("[data-live-refresh=u1]").count(), 1);

const beforeP1p = await page.locator(".card[data-printer=p1p] .now-pic img").getAttribute("src");
const beforeU1 = await page.locator(".card[data-printer=u1] .now-pic img").getAttribute("src");
assert.match(beforeP1p || "", /p1p\/old\.jpg/);
assert.match(beforeU1 || "", /u1\/old\.jpg/);

await page.locator("[data-live-refresh=p1p]").click();
await page.waitForFunction(() => {
  const btn = document.querySelector("[data-live-refresh=p1p]");
  return btn && btn.disabled && /Refreshing/i.test(btn.textContent || "");
}, null, { timeout: 4000 });
assert.equal(await page.locator("[data-live-refresh=u1]").isDisabled(), false, "U1 stays clickable while P1P refreshes");
assert.match(await page.locator("[data-cam-note=p1p]").innerText(), /Refreshing/);

await page.locator("[data-live-refresh=u1]").click();
await page.waitForFunction(() => {
  const btn = document.querySelector("[data-live-refresh=u1]");
  return btn && btn.disabled;
}, null, { timeout: 4000 });
assert.equal(mobile.inserts.length, 2, "both printers queued a snapshot");
assert.equal(mobile.inserts[0].printer, "p1p");
assert.equal(mobile.inserts[0].action, "snapshot");
assert.equal(mobile.inserts[0].status, "queued");
assert.equal(mobile.inserts[1].printer, "u1");
assert.equal(mobile.inserts[1].action, "snapshot");

await page.waitForFunction(() => {
  const p1p = document.querySelector(".card[data-printer=p1p] .now-pic img");
  const u1 = document.querySelector(".card[data-printer=u1] .now-pic img");
  return p1p && u1 && /p1p\/live_latest\.jpg\?t=\d+/.test(p1p.getAttribute("src") || "") &&
    /u1\/live_latest\.jpg\?t=\d+/.test(u1.getAttribute("src") || "");
}, null, { timeout: 8000 });

assert.equal(await page.locator("[data-live-refresh=p1p]").isDisabled(), false);
assert.equal(await page.locator("[data-live-refresh=u1]").isDisabled(), false);
assert.match(await page.locator(".card[data-printer=p1p] .now-pic figcaption").innerText(), /Camera/i);
assert.match(await page.locator(".card[data-printer=u1] .now-pic figcaption").innerText(), /Camera/i);

const layout = await page.evaluate(() => {
  const buttons = [...document.querySelectorAll("[data-live-refresh]")].map((btn) => {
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
    buttons,
    pageScroll: document.documentElement.scrollWidth,
    pageClient: document.documentElement.clientWidth
  };
});
assert.ok(layout.pageScroll <= layout.pageClient + 1, "390px no horizontal overflow");
for (const btn of layout.buttons) {
  assert.ok(btn.w >= 44 && btn.h >= 28, btn.text + " is a tap target");
  assert.ok(btn.x >= -1 && btn.x + btn.w <= 391, btn.text + " not clipped");
  assert.equal(btn.overflow, false, btn.text + " text not clipped");
  assert.ok(!/^50%|999/.test(btn.radius), btn.text + " is not a pill: " + btn.radius);
}
const captions = await page.evaluate(() => [...document.querySelectorAll(".now-pic figcaption")].map((el) => ({
  text: (el.textContent || "").trim(),
  clipped: el.scrollWidth > el.clientWidth + 1
})));
for (const cap of captions) {
  assert.ok(/Camera/i.test(cap.text), "camera caption present");
  assert.equal(cap.clipped, false, "camera time is not truncated: " + cap.text);
}

const closed = await overflow(page);
assert.ok(closed.scroll <= closed.client + 1, "closed NOW view no overflow");
await page.screenshot({ path: "/tmp/printer-live-refresh-390.png" });

const phone320 = await openAt(320, 844);
const ov320 = await overflow(phone320.page);
assert.ok(ov320.scroll <= ov320.client + 1, "320px no horizontal overflow");
const geom320 = await phone320.page.evaluate(() => {
  return [...document.querySelectorAll("[data-live-refresh]")].map((btn) => {
    const r = btn.getBoundingClientRect();
    return { text: btn.textContent.trim(), x: r.x, right: r.right, w: r.width, h: r.height, overflow: btn.scrollWidth > btn.clientWidth + 1 };
  });
});
for (const btn of geom320) {
  assert.ok(btn.x >= -1 && btn.right <= 321, btn.text + " stays in 320px");
  assert.equal(btn.overflow, false, btn.text + " not clipped at 320px");
}
await phone320.page.screenshot({ path: "/tmp/printer-live-refresh-320.png" });

await browser.close();
console.log("photo refresh ui ok");
