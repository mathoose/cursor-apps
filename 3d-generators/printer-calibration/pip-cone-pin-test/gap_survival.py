"""Does every hinge gap survive in the sliced toolpaths?
For each printer: parse every extrusion (G1 + G2/G3 arcs, with Orca's per-line
width), map it to model coords, give it to the body (bar or leaf) it lies in,
and per hinge measure, between bar plastic and leaf plastic:
  same_layer_gap   - smallest plan gap between bead footprints (centre line +/- width/2) in one layer
  adjacent_layer   - smallest plan gap between a bead and the other body's bead one layer
                     below/above (<=0 means one sits on the other = fused)
  bead_gap_3d      - the same adjacent-layer pair modelled as rounded beads (layer-height
                     radius ends): true air gap in 3D
Also counts extrusion lines that belong to neither body (would sit in a gap)."""
import re, sys, json, math, numpy as np
from shapely.geometry import LineString, Point, Polygon, box as sbox
from shapely.ops import unary_union
from shapely.strtree import STRtree
sys.path.insert(0, '.')
import build_pin as B

def parse(fn):
    z = 0.0; x = y = 0.0; w = 0.42; t = None; rel = True; e_abs = 0.0; out = []
    for ln in open(fn):
        if ln.startswith('M83'): rel = True
        elif ln.startswith('M82'): rel = False
        elif ln.startswith(';Z:'): z = float(ln[3:])
        elif ln.startswith('; Z_HEIGHT:'): z = float(ln.split(':')[1])
        elif ln.startswith('; LINE_WIDTH:'): w = float(ln.split(':')[1])
        elif ln.startswith(';WIDTH:'): w = float(ln.split(':')[1])
        elif ln.startswith(';TYPE:') or ln.startswith('; FEATURE:'): t = ln.split(':', 1)[1].strip()
        elif ln[:3] in ('G0 ', 'G1 ', 'G2 ', 'G3 '):
            d = dict(re.findall(r'([XYEIJ])([-\d.]+)', ln.split(';')[0]))
            nx = float(d.get('X', x)); ny = float(d.get('Y', y))
            ext = False
            if 'E' in d:
                ev = float(d['E']); ext = ev > 0 if rel else ev > e_abs
                if not rel: e_abs = ev
            if ext and ln[:2] != 'G0':
                if ln[:2] in ('G2', 'G3'):
                    cx = x + float(d.get('I', 0)); cy = y + float(d.get('J', 0))
                    a0 = math.atan2(y - cy, x - cx); a1 = math.atan2(ny - cy, nx - cx); r = math.hypot(x - cx, y - cy)
                    if ln[:2] == 'G2':   # clockwise
                        if a1 >= a0: a1 -= 2 * math.pi
                    else:
                        if a1 <= a0: a1 += 2 * math.pi
                    n = max(2, int(abs(a1 - a0) * r / 0.05) + 1)
                    pts = [(cx + r * math.cos(a0 + (a1 - a0) * k / n), cy + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]
                    pts[-1] = (nx, ny)
                else:
                    pts = [(x, y), (nx, ny)]
                out.append((round(z, 3), w, t, pts))
            x, y = nx, ny
    return out

def sec(m, z):
    g = None
    for p in m.slice(z).to_polygons():
        q = Polygon(np.asarray(p, float)).buffer(0)
        g = q if g is None else g.symmetric_difference(q)
    return g if g is not None else Polygon()

bar, leaves, _ = B.build()
res = {}
for name, fn in (("P1P", "slice/out_p1p/plate_1.gcode"), ("U1", "slice/out_u1/plate_1.gcode")):
    S = parse(fn)
    allp = np.array([p for z, w, t, pts in S if 1.0 < z < 4.8 for p in pts])
    gx = (allp[:, 0].min() + allp[:, 0].max()) / 2; gy = (allp[:, 1].min() + allp[:, 1].max()) / 2
    zs = sorted(set(z for z, *_ in S))
    zs = [z for z in zs if z <= 10.0 + 1e-6]
    lh = {zs[0]: zs[0]}; lh.update({b: round(b - a, 3) for a, b in zip(zs, zs[1:])})
    hinges = {}
    for s, sg in (("A", 1), ("B", -1)):
        for i in range(B.N):
            a, b = B.leaf_x(i)
            hinges[f"{s}{i+1}"] = dict(side=s, leaf=leaves[(s, i)], roi=sbox(a - 4.0, sg * B.YA - B.R - 1.5, b + 4.0, sg * B.YA + B.R + 1.5))
    # footprints per layer per hinge per body
    fp = {}; orphans = 0; orphan_list = []
    secs = {}
    for z in zs:
        zm = z - lh[z] / 2
        secs[z] = {"bar": sec(bar, zm)}
        for k, h in hinges.items():
            secs[z][k] = sec(h["leaf"], zm)
    for z, w, t, pts in S:
        if z not in secs: continue
        P = [(px - gx, py - gy) for px, py in pts]
        ls = LineString(P) if len(P) > 1 and P[0] != P[-1] or len(P) > 2 else Point(P[0])
        for k, h in hinges.items():
            if not ls.intersects(h["roi"]): continue
            part = ls.intersection(h["roi"])
            if part.is_empty: continue
            mid = part.interpolate(0.5, normalized=True) if part.length > 0 else part.centroid
            db = secs[z]["bar"].distance(mid); dl = secs[z][k].distance(mid)
            body = "bar" if db < dl else "leaf"
            if min(db, dl) > w / 2 + 0.02:
                orphans += 1; orphan_list.append((k, z, t, round(min(db, dl), 3)))
            fp.setdefault((k, z, body), []).append(part.buffer(w / 2, cap_style=1))
    U = {key: unary_union(v) for key, v in fp.items()}
    per = {}
    for k in hinges:
        same = (9.0, None); adj = (9.0, None); bead = 9.0
        for j, z in enumerate(zs):
            Bz = U.get((k, z, "bar")); Lz = U.get((k, z, "leaf"))
            if Bz is not None and Lz is not None:
                d = Bz.distance(Lz)
                if Bz.intersects(Lz): d = -Bz.intersection(Lz).area ** 0.5 if Bz.intersection(Lz).area > 0 else 0.0
                if d < same[0]: same = (round(d, 3), z)
            if j == 0: continue
            zp = zs[j - 1]
            for up, dn in (("leaf", "bar"), ("bar", "leaf")):
                G1 = U.get((k, z, up)); G0 = U.get((k, zp, dn))
                if G1 is None or G0 is None: continue
                if G1.intersects(G0):
                    ov = G1.intersection(G0).area
                    d = -1.0 if ov > 1e-4 else 0.0
                else:
                    d = G1.distance(G0)
                if d < adj[0]: adj = (round(d, 3), z, f"{up} over {dn}")
                if d >= 0:
                    hz = lh[z] / 2 + lh[zp] / 2; r = min(lh[z], lh[zp]) / 2
                    # rounded beads: edge circles of radius r inset r from the footprint edge
                    g3 = math.hypot(d + 2 * r, hz) - 2 * r
                    bead = min(bead, g3)
                else:
                    bead = min(bead, -1.0)
        per[k] = dict(same_layer_gap_mm=same[0], same_layer_at_z=same[1], adjacent_layer_gap_mm=adj[0],
                      adjacent_at=adj[1:], bead_gap_3d_mm=round(bead, 3))
    sides = {}
    for s in "AB":
        ks = [k for k in per if k[0] == s]
        sides[s] = dict(clearance=B.CLEAR[s],
                        min_same_layer_gap_mm=min(per[k]["same_layer_gap_mm"] for k in ks),
                        min_adjacent_layer_gap_mm=min(per[k]["adjacent_layer_gap_mm"] for k in ks),
                        min_bead_gap_3d_mm=min(per[k]["bead_gap_3d_mm"] for k in ks),
                        fused_hinges=[k for k in ks if per[k]["same_layer_gap_mm"] <= 0 or per[k]["adjacent_layer_gap_mm"] < 0])
    res[name] = dict(offset=[round(gx, 2), round(gy, 2)], arcs_included=True, sides=sides, hinges=per,
                     lines_in_no_body=orphans, orphan_samples=orphan_list[:10])
    print(name, json.dumps(sides), "orphans", orphans, orphan_list[:5])
json.dump(res, open("gap_survival.json", "w"), indent=1)
