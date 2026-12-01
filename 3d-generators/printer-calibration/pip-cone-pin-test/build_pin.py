#!/usr/bin/env python3
"""Print-in-Place Pin Test v3 - 45 deg cone pin, two clearances (one per side).

Base: the v2 hinge comb (one body bar, full 3-knuckle hinge leaves on both long
sides). Changes for v3 (Mattheus 30 Nov 2026: "45 degree pin for print in place"
like youtu.be/wFejArLliwg, and "two sides of different clearances"):
  * every pin is a 45 deg cone (half-angle 45 deg, truncated tip) on the BODY
    knuckle, pointing into a matching 45 deg conical socket in the LEAF knuckle
    (the video's layout: pins on the outer knuckles, sockets in the middle one)
  * side A (+Y) uses clearance 0.20 mm everywhere, side B (-Y) uses 0.15 mm
  * along a side the cone depth (engagement into the leaf knuckle) steps
    1.5 / 2.0 / 2.5 / 3.0 mm; leaves straight across share a depth
  * knuckles have a 45 deg "teardrop" foot (hull of the barrel and a bed strip)
    so no barrel surface hangs steeper than 45 deg (video: tangent lines)
  * clearance c is a normal offset on every mating face: cone flank (radial
    offset c*sqrt2 = normal c on a 45 deg face), cone tip (axial c), knuckle
    end faces (axial c), plate edges vs barrels (radial c)
  * 0.4 mm 45 deg chamfer on the bed edge of every knuckle end-face gap
Hinge axis is parallel to X (the bed). Everything prints in place, no supports.
"""
import json, math, os, sys
import numpy as np
from manifold3d import Manifold, CrossSection, FillRule, OpType

HERE = os.path.dirname(os.path.abspath(__file__))
STL = os.path.join(HERE, "STL")
os.makedirs(STL, exist_ok=True)

# ------------------------------------------------------------------ design values
CLEAR = {"A": 0.20, "B": 0.15}          # side -> clearance (mm), normal offset
DEPTHS = (1.5, 2.0, 2.5, 3.0)           # cone engagement into the leaf knuckle
CONE_DEG = 45.0                         # cone half-angle = overhang from vertical
R = 5.0                                  # knuckle (barrel) radius, Ø10
T_PLATE = 5.0                            # bar and leaf thickness (= R, like the video)
FOOT_W = 0.5 * R                         # half-width of the barrel's bed strip
RB = 3.5                                 # cone base radius (Ø7)
LM = 9.0                                 # leaf (middle) knuckle length
PITCH = 18.0                             # hinge pitch along the bar
LEAF_EXT = 3.5                           # leaf paddle runs past its knuckle each side
LEAF_LEN = 20.0                          # leaf paddle length from the hinge axis
YA = 13.5                                # hinge axis distance from bar centre line
BAR_END = 4.0                            # bar knuckle beyond the last leaf knuckle gap
BED_CH = 0.4                             # 45 deg bed-edge chamfer at knuckle gaps
NC = 128                                 # facets on round surfaces
# labels
TEXT_DEPTH = 0.4
TEXT_CAP = 5.6                           # DejaVu Sans Bold: every digit keeps >= 0.8 mm strokes (erosion test)
ROOF_DEG = 60.0                          # pocket ceiling rises 60 deg from flat -> 30 deg overhang; closes in <=0.12 mm steps per side
ROOF_H = 3.0
LABEL_MARGIN = 1.0

N = len(DEPTHS)
SQ2 = math.sqrt(2.0)
TAN = math.tan(math.radians(CONE_DEG))   # 1.0 -> radius drops 1 mm per mm of depth


def leaf_x(i):
    """x of the leaf knuckle's two end faces for hinge i (same for both sides)."""
    xc = (i - (N - 1) / 2.0) * PITCH
    return xc - LM / 2.0, xc + LM / 2.0


X_MIN = leaf_x(0)[0] - 0.30 - BAR_END - 3.0
X_MAX = leaf_x(N - 1)[1] + 0.30 + BAR_END + 3.0


# ------------------------------------------------------------------ primitives
def to_x_axis(m):
    """Map local (u, v, h) -> world (x=h, y=u, z=v)."""
    return m.transform(np.array([[0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]], float))


def barrel_profile():
    circ = [(R * math.cos(t), R + R * math.sin(t)) for t in np.linspace(0, 2 * math.pi, NC, endpoint=False)]
    pts = circ + [(-FOOT_W, 0.0), (FOOT_W, 0.0)]
    return CrossSection([pts]).hull()


def barrel(x0, x1, ya):
    """Knuckle with a 45 deg-or-less teardrop foot, axis along X at (ya, R)."""
    m = to_x_axis(barrel_profile().extrude(x1 - x0))
    return m.translate((x0, ya, 0.0))


