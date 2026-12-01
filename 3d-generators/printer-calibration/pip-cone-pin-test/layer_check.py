"""Slicer-view overhang check: slice every body at each 0.2 mm layer (mid-height,
first layer 0.2) and find any part of a layer that sits more than
tan(75 deg) x 0.2 = 0.746 mm beyond the layer below (unsupported = >75 deg),
plus the stricter 45 deg check (0.2 mm). Writes layer_check.json."""
import json, math, sys, os
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_pin as B

H = 0.2
LIM75 = math.tan(math.radians(75)) * H
LIM45 = math.tan(math.radians(45)) * H

def shp(m, z):
    g = None
    for p in m.slice(z).to_polygons():
        q = Polygon(np.asarray(p, float)).buffer(0)
        g = q if g is None else g.symmetric_difference(q)
    return g if g is not None else Polygon()

def check(m, name, zs):
    prev = None
    worst = dict(over75_area=0.0, over45_area=0.0, layers75=[], layers45=[], max_reach=0.0)
    regions = []
    for z in zs:
        cur = shp(m, z)
        if prev is not None and not cur.is_empty:
            u75 = cur.difference(prev.buffer(LIM75, join_style=1)).buffer(-0.01).buffer(0.01)
            u45 = cur.difference(prev.buffer(LIM45 + 0.005, join_style=1)).buffer(-0.01).buffer(0.01)
            if u75.area > 1e-4:
                worst["over75_area"] += u75.area; worst["layers75"].append(round(z, 2))
                regions.append(dict(z=round(z, 2), area=round(u75.area, 4), bounds=[round(v, 2) for v in u75.bounds]))
            if u45.area > 1e-4:
                worst["over45_area"] += u45.area; worst["layers45"].append(round(z, 2))
            # how far beyond the layer below does this layer reach (max over the layer)
            if not prev.is_empty:
                diff = cur.difference(prev)
                if diff.area > 1e-5:
                    pts = []
                    for g in (diff.geoms if hasattr(diff, "geoms") else [diff]):
                        if g.geom_type == "Polygon":
                            pts += list(g.exterior.coords)
                    if pts:
                        bnd = prev.boundary
                        from shapely.geometry import Point
                        dmax = max(bnd.distance(Point(p)) for p in pts[::max(1, len(pts) // 400)])
                        worst["max_reach"] = max(worst["max_reach"], dmax)
        prev = cur
    worst["max_reach_deg"] = round(math.degrees(math.atan2(worst["max_reach"], H)), 1)
    worst["max_reach"] = round(worst["max_reach"], 3)
    worst["over75_area"] = round(worst["over75_area"], 4)
    worst["over45_area"] = round(worst["over45_area"], 4)
    worst["regions75"] = regions[:12]
    return worst

def run(bar, leaves):
    zs = [0.1] + [0.2 * k + 0.1 for k in range(1, 50)]
    out = {"bar": check(bar, "bar", zs)}
    for (s, i), m in leaves.items():
        out[f"leaf_{s}{i+1}"] = check(m, f"leaf_{s}{i+1}", zs)
    return out

if __name__ == "__main__":
    bar, leaves, _ = B.build(with_labels=True)
    res = run(bar, leaves)
    for k, v in res.items():
        print(k, {kk: vv for kk, vv in v.items() if kk not in ("regions75",)}, v["regions75"][:3])
    json.dump(res, open(sys.argv[1] if len(sys.argv) > 1 else "layer_check.json", "w"), indent=1)
