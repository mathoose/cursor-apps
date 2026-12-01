#!/usr/bin/env python3
"""Geometry checks for the screw fit test. Writes verify.json."""
import json, math, os, sys, time
import numpy as np
from manifold3d import Manifold, CrossSection, FillRule, OpType
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_screw as S

res = {}
t0 = time.time()
lids = {L: S.make_lid(L, with_label=False)[0] for L in S.LID_SHARES}
tops = {T: S.make_top(T, with_label=False)[0] for T in S.TOP_SHARES}


def section(m, theta_deg):
    """(r,z) polygons of m on the half-plane at azimuth theta."""
    mm = m.rotate((0, 0, -theta_deg)).rotate((90, 0, 0))  # y -> z
    cs = mm.slice(0.0)
    out = []
    for p in cs.to_polygons():
        p = np.asarray(p, float)
        # after rotate 90 about X: new y = -old z ... check sign below
        out.append(np.column_stack((p[:, 0], -p[:, 1])))
    return out


def seg_dist(pts, polys):
    """min distance from each point to any edge of polys."""
    A = np.vstack([p for p in polys])
    B_ = np.vstack([np.roll(p, -1, axis=0) for p in polys])
    best = np.full(len(pts), np.inf)
    for i in range(0, len(A), 4000):
        a = A[i:i+4000][None]; b = B_[i:i+4000][None]
        ab = b - a
        ap = pts[:, None, :] - a
        t = np.clip((ap * ab).sum(-1) / np.maximum((ab * ab).sum(-1), 1e-12), 0, 1)
        d = np.linalg.norm(ap - t[..., None] * ab, axis=-1).min(1)
        best = np.minimum(best, d)
    return best


def densify(polys, step=0.01):
    out = []
    for p in polys:
        q = np.roll(p, -1, axis=0)
        for a, b in zip(p, q):
            n = max(1, int(np.linalg.norm(b - a) / step))
            t = np.linspace(0, 1, n, endpoint=False)[:, None]
            out.append(a + t * (b - a))
    return np.vstack(out)


z_lo, z_hi = S.Z_LOW + 2.5, min(S.Z_TOP, S.Z_LID_HI) - 2.5   # full-profile zone (no chamfers)
meas = {}
for L in S.LID_SHARES:
    for T in S.TOP_SHARES:
        lid, top = lids[L], tops[T]
        rec = {"total_design": round(L + T, 3)}
        # 1) no overlap seated, and along the screw path (unscrewing CCW + lift)
        path = []
        for phi in (0, 5, 45, 90, 137, 180, 270, 360, 450, 540, 630, 720, 810, 900):
            lift = S.PITCH * phi / 360.0
            lm = lid.rotate((0, 0, phi)).translate((0, 0, lift))
            v = (lm ^ top).volume()
            path.append((phi, round(lift, 3), round(v, 4)))
        rec["screw_path_overlap_mm3"] = path
        rec["max_overlap_mm3"] = max(p[2] for p in path)
        # 2) measured gaps on 6 axial sections
        gaps, crest_gap, root_gap, eng = [], [], [], []
        for th in (0, 37, 90, 155, 222, 300):
            ms = section(top, th)
            fs = section(lid, th)
            ms = [p for p in ms if p[:, 0].mean() > 0]
            fs = [p for p in fs if p[:, 0].mean() > 0]
            mp = densify(ms)
            sel = (mp[:, 1] > z_lo) & (mp[:, 1] < z_hi) & (mp[:, 0] > S.R_MIN - 0.6)
            mp = mp[sel]
            d = seg_dist(mp, fs)
            gaps.append(float(d.min()))
            # crest: male points near its max radius; root: near min radius
            rmax = mp[:, 0].max(); rmin = mp[:, 0].min()
            crest = mp[mp[:, 0] > rmax - 0.005]
            root = mp[mp[:, 0] < rmin + 0.005]
            fp = densify(fs)
            fsel = (fp[:, 1] > z_lo) & (fp[:, 1] < z_hi) & (fp[:, 0] < S.R_MAJ + 1.0)
            fp = fp[fsel]
            crest_gap.append(float(fp[:, 0].max() - rmax))     # female root - male crest
            root_gap.append(float(fp[:, 0].min() - rmin))      # female crest - male root
            eng.append(float(rmax - fp[:, 0].min()))           # radial engagement
            # flank: points away from crest/root flats
            fl = mp[(mp[:, 0] < rmax - 0.2) & (mp[:, 0] > rmin + 0.2)]
            rec.setdefault("flank_gap_min", []).append(float(seg_dist(fl, fs).min()))
        rec["min_gap_any_face"] = round(min(gaps), 4)
        rec["crest_radial_gap"] = [round(x, 4) for x in crest_gap]
        rec["root_radial_gap"] = [round(x, 4) for x in root_gap]
        rec["flank_gap_min"] = [round(x, 4) for x in rec["flank_gap_min"]]
        rec["radial_engagement"] = [round(x, 4) for x in eng]
        meas[f"L{L:.2f}+T{T:.2f}"] = rec
        print(f"L{L:.2f}+T{T:.2f}", rec["max_overlap_mm3"], rec["min_gap_any_face"],
              min(crest_gap), min(root_gap), min(rec["flank_gap_min"]), min(eng), f"{time.time()-t0:.0f}s")