def xcone(x0, x1, r0, r1, ya, n=NC):
    """Frustum along +X from x0 (radius r0) to x1 (radius r1), axis (ya, R)."""
    m = to_x_axis(Manifold.cylinder(x1 - x0, r0, r1, n))
    return m.translate((x0, ya, R))


def box(x0, x1, y0, y1, z0, z1):
    return Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def facet_k(n=NC):
    return 1.0 / math.cos(math.pi / n)   # vertex radius per unit face distance


# ------------------------------------------------------------------ one side (built at +Y, mirrored for B)
def side(c):
    """Returns (bar_part, [leaf_i]) for one side at +Y with clearance c."""
    k = facet_k()
    dr = c / math.cos(math.radians(CONE_DEG)) * k    # radial offset that gives normal c
    # bar: barrel along the whole bar except the leaf knuckles (+ gaps)
    bar_parts = []
    xs = [X_MIN]
    for i in range(N):
        a, b = leaf_x(i)
        xs += [a - c, b + c]
    xs.append(X_MAX)
    for j in range(0, len(xs), 2):
        bar_parts.append(barrel(xs[j], xs[j + 1], YA))
        # bar plate under the body knuckle reaches the axis
        bar_parts.append(box(xs[j], xs[j + 1], 0.0, YA, 0.0, T_PLATE))
    # bar plate everywhere up to the notch edge (radial clearance c to the leaf barrel)
    bar_parts.append(box(X_MIN, X_MAX, 0.0, YA - R - c, 0.0, T_PLATE))
    # male cones on the body knuckle faces, pointing into each leaf knuckle
    for i, D in enumerate(DEPTHS):
        a, b = leaf_x(i)
        f0, f1 = a - c, b + c              # body knuckle faces
        rb = RB * k
        bar_parts.append(xcone(f0 - 0.6, f0 + D, rb + 0.6 * TAN * k, rb - D * TAN * k, YA))
        bar_parts.append(xcone(f1 - D, f1 + 0.6, rb - D * TAN * k, rb + 0.6 * TAN * k, YA))
    bar = Manifold.batch_boolean(bar_parts, OpType.Add)

    leaves = []
    for i, D in enumerate(DEPTHS):
        a, b = leaf_x(i)
        f0, f1 = a - c, b + c
        lf = barrel(a, b, YA)
        lf = lf + box(a, b, YA, YA + R + c + 0.01, 0.0, T_PLATE)
        lf = lf + box(a - LEAF_EXT, b + LEAF_EXT, YA + R + c, YA + LEAF_LEN, 0.0, T_PLATE)
        # sockets: the male cone grown by c normal to every face
        rtip = RB - D * TAN
        # socket line: r_s(x) = RB - TAN*(x - f0) + c/cos45 ; tip face at f0 + D + c
        def rs(dx):  # dx = distance from the body face along the cone axis
            return (RB - TAN * dx) * k + dr
        sock0 = xcone(f0 - 0.5, f0 + D + c, rs(-0.5), rs(D + c), YA)
        sock1 = xcone(f1 - D - c, f1 + 0.5, rs(D + c), rs(-0.5), YA)
        lf = lf - sock0 - sock1
        leaves.append(lf)
    return bar, leaves


def bed_grooves(c, sign):
    """45 deg chamfer (BED_CH) on the bed edges of each knuckle end-face gap.
    V prism centred on the gap; spans only the barrel/notch zone in Y."""
    out = []
    h = BED_CH + c / 2.0
    y0, y1 = YA - R - c, YA + R + c
    for i in range(N):
        a, b = leaf_x(i)
        for xm in (a - c / 2.0, b + c / 2.0):
            tri = CrossSection([[(xm - h - 1.0, -1.0), (xm + h + 1.0, -1.0), (xm, h)]])
            g = tri.extrude(y1 - y0)          # along +Z, (u,v) = (x,z)
            # map (u, v, h) -> (x=u, y=h, z=v)
            g = g.transform(np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]], float) @ np.eye(4)[:4] if False else
                            np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, 1, 0, 0]], float))
            g = g.translate((0, y0, 0))
            if sign < 0:
                g = g.mirror((0, 1, 0))
            out.append(g)
    return Manifold.batch_boolean(out, OpType.Add)


# ------------------------------------------------------------------ text (DejaVu Sans Bold, no offset)
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
_GC = {}


