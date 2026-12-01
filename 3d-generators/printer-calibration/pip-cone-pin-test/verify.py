#!/usr/bin/env python3
"""Geometry checks for the 45 deg cone pin test. Writes verify.json."""
import json, math, os, sys, time
import numpy as np
import trimesh
from manifold3d import Manifold, OpType
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_pin as B

t0 = time.time()
bar, leaves, info = B.build(with_labels=True)
res = {"design": dict(clearance=B.CLEAR, depths=B.DEPTHS, cone_half_angle_deg=B.CONE_DEG,
                      knuckle_d=2 * B.R, cone_base_d=2 * B.RB, leaf_knuckle_len=B.LM,
                      plate_t=B.T_PLATE, pitch=B.PITCH)}

def sgn(s):
    return 1 if s == "A" else -1

def about_axis(m, s, deg):
    ya = sgn(s) * B.YA
    return m.translate((0, -ya, -B.R)).rotate((deg, 0, 0)).translate((0, ya, B.R))

pairs = {}
for (s, i), lf in leaves.items():
    c = B.CLEAR[s]; D = B.DEPTHS[i]
    rec = dict(clearance=c, depth=D)
    rec["overlap_mm3"] = round((bar ^ lf).volume(), 6)
    rec["min_gap_bar_leaf"] = round(bar.min_gap(lf, 2.0), 4)
    # capture: displace the leaf, see if it hits the bar
    cap = {}
    for name, v in (("lift +Z 1.0", (0, 0, 1.0)), ("pull away from bar 1.0", (0, sgn(s) * 1.0, 0)),
                    ("slide +X 1.0", (1.0, 0, 0)), ("slide -X 1.0", (-1.0, 0, 0)),
                    ("push down -Z 1.0", (0, 0, -1.0))):
        cap[name] = round((bar ^ lf.translate(v)).volume(), 3)
    # smallest pure lift / pull / slide that touches the bar (free play)
    play = {}
    for name, d in (("lift", (0, 0, 1)), ("pull", (0, sgn(s), 0)), ("slide+X", (1, 0, 0)), ("slide-X", (-1, 0, 0))):
        lo, hi = 0.0, 3.0
        for _ in range(22):
            mid = (lo + hi) / 2
            if (bar ^ lf.translate(tuple(mid * np.array(d)))).volume() > 1e-6:
                hi = mid
            else:
                lo = mid
        play[name] = round(hi, 3)
    rec["captured_overlap_mm3_when_displaced"] = cap
    rec["free_play_mm"] = play
    # swing: lift the leaf about the hinge axis
    sw = []
    for deg in (0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150):
        lr = about_axis(lf, s, sgn(s) * deg)
        sw.append((deg, round((bar ^ lr).volume(), 4), round(bar.min_gap(lr, 1.0), 3)))
    rec["swing(deg,overlap,min_gap)"] = sw
    pairs[f"{s}{i+1}"] = rec
    print(s, i + 1, rec["overlap_mm3"], rec["min_gap_bar_leaf"], play, max(x[1] for x in sw), min(x[2] for x in sw), f"{time.time()-t0:.0f}s")
res["hinges"] = pairs

# feature distances: sample the bar surface on the cones and knuckle faces, distance to the leaf
def feature_gaps():
    out = {}
    tb = B.to_tm(bar)
    for (s, i), lf in leaves.items():
        c = B.CLEAR[s]; D = B.DEPTHS[i]; ya = sgn(s) * B.YA
        tl = B.to_tm(lf)
        pq = trimesh.proximity.ProximityQuery(tl)
        a, b = B.leaf_x(i)
        f0 = a - c
        pts, _ = trimesh.sample.sample_surface_even(tb, 400000, seed=1)
        x = pts[:, 0]; r = np.hypot(pts[:, 1] - ya, pts[:, 2] - B.R)
        flank = (x > f0 + 0.15) & (x < f0 + D - 0.15) & (r < B.RB + 0.05) & (r > B.RB - D - 0.05)
        flank &= np.abs(r - (B.RB - (x - f0))) < 0.05
        tip = (np.abs(x - (f0 + D)) < 1e-3) & (r < B.RB - D - 0.05)
        face = (np.abs(x - f0) < 1e-3) & (r > B.RB + 0.6) & (r < B.R - 0.3) & (pts[:, 2] > 1.0)
        d = {}
        for nm, m in (("cone_flank_normal", flank), ("cone_tip_axial", tip), ("knuckle_end_face_axial", face)):
            if m.sum() == 0:
                d[nm] = None; continue
            dist = np.abs(pq.signed_distance(pts[m]))
            d[nm] = dict(n=int(m.sum()), min=round(float(dist.min()), 4), max=round(float(dist.max()), 4))
        out[f"{s}{i+1}"] = d
        print("features", s, i + 1, d)
    return out
res["feature_gaps_mm"] = feature_gaps()

# leaf-leaf neighbours
ll = []
for s in "AB":
    for i in range(B.N - 1):
        ll.append(round(leaves[(s, i)].min_gap(leaves[(s, i + 1)], 5.0), 3))
res["leaf_to_leaf_min_gap_mm"] = min(ll)

