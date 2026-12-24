/* Style Lab preview layouts. Rearranges the live app mocks (Habits–Jot).
   Reference layouts follow the reel sites; lab layouts keep the original eleven. */
(function (global) {
  var REF = [
    { id: "current", chip: "Current", name: "Current stack", about: "The stacked app preview Style Lab already uses.", group: "ref" },
    { id: "eloyb", chip: "eloyb", name: "eloyb layers", about: "Dark layered showcase cards, offset and kinetic, from eloyb.design.", group: "ref" },
    { id: "refero", chip: "Refero", name: "Refero grid", about: "Dense dark card grid, compact tags, color-token strip with hex and usage, plus a spec block.", group: "ref" },
    { id: "mobbin", chip: "Mobbin", name: "Mobbin compare", about: "Side-by-side compact screens, metric-first KPIs, inline chart, green/red deltas, tight rows.", group: "ref" },
    { id: "awwwards", chip: "Awwwards", name: "Awwwards editorial", about: "Light editorial page: oversized title, asymmetric split grid, edge-to-edge frames, little chrome.", group: "ref" },
    { id: "cosmos", chip: "Cosmos", name: "Cosmos masonry", about: "Tight variable-height tiles packed with no chrome, plus a slide-out detail drawer.", group: "ref" },
    { id: "fps", chip: "60fps", name: "60fps motion", about: "Motion-annotated cards with crisp callouts and tactile press transitions.", group: "ref" }
  ];
  var LAB = [
    { id: "scroll", chip: "Scroll", name: "Long scroll", about: "One long page of every mock section.", group: "lab" },
    { id: "tabs", chip: "Tabs", name: "Tabs", about: "Section tabs stay put while one mock fills the preview.", group: "lab" },
    { id: "thin", chip: "Thin", name: "Thin rows", about: "Each mock collapses to a hairline row of name and a key number.", group: "lab" },
    { id: "expand", chip: "Expand", name: "Expandable rows", about: "Thin rows that open one mock at a time.", group: "lab" },
    { id: "bento", chip: "Bento", name: "Card grid", about: "Mixed card grid of the same mocks.", group: "lab" },
    { id: "table", chip: "Table", name: "Dense table", about: "Mocks packed as a tight sortable-looking table.", group: "lab" },
    { id: "timeline", chip: "Timeline", name: "Timeline", about: "Mocks on a vertical rail.", group: "lab" },
    { id: "dashboard", chip: "Board", name: "Dashboard", about: "KPI strip first, then charts and lists.", group: "lab" },
    { id: "stack", chip: "Stack", name: "Stacked sections", about: "Accordion sections; opening one closes the others.", group: "lab" },
    { id: "magazine", chip: "Magazine", name: "Magazine", about: "Hero mock, pull stats, then a short row of the rest.", group: "lab" },
    { id: "calendar", chip: "Calendar", name: "Calendar", about: "Mocks as a compact day-style grid.", group: "lab" }
  ];
  var ALL = REF.concat(LAB);
  var IDS = {};
  ALL.forEach(function (item) { IDS[item.id] = item; });

  var api = null;
  var ui = { tab: "", open: "", cosmos: "" };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function skin() { return document.getElementById("appPreviewSkin"); }

  function visiblePanel() {
    var host = skin();
    if (!host) return null;
    var panels = host.querySelectorAll("[data-ap-panel]");
    for (var i = 0; i < panels.length; i++) {
      if (!panels[i].hidden) return panels[i];
    }
    return panels[0] || null;
  }

  function sections(panel) {
    return panel ? Array.prototype.slice.call(panel.querySelectorAll(":scope > .mock-sec")) : [];
  }

  function cssVar(name, fallback) {
    var host = skin();
    if (!host || !host.style) return fallback;
    var v = host.style.getPropertyValue(name);
    return (v && v.trim()) || fallback;
  }

  function clearExtras(host) {
    if (!host) return;
    Array.prototype.forEach.call(host.querySelectorAll(".lay-extra"), function (node) { node.remove(); });
    Array.prototype.forEach.call(host.querySelectorAll(".mock-sec"), function (sec) {
      sec.classList.remove("is-lay-tab-hide", "is-lay-open", "is-cosmos-on", "is-fps-press");
      sec.removeAttribute("data-lay-i");
    });
    host.classList.remove("cosmos-drawer-open");
    Array.prototype.forEach.call(host.querySelectorAll("[data-ap-panel]"), function (panel) {
      panel.classList.remove("mobbin-split");
    });
  }

  function tokenStrip() {
    var wrap = el("div", "lay-extra refero-tokens");
    wrap.setAttribute("aria-label", "Color tokens");
    [
      ["paper", cssVar("--bg", "#f4ebe3"), "page"],
      ["surface", cssVar("--surface", "#fffaf6"), "cards"],
      ["ink", cssVar("--ink", "#2c1c12"), "text"],
      ["muted", cssVar("--muted", "#7a6456"), "captions"],
      ["accent", cssVar("--accent", "#c2410c"), "actions"],
      ["chart", cssVar("--chart", "#ff8a3d"), "plots"]
    ].forEach(function (row) {
      var cell = el("div", "refero-token");
      var sw = el("i");
      sw.style.background = row[1];
      cell.appendChild(sw);
      cell.appendChild(el("b", null, row[0]));
      cell.appendChild(el("code", null, row[1]));
      cell.appendChild(el("span", null, row[2]));
      wrap.appendChild(cell);
    });
    return wrap;
  }

  function specBlock() {
    var wrap = el("pre", "lay-extra refero-spec");
    wrap.textContent = [
      "DESIGN.md  ·  Style Lab preview",
      "paper     " + cssVar("--bg", "#f4ebe3"),
      "surface   " + cssVar("--surface", "#fffaf6"),
      "ink       " + cssVar("--ink", "#2c1c12"),
      "accent    " + cssVar("--accent", "#c2410c"),
      "radius    " + cssVar("--radius", "8px") + "   chips 3px",
      "density   max   edge " + cssVar("--edge-pad", "4px") + "   gap " + cssVar("--row-gap", "3px")
    ].join("\n");
    return wrap;
  }

  function tagRow(sec) {
    var row = el("div", "lay-extra refero-tags");
    var key = sec.dataset.mock || "section";
    key.split(":").forEach(function (part) {
      row.appendChild(el("span", "refero-chip", part));
    });
    row.appendChild(el("span", "refero-chip", "live"));
    return row;
  }

  function metricRail(panel) {
    var rail = el("aside", "lay-extra mobbin-rail");
    rail.setAttribute("aria-label", "Compact compare screens");
    var title = (panel.querySelector(".ap-title strong") || {}).textContent || "App";
    var kpis = [
      ["Now", title, "+2.4%", "up"],
      ["Week", "86%", "−1.1%", "down"],
      ["Goal", "37.7k", "+158", "up"]
    ];
    kpis.forEach(function (row, i) {
      var card = el("article", "mobbin-phone");
      card.appendChild(el("span", "mobbin-kicker", "Screen " + (i + 1)));
      card.appendChild(el("strong", "mobbin-kpi", row[1]));
      var delta = el("em", "mobbin-delta " + row[3], row[2]);
      card.appendChild(delta);
      var spark = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      spark.setAttribute("viewBox", "0 0 80 22");
      spark.setAttribute("class", "mobbin-spark");
      spark.setAttribute("aria-hidden", "true");
      var pts = i === 1 ? "2,16 16,12 30,14 44,8 58,10 78,6" : "2,14 16,10 30,12 44,7 58,9 78,4";
      var line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
      line.setAttribute("points", pts);
      spark.appendChild(line);
      card.appendChild(spark);
      var list = el("div", "mobbin-rows");
      list.appendChild(el("span", null, row[0] + " · tight row"));
      list.appendChild(el("span", null, "Δ vs last"));
      card.appendChild(list);
      rail.appendChild(card);
    });
    return rail;
  }

  function fpsNotes(sec, index) {
    var notes = ["press +5", "hold plot", "swipe card", "tap row", "open map", "drag note"];
    var tag = el("span", "lay-extra fps-callout", notes[index % notes.length]);
    var head = sec.querySelector(".mock-sec-head");
    if (head) head.appendChild(tag);
    else sec.appendChild(tag);
  }

  function cosmosDrawer(panel) {
    var drawer = el("aside", "lay-extra cosmos-drawer");
    drawer.hidden = true;
    drawer.setAttribute("aria-label", "Tile detail");
    var head = el("div", "cosmos-drawer-head");
    head.appendChild(el("strong", null, "Detail"));
    var close = el("button", "cosmos-close", "✕");
    close.type = "button";
    close.setAttribute("aria-label", "Close detail");
    close.addEventListener("click", function () {
      ui.cosmos = "";
      paintCosmos(panel);
    });
    head.appendChild(close);
    drawer.appendChild(head);
    drawer.appendChild(el("p", "cosmos-drawer-copy", "Tap a tile."));
    var actions = el("div", "cosmos-actions");
    ["Open", "Save", "Share"].forEach(function (label) {
      var b = el("button", null, label);
      b.type = "button";
      actions.appendChild(b);
    });
    drawer.appendChild(actions);
    return drawer;
  }

  function paintCosmos(panel) {
    var host = skin();
    var drawer = host && host.querySelector(".cosmos-drawer");
    if (!drawer) return;
    var secs = sections(panel);
    secs.forEach(function (sec) {
      sec.classList.toggle("is-cosmos-on", sec.dataset.mock === ui.cosmos);
    });
    var open = !!ui.cosmos;
    drawer.hidden = !open;
    host.classList.toggle("cosmos-drawer-open", open);
    if (!open) return;
    var sec = secs.filter(function (s) { return s.dataset.mock === ui.cosmos; })[0];
    var label = (sec && (sec.dataset.mockLabel || sec.dataset.mock)) || "Tile";
    drawer.querySelector("strong").textContent = label;
    drawer.querySelector(".cosmos-drawer-copy").textContent = (sec && sec.dataset.mock ? sec.dataset.mock : "section") + " · metadata and actions for this tile.";
  }

  function sectionTabs(panel, secs) {
    var bar = el("div", "lay-extra lay-sec-tabs");
    bar.setAttribute("role", "tablist");
    if (!ui.tab || !secs.some(function (s) { return s.dataset.mock === ui.tab; })) {
      ui.tab = secs[0] ? secs[0].dataset.mock : "";
    }
    secs.forEach(function (sec) {
      var label = (sec.dataset.mockLabel || sec.dataset.mock || "Sec").split("·")[0].trim();
      var b = el("button", ui.tab === sec.dataset.mock ? "is-on" : "", label);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", ui.tab === sec.dataset.mock ? "true" : "false");
      b.addEventListener("click", function () {
        ui.tab = sec.dataset.mock;
        apply(api.getLayout());
      });
      bar.appendChild(b);
    });
    panel.insertBefore(bar, panel.firstChild.nextSibling);
    secs.forEach(function (sec) {
      sec.classList.toggle("is-lay-tab-hide", sec.dataset.mock !== ui.tab);
    });
  }

  function bindExpand(secs, accordion) {
    if (!ui.open && secs[0]) ui.open = secs[0].dataset.mock;
    secs.forEach(function (sec) {
      var open = accordion ? ui.open === sec.dataset.mock : !!sec.classList.contains("is-lay-open") || ui.open === sec.dataset.mock;
      if (!accordion && ui.open === "all") open = true;
      sec.classList.toggle("is-lay-open", open);
      var head = sec.querySelector(".mock-sec-head");
      if (!head || head.dataset.layBound) return;
      head.dataset.layBound = "1";
      head.addEventListener("click", function (event) {
        if (event.target.closest("button")) return;
        var id = api.getLayout();
        if (id !== "expand" && id !== "stack") return;
        if (id === "stack") ui.open = sec.dataset.mock;
        else ui.open = ui.open === sec.dataset.mock ? "" : sec.dataset.mock;
        apply(id);
      });
    });
  }

  function applySkinTone(id) {
    var host = skin();
    if (!host) return;
    host.dataset.previewLayout = id;
    if (id === "eloyb" || id === "refero") {
      host.style.setProperty("--bg", id === "eloyb" ? "#101010" : "#121212");
      host.style.setProperty("--surface", id === "eloyb" ? "#1a1a1a" : "#1c1c1c");
      host.style.setProperty("--ink", "#f3f3f3");
      host.style.setProperty("--muted", "#b0b0b0");
      host.style.setProperty("--border", "#2c2c2c");
      host.style.setProperty("--accent-soft", "#2a2a2a");
      host.dataset.scheme = "dark";
    } else if (id === "awwwards") {
      host.style.setProperty("--bg", "#ffffff");
      host.style.setProperty("--surface", "#ffffff");
      host.style.setProperty("--ink", "#111111");
      host.style.setProperty("--muted", "#5c5c5c");
      host.style.setProperty("--border", "#e6e6e6");
      host.dataset.scheme = "light";
    } else if (id === "cosmos") {
      host.style.setProperty("--bg", "#f7f7f5");
      host.style.setProperty("--surface", "#ffffff");
      host.style.setProperty("--border", "#ececec");
      host.dataset.scheme = "light";
    }
  }

  function apply(id) {
    var host = skin();
    if (!host) return;
    if (!IDS[id]) id = "current";
    clearExtras(host);
    applySkinTone(id);
    var about = document.getElementById("previewLayoutAbout");
    if (about) about.textContent = IDS[id].name + " · " + IDS[id].about;
    paintPickers(id);
    var panel = visiblePanel();
    if (!panel || panel.dataset.apPanel === "revisions") return;
    var secs = sections(panel);

    if (id === "refero") {
      var titleEl = panel.querySelector(".ap-title");
      var tokens = tokenStrip();
      var spec = specBlock();
      if (titleEl) {
        panel.insertBefore(tokens, titleEl);
        panel.insertBefore(spec, titleEl);
      } else {
        panel.insertBefore(spec, panel.firstChild);
        panel.insertBefore(tokens, spec);
      }
      secs.forEach(function (sec) { sec.appendChild(tagRow(sec)); });
    }
    if (id === "mobbin") {
      panel.classList.add("mobbin-split");
      var title = panel.querySelector(".ap-title");
      var rail = metricRail(panel);
      if (title && title.nextSibling) panel.insertBefore(rail, title.nextSibling);
      else panel.appendChild(rail);
    } else {
      panel.classList.remove("mobbin-split");
    }
    if (id === "fps") {
      secs.forEach(function (sec, i) { fpsNotes(sec, i); });
    }
    if (id === "cosmos") {
      host.appendChild(cosmosDrawer(panel));
      paintCosmos(panel);
    }
    if (id === "tabs") sectionTabs(panel, secs);
    if (id === "expand" || id === "stack") bindExpand(secs, id === "stack");
    if (id === "eloyb") {
      secs.forEach(function (sec, i) { sec.dataset.layI = String(i); });
    }
  }

  function paintPickers(id) {
    document.querySelectorAll("[data-preview-layout]").forEach(function (btn) {
      var on = btn.dataset.previewLayout === id;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-checked", on ? "true" : "false");
    });
  }

  function fillPicker(host, list) {
    if (!host) return;
    host.textContent = "";
    list.forEach(function (item) {
      var btn = el("button", "layout-chip", item.chip);
      btn.type = "button";
      btn.dataset.previewLayout = item.id;
      btn.setAttribute("role", "radio");
      btn.setAttribute("title", item.name);
      btn.addEventListener("click", function () {
        if (api.getLayout() === item.id) return;
        ui.tab = "";
        ui.open = "";
        ui.cosmos = "";
        api.setLayout(item.id);
        if (api.rerender) api.rerender();
        else apply(item.id);
      });
      host.appendChild(btn);
    });
  }

  function mount(opts) {
    api = opts;
    fillPicker(document.getElementById("previewLayoutPicker"), REF);
    fillPicker(document.getElementById("labLayoutPicker"), LAB);
    document.querySelectorAll("[data-ap-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        ui.tab = "";
        ui.cosmos = "";
        apply(api.getLayout());
      });
    });
    var host = skin();
    if (host && !host.dataset.cosmosBound) {
      host.dataset.cosmosBound = "1";
      host.addEventListener("click", function (event) {
        if (!api || api.getLayout() !== "cosmos") return;
        if (event.target.closest("button, a, input, textarea, .cosmos-drawer")) return;
        var sec = event.target.closest(".mock-sec");
        if (!sec) return;
        ui.cosmos = ui.cosmos === sec.dataset.mock ? "" : sec.dataset.mock;
        paintCosmos(visiblePanel());
      });
    }
    apply(api.getLayout());
  }

  function refresh() {
    if (!api) return;
    apply(api.getLayout());
  }

  global.StylePreviewLayouts = {
    mount: mount,
    refresh: refresh,
    apply: apply,
    ids: IDS,
    ref: REF,
    lab: LAB
  };
})(window);
