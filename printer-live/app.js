/* Live HUD for the Bambu P1P and Snapmaker U1. Camera Refresh queues a snapshot. */
(function () {
  "use strict";

  var SB_URL = "https://ezdurvqypjrnwvnrcjor.supabase.co";
  // Public anon key. Row security allows read of the printer tables and insert of queued jog/snapshot commands.
  var ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZHVydnF5cGpybnd2bnJjam9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTI2MjksImV4cCI6MjExMjE2ODYyOX0.HEJklwnl0R1Ch4Durl98HvCDJF_TTVF14NHlcf0LoBY";
  var POLL_MS = 60000;
  var PHOTO_POLL_MS = 400;
  var PHOTO_TIMEOUT_MS = 20000;
  var PRINTERS = ["p1p", "u1"];
  var F = window.PrinterFormat;

  var state = {
    latest: [],
    updates: [],
    filter: "all",
    conn: "polling",
    channelLive: false,
    adh: [],
    adhOpen: "",
    cardsSig: "",
    feedSig: "",
    livePhoto: {
      p1p: { busy: false, error: "", bust: 0, token: 0 },
      u1: { busy: false, error: "", bust: 0, token: 0 }
    },
    liveOverride: {}
  };

  var sb = null;
  try {
    if (window.supabase && window.supabase.createClient) {
      sb = window.supabase.createClient(SB_URL, ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
    }
  } catch (e) {
    sb = null;
  }

  var alertEl = document.getElementById("alert");
  var cardsEl = document.getElementById("cards");
  var timelineEl = document.getElementById("timeline");
  var lightbox = document.getElementById("lightbox");
  var lightboxImg = document.getElementById("lightbox-img");
  var adhesionEl = document.getElementById("adhesion");
  var adhesionBody = document.getElementById("adhesion-body");
  var adhesionTitle = document.getElementById("adhesion-title");

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeUrl(url) {
    var s = String(url || "").trim();
    if (/^https:\/\//i.test(s)) return s;
    return "";
  }

  function cacheBustUrl(url, stamp) {
    var s = safeUrl(url);
    if (!s) return "";
    var t = stamp == null ? Date.now() : stamp;
    try {
      var parsed = new window.URL(s);
      parsed.searchParams.delete("t");
      parsed.searchParams.delete("v");
      parsed.searchParams.set("t", String(t));
      return parsed.toString();
    } catch (e) {
      return s + (s.indexOf("?") >= 0 ? "&" : "?") + "t=" + encodeURIComponent(String(t));
    }
  }

  function photoState(id) {
    if (!state.livePhoto[id]) state.livePhoto[id] = { busy: false, error: "", bust: 0, token: 0 };
    return state.livePhoto[id];
  }

  function cameraSrc(id, info) {
    if (!info || !info.url) return "";
    var st = photoState(id);
    return cacheBustUrl(info.url, st.bust || info.at || Date.now()) || info.url;
  }

  function setConn(mode) {
    state.conn = mode;
    var el = document.getElementById("conn");
    var label = document.getElementById("conn-label");
    if (!el || !label) return;
    el.setAttribute("data-mode", mode);
    label.textContent = mode === "live" ? "Live" : mode === "offline" ? "Offline" : "Polling";
  }

  function noteFetch(ok) {
    if (!ok) {
      if (!state.channelLive) setConn("offline");
      return;
    }
    if (state.channelLive) setConn("live");
    else setConn("polling");
  }

  function latestRow(id) {
    for (var i = 0; i < state.latest.length; i++) {
      if (state.latest[i] && state.latest[i].printer === id) return state.latest[i];
    }
    return null;
  }

  // The card photo belongs to the job on the printer now. If the latest row has none, only fall back to
  // an earlier update of the SAME file; never to a previous project's picture (v18).
  function latestImageInfo(id, row) {
    var over = state.liveOverride[id];
    if (over && safeUrl(over.url)) {
      var rowAt = Date.parse((row && row.image_at) || 0) || 0;
      var overAt = Date.parse(over.at || 0) || 0;
      if (!rowAt || overAt >= rowAt) return { url: over.url, at: over.at || "" };
    }
    var direct = safeUrl(row && row.image_url);
    if (direct) return { url: direct, at: (row && row.image_at) || "" };
    var file = row && row.file ? String(row.file) : "";
    var list = F.sortUpdates(state.updates);
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item) continue;
      if (item.printer !== id && item.printer !== "both") continue;
      if (file && String(item.file || "") !== file) continue;
      var url = safeUrl(item.image_url);
      if (url) return { url: url, at: item.created_at || "" };
    }
    return { url: "", at: "" };
  }

  function latestImage(id, row) {
    return latestImageInfo(id, row).url;
  }

  // Small "photo from 8:46 PM ET" tag, only while a print is running and the picture is over 20 minutes old.
  function photoAgeHtml(info, row, now) {
    if (!info.url || !info.at) return "";
    var st = String(row && row.state || "").toLowerCase();
    if (st !== "printing" && st !== "running" && st !== "paused" && st !== "pause") return "";
    var t = Date.parse(info.at);
    if (!isFinite(t) || now.getTime() - t < 20 * 60000) return "";
    return '<span class="shot-age" title="Camera picture is older than the print status">📷 ' + esc(F.finishClock(new Date(t))) + "</span>";
  }

  function ringHtml(percent) {
    var n = F.percentNumber(percent);
    var shown = n == null ? 0 : Math.max(0, Math.min(100, n));
    var label = n == null ? "—" : F.percentText(percent);
    var unit = n == null ? "" : "<small>%</small>";
    return (
      '<div class="ring-wrap">' +
      '<svg class="ring" viewBox="0 0 42 42" aria-hidden="true">' +
      '<circle class="ring-track" cx="21" cy="21" r="15.5"></circle>' +
      '<circle class="ring-value" cx="21" cy="21" r="15.5" pathLength="100" stroke-dasharray="' +
      shown.toFixed(2) + ' 100"></circle>' +
      "</svg>" +
      '<span class="ring-label">' + esc(label) + unit + "</span>" +
      "</div>"
    );
  }

  function catalogRows() {
    if (window.PrinterReady && window.PrinterReady.rows) return window.PrinterReady.rows();
    return [];
  }

  function feedThumb(view) {
    var label = view.text || "Update";
    if (view.thumbUrl) {
      if (view.catalogId != null || view.project) {
        var attrs = view.catalogId != null ? ' data-open-ready="' + esc(view.catalogId) + '"' : ' data-open-project="' + esc(view.project) + '"';
        return '<button type="button" class="thumb"' + attrs + ' aria-label="Open ' + esc(label) + '"><img src="' + esc(view.thumbUrl) + '" alt="" loading="lazy" decoding="async"></button>';
      }
      return shotHtml(view.thumbUrl, label, false);
    }
    var icon = '<span class="thumb-icon" aria-hidden="true">' + esc(view.icon || "🖨️") + "</span>";
    if (view.catalogId != null || view.project) {
      var attrs2 = view.catalogId != null ? ' data-open-ready="' + esc(view.catalogId) + '"' : ' data-open-project="' + esc(view.project) + '"';
      return '<button type="button" class="thumb thumb-iconbtn"' + attrs2 + ' aria-label="Open ' + esc(label) + '">' + icon + "</button>";
    }
    return '<div class="thumb thumb-iconbtn" aria-hidden="true">' + icon + "</div>";
  }

  function shotHtml(url, label, large) {
    if (!url) {
      return '<div class="' + (large ? "shot shot-empty" : "thumb thumb-empty") + '" aria-hidden="true"><span class="thumb-icon">🖨️</span></div>';
    }
    var cls = large ? "shot" : "thumb";
    return (
      '<button type="button" class="' + cls + '" data-full="' + esc(url) + '" data-alt="' + esc(label) + '" aria-label="' + esc(label) + '">' +
      '<img src="' + esc(url) + '" alt="" ' + (large ? "" : 'loading="lazy" ') + 'decoding="async">' +
      "</button>"
    );
  }

  function paintAlert() {
    var items = F.alerts(state.latest);
    if (!items.length) {
      alertEl.hidden = true;
      alertEl.innerHTML = "";
      return;
    }
    alertEl.hidden = false;
    alertEl.innerHTML = items.map(function (item) {
      var text = item.message ? " · " + item.message : "";
      return "<p><strong>" + esc(item.short) + "</strong> " + esc(item.label) + esc(text) + "</p>";
    }).join("");
  }

  // v20: adhesion photos (layer 2 / layer 10). Rows come from the normal feed plus a small dedicated query,
  // so busy status rows can't push them out of the 100-row window.
  function adhesionRows() {
    return state.updates.concat(state.adh);
  }

  function jogBtnHtml(id) {
    if (id !== "p1p") return "";
    return '<button type="button" class="jog-btn" data-p1p-jog aria-haspopup="dialog" aria-controls="p1p-jog" aria-label="P1P manual jog">Jog</button>';
  }

  function liveRefreshHtml(id) {
    var st = photoState(id);
    var label = st.busy ? "Refreshing…" : "Refresh";
    return '<button type="button" class="live-refresh" data-live-refresh="' + esc(id) + '"' +
      (st.busy ? " disabled" : "") +
      ' aria-label="' + esc(F.printerName(id)) + ' refresh live photo">' + label + "</button>";
  }

  function cameraNoteHtml(id) {
    var st = photoState(id);
    if (st.busy) return '<p class="now-cam-note" data-cam-note="' + esc(id) + '">Refreshing…</p>';
    if (st.error) return '<p class="now-cam-note is-err" data-cam-note="' + esc(id) + '">' + esc(st.error) + "</p>";
    return "";
  }

  function adhesionBtnHtml(id) {
    var info = F.adhesionPhotos(adhesionRows(), id, latestRow(id));
    var has = !!(info.layers[2] && info.layers[2].url) || !!(info.layers[10] && info.layers[10].url) || !!(info.early && info.early.url);
    return '<button type="button" class="adh-btn' + (has ? " has-photos" : "") + '" data-adhesion="' + esc(id) + '" aria-label="' + esc(F.printerName(id)) + ' adhesion photos (layer 2 and layer 10)">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/></svg>' +
      '<i class="adh-dot" aria-hidden="true"></i></button>';
  }

  function adhesionCell(label, item, active) {
    var body;
    var when = "";
    if (item && item.url) {
      body = '<button type="button" class="adh-img" data-adh-full="' + esc(item.url) + '" data-alt="' + esc(label) + '" aria-label="Enlarge ' + esc(label) + '"><img src="' + esc(item.url) + '" alt="' + esc(label) + '" decoding="async"></button>';
      when = F.stampET(item.at);
    } else if (item && item.missing) {
      body = '<div class="adh-none"><b>No photo</b><span>the camera had no fresh frame</span></div>';
      when = F.stampET(item.at);
    } else {
      body = '<div class="adh-none"><b>Not yet</b>' + (active ? "" : "<span>no photo saved</span>") + "</div>";
    }
    return '<figure class="adh-cell"><figcaption>' + esc(label) + "</figcaption>" + body + '<p class="adh-when">' + (when ? esc(when) : "&nbsp;") + "</p></figure>";
  }

  function paintAdhesion() {
    if (!adhesionEl || !state.adhOpen) return;
    var id = state.adhOpen;
    var info = F.adhesionPhotos(adhesionRows(), id, latestRow(id));
    var l2 = info.layers[2], l10 = info.layers[10];
    var anyLayer = !!((l2 && (l2.url || l2.missing)) || (l10 && (l10.url || l10.missing)));
    var earlyOnly = !anyLayer && !info.active && !!(info.early && info.early.url);
    adhesionTitle.textContent = F.printerName(id) + " · adhesion photos";
    var cells = "";
    if (!earlyOnly) cells += adhesionCell("Layer 2", l2, info.active) + adhesionCell("Layer 10", l10, info.active);
    if (info.early && !anyLayer) cells += adhesionCell("Early photo", info.early, info.active);
    var head = info.file
      ? '<p class="adh-file" title="' + esc(info.file) + '">' + esc(info.file) + "</p>" + (info.startedAt ? '<p class="adh-sub">' + (info.active ? "Printing since " : "Started ") + esc(F.stampET(info.startedAt)) + "</p>" : "")
      : '<p class="adh-file">No print yet</p>';
    adhesionBody.innerHTML = head + '<div class="adh-grid' + (earlyOnly ? " single" : "") + '">' + cells + "</div>";
  }

  function openAdhesion(id) {
    if (!adhesionEl) return;
    state.adhOpen = id;
    paintAdhesion();
    if (typeof adhesionEl.showModal === "function" && !adhesionEl.open) adhesionEl.showModal();
    else adhesionEl.setAttribute("open", "");
  }

  function closeAdhesion() {
    state.adhOpen = "";
    if (!adhesionEl) return;
    if (typeof adhesionEl.close === "function" && adhesionEl.open) adhesionEl.close();
    else adhesionEl.removeAttribute("open");
  }

  /* Fuzzy catalog/plate match. Live filenames look like
     TVdrawer_plate_2_front-middle_5x3_P1P_PLA_0.2mm.gcode while the catalog
     row / plate tracker may name the same plate differently, so exact
     equality missed and plate image + grams vanished. Score on plate
     number + distinctive tokens (project words, dimensions), ignoring
     printer/material/layer noise.
     v34: keep 2x4/5x5 whole (a "dim0" placeholder was split into the generic
     tokens dim + 0, so every sized plate matched every other). Keep p1p/u1
     whole and drop single letters (p1p was p,1,p and that p matched old
     plates). A plate thumb is used only when that plate is an exact file
     hit or scores strictly above the catalog row. */
  function normTokens(s) {
    var text = String(s || "").toLowerCase()
      .replace(/\.(gcode\.3mf|gcode|3mf|stl)$/g, "")
      .replace(/\u00d7/g, "x");
    /* Tool colors (T1black, T0white) and layer heights are slicer noise.
       Strip them before letter/digit splits turn T2red into t + red. */
    text = text.replace(/(^|[^a-z0-9])t\d[a-z]{3,}(?![a-z0-9])/g, "$1 ");
    text = text.replace(/(^|[^a-z0-9])0?\.\d+mm(?![a-z0-9])/g, "$1 ");
    text = text.replace(/(^|[^a-z0-9])(p1p|p1s|a1mini|x1c|h2d|u1|a1)(?![a-z0-9])/g, "$1 ");
    /* 3plier -> 3 plier, then glue 2 x 4 back into 2x4. */
    text = text.replace(/([a-z])(\d)/g, "$1 $2").replace(/(\d)([a-z])/g, "$1 $2");
    text = text.replace(/(\d+)\s+x\s+(\d+)/g, "$1x$2");
    var out = [];
    text.split(/[^a-z0-9]+/).filter(Boolean).forEach(function (t) {
      /* Lone letters are leftover printer/quantity fragments (p, u, x, t).
         Digits stay: plate 2 / 4 / 6 are a single character and plateNumber needs them. */
      if (t.length === 1 && /[a-z]/.test(t)) return;
      out.push(t);
      /* compound names: tvdrawer -> tv + drawer */
      ["tv", "drawer", "plate", "milwaukee", "gridfinity", "holder"].forEach(function (w) {
        if (t.length > w.length && t.indexOf(w) >= 0) out.push(w);
      });
    });
    return out;
  }
  var MATCH_NOISE = { p1p:1, p1s:1, u1:1, a1:1, pla:1, petg:1, abs:1, asa:1, tpu:1, mm:1, gcode:1, plate:1, front:1, back:1, middle:1, left:1, right:1, top:1, bottom:1, of:1, the:1, and:1, for:1, with:1, no:1, pcs:1, pc:1, "0":1, "2":1, "4":1, "6":1, "8":1, "20":1, "28":1,
    /* v36: family / slicer words shared by unrelated prints. "gridfinity" + "bin" + "lightning"
       alone tied an unlisted Gridfinity_4x3_120mm_Bin to plier bin A. */
    gridfinity:1, bin:1, bins:1, lightning:1, pct:1, gyroid:1, infill:1 };
  function fileKey(s) {
    return String(s || "").toLowerCase()
      .replace(/\.(gcode\.3mf|gcode|3mf|stl)$/g, "")
      .replace(/[^a-z0-9]+/g, "");
  }
  function plateNumber(tokens) {
    for (var i = 0; i < tokens.length - 1; i++) if (tokens[i] === "plate" && /^\d+$/.test(tokens[i + 1])) return tokens[i + 1];
    return "";
  }
  function matchScore(liveTokens, candTokens) {
    var livePlate = plateNumber(liveTokens), candPlate = plateNumber(candTokens);
    if (livePlate && candPlate && livePlate !== candPlate) return -1;
    var cand = {}; candTokens.forEach(function (t) { cand[t] = 1; });
    var score = 0, distinctive = 0;
    liveTokens.forEach(function (t) {
      if (MATCH_NOISE[t] || /^\d+$/.test(t) || t.length < 2) return;
      if (!cand[t]) return;
      /* tvdrawer already counted: don't also score the tv/drawer pieces. */
      for (var i = 0; i < liveTokens.length; i++) {
        var longer = liveTokens[i];
        if (longer.length > t.length && longer.indexOf(t) >= 0 && cand[longer]) return;
      }
      score += /^\d+x\d+$/.test(t) ? 3 : 2;
      distinctive++;
    });
    if (livePlate && candPlate) score += 4;
    if (!distinctive) return -1;
    return score;
  }
  function scorePair(liveFile, liveTokens, candFile, candText) {
    var score = Math.max(
      matchScore(liveTokens, normTokens(candFile)),
      matchScore(liveTokens, normTokens(candText)));
    if (candFile && fileKey(liveFile) && fileKey(liveFile) === fileKey(candFile)) {
      score = (score < 0 ? 0 : score) + 40;
    }
    return score;
  }
  function catalogMatch(row) {
    var file = String(row && row.file || "");
    if (!file) return null;
    var liveTokens = normTokens(file);
    var rows = catalogRows();
    var best = null, bestScore = 5; /* need plate# or several tokens */
    rows.forEach(function (r) {
      var score = scorePair(file, liveTokens, r.file_name, (r.project || "") + " " + (r.title || ""));
      if (score > bestScore) { bestScore = score; best = r; }
    });
    /* Plate tracker: thumb_url is the slice image; link back to the
       catalog row by its file_name for grams/title. A weak plate must not
       replace a direct or higher-scoring catalog row. */
    var plates = (window.PrinterReady && window.PrinterReady.plates) ? window.PrinterReady.plates() : [];
    var bestPlate = null, bestPlateScore = 5;
    plates.forEach(function (p) {
      var score = scorePair(file, liveTokens, p.file_name, (p.project || "") + " " + (p.label || ""));
      if (score > bestPlateScore) { bestPlateScore = score; bestPlate = p; }
    });
    var plateExact = bestPlate && fileKey(file) === fileKey(bestPlate.file_name);
    if (bestPlate && (plateExact || bestPlateScore > bestScore)) {
      var linked = null, linkedScore = 5;
      var plateTokens = normTokens((bestPlate.project || "") + " " + (bestPlate.label || "") + " " + (bestPlate.file_name || ""));
      var plateFile = bestPlate.file_name || "";
      rows.forEach(function (r) {
        var sc = scorePair(plateFile, plateTokens, r.file_name, (r.project || "") + " " + (r.title || ""));
        if (sc > linkedScore) { linkedScore = sc; linked = r; }
      });
      var merged = Object.assign({}, linked || best || {});
      if (bestPlate.thumb_url) merged.preview_iso_url = bestPlate.thumb_url;
      if (!merged.title) merged.title = bestPlate.label || file;
      return merged;
    }
    return best;
  }
  function paintCards() {
    var now = new Date();
    cardsEl.innerHTML = PRINTERS.map(function (id) {
      var row = latestRow(id) || {};
      var name = F.printerName(id);
      var file = row.file || "🖨️ Idle";
      var imageInfo = latestImageInfo(id, row);
      var image = cameraSrc(id, imageInfo);
      var when = row.updated_at || "";
      var plan = F.eta(row.remaining_min, when, now);
      var cat = catalogMatch(row);
      var adh = F.adhesionPhotos(adhesionRows(), id, row);
      var started = adh.startedAt ? F.finishClock(new Date(adh.startedAt)) : "—";
      var pct = F.percentNumber(row.percent);
      var plateUrl = safeUrl(row.preview_iso_url) || safeUrl(cat && cat.preview_iso_url) || safeUrl(cat && cat.preview_top_url);
      var grams = cat && cat.filament_g ? Math.round(Number(cat.filament_g)) + "g" : "—";
      var title = cat ? (cat.title || file) : file;
      var alertClass = F.isAlertKind(row.kind) ? " is-alert" : "";
      var finishAttr = plan.finishMs == null ? "" : String(plan.finishMs);
      return (
        '<article class="card' + alertClass + '" data-printer="' + esc(id) + '" data-state="' + esc(row.state || "") + '" data-file="' + esc(row.file || "") + '" data-percent="' + esc(row.percent == null ? "" : row.percent) + '">' +
        '<div class="card-copy">' +
        '<div class="card-top"><h2>' + esc(name) + '</h2><span class="card-badges"><span class="state" data-state="' + esc(row.state || "") + '">' + esc(F.stateText(row.state)) + "</span>" + jogBtnHtml(id) + adhesionBtnHtml(id) + "</span></div>" +
        '<p class="file" title="' + esc(file) + '">' + esc(title) + "</p>" +
        '<div class="metrics">' +
        ringHtml(row.percent) +
        '<div class="readout">' +
        '<p><span class="k">Start</span> <b>' + esc(started) + '</b></p>' +
        '<p><span class="k">Done</span> <b class="done" data-finish="' + esc(finishAttr) + '">' + esc(plan.done) + "</b></p>" +
        '<p><span class="k">Left</span> <b class="left">' + esc(plan.left) + '</b> <span class="k">·</span> <b>' + esc(grams) + '</b> <span class="k">filament</span></p>' +
        '<p><span class="k">Layer</span> <b class="layer">' + esc(F.layerText(row.layer, row.total_layers)) + "</b></p>" +
        '<p class="ago" data-time="' + esc(when) + '">' + esc(F.relTime(when, now) || "—") + "</p>" +
        "</div></div>" +
        '<div class="now-progress" role="progressbar" aria-valuenow="' + (pct == null ? 0 : Math.round(pct)) + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + esc(name) + ' progress"><i style="width:' + (pct == null ? 0 : Math.max(0, Math.min(100, pct))) + '%"></i></div></div>' +
        '<div class="now-shots">' +
        '<figure class="now-plate">' + (plateUrl ? shotHtml(plateUrl, name + " plate slice", true)
          : '<div class="shot shot-empty now-placeholder"><span>Plate</span><small>no slice image</small></div>') +
        "<figcaption>Plate</figcaption></figure>" +
        '<figure class="now-pic" data-cam-panel="' + esc(id) + '">' + (image ? shotHtml(image, name + " latest camera picture", true)
          : '<div class="shot shot-empty now-placeholder"><span>Camera</span><small>no picture yet</small></div>') +
        '<figcaption>Camera' + (image && imageInfo.at ? " · " + esc(F.finishClock(new Date(imageInfo.at))) : "") + "</figcaption>" +
        '<div class="now-cam-foot">' + liveRefreshHtml(id) + "</div>" + cameraNoteHtml(id) + "</figure>" +
        "</div>" + photoAgeHtml(imageInfo, row, now) +
        "</article>"
      );
    }).join("");
  }

  function localUpdates() {
    try {
      var parsed = JSON.parse(localStorage.getItem("printer-local-updates") || "[]");
      return Array.isArray(parsed) ? parsed.filter(function (r) { return r && typeof r === "object"; }) : [];
    } catch (e) { return []; }
  }

  function paintFeed() {
    var now = new Date();
    var views = F.feedRows(F.filterUpdates(localUpdates().concat(state.updates), state.filter), catalogRows());
    if (!views.length) {
      var note = state.conn === "offline" && !state.updates.length
        ? "Can't reach the printers."
        : "No updates for this view.";
      timelineEl.innerHTML = '<p class="empty">' + esc(note) + "</p>";
      return;
    }
    timelineEl.innerHTML = views.map(function (view) {
      var openAttrs = view.catalogId != null ? ' data-open-ready="' + esc(view.catalogId) + '"'
        : view.project ? ' data-open-project="' + esc(view.project) + '"' : "";
      var msg = openAttrs
        ? '<button type="button" class="msg msg-link"' + openAttrs + ">" + esc(view.text) + "</button>"
        : '<p class="msg">' + esc(view.text) + "</p>";
      if (view.sourceUrl) msg += '<a class="feed-source" href="' + esc(view.sourceUrl) + '" target="_blank" rel="noopener" aria-label="Open source model">↗</a>';
      if (view.entries && view.entries.length > 1) {
        msg += '<details class="feed-names"><summary>' + view.entries.length + ' items</summary>' +
          view.entries.map(function (e) {
            var label = e.name || "Name wasn't saved";
            return e.catalogId != null
              ? '<button type="button" class="feed-name" data-open-ready="' + esc(e.catalogId) + '">' + esc(label) + "</button>"
              : e.project ? '<button type="button" class="feed-name" data-open-project="' + esc(e.project) + '">' + esc(label) + "</button>"
              : '<span class="feed-name">' + esc(label) + "</span>";
          }).join("") + "</details>";
      }
      return (
        '<article class="row" data-printer="' + esc(view.printer || "") + '" data-kind="' + esc(view.kind || "") + '"' +
        (view.catalogId != null ? ' data-catalog="' + esc(view.catalogId) + '"' : "") + ">" +
        feedThumb(view) +
        '<div class="row-copy">' +
        '<div class="row-top"><span class="who">' + esc(F.printerShort(view.printer)) + "</span>" +
        '<span class="kind" data-kind="' + esc(view.kind || "") + '">' + esc(view.kindText) + "</span></div>" +
        msg +
        "</div>" +
        '<time class="when" data-time="' + esc(view.created_at || "") + '" datetime="' + esc(view.created_at || "") + '">' +
        esc(F.relTime(view.created_at, now)) + "</time>" +
        "</article>"
      );
    }).join("");
  }

  function paintTimes() {
    var now = new Date();
    document.querySelectorAll("[data-time]").forEach(function (el) {
      var iso = el.getAttribute("data-time");
      if (!iso) return;
      el.textContent = F.relTime(iso, now) || "—";
    });
    document.querySelectorAll("[data-finish]").forEach(function (el) {
      var ms = Number(el.getAttribute("data-finish"));
      if (!isFinite(ms) || !el.getAttribute("data-finish")) return;
      if (el.classList.contains("done")) {
        el.textContent = F.finishClock(new Date(ms));
        return;
      }
      var leftMin = (ms - now.getTime()) / 60000;
      if (leftMin < 0) leftMin = 0;
      el.textContent = F.timeLeft(leftMin);
    });
  }

  function previewHidden(row) {
    var urls = row && row.preview_urls;
    if (typeof urls === "string") {
      if (urls.indexOf("TEST DATA") >= 0 || /"test_data"\s*:\s*true/.test(urls)) return true;
      try { urls = JSON.parse(urls); } catch (e) { urls = null; }
    }
    if (!urls || typeof urls !== "object") return false;
    var flag = urls.test_data;
    if (flag === true || flag === "true" || flag === 1 || flag === "1") return true;
    return typeof urls.note === "string" && urls.note.indexOf("TEST DATA") >= 0;
  }

  function sliceHtml(row) {
    if (!row || previewHidden(row)) return "";
    var iso = safeUrl(row.preview_iso_url);
    var top = safeUrl(row.preview_top_url);
    if (!iso && !top) return "";
    function one(url, label) {
      if (!url) return '<div class="slice slice-empty"><span>' + esc(label) + "</span></div>";
      return '<button type="button" class="slice" data-full="' + esc(url) + '" data-alt="' + esc(label) + '" aria-label="' + esc(label) + '"><img src="' + esc(url) + '" alt=""></button>';
    }
    return '<div class="slice-previews">' + one(iso, "Iso slice") + one(top, "Top slice") + "</div>";
  }

  function cardsSignature() {
    var images = PRINTERS.map(function (id) {
      return latestImage(id, latestRow(id));
    }).join("|");
    var adhSig = PRINTERS.map(function (id) {
      var i = F.adhesionPhotos(adhesionRows(), id, latestRow(id));
      return [id, i.file, i.startedAt, i.active, i.layers[2] && i.layers[2].url, i.layers[10] && i.layers[10].url, i.early && i.early.url].join("~");
    }).join("|");
    var rows = catalogRows();
    var plates = (window.PrinterReady && window.PrinterReady.plates) ? window.PrinterReady.plates() : [];
    var matchSig = rows.map(function (r) {
      return [r.id, r.title, r.file_name, r.filament_g, r.preview_iso_url].join("~");
    }).join("|") + "#" + plates.map(function (p) {
      return [p.id, p.label, p.file_name, p.thumb_url].join("~");
    }).join("|");
    var photoSig = PRINTERS.map(function (id) {
      var st = photoState(id);
      var over = state.liveOverride[id] || {};
      return [id, st.busy ? 1 : 0, st.error, st.bust, over.url || "", over.at || ""].join("~");
    }).join("|");
    return images + "|" + adhSig + "|" + matchSig + "|" + photoSig + "|" + JSON.stringify(state.latest.map(function (row) {
      return [row.printer, row.update_id, row.updated_at, row.kind, row.state, row.file, row.percent, row.layer, row.total_layers, row.remaining_min, row.message, row.image_url, row.image_at, row.preview_iso_url, row.preview_top_url, previewHidden(row)];
    }));
  }

  function feedSignature() {
    var local = localUpdates().map(function (row) {
      return [row.created_at, row.catalog_id, row.kind, row.message, row.file, row.title].join(":");
    }).join("|");
    var cat = catalogRows().map(function (row) {
      return [row.id, row.title, row.file_name, row.preview_iso_url].join(":");
    }).join("|");
    return state.filter + "|L" + local + "|C" + cat + "|" + state.updates.map(function (row) {
      return [row.id, row.created_at, row.printer, row.kind, row.message, row.image_url, row.file].join(":");
    }).join("|");
  }

  /* v37: All / P1P / U1 also shows only that printer's Now card and queue card. */
  function applyPrinterFilter() {
    var panel = document.getElementById("panel-live");
    if (panel) panel.setAttribute("data-printer-filter", state.filter || "all");
  }
  applyPrinterFilter();

  function render() {
    try { renderInner(); } catch (e) {
      if (window.__printerBootErrors) window.__printerBootErrors.push(String(e && e.message || e));
      if (timelineEl && !timelineEl.innerHTML) timelineEl.innerHTML = '<p class="empty">Updates failed to draw — tap Reload.</p>';
    }
    if (window.__printerBooted) window.__printerBooted();
  }
  function renderInner() {
    var cardsSig = cardsSignature();
    var feedSig = feedSignature();
    paintAlert();
    if (cardsSig !== state.cardsSig) {
      state.cardsSig = cardsSig;
      paintCards();
    }
    if (feedSig !== state.feedSig) {
      state.feedSig = feedSig;
      paintFeed();
    }
    paintAdhesion();
    paintTimes();
  }

  function ingestLatest(row) {
    if (!row || !row.printer) return;
    var over = state.liveOverride[row.printer];
    if (over) {
      var rowAt = Date.parse(row.image_at || 0) || 0;
      var overAt = Date.parse(over.at || 0) || 0;
      if (rowAt && overAt && rowAt > overAt && safeUrl(row.image_url)) delete state.liveOverride[row.printer];
    }
    var next = state.latest.filter(function (item) { return item.printer !== row.printer; });
    next.push(row);
    state.latest = next;
    try { window.dispatchEvent(new CustomEvent("printer-latest", { detail: row })); } catch (e) { /* jog panel optional */ }
    render();
  }

  function applyLivePhoto(printer, url, at) {
    var id = printer === "u1" ? "u1" : "p1p";
    var clean = safeUrl(url);
    if (!clean) return;
    try {
      var parsed = new window.URL(clean);
      parsed.searchParams.delete("t");
      parsed.searchParams.delete("v");
      clean = parsed.toString();
    } catch (e) { /* keep original https url */ }
    var when = at || new Date().toISOString();
    state.liveOverride[id] = { url: clean, at: when };
    photoState(id).bust = Date.now();
    photoState(id).error = "";
    var row = latestRow(id) || { printer: id };
    ingestLatest(Object.assign({}, row, { printer: id, image_url: clean, image_at: when }));
  }

  function finishPhotoRefresh(id, token, err) {
    var st = photoState(id);
    if (token !== st.token) return;
    st.busy = false;
    st.error = err ? String(err) : "";
    state.cardsSig = "";
    render();
  }

  function pollPhotoRefresh(id, commandId, token) {
    var started = Date.now();
    function tick() {
      var st = photoState(id);
      if (token !== st.token) return;
      if (!sb) {
        finishPhotoRefresh(id, token, "Can't reach the camera queue");
        return;
      }
      sb.from("p1p_jog_commands").select("id,printer,action,status,message,snapshot_url,updated_at")
        .eq("id", commandId).maybeSingle()
        .then(function (res) {
          if (token !== photoState(id).token) return;
          var row = res && res.data && typeof res.data === "object" ? res.data : null;
          var status = row ? String(row.status || "").toLowerCase() : "";
          if (row && (status === "done" || status === "failed" || status === "rejected")) {
            if (status === "done" && !row.snapshot_url && Date.now() - started < PHOTO_TIMEOUT_MS) {
              window.setTimeout(tick, PHOTO_POLL_MS);
              return;
            }
            if (status === "done" && row.snapshot_url) {
              applyLivePhoto(id, row.snapshot_url, new Date().toISOString());
              finishPhotoRefresh(id, token, "");
              return;
            }
            finishPhotoRefresh(id, token, (row && row.message) || (status === "done" ? "No new photo yet" : "Photo refresh " + status));
            return;
          }
          if (Date.now() - started >= PHOTO_TIMEOUT_MS) {
            finishPhotoRefresh(id, token, "Photo refresh timed out");
            return;
          }
          window.setTimeout(tick, PHOTO_POLL_MS);
        })
        .catch(function () {
          if (token !== photoState(id).token) return;
          if (Date.now() - started >= PHOTO_TIMEOUT_MS) {
            finishPhotoRefresh(id, token, "Photo refresh timed out");
            return;
          }
          window.setTimeout(tick, PHOTO_POLL_MS);
        });
    }
    tick();
  }

  function refreshLivePhoto(id) {
    id = id === "u1" ? "u1" : "p1p";
    var st = photoState(id);
    if (st.busy) return;
    if (!sb) {
      st.error = "Can't reach the camera queue";
      state.cardsSig = "";
      render();
      return;
    }
    st.busy = true;
    st.error = "";
    st.token += 1;
    var token = st.token;
    state.cardsSig = "";
    render();
    sb.from("p1p_jog_commands").insert({
      printer: id,
      action: "snapshot",
      dx: 0,
      dy: 0,
      dz: 0,
      feedrate: 600,
      status: "queued"
    }).select("id,printer,action,status,message,snapshot_url,updated_at").single()
      .then(function (res) {
        if (token !== photoState(id).token) return;
        if (res.error || !res.data || !res.data.id) {
          finishPhotoRefresh(id, token, (res.error && res.error.message) || "Photo refresh failed");
          return;
        }
        pollPhotoRefresh(id, res.data.id, token);
      })
      .catch(function (err) {
        if (token !== photoState(id).token) return;
        finishPhotoRefresh(id, token, String(err && err.message || "Photo refresh failed"));
      });
  }

  function ingestUpdate(row) {
    if (!row || row.id == null) return;
    var found = false;
    var next = state.updates.map(function (item) {
      if (String(item.id) === String(row.id)) {
        found = true;
        return row;
      }
      return item;
    });
    if (!found) next.unshift(row);
    state.updates = next;
    render();
  }

  function load() {
    if (!sb) {
      setConn("offline");
      render();
      return Promise.resolve();
    }
    return Promise.all([
      sb.from("printer_latest").select("*"),
      sb.from("printer_updates").select("*").order("created_at", { ascending: false }).limit(100),
      sb.from("printer_updates").select("*").in("kind", ["adhesion_check", "started"]).order("created_at", { ascending: false }).limit(60)
        .then(function (res) { return res; }, function () { return { data: [] }; })
    ]).then(function (results) {
      var latestRes = results[0];
      var updatesRes = results[1];
      if (latestRes.error || updatesRes.error) throw latestRes.error || updatesRes.error;
      state.latest = latestRes.data || [];
      state.updates = updatesRes.data || [];
      state.adh = (results[2] && !results[2].error && results[2].data) || state.adh;
      noteFetch(true);
      render();
    }).catch(function (err) {
      var el = document.getElementById("conn");
      if (el) el.setAttribute("data-error", err && err.message ? err.message : "load failed");
      noteFetch(false);
      render();
    });
  }

  function subscribe() {
    if (!sb) return;
    sb.channel("printer-feed")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "printer_updates" }, function (payload) {
        ingestUpdate(payload && payload.new);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "printer_latest" }, function (payload) {
        if (!payload || payload.eventType === "DELETE") return;
        ingestLatest(payload.new);
      })
      .subscribe(function (status) {
        if (status === "SUBSCRIBED") {
          state.channelLive = true;
          setConn("live");
          return;
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          state.channelLive = false;
          setConn(state.conn === "offline" ? "offline" : "polling");
        }
      });
  }

  function openShot(url, alt) {
    if (!url || !lightbox || !lightboxImg) return;
    lightboxImg.src = url;
    lightboxImg.alt = alt || "Printer snapshot";
    if (typeof lightbox.showModal === "function" && !lightbox.open) lightbox.showModal();
    else lightbox.setAttribute("open", "");
  }

  function closeShot() {
    if (!lightbox) return;
    if (typeof lightbox.close === "function" && lightbox.open) lightbox.close();
    else lightbox.removeAttribute("open");
    if (lightboxImg) {
      lightboxImg.removeAttribute("src");
      lightboxImg.alt = "";
    }
  }

  document.querySelector("#panel-live .filters").addEventListener("click", function (e) {
    var btn = e.target.closest("button[data-filter]");
    if (!btn) return;
    state.filter = btn.getAttribute("data-filter") || "all";
    applyPrinterFilter();
    btn.parentElement.querySelectorAll("button[data-filter]").forEach(function (el) {
      el.setAttribute("aria-pressed", el === btn ? "true" : "false");
    });
    render();
  });

  document.getElementById("panel-live").addEventListener("click", function (e) {
    var jog = e.target.closest("[data-p1p-jog]");
    if (jog) {
      if (window.PrinterJog && window.PrinterJog.open) window.PrinterJog.open();
      return;
    }
    var live = e.target.closest("[data-live-refresh]");
    if (live) {
      refreshLivePhoto(live.getAttribute("data-live-refresh"));
      return;
    }
    var adh = e.target.closest("[data-adhesion]");
    if (adh) {
      openAdhesion(adh.getAttribute("data-adhesion"));
      return;
    }
    var open = e.target.closest("[data-open-ready]");
    if (open) {
      var id = open.getAttribute("data-open-ready");
      if (window.PrinterReady && window.PrinterReady.openItem) window.PrinterReady.openItem(id);
      return;
    }
    var openProj = e.target.closest("[data-open-project]");
    if (openProj) {
      if (window.PrinterReady && window.PrinterReady.openProject) window.PrinterReady.openProject(openProj.getAttribute("data-open-project"));
      return;
    }
    var btn = e.target.closest("[data-full]");
    if (!btn) return;
    openShot(btn.getAttribute("data-full"), btn.getAttribute("data-alt"));
  });

  window.addEventListener("printer-names", function () {
    state.cardsSig = "";
    state.feedSig = "";
    render();
  });
  window.addEventListener("printer-catalog", function () {
    /* Catalog and project_plates load after the first Now paint. */
    state.cardsSig = "";
    state.feedSig = "";
    render();
  });
  window.addEventListener("printer-feed-dirty", function () {
    state.feedSig = "";
    render();
  });

  if (adhesionEl) {
    document.getElementById("adhesion-close").addEventListener("click", closeAdhesion);
    adhesionEl.addEventListener("click", function (e) {
      if (e.target === adhesionEl) { closeAdhesion(); return; }
      var big = e.target.closest("[data-adh-full]");
      if (big) openShot(big.getAttribute("data-adh-full"), big.getAttribute("data-alt"));
    });
    adhesionEl.addEventListener("close", function () { state.adhOpen = ""; });
  }

  document.getElementById("lightbox-close").addEventListener("click", closeShot);
  lightboxImg.addEventListener("click", closeShot);
  lightbox.addEventListener("click", function (e) {
    if (e.target === lightbox) closeShot();
  });
  lightbox.addEventListener("cancel", function (e) {
    e.preventDefault();
    closeShot();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") load();
  });
  window.addEventListener("online", function () { load(); });
  window.addEventListener("offline", function () {
    state.channelLive = false;
    setConn("offline");
  });

  window.PrinterLive = {
    applyLivePhoto: applyLivePhoto,
    refreshLivePhoto: refreshLivePhoto
  };

  setConn("polling");
  subscribe();
  load();
  setInterval(load, POLL_MS);
  setInterval(paintTimes, 30000);
})();
