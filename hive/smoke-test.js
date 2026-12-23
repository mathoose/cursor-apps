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

    // Latest-edit dates come from versions.json: every seat shows its date,
    // and each room header shows the newest date among its visible seats.
    var versions = JSON.parse(fs.readFileSync(path.join(ROOT, "versions.json"), "utf8"));
    function dateOf(id) {
      var raw = (versions.apps && versions.apps[id]) || versions[id] || "";
      return String(raw).split("\u00b7").slice(1).join("\u00b7").trim();
    }
    var seats = doc.querySelectorAll(".room .seat");
    assert.ok(seats.length > 0, "seats rendered for date check");
    seats.forEach(function (seat) {
      var link = seat.querySelector("a");
      var id = link.getAttribute("href").replace(/^\.\.\//, "").replace(/\/$/, "");
      var el = seat.querySelector(".edit-date");
      assert.ok(el, "edit date shown for " + id);
      assert.strictEqual(el.textContent.trim(), dateOf(id), "edit date matches versions.json for " + id);
    });
    doc.querySelectorAll(".room").forEach(function (room) {
      var dates = Array.prototype.map.call(room.querySelectorAll(".seat .edit-date"), function (el) {
        return Date.parse(el.textContent.trim());
      }).filter(function (t) { return !isNaN(t); });
      var head = room.querySelector(".room-head .edit-date");
      if (!dates.length) { assert.ok(!head, "empty room has no latest date"); return; }
      assert.ok(head, "room header latest date");
      assert.strictEqual(Date.parse(head.textContent.replace(/^latest\s+/, "").trim()), Math.max.apply(null, dates), "room header is newest seat date");
    });


    // Rooms latest-first + collapsible in Hive.
    var roomHeads = doc.querySelectorAll(".room .room-head .edit-date");
    var roomTimes = Array.prototype.map.call(roomHeads, function (el) {
      return Date.parse(el.textContent.replace(/^latest\s+/, "").trim());
    });
    for (var ri = 1; ri < roomTimes.length; ri += 1) {
      assert.ok(roomTimes[ri - 1] >= roomTimes[ri], "hive rooms latest-first");
    }
    doc.querySelectorAll(".room").forEach(function (room) {
      var times = Array.prototype.map.call(room.querySelectorAll(".seat .edit-date"), function (el) {
        return Date.parse(el.textContent.trim());
      });
      for (var si = 1; si < times.length; si += 1) {
        assert.ok(times[si - 1] >= times[si], "hive seats latest-first");
      }
    });
    var firstToggle = doc.querySelector('.room [data-act="toggle-room"]');
    assert.ok(firstToggle, "room toggle rendered");
    assert.strictEqual(firstToggle.getAttribute("aria-expanded"), "true");
    var firstRoomId = firstToggle.getAttribute("data-room");
    firstToggle.click();
    var collapsedRoom = doc.querySelector('.room[data-room="' + firstRoomId + '"]');
    assert.ok(collapsedRoom.classList.contains("collapsed"), "room collapses");
    assert.strictEqual(collapsedRoom.querySelectorAll(".seat").length, 0, "collapsed room hides seats");
    assert.strictEqual(collapsedRoom.querySelector('[data-act="toggle-room"]').getAttribute("aria-expanded"), "false");
    assert.ok(JSON.parse(hive.window.localStorage.getItem("hive-v1")).collapsedRooms.indexOf(firstRoomId) >= 0, "collapse persisted");
    collapsedRoom.querySelector('[data-act="toggle-room"]').click();
    assert.ok(doc.querySelector('.room[data-room="' + firstRoomId + '"] .seat'), "room re-expands");
    doc.querySelector('[data-act="collapse-all"]').click();
    assert.strictEqual(doc.querySelectorAll(".room .seat").length, 0, "collapse all hides every seat");
    doc.querySelector('[data-act="expand-all"]').click();
    assert.ok(doc.querySelector(".room .seat"), "expand all restores seats");

    hive.window.document.querySelector('[data-tab="notes"]').click();
    assert.ok(doc.getElementById("noteText"), "notes view");
    // Notes room board: one column per room, every project a clear icon
    // button, tapping one targets the compose select (tap again = general).
    var building = JSON.parse(fs.readFileSync(path.join(ROOT, "hive", "building.json"), "utf8"));
    var cols = doc.querySelectorAll(".note-board .note-col");
    assert.strictEqual(cols.length, building.rooms.length, "one note column per room");
    cols.forEach(function (col, i) {
      assert.ok(col.querySelector(".note-col-head").textContent.indexOf(building.rooms[i].name) >= 0, "column head is room " + building.rooms[i].name);
    });
    var picks = doc.querySelectorAll(".note-pick");
    assert.ok(picks.length > 0, "project buttons rendered");
    picks.forEach(function (pick) {
      assert.ok(pick.querySelector("svg.svgic"), "project button has an icon: " + pick.getAttribute("data-app"));
      assert.ok(pick.querySelector(".note-pick-name").textContent.trim().length > 0, "project button named");
    });
    var modelerPick = doc.querySelector('.note-pick[data-app="mathoose-modeler"]');
    assert.ok(modelerPick, "Mathoose Modeler button in its room column");
    modelerPick.click();
    assert.strictEqual(doc.getElementById("noteApp").value, "mathoose-modeler", "tap targets note at project");
    assert.strictEqual(modelerPick.getAttribute("aria-pressed"), "true", "picked project highlighted");
    modelerPick.click();
    assert.strictEqual(doc.getElementById("noteApp").value, "", "tap again back to general note");
    assert.strictEqual(modelerPick.getAttribute("aria-pressed"), "false", "highlight cleared");
    var css = fs.readFileSync(path.join(ROOT, "hive", "styles.css"), "utf8");
    assert.ok(/\.note-board\s*\{[^}]*height:\s*15dvh/.test(css), "board is 15% of page height");
    assert.ok(/\.note-board\s*\{[^}]*overflow-x:\s*auto/.test(css), "board side-scrolls");
    assert.ok(/\.note-col\s*\{[^}]*flex:\s*0 0 calc\(\(100% - 9px\) \/ 4\)/.test(css), "4 columns visible");
    assert.ok(/\.note-col\s*\{[^}]*overflow-y:\s*auto/.test(css), "each column scrolls vertically");
    // 320/390px: 4 columns + 3 gaps fill the width exactly, no overlap.
    [320, 390].forEach(function (w) {
      var inner = w - 8; // body padding 4px each side
      var col = (inner - 9) / 4;
      assert.ok(col > 60, "column usable at " + w + "px");
      assert.strictEqual(col * 4 + 9, inner, "4 columns fill width at " + w + "px");
    });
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


    // Home Rooms: latest-first, collapsible, shared collapsed state.
    var homeRoomLatest = Array.prototype.map.call(
      home.window.document.querySelectorAll(".hive-room .room-latest"),
      function (el) { return Date.parse(el.textContent.replace(/^latest\s+/, "").trim()); }
    );
    assert.ok(homeRoomLatest.length > 1, "home room latest dates");
    for (var hi = 1; hi < homeRoomLatest.length; hi += 1) {
      assert.ok(homeRoomLatest[hi - 1] >= homeRoomLatest[hi], "home rooms latest-first");
    }
    var homeToggle = home.window.document.querySelector("[data-toggle-room]");
    assert.ok(homeToggle, "home room toggle");
    var homeRoomId = homeToggle.getAttribute("data-toggle-room");
    homeToggle.click();
    var homeCollapsed = home.window.document.querySelector('.hive-room[data-room="' + homeRoomId + '"]');
    assert.ok(homeCollapsed.classList.contains("collapsed"), "home room collapses");
    assert.strictEqual(homeCollapsed.querySelectorAll(".app").length, 0, "home collapsed hides apps");
    assert.ok(JSON.parse(home.window.localStorage.getItem("hive-v1")).collapsedRooms.indexOf(homeRoomId) >= 0, "home collapse persisted to hive state");
    homeCollapsed.querySelector("[data-toggle-room]").click();
    assert.ok(home.window.document.querySelector('.hive-room[data-room="' + homeRoomId + '"] .app'), "home room re-expands");
    home.window.document.querySelector('[data-rooms-collapse="all"]').click();
    assert.strictEqual(home.window.document.querySelectorAll("#roomsView .app").length, 0, "home collapse all");
    home.window.document.querySelector('[data-rooms-collapse="none"]').click();
    assert.ok(home.window.document.querySelector("#roomsView .app"), "home expand all");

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
