/* Drawer planner. Layout is instant. STL and 3MF are built in the browser when asked. */
(function () {
  "use strict";

  var KEY = "printer-live-drawers-v1";
  var G = window.DrawerGeometry;
  var state = load();
  var step = "measure";
  var selection = null;
  var built = null;
  var previewCtl = null;

  function load() {
    try {
      var parsed = JSON.parse(localStorage.getItem(KEY) || "");
      if (parsed && Array.isArray(parsed.drawers) && parsed.drawers.length) return parsed;
    } catch (e) { /* fresh */ }
    var first = blank("Example");
    return { version: 1, activeId: first.id, drawers: [first] };
  }
  function blank(name) {
    return {
      id: "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: name || "Drawer",
      width: 400,
      depth: 300,
      height: 70,
      clearance: 0.5,
      bed: "smaller",
      bedMargin: 5,
      align: "even",
      filler: "half",
      puzzleFit: 1,
      bins: name === "Example" ? [{ x: 0, y: 0, w: 2, h: 1, u: 6, divX: 2, divY: 0, label: false, scoop: false }] : [],
      printed: {}
    };
  }
  function save() {
    var payload = { version: 1, app: "printer-live", activeId: state.activeId, drawers: state.drawers };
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
    if (!root || document.getElementById("panel-drawer").hidden) return;
    var drawer = active();
    var model = plan();
    if (step === "measure") root.innerHTML = measureHtml(drawer, model);
    else if (step === "plates") root.innerHTML = platesHtml(drawer, model);
    else if (step === "bins") root.innerHTML = binsHtml(drawer, model);
    else if (step === "files") root.innerHTML = filesHtml(drawer, model);
    else root.innerHTML = listHtml(drawer, model);
    if (step === "files" && built && built.drawerId === drawer.id) mountPreview(built.files[0]);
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
      field("Edge cells", '<select name="filler"><option value="half"' + sel(drawer.filler, "half") + '>Half cells, GridFlock default</option><option value="solid"' + sel(drawer.filler, "solid") + '>Solid padding only</option></select>') +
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
      items.push({
        key: "bin:" + stem,
        label: "Bin " + stem,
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

  document.getElementById("drawer-steps").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-step]");
    if (!btn) return;
    if (step === "measure") readForm(active()), save();
    step = btn.getAttribute("data-step");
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