def _glyph(ch):
    if ch in _GC:
        return _GC[ch]
    from fontTools.ttLib import TTFont
    from fontTools.pens.basePen import BasePen
    f = _glyph.font = getattr(_glyph, "font", None) or TTFont(FONT)
    gs = f.getGlyphSet()
    name = f.getBestCmap()[ord(ch)]
    upm = f["head"].unitsPerEm

    class P(BasePen):
        def __init__(s):
            super().__init__(gs); s.c = []; s.cur = None
        def _moveTo(s, p):
            s.cur = [p]
        def _lineTo(s, p):
            s.cur.append(p)
        def _qCurveToOne(s, p1, p2):
            p0 = s.cur[-1]
            for t in np.linspace(0, 1, 9)[1:]:
                s.cur.append(((1-t)**2*p0[0]+2*(1-t)*t*p1[0]+t*t*p2[0],
                              (1-t)**2*p0[1]+2*(1-t)*t*p1[1]+t*t*p2[1]))
        def _curveToOne(s, p1, p2, p3):
            p0 = s.cur[-1]
            for t in np.linspace(0, 1, 9)[1:]:
                s.cur.append(((1-t)**3*p0[0]+3*(1-t)**2*t*p1[0]+3*(1-t)*t*t*p2[0]+t**3*p3[0],
                              (1-t)**3*p0[1]+3*(1-t)**2*t*p1[1]+3*(1-t)*t*t*p2[1]+t**3*p3[1]))
        def _closePath(s):
            if s.cur and len(s.cur) > 2:
                s.c.append(s.cur)
            s.cur = None
        _endPath = _closePath

    pen = P()
    gs[name].draw(pen)
    polys = [np.array(c, float) / upm for c in pen.c]
    _GC[ch] = (polys, gs[name].width / upm)
    return _GC[ch]


def cap_em():
    polys, _ = _glyph("H")
    return float(max(p[:, 1].max() for p in polys))


def label_polys(s, cap=TEXT_CAP):
    em = cap / cap_em()
    out, x = [], 0.0
    for ch in s:
        polys, adv = _glyph(ch)
        for p in polys:
            q = p * em
            q[:, 0] += x
            out.append(q)
        x += adv * em
    return out


def place_polys(polys, cx, cy, mirror_x=True):
    out = []
    for p in polys:
        q = p.copy()
        if mirror_x:
            q[:, 0] *= -1
        out.append(q)
    allp = np.vstack(out)
    mid = 0.5 * (allp.min(0) + allp.max(0))
    return [q - mid + np.array([cx, cy]) for q in out]


