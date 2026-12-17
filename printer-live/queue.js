/* Printer queue planning: pure logic, shared by ready.js and tests. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PrinterQueue = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var PRINTERS = ["p1p", "u1", "any"];
  function empty() { return { p1p: [], u1: [], any: [] }; }
  function normalize(q) {
    var out = empty(), seen = {};
    PRINTERS.forEach(function (p) {
      (Array.isArray(q && q[p]) ? q[p] : []).forEach(function (item) {
        if (!item || item.id == null || seen[String(item.id)]) return;
        seen[String(item.id)] = 1;
        out[p].push({ id: item.id, note: String(item.note || "") });
      });
    });
    return out;
  }
  function find(q, id) {
    for (var i = 0; i < PRINTERS.length; i++) {
      var idx = q[PRINTERS[i]].findIndex(function (x) { return String(x.id) === String(id); });
      if (idx >= 0) return { printer: PRINTERS[i], index: idx, item: q[PRINTERS[i]][idx] };
    }
    return null;
  }
  function assign(q, id, printer, note) {
    if (PRINTERS.indexOf(printer) < 0) return q;
    var cur = find(q, id), keep = note != null ? note : (cur ? cur.item.note : "");
    if (cur) q[cur.printer].splice(cur.index, 1);
    q[printer].push({ id: id, note: String(keep || "") });
    return q;
  }
  function remove(q, id) {
    var cur = find(q, id);
    if (cur) q[cur.printer].splice(cur.index, 1);
    return q;
  }
  function move(q, id, dir) {
    var cur = find(q, id);
    if (!cur) return q;
    var list = q[cur.printer], j = cur.index + (dir < 0 ? -1 : 1);
    if (j < 0 || j >= list.length) return q;
    var t = list[cur.index]; list[cur.index] = list[j]; list[j] = t;
    return q;
  }
  function reorder(q, printer, ids) {
    if (PRINTERS.indexOf(printer) < 0) return q;
    var byId = {}; q[printer].forEach(function (x) { byId[String(x.id)] = x; });
    var next = (ids || []).map(function (id) { return byId[String(id)]; }).filter(Boolean);
    if (next.length !== q[printer].length) return q;
    q[printer] = next; return q;
  }
  function setNote(q, id, note) {
    var cur = find(q, id);
    if (cur) cur.item.note = String(note || "");
    return q;
  }
  function colorCount(row) {
    var f = String((row && row.filament) || "");
    var hex = f.match(/#[0-9a-f]{6}/gi);
    if (hex && hex.length) return new Set(hex.map(function (h) { return h.toLowerCase(); })).size;
    if (!f.trim()) return 0;
    return f.split(",").filter(function (s) { return s.trim(); }).length;
  }
  function totals(q, rows, printer) {
    var byId = {};
    (rows || []).forEach(function (r) { byId[String(r.id)] = r; });
    var t = { count: 0, minutes: 0, grams: 0 };
    (q[printer] || []).forEach(function (item) {
      var r = byId[String(item.id)];
      if (!r) return;
      t.count++; t.minutes += Number(r.est_minutes) || 0; t.grams += Number(r.filament_g) || 0;
    });
    t.grams = Math.round(t.grams * 10) / 10;
    return t;
  }
  /* Overnight pick: tagged item wins, else longest queued print (maximizes
     unattended time). items: [{key, minutes}] */
  function overnightPick(items, taggedKey) {
    var list = (items || []).filter(function (x) { return x && Number(x.minutes) > 0; });
    if (!list.length) return null;
    if (taggedKey != null) {
      var tagged = list.filter(function (x) { return String(x.key) === String(taggedKey); })[0];
      if (tagged) return tagged;
    }
    return list.slice().sort(function (a, b) { return Number(b.minutes) - Number(a.minutes); })[0];
  }
  /* Start tonight at 22:00 if still ahead, else now; returns {startMs,endMs,tonight} */
  function overnightPlan(minutes, nowMs) {
    var start = new Date(nowMs); start.setHours(22, 0, 0, 0);
    var tonight = start.getTime() > nowMs;
    var startMs = tonight ? start.getTime() : nowMs;
    return { startMs: startMs, endMs: startMs + (Number(minutes) || 0) * 60000, tonight: tonight };
  }
  return { PRINTERS: PRINTERS, empty: empty, normalize: normalize, find: find, assign: assign, remove: remove, move: move, reorder: reorder, setNote: setNote, colorCount: colorCount, totals: totals, overnightPick: overnightPick, overnightPlan: overnightPlan };
});
