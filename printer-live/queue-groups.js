/* v40: per-printer Project / Short-term / Long-term queues + joint positions.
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
  var BUCKETS = [
    { id: "project", label: "Project queue" },
    { id: "short", label: "Short-term" },
    { id: "long", label: "Long-term" }
  ];
  /* Project queue = his worked/project files for that printer (a named
     project with a catalog/plate file, or a worked file). Short-term =
     next up (default first 3 non-project in priority order), long-term =
     the rest. His explicit move wins per printer+key, so an Any item can
     be Project on Bambu and Long-term on U1. One underlying queue: these
     are views of it, never separate queues. */
  function isProjectItem(it) {
    if (!it) return false;
    if ((it.sources || []).indexOf("Worked file") >= 0) return true;
    return !!(it.project && it.project !== "Instagram review" &&
      (it.catalogId != null || it.plateId != null));
  }
  function splitBuckets(list, horizon, printer) {
    horizon = horizon || {};
    var out = { project: [], short: [], long: [] }, nextUp = 0;
    (list || []).forEach(function (it) {
      var h = horizon[printer + ":" + it.key] || horizon[it.key];
      if (h === "project" || h === "short" || h === "long") out[h].push(it);
      else if (isProjectItem(it)) out.project.push(it);
      else if (nextUp++ < 3) out.short.push(it);
      else out.long.push(it);
    });
    return out;
  }
  function splitHorizon(list, horizon, printer) { return splitBuckets(list, horizon, printer); }
  function bucketOf(list, horizon, printer, key) {
    var b = splitBuckets(list, horizon, printer);
    for (var i = 0; i < BUCKETS.length; i++)
      if (b[BUCKETS[i].id].some(function (it) { return it.key === key; })) return BUCKETS[i].id;
    return "";
  }
  /* Joint queue positions: every item's # in the one joint queue plus its
     # in each printer's queue it can print on (Any = both), and which
     bucket it sits in per printer. */
  function jointPositions(list, horizon) {
    var pos = {}, counts = { p1p: 0, u1: 0 };
    var perPrinter = { p1p: [], u1: [] };
    (list || []).forEach(function (it, i) {
      pos[it.key] = { joint: i + 1, p1p: 0, u1: 0, bucket: {} };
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
  return { GROUPS: GROUPS, QUICK_MAX_MIN: QUICK_MAX_MIN, isGroup: isGroup,
    classify: classify, splitHorizon: splitHorizon, splitBuckets: splitBuckets,
    bucketOf: bucketOf, isProjectItem: isProjectItem, jointPositions: jointPositions,
    BUCKETS: BUCKETS, sortItems: sortItems };
});
