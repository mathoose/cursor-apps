/* v39: Files groups + per-printer short/long-term queue horizons.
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
  /* Short-term = next up for that printer (default first 3 in priority
     order), long-term = the rest. His explicit move wins per printer+key,
     so an Any item can be short-term on Bambu and long-term on U1. */
  function splitHorizon(list, horizon, printer) {
    horizon = horizon || {};
    var short = [], long = [];
    (list || []).forEach(function (it, i) {
      var h = horizon[printer + ":" + it.key] || horizon[it.key];
      if (h === "short") short.push(it);
      else if (h === "long") long.push(it);
      else if (i < 3) short.push(it);
      else long.push(it);
    });
    return { short: short, long: long };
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
    classify: classify, splitHorizon: splitHorizon, sortItems: sortItems };
});
