/* Queue tab: ready files on top, one card per printer underneath.
   Reads the catalog and the online queue. P1P loaded color is saved with
   loaded_color_set when that RPC exists; otherwise it stays on this phone.
   Does not insert queue rows. */
(function () {
  "use strict";
  var C = window.QueueColors;
  var URL = "https://ezdurvqypjrnwvnrcjor.supabase.co";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZHVydnF5cGpybnd2bnJjam9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTI2MjksImV4cCI6MjExMjE2ODYyOX0.HEJklwnl0R1Ch4Durl98HvCDJF_TTVF14NHlcf0LoBY";
  var P1P_KEY = "printer-live-p1p-loaded";
  var p1pHex = "#ffffff";
  var note = "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function readP1p() {
    try {
      var raw = JSON.parse(localStorage.getItem(P1P_KEY) || "");
      var hex = C && C.normHex(raw && raw.hex);
      if (hex) p1pHex = hex;
    } catch (e) { /* ignore */ }
  }
  function saveP1pLocal(hex) {
    try { localStorage.setItem(P1P_KEY, JSON.stringify({ hex: hex })); } catch (e) { /* ignore */ }
  }
  function rpc(name, args) {
    return fetch(URL + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" },
      body: JSON.stringify(args || {})
    }).then(function (r) {
      return r.text().then(function (t) {
        var data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) { var err = new Error("HTTP " + r.status); err.data = data; throw err; }
        return data;
      });
    });
  }
  function loadSharedColor() {
    return rpc("loaded_colors_list", {}).then(function (rows) {
      if (!Array.isArray(rows)) return;
      rows.forEach(function (row) {
        if (!row || row.printer !== "p1p" || !Array.isArray(row.colors) || !row.colors[0]) return;
        var hex = C.normHex(row.colors[0].hex || row.colors[0]);
        if (hex) { p1pHex = hex; saveP1pLocal(hex); }
      });
    }).catch(function () { note = "P1P color is saved on this phone until loaded_color_set is installed."; });
  }
  function saveP1p(hex) {
    hex = C.normHex(hex) || "#ffffff";
    p1pHex = hex;
    saveP1pLocal(hex);
    var input = document.getElementById("q-p1p-color");
    if (input) input.value = hex;
    return rpc("loaded_color_set", { p_printer: "p1p", p_colors: [{ hex: hex, name: "" }] }).then(function () {
      note = "P1P color saved.";
      paint();
    }).catch(function () {
      note = "Saved on this phone. Run printer-live/supabase-loaded-color.sql once to share it.";
      paint();
    });
  }
  function rows() {
    var ready = window.PrinterReady;
    return ready && ready.rows ? ready.rows() : [];
  }
  function rowById(id) {
    var list = rows();
    for (var i = 0; i < list.length; i++) if (String(list[i].id) === String(id)) return list[i];
    return null;
  }
  function jobsFor(printer) {
    var ready = window.PrinterReady;
    var online = ready && ready.onlineJobs ? ready.onlineJobs() : [];
    if (online.length) {
      return online.filter(function (j) {
        if (j.claimed_by === printer && j.status === "printing") return true;
        return j.status === "queued" && j.target_printer === printer;
      });
    }
    var q = ready && ready.queue ? ready.queue() : null;
    return ((q && q[printer]) || []).map(function (item) {
      var row = rowById(item.id);
      return { id: item.id, title: row ? row.title : "", file_name: row ? row.file_name : "", catalog_id: item.id, status: "queued", local: true };
    });
  }
  function eitherJobs() {
    var ready = window.PrinterReady;
    var online = ready && ready.onlineJobs ? ready.onlineJobs() : [];
    return online.filter(function (j) { return j.status === "queued" && j.target_printer === "any"; });
  }
  function latest(printer) {
    var ready = window.PrinterReady;
    var list = ready && ready.latest ? ready.latest() : [];
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].printer === printer) return list[i];
    return null;
  }
  function u1Loaded() {
    var row = latest("u1");
    var text = ((row && row.file) || "") + " " + ((row && row.message) || "");
    if (row && Array.isArray(row.loaded_colors)) {
      return row.loaded_colors.map(function (c) {
        return { slot: c.slot || "", name: c.name || "", hex: C.normHex(c.hex || c) };
      }).filter(function (c) { return c.hex; });
    }
    return C.loadedFromText(text);
  }
  function p1pLoaded() {
    return [{ slot: "", name: "", hex: C.normHex(p1pHex) || "#ffffff" }];
  }
  function swatches(list) {
    if (!list || !list.length) return '<span class="qmiss">No color reported</span>';
    return list.map(function (c) {
      return '<i class="qswatch" style="background:' + esc(c.hex) + '" title="' + esc((c.slot ? c.slot + " " : "") + (c.name || c.hex)) + '"></i>';
    }).join("");
  }
  function thumb(row) {
    var src = "";
    if (row) src = row.preview_iso_url || row.preview_top_url || row.image_url || "";
    if (!/^https:\/\//i.test(String(src))) return '<span class="qthumb qthumb-empty">Print</span>';
    return '<button type="button" class="qthumb" data-q-photo="' + esc(src) + '" data-q-alt="' + esc(row.title || "Print") + '"><img alt="" src="' + esc(src) + '" loading="lazy"></button>';
  }
  function readyHtml() {
    /* v37: newest ready files on top (by created_at, then id). Per-printer queues keep their print order. */
    var list = rows().filter(function (r) { return r && r.status === "ready"; }).sort(function (a, b) {
      function rec(r) { var t = r.created_at ? Date.parse(r.created_at) : NaN; return isNaN(t) ? (Number(r.id) || 0) : t; }
      return rec(b) - rec(a) || Number(b.id) - Number(a.id);
    });
    if (!list.length) return '<p class="qempty">Nothing ready.</p>';
    return list.map(function (r) {
      var colors = C.neededColors(r.filament);
      return '<article class="qrow"><div class="qthumbwrap">' + thumb(r) + '</div><div class="qcopy"><h3>' + esc(r.title || r.file_name || "Print") + '</h3>' +
        '<p class="qmeta">' + esc(String(r.printer || "").toUpperCase()) +
        (r.est_minutes ? " · " + esc(String(r.est_minutes)) + "m" : "") +
        (r.filament_g ? " · " + esc(String(Math.round(Number(r.filament_g)))) + "g" : "") +
        " " + swatches(colors) + "</p></div></article>";
    }).join("");
  }
  function jobHtml(job, loaded, printer) {
    var row = job.catalog_id != null ? rowById(job.catalog_id) : null;
    var need = C.neededColors(row && row.filament);
    var missing = C.mismatch(need, loaded);
    var flag = missing.length ? '<p class="qmismatch">Needs a color that is not loaded</p>' : "";
    var title = job.title || (row && (row.title || row.file_name)) || job.file_name || "Print";
    var online = !job.local;
    var queued = job.status === "queued";
    var attrs = queued ? (online
      ? ' data-oq-row="' + esc(job.id) + '" data-oq-target="' + esc(printer) + '"'
      : ' data-q-row="' + esc(job.catalog_id) + '" data-q-target="' + esc(printer) + '"') : "";
    var handle = queued
      ? '<button type="button" class="live-q-handle qhandle" ' + (online ? 'data-oq-drag="' + esc(job.id) + '"' : 'data-q-drag="' + esc(job.catalog_id) + '"') + ' aria-label="Hold and drag to reorder" title="Hold and drag to reorder">⠿</button>'
      : '<span class="live-q-handle locked qhandle" title="Printing — locked">🔒</span>';
    var btns = queued ? '<span class="qbtns">' +
      '<button type="button" class="live-q-btn ghost" ' + (online ? 'data-oq-up="' + esc(job.id) + '"' : 'data-q-up="' + esc(job.catalog_id) + '"') + ' aria-label="Move up">↑</button>' +
      '<button type="button" class="live-q-btn ghost" ' + (online ? 'data-oq-down="' + esc(job.id) + '"' : 'data-q-down="' + esc(job.catalog_id) + '"') + ' aria-label="Move down">↓</button>' +
      '<button type="button" class="live-q-btn ghost" ' + (online ? 'data-oq-cancel="' + esc(job.id) + '"' : 'data-q-remove="' + esc(job.catalog_id) + '"') + ' aria-label="Remove from queue">✕</button></span>' : "";
    var meta = [job.status === "printing" ? "Printing" : "Queued",
      row && row.est_minutes ? Math.round(row.est_minutes) + "m" : "",
      row && row.filament_g ? Math.round(row.filament_g) + "g" : ""].filter(Boolean).join(" · ");
    return '<article class="qrow live-q-row"' + attrs + '>' + handle + '<div class="qthumbwrap">' + thumb(row || { title: title, image_url: "" }) + '</div><div class="qcopy"><h3>' + esc(title) + '</h3>' +
      '<p class="qmeta">' + esc(meta) + " " + swatches(need) + "</p>" + flag + "</div>" + btns + "</article>";
  }
  function printerCard(id, name, loaded, extra) {
    var jobs = jobsFor(id);
    var body = jobs.length ? jobs.map(function (j) { return jobHtml(j, loaded, id); }).join("") : '<p class="qempty">Queue empty.</p>';
    return '<section class="qprinter live-q-card"><header><b>' + esc(name) + '</b><span class="qloaded">Loaded ' + swatches(loaded) + "</span></header>" +
      (extra || "") + body + "</section>";
  }
  function paint() {
    var root = document.getElementById("queue-body");
    if (!root || document.getElementById("panel-queue").hidden) return;
    try {
      var either = eitherJobs();
      var eitherHtml = either.length ? '<section class="qprinter live-q-card"><header><b>Either printer</b></header>' +
        either.map(function (j) { return jobHtml(j, p1pLoaded().concat(u1Loaded()), "any"); }).join("") + "</section>" : "";
      root.innerHTML =
        '<h2>Ready to print</h2>' + readyHtml() +
        '<h2>Printers</h2>' +
        printerCard("p1p", (window.PrinterFormat && PrinterFormat.printerName("p1p")) || "Bambu P1P", p1pLoaded(),
          '<label class="qpick">Set loaded color <input id="q-p1p-color" type="color" value="' + esc(p1pHex) + '" aria-label="P1P loaded color"></label>') +
        printerCard("u1", (window.PrinterFormat && PrinterFormat.printerName("u1")) || "Snapmaker U1", u1Loaded(),
          '<p class="qmeta">Colors come from the printer report (tool names in the file or status).</p>') +
        eitherHtml +
        (note ? '<p class="qmeta">' + esc(note) + "</p>" : "");
    } catch (err) {
      root.innerHTML = '<p class="qmismatch">' + esc(err && err.message ? err.message : "Queue failed to draw.") + "</p>";
    }
  }
  function openPhoto(src, alt) {
    var box = document.getElementById("lightbox");
    var img = document.getElementById("lightbox-img");
    if (!box || !img || !src) return;
    img.src = src;
    img.alt = alt || "Print";
    if (typeof box.showModal === "function" && !box.open) box.showModal();
    else box.setAttribute("open", "");
  }
  function show() {
    readP1p();
    paint();
    loadSharedColor().then(paint, paint);
  }
  document.addEventListener("click", function (e) {
    var photo = e.target.closest && e.target.closest("[data-q-photo]");
    if (photo) { openPhoto(photo.getAttribute("data-q-photo"), photo.getAttribute("data-q-alt")); return; }
  });
  document.addEventListener("change", function (e) {
    if (e.target && e.target.id === "q-p1p-color") saveP1p(e.target.value);
  });
  window.addEventListener("printer-names", function () { try { paint(); } catch (e) { /* queue paint stays up */ } });
  window.PrinterQueueTab = { show: show, paint: paint };
})();
