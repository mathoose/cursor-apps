"""For every Orca 'Bridge'/'Overhang wall' extrusion, measure how far it is from
material in the layer below (mesh section). 0 = sitting on plastic."""
import sys, json, re, numpy as np, trimesh, shapely
from shapely.geometry import Point
from shapely.ops import unary_union
from feat_locate import parse
def sec(m, z):
    s = m.section(plane_origin=[0, 0, z], plane_normal=[0, 0, 1])
    if s is None: return None
    p, T = s.to_2D()
    polys = [shapely.affinity.affine_transform(q, [T[0,0],T[0,1],T[1,0],T[1,1],T[0,3],T[1,3]]) for q in p.polygons_full]
    return unary_union(polys)
out = {}
for name, fn, stl, lh in (("P1P", "slice/out_p1p/plate_1.gcode", "slice/plate_p1p_centered.stl", 0.2),
                          ("U1", "slice/out_u1/plate_1.gcode", "slice/plate_u1_centered.stl", 0.2)):
    m = trimesh.load(stl)
    S = [s for s in parse(fn) if s[0] in ("Bridge", "Overhang wall")]
    # gcode -> model offset: compare mid-layer bbox
    allS = parse(fn); arr = np.array([(z, x0, y0, x1, y1) for t, z, x0, y0, x1, y1 in allS])
    mid = arr[(arr[:, 0] > 1.0) & (arr[:, 0] < 4.8)]
    gx = (mid[:, [1, 3]].min() + mid[:, [1, 3]].max()) / 2; gy = (mid[:, [2, 4]].min() + mid[:, [2, 4]].max()) / 2
    b = m.bounds; mx = (b[0, 0] + b[1, 0]) / 2; my = (b[0, 1] + b[1, 1]) / 2
    cache = {}; dists = []; byz = {}
    for t, z, x0, y0, x1, y1 in S:
        zb = round(z - lh - lh / 2, 3)   # middle of the layer below
        if zb not in cache: cache[zb] = sec(m, zb)
        below = cache[zb]
        L = np.hypot(x1 - x0, y1 - y0); n = max(2, int(L / 0.1))
        for f in np.linspace(0, 1, n):
            px = x0 + f * (x1 - x0) - gx + mx; py = y0 + f * (y1 - y0) - gy + my
            d = 0.0 if below.contains(Point(px, py)) else below.distance(Point(px, py))
            dists.append(d); byz.setdefault(round(z, 2), []).append(d)
    d = np.array(dists)
    out[name] = {"bridge_points": int(len(d)), "on_plastic_pct": round(100 * float((d < 1e-6).mean()), 1),
                 "max_unsupported_mm": round(float(d.max()), 3), "p99_mm": round(float(np.percentile(d, 99)), 3),
                 "max_closure_width_mm": round(2 * float(d.max()), 3),
                 "by_layer": {str(k): round(float(max(v)), 3) for k, v in sorted(byz.items())}}
    print(name, out[name])
json.dump(out, open("bridge_support.json", "w"), indent=1)
