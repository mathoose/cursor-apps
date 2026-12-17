/* Foreign-object clear tally. No DOM.
   Logged: Mac auto-continue of a dirty-bed / foreign-object pause,
   or a row whose kind/message is foreign_object_clear.
   By hand: local offset. U1 starts at 1 for the remote clear on
   Dec 16, 2026 at 9:55 PM ET (drawer 2 plate 4), before auto-logging. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.PrinterClears = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var OFFSET_KEY = "printer-live-fo-offset-v1";
  var BASELINE = {
    u1: {
      count: 1,
      at: "2026-12-17T02:55:00.000Z",
      label: "Dec 16, 9:55 PM ET · drawer 2 plate 4"
    }
  };

  function clamp(n) {
    n = Math.round(Number(n));
    if (!isFinite(n) || n < 0) return 0;
    if (n > 9999) return 9999;
    return n;
  }

  function defaultOffsets() {
    return { p1p: 0, u1: BASELINE.u1.count };
  }

  function readOffsets() {
    try {
      if (typeof localStorage === "undefined" || !localStorage) return defaultOffsets();
      var raw = localStorage.getItem(OFFSET_KEY);
      if (raw == null || raw === "") return defaultOffsets();
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return defaultOffsets();
      return { p1p: clamp(parsed.p1p), u1: clamp(parsed.u1) };
    } catch (e) { return defaultOffsets(); }
  }

  function saveOffsets(offsets) {
    var next = {
      p1p: clamp(offsets && offsets.p1p),
      u1: clamp(offsets && offsets.u1)
    };
    try {
      if (typeof localStorage !== "undefined" && localStorage) {
        localStorage.setItem(OFFSET_KEY, JSON.stringify(next));
      }
    } catch (e) { /* private mode */ }
    return next;
  }

  function adjust(id, delta, current) {
    var next = {
      p1p: clamp(current && current.p1p),
      u1: clamp(current && current.u1)
    };
    if (id !== "p1p" && id !== "u1") return next;
    next[id] = clamp(next[id] + Number(delta || 0));
    return saveOffsets(next);
  }

  function isAutoClear(row) {
    if (!row || typeof row !== "object") return false;
    var kind = String(row.kind || "").toLowerCase();
    if (kind === "foreign_object_clear") return true;
    var m = String(row.message || "").toLowerCase();
    if (!m) return false;
    if (m.indexOf("foreign_object_clear") >= 0) return true;
    var auto = m.indexOf("auto-continue") >= 0;
    var fo = m.indexOf("foreign") >= 0 || m.indexOf("dirty-bed") >= 0 || m.indexOf("dirty bed") >= 0;
    return auto && fo;
  }

  function printerId(row) {
    var p = String((row && (row.printer || row.claimed_by)) || "").toLowerCase();
    if (p === "p1p" || p === "u1") return p;
    var m = String((row && row.message) || "");
    if (/\bU1\b|Snapmaker/i.test(m)) return "u1";
    if (/\bP1P\b|Bambu/i.test(m)) return "p1p";
    return "";
  }

  function eventTime(row) {
    var t = Date.parse((row && (row.at || row.created_at)) || "");
    return isFinite(t) ? t : 0;
  }

  function continueNo(message) {
    var m = /auto-continue\s*#\s*(\d+)/i.exec(String(message || ""));
    return m ? m[1] : "";
  }

  function sameClear(a, b) {
    if (printerId(a) !== printerId(b)) return false;
    var na = continueNo(a.message);
    var nb = continueNo(b.message);
    if (na && nb) return na === nb;
    var ta = eventTime(a);
    var tb = eventTime(b);
    if (!ta || !tb) return false;
    return Math.abs(ta - tb) < 20000;
  }

  function loggedRows(events) {
    var kept = [];
    (Array.isArray(events) ? events : []).forEach(function (row) {
      if (!isAutoClear(row)) return;
      if (!printerId(row)) return;
      if (kept.some(function (prev) { return sameClear(prev, row); })) return;
      kept.push(row);
    });
    return kept;
  }

  function pack(id, rows, hand) {
    var list = rows.filter(function (row) { return printerId(row) === id; });
    list.sort(function (a, b) { return eventTime(b) - eventTime(a); });
    var latest = list.length ? (list[0].at || list[0].created_at || "") : "";
    if (id === "u1" && hand >= 1) {
      var base = eventTime({ at: BASELINE.u1.at });
      if (!latest || base > eventTime({ at: latest })) latest = BASELINE.u1.at;
    }
    return {
      logged: list.length,
      hand: hand,
      total: list.length + hand,
      latest: latest
    };
  }

  function tally(events, offsets) {
    var off = offsets && typeof offsets === "object" ? offsets : readOffsets();
    var hand = { p1p: clamp(off.p1p), u1: clamp(off.u1) };
    var rows = loggedRows(events);
    var p1p = pack("p1p", rows, hand.p1p);
    var u1 = pack("u1", rows, hand.u1);
    return { p1p: p1p, u1: u1, total: p1p.total + u1.total };
  }

  return {
    OFFSET_KEY: OFFSET_KEY,
    BASELINE: BASELINE,
    clamp: clamp,
    defaultOffsets: defaultOffsets,
    readOffsets: readOffsets,
    saveOffsets: saveOffsets,
    adjust: adjust,
    isAutoClear: isAutoClear,
    printerId: printerId,
    loggedRows: loggedRows,
    tally: tally
  };
});
