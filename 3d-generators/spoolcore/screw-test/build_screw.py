#!/usr/bin/env python3
"""Spool Core screw fit test (lid rings x threaded tops, 2 x 2 clearance matrix).

Own thread profile (not copied from any model):
  * 4.0 mm pitch, single start, right-hand
  * 1.5 mm radial depth (0.375 P)
  * symmetric trapezoid, both flanks 30 deg from the radial plane
    -> printed upright, the downward flank is a 60 deg overhang
       (15 deg under the 75 deg max measured on the P1P and U1)
  * flat crest and flat root, both 1.134 mm wide (P/2 - depth*tan30)
  * nominal (zero-gap) interface: male major Ø83.40, minor Ø80.40

Clearance is a normal offset on EVERY face of the nominal interface:
  lid rings grow the female by L (0.10 or 0.20 mm)
  ridged tops shrink the male by T (0.10 or 0.15 mm)
  gap between a lid and a top = L + T  (0.20 / 0.25 / 0.30 / 0.35 mm)

v2: no ridges (thread-only test print). Top = plain threaded tube on a flat
stop base; lid = plain threaded sleeve. No inner lips. Bed-face labels have a
sloped (55 deg) pocket ceiling so nothing on either part exceeds 75 deg.
"""
import json, math, os, sys
import numpy as np
from manifold3d import Manifold, CrossSection, FillRule, OpType, JoinType

HERE = os.path.dirname(os.path.abspath(__file__))
STL = os.path.join(HERE, "STL")
os.makedirs(STL, exist_ok=True)

# ------------------------------------------------------------------ thread spec
PITCH = 4.0
DEPTH = 1.5
FLANK = 30.0                       # from the radial plane, both flanks
RUN = DEPTH * math.tan(math.radians(FLANK))   # 0.866 axial run per flank
CREST = PITCH / 2 - RUN                       # 1.134 crest = root flat
R_MAJ = 41.7                       # nominal male major radius (Ø83.40)
R_MIN = R_MAJ - DEPTH              # nominal male minor radius (Ø80.40)
SEG_TURN = 180                     # 2 deg helix steps
NCIRC = 360                        # round surfaces that touch the thread
FADE_DEG = 120.0                   # male thread grows in over 120 deg at the start
TOP_CH = 2.0                       # 45 deg chamfer at the male top end (axial height)
MOUTH_CH = 0.6                     # extra radial opening at the lid mouth (45 deg)

LID_SHARES = (0.10, 0.20)
TOP_SHARES = (0.10, 0.15)

# ------------------------------------------------------------------ layout (assembly frame)
# v2 (Mattheus t112u/t113u): no ridged plug, no inner lips. The top is a plain
# threaded tube standing on a flat stop base (the base's bed face carries the
# label); the lid is a plain threaded sleeve whose far end carries the label.
BASE_H = 3.0                       # stop base height (top part), sits on the bed
BASE_R = 44.2                      # Ø88.4, same OD as the joiner-plan stop ring
BASE_BED_CH = 0.4                  # 45 deg elephant-foot chamfer at the bed edge
FL_TOP_CH = 0.4                    # 45 deg break on the base's top outer edge
R_BORE = 35.0                      # straight bore (Ø70) through the whole top, no lip
Z_FL = BASE_H                      # base top = lid stop face
THREAD_LEN = 12.0
Z_TOP = Z_FL + THREAD_LEN          # male top rim
SKIRT = 11.0                       # lid sleeve height (no band, no lip)
Z_LOW = Z_FL                       # lid mouth when seated (stops on the base)
Z_LID_HI = Z_LOW + SKIRT           # lid far end (label face, on the bed when printed)
LID_R_OUT = 52.0                   # Ø104: wide enough for a 5.2 mm cap label on the end face
LID_END_CH = 0.6                   # outer 45 deg chamfer on the lid's bed edge
LID_MOUTH_OUT_CH = 0.8             # outer 45 deg chamfer on the lid mouth (top of print)
TEXT_DEPTH = 0.6                   # pocket depth at the letter edges
TEXT_CAP = 5.2                     # DejaVu Sans Bold: thinnest stroke (the "5") 0.84 mm at this cap
ROOF_DEG = 35.0                    # pocket ceiling rises 35 deg from flat -> 55 deg overhang
ROOF_H = 1.0                       # cone height used to build the roof (must exceed the peak)
LABEL_MARGIN = 1.0
GAP = 6.0


# ------------------------------------------------------------------ profile + helix
def tooth_quad(offset, base_r):
    """Nominal male tooth (r, z) about z = 0, offset normal to every face
    by `offset` (+ grows, - shrinks), Miter joins. Base buried at base_r."""
    zc = CREST / 2.0
    slope = RUN / DEPTH
    zb = zc + (R_MAJ - base_r) * slope
    pts = [(base_r, -zb), (R_MAJ, -zc), (R_MAJ, zc), (base_r, zb)]
    cs = CrossSection([pts])
    if abs(offset) > 1e-9:
        cs = cs.offset(offset, JoinType.Miter, 20.0)
    polys = cs.to_polygons()
    assert len(polys) == 1
    return np.asarray(polys[0], float)


