"""Locate Orca's Bridge / Overhang wall extrusions in model coordinates."""
import re, sys, json, numpy as np
sys.path.insert(0, '.')
import build_pin as B
def parse(fn):
    z = 0; x = y = 0; typ = None; out = []
    for ln in open(fn):
        if ln.startswith(';Z:'): z = float(ln[3:])
        elif ln.startswith('; Z_HEIGHT:'): z = float(ln.split(':')[1])
        elif ln.startswith(';TYPE:') or ln.startswith('; FEATURE:'): typ = ln.split(':', 1)[1].strip()
        elif ln.startswith('G1') or ln.startswith('G0'):
            d = dict(re.findall(r'([XYE])([-\d.]+)', ln))
            nx = float(d.get('X', x)); ny = float(d.get('Y', y))
            if 'E' in d and float(d['E']) > 0 and ln.startswith('G1'):
                out.append((typ, z, x, y, nx, ny))
            x, y = nx, ny
    return out
def where(xm, ym):
    """describe a model point"""
    s = 'A' if ym > 0 else 'B'
    c = B.CLEAR[s]; ay = abs(ym)
    for i in range(B.N):
        a, b = B.leaf_x(i)
        if a - c - 1 <= xm <= b + c + 1:
            if ay > B.YA + B.R + c: zone = 'leaf paddle'
            elif ay > B.YA - B.R - c - 0.5: zone = 'knuckle zone'
            else: zone = 'bar centre'
            return f"{s}{i+1} {zone}"
    return f"{s} bar knuckle/plate" if ay < B.YA + B.R + 0.5 else f"{s} ?"
TYPES = ("Bridge", "Overhang wall")
if __name__ == "__main__":
    if "--internal" in sys.argv: TYPES = ("Internal Bridge",); sys.argv.remove("--internal")
    res = {}
    for name, fn, off in (("P1P", sys.argv[1] if len(sys.argv) > 1 else "slice/out_p1p/plate_1.gcode", None),
                          ("U1", sys.argv[2] if len(sys.argv) > 2 else "slice/out_u1/plate_1.gcode", None)):
        S = parse(fn)
        arr = np.array([(z, x0, y0, x1, y1) for t, z, x0, y0, x1, y1 in S])
        mid = arr[(arr[:, 0] > 1.0) & (arr[:, 0] < 4.8)]
        gx = (mid[:, [1, 3]].min() + mid[:, [1, 3]].max()) / 2; gy = (mid[:, [2, 4]].min() + mid[:, [2, 4]].max()) / 2
        summary = {}
        for t, z, x0, y0, x1, y1 in S:
            if t not in TYPES:
                continue
            xm = (x0 + x1) / 2 - gx; ym = (y0 + y1) / 2 - gy
            L = np.hypot(x1 - x0, y1 - y0)
            k = (t, where(xm, ym), round(z, 2))
            summary.setdefault(k, [0, 0.0, []])
            summary[k][0] += 1; summary[k][1] += L
            summary[k][2].append((round(xm, 2), round(ym, 2)))
        res[name] = summary
        print("==", name, "offset", round(gx, 2), round(gy, 2))
        agg = {}
        for (t, w, z), (n, L, pts) in sorted(summary.items(), key=lambda kv: (kv[0][0], kv[0][1], kv[0][2])):
            agg.setdefault((t, w), []).append((z, n, round(L, 1)))
        for (t, w), lst in agg.items():
            zs = [x[0] for x in lst]
            print(f"{t:14s} {w:22s} layers z={min(zs)}..{max(zs)} ({len(lst)}) segs={sum(x[1] for x in lst)} len={sum(x[2] for x in lst):.1f}mm")
        # sample points for a few
        for (t, w, z), (n, L, pts) in list(summary.items())[:0]:
            pass
