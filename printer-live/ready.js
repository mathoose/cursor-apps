/* Read-only print catalog. Realtime, with a one-minute poll if the channel drops. */
(function () {
  "use strict";

  var URL = "https://ezdurvqypjrnwvnrcjor.supabase.co";
  var ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZHVydnF5cGpybnd2bnJjam9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTI2MjksImV4cCI6MjExMjE2ODYyOX0.HEJklwnl0R1Ch4Durl98HvCDJF_TTVF14NHlcf0LoBY";
  var POLL_MS = 60000;
  var Q = window.PrinterQueue;
  var OQ = window.PrinterOnlineQueue;
  var oq = OQ ? OQ.client(URL, ANON_KEY) : null;
  var P = window.PrinterPlates;
  var PLATE_FN = URL + "/functions/v1/plate-status";
  var QUEUE_KEY = "printer-live-queue-v1";
  function loadQueue() { try { return Q.normalize(JSON.parse(localStorage.getItem(QUEUE_KEY) || "null")); } catch (e) { return Q.empty(); } }
  var localStatus = {}; try { var _ls = JSON.parse(localStorage.getItem("ready-local-status") || "{}"); if (_ls && typeof _ls === "object" && !Array.isArray(_ls)) localStatus = _ls; } catch(e) {}
  var archivedProjects = {}, archivedPlates = {};
  try { var _ap = JSON.parse(localStorage.getItem("printer-archived-projects-v1") || "{}"); if (_ap && typeof _ap === "object" && !Array.isArray(_ap)) archivedProjects = _ap; } catch(e) {}
  try { var _apl = JSON.parse(localStorage.getItem("printer-archived-plates-v1") || "{}"); if (_apl && typeof _apl === "object" && !Array.isArray(_apl)) archivedPlates = _apl; } catch(e) {}
  function saveArchived() { try { localStorage.setItem("printer-archived-projects-v1", JSON.stringify(archivedProjects)); localStorage.setItem("printer-archived-plates-v1", JSON.stringify(archivedPlates)); } catch(e) {} }
  var state = { rows: [], printer: "all", status: "all", showDone: false, started: false, live: false, open: {}, qOpen: {}, groupOpen: {}, view: "all", queue: loadQueue(), plates: [], jobs: [], online: "unknown", onlineJobs: [] };
  var FG = window.PrinterQueueGroups || null;
  var fileGroups = {}; try { var _fg = JSON.parse(localStorage.getItem("printer-file-groups-v1") || "{}"); if (_fg && typeof _fg === "object" && !Array.isArray(_fg)) fileGroups = _fg; } catch(e) {}
  function saveFileGroups() { try { localStorage.setItem("printer-file-groups-v1", JSON.stringify(fileGroups)); } catch(e) {} }
  /* v43 project log binder: view + open project page persist on-device. */
  var LOG = window.PrinterProjectLog || null;
  var logPrefs = { view: "latest", project: "" };
  try { var _lp = JSON.parse(localStorage.getItem("printer-project-log-v1") || "null");
    if (_lp && typeof _lp === "object" && !Array.isArray(_lp)) {
      if (_lp.view === "projects" || _lp.view === "latest") logPrefs.view = _lp.view;
      if (typeof _lp.project === "string") logPrefs.project = _lp.project;
    } } catch (e) {}
  state.logView = logPrefs.view; state.logProject = logPrefs.project; state.logQuery = "";
  function saveLogPrefs() { try { localStorage.setItem("printer-project-log-v1",
    JSON.stringify({ view: state.logView, project: state.logProject })); } catch (e) {} }
  /* v39 Files group for a project: his override wins, else by ready time. */
  function projectGroup(project, rows) {
    var ready = (rows || []).filter(function (r) { return r.status === "ready" || r.status === "queued"; });
    var minutes = ready.reduce(function (n, r) { return n + (Number(r.est_minutes) || 0); }, 0);
    var g = FG ? FG.classify({ override: fileGroups[project], readyCount: ready.length, minutes: minutes })
               : (ready.length ? "quick" : "future");
    return { id: g, minutes: minutes, readyCount: ready.length };
  }
  function saveQueue() { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(state.queue)); } catch (e) {} }
  var NOW_KEY = "printer-live-now-v1", nowState = {};
  try { var _ns = JSON.parse(localStorage.getItem(NOW_KEY) || "{}"); if (_ns && typeof _ns === "object" && !Array.isArray(_ns)) nowState = _ns; } catch (e) {}
  function saveNow() { try { localStorage.setItem(NOW_KEY, JSON.stringify(nowState)); } catch (e) {} }
  function isPrinting(row, pr) { return nowState[row.id] === pr || (row.status === "printing" && (row.printer === pr || (Q.find(state.queue, row.id) || {}).printer === pr)); }
  var PRINTER_META = {
    p1p: { name: "P1P", sub: "Bambu Lab", hue: "#3ef0ff" },
    u1: { name: "Snapmaker U1", sub: "toolchanger · multi-color", hue: "#ffb020" },
    any: { name: "Any", sub: "either printer", hue: "#7dffa8" }
  };
  function printerSvg(hue) {
    return '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="4" width="36" height="40" rx="3" fill="none" stroke="' + hue + '" stroke-width="2.5"/>' +
      '<rect x="11" y="9" width="26" height="20" fill="none" stroke="' + hue + '" stroke-width="1.6" opacity=".65"/>' +
      '<path d="M14 9h20M24 9v7" stroke="' + hue + '" stroke-width="2"/><rect x="20" y="16" width="8" height="5" fill="' + hue + '"/>' +
      '<path d="M24 21v6M16 33h16M13 38h22" stroke="' + hue + '" stroke-width="2"/><circle cx="37" cy="38" r="1.8" fill="' + hue + '"/></svg>';
  }
  function rowById(id) { return state.rows.filter(function (r) { return String(r.id) === String(id); })[0]; }
  function colorBadge(row) {
    var n = Q.colorCount(row);
    return n > 1 ? '<span class="badge colors" title="' + n + ' colors">' + n + "c</span>" : n === 1 ? '<span class="badge" title="1 color">1c</span>' : "";
  }
  function paintStrip() {
    var el = document.getElementById("printer-strip");
    if (!el) return;
    el.innerHTML = Q.PRINTERS.map(function (pr) {
      var t = Q.totals(state.queue, state.rows, pr), m = PRINTER_META[pr];
      return '<div class="printer-card" data-drop-printer="' + pr + '" tabindex="0" aria-label="Queue for ' + esc(m.name) + '">' +
        '<span class="printer-pic">' + printerSvg(m.hue) + '</span><span class="printer-meta"><b>' + esc(m.name) + '</b><small>' + esc(m.sub) + '</small>' +
        '<small class="printer-total">' + t.count + ' queued · ' + esc(hours(t.minutes)) + ' · ' + t.grams + ' g</small></span></div>';
    }).join("");
  }

  function humanize(s) {
    return String(s || "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim()
      .replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  function shortTitle(row) {
    var t = String(row.title || "").trim();
    if (!t || /^[a-z0-9]+(-[a-z0-9]+)+$/.test(t)) t = humanize(t || row.project || row.file_name || "Untitled");
    t = t.replace(/\s*\([^)]*\)\s*$/, "").replace(/,\s*plate\s*/i, " · plate ");
    return t;
  }
  function fmtTime(min) {
    min = Math.round(Number(min) || 0);
    if (!min) return "";
    return min >= 60 ? Math.floor(min / 60) + "h" + (min % 60 ? String(min % 60).padStart(2, "0") : "") : min + "m";
  }
  function colorDots(row) {
    var hex = String(row.filament || "").match(/#[0-9a-f]{6}/gi) || [];
    var seen = {}, out = [];
    hex.forEach(function (h) { h = h.toLowerCase(); if (!seen[h]) { seen[h] = 1; out.push(h); } });
    return out.map(function (h) { return '<i class="cdot" style="background:' + h + '"></i>'; }).join("");
  }
  /* Every photo we have for a plate: build-plate previews first, then the
     finished-goods photo, then sibling plates of the same project. */
  function platePhotos(row) {
    var raw = (row.raw && typeof row.raw === "object") ? row.raw : {};
    var as = raw.assets || {}, out = [], seen = {};
    function add(url, label) { url = safeUrl(url); if (url && !seen[url]) { seen[url] = 1; out.push({ url: url, label: label }); } }
    add(row.preview_iso_url, "Build plate");
    add(row.preview_top_url, "Plate · top");
    add(as.grid_a, "Preview grid");
    add(as.grid_b, "Cross-sections");
    var src = projectSource(row.project || "", [row]);
    add(src.finished_photo_url, "Finished");
    state.rows.filter(function (r) { return r.project && r.project === row.project && String(r.id) !== String(row.id); })
      .forEach(function (r) { add(r.preview_iso_url, shortTitle(r)); });
    return out;
  }
  function queueExpandHtml(item, row, pr) {
    var photos = platePhotos(row);
    var strip = photos.length
      ? '<div class="q-photos">' + photos.map(function (ph) {
          return '<figure class="q-photo"><button type="button" data-q-photo="' + esc(item.id) + '" aria-label="Open ' + esc(ph.label) + ' full screen"><img src="' + esc(ph.url) + '" alt="' + esc(ph.label) + '" loading="lazy"></button><figcaption>' + esc(ph.label) + "</figcaption></figure>";
        }).join("") + "</div>"
      : '<p class="empty">No plate photo yet.</p>';
    var src = projectSource(row.project || "", [row]);
    var link = src.url ? '<a class="copy-btn q-src" href="' + esc(src.url) + '" target="_blank" rel="noopener">' + esc(PLATFORM_LABEL[src.platform] || "Source") + " ↗</a>" : "";
    return '<div class="queue-expand">' + strip +
      '<p class="q-detail">' + esc(row.title || shortTitle(row)) + "</p>" +
      '<div class="q-note-row"><input class="queue-note" data-q-note="' + esc(item.id) + '" value="' + esc(item.note) + '" placeholder="Note for this print…" aria-label="Queue note">' + link + "</div></div>";
  }
  function queueHtml() {
    return Q.PRINTERS.map(function (pr) {
      var t = Q.totals(state.queue, state.rows, pr), m = PRINTER_META[pr];
      var items = state.queue[pr].map(function (item, i) {
        var row = rowById(item.id);
        if (!row) return "";
        var open = !!state.qOpen[item.id];
        var photos = platePhotos(row);
        var lead = photos[0];
        var photo = '<button type="button" class="queue-photo" data-q-expand="' + esc(item.id) + '" aria-expanded="' + open + '" aria-label="' + (open ? "Collapse" : "Expand") + " " + esc(shortTitle(row)) + '">' +
          (lead ? '<img src="' + esc(lead.url) + '" alt="" loading="lazy">' : '<span class="queue-photo-empty">🖨️</span>') +
          '<span class="queue-pos">' + (i + 1) + "</span>" +
          (photos.length > 1 ? '<span class="queue-nphotos">' + photos.length + " 📷</span>" : "") + "</button>";
        var chips = '<span class="qchips">' +
          (fmtTime(row.est_minutes) ? '<span class="qchip">⏱ ' + fmtTime(row.est_minutes) + "</span>" : "") +
          (row.filament_g ? '<span class="qchip">' + Math.round(row.filament_g) + "g</span>" : "") +
          colorBadge(row) + colorDots(row) + "</span>";
        var others = Q.PRINTERS.filter(function (x) { return x !== pr; }).map(function (x) {
          return '<button type="button" data-q-move-to="' + x + '" data-q-id="' + esc(item.id) + '" aria-label="Move to ' + esc(PRINTER_META[x].name) + '">→' + esc(PRINTER_META[x].name.replace("Snapmaker ", "")) + "</button>";
        }).join("");
        return '<article class="queue-row' + (open ? " open" : "") + '" draggable="true" data-drag-id="' + esc(item.id) + '">' + photo +
          '<div class="queue-copy"><h3 data-q-expand="' + esc(item.id) + '">' + esc(shortTitle(row)) + "</h3>" + chips +
          (item.note && !open ? '<p class="q-note-preview">✎ ' + esc(item.note) + "</p>" : "") +
          '<div class="queue-btns"><button type="button" data-q-up="' + esc(item.id) + '" aria-label="Move up">↑</button>' +
          '<button type="button" data-q-down="' + esc(item.id) + '" aria-label="Move down">↓</button>' +
          '<button type="button" data-q-note-open="' + esc(item.id) + '" aria-label="Edit note">✎</button>' +
          '<button type="button" data-q-expand="' + esc(item.id) + '" aria-expanded="' + open + '" aria-label="' + (open ? "Collapse" : "Expand plate photos") + '">' + (open ? "▾" : "⛶") + "</button>" + others +
          '<button type="button" data-q-remove="' + esc(item.id) + '" aria-label="Remove from queue">✕</button></div></div>' +
          (open ? queueExpandHtml(item, row, pr) : "") + "</article>";
      }).join("");
      return '<section class="queue-block" data-drop-printer="' + pr + '"><header class="queue-head"><span class="printer-pic small">' + printerSvg(m.hue) + "</span>" +
        '<b>' + esc(m.name) + '</b><span class="project-meta">' + t.count + ' · ' + esc(hours(t.minutes)) + ' · ' + t.grams + ' g</span>' +
        '<button type="button" class="copy-btn" data-q-copy="' + pr + '">Copy</button></header>' +
        (items || '<p class="empty">Drop plates here, or tap →' + esc(m.name.replace("Snapmaker ", "")) + " on a plate.</p>") + "</section>";
    }).join("");
  }

  var sb = null;
  try {
    if (window.supabase && window.supabase.createClient) {
      sb = window.supabase.createClient(URL, ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
    }
  } catch (e) {
    sb = null;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function safeUrl(url) {
    var s = String(url || "").trim();
    return /^https:\/\//i.test(s) ? s : "";
  }
  function printerWord(id) {
    if (id === "p1p") return "P1P";
    if (id === "u1") return "U1";
    if (id === "any") return "either printer";
    return id || "either printer";
  }
  function isSample(row) {
    return String(row && row.notes || "").indexOf("TEST DATA") >= 0;
  }
  /* backlog (pq.py backlog) mirrors its order into notes: "Up next #N on <printer>[ · staged ...]" */
  function statusWord(row) {
    var m = row.status === "queued" && /^Up next #(\d+) on (?:Bambu |Snapmaker )?(\w+)( · staged)?/.exec(String(row.notes || ""));
    return m ? "up next #" + m[1] + " · " + m[2] + (m[3] ? " · staged" : "") : row.status;
  }
  function setConn(mode) {
    var el = document.getElementById("ready-conn");
    var label = document.getElementById("ready-conn-label");
    if (!el || !label) return;
    el.setAttribute("data-mode", mode);
    label.textContent = mode === "live" ? "Live" : mode === "offline" ? "Offline" : "Polling";
  }
  function hours(minutes) {
    var h = (Number(minutes) || 0) / 60;
    return (Math.round(h * 10) / 10).toFixed(1) + " h";
  }
  /* v37: newest files first. Recency = created_at (when the file was added), falling back to id. */
  function recency(row) {
    var t = row && row.created_at ? Date.parse(row.created_at) : NaN;
    if (!isNaN(t)) return t;
    return Number(row && row.id) || 0;
  }
  function newestFirst(list) {
    return (list || []).slice().sort(function (a, b) {
      return recency(b) - recency(a) || Number(b.id) - Number(a.id);
    });
  }
  function projectRecency(project, rows, plates) {
    var best = -Infinity;
    (rows || []).forEach(function (r) { best = Math.max(best, recency(r)); });
    if (best === -Infinity) (plates || []).forEach(function (pl) {
      var t = pl && pl.created_at ? Date.parse(pl.created_at) : NaN;
      if (!isNaN(t)) best = Math.max(best, t);
    });
    return best === -Infinity ? 0 : best;
  }
  function projectsNewestFirst(order, groups, platesBy) {
    return (order || []).slice().sort(function (a, b) {
      var d = projectRecency(b, groups[b], platesBy && platesBy[b]) - projectRecency(a, groups[a], platesBy && platesBy[a]);
      return d || String(a).localeCompare(String(b));
    });
  }
  function visible() {
    return state.rows.filter(function (row) {
      var ls = localStatus[row.id]; if (!state.showDone && (ls || row.status === "done" || row.status === "archived")) return false;
      if (state.printer !== "all" && row.printer !== state.printer) return false;
      if (state.status === "queued") { if (!Q.find(state.queue, row.id)) return false; }
      else if (state.status !== "all" && row.status !== state.status) return false;
      return true;
    });
  }
  function slicePair(row) {
    var iso = safeUrl(row.preview_iso_url);
    var top = safeUrl(row.preview_top_url);
    function one(url, label) {
      if (!url) return '<div class="slice slice-empty"><span>' + esc(label) + "</span></div>";
      return '<button type="button" class="slice" data-full="' + esc(url) + '" data-alt="' + esc(label) + '" aria-label="' + esc(label) + '"><img src="' + esc(url) + '" alt=""></button>';
    }
    return '<div class="slice-previews">' + one(iso, "Iso slice") + one(top, "Top slice") + "</div>";
  }
  /* Square thumbnail + viewer. Data per catalog row (all optional):
     preview_iso_url          square whole-plate thumbnail (THUMB.png from publish.py grids)
     raw.assets.grid_a / grid_b   12-panel preview grid, 9-panel cross-section grid
     raw.assets.page_1..page_N   instruction sheet pages, one image per PDF page (publish.py catalog --instructions) */
  function viewerSets(row) {
    var raw = (row && row.raw && typeof row.raw === "object") ? row.raw : {};
    var as = raw.assets || {};
    var sets = [];
    if (safeUrl(as.grid_a)) sets.push({ id: "a", label: "Preview grid", urls: [safeUrl(as.grid_a)] });
    if (safeUrl(as.grid_b)) sets.push({ id: "b", label: "Cross-sections", urls: [safeUrl(as.grid_b)] });
    var pages = Object.keys(as).filter(function (k) { return /^page_\d+$/.test(k); })
      .sort(function (x, y) { return Number(x.slice(5)) - Number(y.slice(5)); })
      .map(function (k) { return safeUrl(as[k]); }).filter(Boolean);
    if (pages.length) sets.push({ id: "p", label: "Instructions (" + pages.length + ")", urls: pages });
    if (!sets.length) {
      var legacy = [safeUrl(row.preview_iso_url), safeUrl(row.preview_top_url)].filter(Boolean);
      if (legacy.length) sets.push({ id: "l", label: "Slice previews", urls: legacy });
    }
    return sets;
  }
  function thumbHtml(row) {
    var u = safeUrl(row.preview_iso_url) || safeUrl(row.preview_top_url);
    var has = viewerSets(row).length > 0;
    if (!u) return '<span class="rthumb rthumb-empty" aria-hidden="true">no<br>preview</span>';
    return '<button type="button" class="rthumb"' + (has ? ' data-open="' + esc(row.id) + '"' : "") + ' aria-label="Open images for ' + esc(row.title || row.file_name || "this print") + '"><img src="' + esc(u) + '" alt="" loading="lazy"></button>';
  }
  var viewer = null;
  function ensureViewer() {
    if (viewer) return viewer;
    viewer = document.createElement("dialog");
    viewer.id = "ready-viewer";
    viewer.className = "rviewer";
    viewer.innerHTML = '<div class="rv-bar"><b class="rv-title"></b><button type="button" class="rv-zoom" data-rv="zoom" aria-pressed="false">Zoom</button><button type="button" class="rv-close" data-rv="close" aria-label="Close">✕</button></div>' +
      '<div class="rv-tabs"></div><div class="rv-body"></div>';
    document.body.appendChild(viewer);
    viewer.addEventListener("click", function (e) {
      var t = e.target.closest("[data-rv]");
      if (t) {
        var k = t.getAttribute("data-rv");
        if (k === "close") { viewer.close(); return; }
        if (k === "zoom") { var on = viewer.classList.toggle("zoomed"); t.setAttribute("aria-pressed", on ? "true" : "false"); return; }
      }
      var tab = e.target.closest("[data-rv-tab]");
      if (tab) showSet(Number(tab.getAttribute("data-rv-tab")));
      else if (e.target === viewer) viewer.close();
    });
    return viewer;
  }
  var viewerState = { sets: [] };
  function showSet(i) {
    var v = ensureViewer(), set = viewerState.sets[i];
    if (!set) return;
    v.querySelectorAll(".rv-tabs button").forEach(function (b, n) { b.setAttribute("aria-pressed", n === i ? "true" : "false"); });
    v.querySelector(".rv-body").innerHTML = set.urls.map(function (u, n) {
      return '<img src="' + esc(u) + '" alt="' + esc(set.label + (set.urls.length > 1 ? " page " + (n + 1) : "")) + '">';
    }).join("");
    v.querySelector(".rv-body").scrollTop = 0;
  }
  function openViewer(title, sets) {
    var v = ensureViewer();
    viewerState.sets = sets;
    v.querySelector(".rv-title").textContent = title;
    v.querySelector(".rv-tabs").innerHTML = sets.map(function (s, i) { return '<button type="button" data-rv-tab="' + i + '" aria-pressed="false">' + esc(s.label) + "</button>"; }).join("");
    v.classList.remove("zoomed");
    var z = v.querySelector(".rv-zoom"); if (z) z.setAttribute("aria-pressed", "false");
    showSet(0);
    if (typeof v.showModal === "function" && !v.open) v.showModal(); else v.setAttribute("open", "");
  }

  /* Finished-goods source per project. Exact verified URLs only.
     Future catalog rows can carry these as columns (source_platform,
     source_url, finished_photo_url, instagram_url, tiktok_url), inside
     raw.source / raw.social, or as plain URLs in notes — all are read. */
  var PROJECT_SOURCES = {
    "milwaukee-toilet-paper-holder": {
      platform: "makerworld",
      url: "https://makerworld.com/en/models/3533829-mechanical-style-paper-towel-holder_milwaukee_prin",
      finished_photo_url: "https://makerworld.bblmw.com/makerworld/model/DSM00000003533829/design/7ed67bf723681b6e.png?x-oss-process=image/format,webp",
      photo_position: "50% 0%"
    }
  };
  var PLATFORM_LABEL = { printables: "Printables", makerworld: "MakerWorld", thingiverse: "Thingiverse", other: "Source" };
  function platformOf(url) {
    if (/printables\.com/i.test(url)) return "printables";
    if (/makerworld\.com/i.test(url)) return "makerworld";
    if (/thingiverse\.com/i.test(url)) return "thingiverse";
    return "other";
  }
  function projectSource(project, rows) {
    var out = Object.assign({}, PROJECT_SOURCES[project] || {});
    out.social = Object.assign({}, out.social || {});
    rows.forEach(function (row) {
      var raw = row.raw || {};
      var src = raw.source || {}, soc = raw.social || {};
      if (row.source_url && !out.url) { out.url = row.source_url; out.platform = row.source_platform || platformOf(row.source_url); }
      if (src.url && !out.url) { out.url = src.url; out.platform = src.platform || platformOf(src.url); }
      if ((row.finished_photo_url || src.finished_photo_url) && !out.finished_photo_url)
        out.finished_photo_url = row.finished_photo_url || src.finished_photo_url;
      if ((row.instagram_url || soc.instagram_reel_url) && !out.social.instagram)
        out.social.instagram = row.instagram_url || soc.instagram_reel_url;
      if ((row.tiktok_url || soc.tiktok_url) && !out.social.tiktok)
        out.social.tiktok = row.tiktok_url || soc.tiktok_url;
      String(row.notes || "").replace(/https:\/\/[^\s)]+/g, function (u) {
        if (/instagram\.com\/(reel|p)\//i.test(u) && !out.social.instagram) out.social.instagram = u;
        else if (/tiktok\.com\//i.test(u) && !out.social.tiktok) out.social.tiktok = u;
        else if (/(printables|makerworld|thingiverse)\.com/i.test(u) && !out.url) { out.url = u; out.platform = platformOf(u); }
        return u;
      });
    });
    out.url = safeUrl(out.url);
    out.finished_photo_url = safeUrl(out.finished_photo_url);
    out.social.instagram = safeUrl(out.social.instagram);
    out.social.tiktok = safeUrl(out.social.tiktok);
    if (out.url && !out.platform) out.platform = platformOf(out.url);
    return out;
  }
  var LOGO = {
    makerworld: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5h4l5 8 5-8h4v14h-4V11l-5 7-5-7v8H3z"/></svg>',
    printables: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2 21 7v10l-9 5-9-5V7zm0 3.2L6 8.5l6 3.3 6-3.3zM5 10.4v5.2l6 3.3v-5.2zm14 0-6 3.3v5.2l6-3.3z"/></svg>',
    thingiverse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 4h16v4h-6v12h-4V8H4z"/></svg>',
    other: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M14 4h6v6h-2V7.4l-7.3 7.3-1.4-1.4L16.6 6H14zM6 5h6v2H8v10h10v-4h2v6H6z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.2" cy="6.8" r="1.4" fill="currentColor"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 3c.4 2.2 1.8 3.6 4.4 3.8v3c-1.7 0-3.2-.5-4.4-1.4v6.3c0 3.4-2.3 5.8-5.6 5.8A5.5 5.5 0 0 1 5.5 15c0-3.2 2.6-5.7 6-5.5v3.1c-1.5-.3-2.9.7-2.9 2.4 0 1.4 1 2.4 2.4 2.4 1.5 0 2.5-1.1 2.5-2.9V3z"/></svg>'
  };
  function sourceHero(project, rows) {
    var s = projectSource(project, rows);
    if (!s.url && !s.finished_photo_url && !s.social.instagram && !s.social.tiktok) return "";
    var label = PLATFORM_LABEL[s.platform] || "Source";
    var links = "";
    if (s.url) links += '<a class="source-badge" href="' + esc(s.url) + '" target="_blank" rel="noopener" aria-label="Open on ' + esc(label) + '">' + (LOGO[s.platform] || LOGO.other) + "<span>" + esc(label) + "</span></a>";
    if (s.social.instagram) links += '<a class="social-logo" href="' + esc(s.social.instagram) + '" target="_blank" rel="noopener" aria-label="Watch Instagram reel">' + LOGO.instagram + "</a>";
    if (s.social.tiktok) links += '<a class="social-logo" href="' + esc(s.social.tiktok) + '" target="_blank" rel="noopener" aria-label="Watch TikTok">' + LOGO.tiktok + "</a>";
    var thumb = s.finished_photo_url
      ? '<button type="button" class="rthumb" data-open-photo="' + esc(s.finished_photo_url) + '" data-photo-title="' + esc(project.replace(/-/g, " ")) + '" aria-label="Open finished photo"><img src="' + esc(s.finished_photo_url) + '" alt="Finished ' + esc(project.replace(/-/g, " ")) + '" loading="lazy"' + (s.photo_position ? ' style="object-position:' + esc(s.photo_position) + '"' : "") + "></button>"
      : '<span class="rthumb rthumb-empty" aria-hidden="true">no<br>photo</span>';
    return '<div class="project-source">' + thumb + '<div class="source-copy"><b>' + esc(label === "Source" ? "Source" : "Original model on " + label) + '</b><div class="source-links">' + links + "</div></div></div>";
  }
  function copyLine(row) {
    return "Print " + (row.title || "part") + " (" + (row.file_name || "file") + ") on the " + printerWord(row.printer);
  }


  /* ---- Online shared queue (Supabase RPC; see QUEUE.md) ---- */
  function onlineBanner() {
    if (state.online === "online") return '<p class="oq-banner ok">🌐 Online — grokbot sees this · claim before starting</p>';
    if (state.online === "unknown") return '<p class="oq-banner">Checking online queue…</p>';
    return '<p class="oq-banner warn" title="Run printer-live/supabase-queue.sql once in Supabase (see QUEUE.md), then reload">⚠ NOT online — phone only, grokbot can\'t see it · run supabase-queue.sql once</p>';
  }
  function syncLocalFromOnline() {
    var q = Q.empty();
    state.onlineJobs.forEach(function (j) {
      if (j.catalog_id == null) return;
      var pr = j.status === "printing" ? (j.claimed_by || "any") : j.target_printer;
      if (q[pr]) q[pr].push({ id: j.catalog_id, note: "" });
      if (j.status === "printing") nowState[j.catalog_id] = j.claimed_by;
    });
    state.queue = q; saveQueue(); saveNow();
  }
  function pollOnline() {
    if (!oq) { state.online = "offline"; paint(); return Promise.resolve(); }
    return oq.list().then(function (jobs) {
      state.online = "online"; state.onlineJobs = Array.isArray(jobs) ? jobs : [];
      syncLocalFromOnline(); paint();
    }).catch(function () {
      if (state.online !== "online") state.online = "offline";
      paint();
    });
  }
  function addJobsOnline(jobs, target, label) {
    if (!jobs.length) { toast("Nothing remaining to queue"); return; }
    if (state.online !== "online" || !oq) {
      jobs.forEach(function (j) { if (j.catalog_id != null) Q.assign(state.queue, j.catalog_id, target); });
      saveQueue(); paint();
      toast("Queued on this phone only — NOT online, grokbot can't see it");
      return;
    }
    var retarget = jobs.map(function (j) {
      var ex = state.onlineJobs.filter(function (x) { return x.job_key === j.job_key && x.status === "queued" && x.target_printer !== target; })[0];
      return ex ? oq.cancel(ex.id).catch(function () {}) : Promise.resolve();
    });
    Promise.all(retarget).then(function () { return oq.add(jobs, target); }).then(function (res) {
      var n = res && res.added ? res.added.length : 0, sk = res && res.skipped || 0;
      toast("🌐 " + label + ": " + n + " queued → " + PRINTER_META[target].name + (sk ? " (" + sk + " already queued)" : ""));
      pollOnline();
    }).catch(function () { state.online = "offline"; paint(); toast("Online queue failed — NOT queued online"); });
  }
  function projectJobs(project) {
    var plates = P ? (P.byProject(state.plates)[project] || []).filter(function (pl) { return !archivedPlates[pl.id]; }) : [];
    var dec = P ? P.decorate(plates, state.jobs) : [];
    var jobs = P ? OQ.setJobs(dec, state.rows, state.onlineJobs, function (pl, rows) { return P.linkedRow(pl, rows); }) : [];
    var linked = {};
    if (P) plates.forEach(function (pl) { var lr = P.linkedRow(pl, state.rows); if (lr) linked[lr.id] = 1; });
    state.rows.filter(function (row) {
      return (row.project || "Ungrouped") === project && !linked[row.id] &&
        row.status !== "done" && row.status !== "archived" && !localStatus[row.id];
    }).forEach(function (row) { jobs.push(OQ.catalogJob(row)); });
    var seen = {};
    return jobs.filter(function (j) { if (seen[j.job_key]) return false; seen[j.job_key] = 1; return true; });
  }
  function queueSet(project, target) {
    addJobsOnline(projectJobs(project), target, humanize(project));
  }
  /* v39 one tap: queue every remaining plate/file of the project and put
     them at the TOP of the one queue (unified meta order + local queue). */
  function moveProjectToTop(project) {
    var jobs = projectJobs(project);
    if (!jobs.length) { toast("Nothing remaining to queue"); return; }
    var keys = jobs.map(function (j) { return j.job_key; });
    var target = "any";
    jobs.forEach(function (j) {
      var ex = state.onlineJobs.filter(function (x) { return x.job_key === j.job_key && x.status === "queued"; })[0];
      if (ex && target === "any") target = ex.target_printer || "any";
      if (j.catalog_id != null) { var f = Q.find(state.queue, j.catalog_id); if (f && target === "any") target = f.printer; }
    });
    try {
      var meta = JSON.parse(localStorage.getItem("printer-live-unified-queue-v1") || "null") || {};
      if (!Array.isArray(meta.order)) meta.order = [];
      if (!meta.removed || typeof meta.removed !== "object") meta.removed = {};
      keys.forEach(function (k) { delete meta.removed[k]; });
      meta.order = keys.concat(meta.order.filter(function (k) { return keys.indexOf(k) < 0; }));
      localStorage.setItem("printer-live-unified-queue-v1", JSON.stringify(meta));
    } catch (e) {}
    /* local queue: these catalog ids first, in project order */
    var ids = jobs.map(function (j) { return j.catalog_id; }).filter(function (x) { return x != null; });
    ["p1p","u1","any"].forEach(function (pr) {
      var mine = (state.queue[pr] || []).filter(function (it) { return ids.indexOf(it.id) >= 0; })
        .sort(function (a, b) { return ids.indexOf(a.id) - ids.indexOf(b.id); });
      var rest = (state.queue[pr] || []).filter(function (it) { return ids.indexOf(it.id) < 0; });
      state.queue[pr] = mine.concat(rest);
    });
    saveQueue();
    addJobsOnline(jobs, target, humanize(project) + " → top of queue");
    try { window.dispatchEvent(new Event("printer-catalog")); } catch (e) {}
  }
  function queuePlate(plateId, target) {
    var plate = plateById(plateId); if (!plate) return;
    var dec = P.decorate([plate], state.jobs);
    addJobsOnline(OQ.setJobs(dec, state.rows, state.onlineJobs, function (pl, rows) { return P.linkedRow(pl, rows); }), target, plate.label);
  }
  function jobById(id) { return state.onlineJobs.filter(function (j) { return String(j.id) === String(id); })[0]; }

  var OVERNIGHT_KEY = "printer-live-overnight-v1", overnightTag = {};
  try { var _ov = JSON.parse(localStorage.getItem(OVERNIGHT_KEY) || "{}"); if (_ov && typeof _ov === "object" && !Array.isArray(_ov)) overnightTag = _ov; } catch (e) {}
  function saveOvernight() { try { localStorage.setItem(OVERNIGHT_KEY, JSON.stringify(overnightTag)); } catch (e) {} }
  function clock(ms) { return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  /* cands: [{key,title,minutes,grams,img,btn}] queued only */
  function overnightHtml(pr, cands, busy) {
    if (pr === "any" || !cands.length) return "";
    var pick = Q.overnightPick(cands, overnightTag[pr]);
    if (!pick) return "";
    var plan = Q.overnightPlan(pick.minutes, Date.now());
    var tagged = String(overnightTag[pr]) === String(pick.key);
    return '<div class="overnight"><div class="overnight-head"><b>🌙 Overnight ready</b><span>' +
      (tagged ? "tagged" : "longest queued") + '</span></div><div class="overnight-row">' +
      (pick.img ? '<img src="' + esc(pick.img) + '" alt="" loading="lazy">' : '<span class="live-q-noimg">🌙</span>') +
      '<div class="live-q-copy"><b>' + esc(pick.title) + '</b><small>' + fmtTime(pick.minutes) +
      (pick.grams ? " · " + Math.round(pick.grams) + "g" : "") + " · start " +
      (plan.tonight ? "tonight " : "now ") + clock(plan.startMs) + " → done " + clock(plan.endMs) +
      '</small></div>' + (busy ? "" : pick.btn || "") + "</div></div>";
  }
  function moonBtn(pr, key) {
    var on = String(overnightTag[pr]) === String(key);
    return '<button type="button" class="live-q-btn ghost moon' + (on ? " on" : "") + '" data-overnight="' + esc(key) +
      '" data-overnight-printer="' + pr + '" aria-pressed="' + on + '" title="Tag as overnight print" aria-label="Tag as overnight print">🌙</button>';
  }
  function onlineLiveHtml() {
    return ["p1p", "u1", "any"].map(function (pr) {
      var m = PRINTER_META[pr];
      var mine = state.onlineJobs.filter(function (j) {
        return pr === "any" ? (j.status === "queued" && j.target_printer === "any")
          : (j.claimed_by === pr && j.status === "printing") || (j.status === "queued" && j.target_printer === pr);
      });
      if (pr === "any" && !mine.length) return "";
      var now = mine.filter(function (j) { return j.status === "printing"; });
      var next = mine.filter(function (j) { return j.status === "queued"; });
      function jrow(j, label, btns) {
        var r = j.catalog_id != null ? rowById(j.catalog_id) : null;
        var lead = r ? platePhotos(r)[0] : null;
        var queuedRow = j.status === "queued";
        var handle = queuedRow
          ? '<button type="button" class="live-q-handle" data-oq-drag="' + esc(j.id) + '" aria-label="Hold and drag to reorder" title="Hold and drag to reorder">⠿</button>'
          : '<span class="live-q-handle locked" aria-label="Printing — locked" title="Printing — locked">🔒</span>';
        return '<article class="live-q-row' + (queuedRow ? " reorderable" : " locked") + '"' +
          (queuedRow ? ' data-oq-row="' + esc(j.id) + '" data-oq-target="' + esc(pr) + '"' : "") + '>' + handle +
          (lead ? '<img src="' + esc(lead.url) + '" alt="" loading="lazy">' : '<span class="live-q-noimg">🖨️</span>') +
          '<div class="live-q-copy"><b>' + esc(j.title || (r && shortTitle(r)) || j.file_name) + '</b><small>' + esc(humanize(j.project || "")) + " · " + label +
          (j.file_name ? " · " + esc(j.file_name) : "") + '</small></div>' + btns + "</article>";
      }
      var nowHtml = now.map(function (j) {
        return jrow(j, "Printing on " + PRINTER_META[j.claimed_by].name + (j.started_at ? " since " + new Date(j.started_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}) : ""),
          '<button type="button" class="live-q-btn done" data-oq-finish="printed" data-oq-id="' + esc(j.id) + '" data-oq-printer="' + esc(j.claimed_by) + '">✓ Printed</button>' +
          '<button type="button" class="live-q-btn ghost" data-oq-finish="failed" data-oq-id="' + esc(j.id) + '" data-oq-printer="' + esc(j.claimed_by) + '">Failed</button>');
      }).join("");
      var nextHtml = next.length ? '<h3 class="live-q-h">Up next</h3>' + next.map(function (j, i) {
        var claimBtns = pr === "any"
          ? ["p1p","u1"].map(function (x) { return '<button type="button" class="live-q-btn" data-oq-claim="' + esc(j.id) + '" data-oq-printer="' + x + '">▶ ' + PRINTER_META[x].name.replace("Snapmaker ","") + "</button>"; }).join("")
          : (!now.length && i === 0 ? '<button type="button" class="live-q-btn" data-oq-claim="' + esc(j.id) + '" data-oq-printer="' + pr + '">▶ Start next</button>' : "");
        return jrow(j, "#" + (i + 1) + " in queue", claimBtns + moonBtn(pr, j.id) +
          '<button type="button" class="live-q-btn ghost" data-oq-up="' + esc(j.id) + '" aria-label="Move up">↑</button>' +
          '<button type="button" class="live-q-btn ghost" data-oq-down="' + esc(j.id) + '" aria-label="Move down">↓</button>' +
          '<button type="button" class="live-q-btn ghost" data-oq-cancel="' + esc(j.id) + '" aria-label="Remove from queue">✕</button>');
      }).join("") : "";
      if (!now.length && !next.length) return ""; /* v30: current card above already shows this printer; no idle duplicate */
      var cands = next.map(function (j) {
        var r = j.catalog_id != null ? rowById(j.catalog_id) : null;
        var lead = r ? platePhotos(r)[0] : null;
        return { key: j.id, title: j.title || (r && shortTitle(r)) || j.file_name, minutes: r ? r.est_minutes : 0,
          grams: r ? r.filament_g : 0, img: lead ? lead.url : "",
          btn: '<button type="button" class="live-q-btn" data-oq-claim="' + esc(j.id) + '" data-oq-printer="' + pr + '">▶ Start</button>' };
      });
      return '<section class="live-q-card" data-live-printer="' + pr + '"><header><b>' + esc(m.name) + '</b><span>' +
        next.length + ' queued</span></header>' + nowHtml +
        overnightHtml(pr, cands, !!now.length) + nextHtml + "</section>";
    }).join("");
  }

  function copyQueueForGrokbot() {
    var details = {};
    state.rows.forEach(function (r) {
      details[String(r.id)] = { minutes: r.est_minutes != null ? Number(r.est_minutes) : null,
        grams: r.filament_g != null ? Number(r.filament_g) : null };
    });
    var jobs;
    if (state.online === "online") {
      jobs = state.onlineJobs.slice();
    } else {
      jobs = [];
      var seq = 0;
      ["p1p", "u1", "any"].forEach(function (pr) {
        state.queue[pr].forEach(function (item) {
          var r = rowById(item.id); if (!r) return;
          var printing = nowState[item.id] === pr;
          jobs.push({ id: null, seq: ++seq, target_printer: pr,
            status: printing ? "printing" : "queued",
            claimed_by: printing ? pr : null, title: shortTitle(r),
            project: r.project || "", file_name: r.file_name || "",
            plate_id: null, catalog_id: r.id, started_at: null });
        });
      });
    }
    var out = OQ.buildQueueExport(jobs, { online: state.online === "online",
      exportedAt: new Date().toISOString(), details: details });
    window.__copiedQueue = out.text;
    function download() {
      var blob = new Blob([out.text], { type: "text/plain" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "printer-queue-for-grokbot.txt";
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      toast("Queue downloaded for grokbot");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(out.text).then(function () {
        toast("Queue copied for grokbot (" + out.payload.jobs.length + " jobs)");
      }).catch(function () {
        if (navigator.share) navigator.share({ title: "Printer queue for grokbot", text: out.text }).catch(download);
        else download();
      });
    } else if (navigator.share) {
      navigator.share({ title: "Printer queue for grokbot", text: out.text }).catch(download);
    } else download();
  }
  function paintLiveQueue() {
    var el = document.getElementById("live-queue");
    if (!el) return;
    var banner = '<div class="oq-toprow">' + onlineBanner() +
      '<button type="button" class="live-q-btn oq-copy" data-copy-queue>📋 Copy for grokbot</button></div>';
    if (state.online === "online") { el.innerHTML = banner + onlineLiveHtml(); return; }
    var printers = ["p1p", "u1"].concat(state.queue.any.length ? ["any"] : []);
    el.innerHTML = banner + printers.map(function (pr) {
      var m = PRINTER_META[pr];
      var queued = state.queue[pr].map(function (item) { return rowById(item.id); }).filter(Boolean)
        .filter(function (r) { return !localStatus[r.id]; });
      var now = queued.filter(function (r) { return isPrinting(r, pr); });
      if (!now.length) now = state.rows.filter(function (r) { return r.status === "printing" && r.printer === pr && !localStatus[r.id]; });
      var nowIds = {}; now.forEach(function (r) { nowIds[r.id] = 1; });
      var next = queued.filter(function (r) { return !nowIds[r.id]; });
      function row(r, label, btn, queuedRow) {
        var photos = platePhotos(r), lead = photos[0];
        var handle = queuedRow
          ? '<button type="button" class="live-q-handle" data-q-drag="' + esc(r.id) + '" aria-label="Hold and drag to reorder" title="Hold and drag to reorder">⠿</button>'
          : '<span class="live-q-handle locked" aria-label="Printing — locked" title="Printing — locked">🔒</span>';
        return '<article class="live-q-row' + (queuedRow ? " reorderable" : " locked") + '"' +
          (queuedRow ? ' data-q-row="' + esc(r.id) + '" data-q-target="' + esc(pr) + '"' : "") + '>' + handle +
          (lead ? '<img src="' + esc(lead.url) + '" alt="" loading="lazy">' : '<span class="live-q-noimg">🖨️</span>') +
          '<div class="live-q-copy"><b>' + esc(shortTitle(r)) + '</b><small>' + label +
          (fmtTime(r.est_minutes) ? " · " + fmtTime(r.est_minutes) : "") + (r.filament_g ? " · " + Math.round(r.filament_g) + "g" : "") +
          '</small></div>' + btn + "</article>";
      }
      var nowHtml = now.length ? now.map(function (r) {
        return row(r, "Printing now", '<button type="button" class="live-q-btn done" data-live-printed="' + esc(r.id) + '">✓ Mark printed</button>');
      }).join("") : ""; /* v30: no idle duplicate under the current-print card */
      var nextHtml = next.length ? '<h3 class="live-q-h">Up next</h3>' + next.map(function (r, i) {
        return row(r, "#" + (i + 1) + " in queue",
          (i === 0 && !now.length ? '<button type="button" class="live-q-btn" data-live-start="' + esc(r.id) + '" data-live-printer="' + pr + '">▶ Start</button>' : "") + moonBtn(pr, r.id) +
          '<button type="button" class="live-q-btn ghost" data-q-up="' + esc(r.id) + '" aria-label="Move up">↑</button>' +
          '<button type="button" class="live-q-btn ghost" data-q-down="' + esc(r.id) + '" aria-label="Move down">↓</button>' +
          '<button type="button" class="live-q-btn ghost" data-q-remove="' + esc(r.id) + '" aria-label="Remove from queue">✕</button>', true);
      }).join("") : "";
      var cands = next.map(function (r) {
        var lead = platePhotos(r)[0];
        return { key: r.id, title: shortTitle(r), minutes: r.est_minutes, grams: r.filament_g,
          img: lead ? lead.url : "",
          btn: '<button type="button" class="live-q-btn" data-live-start="' + esc(r.id) + '" data-live-printer="' + pr + '">▶ Start</button>' };
      });
      if (!now.length && !next.length) return ""; /* v30 dedupe idle */
      return '<section class="live-q-card" data-live-printer="' + pr + '"><header><b>' + esc(m.name) + '</b><span>' +
        next.length + ' queued</span></header>' + nowHtml +
        overnightHtml(pr, cands, !!now.length) + nextHtml + "</section>";
    }).join("");
  }

  function platePanelHtml(project, plist) {
    var dec = P.decorate(plist, state.jobs), pr = P.progress(dec);
    var rows = dec.filter(function (p) { return state.showDone || !archivedPlates[p.id]; }).map(function (p) {
      var row = P.linkedRow(p, state.rows);
      var thumb = safeUrl(p.thumb_url) || (row && safeUrl(row.preview_iso_url));
      var img = thumb
        ? '<button type="button" class="rthumb" data-plate-open="' + esc(p.id) + '" aria-label="Open images for ' + esc(p.label) + '"><img src="' + esc(thumb) + '" alt="" loading="lazy"></button>'
        : '<span class="rthumb rthumb-empty" aria-hidden="true">no<br>image</span>';
      var chips = '<span class="badge pstat" data-pstat="' + esc(p.eff) + '">' + esc(p.eff) + (p.auto ? " · live" : "") + "</span>" +
        (row ? '<span class="stats">' + esc(fmtTime(row.est_minutes)) + (row.filament_g ? " · " + Math.round(row.filament_g) + "g" : "") + "</span>" : '<span class="badge unsliced">not sliced</span>') +
        (archivedPlates[p.id] ? '<span class="badge">archived</span>' : "");
      var queued = row ? Q.find(state.queue, row.id) : null;
      var qbtns = '<span class="queue-assign plate-queue" role="group" aria-label="Queue plate for">' +
        ["p1p", "u1", "any"].map(function (pr2) {
          var on = queued && queued.printer === pr2;
          return '<button type="button" class="copy-btn' + (on ? " on" : "") + '" data-q-plate="' + esc(p.id) + '" data-q-assign="' + pr2 + '" aria-pressed="' + !!on + '" aria-label="Queue ' + esc(p.label) + ' for ' + esc(PRINTER_META[pr2].name) + '">' + esc(PRINTER_META[pr2].name.replace("Snapmaker ", "")) + "</button>";
        }).join("") + "</span>";
      var done = p.eff === "printed";
      var toggle = '<button type="button" class="plate-toggle" data-plate-toggle="' + esc(p.id) + '" data-plate-next="' + P.nextStatus(p.eff) + '" aria-pressed="' + done + '">' + (done ? "✓ Printed" : "Mark printed") + "</button>";
      return '<article class="plate-row" data-plate-id="' + esc(p.id) + '" data-pstat="' + esc(p.eff) + '" data-hold-plate="' + esc(p.id) + '">' + img +
        '<div class="plate-copy"><h3 data-plate-open="' + esc(p.id) + '">' + esc(p.label) + '</h3><p class="meta line-b">' + chips + "</p>" + qbtns + "</div>" + toggle + "</article>";
    }).join("");
    return '<div class="plates" data-plates="' + esc(project) + '" aria-label="Plates for ' + esc(project) + '">' +
      '<div class="plates-head"><b>Plates</b><span class="plates-count">' + esc(pr.text) + (pr.printing ? " · " + pr.printing + " printing" : "") +
      '</span><span class="plates-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + pr.total + '" aria-valuenow="' + pr.done + '"><i style="width:' + pr.pct + '%"></i></span></div>' +
      rows + "</div>";
  }
  function projectActionsHtml(project, rows) {
    var g = projectGroup(project, rows);
    var chips = (FG ? FG.GROUPS : []).map(function (d) {
      return '<button type="button" class="copy-btn' + (g.id === d.id ? " on" : "") + '" data-file-group="' + d.id +
        '" data-file-group-project="' + esc(project) + '" aria-pressed="' + (g.id === d.id) + '">' +
        esc(d.label.replace(" prints", "").replace(" projects", "")) + "</button>";
    }).join("");
    return '<div class="project-actions">' +
      '<button type="button" class="copy-btn top-queue-btn" data-q-top="' + esc(project) + '">⬆ Move to top of queue</button>' +
      '<span class="queue-assign" role="group" aria-label="File group">' + chips + "</span>" +
      (g.minutes ? '<span class="stats">' + esc(fmtTime(g.minutes)) + " ready</span>" : "") + "</div>";
  }
  function paint() {
    try { paintLiveQueue(); } catch (e) {}
    try { paintInner(); } catch (e) {
      if (window.__printerBootErrors) window.__printerBootErrors.push(String(e && e.message || e));
      var list = document.getElementById("ready-list");
      if (list && !list.innerHTML) list.innerHTML = '<p class="empty">Ready list failed to draw — tap Reload.</p>';
    }
    if (window.__printerBooted) window.__printerBooted();
    var queuePanel = document.getElementById("panel-queue");
    if (queuePanel && !queuePanel.hidden && window.PrinterQueueTab) {
      try { window.PrinterQueueTab.paint(); } catch (e2) { /* queue section stays on its own message */ }
    }
  }
  /* v43 project log binder. Latest edits = chronological log by
     model/plate across projects; By project = binder divider tabs, one
     page per project (Gridfinity gets its own page): started, total
     prints / print time / grams, latest generated PNG even if out of
     date with a comment on changes since it, then the project log and
     the old queue/plate actions so nothing from Files is lost. */
  function logDate(at) {
    if (!at) return "date not recorded";
    return new Date(at).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  }
  function logDateTime(at) {
    if (!at) return "";
    return new Date(at).toLocaleDateString([], { month: "short", day: "numeric" }) + " " +
      new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  function logGrams(g) { return (Math.round(g * 10) / 10) + "g"; }
  function logEntryHtml(e, showProject) {
    var thumb = e.thumb
      ? '<img class="log-thumb" src="' + esc(e.thumb) + '" alt="" loading="lazy">'
      : '<span class="log-thumb log-thumb-empty" aria-hidden="true">no<br>png</span>';
    var stats = [fmtTime(e.minutes), e.grams ? logGrams(e.grams) : ""].filter(Boolean).join(" · ");
    return '<button type="button" class="log-entry" data-log-open-project="' + esc(e.project) + '"' +
      ' aria-label="Open ' + esc(humanize(e.project)) + ' page: ' + esc(e.title) + '">' + thumb +
      '<span class="log-entry-copy"><b>' + (showProject ? esc(humanize(e.project)) + " · " : "") + esc(e.title) + "</b>" +
      '<small><span class="badge log-kind" data-kind="' + esc(e.kind) + '">' + esc(e.detail) + "</span> " +
      esc(logDateTime(e.at)) + (stats ? " · " + esc(stats) : "") + "</small></span></button>";
  }
  function looseCardsHtml(project, rows, platesBy) {
    var plist0 = platesBy[project] || [];
    var linkedIds = {};
    if (plist0.length && P) plist0.forEach(function (pl) { var lr = P.linkedRow(pl, rows); if (lr) linkedIds[lr.id] = 1; });
    var loose = newestFirst(rows.filter(function (r) {
      if (linkedIds[r.id]) return false;
      if (!state.showDone && (localStatus[r.id] || r.status === "done" || r.status === "archived")) return false;
      return true;
    }));
    return loose.map(function (row) {
      var grams = row.filament_g == null || row.filament_g === "" ? "" : " · " + row.filament_g + " g";
      var mins = row.est_minutes == null ? "" : row.est_minutes + " min";
      var sample = isSample(row) ? '<span class="sample" title="sample / test data">test</span>' : "";
      var queued = Q.find(state.queue, row.id);
      return (
        '<article class="ready-card" draggable="true" data-hold-id="' + esc(row.id) + '" data-drag-id="' + esc(row.id) + '" data-id="' + esc(row.id) + '" data-status="' + esc(row.status || "") + '" data-printer="' + esc(row.printer || "") + '">' +
        thumbHtml(row) +
        '<div class="ready-copy"><h3 data-open="' + esc(row.id) + '">' + esc(row.title || row.file_name || "Untitled") + "</h3>" +
        '<p class="meta line-b">' + sample +
        (row.status && row.status !== "ready" ? '<span class="badge" data-status="' + esc(row.status) + '">' + esc(statusWord(row)) + "</span>" : "") +
        '<span class="badge">' + esc(printerWord(row.printer)) + "</span>" + colorBadge(row) +
        (queued ? '<span class="badge queued">' + (nowState[row.id] ? "printing on " + esc(PRINTER_META[nowState[row.id]].name.replace("Snapmaker ", "")) : "queued → " + esc(PRINTER_META[queued.printer].name.replace("Snapmaker ", ""))) + "</span>" : "") +
        '<span class="stats">' + esc(mins.replace(" min", "m")) + esc(grams.replace(" g", "g")) + "</span>" +
        '<span class="qbtns queue-assign" role="group" aria-label="Queue for">' + ["p1p","u1","any"].map(function (pr) { var on = queued && queued.printer === pr; return '<button type="button" class="copy-btn' + (on ? " on" : "") + '" data-q-assign="' + pr + '" data-q-id="' + esc(row.id) + '" aria-pressed="' + !!on + '" aria-label="Queue for ' + esc(PRINTER_META[pr].name) + '">' + esc(PRINTER_META[pr].name.replace("Snapmaker ", "")) + "</button>"; }).join("") +
        '<button type="button" class="copy-btn" data-copy="' + esc(copyLine(row)) + '">Copy</button>' +
        '<button type="button" class="copy-btn" data-ready-act="printed" data-ready-id="' + esc(row.id) + '">✓ Printed</button>' +
        '<button type="button" class="copy-btn" data-test-result="' + esc(row.id) + '" aria-label="Record test print result">🧪 Test</button>' +
        '<button type="button" class="copy-btn" data-ready-act="archived" data-ready-id="' + esc(row.id) + '">Archive</button></span></p></div></article>'
      );
    }).join("");
  }
  function projectPageHtml(pg, platesBy) {
    var t = pg.totals;
    var photo = pg.photo;
    var photoHtml = photo
      ? '<button type="button" class="log-photo" data-open-photo="' + esc(photo.url) +
        '" data-photo-title="' + esc(humanize(pg.project)) + " · " + esc(photo.label) +
        '" aria-label="Open latest generated image for ' + esc(humanize(pg.project)) + '">' +
        '<img src="' + esc(photo.url) + '" alt="Latest generated image for ' + esc(humanize(pg.project)) + '" loading="lazy"></button>'
      : '<span class="log-photo log-photo-empty" aria-hidden="true">no generated<br>PNG yet</span>';
    var stat = function (label, big, small) {
      return '<span class="log-stat"><small>' + esc(label) + "</small><b>" + esc(big) + "</b>" +
        (small ? "<small>" + esc(small) + "</small>" : "") + "</span>";
    };
    var entries = pg.entries.slice(0, 20).map(function (e) { return logEntryHtml(e, false); }).join("");
    var plist = platesBy[pg.project] || [];
    return '<section class="log-page" data-log-page="' + esc(pg.project) + '">' +
      '<div class="log-page-head"><h2>' + esc(humanize(pg.project)) + "</h2>" +
      '<span class="log-started">Started ' + esc(logDate(pg.startedAt)) +
      (pg.firstPrintedAt && pg.firstPrintedAt !== pg.startedAt
        ? " · first printed " + esc(logDate(pg.firstPrintedAt)) : "") +
      (pg.latestEditAt ? " · latest edit " + esc(logDate(pg.latestEditAt)) : "") + "</span></div>" +
      '<div class="log-stats">' +
      stat("Prints", t.printed + " / " + t.items, t.remaining + " to go" + (t.printing ? " · " + t.printing + " printing" : "")) +
      stat("Print time", fmtTime(t.printedMinutes) || "0m", "of " + (fmtTime(t.minutes) || "0m") + " total") +
      stat("Grams", logGrams(t.printedGrams), "of " + logGrams(t.grams) + " total") +
      stat("Remaining", fmtTime(t.remainingMinutes) || "0m", logGrams(t.remainingGrams) +
        (t.unknownEstimates ? " · " + t.unknownEstimates + " no estimate" : "")) +
      "</div>" +
      '<span class="plates-bar log-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + t.items +
      '" aria-valuenow="' + t.printed + '"><i style="width:' + t.pct + '%"></i></span>' +
      '<div class="log-photo-row">' + photoHtml +
      '<div class="log-photo-note"><b>' + (photo ? esc(photo.label) : "Latest generated PNG") + "</b>" +
      (photo && photo.title ? "<small>" + esc(photo.title) + "</small>" : "") +
      (photo ? "<small>" + esc(logDate(photo.at)) + "</small>" : "") +
      '<p>' + esc(pg.changes.text) + "</p></div></div>" +
      '<h3 class="log-h">Log</h3>' +
      (entries || '<p class="empty">No dated edits yet for this project.</p>') +
      (pg.entries.length > 20 ? '<p class="log-more">Showing latest 20 of ' + pg.entries.length + " log entries.</p>" : "") +
      '<h3 class="log-h">Files &amp; plates</h3>' +
      '<div class="project-headwrap" data-hold-project="' + esc(pg.project) + '">' +
      '<span class="queue-assign project-queue" role="group" aria-label="Queue all plates for">' +
      ["p1p","u1","any"].map(function (pr) { return '<button type="button" class="copy-btn" data-q-project="' + esc(pg.project) + '" data-q-assign="' + pr + '" aria-label="Queue all plates of ' + esc(humanize(pg.project)) + ' for ' + esc(PRINTER_META[pr].name) + '">' + esc(PRINTER_META[pr].name.replace("Snapmaker ", "")) + "</button>"; }).join("") +
      "</span><small class=\"log-hold\">hold name area to archive project</small></div>" +
      projectActionsHtml(pg.project, pg.rows) +
      (plist.length ? platePanelHtml(pg.project, plist) : "") +
      sourceHero(pg.project, pg.rows) +
      looseCardsHtml(pg.project, pg.rows, platesBy) +
      "</section>";
  }
  function paintInner() {
    var summary = document.getElementById("ready-summary");
    var list = document.getElementById("ready-list");
    if (!summary || !list) return;
    document.querySelectorAll("#ready-filter [data-log-view]").forEach(function (el) {
      el.setAttribute("aria-pressed", el.getAttribute("data-log-view") === state.logView ? "true" : "false");
    });
    if (!LOG) { list.innerHTML = '<p class="empty">Project log failed to load — tap Reload.</p>'; return; }
    var decorated = P ? P.decorate(state.plates, state.jobs) : state.plates;
    var projects = LOG.buildProjects(state.rows, decorated, {
      localStatus: localStatus, archivedProjects: archivedProjects, showDone: state.showDone });
    var platesBy = P ? P.byProject(decorated) : {};
    var q = String(state.logQuery || "").trim().toLowerCase();
    var shown = q ? projects.filter(function (pg) {
      return pg.project.toLowerCase().indexOf(q) >= 0 ||
        pg.entries.some(function (e) { return e.title.toLowerCase().indexOf(q) >= 0; });
    }) : projects;
    var totPrints = 0, totMinutes = 0, totGrams = 0;
    projects.forEach(function (pg) {
      totPrints += pg.totals.printed; totMinutes += pg.totals.printedMinutes; totGrams += pg.totals.printedGrams;
    });
    summary.innerHTML =
      '<span class="stat">' + projects.length + " projects</span>" +
      '<span class="stat">' + totPrints + " prints done</span>" +
      '<span class="stat">' + esc(fmtTime(totMinutes) || "0m") + " printed</span>" +
      '<span class="stat">' + esc(logGrams(totGrams)) + " printed</span>" + onlineBanner();
    if (!shown.length) {
      list.innerHTML = '<p class="empty">' + (q
        ? "No project or model matches that search."
        : "No projects yet — sliced files and plates will start a binder page here.") + "</p>";
      return;
    }
    if (state.logView === "projects") {
      var current = shown.filter(function (pg) { return pg.project === state.logProject; })[0] || shown[0];
      if (current.project !== state.logProject) { state.logProject = current.project; saveLogPrefs(); }
      var tabs = shown.map(function (pg) {
        var on = pg.project === current.project;
        return '<button type="button" class="binder-tab' + (on ? " on" : "") +
          '" data-log-project="' + esc(pg.project) + '" aria-pressed="' + on + '">' +
          esc(humanize(pg.project)) + "<small>" + pg.totals.printed + "/" + pg.totals.items + "</small></button>";
      }).join("");
      list.innerHTML = '<div class="binder-tabs" role="group" aria-label="Project binder tabs">' + tabs + "</div>" +
        projectPageHtml(current, platesBy);
      return;
    }
    var edits = LOG.latestEdits(shown, 80).filter(function (e) {
      return !q || e.project.toLowerCase().indexOf(q) >= 0 || e.title.toLowerCase().indexOf(q) >= 0;
    });
    list.innerHTML = '<section class="log-latest" aria-label="Latest edits by model and plate">' +
      '<h2 class="log-h">Latest edits · by model / plate</h2>' +
      (edits.length ? edits.map(function (e) { return logEntryHtml(e, true); }).join("")
        : '<p class="empty">No dated edits yet.</p>') + "</section>";
  }
  /* Projects with unfinished plates start open so the plate list is the first thing you see; tapping the header still toggles. */
  function isOpen(project) { return !!state.open[project]; }
  function plateById(id) { return state.plates.filter(function (p) { return String(p.id) === String(id); })[0]; }
  function loadPlates() {
    if (!sb || !P) return Promise.resolve();
    return Promise.all([
      sb.from("project_plates").select("*").order("project").order("position").order("id"),
      sb.from("printer_latest").select("printer,file,state")
    ]).then(function (res) {
      if (!res[0].error) state.plates = res[0].data || [];
      if (res[1] && !res[1].error) state.jobs = res[1].data || [];
      paint();
      /* v34: plates often arrive after the first Now paint. Repaint those
         cards now instead of waiting for the next printer status poll. */
      try { window.dispatchEvent(new Event("printer-catalog")); } catch (e) {}
    }).catch(function () { /* tracker is optional: keep the catalog usable */ });
  }
  var platesTimer = null;
  function loadPlatesSoon() { clearTimeout(platesTimer); platesTimer = setTimeout(loadPlates, 350); }
  /* Optimistic toggle; the page may only flip printed <-> remaining (the Edge Function enforces it). */
  function togglePlate(id, next) {
    var plate = plateById(id);
    if (!plate || (next !== "printed" && next !== "remaining")) return;
    var before = { status: plate.status, printed_at: plate.printed_at };
    plate.status = next; plate.printed_at = next === "printed" ? new Date().toISOString() : null;
    paint();
    fetch(PLATE_FN, { method: "POST", headers: { "Content-Type": "application/json", apikey: ANON_KEY, Authorization: "Bearer " + ANON_KEY },
      body: JSON.stringify({ toggle: { id: Number(id), status: next } }) })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (j) {
        (j.plates || []).forEach(function (u) { state.plates = state.plates.map(function (p) { return String(p.id) === String(u.id) ? u : p; }); });
        var pl = P.byProject(state.plates)[plate.project] || [];
        toast(next === "printed" ? "Printed · " + P.progress(P.decorate(pl, state.jobs)).text : "Back to remaining");
        paint();
      })
      .catch(function () {
        plate.status = before.status; plate.printed_at = before.printed_at; paint();
        toast("Could not save. Check connection.");
      });
  }
  function openPlate(id) {
    var plate = plateById(id);
    if (!plate) return;
    var row = P.linkedRow(plate, state.rows);
    var sets = [];
    if (safeUrl(plate.thumb_url)) sets.push({ id: "pl", label: "Where it goes", urls: [safeUrl(plate.thumb_url)] });
    if (row) viewerSets(row).forEach(function (st) { sets.push(st); });
    if (!sets.length) { toast("No images for this plate yet"); return; }
    openViewer(plate.label, sets);
  }
  function upsert(row) {
    if (!row || row.id == null) return;
    var found = false;
    state.rows = state.rows.map(function (item) {
      if (String(item.id) === String(row.id)) {
        found = true;
        return row;
      }
      return item;
    });
    if (!found) state.rows.push(row);
    state.rows.sort(function (a, b) { return Number(a.id) - Number(b.id); });
    if (!found) checkAddedProjects(false);
    paint();
    try { window.dispatchEvent(new Event("printer-catalog")); } catch (e) {}
  }
  function load() {
    if (!sb) {
      setConn("offline");
      paint();
      return Promise.resolve();
    }
    return sb.from("print_catalog").select("*").order("id").then(function (res) {
      if (res.error) throw res.error;
      var firstLoad = !state.rows.length;
      state.rows = res.data || [];
      checkAddedProjects(firstLoad && !localStorage.getItem(SEEN_KEY));
      loadPlates();
      if (!state.live) setConn("polling");
      paint();
      try { window.dispatchEvent(new Event("printer-catalog")); } catch (e) {}
    }).catch(function () {
      setConn("offline");
      paint();
    });
  }
  function subscribe() {
    if (!sb || state.started) return;
    state.started = true;
    sb.channel("print-catalog")
      .on("postgres_changes", { event: "*", schema: "public", table: "print_catalog" }, function (payload) {
        if (!payload || payload.eventType === "DELETE") {
          if (payload && payload.old && payload.old.id != null) {
            state.rows = state.rows.filter(function (row) { return String(row.id) !== String(payload.old.id); });
            paint();
          }
          return;
        }
        upsert(payload.new);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "project_plates" }, loadPlatesSoon)
      .on("postgres_changes", { event: "*", schema: "public", table: "printer_latest" }, loadPlatesSoon)
      .subscribe(function (status) {
        if (status === "SUBSCRIBED") {
          state.live = true;
          setConn("live");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          state.live = false;
          setConn("polling");
        }
      });
    setInterval(load, POLL_MS);
  }
  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/\.(gcode\.3mf|gcode|3mf|stl)$/g, "")
      .replace(/[_\-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function matchDrawer(label, fileName) {
    var a = norm(label);
    var b = norm(fileName);
    var rows = state.rows.filter(function (row) { return String(row.project || "").toLowerCase() === "drawer"; });
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var title = norm(row.title);
      var file = norm(row.file_name);
      if (a && title === a) return row;
      if (b && (file === b || (b.length >= 6 && file.indexOf(b) >= 0) || (file.length >= 6 && b.indexOf(file) >= 0))) return row;
      if (a && a.length >= 6 && title.indexOf(a) >= 0) return row;
    }
    return null;
  }
  function copyText(text) {
    window.__copied = text;
    var done = function () { toast("Copied"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(text); done(); });
    } else fallback(text), done();
  }
  function fallback(text) {
    var area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    area.remove();
  }
  function toast(text) {
    var el = document.getElementById("copy-toast");
    if (!el) {
      el = document.createElement("p");
      el.id = "copy-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.hidden = true; }, 1600);
  }

  function pushLocalUpdate(entry) {
    var ups = [];
    try { ups = JSON.parse(localStorage.getItem("printer-local-updates") || "[]"); } catch (x) {}
    ups.unshift(entry);
    try { localStorage.setItem("printer-local-updates", JSON.stringify(ups.slice(0, 80))); } catch (x2) {}
    try { window.dispatchEvent(new Event("printer-feed-dirty")); } catch (e) {}
  }
  function projectMeta(project) {
    var rows = state.rows.filter(function (r) { return (r.project || "Ungrouped") === project; });
    var s = projectSource(project, rows);
    var first = rows[0] || {};
    return { rows: rows, source_url: s.url || "", finished_photo_url: s.finished_photo_url || "",
      preview_iso_url: first.preview_iso_url || "", preview_top_url: first.preview_top_url || "", first: first };
  }
  function logReadyUpdate(id, act, again) {
    var row = rowById(id) || {};
    var title = row.title || "";
    var file = row.file_name || "";
    var name = title || file;
    var verb = act === "printed" ? "Printed" : "Archived";
    var meta = projectMeta(row.project || "Ungrouped");
    pushLocalUpdate({
      printer: row.printer || "both",
      kind: act === "printed" ? "ready_printed" : "ready_archived",
      catalog_id: id,
      title: title,
      file: file,
      est_minutes: row.est_minutes,
      filament_g: row.filament_g,
      preview_iso_url: row.preview_iso_url || meta.preview_iso_url,
      preview_top_url: row.preview_top_url || meta.preview_top_url,
      finished_photo_url: meta.finished_photo_url,
      source_url: meta.source_url,
      project: row.project || "",
      again: again || "",
      message: name ? (verb + " · " + name) : (verb + " — name wasn't saved"),
      created_at: new Date().toISOString()
    });
  }
  function logTestResult(id) {
    var row = rowById(id) || {};
    var answer = window.prompt("Test print result for " + (row.title || row.file_name || "this plate") + " — pass or fail, plus a note:", "pass — ");
    if (answer == null) return;
    var m = String(answer).trim().match(/^(pass|fail|passed|failed)\b[\s—:-]*(.*)$/i);
    var result = m ? (/pass/i.test(m[1]) ? "pass" : "fail") : "";
    var note = m ? m[2].trim() : String(answer).trim();
    var meta = projectMeta(row.project || "Ungrouped");
    pushLocalUpdate({
      printer: row.printer || "both", kind: "test_result", catalog_id: id,
      title: row.title || "", file: row.file_name || "", project: row.project || "",
      result: result, note: note,
      preview_iso_url: row.preview_iso_url || meta.preview_iso_url,
      finished_photo_url: meta.finished_photo_url, source_url: meta.source_url,
      message: "Test " + (result || "result") + " · " + (row.title || row.file_name || ""),
      created_at: new Date().toISOString()
    });
    toast("Test result logged 🧪");
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-test-result]");
    if (b) logTestResult(b.getAttribute("data-test-result"));
  });
  /* Whole-project "Added to Ready": seed seen projects silently on first
     load, then any project that appears later logs one 📦 entry. */
  var SEEN_KEY = "printer-ready-seen-projects-v1";
  var addedTimer = null;
  function checkAddedProjects(seedOnly) {
    var projects = {};
    state.rows.forEach(function (r) { projects[r.project || "Ungrouped"] = true; });
    var seen = null;
    try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || "null"); } catch (e) {}
    if (!seen || seedOnly) {
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(Object.keys(projects))); } catch (e2) {}
      return;
    }
    var fresh = Object.keys(projects).filter(function (pr) { return seen.indexOf(pr) === -1; });
    if (!fresh.length) return;
    clearTimeout(addedTimer);
    addedTimer = setTimeout(function () {
      var seenNow = [];
      try { seenNow = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"); } catch (e) {}
      fresh.forEach(function (project) {
        if (seenNow.indexOf(project) !== -1) return;
        var meta = projectMeta(project);
        var mins = meta.rows.reduce(function (a, r) { return a + (Number(r.est_minutes) || 0); }, 0);
        var grams = meta.rows.reduce(function (a, r) { return a + (Number(r.filament_g) || 0); }, 0);
        pushLocalUpdate({
          printer: (meta.first && meta.first.printer) || "both", kind: "ready_added",
          catalog_id: meta.first ? meta.first.id : null, title: project, project: project,
          plates: meta.rows.length, est_minutes: Math.round(mins), filament_g: Math.round(grams * 10) / 10,
          preview_iso_url: meta.preview_iso_url, preview_top_url: meta.preview_top_url,
          finished_photo_url: meta.finished_photo_url, source_url: meta.source_url,
          message: "Added to Ready · " + project, created_at: new Date().toISOString()
        });
        seenNow.push(project);
      });
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(seenNow)); } catch (e3) {}
    }, 6000);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-ready-act]");
    if (!b) return;
    if (b.getAttribute("data-ready-act") === "archived" && !b.dataset.again) {
      b.outerHTML = '<span class="qbtns"><button type="button" class="copy-btn" data-ready-act="archived" data-again="yes" data-ready-id="' + b.getAttribute("data-ready-id") + '">↻ Print again</button><button type="button" class="copy-btn" data-ready-act="archived" data-again="no" data-ready-id="' + b.getAttribute("data-ready-id") + '">✕ No</button></span>';
      return;
    }
    var id = b.getAttribute("data-ready-id");
    var act = b.getAttribute("data-ready-act");
    localStatus[id] = act + (b.dataset.again ? ":" + b.dataset.again : "");
    localStorage.setItem("ready-local-status", JSON.stringify(localStatus));
    logReadyUpdate(id, act, b.dataset.again || "");
    paint();
  });
  document.getElementById("ready-filter").addEventListener("click", function (e) {
    var done = e.target.closest("#ready-done");
    if (done) {
      state.showDone = !state.showDone;
      done.setAttribute("aria-pressed", state.showDone ? "true" : "false");
      paint();
      return;
    }
    var btn = e.target.closest("[data-log-view]");
    if (!btn) return;
    state.logView = btn.getAttribute("data-log-view") === "projects" ? "projects" : "latest";
    saveLogPrefs();
    paint();
  });
  var logSearch = document.getElementById("log-search");
  if (logSearch) logSearch.addEventListener("input", function () {
    state.logQuery = logSearch.value || "";
    paint();
  });
  document.getElementById("ready-list").addEventListener("click", function (e) {
    var tab = e.target.closest("[data-log-project]");
    if (tab) {
      state.logProject = tab.getAttribute("data-log-project");
      state.logView = "projects"; saveLogPrefs(); paint();
      var listEl = document.getElementById("ready-list");
      if (listEl) listEl.scrollTop = 0;
      return;
    }
    var openPg = e.target.closest("[data-log-open-project]");
    if (openPg && state.logView !== "projects") {
      state.logProject = openPg.getAttribute("data-log-open-project");
      state.logView = "projects"; saveLogPrefs(); paint();
      var listEl2 = document.getElementById("ready-list");
      if (listEl2) listEl2.scrollTop = 0;
      return;
    }
    var head = e.target.closest("[data-project]");
    if (head) {
      var key = head.getAttribute("data-project");
      state.open[key] = !isOpen(key);
      paint();
      return;
    }
    var pt = e.target.closest("[data-plate-toggle]");
    if (pt) { togglePlate(pt.getAttribute("data-plate-toggle"), pt.getAttribute("data-plate-next")); return; }
    var po = e.target.closest("[data-plate-open]");
    if (po) { openPlate(po.getAttribute("data-plate-open")); return; }
    var copy = e.target.closest("[data-copy]");
    if (copy) {
      copyText(copy.getAttribute("data-copy"));
      return;
    }
    var photo = e.target.closest("[data-open-photo]");
    if (photo) {
      openViewer(photo.getAttribute("data-photo-title") || "Finished print", [{ id: "f", label: "Finished photo", urls: [photo.getAttribute("data-open-photo")] }]);
      return;
    }
    var opener = e.target.closest("[data-open]");
    if (opener) {
      var row = rowById(opener.getAttribute("data-open"));
      var sets = row ? viewerSets(row) : [];
      if (sets.length) openViewer(row.title || row.file_name || "Print", sets);
    }
  });

  function queueAssign(id, printer) {
    Q.assign(state.queue, id, printer); saveQueue(); paint();
    toast("Queued → " + PRINTER_META[printer].name);
  }
  document.getElementById("ready-list").addEventListener("click", function (e) {
    var qPhoto = e.target.closest("[data-q-photo]");
    if (qPhoto) {
      var prow = rowById(qPhoto.getAttribute("data-q-photo"));
      if (prow) openViewer(shortTitle(prow), [{ id: "q", label: "Build plate", urls: platePhotos(prow).map(function (p) { return p.url; }) }]);
      return;
    }
    var noteOpen = e.target.closest("[data-q-note-open]");
    if (noteOpen) {
      var nid = noteOpen.getAttribute("data-q-note-open");
      state.qOpen[nid] = true; paint();
      var inp = document.querySelector('[data-q-note="' + nid + '"]');
      if (inp) inp.focus();
      return;
    }
    var qExp = e.target.closest("[data-q-expand]");
    if (qExp) {
      var qid = qExp.getAttribute("data-q-expand");
      state.qOpen[qid] = !state.qOpen[qid]; paint();
      return;
    }
    var topBtn = e.target.closest("[data-q-top]");
    if (topBtn) { moveProjectToTop(topBtn.getAttribute("data-q-top")); return; }
    var fgBtn = e.target.closest("[data-file-group]");
    if (fgBtn) {
      var fp = fgBtn.getAttribute("data-file-group-project");
      if (fileGroups[fp] === fgBtn.getAttribute("data-file-group")) delete fileGroups[fp];
      else fileGroups[fp] = fgBtn.getAttribute("data-file-group");
      saveFileGroups(); paint(); return;
    }
    var fgToggle = e.target.closest("[data-file-group-toggle]");
    if (fgToggle) {
      var gid = fgToggle.getAttribute("data-file-group-toggle");
      state.groupOpen[gid] = state.groupOpen[gid] === false ? true : false;
      paint(); return;
    }
    var assign = e.target.closest("[data-q-assign]");
    if (assign) {
      var printer = assign.getAttribute("data-q-assign");
      var project = assign.getAttribute("data-q-project");
      var setProject = assign.getAttribute("data-q-set") || project;
      var plateId = assign.getAttribute("data-q-plate");
      if (plateId) queuePlate(plateId, printer);
      else if (project) queueSet(project, printer);
      else {
        var row = rowById(assign.getAttribute("data-q-id"));
        if (row) addJobsOnline([OQ.catalogJob(row)], printer, shortTitle(row));
      }
      return;
    }
    var up = e.target.closest("[data-q-up]"), down = e.target.closest("[data-q-down]"),
        rem = e.target.closest("[data-q-remove]"), moveTo = e.target.closest("[data-q-move-to]"),
        copyQ = e.target.closest("[data-q-copy]");
    if (up) { Q.move(state.queue, up.getAttribute("data-q-up"), -1); saveQueue(); paint(); }
    else if (down) { Q.move(state.queue, down.getAttribute("data-q-down"), 1); saveQueue(); paint(); }
    else if (rem) { Q.remove(state.queue, rem.getAttribute("data-q-remove")); saveQueue(); paint(); }
    else if (moveTo) queueAssign(moveTo.getAttribute("data-q-id"), moveTo.getAttribute("data-q-move-to"));
    else if (copyQ) {
      var pr = copyQ.getAttribute("data-q-copy");
      var lines = state.queue[pr].map(function (item, i) {
        var row = rowById(item.id);
        if (!row) return "";
        var n = Q.colorCount(row);
        return (i + 1) + ". " + (row.title || row.file_name) + (n > 1 ? " (" + n + " colors)" : "") +
          " — " + (row.est_minutes || 0) + " min, " + (row.filament_g || 0) + " g" + (item.note ? " — " + item.note : "");
      }).filter(Boolean);
      copyText(PRINTER_META[pr].name + " queue:\n" + (lines.join("\n") || "(empty)"));
    }
  });
  document.getElementById("ready-list").addEventListener("change", function (e) {
    var note = e.target.closest("[data-q-note]");
    if (!note) return;
    Q.setNote(state.queue, note.getAttribute("data-q-note"), note.value);
    saveQueue(); toast("Note saved");
  });
  var dragPayload = null;
  document.addEventListener("dragstart", function (e) {
    var card = e.target.closest && e.target.closest("[data-drag-id],[data-drag-project]");
    if (!card) return;
    dragPayload = card.getAttribute("data-drag-project")
      ? { project: card.getAttribute("data-drag-project") }
      : { id: card.getAttribute("data-drag-id") };
    if (e.dataTransfer) { e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", JSON.stringify(dragPayload)); } catch (err) {} }
  });
  document.addEventListener("dragover", function (e) {
    var zone = e.target.closest && e.target.closest("[data-drop-printer]");
    if (!zone || !dragPayload) return;
    e.preventDefault();
    zone.classList.add("drop-hot");
  });
  document.addEventListener("dragleave", function (e) {
    var zone = e.target.closest && e.target.closest("[data-drop-printer]");
    if (zone) zone.classList.remove("drop-hot");
  });
  document.addEventListener("drop", function (e) {
    var zone = e.target.closest && e.target.closest("[data-drop-printer]");
    if (!zone || !dragPayload) return;
    e.preventDefault();
    zone.classList.remove("drop-hot");
    var printer = zone.getAttribute("data-drop-printer");
    if (dragPayload.project) {
      state.rows.filter(function (r) { return (r.project || "Ungrouped") === dragPayload.project && r.status !== "done" && r.status !== "archived"; })
        .forEach(function (r) { Q.assign(state.queue, r.id, printer); });
      saveQueue(); paint(); toast("Project queued → " + PRINTER_META[printer].name);
    } else queueAssign(dragPayload.id, printer);
    dragPayload = null;
  });


  /* Press-hold any project / plate / file row -> archive sheet (confirm + print again?) */
  var holdTimer = null, holdFired = false, archiveTarget = null;
  function closeArchiveSheet() {
    var el = document.getElementById("archive-sheet");
    if (el) el.remove();
    archiveTarget = null;
  }
  function archiveRow(id, again) {
    localStatus[id] = "archived:" + again;
    try { localStorage.setItem("ready-local-status", JSON.stringify(localStatus)); } catch (e) {}
    Q.remove(state.queue, id); saveQueue();
    logReadyUpdate(id, "archived", again);
  }
  function doArchive(again) {
    if (!archiveTarget) return;
    var t = archiveTarget, n = 0;
    if (t.kind === "project") {
      archivedProjects[t.project] = again; saveArchived();
      state.rows.filter(function (row) { return (row.project || "Ungrouped") === t.project && !localStatus[row.id]; })
        .forEach(function (row) { archiveRow(row.id, again); n++; });
      if (P) (P.byProject(state.plates)[t.project] || []).forEach(function (pl) { archivedPlates[pl.id] = again; });
      saveArchived();
      toast("Archived " + humanize(t.project) + (again === "yes" ? " · print again ↻" : ""));
    } else if (t.kind === "plate") {
      var plate = plateById(t.id);
      archivedPlates[t.id] = again; saveArchived();
      var linked = plate && P ? P.linkedRow(plate, state.rows) : null;
      if (linked && !localStatus[linked.id]) archiveRow(linked.id, again);
      toast("Archived " + (plate ? plate.label : "plate") + (again === "yes" ? " · print again ↻" : ""));
    } else {
      archiveRow(t.id, again);
      var row = rowById(t.id);
      toast("Archived " + (row ? shortTitle(row) : "file") + (again === "yes" ? " · print again ↻" : ""));
    }
    closeArchiveSheet();
    paint();
  }
  function openArchiveSheet(target, label) {
    closeArchiveSheet();
    archiveTarget = target;
    var el = document.createElement("div");
    el.id = "archive-sheet";
    el.className = "archive-sheet";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Archive " + label);
    el.innerHTML = '<div class="archive-card"><b>Archive ' + esc(label) + '?</b>' +
      '<span>Print again later?</span><div class="archive-btns">' +
      '<button type="button" data-archive-again="yes">↻ Yes, archive</button>' +
      '<button type="button" data-archive-again="no">✕ No, archive</button>' +
      '<button type="button" data-archive-cancel>Cancel</button></div></div>';
    document.body.appendChild(el);
    el.addEventListener("click", function (e) {
      if (e.target === el || e.target.closest("[data-archive-cancel]")) { closeArchiveSheet(); return; }
      var b = e.target.closest("[data-archive-again]");
      if (b) doArchive(b.getAttribute("data-archive-again"));
    });
    var first = el.querySelector("[data-archive-again]");
    if (first) first.focus();
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeArchiveSheet(); });
  document.getElementById("ready-list").addEventListener("pointerdown", function (e) {
    var proj = e.target.closest("[data-hold-project]");
    var plate = e.target.closest("[data-hold-plate]");
    var card = e.target.closest("[data-hold-id]");
    if (!proj && !plate && !card) return;
    clearTimeout(holdTimer); holdFired = false;
    holdTimer = setTimeout(function () {
      holdFired = true;
      if (proj) openArchiveSheet({ kind: "project", project: proj.getAttribute("data-hold-project") }, humanize(proj.getAttribute("data-hold-project")));
      else if (plate) { var pl = plateById(plate.getAttribute("data-hold-plate")); openArchiveSheet({ kind: "plate", id: plate.getAttribute("data-hold-plate") }, pl ? pl.label : "plate"); }
      else { var row = rowById(card.getAttribute("data-hold-id")); openArchiveSheet({ kind: "row", id: card.getAttribute("data-hold-id") }, row ? shortTitle(row) : "file"); }
    }, 500);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
    document.getElementById("ready-list").addEventListener(ev, function () { clearTimeout(holdTimer); });
  });
  document.getElementById("ready-list").addEventListener("contextmenu", function (e) {
    if (e.target.closest("[data-hold-project],[data-hold-plate],[data-hold-id]")) e.preventDefault();
  });
  document.getElementById("ready-list").addEventListener("click", function (e) {
    if (holdFired) { holdFired = false; e.preventDefault(); e.stopPropagation(); }
  }, true);

  function openItem(id) {
    var row = rowById(id);
    if (!row) {
      toast("That file isn't in the ready list");
      return false;
    }
    var hidden = row.status === "done" || row.status === "archived" || !!localStatus[row.id];
    if (hidden) {
      state.showDone = true;
      var doneBtn = document.getElementById("ready-done");
      if (doneBtn) {
        doneBtn.setAttribute("aria-pressed", "true");
        doneBtn.textContent = "Hide done";
      }
    }
    state.view = "all";
    state.printer = "all";
    state.status = "all";
    state.open[row.project || "Ungrouped"] = true;
    state.logView = "projects";
    state.logProject = row.project || "Ungrouped";
    state.logQuery = "";
    var ls = document.getElementById("log-search"); if (ls) ls.value = "";
    saveLogPrefs();
    if (window.PrinterTabs) window.PrinterTabs.show("ready");
    else paint();
    var sets = viewerSets(row);
    var title = row.title || row.file_name || "Print";
    var safeId = String(id).replace(/"/g, "");
    requestAnimationFrame(function () {
      var card = document.querySelector('#ready-list .ready-card[data-id="' + safeId + '"]');
      document.querySelectorAll(".ready-card.is-jump").forEach(function (el) { el.classList.remove("is-jump"); });
      if (card) {
        card.classList.add("is-jump");
        card.scrollIntoView({ block: "center" });
      }
      if (sets.length) openViewer(title, sets);
    });
    return true;
  }

  function openProject(project) {
    state.view = "all"; state.printer = "all"; state.status = "all"; state.showDone = true;
    state.open[project] = true;
    state.logView = "projects"; state.logProject = project; state.logQuery = "";
    var ls2 = document.getElementById("log-search"); if (ls2) ls2.value = "";
    saveLogPrefs();
    if (window.PrinterTabs) window.PrinterTabs.show("ready"); else paint();
    requestAnimationFrame(function () {
      var heads = document.querySelectorAll("[data-log-page]");
      for (var i = 0; i < heads.length; i++) {
        if (heads[i].getAttribute("data-log-page") === project) { heads[i].scrollIntoView({ block: "start" }); break; }
      }
    });
    return true;
  }
  document.addEventListener("click", function (e) {
    var copyQ = e.target.closest && e.target.closest("[data-copy-queue]");
    if (copyQ) { copyQueueForGrokbot(); return; }
    var moon = e.target.closest && e.target.closest("[data-overnight]");
    if (moon) {
      var mpr = moon.getAttribute("data-overnight-printer"), mkey = moon.getAttribute("data-overnight");
      if (String(overnightTag[mpr]) === String(mkey)) delete overnightTag[mpr]; else overnightTag[mpr] = mkey;
      saveOvernight(); paint(); return;
    }
    var oqClaim = e.target.closest && e.target.closest("[data-oq-claim]");
    if (oqClaim && oq) {
      oq.claim(oqClaim.getAttribute("data-oq-claim"), oqClaim.getAttribute("data-oq-printer")).then(function (res) {
        toast(res && res.status === "claimed" ? "▶ Claimed — printing" :
          "Already claimed" + (res && res.job && res.job.claimed_by ? " by " + PRINTER_META[res.job.claimed_by].name : ""));
        pollOnline();
      }).catch(function () { toast("Claim failed — do not start"); pollOnline(); });
      return;
    }
    var oqFin = e.target.closest && e.target.closest("[data-oq-finish]");
    if (oqFin && oq) {
      oq.finish(oqFin.getAttribute("data-oq-id"), oqFin.getAttribute("data-oq-printer"), oqFin.getAttribute("data-oq-finish"))
        .then(function () { toast(oqFin.getAttribute("data-oq-finish") === "printed" ? "Printed ✓ — next file is up" : "Failed — part released"); pollOnline(); })
        .catch(function () { toast("Finish failed"); pollOnline(); });
      return;
    }
    var oqCancel = e.target.closest && e.target.closest("[data-oq-cancel]");
    if (oqCancel && oq) { oq.cancel(oqCancel.getAttribute("data-oq-cancel")).then(pollOnline); return; }
    var oqUp = e.target.closest && e.target.closest("[data-oq-up]");
    if (oqUp && oq) { oq.move(oqUp.getAttribute("data-oq-up"), -1).then(pollOnline); return; }
    var oqDown = e.target.closest && e.target.closest("[data-oq-down]");
    if (oqDown && oq) { oq.move(oqDown.getAttribute("data-oq-down"), 1).then(pollOnline); return; }
    var start = e.target.closest && e.target.closest("[data-live-start]");
    if (start) { nowState[start.getAttribute("data-live-start")] = start.getAttribute("data-live-printer"); saveNow(); paint(); toast("Started — now printing"); return; }
    var done = e.target.closest && e.target.closest("[data-live-printed]");
    if (done) {
      var id = done.getAttribute("data-live-printed");
      delete nowState[id]; saveNow();
      Q.remove(state.queue, id); saveQueue();
      localStatus[id] = "printed"; try { localStorage.setItem("ready-local-status", JSON.stringify(localStatus)); } catch (x) {}
      logReadyUpdate(id, "printed", ""); paint(); toast("Printed ✓ — next file is up");
      return;
    }
    var up = e.target.closest && e.target.closest("[data-q-up]");
    if (up && up.closest("#ready-list")) up = null;
    if (up) { Q.move(state.queue, up.getAttribute("data-q-up"), -1); saveQueue(); paint(); return; }
    var down = e.target.closest && e.target.closest("[data-q-down]");
    if (down && down.closest("#ready-list")) down = null;
    if (down) { Q.move(state.queue, down.getAttribute("data-q-down"), 1); saveQueue(); paint(); return; }
    var rem = e.target.closest && e.target.closest("[data-q-remove]");
    if (rem && rem.closest("#ready-list")) rem = null;
    if (rem) { Q.remove(state.queue, rem.getAttribute("data-q-remove")); saveQueue(); paint(); }
  });

  /* Hold-drag reorder on the ⠿ handle (queued rows only; printing locked).
     Live placeholder shows the drop slot; order commits on release —
     online via queue_reorder (seq permutation), local via Q.reorder. */
  var qDrag = null;
  function commitReorder(target, ids, online) {
    if (online && oq) {
      if (OQ && OQ.reorderJobs) OQ.reorderJobs(state.onlineJobs, target, ids);
      syncLocalFromOnline(); paint();
      oq.reorder(target, ids).then(function (res) {
        if (res && res.status === "conflict") toast("Queue changed — order refreshed");
        pollOnline();
      }).catch(function () {
        toast("Reorder not saved online — re-run supabase-queue.sql (adds queue_reorder), then reload");
        pollOnline();
      });
    } else {
      Q.reorder(state.queue, target, ids); saveQueue(); paint();
    }
  }
  document.addEventListener("pointerdown", function (e) {
    var handle = e.target.closest && e.target.closest("[data-oq-drag],[data-q-drag]");
    if (!handle || qDrag) return;
    var online = handle.hasAttribute("data-oq-drag");
    var rowEl = handle.closest(online ? "[data-oq-row]" : "[data-q-row]");
    if (!rowEl) return;
    var card = rowEl.closest(".live-q-card"); if (!card) return;
    var sel = online ? "[data-oq-row]" : "[data-q-row]";
    var target = rowEl.getAttribute(online ? "data-oq-target" : "data-q-target");
    qDrag = { online: online, target: target, row: rowEl, card: card, sel: sel,
      startY: e.clientY, active: false, placeholder: null, pointerId: e.pointerId };
    qDrag.timer = setTimeout(function () { activateQDrag(e); }, 160);
    e.preventDefault();
  });
  function activateQDrag(e) {
    if (!qDrag || qDrag.active) return;
    qDrag.active = true;
    var rowEl = qDrag.row, rect = rowEl.getBoundingClientRect();
    var ph = document.createElement("div");
    ph.className = "live-q-placeholder"; ph.style.height = rect.height + "px";
    rowEl.parentNode.insertBefore(ph, rowEl);
    qDrag.placeholder = ph;
    rowEl.classList.add("dragging");
    rowEl.style.width = rect.width + "px";
    moveQDrag(e);
  }
  function moveQDrag(e) {
    if (!qDrag || !qDrag.active) return;
    var rows = Array.prototype.slice.call(qDrag.card.querySelectorAll(qDrag.sel))
      .filter(function (r) { return r !== qDrag.row; });
    var placed = false;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i].getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2) {
        rows[i].parentNode.insertBefore(qDrag.placeholder, rows[i]); placed = true; break;
      }
    }
    if (!placed && rows.length) rows[rows.length - 1].parentNode.appendChild(qDrag.placeholder);
    qDrag.row.style.transform = "translateY(" + (e.clientY - qDrag.startY) + "px)";
  }
  document.addEventListener("pointermove", function (e) {
    if (!qDrag) return;
    if (!qDrag.active && Math.abs(e.clientY - qDrag.startY) > 8) activateQDrag(e);
    if (qDrag.active) { e.preventDefault(); moveQDrag(e); }
  }, { passive: false });
  function endQDrag(commit) {
    if (!qDrag) return;
    clearTimeout(qDrag.timer);
    var d = qDrag; qDrag = null;
    if (!d.active) return;
    var ids = [];
    Array.prototype.forEach.call(d.card.children, function () {});
    var nodes = d.card.querySelectorAll(d.sel + ", .live-q-placeholder");
    Array.prototype.forEach.call(nodes, function (n) {
      if (n === d.placeholder) ids.push(d.row.getAttribute(d.online ? "data-oq-row" : "data-q-row"));
      else if (n !== d.row) ids.push(n.getAttribute(d.online ? "data-oq-row" : "data-q-row"));
    });
    if (d.placeholder && d.placeholder.parentNode) d.placeholder.parentNode.removeChild(d.placeholder);
    d.row.classList.remove("dragging"); d.row.style.transform = ""; d.row.style.width = "";
    if (commit) commitReorder(d.target, ids, d.online); else paint();
  }
  document.addEventListener("pointerup", function () { endQDrag(true); });
  document.addEventListener("pointercancel", function () { endQDrag(false); });
  window.PrinterReady = {
    show: function () { paint(); },
    rows: function () { return state.rows.slice(); },
    matchDrawer: matchDrawer,
    reload: load,
    openItem: openItem,
    openProject: openProject,
    plates: function () { return state.plates.slice(); },
    togglePlate: togglePlate,
    queue: function () { return state.queue; },
    onlineJobs: function () { return state.onlineJobs.slice(); },
    online: function () { return state.online === "online"; },
    queueRefresh: pollOnline,
    queueAssignLocal: function (id, printer) { Q.assign(state.queue, id, printer); saveQueue(); paint(); },
    queueRemoveLocal: function (id) { Q.remove(state.queue, id); saveQueue(); paint(); },
    queueMarkPrinted: function (id) { Q.remove(state.queue, id); saveQueue(); localStatus[id] = "printed"; try { localStorage.setItem("ready-local-status", JSON.stringify(localStatus)); } catch (x) {} paint(); },
    latest: function () { return state.jobs.slice(); }
  };
  setConn("polling");
  subscribe();
  load();
  pollOnline();
  setInterval(pollOnline, 15000);
})();
