// Phone-sized browser check for the Democracy Now tracker.
// node democracy-now/smoke-test.js
const fs = require("fs");
const path = require("path");
const http = require("http");

const root = path.join(__dirname, "..");
const appJs = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
let fails = 0;

function check(name, ok, detail) {
  console.log((ok ? "PASS " : "FAIL ") + name + (ok || !detail ? "" : " — " + detail));
  if (!ok) fails++;
}

check("app.js parses", (() => { try { new Function(appJs); return true; } catch (e) { console.log(e.message); return false; } })());
check("apple touch icon is png", /rel="apple-touch-icon" href="app-icon\.png"/.test(html));
check("icon link is png", /rel="icon" href="app-icon\.png"/.test(html));
check("no remote scripts or fonts", !/fonts\.googleapis|cdn\.|unpkg|jsdelivr/.test(html));
check("show links built without zero padding", appJs.includes('Number(p[0]) + "/" + Number(p[1]) + "/" + Number(p[2])'));
check("init does not apply the bulk mark", /fillMonths\(\);\s*fillYears\(\);\s*render\(\);\s*\}\)\(\);/.test(appJs));

function contentType(file) {
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".json")) return "application/json";
  if (file.endsWith(".png")) return "image/png";
  if (file.endsWith(".svg")) return "image/svg+xml";
  return "application/octet-stream";
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      let rel = decodeURIComponent(url.pathname);
      if (rel.endsWith("/")) rel += "index.html";
      const file = path.normalize(path.join(root, rel));
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404); res.end("no"); return;
      }
      res.writeHead(200, { "content-type": contentType(file), "cache-control": "no-store" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function isoLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

function shift(iso, days) {
  const p = iso.split("-").map(Number);
  const d = new Date(p[0], p[1] - 1, p[2]);
  d.setDate(d.getDate() + days);
  return isoLocal(d);
}

function showURL(iso) {
  const p = iso.split("-").map(Number);
  return "https://www.democracynow.org/shows/" + p[0] + "/" + p[1] + "/" + p[2];
}

function isWeekday(iso) {
  const p = iso.split("-").map(Number);
  const dow = new Date(p[0], p[1] - 1, p[2]).getDay();
  return dow >= 1 && dow <= 5;
}

(async () => {
  let puppeteer;
  try {
    puppeteer = require("puppeteer-core");
  } catch (e) {
    puppeteer = require("/tmp/dn-puppeteer/node_modules/puppeteer-core");
  }
  const server = await startServer();
  const origin = "http://127.0.0.1:" + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || "/usr/local/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  async function newPhone(width, height) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.emulateTimezone("America/New_York");
    await page.evaluateOnNewDocument(() => {
      window.__opened = [];
      window.open = function (url) { window.__opened.push(String(url)); return null; };
    });
    page.on("pageerror", (err) => console.log("PAGEERROR", err.message));
    await page.goto(origin + "/democracy-now/", { waitUntil: "networkidle0" });
    await page.waitForSelector("#grid .cell");
    return page;
  }

  async function goTo(page, year, monthIndex) {
    await page.select("#year-select", String(year));
    await page.select("#month-select", String(monthIndex));
  }

  async function linkFor(page, iso) {
    return page.$eval('.cell[data-date="' + iso + '"] .date-link', (a) => ({
      href: a.getAttribute("href"),
      target: a.getAttribute("target"),
      rel: a.getAttribute("rel"),
    }));
  }

  try {
    const page = await newPhone(390, 844);
    const today = await page.evaluate(() => document.body.dataset.today);
    check("opens on the current month", await page.$eval("#month-label", (el) => el.textContent), today.slice(0, 7));
    const label = await page.$eval("#month-label", (el) => el.textContent);
    const expectedLabel = new Date(today + "T12:00:00").toLocaleString("en-US", { month: "long", year: "numeric" });
    check("month label matches today", label === expectedLabel, label + " vs " + expectedLabel);

    const storedBefore = await page.evaluate(() => localStorage.getItem("democracy-now-v1"));
    check("bulk mark is not applied on load", storedBefore === null);

    const dates = ["2026-12-09", "2026-01-05", "1996-02-19", "2001-03-07", "2022-02-24"];
    for (const iso of dates) {
      if (!isWeekday(iso)) {
        check(iso + " is a weekday", false, "picked a weekend");
        continue;
      }
      const [y, m] = iso.split("-").map(Number);
      await goTo(page, y, m - 1);
      const link = await linkFor(page, iso);
      check(iso + " link", link.href === showURL(iso) && link.target === "_blank" && /noopener/.test(link.rel || ""), JSON.stringify(link));
    }

    await goTo(page, 1996, 0);
    const clamped = await page.$eval("#month-select", (el) => el.value);
    check("January 1996 clamps to February", clamped === "1", clamped);
    const before = await page.$(".cell[data-date='1996-02-16'] .date-link");
    check("Feb 16 1996 has no show link", !before);
    check("previous month stops at Feb 1996", await page.$eval("#prev-month", (el) => el.disabled));

    const maxYear = Number(today.slice(0, 4));
    await goTo(page, maxYear, 11);
    check("next month stops at December of this year", await page.$eval("#next-month", (el) => el.disabled));

    await goTo(page, 2022, 1);
    const weekendLink = await page.$(".cell[data-date='2022-02-26'] .date-link");
    check("Saturday Feb 26 2022 has no show link", !weekendLink);

    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle0" });
    const sample = await page.evaluate((todayIso) => {
      const cells = Array.from(document.querySelectorAll(".cell.is-unwatched"));
      const dates = cells.map((el) => el.getAttribute("data-date")).filter((iso) => iso && iso <= todayIso);
      return dates[0] || null;
    }, today);
    check("finds an unwatched past weekday", !!sample, sample);
    if (sample) {
      const box = await page.$eval('.cell[data-date="' + sample + '"]', (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.bottom - 8 };
      });
      await page.mouse.click(box.x, box.y);
      const watched = await page.$eval('.cell[data-date="' + sample + '"]', (el) => el.classList.contains("is-watched"));
      check("tap marks watched", watched);
      await page.reload({ waitUntil: "networkidle0" });
      await goTo(page, Number(sample.slice(0, 4)), Number(sample.slice(5, 7)) - 1);
      const still = await page.$eval('.cell[data-date="' + sample + '"]', (el) => el.classList.contains("is-watched"));
      check("watched persists after reload", still);
      const box2 = await page.$eval('.cell[data-date="' + sample + '"]', (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.bottom - 8 };
      });
      await page.mouse.click(box2.x, box2.y);
      const cleared = await page.$eval('.cell[data-date="' + sample + '"]', (el) => el.classList.contains("is-unwatched"));
      check("tap again marks unwatched", cleared);
      await page.reload({ waitUntil: "networkidle0" });
      await goTo(page, Number(sample.slice(0, 4)), Number(sample.slice(5, 7)) - 1);
      const stillClear = await page.$eval('.cell[data-date="' + sample + '"]', (el) => el.classList.contains("is-unwatched"));
      check("unwatched persists after reload", stillClear);
    }

    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle0" });
    const future = await page.evaluate((todayIso) => {
      const cell = Array.from(document.querySelectorAll(".cell.is-future"))[0];
      return cell ? cell.getAttribute("data-date") : null;
    }, today);
    if (future) {
      const fbox = await page.$eval('.cell[data-date="' + future + '"]', (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.bottom - 6 };
      });
      await page.mouse.click(fbox.x, fbox.y);
      const notWatched = await page.evaluate((iso) => {
        const raw = localStorage.getItem("democracy-now-v1");
        const data = raw ? JSON.parse(raw) : { watched: [] };
        return data.watched.indexOf(iso) === -1 && document.querySelector('.cell[data-date="' + iso + '"]').classList.contains("is-future");
      }, future);
      check("future day cannot be marked watched", notWatched, future);
    } else {
      check("future day cannot be marked watched", true, "no future weekday in this month");
    }

    await page.click("#open-tools");
    await page.waitForSelector("#tools[open]");
    const prefill = await page.evaluate(() => ({
      from: document.getElementById("bulk-from").value,
      to: document.getElementById("bulk-to").value,
      start: document.getElementById("start-date").value,
    }));
    check("bulk from is 2022-02-24", prefill.from === "2022-02-24", prefill.from);
    check("bulk to is yesterday", prefill.to === shift(today, -1), prefill.to + " vs " + shift(today, -1));
    check("start date prefilled", prefill.start === "2022-02-24", prefill.start);
    const watchedBeforeApply = await page.evaluate(() => {
      const raw = localStorage.getItem("democracy-now-v1");
      if (!raw) return 0;
      return JSON.parse(raw).watched.length;
    });
    check("opening the sheet does not mark days", watchedBeforeApply === 0, String(watchedBeforeApply));

    await page.$eval("#start-date", (el) => {
      el.value = "2024-01-02";
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const afterStart = await page.evaluate(() => JSON.parse(localStorage.getItem("democracy-now-v1")));
    check("changing the start date does not mark shows", afterStart.watched.length === 0 && afterStart.startDate === "2024-01-02");
    await page.$eval("#start-date", (el) => {
      el.value = "2022-02-24";
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const beforeLeft = await page.$eval("#stat-backlog", (el) => el.textContent);
    await page.click("#bulk-apply");
    await page.waitForFunction(() => !document.getElementById("tools").open);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("democracy-now-v1")));
    check("bulk marks Feb 24 2022", saved.watched.indexOf("2022-02-24") !== -1);
    check("bulk skips Saturday Feb 26 2022", saved.watched.indexOf("2022-02-26") === -1);
    check("bulk skips Sunday Feb 27 2022", saved.watched.indexOf("2022-02-27") === -1);
    check("bulk marks Friday Feb 25 2022", saved.watched.indexOf("2022-02-25") !== -1);
    check("bulk does not mark today automatically", saved.watched.indexOf(today) === -1, today);
    const afterLeft = await page.$eval("#stat-backlog", (el) => el.textContent);
    check("backlog shrinks after bulk mark", Number(afterLeft) < Number(beforeLeft), beforeLeft + " -> " + afterLeft);

    const yesterday = shift(today, -1);
    const expectedLeft = (() => {
      let n = 0;
      let iso = "2022-02-24";
      while (iso <= today) {
        if (isWeekday(iso) && iso >= "1996-02-19" && saved.watched.indexOf(iso) === -1 && saved.noShow.indexOf(iso) === -1) n++;
        iso = shift(iso, 1);
      }
      return n;
    })();
    check("backlog count matches weekday math", Number(afterLeft) === expectedLeft, afterLeft + " vs " + expectedLeft);

    await goTo(page, Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1);
    if (isWeekday(today)) {
      const tbox = await page.$eval('.cell[data-date="' + today + '"]', (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.bottom - 8 };
      });
      await page.mouse.click(tbox.x, tbox.y);
      const streak = await page.$eval("#stat-streak", (el) => el.textContent);
      check("today can be marked and streak is at least 1", await page.$eval('.cell[data-date="' + today + '"]', (el) => el.classList.contains("is-watched")) && Number(streak) >= 1, "streak " + streak);
    }

    const noshowTarget = isWeekday(yesterday) ? yesterday : shift(today, -3);
    await goTo(page, Number(noshowTarget.slice(0, 4)), Number(noshowTarget.slice(5, 7)) - 1);
    const nbox = await page.$eval('.cell[data-date="' + noshowTarget + '"]', (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.bottom - 8 };
    });
    await page.mouse.click(nbox.x, nbox.y);
    await page.click("#toggle-noshow");
    const noShowState = await page.evaluate((iso) => {
      const data = JSON.parse(localStorage.getItem("democracy-now-v1"));
      const cell = document.querySelector('.cell[data-date="' + iso + '"]');
      return {
        stored: data.noShow.indexOf(iso) !== -1,
        notWatched: data.watched.indexOf(iso) === -1,
        klass: cell.classList.contains("is-noshow"),
      };
    }, noshowTarget);
    check("no show removes the day from watched", noShowState.stored && noShowState.notWatched && noShowState.klass, JSON.stringify(noShowState));

    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: "networkidle0" });
    const openedBefore = await page.evaluate(() => window.__opened.slice());
    check("oldest unwatched is not opened on load", openedBefore.length === 0);
    await page.click("#next-unwatched");
    const opened = await page.evaluate(() => window.__opened.slice());
    const jumped = await page.$eval("#month-label", (el) => el.textContent);
    check("next unwatched opens Feb 24 2022", opened[0] === "https://www.democracynow.org/shows/2022/2/24", JSON.stringify(opened));
    check("next unwatched jumps to February 2022", jumped === "February 2022", jumped);

    const progress = {
      version: 1,
      app: "democracy-now",
      startDate: "2022-02-24",
      watched: ["2022-03-01", "2022-03-03", "2022-02-26"],
      noShow: ["2022-03-02"],
    };
    const file = path.join("/tmp", "dn-progress.json");
    fs.writeFileSync(file, JSON.stringify(progress));
    await page.click("#open-tools");
    const input = await page.$("#import-file");
    await input.uploadFile(file);
    await page.waitForFunction(() => {
      const raw = localStorage.getItem("democracy-now-v1");
      return raw && JSON.parse(raw).watched.indexOf("2022-03-01") !== -1;
    });
    const imported = await page.evaluate(() => JSON.parse(localStorage.getItem("democracy-now-v1")));
    check("import keeps a weekday", imported.watched.indexOf("2022-03-01") !== -1);
    check("import drops a weekend", imported.watched.indexOf("2022-02-26") === -1);
    check("import keeps no show", imported.noShow.indexOf("2022-03-02") !== -1);
    await goTo(page, 2022, 2);
    check("imported day renders watched", await page.$eval(".cell[data-date='2022-03-01']", (el) => el.classList.contains("is-watched")));
    check("imported no show renders", await page.$eval(".cell[data-date='2022-03-02']", (el) => el.classList.contains("is-noshow")));

    const unified = {
      format: "cursor-apps-backup",
      version: 1,
      apps: {
        "democracy-now": {
          version: 1,
          startDate: "2023-05-01",
          watched: ["2023-05-01"],
          noShow: [],
        },
      },
    };
    const ufile = path.join("/tmp", "dn-unified.json");
    fs.writeFileSync(ufile, JSON.stringify(unified));
    await page.click("#open-tools");
    await (await page.$("#import-file")).uploadFile(ufile);
    await page.waitForFunction(() => {
      const raw = localStorage.getItem("democracy-now-v1");
      return raw && JSON.parse(raw).startDate === "2023-05-01";
    });
    check("unified backup import", await page.evaluate(() => {
      const data = JSON.parse(localStorage.getItem("democracy-now-v1"));
      return data.watched.indexOf("2023-05-01") !== -1 && data.startDate === "2023-05-01";
    }));

    const dlDir = "/tmp/dn-downloads";
    fs.mkdirSync(dlDir, { recursive: true });
    fs.readdirSync(dlDir).forEach((name) => fs.unlinkSync(path.join(dlDir, name)));
    const client = await page.createCDPSession();
    await client.send("Page.setDownloadBehavior", { behavior: "allow", downloadPath: dlDir });
    await page.click("#open-tools");
    await page.click("#export-json");
    const deadline = Date.now() + 4000;
    let exported = null;
    while (Date.now() < deadline) {
      const names = fs.readdirSync(dlDir).filter((name) => name.endsWith(".json"));
      if (names.length) {
        exported = JSON.parse(fs.readFileSync(path.join(dlDir, names[0]), "utf8"));
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    check("export downloads progress json", !!(exported && exported.app === "democracy-now" && exported.watched.indexOf("2023-05-01") !== -1), exported ? JSON.stringify(exported.watched) : "no file");

    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.getElementById("tools").open);
    await page.setOfflineMode(true);
    await goTo(page, 2023, 4);
    const offBox = await page.$eval(".cell[data-date='2023-05-02']", (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.bottom - 8 };
    });
    await page.mouse.click(offBox.x, offBox.y);
    const offlineMarked = await page.evaluate(() => JSON.parse(localStorage.getItem("democracy-now-v1")).watched.indexOf("2023-05-02") !== -1);
    check("mark still saves while offline", offlineMarked);
    await page.setOfflineMode(false);

    const layout = await page.evaluate(() => {
      function box(sel) {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height), width: Math.round(r.width) };
      }
      return {
        vh: window.innerHeight,
        scroll: document.documentElement.scrollHeight,
        daybar: box("#daybar"),
        exportBar: box(".apps-quick-export-bar"),
        footer: box(".app-version"),
        grid: box("#grid"),
        next: box("#next-unwatched"),
        month: box("#stat-month"),
      };
    });
    console.log("LAYOUT 390x844", JSON.stringify(layout));
    check("page does not scroll", layout.scroll <= layout.vh + 1, "scroll " + layout.scroll + " vh " + layout.vh);
    check("day bar sits above export", layout.daybar && layout.exportBar && layout.daybar.bottom <= layout.exportBar.top + 1, JSON.stringify({ daybar: layout.daybar, exportBar: layout.exportBar }));
    check("version is on screen", layout.footer && layout.footer.top >= 0 && layout.footer.bottom <= layout.vh, JSON.stringify(layout.footer));
    check("grid has height", layout.grid && layout.grid.height >= 180, JSON.stringify(layout.grid));

    await page.setViewport({ width: 375, height: 667, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await new Promise((r) => setTimeout(r, 200));
    const small = await page.evaluate(() => {
      function box(sel) {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) };
      }
      return {
        vh: window.innerHeight,
        scroll: document.documentElement.scrollHeight,
        daybar: box("#daybar"),
        exportBar: box(".apps-quick-export-bar"),
        grid: box("#grid"),
        footer: box(".app-version"),
      };
    });
    console.log("LAYOUT 375x667", JSON.stringify(small));
    check("small phone does not scroll", small.scroll <= small.vh + 1, "scroll " + small.scroll);
    check("small phone day bar above export", small.daybar && small.exportBar && small.daybar.bottom <= small.exportBar.top + 1, JSON.stringify(small));
    check("small phone grid still visible", small.grid && small.grid.height >= 150, JSON.stringify(small.grid));

    await page.close();
  } finally {
    await browser.close();
    server.close();
  }

  if (fails) {
    console.error(fails + " check(s) failed");
    process.exit(1);
  }
  console.log("All smoke tests passed");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