def clip_quad_r(q, r_max):
    """Intersect a convex (r,z) polygon with r <= r_max (fade)."""
    cs = CrossSection([q]) ^ CrossSection.square((r_max - 1.0, 100.0)).translate((1.0, -50.0))
    polys = cs.to_polygons()
    if not polys:
        return None
    return np.asarray(polys[0], float)


def helix_teeth(offset, z_lo, z_hi, fade=None, base_r=None):
    """Helical tooth swept so its center line covers z_lo..z_hi (not clipped).
    z_center(a) = PITCH * a / 360 (same phase for every part).
    fade=(a0, a1, r_root): tooth grows from r_root at a0 to full at a1."""
    if base_r is None:
        base_r = R_MIN - 1.0
    q0 = tooth_quad(offset, base_r)
    a_lo = z_lo / PITCH * 360.0
    a_hi = z_hi / PITCH * 360.0
    n = int(math.ceil((a_hi - a_lo) / (360.0 / SEG_TURN)))
    angs = np.linspace(a_lo, a_hi, n + 1)
    r_full = float(q0[:, 0].max())

    def prof(a):
        q = q0
        if fade is not None:
            fa0, fa1, r_root = fade
            if a <= fa0:
                return None
            if a < fa1:
                t = (a - fa0) / (fa1 - fa0)
                t = t * t * (3 - 2 * t)
                rm = r_root + t * (r_full - r_root)
                if rm <= r_root + 0.02:
                    return None
                q = clip_quad_r(q0, rm)
                if q is None:
                    return None
        zc = PITCH * a / 360.0
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        return [(r * ca, r * sa, z + zc) for r, z in q]

    hulls = []
    prev = prof(angs[0])
    for a in angs[1:]:
        cur = prof(a)
        if prev is not None and cur is not None:
            hulls.append(Manifold.hull_points(np.array(prev + cur, float)))
        prev = cur
    return Manifold.batch_boolean(hulls, OpType.Add)


def cyl(r, z0, z1, n=NCIRC):
    return Manifold.cylinder(z1 - z0, r, r, n).translate((0, 0, z0))


def cone(r0, r1, z0, z1, n=NCIRC):
    return Manifold.cylinder(z1 - z0, r0, r1, n).translate((0, 0, z0))


def slab(z0, z1, r=60.0):
    return cyl(r, z0, z1, 96)


# ------------------------------------------------------------------ text (DejaVu Sans Bold, no offset)
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
_GLYPH_CACHE = {}


def _glyph(ch):
    if ch in _GLYPH_CACHE:
        return _GLYPH_CACHE[ch]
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
    adv = gs[name].width / upm
    _GLYPH_CACHE[ch] = (polys, adv)
    return polys, adv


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


def place_polys(polys, cx, cy, mirror_x):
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
    """Deboss cutter in the bed frame: pocket opens at z=0 and goes up.
    Vertical walls to `depth`, then a ceiling that rises ROOF_DEG from flat
    toward the middle of every stroke (z = depth + k * distance to the letter
    edge), so no pocket ceiling is steeper than 90 - ROOF_DEG from vertical.
    Built as prism minus the union of convex 'tents' over every edge."""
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
            for c in (a, b):
                pts += [(c[0] + dx, c[1] + dy, depth + ROOF_H) for dx, dy in circ]
            tents.append(Manifold.hull_points(np.array(pts, float)))
    roof = prism - Manifold.batch_boolean(tents, OpType.Add)
    # the roof must peak below the prism top (no flat ceiling left)
    top_z = roof.bounding_box()[5]
    assert top_z < depth + ROOF_H - 0.05, ("label roof reaches the flat cap", top_z)
    return roof


def label_cutter(s, cx, cy, z_face, up, mirror_x, depth=TEXT_DEPTH, cap=TEXT_CAP):
    """Deboss cutter. up=True: face at z_face facing +Z (cut downward, the
    face is the bed face once the part is flipped). up=False: face at z_face
    facing -Z (bed face as printed, cut upward)."""
    polys = place_polys(label_polys(s, cap), cx, cy, mirror_x)
    body = roof_cutter_bed(polys, depth)
    if up:
        return body.mirror((0, 0, 1)).translate((0, 0, z_face))
    return body.translate((0, 0, z_face))


