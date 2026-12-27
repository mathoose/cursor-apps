/* Gridfinity drawer layout.
   Baseplate profile: Gridfinity Rebuilt (MIT, Arthur Moore / kennetek), the
   cutter GridFlock uses. Plate height is GridFlock's 4.65 mm (the spec lip,
   without the extra 0.35 mm clearance Gridfinity Rebuilt adds).
   Connectors: GridFlock intersection puzzle (MIT / CC BY 4.0, Jonas Konrad).
   Polygons are puzzle.svg scaled the way gridflock.scad scales them
   (scale(4/128) after centering on 128,128). Fit 1 is the tight pair. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.DrawerGeometry = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var PITCH = 42;
  var PLATE_H = 4.65;
  var UNIT = 7;
  var OUTER_R = 4;
  var CONNECTOR_RESERVE = 3.5;
  var PROFILE = [
    { z: 0, inset: 2.85 },
    { z: 0.7, inset: 2.15 },
    { z: 2.5, inset: 2.15 },
    { z: 4.65, inset: 0.05 }
  ];
  var MALE_TIGHT = [[-4, 0], [-0.06411, -3.2775], [0.06551, -3.29768], [-0.70929, -1.21468], [-0.6089, -0.6789], [-0.09319, -0.7529], [0.46441, -1.4506], [0.87431, -1.4937], [1.18001, -1.1057], [1.18001, 0.30001]];
  var MALE_LOOSE = [[-4, 0], [-0.15301, -2.91254], [-0.10761, -2.88593], [-0.94792, -1.03688], [-0.70247, -0.35605], [0.05653, -0.42537], [0.47376, -1.10903], [0.84623, -1.22232], [1.17533, -0.85771], [1.18001, 0.30001]];
  var FEMALE_TIGHT = [[0, -3.0175], [-0.5739, -1.32], [-0.4729, -0.9643], [-0.06749, -1.0136], [0.25761, -1.4464], [0.57001, -1.6145], [0.79571, -1.607], [1.25818, -1.08018], [1.24566, 0.29889], [-2.56402, 0.29911], [-2.53509, -3.01705]];
  var FEMALE_LOOSE = [[0.00468, -3.0175], [-0.25573, -1.68496], [-0.18748, -1.46027], [0.03544, -1.43938], [0.30907, -1.83475], [0.63083, -1.85312], [0.96415, -1.81755], [1.2535, -1.36559], [1.24566, 0.29889], [-2.56402, 0.29911], [-2.53509, -3.01705]];

  var BEDS = {
    p1p: { id: "p1p", name: "P1P", label: "P1P", bed: 256 },
    u1: { id: "u1", name: "U1", label: "U1", bed: 270 },
    smaller: { id: "smaller", name: "Smaller bed", label: "P1P", bed: 256 }
  };

  function beds() { return BEDS; }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  function blend(a, b, fit) {
    var t = clamp(fit, 0, 1);
    var out = [];
    for (var i = 0; i < a.length; i++) {
      out.push([a[i][0] * t + b[i][0] * (1 - t), a[i][1] * t + b[i][1] * (1 - t)]);
    }
    return out;
  }

  function malePoly(fit) { return blend(MALE_TIGHT, MALE_LOOSE, fit); }
  function femalePoly(fit) {
    return blend(FEMALE_TIGHT, FEMALE_LOOSE, fit).map(function (p) { return [-p[0], p[1]]; });
  }

  function rot(pts, turns) {
    var out = pts.map(function (p) { return [p[0], p[1]]; });
    var n = ((turns % 4) + 4) % 4;
    for (var k = 0; k < n; k++) {
      out = out.map(function (p) { return [-p[1], p[0]]; });
    }
    return out;
  }
  function mirrorX(pts) { return pts.map(function (p) { return [-p[0], p[1]]; }); }
  function mirrorY(pts) { return pts.map(function (p) { return [p[0], -p[1]]; }); }
  function translate(pts, x, y) { return pts.map(function (p) { return [p[0] + x, p[1] + y]; }); }

  function applyOps(pts, ops) {
    var p = pts;
    for (var i = 0; i < ops.length; i++) {
      if (ops[i] === "mx") p = mirrorX(p);
      else if (ops[i] === "my") p = mirrorY(p);
      else if (ops[i] === "r90") p = rot(p, 1);
      else if (ops[i] === "r180") p = rot(p, 2);
      else if (ops[i] === "r270") p = rot(p, 3);
    }
    return p;
  }

  function cumulate(trace) {
    var out = [0];
    var s = 0;
    for (var i = 0; i < trace.length; i++) {
      s += trace[i];
      out.push(s);
    }
    return out;
  }

  function traceFor(lengthMm, filler) {
    var norm = lengthMm / PITCH;
    if (filler !== "half") {
      var n = Math.floor(norm + 1e-9);
      return { trace: arrayOf(n, 1), span: n };
    }
    var scaled = Math.floor(norm * 2 + 1e-9);
    var whole = Math.floor(scaled / 2);
    var part = scaled - whole * 2;
    var trace = arrayOf(whole, 1);
    if (part) trace.push(0.5);
    return { trace: trace, span: whole + part * 0.5 };
  }

  function arrayOf(n, v) {
    var a = [];
    for (var i = 0; i < n; i++) a.push(v);
    return a;
  }

  function segmentsNeeded(trace, bedNorm, startPad, endPad) {
    if (!trace.length) return 1;
    var segments = 1;
    var size = startPad;
    var cells = 0;
    for (var i = 0; i < trace.length; i++) {
      var last = i === trace.length - 1;
      var extra = last ? endPad : 0;
      if (cells > 0 && size + trace[i] + extra > bedNorm + 1e-6) {
        segments += 1;
        size = 0;
        cells = 0;
      }
      size += trace[i];
      cells += 1;
      if (last) size += endPad;
    }
    return segments;
  }

  function planFits(trace, counts, bedNorm, startPad, endPad) {
    var idx = 0;
    for (var s = 0; s < counts.length; s++) {
      var size = s === 0 ? startPad : 0;
      if (s === counts.length - 1) size += endPad;
      for (var k = 0; k < counts[s]; k++) {
        if (idx >= trace.length) return false;
        size += trace[idx++];
      }
      if (size > bedNorm + 1e-6) return false;
    }
    return idx === trace.length;
  }

  function planIdeal(trace, bedNorm, startPad, endPad) {
    if (!trace.length) return [0];
    var total = cumulate(trace).pop() + startPad + endPad;
    var count = segmentsNeeded(trace, bedNorm, startPad, endPad);
    var avg = total / count;
    var cum = cumulate(trace);
    var buckets = arrayOf(count, 0);
    for (var i = 0; i < trace.length; i++) {
      var center = cum[i] + trace[i] / 2 + startPad;
      var normIx = center / avg;
      var seg = Math.abs(normIx - Math.round(normIx)) < 1e-9 ? Math.round(normIx) - 1 : Math.floor(normIx);
      seg = clamp(seg, 0, count - 1);
      buckets[seg] += 1;
    }
    var fixed = [];
    var debt = 0;
    for (var b = 0; b < buckets.length; b++) {
      var n = buckets[b] + debt;
      debt = 0;
      if (n <= 0 && b < buckets.length - 1) debt -= 1;
      else fixed.push(Math.max(0, n));
    }
    while (debt > 0 && fixed.length) {
      fixed[fixed.length - 1] += debt;
      debt = 0;
    }
    fixed = fixed.filter(function (n, i) { return n > 0 || fixed.length === 1; });
    if (!planFits(trace, fixed, bedNorm, startPad, endPad)) return planGreedy(trace, bedNorm, startPad, endPad);
    return fixed;
  }

  function planGreedy(trace, bedNorm, startPad, endPad) {
    var groups = [];
    var cur = [];
    var size = startPad;
    for (var i = 0; i < trace.length; i++) {
      var last = i === trace.length - 1;
      var extra = last ? endPad : 0;
      if (cur.length && size + trace[i] + extra > bedNorm + 1e-6) {
        groups.push(cur.length);
        cur = [];
        size = 0;
      }
      cur.push(trace[i]);
      size += trace[i];
    }
    if (cur.length) groups.push(cur.length);
    return groups.length ? groups : [0];
  }

  function planStagger(trace, bedNorm, startPad, endPad) {
    var base = planIdeal(trace, bedNorm, startPad, endPad);
    if (base.length < 2 || base[0] < 2) return [base, base.slice()];
    var alt = base.slice();
    alt[0] -= 1;
    alt[1] += 1;
    if (!planFits(trace, alt, bedNorm, startPad, endPad)) return [base, base.slice()];
    return [base, alt];
  }

  function sliceTrace(trace, start, count) {
    return trace.slice(start, start + count);
  }

  function bedChoice(id) { return BEDS[id] || BEDS.smaller; }

  function sanitize(input) {
    var src = input || {};
    var width = Number(src.width);
    var depth = Number(src.depth);
    var height = Number(src.height);
    var clearance = src.clearance == null || src.clearance === "" ? 0.5 : Number(src.clearance);
    var margin = src.bedMargin == null || src.bedMargin === "" ? 5 : Number(src.bedMargin);
    var fit = src.puzzleFit == null || src.puzzleFit === "" ? 1 : Number(src.puzzleFit);
    return {
      name: String(src.name || "Drawer").trim() || "Drawer",
      width: width,
      depth: depth,
      height: height,
      clearance: clearance,
      bed: bedChoice(src.bed || "smaller").id,
      bedMargin: margin,
      align: src.align === "side" ? "side" : "even",
      filler: src.filler === "solid" ? "solid" : "half",
      puzzleFit: fit
    };
  }

  function planDrawer(input) {
    var cfg = sanitize(input);
    var errors = [];
    if (!(cfg.width >= 42)) errors.push("Width needs to be at least 42 mm.");
    if (!(cfg.depth >= 42)) errors.push("Depth needs to be at least 42 mm.");
    if (!(cfg.height >= 7)) errors.push("Height needs to be at least 7 mm.");
    if (!(cfg.clearance >= 0 && cfg.clearance < 20)) errors.push("Clearance must be between 0 and 20 mm.");
    if (!(cfg.bedMargin >= 0 && cfg.bedMargin < 30)) errors.push("Bed margin must be between 0 and 30 mm.");
    if (!(cfg.puzzleFit >= 0 && cfg.puzzleFit <= 1)) errors.push("Connector fit must be between 0 and 1.");
    var plateW = cfg.width - 2 * cfg.clearance;
    var plateD = cfg.depth - 2 * cfg.clearance;
    if (plateW < PITCH || plateD < PITCH) errors.push("The plate is smaller than one Gridfinity cell after clearance.");
    var bed = bedChoice(cfg.bed);
    var packLimit = bed.bed - 2 * cfg.bedMargin - CONNECTOR_RESERVE;
    if (packLimit < PITCH) errors.push("The bed margin leaves less than one cell.");
    if (errors.length) {
      return { ok: false, errors: errors, config: cfg, plate: null, pieces: [], grid: null };
    }

    var tx = traceFor(plateW, cfg.filler);
    var ty = traceFor(plateD, cfg.filler);
    if (!tx.trace.length || !ty.trace.length) {
      return { ok: false, errors: ["Not enough room for a Gridfinity cell."], config: cfg, plate: null, pieces: [], grid: null };
    }
    var padSumX = plateW - tx.span * PITCH;
    var padSumY = plateD - ty.span * PITCH;
    if (padSumX < -0.05 || padSumY < -0.05) {
      return { ok: false, errors: ["Padding came out negative."], config: cfg, plate: null, pieces: [], grid: null };
    }
    padSumX = Math.max(0, padSumX);
    padSumY = Math.max(0, padSumY);
    var align = cfg.align === "side" ? 0 : 0.5;
    var pad = {
      west: padSumX * align,
      east: padSumX * (1 - align),
      south: padSumY * align,
      north: padSumY * (1 - align)
    };
    var bedNorm = packLimit / PITCH;
    var startX = pad.west / PITCH;
    var endX = pad.east / PITCH;
    var startY = pad.south / PITCH;
    var endY = pad.north / PITCH;
    var planX = planIdeal(tx.trace, bedNorm, startX, endX);
    var plansY = planStagger(ty.trace, bedNorm, startY, endY);
    var cumX = cumulate(planX);

    var pieces = [];
    var cursorX = 0;
    for (var col = 0; col < planX.length; col++) {
      var planY = plansY[col % 2];
      var yCum = cumulate(planY);
      var xTrace = sliceTrace(tx.trace, cumX[col], planX[col]);
      var spanX = xTrace.reduce(function (s, n) { return s + n; }, 0);
      var padW = col === 0 ? pad.west : 0;
      var padE = col === planX.length - 1 ? pad.east : 0;
      var pieceW = padW + padE + spanX * PITCH;
      var cursorY = 0;
      for (var row = 0; row < planY.length; row++) {
        var yTrace = sliceTrace(ty.trace, yCum[row], planY[row]);
        var spanY = yTrace.reduce(function (s, n) { return s + n; }, 0);
        var padS = row === 0 ? pad.south : 0;
        var padN = row === planY.length - 1 ? pad.north : 0;
        var pieceD = padS + padN + spanY * PITCH;
        var connector = {
          north: row !== planY.length - 1,
          east: col !== planX.length - 1,
          south: row !== 0,
          west: col !== 0
        };
        var label = columnLetter(col) + String(row + 1);
        pieces.push({
          id: label,
          col: col,
          row: row,
          label: label,
          x: round3(cursorX),
          y: round3(cursorY),
          w: round3(pieceW),
          d: round3(pieceD),
          traceX: xTrace,
          traceY: yTrace,
          pad: { west: padW, east: padE, south: padS, north: padN },
          connector: connector,
          round: {
            sw: !connector.south && !connector.west,
            se: !connector.south && !connector.east,
            nw: !connector.north && !connector.west,
            ne: !connector.north && !connector.east
          }
        });
        cursorY += pieceD;
      }
      cursorX += pieceW;
    }

    var gridCells = [];
    var gx = pad.west;
    for (var ix = 0; ix < tx.trace.length; ix++) {
      var gy = pad.south;
      for (var iy = 0; iy < ty.trace.length; iy++) {
        var cw = tx.trace[ix] * PITCH;
        var cd = ty.trace[iy] * PITCH;
        gridCells.push({
          ix: ix,
          iy: iy,
          x: round3(gx),
          y: round3(gy),
          w: round3(cw),
          d: round3(cd),
          full: tx.trace[ix] === 1 && ty.trace[iy] === 1
        });
        gy += cd;
      }
      gx += tx.trace[ix] * PITCH;
    }

    return {
      ok: true,
      errors: [],
      config: cfg,
      constants: {
        pitch: PITCH,
        plateH: PLATE_H,
        unit: UNIT,
        connectorReserve: CONNECTOR_RESERVE,
        profile: PROFILE
      },
      plate: { w: round3(plateW), d: round3(plateD), h: PLATE_H },
      pad: {
        west: round3(pad.west),
        east: round3(pad.east),
        south: round3(pad.south),
        north: round3(pad.north)
      },
      traceX: tx.trace,
      traceY: ty.trace,
      bed: { id: bed.id, name: bed.name, label: bed.label, size: bed.bed, pack: round3(packLimit) },
      pieces: pieces,
      grid: gridCells,
      maxUnits: Math.max(1, Math.floor((cfg.height - 5) / UNIT))
    };
  }

  function columnLetter(n) {
    var s = "";
    var x = n;
    do {
      s = String.fromCharCode(65 + (x % 26)) + s;
      x = Math.floor(x / 26) - 1;
    } while (x >= 0);
    return s;
  }

  function round3(n) { return Math.round(n * 1000) / 1000; }

  function cellCorners(piece) {
    var sizeX = piece.w;
    var sizeY = piece.d;
    var cumX = cumulate(piece.traceX);
    var cumY = cumulate(piece.traceY);
    function center(ix, iy) {
      var ownX = ix < 0 || ix >= piece.traceX.length ? 1 : piece.traceX[ix];
      var ownY = iy < 0 || iy >= piece.traceY.length ? 1 : piece.traceY[iy];
      var startX = ix < 0 ? ix : ix >= piece.traceX.length ? cumX[cumX.length - 1] + (ix - piece.traceX.length) : cumX[ix];
      var startY = iy < 0 ? iy : iy >= piece.traceY.length ? cumY[cumY.length - 1] + (iy - piece.traceY.length) : cumY[iy];
      return [
        -sizeX / 2 + piece.pad.west + (startX + ownX / 2) * PITCH,
        -sizeY / 2 + piece.pad.south + (startY + ownY / 2) * PITCH,
        ownX * PITCH / 2,
        ownY * PITCH / 2
      ];
    }
    return { center: center };
  }

  function connectorsFor(piece, fit, bases) {
    var male = bases && bases.male ? bases.male : malePoly(fit == null ? 1 : fit);
    var female = bases && bases.female ? bases.female : femalePoly(fit == null ? 1 : fit);
    var nav = cellCorners(piece);
    var lastX = piece.traceX.length - 1;
    var lastY = piece.traceY.length - 1;
    var c = piece.connector;
    var list = [];
    function add(role, poly, ops, ix, iy, dx, dy) {
      var info = nav.center(ix, iy);
      var x = info[0] + dx * info[2];
      var y = info[1] + dy * info[3];
      list.push({ role: role, points: translate(applyOps(poly, ops), x, y) });
    }
    for (var ix = 0; ix <= lastX; ix++) {
      var skipW = ix === 0 && c.west;
      var skipE = ix === lastX && c.east;
      if (c.south) {
        if (!skipW) add("female", female, ["r270", "mx"], ix, 0, -1, -1);
        if (!skipE) add("female", female, ["r270"], ix, 0, 1, -1);
      }
      if (c.north) {
        if (!skipW) add("male", male, ["r90"], ix, lastY, -1, 1);
        if (!skipE) add("male", male, ["r90", "mx"], ix, lastY, 1, 1);
      }
    }
    for (var iy = 0; iy <= lastY; iy++) {
      if (c.west) {
        add("female", female, ["r180"], 0, iy, -1, -1);
        add("female", female, ["r180", "my"], 0, iy, -1, 1);
      }
      if (c.east) {
        add("male", male, ["my"], lastX, iy, 1, -1);
        add("male", male, [], lastX, iy, 1, 1);
      }
    }
    return list;
  }

  function pieceExtent(piece, fit) {
    var minX = -piece.w / 2;
    var maxX = piece.w / 2;
    var minY = -piece.d / 2;
    var maxY = piece.d / 2;
    connectorsFor(piece, fit).forEach(function (conn) {
      if (conn.role !== "male") return;
      conn.points.forEach(function (p) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
      });
    });
    return {
      w: maxX - minX,
      d: maxY - minY,
      overX: Math.max(0, -piece.w / 2 - minX, maxX - piece.w / 2),
      overY: Math.max(0, -piece.d / 2 - minY, maxY - piece.d / 2)
    };
  }

  function pointInPoly(poly, x, y) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var yi = poly[i][1];
      var yj = poly[j][1];
      var xi = poly[i][0];
      var xj = poly[j][0];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-12) + xi) inside = !inside;
    }
    return inside;
  }

  function distPointSeg(px, py, ax, ay, bx, by) {
    var dx = bx - ax;
    var dy = by - ay;
    var l2 = dx * dx + dy * dy || 1e-18;
    var t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  function connectorHeadGap(fit) {
    var placed = connectorsFor({
      w: PITCH,
      d: PITCH,
      traceX: [1],
      traceY: [1],
      pad: { west: 0, east: 0, south: 0, north: 0 },
      connector: { north: true, east: false, south: false, west: false }
    }, fit);
    var male = placed.filter(function (c) { return c.role === "male"; })[0];
    var socketPiece = {
      w: PITCH,
      d: PITCH,
      traceX: [1],
      traceY: [1],
      pad: { west: 0, east: 0, south: 0, north: 0 },
      connector: { north: false, east: false, south: true, west: false }
    };
    var female = connectorsFor(socketPiece, fit).filter(function (c) { return c.role === "female"; });
    var fem = female[female.length - 1];
    if (!male || !fem) return null;
    var dx = PITCH;
    var shifted = male.points.map(function (p) { return [p[0] + dx, p[1]]; });
    var ds = [];
    for (var i = 0; i < shifted.length; i++) {
      var a = shifted[i];
      var b = shifted[(i + 1) % shifted.length];
      for (var k = 1; k < 8; k++) {
        var t = k / 8;
        var q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        if (q[1] < PITCH / 2 + 0.55) continue;
        var md = Infinity;
        for (var j = 0; j < fem.points.length; j++) {
          var c = fem.points[j];
          var d = fem.points[(j + 1) % fem.points.length];
          var dist = distPointSeg(q[0], q[1], c[0], c[1], d[0], d[1]);
          if (dist < md) md = dist;
        }
        ds.push(pointInPoly(fem.points, q[0], q[1]) ? md : -md);
      }
    }
    if (!ds.length) return null;
    ds.sort(function (a, b) { return a - b; });
    return { min: ds[0], samples: ds.length };
  }

  function matingPair(fit) {
    var male = applyOps(malePoly(fit), ["r90", "mx"]);
    var female = applyOps(femalePoly(fit), ["r270"]);
    return { male: male, female: female };
  }

  function headGapLocal(fit) {
    var pair = matingPair(fit);
    var ds = [];
    var poly = pair.male;
    var outer = pair.female;
    for (var i = 0; i < poly.length; i++) {
      var a = poly[i];
      var b = poly[(i + 1) % poly.length];
      for (var k = 1; k < 8; k++) {
        var t = k / 8;
        var q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        if (q[1] < 0.6) continue;
        var md = Infinity;
        for (var j = 0; j < outer.length; j++) {
          var c = outer[j];
          var d = outer[(j + 1) % outer.length];
          var dist = distPointSeg(q[0], q[1], c[0], c[1], d[0], d[1]);
          if (dist < md) md = dist;
        }
        ds.push(pointInPoly(outer, q[0], q[1]) ? md : -md);
      }
    }
    ds.sort(function (a, b) { return a - b; });
    return ds.length ? ds[0] : null;
  }

  function profileSlopeDeg() {
    var slopes = [];
    for (var i = 1; i < PROFILE.length; i++) {
      var dz = PROFILE[i].z - PROFILE[i - 1].z;
      var dx = Math.abs(PROFILE[i].inset - PROFILE[i - 1].inset);
      var fromVertical = Math.atan2(dx, dz) * 180 / Math.PI;
      slopes.push(fromVertical);
    }
    return slopes;
  }

  function fullCells(plan) {
    return plan.grid.filter(function (cell) { return cell.full; });
  }

  function binZ(bin) { return bin && bin.z ? bin.z : 0; }

  function xyOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function binsOverlap(bins, candidate, ignore) {
    var z0 = binZ(candidate);
    var z1 = z0 + (candidate.u == null ? 100000 : candidate.u);
    return (bins || []).some(function (bin) {
      if (bin === ignore) return false;
      if (!xyOverlap(candidate, bin)) return false;
      var bz0 = binZ(bin);
      var bz1 = bz0 + (bin.u == null ? 100000 : bin.u);
      return z0 < bz1 && z1 > bz0;
    });
  }

  function footprintFits(plan, bin) {
    if (!(bin.w >= 1 && bin.h >= 1)) return false;
    var cells = fullCells(plan);
    for (var x = bin.x; x < bin.x + bin.w; x++) {
      for (var y = bin.y; y < bin.y + bin.h; y++) {
        var hit = cells.some(function (cell) {
          return cellIndexX(plan, cell) === x && cellIndexY(plan, cell) === y;
        });
        if (!hit) return false;
      }
    }
    return true;
  }

  function binFits(plan, bin) {
    return footprintFits(plan, bin) && bin.u >= 2 && binZ(bin) >= 0 && binZ(bin) + bin.u <= plan.maxUnits;
  }

  function snapZ(bins, candidate, ignore) {
    var levels = {};
    var top = 0;
    for (var x = candidate.x; x < candidate.x + candidate.w; x++) {
      for (var y = candidate.y; y < candidate.y + candidate.h; y++) {
        var here = 0;
        (bins || []).forEach(function (bin) {
          if (bin === ignore) return;
          if (x < bin.x || x >= bin.x + bin.w || y < bin.y || y >= bin.y + bin.h) return;
          var z = binZ(bin) + bin.u;
          if (z > here) here = z;
        });
        levels[here] = true;
        if (here > top) top = here;
      }
    }
    return { z: top, uneven: Object.keys(levels).length > 1 };
  }

  function heightMm(bin) {
    return bin && bin.hmm > 0 ? Math.round(bin.hmm * 10) / 10 : (bin ? bin.u * UNIT : 0);
  }
  function withHeightMm(bin, mm) {
    var hmm = Math.max(14, Math.round(Number(mm) * 10) / 10 || 14);
    return Object.assign({}, bin, { hmm: hmm, u: Math.max(2, Math.ceil(hmm / UNIT)) });
  }
  function placeBin(plan, bins, bin, ignore) {
    var next = {
      x: bin.x, y: bin.y, w: bin.w, h: bin.h, u: bin.u, hmm: bin.hmm || 0,
      z: bin.z || 0,
      divX: bin.divX || 0, divY: bin.divY || 0,
      label: !!bin.label, scoop: !!bin.scoop,
      typeId: bin.typeId || ""
    };
    if (!(next.u >= 2)) return { ok: false, warning: "Height needs at least 2 units." };
    if (!footprintFits(plan, next)) return { ok: false, warning: "That bin does not fit on the grid." };
    var snapped = bin.snap ? snapZ(bins, next, ignore) : { z: next.z, uneven: false };
    if (bin.snap) next.z = snapped.z;
    var topMm = (next.z + next.u) * UNIT;
    if (next.z + next.u > plan.maxUnits) {
      return {
        ok: false,
        warning: "⚠ 5 mm top clearance: max " + (plan.config.height - 5) + " mm in a " + plan.config.height + " mm drawer (this stack " + topMm + " mm)."
      };
    }
    if (binsOverlap(bins, next, ignore)) return { ok: false, warning: "That collides with another bin." };
    return {
      ok: true,
      bin: next,
      warning: snapped.uneven ? "Uneven stack. It sits on the tallest bin." : ""
    };
  }

  function cellsForMm(mm) {
    return Math.max(1, Math.floor(Number(mm) / PITCH));
  }

  function unitsForMm(mm) {
    return Math.max(2, Math.floor(Number(mm) / UNIT));
  }

  function fitsTwoDeep(depthMm, lengthMm, clearance) {
    var plate = Number(depthMm) - 2 * (Number(clearance) || 0);
    var cells = Math.floor(plate / PITCH + 1e-9);
    return cells >= cellsForMm(lengthMm) * 2;
  }

  function defaultLibrary() {
    return [
      { id: "1x1", w: 1, h: 1, name: "1×1", mm: "42×42" },
      { id: "1x2", w: 1, h: 2, name: "1×2", mm: "42×84" },
      { id: "1x3", w: 1, h: 3, name: "1×3", mm: "42×126" },
      { id: "2x2", w: 2, h: 2, name: "2×2", mm: "84×84" },
      { id: "2x3", w: 2, h: 3, name: "2×3", mm: "84×126" },
      { id: "2x4", w: 2, h: 4, name: "2×4", mm: "84×168" },
      { id: "3x3", w: 3, h: 3, name: "3×3", mm: "126×126" },
      { id: "mm50", w: 1, h: 1, name: "50 mm", mm: "42×42" },
      { id: "mm100", w: 1, h: 2, name: "100 mm", mm: "42×84" },
      { id: "mm150", w: 1, h: 3, name: "150 mm", mm: "42×126" }
    ];
  }

  function cellIndexX(plan, cell) {
    var n = 0;
    for (var i = 0; i < cell.ix; i++) if (plan.traceX[i] === 1) n++;
    return plan.traceX[cell.ix] === 1 ? n : -1;
  }
  function cellIndexY(plan, cell) {
    var n = 0;
    for (var i = 0; i < cell.iy; i++) if (plan.traceY[i] === 1) n++;
    return plan.traceY[cell.iy] === 1 ? n : -1;
  }

  function binFileStem(bin) {
    var name = bin.w + "x" + bin.h + "x" + bin.u + "u";
    if (bin.divX || bin.divY) {
      name += "_div" + (bin.divY ? bin.divX + "x" + bin.divY : String(bin.divX || bin.divY));
    }
    if (bin.label) name += "_label";
    if (bin.scoop) name += "_scoop";
    return name;
  }

  function safeName(name) {
    return String(name || "Drawer").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "Drawer";
  }

  function estimatePlateMinutes(piece) {
    var wall = 2.4;
    var frame = (piece.w * piece.d - Math.max(0, piece.w - wall * 2) * Math.max(0, piece.d - wall * 2)) * PLATE_H;
    var ribs = 0;
    piece.traceX.forEach(function (nx) {
      piece.traceY.forEach(function (ny) {
        var cw = nx * PITCH;
        var cd = ny * PITCH;
        ribs += (cw + cd) * 2 * 1.6 * PLATE_H * 0.45;
      });
    });
    var mm3 = Math.max(frame * 0.35, ribs);
    return mm3 / 12 / 60;
  }

  function estimateBinMinutes(bin) {
    var w = bin.w * PITCH - 0.5;
    var d = bin.h * PITCH - 0.5;
    var height = heightMm(bin);
    var wall = 1.2;
    var shell = (w * d - Math.max(0, w - wall * 2) * Math.max(0, d - wall * 2)) * height;
    var floor = (w - wall * 2) * (d - wall * 2) * 1.0;
    var feet = bin.w * bin.h * 36 * 36 * 2.2;
    var mm3 = shell + floor + feet;
    return mm3 / 12 / 60;
  }

  function fitsBed(extent, bed, margin) {
    return extent.w <= bed - 2 * margin + 0.05 && extent.d <= bed - 2 * margin + 0.05;
  }

  function printerFit(extent, margin) {
    var p1p = fitsBed(extent, 256, margin);
    var u1 = fitsBed(extent, 270, margin);
    if (p1p) return { id: "both", text: "P1P and U1" };
    if (u1) return { id: "u1", text: "U1" };
    return { id: "none", text: "Over the bed" };
  }

  return {
    PITCH: PITCH,
    PLATE_H: PLATE_H,
    UNIT: UNIT,
    PROFILE: PROFILE,
    CONNECTOR_RESERVE: CONNECTOR_RESERVE,
    beds: beds,
    sanitize: sanitize,
    planDrawer: planDrawer,
    connectorsFor: connectorsFor,
    pieceExtent: pieceExtent,
    malePoly: malePoly,
    femalePoly: femalePoly,
    connectorHeadGap: connectorHeadGap,
    headGapLocal: headGapLocal,
    matingPair: matingPair,
    profileSlopeDeg: profileSlopeDeg,
    fullCells: fullCells,
    binsOverlap: binsOverlap,
    footprintFits: footprintFits,
    binFits: binFits,
    snapZ: snapZ,
    placeBin: placeBin,
    heightMm: heightMm,
    withHeightMm: withHeightMm,
    cellsForMm: cellsForMm,
    unitsForMm: unitsForMm,
    fitsTwoDeep: fitsTwoDeep,
    defaultLibrary: defaultLibrary,
    binFileStem: binFileStem,
    safeName: safeName,
    estimatePlateMinutes: estimatePlateMinutes,
    estimateBinMinutes: estimateBinMinutes,
    printerFit: printerFit,
    cellIndexX: cellIndexX,
    cellIndexY: cellIndexY,
    round3: round3
  };
});
