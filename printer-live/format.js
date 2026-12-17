/* Pure formatting for the live printer HUD. No DOM. */
(function (root) {
  "use strict";

  var NAMES = { p1p: "Bambu P1P", u1: "Snapmaker U1", both: "Both printers", any: "Either printer" };
  var SHORT = { p1p: "P1P", u1: "U1", both: "Both", any: "Any" };
  var KINDS = {
    status: "Status",
    adhesion_check: "Adhesion",
    foreign_object: "Foreign object",
    finished: "Finished",
    failed: "Failed",
    started: "Started",
    note: "Note",
    ready_added: "Added to Ready",
    ready_printed: "Printed",
    ready_archived: "Archived",
    test_result: "Test result"
  };
  var READY_WINDOW_MS = 15 * 60 * 1000;
  var NAME_KEY = "printer-live-names";

  function defaultPrinterName(id) {
    return NAMES[id] || String(id || "Printer");
  }

  function readStoredNames() {
    try {
      if (typeof localStorage === "undefined" || !localStorage) return {};
      var raw = JSON.parse(localStorage.getItem(NAME_KEY) || "");
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
      var out = {};
      ["p1p", "u1"].forEach(function (id) {
        if (typeof raw[id] !== "string") return;
        var s = raw[id].replace(/\s+/g, " ").trim().slice(0, 40);
        if (s) out[id] = s;
      });
      return out;
    } catch (e) { return {}; }
  }

  function printerName(id) {
    var stored = readStoredNames();
    if (stored[id]) return stored[id];
    return defaultPrinterName(id);
  }

  function savePrinterName(id, value) {
    if (id !== "p1p" && id !== "u1") return printerName(id);
    var stored = readStoredNames();
    var s = String(value == null ? "" : value).replace(/\s+/g, " ").trim().slice(0, 40);
    if (!s || s === NAMES[id]) delete stored[id];
    else stored[id] = s;
    try {
      if (typeof localStorage !== "undefined" && localStorage) {
        localStorage.setItem(NAME_KEY, JSON.stringify(stored));
      }
    } catch (e) { /* private mode */ }
    return printerName(id);
  }

  function printerShort(id) {
    return SHORT[id] || String(id || "").toUpperCase();
  }

  function kindLabel(kind) {
    if (KINDS[kind]) return KINDS[kind];
    if (!kind) return "Update";
    return String(kind).replace(/_/g, " ");
  }

  function isAlertKind(kind) {
    return kind === "foreign_object" || kind === "failed";
  }

  function percentNumber(value) {
    if (value == null || value === "") return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function percentText(value) {
    var n = percentNumber(value);
    if (n == null) return "—";
    var rounded = Math.round(n * 10) / 10;
    if (Math.abs(rounded - Math.round(rounded)) < 0.05) return String(Math.round(rounded));
    return rounded.toFixed(1);
  }

  function layerText(layer, total) {
    if (layer == null || layer === "" || total == null || total === "") return "—";
    var a = Number(layer);
    var b = Number(total);
    if (!isFinite(a) || !isFinite(b)) return "—";
    return a + "/" + b;
  }

  function stateText(state) {
    if (!state) return "Unknown";
    return String(state).replace(/_/g, " ").toUpperCase();
  }

  function timeLeft(mins) {
    var n = Number(mins);
    if (!isFinite(n) || n < 0) return "—";
    var total = Math.round(n);
    if (total <= 0) return n > 0 ? "<1m left" : "0m left";
    var h = Math.floor(total / 60);
    var m = total % 60;
    if (h <= 0) return m + "m left";
    if (m === 0) return h + "h left";
    return h + "h " + m + "m left";
  }

  function finishClock(date) {
    if (!(date instanceof Date) || !isFinite(date.getTime())) return "—";
    var clock = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "numeric",
      minute: "2-digit"
    }).format(date);
    return clock + " ET";
  }

  // remaining_min is the time left at updatedAt, so the finish instant stays put.
  function eta(remainingMin, updatedAt, now) {
    var mins = Number(remainingMin);
    if (!isFinite(mins)) return { left: "—", done: "—", finishMs: null };
    var base = Date.parse(updatedAt);
    if (!isFinite(base)) base = now.getTime();
    var finishMs = base + mins * 60000;
    var leftMin = (finishMs - now.getTime()) / 60000;
    if (leftMin < 0) leftMin = 0;
    return { left: timeLeft(leftMin), done: finishClock(new Date(finishMs)), finishMs: finishMs };
  }

  function relTime(iso, now) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return "";
    var sec = Math.round((now.getTime() - t) / 1000);
    if (sec < 45) return "just now";
    var min = Math.floor(sec / 60);
    if (min < 60) return min + "m ago";
    var hr = Math.floor(sec / 3600);
    if (hr < 36) return hr + "h ago";
    var day = Math.floor(hr / 24);
    if (day < 14) return day + "d ago";
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      month: "short",
      day: "numeric"
    }).format(new Date(t));
  }

  function sortUpdates(rows) {
    return (rows || []).slice().sort(function (a, b) {
      var ta = Date.parse(a && a.created_at);
      var tb = Date.parse(b && b.created_at);
      var aOk = isFinite(ta);
      var bOk = isFinite(tb);
      if (aOk && bOk && ta !== tb) return tb - ta;
      if (aOk !== bOk) return aOk ? -1 : 1;
      var na = Number(a && a.id);
      var nb = Number(b && b.id);
      if (isFinite(na) && isFinite(nb) && na !== nb) return nb - na;
      return String((b && b.id) || "").localeCompare(String((a && a.id) || ""));
    });
  }

  function filterUpdates(rows, filter) {
    var list = sortUpdates(rows);
    if (!filter || filter === "all") return list;
    return list.filter(function (row) {
      return row && (row.printer === filter || row.printer === "both" || row.printer === "any");
    });
  }

  function https(url) {
    var s = String(url || "").trim();
    return /^https:\/\//i.test(s) ? s : "";
  }

  function normName(s) {
    return String(s || "").toLowerCase()
      .replace(/\.(gcode\.3mf|gcode|3mf|stl)$/g, "")
      .replace(/[_\-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function readyAction(row) {
    var kind = String(row && row.kind || "");
    if (kind === "ready_printed") return "printed";
    if (kind === "ready_archived") return "archived";
    var msg = String(row && row.message || "");
    if (/^printed\b/i.test(msg)) return "printed";
    if (/^archived\b/i.test(msg)) return "archived";
    if (kind === "ready_added") return "added";
    if (kind === "test_result") return "test";
    return "";
  }

  function actionLabel(action, n) {
    var word = action === "printed" ? "Printed" : action === "archived" ? "Archived" : action === "test" ? "Test result" : "Added to Ready";
    return n > 1 ? word + " ×" + n : word;
  }

  function isUnresolvedReady(row) {
    if (!readyAction(row)) return false;
    if (row.catalog_id != null && String(row.catalog_id) !== "") return false;
    if (row.file || row.file_name || row.title) return false;
    var msg = String(row.message || "").trim();
    return msg === "Archived ready item" || msg === "Printed ✓ ready item" || msg === "Printed ready item" || msg === "ready item" || msg === "";
  }

  function matchCatalog(row, catalog) {
    var list = catalog || [];
    if (row && row.catalog_id != null && String(row.catalog_id) !== "") {
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].id) === String(row.catalog_id)) return list[i];
      }
    }
    var file = normName(row && (row.file || row.file_name));
    var title = normName(row && row.title);
    if (!file && !title) return null;
    var loose = null;
    for (var j = 0; j < list.length; j++) {
      var item = list[j];
      var f = normName(item.file_name);
      var t = normName(item.title);
      if (file && f && file === f) return item;
      if (title && t && title === t) return item;
      if (file && t && file === t) return item;
      if (title && f && title === f) return item;
      if (!loose && file && f && file.length >= 12 && f.length >= 12 && (f.indexOf(file) !== -1 || file.indexOf(f) !== -1)) loose = item;
    }
    return loose;
  }

  function catalogThumb(item) {
    if (!item) return "";
    var direct = https(item.preview_iso_url) || https(item.preview_top_url);
    if (direct) return direct;
    var raw = item.raw;
    if (typeof raw === "string") {
      try { raw = JSON.parse(raw); } catch (e) { raw = null; }
    }
    var assets = raw && raw.assets;
    if (!assets || typeof assets !== "object") return "";
    return https(assets.grid_a) || https(assets.thumb) || https(assets.page_1) || "";
  }

  var ICONS = { ready_added: "📦", test_result: "🧪", started: "▶️", finished: "✅", ready_printed: "🖨️", ready_archived: "🗄️", failed: "⚠️", foreign_object: "⚠️", adhesion_check: "📷", note: "📝", status: "🖨️" };
  function iconFor(kind, action) {
    if (action === "added") return ICONS.ready_added;
    if (action === "printed") return ICONS.ready_printed;
    if (action === "archived") return ICONS.ready_archived;
    return ICONS[kind] || "🖨️";
  }
  function rawObj(item) {
    var raw = item && item.raw;
    if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    return (raw && typeof raw === "object") ? raw : {};
  }
  function catalogPhoto(item) {
    if (!item) return "";
    var src = rawObj(item).source || {};
    return https(item.finished_photo_url) || https(src.finished_photo_url) || "";
  }
  function catalogSource(item) {
    if (!item) return "";
    var src = rawObj(item).source || {};
    return https(item.source_url) || https(src.url) || "";
  }
  function extraPreview(row) {
    var urls = row && row.preview_urls;
    if (!urls) return "";
    if (typeof urls === "string") {
      try { urls = JSON.parse(urls); } catch (e) { return ""; }
    }
    if (!urls || typeof urls !== "object") return "";
    return https(urls.iso) || https(urls.top) || https(urls.grid_a) || "";
  }

  function statBits(mins, grams) {
    var parts = [];
    var m = Number(mins);
    if (isFinite(m) && m > 0) parts.push(Math.round(m) + "m");
    var g = Number(grams);
    if (isFinite(g) && g > 0) {
      var rounded = Math.round(g * 10) / 10;
      parts.push((rounded % 1 === 0 ? String(Math.round(rounded)) : String(rounded)) + "g");
    }
    return parts.join(" · ");
  }

  function messageNamesFile(message, file, title) {
    var msg = String(message || "");
    if (file && msg.indexOf(file) !== -1) return true;
    if (title && title.length > 3 && msg.indexOf(title) !== -1) return true;
    return false;
  }

  function hidesFile(message) {
    var msg = String(message || "").trim();
    if (!msg) return true;
    return /job ended with state/i.test(msg) || /^[a-z0-9 ]*snapshot$/i.test(msg);
  }

  function feedView(row, catalog) {
    var item = matchCatalog(row, catalog);
    var action = readyAction(row);
    var isReady = !!action;
    var title = (item && item.title) || (row && row.title) || "";
    var file = (row && (row.file || row.file_name)) || (item && item.file_name) || "";
    var named = title || file;
    var grouped = Number(row && row.grouped) || 0;
    var catalogId = null;
    if (item && item.id != null) catalogId = item.id;
    else if (row && row.catalog_id != null && String(row.catalog_id) !== "") catalogId = row.catalog_id;

    var printer = (row && row.printer) || "";
    if (item && item.printer && item.printer !== "any" && (!printer || printer === "both")) printer = item.printer;

    var unresolved = isReady && !named;
    var kindText;
    var text;
    var names = (row && row.groupedNames) || [];
    if (unresolved) {
      kindText = actionLabel(action, grouped);
      text = grouped > 1 ? grouped + " items · names weren't saved" : "Name wasn't saved";
    } else if (action === "test") {
      kindText = "Test result" + (row.result ? " · " + row.result : "");
      text = named + (row.note ? " — " + row.note : "");
    } else if (isReady) {
      kindText = actionLabel(action, grouped);
      var readyStats = statBits(
        row.est_minutes != null ? row.est_minutes : item && item.est_minutes,
        row.filament_g != null ? row.filament_g : item && item.filament_g
      );
      text = named + (row.plates > 1 ? " · " + row.plates + " plates" : "") + (readyStats ? " · " + readyStats : "");
      if (grouped > 1 && names.length) text = names.join(", ");
      if (row.again === "yes") text += " · print again";
    } else {
      kindText = kindLabel(row && row.kind);
      var msg = String(row && row.message || "").trim();
      if (named && !messageNamesFile(msg, file, title)) {
        if (hidesFile(msg)) {
          text = named;
          var jobStats = statBits(item && item.est_minutes, item && item.filament_g);
          var dur = Number(row.duration_minutes != null ? row.duration_minutes : row.actual_minutes);
          if (isFinite(dur) && dur > 0) text += " · " + Math.round(dur) + "m";
          else if (jobStats) text += " · " + jobStats;
          else if (row.layer != null && row.layer !== "" && row.total_layers != null && row.total_layers !== "") {
            text += " · " + row.layer + "/" + row.total_layers;
          }
        } else {
          text = named;
          var dur2 = Number(row.duration_minutes != null ? row.duration_minutes : row.actual_minutes);
          if (isFinite(dur2) && dur2 > 0) text += " · " + Math.round(dur2) + "m";
          if (row.layer != null && row.total_layers != null) text += " · " + row.layer + "/" + row.total_layers;
          if (!/job ended|started/i.test(msg)) text += " — " + msg;
        }
      } else {
        text = msg || named || kindText;
      }
    }

    var cam = https(row && row.image_url);
    var photo = https(row && row.finished_photo_url) || catalogPhoto(item);
    var preview = https(row && row.preview_iso_url) || https(row && row.preview_top_url) || extraPreview(row) || catalogThumb(item);
    var thumbUrl = photo || cam || preview || "";
    var thumbMode = thumbUrl ? (photo ? "photo" : cam && thumbUrl === cam ? "camera" : "preview") : "icon";

    var kind = (row && row.kind) || "";
    if (action === "printed") kind = "ready_printed";
    else if (action === "archived") kind = "ready_archived";

    return {
      printer: printer,
      kind: kind,
      kindText: kindText,
      text: text,
      created_at: (row && row.created_at) || "",
      thumbUrl: thumbUrl,
      thumbMode: thumbMode,
      icon: iconFor((row && row.kind) || "", action),
      catalogId: catalogId,
      project: (row && row.project) || (item && item.project) || "",
      sourceUrl: https(row && row.source_url) || catalogSource(item),
      grouped: grouped,
      names: names,
      entries: (row && row.groupedEntries) || [],
      unresolved: unresolved
    };
  }

  function jobKey(row) { return String(row && row.printer || "") + "|" + normName(row && (row.file || row.file_name || row.title)); }
  function dedupeStatus(rows) {
    var sorted = sortUpdates(rows);
    var hasJob = {}, seenJob = {};
    sorted.forEach(function (row) {
      if (row && (row.kind === "started" || row.kind === "finished" || row.kind === "failed")) hasJob[jobKey(row)] = true;
    });
    var out = [];
    // oldest first for status synthesis, then re-sort
    sorted.slice().reverse().forEach(function (row) {
      if (!row) return;
      if (row.kind === "status") {
        var key = jobKey(row);
        if (hasJob[key]) return; // running/finish polls collapse into started/ended
        var msg = String(row.message || "");
        var isFinish = /finish|complete|done/i.test(msg) || /finish|complete/i.test(String(row.state || ""));
        var tag = key + (isFinish ? "|end" : "|start");
        if (seenJob[tag]) return;
        seenJob[tag] = true;
        var copy = {}; for (var k in row) if (Object.prototype.hasOwnProperty.call(row, k)) copy[k] = row[k];
        copy.kind = isFinish ? "finished" : "started";
        copy.message = isFinish ? "Print ended" : "Print started";
        out.push(copy);
        return;
      }
      if (row.kind === "started" || row.kind === "finished") {
        var tag2 = jobKey(row) + "|" + row.kind;
        var t = Date.parse(row.created_at);
        if (seenJob[tag2] && isFinite(t) && Math.abs(seenJob[tag2] - t) < 10 * 60 * 1000) return;
        seenJob[tag2] = t;
      }
      out.push(row);
    });
    return sortUpdates(out);
  }

  function feedRows(rows, catalog) {
    var sorted = dedupeStatus(rows);
    var out = [];
    var i = 0;
    while (i < sorted.length) {
      var row = sorted[i];
      var action = readyAction(row);
      if (action && action !== "test") {
        var batch = [row];
        var t0 = Date.parse(row.created_at);
        var j = i + 1;
        while (j < sorted.length && readyAction(sorted[j]) === action) {
          var t1 = Date.parse(sorted[j].created_at);
          if (!isFinite(t0) || !isFinite(t1) || Math.abs(t0 - t1) > READY_WINDOW_MS) break;
          batch.push(sorted[j]);
          j++;
        }
        if (batch.length > 1) {
          var grouped = {};
          for (var k in row) if (Object.prototype.hasOwnProperty.call(row, k)) grouped[k] = row[k];
          grouped.grouped = batch.length;
          grouped.groupedEntries = batch.map(function (r) {
            var it = matchCatalog(r, catalog);
            return { name: (it && it.title) || r.title || r.file || r.file_name || "", catalogId: it ? it.id : (r.catalog_id != null ? r.catalog_id : null), project: r.project || (it && it.project) || "" };
          });
          grouped.groupedNames = grouped.groupedEntries.map(function (e) { return e.name; }).filter(Boolean);
          out.push(feedView(grouped, catalog));
          i = j;
          continue;
        }
      }
      out.push(feedView(row, catalog));
      i++;
    }
    return out;
  }

  function alerts(latestRows) {
    var out = [];
    (latestRows || []).forEach(function (row) {
      if (!row || !isAlertKind(row.kind)) return;
      out.push({
        printer: row.printer,
        short: printerShort(row.printer),
        kind: row.kind,
        label: kindLabel(row.kind),
        message: row.message || ""
      });
    });
    return out;
  }


  // ---- v20: adhesion photos (layer 2 / layer 10) for the current or most recent print ----
  function normFile(name) {
    return String(name || "").trim().toLowerCase().replace(/\.gcode\.3mf$/, "").replace(/\.(gcode|3mf)$/, "");
  }

  function rawObject(row) {
    var raw = row && row.raw;
    if (typeof raw === "string") { try { raw = JSON.parse(raw); } catch (e) { raw = null; } }
    return raw && typeof raw === "object" ? raw : {};
  }

  // 2 or 10 for the layer photos; "early" for the old "check first-layer adhesion" row; null otherwise.
  // hub_job v5 sends raw.adhesion_layer; older/other rows are read from the message text ("layer 2 done ...").
  function adhesionKind(row) {
    if (!row || row.kind !== "adhesion_check") return null;
    var n = Number(rawObject(row).adhesion_layer);
    if (!isFinite(n) || n <= 0) {
      var m = /layer\s+(\d+)\s+done/i.exec(String(row.message || ""));
      n = m ? Number(m[1]) : NaN;
    }
    if (n === 2 || n === 10) return n;
    if (isFinite(n) && n > 0) return null;
    return "early";
  }

  function stampET(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return "";
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit"
    }).format(new Date(t)) + " ET";
  }

  function httpsUrl(u) {
    var s = String(u || "").trim();
    return /^https:\/\//i.test(s) ? s : "";
  }

  // Match photos to the print: same printer + file name, newer than the latest "started" row for that file.
  // rows: printer_updates rows (any order, duplicates allowed). latest: the printer_latest row.
  function adhesionPhotos(rows, printer, latest) {
    var seen = {};
    var list = [];
    (rows || []).forEach(function (r) {
      if (!r || r.printer !== printer) return;
      if (r.id != null) { if (seen[r.id]) return; seen[r.id] = 1; }
      if (r.kind !== "started" && r.kind !== "adhesion_check") return;
      list.push(r);
    });
    list = sortUpdates(list);
    var file = latest && latest.file ? String(latest.file) : "";
    if (!file && list.length) file = String(list[0].file || "");
    var key = normFile(file);
    var st = String(latest && latest.state || "").toLowerCase();
    var out = { file: file, startedAt: "", active: st === "printing" || st === "running" || st === "paused" || st === "pause", layers: { 2: null, 10: null }, early: null };
    if (!key) return out;
    var startMs = null;
    list.forEach(function (r) {
      if (r.kind !== "started" || normFile(r.file) !== key) return;
      var t = Date.parse(r.created_at);
      if (isFinite(t) && (startMs == null || t > startMs)) { startMs = t; out.startedAt = r.created_at; }
    });
    var cutoff = startMs == null ? -Infinity : startMs - 10 * 60000;
    list.forEach(function (r) { // newest first, so the first hit per slot wins; a row with a picture beats one without
      if (r.kind !== "adhesion_check" || normFile(r.file) !== key) return;
      var t = Date.parse(r.created_at);
      if (isFinite(t) && t < cutoff) return;
      var kind = adhesionKind(r);
      if (kind == null) return;
      var url = httpsUrl(r.image_url);
      var item = { url: url, at: r.created_at || "", missing: !url, message: r.message || "" };
      var cur = kind === "early" ? out.early : out.layers[kind];
      if (cur && (cur.url || !item.missing)) return;
      if (kind === "early") out.early = item; else out.layers[kind] = item;
    });
    return out;
  }

  root.PrinterFormat = {
    printerName: printerName,
    defaultPrinterName: defaultPrinterName,
    savePrinterName: savePrinterName,
    printerShort: printerShort,
    kindLabel: kindLabel,
    isAlertKind: isAlertKind,
    percentNumber: percentNumber,
    percentText: percentText,
    layerText: layerText,
    stateText: stateText,
    timeLeft: timeLeft,
    finishClock: finishClock,
    eta: eta,
    relTime: relTime,
    sortUpdates: sortUpdates,
    filterUpdates: filterUpdates,
    alerts: alerts,
    feedRows: feedRows,
    iconFor: iconFor,
    matchCatalog: matchCatalog,
    normFile: normFile,
    adhesionKind: adhesionKind,
    adhesionPhotos: adhesionPhotos,
    stampET: stampET
  };
})(typeof window !== "undefined" ? window : globalThis);
