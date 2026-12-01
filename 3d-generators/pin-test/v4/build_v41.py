#!/usr/bin/env python3
"""Print-in-Place Pin Test v4.1: 4 angles x 2 clearances, 1.5 mm deep pins, ~Ø1.0 tips.

Mattheus 2026-11-30 (after v3.2 worked, 0.15 not loose): "having the top be only
1mm like the 3mm deep hole has only a 1mm tall pin ... keep the top and bottom
1.5mm starts before the overhang ... with 0.15 and 0.2mm clearances have 45, 55,
65 and 75 degree overhangs so then the 75 degree will be the thinnest".

Mapping onto v3.2 geometry (Ø10 knuckle, Ø7 pin base, axis at z = 5):
  * "1.5 mm before the overhang" = the straight knuckle wall above and below the
    pin base (v3.2: 5.0 - 3.5 = 1.5 mm, z 0-1.5 and 8.5-10). Kept at 1.5 mm on
    every hinge: knuckle radius R = pin base radius + 1.5, so every pin's
    underside starts at z = 1.5.
  * "top only 1 mm like the 3 mm deep pin" = v3.2's 3.0 mm pin tip (Ø1.0, 1 mm
    tall). Every pin reaches 1.5 mm in and ends in a Ø1.0 tip, so the base is
    Ø(1.0 + 2 x 1.5 x cot a): 4.00 / 3.10 / 2.40 / 1.80 mm.
  * clearance: built the way v3.2 was. Side A 0.20, side B 0.15 are the v3.2 values
    square to a 45° cone; every cone keeps that side's v3.2 vertical (radial)
    layer gap c*sqrt2 (0.283 / 0.212), so 45° hinges = v3.2 exactly.
    0.15/0.20 on knuckle ends, cone tip and barrel edge.
  * bar plate thickness = R of the hinge next to it (v3.2 rule: plate top at the
    axis so leaves swing past 150°), plus a 6 mm wide central spine 5 mm tall.
"""
import json, math, os, sys
import numpy as np
from manifold3d import Manifold, CrossSection, OpType
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "printer-calibration", "pip-cone-pin-test")))
import build_pin as B

HERE = os.path.dirname(os.path.abspath(__file__))
STL = os.path.join(HERE, "STL"); os.makedirs(STL, exist_ok=True)
VER = "v4.1"
CLEAR = {"A": 0.20, "B": 0.15}
ALPHA = (45.0, 55.0, 65.0, 75.0)
D = 1.5            # depth into the leaf knuckle
TIP_R = 0.5        # Ø1.0 tip
WALL = 1.5         # straight knuckle wall above/below the pin base
LM, PITCH, LEAF_EXT, LEAF_LEN, YA, BAR_END, BED_CH = 9.0, 18.0, 3.5, 20.0, 13.5, 4.0, 0.4
SPINE_W, SPINE_H = 6.0, 5.0
NC = 128
N = 4
def slope(i): return 1.0 / math.tan(math.radians(ALPHA[i]))
def RB(i): return TIP_R + D * slope(i)
def RK(i): return RB(i) + WALL
def leaf_x(i):
    xc = (i - (N - 1) / 2.0) * PITCH; return xc - LM / 2.0, xc + LM / 2.0
X_MIN = leaf_x(0)[0] - 0.30 - BAR_END - 3.0
X_MAX = leaf_x(N - 1)[1] + 0.30 + BAR_END + 3.0
def zone(i):
    lo = X_MIN if i == 0 else (leaf_x(i - 1)[1] + leaf_x(i)[0]) / 2
    hi = X_MAX if i == N - 1 else (leaf_x(i)[1] + leaf_x(i + 1)[0]) / 2
    return lo, hi
M_X = np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]], float)
def barrel(x0, x1, ya, R):
    circ = [(R * math.cos(t), R + R * math.sin(t)) for t in np.linspace(0, 2 * math.pi, NC, endpoint=False)]
    cs = CrossSection([circ + [(-0.5 * R, 0.0), (0.5 * R, 0.0)]]).hull()
    return cs.extrude(x1 - x0).transform(M_X).translate((x0, ya, 0.0))
def xcone(x0, x1, r0, r1, ya, zc):
    return Manifold.cylinder(x1 - x0, r0, r1, NC).transform(M_X).translate((x0, ya, zc))
box = B.box

def side(c):
    """bar part and leaves at +Y for clearance c."""
    k = B.facet_k(NC); dr = c * math.sqrt(2.0)
    parts, leaves = [], []
    for i in range(N):
        R = RK(i); s = slope(i); rb = RB(i)
        lo, hi = zone(i); a, b = leaf_x(i); f0, f1 = a - c, b + c
        parts += [barrel(lo, f0, YA, R), barrel(f1, hi, YA, R),
                  box(lo, f0, 0, YA, 0, R), box(f1, hi, 0, YA, 0, R),
                  box(lo, hi, 0, YA - R - c, 0, R)]
        parts.append(xcone(f0 - 0.6, f0 + D, (rb + 0.6 * s) * k, (rb - D * s) * k, YA, R))
        parts.append(xcone(f1 - D, f1 + 0.6, (rb - D * s) * k, (rb + 0.6 * s) * k, YA, R))
        lf = barrel(a, b, YA, R) + box(a, b, YA, YA + R + c + 0.01, 0, R)
        lf = lf + box(a - LEAF_EXT, b + LEAF_EXT, YA + R + c, YA + LEAF_LEN, 0, R)
        rs = lambda dx: (rb - s * dx + dr) * k
        lf = lf - xcone(f0 - 0.5, f0 + D + c, rs(-0.5), rs(D + c), YA, R) - xcone(f1 - D - c, f1 + 0.5, rs(D + c), rs(-0.5), YA, R)
        leaves.append(lf)
    return Manifold.batch_boolean(parts, OpType.Add), leaves

