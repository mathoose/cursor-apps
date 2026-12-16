/* Drawer planner. Layout is instant. STL and 3MF are built in the browser when asked. */
(function () {
  "use strict";

  var KEY = "printer-live-drawers-v1";
  var G = window.DrawerGeometry;
  var state = load();
  var HASH_STEPS = { view: 1, measure: 1, files: 1, list: 1, shop: 1, build: 1, queue: 1 };
  function hashStep() {
    var h = String((typeof location !== "undefined" && location.hash) || "").replace(/^#/, "");
    return HASH_STEPS[h] ? h : "";
  }
  var step = hashStep() || "view";
  var selection = null;
  var built = null;
  var previewCtl = null;
  var showJoints = false;
  var sheet = "";
  var pending = null;
  var selectedBin = null;
  var viewApi = null;
  var undoBins = null;
  if (!state.settings) state.settings = { hStep: 10 };
  var pendingAdd = null;
  function defaultBinU() { var u = state.settings && Number(state.settings.defaultBinU); return u >= 2 ? Math.round(u) : 0; }
  function binU(extra) { return (extra && extra.u) || defaultBinU() || 6; }

  function load() {
    try {
      var parsed = JSON.parse(localStorage.getItem(KEY) || "");
      if (parsed && Array.isArray(parsed.drawers) && parsed.drawers.length) {
        if (!Array.isArray(parsed.library)) parsed.library = [];
        parsed.drawers.forEach(function (drawer) {
          drawer.bins = (Array.isArray(drawer.bins) ? drawer.bins : []).filter(function (bin) { return bin && typeof bin === "object"; });
          drawer.bins.forEach(function (bin) { if (bin.z == null) bin.z = 0; });
        });
        return parsed;
      }
    } catch (e) { /* fresh */ }
    var first = blank("Drawer");
    return { version: 1, activeId: first.id, drawers: [first], library: [] };
  }
  function blank(name) {
    return {
      id: "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: name || "Drawer",
      width: 335,
      depth: 350,
      height: 80,
      clearance: 0.5,
      bed: "smaller",
      bedMargin: 5,
      align: "even",
      filler: "half",
      puzzleFit: 1,
      bins: [],
      printed: {}
    };
  }
  function save() {
    var payload = { version: 1, app: "printer-live", activeId: state.activeId, drawers: state.drawers, library: state.library || [], settings: state.settings || { hStep: 10 } };
    localStorage.setItem(KEY, JSON.stringify(payload));
  }
  function active() {
    for (var i = 0; i < state.drawers.length; i++) {
      if (state.drawers[i].id === state.activeId) return state.drawers[i];
    }
    state.activeId = state.drawers[0].id;
    return state.drawers[0];
  }
  function plan() { return G.planDrawer(active()); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function toast(text) {
    var el = document.getElementById("copy-toast");
    if (!el) {
      el = document.createElement("p");
      el.id = "copy-toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.hidden = false;
    el.textContent = text;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { el.hidden = true; }, 1600);
  }
  function copyText(text) {
    window.__copied = text;
    var finish = function () { toast("Copied"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(finish).catch(function () { fallbackCopy(text); finish(); });
    } else {
      fallbackCopy(text);
      finish();
    }
  }
  function fallbackCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    try { document.execCommand("copy"); } catch (e) { /* ignore */ }
    area.remove();
  }
  function download(name, data, type) {
    var blob = new Blob([data], { type: type || "application/octet-stream" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
  }
  function field(label, html) {
    return '<label class="field"><span>' + esc(label) + "</span>" + html + "</label>";
  }
  function num(name, value, stepSize, min) {
    return '<input name="' + name + '" type="number" inputmode="decimal" step="' + stepSize + '" min="' + min + '" value="' + esc(value) + '">';
  }

  function render() {
    var root = document.getElementById("drawer-body");
    var stage = document.getElementById("drawer-stage");
    if (!root || !stage || document.getElementById("panel-drawer").hidden) return;
    var drawer = active();
    var model = plan();
    document.querySelectorAll("#drawer-steps button").forEach(function (el) {
      el.setAttribute("aria-pressed", el.getAttribute("data-step") === step ? "true" : "false");
    });
    var viewing = step === "view";
    var gfStep = step === "shop" || step === "build" || step === "queue";
    stage.hidden = !viewing;
    root.hidden = viewing || gfStep;
    var gf = document.getElementById("gf-root");
    if (gf) gf.hidden = !gfStep;
    ["drawer-lwh", "bin-catalogue", "bin-bar"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.hidden = !viewing || (id === "bin-bar" && selectedBin == null);
    });
    if (viewing) {
      paintView(drawer, model);
      return;
    }
    if (gfStep) {
      try {
        if (window.GridfinityShop) window.GridfinityShop.show(step);
        else {
          var missing = document.getElementById("gf-fallback");
          if (missing) { missing.hidden = false; missing.textContent = "Shop script did not load. Reload to try again."; }
        }
      } catch (err) {
        var failed = document.getElementById("gf-fallback");
        if (failed) { failed.hidden = false; failed.textContent = err && err.message ? err.message : "This section hit an error. Reload to try again."; }
      }
      return;
    }
    if (step === "measure") root.innerHTML = measureHtml(drawer, model);
    else if (step === "files") root.innerHTML = filesHtml(drawer, model);
    else root.innerHTML = listHtml(drawer, model);
    if (step === "files" && built && built.drawerId === drawer.id) mountPreview(built.files[0]);
  }

  function libraryTypes() {
    return G.defaultLibrary().concat(state.library || []);
  }

  /* Two-tone is the style. Only opt-outs: no inner dividers / no two-tone. */
  var noDividers = localStorage.getItem("printer-bin-no-dividers") === "1";
  var noTwoTone = localStorage.getItem("printer-bin-no-two-tone") === "1";
  var TWO_TONE_URL = "https://makerworld.com/models/2205498";
  function styleLabel(){ return (noTwoTone ? "Plain" : "Two-tone") + (noDividers ? " · no dividers" : ""); }
  function estGrams(w,h){ return Math.round(8 + w*h*9); }
  function estMins(w,h){ return Math.round(estGrams(w,h)*2.2); }
  var CATALOGUE = [
    [1,1],[2,1],[1,2],[2,2],[3,1],[1,3],[2,3],[3,2],[3,3],[4,2],[2,4],[4,4],[6,4],[3,4]
  ];

  var OTHER_MODELS = [
    { id: "pred", name: "Gridfinity Storage Box by Pred", platform: "Printables", downloads: "58.8k downloads",
      url: "https://www.printables.com/model/543553-gridfinity-storage-box-by-pred-now-parametric",
      photo: "https://media.printables.com/media/prints/543553/images/4458653_d5337ae3-6bdd-4001-ad56-ae21b014991e/20230817_171603.jpg",
      note: "Lidded 5×4 case, 6U bins — representative layout",
      bins: [[0,0,2,2,6],[2,0,2,2,6],[4,0,1,2,6],[5,0,2,3,6],[0,2,2,1,6],[2,2,3,1,6],[0,3,3,2,6],[3,3,4,2,6]] },
    { id: "ultimate", name: "Ultimate Gridfinity Bins Collection", platform: "MakerWorld", downloads: "53.3k downloads",
      url: "https://makerworld.com/en/models/47599-ultimate-gridfinity-bins-collection-parametric",
      photo: "https://makerworld.bblmw.com/makerworld/model/USd2da6c53f14d3c/design/2024-05-10_2248a5197d557.jpg",
      note: "1×1–6×6 library, label tabs — representative mix",
      bins: [[0,0,1,1,3],[1,0,2,1,4],[3,0,2,2,6],[5,0,2,2,8],[0,1,1,2,5],[1,1,2,2,6],[0,3,3,2,6],[3,2,2,3,7],[5,2,2,3,5]] },
    { id: "scissors", name: "Gridfinity Scissor Bin 3×5", platform: "MakerWorld", downloads: "scissors · finger cutout", w:3, h:5,
      url: "https://makerworld.com/en/models/2261525-gridfinity-scissor-bin-3x5-bin-with-finger-cutout#profileId-2464209",
      note: "Flush-fit standard scissors, finger relief, stackable lip" },
    { id: "snapcap", name: "Snap-On Cap Bins (thin)", platform: "MakerWorld", downloads: "snap-on · 2u–11u", w:2, h:2,
      url: "https://makerworld.com/en/models/3782631-gridfinity-bins-snap-on-caps-for-label-makers",
      note: "Thin snap-on label cap, 1×1/1×2/2×2 from 2u (14mm) — thin drawers" },
    { id: "snapgrid", name: "Gridfinity × OpenGrid Snap Bins", platform: "MakerWorld", downloads: "snap-on sides", w:2, h:2,
      url: "https://makerworld.com/en/models/3336780-gridfinity-x-opengrid-customizable-bins",
      note: "Printed-in snaps, customizable size/compartments" },
    { id: "standard", name: "Standard Gridfinity Bin Set", platform: "MakerWorld", downloads: "46.8k downloads",
      url: "https://makerworld.com/en/models/889375-standard-gridfinity-bin-set#profileId-845480",
      photo: "https://makerworld.bblmw.com/makerworld/model/US12ff9b4267aae2/design/2024-12-17_5ffd04252a0ae.jpeg",
      note: "Single-plate bin set — representative layout",
      bins: [[0,0,2,2,6],[2,0,2,2,6],[4,0,3,2,6],[0,2,1,1,4],[1,2,3,1,4],[4,2,3,3,6],[0,3,2,2,6],[2,3,2,2,6]] },
    { id: "pin", name: "Gridfinity Boxes with Pin", platform: "MakerWorld", downloads: "41.2k downloads",
      url: "https://makerworld.com/en/models/440625-gridfinity-boxes-for-gridfinity-with-pin",
      photo: "https://makerworld.bblmw.com/makerworld/model/US7ea90424a085d/design/2024-04-23_9c6b2d5458df18.jpg",
      note: "Pin-locked, H0–H3 heights — representative mix",
      bins: [[0,0,2,2,6],[2,0,2,2,3],[4,0,2,2,9],[6,0,1,2,6],[0,2,3,2,6],[3,2,2,3,6],[5,2,2,3,3],[0,4,3,1,3]] }
  ];
  var popDetail = null;
  function openPopDetail(id) { popDetail = OTHER_MODELS.filter(function(m){return m.id===id;})[0] || null; sheet = popDetail ? "pop" : ""; render(); }
  function popHtml() {
    var m = popDetail; if (!m) return "";
    var w = m.w || 2, h = m.h || 2;
    return (m.photo ? '<img class="pop-detail-img" src="'+m.photo+'" alt="">' : '<div class="pop-detail-img pop-svg">'+footprint(w,h)+'</div>') +
      '<p class="note"><b>'+esc(m.name)+'</b> · '+esc(m.platform)+' · '+esc(m.downloads)+'</p><p class="meta">'+esc(m.note||"")+'</p>' +
      '<p class="meta">Drawer is a space map — this does not fill it. Place one footprint only if you want it mapped.</p>' +
      '<div class="row-actions"><a class="primary" target="_blank" rel="noopener" href="'+m.url+'">Open item ↗</a>' +
      '<button type="button" data-pop-place="'+m.id+'">Place '+w+'×'+h+' footprint</button></div>' +
      '<div class="row-actions"><span class="meta">Queue:</span><button type="button" data-pop-queue="p1p">P1P</button><button type="button" data-pop-queue="u1">U1</button><button type="button" data-pop-queue="any">Any</button>' +
      '<button type="button" data-pop-copy="1">Copy spec</button><button type="button" data-act="close-sheet">Close</button></div>';
  }
  function binSpec(bin, name) {
    return (name || "Gridfinity bin") + " " + bin.w + "×" + bin.h + " · H " + G.heightMm(bin) + "mm (" + bin.u + "u) · " + styleLabel() +
      " · ~" + estGrams(bin.w,bin.h) + "g · ~" + estMins(bin.w,bin.h) + "m · drawer " + active().width + "×" + active().depth + "×" + active().height + "mm";
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    var ta=document.createElement("textarea"); ta.value=t; document.body.appendChild(ta); ta.select();
    try{document.execCommand("copy");}catch(e){} ta.remove(); return Promise.resolve();
  }
  var SB_URL="https://ezdurvqypjrnwvnrcjor.supabase.co";
  var SB_ANON="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZHVydnF5cGpybnd2bnJjam9yIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1OTI2MjksImV4cCI6MjExMjE2ODYyOX0.HEJklwnl0R1Ch4Durl98HvCDJF_TTVF14NHlcf0LoBY";
  function queueBin(bin, name, target, url) {
    var spec = binSpec(bin, name) + (url ? " · " + url : "");
    var job = { plate_id:null, catalog_id:null, project:"Drawer map", title:spec,
      file_name:"drawer-bin-"+bin.w+"x"+bin.h+"-"+bin.u+"u-"+Date.now()+".spec" };
    job.job_key = "file:" + job.file_name;
    function local() {
      var q; try{ q=JSON.parse(localStorage.getItem("printer-live-queue-v1")||"null"); }catch(e){}
      if(!q||typeof q!=="object") q={p1p:[],u1:[],any:[]};
      ["p1p","u1","any"].forEach(function(k){ if(!Array.isArray(q[k])) q[k]=[]; });
      q[target].push({id:job.file_name, note:spec});
      localStorage.setItem("printer-live-queue-v1", JSON.stringify(q));
      toast("Queued for "+target.toUpperCase()+" (phone-only — online queue unreachable)");
    }
    if (!window.fetch) { local(); return; }
    fetch(SB_URL+"/rest/v1/rpc/queue_add",{method:"POST",headers:{apikey:SB_ANON,Authorization:"Bearer "+SB_ANON,"Content-Type":"application/json"},
      body:JSON.stringify({p_jobs:[job],p_target:target})}).then(function(r){
        if(!r.ok) throw new Error(r.status);
        toast("Queued for "+target.toUpperCase()+" — grokbot can claim it");
      }).catch(local);
  }
  function syncLwh(drawer) {
    [["lwh-l", drawer.width], ["lwh-w", drawer.depth], ["lwh-h", drawer.height]].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el && document.activeElement !== el) el.value = pair[1];
    });
  }
  function footprint(w, h) {
    var cells = "";
    for (var i = 0; i < w * h; i++) cells += "<i></i>";
    return '<span class="bin-pic" style="grid-template-columns:repeat(' + w + ',1fr);aspect-ratio:' + w + "/" + h + '">' + cells + "</span>";
  }
  function paintCatalogue() {
    var el = document.getElementById("bin-catalogue");
    if (!el) return;
    var tiles = CATALOGUE.map(function (size) {
      return '<button type="button" class="bin-tile" data-cat="' + size[0] + "x" + size[1] + '">' +
        footprint(size[0], size[1]) + "<b>" + size[0] + "×" + size[1] + "</b><small>" +
        (size[0] * G.PITCH) + "×" + (size[1] * G.PITCH) + " · ~" + estGrams(size[0],size[1]) + "g · ~" + estMins(size[0],size[1]) + "m</small></button>";
    }).join("");
    var custom = (state.library || []).map(function (type) {
      return '<button type="button" class="bin-tile" data-cat-type="' + esc(type.id) + '">' +
        footprint(type.w, type.h) + "<b>" + esc(type.name) + "</b><small>" + type.w + "×" + type.h + "</small></button>";
    }).join("");
    var styleRow = '<div class="style-row" role="group" aria-label="Bin style"><span class="style-chip">Two-tone</span>' +
      '<button type="button" data-toggle="no-dividers" aria-pressed="'+noDividers+'">No inner dividers</button>' +
      '<button type="button" data-toggle="no-two-tone" aria-pressed="'+noTwoTone+'">No two-tone</button>' +
      '<a target="_blank" rel="noopener" href="'+TWO_TONE_URL+'">MakerWorld</a></div>';
    var popular = '<p class="cat-head">Gridfinity list — tap for detail (never fills drawer) · ↗ opens item</p><div class="pop-row">' + OTHER_MODELS.map(function(m){
      var pic = m.photo ? '<img src="'+m.photo+'" alt="" loading="lazy">' : '<span class="pop-svg">'+footprint(m.w||2,m.h||2)+'</span>';
      return '<div class="pop-card"><button type="button" class="pop-add" data-pop="'+m.id+'" aria-label="Details '+esc(m.name)+'">'+pic+'<b>'+esc(m.name)+'</b><small>'+esc(m.platform)+' · '+esc(m.downloads)+'</small></button><a class="pop-link" target="_blank" rel="noopener" href="'+m.url+'" aria-label="Open '+esc(m.name)+' on '+esc(m.platform)+'">↗</a></div>';
    }).join("") + '</div>';
    el.innerHTML = popular + styleRow +
      '<p class="cat-head">Bins — tap to add · height ' + (binU()*G.UNIT) + 'mm (' + binU() + 'u) <button type="button" class="def-h" data-def-height="1">✎ default</button> · est. g/time</p><div class="cat-grid">' + tiles + custom +
      '<button type="button" class="bin-tile" data-cat-custom="1"><span class="bin-pic bin-pic-plus">+</span><b>Custom</b><small>new size</small></button></div>';
  }
  function paintModelPreview() {}
  function paintBinBar(drawer) {
    var el = document.getElementById("bin-bar");
    var badge = document.getElementById("bin-height-badge");
    if (!el) return;
    var bin = selectedBin != null ? (drawer.bins || [])[selectedBin] : null;
    if (!bin) { el.hidden = true; el.innerHTML = ""; if (badge) badge.hidden = true; return; }
    el.hidden = false;
    var hmm = G.heightMm(bin), step = (state.settings && state.settings.hStep) || 10;
    if (badge) {
      badge.hidden = false;
      badge.innerHTML = "<small>BIN HEIGHT</small><b>" + hmm + " mm</b><span>" + bin.w + "×" + bin.h + " · " + bin.u + "u</span>";
    }
    el.innerHTML =
      '<div class="bin-compact"><div class="bin-crow"><b class="bin-cinfo">' + bin.w + "×" + bin.h + ' · H ' + hmm + "mm (" + bin.u + 'u)</b>' +
      '<button type="button" data-bar="left" aria-label="Move left">←</button><button type="button" data-bar="up" aria-label="Move back">↑</button><button type="button" data-bar="down" aria-label="Move forward">↓</button><button type="button" data-bar="right" aria-label="Move right">→</button>' +
      '<button type="button" data-bar="rotate" aria-label="Rotate">⟳</button><button type="button" data-bar="stack" aria-label="Stack on top">⬆</button><button type="button" data-bar="duplicate">Copy</button><button type="button" data-bar="edit">Edit</button><button type="button" data-bar="delete" aria-label="Delete">🗑</button>' +
      '<button type="button" class="bar-x" data-bar="close" aria-label="Deselect bin">✕</button></div>' +
      '<div class="bin-crow"><button type="button" data-bar="shorter">H−</button><label class="h-type"><input id="bin-h-input" type="number" inputmode="decimal" min="14" step="1" value="' + hmm + '" aria-label="Bin height mm">mm</label><button type="button" data-bar="taller">H+</button>' +
      '<span class="adj-label">L' + bin.w + '</span><button type="button" data-bar="l-minus">L−</button><button type="button" data-bar="l-plus">L+</button>' +
      '<span class="adj-label">W' + bin.h + '</span><button type="button" data-bar="w-minus">W−</button><button type="button" data-bar="w-plus">W+</button>' +
      '</div><div class="bin-crow bin-queue"><span class="adj-label">Queue</span><button type="button" data-bar="queue-p1p">P1P</button><button type="button" data-bar="queue-u1">U1</button><button type="button" data-bar="queue-any">Any</button><button type="button" data-bar="copy-spec">Copy spec</button><label class="h-type">step<input id="h-step-input" type="number" inputmode="decimal" min="1" step="1" value="' + step + '" aria-label="Height step mm"></label></div></div>';
  }
  function tryPlace(draft, ignore) {
    return G.placeBin(plan(), active().bins, draft, ignore || null);
  }
  function addBin(w, h, extra) {
    var drawer = active();
    if (!(extra && extra.u) && (!defaultBinU() || !(drawer.bins || []).length) && !(extra && extra.heightAsked)) {
      pendingAdd = { w: w, h: h, extra: extra || {} };
      sheet = "height-first"; render(); return;
    }
    var model = plan();
    var cells = G.fullCells(model);
    var maxX = 0, maxY = 0;
    cells.forEach(function (c) {
      maxX = Math.max(maxX, G.cellIndexX(model, c));
      maxY = Math.max(maxY, G.cellIndexY(model, c));
    });
    for (var y = 0; y <= maxY; y++) {
      for (var x = 0; x <= maxX; x++) {
        var draft = Object.assign({ x: x, y: y, w: w, h: h, u: binU(extra), z: 0, divX: 0, divY: 0, label: false, scoop: false, snap: false }, extra || {});
        var placed = tryPlace(draft, null);
        if (placed.ok) {
          drawer.bins.push(placed.bin);
          selectedBin = drawer.bins.length - 1;
          pending = null; sheet = ""; built = null;
          save(); render();
          toast(w + "×" + h + " added — arrows move it");
          return;
        }
      }
    }
    pending = Object.assign({ name: w + "×" + h, w: w, h: h, u: binU(extra), divX: 0, divY: 0 }, extra || {});
    toast("No free " + w + "×" + h + " spot — tap a bin to stack, or clear space");
    render();
  }
  function moveSelected(dx, dy) {
    var drawer = active();
    var bin = drawer.bins[selectedBin];
    if (!bin) return;
    var draft = Object.assign({}, bin, { x: bin.x + dx, y: bin.y + dy, snap: false });
    var placed = tryPlace(draft, bin);
    if (!placed.ok) { toast(placed.warning); return; }
    drawer.bins[selectedBin] = placed.bin;
    built = null; save(); render();
  }
  function paintView(drawer, model) {
    var stacked = (drawer.bins || []).filter(function (bin) { return (bin.z || 0) > 0; }).length;
    var status = document.getElementById("drawer-status");
    var warn = document.getElementById("drawer-warn");
    if (status) {
      status.textContent = model.ok
        ? model.pieces.length + " plates · " + (drawer.bins || []).length + " bins · " + stacked + " stacked"
        : model.errors[0];
    }
    var overflow = "";
    if (model.ok) {
      (drawer.bins || []).forEach(function (bin) {
        if ((bin.z || 0) + bin.u > model.maxUnits) overflow = "A stack is taller than the " + drawer.height + " mm drawer.";
      });
    }
    if (pending) overflow = overflow || ("Tap the drawer to place " + pending.w + "×" + pending.h + " · " + pending.u + "u");
    if (warn) {
      warn.hidden = !overflow;
      warn.textContent = overflow;
    }
    syncLwh(drawer);
    paintCatalogue();
    paintModelPreview();
    paintBinBar(drawer);
    paintSheet(drawer, model);
    ensureView(drawer, model);
  }

  function paintSheet(drawer, model) {
    var el = document.getElementById("drawer-sheet");
    if (!el) return;
    var backdrop = document.getElementById("drawer-backdrop");
    if (!sheet) {
      el.hidden = true;
      el.innerHTML = "";
      if (backdrop) backdrop.hidden = true;
      return;
    }
    el.hidden = false;
    if (backdrop) backdrop.hidden = false;
    var inner = "";
    if (sheet === "library") inner = libraryHtml();
    else if (sheet === "height") inner = heightHtml();
    else if (sheet === "height-first") inner = heightFirstHtml();
    else if (sheet === "custom") inner = customHtml();
    else if (sheet === "edit") inner = editHtml(drawer, model);
    else if (sheet === "pop") inner = popHtml();
    el.innerHTML = '<div class="sheet-head"><b>' +
      (sheet === "edit" ? "Edit bin" : sheet === "custom" ? "Custom bin" : sheet === "height-first" ? "Bin height first" : sheet === "pop" ? "Gridfinity bin" : "Add bin") +
      '</b><button type="button" class="sheet-x" data-act="close-sheet" aria-label="Close">✕</button></div>' + inner;
  }

  function libraryHtml() {
    var buttons = libraryTypes().map(function (type) {
      return '<button type="button" data-type="' + esc(type.id) + '">' + esc(type.name) + "<small> " + esc(type.mm || (type.w + "×" + type.h)) + "</small></button>";
    }).join("");
    return '<p class="note">Pick a footprint, then set the height.</p><div class="palette">' + buttons +
      '<button type="button" data-act="custom">+</button></div><div class="row-actions"><button type="button" data-act="close-sheet">Close</button></div>';
  }

  function heightHtml() {
    var mm = (pending && pending.u ? pending.u : 6) * G.UNIT;
    return '<p class="note">' + esc(pending.name || "Bin") + " · how tall?</p>" +
      field("Units (7 mm)", num("units", pending.u || 6, "1", "2")) +
      '<p class="meta" id="height-mm">' + mm + " mm</p>" +
      '<div class="row-actions"><button type="button" class="primary" data-act="confirm-height">Place</button><button type="button" data-act="close-sheet">Cancel</button></div>';
  }

  function heightFirstHtml() {
    var u = binU(pendingAdd && pendingAdd.extra);
    var what = pendingAdd ? (pendingAdd.w + "×" + pendingAdd.h + " bin") : "New drawer bins";
    return '<p class="note">' + what + ' — how tall first?</p>' +
      field("Height mm", '<input name="hf-mm" type="number" inputmode="decimal" min="14" step="1" value="' + (u * G.UNIT) + '">') +
      '<p class="meta" id="hf-u">' + u + 'u · drawer is ' + active().height + 'mm tall (max ' + (active().height - 5) + 'mm)</p>' +
      '<label class="check"><input type="checkbox" name="hf-default" checked><span>Make default height</span></label>' +
      '<div class="row-actions"><button type="button" class="primary" data-act="confirm-height-first">' + (pendingAdd ? "Add bin" : "Use height") + '</button><button type="button" data-act="close-sheet">Cancel</button></div>';
  }
  function customHtml() {
    return '<p class="note">New bin type</p><div class="grid-2">' +
      field("Name", '<input name="type-name" value="Custom">') +
      field("Length cells", num("type-w", 2, "1", "1")) +
      field("Width cells", num("type-h", 1, "1", "1")) +
      field("Default height units", num("type-u", 6, "1", "2")) +
      field("Dividers X", num("type-dx", 0, "1", "0")) +
      field("Dividers Y", num("type-dy", 0, "1", "0")) +
      "</div>" +
      '<label class="check"><input type="checkbox" name="type-label"><span>Label tab</span></label>' +
      '<label class="check"><input type="checkbox" name="type-scoop"><span>Front scoop</span></label>' +
      '<div class="row-actions"><button type="button" class="primary" data-act="save-type">Save type</button><button type="button" data-act="close-sheet">Cancel</button></div>';
  }

  function editHtml(drawer) {
    var bin = drawer.bins[selectedBin];
    if (!bin) return "";
    return '<p class="note">Edit bin · ' + ((bin.z || 0) * G.UNIT) + " mm off the plate</p><div class=\"grid-2\">" +
      field("Length cells", num("edit-w", bin.w, "1", "1")) +
      field("Width cells", num("edit-h", bin.h, "1", "1")) +
      field("Height units", num("edit-u", bin.u, "1", "2")) +
      field("Dividers X", num("edit-dx", bin.divX || 0, "1", "0")) +
      field("Dividers Y", num("edit-dy", bin.divY || 0, "1", "0")) +
      "</div>" +
      '<p class="meta" id="edit-mm">' + (bin.u * G.UNIT) + " mm tall</p>" +
      '<label class="check"><input type="checkbox" name="edit-label"' + (bin.label ? " checked" : "") + '><span>Label tab</span></label>' +
      '<label class="check"><input type="checkbox" name="edit-scoop"' + (bin.scoop ? " checked" : "") + '><span>Front scoop</span></label>' +
      '<div class="row-actions"><button type="button" class="primary" data-act="save-edit">Save</button><button type="button" data-act="duplicate">Duplicate</button><button type="button" data-act="delete-bin">Delete</button><button type="button" data-act="close-sheet">Close</button></div>';
  }

  function ensureView(drawer, model) {
    var canvas = document.getElementById("drawer-canvas");
    if (!canvas) return;
    var opts = { bins: drawer.bins || [], showJoints: showJoints, selected: selectedBin, resetCamera: false };
    if (viewApi) {
      viewApi.update(model, opts);
      return;
    }
    if (viewApi === 0) return;
    viewApi = 0;
    import("./drawer-view.mjs").then(function (mod) {
      viewApi = mod.createDrawerView(canvas, { onPick: onPick });
      opts.resetCamera = true;
      viewApi.update(plan(), opts);
    }).catch(function () {
      viewApi = null;
      toast("3D view could not load");
    });
  }

  function onPick(hit) {
    var drawer = active();
    var model = plan();
    if (!hit) return;
    if (pending && (hit.kind === "cell" || hit.kind === "bin")) {
      var origin = hit.kind === "bin" ? drawer.bins[hit.index] : hit;
      var draft = {
        x: origin.x, y: origin.y, w: pending.w, h: pending.h, u: pending.u,
        divX: pending.divX || 0, divY: pending.divY || 0,
        label: !!pending.label, scoop: !!pending.scoop, typeId: pending.typeId || "", snap: true
      };
      var placed = G.placeBin(model, drawer.bins, draft, null);
      if (!placed.ok) { toast(placed.warning); return; }
      drawer.bins.push(placed.bin);
      selectedBin = drawer.bins.length - 1;
      pending = null;
      sheet = "";
      built = null;
      save();
      if (placed.warning) toast(placed.warning);
      render();
      return;
    }
    if (hit.kind === "bin") {
      selectedBin = hit.index;
      sheet = "";
      render();
    } else if (hit.kind === "cell") {
      selectedBin = null;
      render();
    }
  }

  function measureHtml(drawer, model) {
    var options = state.drawers.map(function (item) {
      return '<option value="' + esc(item.id) + '"' + (item.id === drawer.id ? " selected" : "") + ">" + esc(item.name) + "</option>";
    }).join("");
    var summary = model.ok
      ? '<p class="note">Plate ' + model.plate.w + " × " + model.plate.d + " mm · " + model.pieces.length + " pieces · up to " + model.maxUnits + " units tall.</p>"
      : '<p class="note">' + esc(model.errors.join(" ")) + "</p>";
    return (
      field("Saved drawers", '<select name="which">' + options + "</select>") +
      '<div class="row-actions"><button type="button" data-act="new">New drawer</button><button type="button" data-act="delete">Delete</button></div>' +
      field("Name", '<input name="name" value="' + esc(drawer.name) + '">') +
      '<div class="grid-2">' +
      field("Width mm", num("width", drawer.width, "1", "42")) +
      field("Depth mm", num("depth", drawer.depth, "1", "42")) +
      field("Height mm", num("height", drawer.height, "1", "7")) +
      field("Clearance mm / side", num("clearance", drawer.clearance, "0.1", "0")) +
      "</div>" +
      field("Bed", '<select name="bed"><option value="smaller"' + sel(drawer.bed, "smaller") + '>Smaller · P1P 256</option><option value="p1p"' + sel(drawer.bed, "p1p") + '>Bambu P1P 256</option><option value="u1"' + sel(drawer.bed, "u1") + '>Snapmaker U1 270</option></select>') +
      '<div class="grid-2">' +
      field("Bed margin mm", num("bedMargin", drawer.bedMargin, "1", "0")) +
      field("Connector fit", num("puzzleFit", drawer.puzzleFit, "0.1", "0")) +
      "</div>" +
      field("Leftover", '<select name="align"><option value="even"' + sel(drawer.align, "even") + '>Split evenly</option><option value="side"' + sel(drawer.align, "side") + '>Pad one side</option></select>') +
      summary +
      '<div class="row-actions"><button type="button" class="primary" data-act="export-json">Export JSON</button><button type="button" data-act="import-json">Import JSON</button></div>' +
      '<input id="drawer-import" type="file" accept="application/json,.json" hidden>' +
      '<p class="note">Fit 1 is GridFlock’s tight intersection puzzle. 0 is the loose pair. The plate is the drawer minus clearance, on the 42 mm grid.</p>'
    );
  }
  function sel(value, want) { return value === want ? " selected" : ""; }

  function platesHtml(drawer, model) {
    if (!model.ok) return '<p class="note">' + esc(model.errors.join(" ")) + "</p>";
    var colors = ["#1a4a55", "#3a3a18", "#14301f", "#3a2430", "#1c3050", "#303018"];
    var svg = diagram(model, colors, false);
    var rows = model.pieces.map(function (piece) {
      var extent = G.pieceExtent(piece, drawer.puzzleFit);
      var fit = G.printerFit(extent, drawer.bedMargin);
      return "<p class=\"meta\">" + esc(piece.id) + " · " + piece.w + " × " + piece.d + " mm · prints " + extent.w.toFixed(1) + " × " + extent.d.toFixed(1) + " · " + esc(fit.text) + "</p>";
    }).join("");
    return svg + rows +
      '<p class="note">Connectors are GridFlock’s intersection puzzle, at cell corners. Credit: <a href="https://github.com/yawkat/GridFlock" target="_blank" rel="noopener">GridFlock</a> by Jonas Konrad, MIT / CC BY 4.0. MakerWorld parametric model: <a href="https://makerworld.com/en/models/3270233-gridflock-lightweight-lockable-gridfinity-plates" target="_blank" rel="noopener">GridFlock plates</a>. Bed reserve is GridFlock’s 3.5 mm plus your margin. U1 bed is 270 mm.</p>';
  }

  function diagram(model, colors, bins) {
    var pad = 8;
    var w = model.plate.w;
    var d = model.plate.d;
    var parts = ['<svg class="diagram" viewBox="' + (-pad) + " " + (-pad) + " " + (w + pad * 2) + " " + (d + pad * 2) + '" role="img" aria-label="Drawer plate layout">'];
    parts.push('<rect x="0" y="0" width="' + w + '" height="' + d + '" fill="#070b10" stroke="#3ef0ff" stroke-width="1"/>');
    model.pieces.forEach(function (piece, index) {
      var y = d - piece.y - piece.d;
      parts.push('<rect x="' + piece.x + '" y="' + y + '" width="' + piece.w + '" height="' + piece.d + '" fill="' + colors[index % colors.length] + '" stroke="#9af6ff" stroke-width="1.2"/>');
      connectorsOf(piece, model.config.puzzleFit).forEach(function (conn) {
        var grown = growPoly(conn.points, 3.2);
        var pts = grown.map(function (p) {
          var px = piece.x + piece.w / 2 + p[0];
          var py = d - (piece.y + piece.d / 2 + p[1]);
          return px.toFixed(2) + "," + py.toFixed(2);
        }).join(" ");
        parts.push('<polygon points="' + pts + '" fill="' + (conn.role === "male" ? "#ffb020" : "none") + '" stroke="#ffb020" stroke-width="0.8"/>');
      });
      parts.push('<text x="' + (piece.x + piece.w / 2) + '" y="' + (y + piece.d / 2) + '" fill="#e8f7fb" font-size="14" text-anchor="middle" dominant-baseline="middle">' + esc(piece.id) + "</text>");
    });
    if (bins) {
      G.fullCells(model).forEach(function (cell) {
        var xIndex = G.cellIndexX(model, cell);
        var yIndex = G.cellIndexY(model, cell);
        var y = d - cell.y - cell.d;
        parts.push('<rect data-x="' + xIndex + '" data-y="' + yIndex + '" x="' + cell.x + '" y="' + y + '" width="' + cell.w + '" height="' + cell.d + '" fill="rgba(62,240,255,0.04)" stroke="rgba(62,240,255,0.35)"/>');
      });
      (active().bins || []).forEach(function (bin, index) {
        var rect = binRect(model, bin);
        if (!rect) return;
        var y = d - rect.y - rect.d;
        parts.push('<rect data-bin="' + index + '" x="' + rect.x + '" y="' + y + '" width="' + rect.w + '" height="' + rect.d + '" fill="rgba(255,176,32,0.28)" stroke="#ffb020" stroke-width="1.4"/>');
      });
      if (selection && selection.w) {
        var ghost = binRect(model, selection);
        if (ghost) {
          var gy = d - ghost.y - ghost.d;
          parts.push('<rect x="' + ghost.x + '" y="' + gy + '" width="' + ghost.w + '" height="' + ghost.d + '" fill="none" stroke="#7dffa8" stroke-width="1.6" stroke-dasharray="3 2"/>');
        }
      }
    }
    parts.push("</svg>");
    return parts.join("");
  }

  function connectorsOf(piece, fit) { return G.connectorsFor(piece, fit); }
  function growPoly(points, scale) {
    var cx = 0;
    var cy = 0;
    points.forEach(function (p) { cx += p[0]; cy += p[1]; });
    cx /= points.length;
    cy /= points.length;
    return points.map(function (p) { return [cx + (p[0] - cx) * scale, cy + (p[1] - cy) * scale]; });
  }

  function binRect(model, bin) {
    var cells = G.fullCells(model).filter(function (cell) {
      var x = G.cellIndexX(model, cell);
      var y = G.cellIndexY(model, cell);
      return x >= bin.x && x < bin.x + bin.w && y >= bin.y && y < bin.y + bin.h;
    });
    if (!cells.length) return null;
    var x0 = Math.min.apply(null, cells.map(function (c) { return c.x; }));
    var y0 = Math.min.apply(null, cells.map(function (c) { return c.y; }));
    var x1 = Math.max.apply(null, cells.map(function (c) { return c.x + c.w; }));
    var y1 = Math.max.apply(null, cells.map(function (c) { return c.y + c.d; }));
    return { x: x0, y: y0, w: x1 - x0, d: y1 - y0 };
  }

  function binsHtml(drawer, model) {
    if (!model.ok) return '<p class="note">' + esc(model.errors.join(" ")) + "</p>";
    var editing = selection && selection.edit != null ? drawer.bins[selection.edit] : null;
    var draft = editing || selection || { x: 0, y: 0, w: 2, h: 1, u: 6, divX: 0, divY: 0, label: false, scoop: false };
    var placed = (drawer.bins || []).map(function (bin, index) {
      return '<p class="meta">' + esc(G.binFileStem(bin)) + ' <button type="button" data-edit="' + index + '">Edit</button></p>';
    }).join("");
    return diagram(model, ["#102028"], true) +
      '<div id="bin-list">' + (placed || '<p class="note">No bins yet.</p>') + "</div>" +
      '<p class="note">Drag a rectangle on the full cells. Bins cannot overlap. Height is in 7 mm units, up to ' + model.maxUnits + ".</p>" +
      '<div class="grid-2">' +
      field("Height units", num("u", draft.u || 6, "1", "2")) +
      field("Dividers X", num("divX", draft.divX || 0, "1", "0")) +
      field("Dividers Y", num("divY", draft.divY || 0, "1", "0")) +
      "</div>" +
      '<label class="check"><input type="checkbox" name="label"' + (draft.label ? " checked" : "") + '><span>Label tab</span></label>' +
      '<label class="check"><input type="checkbox" name="scoop"' + (draft.scoop ? " checked" : "") + '><span>Front scoop</span></label>' +
      '<div class="row-actions"><button type="button" class="primary" data-act="save-bin">' + (editing ? "Update bin" : "Add bin") + '</button>' +
      (editing ? '<button type="button" data-act="delete-bin">Delete bin</button>' : "") + "</div>";
  }

  function filesHtml(drawer, model) {
    if (!model.ok) return '<p class="note">' + esc(model.errors.join(" ")) + "</p>";
    var files = built && built.drawerId === drawer.id ? built.files : [];
    var options = files.map(function (file, index) {
      return '<option value="' + index + '">' + esc(file.name) + "</option>";
    }).join("");
    var rows = files.map(function (file) {
      return '<div class="row-actions"><button type="button" data-dl="' + esc(file.name) + '">' + esc(file.name) + " · " + file.qty + "</button></div>";
    }).join("");
    return '<p class="note" id="file-status">' + (files.length ? files.length + " files ready." : "Generate STL and 3MF in the browser.") + "</p>" +
      '<div class="row-actions"><button type="button" class="primary" data-act="generate">Generate files</button></div>' +
      (files.length ? '<canvas id="preview"></canvas>' + field("Preview", '<select name="preview">' + options + "</select>") + rows +
        '<div class="row-actions"><button type="button" data-act="zip">Download zip</button><button type="button" data-act="3mf">Download 3MF</button></div>' : "");
  }

  function listHtml(drawer, model) {
    if (!model.ok) return '<p class="note">' + esc(model.errors.join(" ")) + "</p>";
    var items = printItems(drawer, model);
    var done = 0;
    var total = 0;
    items.forEach(function (item) {
      total += item.qty;
      if (drawer.printed && drawer.printed[item.key]) done += item.qty;
    });
    var cards = items.map(function (item) {
      var on = drawer.printed && drawer.printed[item.key];
      var status = item.catalog ? '<span class="badge" data-status="' + esc(item.catalog.status) + '">' + esc(item.catalog.status) + "</span>" : "";
      return '<article class="part-card"><input type="checkbox" data-printed="' + esc(item.key) + '"' + (on ? " checked" : "") + ' aria-label="Printed ' + esc(item.label) + '">' +
        "<div><h3>" + esc(item.label) + " ×" + item.qty + "</h3>" +
        '<p class="meta">' + esc(item.printer.text) + " · ~" + Math.max(1, Math.round(item.minutes * item.qty)) + " min " + status + "</p>" +
        '<div class="row-actions"><button type="button" data-copy="' + esc(item.copy) + '">Copy print request</button></div></div></article>';
    }).join("");
    return '<p class="progress-line" id="print-progress">' + done + " / " + total + " printed</p>" + cards;
  }

  function printItems(drawer, model) {
    var bed = G.beds()[drawer.bed];
    var target = bed.label;
    var items = model.pieces.map(function (piece) {
      var extent = G.pieceExtent(piece, drawer.puzzleFit);
      var fit = G.printerFit(extent, drawer.bedMargin);
      var printer = fit.id === "u1" ? "U1" : target;
      var file = "Drawer-" + G.safeName(drawer.name) + "_Base_" + piece.id + ".stl";
      var label = "Drawer-" + drawer.name + " Base " + piece.id;
      return {
        key: "base:" + piece.id,
        label: "Base " + piece.id,
        file: file,
        qty: 1,
        minutes: G.estimatePlateMinutes(piece),
        printer: fit,
        copy: "Print " + label + " on the " + printer,
        catalog: catalogStatus(label, file)
      };
    });
    var groups = {};
    (drawer.bins || []).forEach(function (bin) {
      var stem = G.binFileStem(bin);
      if (!groups[stem]) groups[stem] = { bin: bin, qty: 0, stem: stem };
      groups[stem].qty += 1;
    });
    Object.keys(groups).forEach(function (stem) {
      var group = groups[stem];
      var file = "Drawer-" + G.safeName(drawer.name) + "_Bin_" + stem + ".stl";
      var label = "Drawer-" + drawer.name + " Bin " + stem;
      var stackedQty = 0;
      (drawer.bins || []).forEach(function (bin) {
        if (G.binFileStem(bin) === stem && (bin.z || 0) > 0) stackedQty += 1;
      });
      items.push({
        key: "bin:" + stem,
        label: "Bin " + stem + (stackedQty ? " · " + stackedQty + " stacked" : ""),
        file: file,
        qty: group.qty,
        minutes: G.estimateBinMinutes(group.bin),
        printer: { id: "both", text: "P1P and U1" },
        copy: "Print " + label + " on the " + target,
        catalog: catalogStatus(label, file)
      });
    });
    return items;
  }
  function catalogStatus(label, file) {
    if (!window.PrinterReady || !window.PrinterReady.matchDrawer) return null;
    return window.PrinterReady.matchDrawer(label, file);
  }

  function readForm(drawer) {
    var root = document.getElementById("drawer-body");
    function val(name) {
      var el = root.querySelector("[name='" + name + "']");
      return el ? el.value : "";
    }
    if (step === "measure") {
      ["name", "width", "depth", "height", "clearance", "bed", "bedMargin", "align", "filler", "puzzleFit"].forEach(function (key) {
        if (root.querySelector("[name='" + key + "']")) drawer[key] = key === "name" || key === "bed" || key === "align" || key === "filler" ? val(key) : Number(val(key));
      });
    }
  }

  function onInput(e) {
    var drawer = active();
    if (e.target.name === "which") {
      readForm(drawer);
      state.activeId = e.target.value;
      selection = null;
      built = null;
      save();
      render();
      return;
    }
    if (step === "measure" && e.target.name && e.target.name !== "which") {
      readForm(drawer);
      save();
      if (e.type === "change") render();
    }
  }

  function onClick(e) {
    var act = e.target.closest("[data-act]");
    var drawer = active();
    if (act) {
      var name = act.getAttribute("data-act");
      if (name === "new") {
        var created = blank("Drawer " + (state.drawers.length + 1));
        created.bins = [];
        state.drawers.push(created);
        state.activeId = created.id;
        save();
        step = "view"; pendingAdd = null; sheet = "height-first";
        render();
      } else if (name === "delete" && state.drawers.length > 1) {
        state.drawers = state.drawers.filter(function (item) { return item.id !== drawer.id; });
        state.activeId = state.drawers[0].id;
        save();
        render();
      } else if (name === "export-json") {
        download(G.safeName(drawer.name) + "-drawer.json", JSON.stringify({ version: 1, app: "printer-live", drawers: state.drawers, activeId: state.activeId }, null, 2), "application/json");
      } else if (name === "import-json") {
        document.getElementById("drawer-import").click();
      } else if (name === "save-bin") saveBin(drawer);
      else if (name === "delete-bin" && selection && selection.edit != null) {
        drawer.bins.splice(selection.edit, 1);
        selection = null;
        save();
        render();
      } else if (name === "generate") generate(drawer);
      else if (name === "zip") downloadZip();
      else if (name === "3mf") download3mf(drawer);
      return;
    }
    var copy = e.target.closest("[data-copy]");
    if (copy) copyText(copy.getAttribute("data-copy"));
    var edit = e.target.closest("[data-edit]");
    if (edit) {
      selection = { edit: Number(edit.getAttribute("data-edit")) };
      render();
    }
    var dl = e.target.closest("[data-dl]");
    if (dl && built) {
      var file = built.files.filter(function (item) { return item.name === dl.getAttribute("data-dl"); })[0];
      if (file) download(file.name, file.stl, "model/stl");
    }
  }

  function saveBin(drawer) {
    var model = plan();
    var root = document.getElementById("drawer-body");
    var bin = {
      x: selection && selection.x != null ? selection.x : 0,
      y: selection && selection.y != null ? selection.y : 0,
      w: selection && selection.w ? selection.w : 2,
      h: selection && selection.h ? selection.h : 1,
      u: Number(root.querySelector("[name=u]").value) || 6,
      divX: Number(root.querySelector("[name=divX]").value) || 0,
      divY: Number(root.querySelector("[name=divY]").value) || 0,
      label: !!root.querySelector("[name=label]").checked,
      scoop: !!root.querySelector("[name=scoop]").checked
    };
    if (selection && selection.edit != null) {
      var previous = drawer.bins[selection.edit];
      bin.x = previous.x;
      bin.y = previous.y;
      bin.w = previous.w;
      bin.h = previous.h;
    }
    bin.u = Math.max(2, Math.min(model.maxUnits || 2, bin.u));
    if (!G.binFits(model, bin)) {
      toast("That rectangle does not fit the full cells");
      return;
    }
    if (G.binsOverlap(drawer.bins, bin, selection && selection.edit != null ? drawer.bins[selection.edit] : null)) {
      toast("Bins overlap");
      return;
    }
    if (selection && selection.edit != null) drawer.bins[selection.edit] = bin;
    else drawer.bins.push(bin);
    selection = null;
    built = null;
    save();
    render();
  }

  function pointerCell(e) {
    var svg = e.target.closest("svg");
    if (!svg) return null;
    var rect = svg.getBoundingClientRect();
    var vb = svg.viewBox.baseVal;
    var x = vb.x + (e.clientX - rect.left) / rect.width * vb.width;
    var y = vb.y + (e.clientY - rect.top) / rect.height * vb.height;
    var hit = null;
    svg.querySelectorAll("[data-x]").forEach(function (node) {
      var nx = Number(node.getAttribute("x"));
      var ny = Number(node.getAttribute("y"));
      var nw = Number(node.getAttribute("width"));
      var nd = Number(node.getAttribute("height"));
      if (x >= nx && x <= nx + nw && y >= ny && y <= ny + nd) hit = node;
    });
    return hit;
  }

  async function generate(drawer) {
    var status = document.getElementById("file-status");
    if (status) status.textContent = "Building meshes…";
    var mesh = await import("./drawer-mesh.mjs");
    var model = plan();
    var files = [];
    for (var i = 0; i < model.pieces.length; i++) {
      var piece = model.pieces[i];
      var solid = await mesh.buildPlateMesh(piece, drawer.puzzleFit);
      var packed = await mesh.solidToFile(solid, "Drawer-" + G.safeName(drawer.name) + "_Base_" + piece.id + ".stl");
      packed.qty = 1;
      packed.kind = "plate";
      packed.solid.delete();
      delete packed.solid;
      files.push(packed);
    }
    var seen = {};
    for (var b = 0; b < (drawer.bins || []).length; b++) {
      var bin = drawer.bins[b];
      var stem = G.binFileStem(bin);
      if (seen[stem]) {
        seen[stem].qty += 1;
        continue;
      }
      var binSolid = await mesh.buildBinMesh(bin);
      var binFile = await mesh.solidToFile(binSolid, "Drawer-" + G.safeName(drawer.name) + "_Bin_" + stem + ".stl");
      binFile.qty = 1;
      binFile.kind = "bin";
      binFile.solid.delete();
      delete binFile.solid;
      seen[stem] = binFile;
      files.push(binFile);
    }
    built = { drawerId: drawer.id, files: files, meshApi: mesh };
    render();
  }

  function downloadZip() {
    if (!built) return;
    var zip = built.meshApi.zipStore(built.files.map(function (file) {
      return { name: file.name, data: new Uint8Array(file.stl) };
    }).concat([{ name: "Drawer-plates.3mf", data: new Uint8Array(make3mf()) }]));
    download(G.safeName(active().name) + "-drawer.zip", zip, "application/zip");
  }
  function download3mf() {
    if (!built) return;
    download("Drawer-" + G.safeName(active().name) + "_plates.3mf", make3mf(), "model/3mf");
  }
  function make3mf() {
    var drawer = active();
    var bed = G.beds()[drawer.bed].bed;
    var limit = bed - 2 * drawer.bedMargin;
    var plates = [];
    var plate = { x: 2, y: 2, rowH: 0, items: [] };
    built.files.filter(function (file) { return file.kind === "plate"; }).forEach(function (file) {
      var spanX = file.box.max[0] - file.box.min[0];
      var spanY = file.box.max[1] - file.box.min[1];
      if (plate.x > 2 && plate.x + spanX > limit) {
        plate.y += plate.rowH + 4;
        plate.x = 2;
        plate.rowH = 0;
      }
      if (plate.y > 2 && plate.y + spanY > limit) {
        plates.push(plate);
        plate = { x: 2, y: 2, rowH: 0, items: [] };
      }
      plate.items.push({ file: file, x: plate.x - file.box.min[0], y: plate.y - file.box.min[1] });
      plate.x += spanX + 4;
      plate.rowH = Math.max(plate.rowH, spanY);
    });
    if (plate.items.length) plates.push(plate);
    var objects = [];
    plates.forEach(function (group, index) {
      group.items.forEach(function (item) {
        objects.push({
          name: "Plate " + (index + 1) + " " + item.file.name,
          mesh: item.file.mesh,
          x: index * (bed + 20) + item.x,
          y: item.y,
          z: -item.file.box.min[2]
        });
      });
    });
    return built.meshApi.build3mf(objects);
  }

  function mountPreview(file) {
    if (!file) return;
    var canvas = document.getElementById("preview");
    if (!canvas) return;
    import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js").then(function (THREE) {
      if (previewCtl) previewCtl.stop();
      var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      renderer.setSize(canvas.clientWidth || 320, 180, false);
      renderer.setClearColor(0x070b10, 1);
      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(35, (canvas.clientWidth || 320) / 180, 0.1, 5000);
      var positions = [];
      var mesh = file.mesh;
      var stride = mesh.numProp || 3;
      var vp = mesh.vertProperties;
      var tv = mesh.triVerts;
      for (var i = 0; i < tv.length; i++) {
        var v = tv[i] * stride;
        positions.push(vp[v], vp[v + 1], vp[v + 2]);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geo.computeVertexNormals();
      geo.computeBoundingBox();
      geo.translate(
        -(geo.boundingBox.max.x + geo.boundingBox.min.x) / 2,
        -(geo.boundingBox.max.y + geo.boundingBox.min.y) / 2,
        -(geo.boundingBox.max.z + geo.boundingBox.min.z) / 2
      );
      var material = new THREE.MeshStandardMaterial({ color: 0x8ef6ff, metalness: 0.15, roughness: 0.45 });
      var body = new THREE.Mesh(geo, material);
      scene.add(body);
      scene.add(new THREE.AmbientLight(0x88a0aa, 0.7));
      var key = new THREE.DirectionalLight(0xffffff, 1.3);
      key.position.set(1, 2, 3);
      scene.add(key);
      var size = geo.boundingBox.getSize(new THREE.Vector3());
      var dist = Math.max(size.x, size.y, size.z) * 1.8;
      camera.position.set(dist, dist * 0.7, dist);
      camera.lookAt(0, 0, 0);
      var rot = { x: 0.6, y: 0.4, drag: null };
      function frame() {
        if (!rot.drag) rot.y += 0.008;
        body.rotation.y = rot.y;
        body.rotation.x = rot.x;
        renderer.render(scene, camera);
        rot.id = requestAnimationFrame(frame);
      }
      function down(e) { rot.drag = { x: e.clientX, y: e.clientY, rx: rot.x, ry: rot.y }; }
      function move(e) {
        if (!rot.drag) return;
        rot.y = rot.drag.ry + (e.clientX - rot.drag.x) * 0.01;
        rot.x = rot.drag.rx + (e.clientY - rot.drag.y) * 0.01;
      }
      function up() { rot.drag = null; }
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up);
      frame();
      previewCtl = {
        stop: function () {
          cancelAnimationFrame(rot.id);
          canvas.removeEventListener("pointerdown", down);
          canvas.removeEventListener("pointermove", move);
          canvas.removeEventListener("pointerup", up);
          geo.dispose();
          material.dispose();
          renderer.dispose();
        }
      };
    }).catch(function () {
      var note = document.getElementById("file-status");
      if (note) note.textContent = "Preview could not load.";
    });
  }

  document.getElementById("view-reset").addEventListener("click", function () {
    if (viewApi && viewApi.reset) viewApi.reset();
  });
  var _vj=document.getElementById("view-joints"); if(_vj) _vj.addEventListener("click", function (e) {
    showJoints = !showJoints;
    e.currentTarget.setAttribute("aria-pressed", showJoints ? "true" : "false");
    if (viewApi && viewApi.setJoints) viewApi.setJoints(showJoints);
  });
  [["lwh-l", "width"], ["lwh-w", "depth"], ["lwh-h", "height"]].forEach(function (pair) {
    var input = document.getElementById(pair[0]);
    if (!input) return;
    input.addEventListener("input", function () {
      var v = Number(input.value);
      if (!(v >= 21)) return;
      active()[pair[1]] = v;
      built = null;
      save();
      render();
    });
  });
  document.getElementById("bin-catalogue").addEventListener("change", function (e) {
    if (e.target.id === "other-model") paintModelPreview();
  });
  document.getElementById("bin-catalogue").addEventListener("click", function (e) {
    if (e.target.closest("#load-model")) {
      var sel = document.getElementById("other-model");
      if (sel) openPopDetail(sel.value);
      return;
    }
    if (e.target.closest("#undo-model") && undoBins) {
      active().bins = undoBins; undoBins = null; selectedBin = null; built = null; save(); render(); toast("Restored");
      return;
    }
    var pop = e.target.closest("[data-pop]");
    if (pop) { openPopDetail(pop.getAttribute("data-pop")); return; }
    if (e.target.closest("[data-def-height]")) { pendingAdd = null; sheet = "height-first"; render(); return; }
    var tile = e.target.closest("[data-cat],[data-cat-type],[data-cat-custom]");
    if (!tile) return;
    if (tile.getAttribute("data-cat-custom")) { sheet = "custom"; render(); return; }
    var typeId = tile.getAttribute("data-cat-type");
    if (typeId) {
      var type = (state.library || []).filter(function (t) { return t.id === typeId; })[0];
      if (type) addBin(type.w, type.h, { u: type.u || 6, divX: type.divX || 0, divY: type.divY || 0, label: !!type.label, scoop: !!type.scoop, typeId: type.id });
      return;
    }
    var parts = tile.getAttribute("data-cat").split("x");
    addBin(Number(parts[0]), Number(parts[1]));
  });
  document.addEventListener("click", function(e){
    var tg=e.target.closest("[data-toggle]");
    if(tg){ var k=tg.getAttribute("data-toggle");
      if(k==="no-dividers"){ noDividers=!noDividers; localStorage.setItem("printer-bin-no-dividers",noDividers?"1":"0"); }
      else { noTwoTone=!noTwoTone; localStorage.setItem("printer-bin-no-two-tone",noTwoTone?"1":"0"); }
      render(); toast(styleLabel()); return; }
    var pp=e.target.closest("[data-pop-place]");
    if(pp && popDetail){ sheet=""; addBin(popDetail.w||2, popDetail.h||2); return; }
    var pq=e.target.closest("[data-pop-queue]");
    if(pq && popDetail){ queueBin({w:popDetail.w||2,h:popDetail.h||2,u:binU()}, popDetail.name, pq.getAttribute("data-pop-queue"), popDetail.url); return; }
    if(e.target.closest("[data-pop-copy]") && popDetail){
      copyText(binSpec({w:popDetail.w||2,h:popDetail.h||2,u:binU()},popDetail.name)+" · "+popDetail.url).then(function(){toast("Spec copied");}); return; }
  });
  document.getElementById("bin-bar").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-bar]");
    if (!btn || selectedBin == null) return;
    var drawer = active();
    var bin = drawer.bins[selectedBin];
    var act = btn.getAttribute("data-bar");
    if (act.indexOf("queue-") === 0 && bin) { queueBin(bin, "Gridfinity bin", act.slice(6)); }
    else if (act === "copy-spec" && bin) { copyText(binSpec(bin)).then(function(){toast("Spec copied");}); }
    else if (act === "close") { selectedBin = null; render(); }
    else if (act === "left") moveSelected(-1, 0);
    else if (act === "right") moveSelected(1, 0);
    else if (act === "up") moveSelected(0, 1);
    else if (act === "down") moveSelected(0, -1);
    else if (act === "rotate" && bin) {
      var placed = tryPlace(Object.assign({}, bin, { w: bin.h, h: bin.w, snap: false }), bin);
      if (!placed.ok) { toast(placed.warning); return; }
      drawer.bins[selectedBin] = placed.bin; built = null; save(); render();
    } else if ((act === "taller" || act === "shorter" || act === "set-height") && bin) {
      var stepMm = (state.settings && state.settings.hStep) || 10;
      var target = act === "set-height"
        ? Number((document.getElementById("bin-h-input") || {}).value)
        : G.heightMm(bin) + (act === "taller" ? stepMm : -stepMm);
      if (!(target >= 14)) { toast("Height needs at least 14 mm"); return; }
      var maxMm = drawer.height - 5 - (bin.z || 0) * G.UNIT;
      if (target > maxMm) { target = maxMm; toast("⚠ Max height " + maxMm + " mm — 5 mm from drawer top"); }
      var p2 = tryPlace(Object.assign(G.withHeightMm(bin, target), { snap: false }), bin);
      if (!p2.ok) { toast(p2.warning); return; }
      drawer.bins[selectedBin] = p2.bin; built = null; save(); render();
    } else if ((act === "l-plus" || act === "l-minus" || act === "w-plus" || act === "w-minus") && bin) {
      var draft = Object.assign({}, bin, { snap: false });
      if (act === "l-plus") draft.w += 1;
      if (act === "l-minus") draft.w -= 1;
      if (act === "w-plus") draft.h += 1;
      if (act === "w-minus") draft.h -= 1;
      if (draft.w < 1 || draft.h < 1) { toast("Bin needs at least 1×1"); return; }
      var p3 = tryPlace(draft, bin);
      if (!p3.ok) { toast(p3.warning); return; }
      drawer.bins[selectedBin] = p3.bin; built = null; save(); render();
    } else if (act === "stack" && bin) {
      var sd = Object.assign({}, bin, { z: (bin.z || 0) + bin.u, snap: false });
      var sp = tryPlace(sd, null);
      if (!sp.ok) { toast(sp.warning || "No room to stack — 5 mm top clearance"); return; }
      drawer.bins.push(sp.bin); selectedBin = drawer.bins.length - 1; built = null; save(); render();
      toast("Stacked — sliding top bin");
    } else if (act === "edit") { sheet = "edit"; render(); }
    else if (act === "delete") {
      drawer.bins.splice(selectedBin, 1);
      selectedBin = null; sheet = ""; built = null; save(); render();
    } else if (act === "duplicate" && bin) {
      var before = drawer.bins.length;
      addBin(bin.w, bin.h, { u: bin.u, divX: bin.divX || 0, divY: bin.divY || 0, label: !!bin.label, scoop: !!bin.scoop, typeId: bin.typeId || "" });
      if (drawer.bins.length === before) toast("No room to duplicate");
    }
  });
  document.getElementById("bin-bar").addEventListener("change", function (e) {
    if (e.target.id === "h-step-input") {
      var v = Math.max(1, Number(e.target.value) || 10);
      state.settings = state.settings || {}; state.settings.hStep = v; save(); render(); toast("Height step " + v + " mm");
    }
    if (e.target.id === "bin-h-input") {
      var btn = document.querySelector('[data-bar="set-height"]');
      if (btn) btn.click();
    }
  });
  document.getElementById("drawer-backdrop").addEventListener("click", function () {
    sheet = ""; pending = null; render();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && (sheet || selectedBin != null)) {
      sheet = ""; pending = null; selectedBin = null; render();
    }
  });
  var sheetEl = document.getElementById("drawer-sheet");
  sheetEl.addEventListener("input", function (e) {
    if (e.target.name === "hf-mm") {
      var hu = document.getElementById("hf-u");
      if (hu) hu.textContent = Math.max(2, Math.round((Number(e.target.value) || 0) / G.UNIT)) + "u · drawer is " + active().height + "mm tall (max " + (active().height - 5) + "mm)";
    }
    if (e.target.name === "units") {
      var mm = document.getElementById("height-mm");
      if (mm) mm.textContent = (Number(e.target.value) || 0) * G.UNIT + " mm";
    }
    if (e.target.name === "edit-u") {
      var line = document.getElementById("edit-mm");
      if (line) line.textContent = (Number(e.target.value) || 0) * G.UNIT + " mm tall";
    }
  });
  sheetEl.addEventListener("click", function (e) {
    var drawer = active();
    var model = plan();
    var act = e.target.closest("[data-act]");
    var typeBtn = e.target.closest("[data-type]");
    if (typeBtn) {
      var type = libraryTypes().filter(function (item) { return item.id === typeBtn.getAttribute("data-type"); })[0];
      if (!type) return;
      pending = {
        name: type.name, w: type.w, h: type.h, u: type.u || 6,
        divX: type.divX || 0, divY: type.divY || 0,
        label: !!type.label, scoop: !!type.scoop, typeId: type.id
      };
      sheet = "height";
      render();
      return;
    }
    if (!act) return;
    var name = act.getAttribute("data-act");
    if (name === "close-sheet") {
      sheet = "";
      pending = null; pendingAdd = null;
      render();
    } else if (name === "custom") {
      sheet = "custom";
      render();
    } else if (name === "confirm-height-first") {
      var mmIn = Math.max(14, Number(sheetEl.querySelector("[name=hf-mm]").value) || 42);
      var uIn = Math.max(2, Math.round(mmIn / G.UNIT));
      if (sheetEl.querySelector("[name=hf-default]").checked) { state.settings = state.settings || {}; state.settings.defaultBinU = uIn; }
      sheet = ""; save();
      if (pendingAdd) { var pa = pendingAdd; pendingAdd = null; addBin(pa.w, pa.h, Object.assign({}, pa.extra, { u: uIn, heightAsked: true })); }
      else { render(); toast("Default bin height " + (uIn * G.UNIT) + "mm (" + uIn + "u)"); }
    } else if (name === "confirm-height") {
      pending.u = Math.max(2, Number(sheetEl.querySelector("[name=units]").value) || 2);
      sheet = "";
      render();
      toast("Tap the drawer to place it");
    } else if (name === "save-type") {
      var type = {
        id: "c" + Date.now().toString(36),
        name: sheetEl.querySelector("[name=type-name]").value || "Custom",
        w: Math.max(1, Number(sheetEl.querySelector("[name=type-w]").value) || 1),
        h: Math.max(1, Number(sheetEl.querySelector("[name=type-h]").value) || 1),
        u: Math.max(2, Number(sheetEl.querySelector("[name=type-u]").value) || 6),
        divX: Number(sheetEl.querySelector("[name=type-dx]").value) || 0,
        divY: Number(sheetEl.querySelector("[name=type-dy]").value) || 0,
        label: !!sheetEl.querySelector("[name=type-label]").checked,
        scoop: !!sheetEl.querySelector("[name=type-scoop]").checked,
        custom: true,
        mm: ""
      };
      type.mm = (type.w * G.PITCH) + "×" + (type.h * G.PITCH);
      state.library = state.library || [];
      state.library.push(type);
      save();
      addBin(type.w, type.h, { u: type.u, divX: type.divX, divY: type.divY, label: type.label, scoop: type.scoop, typeId: type.id });
    } else if (name === "save-edit" && selectedBin != null) {
      var prev = drawer.bins[selectedBin];
      var draft = {
        x: prev.x, y: prev.y,
        w: Math.max(1, Number(sheetEl.querySelector("[name=edit-w]").value) || 1),
        h: Math.max(1, Number(sheetEl.querySelector("[name=edit-h]").value) || 1),
        u: Math.max(2, Number(sheetEl.querySelector("[name=edit-u]").value) || 2),
        divX: Number(sheetEl.querySelector("[name=edit-dx]").value) || 0,
        divY: Number(sheetEl.querySelector("[name=edit-dy]").value) || 0,
        label: !!sheetEl.querySelector("[name=edit-label]").checked,
        scoop: !!sheetEl.querySelector("[name=edit-scoop]").checked,
        typeId: prev.typeId || "",
        snap: true
      };
      var saved = G.placeBin(model, drawer.bins, draft, prev);
      if (!saved.ok) { toast(saved.warning); return; }
      drawer.bins[selectedBin] = saved.bin;
      built = null;
      save();
      if (saved.warning) toast(saved.warning);
      render();
    } else if (name === "delete-bin" && selectedBin != null) {
      drawer.bins.splice(selectedBin, 1);
      selectedBin = null;
      sheet = "";
      built = null;
      save();
      render();
    } else if (name === "duplicate" && selectedBin != null) {
      var source = drawer.bins[selectedBin];
      var tries = [
        { x: source.x + source.w, y: source.y, z: source.z || 0, snap: false },
        { x: source.x, y: source.y + source.h, z: source.z || 0, snap: false },
        { x: source.x, y: source.y, snap: true }
      ];
      var copy = null;
      for (var i = 0; i < tries.length; i++) {
        var attempt = G.placeBin(model, drawer.bins, Object.assign({}, source, tries[i]), null);
        if (attempt.ok) { copy = attempt; break; }
      }
      if (!copy) { toast("No room to duplicate"); return; }
      drawer.bins.push(copy.bin);
      built = null;
      save();
      render();
    }
  });

  document.getElementById("drawer-steps").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-step]");
    if (!btn) return;
    if (step === "measure") readForm(active()), save();
    step = btn.getAttribute("data-step");
    try { history.replaceState(null, "", "#" + step); } catch (err) { /* keep the click */ }
    document.querySelectorAll("#drawer-steps button").forEach(function (el) {
      el.setAttribute("aria-pressed", el === btn ? "true" : "false");
    });
    render();
  });
  var body = document.getElementById("drawer-body");
  body.addEventListener("input", onInput);
  body.addEventListener("change", function (e) {
    if (e.target.id === "drawer-import") return;
    if (e.target.name === "preview" && built) mountPreview(built.files[Number(e.target.value)]);
    if (e.target.name === "printed" || e.target.getAttribute("data-printed") != null) {
      var key = e.target.getAttribute("data-printed");
      var drawer = active();
      drawer.printed = drawer.printed || {};
      drawer.printed[key] = e.target.checked;
      save();
      var items = printItems(drawer, plan());
      var done = 0;
      var total = 0;
      items.forEach(function (item) {
        total += item.qty;
        if (drawer.printed[item.key]) done += item.qty;
      });
      var line = document.getElementById("print-progress");
      if (line) line.textContent = done + " / " + total + " printed";
    }
    onInput(e);
  });
  body.addEventListener("click", onClick);
  body.addEventListener("change", function (e) {
    var input = e.target;
    if (input.id !== "drawer-import" || !input.files || !input.files[0]) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (window.AppsBackup && AppsBackup.isUnifiedBackup(parsed)) {
          parsed = AppsBackup.getAppSlice(parsed, "printer-live");
          if (!parsed) { toast("No drawer data in that file"); return; }
        }
        var drawers = parsed.drawers || (parsed.name ? [parsed] : null);
        if (!drawers || !drawers.length) { toast("No drawers in that file"); return; }
        state.drawers = drawers;
        state.activeId = parsed.activeId && drawers.some(function (d) { return d.id === parsed.activeId; }) ? parsed.activeId : drawers[0].id;
        save();
        render();
      } catch (err) { toast("That file is not drawer JSON"); }
    };
    reader.readAsText(input.files[0]);
    input.value = "";
  });
  body.addEventListener("pointerdown", function (e) {
    if (step !== "bins") return;
    var hit = pointerCell(e);
    if (!hit) return;
    var binHit = e.target.closest("[data-bin]");
    if (binHit) {
      selection = { edit: Number(binHit.getAttribute("data-bin")) };
      render();
      return;
    }
    var startX = Number(hit.getAttribute("data-x"));
    var startY = Number(hit.getAttribute("data-y"));
    selection = { anchorX: startX, anchorY: startY, x: startX, y: startY, w: 1, h: 1 };
    body.setPointerCapture(e.pointerId);
  });
  body.addEventListener("pointermove", function (e) {
    if (step !== "bins" || !selection || selection.edit != null || !body.hasPointerCapture(e.pointerId)) return;
    var hit = pointerCell(e);
    if (!hit) return;
    var x = Number(hit.getAttribute("data-x"));
    var y = Number(hit.getAttribute("data-y"));
    selection.x = Math.min(selection.anchorX, x);
    selection.y = Math.min(selection.anchorY, y);
    selection.w = Math.abs(x - selection.anchorX) + 1;
    selection.h = Math.abs(y - selection.anchorY) + 1;
    var model = plan();
    var svg = body.querySelector("svg");
    if (!svg) return;
    var old = svg.querySelector("[data-ghost]");
    if (old) old.remove();
    var ghost = binRect(model, selection);
    if (!ghost) return;
    var d = model.plate.d;
    var node = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    node.setAttribute("data-ghost", "1");
    node.setAttribute("x", ghost.x);
    node.setAttribute("y", d - ghost.y - ghost.d);
    node.setAttribute("width", ghost.w);
    node.setAttribute("height", ghost.d);
    node.setAttribute("fill", "none");
    node.setAttribute("stroke", "#7dffa8");
    node.setAttribute("stroke-width", "1.6");
    svg.appendChild(node);
  });

  window.DrawerApp = { show: render, plan: plan, active: active };
})();
