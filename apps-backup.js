/**
 * Unified backup for mathoose.github.io/cursor-apps (same-origin localStorage).
 * Include: <script src="apps-backup.js"></script> or ../apps-backup.js from subfolders.
 */
(function (global) {
  "use strict";

  var FORMAT = "cursor-apps-backup";
  var BUNDLE_VERSION = 1;
  var LAUNCHER_META_KEY = "cursor-apps-launcher-meta-v1";
  var OTHER_APP_ID = "__other__";

  var APP_LABELS = {
    "habit-journal": "Habit Journal",
    "habits-2": "Habits 2.0",
    "adhd-task-tracker": "Focus",
    "aruba-packing": "Closet Picker",
    "meal-menu": "Our Menu",
    "philly-dates": "Philly Dates",
    "dont-forget": "Don't Forget",
    "process-guide": "Process Guide",
    "media-shelf": "Media Shelf",
    "shopping-list": "Our Groceries",
    "world-cup-2026": "World Cup",
    "times-tables": "Times Tables",
    "quick-reader": "Quick Reader",
    "idea-notes": "Idea Notes",
    "stitch-grid": "Stitch Grid",
    "things-book": "Things Book",
    "photo-calendar": "Photo Calendar",
    "stride-flow": "StrideFlow",
    "3d-print": "3D Print",
    "draft-board": "Draft Board",
    "index-card-planner": "Card Box",
    "fantasy-hub": "Fantasy Hub",
    "coffee-map": "Coffee Map",
    "city-axes": "City Axes",
    "done-today": "Done Today",
    "things-to-do": "Local Events",
    "philly-buffets": "Philly Buffets",
    "shared-lists": "Joint list",
    "step-target": "Steps",
    "stock-purchases": "Stock Purchases",
    "trip-packing": "Packing",
    "stamp-book": "Stamp Book",
    "jot": "Jot",
    "dice-square": "Dice Square",
    "footy-fixtures": "Footy",
    "guest-books": "Guest Books",
    "left-reckoning": "Left Reckoning",
    "style-lab": "Style Lab",
    "honeymoon-directory": "Honeymoon Directory",
    "democracy-now": "Democracy Now",
    "media-catch-up": "Media Catch Up",
    "mathoose-modeler": "Mathoose Modeler",
    "hive": "Hive",
    "gridshelf": "GridShelf",
  };

  var PHOTO_DATABASES = [
    { appId: "aruba-packing", db: "aruba-pack-photos-v1", store: "photos" },
    { appId: "meal-menu", db: "meal-menu-photos-v1", store: "photos" },
    { appId: "dont-forget", db: "dont-forget-photos-v1", store: "photos" },
    { appId: "adhd-task-tracker", db: "adhd-tracker-photos-v1", store: "photos" },
    { appId: "process-guide", db: "process-guide-photos-v1", store: "photos" },
    { appId: "philly-dates", db: "philly-dates-menu-photos-v1", store: "menus" },
    { appId: "things-book", db: "things-book-photos-v1", store: "photos" },
    { appId: "photo-calendar", db: "photo-calendar-photos-v1", store: "photos" },
  ];

  var EXTRA_JSON_KEYS = {
    "world-cup-2026": ["world-cup-2026-scores-v1", "world-cup-2026-knockout-v1"],
    "habit-journal": ["habit-journal-meta-v1", "habit-journal-local-v1"],
  };

  function newerSharedStamp(a, b) {
    var ta = Date.parse((a && a.updatedAt) || "") || 0;
    var tb = Date.parse((b && b.updatedAt) || "") || 0;
    return ta >= tb ? a : b;
  }

  function mergeSharedItems(aItems, bItems) {
    var map = {};
    function take(it) {
      if (!it || !it.id) return;
      map[it.id] = newerSharedStamp(map[it.id], it);
    }
    (aItems || []).forEach(take);
    (bItems || []).forEach(take);
    return Object.keys(map).map(function (id) { return map[id]; });
  }

  function mergeSharedData(a, b) {
    var map = {};
    function take(list) {
      if (!list || !list.id) return;
      if (!map[list.id]) {
        map[list.id] = list;
        return;
      }
      var shell = newerSharedStamp(map[list.id], list);
      map[list.id] = Object.assign({}, shell, {
        items: mergeSharedItems(map[list.id].items, list.items),
      });
    }
    ((a && a.lists) || []).forEach(take);
    ((b && b.lists) || []).forEach(take);
    return { lists: Object.keys(map).map(function (id) { return map[id]; }) };
  }

  function mergeSharedCache(existing, incoming) {
    if (!incoming) return existing;
    if (!existing) return incoming;
    var rooms = Object.assign({}, existing.rooms || {});
    Object.keys(incoming.rooms || {}).forEach(function (code) {
      var a = rooms[code];
      var b = incoming.rooms[code];
      if (!b) return;
      if (!a) {
        rooms[code] = b;
        return;
      }
      rooms[code] = {
        pin: b.pin || a.pin || "",
        revision: Math.max(Number(a.revision) || 0, Number(b.revision) || 0),
        data: mergeSharedData(a.data, b.data),
      };
    });
    return {
      version: 1,
      activeCode: existing.activeCode || incoming.activeCode || "",
      rooms: rooms,
    };
  }

  function dnDates(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    var out = [];
    list.forEach(function (value) {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || seen[value]) return;
      seen[value] = true;
      out.push(value);
    });
    out.sort();
    return out;
  }

  function cleanGoals(raw) {
    var out = [];
    if (!Array.isArray(raw)) return out;
    var seen = {};
    raw.forEach(function (g) {
      if (!g || typeof g !== "object" || out.length >= 60) return;
      var type = g.type === "streak" || g.type === "percent" || g.type === "average" ? g.type : null;
      var habitId = String(g.habitId || "").slice(0, 80);
      var target = parseFloat(g.target);
      var year = parseInt(g.year, 10);
      if (!type || !habitId || !isFinite(target) || target <= 0) return;
      if (!isFinite(year) || year < 2000 || year > 2100) year = new Date().getFullYear();
      if (type === "percent") target = Math.min(100, target);
      if (type === "streak") target = Math.max(1, Math.round(target));
      var id = String(g.id || "").slice(0, 80) || ("goal-" + out.length);
      if (seen[id]) id = id + "-" + out.length;
      seen[id] = true;
      var clean = Object.assign({}, g, { id: id, habitId: habitId, type: type, target: target, year: year });
      out.push(clean);
    });
    return out;
  }

  function cleanHabits2Journal(j) {
    if (!j || typeof j !== "object" || !Array.isArray(j.habits)) return null;
    var habits = [];
    j.habits.forEach(function (h) {
      if (!h || typeof h !== "object") return;
      var id = String(h.id || "").slice(0, 80);
      if (!id) return;
      var type = h.type === "yesno" || h.type === "number" || h.type === "counter" || h.type === "time" ? h.type : "number";
      var exclude = [];
      if (Array.isArray(h.excludeDays)) {
        h.excludeDays.forEach(function (d) {
          var n = parseInt(d, 10);
          if (n >= 0 && n <= 6 && exclude.indexOf(n) < 0) exclude.push(n);
        });
      }
      var out = Object.assign({}, h, {
        id: id,
        name: String(h.name || "Habit").slice(0, 80),
        type: type,
        step: isFinite(+h.step) ? +h.step : 1,
        category: String(h.category || "general").toLowerCase().slice(0, 40) || "general",
        pinned: !!h.pinned,
        hidden: !!h.hidden,
      });
      if (/^#[0-9a-fA-F]{6}$/.test(String(h.color || ""))) out.color = String(h.color).toLowerCase();
      if (type === "yesno") out.excludeDays = exclude;
      habits.push(out);
    });
    if (!habits.length) return null;
    var cells = {};
    var notes = {};
    if (j.cells && typeof j.cells === "object") {
      Object.keys(j.cells).forEach(function (k) {
        if (typeof j.cells[k] === "number" && isFinite(j.cells[k])) cells[String(k).slice(0, 120)] = j.cells[k];
      });
    }
    if (j.cellNotes && typeof j.cellNotes === "object") {
      Object.keys(j.cellNotes).forEach(function (k) {
        if (typeof j.cellNotes[k] === "string" && j.cellNotes[k].trim()) {
          notes[String(k).slice(0, 120)] = j.cellNotes[k].trim().slice(0, 160);
        }
      });
    }
    var categories = [];
    var seen = {};
    (Array.isArray(j.categories) ? j.categories : []).forEach(function (c) {
      if (!c || c.id == null) return;
      var id = String(c.id).toLowerCase().slice(0, 40);
      if (!id || seen[id]) return;
      seen[id] = true;
      categories.push({ id: id, label: String(c.label || id).slice(0, 40) });
    });
    // v21: Habits 2.0 journal is the full Habit Journal state + goals;
    // keep every field the journal slice keeps so unified backup and
    // restore never silently drop layout, bento, or goals.
    return {
      version: j.version || 2,
      year: typeof j.year === "number" ? j.year : undefined,
      month: typeof j.month === "number" ? j.month : undefined,
      habits: habits,
      cells: cells,
      cellNotes: notes,
      categories: categories,
      categoryFilter: typeof j.categoryFilter === "string" ? j.categoryFilter : undefined,
      todayLayout: j.todayLayout && typeof j.todayLayout === "object" && !Array.isArray(j.todayLayout) ? j.todayLayout : undefined,
      monthLabelWidth: cleanMonthLabelWidth(j.monthLabelWidth),
      squaresAcross: cleanSquaresAcross(j.squaresAcross),
      squaresV117Migrated: !!j.squaresV117Migrated,
      squaresV120Migrated: !!j.squaresV120Migrated,
      categoryColors: cleanColorMap(j.categoryColors),
      categoryStyles: cleanCategoryStyles(j.categoryStyles),
      bento: cleanJournalBento(j.bento),
      todayDismissed: j.todayDismissed && typeof j.todayDismissed === "object" && !Array.isArray(j.todayDismissed) ? j.todayDismissed : undefined,
      dailyPrompt: j.dailyPrompt && typeof j.dailyPrompt === "object" && !Array.isArray(j.dailyPrompt) ? j.dailyPrompt : undefined,
      migratedStepsDefault: !!j.migratedStepsDefault,
      goals: cleanGoals(j.goals),
      goalsUndo: j.goalsUndo && j.goalsUndo.goal ? j.goalsUndo : null,
    };
  }

  function cleanPlotStyle(raw) {
    var out = { colors: {}, maColor: "", lineWidth: 2.2, barOpacity: 1, dotSize: 2, areaOpacity: 0.2, gridlines: true, axes: true, legend: true, yMin: null, yMax: null };
    if (!raw || typeof raw !== "object") return out;
    function hex(v) { v = String(v || "").trim(); return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : ""; }
    if (raw.colors && typeof raw.colors === "object") {
      Object.keys(raw.colors).slice(0, 40).forEach(function (id) {
        var c = hex(raw.colors[id]);
        if (c) out.colors[String(id).slice(0, 80)] = c;
      });
    }
    out.maColor = hex(raw.maColor);
    var lw = parseFloat(raw.lineWidth);
    if (isFinite(lw)) out.lineWidth = Math.min(5, Math.max(1, Math.round(lw * 10) / 10));
    var bo = parseFloat(raw.barOpacity);
    if (isFinite(bo)) out.barOpacity = Math.min(1, Math.max(0, Math.round(bo * 100) / 100));
    var ds = parseFloat(raw.dotSize);
    if (isFinite(ds)) out.dotSize = Math.min(6, Math.max(0, ds));
    var ao = parseFloat(raw.areaOpacity);
    if (isFinite(ao)) out.areaOpacity = Math.min(1, Math.max(0, ao));
    out.gridlines = raw.gridlines !== false;
    out.axes = raw.axes !== false;
    out.legend = raw.legend !== false;
    var ymin = parseFloat(raw.yMin); out.yMin = isFinite(ymin) ? ymin : null;
    var ymax = parseFloat(raw.yMax); out.yMax = isFinite(ymax) ? ymax : null;
    return out;
  }

  function cleanHabits2Plot(p) {
    if (!p || typeof p !== "object") return null;
    var id = String(p.id || "").slice(0, 40);
    if (!id) return null;
    var charts = { line: 1, bar: 1, area: 1, scatter: 1, heatmap: 1, dow: 1, cumulative: 1, rolling: 1, "stacked-bar": 1, "grouped-bar": 1 };
    var ids = [];
    (Array.isArray(p.habitIds) ? p.habitIds : []).forEach(function (hid) {
      hid = String(hid || "").slice(0, 80);
      if (hid && ids.indexOf(hid) < 0 && ids.length < 40) ids.push(hid);
    });
    var goal = parseFloat(p.goal);
    return {
      id: id,
      name: String(p.name || "Plot").slice(0, 60),
      habitIds: ids,
      categoryId: String(p.categoryId || "").slice(0, 40),
      chart: charts[p.chart] ? p.chart : "line",
      range: { "7": 1, "30": 1, "90": 1, "365": 1, ytd: 1, all: 1, custom: 1, global: 1 }[p.range] ? p.range : "30",
      rangeOwn: !!p.rangeOwn,
      from: String(p.from || "").slice(0, 10),
      to: String(p.to || "").slice(0, 10),
      bucket: p.bucket === "week" || p.bucket === "month" ? p.bucket : "day",
      agg: p.agg === "sum" || p.agg === "pct" ? p.agg : "avg",
      smooth: !!p.smooth,
      ma5: !!p.ma5, ma15: !!p.ma15, ma30: !!p.ma30,
      hideDaily: !!p.hideDaily,
      scale: p.scale === "pct" || p.scale === "raw" ? p.scale : "auto",
      goal: isFinite(goal) ? goal : null,
      compare: !!p.compare,
      stacked: !!p.stacked,
      yearLayout: ["weekdays","months","calendar"].indexOf(p.yearLayout) >= 0 ? p.yearLayout : "",
      isolate: String(p.isolate || "").slice(0, 80),
      pinned: !!p.pinned,
      style: cleanPlotStyle(p.style),
    };
  }


  function cleanMonthLabelWidth(raw) {
    var n = typeof raw === "number" ? raw : parseFloat(raw);
    if (!isFinite(n)) return 96;
    return Math.max(64, Math.min(160, Math.round(n)));
  }
  function cleanSquaresAcross(raw) { var n = parseInt(raw, 10); return n === 3 || n === 4 || n === 5 ? n : 5; }

  function cleanCategoryStyles(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).slice(0, 60).forEach(function (id) {
      var v = raw[id]; if (!v || typeof v !== "object") return;
      var e = {};
      if (/^#[0-9a-fA-F]{6}$/.test(String(v.color || ""))) e.color = String(v.color).toLowerCase();
      if (["solid","dashed","double","none"].indexOf(v.border) >= 0) e.border = v.border;
      if (["solid","stripes"].indexOf(v.bg) >= 0) e.bg = v.bg;
      if (isFinite(v.opacity)) e.opacity = Math.min(0.85, Math.max(0.03, parseFloat(v.opacity)));
      if (Object.keys(e).length) out[String(id).toLowerCase()] = e;
    });
    return out;
  }
  function cleanColorMap(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).slice(0, 40).forEach(function (id) {
      var v = String(raw[id] || "").trim();
      if (/^#[0-9a-fA-F]{6}$/.test(v)) out[String(id).slice(0, 40)] = v.toLowerCase();
    });
    return out;
  }

  function cleanHiddenToday(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).slice(0, 31).forEach(function (day) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Array.isArray(raw[day])) return;
      var ids = [];
      raw[day].forEach(function (id) {
        id = String(id || "").slice(0, 80);
        if (id && ids.indexOf(id) < 0 && ids.length < 80) ids.push(id);
      });
      if (ids.length) out[day] = ids;
    });
    return out;
  }

  function cleanBentoLayout(raw, defaultHidden) {
    var out = { order: [], width: {}, height: {}, hidden: (defaultHidden || []).slice(), titles: {} };
    raw = raw && typeof raw === "object" ? raw : {};
    (Array.isArray(raw.order) ? raw.order : []).forEach(function (id) {
      id = String(id || "").slice(0, 80);
      if (id && out.order.indexOf(id) < 0 && out.order.length < 120) out.order.push(id);
    });
    if (Array.isArray(raw.hidden)) {
      out.hidden = [];
      raw.hidden.forEach(function (id) {
        id = String(id || "").slice(0, 80);
        if (id && out.hidden.indexOf(id) < 0 && out.hidden.length < 120) out.hidden.push(id);
      });
    }
    ["width", "height"].forEach(function (k) {
      if (raw[k] && typeof raw[k] === "object") Object.keys(raw[k]).slice(0, 120).forEach(function (id) {
        var v = parseInt(raw[k][id], 10);
        if (k === "width" ? (v === 1 || v === 2) : (v >= 1 && v <= 3)) out[k][String(id).slice(0, 80)] = v;
      });
    });
    // v180: custom Bento tile names round-trip with the layout.
    if (raw.titles && typeof raw.titles === "object") {
      Object.keys(raw.titles).slice(0, 120).forEach(function (id) {
        var t = String(raw.titles[id] || "").trim().slice(0, 60);
        if (t) out.titles[String(id).slice(0, 80)] = t;
      });
    }
    return out;
  }

  function cleanJournalBento(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
    var plots = [];
    (Array.isArray(raw.plots) ? raw.plots : []).forEach(function (p) {
      var clean = cleanHabits2Plot(p);
      if (clean && plots.length < 40) plots.push(clean);
    });
    var ranges = { "7": 1, "30": 1, "90": 1, "365": 1, ytd: 1 };
    var habitStyles = {};
    if (raw.habitStyles && typeof raw.habitStyles === "object") {
      Object.keys(raw.habitStyles).slice(0, 120).forEach(function (hid) {
        var rawStyle = raw.habitStyles[hid];
        if (!rawStyle || typeof rawStyle !== "object") return;
        var clean = cleanHabits2Plot(Object.assign({}, rawStyle, { id: "habit:" + hid, habitIds: [hid] }));
        if (clean) habitStyles[String(hid).slice(0, 80)] = {
          chart: clean.chart, range: clean.range, agg: clean.agg, scale: clean.scale,
          stacked: clean.stacked, yearLayout: clean.yearLayout, isolate: clean.isolate,
          ma5: clean.ma5, ma15: clean.ma15, ma30: clean.ma30,
          hideDaily: clean.hideDaily, style: clean.style,
        };
      });
    }
    var last7Ids = null;
    if (Array.isArray(raw.last7Ids)) {
      last7Ids = [];
      raw.last7Ids.forEach(function (id) {
        id = String(id || "").slice(0, 80);
        if (id && last7Ids.indexOf(id) < 0 && last7Ids.length < 80) last7Ids.push(id);
      });
    }
    var donuts = [];
    (Array.isArray(raw.donuts) ? raw.donuts : []).slice(0, 8).forEach(function (d, i) {
      if (!d || typeof d !== "object") return;
      var ids = [];
      (Array.isArray(d.habitIds) ? d.habitIds : []).forEach(function (id) {
        id = String(id || "").slice(0, 80);
        if (id && ids.indexOf(id) < 0 && ids.length < 40) ids.push(id);
      });
      donuts.push({
        id: String(d.id || (i ? "donut" + (i + 1) : "donut")).slice(0, 40),
        title: String(d.title || "").slice(0, 60),
        source: d.source === "habits" ? "habits" : "categories",
        habitIds: ids,
        metric: d.metric === "raw" ? "raw" : "logged",
        range: ["7", "30", "90", "global"].indexOf(String(d.range)) >= 0 ? String(d.range) : "global",
      });
    });
    var widgets = [];
    (Array.isArray(raw.widgets) ? raw.widgets : []).forEach(function (id) {
      id = String(id || "").slice(0, 40);
      if (id && widgets.indexOf(id) < 0 && widgets.length < 20) widgets.push(id);
    });
    // v177: Compare plots pinned to Bento round-trip with the journal slice.
    var compareCards = [];
    (Array.isArray(raw.compareCards) ? raw.compareCards : []).forEach(function (c) {
      if (!c || typeof c !== "object" || compareCards.length >= 20) return;
      var cid = String(c.id || "").slice(0, 40);
      if (!cid || compareCards.some(function (x) { return x.id === cid; })) return;
      var sel = [];
      (Array.isArray(c.sel) ? c.sel : []).forEach(function (id) {
        id = String(id || "").slice(0, 80);
        if (id && sel.indexOf(id) < 0 && sel.length < 40) sel.push(id);
      });
      var scale = {};
      if (c.scale && typeof c.scale === "object") Object.keys(c.scale).slice(0, 40).forEach(function (k) {
        scale[String(k).slice(0, 80)] = c.scale[k] === "pct" ? "pct" : "raw";
      });
      var crange = parseInt(c.range, 10);
      compareCards.push({
        id: cid, sel: sel,
        mode: ["scatter", "bars", "stackbars", "stackarea", "lines"].indexOf(c.mode) >= 0 ? c.mode : "lines",
        range: [-1, 0, 30, 90, 365].indexOf(crange) >= 0 ? crange : 90,
        scale: scale,
      });
    });
    // v183: Compare history round-trips with the journal slice too.
    var compareHistory = [];
    var histSeen = {};
    (Array.isArray(raw.compareHistory) ? raw.compareHistory : []).forEach(function (c) {
      if (!c || typeof c !== "object" || compareHistory.length >= 30) return;
      var sel = [];
      (Array.isArray(c.sel) ? c.sel : []).forEach(function (id) {
        id = String(id || "").slice(0, 80);
        if (id && sel.indexOf(id) < 0 && sel.length < 40) sel.push(id);
      });
      if (!sel.length) return;
      var scale = {};
      sel.forEach(function (id) { scale[id] = c.scale && c.scale[id] === "pct" ? "pct" : "raw"; });
      var mode = ["scatter", "bars", "stackbars", "stackarea", "lines"].indexOf(c.mode) >= 0 ? c.mode : "lines";
      var crange = parseInt(c.range, 10);
      var range = [-1, 0, 30, 90, 365].indexOf(crange) >= 0 ? crange : 90;
      var sig = JSON.stringify([sel, mode, range, scale]);
      if (histSeen[sig]) return; histSeen[sig] = 1;
      var at = parseInt(c.updatedAt, 10);
      compareHistory.push({ id: String(c.id || "hist").slice(0, 40), sel: sel, mode: mode,
        range: range, scale: scale, updatedAt: isFinite(at) && at > 0 ? at : 0 });
    });
    return {
      plots: plots,
      compareCards: compareCards,
      compareHistory: compareHistory,
      compareMigrated: !!raw.compareMigrated,
      widgets: widgets,
      range: ranges[raw.range] ? raw.range : "30",
      layout: cleanBentoLayout(raw.layout, []),
      habitStyles: habitStyles,
      overlayV118: raw.overlayV118 === true,
      dailyCollapsed: !!raw.dailyCollapsed,
      last7Ids: last7Ids,
      donuts: donuts,
    };
  }

  function cleanHabits2(slice) {
    if (!slice || typeof slice !== "object") return null;
    if (slice.app !== "habits-2" && !slice.settings && !slice.journal && !slice.plots) return null;
    var plots = [];
    (Array.isArray(slice.plots) ? slice.plots : []).forEach(function (p) {
      var clean = cleanHabits2Plot(p);
      if (clean && plots.length < 40) plots.push(clean);
    });
    var settings = slice.settings && typeof slice.settings === "object" ? slice.settings : {};
    var openGroups = {};
    if (slice.openGroups && typeof slice.openGroups === "object") {
      Object.keys(slice.openGroups).forEach(function (k) { openGroups[String(k).slice(0, 40)] = !!slice.openGroups[k]; });
    }
    var expanded = [];
    (Array.isArray(slice.expanded) ? slice.expanded : []).forEach(function (id) {
      id = String(id || "").slice(0, 80);
      if (id && expanded.length < 80) expanded.push(id);
    });
    var themes = { lab: 1, current: 1, ink: 1, night: 1, field: 1 };
    var ranges = { "7": 1, "30": 1, "90": 1, "365": 1, all: 1 };
    var sorts = { category: 1, name: 1, streak: 1, pct: 1 };
    var cats = {};
    if (settings.categories && typeof settings.categories === "object") {
      Object.keys(settings.categories).forEach(function (k) {
        if (settings.categories[k] === false) cats[String(k).slice(0, 40)] = false;
      });
    }
    return {
      version: 1,
      app: "habits-2",
      updatedAt: typeof slice.updatedAt === "string" ? slice.updatedAt : "",
      settings: {
        theme: themes[settings.theme] ? settings.theme : "lab",
        density: settings.density === "ultra" ? "ultra" : "compact",
        weekStart: settings.weekStart === 1 || settings.weekStart === "1" ? 1 : 0,
        defaultRange: ranges[settings.defaultRange] ? settings.defaultRange : "30",
        showHidden: !!settings.showHidden,
        showNotes: settings.showNotes !== false,
        numberFormat: settings.numberFormat === "full" ? "full" : "compact",
        sort: sorts[settings.sort] ? settings.sort : "category",
        categories: cats,
        view: settings.view === "rows" || settings.view === "plots" ? settings.view : "bento",
      },
      plots: plots,
      plotStyles: (function () {
        var out = {};
        if (slice.plotStyles && typeof slice.plotStyles === "object") {
          Object.keys(slice.plotStyles).slice(0, 80).forEach(function (k) { out[String(k).slice(0, 80)] = cleanPlotStyle(slice.plotStyles[k]); });
        }
        return out;
      })(),
      openGroups: openGroups,
      expanded: expanded,
      quickAdds: (function () {
        var out = [];
        (Array.isArray(slice.quickAdds) ? slice.quickAdds : []).forEach(function (q) {
          if (!q || typeof q !== "object" || out.length >= 12) return;
          var ids = (Array.isArray(q.habitIds) ? q.habitIds : []).map(function (x) { return String(x || "").slice(0, 80); }).filter(Boolean).slice(0, 2);
          if (ids.length) out.push({ id: String(q.id || "").slice(0, 40), habitIds: ids });
        });
        return out;
      })(),
      bentoLayout: (function () {
        var out = { order: [], width: {}, height: {}, hidden: ["tile:habits", "tile:today", "tile:streak", "tile:logged", "tile:dow", "tile:recent"] };
        var raw = slice.bentoLayout && typeof slice.bentoLayout === "object" ? slice.bentoLayout : {};
        (Array.isArray(raw.order) ? raw.order : []).forEach(function (id) {
          id = String(id || "").slice(0, 80);
          if (id && out.order.indexOf(id) < 0 && out.order.length < 120) out.order.push(id);
        });
        if (Array.isArray(raw.hidden)) {
          out.hidden = [];
          raw.hidden.forEach(function (id) {
            id = String(id || "").slice(0, 80);
            if (id && out.hidden.indexOf(id) < 0 && out.hidden.length < 120) out.hidden.push(id);
          });
        }
        ["width", "height"].forEach(function (k) {
          if (raw[k] && typeof raw[k] === "object") Object.keys(raw[k]).slice(0, 120).forEach(function (id) {
            var v = parseInt(raw[k][id], 10);
            if (k === "width" ? (v === 1 || v === 2) : (v >= 1 && v <= 3)) out[k][String(id).slice(0, 80)] = v;
          });
        });
        return out;
      })(),
      groupColors: cleanColorMap(slice.groupColors),
      hiddenToday: cleanHiddenToday(slice.hiddenToday),
      journal: cleanHabits2Journal(slice.journal),
    };
  }

  var APP_REGISTRY = {
    "philly-buffets": {
      storageKey: "philly-buffets-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("philly-buffets-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.favs)) return null;
          return { version: 1, favs: p.favs.filter(function (x) { return typeof x === "string"; }) };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.favs)) return false;
        return writeKey("philly-buffets-v1", JSON.stringify({ version: 1, favs: slice.favs.filter(function (x) { return typeof x === "string"; }) }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.format !== FORMAT && Array.isArray(obj.favs));
      },
      summarize: function (slice) {
        var n = slice && slice.favs ? slice.favs.length : 0;
        return n + " favorite" + (n === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var seen = {};
        var favs = (existing.favs || []).concat(incoming.favs || []).filter(function (id) {
          if (seen[id]) return false;
          seen[id] = 1;
          return true;
        });
        return { version: 1, favs: favs };
      },
    },
    "honeymoon-directory": {
      storageKey: "honeymoon-directory-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("honeymoon-directory-v1");
        if (!raw) return null;
        try { var p = JSON.parse(raw); return p && typeof p === "object" ? p : null; } catch (e) { return null; }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        return writeKey("honeymoon-directory-v1", JSON.stringify(slice));
      },
      isLegacy: function (obj) { return !!(obj && obj.notes && obj.favorites && obj.format !== FORMAT); },
      summarize: function (slice) {
        var n = slice && Array.isArray(slice.favorites) ? slice.favorites.length : 0;
        var r = slice && Array.isArray(slice.reviewed) ? slice.reviewed.length : 0;
        return n + " favorites, " + r + " reviewed";
      },
    },
    "mathoose-modeler": {
      storageKey: "mathoose-modeler-v1",
      legacyKeys: ["printer-live-drawers-v1", "mathoose-modeler-drawers-v1"],
      readSlice: function () {
        var raw = readKey("mathoose-modeler-v1");
        var drawersRaw = readKey("mathoose-modeler-drawers-v1") || readKey("printer-live-drawers-v1");
        if (!raw && !drawersRaw) return null;
        try {
          var projects = raw ? JSON.parse(raw) : {};
          var drawers = drawersRaw ? JSON.parse(drawersRaw) : {};
          if (!projects || typeof projects !== "object" || Array.isArray(projects)) projects = {};
          if (!drawers || typeof drawers !== "object" || Array.isArray(drawers)) drawers = {};
          return {
            version: 1,
            favs: Array.isArray(projects.favs) ? projects.favs : [],
            notes: projects.notes && typeof projects.notes === "object" && !Array.isArray(projects.notes) ? projects.notes : {},
            added: Array.isArray(projects.added) ? projects.added : [],
            activeId: drawers.activeId || (Array.isArray(drawers.drawers) && drawers.drawers[0] && drawers.drawers[0].id) || "",
            drawers: Array.isArray(drawers.drawers) ? drawers.drawers : [],
            library: Array.isArray(drawers.library) ? drawers.library : [],
            settings: drawers.settings && typeof drawers.settings === "object" ? drawers.settings : { hStep: 10 }
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        var ok = true;
        ok = writeKey("mathoose-modeler-v1", JSON.stringify({
          favs: Array.isArray(slice.favs) ? slice.favs : [],
          notes: slice.notes && typeof slice.notes === "object" && !Array.isArray(slice.notes) ? slice.notes : {},
          added: Array.isArray(slice.added) ? slice.added : []
        })) && ok;
        if (Array.isArray(slice.drawers)) ok = writeKey("mathoose-modeler-drawers-v1", JSON.stringify({
          version: 1, app: "mathoose-modeler",
          activeId: slice.activeId || (slice.drawers[0] && slice.drawers[0].id) || "",
          drawers: slice.drawers,
          library: Array.isArray(slice.library) ? slice.library : [],
          settings: slice.settings && typeof slice.settings === "object" ? slice.settings : { hStep: 10 }
        })) && ok;
        return ok;
      },
      isLegacy: function (obj) {
        return !!(obj && (obj.app === "mathoose-modeler" || obj.app === "printer-live") && Array.isArray(obj.drawers) && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var n = slice && Array.isArray(slice.drawers) ? slice.drawers.length : 0;
        return n + " drawer" + (n === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var map = {};
        (Array.isArray(existing.drawers) ? existing.drawers : []).forEach(function (row) { if (row && row.id) map[row.id] = row; });
        (Array.isArray(incoming.drawers) ? incoming.drawers : []).forEach(function (row) { if (row && row.id) map[row.id] = row; });
        var drawers = Object.keys(map).map(function (id) { return map[id]; });
        return {
          version: 1,
          favs: Array.isArray(incoming.favs) ? incoming.favs : (existing.favs || []),
          notes: incoming.notes && typeof incoming.notes === "object" ? incoming.notes : (existing.notes || {}),
          added: Array.isArray(incoming.added) ? incoming.added : (existing.added || []),
          activeId: incoming.activeId || existing.activeId,
          drawers: drawers,
          library: Array.isArray(incoming.library) ? incoming.library : (existing.library || []),
          settings: incoming.settings || existing.settings
        };
      },
    },
    "democracy-now": {
      storageKey: "democracy-now-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("democracy-now-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object" || !Array.isArray(p.watched)) return null;
          var noShow = dnDates(p.noShow);
          var blocked = {};
          noShow.forEach(function (d) { blocked[d] = true; });
          var watched = dnDates(p.watched).filter(function (d) { return !blocked[d]; });
          var start = typeof p.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) ? p.startDate : "2022-02-24";
          if (!watched.length && !noShow.length && start === "2022-02-24") return null;
          return { version: 1, startDate: start, watched: watched, noShow: noShow };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object" || !Array.isArray(slice.watched)) return false;
        var noShow = dnDates(slice.noShow);
        var blocked = {};
        noShow.forEach(function (d) { blocked[d] = true; });
        var watched = dnDates(slice.watched).filter(function (d) { return !blocked[d]; });
        var start = typeof slice.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(slice.startDate) ? slice.startDate : "2022-02-24";
        return writeKey("democracy-now-v1", JSON.stringify({
          version: 1,
          app: "democracy-now",
          startDate: start,
          watched: watched,
          noShow: noShow,
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.app === "democracy-now" && Array.isArray(obj.watched) && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var n = slice && slice.watched ? slice.watched.length : 0;
        return n + " watched";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var noShow = dnDates((existing.noShow || []).concat(incoming.noShow || []));
        var blocked = {};
        noShow.forEach(function (d) { blocked[d] = true; });
        var watched = dnDates((existing.watched || []).concat(incoming.watched || [])).filter(function (d) {
          return !blocked[d];
        });
        var start = existing.startDate && incoming.startDate
          ? (existing.startDate < incoming.startDate ? existing.startDate : incoming.startDate)
          : (existing.startDate || incoming.startDate || "2022-02-24");
        return { version: 1, startDate: start, watched: watched, noShow: noShow };
      },
    },
    "media-catch-up": {
      storageKey: "media-catch-up-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("media-catch-up-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object") return null;
          var rows = p.rows && typeof p.rows === "object" ? p.rows : {};
          var series = p.series && typeof p.series === "object" ? p.series : {};
          if (!Object.keys(rows).length && !Object.keys(series).length) return null;
          return {
            version: 1,
            showArchived: !!p.showArchived,
            filters: p.filters && typeof p.filters === "object" ? p.filters : {},
            rows: rows,
            series: series,
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object" || !slice.rows) return false;
        return writeKey("media-catch-up-v1", JSON.stringify({
          version: 1,
          app: "media-catch-up",
          showArchived: !!slice.showArchived,
          filters: slice.filters && typeof slice.filters === "object" ? slice.filters : {},
          rows: slice.rows,
          series: slice.series && typeof slice.series === "object" ? slice.series : {},
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.app === "media-catch-up" && obj.rows && typeof obj.rows === "object" && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var n = slice && slice.rows ? Object.keys(slice.rows).length : 0;
        return n + " marked";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        function timeOf(entry) { return Date.parse(entry && entry.at) || 0; }
        function pick(current, next) {
          if (!current) return next;
          if (!next) return current;
          var left = timeOf(current);
          var right = timeOf(next);
          if (!left && !right) return next;
          return right >= left ? next : current;
        }
        var rows = Object.assign({}, existing.rows || {});
        Object.keys(incoming.rows || {}).forEach(function (id) {
          rows[id] = pick(existing.rows && existing.rows[id], incoming.rows[id]);
        });
        var series = Object.assign({}, existing.series || {});
        Object.keys(incoming.series || {}).forEach(function (id) {
          series[id] = pick(existing.series && existing.series[id], incoming.series[id]);
        });
        return {
          version: 1,
          showArchived: !!incoming.showArchived,
          filters: incoming.filters || existing.filters || {},
          rows: rows,
          series: series,
        };
      },
    },
    "habit-journal": {
      storageKey: "habit-journal-v2",
      legacyKeys: ["habit-journal-v1"],
      readSlice: function () {
        var raw = readKey("habit-journal-v2") || readKey("habit-journal-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.habits)) return null;
          return {
            version: p.version || 2,
            year: p.year,
            month: p.month,
            habits: p.habits,
            cells: p.cells || {},
            cellNotes: p.cellNotes || {},
            categories: Array.isArray(p.categories) ? p.categories : undefined,
            categoryFilter: typeof p.categoryFilter === "string" ? p.categoryFilter : undefined,
            todayLayout: p.todayLayout && typeof p.todayLayout === "object" && !Array.isArray(p.todayLayout) ? p.todayLayout : undefined,
            monthLabelWidth: cleanMonthLabelWidth(p.monthLabelWidth),
            squaresAcross: cleanSquaresAcross(p.squaresAcross),
            squaresV117Migrated: !!p.squaresV117Migrated,
            squaresV120Migrated: !!p.squaresV120Migrated,
            categoryColors: cleanColorMap(p.categoryColors),
            categoryStyles: cleanCategoryStyles(p.categoryStyles),
            bento: cleanJournalBento(p.bento),
            todayDismissed: p.todayDismissed && typeof p.todayDismissed === "object" && !Array.isArray(p.todayDismissed) ? p.todayDismissed : undefined,
            dailyPrompt: p.dailyPrompt && typeof p.dailyPrompt === "object" && !Array.isArray(p.dailyPrompt) ? p.dailyPrompt : undefined,
            migratedStepsDefault: !!p.migratedStepsDefault,
            goals: cleanGoals(p.goals),
            goalsUndo: p.goalsUndo && p.goalsUndo.goal ? p.goalsUndo : null,
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.habits)) return false;
        var out = {
          version: 2,
          year: typeof slice.year === "number" ? slice.year : new Date().getFullYear(),
          month: typeof slice.month === "number" ? slice.month : new Date().getMonth(),
          habits: slice.habits,
          cells: slice.cells || {},
          cellNotes: slice.cellNotes || {},
        };
        if (Array.isArray(slice.categories) && slice.categories.length) {
          out.categories = slice.categories;
        }
        if (typeof slice.categoryFilter === "string") {
          out.categoryFilter = slice.categoryFilter;
        }
        if (slice.todayLayout && typeof slice.todayLayout === "object" && !Array.isArray(slice.todayLayout)) {
          out.todayLayout = slice.todayLayout;
        }
        out.monthLabelWidth = cleanMonthLabelWidth(slice.monthLabelWidth);
        out.squaresAcross = cleanSquaresAcross(slice.squaresAcross);
        out.squaresV117Migrated = !!slice.squaresV117Migrated;
        out.squaresV120Migrated = !!slice.squaresV120Migrated;
        out.categoryColors = cleanColorMap(slice.categoryColors);
        out.categoryStyles = cleanCategoryStyles(slice.categoryStyles);
        var cleanBento = cleanJournalBento(slice.bento);
        if (cleanBento) out.bento = cleanBento;
        if (slice.todayDismissed && typeof slice.todayDismissed === "object") out.todayDismissed = slice.todayDismissed;
        if (slice.dailyPrompt && typeof slice.dailyPrompt === "object") out.dailyPrompt = slice.dailyPrompt;
        out.migratedStepsDefault = !!slice.migratedStepsDefault;
        out.goals = cleanGoals(slice.goals);
        out.goalsUndo = slice.goalsUndo && slice.goalsUndo.goal ? slice.goalsUndo : null;
        return writeKey("habit-journal-v2", JSON.stringify(out));
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.habits) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var marks = slice.cells ? Object.keys(slice.cells).length : 0;
        return (slice.habits ? slice.habits.length : 0) + " habits, " + marks + " marks";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = {
          version: 2,
          year: typeof existing.year === "number" ? existing.year : new Date().getFullYear(),
          month: typeof existing.month === "number" ? existing.month : new Date().getMonth(),
          habits: (existing.habits || []).slice(),
          cells: Object.assign({}, existing.cells || {}),
          cellNotes: Object.assign({}, existing.cellNotes || {}),
          categories: (existing.categories || []).slice(),
          categoryFilter: existing.categoryFilter || "all",
          todayLayout: incoming.todayLayout && typeof incoming.todayLayout === "object" ? incoming.todayLayout : existing.todayLayout,
          monthLabelWidth: typeof incoming.monthLabelWidth === "number" ? cleanMonthLabelWidth(incoming.monthLabelWidth) : cleanMonthLabelWidth(existing.monthLabelWidth),
          squaresAcross: incoming.squaresAcross != null ? cleanSquaresAcross(incoming.squaresAcross) : cleanSquaresAcross(existing.squaresAcross),
          squaresV117Migrated: !!(incoming.squaresV117Migrated || existing.squaresV117Migrated),
          squaresV120Migrated: !!(incoming.squaresV120Migrated || existing.squaresV120Migrated),
          categoryColors: Object.assign({}, cleanColorMap(existing.categoryColors), cleanColorMap(incoming.categoryColors)),
          categoryStyles: Object.assign({}, cleanCategoryStyles(existing.categoryStyles), cleanCategoryStyles(incoming.categoryStyles)),
          todayDismissed: incoming.todayDismissed && typeof incoming.todayDismissed === "object" ? incoming.todayDismissed : existing.todayDismissed,
          dailyPrompt: incoming.dailyPrompt && typeof incoming.dailyPrompt === "object" ? incoming.dailyPrompt : existing.dailyPrompt,
          migratedStepsDefault: !!(existing.migratedStepsDefault || incoming.migratedStepsDefault),
          goals: (function () {
            var byId = {};
            cleanGoals(existing.goals).forEach(function (g) { byId[g.id] = g; });
            cleanGoals(incoming.goals).forEach(function (g) { byId[g.id] = g; });
            return cleanGoals(Object.keys(byId).map(function (k) { return byId[k]; }));
          })(),
          goalsUndo: incoming.goalsUndo && incoming.goalsUndo.goal ? incoming.goalsUndo : (existing.goalsUndo || null),
          bento: cleanJournalBento(incoming.bento) || cleanJournalBento(existing.bento),
        };
        var habitIds = {};
        out.habits.forEach(function (h) { habitIds[h.id] = true; });
        (incoming.habits || []).forEach(function (h) {
          if (!habitIds[h.id]) {
            out.habits.push(h);
            habitIds[h.id] = true;
          }
        });
        Object.keys(incoming.cells || {}).forEach(function (k) {
          if (!out.cells[k]) out.cells[k] = incoming.cells[k];
        });
        Object.keys(incoming.cellNotes || {}).forEach(function (k) {
          if (!out.cellNotes[k]) out.cellNotes[k] = incoming.cellNotes[k];
        });
        var catIds = {};
        out.categories.forEach(function (c) { catIds[c.id] = true; });
        (incoming.categories || []).forEach(function (c) {
          if (!catIds[c.id]) {
            out.categories.push(c);
            catIds[c.id] = true;
          }
        });
        return out;
      },
    },
    "adhd-task-tracker": {
      storageKey: "adhd-tracker-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("adhd-tracker-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.tasks)) return null;
          return {
            version: p.version || 1,
            tasks: p.tasks,
            lists: p.lists || [],
            categories: p.categories || [],
            activeListId: p.activeListId,
            matrixFilter: p.matrixFilter || "all",
            categoryFilter: p.categoryFilter || "all",
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.tasks)) return false;
        return writeKey(
          "adhd-tracker-v1",
          JSON.stringify({
            version: slice.version || 1,
            tasks: slice.tasks,
            lists: slice.lists || [],
            activeListId: slice.activeListId || "inbox",
            matrixFilter: slice.matrixFilter || "all",
          })
        );
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.tasks) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        return slice.tasks.length + " task" + (slice.tasks.length === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var taskIds = {};
        (existing.tasks || []).forEach(function (t) { taskIds[t.id] = true; });
        var tasks = (existing.tasks || []).slice();
        (incoming.tasks || []).forEach(function (t) {
          if (!taskIds[t.id]) {
            tasks.push(t);
            taskIds[t.id] = true;
          }
        });
        var listIds = {};
        (existing.lists || []).forEach(function (l) { listIds[l.id] = true; });
        var lists = (existing.lists || []).slice();
        (incoming.lists || []).forEach(function (l) {
          if (!listIds[l.id]) {
            lists.push(l);
            listIds[l.id] = true;
          }
        });
        return {
          version: existing.version || 1,
          tasks: tasks,
          lists: lists,
          activeListId: existing.activeListId || "inbox",
          matrixFilter: existing.matrixFilter || "all",
        };
      },
    },
    "aruba-packing": {
      storageKey: "aruba-pack-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("aruba-pack-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p.items !== "object") return null;
          return sanitizeArubaSlice(p);
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice.items !== "object") return false;
        return writeKey("aruba-pack-v1", JSON.stringify(sanitizeArubaSlice(slice)));
      },
      isLegacy: function (obj) {
        return obj && typeof obj.items === "object" && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var outfits = Array.isArray(slice.outfits) ? slice.outfits.length : 0;
        var trips = Array.isArray(slice.trips) ? slice.trips.length : 0;
        var bins = Array.isArray(slice.storageBins) ? slice.storageBins.length : 0;
        var items = Object.keys(slice.items || {}).length;
        return items + " categor" + (items === 1 ? "y" : "ies") + ", " + outfits + " outfit" + (outfits === 1 ? "" : "s") + ", " + trips + " trip" + (trips === 1 ? "" : "s") + ", " + bins + " storage bin" + (bins === 1 ? "" : "s") + " (no photos)";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = sanitizeArubaSlice(existing);
        var inc = sanitizeArubaSlice(incoming);
        Object.keys(inc.items || {}).forEach(function (id) {
          if (!out.items[id]) out.items[id] = inc.items[id];
        });
        (inc.removed || []).forEach(function (id) {
          if (out.removed.indexOf(id) < 0) out.removed.push(id);
        });
        var outfitIds = {};
        (out.outfits || []).forEach(function (o) { if (o && o.id) outfitIds[o.id] = true; });
        (inc.outfits || []).forEach(function (o) {
          if (o && o.id && !outfitIds[o.id]) out.outfits.push(o);
        });
        var tripIds = {};
        (out.trips || []).forEach(function (t) { if (t && t.id) tripIds[t.id] = true; });
        (inc.trips || []).forEach(function (t) {
          if (t && t.id && !tripIds[t.id]) out.trips.push(t);
        });
        (inc.closet || []).forEach(function (id) {
          if (out.closet.indexOf(id) < 0) out.closet.push(id);
        });
        (inc.customWardrobeCategories || []).forEach(function (c) {
          if (!out.customWardrobeCategories.some(function (x) { return x === c || (x && c && x.id === c.id); })) {
            out.customWardrobeCategories.push(c);
          }
        });
        Object.keys(inc.randomizerPool || {}).forEach(function (k) {
          if (!out.randomizerPool[k]) out.randomizerPool[k] = inc.randomizerPool[k];
        });
        var binIds = {};
        (out.storageBins || []).forEach(function (b) { if (b && b.id) binIds[b.id] = true; });
        (inc.storageBins || []).forEach(function (b) {
          if (b && b.id && !binIds[b.id]) out.storageBins.push(b);
        });
        return out;
      },
    },
    "meal-menu": {
      storageKey: "meal-menu-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("meal-menu-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.entries)) return null;
          return p;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.entries)) return false;
        return writeKey("meal-menu-v1", JSON.stringify(slice));
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.entries) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var n = slice.entries ? slice.entries.length : 0;
        var fav = slice.entries ? slice.entries.filter(function (e) { return e.favorite; }).length : 0;
        return n + " meal" + (n === 1 ? "" : "s") + (fav ? ", " + fav + " favorites" : "");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = Object.assign({}, existing);
        out.entries = (existing.entries || []).slice();
        out.tags = (existing.tags || []).slice();
        out.categories = (existing.categories || []).slice();
        out.mealLog = (existing.mealLog || []).slice();
        out.entryPhotos = Object.assign({}, existing.entryPhotos || {});
        var entryIds = {};
        out.entries.forEach(function (e) { if (e && e.id) entryIds[e.id] = true; });
        (incoming.entries || []).forEach(function (e) {
          if (e && e.id && !entryIds[e.id]) {
            out.entries.push(e);
            entryIds[e.id] = true;
          }
        });
        var tagIds = {};
        out.tags.forEach(function (t) { if (t && t.id) tagIds[t.id] = true; });
        (incoming.tags || []).forEach(function (t) {
          if (t && t.id && !tagIds[t.id]) out.tags.push(t);
        });
        var catIds = {};
        out.categories.forEach(function (c) { if (c && c.id) catIds[c.id] = true; });
        (incoming.categories || []).forEach(function (c) {
          if (c && c.id && !catIds[c.id]) out.categories.push(c);
        });
        var logIds = {};
        out.mealLog.forEach(function (l) { if (l && l.id) logIds[l.id] = true; });
        (incoming.mealLog || []).forEach(function (l) {
          if (l && l.id && !logIds[l.id]) out.mealLog.push(l);
        });
        Object.assign(out.entryPhotos, incoming.entryPhotos || {});
        return out;
      },
    },
    "philly-dates": {
      storageKey: "philly-dates-v2",
      legacyKeys: ["philly-hh-app-v1"],
      readSlice: function () {
        var raw = readKey("philly-dates-v2") || readKey("philly-hh-app-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object") return null;
          return p;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        return writeKey("philly-dates-v2", JSON.stringify(slice));
      },
      isLegacy: function (obj) {
        if (!obj || obj.format === FORMAT) return false;
        return (
          Array.isArray(obj.favorites) ||
          (obj.overrides && typeof obj.overrides === "object") ||
          (obj.edits && typeof obj.edits === "object")
        );
      },
      summarize: function (slice) {
        var fav = Array.isArray(slice.favorites) ? slice.favorites.length : 0;
        return fav + " favorite" + (fav === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = Object.assign({}, existing);
        var favSet = {};
        (existing.favorites || []).forEach(function (f) { favSet[f] = true; });
        out.favorites = (existing.favorites || []).slice();
        (incoming.favorites || []).forEach(function (f) {
          if (!favSet[f]) {
            out.favorites.push(f);
            favSet[f] = true;
          }
        });
        out.overrides = Object.assign({}, existing.overrides || {});
        Object.keys(incoming.overrides || {}).forEach(function (k) {
          if (!out.overrides[k]) out.overrides[k] = incoming.overrides[k];
        });
        out.edits = Object.assign({}, existing.edits || {});
        Object.keys(incoming.edits || {}).forEach(function (k) {
          if (!out.edits[k]) out.edits[k] = incoming.edits[k];
        });
        out.menuPhotos = Object.assign({}, existing.menuPhotos || {}, incoming.menuPhotos || {});
        return out;
      },
    },
    "dont-forget": {
      storageKey: "dont-forget-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("dont-forget-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.items)) return null;
          return p;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.items)) return false;
        return writeKey("dont-forget-v1", JSON.stringify(slice));
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.items) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var n = slice.items ? slice.items.length : 0;
        return n + " item" + (n === 1 ? "" : "s") + " (no photos)";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var itemIds = {};
        (existing.items || []).forEach(function (it) { itemIds[it.id] = true; });
        var items = (existing.items || []).slice();
        (incoming.items || []).forEach(function (it) {
          if (!itemIds[it.id]) {
            items.push(it);
            itemIds[it.id] = true;
          }
        });
        return { version: 1, items: items };
      },
    },
    "process-guide": {
      storageKey: "process-guide-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("process-guide-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.processes)) return null;
          return { version: p.version || 1, processes: p.processes };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.processes)) return false;
        return writeKey(
          "process-guide-v1",
          JSON.stringify({ version: slice.version || 1, processes: slice.processes })
        );
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.processes) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var n = slice.processes ? slice.processes.length : 0;
        return n + " process" + (n === 1 ? "" : "es") + " (no photos)";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = { version: 1, processes: (existing.processes || []).slice() };
        var ids = {};
        out.processes.forEach(function (p) { ids[p.id] = true; });
        (incoming.processes || []).forEach(function (p) {
          if (!p) return;
          if (ids[p.id]) {
            var copy = JSON.parse(JSON.stringify(p));
            copy.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
            out.processes.push(copy);
            ids[copy.id] = true;
          } else {
            out.processes.push(p);
            ids[p.id] = true;
          }
        });
        return out;
      },
    },
    "media-shelf": {
      storageKey: "media-shelf-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("media-shelf-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.shows) || !Array.isArray(p.books)) return null;
          return {
            version: p.version || 2,
            shows: p.shows,
            books: p.books,
            reminders: Array.isArray(p.reminders) ? p.reminders : [],
            subscriptions: Array.isArray(p.subscriptions) ? p.subscriptions : [],
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.shows) || !Array.isArray(slice.books)) return false;
        return writeKey(
          "media-shelf-v1",
          JSON.stringify({
            version: slice.version || 2,
            shows: slice.shows,
            books: slice.books,
            reminders: Array.isArray(slice.reminders) ? slice.reminders : [],
            subscriptions: Array.isArray(slice.subscriptions) ? slice.subscriptions : [],
          })
        );
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.shows) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var shows = slice.shows ? slice.shows.length : 0;
        var books = slice.books ? slice.books.length : 0;
        return shows + " show" + (shows === 1 ? "" : "s") + ", " + books + " book" + (books === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = {
          version: 2,
          shows: (existing.shows || []).slice(),
          books: (existing.books || []).slice(),
          reminders: (existing.reminders || []).slice(),
          subscriptions: (existing.subscriptions || []).slice(),
        };
        var showIds = {};
        var bookIds = {};
        var remIds = {};
        var subIds = {};
        out.shows.forEach(function (s) { showIds[s.id] = true; });
        out.books.forEach(function (b) { bookIds[b.id] = true; });
        out.reminders.forEach(function (r) { remIds[r.id] = true; });
        out.subscriptions.forEach(function (s) { subIds[s.id] = true; });
        (incoming.shows || []).forEach(function (s) {
          if (!s || showIds[s.id]) return;
          out.shows.push(s);
          showIds[s.id] = true;
        });
        (incoming.books || []).forEach(function (b) {
          if (!b || bookIds[b.id]) return;
          out.books.push(b);
          bookIds[b.id] = true;
        });
        (incoming.reminders || []).forEach(function (r) {
          if (!r || remIds[r.id]) return;
          out.reminders.push(r);
          remIds[r.id] = true;
        });
        (incoming.subscriptions || []).forEach(function (s) {
          if (!s || subIds[s.id]) return;
          out.subscriptions.push(s);
          subIds[s.id] = true;
        });
        return out;
      },
    },
    "shopping-list": {
      storageKey: "shopping-list-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("shopping-list-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.items)) return null;
          return p;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.items)) return false;
        return writeKey("shopping-list-v1", JSON.stringify(slice));
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.items) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var n = slice.items ? slice.items.length : 0;
        return n + " grocery item" + (n === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = {
          version: 1,
          items: (existing.items || []).slice(),
        };
        var ids = {};
        var keys = {};
        out.items.forEach(function (it) {
          ids[it.id] = true;
          keys[(it.text || "").toLowerCase().trim()] = true;
        });
        (incoming.items || []).forEach(function (it) {
          if (!it || !it.text) return;
          var key = String(it.text).toLowerCase().trim();
          if (ids[it.id] || keys[key]) return;
          out.items.push(it);
          ids[it.id] = true;
          keys[key] = true;
        });
        return out;
      },
    },
    "times-tables": {
      storageKey: "times-tables-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("times-tables-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.scores)) return null;
          return p;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.scores)) return false;
        return writeKey("times-tables-v1", JSON.stringify(slice));
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.scores) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var n = slice.scores ? slice.scores.length : 0;
        return n + " saved run" + (n === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = {
          version: 1,
          scores: (existing.scores || []).slice(),
        };
        var ids = {};
        out.scores.forEach(function (s) { ids[s.id] = true; });
        (incoming.scores || []).forEach(function (s) {
          if (!s || !s.id || ids[s.id]) return;
          out.scores.push(s);
          ids[s.id] = true;
        });
        out.scores.sort(function (a, b) {
          return new Date(a.date) - new Date(b.date);
        });
        return out;
      },
    },
    "quick-reader": {
      storageKey: "quick-reader-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("quick-reader-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p.text !== "string") return null;
          return {
            version: 1,
            title: typeof p.title === "string" ? p.title : "",
            sourceUrl: typeof p.sourceUrl === "string" ? p.sourceUrl : "",
            text: p.text,
            wpm: typeof p.wpm === "number" ? p.wpm : 300,
            defaultWpm: typeof p.defaultWpm === "number" ? p.defaultWpm : 300,
            position: typeof p.position === "number" ? p.position : 0,
            updatedAt: p.updatedAt || new Date().toISOString(),
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice.text !== "string") return false;
        return writeKey(
          "quick-reader-v1",
          JSON.stringify({
            version: 1,
            title: typeof slice.title === "string" ? slice.title : "",
            sourceUrl: typeof slice.sourceUrl === "string" ? slice.sourceUrl : "",
            text: slice.text,
            wpm: typeof slice.wpm === "number" ? slice.wpm : 300,
            defaultWpm: typeof slice.defaultWpm === "number" ? slice.defaultWpm : 300,
            position: typeof slice.position === "number" ? slice.position : 0,
            updatedAt: slice.updatedAt || new Date().toISOString(),
          })
        );
      },
      isLegacy: function (obj) {
        return obj && typeof obj.text === "string" && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var text = typeof slice.text === "string" ? slice.text.trim() : "";
        var words = text ? text.split(/\s+/).length : 0;
        return words + " reader word" + (words === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var existingDate = Date.parse(existing.updatedAt || "");
        var incomingDate = Date.parse(incoming.updatedAt || "");
        if (Number.isFinite(incomingDate) && (!Number.isFinite(existingDate) || incomingDate >= existingDate)) {
          return incoming;
        }
        return existing;
      },
    },
    "stitch-grid": {
      storageKey: "stitch-grid-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("stitch-grid-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !p.settings || !p.cells || typeof p.cells !== "object") return null;
          return {
            version: 1,
            name: typeof p.name === "string" ? p.name : "stitch-grid",
            settings: p.settings,
            cells: p.cells,
            savedDesigns: Array.isArray(p.savedDesigns) ? p.savedDesigns : [],
            updatedAt: p.updatedAt || new Date().toISOString(),
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !slice.settings || !slice.cells || typeof slice.cells !== "object") return false;
        return writeKey(
          "stitch-grid-v1",
          JSON.stringify({
            version: 1,
            name: typeof slice.name === "string" ? slice.name : "stitch-grid",
            settings: slice.settings,
            cells: slice.cells,
            savedDesigns: Array.isArray(slice.savedDesigns) ? slice.savedDesigns : [],
            updatedAt: slice.updatedAt || new Date().toISOString(),
          })
        );
      },
      isLegacy: function (obj) {
        return obj && obj.settings && obj.cells && typeof obj.cells === "object" && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var count = slice && slice.cells ? Object.keys(slice.cells).length : 0;
        var settings = slice && slice.settings ? slice.settings : {};
        var saved = slice && Array.isArray(slice.savedDesigns) ? slice.savedDesigns.length : 0;
        var w = settings.width || 0;
        var h = settings.height || 0;
        return count + " stitch" + (count === 1 ? "" : "es") + " on " + w + " x " + h + " grid, " + saved + " saved pattern" + (saved === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var existingDate = Date.parse(existing.updatedAt || "");
        var incomingDate = Date.parse(incoming.updatedAt || "");
        if (Number.isFinite(incomingDate) && (!Number.isFinite(existingDate) || incomingDate >= existingDate)) {
          return incoming;
        }
        return existing;
      },
    },
    "idea-notes": {
      storageKey: "idea-notes-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("idea-notes-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.notes)) return null;
          return {
            version: 1,
            notes: p.notes.filter(function (note) {
              return note && note.id && typeof note.body === "string";
            }).map(function (note) {
              return {
                id: note.id,
                title: typeof note.title === "string" ? note.title : "",
                body: note.body,
                tags: Array.isArray(note.tags) ? note.tags : [],
                createdAt: note.createdAt || new Date().toISOString(),
                updatedAt: note.updatedAt || note.createdAt || new Date().toISOString(),
              };
            }),
            activeNoteId: typeof p.activeNoteId === "string" ? p.activeNoteId : null,
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.notes)) return false;
        return writeKey(
          "idea-notes-v1",
          JSON.stringify({
            version: 1,
            notes: slice.notes.filter(function (note) {
              return note && note.id && typeof note.body === "string";
            }).map(function (note) {
              return {
                id: note.id,
                title: typeof note.title === "string" ? note.title : "",
                body: note.body,
                tags: Array.isArray(note.tags) ? note.tags : [],
                createdAt: note.createdAt || new Date().toISOString(),
                updatedAt: note.updatedAt || note.createdAt || new Date().toISOString(),
              };
            }),
            activeNoteId: typeof slice.activeNoteId === "string" ? slice.activeNoteId : null,
          })
        );
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.notes) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var notes = slice.notes ? slice.notes.length : 0;
        var links = 0;
        (slice.notes || []).forEach(function (note) {
          var matches = String(note.body || "").match(/\[\[[^\]\n]{1,120}\]\]/g);
          links += matches ? matches.length : 0;
        });
        return notes + " idea note" + (notes === 1 ? "" : "s") + ", " + links + " link" + (links === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var notes = (existing.notes || []).slice();
        var ids = {};
        var titles = {};
        function key(title) {
          return String(title || "").replace(/\s+/g, " ").trim().toLowerCase();
        }
        notes.forEach(function (note) {
          if (!note) return;
          ids[note.id] = note;
          if (key(note.title)) titles[key(note.title)] = note;
        });
        (incoming.notes || []).forEach(function (note) {
          if (!note || !note.id || typeof note.body !== "string") return;
          var existingById = ids[note.id];
          var existingByTitle = titles[key(note.title)];
          if (existingById) {
            if (new Date(note.updatedAt) > new Date(existingById.updatedAt)) Object.assign(existingById, note);
            return;
          }
          if (existingByTitle) {
            if (new Date(note.updatedAt) > new Date(existingByTitle.updatedAt)) {
              existingByTitle.body = note.body;
              existingByTitle.tags = Array.isArray(note.tags) ? note.tags : [];
              existingByTitle.updatedAt = note.updatedAt;
            }
            return;
          }
          notes.push(note);
          ids[note.id] = note;
          if (key(note.title)) titles[key(note.title)] = note;
        });
        notes.sort(function (a, b) {
          return new Date(b.updatedAt) - new Date(a.updatedAt);
        });
        return {
          version: 1,
          notes: notes,
          activeNoteId: incoming.activeNoteId || existing.activeNoteId || null,
        };
      },
    },
    "photo-calendar": {
      storageKey: "photo-calendar-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("photo-calendar-v1");
        if (!raw) return null;
        try {
          var slice = JSON.parse(raw);
          return slice && slice.days && typeof slice.days === "object" ? slice : null;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        return !!(slice && slice.days && typeof slice.days === "object") &&
          writeKey("photo-calendar-v1", JSON.stringify({ version: 1, days: slice.days }));
      },
      isLegacy: function (obj) {
        return obj && obj.days && typeof obj.days === "object" && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var days = Object.keys(slice.days || {});
        var photos = days.reduce(function (total, date) {
          return total + (Array.isArray(slice.days[date].photoIds) ? slice.days[date].photoIds.length : 0);
        }, 0);
        return days.length + " journal " + (days.length === 1 ? "day" : "days") +
          ", " + photos + " photo" + (photos === 1 ? "" : "s") + " (no photo files)";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var days = Object.assign({}, existing.days || {});
        Object.keys(incoming.days || {}).forEach(function (date) {
          var current = days[date], candidate = incoming.days[date];
          if (!current || new Date(candidate.updatedAt || 0) > new Date(current.updatedAt || 0)) days[date] = candidate;
        });
        return { version: 1, days: days };
      },
    },
    "things-book": {
      storageKey: "things-book-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("things-book-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.lists)) return null;
          return p;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.lists)) return false;
        return writeKey("things-book-v1", JSON.stringify(slice));
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.lists) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var lists = slice.lists ? slice.lists.length : 0;
        var items = slice.items ? slice.items.length : 0;
        return lists + " list" + (lists === 1 ? "" : "s") + ", " + items + " thing" + (items === 1 ? "" : "s") + " (no photos)";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var listIds = {};
        var tagIds = {};
        var itemIds = {};
        var lists = (existing.lists || []).slice();
        var tags = (existing.tags || []).slice();
        var items = (existing.items || []).slice();
        var tagFilters = Object.assign({}, existing.tagFilters || {});
        lists.forEach(function (l) { listIds[l.id] = true; });
        tags.forEach(function (t) { tagIds[t.id] = true; });
        items.forEach(function (it) { itemIds[it.id] = true; });
        (incoming.lists || []).forEach(function (l) {
          if (!l || !l.id || listIds[l.id]) return;
          lists.push(l);
          listIds[l.id] = true;
        });
        (incoming.tags || []).forEach(function (t) {
          if (!t || !t.id || tagIds[t.id]) return;
          tags.push(t);
          tagIds[t.id] = true;
        });
        (incoming.items || []).forEach(function (it) {
          if (!it || !it.id || itemIds[it.id]) return;
          items.push(it);
          itemIds[it.id] = true;
        });
        Object.keys(incoming.tagFilters || {}).forEach(function (k) {
          if (!tagFilters[k]) tagFilters[k] = incoming.tagFilters[k];
        });
        return {
          version: 1,
          lists: lists,
          tags: tags,
          items: items,
          tagFilters: tagFilters,
        };
      },
    },
    "stride-flow": {
      storageKey: "stride-flow-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("stride-flow-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.goals)) return null;
          return p;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.goals)) return false;
        return writeKey("stride-flow-v1", JSON.stringify(slice));
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.goals) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var goals = slice.goals ? slice.goals.length : 0;
        var blocks = slice.blocks ? slice.blocks.length : 0;
        return goals + " goal" + (goals === 1 ? "" : "s") + ", " + blocks + " block" + (blocks === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        return incoming || existing;
      },
    },
    "draft-board": {
      storageKey: "draft-board-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("draft-board-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || (!Array.isArray(p.starred) && !p.settings)) return null;
          return {
            version: p.version || 2,
            starred: Array.isArray(p.starred)
              ? p.starred.filter(function (id) { return typeof id === "string"; })
              : [],
            settings: p.settings && typeof p.settings === "object" ? p.settings : undefined,
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || (!Array.isArray(slice.starred) && !slice.settings)) return false;
        var out = {
          version: 2,
          starred: Array.isArray(slice.starred)
            ? slice.starred.filter(function (id) { return typeof id === "string"; })
            : [],
        };
        if (slice.settings && typeof slice.settings === "object") out.settings = slice.settings;
        return writeKey("draft-board-v1", JSON.stringify(out));
      },
      isLegacy: function (obj) {
        return obj && (Array.isArray(obj.starred) || obj.settings) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var n = slice.starred ? slice.starred.length : 0;
        var s = slice.settings;
        var league = s && s.teams ? s.teams + "-team · pick " + (s.pick || "?") : "";
        return (league ? league + "; " : "") + n + " starred";
      },
      mergeSlice: function (existing, incoming) {
        var ids = {};
        var out = [];
        function add(list) {
          (list || []).forEach(function (id) {
            if (!id || ids[id]) return;
            ids[id] = true;
            out.push(id);
          });
        }
        add(existing && existing.starred);
        add(incoming && incoming.starred);
        return {
          version: 2,
          starred: out,
          settings: (incoming && incoming.settings) || (existing && existing.settings) || undefined,
        };
      },
    },
    "3d-print": {
      storageKey: "3d-print-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("3d-print-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.items)) return null;
          return {
            version: p.version || 1,
            items: p.items,
            printers: Array.isArray(p.printers) ? p.printers : [],
            timers: Array.isArray(p.timers) ? p.timers : [],
            history: Array.isArray(p.history) ? p.history : [],
            categories: Array.isArray(p.categories) ? p.categories : [],
            filamentColors: Array.isArray(p.filamentColors) ? p.filamentColors : [],
            filamentColorSortAt: typeof p.filamentColorSortAt === "number" ? p.filamentColorSortAt : 0,
            statusFilter: typeof p.statusFilter === "string" ? p.statusFilter : "all",
            categoryFilter: typeof p.categoryFilter === "string" ? p.categoryFilter : "all",
            itemSort: typeof p.itemSort === "string" ? p.itemSort : "custom",
            keepAddSelections: !!p.keepAddSelections,
            lastAddSelections: p.lastAddSelections && typeof p.lastAddSelections === "object" ? p.lastAddSelections : null,
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.items)) return false;
        return writeKey(
          "3d-print-v1",
          JSON.stringify({
            version: slice.version || 1,
            items: slice.items,
            printers: Array.isArray(slice.printers) ? slice.printers : [],
            timers: Array.isArray(slice.timers) ? slice.timers : [],
            history: Array.isArray(slice.history) ? slice.history : [],
            categories: Array.isArray(slice.categories) ? slice.categories : [],
            filamentColors: Array.isArray(slice.filamentColors) ? slice.filamentColors : [],
            filamentColorSortAt: typeof slice.filamentColorSortAt === "number" ? slice.filamentColorSortAt : 0,
            statusFilter: typeof slice.statusFilter === "string" ? slice.statusFilter : "all",
            categoryFilter: typeof slice.categoryFilter === "string" ? slice.categoryFilter : "all",
            itemSort: typeof slice.itemSort === "string" ? slice.itemSort : "custom",
            keepAddSelections: !!slice.keepAddSelections,
            lastAddSelections: slice.lastAddSelections && typeof slice.lastAddSelections === "object" ? slice.lastAddSelections : null,
          })
        );
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.items) && Array.isArray(obj.printers) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var n = slice.items ? slice.items.length : 0;
        var p = slice.printers ? slice.printers.length : 0;
        return n + " print item" + (n === 1 ? "" : "s") + ", " + p + " printer" + (p === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = {
          version: 1,
          items: (existing.items || []).slice(),
          printers: (existing.printers || []).slice(),
          timers: (existing.timers || []).slice(),
          history: (existing.history || []).slice(),
          categories: (existing.categories || []).slice(),
          filamentColors: (existing.filamentColors || []).slice(),
          filamentColorSortAt: existing.filamentColorSortAt || 0,
          statusFilter: existing.statusFilter || "all",
          categoryFilter: existing.categoryFilter || "all",
          itemSort: existing.itemSort || incoming.itemSort || "custom",
          keepAddSelections: !!(existing.keepAddSelections || incoming.keepAddSelections),
          lastAddSelections: existing.lastAddSelections || incoming.lastAddSelections || null,
        };
        var itemIds = {};
        out.items.forEach(function (it) { itemIds[it.id] = true; });
        (incoming.items || []).forEach(function (it) {
          if (!it || !it.id || itemIds[it.id]) return;
          out.items.push(it);
          itemIds[it.id] = true;
        });
        var printerIds = {};
        out.printers.forEach(function (pr) { printerIds[pr.id] = true; });
        (incoming.printers || []).forEach(function (pr) {
          if (!pr || !pr.id || printerIds[pr.id]) return;
          out.printers.push(pr);
          printerIds[pr.id] = true;
        });
        var histIds = {};
        out.history.forEach(function (h) { histIds[h.id] = true; });
        (incoming.history || []).forEach(function (h) {
          if (!h || !h.id || histIds[h.id]) return;
          out.history.push(h);
          histIds[h.id] = true;
        });
        var catNames = {};
        out.categories.forEach(function (c) { catNames[(c.name || "").toLowerCase()] = true; });
        (incoming.categories || []).forEach(function (c) {
          if (!c || !c.name || catNames[c.name.toLowerCase()]) return;
          out.categories.push(c);
          catNames[c.name.toLowerCase()] = true;
        });
        var colorHex = {};
        out.filamentColors.forEach(function (c) { colorHex[(c.hex || "").toUpperCase()] = true; });
        (incoming.filamentColors || []).forEach(function (c) {
          if (!c || !c.hex || colorHex[String(c.hex).toUpperCase()]) return;
          out.filamentColors.push(c);
          colorHex[String(c.hex).toUpperCase()] = true;
        });
        return out;
      },
    },
    "index-card-planner": {
      storageKey: "index-card-planner-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("index-card-planner-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.cards)) return null;
          return p;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.cards)) return false;
        return writeKey("index-card-planner-v1", JSON.stringify(slice));
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.cards) && Array.isArray(obj.tabs) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var n = slice.cards ? slice.cards.length : 0;
        return n + " card" + (n === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = {
          version: 1,
          lastOpenDate: existing.lastOpenDate || incoming.lastOpenDate,
          tabs: Array.isArray(existing.tabs) && existing.tabs.length ? existing.tabs.slice() : (incoming.tabs || []).slice(),
          cards: (existing.cards || []).slice(),
        };
        var ids = {};
        out.cards.forEach(function (c) {
          if (c && c.id) ids[c.id] = true;
        });
        (incoming.cards || []).forEach(function (c) {
          if (!c || !c.id || !c.title || ids[c.id]) return;
          out.cards.push(c);
          ids[c.id] = true;
        });
        return out;
      },
    },
    "fantasy-hub": {
      storageKey: "fantasy-hub-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("fantasy-hub-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object") return null;
          if (!p.sleeper && !p.espn && !p.demo && !p.snapshot) return null;
          return p;
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        if (!slice.sleeper && !slice.espn && !slice.demo && !slice.snapshot) return false;
        return writeKey("fantasy-hub-v1", JSON.stringify(slice));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.format !== FORMAT && (obj.sleeper || obj.espn || obj.demo || obj.snapshot));
      },
      summarize: function (slice) {
        var sl = slice.sleeper && Array.isArray(slice.sleeper.leagues) ? slice.sleeper.leagues.length : 0;
        var es = slice.espn && Array.isArray(slice.espn.leagues) ? slice.espn.leagues.length : 0;
        var n = sl + es;
        if (slice.demo && !n) return "sample board";
        return n + " league" + (n === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        function mergeLeagues(a, b) {
          var out = Array.isArray(a) ? a.slice() : [];
          var seen = {};
          out.forEach(function (l) {
            if (l && l.id) seen[String(l.id) + "|" + String(l.season || "")] = true;
          });
          (b || []).forEach(function (l) {
            if (!l || !l.id) return;
            var key = String(l.id) + "|" + String(l.season || "");
            if (seen[key]) return;
            out.push(l);
            seen[key] = true;
          });
          return out;
        }
        var out = {
          version: 1,
          demo: !!(existing.demo || incoming.demo),
          includeBench: incoming.includeBench != null ? incoming.includeBench : existing.includeBench,
          weekOverride: incoming.weekOverride != null ? incoming.weekOverride : existing.weekOverride,
          lastSync: incoming.lastSync || existing.lastSync,
          snapshot: incoming.snapshot || existing.snapshot,
          sleeper: {
            username: (incoming.sleeper && incoming.sleeper.username) || (existing.sleeper && existing.sleeper.username) || "",
            userId: (incoming.sleeper && incoming.sleeper.userId) || (existing.sleeper && existing.sleeper.userId) || "",
            displayName: (incoming.sleeper && incoming.sleeper.displayName) || (existing.sleeper && existing.sleeper.displayName) || "",
            leagues: mergeLeagues(existing.sleeper && existing.sleeper.leagues, incoming.sleeper && incoming.sleeper.leagues)
          },
          espn: {
            leagues: mergeLeagues(existing.espn && existing.espn.leagues, incoming.espn && incoming.espn.leagues)
          }
        };
        return out;
      },
    },
    "coffee-map": {
      storageKey: "coffee-map-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("coffee-map-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.places)) return null;
          return {
            version: p.version || 1,
            places: p.places,
            hiddenSeedIds: Array.isArray(p.hiddenSeedIds) ? p.hiddenSeedIds : [],
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.places)) return false;
        return writeKey(
          "coffee-map-v1",
          JSON.stringify({
            version: slice.version || 1,
            places: slice.places,
            hiddenSeedIds: Array.isArray(slice.hiddenSeedIds) ? slice.hiddenSeedIds : [],
          })
        );
      },
      isLegacy: function (obj) {
        return obj && Array.isArray(obj.places) && obj.format !== FORMAT;
      },
      summarize: function (slice) {
        var n = slice.places ? slice.places.length : 0;
        return n + " cafe" + (n === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = {
          version: 1,
          places: (existing.places || []).slice(),
          hiddenSeedIds: (existing.hiddenSeedIds || []).slice(),
        };
        var ids = {};
        out.places.forEach(function (p) {
          if (p && p.id) ids[p.id] = true;
        });
        (incoming.places || []).forEach(function (p) {
          if (!p || !p.id || !p.name) return;
          if (ids[p.id]) return;
          out.places.push(p);
          ids[p.id] = true;
        });
        var hidden = {};
        out.hiddenSeedIds.forEach(function (id) { hidden[id] = true; });
        (incoming.hiddenSeedIds || []).forEach(function (id) {
          if (!id || hidden[id]) return;
          out.hiddenSeedIds.push(id);
          hidden[id] = true;
        });
        return out;
      },
    },
    "done-today": {
      storageKey: "done-today-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("done-today-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || (!Array.isArray(p.catalog) && !Array.isArray(p.pending) && !Array.isArray(p.entries))) return null;
          return {
            version: p.version || 1,
            catalog: Array.isArray(p.catalog) ? p.catalog : [],
            pending: Array.isArray(p.pending) ? p.pending : [],
            entries: Array.isArray(p.entries) ? p.entries : [],
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || (!Array.isArray(slice.catalog) && !Array.isArray(slice.pending) && !Array.isArray(slice.entries))) return false;
        return writeKey(
          "done-today-v1",
          JSON.stringify({
            version: slice.version || 1,
            catalog: Array.isArray(slice.catalog) ? slice.catalog : [],
            pending: Array.isArray(slice.pending) ? slice.pending : [],
            entries: Array.isArray(slice.entries) ? slice.entries : [],
          })
        );
      },
      isLegacy: function (obj) {
        return !!(obj && obj.format !== FORMAT && (Array.isArray(obj.catalog) || Array.isArray(obj.pending) || Array.isArray(obj.entries)));
      },
      summarize: function (slice) {
        var c = slice.catalog ? slice.catalog.length : 0;
        var e = slice.entries ? slice.entries.length : 0;
        var p = slice.pending ? slice.pending.length : 0;
        var running = (slice.pending || []).filter(function (item) { return item && item.timerStartedAt; }).length;
        return c + " task" + (c === 1 ? "" : "s") + ", " + e + " done, " + p + " open" + (running ? ", " + running + " running" : "");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = {
          version: 1,
          catalog: (existing.catalog || []).slice(),
          pending: (existing.pending || []).slice(),
          entries: (existing.entries || []).slice(),
        };
        var catIds = {};
        var catKeys = {};
        out.catalog.forEach(function (c) {
          if (!c) return;
          if (c.id) catIds[c.id] = true;
          if (c.title) catKeys[String(c.title).toLowerCase()] = c;
        });
        (incoming.catalog || []).forEach(function (c) {
          if (!c || !c.title) return;
          var key = String(c.title).toLowerCase();
          if (catKeys[key]) {
            var cur = catKeys[key];
            if ((c.doneCount || 0) > (cur.doneCount || 0)) cur.doneCount = c.doneCount;
            if (c.lastDoneDate && (!cur.lastDoneDate || c.lastDoneDate > cur.lastDoneDate)) {
              cur.lastDoneDate = c.lastDoneDate;
              cur.lastDoneAt = c.lastDoneAt;
            }
            return;
          }
          if (c.id && catIds[c.id]) return;
          out.catalog.push(c);
          if (c.id) catIds[c.id] = true;
          catKeys[key] = c;
        });
        var pendingIds = {};
        out.pending.forEach(function (p) { if (p && p.id) pendingIds[p.id] = true; });
        (incoming.pending || []).forEach(function (p) {
          if (!p || !p.id || pendingIds[p.id]) return;
          out.pending.push(p);
          pendingIds[p.id] = true;
        });
        var entryIds = {};
        out.entries.forEach(function (e) { if (e && e.id) entryIds[e.id] = true; });
        (incoming.entries || []).forEach(function (e) {
          if (!e || !e.id || entryIds[e.id]) return;
          out.entries.push(e);
          entryIds[e.id] = true;
        });
        return out;
      },
    },
    "things-to-do": {
      storageKey: "things-to-do-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("things-to-do-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.events)) return null;
          return {
            version: p.version || 1,
            events: p.events,
            overrides: p.overrides && typeof p.overrides === "object" ? p.overrides : {},
            hiddenSeedIds: Array.isArray(p.hiddenSeedIds) ? p.hiddenSeedIds : [],
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.events)) return false;
        return writeKey(
          "things-to-do-v1",
          JSON.stringify({
            version: slice.version || 1,
            events: slice.events,
            overrides: slice.overrides && typeof slice.overrides === "object" ? slice.overrides : {},
            hiddenSeedIds: Array.isArray(slice.hiddenSeedIds) ? slice.hiddenSeedIds : [],
          })
        );
      },
      isLegacy: function (obj) {
        return !!(obj && obj.format !== FORMAT && Array.isArray(obj.events));
      },
      summarize: function (slice) {
        var n = slice.events ? slice.events.length : 0;
        var hidden = slice.hiddenSeedIds ? slice.hiddenSeedIds.length : 0;
        return n + " event" + (n === 1 ? "" : "s") + (hidden ? ", " + hidden + " hidden" : "");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var out = {
          version: 1,
          events: (existing.events || []).slice(),
          overrides: Object.assign({}, existing.overrides || {}),
          hiddenSeedIds: (existing.hiddenSeedIds || []).slice(),
        };
        var ids = {};
        out.events.forEach(function (event) {
          if (event && event.id) ids[event.id] = event;
        });
        (incoming.events || []).forEach(function (event) {
          if (!event || !event.id) return;
          if (ids[event.id]) {
            if (new Date(event.updatedAt || 0) > new Date(ids[event.id].updatedAt || 0)) {
              Object.assign(ids[event.id], event);
            }
            return;
          }
          out.events.push(event);
          ids[event.id] = event;
        });
        Object.keys(incoming.overrides || {}).forEach(function (id) {
          var cur = out.overrides[id];
          var next = incoming.overrides[id];
          if (!next) return;
          if (!cur || new Date(next.updatedAt || 0) > new Date(cur.updatedAt || 0)) {
            out.overrides[id] = next;
          }
        });
        var hidden = {};
        out.hiddenSeedIds.forEach(function (id) { hidden[id] = true; });
        (incoming.hiddenSeedIds || []).forEach(function (id) {
          if (!id || hidden[id]) return;
          out.hiddenSeedIds.push(id);
          hidden[id] = true;
        });
        return out;
      },
    },
    "city-axes": {
      storageKey: "city-axes-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("city-axes-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object") return null;
          if (!p.start && !p.end && p.xFirst !== false && !(p.layers && (p.layers.cafes || p.layers.dates || p.layers.landmarks === false))) {
            return null;
          }
          return {
            version: 1,
            xFirst: p.xFirst !== false,
            start: p.start || null,
            end: p.end || null,
            layers: {
              landmarks: !p.layers || p.layers.landmarks !== false,
              cafes: !!(p.layers && p.layers.cafes),
              dates: !!(p.layers && p.layers.dates),
            },
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        return writeKey(
          "city-axes-v1",
          JSON.stringify({
            version: 1,
            xFirst: slice.xFirst !== false,
            start: slice.start || null,
            end: slice.end || null,
            layers: {
              landmarks: !slice.layers || slice.layers.landmarks !== false,
              cafes: !!(slice.layers && slice.layers.cafes),
              dates: !!(slice.layers && slice.layers.dates),
            },
          })
        );
      },
      isLegacy: function (obj) {
        return !!(obj && obj.format !== FORMAT && obj.version === 1 && !Array.isArray(obj.places) && !Array.isArray(obj.events) && (obj.start || obj.end || typeof obj.xFirst === "boolean"));
      },
      summarize: function (slice) {
        var bits = [];
        if (slice.start) bits.push("start");
        if (slice.end) bits.push("end");
        if (!bits.length) return "Axis preference saved";
        return "Saved " + bits.join(" and ");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        return {
          version: 1,
          xFirst: typeof incoming.xFirst === "boolean" ? incoming.xFirst : existing.xFirst !== false,
          start: incoming.start || existing.start || null,
          end: incoming.end || existing.end || null,
          layers: {
            landmarks: incoming.layers ? incoming.layers.landmarks !== false : existing.layers ? existing.layers.landmarks !== false : true,
            cafes: incoming.layers ? !!incoming.layers.cafes : !!(existing.layers && existing.layers.cafes),
            dates: incoming.layers ? !!incoming.layers.dates : !!(existing.layers && existing.layers.dates),
          },
        };
      },
    },
    "shared-lists": {
      storageKey: "shared-lists-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("shared-lists-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !p.rooms || typeof p.rooms !== "object" || !Object.keys(p.rooms).length) return null;
          return { version: 1, activeCode: p.activeCode || "", rooms: p.rooms };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !slice.rooms || typeof slice.rooms !== "object") return false;
        return writeKey("shared-lists-v1", JSON.stringify({
          version: 1,
          activeCode: slice.activeCode || "",
          rooms: slice.rooms,
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.rooms && typeof obj.rooms === "object" && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var codes = Object.keys(slice.rooms || {});
        var lists = 0;
        codes.forEach(function (code) {
          var room = slice.rooms[code];
          var rows = room && room.data && room.data.lists;
          if (!Array.isArray(rows)) return;
          rows.forEach(function (list) { if (list && !list.deletedAt) lists += 1; });
        });
        return codes.length + " room" + (codes.length === 1 ? "" : "s") + ", " + lists + " list" + (lists === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        return mergeSharedCache(existing, incoming);
      },
    },
    "step-target": {
      storageKey: "step-target-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("step-target-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object" || !p.asOf) return null;
          return cleanStepTargetSlice(p);
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        var clean = cleanStepTargetSlice(slice);
        if (!clean) return false;
        return writeKey("step-target-v1", JSON.stringify(clean));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.format !== FORMAT && obj.asOf && obj.targets && typeof obj.targets === "object");
      },
      summarize: function (slice) {
        var days = slice && slice.days ? Object.keys(slice.days).length : 0;
        var period = slice && (slice.period === "week" || slice.period === "month") ? slice.period : "year";
        var target = slice && slice.targets ? slice.targets[period] : null;
        var summary = days + " logged day" + (days === 1 ? "" : "s");
        if (target != null) summary += ", " + period + " target " + target;
        return summary;
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return cleanStepTargetSlice(incoming);
        var base = cleanStepTargetSlice(existing);
        var next = cleanStepTargetSlice(incoming);
        if (!base) return next;
        if (!next) return base;
        function prefer(a, b) { return b != null ? b : a; }
        var days = Object.assign({}, base.days || {});
        Object.keys(next.days || {}).forEach(function (iso) {
          days[iso] = next.days[iso];
        });
        return {
          version: 1,
          asOf: next.asOf || base.asOf,
          period: next.period || base.period,
          baselines: {
            week: prefer(base.baselines.week, next.baselines.week),
            month: prefer(base.baselines.month, next.baselines.month),
            year: prefer(base.baselines.year, next.baselines.year),
          },
          targets: {
            week: prefer(base.targets.week, next.targets.week),
            month: prefer(base.targets.month, next.targets.month),
            year: prefer(base.targets.year, next.targets.year),
          },
          days: days,
          calMonth: next.calMonth || base.calMonth,
        };
      },
    },
    "stock-purchases": {
      storageKey: "stock-purchases-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("stock-purchases-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.purchases) || !p.purchases.length) return null;
          return {
            version: p.version || 1,
            hideDividends: !!p.hideDividends,
            purchases: p.purchases,
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.purchases)) return false;
        return writeKey("stock-purchases-v1", JSON.stringify({
          version: 1,
          hideDividends: !!slice.hideDividends,
          purchases: slice.purchases,
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && Array.isArray(obj.purchases) && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var n = slice.purchases ? slice.purchases.length : 0;
        return n + " entr" + (n === 1 ? "y" : "ies");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var purchases = (existing.purchases || []).slice();
        var byId = {};
        purchases.forEach(function (lot) {
          if (lot && lot.id) byId[lot.id] = lot;
        });
        (incoming.purchases || []).forEach(function (lot) {
          if (!lot || !lot.id) return;
          if (!byId[lot.id]) {
            purchases.push(lot);
            byId[lot.id] = lot;
            return;
          }
          if (String(lot.updatedAt || "") > String(byId[lot.id].updatedAt || "")) {
            var idx = purchases.indexOf(byId[lot.id]);
            if (idx >= 0) purchases[idx] = lot;
            byId[lot.id] = lot;
          }
        });
        return {
          version: 1,
          hideDividends: typeof incoming.hideDividends === "boolean" ? incoming.hideDividends : !!existing.hideDividends,
          purchases: purchases,
        };
      },
    },
    "trip-packing": {
      storageKey: "trip-packing-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("trip-packing-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !p.rooms || typeof p.rooms !== "object" || !Object.keys(p.rooms).length) return null;
          return { version: 1, activeCode: p.activeCode || "", rooms: p.rooms };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !slice.rooms || typeof slice.rooms !== "object") return false;
        return writeKey("trip-packing-v1", JSON.stringify({
          version: 1,
          activeCode: slice.activeCode || "",
          rooms: slice.rooms,
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.rooms && typeof obj.rooms === "object" && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var codes = Object.keys(slice.rooms || {});
        var trips = 0;
        codes.forEach(function (code) {
          var room = slice.rooms[code];
          var rows = room && room.data && room.data.lists;
          if (!Array.isArray(rows)) return;
          rows.forEach(function (list) {
            if (list && !list.deletedAt && list.category === "packing") trips += 1;
          });
        });
        return codes.length + " list code" + (codes.length === 1 ? "" : "s") + ", " + trips + " trip" + (trips === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        return mergeSharedCache(existing, incoming);
      },
    },
    "stamp-book": {
      storageKey: "stamp-book-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("stamp-book-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.pages) || !p.pages.length) return null;
          return {
            version: 1,
            stampSize: p.stampSize,
            activePageId: p.activePageId,
            pages: p.pages,
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.pages)) return false;
        return writeKey("stamp-book-v1", JSON.stringify({
          version: 1,
          stampSize: slice.stampSize,
          activePageId: slice.activePageId,
          pages: slice.pages,
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && Array.isArray(obj.pages) && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var pages = Array.isArray(slice.pages) ? slice.pages : [];
        var stamps = 0;
        pages.forEach(function (page) {
          var days = page && page.days && typeof page.days === "object" ? page.days : {};
          Object.keys(days).forEach(function (iso) {
            if (Array.isArray(days[iso])) stamps += days[iso].length;
          });
        });
        return pages.length + " page" + (pages.length === 1 ? "" : "s") + ", " + stamps + " stamp" + (stamps === 1 ? "" : "s");
      },
      mergeSlice: function (existing, incoming) {
        return mergeStampBook(existing, incoming);
      },
    },
    "jot": {
      storageKey: "jot-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("jot-v1");
        if (!raw) return null;
        try {
          return cleanJotSlice(JSON.parse(raw));
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        var clean = cleanJotSlice(slice);
        if (!clean) return false;
        // Backups leave timers out, so a timer running on this phone has to survive the write.
        var timers = [];
        try {
          var current = JSON.parse(readKey("jot-v1") || "null");
          if (current && Array.isArray(current.timers)) timers = current.timers;
        } catch (e) {}
        return writeKey("jot-v1", JSON.stringify({
          version: 1,
          items: clean.items,
          lists: clean.lists,
          notes: clean.notes,
          folders: clean.folders,
          timers: timers,
          settings: clean.settings,
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.app === "jot" && Array.isArray(obj.items) && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var lines = slice && Array.isArray(slice.items) ? slice.items.length : 0;
        var lists = slice && Array.isArray(slice.lists) ? slice.lists.length : 0;
        var notes = slice && Array.isArray(slice.notes) ? slice.notes.length : 0;
        return lines + " jotted line" + (lines === 1 ? "" : "s") + ", " + lists + " list" + (lists === 1 ? "" : "s") +
          (notes ? ", " + notes + (notes === 1 ? " sticky" : " stickies") : "");
      },
      mergeSlice: function (existing, incoming) {
        var mine = cleanJotSlice(existing);
        var theirs = cleanJotSlice(incoming);
        if (!theirs) return existing;
        if (!mine) return incoming;
        function union(a, b) {
          var have = {};
          a.forEach(function (x) { have[x.id] = true; });
          return a.concat(b.filter(function (x) { return !have[x.id]; }));
        }
        return {
          version: 1,
          items: union(mine.items, theirs.items),
          lists: union(mine.lists, theirs.lists),
          notes: union(mine.notes, theirs.notes),
          folders: union(mine.folders, theirs.folders),
          settings: mine.settings,
        };
      },
    },
    "dice-square": {
      storageKey: "dice-square-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("dice-square-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !Array.isArray(p.games) || !p.games.length) return null;
          return { version: 1, currentId: p.currentId, games: p.games, stats: p.stats };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !Array.isArray(slice.games)) return false;
        return writeKey("dice-square-v1", JSON.stringify({
          version: 1,
          currentId: slice.currentId,
          games: slice.games,
          stats: slice.stats,
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && Array.isArray(obj.games) && obj.stats && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var games = slice && Array.isArray(slice.games) ? slice.games : [];
        var solved = games.filter(function (g) { return g && g.solvedAt; }).length;
        return games.length + " saved roll" + (games.length === 1 ? "" : "s") + ", " + solved + " solved";
      },
      mergeSlice: function (existing, incoming) {
        return mergeDiceSquare(existing, incoming);
      },
    },
    "footy-fixtures": {
      storageKey: "footy-fixtures-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("footy-fixtures-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || !p.favoriteId || !/^\d+$/.test(String(p.favoriteId))) return null;
          return { version: 1, favoriteId: String(p.favoriteId) };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || !slice.favoriteId || !/^\d+$/.test(String(slice.favoriteId))) return false;
        return writeKey("footy-fixtures-v1", JSON.stringify({
          version: 1,
          app: "footy-fixtures",
          favoriteId: String(slice.favoriteId),
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.app === "footy-fixtures" && obj.favoriteId && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        return slice && slice.favoriteId ? "Favorite club saved" : "No favorite";
      },
      mergeSlice: function (existing, incoming) {
        if (existing && existing.favoriteId) return existing;
        return incoming || existing;
      },
    },
    "guest-books": {
      storageKey: "guest-books-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("guest-books-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object") return null;
          function cleanMap(obj) {
            var out = {};
            if (obj && typeof obj === "object") Object.keys(obj).forEach(function (id) { if (obj[id]) out[id] = true; });
            return out;
          }
          var saved = cleanMap(p.saved);
          var listening = cleanMap(p.listening);
          var collapsed = cleanMap(p.collapsed);
          var reading = cleanMap(p.reading);
          var readBooks = cleanMap(p.read);
          var progress = {};
          if (p.progress && typeof p.progress === "object") Object.keys(p.progress).forEach(function (id) {
            var n = Number(p.progress[id]);
            if (n > 0) progress[id] = Math.min(100, n);
          });
          if (!Object.keys(saved).length && !Object.keys(listening).length && !Object.keys(readBooks).length && !p.library) return null;
          return {
            version: 1, saved: saved, listening: listening, progress: progress, collapsed: collapsed, reading: reading, read: readBooks,
            manualBooks: p.manualBooks && typeof p.manualBooks === "object" ? p.manualBooks : {},
            shelf: p.shelf && Array.isArray(p.shelf.rows) ? p.shelf : null,
            library: typeof p.library === "string" ? p.library : "",
            layout: ["list", "grid", "full", "shelf"].indexOf(p.layout) !== -1 ? p.layout : "list",
            compact: p.compact !== false,
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        function cleanMap(obj) {
          var out = {};
          if (obj && typeof obj === "object") Object.keys(obj).forEach(function (id) { if (obj[id]) out[id] = true; });
          return out;
        }
        var progress = {};
        if (slice.progress && typeof slice.progress === "object") Object.keys(slice.progress).forEach(function (id) {
          var n = Number(slice.progress[id]);
          if (n > 0) progress[id] = Math.min(100, n);
        });
        return writeKey("guest-books-v1", JSON.stringify({
          version: 1,
          saved: cleanMap(slice.saved),
          listening: cleanMap(slice.listening),
          progress: progress,
          collapsed: cleanMap(slice.collapsed),
          reading: cleanMap(slice.reading),
          read: cleanMap(slice.read),
          manualBooks: slice.manualBooks && typeof slice.manualBooks === "object" ? slice.manualBooks : {},
          shelf: slice.shelf && Array.isArray(slice.shelf.rows) ? slice.shelf : null,
          library: typeof slice.library === "string" ? slice.library : "",
          layout: ["list", "grid", "full", "shelf"].indexOf(slice.layout) !== -1 ? slice.layout : "list",
          compact: slice.compact !== false,
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.saved && typeof obj.saved === "object" && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var n = slice && slice.saved ? Object.keys(slice.saved).length : 0;
        var l = slice && slice.listening ? Object.keys(slice.listening).length : 0;
        return n + " saved book" + (n === 1 ? "" : "s") + (l ? ", " + l + " listening" : "");
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        function mergeMap(a, b) {
          var out = Object.assign({}, a || {});
          Object.keys(b || {}).forEach(function (id) { if (b[id]) out[id] = true; });
          return out;
        }
        var progress = Object.assign({}, incoming.progress || {});
        Object.keys(existing.progress || {}).forEach(function (id) {
          progress[id] = Math.max(progress[id] || 0, existing.progress[id] || 0);
        });
        return {
          version: 1,
          saved: mergeMap(existing.saved, incoming.saved),
          listening: mergeMap(existing.listening, incoming.listening),
          progress: progress,
          collapsed: mergeMap(existing.collapsed, incoming.collapsed),
          reading: mergeMap(existing.reading, incoming.reading),
          read: mergeMap(existing.read, incoming.read),
          manualBooks: Object.assign({}, incoming.manualBooks || {}, existing.manualBooks || {}),
          shelf: existing.shelf || incoming.shelf || null,
          library: existing.library || incoming.library || "",
          layout: existing.layout || incoming.layout || "list",
          compact: existing.compact !== false,
        };
      },
    },
    "left-reckoning": {
      storageKey: "left-reckoning-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("left-reckoning-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object") return null;
          var done = p.done && typeof p.done === "object" ? p.done : {};
          var ids = Object.keys(done).filter(function (id) { return done[id]; });
          if (!ids.length && !p.current) return null;
          var clean = {};
          ids.forEach(function (id) { clean[id] = true; });
          return { version: 1, done: clean, current: typeof p.current === "string" ? p.current : "" };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        var done = slice.done && typeof slice.done === "object" ? slice.done : {};
        var clean = {};
        Object.keys(done).forEach(function (id) {
          if (done[id]) clean[id] = true;
        });
        return writeKey("left-reckoning-v1", JSON.stringify({
          version: 1,
          done: clean,
          current: typeof slice.current === "string" ? slice.current : "",
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.done && typeof obj.done === "object" && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var n = slice && slice.done ? Object.keys(slice.done).length : 0;
        return n + " watched";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        var done = Object.assign({}, existing.done || {});
        Object.keys(incoming.done || {}).forEach(function (id) {
          if (incoming.done[id]) done[id] = true;
        });
        return {
          version: 1,
          done: done,
          current: existing.current || incoming.current || "",
        };
      },
    },
    "3d-printing-library": {
      storageKey: "3d-printing-library-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("3d-printing-library-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object") return null;
          var prints = p.prints && typeof p.prints === "object" ? p.prints : {};
          var archived = p.archived && typeof p.archived === "object" ? p.archived : {};
          var restored = p.restored && typeof p.restored === "object" ? p.restored : {};
          var review = p.review && typeof p.review === "object" ? p.review : {};
          if (!p.lastVisit && !Object.keys(prints).length && !Object.keys(archived).length && !Object.keys(restored).length && !Object.keys(review).length) return null;
          return { version: 1, lastVisit: p.lastVisit || null, prints: prints, archived: archived, restored: restored, review: review };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        var prints = slice.prints && typeof slice.prints === "object" ? slice.prints : {};
        var archived = slice.archived && typeof slice.archived === "object" ? slice.archived : {};
        var restored = slice.restored && typeof slice.restored === "object" ? slice.restored : {};
        var review = slice.review && typeof slice.review === "object" ? slice.review : {};
        return writeKey("3d-printing-library-v1", JSON.stringify({
          version: 1,
          app: "3d-printing-library",
          lastVisit: slice.lastVisit || null,
          prints: prints,
          archived: archived,
          restored: restored,
          review: review,
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.app === "3d-printing-library" && (obj.prints || obj.archived || obj.review) && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var prints = slice && slice.prints ? slice.prints : {};
        var archived = slice && slice.archived ? slice.archived : {};
        var n = Object.keys(prints).length;
        var a = Object.keys(archived).length;
        var parts = [];
        if (a) parts.push(a + " archived");
        if (n) parts.push(n + " print mark" + (n === 1 ? "" : "s"));
        var reviewN = slice && slice.review ? Object.keys(slice.review).length : 0;
        if (reviewN) parts.push(reviewN + " review mark" + (reviewN === 1 ? "" : "s"));
        return parts.length ? parts.join(", ") : "No print marks";
      },
      mergeSlice: function (existing, incoming) {
        if (!incoming) return existing;
        if (!existing) return incoming;
        function laterMap(a, b) {
          var out = {};
          function take(map) {
            if (!map) return;
            Object.keys(map).forEach(function (id) {
              var next = map[id];
              if (!next || !next.at) return;
              if (!out[id] || String(next.at) > String(out[id].at || "")) out[id] = next;
            });
          }
          take(a);
          take(b);
          return out;
        }
        var prints = laterMap(existing.prints, incoming.prints);
        var lastVisit = existing.lastVisit;
        if (incoming.lastVisit && (!lastVisit || incoming.lastVisit > lastVisit)) lastVisit = incoming.lastVisit;
        return {
          version: 1,
          lastVisit: lastVisit,
          prints: prints,
          archived: laterMap(existing.archived, incoming.archived),
          restored: laterMap(existing.restored, incoming.restored),
          review: laterMap(existing.review, incoming.review),
        };
      },
    },
    "style-lab": {
      storageKey: "style-lab-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("style-lab-v1");
        if (!raw) return null;
        try {
          return cleanStyleLab(JSON.parse(raw));
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        var clean = cleanStyleLab(slice);
        if (!clean) return false;
        return writeKey("style-lab-v1", JSON.stringify(clean));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.app === "style-lab" && obj.current && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var n = slice && Array.isArray(slice.looks) ? slice.looks.length : 0;
        var f = slice && Array.isArray(slice.layoutFavs) ? slice.layoutFavs.length : 0;
        var v = slice && Array.isArray(slice.layoutViewFavs) ? slice.layoutViewFavs.length : 0;
        var text = n + " saved look" + (n === 1 ? "" : "s");
        if (f) text += ", " + f + " layout favorite" + (f === 1 ? "" : "s");
        if (v) text += ", " + v + " liked layout" + (v === 1 ? "" : "s");
        var cm = slice && slice.comments ? Object.keys(slice.comments).filter(function (k) { var c = slice.comments[k]; return c && (c.fav || c.text); }) : [];
        var hearts = cm.filter(function (k) { return slice.comments[k].fav; }).length;
        var notes = cm.filter(function (k) { return slice.comments[k].text; }).length;
        if (hearts) text += ", " + hearts + " ♥";
        if (notes) text += ", " + notes + " comment" + (notes === 1 ? "" : "s");
        var revs = slice && Array.isArray(slice.revisions) ? slice.revisions.length : 0;
        if (revs) text += ", " + revs + " revision" + (revs === 1 ? "" : "s");
        return text;
      },
      mergeSlice: function (existing, incoming) {
        var mine = cleanStyleLab(existing);
        var theirs = cleanStyleLab(incoming);
        if (!theirs) return existing;
        if (!mine) return incoming;
        var looks = mine.looks.slice();
        theirs.looks.forEach(function (look) {
          var at = -1;
          looks.forEach(function (have, index) {
            if (have && have.id === look.id) at = index;
          });
          if (at < 0) looks.push(look);
          else if (String(look.savedAt || "") > String(looks[at].savedAt || "")) looks[at] = look;
        });
        var current = mine.current;
        var updatedAt = mine.updatedAt;
        var question = mine.question || "paper";
        if (String(theirs.updatedAt || "") > String(mine.updatedAt || "")) {
          current = theirs.current;
          updatedAt = theirs.updatedAt;
          question = theirs.question || question;
        }
        var newer = String(theirs.updatedAt || "") > String(mine.updatedAt || "");
        var comments = {};
        [mine.comments, theirs.comments].forEach(function (src) {
          Object.keys(src || {}).forEach(function (k) {
            if (!comments[k] || String(src[k].updatedAt || "") >= String(comments[k].updatedAt || "")) comments[k] = src[k];
          });
        });
        var revById = {};
        [mine.revisions, theirs.revisions].forEach(function (src) {
          (src || []).forEach(function (r) {
            if (!revById[r.id] || String(r.updatedAt || "") >= String(revById[r.id].updatedAt || "")) revById[r.id] = r;
          });
        });
        return {
          version: 1,
          app: "style-lab",
          updatedAt: updatedAt,
          question: question,
          current: current,
          looks: looks.slice(-24),
          comments: comments,
          revisions: Object.keys(revById).map(function(k){return revById[k];}),
          themesSeeded: !!(mine.themesSeeded || theirs.themesSeeded),
          layoutData: cleanLayoutData(newer ? theirs.layoutData : mine.layoutData),
          layoutView: cleanLayoutView(newer ? theirs.layoutView : mine.layoutView),
          layoutFavs: cleanLayoutFavs((mine.layoutFavs || []).concat(theirs.layoutFavs || [])),
          layoutViewFavs: cleanLayoutViewFavs((mine.layoutViewFavs || []).concat(theirs.layoutViewFavs || [])),
        };
      },
    },
    "habits-2": {
      storageKey: "habits-2-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("habits-2-v1");
        if (!raw) return null;
        try { return cleanHabits2(JSON.parse(raw)); }
        catch (e) { return null; }
      },
      writeSlice: function (slice) {
        var clean = cleanHabits2(slice);
        if (!clean) return false;
        return writeKey("habits-2-v1", JSON.stringify(clean));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.app === "habits-2" && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var habits = slice && slice.journal && slice.journal.habits ? slice.journal.habits.length : 0;
        var marks = slice && slice.journal && slice.journal.cells ? Object.keys(slice.journal.cells).length : 0;
        var plots = slice && slice.plots ? slice.plots.length : 0;
        if (!habits && !plots) return "No habits";
        return habits + " habits, " + marks + " marks, " + plots + " plots";
      },
      mergeSlice: function (existing, incoming) {
        var mine = cleanHabits2(existing);
        var theirs = cleanHabits2(incoming);
        if (!theirs) return mine;
        if (!mine) return theirs;
        var plots = mine.plots.slice();
        var at = {};
        plots.forEach(function (p, i) { at[p.id] = i; });
        theirs.plots.forEach(function (p) {
          if (at[p.id] == null) plots.push(p);
          else plots[at[p.id]] = p;
        });
        var newer = String(theirs.updatedAt || "") >= String(mine.updatedAt || "");
        var journal = mine.journal;
        var theirMarks = theirs.journal && theirs.journal.cells ? Object.keys(theirs.journal.cells).length : 0;
        var myMarks = mine.journal && mine.journal.cells ? Object.keys(mine.journal.cells).length : 0;
        if (!journal || theirMarks > myMarks || (newer && theirs.journal)) journal = theirs.journal || journal;
        if (journal) {
          var goalById = {};
          cleanGoals(mine.journal && mine.journal.goals).forEach(function (g) { goalById[g.id] = g; });
          cleanGoals(theirs.journal && theirs.journal.goals).forEach(function (g) { goalById[g.id] = g; });
          journal = Object.assign({}, journal, {
            goals: cleanGoals(Object.keys(goalById).map(function (k) { return goalById[k]; })),
            goalsUndo: journal.goalsUndo ||
              (theirs.journal && theirs.journal.goalsUndo) ||
              (mine.journal && mine.journal.goalsUndo) || null,
          });
        }
        return {
          version: 1,
          app: "habits-2",
          updatedAt: newer ? theirs.updatedAt : mine.updatedAt,
          settings: newer ? theirs.settings : mine.settings,
          plots: plots.slice(0, 40),
          plotStyles: newer ? theirs.plotStyles : mine.plotStyles,
          quickAdds: newer ? theirs.quickAdds : mine.quickAdds,
          bentoLayout: newer ? theirs.bentoLayout : mine.bentoLayout,
          groupColors: Object.assign({}, mine.groupColors, theirs.groupColors),
          hiddenToday: newer ? theirs.hiddenToday : mine.hiddenToday,
          openGroups: newer ? theirs.openGroups : mine.openGroups,
          expanded: newer ? theirs.expanded : mine.expanded,
          journal: journal,
        };
      },
    },
    "hive": {
      storageKey: "hive-v1",
      legacyKeys: [],
      readSlice: function () {
        var raw = readKey("hive-v1");
        if (!raw) return null;
        try {
          var p = JSON.parse(raw);
          if (!p || typeof p !== "object") return null;
          return {
            version: 1,
            rooms: Array.isArray(p.rooms) ? p.rooms : [],
            notes: Array.isArray(p.notes) ? p.notes : [],
            archived: Array.isArray(p.archived) ? p.archived : [],
            collapsedRooms: Array.isArray(p.collapsedRooms) ? p.collapsedRooms : [],
            tab: p.tab === "notes" || p.tab === "desk" ? p.tab : "rooms",
          };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        return writeKey("hive-v1", JSON.stringify({
          version: 1,
          rooms: Array.isArray(slice.rooms) ? slice.rooms : [],
          notes: Array.isArray(slice.notes) ? slice.notes : [],
          archived: Array.isArray(slice.archived) ? slice.archived : [],
          collapsedRooms: Array.isArray(slice.collapsedRooms) ? slice.collapsedRooms : [],
          tab: slice.tab === "notes" || slice.tab === "desk" ? slice.tab : "rooms",
        }));
      },
      isLegacy: function (obj) {
        return !!(obj && obj.app === "hive" && obj.format !== FORMAT);
      },
      summarize: function (slice) {
        var rooms = slice && Array.isArray(slice.rooms) ? slice.rooms.length : 0;
        var notes = slice && Array.isArray(slice.notes) ? slice.notes.filter(function (n) { return n && !n.closed; }).length : 0;
        var archived = slice && Array.isArray(slice.archived) ? slice.archived.length : 0;
        return rooms + " rooms, " + notes + " open notes, " + archived + " archived";
      },
    },
    "gridshelf": {
      storageKey: "gridshelf_v6_saved",
      legacyKeys: ["gridshelf_v6_exports"],
      readSlice: function () {
        var savedRaw = readKey("gridshelf_v6_saved");
        var exportsRaw = readKey("gridshelf_v6_exports");
        if (!savedRaw && !exportsRaw) return null;
        try {
          var saved = savedRaw ? JSON.parse(savedRaw) : [];
          var exports = exportsRaw ? JSON.parse(exportsRaw) : [];
          if (!Array.isArray(saved)) saved = [];
          if (!Array.isArray(exports)) exports = [];
          if (!saved.length && !exports.length) return null;
          return { version: 1, saved: saved, exports: exports };
        } catch (e) {
          return null;
        }
      },
      writeSlice: function (slice) {
        if (!slice || typeof slice !== "object") return false;
        var saved = Array.isArray(slice.saved) ? slice.saved : [];
        var exports = Array.isArray(slice.exports) ? slice.exports : [];
        var okSaved = writeKey("gridshelf_v6_saved", JSON.stringify(saved));
        var okExports = writeKey("gridshelf_v6_exports", JSON.stringify(exports));
        return okSaved && okExports;
      },
      isLegacy: function (obj) {
        return !!(obj && obj.format !== FORMAT && (Array.isArray(obj.saved) || Array.isArray(obj.exports)));
      },
      summarize: function (slice) {
        var saved = slice && Array.isArray(slice.saved) ? slice.saved.length : 0;
        var exports = slice && Array.isArray(slice.exports) ? slice.exports.length : 0;
        return saved + " saved cabinet" + (saved === 1 ? "" : "s") + ", " + exports + " export" + (exports === 1 ? "" : "s");
      },
    },
  };

  var STYLE_LAB_LAYOUT_VIEWS = {
    scroll: 1, tabs: 1, thin: 1, expand: 1, bento: 1, table: 1,
    timeline: 1, dashboard: 1, stack: 1, magazine: 1, calendar: 1,
  };

  function cleanLayoutView(id) {
    if (id === "split") return "thin";
    return STYLE_LAB_LAYOUT_VIEWS[id] ? id : "scroll";
  }

  function cleanLayoutData(id) {
    return id === "bench" ? "bench" : "habits";
  }

  function cleanLayoutFavs(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    var out = [];
    list.forEach(function (id) {
      if (typeof id !== "string" || !/^[a-z][a-z0-9-]{0,20}:[a-z][a-z0-9-]{0,20}$/.test(id)) return;
      if (id.indexOf("split:") === 0) return;
      if (seen[id]) return;
      seen[id] = 1;
      out.push(id);
    });
    return out.slice(0, 80);
  }

  function cleanLayoutViewFavs(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    var out = [];
    list.forEach(function (id) {
      if (!STYLE_LAB_LAYOUT_VIEWS[id] || seen[id]) return;
      seen[id] = 1;
      out.push(id);
    });
    return out.slice(0, 10);
  }

  var STYLE_LAB_BASE = {
    paper: "warm",
    accent: "terracotta",
    density: "cozy",
    graph: "line",
    picture: "icon",
    corners: "soft",
    type: "system",
    motion: "press",
    show: "status",
    spring: "still",
    lift: "soft",
    start: "phone",
    idea: "",
    hallmark: "",
  };
  var STYLE_LAB_CHOICES = {
    paper: { guide: 1, theme: 1, warm: 1, cool: 1, dotted: 1, white: 1, sage: 1 },
    accent: { guide: 1, theme: 1, terracotta: 1, violet: 1, green: 1, blue: 1, ink: 1, orange: 1 },
    density: { cozy: 1, tight: 1, max: 1 },
    graph: { line: 1, bars: 1, dots: 1, area: 1 },
    picture: { photo: 1, icon: 1, none: 1 },
    corners: { soft: 1, small: 1, round: 1, sharp: 1 },
    type: { system: 1, serif: 1, rounded: 1, mono: 1, condensed: 1 },
    motion: { press: 1, slider: 1, drag: 1, both: 1 },
    show: { status: 1, dots: 1, week: 1, checks: 1, lines: 1, hours: 1, names: 1 },
    spring: { still: 1, soft: 1, bouncy: 1, snappy: 1 },
    lift: { none: 1, soft: 1, raised: 1 },
    start: {
      phone: 1, apple: 1, material: 1, govuk: 1, ft: 1, duolingo: 1, carbon: 1,
      mailchimp: 1, polaris: 1, wise: 1, guardian: 1, primer: 1, uswds: 1, threads: 1,
    },
    idea: { "": 1, lamp: 1, sage: 1, orange: 1, dial: 1 },
    hallmark: {
      "": 1,
      almanac: 1, arcade: 1, atelier: 1, bloom: 1, blueprint: 1, broadside: 1, brutal: 1,
      carnival: 1, cobalt: 1, console: 1, coral: 1, darkroom: 1, dose: 1, dusk: 1,
      editorial: 1, formwork: 1, furrow: 1, garden: 1, grid: 1, halftone: 1, hedgerow: 1,
      hum: 1, ink: 1, kiln: 1, loom: 1, lumen: 1, manifesto: 1, midnight: 1, newsprint: 1,
      overprint: 1, pasteup: 1, piste: 1, refract: 1, ribbon: 1, rim: 1, riso: 1,
      solstice: 1, specimen: 1, spore: 1, sport: 1, squeeze: 1, sticker: 1, studio: 1,
      terminal: 1, terrazzo: 1, ultraviolet: 1, vantage: 1, vellum: 1, wayfind: 1, werkstatt: 1,
    },
  };

  // A guide's paper and accent only mean something while that guide is the start.
  // A Hallmark theme's paper and accent only mean something while that theme is selected.
  function settleStyleLabStart(look) {
    if (look.start !== "phone") look.hallmark = "";
    if (look.start === "phone") {
      if (look.paper === "guide") look.paper = STYLE_LAB_BASE.paper;
      if (look.accent === "guide") look.accent = STYLE_LAB_BASE.accent;
    }
    if (!look.hallmark) {
      if (look.paper === "theme") look.paper = STYLE_LAB_BASE.paper;
      if (look.accent === "theme") look.accent = STYLE_LAB_BASE.accent;
    }
    return look;
  }


  var STYLE_LAB_SLIDERS = [["edgePad",0,16],["rowGap",0,16],["fontSize",11,19],["headingScale",80,140],["numberScale",70,150],["chartHeight",60,170],["lineWidth",1,5],["dotSize",0,5],["barGap",0,80],["smoothing",0,100],["plotRadius",0,16]];
  function cleanStyleExtras(target, src) {
    src = src || {};
    target.cornerPx = [0,4,8,12].indexOf(src.cornerPx) >= 0 ? src.cornerPx : 8;
    target.chipShape = src.chipShape === "soft" ? "soft" : "square";
    target.chipSize = src.chipSize === "m" ? "m" : "s";
    target.starter = typeof src.starter === "string" ? src.starter.slice(0, 60) : "custom";
    STYLE_LAB_SLIDERS.forEach(function (sl) {
      var v = Math.round(Number(src[sl[0]]));
      target[sl[0]] = isFinite(v) ? Math.min(sl[2], Math.max(sl[1], v)) : null;
    });
    target.gridlines = src.gridlines === "off" ? "off" : "on";
    target.axisLabels = src.axisLabels === "off" ? "off" : "on";
    target.legendPos = ["top","bottom","off"].indexOf(src.legendPos) >= 0 ? src.legendPos : "bottom";
    var c = src.colors, out = null;
    if (c && typeof c === "object") {
      out = {};
      ["paper","surface","ink","muted","accent","chart"].forEach(function (k) {
        out[k] = typeof c[k] === "string" && /^#[0-9a-fA-F]{6}$/.test(c[k]) ? c[k].toLowerCase() : null;
      });
      if (!out.paper || !out.accent) out = null;
      else { out.surface = out.surface || out.paper; out.ink = out.ink || "#111111"; out.muted = out.muted || out.ink; out.chart = out.chart || out.accent; }
    }
    target.colors = out;
    return target;
  }
  function cleanStyleComments(src) {
    var out = {};
    if (!src || typeof src !== "object") return out;
    Object.keys(src).slice(0, 200).forEach(function (k) {
      var c = src[k];
      if (!c || typeof c !== "object") return;
      out[String(k).slice(0, 80)] = {
        fav: c.fav === true,
        text: String(c.text || "").slice(0, 500),
        style: String(c.style || "").slice(0, 80),
        updatedAt: String(c.updatedAt || ""),
        revisionId: String(c.revisionId || "").slice(0, 80),
      };
    });
    return out;
  }

  function cleanStyleRevisions(src) {
    var byId = {};
    (Array.isArray(src) ? src : []).slice(0, 200).forEach(function (r) {
      if (!r || !r.id || !r.section) return;
      byId[String(r.id).slice(0,80)] = {
        id: String(r.id).slice(0,80), section: String(r.section).slice(0,80),
        label: String(r.label || r.section).slice(0,100), date: String(r.date || "").slice(0,20),
        style: String(r.style || "").slice(0,80), fav: r.fav === true,
        text: String(r.text || "").slice(0,500), commentUpdatedAt: String(r.commentUpdatedAt || ""),
        changed: r.changed === true,
        changes: (Array.isArray(r.changes) ? r.changes : []).slice(0,8).map(function(x){return String(x).slice(0,160);}),
        then: String(r.then || "").slice(0,200), now: String(r.now || "").slice(0,200),
        reviewed: r.reviewed === true, reviewedAt: String(r.reviewedAt || ""),
        history: (Array.isArray(r.history) ? r.history : []).slice(-20).map(function(h){return {text:String((h&&h.text)||"").slice(0,500),fav:!!(h&&h.fav),updatedAt:String((h&&h.updatedAt)||"")};}),
        updatedAt: String(r.updatedAt || ""),
      };
    });
    return Object.keys(byId).map(function(k){return byId[k];});
  }
  function cleanStyleLab(data) {
    if (!data || typeof data !== "object" || !data.current || typeof data.current !== "object") return null;
    var current = {};
    Object.keys(STYLE_LAB_BASE).forEach(function (key) {
      var value = data.current[key];
      current[key] = STYLE_LAB_CHOICES[key][value] ? value : STYLE_LAB_BASE[key];
    });
    settleStyleLabStart(current);
    cleanStyleExtras(current, data.current);
    var looks = (Array.isArray(data.looks) ? data.looks : []).map(function (look) {
      if (!look || typeof look.name !== "string" || !String(look.name).trim() || look.id == null) return null;
      var clean = {
        id: String(look.id),
        name: String(look.name).replace(/\s+/g, " ").trim().slice(0, 40),
        savedAt: typeof look.savedAt === "string" ? look.savedAt : "",
      };
      Object.keys(STYLE_LAB_BASE).forEach(function (key) {
        var value = look[key];
        clean[key] = STYLE_LAB_CHOICES[key][value] ? value : STYLE_LAB_BASE[key];
      });
      settleStyleLabStart(clean);
      cleanStyleExtras(clean, look);
      return clean.name ? clean : null;
    }).filter(Boolean).slice(-24);
    var question = "paper";
    if (data.question && data.question !== "start" && STYLE_LAB_CHOICES[data.question]) question = data.question;
    return {
      version: 1,
      app: "style-lab",
      updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : "",
      question: question,
      current: current,
      looks: looks,
      comments: cleanStyleComments(data.comments),
      revisions: cleanStyleRevisions(data.revisions),
      layoutView: cleanLayoutView(data.layoutView),
      layoutFavs: cleanLayoutFavs(data.layoutFavs),
      layoutViewFavs: cleanLayoutViewFavs(data.layoutViewFavs),
      layoutData: cleanLayoutData(data.layoutData),
      themesSeeded: data.themesSeeded === true,
    };
  }

  // Saved rolls match by id; the copy changed most recently wins. The roll being played on
  // this phone stays the one being played.
  function mergeDiceSquare(existing, incoming) {
    if (!incoming || !Array.isArray(incoming.games)) return existing;
    if (!existing || !Array.isArray(existing.games)) return incoming;
    var games = existing.games.slice();
    incoming.games.forEach(function (game) {
      if (!game || !game.id) return;
      var at = -1;
      games.forEach(function (have, index) {
        if (have && have.id === game.id) at = index;
      });
      if (at < 0) games.push(game);
      else if ((Number(game.updatedAt) || 0) > (Number(games[at].updatedAt) || 0)) games[at] = game;
    });
    var mine = existing.stats || {};
    var theirs = incoming.stats || {};
    var bests = [mine.bestMs, theirs.bestMs].filter(function (ms) {
      return typeof ms === "number" && ms > 0;
    });
    return {
      version: 1,
      currentId: existing.currentId || incoming.currentId,
      games: games,
      stats: {
        solved: Math.max(Number(mine.solved) || 0, Number(theirs.solved) || 0),
        bestMs: bests.length ? Math.min.apply(null, bests) : null,
      },
    };
  }

  function stampBookKey(stamp) {
    return stamp ? [stamp.s, stamp.c, stamp.x, stamp.y].join("|") : "";
  }

  // Pages match by id. A matched page keeps every stamp from both copies, minus exact repeats.
  function mergeStampBookPage(base, next) {
    var days = {};
    Object.keys(base.days || {}).forEach(function (iso) {
      if (Array.isArray(base.days[iso])) days[iso] = base.days[iso].slice();
    });
    Object.keys(next.days || {}).forEach(function (iso) {
      if (!Array.isArray(next.days[iso])) return;
      var list = days[iso] || [];
      var seen = {};
      list.forEach(function (stamp) { seen[stampBookKey(stamp)] = true; });
      next.days[iso].forEach(function (stamp) {
        var key = stampBookKey(stamp);
        if (!stamp || seen[key]) return;
        seen[key] = true;
        list.push(stamp);
      });
      days[iso] = list;
    });

    var legend = (Array.isArray(base.legend) ? base.legend : []).map(function (entry) {
      return Object.assign({}, entry);
    });
    (Array.isArray(next.legend) ? next.legend : []).forEach(function (entry) {
      if (!entry) return;
      var match = null;
      legend.forEach(function (have) {
        if (have.shape === entry.shape && have.color === entry.color) match = have;
      });
      if (!match) legend.push(Object.assign({}, entry));
      else if (entry.label) match.label = entry.label;
    });

    function union(a, b) {
      var out = Array.isArray(a) ? a.slice() : [];
      (Array.isArray(b) ? b : []).forEach(function (value) {
        if (out.indexOf(value) < 0) out.push(value);
      });
      return out;
    }

    return Object.assign({}, base, {
      name: next.name || base.name,
      shapes: union(base.shapes, next.shapes),
      colors: union(base.colors, next.colors),
      sel: next.sel || base.sel,
      legend: legend,
      days: days,
    });
  }

  function mergeStampBook(existing, incoming) {
    if (!incoming || !Array.isArray(incoming.pages)) return existing;
    if (!existing || !Array.isArray(existing.pages)) return incoming;
    var pages = existing.pages.slice();
    incoming.pages.forEach(function (page) {
      if (!page || !page.id) return;
      var at = -1;
      pages.forEach(function (have, index) {
        if (have && have.id === page.id) at = index;
      });
      if (at < 0) pages.push(page);
      else pages[at] = mergeStampBookPage(pages[at], page);
    });
    return {
      version: 1,
      stampSize: incoming.stampSize != null ? incoming.stampSize : existing.stampSize,
      activePageId: existing.activePageId || incoming.activePageId,
      pages: pages,
    };
  }

  function cleanJotSlice(p) {
    if (!p || typeof p !== "object" || !Array.isArray(p.items) || !Array.isArray(p.lists)) return null;
    var items = p.items.filter(function (it) {
      return it && typeof it.id === "string" && it.id && typeof it.text === "string" && it.text;
    });
    var lists = p.lists.filter(function (l) {
      return l && typeof l.id === "string" && l.id;
    });
    // Stickies and folders came later, so an older backup has neither.
    var notes = (Array.isArray(p.notes) ? p.notes : []).filter(function (n) {
      return n && typeof n.id === "string" && n.id && typeof n.text === "string" && n.text;
    });
    var folders = (Array.isArray(p.folders) ? p.folders : []).filter(function (f) {
      return f && typeof f.id === "string" && f.id;
    });
    if (!items.length && !lists.length && !notes.length && !folders.length) return null;
    return {
      version: 1,
      items: items,
      lists: lists,
      notes: notes,
      folders: folders,
      settings: p.settings && typeof p.settings === "object" ? p.settings : {},
    };
  }

  function cleanStepCount(value) {
    if (value == null || value === "") return null;
    var raw = typeof value === "string" ? value.replace(/,/g, "").trim() : value;
    if (raw === "") return null;
    var n = Number(raw);
    if (!isFinite(n) || n < 0 || n > 250000) return null;
    return Math.round(n);
  }

  function cleanStepTargetSlice(p) {
    if (!p || typeof p !== "object") return null;
    var period = p.period === "week" || p.period === "month" || p.period === "year" ? p.period : "year";
    var asOf = /^\d{4}-\d{2}-\d{2}$/.test(p.asOf || "") ? p.asOf : "2026-11-20";
    var baselines = p.baselines && typeof p.baselines === "object" ? p.baselines : {};
    var targets = p.targets && typeof p.targets === "object" ? p.targets : {};
    var days = {};
    if (p.days && typeof p.days === "object") {
      Object.keys(p.days).forEach(function (iso) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
        var steps = cleanStepCount(p.days[iso]);
        if (steps == null) return;
        days[iso] = steps;
      });
    }
    var calMonth = /^\d{4}-\d{2}$/.test(p.calMonth || "") ? p.calMonth : asOf.slice(0, 7);
    return {
      version: 1,
      asOf: asOf,
      period: period,
      baselines: {
        week: cleanStepCount(baselines.week),
        month: cleanStepCount(baselines.month),
        year: cleanStepCount(baselines.year),
      },
      targets: {
        week: cleanStepCount(targets.week),
        month: cleanStepCount(targets.month),
        year: cleanStepCount(targets.year),
      },
      days: days,
      calMonth: calMonth,
    };
  }
  function sanitizeArubaSlice(slice) {
    var out = {
      version: slice.version || 6,
      opts: slice.opts || {},
      collapsed: slice.collapsed || {},
      wardrobeCollapsed: slice.wardrobeCollapsed || {},
      items: {},
      removed: Array.isArray(slice.removed) ? slice.removed.slice() : [],
      outfits: Array.isArray(slice.outfits) ? slice.outfits : [],
      trips: Array.isArray(slice.trips) ? slice.trips : [],
      closet: Array.isArray(slice.closet) ? slice.closet : [],
      customWardrobeCategories: Array.isArray(slice.customWardrobeCategories) ? slice.customWardrobeCategories : [],
      randomizerPool: slice.randomizerPool && typeof slice.randomizerPool === "object" ? slice.randomizerPool : {},
      storageBins: Array.isArray(slice.storageBins) ? slice.storageBins : [],
    };
    Object.keys(slice.items || {}).forEach(function (id) {
      var row = slice.items[id];
      if (!row || typeof row !== "object") return;
      out.items[id] = {
        packed: !!row.packed,
        qty: typeof row.qty === "number" ? row.qty : 1,
        custom: !!row.custom,
      };
      if (row.label) out.items[id].label = String(row.label).slice(0, 120);
      if (row.category) out.items[id].category = String(row.category).slice(0, 40);
      if (row.note) out.items[id].note = String(row.note).slice(0, 200);
      if (row.garmentTag) out.items[id].garmentTag = String(row.garmentTag).slice(0, 40);
    });
    return out;
  }

  function readKey(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function readLauncherMeta() {
    try {
      var raw = localStorage.getItem(LAUNCHER_META_KEY);
      if (!raw) return {};
      var p = JSON.parse(raw);
      return p && typeof p === "object" ? p : {};
    } catch (e) {
      return {};
    }
  }

  function writeLauncherMeta(meta) {
    try {
      localStorage.setItem(LAUNCHER_META_KEY, JSON.stringify(meta || {}));
      return true;
    } catch (e) {
      return false;
    }
  }

  function recordLastExport() {
    var meta = readLauncherMeta();
    meta.lastExportedAt = new Date().toISOString();
    writeLauncherMeta(meta);
    return meta.lastExportedAt;
  }

  function getLastExportedAt() {
    var ts = readLauncherMeta().lastExportedAt;
    var bestMs = 0;
    var best = null;
    if (typeof ts === "string") {
      var parsed = Date.parse(ts);
      if (!isNaN(parsed)) {
        bestMs = parsed;
        best = ts;
      }
    }
    try {
      var hj = parseInt(localStorage.getItem("habit-journal-last-export"), 10);
      if (hj && hj > bestMs) best = new Date(hj).toISOString();
    } catch (e) { /* ok */ }
    return best;
  }

  var EXPORT_REMINDER_DAYS = 5;
  var EXPORT_REMINDER_MS = EXPORT_REMINDER_DAYS * 24 * 60 * 60 * 1000;

  function hasSavedAppData() {
    return Object.keys(APP_REGISTRY).some(function (id) {
      return APP_REGISTRY[id].readSlice() != null;
    });
  }

  function getDaysSinceLastExport() {
    var ts = getLastExportedAt();
    if (!ts) return null;
    var d = new Date(ts);
    if (isNaN(d.getTime())) return null;
    return Math.floor((Date.now() - d.getTime()) / (24 * 60 * 60 * 1000));
  }

  function isExportReminderDue() {
    if (!hasSavedAppData()) return false;
    var ts = getLastExportedAt();
    if (!ts) return true;
    var d = new Date(ts);
    if (isNaN(d.getTime())) return true;
    return Date.now() - d.getTime() >= EXPORT_REMINDER_MS;
  }

  function getHiddenAppIds() {
    var meta = readLauncherMeta();
    return Array.isArray(meta.hiddenApps) ? meta.hiddenApps.filter(Boolean) : [];
  }

  function setHiddenAppIds(ids) {
    var meta = readLauncherMeta();
    meta.hiddenApps = (ids || []).filter(Boolean);
    writeLauncherMeta(meta);
    return meta.hiddenApps;
  }

  function getAppOrderIds() {
    var meta = readLauncherMeta();
    return Array.isArray(meta.appOrder) ? meta.appOrder.filter(Boolean) : [];
  }

  function setAppOrderIds(ids) {
    var meta = readLauncherMeta();
    meta.appOrder = (ids || []).filter(Boolean);
    writeLauncherMeta(meta);
    return meta.appOrder;
  }

  function mergeAppOrderIds(incoming) {
    if (!Array.isArray(incoming) || !incoming.length) return getAppOrderIds();
    return setAppOrderIds(incoming.filter(function (id) {
      return isKnownAppId(id);
    }));
  }

  function hideApp(appId) {
    if (!appId) return getHiddenAppIds();
    var ids = getHiddenAppIds();
    if (ids.indexOf(appId) >= 0) return ids;
    ids.push(appId);
    return setHiddenAppIds(ids);
  }

  function unhideApp(appId) {
    if (!appId) return getHiddenAppIds();
    return setHiddenAppIds(getHiddenAppIds().filter(function (id) {
      return id !== appId;
    }));
  }

  function mergeHiddenAppIds(incoming) {
    if (!Array.isArray(incoming) || !incoming.length) return getHiddenAppIds();
    var merged = getHiddenAppIds().slice();
    incoming.forEach(function (id) {
      if (id && merged.indexOf(id) < 0) merged.push(id);
    });
    return setHiddenAppIds(merged);
  }

  function isKnownAppId(appId) {
    return !!APP_REGISTRY[appId];
  }

  function deleteKey(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (e) {
      return false;
    }
  }

  function getAppStorageKeys(appId) {
    var keys = [];
    var reg = APP_REGISTRY[appId];
    if (reg) {
      keys.push(reg.storageKey);
      (reg.legacyKeys || []).forEach(function (k) {
        keys.push(k);
      });
    }
    (EXTRA_JSON_KEYS[appId] || []).forEach(function (k) {
      keys.push(k);
    });
    return keys;
  }

  function deleteAppJson(appId) {
    getAppStorageKeys(appId).forEach(deleteKey);
  }

  function getOtherStorageKeys() {
    var accounted = getAccountedStorageKeys();
    var keys = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (key && !accounted[key]) keys.push(key);
      }
    } catch (e) {}
    return keys;
  }

  function deleteOtherJson() {
    getOtherStorageKeys().forEach(deleteKey);
  }

  function deleteAppPhotos(appId) {
    var match = null;
    PHOTO_DATABASES.forEach(function (cfg) {
      if (cfg.appId === appId) match = cfg;
    });
    if (!match) return Promise.resolve();
    return clearPhotoStore(match.db, match.store);
  }

  function deleteAppData(appId) {
    if (appId === OTHER_APP_ID) {
      deleteOtherJson();
      return Promise.resolve({ ok: true, appId: appId });
    }
    if (!isKnownAppId(appId)) {
      return Promise.resolve({ ok: false, error: "Unknown app" });
    }
    deleteAppJson(appId);
    unhideApp(appId);
    return deleteAppPhotos(appId).then(function () {
      return { ok: true, appId: appId };
    });
  }

  function cleanBackup(bundle) {
    var removedApps = [];
    var removedHidden = [];
    if (!bundle || typeof bundle !== "object") {
      return { bundle: null, removedApps: removedApps, removedHidden: removedHidden };
    }
    if (!isUnifiedBackup(bundle)) {
      return { bundle: bundle, removedApps: removedApps, removedHidden: removedHidden };
    }
    var out = {
      format: bundle.format,
      version: bundle.version,
      exportedAt: bundle.exportedAt,
      excluded: Array.isArray(bundle.excluded) ? bundle.excluded.slice() : [],
      apps: {},
      launcher: { hiddenApps: [], appOrder: [] },
      _meta: { included: [] },
    };
    Object.keys(bundle.apps || {}).forEach(function (id) {
      if (isKnownAppId(id)) {
        out.apps[id] = bundle.apps[id];
      } else {
        removedApps.push(id);
      }
    });
    out._meta.included = Object.keys(out.apps);
    if (bundle.launcher && Array.isArray(bundle.launcher.hiddenApps)) {
      bundle.launcher.hiddenApps.forEach(function (id) {
        if (isKnownAppId(id)) out.launcher.hiddenApps.push(id);
        else removedHidden.push(id);
      });
    }
    if (bundle.launcher && Array.isArray(bundle.launcher.appOrder)) {
      bundle.launcher.appOrder.forEach(function (id) {
        if (isKnownAppId(id)) out.launcher.appOrder.push(id);
      });
    }
    return { bundle: out, removedApps: removedApps, removedHidden: removedHidden };
  }

  function summarizeCleanResult(result) {
    if (!result) return "";
    var parts = [];
    if (result.removedApps && result.removedApps.length) {
      parts.push(
        result.removedApps.length +
          " removed app" +
          (result.removedApps.length === 1 ? "" : "s") +
          ": " +
          result.removedApps.map(appLabel).join(", ")
      );
    }
    if (result.removedHidden && result.removedHidden.length) {
      parts.push(
        result.removedHidden.length +
          " old hidden-app" +
          (result.removedHidden.length === 1 ? "" : "s")
      );
    }
    return parts.length ? parts.join("; ") : "Already clean";
  }

  function formatBytes(bytes) {
    var n = Number(bytes);
    if (!isFinite(n) || n < 0) return "—";
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10 * 1024 ? 1 : 0) + " KB";
    if (n < 1024 * 1024 * 1024) return (n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0) + " MB";
    return (n / (1024 * 1024 * 1024)).toFixed(1) + " GB";
  }

  function getAppJsonBytes(appId) {
    var total = 0;
    var reg = APP_REGISTRY[appId];
    if (reg) {
      var keys = [reg.storageKey].concat(reg.legacyKeys || []);
      keys.forEach(function (key) {
        var val = readKey(key);
        if (val) total += (key.length + val.length) * 2;
      });
    }
    (EXTRA_JSON_KEYS[appId] || []).forEach(function (key) {
      var val = readKey(key);
      if (val) total += (key.length + val.length) * 2;
    });
    return total;
  }

  function getAccountedStorageKeys() {
    var keys = {};
    keys[LAUNCHER_META_KEY] = true;
    Object.keys(APP_REGISTRY).forEach(function (appId) {
      var reg = APP_REGISTRY[appId];
      keys[reg.storageKey] = true;
      (reg.legacyKeys || []).forEach(function (k) {
        keys[k] = true;
      });
      (EXTRA_JSON_KEYS[appId] || []).forEach(function (k) {
        keys[k] = true;
      });
    });
    return keys;
  }

  function getOtherJsonBytes() {
    var accounted = getAccountedStorageKeys();
    var total = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key || accounted[key]) continue;
        var val = localStorage.getItem(key) || "";
        total += (key.length + val.length) * 2;
      }
    } catch (e) {}
    return total;
  }

  function clearPhotoStore(dbName, storeName) {
    return new Promise(function (resolve, reject) {
      var req;
      try {
        req = indexedDB.open(dbName);
      } catch (e) {
        reject(e);
        return;
      }
      req.onerror = function () {
        reject(req.error || new Error("Could not open photo database"));
      };
      req.onsuccess = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.close();
          resolve(0);
          return;
        }
        var tx = db.transaction(storeName, "readwrite");
        tx.objectStore(storeName).clear();
        tx.oncomplete = function () {
          db.close();
          resolve(1);
        };
        tx.onerror = function () {
          db.close();
          reject(tx.error);
        };
      };
    });
  }

  function getLocalStorageBytes() {
    var total = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key) continue;
        var val = localStorage.getItem(key) || "";
        total += (key.length + val.length) * 2;
      }
    } catch (e) {}
    return total;
  }

  function idbSumStoreBytes(dbName, storeName) {
    return new Promise(function (resolve) {
      var req;
      try {
        req = indexedDB.open(dbName);
      } catch (e) {
        resolve(0);
        return;
      }
      req.onerror = function () {
        resolve(0);
      };
      req.onsuccess = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(storeName)) {
          db.close();
          resolve(0);
          return;
        }
        var tx = db.transaction(storeName, "readonly");
        var store = tx.objectStore(storeName);
        var allReq = store.getAll();
        allReq.onsuccess = function () {
          var rows = allReq.result || [];
          var bytes = 0;
          rows.forEach(function (row) {
            if (row instanceof Blob) bytes += row.size;
            else if (typeof row === "string") bytes += row.length * 2;
          });
          db.close();
          resolve(bytes);
        };
        allReq.onerror = function () {
          db.close();
          resolve(0);
        };
      };
    });
  }

  function getIndexedDBPhotoBytes() {
    return Promise.all(
      PHOTO_DATABASES.map(function (cfg) {
        return idbSumStoreBytes(cfg.db, cfg.store);
      })
    ).then(function (parts) {
      var total = 0;
      parts.forEach(function (n) {
        total += n;
      });
      return total;
    });
  }

  function getStorageBreakdown() {
    var rows = {};
    Object.keys(APP_REGISTRY).forEach(function (appId) {
      rows[appId] = {
        appId: appId,
        label: appLabel(appId),
        jsonBytes: getAppJsonBytes(appId),
        photoBytes: 0,
      };
    });
    if (EXTRA_JSON_KEYS["world-cup-2026"]) {
      rows["world-cup-2026"] = {
        appId: "world-cup-2026",
        label: appLabel("world-cup-2026"),
        jsonBytes: getAppJsonBytes("world-cup-2026"),
        photoBytes: 0,
      };
    }
    return Promise.all(
      PHOTO_DATABASES.map(function (cfg) {
        return idbSumStoreBytes(cfg.db, cfg.store).then(function (bytes) {
          return { appId: cfg.appId, photoBytes: bytes };
        });
      })
    ).then(function (photoParts) {
      photoParts.forEach(function (p) {
        if (!rows[p.appId]) {
          rows[p.appId] = {
            appId: p.appId,
            label: appLabel(p.appId),
            jsonBytes: getAppJsonBytes(p.appId),
            photoBytes: 0,
          };
        }
        rows[p.appId].photoBytes = p.photoBytes;
      });
      var apps = Object.keys(rows)
        .map(function (id) {
          var r = rows[id];
          r.totalBytes = r.jsonBytes + r.photoBytes;
          return r;
        })
        .filter(function (r) {
          return r.totalBytes > 0;
        })
        .sort(function (a, b) {
          return b.totalBytes - a.totalBytes;
        });
      return {
        apps: apps,
        otherJsonBytes: getOtherJsonBytes(),
      };
    });
  }

  function formatAppStorageParts(row) {
    var parts = [];
    if (row.photoBytes > 0) parts.push(formatBytes(row.photoBytes) + " photos");
    if (row.jsonBytes > 0) parts.push(formatBytes(row.jsonBytes) + " data");
    return parts.length ? parts.join(" · ") : "—";
  }

  function getStorageStats() {
    var localBytes = getLocalStorageBytes();
    var lastExportedAt = getLastExportedAt();
    var estimatePromise =
      typeof navigator !== "undefined" && navigator.storage && navigator.storage.estimate
        ? navigator.storage.estimate().catch(function () {
            return null;
          })
        : Promise.resolve(null);
    return Promise.all([estimatePromise, getIndexedDBPhotoBytes(), getStorageBreakdown()]).then(function (parts) {
      var estimate = parts[0];
      var photoBytes = parts[1];
      var breakdown = parts[2];
      return {
        localStorageBytes: localBytes,
        photoBytes: photoBytes,
        totalBytes: estimate && typeof estimate.usage === "number" ? estimate.usage : localBytes + photoBytes,
        quotaBytes: estimate && typeof estimate.quota === "number" ? estimate.quota : null,
        lastExportedAt: lastExportedAt,
        breakdown: breakdown,
      };
    });
  }

  function formatExportDate(iso) {
    if (!iso) return "Never";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "Never";
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function appLabel(appId) {
    return APP_LABELS[appId] || appId.replace(/-/g, " ").replace(/\b\w/g, function (c) {
      return c.toUpperCase();
    });
  }

  function listBundleApps(bundle) {
    if (!isUnifiedBackup(bundle)) return [];
    var out = [];
    Object.keys(APP_REGISTRY).forEach(function (id) {
      var slice = bundle.apps[id];
      if (slice == null) return;
      var reg = APP_REGISTRY[id];
      out.push({
        id: id,
        label: appLabel(id),
        summary: reg.summarize(slice),
      });
    });
    out.sort(function (a, b) {
      return a.label.localeCompare(b.label);
    });
    return out;
  }

  function writeKey(key, json) {
    try {
      localStorage.setItem(key, json);
      return true;
    } catch (e) {
      return false;
    }
  }

  function isUnifiedBackup(obj) {
    return !!(obj && obj.format === FORMAT && obj.apps && typeof obj.apps === "object");
  }

  function getAppSlice(bundle, appId) {
    if (!bundle) return null;
    if (isUnifiedBackup(bundle)) {
      var slice = bundle.apps[appId];
      return slice === undefined ? null : slice;
    }
    var reg = APP_REGISTRY[appId];
    if (reg && reg.isLegacy(bundle)) return bundle;
    return null;
  }

  function isLegacyAppBackup(obj, appId) {
    var reg = APP_REGISTRY[appId];
    return !!(reg && reg.isLegacy(obj));
  }

  function exportAll() {
    var apps = {};
    var included = [];
    Object.keys(APP_REGISTRY).forEach(function (id) {
      var slice = APP_REGISTRY[id].readSlice();
      if (slice != null) {
        apps[id] = slice;
        included.push(id);
      }
    });
    return cleanBackup({
      format: FORMAT,
      version: BUNDLE_VERSION,
      exportedAt: new Date().toISOString(),
      excluded: ["philly-dates-menu-photos", "aruba-packing-wardrobe-photos", "meal-menu-photos-v1", "adhd-tracker-photos-v1", "dont-forget-photos-v1", "process-guide-photos-v1"],
      apps: apps,
      launcher: { hiddenApps: getHiddenAppIds(), appOrder: getAppOrderIds() },
      _meta: { included: included },
    }).bundle;
  }

  function summarizeBundle(bundle) {
    if (!isUnifiedBackup(bundle)) return "Invalid backup file";
    var parts = [];
    var count = 0;
    Object.keys(APP_REGISTRY).forEach(function (id) {
      var slice = bundle.apps[id];
      if (slice == null) return;
      count++;
      var reg = APP_REGISTRY[id];
      parts.push(reg.summarize(slice));
    });
    if (!count) return "No app data in file";
    return count + " app" + (count === 1 ? "" : "s") + ": " + parts.join("; ");
  }

  function importAll(bundle, options) {
    options = options || {};
    var mode = options.mode || "merge";
    var only = Array.isArray(options.appIds) ? options.appIds : null;
    var cleaned = cleanBackup(bundle);
    bundle = cleaned.bundle;
    if (!isUnifiedBackup(bundle)) {
      return { ok: false, error: "Not a cursor-apps backup file", cleaned: cleaned };
    }
    var imported = [];
    var failed = [];
    var skipped = [];
    Object.keys(APP_REGISTRY).forEach(function (id) {
      var slice = bundle.apps[id];
      if (slice == null) return;
      if (only && only.indexOf(id) < 0) {
        skipped.push(id);
        return;
      }
      var reg = APP_REGISTRY[id];
      var toWrite = slice;
      if (mode === "merge" && reg.mergeSlice) {
        toWrite = reg.mergeSlice(reg.readSlice(), slice);
      }
      if (reg.writeSlice(toWrite)) imported.push(id);
      else failed.push(id);
    });
    if (bundle.launcher && Array.isArray(bundle.launcher.hiddenApps)) {
      mergeHiddenAppIds(bundle.launcher.hiddenApps);
    }
    if (bundle.launcher && Array.isArray(bundle.launcher.appOrder) && bundle.launcher.appOrder.length) {
      mergeAppOrderIds(bundle.launcher.appOrder);
    }
    return {
      ok: failed.length === 0,
      imported: imported,
      failed: failed,
      skipped: skipped,
      summary: summarizeBundle(bundle),
      mode: mode,
      cleaned: cleaned,
    };
  }

  function downloadBundle(bundle, filename, options) {
    options = options || {};
    if (options.recordExport !== false) recordLastExport();
    var blob = new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename || defaultFilename();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function defaultFilename() {
    var d = new Date();
    var stamp =
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0");
    return "cursor-apps-backup-" + stamp + ".json";
  }

  function cleanedFilename() {
    return defaultFilename().replace("cursor-apps-backup-", "cursor-apps-backup-cleaned-");
  }

  function parseBackupFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        try {
          resolve(JSON.parse(reader.result));
        } catch (e) {
          reject(new Error("Invalid JSON"));
        }
      };
      reader.onerror = function () {
        reject(new Error("Could not read file"));
      };
      reader.readAsText(file);
    });
  }

  var AppsBackup = {
    FORMAT: FORMAT,
    BUNDLE_VERSION: BUNDLE_VERSION,
    OTHER_APP_ID: OTHER_APP_ID,
    APP_REGISTRY: APP_REGISTRY,
    APP_LABELS: APP_LABELS,
    isUnifiedBackup: isUnifiedBackup,
    isKnownAppId: isKnownAppId,
    getAppSlice: getAppSlice,
    isLegacyAppBackup: isLegacyAppBackup,
    exportAll: exportAll,
    importAll: importAll,
    cleanBackup: cleanBackup,
    summarizeCleanResult: summarizeCleanResult,
    deleteAppData: deleteAppData,
    summarizeBundle: summarizeBundle,
    listBundleApps: listBundleApps,
    downloadBundle: downloadBundle,
    defaultFilename: defaultFilename,
    cleanedFilename: cleanedFilename,
    parseBackupFile: parseBackupFile,
    getStorageStats: getStorageStats,
    getStorageBreakdown: getStorageBreakdown,
    formatAppStorageParts: formatAppStorageParts,
    getLocalStorageBytes: getLocalStorageBytes,
    clearPhotoStore: clearPhotoStore,
    PHOTO_DATABASES: PHOTO_DATABASES,
    formatBytes: formatBytes,
    formatExportDate: formatExportDate,
    getLastExportedAt: getLastExportedAt,
    recordLastExport: recordLastExport,
    EXPORT_REMINDER_DAYS: EXPORT_REMINDER_DAYS,
    hasSavedAppData: hasSavedAppData,
    getDaysSinceLastExport: getDaysSinceLastExport,
    isExportReminderDue: isExportReminderDue,
    getHiddenAppIds: getHiddenAppIds,
    setHiddenAppIds: setHiddenAppIds,
    hideApp: hideApp,
    unhideApp: unhideApp,
    getAppOrderIds: getAppOrderIds,
    setAppOrderIds: setAppOrderIds,
    mergeAppOrderIds: mergeAppOrderIds,
  };

  global.AppsBackup = AppsBackup;
})(typeof window !== "undefined" ? window : global);
