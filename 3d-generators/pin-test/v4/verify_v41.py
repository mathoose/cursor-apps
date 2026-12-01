import os
import json, math, os, sys, time
import numpy as np, trimesh
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "printer-calibration", "pip-cone-pin-test")))
import build_v41 as V
import layer_check as LC
t0 = time.time()
bar, leaves, info = V.build()
res = {"hinges": {}, "faces": {}, "layers": {}}
SG = {"A": 1, "B": -1}
for (s, i), lf in leaves.items():
    ya = SG[s] * V.YA; R = V.RK(i)
    rec = dict(side=s, angle=V.ALPHA[i])
    rec["overlap_mm3"] = round((bar ^ lf).volume(), 6)
    rec["min_gap"] = round(bar.min_gap(lf, 2.0), 4)
    play = {}
    for name, d in (("lift", (0, 0, 1)), ("drop", (0, 0, -1)), ("pull", (0, SG[s], 0)), ("slide+X", (1, 0, 0)), ("slide-X", (-1, 0, 0))):
        lo, hi = 0.0, 3.0
        for _ in range(20):
            mid = (lo + hi) / 2
            if (bar ^ lf.translate(tuple(mid * np.array(d)))).volume() > 1e-6: hi = mid
            else: lo = mid
        play[name] = round(hi, 3)
    rec["free_play_mm"] = play
    sw = []
    for deg in (0, 30, 60, 90, 120, 150):
        lr = lf.translate((0, -ya, -R)).rotate((SG[s] * deg, 0, 0)).translate((0, ya, R))
        sw.append((deg, round((bar ^ lr).volume(), 4), round(bar.min_gap(lr, 1.0), 3)))
    rec["swing"] = sw
    res["hinges"][f"{s}{V.lab_leaf(i)}"] = rec
    print(s, i, rec["overlap_mm3"], rec["min_gap"], play, sw, flush=True)

def face_stats(m):
    mm = m.to_mesh()
    tm = trimesh.Trimesh(np.array(mm.vert_properties)[:, :3], np.array(mm.tri_verts), process=False)
    n = tm.face_normals; a = tm.area_faces; c = tm.triangles_center
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], -1, 1)))
    m_ = (n[:, 2] < -1e-9) & (c[:, 2] > 1e-4); real = m_ & (a > 1e-4)
    top = np.argsort(-(ang * real))[:1]
    return dict(max_real=round(float(ang[real].max()), 2), sliver_area_over75=float(a[m_ & (ang > 75.05)].sum()),
                real_area_over75=float(a[real & (ang > 75.05)].sum()),
                steep_z=[round(float(c[real & (ang >= ang[real].max() - 0.6), 2].min()), 2), round(float(c[real & (ang >= ang[real].max() - 0.6), 2].max()), 2)])
res["faces"]["bar"] = face_stats(bar)
for (s, i), lf in leaves.items(): res["faces"][f"leaf_{s}{V.lab_leaf(i)}"] = face_stats(lf)
zs = [0.1] + [0.2 * k + 0.1 for k in range(1, 40)]
res["layers"]["bar"] = LC.check(bar, "bar", zs)
for (s, i), lf in leaves.items(): res["layers"][f"leaf_{s}{V.lab_leaf(i)}"] = LC.check(lf, "", zs)
for k in res["faces"]: print(k, res["faces"][k], {kk: vv for kk, vv in res["layers"][k].items() if kk in ("over75_area", "max_reach", "max_reach_deg")})
json.dump(res, open("verify.json", "w"), indent=1, default=str)
print(f"done {time.time()-t0:.0f}s")
