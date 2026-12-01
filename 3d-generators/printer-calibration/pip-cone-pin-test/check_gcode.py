"""Check the sliced G-code never extrudes across a hinge gap (would fuse parts)."""
import re, sys, json, numpy as np
sys.path.insert(0, '.')
import build_pin as B
def parse(fn):
    z = 0; x = y = 0; e_abs = None; segs = []
    rel = True
    for ln in open(fn):
        if ln.startswith('M82'): rel = False
        if ln.startswith('M83'): rel = True
        if ln.startswith(';Z:'): z = float(ln[3:])
        if ln.startswith('; Z_HEIGHT:'): z = float(ln.split(':')[1])
        if ln.startswith('G1') or ln.startswith('G0') or ln.startswith('G2') or ln.startswith('G3'):
            d = dict(re.findall(r'([XYZE])([-\d.]+)', ln))
            nx = float(d.get('X', x)); ny = float(d.get('Y', y))
            if 'Z' in d and not ln.startswith(';'): pass
            ext = False
            if 'E' in d:
                ev = float(d['E'])
                ext = ev > 0 if rel else (e_abs is not None and ev > e_abs)
                if not rel: e_abs = ev
            if ext and ln.startswith('G1'):
                segs.append((round(z, 2), x, y, nx, ny))
            x, y = nx, ny
    return np.array(segs)
out = {}
for name, fn in (("P1P", "slice/out_p1p/plate_1.gcode"), ("U1", "slice/out_u1/plate_1.gcode")):
    S = parse(fn)
    # offset: gcode bbox of extrusions vs model bbox
    bar, leaves, _ = B.build(with_labels=False)
    pl = B.plate(bar, leaves); bb = pl.bounding_box()
    mid = S[(S[:, 0] > 1.0) & (S[:, 0] < 4.8)]
    gx = (mid[:, [1, 3]].min() + mid[:, [1, 3]].max()) / 2; gy = (mid[:, [2, 4]].min() + mid[:, [2, 4]].max()) / 2
    b2 = pl.slice(3.0).bounds()
    mx = (b2[0] + b2[2]) / 2; my = (b2[1] + b2[3]) / 2
    print(name, 'gcode mid-bbox', mid[:, [1, 3]].min(), mid[:, [1, 3]].max(), mid[:, [2, 4]].min(), mid[:, [2, 4]].max(), 'model', b2)
    ox, oy = gx - mx, gy - my
    X0 = S[:, 1] - ox; Y0 = S[:, 2] - oy; X1 = S[:, 3] - ox; Y1 = S[:, 4] - oy; Z = S[:, 0]
    bad = 0; checked = 0; worst = []
    for s, sign in (("A", 1), ("B", -1)):
        c = B.CLEAR[s]
        for i in range(B.N):
            a, b = B.leaf_x(i)
            for lo, hi in ((a - c, a), (b, b + c)):
                xm = (lo + hi) / 2
                # segments crossing the gap mid-plane inside the barrel zone
                cross = ((X0 - xm) * (X1 - xm) < 0)
                t = np.where(cross, (xm - X0) / np.where(X1 - X0 == 0, 1, X1 - X0), 0)
                yc = Y0 + t * (Y1 - Y0)
                rr = np.hypot(yc - sign * B.YA, Z - 0.1 - B.R)  # layer mid-height vs axis
                zone = cross & (np.abs(yc - sign * B.YA) < B.R + c) & (Z > 0.0) & (rr > B.RB + 0.05)  # r < RB is the pin itself
                checked += 1
                n = int(zone.sum()); bad += n
                if n: worst.append((s, i + 1, round(xm, 2), n, sorted(set(Z[zone].tolist()))[:6]))
    rad_bad = 0; rad_checked = 0
    for s, sign in (("A", 1), ("B", -1)):
        c = B.CLEAR[s]
        mids = [B.leaf_x(i) for i in range(B.N)]
        for yplane, want_middle in ((B.YA + B.R + c / 2, False), (B.YA - B.R - c / 2, True)):
            yp = sign * yplane
            cross = ((Y0 - yp) * (Y1 - yp) < 0)
            t = np.where(cross, (yp - Y0) / np.where(Y1 - Y0 == 0, 1, Y1 - Y0), 0)
            xc = X0 + t * (X1 - X0)
            inmid = np.zeros(len(xc), bool)
            for a, b in mids:
                inmid |= (xc > a - c) & (xc < b + c)
            sel = cross & (inmid if want_middle else ~inmid) & (xc > B.X_MIN + 1) & (xc < B.X_MAX - 1)
            sel &= (Z > 2.0)   # where the barrel is within c of the edge (near the axis height)
            rad_checked += 1; rad_bad += int(sel.sum())
    print(name, "radial plane crossings", rad_bad)
    # radial gaps: segments crossing the cylinder of radius R + c/2 around the axis where bar meets leaf? (cone/socket)
    out[name] = dict(offset=(round(ox, 2), round(oy, 2)), layers=len(set(Z.tolist())), gap_planes_checked=checked,
                     extrusions_crossing_knuckle_gaps=bad, extrusions_crossing_barrel_edge_gaps=rad_bad, detail=worst[:10])
    print(name, out[name])
json.dump(out, open("gcode_check.json", "w"), indent=2)
