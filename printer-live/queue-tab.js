/* Queue tab v41: Short/Long-term auto by duration (<3h = Short print), top/bottom of short-term queue. v40: Joint queue (all in one, #joint + P1P/U1 #) and per-printer Project/Short/Long queues. v39: Files groups + short/long-term per printer, sort priority/time. v38: ONE queue total. Top = every queued item (online jobs,
   phone-only queue, Review Want, worked/approved ready files). Bambu P1P /
   U1 at bottom are assignment views of that same queue (Any in both).
   Tap = detail (what + when worked). Hold-drag = reorder, or drop on a
   bottom printer preview to assign. Printing/printed-today leaves queue. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PrinterUnifiedQueue = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function keyFor(o) {
    if (o.job_key) return String(o.job_key);
    if (o.plate_id != null) return "plate:" + o.plate_id;
    if (o.catalog_id != null) return "catalog:" + o.catalog_id;
    if (o.file_name) return "file:" + String(o.file_name).toLowerCase();
    return "file:" + String(o.title || "").toLowerCase();
  }
  function buildUnified(input) {
    input = input || {};
    var meta = input.meta || {}, today = input.today || "";
    var rowsById = {}, items = {}, orderSeq = 0;
    (input.rows || []).forEach(function (r) { if (r && r.id != null) rowsById[String(r.id)] = r; });
    var printingKeys = {};
    (input.onlineJobs || []).forEach(function (j) { if (j && j.status === "printing") printingKeys[keyFor(j)] = 1; });
    function add(item) {
      if (!item || !item.key || printingKeys[item.key]) return null;
      if (meta.doneToday && meta.doneToday[item.key] === today) return null;
      var cur = items[item.key];
      if (!cur) { item._seq = orderSeq++; items[item.key] = item; return item; }
      ["title","file_name","project","url","note","workedAt","queuedAt","minutes","grams","thumb","reviewId","catalogId","plateId"].forEach(function (f) {
        if ((cur[f] == null || cur[f] === "") && item[f] != null && item[f] !== "") cur[f] = item[f];
      });
      if (item.job) { cur.job = item.job; cur.target = item.target; }
      if (cur.sources.indexOf(item.sources[0]) < 0) cur.sources.push(item.sources[0]);
      return cur;
    }
    (input.onlineJobs || []).filter(function (j) { return j && j.status === "queued"; })
      .slice().sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); })
      .forEach(function (j) {
        var row = j.catalog_id != null ? rowsById[String(j.catalog_id)] : null;
        add({ key: keyFor(j), job: j, target: j.target_printer || "any", sources: ["Queued"],
          title: j.title || (row && row.title) || j.file_name || "Print", file_name: j.file_name || (row && row.file_name) || "",
          project: j.project || (row && row.project) || "", catalogId: j.catalog_id, plateId: j.plate_id,
          url: /^https?:/.test(String(j.file_name || "")) ? j.file_name : ((row && (row.source_url || row.instagram_url)) || ""),
          workedAt: (row && row.created_at) || "", queuedAt: j.queued_at || "",
          minutes: row && row.est_minutes, grams: row && row.filament_g,
          thumb: row && (row.preview_iso_url || row.preview_top_url || row.image_url), row: row || null });
      });
    var lq = input.localQueue || {};
    ["p1p","u1","any"].forEach(function (pr) {
      (lq[pr] || []).forEach(function (it) {
        var row = rowsById[String(it.id)];
        add({ key: "catalog:" + it.id, target: pr, sources: ["Queued"], local: true, catalogId: it.id,
          title: (row && row.title) || "Print", file_name: (row && row.file_name) || "", project: (row && row.project) || "",
          note: it.note || "", workedAt: (row && row.created_at) || "", minutes: row && row.est_minutes,
          grams: row && row.filament_g, thumb: row && (row.preview_iso_url || row.preview_top_url || row.image_url), row: row || null });
      });
    });
    var reviewById = {};
    (input.reviewItems || []).forEach(function (x) { if (x) reviewById[String(x.id)] = x; });
    var rs = input.reviewState || {}, decisions = rs.decisions || {};
    var rank = Array.isArray(rs.rank) ? rs.rank.map(String) : Object.keys(decisions);
    rank.forEach(function (id) {
      var d = decisions[id]; if (!d || (d.status !== "want" && d.status !== "queued")) return;
      var x = reviewById[id] || {}, url = x.url || "";
      add({ key: url ? "file:" + url.toLowerCase() : "review:" + id, target: d.printer || "any",
        sources: ["Review Want"], reviewId: id, reviewItem: x, title: x.title || "Instagram print idea",
        file_name: url, url: url, project: "Instagram review", note: d.note || "",
        workedAt: d.at || "", queuedAt: d.status === "queued" ? (d.at || "") : "" });
    });
    (input.rows || []).filter(function (r) { return r && r.status === "ready"; })
      .slice().sort(function (a, b) { return String(b.created_at || "").localeCompare(String(a.created_at || "")) || Number(b.id) - Number(a.id); })
      .forEach(function (r) {
        add({ key: "catalog:" + r.id, target: (r.printer === "p1p" || r.printer === "u1") ? r.printer : "any",
          sources: ["Worked file"], catalogId: r.id, title: r.title || r.file_name || "Print",
          file_name: r.file_name || "", project: r.project || "", workedAt: r.created_at || "",
          minutes: r.est_minutes, grams: r.filament_g, url: r.source_url || r.instagram_url || "",
          thumb: r.preview_iso_url || r.preview_top_url || r.image_url, row: r });
      });
    var list = Object.keys(items).map(function (k) { return items[k]; }).filter(function (it) {
      return !(meta.removed && meta.removed[it.key] && !it.job);
    });
    list.forEach(function (it) {
      if (!it.job && meta.assign && meta.assign[it.key]) it.target = meta.assign[it.key];
      if (["p1p","u1","any"].indexOf(it.target) < 0) it.target = "any";
    });
    var pos = {}; (meta.order || []).forEach(function (k, i) { pos[String(k)] = i; });
    list.sort(function (a, b) {
      var pa = pos[a.key], pb = pos[b.key];
      if (pa != null || pb != null) return (pa == null ? 1e9 : pa) - (pb == null ? 1e9 : pb);
      return a._seq - b._seq;
    });
    return list;
  }
  function forPrinter(list, printer) {
    return (list || []).filter(function (it) { return it.target === printer || it.target === "any"; });
  }
  return { buildUnified: buildUnified, forPrinter: forPrinter, keyFor: keyFor };
});
(function () {
  "use strict";
  if (typeof document === "undefined" || typeof window === "undefined") return;
  var U = window.PrinterUnifiedQueue, C = window.QueueColors, G = window.PrinterQueueGroups;
  var URL = "https://ezdurvqypjrnwvnrcjor.supabase.co";
  var ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZHVydnF5cGpybnd2bnJjam9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTI2MjksImV4cCI6MjExMjE2ODYyOX0.HEJklwnl0R1Ch4Durl98HvCDJF_TTVF14NHlcf0LoBY";
  var META_KEY = "printer-live-unified-queue-v1", P1P_KEY = "printer-live-p1p-loaded";
  var meta = { order: [], assign: {}, removed: {}, doneToday: {}, synced: {}, baselineReady: null, horizon: {}, sort: {} };
  try { var _m = JSON.parse(localStorage.getItem(META_KEY) || "null"); if (_m && typeof _m === "object") meta = Object.assign(meta, _m); } catch (e) {}
  function saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {} }
  var p1pHex = "#ffffff", note = "", expandedKey = "", expandedPrinter = "", reviewItems = null, syncing = {}, suppressClick = 0;
  function esc(s) { return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0"); }
  function when(iso) { if (!iso) return ""; var d = new Date(iso); if (isNaN(d)) return String(iso);
    return d.toLocaleDateString([], { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  function rpc(name, args) {
    return fetch(URL + "/rest/v1/rpc/" + name, { method: "POST",
      headers: { apikey: ANON, Authorization: "Bearer " + ANON, "Content-Type": "application/json" },
      body: JSON.stringify(args || {}) }).then(function (r) {
        return r.text().then(function (t) { var data = null; try { data = t ? JSON.parse(t) : null; } catch (e) {}
          if (!r.ok) throw new Error("HTTP " + r.status); return data; }); });
  }
  function oq() { return window.PrinterOnlineQueue ? window.PrinterOnlineQueue.client(URL, ANON) : null; }
  function ready() { return window.PrinterReady || {}; }
  function reviewState() { try { return JSON.parse(localStorage.getItem("printer-live-review-v1") || "null") || {}; } catch (e) { return {}; } }
  function loadReviewItems() {
    if (reviewItems) return; reviewItems = [];
    fetch("review-data.json?v=41").then(function (r) { return r.json(); }).then(function (d) {
      reviewItems = d && Array.isArray(d.items) ? d.items : []; paint();
    }).catch(function () {});
  }
  function readP1p() { try { var raw = JSON.parse(localStorage.getItem(P1P_KEY) || ""); var hex = C && C.normHex(raw && raw.hex); if (hex) p1pHex = hex; } catch (e) {} }
  function latest(printer) { var list = ready().latest ? ready().latest() : []; for (var i = 0; i < list.length; i++) if (list[i] && list[i].printer === printer) return list[i]; return null; }
  function u1Loaded() {
    var row = latest("u1"), text = ((row && row.file) || "") + " " + ((row && row.message) || "");
    if (row && Array.isArray(row.loaded_colors)) return row.loaded_colors.map(function (c) { return { slot: c.slot || "", name: c.name || "", hex: C.normHex(c.hex || c) }; }).filter(function (c) { return c.hex; });
    return C ? C.loadedFromText(text) : [];
  }
  function p1pLoaded() { return [{ slot: "", name: "", hex: (C && C.normHex(p1pHex)) || "#ffffff" }]; }
  function swatches(list) { if (!list || !list.length) return "";
    return list.map(function (c) { return '<i class="qswatch" style="background:' + esc(c.hex) + '" title="' + esc((c.slot ? c.slot + " " : "") + (c.name || c.hex)) + '"></i>'; }).join(""); }
  function items() {
    return U.buildUnified({ onlineJobs: ready().onlineJobs ? ready().onlineJobs() : [],
      localQueue: ready().queue ? ready().queue() : {}, rows: ready().rows ? ready().rows() : [],
      reviewState: reviewState(), reviewItems: reviewItems || [], meta: meta, today: today() });
  }
  function jobFor(it) {
    return { plate_id: it.plateId != null ? it.plateId : null, catalog_id: it.catalogId != null ? it.catalogId : null,
      project: it.project || "", title: it.title, file_name: it.file_name || "", job_key: it.key };
  }
  function autoSync(list) {
    var rows = ready().rows ? ready().rows() : [];
    if (rows.length && !meta.baselineReady) {
      meta.baselineReady = rows.filter(function (r) { return r.status === "ready"; }).map(function (r) { return "catalog:" + r.id; });
      saveMeta();
    }
    if (!(ready().online && ready().online()) || !oq()) return;
    list.forEach(function (it) {
      if (it.job || syncing[it.key] || meta.synced[it.key]) return;
      var isWant = it.sources.indexOf("Review Want") >= 0;
      var isNewWorked = it.sources.indexOf("Worked file") >= 0 && meta.baselineReady && meta.baselineReady.indexOf(it.key) < 0;
      if (!isWant && !isNewWorked) return;
      syncing[it.key] = 1;
      oq().add([jobFor(it)], it.target || "any").then(function () {
        meta.synced[it.key] = today(); saveMeta(); delete syncing[it.key];
        if (ready().queueRefresh) ready().queueRefresh();
      }).catch(function () { delete syncing[it.key]; });
    });
  }
  function assign(it, target) {
    meta.assign[it.key] = target; delete meta.removed[it.key]; saveMeta();
    var client = oq();
    if (it.job && client && it.job.target_printer !== target) {
      note = "Moving to " + target.toUpperCase() + "…"; paint();
      client.cancel(it.job.id).catch(function () {}).then(function () { return client.add([jobFor(it)], target); })
        .then(function () { note = "Assigned " + target.toUpperCase() + " in the one queue."; if (ready().queueRefresh) ready().queueRefresh(); paint(); })
        .catch(function () { note = "Assignment saved on this phone — online move failed."; paint(); });
      return;
    }
    if (!it.job && client && ready().online && ready().online()) {
      client.add([jobFor(it)], target).then(function () {
        meta.synced[it.key] = today(); saveMeta(); note = "Assigned " + target.toUpperCase() + " — online in the one queue.";
        if (ready().queueRefresh) ready().queueRefresh(); paint();
      }).catch(function () { note = "Assigned " + target.toUpperCase() + " on this phone only."; paint(); });
      return;
    }
    if (!it.job && it.catalogId != null && ready().queueAssignLocal) ready().queueAssignLocal(it.catalogId, target);
    note = "Assigned " + target.toUpperCase() + "."; paint();
  }
  function removeItem(it) {
    meta.removed[it.key] = today(); delete meta.synced[it.key]; saveMeta(); expandedKey = "";
    if (it.job && oq()) oq().cancel(it.job.id).then(function () { if (ready().queueRefresh) ready().queueRefresh(); paint(); }).catch(paint);
    if (it.catalogId != null && ready().queueRemoveLocal) ready().queueRemoveLocal(it.catalogId);
    paint();
  }
  function doneItem(it, printed) {
    meta.doneToday[it.key] = today(); delete meta.synced[it.key]; saveMeta(); expandedKey = "";
    if (it.job && oq()) {
      var pr = it.target === "u1" ? "u1" : "p1p";
      oq().claim(it.job.id, pr).then(function (res) {
        if (printed && res && res.status === "claimed") return oq().finish(it.job.id, pr, "printed");
      }).catch(function () {}).then(function () { if (ready().queueRefresh) ready().queueRefresh(); paint(); });
    }
    if (printed && it.catalogId != null && ready().queueMarkPrinted) ready().queueMarkPrinted(it.catalogId);
    else if (it.catalogId != null && ready().queueRemoveLocal) ready().queueRemoveLocal(it.catalogId);
    note = printed ? "Printed today — removed from queue." : "Printing — removed from queue.";
    paint();
  }
  function thumb(it) {
    if (!/^https:\/\//i.test(String(it.thumb || ""))) return '<span class="qthumb qthumb-empty">' + esc(it.sources[0] === "Review Want" ? "Want" : "Print") + "</span>";
    return '<span class="qthumb"><img alt="" src="' + esc(it.thumb) + '" loading="lazy"></span>';
  }
  function detailHtml(it, pos) {
    var need = C ? C.neededColors(it.row && it.row.filament) : [];
    var bits = [["What", it.title], ["Source", it.sources.join(" + ")],
      ["Assigned", it.target.toUpperCase() + (it.target === "any" ? " (either printer)" : "")],
      ["Worked / wanted", when(it.workedAt)], ["Queued", when(it.queuedAt)], ["Project", it.project],
      ["Print length", G ? G.tagLabel(it) + (it.minutes ? " \u2014 " + Math.round(it.minutes) + "m" : "") +
        (G.durationTag(it) === "short" ? ", under 3h \u2192 Short-term queue" :
         G.durationTag(it) === "long" ? ", 3h+ \u2192 Long-term queue" : " \u2192 Project queue until it has a time estimate") +
        (pos && pos.short && (pos.short.p1p || pos.short.u1) ?
          " \u00b7 short-term " + [pos.short.p1p ? "P1P #" + pos.short.p1p : "", pos.short.u1 ? "U1 #" + pos.short.u1 : ""].filter(Boolean).join(" \u00b7 ") : "") : ""],
      ["File", /^https?:/.test(it.file_name || "") ? "" : it.file_name],
      ["Time / filament", [it.minutes ? Math.round(it.minutes) + "m" : "", it.grams ? Math.round(it.grams) + "g" : ""].filter(Boolean).join(" · ")],
      ["Note", it.note]].filter(function (b) { return b[1]; });
    return '<div class="uq-detail">' + bits.map(function (b) { return "<p><b>" + esc(b[0]) + "</b> " + esc(b[1]) + "</p>"; }).join("") +
      (need.length ? "<p><b>Colors</b> " + swatches(need) + "</p>" : "") +
      (it.url ? '<p><a href="' + esc(it.url) + '" target="_blank" rel="noopener">Open source ↗</a></p>' : "") +
      '<div class="uq-actions" role="group" aria-label="Assign printer">' +
      ["p1p","u1","any"].map(function (p) { return '<button type="button" data-uq-assign="' + p + '" data-uq-key="' + esc(it.key) + '" aria-pressed="' + (it.target === p) + '">' + p.toUpperCase() + "</button>"; }).join("") +
      '<button type="button" data-uq-printing="' + esc(it.key) + '">▶ Printing</button>' +
      '<button type="button" data-uq-printed="' + esc(it.key) + '">✓ Printed today</button>' +
      (function () {
        var tag = G ? G.durationTag(it) : "unknown", isShort = tag === "short";
        var note = isShort
          ? (it.target === "any" ? "ANY printer: top/bottom of BOTH the P1P and U1 short-term queues."
                                  : "Top/bottom of the " + it.target.toUpperCase() + " short-term queue.")
          : "Only short prints (under 3h) sit in the short-term queue \u2014 this is " +
            (tag === "long" ? "a long print (3h+), in the Long-term queue." : "? time unknown, in the Project queue until it has a time estimate.");
        return '<button type="button" class="uq-wide" data-uq-short-edge="top" data-uq-key="' + esc(it.key) + '"' + (isShort ? "" : " disabled") + '>\u2b06 Set to top of short-term queue</button>' +
          '<button type="button" class="uq-wide" data-uq-short-edge="bottom" data-uq-key="' + esc(it.key) + '"' + (isShort ? "" : " disabled") + '>\u2b07 Set to bottom of short-term queue</button>' +
          '<p class="uq-short-note">' + esc(note) + "</p>";
      })() +
      '<button type="button" data-uq-remove="' + esc(it.key) + '">✕ Remove</button></div></div>';
  }
  function rowHtml(it, i, listId, pos) {
    var open = expandedKey === it.key;
    var bucketLabel = { short: "short-term", long: "long-term", project: "project/?" };
    var jointLine = pos ? ["Joint #" + pos.joint,
      pos.p1p ? "P1P #" + pos.p1p + (pos.bucket.p1p ? " " + bucketLabel[pos.bucket.p1p] : "") : "",
      pos.u1 ? "U1 #" + pos.u1 + (pos.bucket.u1 ? " " + bucketLabel[pos.bucket.u1] : "") : ""].filter(Boolean).join(" · ") : "";
    var tag = G ? G.durationTag(it) : "unknown";
    var chips = '<span class="uq-tag ' + tag + '">' + esc(G ? G.tagLabel(it) : "? time unknown") + "</span>" +
      (G && G.isProjectItem(it) ? '<span class="uq-tag project">Project</span>' : "");
    var metaLine = [jointLine, it.sources.join(" + "), it.target.toUpperCase(), it.project || "",
      it.minutes ? Math.round(it.minutes) + "m" : "",
      it.grams ? Math.round(it.grams) + "g" : "", it.workedAt ? when(it.workedAt) : ""].filter(Boolean).join(" · ");
    return '<article class="qrow uq-row' + (open ? " open" : "") + '" data-uq-row="' + esc(it.key) + '" data-uq-list="' + listId + '">' +
      '<button type="button" class="live-q-handle qhandle" data-uq-handle="' + esc(it.key) + '" aria-label="Hold and drag to reorder or assign" title="Hold-drag: reorder, or drop on Bambu/U1 below">⠿</button>' +
      '<div class="qthumbwrap">' + thumb(it) + '</div><div class="qcopy"><h3><span class="uq-pos">#' + (i + 1) + "</span> " + esc(it.title) + "</h3>" +
      '<p class="qmeta">' + chips + esc(metaLine) + "</p></div>" +
      '<span class="qbtns"><button type="button" class="live-q-btn ghost" data-uq-up="' + esc(it.key) + '" aria-label="Move up">↑</button>' +
      '<button type="button" class="live-q-btn ghost" data-uq-down="' + esc(it.key) + '" aria-label="Move down">↓</button></span>' +
      (open ? detailHtml(it, pos) : "") + "</article>";
  }
  function previewHtml(printer, name, list, loaded) {
    var mine = U.forPrinter(list, printer);
    return '<section class="uq-preview" data-q-preview="' + printer + '" aria-label="' + esc(name) + ' queue preview">' +
      '<button type="button" class="uq-preview-head" data-uq-expand-printer="' + printer + '" aria-expanded="' + (expandedPrinter === printer) + '">' +
      "<b>" + esc(name) + '</b><span>' + mine.length + " · " +
      (G ? (function(){var h=G.splitHorizon(mine, meta.horizon, printer); return h.short.length + "S/" + h.long.length + "L/" + h.project.length + "P · ";})() : "") +
      "Loaded " + swatches(loaded) + "</span></button>" +
      (mine.length ? mine.slice(0, 6).map(function (it, i) {
        var bk = G ? G.bucketOf(mine, meta.horizon, printer, it.key) : "";
        return '<p class="uq-mini"><b>#' + (i + 1) + "</b><span>" + esc(it.title) + "</span><em>" +
          (bk ? bk.charAt(0).toUpperCase() : "") + (it.target === "any" ? " Any" : "") + "</em></p>";
      }).join("") + (mine.length > 6 ? '<p class="uq-mini more">+' + (mine.length - 6) + " more — tap to expand</p>" : "")
      : '<p class="qempty">Nothing assigned. Drag an item here.</p>') + "</section>";
  }
  function sortMode(printer, horizon) {
    var m = meta.sort && meta.sort[printer + ":" + horizon];
    return m === "time" ? "time" : "priority";
  }
  function horizonHtml(printer, horizon, label, hint, items, positions) {
    var mode = sortMode(printer, horizon);
    var shown = G ? G.sortItems(items, mode) : items;
    var totalMin = items.reduce(function (n, it) { return n + (Number(it.minutes) || 0); }, 0);
    return '<section class="uq-horizon" data-uq-horizon-section="' + horizon + '">' +
      '<div class="uq-horizon-head"><b>' + label + '</b><span>' + items.length +
      (totalMin ? " · " + Math.round(totalMin / 6) / 10 + "h" : "") + '</span>' +
      '<span class="uq-horizon-hint">' + esc(hint) + "</span>" +
      '<span class="uq-sort" role="group" aria-label="Sort ' + label + '">' +
      ["priority", "time"].map(function (m) {
        return '<button type="button" data-uq-sort="' + printer + ":" + horizon + ":" + m +
          '" aria-pressed="' + (mode === m) + '">' + (m === "priority" ? "Priority" : "Time") + "</button>";
      }).join("") + "</span></div>" +
      '<div class="uq-list" data-uq-listbox="' + printer + "-" + horizon + '">' +
      (shown.length ? shown.map(function (it, i) {
          var head = "";
          if (horizon === "project" && mode === "priority" && it.project &&
              (i === 0 || shown[i - 1].project !== it.project))
            head = '<p class="uq-project-head">' + esc(it.project) + "</p>";
          return head + rowHtml(it, i, printer, positions && positions[it.key]);
        }).join("")
                    : '<p class="qempty">Nothing here — ' + esc(hint) + ".</p>") +
      "</div></section>";
  }
  function expandedHtml(printer, expanded, positions) {
    var split = G ? G.splitBuckets(expanded, meta.horizon, printer) : { project: [], short: [], long: expanded };
    return '<section class="uq-expanded"><h2>' + esc(printer === "p1p" ? "Bambu P1P" : "Snapmaker U1") + " queue · " + expanded.length + "</h2>" +
      (printer === "p1p" ? '<label class="qpick">Set loaded color <input id="q-p1p-color" type="color" value="' + esc(p1pHex) + '" aria-label="P1P loaded color"></label>' : "") +
      horizonHtml(printer, "short", "Short-term queue", "short prints, under 3h — auto", split.short, positions) +
      horizonHtml(printer, "long", "Long-term queue", "long prints, 3h+ — auto", split.long, positions) +
      horizonHtml(printer, "project", "Project queue · ? time unknown", "worked/project files + no time estimate yet", split.project, positions) +
      "</section>";
  }
  function paint() {
    var root = document.getElementById("queue-body");
    if (!root || document.getElementById("panel-queue").hidden) return;
    var scroll = root.scrollTop;
    try {
      var list = items(); autoSync(list);
      var online = ready().online && ready().online();
      var expanded = expandedPrinter ? U.forPrinter(list, expandedPrinter) : [];
      var positions = G ? G.jointPositions(list, meta.horizon) : {};
      root.innerHTML =
        '<div class="uq-top"><h2>Joint queue · ' + list.length + '</h2><span class="uq-chip">' + (online ? "🌐 one online queue" : "phone queue — grokbot can't see it yet") + "</span></div>" +
        '<div class="uq-views" role="group" aria-label="Queue view">' +
          [["", "Joint queue"], ["p1p", "Bambu P1P"], ["u1", "Snapmaker U1"]].map(function (v) {
            return '<button type="button" data-uq-expand-printer="' + v[0] + '" aria-pressed="' +
              (expandedPrinter === v[0]) + '">' + v[1] + "</button>"; }).join("") + "</div>" +
        '<p class="uq-hint">One joint queue. Short-term = short prints under 3h, Long-term = long prints 3h+ (both auto by print time); Project = worked/project files with ? time unknown. Any prints on either printer. Tap an item for ⬆ top / ⬇ bottom of the short-term queue. Hold-drag to reorder or drop on Bambu/U1.</p>' +
        '<div class="uq-list" data-uq-listbox="all">' +
        (list.length ? list.map(function (it, i) { return rowHtml(it, i, "all", positions[it.key]); }).join("") : '<p class="qempty">Queue empty. Want a Review card or approve a worked file and it lands here.</p>') + "</div>" +
        '<div class="uq-split">' +
          previewHtml("p1p", (window.PrinterFormat && PrinterFormat.printerName("p1p")) || "Bambu P1P", list, p1pLoaded()) +
          previewHtml("u1", (window.PrinterFormat && PrinterFormat.printerName("u1")) || "Snapmaker U1", list, u1Loaded()) + "</div>" +
        (expandedPrinter ? expandedHtml(expandedPrinter, expanded, positions) : "") +
        (note ? '<p class="qmeta">' + esc(note) + "</p>" : "");
      root.scrollTop = scroll;
    } catch (err) {
      root.innerHTML = '<p class="qmismatch">' + esc(err && err.message ? err.message : "Queue failed to draw.") + "</p>";
    }
  }
  function byKey(key) { return items().filter(function (it) { return it.key === key; })[0] || null; }
  function saveOrder(list) { meta.order = list.map(function (it) { return it.key; }); saveMeta(); }
  function moveKey(key, dir) {
    var list = items(), i = list.findIndex(function (it) { return it.key === key; }), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    var t = list[i]; list[i] = list[j]; list[j] = t; saveOrder(list); syncOnlineOrder(list); paint();
  }
  function syncOnlineOrder(list) {
    if (!oq() || !(ready().online && ready().online())) return;
    ["p1p","u1","any"].forEach(function (target) {
      var ids = list.filter(function (it) { return it.job && it.target === target; }).map(function (it) { return it.job.id; });
      var all = (ready().onlineJobs() || []).filter(function (j) { return j.status === "queued" && j.target_printer === target; });
      if (ids.length && ids.length === all.length) oq().reorder(target, ids).catch(function () {});
    });
  }
  document.addEventListener("click", function (e) {
    if (Date.now() < suppressClick) return;
    var root = document.getElementById("queue-body");
    if (!root || !root.contains(e.target)) return;
    var exp = e.target.closest("[data-uq-expand-printer]");
    if (exp) { var p = exp.getAttribute("data-uq-expand-printer"); expandedPrinter = expandedPrinter === p ? "" : p; paint(); return; }
    var srt = e.target.closest("[data-uq-sort]");
    if (srt) { var parts = srt.getAttribute("data-uq-sort").split(":");
      if (!meta.sort || typeof meta.sort !== "object") meta.sort = {};
      meta.sort[parts[0] + ":" + parts[1]] = parts[2]; saveMeta(); paint(); return; }
    var edgeBtn = e.target.closest("[data-uq-short-edge]");
    if (edgeBtn && !edgeBtn.disabled) { var ek = edgeBtn.getAttribute("data-uq-key"), ev = edgeBtn.getAttribute("data-uq-short-edge");
      var elist = items(), eit = elist.filter(function (x) { return x.key === ek; })[0];
      if (eit && G) { var moved = G.moveToShortEdge(elist, ek, ev); saveOrder(moved); syncOnlineOrder(moved);
        var epos = G.jointPositions(moved, meta.horizon)[ek] || {};
        var ranks = [epos.short && epos.short.p1p ? "P1P short-term #" + epos.short.p1p : "",
                     epos.short && epos.short.u1 ? "U1 short-term #" + epos.short.u1 : ""].filter(Boolean).join(" · ");
        note = (ev === "top" ? "⬆ Set to top" : "⬇ Set to bottom") + " of short-term queue — " + ranks + " · Joint #" + epos.joint + "."; }
      paint(); return; }
    var asg = e.target.closest("[data-uq-assign]");
    if (asg) { var it1 = byKey(asg.getAttribute("data-uq-key")); if (it1) assign(it1, asg.getAttribute("data-uq-assign")); return; }
    var rem = e.target.closest("[data-uq-remove]"); if (rem) { var it2 = byKey(rem.getAttribute("data-uq-remove")); if (it2) removeItem(it2); return; }
    var prn = e.target.closest("[data-uq-printing]"); if (prn) { var it3 = byKey(prn.getAttribute("data-uq-printing")); if (it3) doneItem(it3, false); return; }
    var prd = e.target.closest("[data-uq-printed]"); if (prd) { var it4 = byKey(prd.getAttribute("data-uq-printed")); if (it4) doneItem(it4, true); return; }
    var up = e.target.closest("[data-uq-up]"); if (up) { moveKey(up.getAttribute("data-uq-up"), -1); return; }
    var dn = e.target.closest("[data-uq-down]"); if (dn) { moveKey(dn.getAttribute("data-uq-down"), 1); return; }
    if (e.target.closest("a,button,input,label")) return;
    var row = e.target.closest("[data-uq-row]");
    if (row) { var k = row.getAttribute("data-uq-row"); expandedKey = expandedKey === k ? "" : k; paint(); }
  });
  document.addEventListener("change", function (e) {
    if (!e.target || e.target.id !== "q-p1p-color") return;
    var hex = (C && C.normHex(e.target.value)) || "#ffffff"; p1pHex = hex;
    try { localStorage.setItem(P1P_KEY, JSON.stringify({ hex: hex })); } catch (err) {}
    rpc("loaded_color_set", { p_printer: "p1p", p_colors: [{ hex: hex, name: "" }] })
      .then(function () { note = "P1P color saved."; paint(); })
      .catch(function () { note = "Saved on this phone. Run printer-live/supabase-loaded-color.sql once to share it."; paint(); });
  });
  var drag = null;
  document.addEventListener("pointerdown", function (e) {
    var root = document.getElementById("queue-body");
    if (!root || !root.contains(e.target) || drag) return;
    var row = e.target.closest("[data-uq-row]"); if (!row) return;
    if (e.target.closest("a,input") || (e.target.closest("button") && !e.target.closest("[data-uq-handle]"))) return;
    drag = { key: row.getAttribute("data-uq-row"), row: row, listId: row.getAttribute("data-uq-list"),
      startX: e.clientX, startY: e.clientY, active: false, pointerId: e.pointerId };
    drag.timer = setTimeout(function () { activate(e); }, e.target.closest("[data-uq-handle]") ? 120 : 320);
  });
  function activate(e) {
    if (!drag || drag.active) return;
    drag.active = true; drag.row.classList.add("dragging");
    drag.row.style.width = drag.row.getBoundingClientRect().width + "px"; moveDrag(e);
  }
  function moveDrag(e) {
    if (!drag || !drag.active) return;
    drag.row.style.transform = "translate(" + (e.clientX - drag.startX) + "px," + (e.clientY - drag.startY) + "px)";
    document.querySelectorAll("[data-q-preview]").forEach(function (el) { el.classList.remove("drop-hot"); });
    var under = document.elementFromPoint(e.clientX, e.clientY);
    var prev = under && under.closest && under.closest("[data-q-preview]");
    if (prev) prev.classList.add("drop-hot");
  }
  document.addEventListener("pointermove", function (e) {
    if (!drag) return;
    if (!drag.active && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 10) activate(e);
    if (drag.active) { e.preventDefault(); moveDrag(e); }
  }, { passive: false });
  function endDrag(commit, e) {
    if (!drag) return;
    clearTimeout(drag.timer);
    var d = drag; drag = null;
    document.querySelectorAll("[data-q-preview]").forEach(function (el) { el.classList.remove("drop-hot"); });
    if (!d.active) return;
    suppressClick = Date.now() + 350;
    d.row.classList.remove("dragging"); d.row.style.transform = ""; d.row.style.width = "";
    if (!commit || !e) { paint(); return; }
    var under = document.elementFromPoint(e.clientX, e.clientY);
    var prev = under && under.closest && under.closest("[data-q-preview]");
    var it = byKey(d.key); if (!it) { paint(); return; }
    if (prev) { assign(it, prev.getAttribute("data-q-preview")); return; }
    var targetRow = under && under.closest && under.closest("[data-uq-row]");
    if (targetRow && targetRow.getAttribute("data-uq-row") !== d.key) {
      var list = items();
      var from = list.findIndex(function (x) { return x.key === d.key; });
      var to = list.findIndex(function (x) { return x.key === targetRow.getAttribute("data-uq-row"); });
      if (from >= 0 && to >= 0) { var moved = list.splice(from, 1)[0]; list.splice(to, 0, moved); saveOrder(list); syncOnlineOrder(list); }
    }
    paint();
  }
  document.addEventListener("pointerup", function (e) { endDrag(true, e); });
  document.addEventListener("pointercancel", function (e) { endDrag(false, e); });
  function show() { readP1p(); loadReviewItems(); paint(); }
  window.addEventListener("printer-names", paint);
  window.addEventListener("printer-catalog", paint);
  window.PrinterQueueTab = { show: show, paint: paint, items: items };
})();