res["pairs"] = meas

# 3) controls: interference must appear when the gap is negative
ctrl = {}
lid = lids[0.10]
for T in (-0.10, -0.20, -0.30):
    top = S.make_top(T, with_label=False)[0]
    v = (lid ^ top).volume()
    ctrl[f"L0.10+T{T:+.2f} (total {0.10+T:+.2f})"] = round(v, 3)
    print("control", T, v)
res["controls_overlap_mm3"] = ctrl

# 4) overhangs in print orientation: EVERY face off the bed, label pockets included
def overhangs(m, name):
    tm = S.to_tm(m)
    n = tm.face_normals; a = tm.area_faces
    zc = tm.triangles_center[:, 2]
    down = n[:, 2] < -1e-9
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))  # 0 = vertical wall, 90 = ceiling
    off_bed = tm.vertices[tm.faces][:, :, 2].max(1) > 1e-6   # any face not lying in the bed plane
    sel = down & off_bed
    r = np.hypot(tm.triangles_center[:, 0], tm.triangles_center[:, 1])
    out = {}
    out["max_deg_all_faces"] = round(float(ang[sel].max()), 3)
    real = sel & (a >= 1e-4)
    out["max_deg_faces_ge_1e-4_mm2"] = round(float(ang[real].max()), 3)
    over = sel & (ang > 75.0)
    out["faces_over_75"] = int(over.sum())
    out["area_over_75_mm2"] = float(a[over].sum())
    out["largest_single_face_over_75_mm2"] = float(a[over].max()) if over.any() else 0.0
    lab = sel & (zc < 2.0)
    out["label_pocket_ceiling_max_deg"] = round(float(ang[lab & (a >= 1e-4) & (ang > 5)].max()), 3) if (lab & (ang > 5)).any() else None
    for lim in (45.5, 60.5):
        out[f"area_over_{lim}"] = round(float(a[sel & (ang > lim)].sum()), 3)
    s3 = sel & (ang > 60.5) & (a >= 1e-4)
    if s3.any():
        idx = np.argsort(-a[s3])[:6]
        out["steepest_real_faces(deg,area,z,r)"] = [(round(float(ang[s3][i]), 2), round(float(a[s3][i]), 4), round(float(zc[s3][i]), 2), round(float(r[s3][i]), 2)) for i in idx]
    band = (r > S.R_MIN - 0.4) & (r < S.R_MAJ + 0.4) & sel & (ang > 5)
    if band.any():
        w = a[band]
        out["thread_band_down_faces_deg"] = dict(
            area_weighted_mean=round(float((ang[band] * w).sum() / w.sum()), 2),
            p99=round(float(np.percentile(ang[band], 99)), 2), max=round(float(ang[band].max()), 2))
    return out

ov = {}
for L in S.LID_SHARES:
    ov[f"lid_L{L:.2f}"] = overhangs(S.lid_print(S.make_lid(L)[0]), "lid")
for T in S.TOP_SHARES:
    ov[f"top_T{T:.2f}"] = overhangs(S.top_print(S.make_top(T)[0]), "top")
res["overhangs_print_frame"] = ov
print(json.dumps(ov, indent=1))
json.dump(res, open(os.path.join(HERE, "verify.json"), "w"), indent=2)
print("done", time.time() - t0)

# 5) labels: counters on the printed mesh, stroke width, in-face margin
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import unary_union

COUNTERS = {"0": 1, "4": 1, "6": 1, "8": 2, "9": 1}


def nesting_counts(polys):
    P = [Polygon(p) for p in polys]
    depth = []
    for i, pi in enumerate(P):
        rp = pi.representative_point()
        d = sum(1 for j, pj in enumerate(P) if j != i and pj.area > pi.area and pj.contains(rp))
        depth.append(d)
    return depth