def check_label_in_annulus(s, cx, cy, mirror_x, r_in, r_out, cap=TEXT_CAP, margin=LABEL_MARGIN):
    polys = place_polys(label_polys(s, cap), cx, cy, mirror_x)
    pts = np.vstack(polys)
    r = np.hypot(pts[:, 0], pts[:, 1])
    ok = r.min() >= r_in + margin - 1e-6 and r.max() <= r_out - margin + 1e-6
    return ok, float(r.min()), float(r.max())


def best_center(s, sign, mirror_x, r_in, r_out, cap=TEXT_CAP):
    """Radial position (on +y if sign>0, -y if sign<0) that centres the label
    between r_in+margin and r_out-margin."""
    best = None
    for rc in np.arange(r_in, r_out, 0.05):
        ok, rmin, rmax = check_label_in_annulus(s, 0.0, sign * rc, mirror_x, r_in, r_out, cap)
        if ok:
            slack = min(rmin - (r_in + LABEL_MARGIN), (r_out - LABEL_MARGIN) - rmax)
            if best is None or slack > best[0]:
                best = (slack, rc)
    if best is None:
        raise RuntimeError(f"label {s!r} does not fit {r_in}..{r_out} with {LABEL_MARGIN} mm margin")
    return sign * best[1]


def lab_lid(L):
    return f"L {L:.2f}"


def lab_top(T):
    return f"T {T:.2f}"


# ------------------------------------------------------------------ parts (assembly frame)
def make_top(T, with_label=True):
    """Plain threaded tube on a flat stop base. Prints as is (base on the bed).
    No ridges, no plug, no inner lip: the bore is one straight Ø70 cylinder."""
    r_core = R_MIN - T
    base = cyl(BASE_R, 0.0, Z_FL, NCIRC)
    # 45 deg chamfers on the base's outer edges (bed edge and top edge)
    base = base - (cyl(BASE_R + 2, -1.0, BASE_BED_CH, 96)
                   - cone(BASE_R - BASE_BED_CH - 1.0, BASE_R, -1.0, BASE_BED_CH, NCIRC))
    base = base - (cyl(BASE_R + 2, Z_FL - FL_TOP_CH, Z_FL + 1.0, 96)
                   - cone(BASE_R, BASE_R - FL_TOP_CH - 1.0, Z_FL - FL_TOP_CH, Z_FL + 1.0, NCIRC))
    core = cyl(r_core, Z_FL - 0.5, Z_TOP)
    a_start = (Z_FL + 0.6) / PITCH * 360.0
    teeth = helix_teeth(-T, Z_FL - 2.5, Z_TOP + 2.5,
                        fade=(a_start, a_start + FADE_DEG, r_core))
    teeth = teeth ^ slab(Z_FL, Z_TOP)
    # 45 deg chamfer on the top end of the thread (faces up and out)
    keep = cone(r_core + TOP_CH, r_core, Z_TOP - TOP_CH, Z_TOP + 0.001)
    keep = keep + cyl(80.0, Z_FL - 1, Z_TOP - TOP_CH + 0.0005, 96)
    teeth = teeth ^ keep
    body = Manifold.batch_boolean([base, core, teeth], OpType.Add)
    body = body - cyl(R_BORE, -1.0, Z_TOP + 1.0, NCIRC)
    info = {}
    if with_label:
        s = lab_top(T)
        r_face_out = BASE_R - BASE_BED_CH
        cy = best_center(s, -1, True, R_BORE, r_face_out)
        ok, rmin, rmax = check_label_in_annulus(s, 0.0, cy, True, R_BORE, r_face_out)
        info["label"] = dict(text=s, r_min=rmin, r_max=rmax, face=(R_BORE, r_face_out), ok=ok)
        if not ok:
            raise RuntimeError(f"top label {s} leaves the base: {rmin:.2f}..{rmax:.2f}")
        body = body - label_cutter(s, 0.0, cy, 0.0, up=False, mirror_x=True)
    return clean(body), info


def lid_cutter(L):
    """Female thread + 45 deg lead-in at BOTH ends (no lip anywhere)."""
    r_core = R_MIN + L
    z0, z1 = Z_LOW - 3.0, Z_LID_HI + 3.0
    core = cyl(r_core, z0, z1)
    teeth = helix_teeth(+L, z0 - 2.5, z1 + 2.5)
    teeth = teeth ^ slab(z0, z1)
    r_root_f = R_MAJ + L  # female root (groove bottom)
    r_m = r_root_f + MOUTH_CH
    mouth = cone(r_m, r_core, Z_LOW - 0.01, Z_LOW + (r_m - r_core))
    below = cyl(r_m, z0, Z_LOW)
    far = cone(r_core, r_m, Z_LID_HI - (r_m - r_core), Z_LID_HI + 0.01)
    above = cyl(r_m, Z_LID_HI, z1)
    return Manifold.batch_boolean([core, teeth, mouth, below, far, above], OpType.Add), r_m


