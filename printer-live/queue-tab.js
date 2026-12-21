/* Queue tab v42: Project queue grouped by project like his print-plan image but tighter (progress, PRINTED, STILL TO PRINT, plate snapshots, time/grams right, shorter/longer pill); regular queue same tight snapshot cards. Real plates/catalog data only. v41: Short/Long-term auto by duration (<3h = Short print), top/bottom of short-term queue. v40: Joint queue (all in one, #joint + P1P/U1 #) and per-printer Project/Short/Long queues. v39: Files groups + short/long-term per printer, sort priority/time. v38: ONE queue total. Top = every queued item (online jobs,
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
    fetch("review-data.json?v=42").then(function (r) { return r.json(); }).then(function (d) {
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
  function normFile(s2) {
    return String(s2 == null ? "" : s2).split(/[\\/]/).pop().replace(/\.(gcode\.3mf|3mf|gcode)$/i, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  }
  function allPlates() { return ready().plates ? ready().plates() : []; }
  function linkedRowFor(plate, rows) {
    if (!plate || !plate.file_name) return null;
    var n = normFile(plate.file_name);
    return (rows || []).filter(function (r) { return normFile(r.file_name) === n; })[0] || null;
  }
  function items() {
    var rows = ready().rows ? ready().rows() : [];
    var list = U.buildUnified({ onlineJobs: ready().onlineJobs ? ready().onlineJobs() : [],
      localQueue: ready().queue ? ready().queue() : {}, rows: rows,
      reviewState: reviewState(), reviewItems: reviewItems || [], meta: meta, today: today() });
    /* Plate snapshot/stats enrichment from the real project_plates data:
       plate-only jobs otherwise have no thumb, time, grams or colors. */
    var plates = allPlates(), byId = {}, byFile = {};
    plates.forEach(function (pl) {
      if (pl.id != null) byId[String(pl.id)] = pl;
      if (pl.file_name) byFile[normFile(pl.file_name)] = pl;
    });
    list.forEach(function (it) {
      var plate = (it.plateId != null && byId[String(it.plateId)]) ||
        byFile[normFile(it.file_name)] || (it.row && byFile[normFile(it.row.file_name)]) || null;
      if (!plate) return;
      it.plate = plate;
      if (!it.project && plate.project) it.project = plate.project;
      if (!it.thumb && plate.thumb_url) it.thumb = plate.thumb_url;
      if (!it.row) it.row = linkedRowFor(plate, rows);
      if (it.row) {
        if (!it.minutes && it.row.est_minutes) it.minutes = it.row.est_minutes;
        if (!it.grams && it.row.filament_g) it.grams = it.row.filament_g;
        if (!it.thumb) it.thumb = it.row.preview_iso_url || it.row.preview_top_url || it.row.image_url;
      }
    });
    return list;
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
  function fmtDur(min) {
    min = Math.round(Number(min) || 0);
    if (!min) return "?";
    return min >= 60 ? Math.floor(min / 60) + "h" + String(min % 60).padStart(2, "0") : min + "m";
  }
  function fmtGrams(g) {
    g = Number(g) || 0;
    if (!g) return "";
    return (g >= 100 ? Math.round(g) : Math.round(g * 10) / 10) + "g";
  }
  function thumb(it) {
    if (!/^https:\/\//i.test(String(it.thumb || "")))
      return '<span class="qthumb qthumb-empty"><svg viewBox="0 0 48 48" aria-hidden="true"><rect x="7" y="5" width="34" height="38" rx="3" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M14 14h20M24 14v7M16 34h16" stroke="currentColor" stroke-width="2.5" fill="none"/></svg><em>' +
        esc(it.sources && it.sources[0] === "Review Want" ? "Want" : "no plate photo") + "</em></span>";
    return '<span class="qthumb"><img alt="Plate snapshot" src="' + esc(it.thumb) + '" loading="lazy"></span>';
  }
  function durPill(it) {
    var tag = G ? G.durationTag(it) : "unknown";
    var label = tag === "short" ? "shorter" : tag === "long" ? "longer" : "? time";
    var title = tag === "short" ? "Short print, under 3h" : tag === "long" ? "Long print, 3h+" : "No time estimate yet";
    return '<span class="uq-pill ' + tag + '" title="' + title + '">' + label + "</span>";
  }
  function colorDots(it) {
    var need = C ? C.neededColors(it.row && it.row.filament) : [];
    return need.length ? '<span class="uq-colors">' + swatches(need) + "</span>" : "";
  }
  function detailHtml(it, pos) {
    var need = C ? C.neededColors(it.row && it.row.filament) : [];
    var bits = [["What", it.title], ["Source", it.sources.join(" + ")],
      ["Assigned", it.target.toUpperCase() + (it.target === "any" ? " (either printer)" : "")],
      ["Worked / wanted", when(it.workedAt)], ["Queued", when(it.queuedAt)], ["Project", it.project],
      ["Print length", G ? G.tagLabel(it) + (it.minutes ? " \u2014 " + Math.round(it.minutes) + "m" : "") +
        (G.isProjectItem(it) ? ", in the Project queue" :
         G.durationTag(it) === "short" ? ", under 3h \u2192 Short-term queue" :
         G.durationTag(it) === "long" ? ", 3h+ \u2192 Long-term queue" : ", no time estimate yet") +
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
            (tag === "long" ? "a long print (3h+)." : "? time unknown, no time estimate yet.");
        return '<button type="button" class="uq-wide" data-uq-short-edge="top" data-uq-key="' + esc(it.key) + '"' + (isShort ? "" : " disabled") + '>\u2b06 Set to top of short-term queue</button>' +
          '<button type="button" class="uq-wide" data-uq-short-edge="bottom" data-uq-key="' + esc(it.key) + '"' + (isShort ? "" : " disabled") + '>\u2b07 Set to bottom of short-term queue</button>' +
          '<p class="uq-short-note">' + esc(note) + "</p>";
      })() +
      '<button type="button" data-uq-remove="' + esc(it.key) + '">✕ Remove</button></div></div>';
  }
  /* Tight print-plan card (his image, squeezed): plate snapshot left,
     title + chips + color dots middle, time/grams + shorter/longer right. */
  function rowHtml(it, i, listId, pos, inProject) {
    var open = expandedKey === it.key;
    var bucketLabel = { short: "short-term", long: "long-term", project: "project" };
    function dispBucket(pr) {
      if (G && G.isProjectItem(it)) return "project";
      return pos && pos.bucket[pr] ? bucketLabel[pos.bucket[pr]] : "";
    }
    var jointLine = pos ? ["Joint #" + pos.joint,
      pos.p1p ? "P1P #" + pos.p1p + " " + dispBucket("p1p") : "",
      pos.u1 ? "U1 #" + pos.u1 + " " + dispBucket("u1") : ""].filter(Boolean).join(" \u00b7 ") : "";
    var plate = it.plate || {};
    var sub = [inProject ? "" : (it.project || ""),
      plate.detail || "",
      it.sources.indexOf("Review Want") >= 0 ? "Review Want" : ""].filter(Boolean).join(" \u00b7 ");
    return '<article class="qrow uq-row uq-card' + (open ? " open" : "") + '" data-uq-row="' + esc(it.key) + '" data-uq-list="' + listId + '">' +
      '<div class="qthumbwrap">' + thumb(it) +
      '<button type="button" class="live-q-handle qhandle" data-uq-handle="' + esc(it.key) + '" aria-label="Hold and drag to reorder or assign" title="Hold-drag: reorder, or drop on Bambu/U1 below">\u283f</button></div>' +
      '<div class="qcopy"><h3><span class="uq-pos">#' + (i + 1) + "</span> " + esc(it.title) +
      (inProject ? ' <span class="uq-pill toprint">TO PRINT</span>' : "") + "</h3>" +
      '<p class="qmeta"><span class="uq-tag target">' + esc(it.target.toUpperCase()) + "</span>" + colorDots(it) +
      esc(sub) + "</p>" +
      '<p class="qmeta uq-joint">' + esc(jointLine) + "</p></div>" +
      '<div class="uq-side"><b>' + fmtDur(it.minutes) + "</b>" +
      (it.grams ? "<span>" + fmtGrams(it.grams) + "</span>" : "") + durPill(it) +
      '<span class="qbtns"><button type="button" class="live-q-btn ghost" data-uq-up="' + esc(it.key) + '" aria-label="Move up">\u2191</button>' +
      '<button type="button" class="live-q-btn ghost" data-uq-down="' + esc(it.key) + '" aria-label="Move down">\u2193</button></span></div>' +
      (open ? detailHtml(it, pos) : "") + "</article>";
  }
  function printedRowHtml(plate, rows) {
    var row = linkedRowFor(plate, rows);
    var url = plate.thumb_url || (row && (row.preview_iso_url || row.preview_top_url));
    var fake = { thumb: url, sources: [] };
    return '<article class="uq-card uq-done">' +
      '<div class="qthumbwrap">' + thumb(fake) + "</div>" +
      '<div class="qcopy"><h3>' + esc(plate.label || plate.file_name || "Plate") +
      ' <span class="uq-pill done">\u2713 DONE</span></h3>' +
      (plate.detail ? '<p class="qmeta">' + esc(plate.detail) + "</p>" : "") + "</div>" +
      '<div class="uq-side"><b>' + fmtDur(row && row.est_minutes) + "</b>" +
      (row && row.filament_g ? "<span>" + fmtGrams(row.filament_g) + "</span>" : "") +
      (row ? durPill({ minutes: row.est_minutes }) : "") + "</div></article>";
  }
  function previewHtml(printer, name, list, loaded) {
    var mine = U.forPrinter(list, printer);
    return '<section class="uq-preview" data-q-preview="' + printer + '" aria-label="' + esc(name) + ' queue preview">' +
      '<button type="button" class="uq-preview-head" data-uq-expand-printer="' + printer + '" aria-expanded="' + (expandedPrinter === printer) + '">' +
      "<b>" + esc(name) + '</b><span>' + mine.length + " · " +
      (G ? (function(){var h=G.splitSections(mine); return h.project.length + "P/" + h.short.length + "S/" + h.long.length + "L" + (h.unknown.length ? "/" + h.unknown.length + "?" : "") + " \u00b7 ";})() : "") +
      "Loaded " + swatches(loaded) + "</span></button>" +
      (mine.length ? mine.slice(0, 6).map(function (it, i) {
        var bk = G ? (G.isProjectItem(it) ? "project" : G.bucketOfItem(it)) : "";
        return '<p class="uq-mini"><b>#' + (i + 1) + "</b><span>" + esc(it.title) + "</span><em>" +
          (bk ? bk.charAt(0).toUpperCase() : "") + (it.target === "any" ? " Any" : "") + "</em></p>";
      }).join("") + (mine.length > 6 ? '<p class="uq-mini more">+' + (mine.length - 6) + " more — tap to expand</p>" : "")
      : '<p class="qempty">Nothing assigned. Drag an item here.</p>') + "</section>";
  }
  function sortMode(printer, horizon) {
    var m = meta.sort && meta.sort[printer + ":" + horizon];
    return m === "time" ? "time" : "priority";
  }
  function sortBtns(printer, horizon, label) {
    var mode = sortMode(printer, horizon);
    return '<span class="uq-sort" role="group" aria-label="Sort ' + label + '">' +
      ["priority", "time"].map(function (m) {
        return '<button type="button" data-uq-sort="' + printer + ":" + horizon + ":" + m +
          '" aria-pressed="' + (mode === m) + '">' + (m === "priority" ? "Priority" : "Time") + "</button>";
      }).join("") + "</span>";
  }
  function horizonHtml(printer, horizon, label, hint, items, positions) {
    var mode = sortMode(printer, horizon);
    var shown = G ? G.sortItems(items, mode) : items;
    var st = G ? G.sumStats(items) : { minutes: 0, grams: 0 };
    return '<section class="uq-horizon" data-uq-horizon-section="' + horizon + '">' +
      '<div class="uq-horizon-head"><b>' + label + '</b><span>' + items.length +
      (st.minutes ? " \u00b7 " + fmtDur(st.minutes) : "") +
      (st.grams ? " \u00b7 " + fmtGrams(st.grams) : "") + '</span>' +
      '<span class="uq-horizon-hint">' + esc(hint) + "</span>" +
      sortBtns(printer, horizon, label) + "</div>" +
      '<div class="uq-list" data-uq-listbox="' + printer + "-" + horizon + '">' +
      (shown.length ? shown.map(function (it, i) {
          return rowHtml(it, i, printer, positions && positions[it.key]);
        }).join("")
                    : '<p class="qempty">Nothing here \u2014 ' + esc(hint) + ".</p>") +
      "</div></section>";
  }
  /* Project queue, print-plan style but tighter: per project a progress
     header from the real plates data, PRINTED tight rows, then
     STILL TO PRINT snapshot cards. No plates data = queued count/time. */
  function projectHtml(printer, projectItems, positions) {
    var mode = sortMode(printer, "project");
    var rows = ready().rows ? ready().rows() : [];
    var groups = G ? G.projectGroups(projectItems) : [];
    var st = G ? G.sumStats(projectItems) : { minutes: 0, grams: 0 };
    var body = groups.map(function (g) {
      var plates = allPlates().filter(function (pl) {
        return pl.project === g.project && (!pl.printer || pl.printer === "any" || pl.printer === printer);
      });
      var done = plates.filter(function (pl) { return pl.status === "printed"; })
        .sort(function (a, b) { return (Number(a.position) || 0) - (Number(b.position) || 0); });
      var gst = G.sumStats(g.items);
      var head = '<div class="uq-proj-head"><b>' + esc(g.project) + "</b><span>" +
        (plates.length ? done.length + " of " + plates.length + " plates printed" : g.items.length + " queued") +
        (gst.minutes ? " \u00b7 " + fmtDur(gst.minutes) + " left" : "") +
        (gst.grams ? " \u00b7 " + fmtGrams(gst.grams) : "") + "</span></div>" +
        (plates.length ? '<div class="uq-proj-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + plates.length +
          '" aria-valuenow="' + done.length + '"><i style="width:' + Math.round(done.length * 100 / plates.length) + '%"></i></div>' : "");
      var printed = done.length
        ? '<p class="uq-subhead">\u2713 PRINTED<span>' + done.length + " plates</span></p>" +
          '<div class="uq-list uq-done-list">' + done.map(function (pl) { return printedRowHtml(pl, rows); }).join("") + "</div>"
        : "";
      var shown = G.sortItems(g.items, mode);
      var still = '<p class="uq-subhead">STILL TO PRINT<span>' + g.items.length + " plates" +
        (gst.minutes ? " \u00b7 " + fmtDur(gst.minutes) : "") + "</span></p>" +
        '<div class="uq-list" data-uq-listbox="' + printer + '-project">' +
        shown.map(function (it, i) { return rowHtml(it, i, printer, positions && positions[it.key], true); }).join("") + "</div>";
      return '<section class="uq-proj">' + head + printed + still + "</section>";
    }).join("");
    return '<section class="uq-horizon" data-uq-horizon-section="project">' +
      '<div class="uq-horizon-head"><b>Project queue</b><span>' + projectItems.length +
      (st.minutes ? " \u00b7 " + fmtDur(st.minutes) : "") + '</span>' +
      '<span class="uq-horizon-hint">project plates, grouped</span>' +
      sortBtns(printer, "project", "Project queue") + "</div>" +
      (body || '<p class="qempty">No project plates queued here.</p>') + "</section>";
  }
  function statsHtml(list) {
    if (!G) return "";
    var sec = G.splitSections(list), st = G.sumStats(list);
    var boxes = [[list.length, "plates left"], [fmtDur(st.minutes), "time left"],
      [sec.short.length + sec.project.filter(function (it) { return G.durationTag(it) === "short"; }).length, "shorter"],
      [sec.long.length + sec.project.filter(function (it) { return G.durationTag(it) === "long"; }).length, "longer"]];
    return '<div class="uq-stats">' + boxes.map(function (b) {
      return "<div><b>" + esc(b[0]) + "</b><span>" + esc(b[1]) + "</span></div>";
    }).join("") + "</div>";
  }
  function nextHtml(printer, list, loaded) {
    if (!list.length) return "";
    var it = list[0];
    var need = C ? C.neededColors(it.row && it.row.filament) : [];
    var missing = C ? C.mismatch(need, loaded) : [];
    var name = printer === "p1p" ? "P1P" : "U1";
    return '<p class="uq-next"><b>' + name + " NEXT</b><span>" + esc(it.title) + "</span>" +
      (missing.length ? '<em>load ' + swatches(missing) + "</em>"
        : need.length ? '<em>colors loaded \u2713</em>'
        : '<em>loaded ' + swatches(loaded) + "</em>") + "</p>";
  }
  function expandedHtml(printer, expanded, positions) {
    var sec = G ? G.splitSections(expanded) : { project: [], short: [], long: expanded, unknown: [] };
    var loaded = printer === "p1p" ? p1pLoaded() : u1Loaded();
    return '<section class="uq-expanded"><h2>' + esc(printer === "p1p" ? "Bambu P1P" : "Snapmaker U1") + " queue \u00b7 " + expanded.length + "</h2>" +
      (printer === "p1p" ? '<label class="qpick">Set loaded color <input id="q-p1p-color" type="color" value="' + esc(p1pHex) + '" aria-label="P1P loaded color"></label>' : "") +
      statsHtml(expanded) + nextHtml(printer, expanded, loaded) +
      projectHtml(printer, sec.project, positions) +
      horizonHtml(printer, "short", "Short-term queue", "short prints, under 3h \u2014 auto", sec.short, positions) +
      horizonHtml(printer, "long", "Long-term queue", "long prints, 3h+ \u2014 auto", sec.long, positions) +
      (sec.unknown.length ? horizonHtml(printer, "unknown", "? time unknown", "no time estimate yet", sec.unknown, positions) : "") +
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
        statsHtml(list) +
        '<p class="uq-hint">One joint queue. Tap Bambu/U1 for its Project queue (grouped plates, printed + still to print) and Short-term (under 3h) / Long-term (3h+) regular queue \u2014 auto by print time. Tap an item for \u2b06 top / \u2b07 bottom of the short-term queue. Hold-drag to reorder or drop on Bambu/U1.</p>' +
        (expandedPrinter ? "" :
          '<div class="uq-list" data-uq-listbox="all">' +
          (list.length ? list.map(function (it, i) { return rowHtml(it, i, "all", positions[it.key]); }).join("") : '<p class="qempty">Queue empty. Want a Review card or approve a worked file and it lands here.</p>') + "</div>") +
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
