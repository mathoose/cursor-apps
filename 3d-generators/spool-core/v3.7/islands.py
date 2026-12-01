import trimesh, numpy as np, json
from shapely.ops import unary_union
from overhang import analyze
res = {}
for n in ["bottom", "connector", "top_screw", "lid"]:
    t, ang, down, r, c, a = analyze(f"STL/spoolcore_v3.7_{n}.stl")
    sl = down & (a <= 1e-3) & (ang > 75)
    zs = np.arange(0.1, t.bounds[1][2], 0.2)
    secs = t.section_multiplane(plane_origin=[0, 0, 0], plane_normal=[0, 0, 1], heights=list(zs))
    prev = None; islands = []
    for z, s in zip(zs, secs):
        if s is None: prev = None; continue
        polys = list(s.polygons_full)
        cur = unary_union(polys)
        if prev is not None:
            for p in polys:
                if p.area > 0.05 and p.intersection(prev).area < 0.02:
                    islands.append((round(float(z), 2), round(p.area, 2)))
        prev = cur
    res[n] = dict(sliver_over75_area=float(a[sl].sum()), sliver_over75_n=int(sl.sum()), layers=len(zs), islands=islands)
    print(n, res[n])
json.dump(res, open("islands.json", "w"), indent=1)
