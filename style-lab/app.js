(function () {
  "use strict";

  var KEY = "style-lab-v30";
  var LOOK_KEY = "style-lab-v1";
  var LIGHT = { paper: "#f4ebe3", surface: "#fffaf6", ink: "#2c1c12", muted: "#7a6456", border: "#ead9cc", accent: "#c2410c", chart: "#ff8a3d" };
  var DARK = { paper: "#121212", surface: "#1c1c1c", ink: "#f3f3f3", muted: "#b8b8b0", border: "#2a2a2a", accent: "#1f883d", chart: "#007aff" };
  var LAYOUTS = {
    rail: "Slim left rail of section metrics beside a full-height detail pane.",
    bento: "Asymmetric mixed tiles. Customize width, order, and visibility.",
    deck: "Pinned hero on top. Tap a summary row to swap focus.",
    rows: "Hairline full-width rows with inline metadata. Tap to expand.",
    board: "Packed columns with balanced heights and no dead gaps."
  };
  var APPS = ["jot", "dates", "habits"];

  var JOT_NOTES = [
    { id: "n1", text: "420 wide x 390 deep - craft", color: "p1", cat: "" },
    { id: "n2", text: "Latest ridge test passed", color: "p2", cat: "" },
    { id: "n3", text: "Print new grid shelf", color: "p3", cat: "" },
    { id: "n4", text: "Cold brew + Quest prices same app", color: "p4", cat: "" },
    { id: "n5", text: "Hoopla opens webpage not app", color: "p5", cat: "" },
    { id: "n6", text: "Close-out note idea ✓", color: "p6", cat: "" }
  ];
  var JOT_CATS = [
    { id: "todo", name: "To do", open: false },
    { id: "print", name: "3d printing", open: false },
    { id: "apps", name: "Apps", open: false }
  ];
  var JOT_TODOS = [
    { id: "t1", text: "Retry export", pri: "!", done: false },
    { id: "t2", text: "Order PLA", pri: "!!", done: false }
  ];
  var PLACES = [
    { id: "chapter", name: "Chapterhouse Café", area: "South Philly", dist: "0.4 mi", near: "Rival Bros", hh: "4–6p", menu: "https://chapterhouse.example/menu", price: 1, open: "til 10", comments: ["Quiet corner, espresso held up.", "Sat by the window, pastry case was full."] },
    { id: "function", name: "Function Coffee Labs", area: "Bella Vista", dist: "0.8 mi", near: "Chapterhouse Café", hh: "", menu: "", price: 2, open: "til 6", comments: ["Fast pour-over, seats fill after 9."] },
    { id: "paulie", name: "Paulie Gee's", area: "Fishtown", dist: "2.1 mi", near: "Pizza Brain", hh: "5–7p", menu: "https://pauliegee.example/hh", price: 2, open: "til 11", comments: ["Happy hour slice + salad was the move."] },
    { id: "rival", name: "Rival Bros", area: "South Philly", dist: "0.5 mi", near: "Chapterhouse Café", hh: "", menu: "", price: 1, open: "til 5", comments: ["Been here twice. Cold brew is consistent."] },
    { id: "ultreya", name: "Ultimo Coffee", area: "Passyunk", dist: "0.9 mi", near: "Rival Bros", hh: "3–5p", menu: "https://ultimo.example/menu", price: 3, open: "til 7", comments: ["Pricey latte, room is tight at lunch."] }
  ];
  var HABITS = [
    { id: "push", name: "Push-ups", cat: "Fitness", goal: 20 },
    { id: "squat", name: "Squats", cat: "Fitness", goal: 20 },
    { id: "sleep", name: "Sleep next to Emily", cat: "Daily", goal: 1 },
    { id: "read", name: "Read 20 min", cat: "Mind", goal: 1 }
  ];

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function isoDay(offset) {
    var d = new Date(Date.UTC(2026, 11, 24));
    d.setUTCDate(d.getUTCDate() - offset);
    return d.toISOString().slice(0, 10);
  }
  function series(seed, days) {
    var out = [];
    var v = 8 + (seed % 7);
    for (var i = days - 1; i >= 0; i--) {
      v = Math.max(0, Math.round(v + Math.sin((i + seed) / 3) * 3 + ((i * seed) % 5) - 2));
      out.push({ day: isoDay(i), value: v });
    }
    return out;
  }
  var HABIT_SERIES = {
    push: series(3, 90),
    squat: series(5, 90),
    sleep: series(2, 90).map(function (p) { return { day: p.day, value: p.value > 8 ? 1 : 0 }; }),
    read: series(7, 90).map(function (p) { return { day: p.day, value: p.value > 7 ? 1 : 0 }; })
  };

  function defaultTiles(app) {
    if (app === "jot") return [
      { id: "jot:board", span: "full", hidden: false },
      { id: "jot:categories", span: "half", hidden: false },
      { id: "jot:todo", span: "half", hidden: false }
    ];
    if (app === "dates") return [
      { id: "dates:slider", span: "full", hidden: false },
      { id: "dates:rows", span: "half", hidden: false },
      { id: "dates:map", span: "half", hidden: false }
    ];
    return [
      { id: "habits:kpi", span: "full", hidden: false },
      { id: "habits:plot", span: "full", hidden: false },
      { id: "habits:bento", span: "full", hidden: false },
      { id: "habits:grid", span: "half", hidden: false },
      { id: "habits:rows", span: "half", hidden: false }
    ];
  }

  function emptyState() {
    return {
      version: 30,
      app: "style-lab",
      updatedAt: new Date().toISOString(),
      previewApp: "jot",
      layout: "rail",
      theme: "light",
      tokens: Object.assign({ density: "max", edgePad: 4, rowGap: 3, fontSize: 14, chipRadius: 3 }, LIGHT),
      comments: {},
      tiles: { jot: defaultTiles("jot"), dates: defaultTiles("dates"), habits: defaultTiles("habits") },
      graphs: [
        { id: "g1", habit: "push", type: "line", range: 30, span: "half" },
        { id: "g2", habit: "squat", type: "bar", range: 30, span: "half" }
      ],
      jot: { notes: JOT_NOTES.map(function (n) { return Object.assign({}, n); }), cats: JOT_CATS.map(function (c) { return Object.assign({}, c); }), todos: JOT_TODOS.map(function (t) { return Object.assign({}, t); }) },
      ui: { rail: "", deck: "", rowsOpen: {}, rowsAll: false, selectedNote: "", place: "", slide: 0, heat: "", builder: { habit: "push", type: "line", range: 30, span: "half" }, mixEdit: false }
    };
  }

  function asObj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : null; }
  function asArr(v) { return Array.isArray(v) ? v : []; }

  function load() {
    var base = emptyState();
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (!asObj(parsed)) return base;
      if (APPS.indexOf(parsed.previewApp) >= 0) base.previewApp = parsed.previewApp;
      if (LAYOUTS[parsed.layout]) base.layout = parsed.layout;
      if (parsed.theme === "dark" || parsed.theme === "light") base.theme = parsed.theme;
      if (asObj(parsed.tokens)) Object.keys(base.tokens).forEach(function (k) { if (parsed.tokens[k] != null) base.tokens[k] = parsed.tokens[k]; });
      if (asObj(parsed.comments)) {
        Object.keys(parsed.comments).forEach(function (k) {
          var c = parsed.comments[k];
          if (asObj(c) && (c.fav || c.text)) base.comments[k] = { fav: !!c.fav, text: String(c.text || ""), updatedAt: String(c.updatedAt || "") };
        });
      }
      if (asObj(parsed.tiles)) APPS.forEach(function (app) { if (asArr(parsed.tiles[app]).length) base.tiles[app] = parsed.tiles[app]; });
      if (asArr(parsed.graphs).length) base.graphs = parsed.graphs.filter(function (g) { return g && g.id && g.habit; });
      if (asObj(parsed.jot)) {
        if (asArr(parsed.jot.notes).length) base.jot.notes = parsed.jot.notes;
        if (asArr(parsed.jot.cats).length) base.jot.cats = parsed.jot.cats;
        if (asArr(parsed.jot.todos).length) base.jot.todos = parsed.jot.todos;
      }
    } catch (e) { /* corrupt storage falls back to a clean lab */ }
    return base;
  }

  var state = load();

  function lookCurrent() {
    var dark = state.theme === "dark";
    return {
      paper: dark ? "white" : "warm",
      accent: dark ? "green" : "terracotta",
      density: state.tokens.density || "max",
      graph: "line",
      picture: "icon",
      corners: "small",
      cornerPx: 8,
      chipShape: "square",
      chipSize: "s",
      starter: "habits2",
      edgePad: Number(state.tokens.edgePad) || 4,
      rowGap: Number(state.tokens.rowGap) || 3,
      fontSize: Number(state.tokens.fontSize) || 14,
      headingScale: 100,
      numberScale: 100,
      chartHeight: 100, lineWidth: 2, dotSize: 2, barGap: 30, smoothing: 0, plotRadius: 8,
      gridlines: "on", axisLabels: "on", legendPos: "bottom",
      colors: {
        paper: state.tokens.paper, surface: state.tokens.surface, ink: state.tokens.ink,
        muted: state.tokens.muted, accent: state.tokens.accent, chart: state.tokens.chart
      },
      type: "system", motion: "press", show: "status", spring: "still", lift: "soft", start: "phone", idea: "", hallmark: ""
    };
  }

  function persist() {
    state.updatedAt = new Date().toISOString();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    try {
      localStorage.setItem(LOOK_KEY, JSON.stringify({
        version: 1, app: "style-lab", updatedAt: state.updatedAt, question: "paper",
        current: lookCurrent(), looks: [], comments: {}, revisions: [],
        layoutFavs: [], layoutViewFavs: [], layoutView: "scroll", layoutData: "habits", themesSeeded: true
      }));
    } catch (e) {}
  }

  function applyTokens() {
    var t = state.tokens;
    var root = document.documentElement;
    ["paper", "surface", "ink", "muted", "border", "accent", "chart"].forEach(function (k) {
      if (t[k]) root.style.setProperty("--" + k, t[k]);
    });
    root.style.setProperty("--edge", (Number(t.edgePad) || 4) + "px");
    root.style.setProperty("--gap", (Number(t.rowGap) || 3) + "px");
    root.style.setProperty("--font", (Number(t.fontSize) || 14) + "px");
    root.style.setProperty("--chip", (Number(t.chipRadius) || 3) + "px");
    document.body.dataset.theme = state.theme;
    var skin = $("previewSkin");
    if (skin) skin.dataset.theme = state.theme;
  }

  function commentOf(key) { return state.comments[key] || { fav: false, text: "" }; }
  function setComment(key, patch) {
    var cur = commentOf(key);
    state.comments[key] = { fav: patch.fav != null ? !!patch.fav : !!cur.fav, text: patch.text != null ? String(patch.text) : String(cur.text || ""), updatedAt: new Date().toISOString() };
    if (!state.comments[key].fav && !state.comments[key].text) delete state.comments[key];
    persist();
  }

  function sectionsFor(app) {
    if (app === "jot") return [
      { id: "jot:board", label: "Post-its · 3 across", metric: boardNotes().length },
      { id: "jot:categories", label: "Categories", metric: state.jot.notes.filter(function (n) { return n.cat; }).length },
      { id: "jot:todo", label: "To do rows", metric: state.jot.todos.filter(function (t) { return !t.done; }).length }
    ];
    if (app === "dates") return [
      { id: "dates:slider", label: "Slider card", metric: PLACES.length },
      { id: "dates:rows", label: "Place rows", metric: PLACES.filter(function (p) { return p.hh; }).length + " hh" },
      { id: "dates:map", label: "Map + pins", metric: PLACES.length }
    ];
    return [
      { id: "habits:kpi", label: "Today KPIs", metric: loggedCount() + "/" + HABITS.length },
      { id: "habits:plot", label: "Habits plot", metric: "30d" },
      { id: "habits:bento", label: "Bento + builder", metric: state.graphs.length },
      { id: "habits:grid", label: "Contribution grid", metric: "12w" },
      { id: "habits:rows", label: "Daily rows", metric: HABITS.length }
    ];
  }

  function boardNotes() { return state.jot.notes.filter(function (n) { return !n.cat; }); }
  function catNotes(id) { return state.jot.notes.filter(function (n) { return n.cat === id; }); }
  function loggedCount() {
    return HABITS.filter(function (h) {
      var s = HABIT_SERIES[h.id];
      return s && s[s.length - 1] && s[s.length - 1].value > 0;
    }).length;
  }

  function secShell(meta, bodyNode) {
    var wrap = el("article", "sec");
    wrap.dataset.mock = meta.id;
    wrap.dataset.mockLabel = meta.label;
    var head = el("div", "sec-head");
    head.appendChild(el("b", "", meta.label));
    var heart = el("button", "heart" + (commentOf(meta.id).fav ? " is-on" : ""), commentOf(meta.id).fav ? "♥" : "♡");
    heart.type = "button";
    heart.setAttribute("aria-label", "Heart " + meta.label);
    heart.onclick = function () { setComment(meta.id, { fav: !commentOf(meta.id).fav }); render(); };
    var cmt = el("button", "cmt");
    cmt.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M2 3h12v8H6l-3 3V3z" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
    cmt.type = "button";
    cmt.setAttribute("aria-label", "Comment on " + meta.label);
    cmt.onclick = function () {
      var box = wrap.querySelector(".comment-box");
      if (box) { box.remove(); return; }
      box = el("div", "comment-box");
      var ta = document.createElement("textarea");
      ta.value = commentOf(meta.id).text || "";
      ta.placeholder = "Comment on this section";
      var row = el("div", "row");
      var save = el("button", "mini-btn", "Save");
      save.type = "button";
      save.onclick = function () { setComment(meta.id, { text: ta.value.trim() }); render(); };
      row.appendChild(save);
      box.appendChild(ta);
      box.appendChild(row);
      wrap.appendChild(box);
      ta.focus();
    };
    head.appendChild(heart);
    head.appendChild(cmt);
    wrap.appendChild(head);
    var body = el("div", "sec-body");
    if (typeof bodyNode === "string") body.innerHTML = bodyNode;
    else if (bodyNode) body.appendChild(bodyNode);
    wrap.appendChild(body);
    if (commentOf(meta.id).text) wrap.appendChild(el("div", "snip", commentOf(meta.id).text));
    return wrap;
  }

  function renderJotBoard() {
    var grid = el("div", "postits");
    boardNotes().forEach(function (note) {
      var card = el("div", "postit " + note.color, note.text);
      card.dataset.note = note.id;
      if (state.ui.selectedNote === note.id) card.classList.add("is-sel");
      var move = el("button", "move", "Move");
      move.type = "button";
      move.onclick = function (e) { e.stopPropagation(); state.ui.selectedNote = note.id; persist(); render(); };
      card.appendChild(move);
      bindDrag(card, note.id);
      grid.appendChild(card);
    });
    if (!boardNotes().length) grid.appendChild(el("div", "snip", "Board clear. Notes sit in categories."));
    return grid;
  }

  function renderJotCats() {
    var box = el("div");
    state.jot.cats.forEach(function (cat) {
      var wrap = el("div", "cat");
      wrap.dataset.cat = cat.id;
      var items = catNotes(cat.id);
      var row = el("button", "cat-row");
      row.type = "button";
      var snip = items[0] ? items[0].text : (cat.id === "todo" ? "Empty" : "Closed");
      row.innerHTML = "<b>" + (cat.open ? "▾" : "▸") + " " + cat.name + "</b><span>" + snip + "</span><em>" + items.length + "</em>";
      row.onclick = function () {
        if (state.ui.selectedNote) {
          moveNote(state.ui.selectedNote, cat.id);
          return;
        }
        cat.open = !cat.open;
        persist();
        render();
      };
      wrap.appendChild(row);
      wrap.addEventListener("dragover", function (e) { e.preventDefault(); wrap.classList.add("is-over"); });
      wrap.addEventListener("dragleave", function () { wrap.classList.remove("is-over"); });
      wrap.addEventListener("drop", function (e) {
        e.preventDefault();
        wrap.classList.remove("is-over");
        var id = e.dataTransfer && e.dataTransfer.getData("text/plain");
        if (id) moveNote(id, cat.id);
      });
      if (cat.open) {
        var drop = el("div", "cat-drop");
        items.forEach(function (note) {
          var line = el("div", "snip", note.text);
          drop.appendChild(line);
        });
        if (!items.length) drop.appendChild(el("div", "snip", "Drop a post-it here."));
        wrap.appendChild(drop);
      }
      box.appendChild(wrap);
    });
    return box;
  }

  function renderJotTodo() {
    var box = el("div");
    state.jot.todos.forEach(function (todo) {
      var row = el("div", "todo-row");
      row.innerHTML = "<span class='pri'>" + todo.pri + "</span><span>" + todo.text + (todo.done ? " · done" : "") + "</span>";
      var btn = el("button", "done-btn", todo.done ? "↺" : "✓");
      btn.type = "button";
      btn.setAttribute("aria-label", (todo.done ? "Undo " : "Complete ") + todo.text);
      btn.onclick = function () { todo.done = !todo.done; persist(); render(); };
      row.appendChild(btn);
      box.appendChild(row);
    });
    return box;
  }

  function priceClass(n) { return n <= 1 ? "low" : n >= 3 ? "high" : "mid"; }
  function priceLabel(n) { return n <= 1 ? "$" : n >= 3 ? "$$$" : "$$"; }

  function renderDatesSlider() {
    var place = PLACES[state.ui.slide % PLACES.length];
    var box = el("div");
    var card = el("div", "slider-card");
    card.appendChild(el("div", "slider-photo"));
    var copy = el("div");
    copy.innerHTML = "<b>" + place.name + "</b><div class='snip'>" + place.area + " · " + place.dist + " · " + place.open + "</div>";
    if (place.near) copy.appendChild(el("span", "near", "near " + place.near));
    card.appendChild(copy);
    card.onclick = function () { openPlace(place.id); };
    box.appendChild(card);
    if (place.hh) {
      var hh = el("div", "hh-row");
      hh.innerHTML = "Happy hour now <b>" + place.hh + "</b> ";
      if (place.menu) {
        var a = document.createElement("a");
        a.href = place.menu;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = "Menu";
        a.onclick = function (e) { e.stopPropagation(); };
        hh.appendChild(a);
      }
      hh.onclick = function () { openPlace(place.id); };
      box.appendChild(hh);
    }
    var nav = el("div", "chip-row");
    var prev = el("button", "", "‹ Prev"); prev.type = "button";
    var next = el("button", "", "Next ›"); next.type = "button";
    prev.onclick = function () { state.ui.slide = (state.ui.slide + PLACES.length - 1) % PLACES.length; render(); };
    next.onclick = function () { state.ui.slide = (state.ui.slide + 1) % PLACES.length; render(); };
    nav.appendChild(prev);
    nav.appendChild(el("span", "snip", (state.ui.slide % PLACES.length + 1) + " / " + PLACES.length));
    nav.appendChild(next);
    box.appendChild(nav);
    return box;
  }

  function renderDatesRows() {
    var box = el("div");
    PLACES.forEach(function (place) {
      var row = el("button", "place-row");
      row.type = "button";
      row.innerHTML = "<span>" + place.name + "<small> · " + place.dist + (place.near ? " · near " + place.near : "") + "</small></span>";
      var badge = el("i", "price " + priceClass(place.price), priceLabel(place.price));
      row.appendChild(badge);
      row.onclick = function () { openPlace(place.id); };
      box.appendChild(row);
    });
    return box;
  }

  function renderDatesMap() {
    var map = el("div", "mini-map");
    map.setAttribute("aria-label", "Place map");
    PLACES.forEach(function (place, i) {
      var pin = el("i", "pin");
      pin.style.left = (18 + (i * 16) % 70) + "%";
      pin.style.top = (22 + (i * 19) % 60) + "%";
      pin.title = place.name;
      pin.onclick = function () { openPlace(place.id); };
      map.appendChild(pin);
    });
    return map;
  }

  function openPlace(id) {
    var place = PLACES.filter(function (p) { return p.id === id; })[0];
    if (!place) return;
    state.ui.place = id;
    var card = $("placeCard");
    card.hidden = false;
    card.innerHTML = "";
    var head = el("div", "app-head");
    head.appendChild(el("strong", "", place.name));
    var close = el("button", "mini-btn", "Close");
    close.type = "button";
    close.onclick = function () { card.hidden = true; state.ui.place = ""; };
    head.appendChild(close);
    card.appendChild(head);
    var meta = el("div", "snip", place.area + " · " + place.dist + " · " + place.open + " · " + priceLabel(place.price));
    card.appendChild(meta);
    if (place.near) card.appendChild(el("span", "near", "near " + place.near));
    if (place.hh) {
      var hh = el("div", "hh-row");
      hh.innerHTML = "Happy hour now <b>" + place.hh + "</b> ";
      if (place.menu) {
        var a = document.createElement("a");
        a.href = place.menu; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Menu";
        hh.appendChild(a);
      }
      card.appendChild(hh);
    }
    var map = el("div", "mini-map");
    var pin = el("i", "pin");
    pin.style.left = "58%"; pin.style.top = "42%";
    map.appendChild(pin);
    card.appendChild(map);
    card.appendChild(el("b", "", "Previous comments"));
    (place.comments || []).forEach(function (c) { card.appendChild(el("div", "snip", c)); });
  }

  function kpiNode() {
    var row = el("div", "kpi-row");
    var logged = loggedCount();
    var items = [
      { n: logged + "/" + HABITS.length, icon: logged === HABITS.length ? "✓" : "◐", label: "logged" },
      { n: "6d", icon: "▲", label: "streak" },
      { n: "82%", icon: "✓", label: "week" }
    ];
    items.forEach(function (it) {
      var k = el("div", "kpi");
      k.innerHTML = "<b>" + it.n + " <span>" + it.icon + "</span></b><small>" + it.label + "</small>";
      row.appendChild(k);
    });
    return row;
  }

  function niceTicks(max) {
    var step = max <= 5 ? 1 : max <= 12 ? 2 : max <= 30 ? 5 : 10;
    var ticks = [];
    for (var v = 0; v <= max + 0.01; v += step) ticks.push(v);
    if (ticks[ticks.length - 1] < max) ticks.push(max);
    return ticks;
  }

  function plotSvg(points, type, label) {
    var w = 320, h = 148, padL = 32, padR = 8, padT = 10, padB = 18;
    var vals = points.map(function (p) { return p.value; });
    var max = Math.max.apply(null, vals.concat([1]));
    var ticks = niceTicks(max);
    max = ticks[ticks.length - 1];
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "plot");
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", label || "plot");
    function x(i) { return padL + (points.length <= 1 ? 0 : i * (w - padL - padR) / (points.length - 1)); }
    function y(v) { return padT + (1 - v / max) * (h - padT - padB); }
    ticks.forEach(function (t) {
      var gy = y(t);
      var line = document.createElementNS(svg.namespaceURI, "line");
      line.setAttribute("x1", padL); line.setAttribute("x2", w - padR);
      line.setAttribute("y1", gy); line.setAttribute("y2", gy);
      line.setAttribute("stroke", "currentColor"); line.setAttribute("opacity", "0.12");
      svg.appendChild(line);
      var tx = document.createElementNS(svg.namespaceURI, "text");
      tx.setAttribute("x", 2); tx.setAttribute("y", gy + 3);
      tx.setAttribute("fill", "currentColor"); tx.setAttribute("font-size", "9");
      tx.textContent = String(t);
      svg.appendChild(tx);
    });
    if (type === "bar") {
      var bw = Math.max(2, (w - padL - padR) / points.length * 0.7);
      points.forEach(function (p, i) {
        var rect = document.createElementNS(svg.namespaceURI, "rect");
        var bh = (h - padT - padB) * (p.value / max);
        rect.setAttribute("x", x(i) - bw / 2);
        rect.setAttribute("y", y(p.value));
        rect.setAttribute("width", bw);
        rect.setAttribute("height", bh);
        rect.setAttribute("fill", "var(--chart)");
        rect.dataset.i = String(i);
        svg.appendChild(rect);
      });
    } else {
      var d = points.map(function (p, i) { return (i ? "L" : "M") + x(i) + " " + y(p.value); }).join(" ");
      var path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "var(--chart)");
      path.setAttribute("stroke-width", "2");
      svg.appendChild(path);
      points.forEach(function (p, i) {
        var c = document.createElementNS(svg.namespaceURI, "circle");
        c.setAttribute("cx", x(i)); c.setAttribute("cy", y(p.value)); c.setAttribute("r", "2.4");
        c.setAttribute("fill", "var(--accent)");
        c.dataset.i = String(i);
        svg.appendChild(c);
      });
    }
    var hi = document.createElementNS(svg.namespaceURI, "circle");
    hi.setAttribute("r", "5"); hi.setAttribute("fill", "none"); hi.setAttribute("stroke", "var(--ink)"); hi.setAttribute("stroke-width", "1.5");
    hi.setAttribute("visibility", "hidden");
    svg.appendChild(hi);
    function show(i, evt) {
      var p = points[i];
      if (!p) return;
      hi.setAttribute("cx", x(i)); hi.setAttribute("cy", y(p.value)); hi.setAttribute("visibility", "visible");
      var tip = $("plotTip");
      tip.hidden = false;
      tip.textContent = p.day + " · " + p.value;
      var cx = evt.clientX || 20, cy = evt.clientY || 20;
      tip.style.left = Math.min(window.innerWidth - 160, cx + 8) + "px";
      tip.style.top = Math.max(8, cy - 28) + "px";
    }
    function hide() { hi.setAttribute("visibility", "hidden"); $("plotTip").hidden = true; }
    svg.addEventListener("pointermove", function (e) {
      var rect = svg.getBoundingClientRect();
      var px = (e.clientX - rect.left) / rect.width * w;
      var i = Math.round((px - padL) / ((w - padL - padR) / Math.max(1, points.length - 1)));
      i = Math.max(0, Math.min(points.length - 1, i));
      show(i, e);
    });
    svg.addEventListener("pointerleave", hide);
    svg.addEventListener("click", function (e) {
      var rect = svg.getBoundingClientRect();
      var px = (e.clientX - rect.left) / rect.width * w;
      var i = Math.round((px - padL) / ((w - padL - padR) / Math.max(1, points.length - 1)));
      show(Math.max(0, Math.min(points.length - 1, i)), e);
    });
    return svg;
  }

  function heatNode() {
    var wrap = el("div");
    var box = el("div", "heat");
    var dows = el("div", "heat-dows");
    ["S", "M", "T", "W", "T", "F", "S"].forEach(function (d, i) {
      dows.appendChild(el("span", "", i % 2 ? d : ""));
    });
    var right = el("div");
    var mh = el("div", "heat-months");
    var push = HABIT_SERIES.push;
    var monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var lastMonth = "";
    for (var mc = 0; mc < 12; mc++) {
      var weekStart = push[Math.max(0, push.length - (12 - mc) * 7)] || push[0];
      var month = monthNames[Number(String(weekStart.day).slice(5, 7)) - 1] || "";
      mh.appendChild(el("span", "", month !== lastMonth ? month : ""));
      lastMonth = month;
    }
    right.appendChild(mh);
    var grid = el("div", "heat-grid");
    for (var col = 0; col < 12; col++) {
      for (var row = 0; row < 7; row++) {
        var idx = push.length - (12 - col) * 7 + row;
        var pt = push[Math.max(0, Math.min(push.length - 1, idx))] || { day: isoDay(0), value: 0 };
        var cell = el("button", "heat-cell");
        cell.type = "button";
        var v = pt.value <= 0 ? 0 : pt.value < 8 ? 1 : pt.value < 14 ? 2 : pt.value < 20 ? 3 : 4;
        cell.dataset.v = String(v);
        cell.dataset.day = pt.day;
        cell.dataset.val = String(pt.value);
        cell.title = pt.day + " · " + pt.value;
        cell.onclick = function () {
          state.ui.heat = this.dataset.day + " · " + this.dataset.val + " push-ups";
          render();
        };
        grid.appendChild(cell);
      }
    }
    right.appendChild(grid);
    box.appendChild(dows);
    box.appendChild(right);
    wrap.appendChild(box);
    wrap.appendChild(el("div", "heat-detail", state.ui.heat || "Tap a day for date and count."));
    return wrap;
  }

  function builderNode() {
    var box = el("div");
    var form = el("div", "builder");
    var habit = document.createElement("select");
    HABITS.forEach(function (h) { var o = document.createElement("option"); o.value = h.id; o.textContent = h.name; habit.appendChild(o); });
    habit.value = state.ui.builder.habit;
    var type = document.createElement("select");
    [["line", "Line"], ["bar", "Bar"], ["heatmap", "Heatmap"]].forEach(function (p) { var o = document.createElement("option"); o.value = p[0]; o.textContent = p[1]; type.appendChild(o); });
    type.value = state.ui.builder.type;
    var range = document.createElement("select");
    [7, 30, 90].forEach(function (n) { var o = document.createElement("option"); o.value = String(n); o.textContent = n + "d"; range.appendChild(o); });
    range.value = String(state.ui.builder.range);
    var span = document.createElement("select");
    [["half", "Half"], ["full", "Full"]].forEach(function (p) { var o = document.createElement("option"); o.value = p[0]; o.textContent = p[1]; span.appendChild(o); });
    span.value = state.ui.builder.span;
    var add = el("button", "add", "Add graph");
    add.type = "button";
    function sync() {
      state.ui.builder = { habit: habit.value, type: type.value, range: Number(range.value), span: span.value };
    }
    [habit, type, range, span].forEach(function (n) { n.onchange = sync; });
    add.onclick = function () {
      sync();
      state.graphs.push({ id: "g" + Date.now(), habit: state.ui.builder.habit, type: state.ui.builder.type, range: state.ui.builder.range, span: state.ui.builder.span });
      persist();
      render();
    };
    form.appendChild(habit); form.appendChild(type); form.appendChild(range); form.appendChild(span); form.appendChild(add);
    box.appendChild(form);
    var grid = el("div", "bento");
    state.graphs.forEach(function (g, idx) {
      var tile = el("div", "tile");
      tile.dataset.span = g.span === "full" ? "full" : "half";
      var bar = el("div", "tile-bar");
      var name = (HABITS.filter(function (h) { return h.id === g.habit; })[0] || {}).name || g.habit;
      bar.appendChild(el("span", "snip", name + " · " + g.type + " · " + g.range + "d"));
      [["◀", -1], ["▶", 1]].forEach(function (pair) {
        var b = el("button", "", pair[0]); b.type = "button";
        b.onclick = function () {
          var j = idx + pair[1];
          if (j < 0 || j >= state.graphs.length) return;
          var tmp = state.graphs[idx]; state.graphs[idx] = state.graphs[j]; state.graphs[j] = tmp;
          persist(); render();
        };
        bar.appendChild(b);
      });
      var sz = el("button", "", g.span === "full" ? "Half" : "Full"); sz.type = "button";
      sz.onclick = function () { g.span = g.span === "full" ? "half" : "full"; persist(); render(); };
      var rm = el("button", "", "×"); rm.type = "button";
      rm.onclick = function () { state.graphs.splice(idx, 1); persist(); render(); };
      bar.appendChild(sz); bar.appendChild(rm);
      tile.appendChild(bar);
      var body = el("div", "sec-body");
      if (g.type === "heatmap") body.appendChild(heatNode());
      else body.appendChild(plotSvg((HABIT_SERIES[g.habit] || []).slice(-(g.range || 30)), g.type, name));
      tile.appendChild(body);
      grid.appendChild(tile);
    });
    box.appendChild(grid);
    return box;
  }

  function habitRows() {
    var box = el("div");
    HABITS.forEach(function (h) {
      var last = (HABIT_SERIES[h.id] || []).slice(-1)[0] || { value: 0 };
      var row = el("div", "habit-row");
      row.innerHTML = "<span>" + h.name + "<small> · " + h.cat + "</small></span><em>" + last.value + (last.value >= h.goal ? " ✓" : "") + "</em>";
      var btn = el("button", "done-btn", h.goal === 1 ? "✓" : "+5");
      btn.type = "button";
      btn.onclick = function () {
        var s = HABIT_SERIES[h.id];
        if (s && s.length) s[s.length - 1].value += h.goal === 1 ? 1 : 5;
        render();
      };
      row.appendChild(btn);
      box.appendChild(row);
    });
    return box;
  }

  function bodyFor(id) {
    if (id === "jot:board") return renderJotBoard();
    if (id === "jot:categories") return renderJotCats();
    if (id === "jot:todo") return renderJotTodo();
    if (id === "dates:slider") return renderDatesSlider();
    if (id === "dates:rows") return renderDatesRows();
    if (id === "dates:map") return renderDatesMap();
    if (id === "habits:kpi") return kpiNode();
    if (id === "habits:plot") return plotSvg(HABIT_SERIES.push.slice(-30), "line", "Push-ups 30d");
    if (id === "habits:bento") return builderNode();
    if (id === "habits:grid") return heatNode();
    if (id === "habits:rows") return habitRows();
    return el("div", "snip", id);
  }

  function metaFor(id) {
    return sectionsFor(state.previewApp).filter(function (s) { return s.id === id; })[0] || { id: id, label: id, metric: "" };
  }

  function renderRail(host, secs) {
    var wrap = el("div", "rail-wrap");
    var rail = el("div", "rail");
    if (!state.ui.rail || !secs.some(function (s) { return s.id === state.ui.rail; })) state.ui.rail = secs[0].id;
    secs.forEach(function (s) {
      var b = el("button", "rail-btn" + (state.ui.rail === s.id ? " is-on" : ""));
      b.type = "button";
      b.innerHTML = "<small>" + s.label.split("·")[0].trim() + "</small><b>" + s.metric + "</b>";
      b.onclick = function () { state.ui.rail = s.id; render(); };
      rail.appendChild(b);
    });
    var detail = el("div", "rail-detail");
    detail.appendChild(secShell(metaFor(state.ui.rail), bodyFor(state.ui.rail)));
    wrap.appendChild(rail);
    wrap.appendChild(detail);
    host.appendChild(wrap);
  }

  function tileList() {
    var list = asArr(state.tiles[state.previewApp]);
    if (!list.length) list = defaultTiles(state.previewApp);
    return list;
  }

  function renderBento(host, secs) {
    var tools = el("div", "chip-row");
    var custom = el("button", state.ui.mixEdit ? "is-on" : "", "Customize");
    custom.type = "button";
    custom.onclick = function () { state.ui.mixEdit = !state.ui.mixEdit; render(); };
    var reset = el("button", "", "Reset");
    reset.type = "button";
    reset.onclick = function () { state.tiles[state.previewApp] = defaultTiles(state.previewApp); persist(); render(); };
    tools.appendChild(custom); tools.appendChild(reset);
    host.appendChild(tools);
    var grid = el("div", "bento");
    tileList().forEach(function (tile, idx) {
      if (tile.hidden && !state.ui.mixEdit) return;
      var node = el("div", "tile");
      node.dataset.span = tile.span || "full";
      if (tile.hidden) node.style.opacity = "0.45";
      if (state.ui.mixEdit) {
        var bar = el("div", "tile-bar");
        ["full", "half", "third"].forEach(function (sp) {
          var b = el("button", tile.span === sp ? "is-on" : "", sp === "full" ? "Full" : sp === "half" ? "Half" : "Row");
          b.type = "button";
          b.onclick = function () { tile.span = sp; persist(); render(); };
          bar.appendChild(b);
        });
        var up = el("button", "", "◀"); up.type = "button";
        up.onclick = function () { if (idx > 0) { var t = tileList(); var tmp = t[idx - 1]; t[idx - 1] = t[idx]; t[idx] = tmp; persist(); render(); } };
        var dn = el("button", "", "▶"); dn.type = "button";
        dn.onclick = function () { var t = tileList(); if (idx < t.length - 1) { var tmp = t[idx + 1]; t[idx + 1] = t[idx]; t[idx] = tmp; persist(); render(); } };
        var hide = el("button", "", tile.hidden ? "Show" : "Hide"); hide.type = "button";
        hide.onclick = function () { tile.hidden = !tile.hidden; persist(); render(); };
        bar.appendChild(up); bar.appendChild(dn); bar.appendChild(hide);
        node.appendChild(bar);
      }
      node.appendChild(secShell(metaFor(tile.id), bodyFor(tile.id)));
      grid.appendChild(node);
    });
    host.appendChild(grid);
  }

  function renderDeck(host, secs) {
    if (!state.ui.deck || !secs.some(function (s) { return s.id === state.ui.deck; })) state.ui.deck = secs[0].id;
    var hero = el("div", "deck-hero");
    hero.appendChild(secShell(metaFor(state.ui.deck), bodyFor(state.ui.deck)));
    host.appendChild(hero);
    secs.forEach(function (s) {
      if (s.id === state.ui.deck) return;
      var row = el("button", "sum-row");
      row.type = "button";
      row.innerHTML = "<span>" + s.label + "</span><em>" + s.metric + "</em>";
      row.onclick = function () { state.ui.deck = s.id; render(); };
      host.appendChild(row);
    });
  }

  function renderRows(host, secs) {
    var tools = el("div", "rows-tools");
    var all = el("button", "mini-btn", state.ui.rowsAll ? "Collapse all" : "Expand all");
    all.type = "button";
    all.onclick = function () {
      state.ui.rowsAll = !state.ui.rowsAll;
      secs.forEach(function (s) { state.ui.rowsOpen[s.id] = state.ui.rowsAll; });
      render();
    };
    tools.appendChild(all);
    host.appendChild(tools);
    secs.forEach(function (s) {
      var acc = el("div", "row-acc");
      var open = !!state.ui.rowsOpen[s.id];
      var btn = el("button", "sum-row");
      btn.type = "button";
      btn.innerHTML = "<span>" + (open ? "▾ " : "▸ ") + s.label + "</span><em>" + s.metric + "</em>";
      btn.onclick = function () { state.ui.rowsOpen[s.id] = !open; render(); };
      acc.appendChild(btn);
      if (open) acc.appendChild(secShell(s, bodyFor(s.id)));
      host.appendChild(acc);
    });
  }

  function renderBoard(host, secs) {
    var colsN = window.matchMedia("(min-width:900px)").matches ? 3 : 2;
    var cols = [];
    var heights = [];
    for (var i = 0; i < colsN; i++) { cols.push(el("div", "col")); heights.push(0); }
    var weight = {
      "jot:board": 4, "jot:categories": 2.2, "jot:todo": 1.6,
      "dates:slider": 3.2, "dates:rows": 4.6, "dates:map": 2.2,
      "habits:kpi": 1.4, "habits:plot": 2.6, "habits:bento": 4.2, "habits:grid": 2.4, "habits:rows": 2.2
    };
    secs.forEach(function (s) {
      var shortest = 0;
      for (var c = 1; c < colsN; c++) if (heights[c] < heights[shortest]) shortest = c;
      cols[shortest].appendChild(secShell(s, bodyFor(s.id)));
      heights[shortest] += weight[s.id] || 2;
    });
    var board = el("div", "board");
    cols.forEach(function (c) { board.appendChild(c); });
    host.appendChild(board);
  }

  function appTitle() {
    if (state.previewApp === "jot") {
      return ["Jot · Board", "To do " + catNotes("todo").length + " · 3d printing " + catNotes("print").length + " · Apps " + catNotes("apps").length];
    }
    if (state.previewApp === "dates") return ["Coffee & Drinks", "Open now · " + PLACES.length];
    return ["Habits", loggedCount() + "/" + HABITS.length + " logged"];
  }

  function renderComments() {
    var list = $("commentList");
    var keys = Object.keys(state.comments).filter(function (k) { var c = state.comments[k]; return c && (c.fav || c.text); }).sort();
    var hearts = keys.filter(function (k) { return state.comments[k].fav; }).length;
    list.innerHTML = "";
    list.appendChild(el("b", "", "My comments · " + keys.length + " · " + hearts + " ♥"));
    keys.forEach(function (k) {
      var c = state.comments[k];
      list.appendChild(el("div", "comment-item", k + (c.fav ? " ♥" : "") + (c.text ? " · " + c.text : "")));
    });
  }

  function renderChanges() {
    var colors = $("colorRows");
    colors.innerHTML = "";
    ["paper", "surface", "ink", "muted", "border", "accent", "chart"].forEach(function (k) {
      var row = el("label", "color-row");
      row.appendChild(el("span", "", k));
      var pick = document.createElement("input");
      pick.type = "color";
      pick.value = state.tokens[k] || "#000000";
      var hex = document.createElement("input");
      hex.type = "text";
      hex.value = state.tokens[k] || "";
      pick.oninput = function () { state.tokens[k] = pick.value; hex.value = pick.value; applyTokens(); persist(); };
      hex.onchange = function () { if (/^#[0-9a-fA-F]{6}$/.test(hex.value)) { state.tokens[k] = hex.value; pick.value = hex.value; applyTokens(); persist(); } };
      row.appendChild(pick); row.appendChild(hex);
      colors.appendChild(row);
    });
    var tokens = $("tokenRows");
    tokens.innerHTML = "";
    [["edgePad", "Edge", 0, 16], ["rowGap", "Gap", 0, 16], ["fontSize", "Font", 11, 19], ["chipRadius", "Chips", 0, 8]].forEach(function (s) {
      var row = el("label", "token-row");
      row.appendChild(el("span", "", s[1]));
      var inp = document.createElement("input");
      inp.type = "range"; inp.min = s[2]; inp.max = s[3]; inp.value = state.tokens[s[0]];
      var out = el("output", "", String(state.tokens[s[0]]));
      inp.oninput = function () { state.tokens[s[0]] = Number(inp.value); out.textContent = inp.value; applyTokens(); persist(); };
      row.appendChild(inp); row.appendChild(out);
      tokens.appendChild(row);
    });
  }

  function styleSpecMarkdown() {
    var t = state.tokens;
    var lines = [
      "# Style Lab spec", "",
      "Repo-ready export for `mathoose/cursor-apps`. Agents read this file before creating or editing any web app, and enforce the locked principles and tokens below.", "",
      "## Active style", "",
      "- Name: " + (state.theme === "dark" ? "Dark dense" : "Habits 2.0"),
      "- Starter base: Habits 2.0 (`habits2`)",
      "- Lab version: Style Lab v30 · Dec 24, 2026", "",
      "## Locked principles", "",
      "Always enforced:", "",
      "- Minimal empty space",
      "- Tight rows",
      "- Max info in one place",
      "- No round bubbles",
      "- Top/bottom bars never cover content (back, Export, and version always accessible)",
      "- Vertical rail when a screen has several sections",
      "- Zero dead column gaps",
      "- Square 3px chips", "",
      "## Theme tokens", "",
      "### Colors", "",
      "| Token | Value |",
      "| --- | --- |",
      "| paper | `" + t.paper + "` |",
      "| surface | `" + t.surface + "` |",
      "| ink | `" + t.ink + "` |",
      "| muted | `" + t.muted + "` |",
      "| border | `" + t.border + "` |",
      "| accent | `" + t.accent + "` |",
      "| on-accent | `#ffffff` |",
      "| chart | `" + t.chart + "` |", "",
      "### Radii", "",
      "| Token | Value |",
      "| --- | --- |",
      "| corners | `8px` |",
      "| chips | `square · s` |",
      "| chip-radius | `" + t.chipRadius + "px` |",
      "| plot-corners | `8px` |", "",
      "### Typography", "",
      "| Token | Value |",
      "| --- | --- |",
      "| type | `system` |",
      "| font | `ui-sans-serif, system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif` |",
      "| font-size | `" + t.fontSize + "px` |",
      "| heading-scale | `100%` |",
      "| number-scale | `100%` |", "",
      "### Spacing / density", "",
      "| Token | Value |",
      "| --- | --- |",
      "| density | `" + (t.density || "max") + "` |",
      "| edge-padding | `" + t.edgePad + "px` |",
      "| row-gap | `" + t.rowGap + "px` |", "",
      "### Plot settings", "",
      "| Token | Value |",
      "| --- | --- |",
      "| graph | `line` |",
      "| chart-height | `100%` |",
      "| line-width | `2` |",
      "| dot-size | `2` |",
      "| bar-gap | `30%` |",
      "| smoothing | `0%` |",
      "| gridlines | `on` |",
      "| axis-labels | `on` |",
      "| legend | `bottom` |", "",
      "## Favorites and comments", ""
    ];
    var keys = Object.keys(state.comments).filter(function (k) { var c = state.comments[k]; return c && (c.fav || c.text); }).sort();
    var hearts = keys.filter(function (k) { return state.comments[k].fav; }).length;
    lines.push(hearts + " ♥ · " + keys.length + " commented sections", "");
    if (!keys.length) lines.push("No ♥s or comments yet.");
    keys.forEach(function (k) {
      var c = state.comments[k];
      lines.push("- `" + k + "`" + (c.fav ? " ♥" : "") + (c.text ? " · " + c.text : ""));
    });
    return lines.join("\n") + "\n";
  }

  function exportStyleSpec() {
    var blob = new Blob([styleSpecMarkdown()], { type: "text/markdown" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "STYLE-SPEC.md";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 500);
  }

  function moveNote(id, cat) {
    state.jot.notes.forEach(function (n) { if (n.id === id) n.cat = cat || ""; });
    state.jot.cats.forEach(function (c) { if (c.id === cat) c.open = true; });
    state.ui.selectedNote = "";
    persist();
    render();
  }

  function bindDrag(card, id) {
    var startX = 0, startY = 0, dragging = false, ghost = null;
    card.addEventListener("pointerdown", function (e) {
      if (e.target && e.target.classList.contains("move")) return;
      startX = e.clientX; startY = e.clientY; dragging = false;
      card.setPointerCapture(e.pointerId);
    });
    card.addEventListener("pointermove", function (e) {
      if (!card.hasPointerCapture(e.pointerId)) return;
      if (!dragging && Math.hypot(e.clientX - startX, e.clientY - startY) < 8) return;
      dragging = true;
      if (!ghost) {
        ghost = card.cloneNode(true);
        ghost.classList.add("ghost");
        document.body.appendChild(ghost);
      }
      ghost.style.left = (e.clientX - 40) + "px";
      ghost.style.top = (e.clientY - 20) + "px";
      document.querySelectorAll(".cat").forEach(function (c) { c.classList.remove("is-over"); });
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      var cat = hit && hit.closest && hit.closest(".cat");
      if (cat) cat.classList.add("is-over");
    });
    card.addEventListener("pointerup", function (e) {
      if (ghost) ghost.remove();
      ghost = null;
      document.querySelectorAll(".cat").forEach(function (c) { c.classList.remove("is-over"); });
      if (!dragging) return;
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      var cat = hit && hit.closest && hit.closest(".cat");
      if (cat && cat.dataset.cat) moveNote(id, cat.dataset.cat);
    });
  }

  function render() {
    try {
      applyTokens();
      document.querySelectorAll("#appTabs [data-app]").forEach(function (b) {
        var on = b.dataset.app === state.previewApp;
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      document.querySelectorAll("#layoutTabs [data-layout]").forEach(function (b) {
        b.setAttribute("aria-checked", b.dataset.layout === state.layout ? "true" : "false");
      });
      document.querySelectorAll("#themeTabs [data-theme]").forEach(function (b) {
        b.setAttribute("aria-checked", b.dataset.theme === state.theme ? "true" : "false");
      });
      $("layoutAbout").textContent = LAYOUTS[state.layout] || "";
      var host = $("previewSkin");
      host.dataset.app = state.previewApp;
      host.dataset.layout = state.layout;
      host.dataset.theme = state.theme;
      host.innerHTML = "";
      var title = appTitle();
      var head = el("div", "app-head");
      head.appendChild(el("strong", "", title[0]));
      head.appendChild(el("span", "", title[1]));
      host.appendChild(head);
      var secs = sectionsFor(state.previewApp);
      if (state.layout === "rail") renderRail(host, secs);
      else if (state.layout === "bento") renderBento(host, secs);
      else if (state.layout === "deck") renderDeck(host, secs);
      else if (state.layout === "rows") renderRows(host, secs);
      else renderBoard(host, secs);
      renderComments();
      if ($("plotTip")) $("plotTip").hidden = true;
      persist();
    } catch (err) {
      var host = $("previewSkin");
      if (host) host.textContent = "Preview failed: " + (err && err.message ? err.message : err);
    }
  }

  function setTheme(theme) {
    state.theme = theme;
    state.tokens = Object.assign({}, state.tokens, theme === "dark" ? DARK : LIGHT);
    persist();
    render();
    renderChanges();
  }

  function setChanges(open) {
    $("changesPanel").hidden = !open;
    $("changesToggle").setAttribute("aria-expanded", open ? "true" : "false");
    $("labMain").hidden = open;
  }

  function boot() {
    $("appTabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-app]");
      if (!b) return;
      state.previewApp = b.dataset.app;
      state.ui.rail = "";
      state.ui.deck = "";
      persist();
      render();
    });
    $("layoutTabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-layout]");
      if (!b) return;
      state.layout = b.dataset.layout;
      persist();
      render();
    });
    $("themeTabs").addEventListener("click", function (e) {
      var b = e.target.closest("[data-theme]");
      if (!b) return;
      setTheme(b.dataset.theme);
    });
    $("changesToggle").onclick = function () { setChanges($("changesPanel").hidden); };
    $("changesClose").onclick = function () { setChanges(false); };
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { setChanges(false); $("placeCard").hidden = true; } });
    $("copyBtn").onclick = function () {
      var text = styleSpecMarkdown();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text);
      $("copyStatus").textContent = "Copied style spec.";
    };
    $("exportSpecBtn").onclick = function () { exportStyleSpec(); $("copyStatus").textContent = "Exported STYLE-SPEC.md."; };
    fetch("../versions.json?" + Date.now()).then(function (r) { return r.json(); }).then(function (v) {
      var t = v && v.apps && v.apps["style-lab"];
      if (t) $("labVersion").textContent = "v" + t;
    }).catch(function () {});
    renderChanges();
    render();
    if (window.__styleLabBooted) window.__styleLabBooted();
  }

  window.__styleLab = { state: function () { return state; }, spec: styleSpecMarkdown, key: KEY };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