def roof_cutter_bed(polys, depth=TEXT_DEPTH):
    """Pocket opens at z=0 and goes up: vertical walls to `depth`, then a
    ceiling rising ROOF_DEG from flat toward each stroke's middle (no flat
    ceiling; steepest ceiling 90-ROOF_DEG from vertical)."""
    k = math.tan(math.radians(ROOF_DEG))
    rad = ROOF_H / k
    cs = CrossSection([p.tolist() for p in polys], FillRule.EvenOdd)
    prism = cs.extrude(depth + ROOF_H + 0.05).translate((0, 0, -0.05))
    circ = [(rad * math.cos(t), rad * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
    tents = []
    for p in polys:
        q = np.roll(p, -1, axis=0)
        for a, b in zip(p, q):
            if np.linalg.norm(b - a) < 1e-9:
                continue
            pts = [(a[0], a[1], depth), (b[0], b[1], depth)]
            for cc in (a, b):
                pts += [(cc[0] + dx, cc[1] + dy, depth + ROOF_H) for dx, dy in circ]
            tents.append(Manifold.hull_points(np.array(pts, float)))
    roof = prism - Manifold.batch_boolean(tents, OpType.Add)
    assert roof.bounding_box()[5] < depth + ROOF_H - 0.05
    return roof


def label_rect_ok(polys, x0, x1, y0, y1, margin=LABEL_MARGIN):
    p = np.vstack(polys)
    ok = (p[:, 0].min() >= x0 + margin - 1e-6 and p[:, 0].max() <= x1 - margin + 1e-6 and
          p[:, 1].min() >= y0 + margin - 1e-6 and p[:, 1].max() <= y1 - margin + 1e-6)
    return ok, [round(float(v), 3) for v in (p[:, 0].min(), p[:, 0].max(), p[:, 1].min(), p[:, 1].max())], [x0, x1, y0, y1]


def lab_leaf(D):
    return f"{D:.1f}"


def lab_bar(c):
    return f"{c:.2f}"


# ------------------------------------------------------------------ assembly
def clean(m, min_vol=1.0):
    parts = [x for x in m.decompose() if x.volume() >= min_vol]
    return parts[0] if len(parts) == 1 else Manifold.batch_boolean(parts, OpType.Add)


def build(with_labels=True):
    """Returns dict: bar, leaves {('A'|'B', i): manifold}, labels info."""
    barA, leavesA = side(CLEAR["A"])
    barB, leavesB = side(CLEAR["B"])
    barB = barB.mirror((0, 1, 0))
    leavesB = [l.mirror((0, 1, 0)) for l in leavesB]
    bar = barA + barB
    gA, gB = bed_grooves(CLEAR["A"], +1), bed_grooves(CLEAR["B"], -1)
    bar = bar - gA - gB
    leaves = {}
    for i in range(N):
        leaves[("A", i)] = leavesA[i] - gA
        leaves[("B", i)] = leavesB[i] - gB
    info = {"labels": []}
    if with_labels:
        cuts = []
        # leaf labels: depth, on the bed face of the full-width paddle
        for s_, sign in (("A", +1), ("B", -1)):
            c = CLEAR[s_]
            for i, D in enumerate(DEPTHS):
                a, b = leaf_x(i)
                x0, x1 = a - LEAF_EXT, b + LEAF_EXT
                ylo, yhi = YA + R + c, YA + LEAF_LEN
                cy = sign * (ylo + yhi) / 2.0
                polys = place_polys(label_polys(lab_leaf(D)), (x0 + x1) / 2.0, cy)
                yr = (ylo, yhi) if sign > 0 else (-yhi, -ylo)
                ok, ext, face = label_rect_ok(polys, x0, x1, *yr)
                info["labels"].append(dict(part=f"leaf {s_}{i+1}", text=lab_leaf(D), ok=ok, extent=ext, face=face))
                if not ok:
                    raise RuntimeError(f"leaf label {s_}{i} does not fit {ext} {face}")
                leaves[(s_, i)] = leaves[(s_, i)] - roof_cutter_bed(polys)
        # bar labels: clearance, twice per side, in the strip between centre line and notch
        for s_, sign in (("A", +1), ("B", -1)):
            c = CLEAR[s_]
            ylo, yhi = 0.0, YA - R - c
            for xc in (-PITCH, PITCH):
                cy = sign * (ylo + yhi) / 2.0 + sign * 0.0
                polys = place_polys(label_polys(lab_bar(c)), xc, cy)
                yr = (ylo, yhi) if sign > 0 else (-yhi, -ylo)
                # bar is continuous along X: the face is the strip between the centre
                # line and the notch edge (YA - R - c), along the whole bar
                ok, ext, face = label_rect_ok(polys, X_MIN, X_MAX, *yr)
                info["labels"].append(dict(part=f"bar side {s_}", text=lab_bar(c), ok=bool(ok), extent=ext, face=[X_MIN, X_MAX, *yr]))
                if not ok:
                    raise RuntimeError(f"bar label {s_} does not fit {ext}")
                cuts.append(roof_cutter_bed(polys))
        bar = bar - Manifold.batch_boolean(cuts, OpType.Add)
    bar = clean(bar)
    leaves = {k: clean(v) for k, v in leaves.items()}
    return bar, leaves, info


# ------------------------------------------------------------------ io
def to_tm(m):
    import trimesh
    mm = m.to_mesh()
    return trimesh.Trimesh(np.array(mm.vert_properties)[:, :3], np.array(mm.tri_verts), process=False)


def write_stl(m, path):
    tm = to_tm(m)
    tm.export(path)
    return tm


def plate(bar, leaves):
    return Manifold.batch_boolean([bar] + list(leaves.values()), OpType.Add)


if __name__ == "__main__":
    import time
    t0 = time.time()
    bar, leaves, info = build()
    out = {"labels": info["labels"]}
    tm = write_stl(bar, os.path.join(STL, "pip_cone_pin_test_body_bar.stl"))
    out["bar"] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight), volume=float(tm.volume),
                      extent=[round(float(v), 2) for v in tm.extents], bodies=len(bar.decompose()))
    for (s_, i), m in leaves.items():
        nm = f"leaf_{s_}{i+1}_c{CLEAR[s_]:.2f}_d{DEPTHS[i]:.1f}"
        tm = write_stl(m, os.path.join(STL, f"pip_cone_pin_test_{nm}.stl"))
        out[nm] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight), volume=round(float(tm.volume), 2),
                       bodies=len(m.decompose()))
    pl = plate(bar, leaves)
    tm = write_stl(pl, os.path.join(STL, "pip_cone_pin_test_plate.stl"))
    out["plate"] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight),
                        extent=[round(float(v), 2) for v in tm.extents], bodies=len(pl.decompose()))
    print(json.dumps(out, indent=1, default=str))
    json.dump(out, open(os.path.join(HERE, "info.json"), "w"), indent=2, default=str)
    print(f"done {time.time()-t0:.1f}s")