def stroke_min(text, cap=S.TEXT_CAP):
    polys = S.label_polys(text, cap)
    # group into glyph shapes with holes (even-odd)
    geoms = [Polygon(p) for p in polys]
    shape = None
    for g in geoms:
        shape = g if shape is None else shape.symmetric_difference(g)
    shape = shape.buffer(0)
    mins = []
    parts = list(shape.geoms) if hasattr(shape, "geoms") else [shape]
    for part in parts:
        rings = [part.exterior] + list(part.interiors)
        best = 9.0
        for ring in rings:
            c = np.asarray(ring.coords)
            for a, b in zip(c[:-1], c[1:]):
                L = np.linalg.norm(b - a)
                if L < 1e-4:
                    continue
                m = (a + b) / 2
                t = (b - a) / L
                nrm = np.array([-t[1], t[0]])
                # pick the normal that points into the material
                if not part.contains(Point(m + nrm * 0.02)):
                    nrm = -nrm
                    if not part.contains(Point(m + nrm * 0.02)):
                        continue
                ray = LineString([m + nrm * 1e-4, m + nrm * 6.0])
                inter = ray.intersection(part.boundary)
                pts = [inter] if inter.geom_type == "Point" else list(getattr(inter, "geoms", []))
                ds = [np.linalg.norm(np.array(p.coords[0]) - m) for p in pts if p.geom_type == "Point"]
                ds = [d for d in ds if d > 1e-3]
                if ds:
                    best = min(best, min(ds))
        mins.append(best)
    return min(mins), mins


lab = {}
for L in S.LID_SHARES:
    m, inf = S.make_lid(L)
    pm = S.lid_print(m)
    text = S.lab_lid(L)
    cs = pm.slice(0.3)
    polys = [np.asarray(p, float) for p in cs.to_polygons()]
    dep = nesting_counts(polys)
    lab[f"lid_L{L:.2f}"] = dict(text=text, counters_found=dep.count(2),
                                counters_expected=sum(COUNTERS.get(ch, 0) for ch in text),
                                label_r=(round(inf["label"]["r_min"], 2), round(inf["label"]["r_max"], 2)),
                                face_r=inf["label"]["face"])
for T in S.TOP_SHARES:
    m, inf = S.make_top(T)
    pm = S.top_print(m)
    text = S.lab_top(T)
    cs = pm.slice(0.3)
    polys = [np.asarray(p, float) for p in cs.to_polygons()]
    dep = nesting_counts(polys)
    lab[f"top_T{T:.2f}"] = dict(text=text, counters_found=dep.count(2),
                                counters_expected=sum(COUNTERS.get(ch, 0) for ch in text),
                                label_r=(round(inf["label"]["r_min"], 2), round(inf["label"]["r_max"], 2)),
                                face_r=inf["label"]["face"])
def erosion_ok(text, half=0.40, cap=S.TEXT_CAP):
    """Every glyph survives an inward offset of `half` (stroke >= 2*half)
    as the same number of pieces and holes: no stroke thinner than 0.8 mm."""
    rep = {}
    for ch in text:
        if ch == " ":
            continue
        polys = S.label_polys(ch, cap)
        shape = None
        for p in polys:
            g = Polygon(p); shape = g if shape is None else shape.symmetric_difference(g)
        shape = shape.buffer(0)
        er = shape.buffer(-half, join_style=1)
        def cnt(g):
            parts = list(g.geoms) if hasattr(g, "geoms") else ([g] if not g.is_empty else [])
            return len(parts), sum(len(q.interiors) for q in parts)
        rep[ch] = dict(before=cnt(shape), after=cnt(er), ok=cnt(shape) == cnt(er))
    return all(r["ok"] for r in rep.values()), rep

for k, v in lab.items():
    ok, rep = erosion_ok(v["text"])
    v["stroke_ge_0p8_all_glyphs"] = ok
    v["erosion_detail"] = rep
    sm, per = stroke_min(v["text"].replace("2", "").replace("5", ""))  # rays: L T 0 1 . ; erosion covers 2 and 5
    v["stroke_min_mm_straight_glyphs"] = round(sm, 3)
    print(k, {kk: vv for kk, vv in v.items() if kk != "erosion_detail"})
res["labels"] = lab

# 6) plate: separate bodies and spacing
pl, placed = S.plate({**{f"lid_L{L:.2f}": S.make_lid(L)[0] for L in S.LID_SHARES},
                      **{f"top_T{T:.2f}": S.make_top(T)[0] for T in S.TOP_SHARES}})
bodies = pl.decompose()
gaps = []
for i in range(len(placed)):
    for j in range(i + 1, len(placed)):
        gaps.append(placed[i].min_gap(placed[j], 20.0))
res["plate"] = dict(bodies=len(bodies), min_body_gap_mm=round(min(gaps), 3))
print("plate", res["plate"])
json.dump(res, open(os.path.join(HERE, "verify.json"), "w"), indent=2, default=str)
