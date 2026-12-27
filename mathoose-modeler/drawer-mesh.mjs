let G = globalThis.DrawerGeometry || null;

async function ensureGeometry() {
  if (G) return G;
  const { createRequire } = await import("node:module");
  G = createRequire(import.meta.url)("./drawer-geometry.js");
  return G;
}

let wasmPromise = null;

export function loadManifold() {
  if (!wasmPromise) {
    wasmPromise = (async function () {
      await ensureGeometry();
      const url = globalThis.window
        ? "https://cdn.jsdelivr.net/npm/manifold-3d@4.0.0/+esm"
        : (globalThis.process && process.env && process.env.MANIFOLD_PATH) || "manifold-3d";
      const imported = await import(url);
      const Module = imported.default || imported;
      const wasm = await Module();
      wasm.setup();
      return wasm;
    })();
  }
  return wasmPromise;
}

function drop() {
  for (var i = 0; i < arguments.length; i++) {
    var obj = arguments[i];
    if (obj && typeof obj.delete === "function") {
      try { obj.delete(); } catch (e) { /* already gone */ }
    }
  }
}

function area(pts) {
  var a = 0;
  for (var i = 0; i < pts.length; i++) {
    var p = pts[i];
    var q = pts[(i + 1) % pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

function ccw(pts) {
  return area(pts) < 0 ? pts.slice().reverse() : pts.slice();
}

function roundedLoop(w, h, r, seg) {
  var rad = Math.min(Math.max(0, r), w / 2 - 0.05, h / 2 - 0.05);
  var n = rad > 0.05 ? seg : 1;
  var corners = [
    [w / 2 - rad, h / 2 - rad, 0],
    [-w / 2 + rad, h / 2 - rad, Math.PI / 2],
    [-w / 2 + rad, -h / 2 + rad, Math.PI],
    [w / 2 - rad, -h / 2 + rad, Math.PI * 1.5]
  ];
  var pts = [];
  for (var c = 0; c < corners.length; c++) {
    var cx = corners[c][0];
    var cy = corners[c][1];
    var a0 = corners[c][2];
    for (var i = 0; i < n; i++) {
      var a = a0 + (Math.PI / 2) * (i / n);
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
  }
  return pts;
}

function shiftLoop(loop, x, y) {
  return loop.map(function (p) { return [p[0] + x, p[1] + y]; });
}

function meshFromLoft(Mesh, rings, zs) {
  var n = rings[0].length;
  var vert = [];
  for (var s = 0; s < rings.length; s++) {
    for (var i = 0; i < n; i++) vert.push(rings[s][i][0], rings[s][i][1], zs[s]);
  }
  var tri = [];
  for (var level = 0; level < rings.length - 1; level++) {
    for (var k = 0; k < n; k++) {
      var j = (k + 1) % n;
      var a = level * n + k;
      var b = level * n + j;
      var c = (level + 1) * n + j;
      var d = (level + 1) * n + k;
      tri.push(a, b, d, b, c, d);
    }
  }
  function cap(index, up) {
    var base = index * n;
    var cx = 0;
    var cy = 0;
    for (var i = 0; i < n; i++) {
      cx += rings[index][i][0];
      cy += rings[index][i][1];
    }
    var ci = vert.length / 3;
    vert.push(cx / n, cy / n, zs[index]);
    for (var t = 0; t < n; t++) {
      var u = (t + 1) % n;
      if (up) tri.push(ci, base + t, base + u);
      else tri.push(ci, base + u, base + t);
    }
  }
  cap(0, false);
  cap(rings.length - 1, true);
  return new Mesh({
    numProp: 3,
    vertProperties: new Float32Array(vert),
    triVerts: new Uint32Array(tri)
  });
}

function cellCenters(piece) {
  var cells = [];
  var x = -piece.w / 2 + piece.pad.west;
  for (var ix = 0; ix < piece.traceX.length; ix++) {
    var y = -piece.d / 2 + piece.pad.south;
    var cw = piece.traceX[ix] * G.PITCH;
    for (var iy = 0; iy < piece.traceY.length; iy++) {
      var cd = piece.traceY[iy] * G.PITCH;
      cells.push({ x: x + cw / 2, y: y + cd / 2, w: cw, d: cd });
      y += cd;
    }
    x += cw;
  }
  return cells;
}

function cutterSolid(wasm, cell) {
  var Manifold = wasm.Manifold;
  var Mesh = wasm.Mesh;
  var stations = [{ z: -0.2, inset: G.PROFILE[0].inset }];
  G.PROFILE.forEach(function (p) { stations.push({ z: p.z, inset: p.inset }); });
  stations.push({ z: G.PLATE_H + 0.2, inset: G.PROFILE[G.PROFILE.length - 1].inset });
  var rings = stations.map(function (st) {
    var w = Math.max(1, cell.w - 2 * st.inset);
    var d = Math.max(1, cell.d - 2 * st.inset);
    var r = Math.min(Math.max(0.25, 4 - st.inset), w / 2 - 0.08, d / 2 - 0.08);
    return shiftLoop(roundedLoop(w, d, r, 6), cell.x, cell.y);
  });
  var mesh = meshFromLoft(Mesh, rings, stations.map(function (st) { return st.z; }));
  return new Manifold(mesh);
}

function squareCS(wasm, w, h, cx, cy) {
  return wasm.CrossSection.square([w, h], true).translate([cx || 0, cy || 0]);
}

function outlineCS(wasm, piece) {
  var CS = wasm.CrossSection;
  var body = CS.square([piece.w, piece.d], true);
  var r = Math.min(4, piece.w / 2 - 0.2, piece.d / 2 - 0.2);
  if (r < 0.4) return body;
  var corners = [
    ["sw", -piece.w / 2, -piece.d / 2, 1, 1],
    ["se", piece.w / 2, -piece.d / 2, -1, 1],
    ["nw", -piece.w / 2, piece.d / 2, 1, -1],
    ["ne", piece.w / 2, piece.d / 2, -1, -1]
  ];
  var current = body;
  for (var i = 0; i < corners.length; i++) {
    var spec = corners[i];
    if (!piece.round[spec[0]]) continue;
    var x = spec[1];
    var y = spec[2];
    var fx = spec[3];
    var fy = spec[4];
    var box = CS.square([r, r], false).translate([fx > 0 ? x : x - r, fy > 0 ? y : y - r]);
    var circ = CS.circle(r, 16).translate([x + fx * r, y + fy * r]);
    var punch = box.subtract(circ);
    var next = current.subtract(punch);
    drop(current, box, circ, punch);
    current = next;
  }
  return current;
}

function largestPoly(polys) {
  var best = null;
  var bestA = 0;
  polys.forEach(function (poly) {
    var a = Math.abs(area(poly));
    if (a > bestA) {
      bestA = a;
      best = poly;
    }
  });
  return best ? ccw(best) : null;
}

function cutBinCircle(wasm, pts) {
  var CS = wasm.CrossSection;
  var cs = new CS([ccw(pts)]);
  var circ = CS.circle(4, 24).translate([-4, -4]);
  var cut = cs.subtract(circ);
  var poly = largestPoly(cut.toPolygons());
  drop(cs, circ, cut);
  return poly || ccw(pts);
}

var cutCache = {};

function cutBase(wasm, fit) {
  var key = String(Math.round(fit * 1000));
  if (cutCache[key]) return cutCache[key];
  cutCache[key] = {
    male: cutBinCircle(wasm, G.malePoly(fit)),
    female: cutBinCircle(wasm, G.femalePoly(fit))
  };
  return cutCache[key];
}

function polyCS(wasm, pts) {
  return new wasm.CrossSection([ccw(pts)]);
}

function extrudeBetween(cs, z0, z1) {
  var solid = cs.extrude(z1 - z0, 0, 0, [1, 1], false);
  if (Math.abs(z0) < 1e-9) return solid;
  var moved = solid.translate([0, 0, z0]);
  drop(solid);
  return moved;
}

function unionAll(wasm, list) {
  if (!list.length) return null;
  var acc = list[0];
  for (var i = 1; i < list.length; i++) {
    var next = acc.add(list[i]);
    drop(acc, list[i]);
    acc = next;
  }
  return acc;
}

export async function buildPlateMesh(piece, fit) {
  var wasm = await loadManifold();
  var Manifold = wasm.Manifold;
  var outline = outlineCS(wasm, piece);
  var bases = cutBase(wasm, fit == null ? 1 : fit);
  var conns = G.connectorsFor(piece, fit == null ? 1 : fit, bases);
  conns.forEach(function (conn) {
    var cs = polyCS(wasm, conn.points);
    var next = conn.role === "male" ? outline.add(cs) : outline.subtract(cs);
    drop(outline, cs);
    outline = next;
  });
  var plate = extrudeBetween(outline, 0, G.PLATE_H);
  drop(outline);
  var cutters = cellCenters(piece).map(function (cell) { return cutterSolid(wasm, cell); });
  var cutter = unionAll(wasm, cutters);
  if (cutter) {
    var opened = plate.subtract(cutter);
    drop(plate, cutter);
    plate = opened;
  }
  return plate;
}

function footStations() {
  return [
    { z: 0, grow: 0 },
    { z: 0.8, grow: 0.8 },
    { z: 2.6, grow: 0.8 },
    { z: 4.75, grow: 2.95 }
  ];
}

function binBodySize(bin) {
  return { w: bin.w * G.PITCH - 0.5, d: bin.h * G.PITCH - 0.5, height: G.heightMm ? G.heightMm(bin) : bin.u * G.UNIT };
}

/* Standing rule: every Gridfinity bin is sliced with no brim. */
var GRIDFINITY_BRIM = "no_brim";

function dividerRise(bin, floorZ, lip0) {
  var full = Math.max(0.4, lip0 - floorZ);
  if (bin.divHeightPct == null || bin.divHeightPct === "") return full;
  var pct = Number(bin.divHeightPct);
  if (!isFinite(pct)) return full;
  pct = Math.max(5, Math.min(100, pct));
  return Math.max(0.4, full * (pct / 100));
}

function compartmentPieces(wasm, bin, ctx) {
  var comps = bin.compartments;
  if (!comps || !comps.length) return null;
  var thick = Number(bin.divider_mm || 1.2);
  if (!(thick >= 0.4)) thick = 1.2;
  var floors = [];
  var walls = [];
  comps.forEach(function (c) {
    var cut = Number(c.cut_mm);
    if (!isFinite(cut)) return;
    var floorTop = ctx.lip0 - cut;
    if (floorTop - ctx.floorZ < 0.35) return;
    var xInset0 = c.x0 <= 0.004 ? 0 : thick / 2;
    var xInset1 = c.x1 >= 0.996 ? 0 : thick / 2;
    var yInset0 = c.y0 <= 0.004 ? 0 : thick / 2;
    var yInset1 = c.y1 >= 0.996 ? 0 : thick / 2;
    var w = (c.x1 - c.x0) * ctx.innerW - xInset0 - xInset1;
    var d = (c.y1 - c.y0) * ctx.innerD - yInset0 - yInset1;
    if (w < 0.4 || d < 0.4) return;
    var x = ctx.ox + c.x0 * ctx.innerW + xInset0;
    var y = ctx.oy + c.y0 * ctx.innerD + yInset0;
    var cs = wasm.CrossSection.square([w, d], false).translate([x, y]);
    floors.push(extrudeBetween(cs, ctx.floorZ - 0.15, floorTop));
    drop(cs);
  });
  (bin.walls || []).forEach(function (seg) {
    var top = ctx.lip0;
    var z0 = ctx.floorZ - 0.2;
    if (top - z0 < 0.4) return;
    var cs;
    if (seg.axis === "x") {
      var len = (seg.s1 - seg.s0) * ctx.innerD;
      if (len < 0.4) return;
      cs = wasm.CrossSection.square([thick, len], false).translate([
        ctx.ox + seg.pos * ctx.innerW - thick / 2,
        ctx.oy + seg.s0 * ctx.innerD
      ]);
    } else {
      var len2 = (seg.s1 - seg.s0) * ctx.innerW;
      if (len2 < 0.4) return;
      cs = wasm.CrossSection.square([len2, thick], false).translate([
        ctx.ox + seg.s0 * ctx.innerW,
        ctx.oy + seg.pos * ctx.innerD - thick / 2
      ]);
    }
    walls.push(extrudeBetween(cs, z0, top));
    drop(cs);
  });
  return { floors: unionAll(wasm, floors), walls: unionAll(wasm, walls) };
}

function addPiece(solid, piece) {
  if (!piece) return solid;
  var next = solid.add(piece);
  drop(solid, piece);
  return next;
}

function makeDividers(wasm, bin, ctx, z0) {
  var divs = [];
  var top = ctx.floorZ + ctx.divH;
  var countX = bin.divX || 0;
  var countY = bin.divY || 0;
  for (var dx = 1; dx <= countX; dx++) {
    var x = ctx.ox + (ctx.innerW * dx) / (countX + 1) - 0.6;
    var cs = wasm.CrossSection.square([1.2, ctx.innerD], false).translate([x, ctx.oy]);
    divs.push(extrudeBetween(cs, z0, top));
    drop(cs);
  }
  for (var dy = 1; dy <= countY; dy++) {
    var y = ctx.oy + (ctx.innerD * dy) / (countY + 1) - 0.6;
    var csy = wasm.CrossSection.square([ctx.innerW, 1.2], false).translate([ctx.ox, y]);
    divs.push(extrudeBetween(csy, z0, top));
    drop(csy);
  }
  return divs;
}

function zSlab(wasm, z0, z1) {
  var h = Math.max(0.02, z1 - z0);
  var cube = wasm.Manifold.cube([420, 420, h], false);
  var moved = cube.translate([-20, -20, z0]);
  drop(cube);
  return moved;
}

async function prepareHollow(bin) {
  var wasm = await loadManifold();
  var body = binBodySize(bin);
  var feet = [];
  var stations = footStations();
  for (var ix = 0; ix < bin.w; ix++) {
    for (var iy = 0; iy < bin.h; iy++) {
      var cx = 0.25 + ix * G.PITCH + 20.75;
      var cy = 0.25 + iy * G.PITCH + 20.75;
      var rings = stations.map(function (st) {
        var size = 35.6 + 2 * st.grow;
        var rad = 0.8 + st.grow;
        return shiftLoop(roundedLoop(size, size, rad, 5), cx, cy);
      });
      feet.push(new wasm.Manifold(meshFromLoft(wasm.Mesh, rings, stations.map(function (st) { return st.z; }))));
    }
  }
  var foot = unionAll(wasm, feet);
  var shellCS = wasm.CrossSection.square([body.w, body.d], false).translate([0.25, 0.25]);
  var shell = extrudeBetween(shellCS, 4.75, body.height);
  drop(shellCS);
  var solid = foot.add(shell);
  drop(foot, shell);
  var wall = 1.2;
  var floorZ = 7.6;
  var lip0 = body.height - 4.4;
  var lip1 = body.height - 2.5;
  var top = body.height + 0.05;
  var outerW = body.w - wall * 2;
  var outerD = body.d - wall * 2;
  var lipW = body.w - 2.6 * 2;
  var lipD = body.d - 2.6 * 2;
  var ox = 0.25 + wall;
  var oy = 0.25 + wall;
  var lx = 0.25 + 2.6;
  var ly = 0.25 + 2.6;
  var cavityRings = [
    shiftLoop(roundedLoop(outerW, outerD, 1.2, 4), ox + outerW / 2, oy + outerD / 2),
    shiftLoop(roundedLoop(outerW, outerD, 1.2, 4), ox + outerW / 2, oy + outerD / 2),
    shiftLoop(roundedLoop(lipW, lipD, 0.8, 4), lx + lipW / 2, ly + lipD / 2),
    shiftLoop(roundedLoop(lipW, lipD, 0.8, 4), lx + lipW / 2, ly + lipD / 2)
  ];
  var cavityZs = [floorZ, Math.max(floorZ + 0.2, lip0), lip1, top];
  var cavity = new wasm.Manifold(meshFromLoft(wasm.Mesh, cavityRings, cavityZs));
  var hollow = solid.subtract(cavity);
  drop(solid, cavity);
  return {
    wasm: wasm,
    hollow: hollow,
    body: body,
    floorZ: floorZ,
    lip0: lip0,
    divH: dividerRise(bin, floorZ, lip0),
    ox: ox,
    oy: oy,
    innerW: outerW,
    innerD: outerD
  };
}

export async function buildBinMesh(bin) {
  var ctx = await prepareHollow(bin);
  var wasm = ctx.wasm;
  var solid = ctx.hollow;
  var pieces = compartmentPieces(wasm, bin, ctx);
  if (pieces) {
    solid = addPiece(solid, pieces.floors);
    solid = addPiece(solid, pieces.walls);
  } else {
    var divUnion = unionAll(wasm, makeDividers(wasm, bin, ctx, ctx.floorZ));
    solid = addPiece(solid, divUnion);
  }
  if (bin.label) {
    var tab = wasm.CrossSection.square([18, 1.8], false).translate([0.25 + ctx.body.w / 2 - 9, 0.25 - 1.8]);
    var tabSolid = extrudeBetween(tab, ctx.body.height - 12, ctx.body.height - 1.2);
    var labeled = solid.add(tabSolid);
    drop(solid, tab, tabSolid);
    solid = labeled;
  }
  if (bin.scoop) {
    var scoopW = Math.max(4, ctx.innerW - 2);
    var tri = new wasm.CrossSection([[[0, 0], [8, 0], [0, 8]]]);
    var wedge = tri.extrude(scoopW, 0, 0, [1, 1], false).rotate(-90, 0, 0);
    drop(tri);
    var moved = wedge.translate([ctx.ox + (ctx.innerW - scoopW) / 2, ctx.oy + 8, ctx.floorZ]);
    drop(wedge);
    var cut = solid.subtract(moved);
    drop(solid, moved);
    solid = cut;
  }
  return solid;
}

/* Body (feet, floor, walls) and accent (stacking lip plus dividers) as
   separate manifolds, for a two-tone U1 plate. */
export async function buildBinParts(bin) {
  var ctx = await prepareHollow(bin);
  var wasm = ctx.wasm;
  var below = zSlab(wasm, -1, ctx.lip0);
  var above = zSlab(wasm, ctx.lip0, ctx.body.height + 2);
  var body = ctx.hollow.intersect(below);
  var lip = ctx.hollow.intersect(above);
  drop(ctx.hollow, below, above);
  var pieces = compartmentPieces(wasm, bin, ctx);
  var divUnion = pieces ? pieces.walls : unionAll(wasm, makeDividers(wasm, bin, ctx, ctx.floorZ - 0.2));
  if (pieces && pieces.floors) {
    var withFloor = body.add(pieces.floors);
    drop(body, pieces.floors);
    body = withFloor;
  }
  var accent = lip;
  if (divUnion) {
    var joined = lip.add(divUnion);
    drop(lip, divUnion);
    accent = joined;
  }
  if (!accent || accent.volume() < 0.5) {
    drop(accent);
    accent = null;
  }
  return { body: body, accent: accent, brim: GRIDFINITY_BRIM };
}

export function meshToStl(mesh) {
  var stride = mesh.numProp || 3;
  var vp = mesh.vertProperties;
  var tv = mesh.triVerts;
  var n = tv.length / 3;
  var buf = new ArrayBuffer(84 + n * 50);
  var view = new DataView(buf);
  view.setUint32(80, n, true);
  var offset = 84;
  for (var i = 0; i < n; i++) {
    var ia = tv[i * 3] * stride;
    var ib = tv[i * 3 + 1] * stride;
    var ic = tv[i * 3 + 2] * stride;
    var ax = vp[ia], ay = vp[ia + 1], az = vp[ia + 2];
    var bx = vp[ib], by = vp[ib + 1], bz = vp[ib + 2];
    var cx = vp[ic], cy = vp[ic + 1], cz = vp[ic + 2];
    var ux = bx - ax, uy = by - ay, uz = bz - az;
    var vx = cx - ax, vy = cy - ay, vz = cz - az;
    var nx = uy * vz - uz * vy;
    var ny = uz * vx - ux * vz;
    var nz = ux * vy - uy * vx;
    var len = Math.hypot(nx, ny, nz) || 1;
    view.setFloat32(offset, nx / len, true); offset += 4;
    view.setFloat32(offset, ny / len, true); offset += 4;
    view.setFloat32(offset, nz / len, true); offset += 4;
    var coords = [ax, ay, az, bx, by, bz, cx, cy, cz];
    for (var k = 0; k < 9; k++) {
      view.setFloat32(offset, coords[k], true);
      offset += 4;
    }
    view.setUint16(offset, 0, true);
    offset += 2;
  }
  return buf;
}

export function parseStl(buf) {
  var view = new DataView(buf);
  var n = view.getUint32(80, true);
  var tris = [];
  var offset = 84;
  for (var i = 0; i < n; i++) {
    offset += 12;
    var pts = [];
    for (var v = 0; v < 3; v++) {
      pts.push([view.getFloat32(offset, true), view.getFloat32(offset + 4, true), view.getFloat32(offset + 8, true)]);
      offset += 12;
    }
    offset += 2;
    tris.push(pts);
  }
  return tris;
}

export function meshReport(buf) {
  var tris = parseStl(buf);
  var edges = new Map();
  var keyOf = function (p) { return p[0].toFixed(4) + "," + p[1].toFixed(4) + "," + p[2].toFixed(4); };
  var min = [Infinity, Infinity, Infinity];
  var max = [-Infinity, -Infinity, -Infinity];
  var volume = 0;
  tris.forEach(function (t) {
    for (var i = 0; i < 3; i++) {
      for (var a = 0; a < 3; a++) {
        if (t[i][a] < min[a]) min[a] = t[i][a];
        if (t[i][a] > max[a]) max[a] = t[i][a];
      }
      var k1 = keyOf(t[i]);
      var k2 = keyOf(t[(i + 1) % 3]);
      var key = k1 < k2 ? k1 + "|" + k2 : k2 + "|" + k1;
      edges.set(key, (edges.get(key) || 0) + 1);
    }
    volume += t[0][0] * (t[1][1] * t[2][2] - t[1][2] * t[2][1])
      + t[0][1] * (t[1][2] * t[2][0] - t[1][0] * t[2][2])
      + t[0][2] * (t[1][0] * t[2][1] - t[1][1] * t[2][0]);
  });
  var bad = 0;
  edges.forEach(function (count) { if (count !== 2) bad++; });
  return {
    triangles: tris.length,
    edges: edges.size,
    nonManifold: bad,
    volume: Math.abs(volume) / 6,
    min: min,
    max: max,
    size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]]
  };
}

function crc32(bytes) {
  var table = crc32.table;
  if (!table) {
    table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    crc32.table = table;
  }
  var crc = 0xffffffff;
  for (var i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function zipStore(files) {
  var parts = [];
  var central = [];
  var offset = 0;
  files.forEach(function (file) {
    var name = new TextEncoder().encode(file.name);
    var data = file.data instanceof Uint8Array ? file.data : new Uint8Array(file.data);
    var crc = crc32(data);
    var local = new Uint8Array(30 + name.length + data.length);
    var view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(8, 0, true);
    view.setUint32(14, crc, true);
    view.setUint32(18, data.length, true);
    view.setUint32(22, data.length, true);
    view.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(data, 30 + name.length);
    parts.push(local);
    var cen = new Uint8Array(46 + name.length);
    var cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    cen.set(name, 46);
    central.push(cen);
    offset += local.length;
  });
  var centralSize = central.reduce(function (s, p) { return s + p.length; }, 0);
  var end = new Uint8Array(22);
  var ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  var total = offset + centralSize + end.length;
  var out = new Uint8Array(total);
  var cursor = 0;
  parts.concat(central, [end]).forEach(function (part) {
    out.set(part, cursor);
    cursor += part.length;
  });
  return out.buffer;
}

function xmlEscape(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function meshXml(mesh, ox, oy, oz) {
  var stride = mesh.numProp || 3;
  var vp = mesh.vertProperties;
  var tv = mesh.triVerts;
  var verts = [];
  var vcount = vp.length / stride;
  for (var i = 0; i < vcount; i++) {
    verts.push('<vertex x="' + num3(vp[i * stride] + ox) + '" y="' + num3(vp[i * stride + 1] + oy) + '" z="' + num3(vp[i * stride + 2] + oz) + '"/>');
  }
  var tris = [];
  for (var t = 0; t < tv.length; t += 3) {
    tris.push('<triangle v1="' + tv[t] + '" v2="' + tv[t + 1] + '" v3="' + tv[t + 2] + '"/>');
  }
  return { verts: verts.join(""), tris: tris.join(""), faces: tv.length / 3 };
}

function num3(n) {
  return String(Math.round(Number(n) * 1000) / 1000);
}

export function build3mf(objects) {
  var resources = [];
  var build = [];
  objects.forEach(function (obj, index) {
    var id = index + 1;
    var mesh = obj.mesh;
    var stride = mesh.numProp || 3;
    var vp = mesh.vertProperties;
    var tv = mesh.triVerts;
    var verts = [];
    var vcount = vp.length / stride;
    for (var i = 0; i < vcount; i++) {
      verts.push('<vertex x="' + vp[i * stride] + '" y="' + vp[i * stride + 1] + '" z="' + vp[i * stride + 2] + '"/>');
    }
    var tris = [];
    for (var t = 0; t < tv.length; t += 3) {
      tris.push('<triangle v1="' + tv[t] + '" v2="' + tv[t + 1] + '" v3="' + tv[t + 2] + '"/>');
    }
    resources.push('<object id="' + id + '" type="model" name="' + xmlEscape(obj.name) + '"><mesh><vertices>' + verts.join("") + "</vertices><triangles>" + tris.join("") + "</triangles></mesh></object>");
    var x = obj.x || 0;
    var y = obj.y || 0;
    var z = obj.z || 0;
    build.push('<item objectid="' + id + '" transform="1 0 0 0 1 0 0 0 1 ' + x + " " + y + " " + z + '"/>');
  });
  var model = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">' +
    "<metadata name=\"Application\">Mathoose Modeler drawer</metadata>" +
    "<resources>" + resources.join("") + "</resources><build>" + build.join("") + "</build></model>";
  var encoder = new TextEncoder();
  return zipStore([
    { name: "[Content_Types].xml", data: encoder.encode('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>') },
    { name: "_rels/.rels", data: encoder.encode('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>') },
    { name: "3D/3dmodel.model", data: encoder.encode(model) }
  ]);
}

/* Orca / Snapmaker Orca project 3MF. Positions are baked into the vertices
   and the assemble offset stays at zero so a loader cannot apply them twice.
   Extruder 1 is the body. Extruder 2 is the lip and dividers.
   brim_type is always no_brim: Gridfinity bins never get a brim.
   This is not sliced gcode and does not embed a full printer preset. */
export function buildProject3mf(objects, meta) {
  meta = meta || {};
  var resources = [];
  var build = [];
  var settings = [];
  var assemble = [];
  var instances = [];
  objects.forEach(function (obj, index) {
    var id = index + 1;
    var piece = meshXml(obj.mesh, obj.x || 0, obj.y || 0, obj.z || 0);
    var extruder = obj.extruder === 2 ? 2 : 1;
    resources.push('<object id="' + id + '" type="model" name="' + xmlEscape(obj.name || ("part-" + id)) + '"><mesh><vertices>' + piece.verts + "</vertices><triangles>" + piece.tris + "</triangles></mesh></object>");
    build.push('<item objectid="' + id + '" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>');
    settings.push(
      '<object id="' + id + '">' +
      '<metadata key="name" value="' + xmlEscape(obj.name || ("part-" + id)) + '"/>' +
      '<metadata key="extruder" value="' + extruder + '"/>' +
      '<part id="' + id + '" subtype="normal_part">' +
      '<metadata key="name" value="' + xmlEscape(obj.name || ("part-" + id)) + '"/>' +
      '<metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>' +
      '<mesh_stat edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>' +
      "</part></object>"
    );
    instances.push(
      "<model_instance>" +
      '<metadata key="object_id" value="' + id + '"/>' +
      '<metadata key="instance_id" value="0"/>' +
      '<metadata key="identify_id" value="' + (400 + id) + '"/>' +
      "</model_instance>"
    );
    assemble.push('<assemble_item object_id="' + id + '" instance_id="0" offset="0 0 0" rotation="0 0 0" scale="1 1 1"/>');
  });
  var twoTone = !!meta.twoTone;
  var colours = twoTone ? ["#2A62B0", "#F4E7C5", "#B0B0B0", "#B0B0B0"] : ["#2A62B0", "#B0B0B0", "#B0B0B0", "#B0B0B0"];
  var types = ["PLA", "PLA", "PLA", "PLA"];
  var project = {
    brim_type: GRIDFINITY_BRIM,
    brim_width: "0",
    brim_object_gap: "0.1",
    filament_colour: colours,
    filament_type: types
  };
  var note = "Gridfinity bins. No brim. " +
    (twoTone
      ? "Two tones: extruder 1 is the body (T0), extruder 2 is the lip and dividers (T1). "
      : "One colour, extruder 1. ") +
    "Not sliced gcode. Open in Snapmaker Orca on the U1, or Bambu Studio on the P1P, and keep the printer you already use. This file does not include a full printer preset.";
  var model = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">' +
    '<metadata name="Application">OrcaSlicer</metadata>' +
    '<metadata name="Title">' + xmlEscape(meta.title || "Gridfinity bins") + "</metadata>" +
    '<metadata name="Description">' + xmlEscape(note) + "</metadata>" +
    "<resources>" + resources.join("") + "</resources><build>" + build.join("") + "</build></model>";
  var modelSettings = '<?xml version="1.0" encoding="UTF-8"?>' +
    "<config>" + settings.join("") +
    "<plate>" +
    '<metadata key="plater_id" value="1"/>' +
    '<metadata key="plater_name" value=""/>' +
    '<metadata key="locked" value="false"/>' +
    instances.join("") +
    "</plate><assemble>" + assemble.join("") + "</assemble></config>";
  var encoder = new TextEncoder();
  var typesXml = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>' +
    '<Default Extension="config" ContentType="text/xml"/>' +
    '<Override PartName="/Metadata/model_settings.config" ContentType="text/xml"/>' +
    '<Override PartName="/Metadata/project_settings.config" ContentType="text/xml"/>' +
    "</Types>";
  var rels = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>' +
    "</Relationships>";
  var modelRels = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Target="/Metadata/model_settings.config" Id="rel-1" Type="http://schemas.bambulab.com/package/2021/settings"/>' +
    '<Relationship Target="/Metadata/project_settings.config" Id="rel-2" Type="http://schemas.bambulab.com/package/2021/settings"/>' +
    "</Relationships>";
  return zipStore([
    { name: "[Content_Types].xml", data: encoder.encode(typesXml) },
    { name: "_rels/.rels", data: encoder.encode(rels) },
    { name: "3D/3dmodel.model", data: encoder.encode(model) },
    { name: "3D/_rels/3dmodel.model.rels", data: encoder.encode(modelRels) },
    { name: "Metadata/model_settings.config", data: encoder.encode(modelSettings) },
    { name: "Metadata/project_settings.config", data: encoder.encode(JSON.stringify(project)) }
  ]);
}

export async function solidToFile(solid, name) {
  var mesh = solid.getMesh();
  var volume = Math.abs(solid.volume());
  var box = solid.boundingBox();
  var stl = meshToStl(mesh);
  var report = meshReport(stl);
  return { name: name, mesh: mesh, stl: stl, volume: volume, box: box, report: report, solid: solid };
}