def grooves(c, sign):
    out = []; h = BED_CH + c / 2.0
    M = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]], float)
    for i in range(N):
        R = RK(i); a, b = leaf_x(i); y0, y1 = YA - R - c, YA + R + c
        for xm in (a - c / 2.0, b + c / 2.0):
            g = CrossSection([[(xm - h - 1.0, -1.0), (xm + h + 1.0, -1.0), (xm, h)]]).extrude(y1 - y0).transform(M).translate((0, y0, 0))
            out.append(g.mirror((0, 1, 0)) if sign < 0 else g)
    return Manifold.batch_boolean(out, OpType.Add)

def lab_leaf(i): return f"{ALPHA[i]:.0f}"

def build(with_labels=True):
    barA, lA = side(CLEAR["A"]); barB, lB = side(CLEAR["B"])
    bar = barA + barB.mirror((0, 1, 0)) + box(X_MIN, X_MAX, -SPINE_W / 2, SPINE_W / 2, 0, SPINE_H)
    gA, gB = grooves(CLEAR["A"], 1), grooves(CLEAR["B"], -1)
    bar = bar - gA - gB
    leaves = {}
    for i in range(N):
        leaves[("A", i)] = lA[i] - gA
        leaves[("B", i)] = lB[i].mirror((0, 1, 0)) - gB
    info = {"labels": []}
    if with_labels:
        cuts = []
        for s_, sg in (("A", 1), ("B", -1)):
            c = CLEAR[s_]
            for i in range(N):
                R = RK(i); a, b = leaf_x(i); x0, x1 = a - LEAF_EXT, b + LEAF_EXT
                ylo, yhi = YA + R + c, YA + LEAF_LEN
                polys = B.place_polys(B.label_polys(lab_leaf(i)), (x0 + x1) / 2, sg * (ylo + yhi) / 2)
                yr = (ylo, yhi) if sg > 0 else (-yhi, -ylo)
                ok, ext, _ = B.label_rect_ok(polys, x0, x1, *yr)
                info["labels"].append(dict(part=f"leaf {s_}{lab_leaf(i)}", ok=bool(ok), extent=ext))
                if not ok: raise RuntimeError(f"leaf label {s_}{i} {ext}")
                leaves[(s_, i)] = leaves[(s_, i)] - B.roof_cutter_bed(polys)
            ylo, yhi = 0.0, YA - max(RK(i) for i in range(N)) - c
            for xc, txt in ((-PITCH, f"{c:.2f}"), (PITCH, f"{c:.2f}" if s_ == "B" else "V4.1")):
                polys = B.place_polys(B.label_polys(txt), xc, sg * (ylo + yhi) / 2)
                yr = (ylo, yhi) if sg > 0 else (-yhi, -ylo)
                ok, ext, _ = B.label_rect_ok(polys, X_MIN, X_MAX, *yr)
                info["labels"].append(dict(part=f"bar {s_}", text=txt, ok=bool(ok), extent=ext))
                if not ok: raise RuntimeError(f"bar label {txt} {ext}")
                cuts.append(B.roof_cutter_bed(polys))
        bar = bar - Manifold.batch_boolean(cuts, OpType.Add)
    return B.clean(bar), {k: B.clean(v) for k, v in leaves.items()}, info

def design_table():
    rows = []
    for s_ in "AB":
        c = CLEAR[s_]; v = c * math.sqrt(2)
        for i in range(N):
            a = math.radians(ALPHA[i])
            rows.append(dict(side=s_, clearance=c, angle=ALPHA[i], base_d=round(2 * RB(i), 2), tip_d=round(2 * TIP_R, 2),
                             knuckle_d=round(2 * RK(i), 2), depth=D, vertical_gap=round(v, 3), normal_gap=round(v * math.sin(a), 3),
                             tip_and_knuckle_end_gap=c, layer_step_margin=round((v - 0.2) * math.tan(a), 3),
                             literal_c_vertical_margin=round((c - 0.2) * math.tan(a), 3),
                             literal_c_normal_margin=round(c / math.cos(a) - 0.2 * math.tan(a), 3),
                             socket_wall_above=round(WALL - v, 3)))
    return rows

if __name__ == "__main__":
    bar, leaves, info = build()
    out = {"labels": info["labels"], "design": design_table()}
    tm = B.write_stl(bar, os.path.join(STL, "pin_test_v4.1_body_bar.stl"))
    out["bar"] = dict(watertight=bool(tm.is_watertight), volume=round(float(tm.volume), 1), bodies=len(bar.decompose()))
    for (s_, i), m in leaves.items():
        tm = B.write_stl(m, os.path.join(STL, f"pin_test_v4.1_leaf_{s_}_{CLEAR[s_]:.2f}_{lab_leaf(i)}deg.stl"))
        out[f"leaf_{s_}{lab_leaf(i)}"] = dict(watertight=bool(tm.is_watertight), volume=round(float(tm.volume), 1), bodies=len(m.decompose()))
    pl = Manifold.batch_boolean([bar] + list(leaves.values()), OpType.Add)
    tm = B.write_stl(pl, os.path.join(HERE, "Pin_test_v4.1_plate.stl"))
    out["plate"] = dict(watertight=bool(tm.is_watertight), extent=[round(float(v), 2) for v in tm.extents], bodies=len(pl.decompose()))
    json.dump(out, open(os.path.join(HERE, "info.json"), "w"), indent=1, default=str)
    for r in out["design"]: print(r)
    print({k: v for k, v in out.items() if k not in ("design", "labels")})
