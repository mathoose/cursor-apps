#!/usr/bin/env python3
"""Print-in-Place Pin Test v4 - one cone angle per hinge (45/55/65/75 deg).

Built on v3.2 (printer-calibration/pip-cone-pin-test/build_pin.py): same
Ø10 knuckle with 45 deg teardrop foot, 5 mm bar/leaf, 9 mm leaf knuckle,
18 mm pitch, cone pins on the BAR knuckles pointing into cone sockets in the
LEAF knuckle, debossed mirrored labels with 60 deg roofs, bed chamfers.

v4 changes (Mattheus 30 Nov 2026, after v3.2: all 8 swing, 0.20 free, 0.15
smooth after a push):
  * one side only, 4 leaves; leaf i has cone overhang ALPHA[i] from vertical
    (the bottom of the pin and the ceiling of the socket hang at exactly ALPHA)
  * 0.15 mm on every vertical mating face (knuckle ends, cone tip, barrel edge)
  * cone flank: the same 0.212 mm radial (= vertical, at the pin's underside)
    layer gap that v3.2's 0.15 mm side had on its 45 deg cone (0.15 x sqrt2).
    A literal 0.15 mm NORMAL gap on a steeper cone shrinks the vertical gap below
    one 0.2 mm layer (0.15/sin a: 0.183 @55, 0.166 @65, 0.155 @75) and the layer
    steps of pin and socket overlap (stair-step weld), see README.
  * engagement depth 2.0 mm for all (v3.2's 2.0 hinge)
  * 45/55/65 keep the v3.2 Ø7.0 cone base; 75 deg pin is thinner: Ø4.0 base,
    whose Ø2.93 tip matches the Ø3.0 tip of the proven 45 deg / 2.0 mm pin.
"""
import json, math, os, sys
import numpy as np
from manifold3d import Manifold, CrossSection, OpType
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "printer-calibration", "pip-cone-pin-test")))
import build_pin as B

HERE = os.path.dirname(os.path.abspath(__file__))
STL = os.path.join(HERE, "STL")
os.makedirs(STL, exist_ok=True)

C = 0.15                                  # clearance on vertical mating faces
DR = 0.15 * math.sqrt(2.0)                # radial cone-flank gap (v3.2 side B value)
ALPHA = (45.0, 55.0, 65.0, 75.0)          # cone overhang from vertical
RBASE = (3.5, 3.5, 3.5, 2.0)              # cone base radius at the bar knuckle face
D = 2.0                                   # engagement depth
R, T_PLATE, LM, PITCH = B.R, B.T_PLATE, B.LM, B.PITCH
LEAF_EXT, LEAF_LEN, YA, BAR_END, BED_CH = B.LEAF_EXT, B.LEAF_LEN, B.YA, B.BAR_END, B.BED_CH
N = 4
YBACK = 0.0                               # bar runs from y = -YBACK to the notch edge


def leaf_x(i):
    xc = (i - (N - 1) / 2.0) * PITCH
    return xc - LM / 2.0, xc + LM / 2.0


X_MIN = leaf_x(0)[0] - 0.30 - BAR_END - 3.0
X_MAX = leaf_x(N - 1)[1] + 0.30 + BAR_END + 3.0


def slope(i):
    """radius drop per mm of depth = cot(alpha)."""
    return 1.0 / math.tan(math.radians(ALPHA[i]))


def build_geom():
    k = B.facet_k()
    xs = [X_MIN]
    for i in range(N):
        a, b = leaf_x(i)
        xs += [a - C, b + C]
    xs.append(X_MAX)
    parts = []
    for j in range(0, len(xs), 2):
        parts.append(B.barrel(xs[j], xs[j + 1], YA))
        parts.append(B.box(xs[j], xs[j + 1], -YBACK, YA, 0.0, T_PLATE))
    parts.append(B.box(X_MIN, X_MAX, -YBACK, YA - R - C, 0.0, T_PLATE))
    leaves = []
    for i in range(N):
        s, rb = slope(i), RBASE[i]
        a, b = leaf_x(i)
        f0, f1 = a - C, b + C
        parts.append(B.xcone(f0 - 0.6, f0 + D, (rb + 0.6 * s) * k, (rb - D * s) * k, YA))
        parts.append(B.xcone(f1 - D, f1 + 0.6, (rb - D * s) * k, (rb + 0.6 * s) * k, YA))
        lf = B.barrel(a, b, YA)
        lf = lf + B.box(a, b, YA, YA + R + C + 0.01, 0.0, T_PLATE)
        lf = lf + B.box(a - LEAF_EXT, b + LEAF_EXT, YA + R + C, YA + LEAF_LEN, 0.0, T_PLATE)
        rs = lambda dx: (rb - s * dx + DR) * k
        s0 = B.xcone(f0 - 0.5, f0 + D + C, rs(-0.5), rs(D + C), YA)
        s1 = B.xcone(f1 - D - C, f1 + 0.5, rs(D + C), rs(-0.5), YA)
        leaves.append(lf - s0 - s1)
    bar = Manifold.batch_boolean(parts, OpType.Add)
    return bar, leaves


