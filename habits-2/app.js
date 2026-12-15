/* Habits 2.0. Starts empty. Never reads or writes habit-journal localStorage.
   Imported journals live only in habits-2-v1. Style Lab is read for its look. */
(function () {
  "use strict";

  var KEY = "habits-2-v1";
  var TODAY = startOfDay(new Date());
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var DOW_L = ["S", "M", "T", "W", "T", "F", "S"];
  var CAT_COLOR = {
    general: "#94a3b8",
    fitness: "#ff8a3d",
    health: "#2dd4a8",
    media: "#f472b6",
    work: "#60a5fa",
    home: "#fbbf24",
    food: "#fb923c",
    daily: "#38bdf8",
    mind: "#a78bfa"
  };
  var CHARTS = ["line", "area", "stacked-bar", "grouped-bar", "bar", "scatter", "heatmap", "dow", "cumulative", "rolling"];
  var CHART_LABEL = {
    line: "Line",
    "stacked-bar": "Stacked bars",
    "grouped-bar": "Grouped bars",
    bar: "Bar",
    area: "Area",
    scatter: "Scatter",
    heatmap: "Heatmap",
    dow: "Day of week",
    cumulative: "Cumulative",
    rolling: "Rolling average"
  };

  var RANGE_OPTS = [["7", "1W"], ["30", "30D"], ["90", "90D"], ["ytd", "YTD"], ["365", "1Y"]];
  var FONTS = {
    system: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    serif: '"Iowan Old Style", Palatino, "Palatino Linotype", Georgia, serif',
    rounded: 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, -apple-system, sans-serif',
    mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
    condensed: '"Arial Narrow", "Helvetica Neue Condensed", "Franklin Gothic Medium", Impact, sans-serif'
  };
  var PAPERS = {
    warm: { bg: "#f4ebe3", surface: "#fffaf6", ink: "#2c1c12", muted: "#7a6456", border: "#ead9cc" },
    cool: { bg: "#eef1f4", surface: "#ffffff", ink: "#14202b", muted: "#5c6b78", border: "#d5dee6" },
    dotted: { bg: "#fbfaf5", surface: "#ffffff", ink: "#111111", muted: "#6f6a63", border: "#e4e0d8" },
    white: { bg: "#ffffff", surface: "#f7f7f5", ink: "#111111", muted: "#6b6b66", border: "#e6e6e1" },
    sage: { bg: "#91a583", surface: "#f3f6f0", ink: "#1c2416", muted: "#3e4a38", border: "#d5e0cc" }
  };
  var ACCENTS = {
    terracotta: { hex: "#c2410c", soft: "#ffedd5", on: "#fffaf6" },
    violet: { hex: "#8b5cf6", soft: "#ede9fe", on: "#ffffff" },
    green: { hex: "#15803d", soft: "#dcfce7", on: "#ffffff" },
    blue: { hex: "#1d4ed8", soft: "#dbeafe", on: "#ffffff" },
    ink: { hex: "", soft: "#f3efe8", on: "#ffffff" },
    orange: { hex: "#bf7b58", soft: "#f6e6da", on: "#1a120c", text: "#8a4e2c" }
  };
  var CORNERS = { soft: "16px", small: "8px", round: "28px", sharp: "2px" };
  var GUIDES = {
    apple: { paper: { bg: "#f2f2f7", surface: "#ffffff", ink: "#000000", muted: "#6e6e73", border: "#c6c6c8" }, accent: { hex: "#007aff", soft: "#e0efff", on: "#ffffff" } },
    material: { paper: { bg: "#fffbfe", surface: "#ffffff", ink: "#1c1b1f", muted: "#625b71", border: "#e7e0ec" }, accent: { hex: "#6750a4", soft: "#eaddff", on: "#ffffff" } },
    govuk: { paper: { bg: "#ffffff", surface: "#f4f8fb", ink: "#0b0c0c", muted: "#484949", border: "#cecece" }, accent: { hex: "#0f7a52", soft: "#cfe4dc", on: "#ffffff" } },
    ft: { paper: { bg: "#fff1e5", surface: "#fff9f5", ink: "#33302e", muted: "#66605c", border: "#e6d9ce" }, accent: { hex: "#0d7680", soft: "#f2dfce", on: "#ffffff" } },
    duolingo: { paper: { bg: "#ffffff", surface: "#ffffff", ink: "#4b4b4b", muted: "#777777", border: "#e5e5e5" }, accent: { hex: "#58cc02", soft: "#d7ffb8", on: "#ffffff", text: "#3f9400" } },
    carbon: { paper: { bg: "#ffffff", surface: "#f4f4f4", ink: "#161616", muted: "#525252", border: "#e0e0e0" }, accent: { hex: "#0f62fe", soft: "#d0e2ff", on: "#ffffff" } },
    mailchimp: { paper: { bg: "#ffffff", surface: "#f6f6f4", ink: "#241c15", muted: "#5d5245", border: "#dedddc" }, accent: { hex: "#ffe01b", soft: "#fff6b8", on: "#241c15", text: "#241c15" } },
    polaris: { paper: { bg: "#f1f1f1", surface: "#ffffff", ink: "#303030", muted: "#616161", border: "#e3e3e3" }, accent: { hex: "#303030", soft: "#ebebeb", on: "#ffffff" } },
    wise: { paper: { bg: "#ffffff", surface: "#ecefeb", ink: "#0e0f0c", muted: "#454745", border: "#e2e2e1" }, accent: { hex: "#9fe870", soft: "#ecefeb", on: "#163300", text: "#163300" } },
    guardian: { paper: { bg: "#ffffff", surface: "#f6f6f6", ink: "#121212", muted: "#707070", border: "#dcdcdc" }, accent: { hex: "#052962", soft: "#c1d8fc", on: "#ffffff" } },
    primer: { paper: { bg: "#ffffff", surface: "#f6f8fa", ink: "#1f2328", muted: "#59636e", border: "#d1d9e0" }, accent: { hex: "#1f883d", soft: "#dafbe1", on: "#ffffff" } },
    uswds: { paper: { bg: "#ffffff", surface: "#f0f0f0", ink: "#1b1b1b", muted: "#565c65", border: "#dfe1e2" }, accent: { hex: "#005ea2", soft: "#d9e8f6", on: "#ffffff" } },
    threads: { paper: { bg: "#ffffff", surface: "#ffffff", ink: "#000000", muted: "#737373", border: "#efefef" }, accent: { hex: "#000000", soft: "#f3f3f3", on: "#ffffff" } }
  };
  var DUSK = {
    font: '"Wix Madefor Display", ui-sans-serif, system-ui, sans-serif',
    fontHref: "https://fonts.googleapis.com/css2?family=Wix+Madefor+Display:wght@400;500;600&family=Wix+Madefor+Text:wght@400;500;600&display=swap",
    radius: "18px",
    shadow: "0 1px 0 oklch(100% 0 0 / 0.06) inset, 0 40px 80px -32px oklch(8% 0.02 268 / 0.7)",
    paper: {
      bg: "oklch(17.5% 0.014 268)", bgHex: "#0e1017",
      surface: "oklch(21% 0.016 268)", surfaceHex: "#151820",
      ink: "oklch(96% 0.006 75)", inkHex: "#f4f1ed",
      muted: "oklch(70% 0.016 262)", mutedHex: "#999fa9",
      border: "oklch(30% 0.016 266)", borderHex: "#2a2e36"
    },
    accent: { value: "oklch(77% 0.10 274)", hex: "#a0b0f4", soft: "oklch(91% 0.038 274)", on: "oklch(19% 0.035 274)", text: "oklch(77% 0.10 274)" },
    look: { corners: "soft", type: "system", lift: "raised" }
  };
  var THEMES = {
    current: { paper: "warm", accent: "terracotta", corners: "soft", type: "system", lift: "soft", hallmark: "", start: "" },
    ink: { paper: "white", accent: "ink", corners: "sharp", type: "condensed", lift: "none", hallmark: "", start: "" },
    night: { paper: "theme", accent: "theme", corners: "soft", type: "system", lift: "raised", hallmark: "dusk", start: "" },
    field: { paper: "sage", accent: "green", corners: "round", type: "rounded", lift: "soft", hallmark: "", start: "" }
  };

  var KPI_CARD_IDS = ["tile:habits", "tile:today", "tile:streak", "tile:logged", "tile:dow", "tile:recent"];
  var KPI_LABELS = { "tile:habits": "Habits", "tile:today": "Today", "tile:streak": "Best streak", "tile:logged": "Days logged", "tile:dow": "Day of week", "tile:recent": "Recent" };
  var store = loadStore();
  var ui = {
    view: store.settings.view || "bento",
    plotPane: "build",
    editingId: null,
    draft: null,
    settingsOpen: false,
    months: {},
    armClear: false,
    armDelete: "",
    chartState: {},
    expandKey: "",
    dailyIso: "",
    dailyFilter: "all",
    editHabitId: "",
    editCell: null,
    pad: null,
    promptWhen: "",
    justPinned: "",
    arranging: false,
    styleOpenKey: "",
    bentoIds: [],
    ynExpanded: false
  };
  var indexToken = 1;
  var indexSeen = 0;
  var indexCache = null;
  var toastTimer = 0;

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function isoOf(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parseIso(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    if (d.getFullYear() !== +m[1] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) return null;
    return d;
  }
  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
  }
  function diffDays(a, b) {
    return Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function uid() {
    return "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2200);
  }
  function storageSet(key, value) {
    if (String(key).indexOf("habit-journal") === 0 || String(key).indexOf("style-lab") === 0) {
      throw new Error("Refusing to write " + key);
    }
    localStorage.setItem(key, value);
  }
  function weekStart() {
    return store.settings.weekStart === 1 ? 1 : 0;
  }
  function hasJournal() {
    return !!(store.journal && store.journal.habits && store.journal.habits.length);
  }

  function defaultSettings() {
    return {
      theme: "lab",
      density: "compact",
      weekStart: 0,
      defaultRange: "30",
      showHidden: false,
      showNotes: true,
      numberFormat: "compact",
      sort: "category",
      categories: {},
      view: "bento"
    };
  }
  function loadStore() {
    var empty = {
      settings: defaultSettings(),
      plots: [],
      openGroups: {},
      expanded: [],
      plotRanges: {},
      plotStyles: {},
      habitConfig: {},
      bentoLayout: { order: [], width: {}, height: {}, hidden: KPI_CARD_IDS.slice() },
      quickAdds: [],
      dailyPrompt: { date: "", opens: 0, lastOpenMs: 0 },
      hiddenToday: {},
      groupColors: {},
      journal: null
    };
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return empty;
      var p = JSON.parse(raw);
      if (!p || typeof p !== "object") return empty;
      empty.settings = Object.assign(defaultSettings(), p.settings || {});
      empty.plots = Array.isArray(p.plots) ? p.plots : [];
      empty.openGroups = p.openGroups && typeof p.openGroups === "object" ? p.openGroups : {};
      empty.expanded = Array.isArray(p.expanded) ? p.expanded : [];
      empty.plotRanges = p.plotRanges && typeof p.plotRanges === "object" ? p.plotRanges : {};
      empty.plotStyles = p.plotStyles && typeof p.plotStyles === "object" ? p.plotStyles : {};
      empty.habitConfig = p.habitConfig && typeof p.habitConfig === "object" ? p.habitConfig : {};
      empty.bentoLayout = sanitizeBentoLayout(p.bentoLayout);
      empty.quickAdds = sanitizeQuickAdds(p.quickAdds);
      if (p.dailyPrompt && typeof p.dailyPrompt === "object") empty.dailyPrompt = { date: String(p.dailyPrompt.date || ""), opens: Math.max(0, parseInt(p.dailyPrompt.opens, 10) || 0), lastOpenMs: parseInt(p.dailyPrompt.lastOpenMs, 10) || 0 };
      empty.hiddenToday = p.hiddenToday && typeof p.hiddenToday === "object" ? p.hiddenToday : {};
      empty.groupColors = sanitizeGroupColors(p.groupColors);
      empty.journal = p.journal && Array.isArray(p.journal.habits) ? p.journal : null;
    } catch (e) { /* keep empty */ }
    return empty;
  }
  function payload() {
    return {
      version: 1,
      app: "habits-2",
      updatedAt: new Date().toISOString(),
      settings: store.settings,
      plots: store.plots,
      openGroups: store.openGroups,
      expanded: store.expanded,
      plotRanges: store.plotRanges,
      plotStyles: store.plotStyles || {},
      habitConfig: store.habitConfig,
      bentoLayout: sanitizeBentoLayout(store.bentoLayout),
      quickAdds: sanitizeQuickAdds(store.quickAdds),
      dailyPrompt: store.dailyPrompt,
      hiddenToday: store.hiddenToday,
      groupColors: sanitizeGroupColors(store.groupColors),
      journal: store.journal
    };
  }
  function persist() {
    try { storageSet(KEY, JSON.stringify(payload())); }
    catch (e) { toast("Couldn't save on this phone"); }
  }

  function withHex(paper) {
    return {
      bg: paper.bg,
      bgHex: paper.bgHex || paper.bg,
      surface: paper.surface,
      surfaceHex: paper.surfaceHex || paper.surface,
      ink: paper.ink,
      inkHex: paper.inkHex || paper.ink,
      muted: paper.muted,
      mutedHex: paper.mutedHex || paper.muted,
      border: paper.border,
      borderHex: paper.borderHex || paper.border
    };
  }
  function themeOf(current) {
    if (!current || !current.hallmark) return null;
    if (typeof HALLMARK_CATALOG !== "undefined" && HALLMARK_CATALOG.themes && HALLMARK_CATALOG.themes[current.hallmark]) {
      return HALLMARK_CATALOG.themes[current.hallmark];
    }
    if (current.hallmark === "dusk") return DUSK;
    return null;
  }
  function paperOf(current) {
    var theme = themeOf(current);
    if (current.paper === "theme" && theme) return withHex(theme.paper);
    var guide = GUIDES[current.start];
    if (current.paper === "guide" && guide) return withHex(guide.paper);
    return withHex(PAPERS[current.paper] || PAPERS.warm);
  }
  function accentOf(current, paper) {
    var theme = themeOf(current);
    if (current.accent === "theme" && theme) {
      return { hex: theme.accent.value, soft: theme.accent.soft, on: theme.accent.on || paper.surface, text: theme.accent.text || theme.accent.value };
    }
    var guide = GUIDES[current.start];
    if (current.accent === "guide" && guide) {
      return { hex: guide.accent.hex, soft: guide.accent.soft, on: guide.accent.on || "#fff", text: guide.accent.text || guide.accent.hex };
    }
    if (current.accent === "ink") {
      return { hex: paper.ink, soft: paper.border, on: paper.bg, text: paper.ink };
    }
    var named = ACCENTS[current.accent] || ACCENTS.terracotta;
    return { hex: named.hex || paper.ink, soft: named.soft, on: named.on || "#fff", text: named.text || named.hex || paper.ink };
  }
  function radiusOf(current) {
    var theme = themeOf(current);
    if (theme && theme.look && current.corners === theme.look.corners && theme.radius) return theme.radius;
    return CORNERS[current.corners] || "10px";
  }
  function hexChannels(hex) {
    if (!hex || String(hex).charAt(0) !== "#" || String(hex).length < 7) return null;
    var n = parseInt(String(hex).slice(1, 7), 16);
    if (!isFinite(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function luminance(hex) {
    var rgb = hexChannels(hex);
    if (!rgb) return 0;
    var lin = rgb.map(function (c) {
      c = c / 255;
      return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }
  function shadowOf(current, paper) {
    var theme = themeOf(current);
    if (theme && theme.look && current.lift === theme.look.lift && theme.shadow) return theme.shadow;
    if (current.lift === "none") return "none";
    var lightInk = luminance(paper.inkHex) > 0.62;
    if (lightInk) {
      return current.lift === "raised"
        ? "0 16px 32px color-mix(in srgb, var(--ink) 28%, transparent)"
        : "0 8px 20px color-mix(in srgb, var(--ink) 16%, transparent)";
    }
    return current.lift === "raised" ? "0 16px 32px rgba(44, 28, 18, 0.18)" : "0 8px 20px rgba(44, 28, 18, 0.08)";
  }
  function activeLook() {
    var id = store.settings.theme || "lab";
    if (THEMES[id]) return THEMES[id];
    try {
      var saved = JSON.parse(localStorage.getItem("style-lab-v1") || "null");
      if (saved && saved.current && typeof saved.current === "object") return saved.current;
    } catch (e) { /* fall through */ }
    return THEMES.current;
  }
  function applyLook() {
    var current = activeLook();
    var paper = paperOf(current);
    var accent = accentOf(current, paper);
    var root = document.documentElement;
    var pairs = [
      ["--bg", paper.bg], ["--surface", paper.surface], ["--ink", paper.ink],
      ["--muted", paper.muted], ["--border", paper.border],
      ["--accent", accent.hex], ["--accent-soft", accent.soft], ["--on-accent", accent.on],
      ["--radius", radiusOf(current)], ["--shadow", shadowOf(current, paper)]
    ];
    pairs.forEach(function (pair) { root.style.setProperty(pair[0], pair[1]); });
    var theme = themeOf(current);
    var face = FONTS[current.type] || FONTS.system;
    if (theme && theme.look && current.type === theme.look.type && theme.font) face = theme.font;
    document.body.style.fontFamily = face;
    document.body.classList.toggle("ultra", store.settings.density === "ultra");
    document.body.classList.toggle("no-data", !hasJournal());
    document.documentElement.style.colorScheme = luminance(paper.inkHex) > 0.62 ? "dark" : "light";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", paper.bgHex || "#f4ebe3");
    var href = theme && theme.fontHref && theme.look && current.type === theme.look.type ? theme.fontHref : "";
    var link = document.getElementById("h2font");
    if (href) {
      if (!link) {
        link = document.createElement("link");
        link.id = "h2font";
        link.rel = "stylesheet";
        document.head.appendChild(link);
      }
      if (link.getAttribute("href") !== href) link.setAttribute("href", href);
    } else if (link) {
      link.parentNode.removeChild(link);
    }
  }

  function normalizeReminder(v) { return v === "morning" || v === "night" ? v : ""; }
  function reminderLabel(v) { return v === "morning" ? "Morning" : v === "night" ? "Night" : ""; }
  function normalizeHabit(h) {
    if (!h || typeof h !== "object") return null;
    var id = String(h.id || "").slice(0, 80);
    if (!id) return null;
    var type = h.type === "yesno" || h.type === "number" || h.type === "counter" || h.type === "time" ? h.type : "number";
    var exclude = [];
    if (Array.isArray(h.excludeDays)) {
      h.excludeDays.forEach(function (d) {
        var n = parseInt(d, 10);
        if (n >= 0 && n <= 6 && exclude.indexOf(n) < 0) exclude.push(n);
      });
    }
    var out = {
      id: id,
      name: String(h.name || "Habit").slice(0, 80),
      type: type,
      step: isFinite(+h.step) ? +h.step : 1,
      category: String(h.category || "general").toLowerCase().slice(0, 40) || "general",
      pinned: !!h.pinned,
      hidden: !!h.hidden,
      daily: h.daily == null ? true : !!h.daily,
      reminder: normalizeReminder(h.reminder || h.dailyWhen),
      unit: String(h.unit || "").slice(0, 16),
      excludeDays: type === "yesno" ? exclude : []
    };
    if (/^#[0-9a-fA-F]{6}$/.test(String(h.color || ""))) out.color = String(h.color).toLowerCase();
    return out;
  }
  function labelize(id) {
    var s = String(id || "general").replace(/[_-]+/g, " ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function normalizeJournal(raw) {
    if (!raw || !Array.isArray(raw.habits)) return null;
    var habits = [];
    raw.habits.forEach(function (h) {
      var n = normalizeHabit(h);
      if (n) habits.push(n);
    });
    if (!habits.length) return null;
    var cells = {};
    var notes = {};
    if (raw.cells && typeof raw.cells === "object") {
      Object.keys(raw.cells).forEach(function (k) {
        var v = raw.cells[k];
        if (typeof v === "number" && isFinite(v)) cells[k] = v;
      });
    }
    if (raw.cellNotes && typeof raw.cellNotes === "object") {
      Object.keys(raw.cellNotes).forEach(function (k) {
        var n = raw.cellNotes[k];
        if (typeof n === "string" && n.trim()) notes[k] = n.trim().slice(0, 160);
      });
    }
    var categories = [];
    var seen = {};
    if (Array.isArray(raw.categories)) {
      raw.categories.forEach(function (c) {
        if (!c || c.id == null) return;
        var id = String(c.id).toLowerCase().slice(0, 40);
        if (!id || seen[id]) return;
        seen[id] = true;
        categories.push({ id: id, label: String(c.label || labelize(id)).slice(0, 40) });
      });
    }
    habits.forEach(function (h) {
      if (!seen[h.category]) {
        seen[h.category] = true;
        categories.push({ id: h.category, label: labelize(h.category) });
      }
    });
    var outJ = { version: raw.version || 2, habits: habits, cells: cells, cellNotes: notes, categories: categories };
    if (raw.dailyPrompt && typeof raw.dailyPrompt === "object") outJ.dailyPrompt = { date: String(raw.dailyPrompt.date || ""), opens: Math.max(0, parseInt(raw.dailyPrompt.opens, 10) || 0), lastOpenMs: parseInt(raw.dailyPrompt.lastOpenMs, 10) || 0 };
    if (raw.todayDismissed && typeof raw.todayDismissed === "object") outJ.hiddenToday = raw.todayDismissed;
    if (raw.hiddenToday && typeof raw.hiddenToday === "object") outJ.hiddenToday = raw.hiddenToday;
    return outJ;
  }
  function parseKey(key) {
    var m = /^(.*)-(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
    if (!m) return null;
    var d = parseIso(m[2] + "-" + m[3] + "-" + m[4]);
    if (!d) return null;
    return { id: m[1], iso: m[2] + "-" + m[3] + "-" + m[4] };
  }
  function ensureIndex() {
    if (!hasJournal()) return null;
    if (indexSeen === indexToken && indexCache) return indexCache;
    var values = {};
    var notes = {};
    var min = "";
    Object.keys(store.journal.cells || {}).forEach(function (key) {
      var p = parseKey(key);
      if (!p) return;
      var v = store.journal.cells[key];
      if (typeof v !== "number" || !isFinite(v)) return;
      if (!values[p.id]) values[p.id] = {};
      values[p.id][p.iso] = v;
      if (!min || p.iso < min) min = p.iso;
    });
    Object.keys(store.journal.cellNotes || {}).forEach(function (key) {
      var p = parseKey(key);
      if (!p) return;
      var n = store.journal.cellNotes[key];
      if (typeof n !== "string" || !n.trim()) return;
      if (!notes[p.id]) notes[p.id] = {};
      notes[p.id][p.iso] = n.trim();
    });
    indexCache = { values: values, notes: notes, min: min };
    indexSeen = indexToken;
    return indexCache;
  }
  function bumpIndex() { indexToken += 1; indexCache = null; }
  function lookup(id, iso) {
    var idx = ensureIndex();
    if (!idx || !idx.values[id]) return null;
    var v = idx.values[id][iso];
    return typeof v === "number" ? v : null;
  }
  function catOn(id) { return store.settings.categories[id] !== false; }
  function visibleHabits() {
    if (!hasJournal()) return [];
    return store.journal.habits.filter(function (h) {
      if (!store.settings.showHidden && h.hidden) return false;
      if (!catOn(h.category)) return false;
      return true;
    });
  }
  function orderedCategories() {
    if (!hasJournal()) return [];
    var list = (store.journal.categories || []).map(function (c) {
      return { id: c.id, label: c.label || labelize(c.id) };
    });
    var seen = {};
    list.forEach(function (c) { seen[c.id] = true; });
    store.journal.habits.forEach(function (h) {
      if (!seen[h.category]) {
        seen[h.category] = true;
        list.push({ id: h.category, label: labelize(h.category) });
      }
    });
    return list;
  }
  function sanitizeGroupColors(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).slice(0, 40).forEach(function (id) {
      var c = cleanHex(raw[id]);
      if (c) out[String(id).slice(0, 40)] = c;
    });
    return out;
  }
  function groupColor(catId) {
    var g = sanitizeGroupColors(store.groupColors)[catId];
    return g || CAT_COLOR[catId || "general"] || "#c2410c";
  }
  function habitColor(h) {
    var g = h && sanitizeGroupColors(store.groupColors)[h.category];
    if (g) return g;
    if (h && h.color) return h.color;
    return CAT_COLOR[(h && h.category) || "general"] || "#c2410c";
  }
  function cleanHex(v) {
    v = String(v || "").trim();
    if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(v)) return ("#" + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]).toLowerCase();
    return "";
  }
  function sanitizePlotStyle(raw) {
    var out = { colors: {}, maColor: "", lineWidth: 2.2, barOpacity: 1 };
    if (!raw || typeof raw !== "object") return out;
    if (raw.colors && typeof raw.colors === "object") {
      Object.keys(raw.colors).slice(0, 40).forEach(function (id) {
        var c = cleanHex(raw.colors[id]);
        if (c) out.colors[String(id).slice(0, 80)] = c;
      });
    }
    out.maColor = cleanHex(raw.maColor);
    var lw = parseFloat(raw.lineWidth);
    if (isFinite(lw)) out.lineWidth = Math.min(5, Math.max(1, Math.round(lw * 10) / 10));
    var bo = parseFloat(raw.barOpacity);
    if (isFinite(bo)) out.barOpacity = Math.min(1, Math.max(0.2, Math.round(bo * 100) / 100));
    return out;
  }
  function plotStyleOf(plot) { return sanitizePlotStyle(plot && plot.style); }
  function seriesColor(plot, h) {
    var st = plotStyleOf(plot);
    return st.colors[h.id] || habitColor(h);
  }

  function globalRange() {
    var r = store.settings.defaultRange || "30";
    return ["7", "30", "90", "ytd", "365", "all"].indexOf(r) >= 0 ? r : "30";
  }
  function effectiveRange(plot) {
    var key = plotKey(plot);
    if (store.plotRanges && store.plotRanges[key]) return store.plotRanges[key];
    if (plot && plot.rangeOwn && plot.range && plot.range !== "global") return plot.range;
    if (key === "draft" && plot && plot.range && plot.range !== "global") return plot.range;
    return globalRange();
  }
  function rangeChipsHtml(key, current, act) {
    return '<div class="range-bar" role="group" aria-label="Date range">' + RANGE_OPTS.map(function (pair) {
      return '<button type="button" class="range-chip' + (current === pair[0] ? " is-on" : "") + '" data-act="' + act + '" data-key="' + esc(key || "") + '" data-range="' + pair[0] + '" aria-pressed="' + (current === pair[0]) + '">' + pair[1] + "</button>";
    }).join("") + "</div>";
  }
  function globalRangeBarHtml() {
    return '<div class="range-row"><span class="range-lab">Range</span>' + rangeChipsHtml("", globalRange(), "global-range") + "</div>";
  }
  function findHabit(id) {
    if (!hasJournal()) return null;
    for (var i = 0; i < store.journal.habits.length; i++) if (store.journal.habits[i].id === id) return store.journal.habits[i];
    return null;
  }
  function applyHabitConfig() {
    if (!hasJournal() || !store.habitConfig) return;
    store.journal.habits.forEach(function (h) {
      var c = store.habitConfig[h.id];
      if (!c) return;
      if (c.name) h.name = String(c.name).slice(0, 80);
      if (c.category) h.category = String(c.category).toLowerCase().slice(0, 40);
      if (isFinite(+c.step) && +c.step !== 0) h.step = +c.step;
      if (c.daily != null) h.daily = !!c.daily;
      if (c.unit != null) h.unit = String(c.unit).slice(0, 16);
      if (c.reminder != null) h.reminder = normalizeReminder(c.reminder);
      if (c.pinned != null) h.pinned = !!c.pinned;
    });
    // ensure categories exist for configured habits
    if (!Array.isArray(store.journal.categories)) store.journal.categories = [];
    var seen = {};
    store.journal.categories.forEach(function (c) { seen[c.id] = true; });
    store.journal.habits.forEach(function (h) {
      if (!seen[h.category]) { seen[h.category] = true; store.journal.categories.push({ id: h.category, label: labelize(h.category) }); }
    });
  }
  function updateHabitConfig(id, cfg) {
    var h = findHabit(id);
    if (!h) return null;
    store.habitConfig[id] = Object.assign({}, store.habitConfig[id] || {}, cfg);
    applyHabitConfig();
    bumpIndex(); persist();
    return h;
  }
  function setCellValue(id, iso, value) {
    if (!hasJournal() || !parseIso(iso)) return null;
    if (!store.journal.cells || typeof store.journal.cells !== "object") store.journal.cells = {};
    var key = id + "-" + iso;
    if (value == null || value === "" || !isFinite(+value)) delete store.journal.cells[key];
    else store.journal.cells[key] = +value;
    bumpIndex(); persist();
    return lookup(id, iso);
  }
  function logDelta(id, iso, dir) {
    var h = findHabit(id);
    if (!h) return null;
    var cur = lookup(id, iso);
    if (cur === NA_VALUE) return setCellValue(id, iso, null); // tap clears N/A, any type
    if (h.type === "yesno") return setCellValue(id, iso, cur >= 1 ? 0 : 1);
    var step = isFinite(+h.step) && +h.step !== 0 ? Math.abs(+h.step) : 1;
    var next = (cur == null ? 0 : cur) + dir * step;
    if (next < 0) next = 0;
    return setCellValue(id, iso, Math.round(next * 1000) / 1000);
  }
  function isExcluded(habit, date) {
    if (!habit || habit.type !== "yesno" || !habit.excludeDays || !habit.excludeDays.length) return false;
    return habit.excludeDays.indexOf(date.getDay()) >= 0;
  }
  var NA_VALUE = -1;
  function isNA(habit, value) { return !!habit && value === NA_VALUE; }
  function isHit(habit, value) {
    if (value == null) return false;
    if (habit.type === "yesno") return value >= 1;
    return value > 0;
  }
  function metric(habit, value) {
    if (value == null || !isFinite(value)) return null;
    if (habit.type === "yesno") return value === NA_VALUE ? null : value >= 1 ? 1 : 0;
    if (habit.type === "time") return value / 3600;
    return value;
  }
  function formatNum(n) {
    if (n == null || !isFinite(n)) return "—";
    var abs = Math.abs(n);
    var compact = store.settings.numberFormat !== "full";
    if (compact && abs >= 10000) {
      var k = n / 1000;
      return (abs >= 100000 ? Math.round(k) : Math.round(k * 10) / 10) + "k";
    }
    if (abs >= 100) return Math.round(n).toLocaleString("en-US");
    var r = Math.round(n * 10) / 10;
    if (Math.abs(r - Math.round(r)) < 0.05) return String(Math.round(r));
    return r.toFixed(1);
  }
  function formatPct(n) {
    if (!isFinite(n)) return "—";
    return Math.round(n) + "%";
  }
  function formatValue(habit, value) {
    if (value == null || !isFinite(value)) return "—";
    if (habit.type === "yesno") {
      if (value === NA_VALUE) return "N/A";
      if (value === 2) return "◐";
      return value >= 1 ? "✓" : "✗";
    }
    if (habit.type === "time") {
      var s = Math.max(0, Math.round(value));
      var h = Math.floor(s / 3600);
      var m = Math.floor((s % 3600) / 60);
      if (h) return h + "h " + m + "m";
      return m + "m";
    }
    return formatNum(value);
  }

  /* v5: daily reminder popup (Habit Journal semantics) + number/time pads.
     Morning-tagged: every open from 4 AM until closed out. Night/end-of-day-
     tagged: every open from 8 PM. Closed out = logged today or Hide. */
  var PROMPT_MORNING_HOUR = 4;
  var PROMPT_NIGHT_HOUR = 20;
  var PROMPT_OPEN_GAP_MS = 60 * 1000;
  function recordOpen(prompt, iso, nowMs) {
    var cur = prompt && typeof prompt === "object" ? prompt : { date: "", opens: 0, lastOpenMs: 0 };
    if (cur.date !== iso) cur = { date: iso, opens: 0, lastOpenMs: 0 };
    if (cur.opens > 0 && nowMs - (cur.lastOpenMs || 0) < PROMPT_OPEN_GAP_MS) return cur;
    cur.opens += 1;
    cur.lastOpenMs = nowMs;
    return cur;
  }
  function promptWhenForHour(hour) { if (hour >= PROMPT_NIGHT_HOUR) return "night"; return hour >= PROMPT_MORNING_HOUR ? "morning" : ""; }
  function shouldShowPrompt(when, opens, count) {
    return !!when && opens >= 1 && count > 0;
  }
  function hiddenIdsToday() {
    var iso = isoOf(TODAY);
    if (!store.hiddenToday || typeof store.hiddenToday !== "object") store.hiddenToday = {};
    Object.keys(store.hiddenToday).forEach(function (k) { if (k !== iso) delete store.hiddenToday[k]; });
    return Array.isArray(store.hiddenToday[iso]) ? store.hiddenToday[iso] : [];
  }
  function isHiddenToday(id) { return hiddenIdsToday().indexOf(id) >= 0; }
  function setHiddenToday(id, hide) {
    var iso = isoOf(TODAY);
    var list = hiddenIdsToday().slice();
    var at = list.indexOf(id);
    if (hide && at < 0) list.push(id);
    if (!hide && at >= 0) list.splice(at, 1);
    if (list.length) store.hiddenToday[iso] = list; else delete store.hiddenToday[iso];
    persist();
  }
  function promptItems(when) {
    if (!hasJournal()) return [];
    var iso = isoOf(TODAY);
    return store.journal.habits.filter(function (h) {
      if (h.hidden || normalizeReminder(h.reminder) !== when) return false;
      if (isExcluded(h, TODAY) || isHiddenToday(h.id)) return false;
      return lookup(h.id, iso) == null;
    });
  }
  function promptRowHtml(h) {
    var iso = isoOf(TODAY);
    var v = lookup(h.id, iso);
    var step = isFinite(+h.step) && +h.step !== 0 ? Math.abs(+h.step) : 1;
    var cat = orderedCategories().filter(function (c) { return c.id === h.category; })[0];
    var html = '<div class="prompt-row"><div class="prompt-copy"><div class="prompt-name">' + esc(h.name) + '</div>' +
      '<div class="prompt-cat">' + esc(cat ? cat.label : labelize(h.category)) + " · " + esc(reminderLabel(h.reminder)) + "</div></div>";
    if (h.type === "yesno") {
      html += '<button type="button" class="log-btn check-btn prompt-check" data-act="prompt-toggle" data-id="' + esc(h.id) + '">' + (v >= 1 ? "✓ Done" : (v === 0 ? "✗ No" : v === NA_VALUE ? "– N/A" : "○ Tag")) + "</button>";
    } else {
      if (h.type === "counter") html += '<button type="button" class="log-btn plus" data-act="prompt-delta" data-id="' + esc(h.id) + '" aria-label="Add ' + step + '">+' + esc(formatNum(step)) + "</button>";
      html += '<button type="button" class="log-val prompt-val" data-act="prompt-edit" data-id="' + esc(h.id) + '">' + esc(v == null ? "Log" : formatValue(h, v)) + "</button>";
    }
    html += '<button type="button" class="text-btn prompt-hide" data-act="prompt-hide" data-id="' + esc(h.id) + '">Hide</button></div>';
    return html;
  }
  function paintPrompt() {
    var host = document.getElementById("dailyPrompt");
    if (!host || host.hidden || !ui.promptWhen) return;
    var items = promptItems(ui.promptWhen);
    if (!items.length) { closePrompt(); return; }
    var night = ui.promptWhen === "night";
    host.innerHTML = '<div class="prompt-panel" role="dialog" aria-modal="true" aria-label="' + (night ? "Nightly daily" : "Morning daily") + '">' +
      '<div class="sheet-head"><h2>' + (night ? "Nightly daily" : "Morning daily") + '</h2>' +
      '<button type="button" class="chart-close" data-act="prompt-close" aria-label="Close">✕</button></div>' +
      '<p class="hint">' + (night ? "End of day — every open until closed out" : "After 4 AM — every open until closed out") + " · tap to log, Hide when done</p>" +
      '<div class="prompt-list">' + items.map(promptRowHtml).join("") + "</div>" +
      '<div class="prompt-actions"><button type="button" class="ghost-btn prompt-hide-all" data-act="prompt-hide-all">Hide all</button>' +
      '<button type="button" class="ghost-btn prompt-later" data-act="prompt-close">Not now</button></div></div>';
  }
  function openPrompt(when) {
    var host = document.getElementById("dailyPrompt");
    if (!host) {
      host = document.createElement("div");
      host.id = "dailyPrompt"; host.className = "prompt-sheet";
      document.body.appendChild(host);
      host.addEventListener("click", function (e) { if (e.target === host) closePrompt(); });
    }
    ui.promptWhen = when;
    host.hidden = false;
    paintPrompt();
  }
  function closePrompt() {
    ui.promptWhen = "";
    var host = document.getElementById("dailyPrompt");
    if (host) { host.hidden = true; host.innerHTML = ""; }
  }
  function maybeShowPrompt(isOpen) {
    if (!hasJournal() || ui.pad || ui.editHabitId || ui.editCell) return;
    var iso = isoOf(TODAY);
    if (isOpen) {
      store.dailyPrompt = recordOpen(store.dailyPrompt, iso, Date.now());
      persist();
    }
    var when = promptWhenForHour(new Date().getHours());
    var opens = store.dailyPrompt && store.dailyPrompt.date === iso ? store.dailyPrompt.opens : 0;
    var items = when ? promptItems(when) : [];
    // Already shown this open (Not now / rapid visibility toggle): don't re-spam.
    var alreadyShown = isOpen && store.dailyPrompt && store.dailyPrompt.shownOpen === opens && opens >= 1;
    if (!alreadyShown && shouldShowPrompt(when, opens, items.length)) {
      if (store.dailyPrompt) { store.dailyPrompt.shownOpen = opens; persist(); }
      openPrompt(when);
    } else if (ui.promptWhen) paintPrompt();
  }
  function refreshAfterLog() {
    renderMain({ keepScroll: true });
    if (ui.promptWhen) paintPrompt();
  }

  /* Pads. Number/counter store the raw number. Time stores SECONDS
     (metric() divides by 3600, formatValue renders h/m) — never minutes. */
  function parsePadNumber(text) {
    var t = String(text == null ? "" : text).replace(/,/g, "").trim();
    if (!/^-?\d*(\.\d*)?$/.test(t) || t === "" || t === "." || t === "-") return null;
    var n = parseFloat(t);
    if (!isFinite(n) || Math.abs(n) > 99999999) return null;
    return Math.round(n * 1000) / 1000;
  }
  function parseDurationSeconds(text) {
    var t = String(text == null ? "" : text).trim().toLowerCase().replace(/\s+/g, "");
    if (!t) return null;
    var m = /^(\d+):([0-5]?\d)$/.exec(t) || /^(\d+)h(?:([0-5]?\d)m?)?$/.exec(t);
    if (m) return (+m[1]) * 3600 + (+(m[2] || 0)) * 60;
    m = /^(\d+)m$/.exec(t);
    if (m) return (+m[1]) * 60;
    var n = parsePadNumber(t);
    if (n == null || n < 0) return null;
    if (t.indexOf(".") >= 0) return Math.round(n * 3600); // 6.75 = 6h45
    if (n > 24) return Math.round(n * 60); // 405 = minutes
    return Math.round(n * 3600); // 7 = 7h
  }
  function padDigitsNext(digits, key) {
    var d = String(digits || "");
    if (key === "back") return d.slice(0, -1);
    if (key === "clear") return "";
    if (key === ".") {
      if (d.indexOf(".") >= 0) return d;
      return d ? d + "." : "0.";
    }
    if (!/^[0-9]$/.test(key)) return d;
    if (d === "0") d = "";
    var dot = d.indexOf(".");
    if (dot >= 0 && d.slice(dot + 1).length >= 3) return d;
    if (dot < 0 && d.length >= 8) return d;
    return d + key;
  }
  function openPad(id, iso, fromPrompt) {
    var h = findHabit(id);
    if (!h) return;
    var v = lookup(id, iso);
    if (h.type === "time") {
      var totalMin = v == null ? null : Math.round(v / 60);
      ui.pad = { id: id, iso: iso, kind: "time", fromPrompt: !!fromPrompt, field: "h",
        h: totalMin == null ? "" : String(Math.floor(totalMin / 60)),
        m: totalMin == null ? "" : String(totalMin % 60), digits: "" };
    } else {
      ui.pad = { id: id, iso: iso, kind: "number", fromPrompt: !!fromPrompt, field: "n",
        digits: v == null ? "" : String(v), h: "", m: "" };
    }
    ui.editCell = null; ui.editHabitId = "";
    paintPad();
  }
  function closePad() {
    var back = ui.pad && ui.pad.fromPrompt;
    ui.pad = null;
    var host = document.getElementById("padSheet");
    if (host) { host.hidden = true; host.innerHTML = ""; }
    if (back && ui.promptWhen) paintPrompt();
  }
  function padDisplayText() {
    var p = ui.pad;
    if (!p) return "—";
    if (p.kind === "time") return (p.h || "—") + "h " + (p.m === "" ? "—" : pad(+p.m || 0)) + "m";
    return p.digits || "—";
  }
  function paintPad() {
    var p = ui.pad;
    if (!p) return;
    var h = findHabit(p.id);
    if (!h) { closePad(); return; }
    var host = document.getElementById("padSheet");
    if (!host) {
      host = document.createElement("div");
      host.id = "padSheet"; host.className = "prompt-sheet pad-sheet";
      document.body.appendChild(host);
      host.addEventListener("click", function (e) { if (e.target === host) closePad(); });
    }
    var keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "back"];
    if (p.kind === "number") keys.push(".");
    var grid = keys.map(function (k) {
      var label = k === "clear" ? "Clear" : k === "back" ? "⌫" : k;
      return '<button type="button" class="pad-key' + (k === "clear" || k === "back" ? " pad-act" : "") + '" data-act="pad-key" data-k="' + k + '">' + label + "</button>";
    }).join("");
    var head = '<div class="sheet-head"><h2>' + esc(h.name) + '</h2><button type="button" class="chart-close" data-act="pad-close" aria-label="Close">✕</button></div>' +
      '<p class="hint">' + esc(p.iso) + (h.unit ? " · " + esc(h.unit) : "") + (p.kind === "time" ? " · hours + minutes" : "") + "</p>";
    var body;
    if (p.kind === "time") {
      body = '<div class="pad-time-fields">' +
        '<button type="button" class="pad-field' + (p.field === "h" ? " is-on" : "") + '" data-act="pad-field" data-f="h"><b>' + esc(p.h || "—") + '</b><span>h</span></button>' +
        '<button type="button" class="pad-field' + (p.field === "m" ? " is-on" : "") + '" data-act="pad-field" data-f="m"><b>' + esc(p.m === "" ? "—" : pad(+p.m || 0)) + '</b><span>m</span></button></div>' +
        '<div class="pad-chips">' + [["6:00", 21600], ["6:30", 23400], ["7:00", 25200], ["7:30", 27000], ["8:00", 28800]].map(function (c) {
          return '<button type="button" class="range-chip" data-act="pad-chip" data-sec="' + c[1] + '">' + c[0] + "</button>";
        }).join("") + "</div>" +
        '<label class="field"><span>Or type (6:45 / 6h45 / 6.75)</span><input id="padTyped" type="text" inputmode="numeric" autocomplete="off" value="' + esc(p.h === "" && p.m === "" ? "" : (p.h || 0) + ":" + pad(+p.m || 0)) + '"></label>';
    } else {
      body = '<div class="pad-display" aria-live="polite">' + esc(padDisplayText()) + "</div>" +
        '<label class="field"><span>Or type</span><input id="padTyped" type="text" inputmode="decimal" pattern="[0-9]*[.]?[0-9]*" autocomplete="off" value="' + esc(p.digits) + '"></label>';
    }
    host.innerHTML = '<div class="prompt-panel pad-panel" role="dialog" aria-modal="true" aria-label="' + esc(h.name) + '">' + head + body +
      '<div class="pad-grid">' + grid + "</div>" +
      '<div class="form-actions"><button type="button" class="solid-btn" data-act="pad-save">Save</button>' +
      '<button type="button" class="text-btn" data-act="pad-clear-value">Clear value</button>' +
      '<button type="button" class="text-btn" data-act="pad-close">Cancel</button></div></div>';
    host.hidden = false;
  }
  function padKey(key) {
    var p = ui.pad;
    if (!p) return;
    if (p.kind === "number") {
      p.digits = padDigitsNext(p.digits, key);
    } else if (key === "clear") { p.h = ""; p.m = ""; p.field = "h"; }
    else if (key === "back") {
      if (p.field === "m" && p.m) p.m = p.m.slice(0, -1);
      else if (p.field === "m") p.field = "h";
      else p.h = p.h.slice(0, -1);
    } else if (/^[0-9]$/.test(key)) {
      if (p.field === "h") {
        var nh = (p.h === "0" ? "" : p.h) + key;
        if (nh.length <= 2 && +nh <= 24) { p.h = nh; p.field = "m"; }
      } else {
        var nm = (p.m === "0" ? "" : p.m) + key;
        if (nm.length <= 2 && +nm <= 59) p.m = nm;
      }
    }
    paintPad();
  }
  function savePad() {
    var p = ui.pad;
    if (!p) return;
    var typed = document.getElementById("padTyped");
    var value = null;
    if (p.kind === "time") {
      var fromFields = (p.h === "" && p.m === "") ? null : (+(p.h || 0)) * 3600 + (+(p.m || 0)) * 60;
      var typedText = typed ? typed.value.trim() : "";
      var fieldText = p.h === "" && p.m === "" ? "" : (p.h || 0) + ":" + pad(+p.m || 0);
      value = typedText && typedText !== fieldText ? parseDurationSeconds(typedText) : fromFields;
    } else {
      var typedN = typed ? typed.value.trim() : "";
      value = parsePadNumber(typedN && typedN !== p.digits ? typedN : p.digits);
    }
    if (value == null) { toast(p.kind === "time" ? "Enter hours + minutes" : "Enter a number"); return; }
    setCellValue(p.id, p.iso, value);
    closePad();
    refreshAfterLog();
  }

  function rangeLabel(range) {
    if (range === "7") return "1W";
    if (range === "30") return "30D";
    if (range === "90") return "90D";
    if (range === "365") return "1Y";
    if (range === "ytd") return "YTD";
    if (range === "global") return "Global";
    if (range === "all") return "All";
    if (range === "custom") return "Custom";
    return String(range || "30d");
  }
  function boundsFor(range, fromIso, toIso) {
    var idx = ensureIndex();
    var to = TODAY;
    if (range === "ytd") return { from: new Date(TODAY.getFullYear(), 0, 1), to: TODAY };
    if (range === "global" || !range) range = store.settings.defaultRange || "30";
    if (range === "ytd") return { from: new Date(TODAY.getFullYear(), 0, 1), to: TODAY };
    if (range === "custom") {
      var a = parseIso(fromIso) || addDays(TODAY, -29);
      var b = parseIso(toIso) || TODAY;
      if (a > b) { var swap = a; a = b; b = swap; }
      return { from: a, to: b };
    }
    if (range === "all") {
      var min = idx && idx.min ? parseIso(idx.min) : addDays(TODAY, -89);
      if (!min || min > TODAY) min = addDays(TODAY, -89);
      return { from: min, to: TODAY };
    }
    var n = parseInt(range, 10);
    if (!isFinite(n) || n < 1) n = 30;
    return { from: addDays(TODAY, -(n - 1)), to: TODAY };
  }
  function eachDay(from, to, fn) {
    var d = startOfDay(from);
    var end = startOfDay(to);
    var guard = 0;
    while (d <= end && guard < 8000) {
      fn(d, isoOf(d));
      d = addDays(d, 1);
      guard += 1;
    }
  }
  function currentStreak(habit) {
    var d = new Date(TODAY.getTime());
    if (!isExcluded(habit, d) && lookup(habit.id, isoOf(d)) == null) d = addDays(d, -1);
    while (isNA(habit, lookup(habit.id, isoOf(d)))) d = addDays(d, -1);
    var n = 0;
    var guard = 0;
    while (guard < 5000) {
      guard += 1;
      if (isExcluded(habit, d) || isNA(habit, lookup(habit.id, isoOf(d)))) { d = addDays(d, -1); continue; }
      if (!isHit(habit, lookup(habit.id, isoOf(d)))) break;
      n += 1;
      d = addDays(d, -1);
    }
    return n;
  }
  function bestStreak(habit) {
    var idx = ensureIndex();
    var start = idx && idx.min ? parseIso(idx.min) : addDays(TODAY, -120);
    if (!start) start = addDays(TODAY, -120);
    var run = 0;
    var best = 0;
    eachDay(start, TODAY, function (d) {
      if (isExcluded(habit, d) || isNA(habit, lookup(habit.id, isoOf(d)))) return;
      if (isHit(habit, lookup(habit.id, isoOf(d)))) {
        run += 1;
        if (run > best) best = run;
      } else run = 0;
    });
    return best;
  }
  function rangeStats(habit, from, to) {
    var scheduled = 0;
    var hits = 0;
    var sum = 0;
    var logged = 0;
    var last = null;
    var series = [];
    var end = to > TODAY ? TODAY : to;
    eachDay(from, end, function (d, iso) {
      if (isExcluded(habit, d) || isNA(habit, lookup(habit.id, iso))) return;
      scheduled += 1;
      var v = lookup(habit.id, iso);
      var m = v == null ? 0 : metric(habit, v);
      series.push(v == null ? 0 : m);
      if (v == null) return;
      logged += 1;
      sum += metric(habit, v);
      if (isHit(habit, v)) hits += 1;
      last = v;
    });
    if (series.length > 120) series = series.slice(series.length - 120);
    return {
      pct: scheduled ? (hits / scheduled) * 100 : 0,
      avg: logged ? sum / logged : 0,
      logged: logged,
      scheduled: scheduled,
      hits: hits,
      last: last,
      series: series
    };
  }
  function fullStats(habit, from, to) {
    var r = rangeStats(habit, from, to);
    r.streak = currentStreak(habit);
    r.best = bestStreak(habit);
    var idx = ensureIndex();
    var map = idx && idx.values[habit.id];
    r.last = null;
    r.lastIso = "";
    if (map) {
      Object.keys(map).sort().forEach(function (iso) {
        if (iso <= isoOf(TODAY) && !isNA(habit, map[iso])) { r.last = map[iso]; r.lastIso = iso; }
      });
    }
    return r;
  }
  function statsBundle() {
    var bounds = boundsFor(globalRange());
    var map = {};
    visibleHabits().forEach(function (h) { map[h.id] = fullStats(h, bounds.from, bounds.to); });
    return { bounds: bounds, map: map };
  }
  function sortList(list, map) {
    var mode = store.settings.sort;
    return list.slice().sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      if (mode === "streak") return ((map[b.id] ? map[b.id].streak : 0) - (map[a.id] ? map[a.id].streak : 0)) || a.name.localeCompare(b.name);
      if (mode === "pct") return ((map[b.id] ? map[b.id].pct : 0) - (map[a.id] ? map[a.id].pct : 0)) || a.name.localeCompare(b.name);
      return a.name.localeCompare(b.name);
    });
  }
  function bentoOrder(map) {
    var vis = visibleHabits();
    if (store.settings.sort !== "category") return sortList(vis, map);
    var out = [];
    orderedCategories().forEach(function (c) {
      out = out.concat(sortList(vis.filter(function (h) { return h.category === c.id; }), map));
    });
    return out;
  }
  function dayRate(habits, date) {
    if (date > TODAY) return null;
    var scheduled = 0;
    var hits = 0;
    habits.forEach(function (h) {
      if (isExcluded(h, date) || isNA(h, lookup(h.id, isoOf(date)))) return;
      scheduled += 1;
      if (isHit(h, lookup(h.id, isoOf(date)))) hits += 1;
    });
    if (!scheduled) return null;
    return hits / scheduled;
  }

  function sparkSvg(series, color) {
    var vals = (series || []).map(function (v) { return v == null || !isFinite(v) ? 0 : v; });
    if (!vals.length) vals = [0];
    var max = Math.max.apply(null, vals.concat([0.001]));
    var w = 100;
    var h = 28;
    var gut = 30; // dedicated y-label gutter: labels never sit on points
    var line = [];
    var poly = [gut + "," + h];
    vals.forEach(function (v, i) {
      var x = gut + (vals.length === 1 ? w / 2 : (i / (vals.length - 1)) * w);
      var y = h - 2 - (v / max) * (h - 4);
      var pt = x.toFixed(2) + "," + y.toFixed(2);
      line.push(pt);
      poly.push(pt);
    });
    poly.push((gut + w) + "," + h);
    var realMax = Math.max.apply(null, vals.concat([0]));
    return '<span class="spark-wrap"><svg class="spark" viewBox="0 0 130 28" preserveAspectRatio="none" aria-hidden="true">' +
      '<text class="y-gut" x="27" y="7" text-anchor="end" fill="var(--muted)" font-size="7">' + esc(formatNum(realMax)) + '</text>' +
      '<text class="y-gut" x="27" y="17" text-anchor="end" fill="var(--muted)" font-size="7">' + esc(formatNum(realMax / 2)) + '</text>' +
      '<polygon points="' + poly.join(" ") + '" fill="' + esc(color) + '" opacity="0.2"/><polyline points="' + line.join(" ") + '" fill="none" stroke="' + esc(color) + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg></span>';
  }

  function fmtShort(d) { return MON[d.getMonth()] + " " + d.getDate(); }

  function buildBuckets(from, to, bucket) {
    var out = [];
    var end = startOfDay(to);
    var cursor = startOfDay(from);
    if (bucket === "week") {
      var back = (cursor.getDay() - weekStart() + 7) % 7;
      cursor = addDays(cursor, -back);
    } else if (bucket === "month") {
      cursor = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    }
    var guard = 0;
    while (cursor <= end && guard < 2500) {
      guard += 1;
      var next = bucket === "month"
        ? new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
        : addDays(cursor, bucket === "week" ? 7 : 1);
      var sliceEnd = addDays(next, -1);
      if (sliceEnd > end) sliceEnd = end;
      var sliceStart = cursor < from ? startOfDay(from) : cursor;
      if (sliceStart <= sliceEnd) {
        var label = bucket === "month" ? MON[cursor.getMonth()] : fmtShort(sliceStart);
        out.push({ start: sliceStart, end: sliceEnd, label: label });
      }
      cursor = next;
    }
    return out;
  }
  function aggValue(habit, start, end, agg) {
    var scheduled = 0;
    var hits = 0;
    var sum = 0;
    var n = 0;
    var stop = end > TODAY ? TODAY : end;
    eachDay(start, stop, function (d) {
      if (isExcluded(habit, d) || isNA(habit, lookup(habit.id, isoOf(d)))) return;
      scheduled += 1;
      var v = lookup(habit.id, isoOf(d));
      if (v == null) return;
      n += 1;
      sum += metric(habit, v) || 0;
      if (isHit(habit, v)) hits += 1;
    });
    if (!scheduled && !n) return null;
    if (agg === "pct") return scheduled ? (hits / scheduled) * 100 : 0;
    if (agg === "avg") return n ? sum / n : null;
    return n ? sum : (scheduled ? 0 : null);
  }
  function moving(values, win) {
    var half = Math.floor(win / 2);
    return values.map(function (_, i) {
      var acc = 0;
      var c = 0;
      for (var k = i - half; k <= i + half; k++) {
        if (k < 0 || k >= values.length || values[k] == null || !isFinite(values[k])) continue;
        acc += values[k];
        c += 1;
      }
      return c ? acc / c : null;
    });
  }
  function trailingMoving(values, win) {
    return values.map(function (_, i) {
      var acc = 0, c = 0;
      for (var k = Math.max(0, i - win + 1); k <= i; k++) {
        if (values[k] == null || !isFinite(values[k])) continue;
        acc += values[k]; c += 1;
      }
      return c ? acc / c : null;
    });
  }
  function plotKey(plot) { return plot && plot.id ? String(plot.id) : "draft"; }
  function chartState(plot) {
    var k = plotKey(plot);
    if (!ui.chartState[k]) {
      ui.chartState[k] = {
        ma5: !!(plot && plot.ma5), ma15: !!(plot && plot.ma15), ma30: !!(plot && plot.ma30),
        hideDaily: !!(plot && plot.hideDaily),
        scale: plot && plot.scale === "pct" ? "pct" : (plot && plot.scale === "raw" ? "raw" : "auto"),
        isolate: ""
      };
    }
    return ui.chartState[k];
  }
  function seriesFor(habit, buckets, agg, chart, bucketName) {
    var vals = buckets.map(function (b) { return aggValue(habit, b.start, b.end, agg); });
    if (chart === "bar" || chart === "stacked-bar" || chart === "grouped-bar" || chart === "cumulative" || chart === "rolling") {
      vals = vals.map(function (v) { return v == null || !isFinite(v) ? 0 : v; });
    }
    if (chart === "rolling") {
      var win = bucketName === "month" ? 3 : bucketName === "week" ? 4 : 7;
      vals = moving(vals, win);
    }
    if (chart === "cumulative") {
      var run = 0;
      vals = vals.map(function (v) { run += v || 0; return run; });
    }
    return vals;
  }
  function resolvePlotHabits(plot) {
    var vis = visibleHabits();
    if (plot.categoryId) return vis.filter(function (h) { return h.category === plot.categoryId; });
    var set = {};
    (plot.habitIds || []).forEach(function (id) { set[id] = true; });
    return vis.filter(function (h) { return set[h.id]; });
  }
  function niceMax(v) {
    if (!isFinite(v) || v <= 0) return 1;
    var pow = Math.pow(10, Math.floor(Math.log10(v)));
    var n = v / pow;
    var steps = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    var nice = 10;
    for (var si = 0; si < steps.length; si++) { if (n <= steps[si]) { nice = steps[si]; break; } }
    return nice * pow;
  }
  function chartHtml(plot, mini, expanded) {
    var habits = resolvePlotHabits(plot);
    if (!habits.length) return '<p class="hint">Pick a habit or a category.</p>';
    var chart = CHARTS.indexOf(plot.chart) >= 0 ? plot.chart : "line";
    if (chart === "scatter" && habits.length < 2) return '<p class="hint">Scatter needs two habits.</p>';
    var bounds = boundsFor(effectiveRange(plot), plot.from, plot.to);
    var bucket = plot.bucket === "week" || plot.bucket === "month" ? plot.bucket : "day";
    var agg = plot.agg === "sum" || plot.agg === "pct" ? plot.agg : "avg";
    if (chart === "heatmap") return heatmapChart(habits, bounds) + legendHtml(habits, plot, false);
    if (chart === "dow") return dowChart(habits, bounds, agg, !!plot.stacked) + legendHtml(habits, plot, false);
    if (chart === "scatter") return scatterChart(habits[0], habits[1], bounds, mini) + '<p class="chart-legend">' + esc(habits[0].name) + " vs " + esc(habits[1].name) + "</p>";
    var buckets = buildBuckets(bounds.from, bounds.to, bucket);
    if (!buckets.length) return '<p class="hint">No days in that range.</p>';
    var use = habits.length > 8 ? habits.slice(0, 8) : habits;
    var st = chartState(plot);
    var stacked = chart === "stacked-bar" || (!!plot.stacked && (chart === "bar" || chart === "area" || chart === "line"));
    var draw = chart === "stacked-bar" || chart === "grouped-bar" ? "bar" : (chart === "line" && stacked ? "area" : chart);
    if (draw === "cumulative" || draw === "rolling") draw = "line";
    var series = use.map(function (h) {
      var vals = seriesFor(h, buckets, agg, chart, bucket);
      if (plot.smooth && draw !== "bar") vals = moving(vals, 3);
      return { habit: h, vals: vals, rawVals: vals.slice(), color: seriesColor(plot, h) };
    });
    var prev = null;
    if (plot.compare && chart !== "scatter") {
      var span = diffDays(bounds.from, bounds.to) + 1;
      var prevTo = addDays(bounds.from, -1);
      var prevFrom = addDays(prevTo, -(span - 1));
      var pb = buildBuckets(prevFrom, prevTo, bucket);
      prev = use.map(function (h) {
        var vals = seriesFor(h, pb, agg, chart, bucket);
        if (plot.smooth && draw !== "bar") vals = moving(vals, 3);
        return vals;
      });
    }
    // Trim empty head/tail (Habit Journal first-data rule): line spans full width.
    var first = -1, last = -1;
    series.forEach(function (sr) { sr.vals.forEach(function (v, i) {
      if (v != null && isFinite(v)) { if (first < 0 || i < first) first = i; if (i > last) last = i; }
    }); });
    if (first > 0 || (last >= 0 && last < buckets.length - 1)) {
      buckets = buckets.slice(first, last + 1);
      series.forEach(function (sr) { sr.vals = sr.vals.slice(first, last + 1); sr.rawVals = sr.vals.slice(); });
      if (prev) prev = prev.map(function (vals) { return vals.slice(first, last + 1); });
    }
    var scalePct = agg !== "pct" && (st.scale === "pct" || (st.scale === "auto" && series.length > 1));
    if (scalePct) {
      series.forEach(function (sr) {
        var mx = 0; sr.vals.forEach(function (v) { if (isFinite(v) && v > mx) mx = v; });
        sr.high = mx;
        sr.vals = sr.vals.map(function (v) { return v == null || !mx ? v : (v / mx) * 100; });
      });
      prev = null;
    }
    var maWins = [];
    {
      if (st.ma5) maWins.push(5);
      if (st.ma15) maWins.push(15);
      if (st.ma30) maWins.push(30);
    }
    series.forEach(function (sr) {
      sr.ma = maWins.map(function (w) { return { win: w, vals: trailingMoving(sr.vals, w) }; });
    });
    var shown = st.isolate ? series.filter(function (sr) { return sr.habit.id === st.isolate; }) : series;
    if (!shown.length) shown = series;
    var goal = scalePct ? null : (isFinite(parseFloat(plot.goal)) ? parseFloat(plot.goal) : null);
    var opts = { state: st, key: plotKey(plot), scalePct: scalePct, agg: agg, style: plotStyleOf(plot), hideDaily: !!st.hideDaily && maWins.length > 0 && draw !== "bar" };
    var body = lineBarArea(shown, buckets, draw, stacked, prev, goal, scalePct ? "pct" : agg, !!mini, opts);
    if (mini) return body + legendHtml(use, plot, habits.length > 8);
    return chartToolbar(plot, st, scalePct, expanded) + body + legendHtml(use, plot, habits.length > 8, st);
  }
  function chartToolbar(plot, st, scalePct, expanded) {
    function chip(field, label, on) {
      return '<button type="button" class="chart-chip' + (on ? " is-on" : "") + '" data-act="chart-toggle" data-key="' + esc(plotKey(plot)) + '" data-field="' + field + '" aria-pressed="' + !!on + '">' + label + "</button>";
    }
    return '<div class="chart-tools">' +
      chip("ma5", "MA5", st.ma5) + chip("ma15", "MA15", st.ma15) + chip("ma30", "MA30", st.ma30) +
      chip("hideDaily", "Daily", !st.hideDaily) +
      chip("scale", scalePct ? "% high" : "Raw", scalePct) +
      '<button type="button" class="chart-chip" data-act="chart-style" data-key="' + esc(plotKey(plot)) + '" aria-label="Plot style settings" aria-expanded="' + (ui.styleOpenKey === plotKey(plot)) + '">⚙️</button>' +
      (expanded ? "" : '<button type="button" class="chart-chip" data-act="chart-expand" data-key="' + esc(plotKey(plot)) + '" aria-label="Expand chart">⛶</button>') +
      '<span class="chart-hint">hold + drag</span></div>' +
      (ui.styleOpenKey === plotKey(plot) ? plotStyleHtml(plot) : "");
  }
  function plotStyleHtml(plot) {
    var sty = plotStyleOf(plot);
    var key = esc(plotKey(plot));
    var habits = resolvePlotHabits(plot).slice(0, 8);
    var html = '<div class="plot-style" data-style-panel="' + key + '">';
    habits.forEach(function (h) {
      var c = cleanHex(sty.colors[h.id] || habitColor(h)) || "#c2410c";
      html += '<label class="ps-row"><span>' + esc(h.name) + '</span>' +
        '<input type="color" value="' + c + '" data-style-color="' + esc(h.id) + '" data-key="' + key + '" aria-label="' + esc(h.name) + ' color">' +
        '<input type="text" value="' + c + '" data-style-hex="' + esc(h.id) + '" data-key="' + key + '" maxlength="7" spellcheck="false" aria-label="' + esc(h.name) + ' hex"></label>';
    });
    var maC = sty.maColor || "#111111";
    html += '<label class="ps-row"><span>MA line</span>' +
      '<input type="color" value="' + maC + '" data-style-ma="1" data-key="' + key + '" aria-label="Moving average color">' +
      '<input type="text" value="' + (sty.maColor || "") + '" placeholder="series" data-style-mahex="1" data-key="' + key + '" maxlength="7" spellcheck="false" aria-label="Moving average hex"></label>';
    html += '<label class="ps-row"><span>Line thickness</span><input type="range" min="1" max="5" step="0.2" value="' + sty.lineWidth + '" data-style-lw="1" data-key="' + key + '"><b>' + sty.lineWidth.toFixed(1) + '</b></label>';
    html += '<label class="ps-row"><span>Bar opacity</span><input type="range" min="20" max="100" step="5" value="' + Math.round(sty.barOpacity * 100) + '" data-style-bo="1" data-key="' + key + '"><b>' + Math.round(sty.barOpacity * 100) + '%</b></label>';
    html += '<div class="ps-acts"><button type="button" data-act="chart-style-reset" data-key="' + key + '">Reset defaults</button>' +
      '<button type="button" data-act="chart-style" data-key="' + key + '">Done</button></div></div>';
    return html;
  }
  function legendHtml(habits, plot, trimmed, st) {
    var bits = habits.map(function (h) {
      var dim = st && st.isolate && st.isolate !== h.id;
      if (!st) return '<span><i style="background:' + esc(seriesColor(plot, h)) + '"></i>' + esc(h.name) + "</span>";
      return '<button type="button" class="legend-btn' + (dim ? " is-dim" : "") + '" data-act="chart-isolate" data-key="' + esc(plotKey(plot)) + '" data-id="' + esc(h.id) + '" title="Tap to isolate"><i style="background:' + esc(seriesColor(plot, h)) + '"></i>' + esc(h.name) + "</button>";
    }).join("");
    if (plot.ma5 || plot.ma15 || plot.ma30) bits += "<span>┄ MA in series color</span>";
    if (plot.compare) bits += "<span>Dashed: previous</span>";
    if (trimmed) bits += "<span>First 8 habits</span>";
    return '<div class="chart-legend">' + bits + "</div>";
  }
  function lineBarArea(series, buckets, draw, stacked, prev, goal, agg, mini, opts) {
    opts = opts || {};
    var W = 360;
    var H = mini ? 104 : 190;
    var padL = mini ? 30 : 38; // y labels live in gutter, never over points
    var padR = mini ? 2 : 6;
    var padT = 8;
    var padB = mini ? 6 : 18;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var peak = goal && goal > 0 ? goal : 0;
    series.forEach(function (s) {
      s.vals.forEach(function (v) { if (isFinite(v) && v > peak) peak = v; });
    });
    if (stacked) {
      for (var i = 0; i < buckets.length; i++) {
        var total = 0;
        series.forEach(function (s) { total += s.vals[i] || 0; });
        if (total > peak) peak = total;
      }
    }
    if (prev) {
      prev.forEach(function (vals) {
        (vals || []).forEach(function (v) { if (isFinite(v) && v > peak) peak = v; });
      });
    }
    if (agg === "pct" && !stacked) peak = Math.max(peak, 100);
    var yMax = agg === "pct" && !stacked ? 100 : niceMax(peak);
    function yPos(v) { return padT + (1 - (v / yMax)) * plotH; }
    function xCenter(i) {
      var n = buckets.length;
      if (n <= 1) return padL + plotW / 2;
      return padL + ((i + 0.5) / n) * plotW;
    }
    function xLine(i) {
      var n = buckets.length;
      if (n <= 1) return padL + plotW / 2;
      return padL + (i / (n - 1)) * plotW;
    }
    var xPt = draw === "bar" ? xCenter : xLine;
    var svg = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="' + (mini ? "none" : "xMidYMid meet") + '" role="img">';
    var ticks = mini ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
    ticks.forEach(function (f) {
      var v = yMax * f, y = yPos(v);
      svg += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="var(--border)"' + (f ? ' stroke-dasharray="2 3" opacity="0.7"' : "") + "/>";
      if (!mini || f > 0) svg += '<text class="y-gut" x="' + (padL - 3) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="var(--muted)" font-size="' + (mini ? 8 : 9) + '">' + esc(formatNum(v) + (agg === "pct" ? "%" : "")) + "</text>";
    });
    if (!mini && buckets.length) {
      var nx = Math.min(5, buckets.length);
      for (var ti = 0; ti < nx; ti++) {
        var idx = nx === 1 ? 0 : Math.round((ti / (nx - 1)) * (buckets.length - 1));
        var anchor = ti === 0 ? "start" : (ti === nx - 1 ? "end" : "middle");
        svg += '<text x="' + xPt(idx).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="' + anchor + '" fill="var(--muted)" font-size="9">' + esc(buckets[idx].label) + "</text>";
      }
    }
    if (goal != null && isFinite(goal)) {
      var gy = yPos(Math.max(0, Math.min(yMax, goal)));
      svg += '<line x1="' + padL + '" y1="' + gy + '" x2="' + (W - padR) + '" y2="' + gy + '" stroke="var(--accent)" stroke-dasharray="3 3" stroke-width="1"/>';
    }
    if (stacked && (draw === "bar" || draw === "area")) {
      var base = buckets.map(function () { return 0; });
      series.forEach(function (s) {
        var top = s.vals.map(function (v, i) { return base[i] + (v || 0); });
        if (draw === "bar") {
          var bw = plotW / buckets.length;
          top.forEach(function (v, i) {
            var y1 = yPos(v);
            var y0 = yPos(base[i]);
            var x = padL + i * bw + 1;
            svg += '<rect x="' + x.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + Math.max(0.5, bw - 2).toFixed(1) + '" height="' + Math.max(0, y0 - y1).toFixed(1) + '" fill="' + esc(s.color) + '" opacity="' + ((opts.style && opts.style.barOpacity) || 1) + '"/>';
          });
        } else {
          svg += '<path d="' + bandPath(base, top, xPt, yPos) + '" fill="' + esc(s.color) + '" opacity="' + (0.85 * ((opts.style && opts.style.barOpacity) || 1)) + '"/>';
        }
        base = top;
      });
    } else if (draw === "bar") {
      var group = plotW / buckets.length;
      var bw2 = group / series.length;
      series.forEach(function (s, si) {
        s.vals.forEach(function (v, i) {
          var y = yPos(v || 0);
          var h = yPos(0) - y;
          var x = padL + i * group + si * bw2;
          svg += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0.4, bw2 - 1).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" fill="' + esc(s.color) + '" opacity="' + ((opts.style && opts.style.barOpacity) || 1) + '"/>';
        });
      });
    } else {
      series.forEach(function (s) {
        if (!opts.hideDaily) {
          if (draw === "area") {
            var zeros = s.vals.map(function () { return 0; });
            svg += '<path d="' + bandPath(zeros, s.vals, xPt, yPos) + '" fill="' + esc(s.color) + '" opacity="0.22"/>';
          }
          svg += '<path d="' + linePath(s.vals, xPt, yPos) + '" fill="none" stroke="' + esc(s.color) + '" stroke-width="' + Math.max(1, ((opts.style && opts.style.lineWidth) || 2.2) - 0.5) + '" stroke-linejoin="round" stroke-linecap="round"/>';
          if (!mini && buckets.length <= 62) {
            s.vals.forEach(function (v, i) {
              if (v == null || !isFinite(v)) return;
              svg += '<circle cx="' + xPt(i).toFixed(1) + '" cy="' + yPos(v).toFixed(1) + '" r="2" fill="' + esc(s.color) + '" opacity="' + ((opts.style && opts.style.barOpacity) || 1) + '"/>';
            });
          }
        }
      });
    }
    // MA overlay on every chart type: stacked = cumulative MA height per series.
    (function () {
      var lw = (opts.style && opts.style.lineWidth) || 2.2;
      var maOverride = opts.style && opts.style.maColor;
      var wins = [];
      series.forEach(function (s) { (s.ma || []).forEach(function (m) { if (wins.indexOf(m.win) < 0) wins.push(m.win); }); });
      wins.forEach(function (win) {
        var cum = buckets.map(function () { return 0; });
        series.forEach(function (s) {
          var m = (s.ma || []).filter(function (x) { return x.win === win; })[0];
          if (!m) return;
          var vals = m.vals.map(function (v, i) {
            if (stacked) { cum[i] += (v || 0); return v == null ? null : cum[i]; }
            return v;
          });
          var dash = win === 5 ? "0.1 4" : (win === 15 ? "5 3" : "10 4");
          var col = maOverride || s.color;
          svg += '<path class="ma-halo" d="' + linePath(vals, xPt, yPos) + '" fill="none" stroke="#ffffff" stroke-width="' + (lw + 2) + '" stroke-linecap="round" stroke-dasharray="' + dash + '" opacity="0.55"/>';
          svg += '<path class="ma-line" data-win="' + win + '" d="' + linePath(vals, xPt, yPos) + '" fill="none" stroke="' + esc(col) + '" stroke-width="' + lw + '" stroke-linecap="round" stroke-dasharray="' + dash + '" opacity="0.98"/>';
        });
      });
    })();
    if (prev) {
      prev.forEach(function (vals, si) {
        var color = series[si] ? series[si].color : "var(--muted)";
        var n = Math.min(vals.length, buckets.length);
        var sliced = vals.slice(0, n);
        while (sliced.length < buckets.length) sliced.push(null);
        svg += '<path d="' + linePath(sliced, xPt, yPos) + '" fill="none" stroke="' + esc(color) + '" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.7"/>';
      });
    }
    svg += "</svg>";
    if (mini) return '<div class="mini-chart-wrap">' + svg + "</div>";
    var scrub = {
      labels: buckets.map(function (b) { return b.label; }),
      padL: padL, plotW: plotW, W: W, bar: draw === "bar", pct: agg === "pct",
      series: series.map(function (sr) {
        return { name: sr.habit.name, color: sr.color, vals: sr.vals, raw: sr.rawVals || sr.vals, stacked: !!stacked,
          ma: (sr.ma || []).map(function (m) { return { win: m.win, vals: m.vals }; }) };
      })
    };
    return '<div class="chart-wrap" data-scrub="' + esc(JSON.stringify(scrub)) + '">' + svg +
      '<div class="chart-cross" hidden></div><div class="chart-read" hidden></div></div>';
  }
  function linePath(vals, xCenter, yPos) {
    var d = "";
    var pen = false;
    vals.forEach(function (v, i) {
      if (v == null || !isFinite(v)) { pen = false; return; }
      d += (pen ? "L" : "M") + xCenter(i).toFixed(1) + "," + yPos(v).toFixed(1);
      pen = true;
    });
    return d;
  }
  function bandPath(bottoms, tops, xCenter, yPos) {
    var d = "";
    var started = false;
    var last = -1;
    tops.forEach(function (v, i) {
      if (v == null || !isFinite(v)) return;
      d += (started ? "L" : "M") + xCenter(i).toFixed(1) + "," + yPos(v).toFixed(1);
      started = true;
      last = i;
    });
    for (var j = last; j >= 0; j--) {
      if (tops[j] == null || !isFinite(tops[j])) continue;
      var b = bottoms[j] == null || !isFinite(bottoms[j]) ? 0 : bottoms[j];
      d += "L" + xCenter(j).toFixed(1) + "," + yPos(b).toFixed(1);
    }
    return d + "Z";
  }
  function scatterChart(a, b, bounds, mini) {
    var pts = [];
    eachDay(bounds.from, bounds.to > TODAY ? TODAY : bounds.to, function (d) {
      var xv = lookup(a.id, isoOf(d));
      var yv = lookup(b.id, isoOf(d));
      if (xv == null || yv == null || isNA(a, xv) || isNA(b, yv)) return;
      pts.push({ x: metric(a, xv) || 0, y: metric(b, yv) || 0 });
    });
    if (pts.length > 700) {
      var step = Math.ceil(pts.length / 700);
      pts = pts.filter(function (_, i) { return i % step === 0; });
    }
    var xmax = 1;
    var ymax = 1;
    pts.forEach(function (p) {
      if (p.x > xmax) xmax = p.x;
      if (p.y > ymax) ymax = p.y;
    });
    xmax = niceMax(xmax);
    ymax = niceMax(ymax);
    var W = 360;
    var H = mini ? 92 : 168;
    var padL = mini ? 30 : 34;
    var padB = mini ? 8 : 18;
    var padT = 8;
    var padR = 8;
    function xp(v) { return padL + (v / xmax) * (W - padL - padR); }
    function yp(v) { return padT + (1 - v / ymax) * (H - padT - padB); }
    var svg = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img">';
    svg += '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="var(--border)"/>';
    svg += '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (H - padB) + '" stroke="var(--border)"/>';
    svg += '<text class="y-gut" x="' + (padL - 3) + '" y="' + (padT + 3) + '" text-anchor="end" fill="var(--muted)" font-size="8">' + esc(formatNum(ymax)) + '</text>';
    svg += '<text class="y-gut" x="' + (padL - 3) + '" y="' + ((padT + H - padB) / 2 + 3) + '" text-anchor="end" fill="var(--muted)" font-size="8">' + esc(formatNum(ymax / 2)) + "</text>";
    pts.forEach(function (p) {
      svg += '<circle cx="' + xp(p.x).toFixed(1) + '" cy="' + yp(p.y).toFixed(1) + '" r="2.2" fill="' + esc(habitColor(b)) + '" opacity="0.85"/>';
    });
    if (!pts.length) svg += '<text x="' + (W / 2) + '" y="' + (H / 2) + '" text-anchor="middle" fill="var(--muted)" font-size="11">No overlapping days</text>';
    svg += "</svg>";
    return svg;
  }
  function heatmapChart(habits, bounds) {
    var days = [];
    eachDay(bounds.from, bounds.to, function (d) { days.push(d); });
    if (days.length > 400) days = days.slice(days.length - 400);
    var html = '<div class="heat-grid" style="grid-template-rows:repeat(7,10px);aspect-ratio:auto;min-height:0">';
    days.forEach(function (d) {
      var rate = dayRate(habits, d);
      var op = rate == null ? 0 : Math.max(0.08, rate);
      var title = fmtShort(d) + (rate == null ? "" : " · " + Math.round(rate * 100) + "%");
      html += '<span class="heat-cell' + (d > TODAY ? " future" : "") + '" title="' + esc(title) + '">';
      if (d <= TODAY && rate != null) html += '<i style="opacity:' + op.toFixed(2) + '"></i>';
      html += "</span>";
    });
    html += "</div>";
    return html;
  }
  function dowChart(habits, bounds, agg, stacked) {
    var letters = [];
    for (var i = 0; i < 7; i++) letters.push((weekStart() + i) % 7);
    var use = habits.length > 4 ? habits.slice(0, 4) : habits;
    var cols = letters.map(function (dow) {
      return use.map(function (h) {
        var scheduled = 0;
        var hits = 0;
        var sum = 0;
        var n = 0;
        eachDay(bounds.from, bounds.to > TODAY ? TODAY : bounds.to, function (d) {
          if (d.getDay() !== dow || isExcluded(h, d) || isNA(h, lookup(h.id, isoOf(d)))) return;
          scheduled += 1;
          var v = lookup(h.id, isoOf(d));
          if (v == null) return;
          n += 1;
          sum += metric(h, v) || 0;
          if (isHit(h, v)) hits += 1;
        });
        if (agg === "pct") return scheduled ? (hits / scheduled) * 100 : 0;
        if (agg === "avg") return n ? sum / n : 0;
        return sum;
      });
    });
    var peak = 0;
    cols.forEach(function (col) {
      if (stacked) {
        var t = col.reduce(function (s, v) { return s + v; }, 0);
        if (t > peak) peak = t;
      } else {
        col.forEach(function (v) { if (v > peak) peak = v; });
      }
    });
    if (agg === "pct") peak = Math.max(peak, 100);
    peak = peak || 1;
    var html = '<div class="dow" style="height:96px">';
    cols.forEach(function (col, i) {
      html += '<div class="dow-col"><div class="dow-track" style="display:flex;align-items:' + (stacked ? "flex-end" : "flex-end") + ";gap:1px" + '">';
      if (stacked) {
        var total = col.reduce(function (s, v) { return s + v; }, 0);
        html += '<span style="display:flex;flex-direction:column;justify-content:flex-end;width:100%;height:100%">';
        col.forEach(function (v, hi) {
          var h = (v / peak) * 100;
          html += '<i style="height:' + h.toFixed(1) + "%;background:" + esc(habitColor(use[hi])) + ";min-height:0\"></i>";
        });
        html += "</span>";
        if (!total) html += "";
      } else {
        col.forEach(function (v, hi) {
          html += '<i style="height:' + ((v / peak) * 100).toFixed(1) + "%;background:" + esc(habitColor(use[hi])) + '"></i>';
        });
      }
      html += "</div><span>" + DOW_L[letters[i]] + "</span></div>";
    });
    html += "</div>";
    return html;
  }

  function blankDraft() {
    return {
      name: "",
      habitIds: [],
      categoryId: "",
      chart: "line",
      range: "global", rangeOwn: false,
      from: "",
      to: "",
      bucket: "day",
      agg: "avg",
      smooth: false,
      ma5: true, ma15: false, ma30: false, hideDaily: false, scale: "auto",
      goal: "",
      compare: false,
      stacked: false,
      style: sanitizePlotStyle(null)
    };
  }
  function sanitizePlot(draft) {
    var chart = CHARTS.indexOf(draft.chart) >= 0 ? draft.chart : "line";
    var ids = [];
    (draft.habitIds || []).forEach(function (id) {
      id = String(id || "").slice(0, 80);
      if (id && ids.indexOf(id) < 0 && ids.length < 40) ids.push(id);
    });
    var goal = parseFloat(draft.goal);
    return {
      id: draft.id || uid(),
      name: String(draft.name || "Plot").trim().slice(0, 60) || "Plot",
      habitIds: ids,
      categoryId: String(draft.categoryId || "").slice(0, 40),
      chart: chart,
      range: ["7", "30", "90", "ytd", "365", "all", "custom", "global"].indexOf(draft.range) >= 0 ? draft.range : "30",
      rangeOwn: draft.rangeOwn != null ? !!draft.rangeOwn : !!(draft.range && draft.range !== "global"),
      from: String(draft.from || "").slice(0, 10),
      to: String(draft.to || "").slice(0, 10),
      bucket: draft.bucket === "week" || draft.bucket === "month" ? draft.bucket : "day",
      agg: draft.agg === "sum" || draft.agg === "pct" ? draft.agg : "avg",
      smooth: !!draft.smooth,
      ma5: !!draft.ma5, ma15: !!draft.ma15, ma30: !!draft.ma30,
      hideDaily: !!draft.hideDaily,
      scale: draft.scale === "pct" || draft.scale === "raw" ? draft.scale : "auto",
      goal: isFinite(goal) ? goal : null,
      compare: !!draft.compare,
      stacked: !!draft.stacked || chart === "stacked-bar",
      pinned: !!draft.pinned,
      style: sanitizePlotStyle(draft.style)
    };
  }

  function emptyHtml() {
    return '<section id="empty" class="empty">' +
      "<h2>Import habits</h2>" +
      '<p class="lead">Habits 2.0 starts empty. Import a Habit Journal export or a cursor-apps backup. Nothing is read from Habit Journal automatically.</p>' +
      '<label class="import-btn">Import JSON file<input id="importFile" type="file" accept=".json,application/json,text/plain" hidden></label>' +
      '<button type="button" class="ghost-btn" data-act="paste-import" data-from="pasteJson">Import pasted JSON</button>' +
      '<textarea id="pasteJson" placeholder="Paste Habit Journal JSON or a cursor-apps backup" spellcheck="false"></textarea>' +
      '<p class="hint">You can also drop a JSON file on this screen. Habits stay on this phone, in Habits 2.0.</p>' +
      "</section>";
  }
  function sanitizeQuickAdds(raw) {
    var out = [];
    if (!Array.isArray(raw)) return out;
    raw.forEach(function (q) {
      if (!q || typeof q !== "object" || out.length >= 12) return;
      var ids = (Array.isArray(q.habitIds) ? q.habitIds : []).map(function (x) { return String(x || "").slice(0, 80); }).filter(Boolean).slice(0, 2);
      if (!ids.length) return;
      out.push({ id: String(q.id || uid()).slice(0, 40), habitIds: ids });
    });
    return out;
  }
  function sanitizeBentoLayout(raw) {
    // v14: aggregate KPI/DOW/Recent cards are hidden by default (add back in
    // Arrange). Legacy layouts have no hidden list -> migrate them hidden.
    var out = { order: [], width: {}, height: {}, hidden: KPI_CARD_IDS.slice() };
    if (!raw || typeof raw !== "object") return out;
    if (Array.isArray(raw.hidden)) {
      out.hidden = [];
      raw.hidden.forEach(function (id) {
        id = String(id || "");
        if (id && out.hidden.indexOf(id) < 0) out.hidden.push(id);
      });
    }
    if (Array.isArray(raw.order)) raw.order.forEach(function (id) {
      id = String(id || "");
      if (id && out.order.indexOf(id) < 0) out.order.push(id);
    });
    if (raw.width && typeof raw.width === "object") Object.keys(raw.width).forEach(function (id) {
      var w = parseInt(raw.width[id], 10);
      if (w === 1 || w === 2) out.width[id] = w;
    });
    if (raw.height && typeof raw.height === "object") Object.keys(raw.height).forEach(function (id) {
      var h = parseInt(raw.height[id], 10);
      if (h >= 1 && h <= 3) out.height[id] = h;
    });
    return out;
  }
  function bentoLayout() {
    store.bentoLayout = sanitizeBentoLayout(store.bentoLayout);
    return store.bentoLayout;
  }
  // Saved order first; cards not in it (new habit / newly pinned plot) slot in
  // at their default position instead of sinking below every arranged card.
  function bentoOrderedIds(defaultIds) {
    var saved = bentoLayout().order.filter(function (id) { return defaultIds.indexOf(id) >= 0; });
    if (!saved.length) return defaultIds.slice();
    var out = saved.slice();
    defaultIds.forEach(function (id, i) {
      if (out.indexOf(id) < 0) out.splice(Math.min(i, out.length), 0, id);
    });
    return out;
  }
  function bentoWidth(id, defW) {
    var w = bentoLayout().width[id];
    return w === 1 || w === 2 ? w : (defW === 2 ? 2 : 1);
  }
  function moveBentoCard(id, dir, currentIds) {
    var ids = (currentIds && currentIds.length ? currentIds : ui.bentoIds).slice();
    var at = ids.indexOf(id);
    var to = at + (dir < 0 ? -1 : 1);
    if (at < 0 || to < 0 || to >= ids.length) return false;
    ids.splice(at, 1); ids.splice(to, 0, id);
    bentoLayout().order = ids;
    persist();
    return true;
  }
  function toggleBentoWidth(id, defW) {
    var next = bentoWidth(id, defW) === 2 ? 1 : 2;
    bentoLayout().width[id] = next;
    persist();
    return next;
  }
  function bentoHeight(id, defH) {
    var h = bentoLayout().height[id];
    return h >= 1 && h <= 3 ? h : (defH >= 1 && defH <= 3 ? defH : 1);
  }
  function cycleBentoHeight(id, defH) {
    var next = bentoHeight(id, defH) % 3 + 1;
    bentoLayout().height[id] = next;
    persist();
    return next;
  }
  function bentoUnit(id, defW, defH) { return bentoWidth(id, defW) + "×" + bentoHeight(id, defH); }
  function resetBentoLayout() {
    store.bentoLayout = { order: [], width: {}, height: {}, hidden: KPI_CARD_IDS.slice() };
    persist();
  }
  function hideBentoCard(id) {
    var lay = bentoLayout();
    if (lay.hidden.indexOf(id) < 0) lay.hidden.push(id);
    persist();
  }
  function showBentoCard(id) {
    var lay = bentoLayout();
    lay.hidden = lay.hidden.filter(function (x) { return x !== id; });
    if (lay.order.indexOf(id) < 0) lay.order.push(id);
    persist();
  }
  function arrangeActsHtml(id, defW, pos, total, defH) {
    if (!ui.arranging) return "";
    var unit = bentoUnit(id, defW, defH);
    return '<div class="card-acts arrange-acts"><span class="unit-badge" aria-label="Card size ' + unit + ' units">' + unit + "</span>" +
      '<button type="button" data-act="bento-move" data-id="' + esc(id) + '" data-dir="-1"' + (pos === 0 ? " disabled" : "") + ' aria-label="Move card earlier">◀</button>' +
      '<button type="button" data-act="bento-move" data-id="' + esc(id) + '" data-dir="1"' + (pos === total - 1 ? " disabled" : "") + ' aria-label="Move card later">▶</button>' +
      '<button type="button" data-act="bento-width" data-id="' + esc(id) + '" data-def="' + (defW === 2 ? 2 : 1) + '" aria-label="Toggle card width units">↔</button>' +
      '<button type="button" data-act="bento-height" data-id="' + esc(id) + '" data-def="' + (defH >= 1 && defH <= 3 ? defH : 1) + '" aria-label="Cycle card height units">↕</button>' +
      '<button type="button" data-act="bento-hide" data-id="' + esc(id) + '" aria-label="Hide card">Hide</button></div>';
  }
  function builderBarHtml() {
    return '<div class="builder-bar">' +
      '<button type="button" class="builder-btn" data-act="design-plot">+ Graph builder</button>' +
      '<button type="button" class="arrange-btn" data-act="quick-add-new">+ Quick add</button>' +
      (ui.arranging
        ? '<span class="builder-cap">◀▶ move · ↔ width · ↕ height units</span>' +
          '<button type="button" class="arrange-btn" data-act="bento-reset">Reset</button>' +
          '<button type="button" class="arrange-btn is-on" data-act="arrange-toggle" aria-pressed="true">✓ Done</button>'
        : '<span class="builder-cap">any habits · chart · range → pin</span>' +
          '<button type="button" class="arrange-btn" data-act="arrange-toggle" aria-pressed="false">⇅ Arrange</button>') +
      "</div>";
  }
  function bentoHtml() {
    var pack = statsBundle();
    var habits = bentoOrder(pack.map);
    var avg = 0;
    var best = { streak: 0, name: "" };
    var dates = {};
    habits.forEach(function (h) {
      var s = pack.map[h.id];
      avg += s.pct;
      if (s.streak > best.streak) best = { streak: s.streak, name: h.name };
    });
    avg = habits.length ? avg / habits.length : 0;
    var bounds = pack.bounds;
    eachDay(bounds.from, bounds.to > TODAY ? TODAY : bounds.to, function (d, iso) {
      habits.forEach(function (h) {
        if (lookup(h.id, iso) != null) dates[iso] = true;
      });
    });
    var rl = rangeLabel(globalRange());
    var todayIso = isoOf(TODAY);
    var todayLogged = habits.filter(function (h) { return lookup(h.id, todayIso) != null; }).length;
    // Every Bento card is arrangeable: built-ins, design/presets, pinned
    // custom plots and habit cards share one persisted order + width map.
    var pinnedPlots = store.plots.filter(function (p) { return p.pinned; });
    var cards = [];
    function addCard(id, defW, make, defH) { cards.push({ id: id, defW: defW, defH: defH || 1, make: make }); }
    function wcls(meta) {
      var h = bentoHeight(meta.id, meta.defH);
      return (bentoWidth(meta.id, meta.defW) === 2 ? " w2" : "") + (h > 1 ? " h" + h : "");
    }
    function acts(meta) { return arrangeActsHtml(meta.id, meta.defW, meta.pos, meta.total, meta.defH); }
    function openTile(cls, act, key, label, meta, idAttr) {
      // While arranging, tapping a card must not expand/log — controls only.
      var tap = ui.arranging ? "" : ' data-act="' + act + '"' + (key ? ' data-key="' + esc(key) + '"' : "") + ' role="button" tabindex="0"';
      return '<article class="tile' + cls + wcls(meta) + '"' + (idAttr || "") + tap +
        ' data-card="' + esc(meta.id) + '" data-unit="' + bentoUnit(meta.id, meta.defW, meta.defH) + '"' + (label ? ' aria-label="' + esc(label) + '"' : "") + ">";
    }
    addCard("tile:habits", 1, function (meta) { return kpi("Habits", String(habits.length), rl, "tile:habits", meta, openTile, acts); });
    addCard("tile:today", 1, function (meta) {
      return openTile(" kpi expandable", "goto-daily", "", "", meta) +
        '<span class="k">Today <span class="expand-ic">✎</span></span><strong>' + todayLogged + "/" + habits.length + '</strong><span class="s">logged · tap to log</span>' +
        acts(meta) + "</article>";
    });
    addCard("tile:streak", 1, function (meta) { return kpi("Best streak", String(best.streak), best.name || "No streak yet", "tile:streak", meta, openTile, acts); });
    addCard("tile:logged", 1, function (meta) { return kpi("Days logged", String(Object.keys(dates).length), "Any habit · " + rl, "tile:logged", meta, openTile, acts); });
    addCard("tile:dow", 1, function (meta) { return expandTile("Day of week", "", "tile:dow", dowTile(habits, bounds), meta, openTile, acts); }, 2);
    addCard("tile:recent", 2, function (meta) { return expandTile("Recent", "Last 7 vs prior 7", "tile:recent", trendHtml(habits), meta, openTile, acts); }, 2);
    addCard("tile:design", 2, function (meta) { return designTileHtml(meta, wcls(meta), acts); });
    var yesNo = habits.filter(function (h) { return (h.type === "yesno" && h.daily !== false) || !!h.reminder; });
    store.quickAdds = sanitizeQuickAdds(store.quickAdds);
    store.quickAdds.forEach(function (q) {
      addCard("qa:" + q.id, 1, function (meta) { return quickAddTileHtml(q, habits, meta, wcls(meta), acts); });
    });
    pinnedPlots.forEach(function (p) {
      addCard("plot:" + p.id, 1, function (meta) {
        return openTile(" mini-tile" + (ui.justPinned === p.id ? " just-pinned" : ""), "chart-expand", p.id,
            "Expand " + p.name, meta, ' id="pinned-' + esc(p.id) + '"') +
          '<div class="tile-head"><span class="pin-ic" aria-hidden="true">📌</span><h3>' + esc(p.name) + '</h3><span class="expand-ic">⛶</span></div>' +
          chartHtml(p, true) +
          acts(meta) + "</article>";
      });
    });
    habits.forEach(function (h) {
      addCard("habit:" + h.id, 1, function (meta) {
        var st = pack.map[h.id];
        var color = habitColor(h);
        return openTile(" expandable" + (h.pinned ? " is-pinned" : ""), "chart-expand", "habit:" + h.id, "Expand " + h.name, meta) +
          '<div class="tile-head"><i class="dot" style="background:' + esc(color) + '"></i><h3>' + esc(h.name) + '</h3><span class="expand-ic">⛶</span></div>' +
          sparkSvg(st.series, color) +
          '<div class="meta"><b>' + esc(formatPct(st.pct)) + "</b><span>" + st.streak + "d · avg " + esc(formatNum(st.avg)) + "</span><span>" + esc(formatValue(h, st.last)) + "</span></div>" +
          acts(meta) + "</article>";
      });
    });
    var byId = {};
    cards.forEach(function (c) { byId[c.id] = c; });
    var hiddenIds = bentoLayout().hidden;
    var visibleCards = cards.filter(function (c) { return hiddenIds.indexOf(c.id) < 0; });
    var orderedIds = bentoOrderedIds(visibleCards.map(function (c) { return c.id; }));
    ui.bentoIds = orderedIds;
    var html = builderBarHtml() + globalRangeBarHtml() + yesNoTopHtml(yesNo);
    if (ui.arranging) {
      var hiddenCards = cards.filter(function (c) { return hiddenIds.indexOf(c.id) >= 0; });
      html += '<div class="hidden-tray"><span>Hidden</span>' + (hiddenCards.length ? hiddenCards.map(function (c) {
        return '<button type="button" data-act="bento-show" data-id="' + esc(c.id) + '">+ ' + esc(KPI_LABELS[c.id] || c.id.replace(/^(tile:|habit:|plot:|qa:)/, "")) + "</button>";
      }).join("") : '<span class="s">none</span>') + "</div>";
    }
    html += '<div class="bento' + (ui.arranging ? " arranging" : "") + '">';
    orderedIds.forEach(function (id, pos) {
      var c = byId[id];
      html += c.make({ id: c.id, defW: c.defW, defH: c.defH, pos: pos, total: orderedIds.length });
    });
    html += "</div>";
    return html;
  }
  function kpi(k, n, s, key, meta, openTile, acts) {
    return openTile(" kpi expandable", "chart-expand", key, "", meta) +
      '<span class="k">' + esc(k) + ' <span class="expand-ic">⛶</span></span><strong>' + esc(n) + '</strong><span class="s">' + esc(s) + "</span>" +
      acts(meta) + "</article>";
  }
  function expandTile(title, sub, key, body, meta, openTile, acts) {
    return openTile(" expandable", "chart-expand", key, "Expand " + title, meta) +
      '<div class="tile-head"><h3>' + esc(title) + "</h3>" + (sub ? '<span class="s">' + esc(sub) + "</span>" : "") + '<span class="expand-ic">⛶</span></div>' + body +
      acts(meta) + "</article>";
  }
  function findHabitByName(names) {
    var vis = visibleHabits();
    for (var i = 0; i < names.length; i++) {
      for (var j = 0; j < vis.length; j++) {
        if (vis[j].name.toLowerCase() === names[i]) return vis[j];
      }
    }
    return null;
  }
  function flameLabel(streak) {
    if (!streak) return '<span class="yn-streak is-zero">0d</span>';
    var flames = streak >= 10 ? "🔥🔥🔥" : streak >= 5 ? "🔥🔥" : "🔥";
    return '<span class="yn-streak">' + flames + " " + streak + "d</span>";
  }
  function openYesNo(list) {
    var iso = isoOf(TODAY);
    return list.filter(function (h) { return !isExcluded(h, TODAY) && lookup(h.id, iso) == null; });
  }
  function yesNoTopHtml(list) {
    // Identical tiles to Habit Journal's Daily strip: square cell (count/✓/✗,
    // streak inside, category color, corner × hide), name below, hold = N/A.
    if (!list.length) return "";
    var iso = isoOf(TODAY);
    var catOrder = {};
    orderedCategories().forEach(function (c, i) { catOrder[c.id] = i; });
    var sorted = list.slice().sort(function (a, b) {
      var wa = a.reminder === "morning" ? 0 : a.reminder === "night" ? 1 : 2;
      var wb = b.reminder === "morning" ? 0 : b.reminder === "night" ? 1 : 2;
      if (wa !== wb) return wa - wb;
      return (catOrder[a.category] == null ? 99 : catOrder[a.category]) - (catOrder[b.category] == null ? 99 : catOrder[b.category]);
    });
    var hidden = sorted.filter(function (h) { return isHiddenToday(h.id); });
    var shown = sorted.filter(function (h) { return !isHiddenToday(h.id) && !isExcluded(h, TODAY); });
    if (ui.ynExpanded) {
      var ynOnly = sorted.filter(function (h) { return h.type === "yesno"; });
      return '<div class="yn-full-wrap">' + yesNoTileHtml(ynOnly, { id: "tile:yesno", defW: 2, defH: 2 }, " w2 h2", null) +
        '<button type="button" class="yn-collapse-btn" data-act="yn-expand" aria-expanded="true">\u25b4 collapse</button></div>';
    }
    var logged = shown.filter(function (h) { return isHit(h, lookup(h.id, iso)); }).length;
    var total = shown.filter(function (h) { return !isNA(h, lookup(h.id, iso)); }).length;
    var html = '<article class="tile yesno-tile yn-open" data-card="tile:yesno-open">' +
      '<div class="yn-strip-head"><span class="yn-strip-chip">Daily</span><span class="s">' + logged + "/" + total + ' logged \u00b7 hold = N/A</span>' +
      (hidden.length ? '<button type="button" class="yn-hidden-btn" data-act="strip-hidden-toggle" aria-expanded="' + !!ui.stripHiddenOpen + '">Hidden ' + hidden.length + (ui.stripHiddenOpen ? " \u25b4" : " \u25be") + "</button>" : "") +
      '<button type="button" class="yn-expand-btn" data-act="yn-expand" aria-expanded="false">7d \u25b8</button></div>';
    if (ui.stripHiddenOpen && hidden.length) {
      html += '<div class="yn-hidden-tray">' + hidden.map(function (h) {
        return '<button type="button" data-act="strip-show" data-id="' + esc(h.id) + '">+ ' + esc(h.name) + "</button>";
      }).join("") + "</div>";
    }
    html += '<div class="yn-strip" role="list" aria-label="Daily habits">';
    shown.forEach(function (h) {
      var v = lookup(h.id, iso);
      var na = isNA(h, v);
      var hit = isHit(h, v);
      var text = na ? "\u2013" : v == null ? "" : h.type === "yesno" ? (v === 2 ? "\u25d0" : v >= 1 ? "\u2713" : "\u2717") : (v > 0 ? formatValue(h, v) : "");
      var state = na ? "na" : hit ? "hit" : (h.type === "yesno" && v === 0) ? "no" : "none";
      var act = h.type === "yesno" ? "yn-toggle" : "qa-add";
      html += '<div class="yn-strip-tile" role="listitem" style="--yn:' + esc(habitColor(h)) + '">' +
        '<div class="yn-tile-wrap">' +
        '<button type="button" class="yn-tile-cell is-' + state + '" data-act="' + act + '" data-id="' + esc(h.id) + '" data-iso="' + iso + '"' +
        (ui.arranging ? " disabled" : "") + (hit ? ' style="background:' + esc(habitColor(h)) + '"' : "") +
        ' aria-label="' + esc(h.name + " today" + (na ? ": N/A, tap clears" : ", hold for N/A")) + '">' +
        '<span class="yn-tile-count">' + esc(text) + '</span>' +
        '<span class="yn-tile-meta">' + flameLabel(currentStreak(h)) + "</span></button>" +
        '<button type="button" class="yn-tile-hide" data-act="strip-hide" data-id="' + esc(h.id) + '" aria-label="Hide ' + esc(h.name) + ' for today">\u00d7</button></div>' +
        '<button type="button" class="yn-strip-name" data-act="chart-expand" data-key="habit:' + esc(h.id) + '" aria-label="Expand ' + esc(h.name) + '"><span>' + esc(h.name) + "</span></button></div>";
    });
    return html + "</div></article>";
  }
  function quickAddTileHtml(q, habits, meta, widthCls, acts) {
    var iso = isoOf(TODAY);
    var counters = habits.filter(function (h) { return h.type === "counter" || h.type === "number"; });
    var html = '<article class="tile qa-tile' + (widthCls || "") + '" data-card="qa:' + esc(q.id) + '" data-unit="' + bentoUnit(meta.id, meta.defW, meta.defH) + '">' +
      '<div class="qa-pair">';
    [0, 1].forEach(function (slot) {
      var h = findHabit(q.habitIds[slot]) || counters[slot] || counters[0];
      if (!h) { html += '<div class="qa-square is-empty">—</div>'; return; }
      var v = lookup(h.id, iso);
      var step = isFinite(+h.step) && +h.step !== 0 ? Math.abs(+h.step) : 1;
      html += '<div class="qa-square" style="--qa:' + esc(habitColor(h)) + '">' +
        '<button type="button" class="qa-main" data-act="qa-add" data-id="' + esc(h.id) + '"' + (ui.arranging ? " disabled" : "") + ' aria-label="Add ' + esc(formatNum(step)) + " to " + esc(h.name) + ' today">' +
        '<span class="qa-name">' + esc(h.name) + '</span><strong>' + esc(v == null ? "0" : formatValue(h, v)) + '</strong><span class="qa-step">+' + esc(formatNum(step)) + (h.unit ? " " + esc(h.unit) : "") + "</span></button>" +
        '<button type="button" class="qa-minus" data-act="qa-sub" data-id="' + esc(h.id) + '"' + (ui.arranging ? " disabled" : "") + ' aria-label="Subtract ' + esc(formatNum(step)) + " from " + esc(h.name) + '">−</button></div>';
    });
    html += "</div>";
    if (ui.arranging) {
      html += '<div class="qa-edit">' + [0, 1].map(function (slot) {
        return '<select data-qa-slot="' + slot + '" data-qa-id="' + esc(q.id) + '" aria-label="Quick add habit ' + (slot + 1) + '">' +
          counters.map(function (h) { return '<option value="' + esc(h.id) + '"' + (q.habitIds[slot] === h.id ? " selected" : "") + ">" + esc(h.name) + "</option>"; }).join("") + "</select>";
      }).join("") + '<button type="button" data-act="qa-delete" data-id="' + esc(q.id) + '">Delete</button></div>';
    }
    return html + (acts ? acts(meta) : "") + "</article>";
  }
  function yesNoTileHtml(list, meta, widthCls, acts) {
    var days = [];
    for (var i = 6; i >= 0; i--) days.push(addDays(TODAY, -i));
    var html = '<article class="tile yesno-tile' + (widthCls || " w2 h2") + '" data-card="tile:yesno" data-unit="' + bentoUnit(meta.id, meta.defW, meta.defH) + '">' +
      '<div class="tile-head"><h3>Daily yes/no</h3><span class="s">last 7 days · tap box · hold = N/A</span><span class="expand-ic">✓/✗</span></div>' +
      '<div class="yn-grid yn-head"><span></span>' + days.map(function (d) {
        return '<span class="' + (isoOf(d) === isoOf(TODAY) ? "is-today" : "") + '">' + DOW_L[d.getDay()] + "</span>";
      }).join("") + '<span class="yn-streak-h">streak</span></div><div class="yn-rows">';
    list.forEach(function (h) {
      html += '<div class="yn-grid"><button type="button" class="yn-name" data-act="chart-expand" data-key="habit:' + esc(h.id) + '" aria-label="Expand ' + esc(h.name) + '">' +
        '<i class="dot" style="background:' + esc(habitColor(h)) + '"></i><span>' + esc(h.name) + "</span></button>";
      days.forEach(function (d) {
        var iso = isoOf(d);
        var v = lookup(h.id, iso);
        var excluded = isExcluded(h, d);
        var state = excluded ? "skip" : v == null ? "none" : isNA(h, v) ? "na" : v >= 1 ? "yes" : "no";
        var mark = state === "yes" ? "✓" : state === "no" ? "✗" : state === "skip" ? "·" : state === "na" ? "–" : "";
        html += '<button type="button" class="yn-box is-' + state + (iso === isoOf(TODAY) ? " is-today" : "") + '" data-act="yn-toggle" data-id="' + esc(h.id) + '" data-iso="' + iso + '"' +
          (excluded || ui.arranging ? " disabled" : "") + ' aria-label="' + esc(h.name + " " + fmtShort(d) + ": " + (state === "yes" ? "yes" : state === "no" ? "no" : state === "skip" ? "skipped" : state === "na" ? "N/A, hold to clear" : "unlogged, hold for N/A")) + '">' + mark + "</button>";
      });
      html += flameLabel(currentStreak(h)) + "</div>";
    });
    html += "</div>" + (acts ? acts(meta) : "") + "</article>";
    return html;
  }
  function designTileHtml(meta, widthCls, acts) {
    var squats = findHabitByName(["squats", "squat"]);
    var push = findHabitByName(["push-ups", "push ups", "pushups", "push-up"]);
    var steps = findHabitByName(["steps", "step"]);
    var html = '<article class="tile design-tile' + (widthCls || " w2") + '" data-card="' + esc(meta ? meta.id : "tile:design") + '"' + (meta ? ' data-unit="' + bentoUnit(meta.id, meta.defW, meta.defH) + '"' : "") + '><div class="tile-head"><h3>Design a mini plot</h3><span class="s">tap = pin to Bento</span></div>' +
      '<div class="card-acts">';
    if (squats && push) html += '<button type="button" data-act="preset-plot" data-a="' + esc(squats.id) + '" data-b="' + esc(push.id) + '" data-name="Squats + Push-ups %">📌 Squats + Push-ups · stacked %</button>';
    if (steps && push) html += '<button type="button" data-act="preset-plot" data-a="' + esc(steps.id) + '" data-b="' + esc(push.id) + '" data-name="Steps + Push-ups %">📌 Steps + Push-ups · stacked %</button>';
    html += '<button type="button" data-act="design-plot">+ Graph builder · any habits</button></div>' +
      (meta && acts ? acts(meta) : "") + "</article>";
    return html;
  }
  function dowTile(habits, bounds) {
    var rates = [];
    for (var i = 0; i < 7; i++) {
      var dow = (weekStart() + i) % 7;
      var acc = 0;
      var n = 0;
      eachDay(bounds.from, bounds.to > TODAY ? TODAY : bounds.to, function (d) {
        if (d.getDay() !== dow) return;
        var rate = dayRate(habits, d);
        if (rate == null) return;
        acc += rate;
        n += 1;
      });
      rates.push({ dow: dow, rate: n ? acc / n : 0 });
    }
    var best = rates[0];
    var worst = rates[0];
    rates.forEach(function (r) {
      if (r.rate > best.rate) best = r;
      if (r.rate < worst.rate) worst = r;
    });
    var html = '<div class="dow">';
    rates.forEach(function (r) {
      html += '<div class="dow-col"><div class="dow-track"><i style="height:' + Math.max(2, r.rate * 100).toFixed(1) + '%"></i></div><span>' + DOW_L[r.dow] + "</span></div>";
    });
    html += '</div><div class="bestline"><span>Best ' + DOW[best.dow] + " " + Math.round(best.rate * 100) + '%</span><span>Worst ' + DOW[worst.dow] + " " + Math.round(worst.rate * 100) + "%</span></div>";
    return html;
  }
  function trendHtml(habits) {
    var lastFrom = addDays(TODAY, -6);
    var prevFrom = addDays(TODAY, -13);
    var prevTo = addDays(TODAY, -7);
    var rows = habits.map(function (h) {
      var a = rangeStats(h, lastFrom, TODAY).pct;
      var b = rangeStats(h, prevFrom, prevTo).pct;
      return { h: h, delta: a - b };
    });
    rows.sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); });
    rows = rows.slice(0, 6);
    if (!rows.length) return '<p class="hint">No habits in view.</p>';
    return '<div class="trend">' + rows.map(function (r) {
      var up = r.delta >= 0;
      var text = (up ? "+" : "") + Math.round(r.delta) + "%";
      return '<div class="trend-row"><i class="dot" style="background:' + esc(habitColor(r.h)) + '"></i><span class="nm">' + esc(r.h.name) + '</span><span class="delta ' + (up ? "up" : "down") + '">' + text + "</span></div>";
    }).join("") + "</div>";
  }


  function dailyHtml() {
    var iso = ui.dailyIso && parseIso(ui.dailyIso) ? ui.dailyIso : isoOf(TODAY);
    ui.dailyIso = iso;
    var date = parseIso(iso);
    var isToday = iso === isoOf(TODAY);
    var habits = visibleHabits().filter(function (h) { return ui.dailyFilter !== "daily" || h.daily !== false; });
    var logged = habits.filter(function (h) { return lookup(h.id, iso) != null; }).length;
    var html = '<div class="daily-bar">' +
      '<button type="button" class="text-btn" data-act="daily-day" data-dir="-1" aria-label="Previous day">‹</button>' +
      '<button type="button" class="text-btn' + (isToday ? " is-on" : "") + '" data-act="daily-today">Today</button>' +
      '<input type="date" id="dailyDate" value="' + esc(iso) + '" max="' + esc(isoOf(TODAY)) + '" aria-label="Date">' +
      '<button type="button" class="text-btn" data-act="daily-day" data-dir="1"' + (isToday ? " disabled" : "") + ' aria-label="Next day">›</button>' +
      '<span class="hint">' + esc(DOW[date.getDay()] + " " + fmtShort(date)) + " · " + logged + "/" + habits.length + " logged</span></div>";
    html += '<div class="range-row"><span class="range-lab">Show</span><div class="range-bar">' +
      '<button type="button" class="range-chip' + (ui.dailyFilter !== "daily" ? " is-on" : "") + '" data-act="daily-filter" data-f="all">All</button>' +
      '<button type="button" class="range-chip' + (ui.dailyFilter === "daily" ? " is-on" : "") + '" data-act="daily-filter" data-f="daily">Daily ⚑</button></div>' +
      '<button type="button" class="text-btn" data-act="groups" data-open="1">Open all</button><button type="button" class="text-btn" data-act="groups" data-open="0">Close all</button></div>';
    orderedCategories().forEach(function (c) {
      var members = habits.filter(function (h) { return h.category === c.id; });
      if (!members.length) return;
      var open = store.openGroups[c.id] !== false;
      html += '<section class="group"><button type="button" class="group-h daily-gh" data-act="toggle-group" data-cat="' + esc(c.id) + '" aria-expanded="' + open + '">' +
        '<span class="chev">' + (open ? "▾" : "▸") + '</span><i class="dot" style="background:' + esc(CAT_COLOR[c.id] || "#94a3b8") + '"></i>' +
        '<span class="gname">' + esc(c.label) + '</span><span class="gmeta">' + members.filter(function (h) { return lookup(h.id, iso) != null; }).length + "/" + members.length + "</span></button>";
      if (open) members.forEach(function (h) {
        var v = lookup(h.id, iso);
        var step = isFinite(+h.step) && +h.step !== 0 ? Math.abs(+h.step) : 1;
        html += '<div class="drow"><i class="dot" style="background:' + esc(habitColor(h)) + '"></i>' +
          '<button type="button" class="nm nm-edit" data-act="habit-edit" data-id="' + esc(h.id) + '" aria-label="Edit ' + esc(h.name) + ' settings">' + (h.pinned ? "★ " : "") + esc(h.name) + (h.daily !== false ? ' <span class="flag" title="Daily habit">⚑</span>' : "") + (h.reminder ? ' <span class="unit">' + esc(reminderLabel(h.reminder)) + "</span>" : "") + (h.unit ? ' <span class="unit">' + esc(h.unit) + "</span>" : "") + "</button>";
        if (h.type === "yesno") {
          html += '<button type="button" class="log-btn check-btn' + (v >= 1 ? " is-on" : "") + '" data-act="log-toggle" data-id="' + esc(h.id) + '" aria-pressed="' + (v >= 1) + '">' + (v >= 1 ? "✓ Done" : (v === 0 ? "✗ No" : v === NA_VALUE ? "– N/A" : "○ Tag")) + "</button>";
        } else {
          html += '<button type="button" class="log-btn" data-act="log-delta" data-id="' + esc(h.id) + '" data-dir="-1" aria-label="Subtract ' + step + '">−' + esc(formatNum(step)) + "</button>" +
            '<button type="button" class="log-val" data-act="log-edit" data-id="' + esc(h.id) + '" title="Edit value">' + esc(v == null ? "—" : formatValue(h, v)) + "</button>" +
            '<button type="button" class="log-btn plus" data-act="log-delta" data-id="' + esc(h.id) + '" data-dir="1" aria-label="Add ' + step + '">+' + esc(formatNum(step)) + "</button>";
        }
        html += "</div>";
      });
      html += "</section>";
    });
    if (!habits.length) html += '<p class="hint">No habits in view.</p>';
    if (isToday) {
      var hiddenList = hiddenIdsToday().map(findHabit).filter(Boolean);
      if (hiddenList.length) {
        html += '<section class="group"><div class="group-h daily-gh"><span class="chev">▸</span><span class="gname">Hidden for today (' + hiddenList.length + ')</span></div>' +
          hiddenList.map(function (h) {
            return '<div class="drow"><i class="dot" style="background:' + esc(habitColor(h)) + '"></i><span class="nm">' + esc(h.name) + '</span>' +
              '<button type="button" class="text-btn" data-act="unhide-today" data-id="' + esc(h.id) + '">Unhide</button></div>';
          }).join("") + "</section>";
      }
    }
    return html;
  }
  function editSheetHtml() {
    if (ui.editCell) {
      var h = findHabit(ui.editCell.id);
      if (!h) return "";
      var v = lookup(h.id, ui.editCell.iso);
      return '<div class="sheet-head"><h2>' + esc(h.name) + '</h2><button type="button" class="chart-close" data-act="edit-close" aria-label="Close">✕</button></div>' +
        '<p class="hint">' + esc(ui.editCell.iso) + (h.unit ? " · " + esc(h.unit) : "") + (h.type === "time" ? " · seconds" : "") + '</p>' +
        '<label class="field"><span>Value</span><input id="cellValue" type="number" inputmode="decimal" step="any" value="' + (v == null ? "" : v) + '"></label>' +
        '<div class="form-actions"><button type="button" class="solid-btn" data-act="cell-save">Save</button>' +
        '<button type="button" class="text-btn" data-act="cell-clear">Clear</button>' +
        '<button type="button" class="text-btn" data-act="edit-close">Cancel</button></div>';
    }
    var habit = findHabit(ui.editHabitId);
    if (!habit) return "";
    var cats = orderedCategories();
    var opts = cats.map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (habit.category === c.id ? " selected" : "") + ">" + esc(c.label) + "</option>";
    }).join("");
    return '<div class="sheet-head"><h2>Edit habit</h2><button type="button" class="chart-close" data-act="edit-close" aria-label="Close">✕</button></div>' +
      '<label class="field"><span>Name</span><input id="ehName" type="text" maxlength="80" value="' + esc(habit.name) + '"></label>' +
      '<label class="field"><span>Category</span><select id="ehCat">' + opts + '</select></label>' +
      '<label class="field"><span>Or new category</span><input id="ehNewCat" type="text" maxlength="40" placeholder="e.g. Morning"></label>' +
      '<label class="check"><input type="checkbox" id="ehFav"' + (habit.pinned ? " checked" : "") + "> ★ Favorite</label>" +
      '<label class="check"><input type="checkbox" id="ehDaily"' + (habit.daily !== false ? " checked" : "") + "> ⚑ Daily habit (shows in Daily ⚑ filter)</label>" +
      '<label class="field"><span>Daily reminder popup</span><select id="ehReminder">' +
      '<option value=""' + (!habit.reminder ? " selected" : "") + '>Off</option>' +
      '<option value="morning"' + (habit.reminder === "morning" ? " selected" : "") + '>Morning — every open after 4 AM</option>' +
      '<option value="night"' + (habit.reminder === "night" ? " selected" : "") + '>Night / end of day — every open after 8 PM</option></select></label>' +
      '<label class="field"><span>Counter step per tap</span><input id="ehStep" type="number" inputmode="decimal" step="any" min="0" value="' + esc(habit.step == null ? 1 : habit.step) + '"></label>' +
      '<label class="field"><span>Unit</span><input id="ehUnit" type="text" maxlength="16" value="' + esc(habit.unit || "") + '" placeholder="reps, min, pages…"></label>' +
      '<p class="hint">Type: ' + esc(habit.type) + " · saved on this phone, applies to Daily/Bento/Plots</p>" +
      '<div class="form-actions"><button type="button" class="solid-btn" data-act="habit-save">Save</button>' +
      '<button type="button" class="text-btn" data-act="edit-close">Cancel</button></div>';
  }
  function openEditSheet() {
    var host = document.getElementById("editSheet");
    if (!host) {
      host = document.createElement("div");
      host.id = "editSheet"; host.className = "sheet";
      host.innerHTML = '<div class="sheet-panel" role="dialog" aria-modal="true"></div>';
      document.body.appendChild(host);
      host.addEventListener("click", function (e) { if (e.target === host) closeEditSheet(); });
    }
    host.querySelector(".sheet-panel").innerHTML = editSheetHtml();
    host.hidden = false;
  }
  function closeEditSheet() {
    ui.editHabitId = ""; ui.editCell = null;
    var host = document.getElementById("editSheet");
    if (host) { host.hidden = true; host.querySelector(".sheet-panel").innerHTML = ""; }
  }
  function rowsHtml() {
    var pack = statsBundle();
    var cats = orderedCategories().filter(function (c) {
      return visibleHabits().some(function (h) { return h.category === c.id; });
    });
    var html = '<div class="row-tools"><button type="button" class="text-btn" data-act="groups" data-open="1">Open all</button><button type="button" class="text-btn" data-act="groups" data-open="0">Close all</button><span class="hint">' + visibleHabits().length + " habits · " + esc(rangeLabel(globalRange())) + "</span></div>";
    cats.forEach(function (c) {
      var members = sortList(visibleHabits().filter(function (h) { return h.category === c.id; }), pack.map);
      var open = store.openGroups[c.id] !== false;
      html += '<section class="group"><button type="button" class="group-h" data-act="toggle-group" data-cat="' + esc(c.id) + '" aria-expanded="' + (open ? "true" : "false") + '">' +
        '<span class="chev">' + (open ? "▾" : "▸") + '</span><i class="dot" style="background:' + esc(CAT_COLOR[c.id] || "#94a3b8") + '"></i>' +
        '<span class="gname">' + esc(c.label) + "</span>" +
        '<span class="gmeta">' + members.length + " habits</span></button>";
      if (open) {
        members.forEach(function (h) {
          var s = pack.map[h.id];
          var exp = store.expanded.indexOf(h.id) >= 0;
          html += '<div class="' + (h.pinned ? "is-pinned" : "") + '"><div class="hrow-wrap"><button type="button" class="hrow" data-act="toggle-row" data-id="' + esc(h.id) + '" aria-expanded="' + (exp ? "true" : "false") + '">' +
            '<i class="dot" style="background:' + esc(habitColor(h)) + '"></i>' +
            '<span class="nm">' + (h.pinned ? "★ " : "") + esc(h.name) + (h.daily !== false ? ' <span class="flag">⚑</span>' : "") + (h.reminder ? ' <span class="unit">' + esc(reminderLabel(h.reminder)) + "</span>" : "") + "</span>" +
            sparkSvg(s.series, habitColor(h)) +
            '<span class="hmeta">' + s.streak + "d · " + esc(formatPct(s.pct)) + " · " + esc(formatValue(h, s.last)) + '</span></button>' +
            '<button type="button" class="row-edit" data-act="habit-edit" data-id="' + esc(h.id) + '" aria-label="Edit ' + esc(h.name) + '">✎</button></div>';
          if (exp) html += expandedHtml(h, s);
          html += "</div>";
        });
      }
      html += "</section>";
    });
    if (!cats.length) html += '<p class="hint">Nothing to show. Turn categories back on in settings, or show hidden habits.</p>';
    return html;
  }
  function expandedHtml(habit, s) {
    var plot = {
      id: "habit:" + habit.id,
      habitIds: [habit.id],
      categoryId: "",
      chart: habit.type === "yesno" ? "bar" : "line",
      range: "global", rangeOwn: false,
      bucket: "day",
      agg: habit.type === "yesno" ? "pct" : "avg",
      smooth: false,
      compare: false,
      stacked: false,
      goal: ""
    };
    var cursor = ui.months[habit.id] || { y: TODAY.getFullYear(), m: TODAY.getMonth() };
    var html = '<div class="exp"><div class="exp-stats">' +
      "<span>Streak <b>" + s.streak + "</b></span>" +
      "<span>Best <b>" + s.best + "</b></span>" +
      "<span>Done <b>" + esc(formatPct(s.pct)) + "</b></span>" +
      "<span>Avg <b>" + esc(formatNum(s.avg)) + "</b></span>" +
      "<span>Logged <b>" + s.logged + "/" + s.scheduled + "</b></span>" +
      "<span>Last <b>" + esc(formatValue(habit, s.last)) + "</b></span></div>";
    if (store.settings.showNotes) {
      var notes = notesFor(habit, 4);
      if (notes.length) {
        html += '<ul class="notes">' + notes.map(function (n) {
          return "<li><time>" + esc(fmtShort(parseIso(n.iso) || TODAY)) + "</time><span>" + esc(n.text) + "</span></li>";
        }).join("") + "</ul>";
      }
    }
    html += monthHtml(habit, cursor.y, cursor.m);
    html += chartHtml(plot, false);
    html += "</div>";
    return html;
  }
  function notesFor(habit, limit) {
    var idx = ensureIndex();
    if (!idx || !idx.notes[habit.id]) return [];
    return Object.keys(idx.notes[habit.id]).sort().reverse().slice(0, limit).map(function (iso) {
      return { iso: iso, text: idx.notes[habit.id][iso] };
    });
  }
  function monthHtml(habit, y, m) {
    var first = new Date(y, m, 1);
    var padN = (first.getDay() - weekStart() + 7) % 7;
    var days = new Date(y, m + 1, 0).getDate();
    var letters = [];
    for (var i = 0; i < 7; i++) letters.push(DOW_L[(weekStart() + i) % 7]);
    var max = 1;
    for (var d = 1; d <= days; d++) {
      var v = lookup(habit.id, isoOf(new Date(y, m, d)));
      var mv = v == null ? 0 : Math.abs(metric(habit, v) || 0);
      if (mv > max) max = mv;
    }
    var html = '<div class="cal-nav"><button type="button" data-act="month" data-id="' + esc(habit.id) + '" data-dir="-1" aria-label="Previous month">‹</button><span>' + MON[m] + " " + y + '</span><button type="button" data-act="month" data-id="' + esc(habit.id) + '" data-dir="1" aria-label="Next month">›</button></div><div class="cal">';
    letters.forEach(function (l) { html += '<span class="cal-dow">' + l + "</span>"; });
    for (var p = 0; p < padN; p++) html += '<span class="cal-cell out"></span>';
    for (var day = 1; day <= days; day++) {
      var date = new Date(y, m, day);
      var iso = isoOf(date);
      var value = lookup(habit.id, iso);
      var excluded = isExcluded(habit, date);
      var op = 0;
      if (!excluded && value != null) {
        if (habit.type === "yesno") op = isNA(habit, value) ? 0 : value >= 1 ? 0.9 : 0.2;
        else op = Math.max(0.15, Math.min(1, Math.abs(metric(habit, value) || 0) / max));
      }
      var idx = ensureIndex();
      var note = idx && idx.notes[habit.id] && idx.notes[habit.id][iso];
      var title = fmtShort(date) + ": " + (excluded ? "skipped" : formatValue(habit, value)) + (note ? " — " + note : "");
      html += '<span class="cal-cell" title="' + esc(title) + '">';
      if (op) html += '<i style="opacity:' + op.toFixed(2) + '"></i>';
      html += "<b>" + day + "</b></span>";
    }
    html += "</div>";
    return html;
  }

  function plotsHtml() {
    var pane = ui.plotPane === "mine" ? "mine" : "build";
    var html = globalRangeBarHtml() + '<div class="plot-switch" role="tablist">' +
      '<button type="button" class="text-btn" data-act="plot-pane" data-pane="build" aria-selected="' + (pane === "build" ? "true" : "false") + '">Builder</button>' +
      '<button type="button" class="text-btn" data-act="plot-pane" data-pane="mine" aria-selected="' + (pane === "mine" ? "true" : "false") + '">My plots</button></div>';
    if (pane === "mine") html += mineHtml();
    else html += builderHtml();
    return html;
  }
  function builderHtml() {
    var draft = ui.draft || blankDraft();
    ui.draft = draft;
    var habits = visibleHabits();
    var cats = orderedCategories();
    function opt(value, label, current) {
      return '<option value="' + esc(value) + '"' + (String(current) === String(value) ? " selected" : "") + ">" + esc(label) + "</option>";
    }
    var html = '<div class="plot-layout"><form id="plotForm" class="tile" autocomplete="off">';
    html += '<label class="field"><span>Name</span><input name="name" type="text" maxlength="60" value="' + esc(draft.name) + '" placeholder="Morning walk"></label>';
    html += '<label class="field"><span>Chart</span><select name="chart">';
    CHARTS.forEach(function (c) { html += opt(c, CHART_LABEL[c], draft.chart); });
    html += "</select></label>";
    html += '<label class="field"><span>Range</span><select name="range">';
    [["global", "Global (" + rangeLabel(globalRange()) + ")"], ["7", "1 week"], ["30", "30 days"], ["90", "90 days"], ["ytd", "YTD"], ["365", "1 year"], ["all", "All"], ["custom", "Custom"]].forEach(function (pair) {
      html += opt(pair[0], pair[1], draft.range);
    });
    html += "</select></label>";
    html += '<div id="customDates"' + (draft.range === "custom" ? "" : " hidden") + '><label class="field"><span>From</span><input name="from" type="date" value="' + esc(draft.from || "") + '"></label><label class="field"><span>To</span><input name="to" type="date" value="' + esc(draft.to || "") + '"></label></div>';
    html += '<label class="field"><span>Bucket</span><select name="bucket">' + opt("day", "Daily", draft.bucket) + opt("week", "Weekly", draft.bucket) + opt("month", "Monthly", draft.bucket) + "</select></label>";
    html += '<label class="field"><span>Aggregate</span><select name="agg">' + opt("avg", "Average", draft.agg) + opt("sum", "Sum", draft.agg) + opt("pct", "% done", draft.agg) + "</select></label>";
    html += '<label class="field"><span>Whole category</span><select name="categoryId">' + opt("", "Pick habits below", draft.categoryId);
    cats.forEach(function (c) { html += opt(c.id, c.label, draft.categoryId); });
    html += "</select></label>";
    html += '<div class="group-colors"><span class="gc-head">Group colors</span>' + cats.map(function (c) {
      var col = cleanHex(groupColor(c.id)) || "#c2410c";
      return '<label class="gc-row"><i class="dot" style="background:' + esc(col) + '"></i><span>' + esc(c.label) + '</span>' +
        '<input type="color" value="' + col + '" data-group-color="' + esc(c.id) + '" aria-label="' + esc(c.label) + ' group color">' +
        '<input type="text" value="' + col + '" data-group-hex="' + esc(c.id) + '" maxlength="7" spellcheck="false" aria-label="' + esc(c.label) + ' group hex"></label>';
    }).join("") + "</div>";
    html += '<div class="checks">';
    habits.forEach(function (h) {
      var on = draft.categoryId ? h.category === draft.categoryId : (draft.habitIds || []).indexOf(h.id) >= 0;
      html += '<label class="check"><input type="checkbox" name="habit" value="' + esc(h.id) + '" data-cat="' + esc(h.category) + '"' + (on ? " checked" : "") + '><i class="dot" style="background:' + esc(habitColor(h)) + '"></i><span class="nm">' + esc(h.name) + "</span></label>";
    });
    html += "</div>";
    html += '<div class="opts"><label><input type="checkbox" name="ma5"' + (draft.ma5 ? " checked" : "") + "> MA5</label>";
    html += '<label><input type="checkbox" name="ma15"' + (draft.ma15 ? " checked" : "") + "> MA15</label>";
    html += '<label><input type="checkbox" name="ma30"' + (draft.ma30 ? " checked" : "") + "> MA30</label>";
    html += '<label><input type="checkbox" name="hideDaily"' + (draft.hideDaily ? " checked" : "") + "> Hide daily</label>";
    html += '<label>Scale <select name="scale">' + opt("auto", "Auto", draft.scale || "auto") + opt("raw", "Raw", draft.scale) + opt("pct", "% of high (stacked too)", draft.scale) + "</select></label>";
    html += '<label><input type="checkbox" name="compare"' + (draft.compare ? " checked" : "") + "> Compare previous</label>";
    html += '<label><input type="checkbox" name="stacked"' + (draft.stacked ? " checked" : "") + "> Stacked</label>";
    html += '<label>Goal <input name="goal" type="number" inputmode="decimal" step="any" value="' + esc(draft.goal === 0 || draft.goal ? draft.goal : "") + '"></label></div>';
    html += '<div class="form-actions pin-actions"><button type="button" class="solid-btn pin-btn" data-act="save-pin">📌 Save &amp; pin to Bento</button><button type="submit" class="text-btn">' + (ui.editingId ? "Update only" : "Save only") + '</button><button type="button" class="text-btn" data-act="new-plot">New</button></div>';
    html += '</form><div class="plot-stage tile" id="plotPreview"></div></div>';
    return html;
  }
  function readDraftFromForm() {
    var form = document.getElementById("plotForm");
    if (!form) return ui.draft || blankDraft();
    var ids = [];
    form.querySelectorAll('input[name="habit"]:checked').forEach(function (box) { ids.push(box.value); });
    var data = {
      id: ui.editingId || (ui.draft && ui.draft.id) || "",
      name: form.name.value,
      habitIds: ids,
      categoryId: form.categoryId.value,
      chart: form.chart.value,
      range: form.range.value,
      rangeOwn: form.range.value !== "global",
      from: form.from ? form.from.value : "",
      to: form.to ? form.to.value : "",
      bucket: form.bucket.value,
      agg: form.agg.value,
      smooth: false,
      ma5: form.ma5.checked, ma15: form.ma15.checked, ma30: form.ma30.checked,
      hideDaily: form.hideDaily.checked, scale: form.scale.value,
      goal: form.goal.value,
      compare: form.compare.checked,
      stacked: form.stacked.checked || form.chart.value === "stacked-bar",
      pinned: ui.draft ? !!ui.draft.pinned : false,
      style: sanitizePlotStyle(ui.draft && ui.draft.style)
    };
    ui.draft = data;
    var st = chartState(data);
    st.ma5 = data.ma5; st.ma15 = data.ma15; st.ma30 = data.ma30;
    st.hideDaily = data.hideDaily; st.scale = data.scale;
    return data;
  }
  function paintPreview() {
    var host = document.getElementById("plotPreview");
    if (!host) return;
    var draft = readDraftFromForm();
    var plot = sanitizePlot(draft);
    host.innerHTML = "<h3>Preview</h3>" + chartHtml(plot, false) +
      '<div class="pin-bar"><button type="button" class="solid-btn pin-btn" data-act="save-pin">📌 Save &amp; pin to Bento</button>' +
      '<button type="button" class="text-btn" data-act="save-plot">Save only</button></div>';
  }
  function mineHtml() {
    if (!store.plots.length) return '<p class="hint">No saved plots yet. Build one and it stays on this phone.</p>';
    var html = '<div class="plot-grid">';
    store.plots.forEach(function (p, i) {
      html += '<article class="tile plot-card"><div class="tile-head"><h3>' + esc(p.name) + "</h3></div>" +
        '<p class="s">' + esc(CHART_LABEL[p.chart] || "") + " · " + esc(rangeLabel(effectiveRange(p))) + (p.pinned ? " · pinned" : "") + "</p>" +
        chartHtml(p, true) +
        '<div class="card-acts">' +
        '<button type="button" data-act="chart-expand" data-key="' + esc(p.id) + '">Expand</button>' +
        '<button type="button" data-act="pin" data-id="' + esc(p.id) + '"' + (p.pinned ? ' class="is-on"' : "") + ">" + (p.pinned ? "📌 Pinned · Unpin" : "📌 Pin to Bento") + "</button>" +
        '<button type="button" data-act="edit" data-id="' + esc(p.id) + '">Edit</button>' +
        '<button type="button" data-act="dup" data-id="' + esc(p.id) + '">Duplicate</button>' +
        '<button type="button" data-act="move" data-id="' + esc(p.id) + '" data-dir="-1"' + (i === 0 ? " disabled" : "") + ">Up</button>" +
        '<button type="button" data-act="move" data-id="' + esc(p.id) + '" data-dir="1"' + (i === store.plots.length - 1 ? " disabled" : "") + ">Down</button>" +
        '<button type="button" data-act="delete" data-id="' + esc(p.id) + '">' + (ui.armDelete === p.id ? "Confirm" : "Delete") + "</button>" +
        "</div></article>";
    });
    html += "</div>";
    return html;
  }

  function settingsHtml() {
    var s = store.settings;
    function sel(name, options) {
      var html = '<label class="field"><span>' + esc(options.label) + '</span><select data-setting="' + name + '">';
      options.items.forEach(function (item) {
        html += '<option value="' + esc(item[0]) + '"' + (String(s[name]) === String(item[0]) ? " selected" : "") + ">" + esc(item[1]) + "</option>";
      });
      return html + "</select></label>";
    }
    var html = '<div class="sheet-head"><h2 id="settingsTitle">Settings</h2><button type="button" class="text-btn" data-act="close-settings">Close</button></div>';
    html += "<h3>Look</h3>";
    html += sel("theme", { label: "Theme", items: [["lab", "Style Lab"], ["current", "Current"], ["ink", "Ink"], ["night", "Night"], ["field", "Field"]] });
    html += sel("density", { label: "Density", items: [["compact", "Compact"], ["ultra", "Ultra"]] });
    html += sel("weekStart", { label: "Week starts", items: [["0", "Sunday"], ["1", "Monday"]] });
    html += sel("defaultRange", { label: "Default range", items: [["7", "1 week"], ["30", "30 days"], ["90", "90 days"], ["ytd", "YTD"], ["365", "1 year"], ["all", "All"]] });
    html += sel("sort", { label: "Sort habits", items: [["category", "Category"], ["name", "Name"], ["streak", "Streak"], ["pct", "% done"]] });
    html += sel("numberFormat", { label: "Numbers", items: [["compact", "Compact"], ["full", "Full"]] });
    html += '<label class="check"><input type="checkbox" data-setting="showHidden"' + (s.showHidden ? " checked" : "") + "> Show hidden habits</label>";
    html += '<label class="check"><input type="checkbox" data-setting="showNotes"' + (s.showNotes ? " checked" : "") + "> Show notes</label>";
    html += "<h3>Categories</h3>";
    if (!hasJournal()) html += '<p class="hint">Import habits to choose categories.</p>';
    else {
      html += '<div class="cat-list">';
      orderedCategories().forEach(function (c) {
        html += '<label class="check"><input type="checkbox" data-cat-toggle="' + esc(c.id) + '"' + (catOn(c.id) ? " checked" : "") + ">" + esc(c.label) + "</label>";
      });
      html += "</div>";
    }
    html += "<h3>Data</h3>";
    html += '<p class="hint">Re-import replaces the habits stored in Habits 2.0. Habit Journal on this phone is never written.</p>';
    html += '<label class="solid-btn">Replace with JSON file<input id="replaceFile" type="file" accept=".json,application/json,text/plain" hidden></label>';
    html += '<textarea id="settingsPaste" placeholder="Paste JSON to replace" spellcheck="false"></textarea>';
    html += '<button type="button" class="ghost-btn" data-act="paste-import" data-from="settingsPaste" style="width:100%;margin-top:4px">Replace with pasted JSON</button>';
    html += '<button type="button" class="text-btn" data-act="export-own" style="margin-top:4px">Export Habits 2.0 JSON</button>';
    html += '<button type="button" class="text-btn" data-act="clear-arm" style="margin-top:4px">' + (ui.armClear ? "Confirm clear" : "Clear data") + "</button>";
    return html;
  }

  function syncChrome() {
    var views = document.getElementById("views");
    if (views) views.hidden = !hasJournal();
    document.querySelectorAll("[data-view]").forEach(function (btn) {
      btn.setAttribute("aria-selected", btn.getAttribute("data-view") === ui.view ? "true" : "false");
    });
    var line = document.getElementById("sourceLine");
    if (!line) return;
    if (!hasJournal()) line.textContent = "No habits yet";
    else line.textContent = "Imported · " + store.journal.habits.length + " habits · " + rangeLabel(store.settings.defaultRange);
  }
  function renderMain(opts) {
    var keep = opts && opts.keepScroll;
    var y = keep ? window.scrollY : 0;
    var main = document.getElementById("main");
    if (!hasJournal()) main.innerHTML = emptyHtml();
    else if (ui.view === "daily") main.innerHTML = dailyHtml();
    else if (ui.view === "rows") main.innerHTML = rowsHtml();
    else if (ui.view === "plots") main.innerHTML = plotsHtml();
    else main.innerHTML = bentoHtml();
    if (ui.view === "plots" && ui.plotPane !== "mine" && hasJournal()) paintPreview();
    window.scrollTo(0, keep ? y : 0);
  }
  function render() {
    applyLook();
    syncChrome();
    renderMain();
    if (ui.settingsOpen) {
      var panel = document.querySelector(".sheet-panel");
      if (panel) panel.innerHTML = settingsHtml();
      document.getElementById("settings").hidden = false;
    }
  }
  function openSettings() {
    ui.settingsOpen = true;
    var panel = document.querySelector(".sheet-panel");
    panel.innerHTML = settingsHtml();
    document.getElementById("settings").hidden = false;
  }
  function closeSettings() {
    ui.settingsOpen = false;
    ui.armClear = false;
    document.getElementById("settings").hidden = true;
  }

  function parseJsonText(text) {
    return JSON.parse(String(text || "").replace(/^\uFEFF/, "").trim());
  }
  function extractImport(parsed) {
    if (!parsed || typeof parsed !== "object") return {};
    var unified = parsed.format === "cursor-apps-backup" && parsed.apps && typeof parsed.apps === "object";
    if (!unified && window.AppsBackup && AppsBackup.isUnifiedBackup && AppsBackup.isUnifiedBackup(parsed)) unified = true;
    if (unified) {
      var apps = parsed.apps || {};
      var hj = apps["habit-journal"];
      var own = apps["habits-2"];
      var journal = null;
      if (hj && Array.isArray(hj.habits)) journal = hj;
      else if (own && own.journal && Array.isArray(own.journal.habits)) journal = own.journal;
      else if (own && Array.isArray(own.habits)) journal = own;
      return { journal: journal, own: own && own.app === "habits-2" ? own : (own && own.settings ? own : null) };
    }
    if (parsed.app === "habits-2") return { journal: parsed.journal || null, own: parsed };
    if (Array.isArray(parsed.habits)) return { journal: parsed, own: null };
    return {};
  }
  function importParsed(parsed) {
    var found = extractImport(parsed);
    var own = found.own;
    var journalRaw = found.journal || (own && own.journal) || null;
    var journal = journalRaw ? normalizeJournal(journalRaw) : null;
    if (!journal) {
      toast("No habits in that file");
      return;
    }
    if (own && own.settings && typeof own.settings === "object") {
      store.settings = Object.assign(defaultSettings(), own.settings);
      if (Array.isArray(own.plots)) store.plots = own.plots;
      if (own.openGroups && typeof own.openGroups === "object") store.openGroups = own.openGroups;
      if (Array.isArray(own.expanded)) store.expanded = own.expanded;
    }
    store.journal = journal;
    if (journal.dailyPrompt) store.dailyPrompt = journal.dailyPrompt;
    if (journal.hiddenToday) store.hiddenToday = journal.hiddenToday;
    if (own && own.dailyPrompt && typeof own.dailyPrompt === "object") store.dailyPrompt = own.dailyPrompt;
    if (own && own.hiddenToday && typeof own.hiddenToday === "object") store.hiddenToday = own.hiddenToday;
    if (own && own.plotRanges && typeof own.plotRanges === "object") store.plotRanges = own.plotRanges;
    if (own && own.habitConfig && typeof own.habitConfig === "object") store.habitConfig = own.habitConfig;
    if (own && own.bentoLayout) store.bentoLayout = sanitizeBentoLayout(own.bentoLayout);
    if (own && own.quickAdds) store.quickAdds = sanitizeQuickAdds(own.quickAdds);
    applyHabitConfig();
    bumpIndex();
    ui.view = store.settings.view || "bento";
    ui.draft = null;
    ui.editingId = null;
    persist();
    closeSettings();
    toast("Imported " + store.journal.habits.length + " habits");
    render();
  }
  function readFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try { importParsed(parseJsonText(reader.result)); }
      catch (e) { toast("That file is not JSON"); }
    };
    reader.onerror = function () { toast("Couldn't read that file"); };
    reader.readAsText(file);
  }
  function clearData() {
    store.journal = null;
    store.plots = [];
    store.plotRanges = {};
    store.habitConfig = {};
    store.bentoLayout = { order: [], width: {}, height: {}, hidden: KPI_CARD_IDS.slice() };
    store.quickAdds = [];
    ui.arranging = false;
    store.dailyPrompt = { date: "", opens: 0, lastOpenMs: 0 };
    store.hiddenToday = {};
    closePrompt(); closePad();
    store.openGroups = {};
    store.expanded = [];
    ui.draft = null;
    ui.editingId = null;
    ui.months = {};
    bumpIndex();
    persist();
    closeSettings();
    toast("Cleared");
    render();
  }
  function exportOwn() {
    var blob = new Blob([JSON.stringify(payload(), null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "habits-2.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function goBentoPinned(plot) {
    ui.justPinned = plot.id;
    ui.view = "bento"; store.settings.view = "bento"; persist(); render();
    var card = document.getElementById("pinned-" + plot.id);
    if (card && card.scrollIntoView) card.scrollIntoView({ block: "center" });
    toast("📌 Pinned \u201c" + plot.name + "\u201d to Bento");
  }
  function savePlotFromForm(pinIt) {
    var draft = readDraftFromForm();
    if (!String(draft.name || "").trim()) { toast("Name the plot"); return null; }
    var plot = sanitizePlot(draft);
    var habits = resolvePlotHabits(plot);
    if (plot.chart === "scatter" && habits.length < 2) { toast("Scatter needs two habits"); return null; }
    if (!habits.length) { toast("Pick a habit or a category"); return null; }
    if (ui.editingId) {
      var at = -1;
      store.plots.forEach(function (p, i) { if (p.id === ui.editingId) at = i; });
      plot.id = ui.editingId;
      if (at >= 0) {
        plot.pinned = pinIt ? true : store.plots[at].pinned;
        store.plots[at] = plot;
      } else store.plots.push(plot);
    } else {
      plot.id = uid();
      plot.pinned = !!pinIt;
      store.plots.push(plot);
      ui.editingId = plot.id;
      ui.draft.id = plot.id;
    }
    if (store.plots.length > 40) store.plots = store.plots.slice(store.plots.length - 40);
    persist();
    if (pinIt) { goBentoPinned(plot); return plot; }
    toast("Saved \u2014 find it in My plots");
    var btn = document.querySelector("#plotForm button[type=submit]");
    if (btn) btn.textContent = "Update only";
    return plot;
  }
  function pinPreset(name, habitIds) {
    var existing = null;
    store.plots.forEach(function (p) {
      if (p.name === name && p.chart === "stacked-bar" && (p.habitIds || []).join(",") === habitIds.join(",")) existing = p;
    });
    if (existing) { existing.pinned = true; persist(); goBentoPinned(existing); return existing; }
    var plot = sanitizePlot({ name: name, habitIds: habitIds, chart: "stacked-bar", stacked: true, scale: "pct", agg: "avg", range: "global", pinned: true });
    store.plots.push(plot); persist(); goBentoPinned(plot); return plot;
  }
  function plotForKey(key) {
    if (key === "draft") return sanitizePlot(ui.draft || blankDraft());
    if (String(key).indexOf("habit:") === 0) {
      var hid = String(key).slice(6);
      var habit = null;
      visibleHabits().forEach(function (h) { if (h.id === hid) habit = h; });
      if (habit) return sanitizePlot({
        id: key, name: habit.name, habitIds: [habit.id], categoryId: "",
        chart: habit.type === "yesno" ? "bar" : "line",
        range: "global", rangeOwn: false, bucket: "day",
        agg: habit.type === "yesno" ? "pct" : "avg",
        ma5: true, ma15: false, ma30: false, scale: "raw",
        style: (store.plotStyles || {})[key]
      });
    }
    return findPlot(key) || sanitizePlot(ui.draft || blankDraft());
  }
  function tileExpandHtml(key) {
    var pack = statsBundle();
    var habits = bentoOrder(pack.map);
    var bounds = pack.bounds;
    var rl = rangeLabel(store.settings.defaultRange);
    if (key === "tile:dow") return { title: "Day of week", body: dowTile(habits, bounds) + '<p class="hint">Avg % done · ' + esc(rl) + "</p>" };
    if (key === "tile:recent") {
      var lastFrom = addDays(TODAY, -6), prevFrom = addDays(TODAY, -13), prevTo = addDays(TODAY, -7);
      var all = habits.map(function (h) {
        return { h: h, delta: rangeStats(h, lastFrom, TODAY).pct - rangeStats(h, prevFrom, prevTo).pct };
      }).sort(function (a, b) { return Math.abs(b.delta) - Math.abs(a.delta); });
      return { title: "Recent", body: '<div class="trend">' + all.map(function (r) {
        return '<div class="trend-row"><i class="dot" style="background:' + esc(habitColor(r.h)) + '"></i><span class="nm">' + esc(r.h.name) + '</span><span class="delta ' + (r.delta >= 0 ? "up" : "down") + '">' + (r.delta >= 0 ? "+" : "") + Math.round(r.delta) + "%</span></div>";
      }).join("") + '</div><p class="hint">Last 7 vs prior 7 · % done</p>' };
    }
    var sorted = habits.slice().sort(function (a, b) { return pack.map[b.id].pct - pack.map[a.id].pct; });
    var list = sorted.map(function (h) {
      var s = pack.map[h.id];
      return '<div class="trend-row"><i class="dot" style="background:' + esc(habitColor(h)) + '"></i><span class="nm">' + esc(h.name) + '</span><span class="delta">' + esc(formatPct(s.pct)) + " · " + s.streak + "d</span></div>";
    }).join("");
    var titles = { "tile:habits": "Habits", "tile:streak": "Best streak", "tile:logged": "Days logged" };
    return { title: titles[key] || "Bento", body: '<div class="trend">' + list + '</div><p class="hint">' + esc(rl) + " · % done · streak</p>" };
  }
  function repaintChart(key) {
    if (ui.expandKey) { paintExpand(); return; }
    if (key === "draft" || (ui.draft && ui.draft.id === key)) { paintPreview(); return; }
    renderMain({ keepScroll: true });
  }
  function applyPlotStyle(key, mutate) {
    var saved = findPlot(key);
    if (saved) {
      saved.style = sanitizePlotStyle(saved.style);
      mutate(saved.style);
      saved.style = sanitizePlotStyle(saved.style);
      if (ui.draft && ui.editingId === key) ui.draft.style = saved.style;
      persist();
      return;
    }
    if (key === "draft" || (ui.draft && ui.draft.id === key)) {
      ui.draft = ui.draft || blankDraft();
      ui.draft.style = sanitizePlotStyle(ui.draft.style);
      mutate(ui.draft.style);
      ui.draft.style = sanitizePlotStyle(ui.draft.style);
      return;
    }
    store.plotStyles = store.plotStyles || {};
    store.plotStyles[key] = sanitizePlotStyle(store.plotStyles[key]);
    mutate(store.plotStyles[key]);
    store.plotStyles[key] = sanitizePlotStyle(store.plotStyles[key]);
    persist();
  }
  function handleChartAct(act, t) {
    var key = t.getAttribute("data-key") || "draft";
    if (act === "chart-close") { closeExpand(); return; }
    if (act === "chart-expand") { openExpand(key); return; }
    if (act === "chart-style") { ui.styleOpenKey = ui.styleOpenKey === key ? "" : key; repaintChart(key); return; }
    if (act === "chart-style-reset") {
      applyPlotStyle(key, function (sty) { sty.colors = {}; sty.maColor = ""; sty.lineWidth = 2.2; sty.barOpacity = 1; });
      repaintChart(key); return;
    }
    var plot = plotForKey(key);
    var st = chartState(plot);
    if (act === "chart-isolate") {
      var id = t.getAttribute("data-id");
      st.isolate = st.isolate === id ? "" : id;
    } else {
      var f = t.getAttribute("data-field");
      if (f === "scale") st.scale = st.scale === "pct" ? "raw" : "pct";
      else if (f === "hideDaily") st.hideDaily = !st.hideDaily;
      else st[f] = !st[f];
      if (key === "draft" && ui.draft) {
        ui.draft.ma5 = st.ma5; ui.draft.ma15 = st.ma15; ui.draft.ma30 = st.ma30;
        ui.draft.hideDaily = st.hideDaily; ui.draft.scale = st.scale;
        var form = document.getElementById("plotForm");
        if (form) {
          if (form.ma5) form.ma5.checked = st.ma5;
          if (form.ma15) form.ma15.checked = st.ma15;
          if (form.ma30) form.ma30.checked = st.ma30;
          if (form.hideDaily) form.hideDaily.checked = st.hideDaily;
          if (form.scale) form.scale.value = st.scale;
        }
      }
    }
    repaintChart(key);
  }
  function openExpand(key) {
    ui.expandKey = key;
    var host = document.getElementById("chartExpand");
    if (!host) {
      host = document.createElement("div");
      host.id = "chartExpand";
      host.className = "chart-expand";
      document.body.appendChild(host);
      host.addEventListener("click", function (e) { if (e.target === host) closeExpand(); });
    }
    host.hidden = false;
    paintExpand();
  }
  function plotDesc(plot) {
    return (CHART_LABEL[plot.chart] || plot.chart) + (plot.scale === "pct" ? " · %" : "") + " · " + rangeLabel(effectiveRange(plot));
  }
  function paintExpand() {
    var host = document.getElementById("chartExpand");
    if (!host || !ui.expandKey) return;
    var isTile = String(ui.expandKey).indexOf("tile:") === 0;
    var tile = isTile ? tileExpandHtml(ui.expandKey) : null;
    var plot = isTile ? null : plotForKey(ui.expandKey);
    var saved = isTile ? null : findPlot(ui.expandKey);
    var plotActs = saved ? '<div class="card-acts expand-acts">' +
      '<button type="button" data-act="pin" data-id="' + esc(saved.id) + '"' + (saved.pinned ? ' class="is-on"' : "") + ">" + (saved.pinned ? "📌 Pinned · Unpin" : "📌 Pin to Bento") + "</button>" +
      '<button type="button" data-act="edit" data-id="' + esc(saved.id) + '">Edit</button></div>' : "";
    host.innerHTML = '<div class="chart-expand-panel" role="dialog" aria-modal="true">' +
      '<div class="chart-expand-head"><h2>' + esc(isTile ? tile.title : (plot.name || "Plot")) + '</h2>' +
      (isTile ? "" : rangeChipsHtml(ui.expandKey, effectiveRange(plot), "plot-range")) +
      '<button type="button" class="chart-close" data-act="chart-close" aria-label="Close">✕</button></div>' +
      (isTile ? "" : '<p class="plot-desc">' + esc(plotDesc(plot)) + "</p>") +
      plotActs +
      (isTile ? tile.body : chartHtml(plot, false, true)) + "</div>";
  }
  function closeExpand() {
    ui.expandKey = "";
    var host = document.getElementById("chartExpand");
    if (host) { host.hidden = true; host.innerHTML = ""; }
  }
  function scrubAt(wrap, clientX) {
    var data;
    try { data = JSON.parse(wrap.getAttribute("data-scrub")); } catch (e) { return; }
    var rect = wrap.getBoundingClientRect();
    if (!rect.width || !data.labels.length) return;
    var frac = (clientX - rect.left) / rect.width;
    var xSvg = frac * data.W;
    var n = data.labels.length;
    var idx;
    if (n <= 1) idx = 0;
    else if (data.bar) idx = Math.floor(((xSvg - data.padL) / data.plotW) * n);
    else idx = Math.round(((xSvg - data.padL) / data.plotW) * (n - 1));
    idx = Math.max(0, Math.min(n - 1, idx));
    var xPos = data.bar ? data.padL + ((idx + 0.5) / n) * data.plotW
      : (n <= 1 ? data.padL + data.plotW / 2 : data.padL + (idx / (n - 1)) * data.plotW);
    var cross = wrap.querySelector(".chart-cross");
    var read = wrap.querySelector(".chart-read");
    if (cross) { cross.hidden = false; cross.style.left = (xPos / data.W * 100) + "%"; }
    if (read) {
      var rows = data.series.map(function (sr) {
        var v = sr.raw[idx];
        var pv = sr.vals ? sr.vals[idx] : null;
        var txt = v == null || !isFinite(v) ? "—" : (data.pct && pv != null && isFinite(pv) ? formatNum(pv) + "% (" + formatNum(v) + ")" : formatNum(v));
        var ma = (sr.ma || []).map(function (m) {
          var mv = m.vals[idx];
          return "MA" + m.win + " " + (mv == null || !isFinite(mv) ? "—" : formatNum(mv) + (data.pct ? "%" : ""));
        }).join(" · ");
        return '<div><i style="background:' + esc(sr.color) + '"></i>' + esc(sr.name) + " <b>" + esc(txt) + "</b>" + (ma ? ' <span>' + esc(ma) + "</span>" : "") + "</div>";
      }).join("");
      read.innerHTML = "<strong>" + esc(data.labels[idx]) + "</strong>" + rows;
      read.hidden = false;
      read.style.left = Math.max(2, Math.min(58, xPos / data.W * 100)) + "%";
    }
  }
  function findPlot(id) {
    for (var i = 0; i < store.plots.length; i++) if (store.plots[i].id === id) return store.plots[i];
    return null;
  }

  document.addEventListener("click", function (e) {
    if (Date.now() - holdFiredAt < 600) { holdFiredAt = 0; return; }
    var t = e.target.closest ? e.target.closest("[data-act]") : null;
    if (!t) {
      if (e.target.id === "settings") closeSettings();
      return;
    }
    var act = t.getAttribute("data-act");
    if (act === "settings") { openSettings(); return; }
    if (act === "close-settings") { closeSettings(); return; }
    if (act === "view") {
      ui.view = t.getAttribute("data-view") || "bento";
      store.settings.view = ui.view;
      persist();
      render();
      return;
    }
    if (act === "paste-import") {
      var box = document.getElementById(t.getAttribute("data-from"));
      try { importParsed(parseJsonText(box ? box.value : "")); }
      catch (err) { toast("That paste is not JSON"); }
      return;
    }
    if (act === "export-own") { exportOwn(); return; }
    if (act === "clear-arm") {
      if (ui.armClear) { clearData(); return; }
      ui.armClear = true;
      t.textContent = "Confirm clear";
      setTimeout(function () {
        ui.armClear = false;
        if (t.isConnected && ui.settingsOpen) t.textContent = "Clear data";
      }, 2500);
      return;
    }

    if (act === "global-range") {
      store.settings.defaultRange = t.getAttribute("data-range") || "30";
      store.plotRanges = {};
      persist(); renderMain({ keepScroll: true }); syncChrome();
      if (ui.view === "plots" && ui.plotPane !== "mine") paintPreview();
      return;
    }
    if (act === "plot-range") {
      var rk = t.getAttribute("data-key") || ui.expandKey;
      store.plotRanges[rk] = t.getAttribute("data-range") || "30";
      persist(); paintExpand();
      return;
    }
    if (act === "goto-daily") {
      ui.view = "daily"; store.settings.view = "daily"; persist(); render(); return;
    }
    if (act === "daily-day") {
      var cur = parseIso(ui.dailyIso) || TODAY;
      var nd = addDays(cur, parseInt(t.getAttribute("data-dir"), 10) || 0);
      if (nd > TODAY) nd = TODAY;
      ui.dailyIso = isoOf(nd); renderMain({ keepScroll: true }); return;
    }
    if (act === "daily-today") { ui.dailyIso = isoOf(TODAY); renderMain({ keepScroll: true }); return; }
    if (act === "daily-filter") { ui.dailyFilter = t.getAttribute("data-f") || "all"; renderMain({ keepScroll: true }); return; }
    if (act === "log-delta" || act === "log-toggle") {
      logDelta(t.getAttribute("data-id"), ui.dailyIso || isoOf(TODAY), parseInt(t.getAttribute("data-dir"), 10) || 1);
      renderMain({ keepScroll: true }); return;
    }
    if (act === "log-edit") { openPad(t.getAttribute("data-id"), ui.dailyIso || isoOf(TODAY), false); return; }
    if (act === "prompt-close") { closePrompt(); return; }
    if (act === "prompt-hide") { setHiddenToday(t.getAttribute("data-id"), true); toast("Hidden for today"); refreshAfterLog(); return; } // per-item: popup stays with rest
    if (act === "prompt-hide-all") { promptItems(ui.promptWhen).forEach(function (h) { setHiddenToday(h.id, true); }); closePrompt(); renderMain({ keepScroll: true }); toast("Hidden all for today"); return; }
    if (act === "unhide-today") { setHiddenToday(t.getAttribute("data-id"), false); renderMain({ keepScroll: true }); return; }
    if (act === "prompt-toggle") { logDelta(t.getAttribute("data-id"), isoOf(TODAY), 1); refreshAfterLog(); return; }
    if (act === "prompt-delta") { logDelta(t.getAttribute("data-id"), isoOf(TODAY), 1); refreshAfterLog(); return; }
    if (act === "prompt-edit") { openPad(t.getAttribute("data-id"), isoOf(TODAY), true); return; }
    if (act === "pad-close") { closePad(); return; }
    if (act === "pad-key") { padKey(t.getAttribute("data-k")); return; }
    if (act === "pad-field") { if (ui.pad) { ui.pad.field = t.getAttribute("data-f") === "m" ? "m" : "h"; paintPad(); } return; }
    if (act === "pad-chip") {
      if (ui.pad) { var sec = parseInt(t.getAttribute("data-sec"), 10) || 0; ui.pad.h = String(Math.floor(sec / 3600)); ui.pad.m = String(Math.floor((sec % 3600) / 60)); paintPad(); }
      return;
    }
    if (act === "pad-save") { savePad(); return; }
    if (act === "pad-clear-value") {
      if (ui.pad) { setCellValue(ui.pad.id, ui.pad.iso, null); closePad(); refreshAfterLog(); toast("Cleared"); }
      return;
    }
    if (act === "habit-edit") {
      ui.editHabitId = t.getAttribute("data-id"); ui.editCell = null; openEditSheet(); return;
    }
    if (act === "edit-close") { closeEditSheet(); return; }
    if (act === "cell-save" || act === "cell-clear") {
      if (ui.editCell) {
        var inp = document.getElementById("cellValue");
        setCellValue(ui.editCell.id, ui.editCell.iso, act === "cell-clear" ? null : (inp ? inp.value : null));
      }
      closeEditSheet(); renderMain({ keepScroll: true }); return;
    }
    if (act === "habit-save") {
      var nameEl = document.getElementById("ehName");
      var catEl = document.getElementById("ehCat");
      var newCatEl = document.getElementById("ehNewCat");
      var dailyEl = document.getElementById("ehDaily");
      var stepEl = document.getElementById("ehStep");
      var unitEl = document.getElementById("ehUnit");
      var remEl = document.getElementById("ehReminder");
      var cat = newCatEl && newCatEl.value.trim() ? newCatEl.value.trim().toLowerCase().replace(/\s+/g, "-") : (catEl ? catEl.value : "general");
      var stepVal = stepEl ? parseFloat(stepEl.value) : 1;
      updateHabitConfig(ui.editHabitId, {
        name: nameEl && nameEl.value.trim() ? nameEl.value.trim() : (findHabit(ui.editHabitId) || {}).name,
        category: cat,
        daily: dailyEl ? !!dailyEl.checked : true,
        step: isFinite(stepVal) && stepVal !== 0 ? Math.abs(stepVal) : 1,
        unit: unitEl ? unitEl.value.trim() : "",
        reminder: remEl ? normalizeReminder(remEl.value) : "",
        pinned: (function () { var f = document.getElementById("ehFav"); return f ? !!f.checked : !!((findHabit(ui.editHabitId) || {}).pinned); })()
      });
      closeEditSheet(); renderMain({ keepScroll: true }); syncChrome(); toast("Habit saved"); return;
    }
    if (act === "groups") {
      var open = t.getAttribute("data-open") === "1";
      orderedCategories().forEach(function (c) { store.openGroups[c.id] = open; });
      persist();
      renderMain({ keepScroll: true });
      syncChrome();
      return;
    }
    if (act === "toggle-group") {
      var cat = t.getAttribute("data-cat");
      store.openGroups[cat] = store.openGroups[cat] === false;
      persist();
      renderMain({ keepScroll: true });
      return;
    }
    if (act === "toggle-row") {
      var id = t.getAttribute("data-id");
      var idx = store.expanded.indexOf(id);
      if (idx >= 0) store.expanded.splice(idx, 1);
      else store.expanded.push(id);
      persist();
      renderMain({ keepScroll: true });
      return;
    }
    if (act === "month") {
      var hid = t.getAttribute("data-id");
      var dir = parseInt(t.getAttribute("data-dir"), 10) || 0;
      var cur = ui.months[hid] || { y: TODAY.getFullYear(), m: TODAY.getMonth() };
      var next = new Date(cur.y, cur.m + dir, 1);
      ui.months[hid] = { y: next.getFullYear(), m: next.getMonth() };
      renderMain({ keepScroll: true });
      return;
    }
    if (act === "plot-pane") {
      ui.plotPane = t.getAttribute("data-pane") === "mine" ? "mine" : "build";
      renderMain({ keepScroll: false });
      return;
    }
    if (act === "new-plot") {
      ui.editingId = null;
      ui.draft = blankDraft();
      ui.plotPane = "build";
      renderMain();
      return;
    }
    if (act === "chart-toggle" || act === "chart-isolate" || act === "chart-expand" || act === "chart-close" || act === "chart-style" || act === "chart-style-reset") {
      handleChartAct(act, t);
      return;
    }
    if (act === "design-plot") {
      ui.editingId = null;
      ui.draft = Object.assign(blankDraft(), { chart: "stacked-bar", stacked: true, scale: "pct", agg: "avg" });
      ui.view = "plots"; ui.plotPane = "build"; store.settings.view = "plots"; persist(); render();
      return;
    }
    if (act === "preset-plot") {
      pinPreset(t.getAttribute("data-name") || "Mini plot",
        [t.getAttribute("data-a"), t.getAttribute("data-b")].filter(Boolean));
      return;
    }
    if (act === "save-plot") { savePlotFromForm(false); return; }
    if (act === "save-pin") { savePlotFromForm(true); return; }
    if (act === "arrange-toggle") {
      ui.arranging = !ui.arranging;
      renderMain({ keepScroll: true });
      if (ui.arranging) toast("Arrange: ◀▶ move · ↔ width · ↕ height (units)");
      return;
    }
    if (act === "bento-move") {
      if (moveBentoCard(t.getAttribute("data-id"), parseInt(t.getAttribute("data-dir"), 10) || 0)) {
        renderMain({ keepScroll: true });
      }
      return;
    }
    if (act === "bento-width") {
      toggleBentoWidth(t.getAttribute("data-id"), parseInt(t.getAttribute("data-def"), 10) || 1);
      renderMain({ keepScroll: true });
      return;
    }
    if (act === "bento-height") {
      cycleBentoHeight(t.getAttribute("data-id"), parseInt(t.getAttribute("data-def"), 10) || 1);
      renderMain({ keepScroll: true });
      return;
    }
    if (act === "yn-toggle") {
      var yh = findHabit(t.getAttribute("data-id"));
      var yiso = t.getAttribute("data-iso") || "";
      if (!yh || !parseIso(yiso) || yiso > isoOf(TODAY)) return;
      var yv = lookup(yh.id, yiso);
      setCellValue(yh.id, yiso, yv == null ? 1 : yv >= 1 ? 0 : null); // no(0)/N/A(-1) -> unlogged
      renderMain({ keepScroll: true });
      return;
    }
    if (act === "yn-expand") { ui.ynExpanded = !ui.ynExpanded; renderMain({ keepScroll: true }); return; }
    if (act === "strip-hide") { setHiddenToday(t.getAttribute("data-id"), true); renderMain({ keepScroll: true }); return; }
    if (act === "strip-show") { setHiddenToday(t.getAttribute("data-id"), false); renderMain({ keepScroll: true }); return; }
    if (act === "strip-hidden-toggle") { ui.stripHiddenOpen = !ui.stripHiddenOpen; renderMain({ keepScroll: true }); return; }
    if (act === "bento-hide") { hideBentoCard(t.getAttribute("data-id")); renderMain({ keepScroll: true }); return; }
    if (act === "bento-show") { showBentoCard(t.getAttribute("data-id")); renderMain({ keepScroll: true }); return; }
    if (act === "quick-add-new") {
      var counters = visibleHabits().filter(function (h) { return h.type === "counter" || h.type === "number"; });
      if (!counters.length) { toast("No counter habits to quick-add"); return; }
      var pref = ["push-ups", "squats", "steps"].map(function (n) { return findHabitByName([n]); }).filter(function (h) { return h && (h.type === "counter" || h.type === "number"); });
      var picks = pref.concat(counters).filter(function (h, i, a) { return a.indexOf(h) === i; }).slice(0, 2);
      store.quickAdds = sanitizeQuickAdds(store.quickAdds);
      var qa = { id: uid(), habitIds: picks.map(function (h) { return h.id; }) };
      store.quickAdds.push(qa);
      showBentoCard("qa:" + qa.id);
      ui.arranging = true;
      persist(); renderMain({ keepScroll: true });
      toast("Quick add added — pick its 2 habits");
      return;
    }
    if (act === "qa-add" || act === "qa-sub") {
      logDelta(t.getAttribute("data-id"), isoOf(TODAY), act === "qa-add" ? 1 : -1);
      renderMain({ keepScroll: true });
      return;
    }
    if (act === "qa-delete") {
      store.quickAdds = sanitizeQuickAdds(store.quickAdds).filter(function (q) { return q.id !== t.getAttribute("data-id"); });
      persist(); renderMain({ keepScroll: true });
      return;
    }
    if (act === "bento-reset") {
      resetBentoLayout();
      renderMain({ keepScroll: true });
      toast("Bento layout reset");
      return;
    }
    if (act === "pin") {
      var plot = findPlot(t.getAttribute("data-id"));
      if (!plot) return;
      plot.pinned = !plot.pinned;
      persist();
      if (ui.expandKey === plot.id) { renderMain({ keepScroll: true }); paintExpand(); }
      else if (plot.pinned && ui.view !== "bento") { goBentoPinned(plot); return; }
      else renderMain({ keepScroll: true });
      ui.justPinned = plot.pinned ? plot.id : "";
      toast(plot.pinned ? "📌 Pinned to Bento" : "Unpinned");
      return;
    }
    if (act === "edit") {
      var edit = findPlot(t.getAttribute("data-id"));
      if (!edit) return;
      closeExpand();
      ui.editingId = edit.id;
      ui.draft = Object.assign({}, edit, { goal: edit.goal == null ? "" : edit.goal });
      ui.view = "plots"; store.settings.view = "plots"; persist();
      ui.plotPane = "build";
      render();
      return;
    }
    if (act === "dup") {
      var src = findPlot(t.getAttribute("data-id"));
      if (!src) return;
      var copy = Object.assign({}, src, { id: uid(), name: (src.name + " copy").slice(0, 60), pinned: false, habitIds: (src.habitIds || []).slice() });
      var at = store.plots.indexOf(src);
      store.plots.splice(at + 1, 0, copy);
      persist();
      renderMain({ keepScroll: true });
      toast("Duplicated");
      return;
    }
    if (act === "move") {
      var mid = t.getAttribute("data-id");
      var dir = parseInt(t.getAttribute("data-dir"), 10) || 0;
      var from = -1;
      store.plots.forEach(function (p, i) { if (p.id === mid) from = i; });
      var to = from + dir;
      if (from < 0 || to < 0 || to >= store.plots.length) return;
      var moved = store.plots[from];
      store.plots.splice(from, 1);
      store.plots.splice(to, 0, moved);
      persist();
      renderMain({ keepScroll: true });
      return;
    }
    if (act === "delete") {
      var did = t.getAttribute("data-id");
      if (ui.armDelete !== did) {
        ui.armDelete = did;
        renderMain({ keepScroll: true });
        setTimeout(function () {
          if (ui.armDelete === did) { ui.armDelete = ""; renderMain({ keepScroll: true }); }
        }, 2500);
        return;
      }
      store.plots = store.plots.filter(function (p) { return p.id !== did; });
      if (ui.editingId === did) { ui.editingId = null; ui.draft = blankDraft(); }
      ui.armDelete = "";
      persist();
      renderMain({ keepScroll: true });
      toast("Deleted");
    }
  });

  document.addEventListener("change", function (e) {
    var t = e.target;
    if (!t) return;
    if (t.id === "importFile" || t.id === "replaceFile") {
      var file = t.files && t.files[0];
      t.value = "";
      if (file) readFile(file);
      return;
    }
    if (t.id === "dailyDate") {
      if (parseIso(t.value) && parseIso(t.value) <= TODAY) { ui.dailyIso = t.value; renderMain({ keepScroll: true }); }
      return;
    }
    if (t.hasAttribute("data-qa-slot")) {
      store.quickAdds = sanitizeQuickAdds(store.quickAdds);
      store.quickAdds.forEach(function (q) {
        if (q.id === t.getAttribute("data-qa-id")) q.habitIds[parseInt(t.getAttribute("data-qa-slot"), 10) || 0] = t.value;
      });
      persist(); renderMain({ keepScroll: true });
      return;
    }
    if (t.hasAttribute("data-setting")) {
      var key = t.getAttribute("data-setting");
      if (t.type === "checkbox") store.settings[key] = !!t.checked;
      else if (key === "weekStart") store.settings.weekStart = parseInt(t.value, 10) === 1 ? 1 : 0;
      else store.settings[key] = t.value;
      if (key === "defaultRange") store.plotRanges = {};
      persist();
      applyLook();
      syncChrome();
      renderMain({ keepScroll: true });
      return;
    }
    if (t.hasAttribute("data-cat-toggle")) {
      var cid = t.getAttribute("data-cat-toggle");
      if (t.checked) delete store.settings.categories[cid];
      else store.settings.categories[cid] = false;
      persist();
      renderMain({ keepScroll: true });
      return;
    }
    if (t.closest && t.closest("#plotForm")) {
      if (t.name === "categoryId") {
        var form = document.getElementById("plotForm");
        form.querySelectorAll('input[name="habit"]').forEach(function (box) {
          box.checked = t.value && box.getAttribute("data-cat") === t.value;
        });
      } else if (t.name === "habit") {
        var form2 = document.getElementById("plotForm");
        if (form2 && form2.categoryId) form2.categoryId.value = "";
      } else if (t.name === "range") {
        var custom = document.getElementById("customDates");
        if (custom) custom.hidden = t.value !== "custom";
      }
      paintPreview();
    }
  });
  document.addEventListener("input", function (e) {
    var t = e.target;
    if (t && t.hasAttribute && (t.hasAttribute("data-style-color") || t.hasAttribute("data-style-hex") || t.hasAttribute("data-style-ma") || t.hasAttribute("data-style-mahex") || t.hasAttribute("data-style-lw") || t.hasAttribute("data-style-bo"))) {
      var key = t.getAttribute("data-key") || "draft";
      var isHexText = t.hasAttribute("data-style-hex") || t.hasAttribute("data-style-mahex");
      if (isHexText && t.value && !cleanHex(t.value)) return;
      applyPlotStyle(key, function (sty) {
        if (t.hasAttribute("data-style-color")) sty.colors[t.getAttribute("data-style-color")] = t.value;
        else if (t.hasAttribute("data-style-hex")) sty.colors[t.getAttribute("data-style-hex")] = t.value;
        else if (t.hasAttribute("data-style-ma") || t.hasAttribute("data-style-mahex")) sty.maColor = t.value;
        else if (t.hasAttribute("data-style-lw")) sty.lineWidth = parseFloat(t.value);
        else if (t.hasAttribute("data-style-bo")) sty.barOpacity = parseFloat(t.value) / 100;
      });
      repaintChart(key);
      return;
    }
    if (t && t.hasAttribute && (t.hasAttribute("data-group-color") || t.hasAttribute("data-group-hex"))) {
      var gid = t.getAttribute("data-group-color") || t.getAttribute("data-group-hex");
      var ghex = cleanHex(t.value);
      if (!ghex) return;
      store.groupColors = sanitizeGroupColors(store.groupColors);
      store.groupColors[gid] = ghex;
      persist();
      var row = t.closest(".gc-row");
      if (row) { var dot = row.querySelector(".dot"); if (dot) dot.style.background = ghex;
        row.querySelectorAll("input").forEach(function (inp) { if (inp !== t) inp.value = ghex; }); }
      paintPreview();
      return;
    }
    if (!t || !t.closest || !t.closest("#plotForm")) return;
    if (t.name === "goal" || t.name === "from" || t.name === "to" || t.name === "name") paintPreview();
  });
  document.addEventListener("submit", function (e) {
    if (e.target && e.target.id === "plotForm") {
      e.preventDefault();
      savePlotFromForm();
    }
  });
  document.addEventListener("dragover", function (e) {
    if (e.target.closest && e.target.closest("#empty, .sheet-panel")) {
      e.preventDefault();
      var zone = e.target.closest("#empty, .sheet-panel");
      if (zone) zone.classList.add("drop-on");
    }
  });
  document.addEventListener("dragleave", function (e) {
    var zone = e.target.closest && e.target.closest("#empty, .sheet-panel");
    if (zone) zone.classList.remove("drop-on");
  });
  document.addEventListener("drop", function (e) {
    var zone = e.target.closest && e.target.closest("#empty, .sheet-panel");
    if (!zone) return;
    e.preventDefault();
    zone.classList.remove("drop-on");
    var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) readFile(file);
  });
  document.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target && e.target.getAttribute && e.target.getAttribute("data-act") === "chart-expand") {
      e.preventDefault(); openExpand(e.target.getAttribute("data-key")); return;
    }
    if (e.key === "Enter" && ui.pad && e.target && e.target.id === "padTyped") { e.preventDefault(); savePad(); return; }
    if (e.key !== "Escape") return;
    if (ui.pad) closePad();
    else if (ui.promptWhen) closePrompt();
    else if (ui.editHabitId || ui.editCell) closeEditSheet();
    else if (ui.expandKey) closeExpand();
    else if (ui.arranging) { ui.arranging = false; renderMain({ keepScroll: true }); }
    else if (ui.settingsOpen) closeSettings();
  });
  var holdTimer = null, holdFiredAt = 0;
  function cancelHold() { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } document.querySelectorAll(".is-holding").forEach(function (el) { el.classList.remove("is-holding"); }); }
  document.addEventListener("pointerdown", function (e) {
    var t = e.target.closest ? e.target.closest('[data-act="yn-toggle"],[data-act="log-toggle"],.yn-tile-cell') : null;
    if (!t || t.disabled) return;
    var h = findHabit(t.getAttribute("data-id"));
    if (!h) return;
    var iso = t.getAttribute("data-iso") || ui.dailyIso || isoOf(TODAY);
    if (!parseIso(iso) || iso > isoOf(TODAY) || isExcluded(h, parseIso(iso))) return;
    cancelHold();
    if (window.getSelection) { var sel0 = window.getSelection(); if (sel0 && sel0.removeAllRanges) sel0.removeAllRanges(); }
    t.classList.add("is-holding");
    holdTimer = setTimeout(function () {
      holdTimer = null; holdFiredAt = Date.now();
      if (window.getSelection) { var sel1 = window.getSelection(); if (sel1 && sel1.removeAllRanges) sel1.removeAllRanges(); }
      var cur = lookup(h.id, iso);
      setCellValue(h.id, iso, cur === NA_VALUE ? null : NA_VALUE);
      if (navigator.vibrate) try { navigator.vibrate(15); } catch (err) {}
      toast(cur === NA_VALUE ? "N/A cleared" : "N/A — streak skips this day");
      renderMain({ keepScroll: true });
    }, 450);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) { document.addEventListener(ev, cancelHold); });
  ["contextmenu", "selectstart"].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      if (e.target.closest && e.target.closest('[data-act="yn-toggle"],[data-act="log-toggle"],.yn-tile-cell,button')) e.preventDefault();
    });
  });
  var scrubbing = null;
  document.addEventListener("pointerdown", function (e) {
    var wrap = e.target.closest ? e.target.closest(".chart-wrap[data-scrub]") : null;
    if (!wrap) return;
    scrubbing = wrap;
    try { wrap.setPointerCapture(e.pointerId); } catch (err) {}
    scrubAt(wrap, e.clientX);
  });
  document.addEventListener("pointermove", function (e) {
    if (scrubbing) scrubAt(scrubbing, e.clientX);
  });
  ["pointerup", "pointercancel"].forEach(function (ev) {
    document.addEventListener(ev, function () { scrubbing = null; });
  });
  window.addEventListener("storage", function (e) {
    if (e.key === "style-lab-v1" && (store.settings.theme || "lab") === "lab") applyLook();
  });

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) maybeShowPrompt(true);
  });
  applyHabitConfig();
  render();
  maybeShowPrompt(true);
  window.Habits2 = {
    key: KEY,
    trailingMoving: trailingMoving,
    NA_VALUE: NA_VALUE, isNA: isNA, currentStreak: currentStreak,
    chartHtml: chartHtml,
    sanitizePlot: sanitizePlot,
    sanitizePlotStyle: sanitizePlotStyle,
    applyPlotStyle: applyPlotStyle,
    niceMax: niceMax,
    bentoHtml: bentoHtml,
    bentoOrderedIds: bentoOrderedIds,
    bentoWidth: bentoWidth,
    bentoHeight: bentoHeight,
    bentoUnit: bentoUnit,
    cycleBentoHeight: cycleBentoHeight,
    moveBentoCard: moveBentoCard,
    toggleBentoWidth: toggleBentoWidth,
    yesNoTileHtml: yesNoTileHtml,
    yesNoTopHtml: yesNoTopHtml,
    openYesNo: openYesNo,
    quickAddTileHtml: quickAddTileHtml,
    sanitizeQuickAdds: sanitizeQuickAdds,
    hideBentoCard: hideBentoCard,
    showBentoCard: showBentoCard,
    KPI_CARD_IDS: KPI_CARD_IDS,
    setYnExpanded: function (on) { ui.ynExpanded = !!on; },
    flameLabel: flameLabel,
    resetBentoLayout: resetBentoLayout,
    sanitizeBentoLayout: sanitizeBentoLayout,
    setArrangeMode: function (on) { ui.arranging = !!on; },
    isArranging: function () { return ui.arranging; },
    pinPreset: pinPreset,
    builderHtml: builderHtml,
    mineHtml: mineHtml,
    dailyHtml: dailyHtml,
    rowsHtml: rowsHtml,
    boundsFor: boundsFor,
    rangeLabel: rangeLabel,
    effectiveRange: effectiveRange,
    globalRange: globalRange,
    logDelta: logDelta,
    setCellValue: setCellValue,
    updateHabitConfig: updateHabitConfig,
    applyHabitConfig: applyHabitConfig,
    getStore: function () { return store; },
    hasJournal: hasJournal,
    importParsed: importParsed,
    recordOpen: recordOpen,
    shouldShowPrompt: shouldShowPrompt,
    promptWhenForHour: promptWhenForHour,
    promptItems: promptItems,
    parsePadNumber: parsePadNumber,
    parseDurationSeconds: parseDurationSeconds,
    padDigitsNext: padDigitsNext,
    normalizeReminder: normalizeReminder,
    setHiddenToday: setHiddenToday,
    isHiddenToday: isHiddenToday
  };
})();
