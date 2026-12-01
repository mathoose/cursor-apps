import json, sys
exec(open('gap_survival_v41.py').read().split("bar, leaves, _ = B.build()")[0])
import build_v41 as V
out = {}
for name, fn, (gx, gy) in (("P1P", "slice/out_p1p/plate_1.gcode", (128, 126)), ("U1", "slice/out_u1/plate_1.gcode", (135, 135))):
    S = parse(fn); res = {}
    for z, w, t, pts in S:
        if t not in ("Bridge", "Overhang wall", "Support", "Support interface"): continue
        x = sum(p[0] for p in pts) / len(pts) - gx; y = sum(p[1] for p in pts) / len(pts) - gy
        side = "A" if y > 0 else "B"; ay = abs(y)
        hi = None
        for i in range(4):
            a, b = V.leaf_x(i)
            if a - 4.5 < x < b + 4.5: hi = V.lab_leaf(i); R = V.RK(i)
        if hi is None: reg = "bar end"
        elif ay > V.YA + R + 0.3: reg = f"leaf {side}{hi} paddle (label pocket)"
        elif ay < V.YA - R - 0.3: reg = "bar strip (label pocket)"
        else: reg = f"hinge {side}{hi}"
        r = res.setdefault(t, {}).setdefault(reg, {"lines": 0, "z": [99, 0]})
        r["lines"] += 1; r["z"] = [min(r["z"][0], z), max(r["z"][1], z)]
    out[name] = res
json.dump(out, open("feature_locations.json", "w"), indent=1)
for p in out:
    for t in out[p]:
        print(p, t, {k: (v["lines"], v["z"]) for k, v in sorted(out[p][t].items())})
