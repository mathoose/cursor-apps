import os
import json, math, os, sys, time
import numpy as np, trimesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "printer-calibration", "pip-cone-pin-test")))
import build_v4 as V
import layer_check as LC
from manifold3d import Manifold
t0 = time.time()
bar, leaves, info = V.build()
res = {"hinges": {}, "faces": {}}

def about_axis(m, deg):
    return m.translate((0, -V.YA, -V.R)).rotate((deg, 0, 0)).translate((0, V.YA, V.R))

for i, lf in leaves.items():
    rec = dict(angle=V.ALPHA[i])
    rec["overlap_mm3"] = round((bar ^ lf).volume(), 6)
    rec["min_gap"] = round(bar.min_gap(lf, 2.0), 4)
    play = {}
    for name, d in (("lift", (0, 0, 1)), ("drop", (0, 0, -1)), ("pull", (0, 1, 0)), ("slide+X", (1, 0, 0)), ("slide-X", (-1, 0, 0))):
        lo, hi = 0.0, 3.0
        for _ in range(20):
            mid = (lo + hi) / 2
            if (bar ^ lf.translate(tuple(mid * np.array(d)))).volume() > 1e-6: hi = mid
            else: lo = mid
        play[name] = round(hi, 3)
    rec["free_play_mm"] = play
    sw = []
    for deg in (0, 30, 60, 90, 120, 150):
        lr = about_axis(lf, deg)
        sw.append((deg, round((bar ^ lr).volume(), 4), round(bar.min_gap(lr, 1.0), 3)))
    rec["swing"] = sw
    res["hinges"][V.lab_leaf(i)] = rec
    print(i, rec, f"{time.time()-t0:.0f}s", flush=True)

def face_stats(m, name):
    mm = m.to_mesh()
    tm = trimesh.Trimesh(np.array(mm.vert_properties)[:, :3], np.array(mm.tri_verts), process=False)
    n = tm.face_normals; a = tm.area_faces
    c = tm.triangles_center
    down = n[:, 2] < -1e-9
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], -1, 1)))   # overhang from vertical
    bed = c[:, 2] < 1e-4                                      # bed faces
    m_ = down & ~bed
    out = dict(max_deg=round(float(ang[m_].max()), 4),
               area_over_75_00=round(float(a[m_ & (ang > 75.0 + 1e-3)].sum()), 8),
               area_over_80=round(float(a[m_ & (ang > 80)].sum()), 8),
               area_ge_74_9=round(float(a[m_ & (ang >= 74.9)].sum()), 3))
    # top steepest distinct face groups
    idx = np.argsort(-ang * m_)[:4000]
    groups = {}
    for j in idx:
        if not m_[j]: continue
        key = round(float(ang[j]), 1)
        g = groups.setdefault(key, dict(deg=key, area=0.0, n=0, z=[1e9, -1e9]))
        g["area"] += float(a[j]); g["n"] += 1
        g["z"] = [min(g["z"][0], float(c[j, 2])), max(g["z"][1], float(c[j, 2]))]
    top = sorted(groups.values(), key=lambda g: -g["deg"])[:6]
    for g in top: g["area"] = round(g["area"], 4); g["z"] = [round(v, 2) for v in g["z"]]
    out["steepest_groups"] = top
    return out, tm, ang

res["faces"]["bar"] = face_stats(bar, "bar")[0]
for i, lf in leaves.items():
    res["faces"][f"leaf_{V.lab_leaf(i)}"] = face_stats(lf, "")[0]
print(json.dumps(res["faces"], indent=1))
zs = [0.1] + [0.2 * k + 0.1 for k in range(1, 50)]
res["layers"] = {"bar": LC.check(bar, "bar", zs)}
for i, lf in leaves.items():
    res["layers"][f"leaf_{V.lab_leaf(i)}"] = LC.check(lf, "", zs)
for k, v in res["layers"].items():
    print(k, {kk: vv for kk, vv in v.items() if kk not in ("regions75", "layers45")})
json.dump(res, open("verify.json", "w"), indent=1, default=str)
print(f"done {time.time()-t0:.0f}s")