# overhangs (print frame = model frame)
def overhangs(m):
    tm = B.to_tm(m)
    n = tm.face_normals; a = tm.area_faces
    zc = tm.triangles_center[:, 2]
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))
    off_bed = tm.vertices[tm.faces][:, :, 2].max(1) > 1e-6
    sel = (n[:, 2] < -1e-9) & off_bed
    real = sel & (a >= 1e-4)
    o = dict(max_deg_all_faces=round(float(ang[sel].max()), 3),
             max_deg_faces_ge_1em4_mm2=round(float(ang[real].max()), 3),
             faces_over_75=int((sel & (ang > 75.0)).sum()),
             area_over_75_mm2=float(a[sel & (ang > 75.0)].sum()),
             area_over_45p5_mm2=round(float(a[sel & (ang > 45.5)].sum()), 4))
    lab = sel & (zc < 2.0) & (ang > 5) & (a >= 1e-4)
    o["label_pocket_ceiling_max_deg"] = round(float(ang[lab & (zc > 0.3)].max()), 3) if (lab & (zc > 0.3)).any() else None
    s4 = sel & (ang > 45.5) & (a >= 1e-6)
    if s4.any():
        idx = np.argsort(-a[s4])[:5]
        o["steeper_than_45_faces(deg,area,z)"] = [(round(float(ang[s4][k]), 2), round(float(a[s4][k]), 5), round(float(zc[s4][k]), 2)) for k in idx]
    bed = (np.abs(tm.vertices[tm.faces][:, :, 2]).max(1) < 1e-6) & (n[:, 2] < -0.999)
    o["bed_contact_area_mm2"] = round(float(a[bed].sum()), 2)
    o["min_z"] = round(float(tm.bounds[0][2]), 6)
    return o
bar0, leaves0, _ = B.build(with_labels=False)
hinge_only = {"bar": overhangs(bar0)["max_deg_faces_ge_1em4_mm2"]}
for (s_, i_), lf in leaves0.items():
    hinge_only[f"leaf_{s_}{i_+1}"] = overhangs(lf)["max_deg_faces_ge_1em4_mm2"]
res["overhang_max_deg_without_labels"] = hinge_only
print("hinge-only overhang max", hinge_only)
ov = {"bar": overhangs(bar)}
for (s, i), lf in leaves.items():
    ov[f"leaf_{s}{i+1}"] = overhangs(lf)
res["overhangs_print_frame"] = ov
print(json.dumps(ov, indent=1))

# labels: counters on the printed mesh + stroke >= 0.8 mm
from shapely.geometry import Polygon
COUNTERS = {"0": 1, "4": 1, "6": 1, "8": 2, "9": 1}
def nesting_depths(polys):
    P = [Polygon(p) for p in polys]
    return [sum(1 for j, pj in enumerate(P) if j != i and pj.area > pi.area and pj.contains(pi.representative_point()))
            for i, pi in enumerate(P)]
def erosion_ok(text, half=0.40):
    rep = {}
    for ch in text:
        if ch in " .":
            continue
        shape = None
        for p in B.label_polys(ch):
            g = Polygon(p); shape = g if shape is None else shape.symmetric_difference(g)
        shape = shape.buffer(0)
        er = shape.buffer(-half, join_style=1)
        cnt = lambda g: (len(list(g.geoms)) if hasattr(g, "geoms") else (0 if g.is_empty else 1),
                         sum(len(q.interiors) for q in (list(g.geoms) if hasattr(g, "geoms") else [g]) if not q.is_empty))
        rep[ch] = dict(before=cnt(shape), after=cnt(er), ok=cnt(shape) == cnt(er))
    return all(r["ok"] for r in rep.values()), rep
lab = {}
for (s, i), lf in leaves.items():
    text = B.lab_leaf(B.DEPTHS[i])
    polys = [np.asarray(p, float) for p in lf.slice(0.3).to_polygons()]
    dep = nesting_depths(polys)
    ok, rep = erosion_ok(text)
    lab[f"leaf_{s}{i+1}"] = dict(text=text, pocket_loops=dep.count(1), islands_inside_pockets=dep.count(2),
                                 counters_expected=sum(COUNTERS.get(ch, 0) for ch in text), stroke_ge_0p8=ok)
# bar: count islands per label region
polys = [np.asarray(p, float) for p in bar.slice(0.3).to_polygons()]
dep = nesting_depths(polys)
lab["bar"] = dict(texts=[B.lab_bar(B.CLEAR["A"])] * 2 + [B.lab_bar(B.CLEAR["B"])] * 2,
                  islands_inside_pockets=dep.count(2), counters_expected=2 * sum(COUNTERS.get(ch, 0) for ch in B.lab_bar(B.CLEAR["A"]) + B.lab_bar(B.CLEAR["B"])),
                  stroke_ge_0p8=erosion_ok("0.20")[0] and erosion_ok(f"{B.CLEAR['B']:.2f}")[0],
                  erosion_detail_B=erosion_ok(f"{B.CLEAR['B']:.2f}")[1])
for k, v in lab.items():
    print("label", k, v)
res["labels"] = lab
res["label_fit"] = info["labels"]
pl = B.plate(bar, leaves)
bb = pl.bounding_box()
res["plate"] = dict(bodies=len(pl.decompose()), size_mm=[round(bb[3] - bb[0], 2), round(bb[4] - bb[1], 2), round(bb[5] - bb[2], 2)])
json.dump(res, open(os.path.join(HERE, "verify.json"), "w"), indent=2, default=str)
print("plate", res["plate"], "done", round(time.time() - t0))
