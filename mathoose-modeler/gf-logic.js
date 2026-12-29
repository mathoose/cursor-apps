/* Gridfinity shop + custom bin math. No network, no DOM.
   Params describe a custom Gridfinity bin for the drawer builder. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.GridfinityLogic = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CELL = 42;
  var FLOOR = 5.45;
  var LIP = 4.4;
  var CORNER = 3.75;
  var INFILL = ["lightning", "grid", "gyroid", "cubic", "triangles", "honeycomb", "rectilinear", "crosshatch", "adaptivecubic"];
  var MM_CHIPS = [7, 14, 21, 28, 35, 42, 49, 56, 63, 70, 77];
  var IN_CHIPS = [1, 2, 3, 4];

  function round1(n) { return Math.round(Number(n) * 10) / 10; }
  function round3(n) { return Math.round(Number(n) * 1000) / 1000; }
  function isNum(n) { return typeof n === "number" && isFinite(n); }

  function outerMm(cells) { return round1(CELL * cells - 0.5); }

  function fmtStat(n) {
    n = Number(n);
    if (!isFinite(n)) return "0";
    var abs = Math.abs(n);
    var sign = n < 0 ? "-" : "";
    var v = abs;
    var suffix = "";
    if (abs >= 1000000) { v = abs / 1000000; suffix = "m"; }
    else if (abs >= 1000) { v = abs / 1000; suffix = "k"; }
    else return sign + String(Math.round(abs));
    var s = (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, "");
    return sign + s + suffix;
  }

  function fmtMinutes(min) {
    if (min == null || min === "") return "";
    var m = Math.round(Number(min));
    if (!isFinite(m) || m < 0) return "";
    var h = Math.floor(m / 60);
    var r = m % 60;
    if (h <= 0) return r + "m";
    return h + "h " + r + "m";
  }

  function fmtGrams(g) {
    var n = Number(g);
    if (!isFinite(n)) return "";
    if (Math.abs(n - Math.round(n)) < 0.05) return String(Math.round(n));
    return (Math.round(n * 10) / 10).toFixed(1);
  }

  function mmToIn(mm) { return Math.round((Number(mm) / 25.4) * 100) / 100; }
  function inToMm(inches) { return round1(Number(inches) * 25.4); }

  function exampleParams() {
    return {
      grid_x: 3,
      grid_y: 3,
      height_mm: 76.2,
      wall_mm: 1.2,
      divider_mm: 1.2,
      stacking_lip: true,
      magnets: false,
      fillet_mm: 5,
      floor_fillet_mm: 2,
      dividers: [
        { axis: "x", count: 1, height_pct: 50 },
        { axis: "y", count: 1, height_pct: 50 }
      ]
    };
  }

  function defaultForm() {
    return {
      grid_x: 3,
      grid_y: 3,
      height_mm: 76.2,
      unit: "mm",
      wall_mm: 1.2,
      divider_mm: 1.2,
      stacking_lip: true,
      magnets: false,
      fillet_mm: 5,
      floor_fillet_mm: 2,
      x: { mode: "count", count: 1, height_pct: 50, positions: [{ pos: 0.5, height_pct: 50 }] },
      y: { mode: "count", count: 1, height_pct: 50, positions: [{ pos: 0.5, height_pct: 50 }] }
    };
  }

  function expandEntry(div) {
    var h = div.height_pct == null ? 100 : div.height_pct;
    if (div.pos != null && div.count == null) return [{ pos: div.pos, height_pct: h }];
    var n = div.count || 0;
    var out = [];
    for (var i = 1; i <= n; i++) out.push({ pos: round3(i / (n + 1)), height_pct: h });
    return out;
  }

  function expandedDividers(params) {
    var out = [];
    (params.dividers || []).forEach(function (div) {
      expandEntry(div).forEach(function (p) {
        out.push({ axis: div.axis, pos: p.pos, height_pct: p.height_pct });
      });
    });
    return out;
  }

  function dividerTopMm(params, heightPct) {
    var h = Number(params.height_mm) * (Number(heightPct) / 100);
    var lip = params.stacking_lip ? LIP : 0;
    var cap = Number(params.height_mm) - lip - 0.05;
    if (!(cap > 1)) cap = Number(params.height_mm);
    return round1(Math.min(h, cap));
  }

  /* Compartment layouts are a guillotine of the inner opening (like the
     multi-compartment Gridfinity bins: halves, 2×2, long+2, T, strips).
     cut is the pocket depth in mm, measured down from the stacking lip.
     Straight full-span dividers stay the default when layout is absent. */
  var COMPARTMENT_PRESETS = [
    { id: "open", label: "Open" },
    { id: "halves", label: "Halves" },
    { id: "2x2", label: "2×2" },
    { id: "3x2", label: "3×2" },
    { id: "strips", label: "3 strips" },
    { id: "long2", label: "Long + 2" },
    { id: "one3", label: "1 + 3" },
    { id: "t", label: "T-split" },
    { id: "pocket", label: "Strips + pocket" },
    { id: "4x2", label: "4×2" }
  ];

  function cavityMm(params) {
    var lip = params && params.stacking_lip === false ? 0 : LIP;
    var height = Number(params && params.height_mm);
    var c = height - FLOOR - lip;
    if (!(c > 1)) c = Math.max(1, height - FLOOR);
    return round1(c);
  }

  function clampCut(cut, cavity) {
    var max = round1(cavity);
    var min = Math.min(7, max);
    var n = cut == null || cut === "" ? max : round1(cut);
    if (!isNum(n)) n = max;
    if (n < min) n = min;
    if (n > max) n = max;
    return n;
  }

  function withIds(node, marks) {
    var n = 0;
    marks = marks || [];
    function walk(nd) {
      n += 1;
      var id = "p" + n;
      if (!nd || nd.t === "leaf") {
        if (nd && nd.mark) marks.push(id);
        return { id: id, t: "leaf", cut: nd && nd.cut != null ? nd.cut : 0 };
      }
      var a = walk(nd.a);
      var b = walk(nd.b);
      if (nd.mark) marks.push(a.id, b.id);
      return { id: id, t: "split", axis: nd.axis === "y" ? "y" : "x", at: round3(nd.at), a: a, b: b };
    }
    return walk(node);
  }

  function leafNode(cut) { return { t: "leaf", cut: cut }; }

  function equalSplit(count, axis, cut) {
    var n = Math.round(Number(count));
    if (!(n > 1)) return leafNode(cut);
    return { t: "split", axis: axis, at: round3(1 / n), a: leafNode(cut), b: equalSplit(n - 1, axis, cut) };
  }

  function gridLayout(cols, rows, cut) {
    function column() { return equalSplit(rows, "y", cut); }
    function columns(n) {
      if (n <= 1) return column();
      return { t: "split", axis: "x", at: round3(1 / n), a: column(), b: columns(n - 1) };
    }
    return columns(cols);
  }

  function presetLayout(id, cut) {
    var c = cut;
    var node = null;
    if (id === "open") node = leafNode(c);
    else if (id === "halves") node = { t: "split", axis: "x", at: 0.5, a: leafNode(c), b: leafNode(c) };
    else if (id === "2x2") node = gridLayout(2, 2, c);
    else if (id === "3x2") node = gridLayout(3, 2, c);
    else if (id === "strips") node = equalSplit(3, "x", c);
    else if (id === "long2") node = { t: "split", axis: "x", at: 0.5, a: leafNode(c), b: { t: "split", axis: "y", at: 0.5, a: leafNode(c), b: leafNode(c) } };
    else if (id === "one3") node = { t: "split", axis: "x", at: 0.5, a: leafNode(c), b: equalSplit(3, "y", c) };
    else if (id === "t") node = { t: "split", axis: "y", at: 0.5, a: { t: "split", axis: "x", at: 0.5, a: leafNode(c), b: leafNode(c) }, b: leafNode(c) };
    else if (id === "pocket") node = { t: "split", axis: "x", at: round3(2 / 3), a: equalSplit(3, "y", c), b: leafNode(c) };
    else if (id === "4x2") node = gridLayout(4, 2, c);
    if (!node) return null;
    return withIds(node);
  }

  function clampLayoutCuts(layout, cavity) {
    function walk(node) {
      if (!node || node.t === "leaf") return { id: node && node.id, t: "leaf", cut: clampCut(node && node.cut, cavity) };
      return { id: node.id, t: "split", axis: node.axis, at: node.at, a: walk(node.a), b: walk(node.b) };
    }
    return walk(layout);
  }

  function refitLayout(layout, prevParams, nextParams) {
    if (!layout) return layout;
    var prev = cavityMm(prevParams);
    var next = cavityMm(nextParams);
    function walk(node) {
      if (!node || node.t === "leaf") {
        var cut = node ? node.cut : next;
        if (Math.abs(Number(cut) - prev) < 0.35) cut = next;
        return { id: node && node.id, t: "leaf", cut: clampCut(cut, next) };
      }
      return { id: node.id, t: "split", axis: node.axis, at: node.at, a: walk(node.a), b: walk(node.b) };
    }
    return walk(layout);
  }

  function flattenLayout(layout) {
    var leaves = [];
    var walls = [];
    function walk(node, x0, y0, x1, y1) {
      if (!node || node.t === "leaf") {
        leaves.push({ id: node && node.id ? String(node.id) : ("p" + (leaves.length + 1)), x0: x0, y0: y0, x1: x1, y1: y1, cut: node ? node.cut : 0 });
        return;
      }
      if (node.axis === "y") {
        var y = y0 + (y1 - y0) * Number(node.at);
        walls.push({ axis: "y", pos: y, s0: x0, s1: x1 });
        walk(node.a, x0, y0, x1, y);
        walk(node.b, x0, y, x1, y1);
      } else {
        var x = x0 + (x1 - x0) * Number(node.at);
        walls.push({ axis: "x", pos: x, s0: y0, s1: y1 });
        walk(node.a, x0, y0, x, y1);
        walk(node.b, x, y0, x1, y1);
      }
    }
    walk(layout, 0, 0, 1, 1);
    return { leaves: leaves, walls: walls };
  }

  function coalesceWalls(walls) {
    function mergeAxis(list) {
      var items = list.map(function (w) { return { axis: w.axis, pos: w.pos, s0: w.s0, s1: w.s1 }; });
      var changed = true;
      while (changed) {
        changed = false;
        for (var i = 0; i < items.length && !changed; i++) {
          for (var j = i + 1; j < items.length; j++) {
            if (Math.abs(items[i].pos - items[j].pos) > 0.02) continue;
            if (items[j].s0 <= items[i].s1 + 0.02 && items[j].s1 >= items[i].s0 - 0.02) {
              items[i].s0 = Math.min(items[i].s0, items[j].s0);
              items[i].s1 = Math.max(items[i].s1, items[j].s1);
              items[i].pos = (items[i].pos + items[j].pos) / 2;
              items.splice(j, 1);
              changed = true;
              break;
            }
          }
        }
      }
      return items;
    }
    var xs = [];
    var ys = [];
    (walls || []).forEach(function (w) { (w.axis === "y" ? ys : xs).push(w); });
    return mergeAxis(xs).concat(mergeAxis(ys)).map(function (w) {
      return { axis: w.axis, pos: round3(w.pos), s0: round3(Math.max(0, w.s0)), s1: round3(Math.min(1, w.s1)) };
    });
  }

  function packLayout(layout, params) {
    if (!layout || (layout.t !== "leaf" && layout.t !== "split")) return null;
    var cavity = cavityMm(params || {});
    var clamped = clampLayoutCuts(layout, cavity);
    var flat = flattenLayout(clamped);
    if (!flat.leaves.length || flat.leaves.length > 16) return null;
    return {
      layout: clamped,
      compartments: flat.leaves.map(function (leaf) {
        return {
          id: leaf.id,
          x0: round3(leaf.x0), y0: round3(leaf.y0), x1: round3(leaf.x1), y1: round3(leaf.y1),
          cut_mm: round1(leaf.cut)
        };
      }),
      walls: coalesceWalls(flat.walls)
    };
  }

  function leafIds(layout) {
    var ids = [];
    function walk(node) {
      if (!node) return;
      if (node.t === "leaf") ids.push(node.id);
      else { walk(node.a); walk(node.b); }
    }
    walk(layout);
    return ids;
  }

  function leafBox(layout, id) {
    var found = null;
    function walk(node, x0, y0, x1, y1) {
      if (!node || found) return;
      if (node.t === "leaf" || node.id === id && node.t !== "split") {
        if (node.id === id) found = { x0: x0, y0: y0, x1: x1, y1: y1, cut: node.cut };
        return;
      }
      if (node.axis === "y") {
        var y = y0 + (y1 - y0) * node.at;
        walk(node.a, x0, y0, x1, y);
        walk(node.b, x0, y, x1, y1);
      } else {
        var x = x0 + (x1 - x0) * node.at;
        walk(node.a, x0, y0, x, y1);
        walk(node.b, x, y0, x1, y1);
      }
    }
    walk(layout, 0, 0, 1, 1);
    return found;
  }

  function splitLeaf(layout, id, axis) {
    if (!layout) return { ok: false, error: "Pick a pocket to split." };
    if (axis !== "x" && axis !== "y") return { ok: false, error: "Split across or along." };
    var box = leafBox(layout, id);
    if (!box) return { ok: false, error: "Select one pocket to split." };
    var span = axis === "x" ? (box.x1 - box.x0) : (box.y1 - box.y0);
    if (span < 0.16) return { ok: false, error: "That pocket is too small to split." };
    if (flattenLayout(layout).leaves.length >= 16) return { ok: false, error: "Up to 16 compartments." };
    var hit = false;
    function walk(node) {
      if (!node) return node;
      if (node.t === "leaf") {
        if (node.id !== id) return node;
        hit = true;
        return {
          t: "split", axis: axis, at: 0.5, mark: true,
          a: { t: "leaf", cut: node.cut },
          b: { t: "leaf", cut: node.cut }
        };
      }
      return { t: "split", axis: node.axis, at: node.at, a: walk(node.a), b: walk(node.b) };
    }
    var walked = walk(layout);
    if (!hit) return { ok: false, error: "Select one pocket to split." };
    var born = [];
    return { ok: true, layout: withIds(walked, born), select: born };
  }

  function mergeLeaf(layout, id) {
    if (!layout || layout.t !== "split") return { ok: false, error: "Nothing to merge." };
    var hit = false;
    function walk(node) {
      if (!node || node.t !== "split") return node;
      var aLeaf = node.a && node.a.t === "leaf";
      var bLeaf = node.b && node.b.t === "leaf";
      if (aLeaf && bLeaf && (node.a.id === id || node.b.id === id)) {
        hit = true;
        var keep = node.a.id === id ? node.a : node.b;
        return { t: "leaf", cut: keep.cut, mark: true };
      }
      return { t: "split", axis: node.axis, at: node.at, a: walk(node.a), b: walk(node.b) };
    }
    var next = walk(layout);
    if (!hit) return { ok: false, error: "Pick a pocket that shares one straight divider with its neighbor." };
    var born = [];
    return { ok: true, layout: withIds(next, born), select: born };
  }

  function leafShare(layout, id) {
    function walk(node) {
      if (!node || node.t !== "split") return null;
      if (node.a && node.a.id === id) return node.at;
      if (node.b && node.b.id === id) return round3(1 - node.at);
      var a = walk(node.a);
      if (a != null) return a;
      return walk(node.b);
    }
    return walk(layout);
  }

  function setShare(layout, id, share) {
    var frac = Math.max(0.15, Math.min(0.85, Number(share)));
    if (!isNum(frac)) return layout;
    function walk(node) {
      if (!node || node.t !== "split") return node;
      if (node.a && node.a.id === id) return { id: node.id, t: "split", axis: node.axis, at: round3(frac), a: node.a, b: node.b };
      if (node.b && node.b.id === id) return { id: node.id, t: "split", axis: node.axis, at: round3(1 - frac), a: node.a, b: node.b };
      return { id: node.id, t: "split", axis: node.axis, at: node.at, a: walk(node.a), b: walk(node.b) };
    }
    return walk(layout);
  }

  function setCuts(layout, ids, cut, cavity) {
    var wanted = {};
    (ids || []).forEach(function (id) { wanted[id] = 1; });
    var value = clampCut(cut, cavity);
    function walk(node) {
      if (!node || node.t === "leaf") {
        if (node && wanted[node.id]) return { id: node.id, t: "leaf", cut: value };
        return node;
      }
      return { id: node.id, t: "split", axis: node.axis, at: node.at, a: walk(node.a), b: walk(node.b) };
    }
    return walk(layout);
  }

  function dividersFromWalls(walls) {
    return (walls || []).filter(function (w) {
      return w.s0 <= 0.02 && w.s1 >= 0.98;
    }).map(function (w) {
      return { axis: w.axis, pos: round3(w.pos), height_pct: 100 };
    });
  }

  function compartmentsOverlap(a, b) {
    var ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    var iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    return ix > 0.01 && iy > 0.01;
  }

  function validateCompartments(list, params) {
    if (list == null) return "";
    if (!Array.isArray(list)) return "params.compartments must be a list";
    if (list.length < 1 || list.length > 16) return "params.compartments must have 1 to 16 pockets";
    var cavity = cavityMm(params);
    var area = 0;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var err = "";
      if (!c || typeof c !== "object") return "params.compartments[" + i + "] must be an object";
      ["x0", "y0", "x1", "y1"].forEach(function (key) {
        if (err) return;
        if (!isNum(c[key]) || c[key] < -0.001 || c[key] > 1.001) err = "params.compartments[" + i + "]." + key + " must be from 0 to 1";
      });
      if (err) return err;
      if (!(c.x1 > c.x0 + 0.04) || !(c.y1 > c.y0 + 0.04)) return "params.compartments[" + i + "] is too small";
      if (!isNum(c.cut_mm) || c.cut_mm < Math.min(7, cavity) - 0.05 || c.cut_mm > cavity + 0.05) {
        return "params.compartments[" + i + "].cut_mm must be a pocket depth up to " + cavity + " mm";
      }
      area += (c.x1 - c.x0) * (c.y1 - c.y0);
      for (var j = 0; j < i; j++) {
        if (compartmentsOverlap(c, list[j])) return "params.compartments overlap";
      }
    }
    if (Math.abs(area - 1) > 0.03) return "params.compartments must fill the bin";
    return "";
  }

  function validateWalls(list) {
    if (list == null) return "";
    if (!Array.isArray(list)) return "params.walls must be a list";
    if (list.length > 24) return "params.walls: up to 24";
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      if (!w || (w.axis !== "x" && w.axis !== "y")) return "params.walls[" + i + "].axis must be x or y";
      if (!isNum(w.pos) || w.pos < 0.04 || w.pos > 0.96) return "params.walls[" + i + "].pos must be from 0.04 to 0.96";
      if (!isNum(w.s0) || !isNum(w.s1) || w.s0 < -0.001 || w.s1 > 1.001 || !(w.s1 > w.s0 + 0.04)) {
        return "params.walls[" + i + "] span must sit inside the bin";
      }
    }
    return "";
  }

  function formToParams(form) {
    var dividers = [];
    ["x", "y"].forEach(function (axis) {
      var row = form[axis] || {};
      if (row.mode === "pos") {
        (row.positions || []).forEach(function (p) {
          if (!p) return;
          dividers.push({
            axis: axis,
            pos: round3(p.pos),
            height_pct: Math.round(Number(p.height_pct == null ? row.height_pct : p.height_pct))
          });
        });
      } else if (Number(row.count) > 0) {
        dividers.push({
          axis: axis,
          count: Math.round(Number(row.count)),
          height_pct: Math.round(Number(row.height_pct == null ? 100 : row.height_pct))
        });
      }
    });
    var params = {
      grid_x: Math.round(Number(form.grid_x)),
      grid_y: Math.round(Number(form.grid_y)),
      height_mm: round1(form.height_mm),
      wall_mm: round1(form.wall_mm),
      divider_mm: round1(form.divider_mm),
      stacking_lip: !!form.stacking_lip,
      magnets: !!form.magnets,
      fillet_mm: round1(form.fillet_mm),
      floor_fillet_mm: round1(form.floor_fillet_mm),
      dividers: dividers
    };
    if (form.layout) {
      var packed = packLayout(form.layout, params);
      if (packed) {
        params.layout = packed.layout;
        params.compartments = packed.compartments;
        params.walls = packed.walls;
        params.dividers = dividersFromWalls(packed.walls);
      }
    }
    return params;
  }

  function paramsToForm(params, unit) {
    var form = defaultForm();
    form.unit = unit === "in" ? "in" : "mm";
    form.grid_x = params.grid_x;
    form.grid_y = params.grid_y;
    form.height_mm = params.height_mm;
    form.wall_mm = params.wall_mm == null ? 1.2 : params.wall_mm;
    form.divider_mm = params.divider_mm == null ? 1.2 : params.divider_mm;
    form.stacking_lip = params.stacking_lip !== false;
    form.magnets = !!params.magnets;
    form.fillet_mm = params.fillet_mm == null ? 5 : params.fillet_mm;
    form.floor_fillet_mm = params.floor_fillet_mm == null ? 2 : params.floor_fillet_mm;
    form.layout = null;
    form.cutSel = [];
    if (params.layout) {
      var packed = packLayout(params.layout, params);
      if (packed) {
        form.layout = packed.layout;
        form.cutSel = packed.compartments.map(function (c) { return c.id; });
      }
    }
    var divSource = params.dividers || [];
    if (form.layout) {
      form.x = { mode: "count", count: 0, height_pct: 100, positions: [] };
      form.y = { mode: "count", count: 0, height_pct: 100, positions: [] };
    } else {
      form.x = axisRow(divSource.filter(function (d) { return d.axis === "x"; }));
      form.y = axisRow(divSource.filter(function (d) { return d.axis === "y"; }));
    }
    return form;
  }

  function axisRow(list) {
    if (!list.length) return { mode: "count", count: 0, height_pct: 100, positions: [] };
    if (list.length === 1 && list[0].count != null && list[0].pos == null) {
      return {
        mode: "count",
        count: list[0].count,
        height_pct: list[0].height_pct == null ? 100 : list[0].height_pct,
        positions: expandEntry(list[0])
      };
    }
    var positions = [];
    list.forEach(function (d) {
      expandEntry(d).forEach(function (p) { positions.push(p); });
    });
    return {
      mode: "pos",
      count: positions.length,
      height_pct: positions[0] ? positions[0].height_pct : 100,
      positions: positions
    };
  }

  function gridMax(printer) { return printer === "U1" ? 6 : 5; }

  function validateParams(params, printer) {
    var max = gridMax(printer);
    if (printer !== "P1P" && printer !== "U1") return { ok: false, error: "printer must be P1P or U1" };
    function intField(name, value, lo, hi) {
      if (!isNum(value) || Math.round(value) !== value || value < lo || value > hi) {
        return "params." + name + " must be a number from " + lo + " to " + hi;
      }
      return "";
    }
    function numField(name, value, lo, hi) {
      if (!isNum(value) || value < lo || value > hi) {
        return "params." + name + " must be a number from " + lo + " to " + hi;
      }
      return "";
    }
    var err = intField("grid_x", params.grid_x, 1, max) || intField("grid_y", params.grid_y, 1, max);
    if (err) return { ok: false, error: err };
    var hMin = params.stacking_lip === false ? 8 : 12;
    err = numField("height_mm", params.height_mm, hMin, 240)
      || numField("wall_mm", params.wall_mm, 0.8, 3)
      || numField("divider_mm", params.divider_mm, 0.8, 3)
      || numField("fillet_mm", params.fillet_mm, 0, 15)
      || numField("floor_fillet_mm", params.floor_fillet_mm, 0, 6);
    if (err) return { ok: false, error: err };
    var divs = params.dividers || [];
    if (divs.length > 16) return { ok: false, error: "params.dividers: up to 16" };
    for (var i = 0; i < divs.length; i++) {
      var d = divs[i];
      if (!d || (d.axis !== "x" && d.axis !== "y")) return { ok: false, error: "params.dividers[" + i + "].axis must be x or y" };
      var hasPos = d.pos != null && d.pos !== "";
      var hasCount = d.count != null && d.count !== "";
      if (hasPos === hasCount) return { ok: false, error: "params.dividers[" + i + "] needs a position or a count" };
      if (hasPos && (!isNum(d.pos) || d.pos < 0.05 || d.pos > 0.95)) {
        return { ok: false, error: "params.dividers[" + i + "].pos must be a number from 0.05 to 0.95" };
      }
      if (hasCount && (!isNum(d.count) || Math.round(d.count) !== d.count || d.count < 1 || d.count > 9)) {
        return { ok: false, error: "params.dividers[" + i + "].count must be a number from 1 to 9" };
      }
      var hp = d.height_pct == null ? 100 : d.height_pct;
      if (!isNum(hp) || hp < 5 || hp > 100) return { ok: false, error: "params.dividers[" + i + "].height_pct must be a number from 5 to 100" };
    }
    err = validateCompartments(params.compartments, params) || validateWalls(params.walls);
    if (err) return { ok: false, error: err };
    if (params.layout != null && params.compartments) {
      var packed = packLayout(params.layout, params);
      if (!packed) return { ok: false, error: "params.layout must be a compartment tree" };
    }
    return { ok: true, error: "", params: params };
  }

  function describeCustom(params) {
    var xs = (params.dividers || []).filter(function (d) { return d.axis === "x"; });
    var ys = (params.dividers || []).filter(function (d) { return d.axis === "y"; });
    var base = params.grid_x + "x" + params.grid_y + " " + round1(params.height_mm) + " mm";
    var text = base;
    if (xs.length || ys.length) {
      if (xs.length === 1 && ys.length === 1 && xs[0].count && ys[0].count && xs[0].pos == null && ys[0].pos == null && xs[0].height_pct === ys[0].height_pct) {
        text += ", dividers " + xs[0].count + "+" + ys[0].count + " at " + xs[0].height_pct + "%";
      } else {
        text += ", dividers " + sideText(xs) + "+" + sideText(ys);
      }
    }
    if (params.compartments && params.compartments.length) {
      text += ", " + params.compartments.length + (params.compartments.length === 1 ? " pocket" : " pockets");
      var cuts = [];
      params.compartments.forEach(function (c) {
        var mm = round1(c.cut_mm);
        if (cuts.indexOf(mm) < 0) cuts.push(mm);
      });
      cuts.sort(function (a, b) { return a - b; });
      var full = cavityMm(params);
      if (cuts.length === 1 && Math.abs(cuts[0] - full) > 0.3) text += " cut " + cuts[0] + " mm";
      else if (cuts.length > 1) text += " cuts " + cuts.join("/") + " mm";
    }
    if (params.fillet_mm != null && params.fillet_mm !== 5) text += " · curve " + round1(params.fillet_mm) + " mm";
    if (params.stacking_lip === false) text += " · no lip";
    if (params.magnets) text += " · magnets";
    return text;
  }

  function sideText(list) {
    if (!list.length) return "0";
    return list.map(function (d) {
      var h = d.height_pct == null ? 100 : d.height_pct;
      var n = d.pos != null ? String(round3(d.pos)) : String(d.count || 1);
      return n + (h !== 100 ? " at " + h + "%" : "");
    }).join("&");
  }

  function canQueue(entry) {
    if (!entry || typeof entry !== "object") return false;
    var dl = entry.download || {};
    if (entry.link_only || dl.status === "login_required" || dl.status === "link_only") return false;
    if (dl.status && dl.status !== "works") return false;
    return dl.status === "works";
  }

  function variantValue(entry, variant) {
    if (entry.site === "makerworld") {
      if (variant && variant.id != null) return String(variant.id);
      if (entry.default_variant_id != null) return String(entry.default_variant_id);
    }
    if (variant && variant.name) return String(variant.name);
    return entry.default_variant ? String(entry.default_variant) : "";
  }

  function variantLabel(entry, variant) {
    if (variant && variant.name) return String(variant.name);
    return entry.default_variant ? String(entry.default_variant) : "";
  }

  function findVariant(entry, value) {
    var list = entry.variants || [];
    var wanted = value == null ? "" : String(value);
    for (var i = 0; i < list.length; i++) {
      if (variantValue(entry, list[i]) === wanted) return list[i];
    }
    return null;
  }

  function defaultChoice(entry) {
    var value = variantValue(entry, null);
    var found = findVariant(entry, value);
    return {
      qty: 1,
      on: false,
      variant: value,
      label: variantLabel(entry, found) || (entry.default_variant || "")
    };
  }

  function buildCatalogItem(entry, choice, printer, infill) {
    var item = {
      kind: "catalog",
      printer: printer,
      qty: choice && choice.qty ? choice.qty : 1,
      infill_pattern: infill.pattern,
      infill_pct: infill.pct,
      catalog_id: entry.id,
      title: String(entry.title || "").slice(0, 200),
      source_url: entry.url
    };
    if (choice && choice.variant) item.variant = String(choice.variant).slice(0, 200);
    return item;
  }

  function buildCustomItem(params, printer, qty, infill) {
    var title = "Custom bin " + describeCustom(params);
    return {
      kind: "custom",
      printer: printer,
      qty: qty,
      infill_pattern: infill.pattern,
      infill_pct: infill.pct,
      title: title.slice(0, 200),
      params: params
    };
  }

  function validateJob(item) {
    if (!item || (item.printer !== "P1P" && item.printer !== "U1")) return "printer must be P1P or U1";
    if (!isNum(item.qty) || Math.round(item.qty) !== item.qty || item.qty < 1 || item.qty > 10) return "qty must be a number from 1 to 10";
    if (INFILL.indexOf(item.infill_pattern) < 0) return "infill_pattern must be lightning, grid, gyroid, cubic, triangles, honeycomb, rectilinear, crosshatch or adaptivecubic";
    if (!isNum(item.infill_pct) || item.infill_pct < 0 || item.infill_pct > 100) return "infill_pct must be a number from 0 to 100";
    if (item.kind === "custom") return validateParams(item.params, item.printer).error;
    if (!item.catalog_id) return "catalog_id is required";
    if (!item.title) return "title is required";
    if (item.variant && String(item.variant).length > 200) return "variant must be 200 characters or less";
    return "";
  }

  function num(n) {
    var r = round1(n);
    return (Math.round(r) === r ? String(Math.round(r)) : r.toFixed(1));
  }

  function shadeForCut(cut, full) {
    var t = full > 0 ? Math.max(0, Math.min(1, Number(cut) / full)) : 1;
    var v = Math.round(214 - 70 * t);
    return "rgb(" + v + "," + (v + 12) + "," + (v + 28) + ")";
  }

  function compartmentOverlay(params, ox, oy, W, D, opts) {
    opts = opts || {};
    var leaves = params.compartments || [];
    if (!leaves.length) return "";
    var wall = Number(params.wall_mm == null ? 1.2 : params.wall_mm);
    var thick = Number(params.divider_mm == null ? 1.2 : params.divider_mm);
    var iw = Math.max(0, W - 2 * wall);
    var id = Math.max(0, D - 2 * wall);
    var full = cavityMm(params);
    var selected = {};
    (opts.selected || []).forEach(function (idSel) { selected[idSel] = 1; });
    var parts = [];
    (params.walls || []).forEach(function (seg) {
      if (seg.axis === "x") {
        var x = ox + wall + seg.pos * iw;
        var y = oy + wall + (1 - seg.s1) * id;
        var h = (seg.s1 - seg.s0) * id;
        parts.push('<rect x="' + round1(x - thick / 2) + '" y="' + round1(y) + '" width="' + thick + '" height="' + round1(h) + '" fill="#1e4e96" pointer-events="none"/>');
      } else {
        var y2 = oy + wall + (1 - seg.pos) * id;
        var x2 = ox + wall + seg.s0 * iw;
        var w2 = (seg.s1 - seg.s0) * iw;
        parts.push('<rect x="' + round1(x2) + '" y="' + round1(y2 - thick / 2) + '" width="' + round1(w2) + '" height="' + thick + '" fill="#1e4e96" pointer-events="none"/>');
      }
    });
    leaves.forEach(function (leaf) {
      var x = ox + wall + leaf.x0 * iw + (leaf.x0 > 0.01 ? thick / 2 : 0);
      var right = ox + wall + leaf.x1 * iw - (leaf.x1 < 0.99 ? thick / 2 : 0);
      var top = oy + wall + (1 - leaf.y1) * id + (leaf.y1 < 0.99 ? thick / 2 : 0);
      var bot = oy + wall + (1 - leaf.y0) * id - (leaf.y0 > 0.01 ? thick / 2 : 0);
      var w = Math.max(0.2, right - x);
      var h = Math.max(0.2, bot - top);
      var on = !!selected[leaf.id];
      var hit = opts.interactive ? ' data-act="pick-cut" data-id="' + leaf.id + '" role="button" aria-pressed="' + (on ? "true" : "false") + '" aria-label="Pocket ' + num(leaf.cut_mm) + ' mm"' : "";
      parts.push('<rect x="' + round1(x) + '" y="' + round1(top) + '" width="' + round1(w) + '" height="' + round1(h) + '" fill="' + shadeForCut(leaf.cut_mm, full) + '" stroke="' + (on ? "#3ef0ff" : "transparent") + '" stroke-width="' + (on ? 1.8 : 0) + '"' + hit + "/>");
      if (on) {
        parts.push('<rect x="' + round1(x) + '" y="' + round1(top) + '" width="' + round1(Math.min(3.2, w)) + '" height="' + round1(Math.min(3.2, h)) + '" fill="#3ef0ff" pointer-events="none"/>');
      }
      if (!opts.mini && w > 10 && h > 8) {
        parts.push('<text x="' + round1(x + w / 2) + '" y="' + round1(top + h / 2 + 2) + '" text-anchor="middle" fill="#102033" font-size="' + (h < 16 ? 5 : 7) + '" font-family="ui-monospace,monospace" pointer-events="none">' + num(leaf.cut_mm) + "</text>");
      }
    });
    return parts.join("");
  }

  function topViewSvg(params, opts) {
    opts = opts || {};
    var W = outerMm(params.grid_x);
    var D = outerMm(params.grid_y);
    var wall = Number(params.wall_mm == null ? 1.2 : params.wall_mm);
    var t = Number(params.divider_mm == null ? 1.2 : params.divider_mm);
    var parts = [];
    parts.push('<rect x="0" y="0" width="' + W + '" height="' + D + '" rx="' + CORNER + '" fill="#2a62b0"/>');
    var iw = Math.max(0, W - 2 * wall);
    var id = Math.max(0, D - 2 * wall);
    parts.push('<rect x="' + wall + '" y="' + wall + '" width="' + iw + '" height="' + id + '" rx="' + Math.max(0, CORNER - wall) + '" fill="#d5e4f5"/>');
    if (params.magnets) {
      var pitch = 42;
      var inset = 0.25;
      for (var ix = 0; ix < params.grid_x; ix++) {
        for (var iy = 0; iy < params.grid_y; iy++) {
          [8, pitch - 8].forEach(function (dx) {
            [8, pitch - 8].forEach(function (dy) {
              var x = inset + ix * pitch + dx;
              var yUp = inset + iy * pitch + dy;
              var y = D - yUp;
              parts.push('<circle cx="' + round1(x) + '" cy="' + round1(y) + '" r="1.6" fill="#1a3358"/>');
            });
          });
        }
      }
    }
    var handle = opts.handles || {};
    var seen = { x: 0, y: 0 };
    if (params.compartments && params.compartments.length) {
      parts.push(compartmentOverlay(params, 0, 0, W, D, {
        selected: opts.selected || [],
        mini: !!opts.mini,
        interactive: !opts.mini
      }));
    } else expandedDividers(params).forEach(function (div) {
      var idx = seen[div.axis]++;
      var partial = div.height_pct < 99.5;
      var fill = partial ? "#8fb4e4" : "#1e4e96";
      var top = dividerTopMm(params, div.height_pct);
      var drag = handle === true || handle[div.axis];
      var hit = drag ? ' class="gf-handle" data-axis="' + div.axis + '" data-i="' + idx + '"' : "";
      if (div.axis === "x") {
        var x = div.pos * W;
        parts.push('<rect x="' + round1(x - t / 2) + '" y="' + wall + '" width="' + t + '" height="' + id + '" fill="' + fill + '"' + hit + "/>");
        if (drag) {
          parts.push('<rect class="gf-handle" data-axis="x" data-i="' + idx + '" x="' + round1(x - 8) + '" y="' + wall + '" width="16" height="' + id + '" fill="transparent"/>');
          parts.push('<circle class="gf-handle" data-axis="x" data-i="' + idx + '" cx="' + round1(x) + '" cy="' + round1(D / 2) + '" r="7" fill="#ffb020" stroke="#102033" stroke-width="0.6"/>');
        }
        if (partial && !opts.mini) {
          parts.push('<text x="' + round1(x) + '" y="' + round1(D / 2 - 9) + '" text-anchor="middle" fill="#102033" font-size="7" font-family="ui-monospace,monospace">' + num(top) + "</text>");
        }
      } else {
        var y = D - div.pos * D;
        parts.push('<rect x="' + wall + '" y="' + round1(y - t / 2) + '" width="' + iw + '" height="' + t + '" fill="' + fill + '"' + hit + "/>");
        if (drag) {
          parts.push('<rect class="gf-handle" data-axis="y" data-i="' + idx + '" x="' + wall + '" y="' + round1(y - 8) + '" width="' + iw + '" height="16" fill="transparent"/>');
          parts.push('<circle class="gf-handle" data-axis="y" data-i="' + idx + '" cx="' + round1(W / 2) + '" cy="' + round1(y) + '" r="7" fill="#ffb020" stroke="#102033" stroke-width="0.6"/>');
        }
        if (partial && !opts.mini) {
          parts.push('<text x="' + round1(W / 2) + '" y="' + round1(y - 9) + '" text-anchor="middle" fill="#102033" font-size="7" font-family="ui-monospace,monospace">' + num(top) + "</text>");
        }
      }
    });
    var idAttr = opts.mini ? "" : ' id="gf-top-svg"';
    var cls = opts.mini ? "gf-mini-svg" : "gf-diagram";
    return '<svg' + idAttr + ' class="' + cls + '" viewBox="0 0 ' + W + " " + D + '" role="img" aria-label="Top view">' + parts.join("") + "</svg>";
  }

  function sideViewSvg(params, opts) {
    if (params.compartments && params.compartments.length) return sideCompartmentSvg(params, opts || {});
    var exp = expandedDividers(params);
    var useY = !exp.some(function (d) { return d.axis === "x"; }) && exp.some(function (d) { return d.axis === "y"; });
    var along = useY ? "y" : "x";
    var span = outerMm(useY ? params.grid_y : params.grid_x);
    var H = Number(params.height_mm);
    var wall = Number(params.wall_mm == null ? 1.2 : params.wall_mm);
    var t = Number(params.divider_mm == null ? 1.2 : params.divider_mm);
    var lip = params.stacking_lip ? LIP : 0;
    var fillet = Number(params.fillet_mm == null ? 5 : params.fillet_mm);
    var floorFillet = Number(params.floor_fillet_mm == null ? 2 : params.floor_fillet_mm);
    var yF = H - FLOOR;
    var parts = [];
    parts.push('<rect x="0" y="0" width="' + span + '" height="' + H + '" fill="#2a62b0"/>');
    var cavH = Math.max(0, H - lip - FLOOR);
    parts.push('<rect x="' + wall + '" y="' + lip + '" width="' + Math.max(0, span - 2 * wall) + '" height="' + cavH + '" fill="#e7eef3"/>');
    if (lip > 0) {
      parts.push('<rect x="' + wall + '" y="0" width="2.2" height="' + lip + '" fill="#1e4e96"/>');
      parts.push('<rect x="' + (span - wall - 2.2) + '" y="0" width="2.2" height="' + lip + '" fill="#1e4e96"/>');
    }
    function pie(xFace, side) {
      var r = Math.min(floorFillet, Math.max(0, cavH));
      if (r < 0.15) return;
      if (side < 0) {
        parts.push('<path fill="#2a62b0" d="M ' + (xFace - r) + " " + yF + " A " + r + " " + r + " 0 0 1 " + xFace + " " + (yF - r) + " L " + xFace + " " + yF + ' Z"/>');
      } else {
        parts.push('<path fill="#2a62b0" d="M ' + (xFace + r) + " " + yF + " A " + r + " " + r + " 0 0 0 " + xFace + " " + (yF - r) + " L " + xFace + " " + yF + ' Z"/>');
      }
    }
    pie(wall, -1);
    pie(span - wall, 1);
    var walls = exp.filter(function (d) { return d.axis === along; }).sort(function (a, b) { return a.pos - b.pos; });
    walls.forEach(function (div, idx) {
      var cx = div.pos * span;
      var L = cx - t / 2;
      var R = cx + t / 2;
      var top = dividerTopMm(params, div.height_pct);
      var yTop = H - top;
      var prevR = idx === 0 ? wall : (walls[idx - 1].pos * span + t / 2);
      var nextL = idx === walls.length - 1 ? span - wall : (walls[idx + 1].pos * span - t / 2);
      var rise = Math.max(0, top - FLOOR);
      var r = Math.max(0, Math.min(fillet, rise, L - prevR, nextL - R));
      if (r >= 0.2 && top > FLOOR + 0.2) {
        parts.push('<path fill="#24589f" d="M ' + (L - r) + " " + yF +
          " A " + r + " " + r + " 0 0 1 " + L + " " + (yF - r) +
          " L " + L + " " + yTop +
          " L " + R + " " + yTop +
          " L " + R + " " + (yF - r) +
          " A " + r + " " + r + " 0 0 1 " + (R + r) + " " + yF +
          ' Z"/>');
      } else if (top > FLOOR) {
        parts.push('<rect x="' + L + '" y="' + yTop + '" width="' + t + '" height="' + (top - FLOOR) + '" fill="#24589f"/>');
      }
      parts.push('<text x="' + cx + '" y="' + Math.max(8, yTop - 1.5) + '" text-anchor="middle" fill="#102033" font-size="6" font-family="ui-monospace,monospace">' + num(top) + "</text>");
    });
    return '<svg id="gf-side-svg" class="gf-diagram" viewBox="0 0 ' + span + " " + H + '" role="img" aria-label="Side section through a divider">' + parts.join("") + "</svg>";
  }

  function sideCompartmentSvg(params, opts) {
    var W = outerMm(params.grid_x);
    var H = Number(params.height_mm);
    var wall = Number(params.wall_mm == null ? 1.2 : params.wall_mm);
    var thick = Number(params.divider_mm == null ? 1.2 : params.divider_mm);
    var lip = params.stacking_lip === false ? 0 : LIP;
    var iw = Math.max(0, W - 2 * wall);
    var slice = 0.5;
    var leaves = params.compartments;
    if (opts.selected && opts.selected.length === 1) {
      var chosen = null;
      leaves.forEach(function (leaf) { if (leaf.id === opts.selected[0]) chosen = leaf; });
      if (chosen) slice = (Number(chosen.y0) + Number(chosen.y1)) / 2;
    }
    var row = leaves.filter(function (leaf) { return leaf.y0 < slice - 0.001 && leaf.y1 > slice + 0.001; })
      .sort(function (a, b) { return a.x0 - b.x0; });
    if (!row.length) row = leaves.slice().sort(function (a, b) { return a.x0 - b.x0; });
    var parts = [];
    parts.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#2a62b0"/>');
    row.forEach(function (leaf) {
      var x = wall + leaf.x0 * iw;
      var w = Math.max(0.2, (leaf.x1 - leaf.x0) * iw);
      var open = Math.max(0.2, Math.min(Number(leaf.cut_mm), H - lip - 0.2));
      parts.push('<rect x="' + round1(x) + '" y="' + lip + '" width="' + round1(w) + '" height="' + round1(open) + '" fill="#e7eef3"/>');
      var on = opts.selected && opts.selected.indexOf(leaf.id) >= 0;
      if (on) parts.push('<rect x="' + round1(x) + '" y="' + lip + '" width="' + round1(w) + '" height="' + round1(Math.min(2.2, open)) + '" fill="#3ef0ff"/>');
      parts.push('<text x="' + round1(x + w / 2) + '" y="' + round1(lip + Math.min(open, 10)) + '" text-anchor="middle" fill="#102033" font-size="6" font-family="ui-monospace,monospace">' + num(leaf.cut_mm) + "</text>");
    });
    (params.walls || []).forEach(function (seg) {
      if (seg.axis !== "x") return;
      if (!(seg.s0 < slice && seg.s1 > slice)) return;
      var x = wall + seg.pos * iw;
      var rise = Math.max(0, H - lip - FLOOR);
      parts.push('<rect x="' + round1(x - thick / 2) + '" y="' + lip + '" width="' + thick + '" height="' + round1(rise) + '" fill="#1e4e96"/>');
    });
    if (lip > 0) {
      parts.push('<rect x="' + wall + '" y="0" width="2.2" height="' + lip + '" fill="#163e78"/>');
      parts.push('<rect x="' + (W - wall - 2.2) + '" y="0" width="2.2" height="' + lip + '" fill="#163e78"/>');
    }
    return '<svg id="gf-side-svg" class="gf-diagram" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Side section through the pockets">' + parts.join("") + "</svg>";
  }

  function readout(params) {
    var lines = [outerMm(params.grid_x) + " × " + outerMm(params.grid_y) + " × " + round1(params.height_mm) + " mm"];
    if (params.compartments && params.compartments.length) {
      var bits = params.compartments.map(function (c) { return num(c.cut_mm) + " mm"; });
      var unique = [];
      bits.forEach(function (b) { if (unique.indexOf(b) < 0) unique.push(b); });
      lines.push(params.compartments.length + (params.compartments.length === 1 ? " pocket" : " pockets") + " · cut " + unique.join(" / "));
      return lines;
    }
    var bits2 = [];
    expandedDividers(params).forEach(function (d) {
      bits2.push((d.axis === "x" ? "across" : "along") + " " + num(dividerTopMm(params, d.height_pct)) + " mm");
    });
    if (bits2.length) lines.push(bits2.join(" · "));
    else lines.push("No dividers");
    return lines;
  }

  /* Build-plate arranger. Bins are whole Gridfinity cells (42 mm pitch, 0.5 mm
     clearance). Half cells exist only as base-plate filler in the drawer
     planner, not as a bin size, so the plate does not offer them.
     Gridfinity bins never get a brim. */
  var PLATE_MARGIN = 1;
  var PLATE_GAP = 0.5;
  var GRID_STEP = 1;

  function bedMm(printer) { return printer === "U1" ? 270 : 256; }

  function wholeCell(n, max) {
    var num = Number(n);
    if (!isNum(num)) return { ok: false, error: "Use a whole number of grid cells." };
    var rounded = Math.round(num);
    if (Math.abs(num - rounded) > 1e-6) {
      return { ok: false, error: "Bins use whole grid cells. Half cells are only the base-plate filler, not a bin size." };
    }
    if (rounded < GRID_STEP || rounded > max) return { ok: false, error: "Grid size must be from 1 to " + max + "." };
    return { ok: true, value: rounded };
  }

  function plateBinSize(bin) {
    return { w: outerMm(bin.grid_x), d: outerMm(bin.grid_y) };
  }

  function plateRect(bin) {
    var size = plateBinSize(bin);
    return { x: Number(bin.x) || 0, y: Number(bin.y) || 0, w: size.w, d: size.d, id: bin.id };
  }

  function plateHits(bins, rect, ignoreId) {
    var need = PLATE_GAP - 0.05;
    for (var i = 0; i < bins.length; i++) {
      var other = plateRect(bins[i]);
      if (ignoreId && bins[i].id === ignoreId) continue;
      var apart = rect.x + rect.w + need <= other.x || other.x + other.w + need <= rect.x ||
        rect.y + rect.d + need <= other.y || other.y + other.d + need <= rect.y;
      if (!apart) return true;
    }
    return false;
  }

  function clampPlatePos(x, y, w, d, bed) {
    var maxX = bed - PLATE_MARGIN - w;
    var maxY = bed - PLATE_MARGIN - d;
    return {
      x: round1(Math.max(PLATE_MARGIN, Math.min(maxX, x))),
      y: round1(Math.max(PLATE_MARGIN, Math.min(maxY, y)))
    };
  }

  function fitsBedSize(w, d, bed) {
    return w + 2 * PLATE_MARGIN <= bed + 0.05 && d + 2 * PLATE_MARGIN <= bed + 0.05;
  }

  function findOpenSpot(bins, gridX, gridY, printer) {
    var size = { w: outerMm(gridX), d: outerMm(gridY) };
    var bed = bedMm(printer);
    if (!fitsBedSize(size.w, size.d, bed)) return null;
    var maxX = bed - PLATE_MARGIN - size.w;
    var maxY = bed - PLATE_MARGIN - size.d;
    var steps = [42, 7, 1];
    for (var s = 0; s < steps.length; s++) {
      var step = steps[s];
      for (var y = PLATE_MARGIN; y <= maxY + 0.01; y += step) {
        for (var x = PLATE_MARGIN; x <= maxX + 0.01; x += step) {
          var rect = { x: round1(x), y: round1(y), w: size.w, d: size.d };
          if (!plateHits(bins, rect, null)) return { x: rect.x, y: rect.y };
        }
      }
    }
    return null;
  }

  function cleanHeight(mm) {
    var n = round1(mm);
    if (!isNum(n) || n < 12 || n > 240) return { ok: false, error: "Height must be from 12 to 240 mm." };
    return { ok: true, value: n };
  }

  function cleanCount(n) {
    var v = Math.round(Number(n));
    if (!isNum(Number(n)) || Math.abs(Number(n) - v) > 1e-6 || v < 0 || v > 9) {
      return { ok: false, error: "Divider count must be a whole number from 0 to 9." };
    }
    return { ok: true, value: v };
  }

  function cleanPct(n) {
    var v = Math.round(Number(n));
    if (!isNum(Number(n)) || v < 5 || v > 100) return { ok: false, error: "Divider height must be from 5 to 100%." };
    return { ok: true, value: v };
  }

  function blankPlateBin(spec, printer) {
    var max = gridMax(printer);
    var gx = wholeCell(spec.grid_x, max);
    if (!gx.ok) return gx;
    var gy = wholeCell(spec.grid_y, max);
    if (!gy.ok) return gy;
    var size = { w: outerMm(gx.value), d: outerMm(gy.value) };
    if (!fitsBedSize(size.w, size.d, bedMm(printer))) {
      return { ok: false, error: "That bin does not fit the " + bedMm(printer) + " mm plate." };
    }
    var height = cleanHeight(spec.height_mm == null ? 42 : spec.height_mm);
    if (!height.ok) return height;
    var dx = cleanCount(spec.divX == null ? 0 : spec.divX);
    if (!dx.ok) return dx;
    var dy = cleanCount(spec.divY == null ? 0 : spec.divY);
    if (!dy.ok) return dy;
    var pct = cleanPct(spec.divHeightPct == null ? 100 : spec.divHeightPct);
    if (!pct.ok) return pct;
    var bin = {
      id: spec.id ? String(spec.id) : "",
      x: 0,
      y: 0,
      grid_x: gx.value,
      grid_y: gy.value,
      height_mm: height.value,
      divX: dx.value,
      divY: dy.value,
      divHeightPct: (dx.value || dy.value) ? pct.value : 100,
      twoTone: printer === "U1" && !!spec.twoTone,
      name: spec.name ? String(spec.name).trim().slice(0, 60) : "",
      layout: null,
      compartments: null,
      walls: null
    };
    if (spec.layout) {
      var fitted = spec.layout;
      if (spec.prev_height_mm != null && Math.abs(Number(spec.prev_height_mm) - height.value) > 0.05) {
        fitted = refitLayout(spec.layout, { height_mm: spec.prev_height_mm, stacking_lip: true }, { height_mm: height.value, stacking_lip: true });
      }
      var packed = packLayout(fitted, { height_mm: height.value, stacking_lip: true, wall_mm: 1.2, divider_mm: 1.2 });
      if (packed && !validateCompartments(packed.compartments, { height_mm: height.value, stacking_lip: true })) {
        bin.layout = packed.layout;
        bin.compartments = packed.compartments;
        bin.walls = packed.walls;
        bin.divX = 0;
        bin.divY = 0;
        bin.divHeightPct = 100;
      }
    }
    return { ok: true, bin: bin };
  }

  function copyBins(bins) {
    return (bins || []).map(function (b) {
      return {
        id: b.id, x: b.x, y: b.y, grid_x: b.grid_x, grid_y: b.grid_y,
        height_mm: b.height_mm, divX: b.divX, divY: b.divY,
        divHeightPct: b.divHeightPct, twoTone: !!b.twoTone, name: b.name || "",
        layout: b.layout || null, compartments: b.compartments || null, walls: b.walls || null
      };
    });
  }

  function tryMovePlateBin(bins, id, x, y, printer) {
    var next = copyBins(bins);
    var bin = null;
    for (var i = 0; i < next.length; i++) if (next[i].id === id) bin = next[i];
    if (!bin) return { ok: false, bins: bins, error: "That bin is not on the plate." };
    var size = plateBinSize(bin);
    var pos = clampPlatePos(x, y, size.w, size.d, bedMm(printer));
    var rect = { x: pos.x, y: pos.y, w: size.w, d: size.d };
    if (plateHits(next, rect, id)) return { ok: false, bins: bins, error: "That overlaps another bin." };
    bin.x = pos.x;
    bin.y = pos.y;
    return { ok: true, bins: next, error: "" };
  }

  function tryUpdatePlateBin(bins, id, patch, printer) {
    var next = copyBins(bins);
    var bin = null;
    for (var i = 0; i < next.length; i++) if (next[i].id === id) bin = next[i];
    if (!bin) return { ok: false, bins: bins, error: "That bin is not on the plate." };
    var spec = {
      id: bin.id,
      grid_x: patch.grid_x == null ? bin.grid_x : patch.grid_x,
      grid_y: patch.grid_y == null ? bin.grid_y : patch.grid_y,
      height_mm: patch.height_mm == null ? bin.height_mm : patch.height_mm,
      divX: patch.divX == null ? bin.divX : patch.divX,
      divY: patch.divY == null ? bin.divY : patch.divY,
      divHeightPct: patch.divHeightPct == null ? bin.divHeightPct : patch.divHeightPct,
      twoTone: patch.twoTone == null ? bin.twoTone : patch.twoTone,
      layout: patch.layout === undefined ? bin.layout : patch.layout,
      prev_height_mm: bin.height_mm
    };
    var cleaned = blankPlateBin(spec, printer);
    if (!cleaned.ok) return { ok: false, bins: bins, error: cleaned.error };
    var updated = cleaned.bin;
    updated.id = bin.id;
    updated.x = bin.x;
    updated.y = bin.y;
    var size = plateBinSize(updated);
    var pos = clampPlatePos(updated.x, updated.y, size.w, size.d, bedMm(printer));
    updated.x = pos.x;
    updated.y = pos.y;
    var rect = { x: updated.x, y: updated.y, w: size.w, d: size.d };
    var rotated = false;
    if (plateHits(next, rect, id) && updated.grid_x !== updated.grid_y) {
      var altSpec = rotatedSpec(spec); altSpec.id = bin.id;
      var alt = blankPlateBin(altSpec, printer);
      if (alt.ok) {
        var aSize = plateBinSize(alt.bin);
        var aPos = clampPlatePos(bin.x, bin.y, aSize.w, aSize.d, bedMm(printer));
        var aRect = { x: aPos.x, y: aPos.y, w: aSize.w, d: aSize.d };
        if (!plateHits(next, aRect, id)) { updated = alt.bin; updated.id = bin.id; updated.x = aPos.x; updated.y = aPos.y; rotated = true; }
        else {
          var spot = findOpenSpot(next.filter(function (b) { return b.id !== id; }), alt.bin.grid_x, alt.bin.grid_y, printer);
          if (spot) { updated = alt.bin; updated.id = bin.id; updated.x = spot.x; updated.y = spot.y; rotated = true; }
        }
      }
    }
    if (!rotated && plateHits(next, { x: updated.x, y: updated.y, w: plateBinSize(updated).w, d: plateBinSize(updated).d }, id)) return { ok: false, bins: bins, error: "The new size overlaps another bin, even rotated." };
    for (var j = 0; j < next.length; j++) if (next[j].id === id) next[j] = updated;
    return { ok: true, bins: next, bin: updated, rotated: rotated, error: "" };
  }

  /* A 1x3 bin is the same bin as 3x1: if the asked orientation has no
     open spot, auto-rotate it (dividers swap axes too) and fit that. */
  function rotatedSpec(spec) {
    var out = {};
    for (var k in spec) out[k] = spec[k];
    out.grid_x = spec.grid_y; out.grid_y = spec.grid_x;
    out.divX = spec.divY == null ? 0 : spec.divY;
    out.divY = spec.divX == null ? 0 : spec.divX;
    if (spec.layout) out.layout = null; /* pocket layout is orientation-specific */
    return out;
  }
  function addPlateBin(bins, spec, printer) {
    var cleaned = blankPlateBin(spec, printer);
    if (!cleaned.ok) return { ok: false, bins: bins, error: cleaned.error };
    if ((bins || []).length >= 24) return { ok: false, bins: bins, error: "The plate holds up to 24 bins." };
    var spot = findOpenSpot(bins, cleaned.bin.grid_x, cleaned.bin.grid_y, printer);
    var rotated = false;
    if (!spot && cleaned.bin.grid_x !== cleaned.bin.grid_y) {
      var alt = blankPlateBin(rotatedSpec(spec), printer);
      if (alt.ok) {
        spot = findOpenSpot(bins, alt.bin.grid_x, alt.bin.grid_y, printer);
        if (spot) { cleaned = alt; rotated = true; }
      }
    }
    if (!spot) return { ok: false, bins: bins, error: "No open spot on the plate for that size, even rotated." };
    var bin = cleaned.bin;
    bin.x = spot.x;
    bin.y = spot.y;
    bin.id = spec.id ? String(spec.id) : ("b" + Math.random().toString(36).slice(2, 8));
    return { ok: true, bins: (bins || []).concat([bin]), bin: bin, rotated: rotated, error: "" };
  }

  function sanitizePlate(list, printer) {
    var dropped = 0;
    var strippedTone = false;
    var bins = [];
    if (!Array.isArray(list)) return { bins: bins, dropped: 0, strippedTone: false };
    list.forEach(function (raw) {
      if (!raw || typeof raw !== "object") { dropped++; return; }
      var wantedTone = !!raw.twoTone;
      var cleaned = blankPlateBin(raw, printer);
      if (!cleaned.ok) { dropped++; return; }
      if (wantedTone && !cleaned.bin.twoTone) strippedTone = true;
      var size = plateBinSize(cleaned.bin);
      var pos = clampPlatePos(Number(raw.x) || PLATE_MARGIN, Number(raw.y) || PLATE_MARGIN, size.w, size.d, bedMm(printer));
      cleaned.bin.x = pos.x;
      cleaned.bin.y = pos.y;
      cleaned.bin.id = raw.id ? String(raw.id) : ("b" + bins.length);
      var rect = plateRect(cleaned.bin);
      if (plateHits(bins, rect, null)) {
        var spot = findOpenSpot(bins, cleaned.bin.grid_x, cleaned.bin.grid_y, printer);
        if (!spot) { dropped++; return; }
        cleaned.bin.x = spot.x;
        cleaned.bin.y = spot.y;
      }
      bins.push(cleaned.bin);
    });
    return { bins: bins, dropped: dropped, strippedTone: strippedTone };
  }

  /* Quick capture: "3x1 for pliers", "2 x 3x1x6u pliers", "pliers 3 by 1 42mm".
     Height defaults to 42mm (6u) when not said. Name is whatever is left. */
  function parseQuickCapture(text) {
    var raw = String(text || "").trim();
    if (!raw) return { ok: false, error: "Type a size and a name, like 3x1 for pliers." };
    var s = " " + raw.toLowerCase().replace(/×/g, "x") + " ";
    var qty = 1, qm = s.match(/^\s*(\d+)\s*(?:x|×|of)\s+(?=\d+\s*x\s*\d+)/);
    if (qm) { qty = Math.max(1, Math.min(24, Number(qm[1]))); s = s.slice(qm[0].length - 1); }
    var m = s.match(/(\d+)\s*(?:x|by)\s*(\d+)(?:\s*x\s*(\d+(?:\.\d+)?)\s*(u|mm)?)?/);
    if (!m) return { ok: false, error: "No size found. Try 3x1 for pliers." };
    var gx = Number(m[1]), gy = Number(m[2]);
    if (gx < 1 || gx > 6 || gy < 1 || gy > 6) return { ok: false, error: "Bins are 1 to 6 cells each way." };
    var height = 42;
    if (m[3] != null) height = m[4] === "mm" ? Number(m[3]) : Number(m[3]) * 7;
    var rest = (s.slice(0, m.index) + " " + s.slice(m.index + m[0].length))
      .replace(/\b(\d+(?:\.\d+)?)\s*(u|mm)\b/, function (_, n, unit) { height = unit === "mm" ? Number(n) : Number(n) * 7; return " "; })
      .replace(/^\s*(for|to|bin|gridfinity)\b/g, " ")
      .replace(/\b(for|bin|gridfinity)\s*$/g, " ")
      .replace(/\s+/g, " ").trim();
    if (height < 14 || height > 140) return { ok: false, error: "Height must be 14 to 140mm (2u to 20u)." };
    var name = rest ? rest.charAt(0).toUpperCase() + rest.slice(1) : "";
    return { ok: true, qty: qty, grid_x: gx, grid_y: gy, height_mm: Math.round(height), name: name };
  }

  /* Fill one bed from the queue, oldest first. A bin that does not fit stays
     queued and smaller later bins still fill the gaps. Rotation is allowed
     (3x1 is 1x3). Returns the plate plus which queue ids were used/left. */
  function fillBed(queue, printer) {
    var bins = [], used = [], left = [];
    (queue || []).forEach(function (q) {
      var added = addPlateBin(bins, {
        id: q.id, name: q.name || "", grid_x: q.grid_x, grid_y: q.grid_y,
        height_mm: q.height_mm || 42, divX: q.divX || 0, divY: q.divY || 0,
        twoTone: !!q.twoTone
      }, printer);
      if (added.ok) { bins = added.bins; used.push(q.id); }
      else left.push(q.id);
    });
    var cells = bins.reduce(function (n, b) { return n + b.grid_x * b.grid_y; }, 0);
    var across = Math.floor((bedMm(printer) - 2 * PLATE_MARGIN + PLATE_GAP) / (CELL + PLATE_GAP - 0.5));
    return { bins: bins, usedIds: used, leftIds: left, cellsUsed: cells, cellsTotal: across * across, bedMm: bedMm(printer) };
  }

  return {
    CELL: CELL,
    FLOOR: FLOOR,
    LIP: LIP,
    INFILL: INFILL,
    MM_CHIPS: MM_CHIPS,
    IN_CHIPS: IN_CHIPS,
    round1: round1,
    outerMm: outerMm,
    fmtStat: fmtStat,
    fmtMinutes: fmtMinutes,
    fmtGrams: fmtGrams,
    mmToIn: mmToIn,
    inToMm: inToMm,
    exampleParams: exampleParams,
    defaultForm: defaultForm,
    formToParams: formToParams,
    paramsToForm: paramsToForm,
    expandedDividers: expandedDividers,
    dividerTopMm: dividerTopMm,
    cavityMm: cavityMm,
    clampCut: clampCut,
    COMPARTMENT_PRESETS: COMPARTMENT_PRESETS,
    presetLayout: presetLayout,
    packLayout: packLayout,
    flattenLayout: flattenLayout,
    leafIds: leafIds,
    leafBox: leafBox,
    leafShare: leafShare,
    splitLeaf: splitLeaf,
    mergeLeaf: mergeLeaf,
    setShare: setShare,
    setCuts: setCuts,
    refitLayout: refitLayout,
    compartmentOverlay: compartmentOverlay,
    validateParams: validateParams,
    validateJob: validateJob,
    describeCustom: describeCustom,
    canQueue: canQueue,
    variantValue: variantValue,
    variantLabel: variantLabel,
    defaultChoice: defaultChoice,
    buildCatalogItem: buildCatalogItem,
    buildCustomItem: buildCustomItem,
    gridMax: gridMax,
    topViewSvg: topViewSvg,
    sideViewSvg: sideViewSvg,
    readout: readout,
    PLATE_MARGIN: PLATE_MARGIN,
    PLATE_GAP: PLATE_GAP,
    GRID_STEP: GRID_STEP,
    bedMm: bedMm,
    wholeCell: wholeCell,
    plateBinSize: plateBinSize,
    findOpenSpot: findOpenSpot,
    addPlateBin: addPlateBin,
    parseQuickCapture: parseQuickCapture,
    fillBed: fillBed,
    rotatedSpec: rotatedSpec,
    tryMovePlateBin: tryMovePlateBin,
    tryUpdatePlateBin: tryUpdatePlateBin,
    sanitizePlate: sanitizePlate,
    plateHits: plateHits
  };
});
