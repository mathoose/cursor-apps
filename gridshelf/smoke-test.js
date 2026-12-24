#!/usr/bin/env node
"use strict";

var assert = require("assert");
var fs = require("fs");
var path = require("path");
var puppeteer = require(process.env.PUPPETEER_PATH || "/tmp/gs-puppeteer/node_modules/puppeteer-core");

var ROOT = path.join(__dirname, "..");
var BASE = process.env.GRIDSHELF_URL || "http://127.0.0.1:8080/gridshelf/";

function overflow(page) {
  return page.evaluate(function () {
    var doc = document.documentElement;
    return {
      overflowX: Math.max(doc.scrollWidth, document.body.scrollWidth) - doc.clientWidth,
      clientWidth: doc.clientWidth,
    };
  });
}

async function boot(page, storage) {
  await page.evaluateOnNewDocument(function (entries) {
    Object.keys(entries || {}).forEach(function (key) {
      localStorage.setItem(key, entries[key]);
    });
  }, storage || {});
  var errors = [];
  page.on("pageerror", function (err) { errors.push(String(err)); });
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForFunction(function () {
    var boot = document.getElementById("boot-fallback");
    return boot && boot.hidden && document.getElementById("land-builder");
  }, { timeout: 8000 });
  return errors;
}

(async function () {
  var html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  assert.ok(html.indexOf("<!-- build: gridshelf-v1 -->") >= 0, "build comment");
  assert.ok(html.indexOf('rel="apple-touch-icon" href="app-icon.png"') >= 0, "png home icon");
  assert.ok(html.indexOf("GridShelf Designer v6.6") >= 0, "designer title");
  assert.ok(fs.existsSync(path.join(__dirname, "app-icon.png")), "icon png");

  var browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--enable-unsafe-swiftshader"],
  });

  try {
    var page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    var errors = await boot(page, {});
    var landingOverflow = await overflow(page);
    assert.ok(landingOverflow.overflowX <= 1, "landing overflow " + landingOverflow.overflowX);

    await page.waitForFunction(function () {
      var loading = document.getElementById("loading");
      return window.__gridshelf && window.__gridshelf.ready && loading && loading.style.display === "none";
    }, { timeout: 60000 });
    await page.click("#land-builder");

    var ready = await page.evaluate(function () {
      return {
        canvas: !!document.querySelector("#view canvas"),
        h1: document.querySelector("header h1") && document.querySelector("header h1").textContent,
        back: !!document.querySelector("header .apps-home-back"),
        landHidden: document.getElementById("landing").classList.contains("hide"),
      };
    });
    assert.ok(ready.canvas, "3D canvas");
    assert.strictEqual(ready.h1, "GridShelf Designer v6.6");
    assert.ok(ready.back, "back control");
    assert.ok(ready.landHidden, "landing closed");

    var builderOverflow = await overflow(page);
    assert.ok(builderOverflow.overflowX <= 1, "builder overflow " + builderOverflow.overflowX);

    await page.click('.tabs button[data-v="cab"]');
    await new Promise(function (resolve) { setTimeout(resolve, 300); });
    var cabOverflow = await overflow(page);
    var bodyOverflow = await page.evaluate(function () {
      return document.body.scrollWidth - document.documentElement.clientWidth;
    });
    assert.ok(cabOverflow.overflowX <= 1, "cabinet overflow " + cabOverflow.overflowX);
    assert.ok(bodyOverflow <= 1, "cabinet body overflow " + bodyOverflow);

    var stl = await page.evaluate(function () {
      var g = window.__gridshelf;
      var bytes = g.stlBytes(g.meshOf(g.G.panel(g.S.nx, g.S.ny, g.S.hole)));
      return bytes && bytes.length;
    });
    assert.ok(stl > 84, "shelf STL bytes");

    await page.click("#bshelf");
    await page.waitForFunction(function () {
      var status = document.getElementById("status");
      return status && /stl/i.test(status.textContent || "");
    }, { timeout: 30000 });

    var chrome = await page.evaluate(function () {
      function box(el) {
        if (!el) return null;
        var r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
      }
      var back = document.querySelector("header .apps-home-back");
      var exp = document.getElementById("appsQuickExport");
      var ver = document.querySelector(".app-version");
      return { back: box(back), exp: box(exp), ver: box(ver), versionText: ver && ver.textContent };
    });
    assert.ok(chrome.back && chrome.back.width >= 40 && chrome.back.height >= 40, "back button visible");
    assert.ok(chrome.exp && chrome.exp.height > 0, "export visible");
    assert.ok(chrome.ver && /v1/.test(chrome.versionText || ""), "version visible");

    assert.deepStrictEqual(errors.filter(function (e) { return e.indexOf("favicon") < 0; }), []);

    var corrupt = await browser.newPage();
    await corrupt.setViewport({ width: 320, height: 720, deviceScaleFactor: 2 });
    var corruptErrors = await boot(corrupt, {
      gridshelf_v6_saved: '{"nope":true}',
      gridshelf_v6_exports: '"bad"',
    });
    await corrupt.waitForFunction(function () {
      return window.__gridshelf && window.__gridshelf.ready;
    }, { timeout: 60000 });
    await corrupt.click("#land-builder");
    var savedText = await corrupt.$eval("#savelist", function (el) { return el.textContent; });
    assert.ok(/No saved cabinets/.test(savedText), "corrupt saved list falls back");
    var corruptOverflow = await overflow(corrupt);
    assert.ok(corruptOverflow.overflowX <= 1, "320 overflow " + corruptOverflow.overflowX);
    assert.deepStrictEqual(corruptErrors.filter(function (e) { return /saved\.map|hist\.map/.test(e); }), []);

    console.log("gridshelf smoke ok");
  } finally {
    await browser.close();
  }
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
