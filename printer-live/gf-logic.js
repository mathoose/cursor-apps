/* Gridfinity shop + custom bin math. No network, no DOM.
   Params match the live bin-queue function (see APP_SPEC). */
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
    return {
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
    form.x = axisRow((params.dividers || []).filter(function (d) { return d.axis === "x"; }));
    form.y = axisRow((params.dividers || []).filter(function (d) { return d.axis === "y"; }));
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
    expandedDividers(params).forEach(function (div) {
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

  function sideViewSvg(params) {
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

  function readout(params) {
    var lines = [outerMm(params.grid_x) + " × " + outerMm(params.grid_y) + " × " + round1(params.height_mm) + " mm"];
    var bits = [];
    expandedDividers(params).forEach(function (d) {
      bits.push((d.axis === "x" ? "across" : "along") + " " + num(dividerTopMm(params, d.height_pct)) + " mm");
    });
    if (bits.length) lines.push(bits.join(" · "));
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
    return {
      ok: true,
      bin: {
        id: spec.id ? String(spec.id) : "",
        x: 0,
        y: 0,
        grid_x: gx.value,
        grid_y: gy.value,
        height_mm: height.value,
        divX: dx.value,
        divY: dy.value,
        divHeightPct: (dx.value || dy.value) ? pct.value : 100,
        twoTone: printer === "U1" && !!spec.twoTone
      }
    };
  }

  function copyBins(bins) {
    return (bins || []).map(function (b) {
      return {
        id: b.id, x: b.x, y: b.y, grid_x: b.grid_x, grid_y: b.grid_y,
        height_mm: b.height_mm, divX: b.divX, divY: b.divY,
        divHeightPct: b.divHeightPct, twoTone: !!b.twoTone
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
      twoTone: patch.twoTone == null ? bin.twoTone : patch.twoTone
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
    if (plateHits(next, rect, id)) return { ok: false, bins: bins, error: "The new size overlaps another bin." };
    for (var j = 0; j < next.length; j++) if (next[j].id === id) next[j] = updated;
    return { ok: true, bins: next, bin: updated, error: "" };
  }

  function addPlateBin(bins, spec, printer) {
    var cleaned = blankPlateBin(spec, printer);
    if (!cleaned.ok) return { ok: false, bins: bins, error: cleaned.error };
    if ((bins || []).length >= 24) return { ok: false, bins: bins, error: "The plate holds up to 24 bins." };
    var spot = findOpenSpot(bins, cleaned.bin.grid_x, cleaned.bin.grid_y, printer);
    if (!spot) return { ok: false, bins: bins, error: "No open spot on the plate for that size." };
    var bin = cleaned.bin;
    bin.x = spot.x;
    bin.y = spot.y;
    bin.id = spec.id ? String(spec.id) : ("b" + Math.random().toString(36).slice(2, 8));
    return { ok: true, bins: (bins || []).concat([bin]), bin: bin, error: "" };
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
    tryMovePlateBin: tryMovePlateBin,
    tryUpdatePlateBin: tryUpdatePlateBin,
    sanitizePlate: sanitizePlate,
    plateHits: plateHits
  };
});