def make_lid(L, with_label=True):
    """Plain threaded sleeve in the assembly frame (seated on the top's base)."""
    z_hi = Z_LID_HI
    env = cyl(LID_R_OUT, Z_LOW, z_hi)
    # 45 deg chamfer on the outer far edge (bed edge when printed)
    ch = LID_END_CH
    env = env - (cyl(LID_R_OUT + 2, z_hi - ch, z_hi + 1, 96)
                 - cone(LID_R_OUT, LID_R_OUT - ch - 1.0, z_hi - ch, z_hi + 1.0))
    # 45 deg chamfer on the outer mouth edge (top of the print)
    ch2 = LID_MOUTH_OUT_CH
    env = env - (cyl(LID_R_OUT + 2, Z_LOW - 1, Z_LOW + ch2, 96)
                 - cone(LID_R_OUT - ch2 - 1.0, LID_R_OUT, Z_LOW - 1.0, Z_LOW + ch2))
    cut, r_m = lid_cutter(L)
    body = clean(env - cut)
    info = {}
    if with_label:
        s = lab_lid(L)
        r_face_in, r_face_out = r_m, LID_R_OUT - ch
        cy = best_center(s, +1, False, r_face_in, r_face_out)
        ok, rmin, rmax = check_label_in_annulus(s, 0.0, cy, False, r_face_in, r_face_out)
        info["label"] = dict(text=s, r_min=rmin, r_max=rmax, face=(round(r_face_in, 3), r_face_out), ok=ok)
        if not ok:
            raise RuntimeError(f"lid label {s} leaves the end face: {rmin:.2f}..{rmax:.2f}")
        # readable from above in the assembly frame -> mirrored on the bed when flipped
        body = body - label_cutter(s, 0.0, cy, z_hi, up=True, mirror_x=False)
    return clean(body), info


def clean(m, min_vol=1.0):
    """Drop zero-volume boolean slivers; keep real bodies."""
    parts = [x for x in m.decompose() if x.volume() >= min_vol]
    return parts[0] if len(parts) == 1 else Manifold.batch_boolean(parts, OpType.Add)


def lid_print(m):
    """Flip the lid ring so its top band is on the bed."""
    m = m.rotate((180, 0, 0))
    bb = m.bounding_box()
    return m.translate((0, 0, -bb[2]))


def top_print(m):
    bb = m.bounding_box()
    return m.translate((0, 0, -bb[2]))


# ------------------------------------------------------------------ io
def to_tm(m):
    import trimesh
    mm = m.to_mesh()
    return trimesh.Trimesh(np.array(mm.vert_properties)[:, :3], np.array(mm.tri_verts), process=False)


def write_stl(m, path):
    tm = to_tm(m)
    tm.export(path)
    return tm


def build_all():
    parts = {}
    infos = {}
    for L in LID_SHARES:
        m, inf = make_lid(L)
        parts[f"lid_L{L:.2f}"] = m
        infos[f"lid_L{L:.2f}"] = inf
    for T in TOP_SHARES:
        m, inf = make_top(T)
        parts[f"top_T{T:.2f}"] = m
        infos[f"top_T{T:.2f}"] = inf
    return parts, infos


def plate(parts):
    """2 x 2: lid rings (flipped) on the back row, tops on the front row."""
    step = 2 * LID_R_OUT + GAP
    lids = [lid_print(parts[f"lid_L{L:.2f}"]) for L in LID_SHARES]
    tops = [top_print(parts[f"top_T{T:.2f}"]) for T in TOP_SHARES]
    placed = [
        lids[0].translate((-step / 2, step / 2, 0)),
        lids[1].translate((step / 2, step / 2, 0)),
        tops[0].translate((-step / 2, -step / 2, 0)),
        tops[1].translate((step / 2, -step / 2, 0)),
    ]
    return Manifold.batch_boolean(placed, OpType.Add), placed


if __name__ == "__main__":
    import time
    t0 = time.time()
    parts, infos = build_all()
    out = {}
    for name, m in parts.items():
        pm = lid_print(m) if name.startswith("lid") else top_print(m)
        tm = write_stl(pm, os.path.join(STL, f"spoolcore_screw_test_{name}.stl"))
        out[name] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight),
                         volume=float(tm.volume), extent=[round(float(v), 2) for v in tm.extents],
                         bodies=len(pm.decompose()), **infos[name])
        print(name, out[name], f"{time.time()-t0:.1f}s")
    pl, placed = plate(parts)
    tm = write_stl(pl, os.path.join(STL, "spoolcore_screw_test_plate.stl"))
    out["plate"] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight),
                        extent=[round(float(v), 2) for v in tm.extents], bodies=len(pl.decompose()))
    print("plate", out["plate"])
    json.dump(out, open(os.path.join(HERE, "info.json"), "w"), indent=2, default=str)
    print(f"done {time.time()-t0:.1f}s")
