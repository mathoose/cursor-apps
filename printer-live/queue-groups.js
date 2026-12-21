/* v42: Project queue = all project plates grouped by project (image-style, tighter); regular queue = short/long/unknown non-project. v41: Short/Long-term auto by duration (<3h short print); Project = worked/project or ? time unknown. Top/bottom of short-term queue. v40: per-printer Project / Short-term / Long-term queues + joint positions.
   v39: Files groups + per-printer short/long-term queue horizons.
   Pure logic, shared by ready.js (Files) and queue-tab.js (Queue). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.PrinterQueueGroups = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  var GROUPS = [
    { id: "overnight", label: "Overnight prints", hint: "longer than 2½h" },
    { id: "quick", label: "Quick prints", hint: "2½h or less" },
    { id: "future", label: "Future projects", hint: "not ready yet" }
  ];
  var QUICK_MAX_MIN = 150;
  function isGroup(id) { return GROUPS.some(function (g) { return g.id === id; }); }
  /* override (his tap) always wins. Otherwise: nothing ready to print yet
     (no sliced/ready file) = Future; ready total <=2.5h = Quick; longer
     ready total = Overnight. Unknown time but ready = Quick (small file
     with no estimate should not hide in Future). */
  function classify(input) {
    input = input || {};
    if (isGroup(input.override)) return input.override;
    var ready = Number(input.readyCount) || 0;
    var minutes = Number(input.minutes) || 0;
    if (!ready) return "future";
    if (minutes > QUICK_MAX_MIN) return "overnight";
    return "quick";
  }
  var SHORT_MAX_MIN = 180;
  var BUCKETS = [
    { id: "short", label: "Short-term queue", hint: "short prints, under 3h \u2014 auto" },
    { id: "long", label: "Long-term queue", hint: "long prints, 3h+ \u2014 auto" },
    { id: "project", label: "Project queue \u00b7 ? time unknown", hint: "worked/project files + no time estimate yet" }
  ];
  /* v42: Project queue = all project plates grouped by project (image-style, tighter); regular queue = short/long/unknown non-project. v41: duration decides. Under 3h = Short print -> Short-term queue;
     3h+ = Long print -> Long-term queue; no estimate = ? time unknown ->
     Project queue (worked/project files live there until they have a
     time; a short/long project file sits in Short/Long-term and keeps
     its Project tag). Old manual horizon moves are ignored \u2014 the
     bucket is always derived, never hand-picked. One underlying queue:
     these are views of it, never separate queues. */
  function isProjectItem(it) {
    if (!it) return false;
    if ((it.sources || []).indexOf("Worked file") >= 0) return true;
    return !!(it.project && it.project !== "Instagram review" &&
      (it.catalogId != null || it.plateId != null));
  }
  function durationTag(it) {
    var m = Number(it && it.minutes) || 0;
    if (m > 0 && m < SHORT_MAX_MIN) return "short";
    if (m >= SHORT_MAX_MIN) return "long";
    return "unknown";
  }
  function tagLabel(it) {
    var t = durationTag(it);
    return t === "short" ? "Short print" : t === "long" ? "Long print" : "? time unknown";
  }
  function bucketOfItem(it) {
    var t = durationTag(it);
    return t === "unknown" ? "project" : t;
  }
  function splitBuckets(list) {
    var out = { project: [], short: [], long: [] };
    (list || []).forEach(function (it) { out[bucketOfItem(it)].push(it); });
    return out;
  }
  function splitHorizon(list, horizon, printer) { return splitBuckets(list, horizon, printer); }
  function bucketOf(list, horizon, printer, key) {
    var b = splitBuckets(list, horizon, printer);
    for (var i = 0; i < BUCKETS.length; i++)
      if (b[BUCKETS[i].id].some(function (it) { return it.key === key; })) return BUCKETS[i].id;
    return "";
  }
  /* Move a short print to the top/bottom of the short-term queue, in the
     one joint order. Any = top/bottom of BOTH the P1P and U1 short-term
     queues (before/after every other short print). Assigned = top/bottom
     within that printer's short-term queue only (short prints that can
     only run on the other printer don't count). Non-short = unchanged. */
  function moveToShortEdge(list, key, edge) {
    var src = (list || []).slice();
    var idx = -1;
    src.forEach(function (it, i) { if (it.key === key) idx = i; });
    if (idx < 0 || durationTag(src[idx]) !== "short") return src;
    var item = src[idx], rest = src.filter(function (it) { return it.key !== key; });
    var printers = (item.target === "p1p" || item.target === "u1") ? [item.target] : ["p1p", "u1"];
    function eligible(it) {
      return durationTag(it) === "short" && printers.some(function (pr) {
        return it.target === pr || it.target === "any";
      });
    }
    var at = -1;
    if (edge === "bottom") {
      rest.forEach(function (it, i) { if (eligible(it)) at = i + 1; });
    } else {
      for (var i = 0; i < rest.length; i++) if (eligible(rest[i])) { at = i; break; }
    }
    if (at < 0) at = Math.min(idx, rest.length);
    rest.splice(at, 0, item);
    return rest;
  }
  /* Joint queue positions: every item's # in the one joint queue plus its
     # in each printer's queue it can print on (Any = both), and which
     bucket it sits in per printer. */
  function jointPositions(list, horizon) {
    var pos = {}, counts = { p1p: 0, u1: 0 };
    var perPrinter = { p1p: [], u1: [] };
    (list || []).forEach(function (it, i) {
      pos[it.key] = { joint: i + 1, p1p: 0, u1: 0, bucket: {}, short: {} };
      ["p1p", "u1"].forEach(function (pr) {
        if (it.target === pr || it.target === "any") {
          pos[it.key][pr] = ++counts[pr]; perPrinter[pr].push(it);
        }
      });
    });
    ["p1p", "u1"].forEach(function (pr) {
      var b = splitBuckets(perPrinter[pr], horizon, pr);
      BUCKETS.forEach(function (bk) {
        b[bk.id].forEach(function (it) { pos[it.key].bucket[pr] = bk.id; });
      });
      b.short.forEach(function (it, i) { pos[it.key].short[pr] = i + 1; });
    });
    return pos;
  }
  /* priority = his queue order as-is; time = shortest print first,
     unknown time last, stable within equal times. View sort only:
     it never rewrites the underlying priority order. */
  function sortItems(list, mode) {
    var out = (list || []).slice();
    if (mode !== "time") return out;
    return out.map(function (it, i) { return { it: it, i: i }; })
      .sort(function (a, b) {
        var ma = Number(a.it.minutes) || 0, mb = Number(b.it.minutes) || 0;
        if (!ma && !mb) return a.i - b.i;
        if (!ma) return 1;
        if (!mb) return -1;
        return ma - mb || a.i - b.i;
      }).map(function (x) { return x.it; });
  }
  /* v42 display sections per printer: project plates live in the Project
     queue whatever their duration (each card still tagged shorter/longer);
     the regular queue is the non-project short/long/unknown items. The
     one joint order and short-term ranks (splitBuckets/jointPositions)
     are unchanged underneath. */
  function splitSections(list) {
    var out = { project: [], short: [], long: [], unknown: [] };
    (list || []).forEach(function (it) {
      if (isProjectItem(it)) out.project.push(it);
      else out[durationTag(it)].push(it);
    });
    return out;
  }
  /* Project items grouped by project, groups in first-appearance (queue)
     order, items in queue order inside each group. */
  function projectGroups(list) {
    var order = [], by = {};
    (list || []).forEach(function (it) {
      var name = it.project || "Project";
      if (!by[name]) { by[name] = []; order.push(name); }
      by[name].push(it);
    });
    return order.map(function (name) { return { project: name, items: by[name] }; });
  }
  function sumStats(list) {
    var minutes = 0, grams = 0;
    (list || []).forEach(function (it) {
      minutes += Number(it.minutes) || 0; grams += Number(it.grams) || 0;
    });
    return { count: (list || []).length, minutes: minutes, grams: grams };
  }
  return { GROUPS: GROUPS, QUICK_MAX_MIN: QUICK_MAX_MIN, isGroup: isGroup,
    classify: classify, splitHorizon: splitHorizon, splitBuckets: splitBuckets,
    bucketOf: bucketOf, isProjectItem: isProjectItem, jointPositions: jointPositions,
    SHORT_MAX_MIN: SHORT_MAX_MIN, durationTag: durationTag, tagLabel: tagLabel,
    bucketOfItem: bucketOfItem, moveToShortEdge: moveToShortEdge,
    BUCKETS: BUCKETS, sortItems: sortItems,
    splitSections: splitSections, projectGroups: projectGroups, sumStats: sumStats };
});
