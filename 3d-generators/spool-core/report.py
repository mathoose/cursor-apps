import json, numpy as np
from overhang import analyze
AMIN = 1e-3
def region(name, r, z):
    if z < 1.75 and r < 39.0 and name != "lid": return "bed-face label pocket roof (sloped)"
    if name == "lid":
        if z < 1.75 and r < 42: return "bed-face label pocket roof (sloped)"
        if r <= 42.55: return "female thread (groove flank / mouth lead-in)"
        if z < 1.6: return "50° bed chamfer"
        return "teardrop grip divot"
    if name == "bottom":
        if r > 41.0 and z > 2.0: return "crush ridges (root / lead-in)"
        if z <= 2.5 and r > 40.0: return "floor rim chamfer"
        return "plug mouth lip"
    # connector / top
    if 11.9 <= z <= 13.4 and r > 40.7: return "stop ring underside (70° cone)"
    if 13.0 <= z <= 14.1 and r > 43.5: return "stop ring top break"
    if name == "top_screw" and z > 14.0: return "male thread flanks / fade-in"
    if r > 40.7: return "crush ridges (root / lead-in)"
    return "plug mouth lip / bore"
out = {}
for name in ["bottom", "connector", "top_screw", "lid"]:
    t, ang, down, r, c, a = analyze(f"STL/spoolcore_v3.6_{name}.stl")
    m = down & (a > AMIN)
    regs = {}
    for i in np.where(m)[0]:
        k = region(name, r[i], c[i, 2])
        if k not in regs or ang[i] > regs[k][0]:
            regs[k] = (round(float(ang[i]), 1), round(float(r[i]), 2), round(float(c[i, 2]), 2))
    sl = down & (a <= AMIN)
    worst = max(v[0] for v in regs.values())
    out[name] = dict(max_deg=worst, over_75=int((m & (ang > 75)).sum()),
                     over_75_area=float(a[m & (ang > 75)].sum()),
                     slivers=int(sl.sum()), sliver_area=float(a[sl].sum()), regions=regs,
                     watertight=bool(t.is_watertight), winding=bool(t.is_winding_consistent),
                     volume=round(float(t.volume), 1), bodies=int(t.body_count),
                     extent=[round(float(v), 2) for v in t.extents])
    print(name, json.dumps(out[name], indent=1))
json.dump(out, open("overhang_report.json", "w"), indent=1)
