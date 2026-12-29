/* Gridfinity stop & shop, custom bin builder, and a phone-only request list.
   Does not talk to printers, jog, or an online print queue. */
(function () {
  "use strict";

  var L = window.GridfinityLogic;
  var LOCAL_QUEUE_KEY = "gfshop.localQueue";
  var SITE = { printables: "Printables", makerworld: "MakerWorld", thangs: "Thangs" };
  var CATS = [["all", "All"], ["tool-holders", "Tool holders"], ["bin", "Bin"], ["scoop", "Scoop"], ["tool-holder", "Tool holder"], ["label", "Label"], ["lid", "Lid"]];
  var INFILL_LABEL = { lightning: "Lightning", grid: "Grid", gyroid: "Gyroid", cubic: "Cubic", triangles: "Triangles", honeycomb: "Honeycomb", rectilinear: "Rectilinear", crosshatch: "Crosshatch", adaptivecubic: "Adaptive cubic" };

  var form = L.defaultForm();
  var settings = { printer: "P1P", pattern: "lightning", pct: 8, sort: "downloads", site: "all", category: "all", queueFilter: "all", drawerDims: [] };
  var drawerUndo = null;
  var entries = [];
  var byId = {};
  var catalogNote = "";
  var choices = {};
  var presets = [];
  var myIds = [];
  var requests = [];
  var queueError = "";
  var batch = [];
  var buildQty = 1;
  var currentStep = "";
  var busy = false;
  var drag = null;
  var orbit = null;
  var pollTimer = null;
  var searchTimer = null;
  var threePromise = null;
  var renderer = null;
  var scene = null;
  var camera = null;
  var binGroup = null;
  var matMain = null;
  var matPart = null;
  var matMag = null;
  var view = { yaw: 0.82, pitch: 0.55 };
  var builtShell = false;
  var plateBins = [];
  var plateAdd = { grid_x: 2, grid_y: 3, height_mm: 42, divX: 0, divY: 0, name: "" };
  var BIN_QUEUE_KEY = "gfshop.binQueue";
  var binQueue = [];
  var fillArmed = false;
  var queueUndo = null;
  var previewView = { yaw: -0.6, pitch: 0.62, name: "iso", zoom: 1 };
  var plateZoom = { scale: 1, cx: null, cy: null };
  var platePan = null;
  var showDivDims = false;
  var previewOrbit = null;
  var plateCollapsed = { size: false, height: false, divider: false };
  function setPlateCollapsed(group, collapsed) {
    plateCollapsed[group] = !!collapsed;
    var el = document.querySelector('[data-plate-group="' + group + '"]');
    if (!el) return;
    el.classList.toggle('is-collapsed', !!collapsed);
    var head = el.querySelector('[data-act="plate-toggle"]');
    if (head) { head.setAttribute('aria-expanded', collapsed ? 'false' : 'true'); var chev = head.querySelector('.gf-chev'); if (chev) chev.textContent = collapsed ? '▸' : '▾'; }
  }
  var platePointer = null;
  var editId = null;
  var plateUndo = null;
  var clearArmed = false;
  var cutUnit = "mm";
  var cutMulti = false;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function decodeText(s) {
    return String(s || "")
      .replace(/<[^>]*>/g, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&nbsp;/gi, " ")
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&quot;/gi, '"')
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/\s+/g, " ")
      .trim();
  }
  function readJson(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key) || "");
      return v == null ? fallback : v;
    } catch (e) { return fallback; }
  }
  function saveJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* quota */ }
  }
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }
  function infill() { return { pattern: settings.pattern, pct: settings.pct }; }
  function infillText() { return (INFILL_LABEL[settings.pattern] || "Lightning") + " " + settings.pct + "%"; }
  function siteName(site) { return SITE[site] || site || "Source"; }

  function localQueueRows() {
    var rows = readJson(LOCAL_QUEUE_KEY, []);
    return Array.isArray(rows) ? rows.filter(function (r) { return r && typeof r === "object" && r.id; }) : [];
  }
  function bq(body) {
    var rows = localQueueRows();
    var action = body && body.action;
    if (action === "list") {
      var limit = Math.max(1, Math.min(200, Number(body.limit) || 50));
      return Promise.resolve({ requests: rows.slice(0, limit) });
    }
    if (action === "add") {
      var items = Array.isArray(body.items) ? body.items : [];
      var added = items.map(function (item, i) {
        return Object.assign({}, item, {
          id: "local-" + Date.now().toString(36) + "-" + i,
          created_at: new Date().toISOString(),
          status: "queued"
        });
      });
      saveJson(LOCAL_QUEUE_KEY, added.concat(rows).slice(0, 200));
      return Promise.resolve({ requests: added });
    }
    if (action === "cancel") {
      saveJson(LOCAL_QUEUE_KEY, rows.filter(function (r) { return r.id !== body.id; }));
      return Promise.resolve({});
    }
    return Promise.reject(new Error("Unknown queue action"));
  }

  function flash(text) {
    var el = document.getElementById("gf-flash");
    if (!el) return;
    el.textContent = text || "";
    el.hidden = !text;
    clearTimeout(flash.t);
    if (text) flash.t = setTimeout(function () { el.hidden = true; }, 6500);
  }

  function loadSettings() {
    var raw = readJson("gfshop.settings", {});
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) raw = {};
    settings.printer = raw.printer === "U1" ? "U1" : "P1P";
    settings.pattern = L.INFILL.indexOf(raw.pattern) >= 0 ? raw.pattern : "lightning";
    var pct = Math.round(Number(raw.pct));
    settings.pct = pct >= 0 && pct <= 100 ? pct : 8;
    settings.sort = raw.sort === "likes" ? "likes" : "downloads";
    settings.site = raw.site || "all";
    settings.category = raw.category || "all";
    settings.queueFilter = raw.queueFilter === "my" ? "my" : "all";
    settings.drawerDims = (Array.isArray(raw.drawerDims) ? raw.drawerDims : []).filter(function (d) {
      return d && typeof d === "object" && String(d.name || "").trim() && Number(d.height_mm) >= 15 && Number(d.height_mm) <= 140;
    }).map(function (d, i) {
      return { id: String(d.id || ("drawer-" + i)), name: String(d.name).trim().slice(0, 40), height_mm: Math.round(Number(d.height_mm) * 10) / 10 };
    }).slice(0, 30);
    form.unit = raw.unit === "in" ? "in" : "mm";
  }
  function saveSettings() {
    saveJson("gfshop.settings", {
      printer: settings.printer, pattern: settings.pattern, pct: settings.pct,
      sort: settings.sort, site: settings.site, category: settings.category,
      queueFilter: settings.queueFilter, unit: form.unit, drawerDims: settings.drawerDims
    });
  }

  function assetUrl(rel) {
    var script = document.querySelector('script[src*="gf-shop.js"]');
    if (script && script.src) return new URL(rel, script.src).href;
    return rel;
  }
  function previewSrc(entry) {
    var file = entry.preview_file || ("previews/" + entry.id + ".jpg");
    return assetUrl("gridfinity/" + String(file).replace(/^\//, ""));
  }

  function statsLine(entry) {
    var stats = entry.stats || {};
    var order = ["downloads", "likes", "makes", "prints", "collections"];
    return order.filter(function (k) { return stats[k] != null; }).map(function (k) {
      return L.fmtStat(stats[k]) + " " + k;
    }).join(" · ");
  }

  function filteredEntries() {
    var q = "";
    var input = document.getElementById("gf-search");
    if (input) q = input.value.trim().toLowerCase();
    var list = entries.filter(function (e) {
      if (settings.site !== "all" && e.site !== settings.site) return false;
      if (settings.category !== "all" && e.category !== settings.category) return false;
      if (!q) return true;
      var hay = (e.title + " " + (e.author || "") + " " + (e.summary || "") + " " + e.id + " " + (e.category || "") + " " + (e.tool || "")).toLowerCase();
      return hay.indexOf(q) >= 0;
    });
    var key = settings.sort === "likes" ? "likes" : "downloads";
    list.sort(function (a, b) {
      var d = (Number(b.stats && b.stats[key]) || 0) - (Number(a.stats && a.stats[key]) || 0);
      if (d) return d;
      return String(a.title).localeCompare(String(b.title));
    });
    return list;
  }

  function choice(entry) {
    if (!choices[entry.id]) choices[entry.id] = L.defaultChoice(entry);
    return choices[entry.id];
  }

  function chipRow(id, buttons) {
    return '<div class="gf-chips" id="' + id + '">' + buttons + "</div>";
  }

  function renderShopShell() {
    var sites = '<button type="button" data-act="site" data-site="all">All sites</button>' +
      ["printables", "makerworld", "thangs"].map(function (s) {
        return '<button type="button" data-act="site" data-site="' + s + '">' + SITE[s] + "</button>";
      }).join("");
    var cats = CATS.map(function (c) {
      return '<button type="button" data-act="cat" data-cat="' + c[0] + '">' + c[1] + "</button>";
    }).join("");
    document.getElementById("gf-shop").innerHTML =
      '<div class="gf-tools">' +
      chipRow("gf-sites", sites) +
      chipRow("gf-cats", cats) +
      chipRow("gf-sorts", '<button type="button" data-act="sort" data-sort="downloads">Popular</button><button type="button" data-act="sort" data-sort="likes">Liked</button>') +
      '<input id="gf-search" type="search" enterkeyhint="search" placeholder="Search title or author" aria-label="Search bins">' +
      '<p class="gf-sub" id="gf-shop-count"></p></div>' +
      '<div id="gf-list"></div>' +
      '<p class="gf-foot"><button type="button" id="gf-shop-q" data-act="goto" data-step="queue">Queue</button> <span id="gf-shop-asof"></span></p>';
    syncShopChips();
  }

  function syncShopChips() {
    document.querySelectorAll("#gf-sites button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-site") === settings.site ? "true" : "false");
    });
    document.querySelectorAll("#gf-cats button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-cat") === settings.category ? "true" : "false");
    });
    document.querySelectorAll("#gf-sorts button").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-sort") === settings.sort ? "true" : "false");
    });
  }

  function paintList() {
    var list = document.getElementById("gf-list");
    if (!list) return;
    try {
      var rows = filteredEntries();
      setText("gf-shop-count", rows.length + (rows.length === 1 ? " bin" : " bins"));
      var asof = document.getElementById("gf-shop-asof");
      if (asof) asof.textContent = catalogNote ? "Stats " + String(catalogNote).slice(0, 10) + ". Preview and link only." : "";
      if (!entries.length) {
        list.innerHTML = '<p class="gf-empty">Loading the shop…</p>';
        return;
      }
      if (!rows.length) {
        list.innerHTML = '<p class="gf-empty">No bins match.</p>';
        return;
      }
      list.innerHTML = rows.map(cardHtml).join("");
      paintStatus();
    } catch (err) {
      list.innerHTML = '<p class="gf-error">' + esc(err.message || "Could not draw the shop") + "</p>";
    }
  }

  function cardHtml(entry) {
    var c = choice(entry);
    var queueable = L.canQueue(entry);
    var lic = entry.license || {};
    var personal = lic.commercial_use_ok === false;
    var variants = Array.isArray(entry.variants) ? entry.variants : [];
    var variantBtn = "";
    if (variants.length > 1) {
      variantBtn = '<button type="button" class="gf-var" data-act="open-variant" data-id="' + esc(entry.id) + '">' + esc(c.label || "Choose a file") + "</button>";
    } else if (c.label) {
      variantBtn = '<p class="gf-sub">File: ' + esc(c.label) + "</p>";
    }
    var summary = decodeText(entry.summary || "");
    var pick = queueable
      ? '<div class="gf-rowacts"><button type="button" class="gf-pick" data-act="pick" data-id="' + esc(entry.id) + '" aria-pressed="' + (c.on ? "true" : "false") + '">' + (c.on ? "Selected" : "Select") + '</button>' +
        '<span class="gf-qty"' + (c.on ? "" : " hidden") + '><button type="button" data-act="qty" data-dir="-1" data-id="' + esc(entry.id) + '" aria-label="Fewer">−</button><b>' + c.qty + '</b><button type="button" data-act="qty" data-dir="1" data-id="' + esc(entry.id) + '" aria-label="More">+</button></span>' +
        '<a class="gf-link" href="' + esc(entry.url) + '" target="_blank" rel="noopener noreferrer">' + esc(siteName(entry.site)) + "</a></div>"
      : '<div class="gf-rowacts"><a class="gf-open" href="' + esc(entry.url) + '" target="_blank" rel="noopener noreferrer">Open on ' + esc(siteName(entry.site)) + "</a></div>" +
        '<p class="gf-sub">Link only. The box cannot download this.</p>';
    return '<article class="gf-card' + (c.on ? " is-on" : "") + (queueable ? "" : " is-link") + '" data-id="' + esc(entry.id) + '">' +
      '<button type="button" class="gf-thumb" data-act="open-photo" data-src="' + esc(previewSrc(entry)) + '" data-alt="' + esc(entry.title) + '"><img alt="" src="' + esc(previewSrc(entry)) + '" loading="lazy"></button>' +
      '<div class="gf-copy"><h3>' + esc(entry.title) + "</h3>" +
      '<p class="gf-meta">' + esc(entry.author || "Unknown") + " · " + esc(siteName(entry.site)) + (entry.grid_size ? " · " + esc(entry.grid_size) : "") + (entry.tool ? " · For: " + esc(entry.tool) : "") + "</p>" +
      '<p class="gf-meta">' + esc(statsLine(entry)) + "</p>" +
      '<p class="gf-meta"><button type="button" class="gf-badge" data-act="open-license" data-id="' + esc(entry.id) + '">' + esc(lic.label || "License") + "</button>" +
      (personal ? '<span class="gf-badge gf-personal">Personal use only</span>' : "") + "</p>" +
      variantBtn +
      (summary ? '<p class="gf-summary">' + esc(summary) + "</p>" : "") +
      pick + "</div></article>";
  }

  function selectedItems() {
    var items = [];
    entries.forEach(function (e) {
      var c = choices[e.id];
      if (!c || !c.on || !L.canQueue(e)) return;
      items.push(L.buildCatalogItem(e, c, settings.printer, infill()));
    });
    return items;
  }

  function renderBuild() {
    /* Layout v23: preview auto-fits the bin (no fixed 6x6 dead space); height in mm only, +/-5mm + quick buttons, saved Drawer dimensions dropdown. v22: Name across the top; 1 preview TL with L/W +/- right below the image, 2 dividers TR, 3 size presets BL, 4 height BR, 5 plate preview bottom. */
    document.getElementById("gf-build").innerHTML =
      '<section class="gf-block" id="gf-plate-block">' +
      '<div class="gf-block-head"><h2>Build plate</h2><button type="button" data-act="plate-3mf">3MF</button></div>' +
      '<p class="gf-sub" id="gf-plate-hint"></p>' +
      '<label class="gf-bin-name">Name<input id="gf-bin-name" type="text" autocomplete="off" placeholder="Pliers" aria-label="Bin name"></label>' +
      '<div class="gf-builder-grid">' +
      '<div class="gf-cell gf-cell-preview" data-zone="1-preview"><div class="gf-cell-label"><span>1 · Preview</span></div>' +
      '<div class="gf-binwin"><div class="gf-binwin-view" id="gf-bin-outline" role="img" aria-label="Bin preview. Drag to orbit." title="Drag to orbit"></div>' +
      '<div class="gf-preview-lw" aria-label="Bin length and width">' +
      '<div class="gf-lw-row"><span>Length</span><button type="button" data-act="plate-grid" data-axis="x" data-dir="-1" aria-label="Shorter bin">−</button><b id="gf-plate-l">2</b><button type="button" data-act="plate-grid" data-axis="x" data-dir="1" aria-label="Longer bin">+</button></div>' +
      '<div class="gf-lw-row"><span>Width</span><button type="button" data-act="plate-grid" data-axis="y" data-dir="-1" aria-label="Narrower bin">−</button><b id="gf-plate-w">3</b><button type="button" data-act="plate-grid" data-axis="y" data-dir="1" aria-label="Wider bin">+</button></div>' + '</div>' +
      '<div class="gf-view-row" role="group" aria-label="Preview view">' + [["iso","Iso"],["top","Top"],["front","Front"],["side","Side"]].map(function(v){return '<button type="button" data-act="preview-view" data-view="'+v[0]+'" aria-pressed="'+(v[0]==="iso")+'">'+v[1]+'</button>';}).join("") + '<button type="button" data-act="preview-zoom" data-dir="-1" aria-label="Zoom bin preview out">−</button><b id="gf-preview-zoom">100%</b><button type="button" data-act="preview-zoom" data-dir="1" aria-label="Zoom bin preview in">+</button></div>' +
      '<div class="gf-binwin-copy"><b id="gf-binwin-title">2×3 · 42mm</b><span id="gf-binwin-sub"></span><span id="gf-binwin-pockets"></span></div></div></div>' +
      '<div class="gf-cell" data-plate-group="divider" data-zone="2-dividers"><div class="gf-cell-label"><span>2 · Dividers</span><button type="button" class="gf-dims-btn" id="gf-div-dims" data-act="plate-div-dims" aria-pressed="false" title="Show bin dimensions on the preview when dividers are on">Dims</button><b id="gf-plate-div-label">none</b></div>' +
      '<div class="gf-plate-body"><div class="gf-chips gf-div-presets" aria-label="Divider option">' + [["none","No divider"],["across","1 across"],["along","1 along"],["cross","Cross"]].map(function(z){return '<button type="button" data-act="plate-div" data-mode="'+z[0]+'">'+z[1]+'</button>';}).join("") + '</div>' +
      '<div class="gf-lw-row"><span>Across</span><button type="button" data-act="plate-divstep" data-axis="x" data-dir="-1" aria-label="Fewer dividers across">−</button><b id="gf-plate-dx">0</b><button type="button" data-act="plate-divstep" data-axis="x" data-dir="1" aria-label="More dividers across">+</button></div>' +
      '<div class="gf-lw-row"><span>Along</span><button type="button" data-act="plate-divstep" data-axis="y" data-dir="-1" aria-label="Fewer dividers along">−</button><b id="gf-plate-dy">0</b><button type="button" data-act="plate-divstep" data-axis="y" data-dir="1" aria-label="More dividers along">+</button></div>' +
      '<p class="gf-pocket-size" id="gf-pocket-size"></p></div></div>' +
      '<div class="gf-cell" data-plate-group="size" data-zone="3-lxw"><div class="gf-cell-label"><span>3 · L × W</span><b id="gf-plate-size-label">2×3</b></div>' +
      '<div class="gf-plate-body"><div class="gf-chips gf-size-chips" aria-label="Bin size">' + [[1,1],[3,3],[5,5]].map(function(z){return '<button type="button" data-act="plate-size" data-x="'+z[0]+'" data-y="'+z[1]+'">'+z[0]+'×'+z[1]+'</button>';}).join("") + '</div>' +
      '<div class="gf-scale-row"><button type="button" data-act="plate-scale" data-dir="-1" aria-label="Make bin smaller">− Smaller</button><button type="button" data-act="plate-scale" data-dir="1" aria-label="Make bin larger">+ Larger</button></div>' +
      '</div></div>' +
       '<div class="gf-cell" data-plate-group="height" data-zone="4-height"><div class="gf-cell-label"><span>4 · Height</span><b id="gf-plate-hu">42mm</b></div>' +
      '<div class="gf-plate-body"><div class="gf-h-presets" aria-label="Quick heights in millimetres">' + [20,30,40,50,60,75].map(function(mm){return '<button type="button" data-act="plate-hchip" data-mm="'+mm+'">'+mm+'<small>mm</small></button>';}).join("") + '</div>' +
      '<div class="gf-h-step"><button type="button" data-act="plate-h" data-dir="-5" aria-label="Height minus 5 millimetres">−5</button><input id="gf-plate-h" type="number" inputmode="decimal" min="15" max="140" step="5" value="42" aria-label="Bin height mm"><span class="gf-mm">mm</span><button type="button" data-act="plate-h" data-dir="5" aria-label="Height plus 5 millimetres">+5</button></div>' +
      '<details class="gf-drawer-dims" id="gf-drawer-dims"><summary id="gf-drawer-dims-sum">Drawer dimensions</summary>' +
      '<div id="gf-drawer-dims-list"></div>' +
      '<div class="gf-drawer-add"><input id="gf-drawer-name" type="text" autocomplete="off" placeholder="Drawer name" aria-label="Drawer name">' +
      '<input id="gf-drawer-h" type="number" inputmode="decimal" min="15" max="140" step="1" placeholder="mm" aria-label="Drawer height mm">' +
      '<button type="button" data-act="drawer-save">Save</button></div>' +
      '<button type="button" id="gf-drawer-undo" data-act="drawer-undo" hidden>Undo delete</button>' +
      '<p class="gf-sub">Saved on this phone. Tap a drawer to set the bin height to it.</p></details></div></div>' +
      '</div>' +
      '<div class="gf-rowacts gf-name-acts"><button type="button" class="gf-add gf-plate-add" id="gf-plate-add-btn" data-act="plate-add">+ Add 2×3 · 42mm to plate</button>' +
      '<button type="button" class="gf-add gf-queue-add" data-act="plate-queue">Queue this bin</button></div>' +
       '<div class="gf-plate-preview" data-zone="5-plate-preview"><div class="gf-cell-label"><span>5 · Plate preview</span><span class="gf-zoom-row"><button type="button" data-act="plate-zoom" data-dir="-1" aria-label="Zoom plate out">−</button><b id="gf-plate-zoom">100%</b><button type="button" data-act="plate-zoom" data-dir="1" aria-label="Zoom plate in">+</button><button type="button" data-act="plate-zoom-fit">Fit</button></span></div>' +
      '<div class="gf-plate-wrap"><svg id="gf-plate" role="img" aria-label="Printer build plate"></svg></div>' +
      '<div class="gf-desc" id="gf-plate-desc" aria-label="Plate description"></div>' +
      '<div class="gf-rowacts gf-plate-acts"><button type="button" data-act="plate-arrange">Auto-arrange</button><button type="button" data-act="plate-copy">Copy description</button>' +
      '<button type="button" class="gf-danger" id="gf-plate-delete" data-act="plate-delete" disabled>Delete selection</button>' +
      '<button type="button" class="gf-danger" id="gf-plate-clear" data-act="plate-clear" disabled>Clear plate</button>' +
      '<button type="button" id="gf-plate-undo" data-act="plate-undo" hidden>Undo</button>' +
      '<button type="button" data-act="plate-printed">Mark plate printed ✓</button></div>' +
      '<p class="gf-sub">Tap a bin to select it, drag to arrange, press and hold to edit. Screenshot the description to send your modeler.</p>' +
      '<p class="gf-sub" id="gf-plate-note"></p></div></section>' ;
    builtShell = true;
  }

  function compartmentBlock() {
    var presets = L.COMPARTMENT_PRESETS.map(function (p) {
      return '<button type="button" data-act="comp-preset" data-preset="' + p.id + '">' + p.label + "</button>";
    }).join("");
    var chips = [7, 14, 21, 28, 42].map(function (mm) {
      return '<button type="button" data-act="cut-chip" data-mm="' + mm + '">' + (mm / 7) + "U</button>";
    }).join("") + '<button type="button" data-act="cut-chip" data-full="1">Full</button>';
    return '<section class="gf-block" id="gf-compartments"><div class="gf-block-head"><h2>Pockets</h2>' +
      '<button type="button" id="gf-cut-multi" data-act="cut-multi" aria-pressed="false">Multi</button>' +
      '<button type="button" id="gf-select-all" data-act="cut-all" aria-pressed="false">Select all</button></div>' +
      '<p class="gf-sub">Tap a pocket in the top view to set its cutout height. Multi adds more pockets to the selection. Select all changes every pocket together.</p>' +
      '<div class="gf-chips" id="gf-comp-presets">' + presets + "</div>" +
      '<div class="gf-rowacts"><button type="button" id="gf-split-x" data-act="split" data-axis="x">Split across</button>' +
      '<button type="button" id="gf-split-y" data-act="split" data-axis="y">Split along</button>' +
      '<button type="button" id="gf-merge" data-act="merge">Remove divider</button></div>' +
      '<label class="gf-slider" id="gf-split-wrap">This pocket’s share<input id="gf-split-at" type="range" min="15" max="85" step="1" value="50" aria-label="Split percent"><b id="gf-split-pct">50%</b></label>' +
      '<div class="gf-height"><span>Cutout</span><button type="button" data-act="cut-step" data-dir="-1" aria-label="Shallower cutout">−</button>' +
      '<input id="gf-cut" inputmode="decimal" type="number" step="1" aria-label="Cutout height">' +
      '<button type="button" data-act="cut-step" data-dir="1" aria-label="Deeper cutout">+</button>' +
      '<button type="button" id="gf-cut-unit" data-act="cut-unit">mm</button></div>' +
      '<p class="gf-sub" id="gf-cut-eq"></p>' +
      '<div class="gf-chips" id="gf-cut-chips">' + chips + "</div>" +
      '<button type="button" class="gf-add" data-act="plate-add-built">Add this bin to the plate</button></section>';
  }

  function dividerBlock(axis, label) {
    return '<div class="gf-div"><div class="gf-div-head"><b>' + label + '</b><span class="gf-sub" id="gf-' + axis + '-hmm"></span></div>' +
      '<div id="gf-' + axis + '-even" class="gf-step"><button type="button" data-act="count" data-axis="' + axis + '" data-dir="-1" aria-label="Fewer ' + label + ' dividers">−</button><b id="gf-' + axis + '-count">0</b><button type="button" data-act="count" data-axis="' + axis + '" data-dir="1" aria-label="More ' + label + ' dividers">+</button>' +
      '<button type="button" data-act="mode" data-axis="' + axis + '" data-mode="pos">Custom positions</button></div>' +
      '<label class="gf-slider">Height %<input id="gf-' + axis + '-h" type="range" min="5" max="100" step="1" value="100" aria-label="' + label + ' height percent"></label>' +
      '<div id="gf-' + axis + '-custom" hidden><div id="gf-' + axis + '-pos"></div>' +
      '<div class="gf-rowacts"><button type="button" data-act="pos-add" data-axis="' + axis + '">Add position</button><button type="button" data-act="mode" data-axis="' + axis + '" data-mode="count">Even spacing</button></div></div></div>';
  }

  function currentParams() {
    return L.formToParams(form);
  }

  function showFormError(text) {
    var el = document.getElementById("gf-form-error");
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || "";
  }

  function heightDisplay() {
    if (form.unit === "in") return L.mmToIn(form.height_mm).toFixed(2);
    var n = L.round1(form.height_mm);
    return String(n);
  }

  function syncControls() {
    setText("gf-gx", form.grid_x);
    setText("gf-gy", form.grid_y);
    var h = document.getElementById("gf-height");
    if (h && document.activeElement !== h) {
      h.step = form.unit === "in" ? "0.01" : "0.1";
      h.value = heightDisplay();
    }
    setText("gf-unit", form.unit);
    setText("gf-height-eq", L.round1(form.height_mm) + " mm = " + L.mmToIn(form.height_mm).toFixed(2) + " in");
    setText("gf-grid-hint", (settings.printer === "U1" ? "U1" : "P1P") + " fits 1–" + L.gridMax(settings.printer) + " cells. Outer size is 42×n − 0.5 mm.");
    ["x", "y"].forEach(function (axis) {
      setText("gf-" + axis + "-count", form[axis].count);
      var range = document.getElementById("gf-" + axis + "-h");
      if (range && document.activeElement !== range) range.value = form[axis].height_pct;
      setText("gf-" + axis + "-hmm", L.dividerTopMm({ height_mm: form.height_mm, stacking_lip: form.stacking_lip }, form[axis].height_pct) + " mm");
      var even = document.getElementById("gf-" + axis + "-even");
      var custom = document.getElementById("gf-" + axis + "-custom");
      if (even) even.hidden = form[axis].mode === "pos";
      if (custom) custom.hidden = form[axis].mode !== "pos";
      paintPositions(axis);
    });
    var fillet = document.getElementById("gf-fillet");
    if (fillet && document.activeElement !== fillet) fillet.value = form.fillet_mm;
    setText("gf-fillet-mm", L.round1(form.fillet_mm) + " mm");
    var wall = document.getElementById("gf-wall");
    if (wall && document.activeElement !== wall) wall.value = form.wall_mm;
    var divt = document.getElementById("gf-divt");
    if (divt && document.activeElement !== divt) divt.value = form.divider_mm;
    var ff = document.getElementById("gf-ff");
    if (ff && document.activeElement !== ff) ff.value = form.floor_fillet_mm;
    setText("gf-ff-mm", L.round1(form.floor_fillet_mm) + " mm");
    document.querySelectorAll("#gf-build [data-key]").forEach(function (b) {
      var key = b.getAttribute("data-key");
      b.setAttribute("aria-pressed", form[key] ? "true" : "false");
    });
    document.querySelectorAll("#gf-hchips button").forEach(function (b) {
      b.setAttribute("aria-pressed", Math.abs(Number(b.getAttribute("data-mm")) - form.height_mm) < 0.06 ? "true" : "false");
    });
    var plusX = document.getElementById("gf-gx-plus");
    var plusY = document.getElementById("gf-gy-plus");
    var max = L.gridMax(settings.printer);
    if (plusX) plusX.disabled = form.grid_x >= max;
    if (plusY) plusY.disabled = form.grid_y >= max;
    syncCutControls();
    setText("gf-adv-sum", "Advanced · lip " + (form.stacking_lip ? "on" : "off") + " · magnets " + (form.magnets ? "on" : "off") + " · wall " + L.round1(form.wall_mm));
    var checked = L.validateParams(currentParams(), settings.printer);
    showFormError(checked.ok ? "" : checked.error);
    paintPresets();
    paintBatch();
    updatePreview();
    syncPlateAdd();
    paintPlate();
  }

  function cavityNow() {
    return L.cavityMm({ height_mm: form.height_mm, stacking_lip: form.stacking_lip });
  }
  function selectedCuts() {
    if (!form.layout) return [];
    var wanted = {};
    (form.cutSel || []).forEach(function (id) { wanted[id] = 1; });
    var cuts = [];
    L.flattenLayout(form.layout).leaves.forEach(function (leaf) {
      if (wanted[leaf.id]) cuts.push(L.round1(leaf.cut));
    });
    return cuts;
  }
  function syncCutControls() {
    var btn = document.getElementById("gf-select-all");
    var ids = form.layout ? L.leafIds(form.layout) : [];
    form.cutSel = (form.cutSel || []).filter(function (id) { return ids.indexOf(id) >= 0; });
    var all = ids.length > 0 && form.cutSel.length === ids.length;
    if (btn) btn.setAttribute("aria-pressed", all ? "true" : "false");
    var multi = document.getElementById("gf-cut-multi");
    if (multi) multi.setAttribute("aria-pressed", cutMulti ? "true" : "false");
    var one = form.cutSel.length === 1;
    var share = one ? L.leafShare(form.layout, form.cutSel[0]) : null;
    var splitX = document.getElementById("gf-split-x");
    var splitY = document.getElementById("gf-split-y");
    var merge = document.getElementById("gf-merge");
    if (splitX) splitX.disabled = !one;
    if (splitY) splitY.disabled = !one;
    if (merge) merge.disabled = share == null;
    var wrap = document.getElementById("gf-split-wrap");
    if (wrap) wrap.hidden = share == null;
    var slider = document.getElementById("gf-split-at");
    if (slider && share != null && document.activeElement !== slider) slider.value = String(Math.round(share * 100));
    if (share != null) setText("gf-split-pct", Math.round(share * 100) + "%");
    var cuts = selectedCuts();
    var mixed = cuts.length > 1 && cuts.some(function (n) { return n !== cuts[0]; });
    var input = document.getElementById("gf-cut");
    var shown = mixed || !cuts.length ? "" : (cutUnit === "u" ? String(Math.round((cuts[0] / 7) * 10) / 10) : String(cuts[0]));
    if (input && document.activeElement !== input) {
      input.step = cutUnit === "u" ? "0.5" : "1";
      input.value = shown;
      input.placeholder = form.layout ? (mixed ? "Mixed" : "Cutout") : "Pick a layout";
    }
    setText("gf-cut-unit", cutUnit === "u" ? "U" : "mm");
    var full = cavityNow();
    var eq = document.getElementById("gf-cut-eq");
    if (eq) {
      if (!form.layout) eq.textContent = "Choose a layout, then set each pocket. Full depth here is " + full + " mm (" + (Math.round((full / 7) * 10) / 10) + "U).";
      else if (!cuts.length) eq.textContent = ids.length + " pockets. Select one, or Select all. Full is " + full + " mm.";
      else if (mixed) eq.textContent = "Mixed depths. The next change sets every selected pocket. Full is " + full + " mm.";
      else eq.textContent = cuts[0] + " mm = " + (Math.round((cuts[0] / 7) * 10) / 10) + "U. Full depth " + full + " mm. Darker pockets are deeper.";
    }
    document.querySelectorAll("#gf-cut-chips button").forEach(function (b) {
      var mm = b.getAttribute("data-full") ? full : Number(b.getAttribute("data-mm"));
      var on = !mixed && cuts.length && Math.abs(mm - cuts[0]) < 0.2;
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.querySelectorAll("#gf-comp-presets button").forEach(function (b) {
      b.setAttribute("aria-pressed", "false");
    });
  }
  function setHeightMm(mm) {
    var prev = form.height_mm;
    form.height_mm = L.round1(mm);
    if (form.layout) {
      form.layout = L.refitLayout(form.layout, { height_mm: prev, stacking_lip: form.stacking_lip }, { height_mm: form.height_mm, stacking_lip: form.stacking_lip });
    }
  }
  function clearLayout(message) {
    if (!form.layout) return;
    form.layout = null;
    form.cutSel = [];
    syncCutControls();
    if (message) flash(message);
  }
  function applyCut(mm) {
    if (!form.layout || !(form.cutSel || []).length) { flash("Select a pocket, or Select all."); return; }
    form.layout = L.setCuts(form.layout, form.cutSel, mm, cavityNow());
    syncControls();
  }
  function adoptLayout(layout, select) {
    form.layout = layout;
    var ids = L.leafIds(layout);
    form.cutSel = select && select.length ? select.filter(function (id) { return ids.indexOf(id) >= 0; }) : ids.slice();
    if (!form.cutSel.length) form.cutSel = ids.slice();
    form.x = { mode: "count", count: 0, height_pct: 100, positions: [] };
    form.y = { mode: "count", count: 0, height_pct: 100, positions: [] };
    syncControls();
  }

  function paintPositions(axis) {
    var host = document.getElementById("gf-" + axis + "-pos");
    if (!host) return;
    var row = form[axis];
    host.innerHTML = (row.positions || []).map(function (p, i) {
      return '<div class="gf-pos"><label>Pos <input data-pos="1" data-axis="' + axis + '" data-i="' + i + '" type="number" min="0.05" max="0.95" step="0.01" inputmode="decimal" value="' + Number(p.pos).toFixed(2) + '" aria-label="Position ' + (i + 1) + '"></label>' +
        '<label>% <input data-posh="1" data-axis="' + axis + '" data-i="' + i + '" type="number" min="5" max="100" step="1" inputmode="numeric" value="' + Math.round(p.height_pct) + '" aria-label="Height percent ' + (i + 1) + '"></label>' +
        '<button type="button" data-act="pos-del" data-axis="' + axis + '" data-i="' + i + '">Remove</button></div>';
    }).join("");
  }

  function updatePreview() {
    var host = document.getElementById("gf-svgs");
    if (!host) return;
    try {
      var params = currentParams();
      var lines = L.readout(params);
      setText("gf-readout", lines[0] || "");
      setText("gf-readout2", lines[1] || "");
      var handles = form.layout ? {} : { x: form.x.mode === "pos", y: form.y.mode === "pos" };
      var selected = form.cutSel || [];
      host.innerHTML = '<figure><figcaption>Top</figcaption>' + L.topViewSvg(params, { handles: handles, selected: selected }) + "</figure>" +
        '<figure><figcaption>Side cut</figcaption>' + L.sideViewSvg(params, { selected: selected }) + "</figure>";
      schedule3d();
    } catch (err) {
      host.innerHTML = '<p class="gf-error">' + esc(err.message || "Preview failed") + "</p>";
    }
  }

  function paintPresets() {
    var host = document.getElementById("gf-preset-list");
    if (!host) return;
    host.innerHTML = presets.map(function (p, i) {
      return '<div class="gf-batch"><button type="button" data-act="preset-load" data-i="' + i + '">' + esc(p.name || "Preset") + '</button><button type="button" data-act="preset-del" data-i="' + i + '" aria-label="Delete preset">✕</button></div>';
    }).join("");
  }

  function paintBatch() {
    var host = document.getElementById("gf-batch");
    if (!host) return;
    if (!batch.length) { host.innerHTML = ""; return; }
    host.innerHTML = '<p class="gf-sub">Kept for the next add</p>' + batch.map(function (b, i) {
      return '<div class="gf-batch"><span>' + esc(b.title) + " × " + b.qty + '</span><button type="button" data-act="batch-del" data-i="' + i + '">Remove</button></div>';
    }).join("");
  }

  function renderBar() {
    var bar = document.getElementById("gf-bar");
    if (!bar) return;
    if (currentStep === "queue" || currentStep === "capture" || !currentStep) { bar.hidden = true; return; }
    bar.hidden = false;
    var opts = L.INFILL.map(function (p) {
      return '<option value="' + p + '"' + (p === settings.pattern ? " selected" : "") + ">" + esc(INFILL_LABEL[p] || p) + "</option>";
    }).join("");
    var qty = "";
    var main = currentStep === "build"
      ? '<button type="button" class="gf-add" id="gf-add" data-act="add-build">Add plate to queue</button>'
      : '<button type="button" class="gf-add" id="gf-add" data-act="add-shop">Add to queue</button>';
    bar.innerHTML =
      '<div class="gf-printers"><button type="button" data-act="printer" data-printer="P1P">P1P<small>Bambu</small></button><button type="button" data-act="printer" data-printer="U1">U1<small>Snapmaker</small></button></div>' +
      '<div class="gf-bar-row"><button type="button" class="gf-chip" id="gf-infill-chip" data-act="infill-toggle">' + esc(infillText()) + "</button>" + qty + "</div>" +
      '<div id="gf-infill" hidden><label>Pattern <select id="gf-pattern" aria-label="Infill pattern">' + opts + '</select></label><label>Percent <input id="gf-pct" type="number" min="0" max="100" step="1" inputmode="numeric" value="' + settings.pct + '" aria-label="Infill percent"></label></div>' +
      main + '<p class="gf-sub">U1 is Snapmaker, white on T0. P1P is Bambu, one color.</p>';
    syncBar();
  }

  function syncBar() {
    document.querySelectorAll("#gf-bar [data-printer]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-printer") === settings.printer ? "true" : "false");
    });
    var chip = document.getElementById("gf-infill-chip");
    if (chip) chip.textContent = infillText();
    var add = document.getElementById("gf-add");
    if (!add) return;
    if (currentStep === "shop") {
      var n = selectedItems().length;
      add.disabled = busy || !n;
      add.textContent = n ? "Add " + n + " to queue" : "Add to queue";
    } else {
      add.disabled = busy || !plateBins.length;
      add.textContent = plateBins.length ? "Add plate (" + plateBins.length + (plateBins.length === 1 ? " bin" : " bins") + ") to queue" : "Add plate to queue";
    }
  }


  function loadBinQueue() {
    var rows = readJson(BIN_QUEUE_KEY, []);
    binQueue = Array.isArray(rows) ? rows.filter(function (r) {
      return r && r.id && r.grid_x >= 1 && r.grid_y >= 1;
    }).slice(0, 200) : [];
  }
  function saveBinQueue() { saveJson(BIN_QUEUE_KEY, binQueue); paintBinQueue(); }
  function queueBin(spec, source) {
    var qty = Math.max(1, Math.min(24, spec.qty || 1));
    for (var i = 0; i < qty; i++) {
      binQueue.push({
        id: "q" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + i,
        name: spec.name || "", grid_x: spec.grid_x, grid_y: spec.grid_y,
        height_mm: spec.height_mm || 42, divX: spec.divX || 0, divY: spec.divY || 0,
        created_at: new Date().toISOString(), source: source || "capture"
      });
    }
    saveBinQueue();
    return qty;
  }
  function binDims(b) {
    return b.grid_x + "×" + b.grid_y + " · " + L.outerMm(b.grid_x) + "×" + L.outerMm(b.grid_y) +
      "×" + b.height_mm + "mm" +
      ((b.divX || b.divY) ? " · div " + (b.divX || 0) + "+" + (b.divY || 0) : "");
  }
  function binQueueRowsHtml() {
    if (!binQueue.length) return '<p class="gf-empty">Queue is empty. Capture one above — “3x1 for pliers”.</p>';
    return binQueue.map(function (b, i) {
      return '<article class="gf-qrow gf-binrow"><div class="gf-qthumb">' +
        L.topViewSvg({ grid_x: b.grid_x, grid_y: b.grid_y, height_mm: b.height_mm, dividers: [] }, { mini: true }) +
        '</div><div class="gf-qcopy"><h3>' + (i + 1) + ". " + esc(b.name || "Unnamed bin") + "</h3>" +
        '<p class="gf-meta">' + esc(binDims(b)) + "</p>" +
        '<div class="gf-rowacts"><button type="button" data-act="bq-edit" data-id="' + esc(b.id) + '">Edit in builder</button>' +
        '<button type="button" data-act="bq-del" data-id="' + esc(b.id) + '">Remove</button></div></div></article>';
    }).join("");
  }
  function paintBinQueue() {
    ["gf-bin-queue", "gf-capture-queue"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = binQueueRowsHtml();
    });
    document.querySelectorAll("[data-fill-bed]").forEach(function (btn) {
      btn.disabled = !binQueue.length;
      btn.textContent = fillArmed
        ? "Tap again — replace plate with queue"
        : "Fill my bed from queue" + (binQueue.length ? " (" + binQueue.length + ")" : "");
    });
    var undo = document.getElementById("gf-bq-undo");
    if (undo) undo.hidden = !queueUndo;
    var sum = document.getElementById("gf-capture-sum");
    if (sum) sum.textContent = binQueue.length
      ? binQueue.length + (binQueue.length === 1 ? " bin" : " bins") + " waiting · oldest first"
      : "Nothing waiting";
  }
  function renderCapture() {
    var host = document.getElementById("gf-capture");
    if (!host || host.dataset.built) { paintBinQueue(); return; }
    host.dataset.built = "1";
    host.innerHTML =
      '<section class="gf-block"><div class="gf-block-head"><h2>Need a bin?</h2><span class="gf-sub" id="gf-capture-sum"></span></div>' +
      '<p class="gf-sub">Write it down the second you notice. Size, then what it is for. Height defaults to 42mm — say 30mm to change it.</p>' +
      '<form id="gf-capture-form" class="gf-capture-form">' +
      '<input id="gf-capture-input" type="text" autocomplete="off" autocapitalize="off" enterkeyhint="done" ' +
      'placeholder="3x1 for pliers" aria-label="Bin size and name, like 3x1 for pliers">' +
      '<button type="submit" class="gf-add gf-capture-add">Queue it</button></form>' +
      '<p class="gf-error" id="gf-capture-err" hidden></p>' +
      '<div class="gf-chips">' + ["3x1 for pliers", "1x2 30mm screws", "2x2 tape", "2 x 1x3 batteries"].map(function (ex) {
        return '<button type="button" data-act="capture-ex" data-ex="' + ex + '">' + ex + "</button>";
      }).join("") + "</div>" +
      '<button type="button" class="gf-add" data-act="fill-bed" data-fill-bed disabled>Fill my bed from queue</button>' +
      '<button type="button" id="gf-bq-undo" data-act="bq-undo" hidden>Undo</button>' +
      '<div id="gf-capture-queue"></div></section>';
    host.querySelector("#gf-capture-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var input = document.getElementById("gf-capture-input");
      var err = document.getElementById("gf-capture-err");
      var parsed = L.parseQuickCapture(input.value);
      if (!parsed.ok) { err.hidden = false; err.textContent = parsed.error; return; }
      err.hidden = true;
      queueBin(parsed, "capture");
      flash("Queued " + parsed.grid_x + "×" + parsed.grid_y + (parsed.name ? " for " + parsed.name : "") + ".");
      input.value = "";
      input.focus();
    });
    paintBinQueue();
  }
  function fillBedFromQueue() {
    if (!binQueue.length) { flash("Queue is empty — capture a bin first."); return; }
    if (plateBins.length && !fillArmed) {
      fillArmed = true; paintBinQueue();
      flash("Plate has " + plateBins.length + " bins. Tap Fill my bed again to replace it with the queue.");
      return;
    }
    fillArmed = false;
    var filled = L.fillBed(binQueue, settings.printer);
    if (!filled.bins.length) { flash("Nothing in the queue fits the " + settings.printer + " bed."); paintBinQueue(); return; }
    plateUndo = plateBins;
    plateBins = filled.bins;
    editId = null;
    savePlate();
    flash("Bed filled: " + filled.bins.length + " bins, " + filled.cellsUsed + "/" + filled.cellsTotal +
      " cells" + (filled.leftIds.length ? " · " + filled.leftIds.length + " still queued" : "") +
      ". Download the 3MF, then mark printed.");
    goto("build");
    paintPlate(); syncPlateAdd(); paintBinQueue();
  }
  function markPlatePrinted() {
    var ids = {};
    plateBins.forEach(function (b) { ids[b.id] = 1; });
    var before = binQueue.length;
    queueUndo = binQueue;
    binQueue = binQueue.filter(function (b) { return !ids[b.id]; });
    plateUndo = plateBins;
    plateBins = [];
    editId = null;
    savePlate(); saveBinQueue(); paintPlate(); syncPlateAdd();
    flash(before - binQueue.length
      ? "Printed — " + (before - binQueue.length) + " off the queue, " + binQueue.length + " left."
      : "Plate cleared. Those bins were not in the queue.");
  }

  function renderQueueShell() {
    document.getElementById("gf-queue").innerHTML =
      '<section class="gf-block"><div class="gf-block-head"><h2>Bin queue</h2></div>' +
      '<p class="gf-sub">Everything you captured, oldest first. Fill my bed packs as much of it as fits one ' +
      esc(settings.printer) + ' plate; the rest stays queued.</p>' +
      '<button type="button" class="gf-add" data-act="fill-bed" data-fill-bed disabled>Fill my bed from queue</button>' +
      '<div id="gf-bin-queue"></div></section>' +
      '<section class="gf-block"><div class="gf-block-head"><h2>Shop requests</h2></div>' +
      '<div class="gf-chips" id="gf-qfilter"><button type="button" data-act="qfilter" data-q="all">All recent</button><button type="button" data-act="qfilter" data-q="my">My requests</button></div>' +
      '<p id="gf-queue-err" class="gf-error" hidden></p><div id="gf-queue-list"></div>' +
      '<p class="gf-footnote">Queue stays on this phone.</p></section>';
    paintBinQueue();
  }

  function visibleRequests() {
    if (settings.queueFilter !== "my") return requests.slice();
    var set = {};
    myIds.forEach(function (id) { set[id] = 1; });
    return requests.filter(function (r) { return r && set[r.id]; });
  }

  function paintQueue() {
    try {
      var rows = visibleRequests();
      var html = rows.map(rowHtml).join("") || '<p class="gf-empty">' + (settings.queueFilter === "my" ? "No requests from this phone yet." : "No requests yet.") + "</p>";
      var q = document.getElementById("gf-queue-list");
      if (q) q.innerHTML = html;
      var b = document.getElementById("gf-build-queue");
      if (b) {
        var short = rows.slice(0, 8);
        b.innerHTML = short.map(rowHtml).join("") || '<p class="gf-empty">Nothing in the queue yet.</p>';
      }
      var err = document.getElementById("gf-queue-err");
      if (err) { err.hidden = !queueError; err.textContent = queueError; }
      document.querySelectorAll("#gf-qfilter button").forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-q") === settings.queueFilter ? "true" : "false");
      });
      paintStatus();
    } catch (err) {
      queueError = err.message || "Could not draw the queue";
    }
  }

  function queueSummary() {
    var hot = { new: 0, processing: 0, queued: 0, failed: 0 };
    requests.forEach(function (r) { if (hot[r.status] != null) hot[r.status]++; });
    var bits = [];
    if (hot.new) bits.push(hot.new + " waiting");
    if (hot.processing) bits.push(hot.processing + " slicing");
    if (hot.queued) bits.push(hot.queued + " in backlog");
    if (hot.failed) bits.push(hot.failed + " failed");
    return bits.length ? bits.join(" · ") : "Queue is clear";
  }
  function paintStatus() {
    var btn = document.getElementById("gf-shop-q");
    if (btn) btn.textContent = queueSummary();
  }

  function rowHtml(r) {
    var title = r.kind === "custom" && r.params && r.params.grid_x ? L.describeCustom(r.params) : (r.title || "Request");
    var pattern = INFILL_LABEL[r.infill_pattern] || r.infill_pattern || "Lightning";
    var pct = r.infill_pct == null ? 8 : r.infill_pct;
    var status = statusHtml(r);
    var actions = "";
    if (r.status === "new") actions = '<button type="button" data-act="cancel" data-id="' + esc(r.id) + '">Cancel</button>';
    if (r.status === "failed") actions = '<button type="button" data-act="retry" data-id="' + esc(r.id) + '">Try again</button>';
    return '<article class="gf-qrow' + (r.status === "canceled" ? " is-canceled" : "") + '" data-status="' + esc(r.status || "") + '">' +
      '<div class="gf-qthumb">' + thumbFor(r) + "</div><div class=\"gf-qcopy\"><h3>" + esc(title) + "</h3>" +
      '<p class="gf-meta">' + esc(r.printer || "") + " · qty " + esc(r.qty || 1) + " · " + esc(pattern) + " " + esc(pct) + "%</p>" +
      status + (actions ? '<div class="gf-rowacts">' + actions + "</div>" : "") + "</div></article>";
  }

  function statusHtml(r) {
    if (r.status === "new") return '<p class="gf-st gf-st-new">Waiting</p>';
    if (r.status === "processing") return '<p class="gf-st gf-st-proc">Slicing…</p>';
    if (r.status === "queued") {
      var extra = [];
      if (r.est_min != null) extra.push("about " + L.fmtMinutes(r.est_min));
      if (r.grams != null && r.grams !== "") extra.push(L.fmtGrams(r.grams) + " g");
      return '<p class="gf-st gf-st-ok">In ' + esc(r.printer || "") + " backlog</p>" +
        (extra.length ? '<p class="gf-meta">' + esc(extra.join(", ")) + "</p>" : "");
    }
    if (r.status === "failed") return '<p class="gf-st gf-st-bad">Failed</p><p class="gf-reason">' + esc(r.fail_reason || "") + "</p>";
    if (r.status === "canceled") return '<p class="gf-st gf-st-off">Canceled</p>';
    return '<p class="gf-st">' + esc(r.status || "") + "</p>";
  }

  function thumbFor(r) {
    if (r.kind === "custom" && r.params && r.params.grid_x) {
      try { return L.topViewSvg(r.params, { mini: true }); } catch (e) { /* image fallback */ }
    }
    var entry = r.catalog_id ? byId[r.catalog_id] : null;
    if (entry) return photoBtn(previewSrc(entry), entry.title);
    if (r.preview_url && /^https:\/\//.test(String(r.preview_url))) return photoBtn(r.preview_url, r.title || "Preview");
    return '<span class="gf-thumb gf-thumb-empty">Bin</span>';
  }
  function photoBtn(src, alt) {
    return '<button type="button" class="gf-thumb" data-act="open-photo" data-src="' + esc(src) + '" data-alt="' + esc(alt || "") + '"><img alt="" src="' + esc(src) + '" loading="lazy"></button>';
  }

  function openPhoto(src, alt) {
    var box = document.getElementById("lightbox");
    var img = document.getElementById("lightbox-img");
    if (!box || !img || !src) return;
    img.src = src;
    img.alt = alt || "Preview";
    if (typeof box.showModal === "function" && !box.open) box.showModal();
    else box.setAttribute("open", "");
  }

  function openLicense(id) {
    var entry = byId[id];
    if (!entry) return;
    var lic = entry.license || {};
    var dlg = document.getElementById("gf-picker");
    var extra = lic.commercial_use_ok === false ? "<p><b>Personal use only.</b> Do not sell prints of this.</p>" : "";
    if (lic.redistribution === "forbidden") extra += "<p>The file is not stored in this app. Preview, stats and the source link only.</p>";
    dlg.innerHTML = '<div class="gf-pick-head"><b>' + esc(lic.label || "License") + '</b><button type="button" data-act="close-dialog">Close</button></div>' +
      '<div class="gf-pick-body"><p>' + esc(lic.name || "") + "</p><p>" + esc(lic.note || "") + "</p>" + extra + "</div>";
    if (typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
  }

  function openVariant(id) {
    var entry = byId[id];
    if (!entry) return;
    var list = Array.isArray(entry.variants) ? entry.variants : [];
    var note = entry.files_count > list.length ? '<p class="gf-sub">Showing ' + list.length + " of " + entry.files_count + " files.</p>" : "";
    var buttons = list.map(function (v, i) {
      var label = v.name || ("File " + (i + 1));
      var meta = v.downloads != null ? " · " + L.fmtStat(v.downloads) + " downloads" : "";
      return '<button type="button" data-act="choose-variant" data-id="' + esc(entry.id) + '" data-i="' + i + '">' + esc(label) + esc(meta) + "</button>";
    }).join("");
    var dlg = document.getElementById("gf-picker");
    dlg.innerHTML = '<div class="gf-pick-head"><b>Choose a file</b><button type="button" data-act="close-dialog">Close</button></div>' +
      '<div class="gf-pick-body">' + note + '<input id="gf-var-search" type="search" placeholder="Search files" aria-label="Search files">' +
      '<div id="gf-var-list">' + buttons + "</div></div>";
    if (typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
    var s = document.getElementById("gf-var-search");
    if (s) s.focus();
  }

  function filterVariantList() {
    var q = (document.getElementById("gf-var-search").value || "").trim().toLowerCase();
    document.querySelectorAll("#gf-var-list button").forEach(function (b) {
      b.hidden = q && b.textContent.toLowerCase().indexOf(q) < 0;
    });
  }

  function refreshQueue() {
    return bq({ action: "list", limit: 50 }).then(function (j) {
      requests = j && Array.isArray(j.requests) ? j.requests : [];
      queueError = "";
      paintQueue();
    }).catch(function (err) {
      queueError = err.message || "Could not load the queue";
      paintQueue();
    });
  }

  function hasHot() {
    return requests.some(function (r) { return r && (r.status === "new" || r.status === "processing"); });
  }
  function schedulePoll() {
    clearTimeout(pollTimer);
    if (document.hidden) return;
    pollTimer = setTimeout(function () {
      refreshQueue().then(schedulePoll, schedulePoll);
    }, hasHot() ? 15000 : 30000);
  }

  function sendItems(items) {
    if (busy) return;
    if (!items.length) { flash("Nothing to add."); return; }
    if (items.length > 25) { flash("Up to 25 at a time."); return; }
    for (var i = 0; i < items.length; i++) {
      var err = L.validateJob(items[i]);
      if (err) { flash((items.length > 1 ? "items[" + i + "]: " : "") + err); return; }
    }
    busy = true;
    syncBar();
    bq({ action: "add", items: items }).then(function (j) {
      var reqs = j && Array.isArray(j.requests) ? j.requests : [];
      reqs.forEach(function (r) { if (r && typeof r.id === "string") myIds.push(r.id); });
      myIds = myIds.slice(-200);
      saveJson("gfshop.requests", myIds);
      clearPicks();
      batch = [];
      paintBatch();
      flash("Saved on this phone.");
      return refreshQueue();
    }).catch(function (err) {
      flash(err && err.message ? err.message : "Could not add");
    }).then(function () {
      busy = false;
      syncBar();
    });
  }

  function clearPicks() {
    Object.keys(choices).forEach(function (id) {
      if (choices[id]) { choices[id].on = false; choices[id].qty = 1; }
    });
    document.querySelectorAll(".gf-card.is-on").forEach(function (card) {
      card.classList.remove("is-on");
      var b = card.querySelector("[data-act=pick]");
      if (b) { b.setAttribute("aria-pressed", "false"); b.textContent = "Select"; }
      var q = card.querySelector(".gf-qty");
      if (q) q.hidden = true;
      var n = q && q.querySelector("b");
      if (n) n.textContent = "1";
    });
    syncBar();
  }

  function togglePick(id) {
    var entry = byId[id];
    if (!entry || !L.canQueue(entry)) return;
    var c = choice(entry);
    c.on = !c.on;
    var card = null;
    document.querySelectorAll(".gf-card").forEach(function (el) { if (el.getAttribute("data-id") === id) card = el; });
    if (card) {
      card.classList.toggle("is-on", c.on);
      var b = card.querySelector("[data-act=pick]");
      if (b) { b.setAttribute("aria-pressed", c.on ? "true" : "false"); b.textContent = c.on ? "Selected" : "Select"; }
      var q = card.querySelector(".gf-qty");
      if (q) q.hidden = !c.on;
    }
    syncBar();
  }

  function bumpQty(id, dir) {
    var entry = byId[id];
    if (!entry) return;
    var c = choice(entry);
    c.qty = Math.max(1, Math.min(10, (c.qty || 1) + dir));
    document.querySelectorAll(".gf-card").forEach(function (el) {
      if (el.getAttribute("data-id") !== id) return;
      var n = el.querySelector(".gf-qty b");
      if (n) n.textContent = String(c.qty);
    });
  }

  function clampGrids() {
    var max = L.gridMax(settings.printer);
    if (form.grid_x > max) { form.grid_x = max; flash(settings.printer + " fits up to " + max + " cells. Width set to " + max + "."); }
    if (form.grid_y > max) { form.grid_y = max; flash(settings.printer + " fits up to " + max + " cells. Depth set to " + max + "."); }
  }

  function setPrinter(printer) {
    if (printer !== "P1P" && printer !== "U1") return;
    settings.printer = printer;
    saveSettings();
    clampGrids();
    var cleaned = L.sanitizePlate(plateBins, printer);
    plateBins = cleaned.bins;
    if (plateAdd.grid_x > L.gridMax(printer)) plateAdd.grid_x = L.gridMax(printer);
    if (plateAdd.grid_y > L.gridMax(printer)) plateAdd.grid_y = L.gridMax(printer);
    savePlate();
    if (cleaned.strippedTone) flash("Two tones is only on the Snapmaker U1. Turned off.");
    else if (cleaned.dropped) flash("A bin that no longer fits this plate was removed.");
    syncBar();
    if (currentStep === "build") syncControls();
    if (editId && !plateBins.some(function (b) { return b.id === editId; })) closeDialog();
    else if (editId) syncEditor();
  }

  function itemFromRequest(r) {
    var item = {
      kind: r.kind === "custom" ? "custom" : "catalog",
      printer: r.printer,
      qty: r.qty || 1,
      infill_pattern: r.infill_pattern || "lightning",
      infill_pct: r.infill_pct == null ? 8 : r.infill_pct
    };
    if (r.title) item.title = r.title;
    if (item.kind === "custom") {
      item.params = cleanParams(r.params);
    } else {
      item.catalog_id = r.catalog_id;
      item.source_url = r.source_url;
      if (r.variant) item.variant = r.variant;
    }
    return item;
  }
  function cleanParams(p) {
    if (!p || typeof p !== "object") return null;
    var out = {
      grid_x: p.grid_x, grid_y: p.grid_y, height_mm: p.height_mm,
      wall_mm: p.wall_mm, divider_mm: p.divider_mm,
      stacking_lip: p.stacking_lip, magnets: p.magnets,
      fillet_mm: p.fillet_mm, floor_fillet_mm: p.floor_fillet_mm,
      dividers: Array.isArray(p.dividers) ? p.dividers.map(function (d) {
        var row = { axis: d.axis, height_pct: d.height_pct == null ? 100 : d.height_pct };
        if (d.pos != null) row.pos = d.pos;
        else row.count = d.count;
        return row;
      }) : []
    };
    if (p.layout && Array.isArray(p.compartments)) {
      out.layout = p.layout;
      out.compartments = p.compartments;
      out.walls = Array.isArray(p.walls) ? p.walls : [];
    }
    return out;
  }

  function buildItems() {
    if (!plateBins.length) return { error: "Add a bin to the plate first.", items: [] };
    var items = [];
    for (var i = 0; i < plateBins.length; i++) {
      var b = plateBins[i], base = L.defaultForm(), dividers = [];
      if (b.divX) dividers.push({ axis: "x", count: b.divX, height_pct: 100 });
      if (b.divY) dividers.push({ axis: "y", count: b.divY, height_pct: 100 });
      var params = {
        grid_x: b.grid_x, grid_y: b.grid_y, height_mm: b.height_mm,
        wall_mm: base.wall_mm, divider_mm: base.divider_mm,
        stacking_lip: base.stacking_lip, magnets: base.magnets,
        fillet_mm: base.fillet_mm, floor_fillet_mm: base.floor_fillet_mm,
        dividers: dividers
      };
      var checked = L.validateParams(params, settings.printer);
      if (!checked.ok) return { error: checked.error, items: [] };
      items.push(L.buildCustomItem(checked.params, settings.printer, 1, infill()));
    }
    return { error: "", items: items };
  }

  function onHeightInput() {
    var h = document.getElementById("gf-height");
    if (!h) return;
    var n = Number(h.value);
    if (!isFinite(n)) return;
    setHeightMm(form.unit === "in" ? L.inToMm(n) : n);
    setText("gf-height-eq", L.round1(form.height_mm) + " mm = " + L.mmToIn(form.height_mm).toFixed(2) + " in");
    ["x", "y"].forEach(function (axis) {
      setText("gf-" + axis + "-hmm", L.dividerTopMm({ height_mm: form.height_mm, stacking_lip: form.stacking_lip }, form[axis].height_pct) + " mm");
    });
    var checked = L.validateParams(currentParams(), settings.printer);
    showFormError(checked.ok ? "" : checked.error);
    updatePreview();
  }

  function seedPositions(axis) {
    var row = form[axis];
    var n = Math.max(1, row.count || 1);
    row.positions = [];
    for (var i = 1; i <= n; i++) row.positions.push({ pos: Math.round((i / (n + 1)) * 1000) / 1000, height_pct: row.height_pct });
  }

  function savePlate() {
    saveJson("gfshop.plate", plateBins);
    paintPlateDesc();
  }

  /* Rough bin outline at the top of the plate builder (v13, larger square v14):
     isometric-ish SVG of the bin being set up, dividers included. */
  /* Orbitable bin preview (v16): true proportions at a FIXED scale
     (a 6-cell bin fills the window), so 2x4 vs 2x5 vs 2x6 visibly differ
     instead of all being stretched to the same outline. Drag to orbit;
     Iso/Top/Front/Side presets. Cell gridlines show the 42mm pitch. */
  function binOutlineSvg() {
    var W = L.outerMm(plateAdd.grid_x), D = L.outerMm(plateAdd.grid_y), H = plateAdd.height_mm;
    var wall = 1.2, yaw = previewView.yaw, pitch = previewView.pitch;
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    function proj(x, y, z) { /* x across, y depth, z up, all mm, centered */
      var rx = x * cy - y * sy, ry = x * sy + y * cy;
      return [rx, ry * sp - z * cp, ry * cp + z * sp];
    }
    /* v23 auto-fit: scale/centre from THIS bin's projected bounds so it
       fills the frame (94% at 100% zoom, zoom crops in from there)
       instead of sitting small inside a fixed 6x6 reference. */
    var corners = [];
    [[0,0,0],[W,0,0],[W,D,0],[0,D,0],[0,0,H],[W,0,H],[W,D,H],[0,D,H]].forEach(function(c){ corners.push(proj(c[0]-W/2,c[1]-D/2,c[2]-H/2)); });
    var rxs = corners.map(function(q){return q[0];}), rys = corners.map(function(q){return q[1];});
    var bw = Math.max(1, Math.max.apply(null,rxs)-Math.min.apply(null,rxs));
    var bh = Math.max(1, Math.max.apply(null,rys)-Math.min.apply(null,rys));
    var scale = Math.min(132 / bw, 132 / bh) * (previewView.zoom || 1);
    var cx = (Math.max.apply(null,rxs)+Math.min.apply(null,rxs)) / 2;
    var cy2 = (Math.max.apply(null,rys)+Math.min.apply(null,rys)) / 2;
    var fill = Math.max(bw, bh) * scale / 140;
    function P(x,y,z){ var q=proj(x-W/2,y-D/2,z-H/2); return [70+(q[0]-cx)*scale, 70+(q[1]-cy2)*scale, q[2]]; }
    function pt(q){ return q[0].toFixed(1)+","+q[1].toFixed(1); }
    var faces = [];
    /* v22 layering: painter depth alone let a long inner/outer wall (one
       big polygon, averaged depth) paint over a divider, so e.g. the third
       pocket across/along sometimes vanished. Dividers (layer 1) always
       draw after the cavity walls, rim after them (2), cell gridlines and
       divider top edges last (3) — every pocket boundary stays visible. */
    function face(pts, fill, extra, layer){ var d=0; pts.forEach(function(q){d+=q[2];}); faces.push({d:d/pts.length+(layer||0)*1000, s:'<polygon points="'+pts.map(pt).join(" ")+'" fill="'+fill+'" stroke="#7fd8ef" stroke-width="1.2" stroke-linejoin="round"'+(extra||"")+'/>'}); }
    function line(a,b,stroke,w,extra){ var d=(a[2]+b[2])/2; faces.push({d:d+3000.01, s:'<line x1="'+a[0].toFixed(1)+'" y1="'+a[1].toFixed(1)+'" x2="'+b[0].toFixed(1)+'" y2="'+b[1].toFixed(1)+'" stroke="'+stroke+'" stroke-width="'+w+'"'+(extra||"")+'/>'}); }
    /* outer walls + floor */
    face([P(0,0,0),P(W,0,0),P(W,D,0),P(0,D,0)], "#173d63");
    face([P(0,0,0),P(W,0,0),P(W,0,H),P(0,0,H)], "#245a94");
    face([P(W,0,0),P(W,D,0),P(W,D,H),P(W,0,H)], "#1d4a7d");
    face([P(W,D,0),P(0,D,0),P(0,D,H),P(W,D,H)], "#2a639e");
    face([P(0,D,0),P(0,0,0),P(0,0,H),P(0,D,H)], "#20507f");
    /* inner cavity: floor + inner walls down from rim */
    var iw = wall, ih = Math.max(2, H - 2);
    face([P(iw,iw,2),P(W-iw,iw,2),P(W-iw,D-iw,2),P(iw,D-iw,2)], "#122f4f");
    face([P(iw,iw,H),P(W-iw,iw,H),P(W-iw,iw,2),P(iw,iw,2)], "#1a4268");
    face([P(W-iw,iw,H),P(W-iw,D-iw,H),P(W-iw,D-iw,2),P(W-iw,iw,2)], "#163a5e");
    face([P(W-iw,D-iw,H),P(iw,D-iw,H),P(iw,D-iw,2),P(W-iw,D-iw,2)], "#1e4a73");
    face([P(iw,D-iw,H),P(iw,iw,H),P(iw,iw,2),P(iw,D-iw,2)], "#1a4268");
    /* rim */
    face([P(0,0,H),P(W,0,H),P(W-iw,iw,H),P(iw,iw,H)], "#3d84c4", "", 2);
    face([P(W,0,H),P(W,D,H),P(W-iw,D-iw,H),P(W-iw,iw,H)], "#3576b2", "", 2);
    face([P(W,D,H),P(0,D,H),P(iw,D-iw,H),P(W-iw,D-iw,H)], "#3d84c4", "", 2);
    face([P(0,D,H),P(0,0,H),P(iw,iw,H),P(iw,D-iw,H)], "#3576b2", "", 2);
    /* dividers as walls */
    var i, t;
    for (i=1;i<=plateAdd.divX;i++){ t=iw+(W-2*iw)*i/(plateAdd.divX+1);
      face([P(t,iw,2),P(t,D-iw,2),P(t,D-iw,H),P(t,iw,H)], "#bfe9f7", ' fill-opacity="0.85" data-divider="x-'+i+'"', 1);
      line(P(t,iw,H),P(t,D-iw,H),"#e8f7fb",1.6,' data-divider-top="x-'+i+'"'); }
    for (i=1;i<=plateAdd.divY;i++){ t=iw+(D-2*iw)*i/(plateAdd.divY+1);
      face([P(iw,t,2),P(W-iw,t,2),P(W-iw,t,H),P(iw,t,H)], "#9fd4ee", ' fill-opacity="0.85" data-divider="y-'+i+'"', 1);
      line(P(iw,t,H),P(W-iw,t,H),"#e8f7fb",1.6,' data-divider-top="y-'+i+'"'); }
    /* 42mm cell gridlines on the rim plane: count = cells, proves size */
    for (i=1;i<plateAdd.grid_x;i++) line(P(i*42-0.25,0,H),P(i*42-0.25,D,H),"rgba(191,233,247,.55)",1);
    for (i=1;i<plateAdd.grid_y;i++) line(P(0,i*42-0.25,H),P(W,i*42-0.25,H),"rgba(191,233,247,.55)",1);
    faces.sort(function(a,b){return a.d-b.d;});
    var dims = "";
    if (showDivDims && (plateAdd.divX || plateAdd.divY)) {
      dims = '<g data-div-dims="1" font-family="ui-monospace,monospace" font-size="8" font-weight="700">' +
        '<rect x="2" y="2" width="136" height="24" rx="3" fill="rgba(4,16,20,.88)" stroke="#ffb020"/>' +
        '<text x="70" y="12" text-anchor="middle" fill="#ffb020">' + W + ' × ' + D + ' × ' + H + 'mm outer</text>' +
        '<text x="70" y="22" text-anchor="middle" fill="#e8f7fb">pocket ' + pocketMm(plateAdd.grid_x, plateAdd.divX) + ' × ' + pocketMm(plateAdd.grid_y, plateAdd.divY) + 'mm</text></g>';
    }
    return '<svg viewBox="0 0 140 140" aria-hidden="true" data-pockets-x="'+(plateAdd.divX+1)+'" data-pockets-y="'+(plateAdd.divY+1)+'" data-preview-yaw="'+yaw.toFixed(3)+'" data-preview-pitch="'+pitch.toFixed(3)+'" data-preview-zoom="'+(previewView.zoom||1)+'" data-preview-fill="'+fill.toFixed(3)+'">' +
      faces.map(function(f){return f.s;}).join("") + dims + "</svg>";
  }
  /* Pocket size across/along: inner span (outer - 2 walls) minus divider
     thickness, split evenly. Wall/divider 1.2mm, matching bin params. */
  function pocketMm(cells, divs) {
    return Math.round(((L.outerMm(cells) - 2.4 - divs * 1.2) / (divs + 1)) * 10) / 10;
  }
  function pocketLine(gx, gy, divX, divY) {
    return "Pockets " + (divX + 1) + " across × " + (divY + 1) + " along · each " +
      pocketMm(gx, divX) + " × " + pocketMm(gy, divY) + "mm";
  }
  function paintBinOutline() {
    var host = document.getElementById("gf-bin-outline");
    if (!host) return;
    host.innerHTML = binOutlineSvg();
    setText("gf-binwin-title", plateAdd.grid_x + "×" + plateAdd.grid_y + " · " + plateAdd.height_mm + "mm");
    var div = (!plateAdd.divX && !plateAdd.divY) ? "no divider"
      : [plateAdd.divX ? plateAdd.divX + " across" : "", plateAdd.divY ? plateAdd.divY + " along" : ""].filter(Boolean).join(" + ");
    setText("gf-binwin-sub", L.outerMm(plateAdd.grid_x) + "×" + L.outerMm(plateAdd.grid_y) + "mm outer · " + div);
    setText("gf-binwin-pockets", pocketLine(plateAdd.grid_x, plateAdd.grid_y, plateAdd.divX, plateAdd.divY));
    setText("gf-pocket-size", pocketLine(plateAdd.grid_x, plateAdd.grid_y, plateAdd.divX, plateAdd.divY));
  }
  function paintDrawerDims() {
    var host = document.getElementById("gf-drawer-dims-list");
    if (!host) return;
    var active = document.activeElement;
    if (active && (active.id === "gf-drawer-name" || active.id === "gf-drawer-h")) return;
    setText("gf-drawer-dims-sum", "Drawer dimensions" + (settings.drawerDims.length ? " · " + settings.drawerDims.length : ""));
    host.innerHTML = settings.drawerDims.length ? settings.drawerDims.map(function (d) {
      var on = Number(d.height_mm) === plateAdd.height_mm;
      return '<div class="gf-drawer-row"><button type="button" data-act="drawer-use" data-id="' + esc(d.id) + '" aria-pressed="' + on + '">' +
        esc(d.name) + ' <b>' + d.height_mm + 'mm</b></button>' +
        '<button type="button" data-act="drawer-del" data-id="' + esc(d.id) + '" aria-label="Delete ' + esc(d.name) + '">×</button></div>';
    }).join("") : '<p class="gf-sub">No drawers saved yet — name one, put its height, Save.</p>';
    var undo = document.getElementById("gf-drawer-undo");
    if (undo) undo.hidden = !drawerUndo;
  }
  function stepHeight5(dir) {
    var cur = plateAdd.height_mm;
    var next = dir > 0 ? Math.floor(cur / 5) * 5 + 5 : Math.ceil(cur / 5) * 5 - 5;
    plateAdd.height_mm = Math.max(15, Math.min(140, next));
  }
  function syncPlateAdd() {
    var max = L.gridMax(settings.printer);
    if (plateAdd.grid_x > max) plateAdd.grid_x = max;
    if (plateAdd.grid_y > max) plateAdd.grid_y = max;
    setText("gf-plate-size-label", plateAdd.grid_x + "×" + plateAdd.grid_y);
    setText("gf-plate-l", plateAdd.grid_x);
    setText("gf-plate-w", plateAdd.grid_y);
    var ph = document.getElementById("gf-plate-h");
    if (ph && document.activeElement !== ph) ph.value = plateAdd.height_mm;
    setText("gf-plate-dx", plateAdd.divX); setText("gf-plate-dy", plateAdd.divY);
    var divLabel = (!plateAdd.divX && !plateAdd.divY) ? "none" : [plateAdd.divX ? plateAdd.divX + " across" : "", plateAdd.divY ? plateAdd.divY + " along" : ""].filter(Boolean).join(" + ");
    setText("gf-plate-div-label", divLabel);
    var dimsBtn = document.getElementById("gf-div-dims");
    if (dimsBtn) { dimsBtn.setAttribute("aria-pressed", showDivDims ? "true" : "false"); dimsBtn.textContent = showDivDims ? "Dims on" : "Dims"; }
    setText("gf-preview-zoom", Math.round((previewView.zoom || 1) * 100) + "%");
    document.querySelectorAll("[data-act='plate-div']").forEach(function(b){ var m=b.getAttribute("data-mode"); b.setAttribute("aria-pressed", ((m==="none"&&!plateAdd.divX&&!plateAdd.divY)||(m==="across"&&plateAdd.divX===1&&!plateAdd.divY)||(m==="along"&&!plateAdd.divX&&plateAdd.divY===1)||(m==="cross"&&plateAdd.divX===1&&plateAdd.divY===1)) ? "true" : "false"); });
    setText("gf-plate-hu", plateAdd.height_mm + "mm");
    paintDrawerDims();
    setText("gf-plate-add-btn", "+ Add " + plateAdd.grid_x + "×" + plateAdd.grid_y + " · " + plateAdd.height_mm + "mm" + ((plateAdd.divX||plateAdd.divY) ? " · divider" : "") + " to plate");
    document.querySelectorAll("[data-act='plate-size']").forEach(function(b){ b.setAttribute("aria-pressed", (Number(b.getAttribute("data-x"))===plateAdd.grid_x && Number(b.getAttribute("data-y"))===plateAdd.grid_y) ? "true" : "false"); });
    document.querySelectorAll("[data-act='plate-hchip']").forEach(function(b){ b.setAttribute("aria-pressed", Number(b.getAttribute("data-mm"))===plateAdd.height_mm ? "true" : "false"); });
    paintPlateDesc();
    var sel = editBin();
    var delBtn = document.getElementById("gf-plate-delete");
    if (delBtn) { delBtn.disabled = !sel; delBtn.textContent = sel ? "Delete " + sel.grid_x + "×" + sel.grid_y + " selection" : "Delete selection"; }
    var clrBtn = document.getElementById("gf-plate-clear");
    if (clrBtn) { clrBtn.disabled = !plateBins.length; clrBtn.textContent = clearArmed ? "Tap again to clear " + plateBins.length : "Clear plate"; }
    var undoBtn = document.getElementById("gf-plate-undo");
    if (undoBtn) undoBtn.hidden = !plateUndo;
    var hint = (settings.printer === "U1" ? "Snapmaker U1" : "Bambu P1P") + " · " + L.bedMm(settings.printer) + " mm · " + plateBins.length + (plateBins.length === 1 ? " bin" : " bins");
    setText("gf-plate-hint", hint);
    var note = settings.printer === "U1"
      ? "Two tones is on the U1. Press and hold a bin, then turn it on. The 3MF puts the body on T0 and the lip and dividers on T1."
      : "Two tones is only on the Snapmaker U1.";
    setText("gf-plate-note", note);
    paintBinOutline();
    syncBar();
  }
  function plateDesc() {
    var head = "Gridfinity plate — " + (settings.printer === "U1" ? "Snapmaker U1" : "Bambu P1P") + " " + L.bedMm(settings.printer) + "mm bed · " + plateBins.length + (plateBins.length===1?" bin":" bins");
    if (!plateBins.length) return head + "\n(empty — pick a size like 2×3, set height, tap + Add to plate)";
    return head + "\n" + plateBins.map(function(b,i){
      var bits = [(i+1)+". "+(b.name ? b.name+" · " : "")+b.grid_x+"×"+b.grid_y+" · "+b.height_mm+"mm · "+L.outerMm(b.grid_x)+"×"+L.outerMm(b.grid_y)+"mm"];
      if (b.divX) bits.push(b.divX+" divider"+(b.divX>1?"s":"")+" across");
      if (b.divY) bits.push(b.divY+" divider"+(b.divY>1?"s":"")+" along");
      if (b.divX || b.divY) bits.push(pocketLine(b.grid_x, b.grid_y, b.divX || 0, b.divY || 0).toLowerCase());
      if (b.twoTone) bits.push("two-tone");
      bits.push("at "+Math.round(b.x)+","+Math.round(b.y)+"mm");
      return bits.join(" · ");
    }).join("\n");
  }
  function paintPlateDesc() {
    var el = document.getElementById("gf-plate-desc");
    if (el) el.textContent = plateDesc();
  }
  function arrangePlate() {
    if (!plateBins.length) { flash("Add a bin first."); return; }
    var bed = L.bedMm(settings.printer), gap = 2, x = gap, y = gap, rowH = 0, ok = true;
    var sorted = plateBins.slice().sort(function(a,b){ return (b.grid_x*b.grid_y)-(a.grid_x*a.grid_y); });
    sorted.forEach(function(b){
      var sz = L.plateBinSize(b);
      /* 1x3 is 3x1: rotate when only the turned bin fits this row/plate */
      if ((x + sz.w > bed - gap || y + sz.d > bed - gap) && b.grid_x !== b.grid_y) {
        var rw2 = L.outerMm(b.grid_y), rd2 = L.outerMm(b.grid_x);
        var fitsRow = x + rw2 <= bed - gap && y + rd2 <= bed - gap;
        var fitsNewRow = gap + rw2 <= bed - gap && y + rowH + gap + rd2 <= bed - gap;
        if (fitsRow || fitsNewRow) { var t=b.grid_x; b.grid_x=b.grid_y; b.grid_y=t; t=b.divX; b.divX=b.divY; b.divY=t; sz = L.plateBinSize(b); }
      }
      if (x + sz.w > bed - gap) { x = gap; y += rowH + gap; rowH = 0; }
      if (y + sz.d > bed - gap) { ok = false; return; }
      b.x = x; b.y = y; x += sz.w + gap; rowH = Math.max(rowH, sz.d);
    });
    if (!ok) { flash("Not everything fits one plate — left as-is where it ran out."); }
    savePlate(); paintPlate();
  }
  function plateParams(bin) {
    var dividers = [];
    if (bin.divX) dividers.push({ axis: "x", count: bin.divX, height_pct: bin.divHeightPct });
    if (bin.divY) dividers.push({ axis: "y", count: bin.divY, height_pct: bin.divHeightPct });
    var params = {
      grid_x: bin.grid_x, grid_y: bin.grid_y, height_mm: bin.height_mm,
      wall_mm: 1.2, divider_mm: 1.2, stacking_lip: true, magnets: false,
      dividers: dividers
    };
    if (bin.compartments && bin.compartments.length) {
      params.compartments = bin.compartments;
      params.walls = bin.walls || [];
      params.dividers = [];
    }
    return params;
  }
  function paintPlate() {
    var svg = document.getElementById("gf-plate");
    if (!svg) return;
    var bed = L.bedMm(settings.printer);
    var pad = 8;
    var zsize = (bed + pad * 2) / plateZoom.scale;
    if (plateZoom.cx == null) { plateZoom.cx = bed / 2; plateZoom.cy = bed / 2; }
    plateZoom.cx = Math.max(zsize/2 - pad, Math.min(bed + pad - zsize/2, plateZoom.cx));
    plateZoom.cy = Math.max(zsize/2 - pad, Math.min(bed + pad - zsize/2, plateZoom.cy));
    svg.setAttribute("viewBox", (plateZoom.cx - zsize/2) + " " + (plateZoom.cy - zsize/2) + " " + zsize + " " + zsize);
    svg.setAttribute("data-plate-zoom", plateZoom.scale);
    setText("gf-plate-zoom", Math.round(plateZoom.scale * 100) + "%");
    var parts = [];
    parts.push('<rect class="gf-bed" x="0" y="0" width="' + bed + '" height="' + bed + '" fill="#1a242c" stroke="#3ef0ff" stroke-width="1.2"/>');
    for (var g = 42; g < bed; g += 42) {
      parts.push('<line x1="' + g + '" y1="0" x2="' + g + '" y2="' + bed + '" stroke="rgba(62,240,255,.18)" stroke-width="0.4"/>');
      parts.push('<line x1="0" y1="' + g + '" x2="' + bed + '" y2="' + g + '" stroke="rgba(62,240,255,.18)" stroke-width="0.4"/>');
    }
    parts.push('<text x="4" y="' + (bed - 4) + '" fill="#9ab" font-size="8" font-family="ui-monospace,monospace">' + (settings.printer === "U1" ? "U1" : "P1P") + " " + bed + " mm</text>");
    if (!plateBins.length) {
      parts.push('<text x="' + (bed / 2) + '" y="' + (bed / 2) + '" text-anchor="middle" fill="#c5d7e0" font-size="11" font-family="ui-sans-serif,system-ui">Add an L × W bin</text>');
    }
    plateBins.forEach(function (bin) {
      var size = L.plateBinSize(bin);
      var x = bin.x;
      var y = bed - bin.y - size.d;
      var tone = settings.printer === "U1" && bin.twoTone;
      var ring = tone ? "#f4e7c5" : "#2a62b0";
      var body = "#2a62b0";
      var hot = bin.id === editId;
      var inset = tone ? 5 : 2.4;
      var params = plateParams(bin);
      parts.push('<g data-plate-bin="' + esc(bin.id) + '">');
      parts.push('<rect x="' + x + '" y="' + y + '" width="' + size.w + '" height="' + size.d + '" rx="1.5" fill="' + ring + '" stroke="' + (hot ? "#ffb020" : "#041014") + '" stroke-width="' + (hot ? 1.4 : 0.6) + '"/>');
      parts.push('<rect x="' + (x + inset) + '" y="' + (y + inset) + '" width="' + Math.max(0, size.w - inset * 2) + '" height="' + Math.max(0, size.d - inset * 2) + '" fill="' + body + '"/>');
      var wall = 1.2;
      parts.push('<rect x="' + (x + wall) + '" y="' + (y + wall) + '" width="' + Math.max(0, size.w - 2 * wall) + '" height="' + Math.max(0, size.d - 2 * wall) + '" fill="#d5e4f5"/>');
      if (params.compartments && params.compartments.length) {
        parts.push(L.compartmentOverlay(params, x, y, size.w, size.d, { mini: true }));
      } else L.expandedDividers(params).forEach(function (div) {
        var partial = div.height_pct < 99.5;
        var fill = partial ? "#8fb4e4" : "#1e4e96";
        var t = 1.2;
        if (div.axis === "x") {
          var lx = x + div.pos * size.w;
          parts.push('<rect x="' + (lx - t / 2) + '" y="' + (y + wall) + '" width="' + t + '" height="' + Math.max(0, size.d - 2 * wall) + '" fill="' + fill + '"/>');
        } else {
          var ly = y + (1 - div.pos) * size.d;
          parts.push('<rect x="' + (x + wall) + '" y="' + (ly - t / 2) + '" width="' + Math.max(0, size.w - 2 * wall) + '" height="' + t + '" fill="' + fill + '"/>');
        }
      });
      if (size.w >= 36 && size.d >= 28) {
        var label = (bin.name ? bin.name.slice(0, 14) + " " : "") + bin.grid_x + "×" + bin.grid_y + (tone ? " · 2T" : "");
        parts.push('<text x="' + (x + size.w / 2) + '" y="' + (y + size.d / 2) + '" text-anchor="middle" dominant-baseline="middle" fill="#102033" font-size="8" font-family="ui-monospace,monospace" pointer-events="none">' + label + "</text>");
      }
      parts.push("<title>" + bin.grid_x + " by " + bin.grid_y + ", " + bin.height_mm + " mm" + (tone ? ", two tones" : "") + "</title>");
      parts.push("</g>");
    });
    svg.innerHTML = parts.join("");
    syncPlateAdd();
  }
  function bumpPlateAdd(axis, dir) {
    var key = axis === "y" ? "grid_y" : "grid_x";
    var max = L.gridMax(settings.printer);
    var next = plateAdd[key] + dir;
    if (next < 1 || next > max) {
      flash((settings.printer === "U1" ? "U1" : "P1P") + " bins are 1 to " + max + " cells.");
      return;
    }
    plateAdd[key] = next;
    syncPlateAdd();
  }
  function addToPlate() {
    var added = L.addPlateBin(plateBins, {
      grid_x: plateAdd.grid_x,
      grid_y: plateAdd.grid_y,
      height_mm: plateAdd.height_mm,
      divX: plateAdd.divX,
      divY: plateAdd.divY,
      twoTone: false,
      name: plateAdd.name || ""
    }, settings.printer);
    if (!added.ok) { flash(added.error); return; }
    if (added.rotated) flash("Rotated to " + added.bin.grid_x + "×" + added.bin.grid_y + " to fit — same bin.");
    plateBins = added.bins;
    editId = added.bin.id;
    savePlate();
    paintPlate();
    syncPlateAdd();
  }
  function editBin() {
    for (var i = 0; i < plateBins.length; i++) if (plateBins[i].id === editId) return plateBins[i];
    return null;
  }
  function applyEdit(patch) {
    var bin = editBin();
    if (!bin) return;
    var updated = L.tryUpdatePlateBin(plateBins, bin.id, patch, settings.printer);
    var err = document.getElementById("gf-edit-error");
    if (!updated.ok) {
      if (err) { err.hidden = false; err.textContent = updated.error; }
      return;
    }
    plateBins = updated.bins;
    savePlate();
    paintPlate();
    syncEditor();
  }
  function syncEditor() {
    var bin = editBin();
    if (!bin) return;
    setText("gf-edit-title", bin.grid_x + "×" + bin.grid_y + " bin");
    setText("gf-edit-l", bin.grid_x);
    setText("gf-edit-w", bin.grid_y);
    setText("gf-edit-mm", L.outerMm(bin.grid_x) + " × " + L.outerMm(bin.grid_y) + " mm");
    var h = document.getElementById("gf-edit-h");
    if (h && document.activeElement !== h) h.value = bin.height_mm;
    setText("gf-edit-dx", bin.divX);
    setText("gf-edit-dy", bin.divY);
    var range = document.getElementById("gf-edit-dpct");
    if (range && document.activeElement !== range) range.value = bin.divHeightPct;
    var params = plateParams(bin);
    var tops = L.expandedDividers(params).map(function (d) { return L.dividerTopMm(params, d.height_pct); });
    setText("gf-edit-divmm", tops.length ? ("Divider top " + tops[0] + " mm") : "No dividers");
    document.querySelectorAll("#gf-edit-hchips button").forEach(function (b) {
      b.setAttribute("aria-pressed", Math.abs(Number(b.getAttribute("data-mm")) - bin.height_mm) < 0.06 ? "true" : "false");
    });
    var tone = document.getElementById("gf-edit-tone");
    if (tone) tone.setAttribute("aria-pressed", bin.twoTone ? "true" : "false");
    var err = document.getElementById("gf-edit-error");
    if (err) { err.hidden = true; err.textContent = ""; }
  }
  function openPlateEditor(id) {
    editId = id;
    var bin = editBin();
    if (!bin) return;
    var dlg = document.getElementById("gf-picker");
    if (!dlg) return;
    var chips = [25, 40, 55, 70].map(function (mm) {
      return '<button type="button" data-act="edit-hchip" data-mm="' + mm + '">' + mm + "</button>";
    }).join("");
    var tone = settings.printer === "U1"
      ? '<button type="button" id="gf-edit-tone" data-act="edit-tone" aria-pressed="false">Two tones</button><p class="gf-sub">U1 only. Body on T0, lip and dividers on T1. The 3MF is an Orca project with those two extruders and no brim. It is not sliced gcode.</p>'
      : '<p class="gf-sub">Two tones is only on the Snapmaker U1.</p>';
    dlg.innerHTML = '<div class="gf-pick-head"><b id="gf-edit-title">Bin</b><button type="button" data-act="close-dialog">Done</button></div>' +
      '<div class="gf-pick-body">' +
      '<div class="gf-pair"><div class="gf-step"><span>Length</span><button type="button" data-act="edit-grid" data-axis="x" data-dir="-1" aria-label="Length minus one">−</button><b id="gf-edit-l">1</b><button type="button" data-act="edit-grid" data-axis="x" data-dir="1" aria-label="Length plus one">+</button></div>' +
      '<div class="gf-step"><span>Width</span><button type="button" data-act="edit-grid" data-axis="y" data-dir="-1" aria-label="Width minus one">−</button><b id="gf-edit-w">1</b><button type="button" data-act="edit-grid" data-axis="y" data-dir="1" aria-label="Width plus one">+</button></div></div>' +
      '<p class="gf-sub" id="gf-edit-mm"></p>' +
      '<div class="gf-height"><span>Height</span><button type="button" data-act="edit-h" data-dir="-1" aria-label="Height minus 5 millimetres">−5</button>' +
      '<input id="gf-edit-h" type="number" inputmode="decimal" min="15" max="140" step="5" aria-label="Height mm">' +
      '<button type="button" data-act="edit-h" data-dir="1" aria-label="Height plus 5 millimetres">+5</button><span>mm</span></div>' +
      '<div class="gf-chips" id="gf-edit-hchips">' + chips + "</div>" +
      '<div class="gf-div"><div class="gf-div-head"><b>Dividers across</b></div><div class="gf-step"><button type="button" data-act="edit-div" data-axis="x" data-dir="-1" aria-label="Fewer dividers across">−</button><b id="gf-edit-dx">0</b><button type="button" data-act="edit-div" data-axis="x" data-dir="1" aria-label="More dividers across">+</button></div>' +
      '<div class="gf-div-head"><b>Dividers along</b></div><div class="gf-step"><button type="button" data-act="edit-div" data-axis="y" data-dir="-1" aria-label="Fewer dividers along">−</button><b id="gf-edit-dy">0</b><button type="button" data-act="edit-div" data-axis="y" data-dir="1" aria-label="More dividers along">+</button></div>' +
      '<label class="gf-slider">Divider height %<input id="gf-edit-dpct" type="range" min="5" max="100" step="1" value="100" aria-label="Divider height percent"></label>' +
      '<p class="gf-sub" id="gf-edit-divmm"></p></div>' +
      tone +
      '<p class="gf-sub">Standard Gridfinity cells, 42 mm. No brim.</p>' +
      '<p id="gf-edit-error" class="gf-error" hidden></p>' +
      '<button type="button" data-act="edit-delete">Remove this bin</button></div>';
    if (typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
    syncEditor();
    paintPlate();
  }
  function captureMesh(solid) {
    var mesh = solid.getMesh();
    return {
      numProp: mesh.numProp || 3,
      vertProperties: Array.prototype.slice.call(mesh.vertProperties),
      triVerts: Array.prototype.slice.call(mesh.triVerts)
    };
  }
  function downloadBytes(name, data, type) {
    var blob = new Blob([data], { type: type || "application/octet-stream" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
  }
  function downloadPlate() {
    if (!plateBins.length) { flash("Add a bin to the plate first."); return; }
    if (busy) return;
    busy = true;
    flash("Building the 3MF…");
    import("./drawer-mesh.mjs?v=5").then(function (mesh) {
      var solids = [];
      var objects = [];
      var chain = Promise.resolve();
      plateBins.forEach(function (bin) {
        chain = chain.then(function () {
          var spec = {
            w: bin.grid_x, h: bin.grid_y, hmm: bin.height_mm,
            u: Math.max(2, Math.ceil(bin.height_mm / 7)),
            divX: bin.divX || 0, divY: bin.divY || 0,
            divHeightPct: bin.divHeightPct == null ? 100 : bin.divHeightPct,
            compartments: bin.compartments || null,
            walls: bin.walls || null,
            divider_mm: 1.2,
            label: false, scoop: false
          };
          var label = (bin.name ? bin.name + " " : "") + bin.grid_x + "x" + bin.grid_y + " " + bin.height_mm + "mm";
          if (settings.printer === "U1" && bin.twoTone) {
            return mesh.buildBinParts(spec).then(function (parts) {
              solids.push(parts.body);
              var objects = [{ name: label + " body", mesh: captureMesh(parts.body), x: bin.x, y: bin.y, z: 0, extruder: 1 }];
              if (parts.accent) {
                solids.push(parts.accent);
                objects.push({ name: label + " lip", mesh: captureMesh(parts.accent), x: bin.x, y: bin.y, z: 0, extruder: 2 });
              }
              return objects;
            });
          }
          return mesh.buildBinMesh(spec).then(function (solid) {
            solids.push(solid);
            return [{ name: label, mesh: captureMesh(solid), x: bin.x, y: bin.y, z: 0, extruder: 1 }];
          });
        }).then(function (made) {
          made.forEach(function (obj) { objects.push(obj); });
        });
      });
      return chain.then(function () {
        var twoTone = settings.printer === "U1" && plateBins.some(function (b) { return b.twoTone; });
        var buf = mesh.buildProject3mf(objects, {
          title: "Gridfinity bins " + settings.printer,
          twoTone: twoTone
        });
        downloadBytes("Gridfinity_bins_" + settings.printer + ".3mf", buf, "model/3mf");
        flash(twoTone
          ? "3MF ready. Body on T0, lip and dividers on T1, no brim. Not sliced gcode."
          : "3MF ready. One colour, no brim. Not sliced gcode.");
      }).then(function () {
        solids.forEach(function (solid) { try { solid.delete(); } catch (e) { /* gone */ } });
      }, function (err) {
        solids.forEach(function (solid) { try { solid.delete(); } catch (e) { /* gone */ } });
        throw err;
      });
    }).catch(function (err) {
      flash(err && err.message ? err.message : "Could not build the 3MF.");
    }).then(function () { busy = false; });
  }
  function onEditInput(e) {
    var t = e.target;
    if (!t) return;
    if (t.id === "gf-edit-h") applyEdit({ height_mm: t.value });
    else if (t.id === "gf-edit-dpct") applyEdit({ divHeightPct: t.value });
  }

  function onClick(e) {
    var t = e.target.closest("[data-act]");
    if (!t) {
      var card = e.target.closest(".gf-card");
      if (card && !card.classList.contains("is-link") && !e.target.closest("a, button, input, select")) togglePick(card.getAttribute("data-id"));
      return;
    }
    var act = t.getAttribute("data-act");
    if (act === "pick") togglePick(t.getAttribute("data-id"));
    else if (act === "qty") bumpQty(t.getAttribute("data-id"), Number(t.getAttribute("data-dir")));
    else if (act === "open-photo") openPhoto(t.getAttribute("data-src"), t.getAttribute("data-alt"));
    else if (act === "open-license") openLicense(t.getAttribute("data-id"));
    else if (act === "open-variant") openVariant(t.getAttribute("data-id"));
    else if (act === "site") { settings.site = t.getAttribute("data-site"); saveSettings(); syncShopChips(); paintList(); }
    else if (act === "cat") { settings.category = t.getAttribute("data-cat"); if (settings.category === "tool-holders") settings.sort = "downloads"; saveSettings(); syncShopChips(); paintList(); }
    else if (act === "sort") { settings.sort = t.getAttribute("data-sort") === "likes" ? "likes" : "downloads"; saveSettings(); syncShopChips(); paintList(); }
    else if (act === "printer") setPrinter(t.getAttribute("data-printer"));
    else if (act === "plate-grid") bumpPlateAdd(t.getAttribute("data-axis"), Number(t.getAttribute("data-dir")));
    else if (act === "plate-scale") { var sd = Number(t.getAttribute("data-dir")), smax = L.gridMax(settings.printer); plateAdd.grid_x = Math.max(1, Math.min(smax, plateAdd.grid_x + sd)); plateAdd.grid_y = Math.max(1, Math.min(smax, plateAdd.grid_y + sd)); syncPlateAdd(); }
    else if (act === "plate-add") addToPlate();
    else if (act === "plate-queue") {
      queueBin({ name: plateAdd.name || "", grid_x: plateAdd.grid_x, grid_y: plateAdd.grid_y,
        height_mm: plateAdd.height_mm, divX: plateAdd.divX, divY: plateAdd.divY }, "builder");
      flash("Queued " + plateAdd.grid_x + "×" + plateAdd.grid_y + (plateAdd.name ? " for " + plateAdd.name : "") + " (" + binQueue.length + " waiting).");
    }
    else if (act === "capture-ex") { var ci = document.getElementById("gf-capture-input"); if (ci) { ci.value = t.getAttribute("data-ex"); ci.focus(); } }
    else if (act === "fill-bed") fillBedFromQueue();
    else if (act === "plate-printed") { if (plateBins.length) markPlatePrinted(); else flash("Plate is empty."); }
    else if (act === "bq-del") {
      queueUndo = binQueue;
      binQueue = binQueue.filter(function (b) { return b.id !== t.getAttribute("data-id"); });
      saveBinQueue(); flash("Removed from queue. Undo is on Capture.");
    }
    else if (act === "bq-undo") { if (queueUndo) { binQueue = queueUndo; queueUndo = null; saveBinQueue(); } }
    else if (act === "bq-edit") {
      var qb = binQueue.filter(function (b) { return b.id === t.getAttribute("data-id"); })[0];
      if (qb) {
        plateAdd = { grid_x: qb.grid_x, grid_y: qb.grid_y, height_mm: qb.height_mm,
          divX: qb.divX || 0, divY: qb.divY || 0, name: qb.name || "" };
        goto("build");
        var ni = document.getElementById("gf-bin-name"); if (ni) ni.value = plateAdd.name;
        syncPlateAdd();
      }
    }
    else if (act === "plate-toggle") { var pg = t.getAttribute("data-group"); setPlateCollapsed(pg, !plateCollapsed[pg]); }
    else if (act === "plate-size") { plateAdd.grid_x = Number(t.getAttribute("data-x")); plateAdd.grid_y = Number(t.getAttribute("data-y")); syncPlateAdd(); setPlateCollapsed("size", true); }
    else if (act === "plate-h") { stepHeight5(Number(t.getAttribute("data-dir")) > 0 ? 1 : -1); syncPlateAdd(); }
    else if (act === "drawer-use") { var dd = settings.drawerDims.filter(function (d) { return d.id === t.getAttribute("data-id"); })[0]; if (dd) { plateAdd.height_mm = dd.height_mm; syncPlateAdd(); flash(dd.name + " — bin height " + dd.height_mm + "mm."); } }
    else if (act === "drawer-save") {
      var dn = document.getElementById("gf-drawer-name"), dh = document.getElementById("gf-drawer-h");
      var name = dn ? dn.value.trim().slice(0, 40) : "", hv2 = dh ? Number(dh.value) : NaN;
      if (!name || !(hv2 >= 15 && hv2 <= 140)) { flash("Name the drawer and give its height, 15–140mm."); return; }
      var existing = settings.drawerDims.filter(function (d) { return d.name.toLowerCase() === name.toLowerCase(); })[0];
      if (existing) existing.height_mm = Math.round(hv2 * 10) / 10;
      else settings.drawerDims.push({ id: "drawer-" + Date.now().toString(36), name: name, height_mm: Math.round(hv2 * 10) / 10 });
      settings.drawerDims = settings.drawerDims.slice(0, 30);
      saveSettings(); if (dn) dn.value = ""; if (dh) dh.value = "";
      plateAdd.height_mm = Math.round(hv2 * 10) / 10; syncPlateAdd();
      flash("Saved " + name + " · " + plateAdd.height_mm + "mm.");
    }
    else if (act === "drawer-del") { drawerUndo = settings.drawerDims.slice(); settings.drawerDims = settings.drawerDims.filter(function (d) { return d.id !== t.getAttribute("data-id"); }); saveSettings(); paintDrawerDims(); flash("Drawer deleted. Undo is in Drawer dimensions."); }
    else if (act === "drawer-undo") { if (drawerUndo) { settings.drawerDims = drawerUndo; drawerUndo = null; saveSettings(); paintDrawerDims(); } }
    else if (act === "plate-hchip") { plateAdd.height_mm = Number(t.getAttribute("data-mm")); syncPlateAdd(); setPlateCollapsed("height", true); }
    else if (act === "plate-div") { var dm = t.getAttribute("data-mode"); plateAdd.divX = (dm === "across" || dm === "cross") ? 1 : 0; plateAdd.divY = (dm === "along" || dm === "cross") ? 1 : 0; syncPlateAdd(); setPlateCollapsed("divider", true); }
    else if (act === "plate-divstep") { var dk = t.getAttribute("data-axis") === "y" ? "divY" : "divX"; plateAdd[dk] = Math.max(0, Math.min(9, plateAdd[dk] + Number(t.getAttribute("data-dir")))); syncPlateAdd(); }
    else if (act === "preview-view") { var pv = t.getAttribute("data-view");
      var presets = { iso: [-0.6, 0.62], top: [0, 1.52], front: [0, 0.08], side: [Math.PI/2, 0.08] };
      if (presets[pv]) { previewView.yaw = presets[pv][0]; previewView.pitch = presets[pv][1]; previewView.name = pv;
        document.querySelectorAll("[data-act='preview-view']").forEach(function(b){ b.setAttribute("aria-pressed", b.getAttribute("data-view")===pv ? "true" : "false"); });
        paintBinOutline(); } }
    else if (act === "plate-div-dims") { showDivDims = !showDivDims; if (showDivDims && !plateAdd.divX && !plateAdd.divY) flash("Add a divider and the bin dimensions show on the preview."); syncPlateAdd(); paintBinOutline(); }
    else if (act === "preview-zoom") { previewView.zoom = Math.max(1, Math.min(3, Math.round(((previewView.zoom || 1) + Number(t.getAttribute("data-dir")) * 0.5) * 10) / 10)); syncPlateAdd(); paintBinOutline(); }
    else if (act === "plate-zoom") { plateZoom.scale = Math.max(1, Math.min(4, Math.round((plateZoom.scale + Number(t.getAttribute("data-dir")) * 0.5) * 10) / 10)); paintPlate(); }
    else if (act === "plate-zoom-fit") { plateZoom.scale = 1; plateZoom.cx = null; plateZoom.cy = null; paintPlate(); }
    else if (act === "plate-arrange") arrangePlate();
    else if (act === "plate-delete") { if (editId) { plateUndo = plateBins; plateBins = plateBins.filter(function (b) { return b.id !== editId; }); editId = null; clearArmed = false; savePlate(); paintPlate(); syncPlateAdd(); flash("Selection deleted. Undo is under the plate."); } }
    else if (act === "plate-clear") { if (!plateBins.length) return; if (!clearArmed) { clearArmed = true; syncPlateAdd(); flash("Tap Clear plate again to remove all " + plateBins.length + " bins."); return; } plateUndo = plateBins; plateBins = []; editId = null; clearArmed = false; savePlate(); paintPlate(); syncPlateAdd(); flash("Plate cleared. Undo is under the plate."); }
    else if (act === "plate-undo") { if (plateUndo) { plateBins = plateUndo; plateUndo = null; editId = null; clearArmed = false; savePlate(); paintPlate(); syncPlateAdd(); } }
    else if (act === "plate-copy") { var txt = plateDesc(); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function(){ flash("Description copied."); }, function(){ flash(txt); }); else flash(txt); }
    else if (act === "plate-3mf") downloadPlate();
    else if (act === "infill-toggle") { var box = document.getElementById("gf-infill"); if (box) box.hidden = !box.hidden; }
    else if (act === "add-shop") sendItems(selectedItems());
    else if (act === "add-build") { var built = buildItems(); if (built.error) flash(built.error); else sendItems(built.items); }
    else if (act === "keep-copy") keepCopy();
    else if (act === "bqty") { buildQty = Math.max(1, Math.min(10, buildQty + Number(t.getAttribute("data-dir")))); syncBar(); }
    else if (act === "goto") goto(t.getAttribute("data-step"));
    else if (act === "qfilter") { settings.queueFilter = t.getAttribute("data-q") === "my" ? "my" : "all"; saveSettings(); paintQueue(); }
    else if (act === "cancel") cancelRequest(t.getAttribute("data-id"));
    else if (act === "retry") retryRequest(t.getAttribute("data-id"));
    else if (act === "reload-catalog") loadCatalog();
    else if (act === "grid") bumpGrid(t.getAttribute("data-axis"), Number(t.getAttribute("data-dir")));
    else if (act === "hstep") bumpHeight(Number(t.getAttribute("data-dir")));
    else if (act === "hchip") { setHeightMm(t.getAttribute("data-mm")); syncControls(); }
    else if (act === "unit") { form.unit = form.unit === "in" ? "mm" : "in"; saveSettings(); syncControls(); }
    else if (act === "count") setCount(t.getAttribute("data-axis"), form[t.getAttribute("data-axis")].count + Number(t.getAttribute("data-dir")));
    else if (act === "mode") setMode(t.getAttribute("data-axis"), t.getAttribute("data-mode"));
    else if (act === "pos-add") addPosition(t.getAttribute("data-axis"));
    else if (act === "pos-del") removePosition(t.getAttribute("data-axis"), Number(t.getAttribute("data-i")));
    else if (act === "toggle") toggleKey(t.getAttribute("data-key"));
    else if (act === "example") { var unit = form.unit; form = L.paramsToForm(L.exampleParams(), unit); syncControls(); }
    else if (act === "comp-preset") applyPreset(t.getAttribute("data-preset"));
    else if (act === "pick-cut") toggleCut(t.getAttribute("data-id"));
    else if (act === "cut-all") toggleAllCuts();
    else if (act === "cut-multi") { cutMulti = !cutMulti; syncCutControls(); }
    else if (act === "split") splitSelected(t.getAttribute("data-axis"));
    else if (act === "merge") mergeSelected();
    else if (act === "cut-step") bumpCut(Number(t.getAttribute("data-dir")));
    else if (act === "cut-unit") { cutUnit = cutUnit === "mm" ? "u" : "mm"; syncCutControls(); }
    else if (act === "cut-chip") {
      if (t.getAttribute("data-full")) applyCut(cavityNow());
      else applyCut(Number(t.getAttribute("data-mm")));
    }
    else if (act === "plate-add-built") addBuiltToPlate();
    else if (act === "preset-save") savePreset();
    else if (act === "preset-load") loadPreset(Number(t.getAttribute("data-i")));
    else if (act === "preset-del") { presets.splice(Number(t.getAttribute("data-i")), 1); saveJson("gfshop.presets", presets); paintPresets(); }
    else if (act === "batch-del") { batch.splice(Number(t.getAttribute("data-i")), 1); paintBatch(); syncBar(); }
    else if (act === "reset-view") { view.yaw = 0.82; view.pitch = 0.55; sizeAndRender(); }
    else if (act === "close-dialog") closeDialog();
  }

  function onInput(e) {
    var t = e.target;
    if (t.id === "gf-search") { clearTimeout(searchTimer); searchTimer = setTimeout(paintList, 80); return; }
    if (t.id === "gf-height") { onHeightInput(); return; }
    if (t.id === "gf-bin-name") { plateAdd.name = t.value; return; }
    if (t.id === "gf-plate-h") { var hv = Number(t.value); if (hv >= 15 && hv <= 140) { plateAdd.height_mm = hv; syncPlateAdd(); } return; }
    if (t.id === "gf-cut") { onCutInput(); return; }
    if (t.id === "gf-split-at") { onShareInput(); return; }
    if (t.id === "gf-pattern") { if (L.INFILL.indexOf(t.value) >= 0) { settings.pattern = t.value; saveSettings(); syncBar(); } return; }
    if (t.id === "gf-pct") {
      var n = Math.round(Number(t.value));
      if (n >= 0 && n <= 100) { settings.pct = n; saveSettings(); var chip = document.getElementById("gf-infill-chip"); if (chip) chip.textContent = infillText(); }
      return;
    }
    if (t.id === "gf-fillet") { form.fillet_mm = L.round1(t.value); setText("gf-fillet-mm", form.fillet_mm + " mm"); updatePreview(); return; }
    if (t.id === "gf-ff") { form.floor_fillet_mm = L.round1(t.value); setText("gf-ff-mm", form.floor_fillet_mm + " mm"); updatePreview(); return; }
    if (t.id === "gf-wall") { var w = L.round1(t.value); if (w >= 0.8 && w <= 3) { form.wall_mm = w; setText("gf-adv-sum", "Advanced · lip " + (form.stacking_lip ? "on" : "off") + " · magnets " + (form.magnets ? "on" : "off") + " · wall " + w); updatePreview(); } return; }
    if (t.id === "gf-divt") { var d = L.round1(t.value); if (d >= 0.8 && d <= 3) { form.divider_mm = d; updatePreview(); } return; }
    if (t.id === "gf-x-h" || t.id === "gf-y-h") {
      clearLayout("Straight dividers replaced the pocket layout.");
      var axis = t.id === "gf-x-h" ? "x" : "y";
      var pct = Math.max(5, Math.min(100, Math.round(Number(t.value))));
      form[axis].height_pct = pct;
      (form[axis].positions || []).forEach(function (p) { p.height_pct = pct; });
      setText("gf-" + axis + "-hmm", L.dividerTopMm({ height_mm: form.height_mm, stacking_lip: form.stacking_lip }, pct) + " mm");
      if (form[axis].mode === "pos") paintPositions(axis);
      updatePreview();
      return;
    }
    if (t.getAttribute("data-pos")) {
      clearLayout("Straight dividers replaced the pocket layout.");
      var row = form[t.getAttribute("data-axis")];
      var i = Number(t.getAttribute("data-i"));
      var pos = Number(t.value);
      if (row && row.positions[i] && pos >= 0.05 && pos <= 0.95) { row.positions[i].pos = Math.round(pos * 1000) / 1000; updatePreview(); }
      return;
    }
    if (t.getAttribute("data-posh")) {
      clearLayout("Straight dividers replaced the pocket layout.");
      var row2 = form[t.getAttribute("data-axis")];
      var j = Number(t.getAttribute("data-i"));
      var hp = Math.round(Number(t.value));
      if (row2 && row2.positions[j] && hp >= 5 && hp <= 100) { row2.positions[j].height_pct = hp; updatePreview(); }
    }
  }

  function bumpGrid(axis, dir) {
    var key = axis === "y" ? "grid_y" : "grid_x";
    var max = L.gridMax(settings.printer);
    var next = form[key] + dir;
    if (next > max) { flash(settings.printer + " fits up to " + max + " cells."); return; }
    if (next < 1) return;
    form[key] = next;
    syncControls();
  }
  function bumpHeight(dir) {
    if (form.unit === "in") {
      var inches = Math.round((L.mmToIn(form.height_mm) + dir * 0.1) * 100) / 100;
      setHeightMm(L.inToMm(inches));
    } else setHeightMm(form.height_mm + dir);
    syncControls();
  }
  function setCount(axis, n) {
    clearLayout("Straight dividers replaced the pocket layout.");
    form[axis].mode = "count";
    form[axis].count = Math.max(0, Math.min(9, n));
    seedPositions(axis);
    if (form[axis].count === 0) form[axis].positions = [];
    syncControls();
  }
  function setMode(axis, mode) {
    clearLayout("Straight dividers replaced the pocket layout.");
    if (mode === "pos") {
      if (!form[axis].positions || !form[axis].positions.length) seedPositions(axis);
      form[axis].mode = "pos";
    } else {
      form[axis].mode = "count";
      form[axis].count = Math.max(0, Math.min(9, (form[axis].positions || []).length || form[axis].count));
    }
    syncControls();
  }
  function dividerCount() {
    var n = 0;
    ["x", "y"].forEach(function (axis) {
      n += form[axis].mode === "pos" ? (form[axis].positions || []).length : (form[axis].count > 0 ? 1 : 0);
    });
    return n;
  }
  function addPosition(axis) {
    clearLayout("Straight dividers replaced the pocket layout.");
    if ((form[axis].positions || []).length >= 9) { flash("Up to 9 positions on one axis."); return; }
    if (dividerCount() >= 16) { flash("params.dividers: up to 16"); return; }
    form[axis].mode = "pos";
    form[axis].positions = form[axis].positions || [];
    form[axis].positions.push({ pos: 0.5, height_pct: form[axis].height_pct });
    syncControls();
  }
  function removePosition(axis, i) {
    clearLayout("Straight dividers replaced the pocket layout.");
    form[axis].positions.splice(i, 1);
    if (!form[axis].positions.length) { form[axis].mode = "count"; form[axis].count = 0; }
    syncControls();
  }
  function toggleKey(key) {
    if (key !== "stacking_lip" && key !== "magnets") return;
    var prevLip = form.stacking_lip;
    form[key] = !form[key];
    if (key === "stacking_lip" && form.layout) {
      form.layout = L.refitLayout(form.layout, { height_mm: form.height_mm, stacking_lip: prevLip }, { height_mm: form.height_mm, stacking_lip: form.stacking_lip });
    }
    syncControls();
  }
  function applyPreset(id) {
    var layout = L.presetLayout(id, cavityNow());
    if (!layout) return;
    adoptLayout(layout);
  }
  function toggleCut(id) {
    if (!form.layout || !id) return;
    if (!cutMulti) {
      form.cutSel = [id];
      syncControls();
      return;
    }
    var sel = (form.cutSel || []).slice();
    var at = sel.indexOf(id);
    if (at >= 0) sel.splice(at, 1);
    else sel.push(id);
    form.cutSel = sel;
    syncControls();
  }
  function toggleAllCuts() {
    if (!form.layout) {
      adoptLayout(L.presetLayout("open", cavityNow()));
      flash("Open pocket is on. Pick a layout chip for more compartments.");
      return;
    }
    var ids = L.leafIds(form.layout);
    var all = ids.length && (form.cutSel || []).length === ids.length;
    form.cutSel = all ? [] : ids.slice();
    syncControls();
  }
  function splitSelected(axis) {
    if (!form.layout || (form.cutSel || []).length !== 1) { flash("Select one pocket to split."); return; }
    var result = L.splitLeaf(form.layout, form.cutSel[0], axis);
    if (!result.ok) { flash(result.error); return; }
    adoptLayout(result.layout, result.select);
  }
  function mergeSelected() {
    if (!form.layout || (form.cutSel || []).length !== 1) { flash("Select one pocket to merge."); return; }
    var result = L.mergeLeaf(form.layout, form.cutSel[0]);
    if (!result.ok) { flash(result.error); return; }
    adoptLayout(result.layout, result.select);
  }
  function bumpCut(dir) {
    var cuts = selectedCuts();
    if (!cuts.length) { flash("Select a pocket, or Select all."); return; }
    var step = cutUnit === "u" ? 7 : 1;
    applyCut(cuts[0] + dir * step);
  }
  function onCutInput() {
    var input = document.getElementById("gf-cut");
    if (!input) return;
    var n = Number(input.value);
    if (!isFinite(n)) return;
    applyCut(cutUnit === "u" ? n * 7 : n);
  }
  function onShareInput() {
    if (!form.layout || (form.cutSel || []).length !== 1) return;
    var slider = document.getElementById("gf-split-at");
    if (!slider) return;
    form.layout = L.setShare(form.layout, form.cutSel[0], Number(slider.value) / 100);
    setText("gf-split-pct", Math.round(Number(slider.value)) + "%");
    updatePreview();
  }
  function addBuiltToPlate() {
    var params = currentParams();
    var checked = L.validateParams(params, settings.printer);
    if (!checked.ok) { flash(checked.error); return; }
    var added = L.addPlateBin(plateBins, {
      grid_x: params.grid_x,
      grid_y: params.grid_y,
      height_mm: params.height_mm,
      divX: plateAdd.divX,
      divY: plateAdd.divY,
      layout: params.layout || null,
      twoTone: false
    }, settings.printer);
    if (!added.ok) { flash(added.error); return; }
    if (added.rotated) flash("Rotated to " + added.bin.grid_x + "×" + added.bin.grid_y + " to fit — same bin.");
    plateBins = added.bins;
    savePlate();
    paintPlate();
    flash("Added this bin to the plate.");
  }
  function keepCopy() {
    var checked = L.validateParams(currentParams(), settings.printer);
    if (!checked.ok) { flash(checked.error); return; }
    if (batch.length >= 24) { flash("Up to 25 at a time."); return; }
    batch.push({ params: checked.params, qty: buildQty, title: L.describeCustom(checked.params) });
    paintBatch();
    syncBar();
    flash("Kept. Tweak this copy, then add them together.");
  }
  function savePreset() {
    var checked = L.validateParams(currentParams(), settings.printer);
    if (!checked.ok) { flash(checked.error); return; }
    var nameInput = document.getElementById("gf-preset-name");
    var name = (nameInput && nameInput.value.trim()) || L.describeCustom(checked.params);
    presets.unshift({ id: String(Date.now()), name: name.slice(0, 60), params: checked.params });
    presets = presets.slice(0, 30);
    saveJson("gfshop.presets", presets);
    if (nameInput) nameInput.value = "";
    paintPresets();
    flash("Preset saved on this phone.");
  }
  function loadPreset(i) {
    var p = presets[i];
    if (!p || !p.params) return;
    form = L.paramsToForm(p.params, form.unit);
    clampGrids();
    syncControls();
    flash("Loaded " + (p.name || "preset") + ".");
  }
  function goto(step) {
    var btn = document.querySelector('#drawer-steps [data-step="' + step + '"]');
    if (btn) btn.click();
  }
  function cancelRequest(id) {
    bq({ action: "cancel", id: id }).then(function () {
      flash("Canceled.");
      return refreshQueue();
    }).catch(function (err) { flash(err.message); });
  }
  function retryRequest(id) {
    var r = null;
    requests.forEach(function (row) { if (row.id === id) r = row; });
    if (!r) return;
    var item = itemFromRequest(r);
    var err = L.validateJob(item);
    if (err) { flash(err); return; }
    sendItems([item]);
  }
  function closeDialog() {
    var dlg = document.getElementById("gf-picker");
    if (dlg && typeof dlg.close === "function" && dlg.open) dlg.close();
  }
  function onPickerClick(e) {
    var t = e.target.closest("[data-act]");
    if (!t) return;
    var act = t.getAttribute("data-act");
    if (act === "close-dialog") { editId = null; closeDialog(); paintPlate(); return; }
    if (act === "edit-grid") {
      var bin = editBin();
      if (!bin) return;
      var key = t.getAttribute("data-axis") === "y" ? "grid_y" : "grid_x";
      var patch = {};
      patch[key] = bin[key] + Number(t.getAttribute("data-dir"));
      if (patch[key] < 1) return;
      applyEdit(patch);
      return;
    }
    if (act === "edit-h") {
      var current = editBin();
      if (!current) return;
      var dir5 = Number(t.getAttribute("data-dir")) > 0 ? 1 : -1;
      var curH = Number(current.height_mm);
      applyEdit({ height_mm: Math.max(15, Math.min(140, dir5 > 0 ? Math.floor(curH / 5) * 5 + 5 : Math.ceil(curH / 5) * 5 - 5)) });
      return;
    }
    if (act === "edit-hchip") { applyEdit({ height_mm: Number(t.getAttribute("data-mm")) }); return; }
    if (act === "edit-div") {
      var piece = editBin();
      if (!piece) return;
      var which = t.getAttribute("data-axis") === "y" ? "divY" : "divX";
      var count = piece[which] + Number(t.getAttribute("data-dir"));
      if (count < 0) return;
      var next = {};
      next[which] = count;
      applyEdit(next);
      return;
    }
    if (act === "edit-tone") {
      var row = editBin();
      if (!row || settings.printer !== "U1") return;
      applyEdit({ twoTone: !row.twoTone });
      return;
    }
    if (act === "edit-delete") {
      var gone = editId;
      plateBins = plateBins.filter(function (b) { return b.id !== gone; });
      editId = null;
      savePlate();
      closeDialog();
      paintPlate();
      return;
    }
    if (t.getAttribute("data-act") === "choose-variant") {
      var entry = byId[t.getAttribute("data-id")];
      var variant = entry && entry.variants && entry.variants[Number(t.getAttribute("data-i"))];
      if (!entry || !variant) return;
      var c = choice(entry);
      c.variant = L.variantValue(entry, variant);
      c.label = L.variantLabel(entry, variant);
      document.querySelectorAll(".gf-card").forEach(function (card) {
        if (card.getAttribute("data-id") !== entry.id) return;
        var btn = card.querySelector("[data-act=open-variant]");
        if (btn) btn.textContent = c.label;
      });
      closeDialog();
    }
  }

  function svgPoint(svg, ev) {
    var rect = svg.getBoundingClientRect();
    var vb = svg.viewBox && svg.viewBox.baseVal;
    if (!rect.width || !vb) return null;
    return {
      x: vb.x + ((ev.clientX - rect.left) / rect.width) * vb.width,
      y: vb.y + ((ev.clientY - rect.top) / rect.height) * vb.height
    };
  }
  function onPointerDown(e) {
    var pvEl = e.target.closest && e.target.closest("#gf-bin-outline");
    if (pvEl && e.button !== 2) { e.preventDefault(); previewOrbit = { x: e.clientX, y: e.clientY, yaw: previewView.yaw, pitch: previewView.pitch };
      try { pvEl.setPointerCapture(e.pointerId); } catch (err) {} return; }
    var plateEl = e.target.closest && e.target.closest("#gf-plate");
    if (plateEl && plateZoom.scale > 1 && !(e.target.closest && e.target.closest("[data-plate-bin]")) && e.button !== 2) {
      e.preventDefault(); platePan = { x: e.clientX, y: e.clientY, cx: plateZoom.cx, cy: plateZoom.cy };
      try { plateEl.setPointerCapture(e.pointerId); } catch (err) {} return;
    }
    var binEl = e.target.closest && e.target.closest("[data-plate-bin]");
    if (binEl && e.button !== 2) {
      var svg = document.getElementById("gf-plate");
      var p = svgPoint(svg, e);
      var id = binEl.getAttribute("data-plate-bin");
      var bin = null;
      plateBins.forEach(function (row) { if (row.id === id) bin = row; });
      if (!svg || !p || !bin) return;
      e.preventDefault();
      platePointer = {
        id: id,
        px: e.clientX,
        py: e.clientY,
        p0: p,
        bin0: { x: bin.x, y: bin.y },
        dragged: false,
        held: false,
        timer: setTimeout(function () {
          if (!platePointer || platePointer.dragged) return;
          platePointer.held = true;
          openPlateEditor(id);
        }, 480)
      };
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
      return;
    }
    var h = e.target.closest && e.target.closest(".gf-handle");
    if (!h) {
      if (e.target.id === "gf-canvas") orbit = { x: e.clientX, y: e.clientY, yaw: view.yaw, pitch: view.pitch };
      return;
    }
    e.preventDefault();
    drag = { axis: h.getAttribute("data-axis"), i: Number(h.getAttribute("data-i")) };
  }
  function onPointerMove(e) {
    if (platePan) { var psvg = document.getElementById("gf-plate"); if (psvg) { var pr = psvg.getBoundingClientRect(); var bed2 = L.bedMm(settings.printer); var zsize2 = (bed2 + 16) / plateZoom.scale;
      plateZoom.cx = platePan.cx - (e.clientX - platePan.x) / pr.width * zsize2;
      plateZoom.cy = platePan.cy - (e.clientY - platePan.y) / pr.height * zsize2; paintPlate(); } return; }
    if (previewOrbit) { previewView.yaw = previewOrbit.yaw + (e.clientX - previewOrbit.x) * 0.014;
      previewView.pitch = Math.max(0.03, Math.min(1.54, previewOrbit.pitch + (e.clientY - previewOrbit.y) * 0.01));
      previewView.name = "orbit";
      document.querySelectorAll("[data-act='preview-view']").forEach(function(b){ b.setAttribute("aria-pressed","false"); });
      paintBinOutline(); return; }
    if (platePointer && !platePointer.held) {
      var dist = Math.hypot(e.clientX - platePointer.px, e.clientY - platePointer.py);
      if (dist > 10) {
        platePointer.dragged = true;
        clearTimeout(platePointer.timer);
      }
      if (platePointer.dragged) {
        var svg = document.getElementById("gf-plate");
        var p = svgPoint(svg, e);
        if (!p) return;
        var nx = platePointer.bin0.x + (p.x - platePointer.p0.x);
        var ny = platePointer.bin0.y - (p.y - platePointer.p0.y);
        var moved = L.tryMovePlateBin(plateBins, platePointer.id, nx, ny, settings.printer);
        if (moved.ok) {
          plateBins = moved.bins;
          paintPlate();
        }
      }
      return;
    }
    if (orbit && e.target && (e.target.id === "gf-canvas" || orbit)) {
      if (orbit && !drag) {
        view.yaw = orbit.yaw - (e.clientX - orbit.x) * 0.012;
        view.pitch = Math.max(0.35, Math.min(1.45, orbit.pitch + (e.clientY - orbit.y) * 0.008));
        sizeAndRender();
        return;
      }
    }
    if (!drag) return;
    var svg = document.getElementById("gf-top-svg");
    if (!svg) return;
    var p = svgPoint(svg, e);
    if (!p) return;
    var params = currentParams();
    var row = form[drag.axis];
    if (!row || !row.positions[drag.i]) return;
    var span = drag.axis === "x" ? L.outerMm(params.grid_x) : L.outerMm(params.grid_y);
    var pos = drag.axis === "x" ? p.x / span : 1 - p.y / span;
    pos = Math.max(0.05, Math.min(0.95, Math.round(pos * 100) / 100));
    row.positions[drag.i].pos = pos;
    var input = document.querySelector('[data-pos="1"][data-axis="' + drag.axis + '"][data-i="' + drag.i + '"]');
    if (input && document.activeElement !== input) input.value = pos.toFixed(2);
    updatePreview();
  }
  function onPointerUp() {
    platePan = null;
    if (platePointer) {
      clearTimeout(platePointer.timer);
      if (platePointer.dragged) savePlate();
      else if (!platePointer.held) { editId = platePointer.id; paintPlate(); syncPlateAdd(); }
      platePointer = null;
    }
    drag = null;
    orbit = null;
    previewOrbit = null;
  }

  function loadThree() {
    if (!threePromise) threePromise = import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js");
    return threePromise;
  }
  function schedule3d() {
    if (currentStep !== "build") return;
    cancelAnimationFrame(schedule3d.frame);
    schedule3d.frame = requestAnimationFrame(function () { ensure3d(); });
  }
  function ensure3d() {
    var canvas = document.getElementById("gf-canvas");
    if (!canvas) return;
    loadThree().then(function (THREE) {
      if (!renderer || renderer.domElement !== canvas) {
        renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0xd5dee6, 1);
        scene = new THREE.Scene();
        camera = new THREE.PerspectiveCamera(35, 1, 0.1, 2000);
        scene.add(new THREE.HemisphereLight(0xf7fbff, 0x9eb0c4, 1.15));
        var key = new THREE.DirectionalLight(0xffffff, 1.35);
        key.position.set(60, 120, 40);
        scene.add(key);
        var fill = new THREE.DirectionalLight(0xd5e6ff, 0.45);
        fill.position.set(-50, 30, -30);
        scene.add(fill);
        matMain = new THREE.MeshStandardMaterial({ color: 0x2f6fbe, roughness: 0.45, metalness: 0.05 });
        matPart = new THREE.MeshStandardMaterial({ color: 0x8eb6e6, roughness: 0.5, metalness: 0.04 });
        matMag = new THREE.MeshStandardMaterial({ color: 0x142033, roughness: 0.55, metalness: 0.25 });
        binGroup = new THREE.Group();
        scene.add(binGroup);
      }
      var note = document.getElementById("gf-3d-note");
      try {
        rebuildBin(THREE);
        if (note) note.hidden = true;
        sizeAndRender();
      } catch (err) {
        if (note) { note.hidden = false; note.textContent = "3D view did not load. Top and side views are below."; }
      }
    }).catch(function () {
      var note = document.getElementById("gf-3d-note");
      if (note) { note.hidden = false; note.textContent = "3D view did not load. Top and side views are below."; }
    });
  }
  function clearGroup(group) {
    for (var i = group.children.length - 1; i >= 0; i--) {
      var child = group.children[i];
      group.remove(child);
      if (child.geometry) child.geometry.dispose();
    }
  }
  function addBox(THREE, w, h, d, x, y, z, material) {
    if (w <= 0.05 || h <= 0.05 || d <= 0.05) return;
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material || matMain);
    mesh.position.set(x, y, z);
    binGroup.add(mesh);
  }
  function filletGeo(THREE, r, length) {
    var shape = new THREE.Shape();
    shape.moveTo(r, 0);
    shape.absarc(0, 0, r, 0, Math.PI / 2, false);
    shape.lineTo(0, 0);
    shape.closePath();
    var geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, curveSegments: 8 });
    geo.translate(0, 0, -length / 2);
    return geo;
  }
  function addFillet(THREE, r, length, x, y, z, rotY) {
    if (r < 0.2 || length < 0.5) return;
    var mesh = new THREE.Mesh(filletGeo(THREE, r, length), matMain);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY || 0;
    binGroup.add(mesh);
  }
  function addCompartmentMeshes(THREE, params, W, D, wall, divT, H) {
    var lip = params.stacking_lip === false ? 0 : L.LIP;
    var innerW = Math.max(0.2, W - 2 * wall);
    var innerD = Math.max(0.2, D - 2 * wall);
    var x0 = -W / 2 + wall;
    var z0 = -D / 2 + wall;
    var selected = {};
    (form.cutSel || []).forEach(function (id) { selected[id] = 1; });
    params.compartments.forEach(function (leaf) {
      var floorTop = H - lip - Number(leaf.cut_mm);
      var rise = floorTop - L.FLOOR;
      if (rise < 0.3) return;
      var xInset0 = leaf.x0 <= 0.004 ? 0 : divT / 2;
      var xInset1 = leaf.x1 >= 0.996 ? 0 : divT / 2;
      var zInset0 = leaf.y0 <= 0.004 ? 0 : divT / 2;
      var zInset1 = leaf.y1 >= 0.996 ? 0 : divT / 2;
      var w = (leaf.x1 - leaf.x0) * innerW - xInset0 - xInset1;
      var d = (leaf.y1 - leaf.y0) * innerD - zInset0 - zInset1;
      if (w < 0.3 || d < 0.3) return;
      var cx = x0 + leaf.x0 * innerW + xInset0 + w / 2;
      var cz = z0 + leaf.y0 * innerD + zInset0 + d / 2;
      addBox(THREE, w, rise, d, cx, L.FLOOR + rise / 2, cz, selected[leaf.id] ? matPart : matMain);
    });
    (params.walls || []).forEach(function (seg) {
      var h = H - lip - L.FLOOR;
      if (h < 0.3) return;
      if (seg.axis === "x") {
        var len = (seg.s1 - seg.s0) * innerD;
        var cx = x0 + seg.pos * innerW;
        var cz = z0 + ((seg.s0 + seg.s1) / 2) * innerD;
        addBox(THREE, divT, h, Math.max(0.2, len), cx, L.FLOOR + h / 2, cz, matMain);
      } else {
        var len2 = (seg.s1 - seg.s0) * innerW;
        var cx2 = x0 + ((seg.s0 + seg.s1) / 2) * innerW;
        var cz2 = z0 + seg.pos * innerD;
        addBox(THREE, Math.max(0.2, len2), h, divT, cx2, L.FLOOR + h / 2, cz2, matMain);
      }
    });
  }
  function rebuildBin(THREE) {
    if (!binGroup) return;
    clearGroup(binGroup);
    var params = currentParams();
    var W = L.outerMm(params.grid_x);
    var D = L.outerMm(params.grid_y);
    var H = Number(params.height_mm);
    var wall = Number(params.wall_mm);
    var divT = Number(params.divider_mm);
    var c = 3.75;
    var spanX = Math.max(0.2, W - 2 * c);
    var spanZ = Math.max(0.2, D - 2 * c);
    addBox(THREE, W, L.FLOOR, D, 0, L.FLOOR / 2, 0);
    addBox(THREE, wall, H, spanZ, -W / 2 + wall / 2, H / 2, 0);
    addBox(THREE, wall, H, spanZ, W / 2 - wall / 2, H / 2, 0);
    addBox(THREE, spanX, H, wall, 0, H / 2, -D / 2 + wall / 2);
    addBox(THREE, spanX, H, wall, 0, H / 2, D / 2 - wall / 2);
    [[-1, -1, Math.PI], [1, -1, Math.PI / 2], [1, 1, 0], [-1, 1, -Math.PI / 2]].forEach(function (corner) {
      var geo = new THREE.CylinderGeometry(c, c, H, 8, 1, false, 0, Math.PI / 2);
      var mesh = new THREE.Mesh(geo, matMain);
      mesh.rotation.y = corner[2];
      mesh.position.set(corner[0] * (W / 2 - c), H / 2, corner[1] * (D / 2 - c));
      binGroup.add(mesh);
    });
    if (params.stacking_lip) {
      var lipT = 2.2;
      var y = H - L.LIP / 2;
      addBox(THREE, lipT, L.LIP, D - 2 * wall, -W / 2 + wall + lipT / 2, y, 0);
      addBox(THREE, lipT, L.LIP, D - 2 * wall, W / 2 - wall - lipT / 2, y, 0);
      addBox(THREE, W - 2 * wall - 2 * lipT, L.LIP, lipT, 0, y, -D / 2 + wall + lipT / 2);
      addBox(THREE, W - 2 * wall - 2 * lipT, L.LIP, lipT, 0, y, D / 2 - wall - lipT / 2);
    }
    var fillet = Number(params.fillet_mm) || 0;
    var floorR = Math.min(Number(params.floor_fillet_mm) || 0, 6);
    if (floorR >= 0.2) {
      var innerW0 = W - 2 * wall;
      var innerD0 = D - 2 * wall;
      addFillet(THREE, floorR, innerD0, -W / 2 + wall, L.FLOOR, 0, 0);
      addFillet(THREE, floorR, innerD0, W / 2 - wall, L.FLOOR, 0, Math.PI);
      addFillet(THREE, floorR, innerW0, 0, L.FLOOR, -D / 2 + wall, -Math.PI / 2);
      addFillet(THREE, floorR, innerW0, 0, L.FLOOR, D / 2 - wall, Math.PI / 2);
    }
    if (params.compartments && params.compartments.length) {
      addCompartmentMeshes(THREE, params, W, D, wall, divT, H);
    } else L.expandedDividers(params).forEach(function (div) {
      var top = L.dividerTopMm(params, div.height_pct);
      var h = top - L.FLOOR;
      if (h < 0.3) return;
      var partial = div.height_pct < 99.5;
      var material = partial ? matPart : matMain;
      if (div.axis === "x") {
        var x = -W / 2 + div.pos * W;
        addBox(THREE, divT, h, Math.max(0.2, D - 2 * wall), x, L.FLOOR + h / 2, 0, material);
        var r = Math.min(fillet, h, 15);
        var len = Math.max(0.2, D - 2 * wall - 0.4);
        addFillet(THREE, r, len, x - divT / 2, L.FLOOR, 0, Math.PI);
        addFillet(THREE, r, len, x + divT / 2, L.FLOOR, 0, 0);
      } else {
        var z = -D / 2 + div.pos * D;
        addBox(THREE, Math.max(0.2, W - 2 * wall), h, divT, 0, L.FLOOR + h / 2, z, material);
        var r2 = Math.min(fillet, h, 15);
        var len2 = Math.max(0.2, W - 2 * wall - 0.4);
        addFillet(THREE, r2, len2, 0, L.FLOOR, z - divT / 2, Math.PI / 2);
        addFillet(THREE, r2, len2, 0, L.FLOOR, z + divT / 2, -Math.PI / 2);
      }
    });
    if (params.magnets) {
      var pitch = 42;
      for (var ix = 0; ix < params.grid_x; ix++) {
        for (var iy = 0; iy < params.grid_y; iy++) {
          [8, pitch - 8].forEach(function (dx) {
            [8, pitch - 8].forEach(function (dy) {
              var x = -W / 2 + 0.25 + ix * pitch + dx;
              var z = -D / 2 + 0.25 + iy * pitch + dy;
              var mesh = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.6, 8), matMag);
              mesh.position.set(x, L.FLOOR + 0.35, z);
              binGroup.add(mesh);
            });
          });
        }
      }
    }
  }
  function sizeAndRender() {
    if (!renderer || !camera || !scene) return;
    var canvas = renderer.domElement;
    var stage = canvas.parentElement;
    var w = (stage && stage.clientWidth) || canvas.clientWidth || 300;
    var h = (stage && stage.clientHeight) || canvas.clientHeight || 180;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    var params = currentParams();
    var span = Math.max(L.outerMm(params.grid_x), L.outerMm(params.grid_y), Number(params.height_mm));
    var radius = span * 1.9;
    var H = Number(params.height_mm);
    camera.position.set(
      radius * Math.sin(view.pitch) * Math.sin(view.yaw),
      radius * Math.cos(view.pitch) + H * 0.05,
      radius * Math.sin(view.pitch) * Math.cos(view.yaw)
    );
    camera.lookAt(0, H * 0.34, 0);
    renderer.render(scene, camera);
  }

  function catalogUrl() {
    var script = document.querySelector('script[src*="gf-shop.js"]');
    var ver = "";
    if (script && script.src) {
      var m = script.src.match(/[?&]v=(\d+)/);
      if (m) ver = m[1];
      return new URL("gridfinity/catalog.json" + (ver ? "?v=" + ver : ""), script.src).href;
    }
    return "gridfinity/catalog.json";
  }
  function loadCatalog() {
    var list = document.getElementById("gf-list");
    if (list && !entries.length) list.innerHTML = '<p class="gf-empty">Loading the shop…</p>';
    return fetch(catalogUrl()).then(function (r) {
      if (!r.ok) throw new Error("Shop list did not load (" + r.status + ")");
      return r.json();
    }).then(function (data) {
      if (!data || !Array.isArray(data.entries)) throw new Error("Shop list was not a catalog");
      entries = data.entries.filter(function (e) { return e && e.id && e.title; });
      byId = {};
      entries.forEach(function (e) { byId[e.id] = e; });
      catalogNote = data.generated_at || "";
      var toolBtn = document.querySelector('#gf-cats [data-cat="tool-holders"]');
      if (toolBtn) {
        var n = entries.filter(function (e) { return e.category === "tool-holders"; }).length;
        toolBtn.textContent = n ? "Tool holders " + n : "Tool holders";
      }
      paintList();
      paintQueue();
    }).catch(function (err) {
      var host = document.getElementById("gf-list");
      if (host) host.innerHTML = '<p class="gf-error">' + esc(err.message || "Shop list did not load") + '</p><button type="button" data-act="reload-catalog">Try again</button>';
    });
  }

  function show(step) {
    try {
      currentStep = step;
      var shop = document.getElementById("gf-shop");
      var build = document.getElementById("gf-build");
      var queue = document.getElementById("gf-queue");
      var capture = document.getElementById("gf-capture");
      if (shop) shop.hidden = step !== "shop";
      if (build) build.hidden = step !== "build";
      if (queue) queue.hidden = step !== "queue";
      if (capture) capture.hidden = step !== "capture";
      if (step === "capture") renderCapture();
      var fb = document.getElementById("gf-fallback");
      if (fb) fb.hidden = true;
      if (!builtShell) renderBuild();
      if (step === "shop") paintList();
      if (step === "build") {
        syncControls();
        requestAnimationFrame(function () { ensure3d(); sizeAndRender(); });
      }
      if (step === "queue" || step === "build") { paintQueue(); paintBinQueue(); }
      renderBar();
    } catch (err) {
      var fb2 = document.getElementById("gf-fallback");
      if (fb2) { fb2.hidden = false; fb2.textContent = err.message || "This section hit an error. Reload to try again."; }
    }
  }

  function init() {
    if (!document.getElementById("gf-root") || !L) return;
    loadSettings();
    loadBinQueue();
    var storedPlate = readJson("gfshop.plate", []);
    var cleanedPlate = L.sanitizePlate(storedPlate, settings.printer);
    plateBins = cleanedPlate.bins;
    if (cleanedPlate.dropped || cleanedPlate.strippedTone) savePlate();
    var ids = readJson("gfshop.requests", []);
    myIds = Array.isArray(ids) ? ids.filter(function (x) { return typeof x === "string"; }).slice(-200) : [];
    var stored = readJson("gfshop.presets", []);
    presets = Array.isArray(stored) ? stored.filter(function (p) { return p && typeof p === "object" && p.params && p.params.grid_x; }).slice(0, 30) : [];
    renderShopShell();
    renderBuild();
    renderQueueShell();
    var root = document.getElementById("gf-root");
    root.addEventListener("click", onClick);
    root.addEventListener("input", onInput);
    root.addEventListener("change", onInput);
    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("wheel", function (e) { if (e.target.closest && e.target.closest("#gf-plate")) { e.preventDefault(); plateZoom.scale = Math.max(1, Math.min(4, Math.round((plateZoom.scale + (e.deltaY < 0 ? 0.25 : -0.25)) * 100) / 100)); paintPlate(); } }, { passive: false });
    root.addEventListener("contextmenu", function (e) {
      if (e.target.closest && e.target.closest("#gf-plate")) e.preventDefault();
    });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    var dlg = document.getElementById("gf-picker");
    if (dlg) {
      dlg.addEventListener("click", onPickerClick);
      dlg.addEventListener("input", function (e) {
        if (e.target.id === "gf-var-search") filterVariantList();
        else onEditInput(e);
      });
      dlg.addEventListener("close", function () { editId = null; paintPlate(); });
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) { clearTimeout(pollTimer); return; }
      refreshQueue().then(schedulePoll, schedulePoll);
    });
    window.addEventListener("resize", function () { if (currentStep === "build") sizeAndRender(); });
    loadCatalog();
    refreshQueue().then(schedulePoll, schedulePoll);
  }

  try { init(); }
  catch (err) {
    var fb = document.getElementById("gf-fallback");
    if (fb) { fb.hidden = false; fb.textContent = err.message || "Shop could not start. Reload to try again."; }
  }

  window.GridfinityShop = { show: show };
})();
