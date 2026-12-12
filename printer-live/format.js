/* Pure formatting for the live printer HUD. No DOM. */
(function (root) {
  "use strict";

  var NAMES = { p1p: "Bambu P1P", u1: "Snapmaker U1", both: "Both printers" };
  var SHORT = { p1p: "P1P", u1: "U1", both: "Both" };
  var KINDS = {
    status: "Status",
    adhesion_check: "Adhesion",
    foreign_object: "Foreign object",
    finished: "Finished",
    failed: "Failed",
    started: "Started",
    note: "Note",
    ready_added: "Added to ready list"
  };

  function printerName(id) {
    return NAMES[id] || String(id || "Printer");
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
      return row && (row.printer === filter || row.printer === "both");
    });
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

  root.PrinterFormat = {
    printerName: printerName,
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
    alerts: alerts
  };
})(typeof window !== "undefined" ? window : globalThis);
