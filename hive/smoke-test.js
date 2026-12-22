#!/usr/bin/env node
"use strict";

var assert = require("assert");
var fs = require("fs");
var http = require("http");
var path = require("path");
var { JSDOM } = require(process.env.JSDOM_PATH || "/tmp/hive-jsdom/node_modules/jsdom");

var ROOT = path.join(__dirname, "..");
var PORT = 18080;

function fetchLocal(url) {
  return new Promise(function (resolve, reject) {
    http.get(url, function (res) {
      var chunks = [];
      res.on("data", function (chunk) { chunks.push(chunk); });
      res.on("end", function () {
        var body = Buffer.concat(chunks).toString("utf8");
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 300,
          status: res.statusCode,
          json: function () { return Promise.resolve(JSON.parse(body)); },
          text: function () { return Promise.resolve(body); },
        });
      });
    }).on("error", reject);
  });
}

function startServer() {
  return new Promise(function (resolve) {
    var server = http.createServer(function (req, res) {
      var urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      if (urlPath === "/") urlPath = "/index.html";
      var file = path.join(ROOT, urlPath.replace(/^\//, ""));
      if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404);
        res.end("missing");
        return;
      }
      var ext = path.extname(file);
      var type = ext === ".js" ? "text/javascript" : ext === ".json" ? "application/json" : ext === ".css" ? "text/css" : "text/html";
      res.writeHead(200, { "Content-Type": type });
      res.end(fs.readFileSync(file));
    });
    server.listen(PORT, "127.0.0.1", function () { resolve(server); });
  });
}

function loadPage(htmlPath, url, storage) {
  var html = fs.readFileSync(htmlPath, "utf8");
  var dom = new JSDOM(html, {
    url: url,
    runScripts: "dangerously",
    resources: "usable",
    pretendToBeVisual: true,
    beforeParse: function (window) {
      window.fetch = function (href) {
        var abs = new URL(href, url).href;
        return fetchLocal(abs);
      };
      Object.keys(storage || {}).forEach(function (key) {
        window.localStorage.setItem(key, storage[key]);
      });
    },
  });
  return new Promise(function (resolve, reject) {
    var started = Date.now();
    (function wait() {
      var boot = dom.window.document.getElementById("boot-fallback") || dom.window.document.getElementById("status");
      var ready = htmlPath.indexOf("hive") >= 0
        ? boot && boot.hidden
        : dom.window.document.querySelectorAll("[data-app-id]").length > 0;
      if (ready) return resolve(dom);
      if (Date.now() - started > 8000) return reject(new Error("page did not boot: " + url));
      setTimeout(wait, 50);
    })();
  });
}

async function main() {
  var server = await startServer();
  try {
    var hive = await loadPage(path.join(ROOT, "hive", "index.html"), "http://127.0.0.1:" + PORT + "/hive/", {});
    var doc = hive.window.document;
    assert.ok(doc.querySelector("h1") && /Hive/.test(doc.querySelector("h1").textContent));
    assert.ok(doc.querySelector(".room"), "rooms rendered");
    assert.ok(doc.querySelector(".seat a"), "first seat rendered");
    assert.ok(doc.getElementById("boot-fallback").hidden);

    hive.window.document.querySelector('[data-tab="notes"]').click();
    assert.ok(doc.getElementById("noteText"), "notes view");
    hive.window.document.querySelector('[data-tab="desk"]').click();
    assert.ok(/Reports from pull requests/.test(doc.getElementById("deskView").textContent));

    var corrupt = await loadPage(path.join(ROOT, "hive", "index.html"), "http://127.0.0.1:" + PORT + "/hive/", {
      "hive-v1": "{not json",
    });
    assert.ok(corrupt.window.document.querySelector(".room"), "corrupt storage still paints");

    var shaped = await loadPage(path.join(ROOT, "hive", "index.html"), "http://127.0.0.1:" + PORT + "/hive/", {
      "hive-v1": JSON.stringify({ rooms: "nope", notes: { id: 1 }, archived: "x" }),
    });
    assert.ok(shaped.window.document.querySelector(".seat a"), "wrong stored shape still paints");

    var home = await loadPage(path.join(ROOT, "index.html"), "http://127.0.0.1:" + PORT + "/", {});
    assert.ok(home.window.document.querySelector(".app"), "launcher grid rendered");
    assert.ok(home.window.document.getElementById("roomsToggle"), "rooms toggle");
    home.window.document.getElementById("roomsToggle").click();
    assert.ok(home.window.document.querySelector(".hive-room"), "rooms view rendered");

    var hiddenHome = await loadPage(path.join(ROOT, "index.html"), "http://127.0.0.1:" + PORT + "/", {
      "cursor-apps-launcher-meta-v1": JSON.stringify({ hiddenApps: ["habit-journal"] }),
    });
    var hiddenIds = Array.prototype.map.call(hiddenHome.window.document.querySelectorAll("[data-app-id]"), function (el) {
      return el.getAttribute("data-app-id");
    });
    assert.ok(hiddenIds.indexOf("habit-journal") < 0, "archived app stays off the home screen");

    ["hive/index.html", "hive/app.js", "hive/store.js", "hive/styles.css", "hive/building.json", "hive/app-icon.png", "index.html"].forEach(function (rel) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), rel);
    });

    console.log("hive smoke tests passed");
  } finally {
    server.close();
  }
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
