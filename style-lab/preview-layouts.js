/* Style Lab preview layouts. Rearranges the live app mocks (Habits–Jot).
   Dense explorations pack max info; reference layouts follow the reel sites;
   lab layouts keep the original eleven, with Board and Bento now distinct. */
(function (global) {
  var DENSE = [
    { id: "splitdeck", chip: "Deck", name: "Split Deck", about: "Pinned hero chart on top, tight summary rows below. Tap a row to swap it into the deck.", group: "dense" },
    { id: "ticker", chip: "Ticker", name: "Ticker + Rows", about: "KPI ticker band, then hairline accordion rows. All +/- opens or closes every row.", group: "dense" },
    { id: "mixbento", chip: "Mix", name: "Mixed Bento", about: "Asymmetric 1+2 / 3-up packing. Customize width, hide, and order live.", group: "dense" },
    { id: "minirail", chip: "Rail", name: "Mini-Rail", about: "Slim left rail of every section metric beside one full-height detail pane.", group: "dense" },
    { id: "groupfold", chip: "Fold", name: "Group Fold", about: "Collapsible groups with summary badges. Open groups pack mixed tight rows and micro-cards.", group: "dense" }
  ];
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
    { id: "bento", chip: "Bento", name: "Card grid", about: "Mixed spans: wide charts and grids, compact tiles 2-up or 3-up.", group: "lab" },
    { id: "table", chip: "Table", name: "Dense table", about: "Mocks packed as a tight sortable-looking table.", group: "lab" },
    { id: "timeline", chip: "Timeline", name: "Timeline", about: "Mocks on a vertical rail.", group: "lab" },
    { id: "dashboard", chip: "Board", name: "Dashboard", about: "KPI strip first, one featured chart, then remaining sections as tight full-width rows.", group: "lab" },
    { id: "stack", chip: "Stack", name: "Stacked sections", about: "Accordion sections; opening one closes the others.", group: "lab" },
    { id: "magazine", chip: "Magazine", name: "Magazine", about: "Hero mock, pull stats, then a short row of the rest.", group: "lab" },
    { id: "calendar", chip: "Calendar", name: "Calendar", about: "Mocks as a compact day-style grid.", group: "lab" }
  ];
  var ALL = DENSE.concat(REF).concat(LAB);
  var IDS = {};
  ALL.forEach(function (item) { IDS[item.id] = item; });

  var MIX_KEY = "style-lab-mixbento";
  var api = null;
  var ui = {
    tab: "",
    open: "",
    cosmos: "",
    pin: "",
    deckH: "compact",
    tickerOpen: {},
    tickerAll: false,
    rail: "",
    foldOpen: {},
    foldAll: true,
    mixEdit: false
  };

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
    return panel ? Array.prototype.slice.call(panel.querySelectorAll(".mock-sec")) : [];
  }

  function stampOrder(panel) {
    sections(panel).forEach(function (sec, i) {
      if (sec.dataset.layOrd == null || sec.dataset.layOrd === "") sec.dataset.layOrd = String(i);
    });
  }

  function restorePanels() {
    var host = skin();
    if (!host) return;
    Array.prototype.forEach.call(host.querySelectorAll("[data-ap-panel]"), function (panel) {
      stampOrder(panel);
      var title = panel.querySelector(".ap-title");
      var secs = sections(panel).sort(function (a, b) {
        return (parseInt(a.dataset.layOrd, 10) || 0) - (parseInt(b.dataset.layOrd, 10) || 0);
      });
      secs.forEach(function (sec) {
        sec.classList.remove(
          "is-lay-tab-hide", "is-lay-open", "is-cosmos-on", "is-fps-press",
          "is-split-pin", "is-split-row", "is-ticker-open", "is-rail-on", "is-rail-hide",
          "is-fold-hide", "is-mix-hide", "is-mix-row", "is-board-feature"
        );
        sec.removeAttribute("data-lay-i");
        sec.removeAttribute("data-bento");
        sec.removeAttribute("data-span");
        sec.removeAttribute("data-mix-w");
        sec.removeAttribute("data-fold");
        panel.appendChild(sec);
      });
      if (title) panel.insertBefore(title, panel.firstChild);
      panel.classList.remove("mobbin-split");
    });
  }

  function cssVar(name, fallback) {
    var host = skin();
    if (!host || !host.style) return fallback;
    var v = host.style.getPropertyValue(name);
    return (v && v.trim()) || fallback;
  }

  function clearExtras(host) {
    if (!host) return;
    restorePanels();
    Array.prototype.forEach.call(host.querySelectorAll(".lay-extra"), function (node) { node.remove(); });
    host.classList.remove("cosmos-drawer-open");
  }

  function shortName(sec) {
    return ((sec && (sec.dataset.mockLabel || sec.dataset.mock)) || "Sec").split("·")[0].trim();
  }

  function sectionMetric(sec) {
    if (!sec) return "·";
    var big = sec.querySelector(".ap-big");
    if (big && big.textContent.trim()) return big.textContent.trim();
    var kpi = sec.querySelector(".bento-card > b, .ap-kpis b, .ap-deal b");
    if (kpi && kpi.textContent.trim()) return kpi.textContent.trim();
    var em = sec.querySelector(".ap-row em");
    if (em && em.textContent.trim()) return em.textContent.trim();
    var title = sec.parentNode && sec.parentNode.querySelector(".ap-title span");
    var clone = sec.cloneNode(true);
    Array.prototype.forEach.call(clone.querySelectorAll(".mock-sec-head, .mix-tools, button, .plot-chip, svg, .ap-chips"), function (node) {
      node.remove();
    });
    var text = (clone.textContent || "").replace(/\s+/g, " ");
    var match = text.match(/(\d[\d,.]*(?:%|k|d|\/\d+)?)/);
    if (match) return match[1];
    if (title && title.textContent.trim()) return title.textContent.trim();
    return "·";
  }

  function sparkSvg(sec) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 64 16");
    svg.setAttribute("class", "dense-spark");
    svg.setAttribute("aria-hidden", "true");
    var nums = [];
    var re = /(\d+(?:\.\d+)?)/g;
    var text = (sec && sec.textContent) || "";
    var m;
    while ((m = re.exec(text)) && nums.length < 8) nums.push(parseFloat(m[1]));
    if (nums.length < 2) {
      var seed = ((sec && sec.dataset.mock) || "x").length;
      nums = [4 + seed % 3, 7, 5, 8, 6, 9, 7];
    }
    var max = Math.max.apply(null, nums);
    var min = Math.min.apply(null, nums);
    var span = max - min || 1;
    var pts = nums.map(function (n, i) {
      var x = 1 + (i * 62) / Math.max(1, nums.length - 1);
      var y = 14 - ((n - min) / span) * 12;
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
    var line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("points", pts);
    svg.appendChild(line);
    return svg;
  }

  function isWide(sec) {
    var id = (sec && sec.dataset.mock) || "";
    return /plot|chart|bento|stacked|grid|map|drawer|board/.test(id);
  }

  function isRowish(sec) {
    var id = (sec && sec.dataset.mock) || "";
    return /rows|todo|favorites|queue|categories/.test(id);
  }

  function defaultSpan(sec, index, total) {
    if (isWide(sec)) return "full";
    if (isRowish(sec)) return "row";
    if (total >= 5 && index % 3 !== 0) return "third";
    return "half";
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
      var label = shortName(sec);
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

  function applySplitDeck(panel, secs) {
    if (!secs.length) return;
    if (!ui.pin || !secs.some(function (s) { return s.dataset.mock === ui.pin; })) {
      ui.pin = secs[0].dataset.mock;
    }
    var deck = el("div", "lay-extra split-deck");
    deck.dataset.deckH = ui.deckH;
    var bar = el("div", "split-deck-bar");
    bar.appendChild(el("strong", null, "Pinned"));
    ["compact", "tall", "hide"].forEach(function (h) {
      var b = el("button", ui.deckH === h ? "is-on" : "", h === "compact" ? "Fit" : h === "tall" ? "Tall" : "Hide");
      b.type = "button";
      b.addEventListener("click", function () {
        ui.deckH = h;
        apply("splitdeck");
      });
      bar.appendChild(b);
    });
    deck.appendChild(bar);
    var pin = secs.filter(function (s) { return s.dataset.mock === ui.pin; })[0];
    if (pin) {
      pin.classList.add("is-split-pin");
      deck.appendChild(pin);
    }
    var list = el("div", "lay-extra split-list");
    secs.forEach(function (sec) {
      if (sec.dataset.mock === ui.pin) return;
      sec.classList.add("is-split-row");
      var row = el("button", "split-sum");
      row.type = "button";
      row.appendChild(el("span", "split-sum-name", shortName(sec)));
      row.appendChild(sparkSvg(sec));
      row.appendChild(el("b", "split-sum-n", sectionMetric(sec)));
      row.addEventListener("click", function () {
        ui.pin = sec.dataset.mock;
        apply("splitdeck");
      });
      list.appendChild(row);
      list.appendChild(sec);
    });
    var title = panel.querySelector(".ap-title");
    if (title && title.nextSibling) {
      panel.insertBefore(deck, title.nextSibling);
      panel.insertBefore(list, deck.nextSibling);
    } else {
      panel.appendChild(deck);
      panel.appendChild(list);
    }
  }

  function applyTicker(panel, secs) {
    var band = el("div", "lay-extra ticker-band");
    secs.slice(0, 4).forEach(function (sec) {
      var cell = el("div", "ticker-cell");
      cell.appendChild(el("span", null, shortName(sec)));
      cell.appendChild(el("b", null, sectionMetric(sec)));
      cell.appendChild(sparkSvg(sec));
      band.appendChild(cell);
    });
    var tools = el("div", "lay-extra ticker-tools");
    var all = el("button", ui.tickerAll ? "is-on" : "", ui.tickerAll ? "All −" : "All +");
    all.type = "button";
    all.setAttribute("aria-label", ui.tickerAll ? "Collapse every row" : "Expand every row");
    all.addEventListener("click", function () {
      ui.tickerAll = !ui.tickerAll;
      apply("ticker");
    });
    tools.appendChild(all);
    tools.appendChild(el("span", null, "tap a row"));
    var title = panel.querySelector(".ap-title");
    if (title && title.nextSibling) {
      panel.insertBefore(band, title.nextSibling);
      panel.insertBefore(tools, band.nextSibling);
    } else {
      panel.appendChild(band);
      panel.appendChild(tools);
    }
    secs.forEach(function (sec) {
      var open = ui.tickerAll || !!ui.tickerOpen[sec.dataset.mock];
      sec.classList.toggle("is-ticker-open", open);
      var head = sec.querySelector(".mock-sec-head");
      if (head && !head.querySelector(".ticker-metric")) {
        var metric = el("b", "lay-extra ticker-metric", sectionMetric(sec));
        head.insertBefore(metric, head.querySelector(".mock-heart"));
      }
    });
  }

  function loadMix() {
    try {
      var raw = localStorage.getItem(MIX_KEY);
      var data = raw ? JSON.parse(raw) : {};
      return data && typeof data === "object" && !Array.isArray(data) ? data : {};
    } catch (e) {
      return {};
    }
  }

  function saveMix(data) {
    try { localStorage.setItem(MIX_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function mixState(panelId, secs) {
    var all = loadMix();
    var cur = all[panelId] && typeof all[panelId] === "object" ? all[panelId] : {};
    var order = Array.isArray(cur.order) ? cur.order.filter(function (id) {
      return secs.some(function (s) { return s.dataset.mock === id; });
    }) : [];
    secs.forEach(function (sec) {
      if (order.indexOf(sec.dataset.mock) < 0) order.push(sec.dataset.mock);
    });
    var width = cur.width && typeof cur.width === "object" && !Array.isArray(cur.width) ? cur.width : {};
    var hidden = cur.hidden && typeof cur.hidden === "object" && !Array.isArray(cur.hidden) ? cur.hidden : {};
    return { all: all, order: order, width: width, hidden: hidden };
  }

  function writeMix(panelId, next) {
    var all = loadMix();
    all[panelId] = next;
    saveMix(all);
  }

  function cycleWidth(cur) {
    if (cur === "row") return "half";
    if (cur === "half") return "full";
    return "row";
  }

  function applyMixBento(panel, secs) {
    var panelId = panel.dataset.apPanel || "habits";
    var st = mixState(panelId, secs);
    var bar = el("div", "lay-extra mix-bar");
    var edit = el("button", ui.mixEdit ? "is-on" : "", ui.mixEdit ? "Done" : "Customize");
    edit.type = "button";
    edit.addEventListener("click", function () {
      ui.mixEdit = !ui.mixEdit;
      apply("mixbento");
    });
    var reset = el("button", "", "Reset");
    reset.type = "button";
    reset.addEventListener("click", function () {
      var all = loadMix();
      delete all[panelId];
      saveMix(all);
      apply("mixbento");
    });
    bar.appendChild(edit);
    bar.appendChild(reset);
    bar.appendChild(el("span", null, "Row · Half · Full"));
    var title = panel.querySelector(".ap-title");
    if (title && title.nextSibling) panel.insertBefore(bar, title.nextSibling);
    else panel.appendChild(bar);

    var byId = {};
    secs.forEach(function (sec) { byId[sec.dataset.mock] = sec; });
    st.order.forEach(function (id, index) {
      var sec = byId[id];
      if (!sec) return;
      var span = st.width[id] || defaultSpan(sec, index, st.order.length);
      if (span !== "row" && span !== "half" && span !== "full" && span !== "third") span = defaultSpan(sec, index, st.order.length);
      sec.dataset.mixW = span;
      sec.dataset.span = span;
      sec.classList.toggle("is-mix-hide", !!st.hidden[id]);
      sec.classList.toggle("is-mix-row", span === "row");
      panel.appendChild(sec);
      if (ui.mixEdit) {
        var tools = el("div", "lay-extra mix-tools");
        tools.dataset.forMock = id;
        var wbtn = el("button", "", span === "row" ? "Row" : span === "full" ? "Full" : "Half");
        wbtn.type = "button";
        wbtn.addEventListener("click", function () {
          st.width[id] = cycleWidth(span === "third" ? "half" : span);
          writeMix(panelId, { order: st.order, width: st.width, hidden: st.hidden });
          apply("mixbento");
        });
        var hide = el("button", st.hidden[id] ? "is-on" : "", st.hidden[id] ? "Show" : "Hide");
        hide.type = "button";
        hide.addEventListener("click", function () {
          st.hidden[id] = !st.hidden[id];
          writeMix(panelId, { order: st.order, width: st.width, hidden: st.hidden });
          apply("mixbento");
        });
        var up = el("button", "", "↑");
        up.type = "button";
        up.setAttribute("aria-label", "Move up");
        up.addEventListener("click", function () {
          if (index === 0) return;
          var swap = st.order[index - 1];
          st.order[index - 1] = id;
          st.order[index] = swap;
          writeMix(panelId, { order: st.order, width: st.width, hidden: st.hidden });
          apply("mixbento");
        });
        var down = el("button", "", "↓");
        down.type = "button";
        down.setAttribute("aria-label", "Move down");
        down.addEventListener("click", function () {
          if (index >= st.order.length - 1) return;
          var swap = st.order[index + 1];
          st.order[index + 1] = id;
          st.order[index] = swap;
          writeMix(panelId, { order: st.order, width: st.width, hidden: st.hidden });
          apply("mixbento");
        });
        tools.appendChild(wbtn);
        tools.appendChild(hide);
        tools.appendChild(up);
        tools.appendChild(down);
        sec.insertBefore(tools, sec.firstChild);
      }
    });
  }

  function applyMiniRail(panel, secs) {
    if (!secs.length) return;
    if (!ui.rail || !secs.some(function (s) { return s.dataset.mock === ui.rail; })) {
      ui.rail = secs[0].dataset.mock;
    }
    var rail = el("nav", "lay-extra mini-rail");
    rail.setAttribute("aria-label", "Section rail");
    secs.forEach(function (sec) {
      var tile = el("button", ui.rail === sec.dataset.mock ? "is-on" : "");
      tile.type = "button";
      tile.appendChild(el("span", null, shortName(sec)));
      tile.appendChild(el("b", null, sectionMetric(sec)));
      tile.addEventListener("click", function () {
        ui.rail = sec.dataset.mock;
        apply("minirail");
      });
      rail.appendChild(tile);
      sec.classList.toggle("is-rail-on", sec.dataset.mock === ui.rail);
      sec.classList.toggle("is-rail-hide", sec.dataset.mock !== ui.rail);
    });
    var title = panel.querySelector(".ap-title");
    if (title && title.nextSibling) panel.insertBefore(rail, title.nextSibling);
    else panel.appendChild(rail);
  }

  function foldKey(sec) {
    if (isWide(sec)) return "graphs";
    if (isRowish(sec)) return "lists";
    return "cards";
  }

  function applyGroupFold(panel, secs) {
    var groups = { graphs: [], lists: [], cards: [] };
    secs.forEach(function (sec) { groups[foldKey(sec)].push(sec); });
    var tools = el("div", "lay-extra fold-tools");
    var all = el("button", ui.foldAll ? "is-on" : "", ui.foldAll ? "Collapse all" : "Expand all");
    all.type = "button";
    all.addEventListener("click", function () {
      ui.foldAll = !ui.foldAll;
      ui.foldOpen = {};
      apply("groupfold");
    });
    tools.appendChild(all);
    var title = panel.querySelector(".ap-title");
    if (title && title.nextSibling) panel.insertBefore(tools, title.nextSibling);
    else panel.appendChild(tools);

    [["graphs", "Graphs"], ["lists", "Lists"], ["cards", "Cards"]].forEach(function (pair) {
      var key = pair[0];
      var list = groups[key];
      if (!list.length) return;
      var open = ui.foldOpen[key] != null ? !!ui.foldOpen[key] : ui.foldAll;
      var head = el("button", "lay-extra fold-head" + (open ? " is-on" : ""));
      head.type = "button";
      head.appendChild(el("span", null, (open ? "▾ " : "▸ ") + pair[1]));
      head.appendChild(el("em", null, String(list.length)));
      var badge = list.map(sectionMetric).slice(0, 2).join(" · ");
      head.appendChild(el("b", null, badge));
      head.addEventListener("click", function () {
        ui.foldOpen[key] = !open;
        ui.foldAll = false;
        apply("groupfold");
      });
      panel.appendChild(head);
      var pack = el("div", "lay-extra fold-pack");
      pack.dataset.fold = key;
      pack.hidden = !open;
      list.forEach(function (sec, i) {
        sec.dataset.fold = isWide(sec) ? "full" : (isRowish(sec) ? "row" : (i % 2 ? "half" : "half"));
        sec.classList.toggle("is-fold-hide", !open);
        pack.appendChild(sec);
      });
      panel.appendChild(pack);
    });
  }

  function applyBentoSpans(secs) {
    secs.forEach(function (sec, i) {
      sec.dataset.bento = defaultSpan(sec, i, secs.length);
    });
  }

  function applyBoard(panel, secs) {
    var strip = el("div", "lay-extra dash-kpis");
    secs.slice(0, 4).forEach(function (sec) {
      var cell = el("div", "dash-kpi");
      cell.appendChild(el("span", null, shortName(sec)));
      cell.appendChild(el("b", null, sectionMetric(sec)));
      strip.appendChild(cell);
    });
    var title = panel.querySelector(".ap-title");
    if (title && title.nextSibling) panel.insertBefore(strip, title.nextSibling);
    else panel.appendChild(strip);
    var featured = secs.filter(isWide)[0] || secs[0];
    if (featured) featured.classList.add("is-board-feature");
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
    if (id === "bento") applyBentoSpans(secs);
    if (id === "dashboard") applyBoard(panel, secs);
    if (id === "splitdeck") applySplitDeck(panel, secs);
    if (id === "ticker") applyTicker(panel, secs);
    if (id === "mixbento") applyMixBento(panel, secs);
    if (id === "minirail") applyMiniRail(panel, secs);
    if (id === "groupfold") applyGroupFold(panel, secs);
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

  function resetUi() {
    ui.tab = "";
    ui.open = "";
    ui.cosmos = "";
    ui.pin = "";
    ui.rail = "";
    ui.tickerOpen = {};
    ui.tickerAll = false;
  }

  function mount(opts) {
    api = opts;
    fillPicker(document.getElementById("denseLayoutPicker"), DENSE);
    fillPicker(document.getElementById("previewLayoutPicker"), REF);
    fillPicker(document.getElementById("labLayoutPicker"), LAB);
    document.querySelectorAll("[data-ap-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        resetUi();
        apply(api.getLayout());
      });
    });
    var host = skin();
    if (host && !host.dataset.cosmosBound) {
      host.dataset.cosmosBound = "1";
      host.addEventListener("click", function (event) {
        if (!api) return;
        if (api.getLayout() === "ticker") {
          if (event.target.closest("button, a, input, textarea")) return;
          var tickerHead = event.target.closest(".mock-sec-head");
          var tickerSec = tickerHead && tickerHead.closest(".mock-sec");
          if (!tickerSec) return;
          if (ui.tickerAll) {
            ui.tickerAll = false;
            var panelNow = visiblePanel();
            sections(panelNow).forEach(function (sec) { ui.tickerOpen[sec.dataset.mock] = true; });
            ui.tickerOpen[tickerSec.dataset.mock] = false;
          } else {
            ui.tickerOpen[tickerSec.dataset.mock] = !ui.tickerOpen[tickerSec.dataset.mock];
          }
          apply("ticker");
          return;
        }
        if (api.getLayout() !== "cosmos") return;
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
    dense: DENSE,
    ref: REF,
    lab: LAB
  };
})(window);