def bed_grooves():
    out = []
    h = BED_CH + C / 2.0
    y0, y1 = YA - R - C, YA + R + C
    M = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]], float)
    for i in range(N):
        a, b = leaf_x(i)
        for xm in (a - C / 2.0, b + C / 2.0):
            tri = CrossSection([[(xm - h - 1.0, -1.0), (xm + h + 1.0, -1.0), (xm, h)]])
            out.append(tri.extrude(y1 - y0).transform(M).translate((0, y0, 0)))
    return Manifold.batch_boolean(out, OpType.Add)


def lab_leaf(i):
    return f"{ALPHA[i]:.0f}"


def build(with_labels=True):
    bar, leaves = build_geom()
    g = bed_grooves()
    bar = bar - g
    leaves = [l - g for l in leaves]
    info = {"labels": []}
    if with_labels:
        for i in range(N):
            a, b = leaf_x(i)
            x0, x1 = a - LEAF_EXT, b + LEAF_EXT
            ylo, yhi = YA + R + C, YA + LEAF_LEN
            polys = B.place_polys(B.label_polys(lab_leaf(i)), (x0 + x1) / 2.0, (ylo + yhi) / 2.0)
            ok, ext, face = B.label_rect_ok(polys, x0, x1, ylo, yhi)
            info["labels"].append(dict(part=f"leaf {lab_leaf(i)}", text=lab_leaf(i), ok=ok, extent=ext))
            if not ok:
                raise RuntimeError(f"leaf label {i} does not fit {ext} {face}")
            leaves[i] = leaves[i] - B.roof_cutter_bed(polys)
        cuts = []
        ylo, yhi = -YBACK, YA - R - C
        for xc, txt in ((-PITCH, "0.15"), (PITCH, "V4")):
            polys = B.place_polys(B.label_polys(txt), xc, (ylo + yhi) / 2.0)
            ok, ext, face = B.label_rect_ok(polys, X_MIN, X_MAX, ylo, yhi)
            info["labels"].append(dict(part="bar", text=txt, ok=bool(ok), extent=ext))
            if not ok:
                raise RuntimeError(f"bar label {txt} does not fit {ext}")
            cuts.append(B.roof_cutter_bed(polys))
        bar = bar - Manifold.batch_boolean(cuts, OpType.Add)
    bar = B.clean(bar)
    leaves = {i: B.clean(v) for i, v in enumerate(leaves)}
    return bar, leaves, info


def design_table():
    rows = []
    for i in range(N):
        s, a = slope(i), math.radians(ALPHA[i])
        rows.append(dict(angle=ALPHA[i], base_d=round(2 * RBASE[i], 2), tip_d=round(2 * (RBASE[i] - D * s), 2),
                         depth=D, radial_gap=round(DR, 3), normal_gap=round(DR * math.sin(a), 3),
                         vertical_gap_underside=round(DR, 3), tip_axial_gap=C, knuckle_end_gap=C,
                         layer_step_margin_plan=round(DR * math.sin(a) / math.cos(a) - 0.2 * math.tan(a), 3),
                         literal_015_normal_margin_plan=round(0.15 / math.cos(a) - 0.2 * math.tan(a), 3)))
    return rows


if __name__ == "__main__":
    bar, leaves, info = build()
    out = {"labels": info["labels"], "design": design_table()}
    tm = B.write_stl(bar, os.path.join(STL, "pin_test_v4_body_bar.stl"))
    out["bar"] = dict(watertight=bool(tm.is_watertight), volume=round(float(tm.volume), 2),
                      extent=[round(float(v), 2) for v in tm.extents], bodies=len(bar.decompose()))
    for i, m in leaves.items():
        tm = B.write_stl(m, os.path.join(STL, f"pin_test_v4_leaf_{lab_leaf(i)}deg.stl"))
        out[f"leaf_{lab_leaf(i)}"] = dict(watertight=bool(tm.is_watertight), volume=round(float(tm.volume), 2),
                                           bodies=len(m.decompose()))
    pl = Manifold.batch_boolean([bar] + list(leaves.values()), OpType.Add)
    tm = B.write_stl(pl, os.path.join(HERE, "pin_test_v4_plate.stl"))
    out["plate"] = dict(watertight=bool(tm.is_watertight), extent=[round(float(v), 2) for v in tm.extents],
                        bounds=tm.bounds.round(2).tolist(), bodies=len(pl.decompose()))
    print(json.dumps(out, indent=1, default=str))
    json.dump(out, open(os.path.join(HERE, "info.json"), "w"), indent=2, default=str)
