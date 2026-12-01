#!/usr/bin/env python3
"""Spool Core Container v3.5 — 20% ridge lead-in taper; 45° max overhang; v3.4 lid and threads kept.

Measured core (Mattheus): 82 mm interior, 89 mm outside (3.5 mm wall from
the diameters, not the 4 mm he estimated). A radial buffer keeps the plug
body smaller than the ID so only the ridge tips pass the ID and touch the
cardboard.


The printed plug goes INTO the cardboard tube. Vertical crush ridges on the
OUTSIDE of the plug score the tube’s interior wall for a snug press fit.

Four parts: bottom (flat floor + ridged plug), connector (thin mid flange
with a ridged plug up and down), top (ridged plug + external screw), lid
(internal thread from a documented MakerWorld jar recipe, default teardrop
divots cut into the lid’s upper outer edge, or an outside-only diamond knurl;
all edges rounded).

Screw tolerances: no imported instruction set was found (same search as v2).
Default is the common FDM jar-thread recipe used in v2:

  Pitch            3.0 mm
  Radial clearance 0.45 mm (female is this much larger in radius than the male)
  Flanks           45° trapezoid, printable standing, no supports
  Start            1 mm chamfer / half-turn lead-in
  Thread depth     1.3 mm radial

usage: python build.py
"""
import json, os, math
import numpy as np
from manifold3d import Manifold, CrossSection, FillRule, OpType, JoinType

HERE = os.path.dirname(os.path.abspath(__file__))
STL = os.path.join(HERE, "STL")
os.makedirs(STL, exist_ok=True)

# ------------------------------------------------------------------ defaults
# Main size input is the tube INTERIOR diameter.
ID_DEFAULT = 82.0
OD_DEFAULT = 89.0
H_DEFAULT = 60.0
CLR_DEFAULT = 0.20       # radial buffer: smooth plug OD = ID/2 − clearance (Ø 81.60 at ID 82)
RIDGE_DEFAULT = 0.50     # how far ridge TIPS go past the ID into the cardboard
# Dense wall: at Ø 81.60 the circumference is 256.35 mm. 116 ridges, 1.1 mm wide
# at the root, leave a 1.11 mm gap (2.21 mm pitch) — a filled wall that still
# prints cleanly on a 0.4 mm nozzle (~2.75 line widths per ridge, equal gaps).
N_RIDGES_DEFAULT = 116
RIDGE_W_DEFAULT = 1.1    # ridge width at the root, mm
# Leading (insertion) end of each ridge, as a fraction of ridge length.
# Tip radius goes from the full bite down to the plug body at the free end.
RIDGE_TAPER_DEFAULT = 0.20
RIDGE_MAX_OVERHANG_DEG = 45.0  # no ridge face steeper than this from vertical
PLUG_H_DEFAULT = 12.0    # how far the plug goes into the tube
FLANGE_T = 1.4           # thin mid / top flange (gap between stacked tubes)
FLANGE_OVER = 0.0        # 0 = flange matches tube OD; negative = a bit smaller
FLOOR = 2.4              # bottom floor thickness
WALL = 2.4               # plug wall (inside the tube)
CH = 0.40                # short 45° lip on the smooth body at the plug mouth
CH_DEG = 45.0            # max overhang from vertical (printable, no supports)
NSEG = 96
TEXT_CAP = 4.5
TEXT_DEPTH = 0.5
LABEL_MARGIN = 1.0   # glyphs stay at least this far inside the labeled face
FIT_GAP = 6.0        # space between fit-test rings (must be >= 5 mm)
FIT_FLANGE_H = 2.0
LAND_T = 2.0         # bed-face label land on connector / top
CAP_EM = 0.72906
EDGE = 0.8
LID_GRIPS = 8
LID_TOP = 2.6
LID_WALL = 2.6
# Lid grips (v3.4): teardrop/U divots in the upper outer edge (default),
# or an outside-only diamond knurl band. Style inspired by the scooped cap
# on MakerWorld "Twist Lock Container" (William B-P); mesh not copied.
LID_GRIP_DEFAULT = "divots"
LID_DIVOT_N_DEFAULT = 8
LID_DIVOT_DEPTH_DEFAULT = 1.8    # radial inset, mm; never cuts through the wall
LID_DIVOT_W_DEFAULT = 12.0       # width of the scoop at the top edge, mm
LID_DIVOT_H_DEFAULT = 10.0       # how far the scoop runs down the wall, mm
LID_DIVOT_EDGE_DEFAULT = 0.6     # extra rounding of the cut lip, mm
LID_KNURL_DEPTH_DEFAULT = 0.55   # radial indent of the diamond knurl, mm
LID_KNURL_PITCH_DEFAULT = 3.0    # diamond spacing, mm
# Kept so older planner keys don't crash if passed through:
LID_RIB_W_DEFAULT = 20.0
LID_RIB_PROUD_DEFAULT = 0.0
LID_RIB_FILLET_DEFAULT = 1.5
LID_RIB_CORNER_DEFAULT = 2.0
LID_RIB_EDGE_DEFAULT = 1.6
LID_RIM_FILLET = 1.6          # rounded open rim (outer + inner)
LID_BED_CH = 1.5              # printable chamfer on the bed-face (top) perimeter, mm
LID_BED_DEG = 50.0
NECK = 3.0

# Screw thread: parameters reimplemented from a documented MakerWorld design,
# not their mesh. Source: Customizable Labelled Jar by Eladisimo
# https://makerworld.com/en/models/3442826-customizable-labelled-jar
# License (designer): personal, non-commercial use only.
# Page text: "2-turn trapezoid thread (45° flanks, 10 mm long, 0.2 mm
# clearance on every face)". Pitch = 10 / 2 = 5.0 mm. Single start implied.
# Thread depth and lead-in length were not stated; 1.3 mm depth and a 1.0 mm
# chamfered start are retained so the profile stays printable without supports.
PITCH = 5.0
THREAD_CLR = 0.20
THREAD_DEPTH = 1.3
THREAD_FLANK = 45.0
THREAD_TURNS = 2.0
THREAD_CH = 1.0
THREAD_SOURCE = {
    "name": "Customizable Labelled Jar (Eladisimo)",
    "url": "https://makerworld.com/en/models/3442826-customizable-labelled-jar",
    "license": "Personal, non-commercial use only (designer statement)",
    "pitch": 5.0,
    "turns": 2.0,
    "length_mm": 10.0,
    "flank_deg": 45.0,
    "profile": "trapezoid",
    "clearance_mm": 0.20,
    "starts": 1,
    "depth_mm": 1.3,       # not stated on the model page; retained
    "lead_in_mm": 1.0,     # not quantified on the model page; retained
}
THREAD_PREVIOUS = {  # v3.1–v3.3 FDM jar recipe, for the explainer
    "pitch": 3.0, "turns": 3.0, "length_mm": 9.0, "flank_deg": 45.0,
    "profile": "trapezoid", "clearance_mm": 0.45, "starts": 1,
    "depth_mm": 1.3, "lead_in_mm": 1.0,
}
RIDGE_STEPS = [0.30, 0.45, 0.60, 0.75]
FIT_PLUG_H = 10.0        # short test plugs

PRESETS = {
    "measured": {"label": "Measured (89 / 82)", "od": 89.0, "id": 82.0, "height": 60.0},
    "elegoo":   {"label": "Elegoo cardboard", "od": 95.5, "id": 89.0, "height": 60.0},
    "bambu":    {"label": "Bambu / SUNLU", "od": 87.5, "id": 82.6, "height": 60.0},
    "core90":   {"label": "90 × 4.5 mm core", "od": 90.0, "id": 81.0, "height": 60.0},
}

# ------------------------------------------------------------------ helpers
def union(ms):
    ms = [m for m in ms if m is not None and not m.is_empty()]
    if not ms:
        return Manifold()
    return ms[0] if len(ms) == 1 else Manifold.batch_boolean(ms, OpType.Add)

def circle_cs(r, n=NSEG):
    return CrossSection.circle(max(r, 0.05), n)

def ring_cs(r_out, r_in, n=NSEG):
    r_out, r_in = float(r_out), float(r_in)
    if r_in <= 0.05:
        return circle_cs(r_out, n)
    if r_out - r_in < 0.05:
        r_out = r_in + 0.05
    return circle_cs(r_out, n) - circle_cs(r_in, n)

def cyl(r, h, n=NSEG):
    return circle_cs(r, n).extrude(float(h))

def tube(r_out, r_in, h, n=NSEG):
    return ring_cs(r_out, r_in, n).extrude(float(h))

def chamfer_run(rise, deg=CH_DEG):
    return float(rise) / math.tan(math.radians(deg))

def clean_manifold(m, min_vol=1.0):
    """Rebuild from triangles, drop zero-volume boolean slivers, stay watertight."""
    if m is None or m.is_empty():
        return m
    c = Manifold(m.to_mesh())
    if c.is_empty() and not m.is_empty():
        c = m
    try:
        parts = [x for x in c.decompose() if (not x.is_empty()) and x.volume() >= min_vol]
    except Exception:
        return c
    if not parts:
        return c
    return parts[0] if len(parts) == 1 else union(parts)

def to_tm(m):
    import trimesh
    m = clean_manifold(m)
    mm = m.to_mesh()
    return trimesh.Trimesh(np.array(mm.vert_properties)[:, :3], np.array(mm.tri_verts), process=False)

def write_stl(m, path):
    tm = to_tm(m)
    tm.update_faces(tm.unique_faces())
    tm.remove_unreferenced_vertices()
    tm.export(path)
    return tm

# ------------------------------------------------------------------ text
_GLYPHS = json.load(open(os.path.join(HERE, "glyphs.json")))

def text_cs(s, cap=TEXT_CAP):
    em = cap / CAP_EM
    contours, x = [], 0.0
    for ch in s:
        if ch not in _GLYPHS:
            ch = ch.upper()
        if ch not in _GLYPHS:
            x += 0.4 * em
            continue
        g = _GLYPHS[ch]
        for poly in g["polys"]:
            pts = np.array(poly, float) * em
            pts[:, 0] += x
            contours.append(pts)
        x += g["adv"] * em
    if not contours:
        return CrossSection.circle(0.2, 8), x
    return CrossSection(contours, FillRule.EvenOdd), x

def text_body(s, cap=TEXT_CAP, depth=TEXT_DEPTH):
    cs, w = text_cs(s, cap)
    return cs.extrude(depth), w, cap

def text_on_top(s, x0, y0, z_top, cap=TEXT_CAP, depth=TEXT_DEPTH, angle=0):
    body, w, h = text_body(s, cap, depth)
    if angle:
        body = body.rotate((0, 0, angle))
    body = body.mirror((0, 0, 1)).mirror((1, 0, 0))
    bb = body.bounding_box()
    x0 = x0 - (bb[0] + bb[3]) / 2
    y0 = y0 - (bb[1] + bb[4]) / 2
    return body.translate((x0, y0, z_top + 0.05))

def text_on_bed(s, x0, y0, cap=TEXT_CAP, depth=TEXT_DEPTH, angle=0):
    """Deboss cutter for the bed face. X-mirrored so the letters read
    correctly after the part is flipped off the plate (180° around X)."""
    body, w, h = text_body(s, cap, depth + 0.1)
    body = body.mirror((1, 0, 0))
    if angle:
        body = body.rotate((0, 0, angle))
    bb = body.bounding_box()
    x0 = x0 - (bb[0] + bb[3]) / 2
    y0 = y0 - (bb[1] + bb[4]) / 2
    return body.translate((x0, y0, -0.05))

# ------------------------------------------------------------------ glyph-in-face check
class GlyphFaceError(Exception):
    pass

def _glyph_polys_local(s, cap):
    em = cap / CAP_EM
    contours, x = [], 0.0
    for ch in s:
        if ch not in _GLYPHS:
            ch = ch.upper()
        if ch not in _GLYPHS:
            x += 0.4 * em
            continue
        g = _GLYPHS[ch]
        for poly in g["polys"]:
            pts = np.array(poly, float) * em
            pts[:, 0] += x
            contours.append(pts)
        x += g["adv"] * em
    return contours, x

def _transform_glyph_polys(polys, angle_deg, cx, cy, mirror_x=True):
    """Match text_on_bed: optional X-mirror, Z-rotation, then bbox-center at (cx, cy)."""
    out = []
    for p in polys:
        q = np.array(p, float)
        if mirror_x:
            q[:, 0] *= -1.0
        if angle_deg:
            a = math.radians(angle_deg)
            ca, sa = math.cos(a), math.sin(a)
            x, y = q[:, 0], q[:, 1]
            q = np.column_stack((ca * x - sa * y, sa * x + ca * y))
        out.append(q)
    if not out:
        return out
    allp = np.vstack(out)
    mid = 0.5 * (allp.min(0) + allp.max(0))
    shift = np.array([cx, cy], float) - mid
    return [q + shift for q in out]

def _sample_polys(polys, n_edge=5):
    pts = []
    for poly in polys:
        if len(poly) == 0:
            continue
        pts.append(poly)
        if len(poly) >= 2:
            for i in range(len(poly)):
                a, b = poly[i], poly[(i + 1) % len(poly)]
                for t in np.linspace(0, 1, n_edge + 2)[1:-1]:
                    pts.append((a + t * (b - a)).reshape(1, 2))
    return np.vstack(pts) if pts else np.zeros((0, 2))

def glyph_points_bed(s, cap, angle, cx, cy, mirror_x=True):
    polys, _ = _glyph_polys_local(s, cap)
    return _sample_polys(_transform_glyph_polys(polys, angle, cx, cy, mirror_x=mirror_x))

def assert_glyphs_in_annulus(pts, r_in, r_out, margin=LABEL_MARGIN, name="label"):
    if len(pts) == 0:
        raise GlyphFaceError(f"{name}: no glyph points")
    r = np.hypot(pts[:, 0], pts[:, 1])
    lo, hi = r_in + margin, r_out - margin
    bad = (r < lo - 1e-6) | (r > hi + 1e-6)
    if np.any(bad):
        raise GlyphFaceError(
            f"{name}: glyphs leave the face (r={float(r.min()):.3f}..{float(r.max()):.3f}, "
            f"allowed {lo:.3f}..{hi:.3f}, {int(bad.sum())} samples outside, "
            f"margin {margin:.2f} mm)"
        )
    return True

def assert_glyphs_in_disc(pts, r_out, margin=LABEL_MARGIN, name="label"):
    if len(pts) == 0:
        raise GlyphFaceError(f"{name}: no glyph points")
    r = np.hypot(pts[:, 0], pts[:, 1])
    hi = r_out - margin
    bad = r > hi + 1e-6
    if np.any(bad):
        raise GlyphFaceError(
            f"{name}: glyphs leave the disc (rmax={float(r.max()):.3f}, "
            f"allowed <= {hi:.3f}, {int(bad.sum())} samples outside, "
            f"margin {margin:.2f} mm)"
        )
    return True

def fit_label_in_annulus(s, r_in, r_out, margin=LABEL_MARGIN, prefer_cap=3.6, min_cap=2.2,
                         angle=0.0, depth=TEXT_DEPTH, name="label"):
    """X-mirrored bed label, fully inside an annulus with `margin` mm clearance.
    angle=0 places the string on a south chord (center at (0, -r_mid))."""
    safe_in, safe_out = r_in + margin, r_out - margin
    if safe_out - safe_in < min_cap - 1e-6:
        raise GlyphFaceError(
            f"{name}: annulus too narrow for a {min_cap:.2f} mm cap with "
            f"{margin:.2f} mm margin (face r={r_in:.2f}..{r_out:.2f})"
        )
    caps = []
    c = prefer_cap
    while c >= min_cap - 1e-9:
        caps.append(round(c, 3))
        c -= 0.15
    if caps[-1] > min_cap + 1e-9:
        caps.append(min_cap)
    last_err = None
    for cap in caps:
        mid0 = 0.5 * (safe_in + safe_out)
        for dr in (0.0, -0.2, 0.2, -0.4, 0.4, -0.6, 0.6, -0.8, 0.8, -1.0, 1.0, -1.2, 1.2):
            r_mid = mid0 + dr
            if r_mid - cap / 2 < safe_in - 1e-6 or r_mid + cap / 2 > safe_out + 1e-6:
                continue
            cx, cy = 0.0, -r_mid
            if angle:
                a = math.radians(angle)
                ca, sa = math.cos(a), math.sin(a)
                cx, cy = ca * cx - sa * cy, sa * cx + ca * cy
            pts = glyph_points_bed(s, cap, angle, cx, cy, mirror_x=True)
            try:
                assert_glyphs_in_annulus(pts, r_in, r_out, margin=margin, name=name)
            except GlyphFaceError as e:
                last_err = e
                continue
            cutter = text_on_bed(s, cx, cy, cap=cap, depth=depth, angle=angle)
            return cutter, cap, (cx, cy), pts
    raise GlyphFaceError(str(last_err) if last_err else f"{name}: could not place {s!r}")

def fit_label_in_disc(s, r_out, cx, cy, margin=LABEL_MARGIN, cap=3.6, min_cap=2.2,
                      angle=0.0, depth=TEXT_DEPTH, name="label"):
    last = None
    c = cap
    while c >= min_cap - 1e-9:
        pts = glyph_points_bed(s, c, angle, cx, cy, mirror_x=True)
        try:
            assert_glyphs_in_disc(pts, r_out, margin=margin, name=name)
            cutter = text_on_bed(s, cx, cy, cap=c, depth=depth, angle=angle)
            return cutter, c, (cx, cy), pts
        except GlyphFaceError as e:
            last = e
            c = round(c - 0.15, 3)
    raise GlyphFaceError(str(last) if last else f"{name}: could not place {s!r}")

def _bed_outer_after_chamfer(r):
    return float(r) - chamfer_run(EDGE)

def widen_annulus_until_label_fits(s, r_in, r_out, prefer_cap=3.6, min_cap=2.4,
                                   max_inward=8.0, angle=0.0, depth=0.5, name="label"):
    """If the stock annulus is too tight, extend it inward (lower r_in) until the label fits."""
    last = None
    r_used = r_in
    for extra in (0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0):
        if extra > max_inward + 1e-9:
            break
        r_used = r_in - extra
        if r_used < 4.0:
            break
        try:
            cutter, cap, pos, pts = fit_label_in_annulus(
                s, r_used, r_out, margin=LABEL_MARGIN, prefer_cap=prefer_cap,
                min_cap=min_cap, angle=angle, depth=depth, name=name,
            )
            return cutter, cap, pos, pts, r_used
        except GlyphFaceError as e:
            last = e
    raise GlyphFaceError(str(last) if last else f"{name}: even a widened land cannot hold {s!r}")

def _text_on_outer_wall(s, r, z, cap=3.6, depth=0.6):
    body, w, h = text_body(s, cap, depth + 0.15)
    m = body.rotate((90, 0, 0))
    bb = m.bounding_box()
    cx = (bb[0] + bb[3]) / 2
    cz = (bb[2] + bb[5]) / 2
    m = m.translate((-cx, r + 0.05 - bb[4], z - cz))
    return m

# ------------------------------------------------------------------ params
def defaults(overrides=None):
    p = dict(
        od=OD_DEFAULT, id=ID_DEFAULT, height=H_DEFAULT,
        clearance=CLR_DEFAULT, ridge=RIDGE_DEFAULT,
        n_ridges=N_RIDGES_DEFAULT, ridge_w=RIDGE_W_DEFAULT,
        ridge_taper=RIDGE_TAPER_DEFAULT,
        plug=PLUG_H_DEFAULT, flange_t=FLANGE_T, flange_over=FLANGE_OVER,
        thread_clr=THREAD_CLR, pitch=PITCH,
        lid_grip=LID_GRIP_DEFAULT,
        lid_divot_n=LID_DIVOT_N_DEFAULT,
        lid_divot_depth=LID_DIVOT_DEPTH_DEFAULT,
        lid_divot_w=LID_DIVOT_W_DEFAULT,
        lid_divot_h=LID_DIVOT_H_DEFAULT,
        lid_knurl_depth=LID_KNURL_DEPTH_DEFAULT,
        lid_knurl_pitch=LID_KNURL_PITCH_DEFAULT,
        lid_rib_w=LID_RIB_W_DEFAULT,
        lid_rib_proud=LID_RIB_PROUD_DEFAULT,
        lid_rib_fillet=LID_RIB_FILLET_DEFAULT,
        lid_rib_corner=LID_RIB_CORNER_DEFAULT,
        lid_rib_edge=LID_RIB_EDGE_DEFAULT,
    )
    if overrides:
        p.update(overrides)
    for k in ("od", "id", "height", "clearance", "ridge", "ridge_w",
              "ridge_taper",
              "plug", "flange_t", "flange_over", "thread_clr", "pitch",
              "lid_divot_depth", "lid_divot_w", "lid_divot_h",
              "lid_knurl_depth", "lid_knurl_pitch",
              "lid_rib_w", "lid_rib_proud", "lid_rib_fillet",
              "lid_rib_corner", "lid_rib_edge"):
        p[k] = float(p[k])
    p["n_ridges"] = int(p["n_ridges"])
    p["lid_divot_n"] = int(p["lid_divot_n"])
    style = str(p.get("lid_grip", LID_GRIP_DEFAULT)).strip().lower()
    p["lid_grip"] = "knurl" if style == "knurl" else "divots"
    p["ridge_taper"] = max(0.0, min(0.80, float(p["ridge_taper"])))
    return p

def geom(p):
    """Radii for a ridged plug that goes INTO the tube ID.

    The smooth plug body is smaller than the ID by `clearance` (the buffer),
    so the bottom will slide in. Ridge tips reach past the ID by exactly
    `ridge` (the bite) and touch the cardboard. Tips are clamped so they
    never reach the flange rim or the tube OD.
    """
    r_id = p["id"] / 2.0
    r_od = p["od"] / 2.0
    # flange matches the OD, or is a bit smaller if flange_over is negative
    r_flange = r_od + p["flange_over"]
    if r_flange > r_od + 1e-6:
        r_flange = r_od  # never larger than the tube OD
    r_smooth = r_id - p["clearance"]          # buffer: plug body stays inside the ID
    # tips sit past the ID by exactly the bite — not clearance + bite
    r_ridge = r_id + p["ridge"]
    # stay inside the plug footprint + bite, and inside the OD / flange
    r_max = min(r_od, r_flange) - 0.2
    if r_ridge > r_max:
        r_ridge = r_max
    # never let a ridge start outside the plug body
    if r_ridge < r_smooth + 0.05:
        r_ridge = r_smooth + 0.05
    r_inner = max(2.0, r_smooth - WALL)       # smooth bore
    return dict(r_id=r_id, r_od=r_od, r_smooth=r_smooth, r_ridge=r_ridge,
                r_inner=r_inner, r_flange=r_flange)

# ------------------------------------------------------------------ outer crush ridges
def ridge_taper_length(length, proud, taper_frac):
    """Lead-in length at the free end: `taper_frac` of the ridge, but never
    steeper than RIDGE_MAX_OVERHANG_DEG from vertical (so a 0% request still
    gets a 45° end chamfer and there is no flat proud ledge)."""
    length = float(length)
    proud = max(0.0, float(proud))
    frac = max(0.0, min(0.80, float(taper_frac)))
    min_for_angle = 0.0
    if proud > 1e-6:
        min_for_angle = proud / math.tan(math.radians(RIDGE_MAX_OVERHANG_DEG))
    taper_len = max(length * frac, min_for_angle)
    # leave a short full-bite run so the ring still has crush length
    return min(taper_len, max(0.0, length - 0.6))


def _outer_ridge(r_smooth, r_ridge, z0, z1, ridge_w, tip_at="up", taper_frac=RIDGE_TAPER_DEFAULT):
    """One ridge in +X, on the OUTER face, pointing away from the axis.

    The leading `taper_frac` of the ridge (the insertion / free end) tapers
    inward: tip radius goes from the full bite down to the plug body at the
    free end. The ramp is at most 45° from vertical, so it is self-supporting
    when the plug prints flange-down (taper at +Z) and a legal overhang when
    the plug prints mouth-down (taper at the bed, widening upward).
    """
    half_b = max(0.25, ridge_w / 2.0)
    half_t = max(0.30, ridge_w * 0.32)
    if tip_at == "up":
        z_root, z_tip = z0, z1
    else:
        z_root, z_tip = z1, z0
    length = abs(z_tip - z_root)
    proud = max(0.0, r_ridge - r_smooth)
    taper_len = ridge_taper_length(length, proud, taper_frac)
    sign = 1.0 if z_tip > z_root else -1.0
    z_full = z_tip - sign * taper_len

    def quad(r0, w0, r1, w1, z):
        return [(r0, w0, z), (r0, -w0, z), (r1, -w1, z), (r1, w1, z)]

    pts = []
    # root slightly into the wall so the union is solid
    pts += quad(r_smooth - 0.20, half_b, r_ridge, half_t, z_root)
    if abs(z_full - z_root) > 0.12:
        pts += quad(r_smooth - 0.20, half_b, r_ridge, half_t, z_full)
    # free end: tip radius = plug body. No proud flat ledge.
    pts += quad(r_smooth - 0.20, half_b * 0.80, r_smooth, max(0.10, half_t * 0.12), z_tip)
    return Manifold.hull_points(np.array(pts, float))

def outer_ridges(r_smooth, r_ridge, z0, z1, n, ridge_w, tip_at="up",
                 taper_frac=RIDGE_TAPER_DEFAULT):
    rib0 = _outer_ridge(r_smooth, r_ridge, z0, z1, ridge_w, tip_at=tip_at,
                        taper_frac=taper_frac)
    return union([rib0.rotate((0, 0, 360.0 * i / n)) for i in range(n)])

def mouth_chamfer(g, z_tip, free_end="up"):
    """Short 45° outer lip on the smooth body at the plug mouth.

    The 20% ridge lead-in is the main insertion taper; this only breaks the
    sharp body edge between ridges. 45° from vertical, printable without
    supports in both flange-down and mouth-down orientations.
    """
    run = CH  # 45°: radial run equals height
    cut_h = CH + 0.08
    r_big = g["r_ridge"] + 4.0
    if free_end == "up":
        cone = Manifold.cylinder(cut_h, g["r_smooth"] + 0.02, g["r_smooth"] - run, NSEG)
        cut = cyl(r_big, cut_h) - cone
        return cut.translate((0, 0, z_tip - CH))
    else:
        cone = Manifold.cylinder(cut_h, g["r_smooth"] - run, g["r_smooth"] + 0.02, NSEG)
        cut = cyl(r_big, cut_h) - cone
        return cut.translate((0, 0, z_tip - 0.04))

def ridged_plug(g, p, z0, h, free_end="up"):
    """Open ridged plug from z0 to z0+h. Inner face is smooth."""
    body = tube(g["r_smooth"], g["r_inner"], h).translate((0, 0, z0))
    z_tip = z0 + h if free_end == "up" else z0
    body = body - mouth_chamfer(g, z_tip, free_end=free_end)
    # Ridges run the full plug height. The lead-in lives in the last
    # taper_frac of that length. The root end is buried into the flange
    # (or floor) so there is no floating downward ledge at the start of
    # the ridge. The free end is inset a hair so it stays inside the body.
    inset_tip = 0.08
    bury = 0.25
    if free_end == "up":
        z_rib0, z_rib1 = z0 - bury, z0 + h - inset_tip
    else:
        z_rib0, z_rib1 = z0 + inset_tip, z0 + h + bury
    ribs = outer_ridges(g["r_smooth"], g["r_ridge"], z_rib0, z_rib1,
                        p["n_ridges"], p["ridge_w"], tip_at=free_end,
                        taper_frac=p.get("ridge_taper", RIDGE_TAPER_DEFAULT))
    # Do not cut the ridges with the body-lip chamfer — they already taper
    # to the plug body at <= 45° from vertical.
    return union([body, ribs])

def thin_flange(g, z0, t):
    """Open thin flange that sits on the cardboard rim."""
    return tube(g["r_flange"], g["r_inner"], t).translate((0, 0, z0))

def bed_label_land(g, labels, name="part"):
    """Inward ring on the bed for parts that print on a chamfered plug mouth.

    The mouth itself is only ~1 mm of sloped plastic, so labels go on a short
    flat land inside the bore. When you flip the part off the plate, the text
    reads correctly.
    """
    r_out = g["r_inner"]  # land meets the plug bore
    # widen inward until every label fits with a 1 mm margin
    r_in = r_out
    placed = []
    n = max(1, len(labels))
    for i, lab in enumerate(labels):
        ang = 180.0 * i  # opposite sides
        cutter, cap, pos, pts, r_used = widen_annulus_until_label_fits(
            lab, r_in if i == 0 else r_in, r_out, prefer_cap=3.2, min_cap=2.4,
            max_inward=10.0, angle=ang, depth=0.5, name=f"{name}:{lab}",
        )
        r_in = min(r_in, r_used)
        placed.append((lab, cutter, cap, pos))
    # re-place every label in the final (widest) land so margins stay honest
    cutters = []
    for i, lab in enumerate(labels):
        ang = 180.0 * i
        cutter, cap, pos, pts = fit_label_in_annulus(
            lab, r_in, r_out, margin=LABEL_MARGIN, prefer_cap=3.2, min_cap=2.4,
            angle=ang, depth=0.5, name=f"{name}:{lab}",
        )
        cutters.append(cutter)
    land = tube(r_out + 0.4, r_in, LAND_T)  # +0.4 overlaps the plug wall
    return land, union(cutters) if len(cutters) > 1 else cutters[0]

def bed_chamfer_disc(r, h):
    """Solid disc with a small printable outer chamfer on the bed."""
    body = cyl(r, h)
    run = chamfer_run(EDGE)
    body = body - (cyl(r + 1, EDGE + 0.05)
                   - Manifold.cylinder(EDGE + 0.05, r - run, r + 0.02, NSEG))
    return body

# ------------------------------------------------------------------ threads (same recipe as v2)
def _profile_pts(r_root, r_crest, pitch, z, add=0.0):
    rise = (r_crest - r_root)
    run = rise / math.tan(math.radians(THREAD_FLANK))
    flat = max(0.25, pitch - 2 * run)
    zc = z
    z0 = zc - flat / 2 - run
    z1 = zc - flat / 2
    z2 = zc + flat / 2
    z3 = zc + flat / 2 + run
    r0, r1 = r_root + add, r_crest + add
    return [(r0, z0), (r1, z1), (r1, z2), (r0, z3)]

def helix_thread(r_root, r_crest, z0, z1, pitch, starts=1, add=0.0, seg_per_turn=36):
    r_root, r_crest = float(r_root), float(r_crest)
    length = z1 - z0
    if length <= 0.4:
        return Manifold()
    turns = length / pitch
    nseg = max(12, int(seg_per_turn * turns) + 1)
    hulls = []
    for i in range(nseg):
        t0 = i / nseg
        t1 = (i + 1) / nseg
        a0, a1 = t0 * turns * 360.0, t1 * turns * 360.0
        zc0 = z0 + t0 * length
        zc1 = z0 + t1 * length
        def ring_pts(ang, zc):
            prof = _profile_pts(r_root, r_crest, pitch, zc, add=add)
            ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            return [(r * ca, r * sa, z) for r, z in prof]
        pts = np.array(ring_pts(a0, zc0) + ring_pts(a1, zc1), float)
        hulls.append(Manifold.hull_points(pts))
    thread = union(hulls)
    clip = cyl(r_crest + 2.0, (z1 - z0) + 0.02).translate((0, 0, z0 - 0.01))
    return thread ^ clip

def male_thread(r_maj, z0, h, pitch=PITCH, r_bore=None):
    r_crest = r_maj
    r_root = r_maj - THREAD_DEPTH
    if r_bore is None:
        r_bore = r_root - WALL
    r_bore = max(2.0, min(r_bore, r_root - 1.2))
    z1 = z0 + h
    core = tube(r_root, r_bore, h).translate((0, 0, z0))
    th = helix_thread(r_root, r_crest, z0, z1, pitch)
    cut = Manifold.cylinder(THREAD_CH + 0.25, r_root - 0.02, r_crest + 0.25, NSEG)
    cut = cut.translate((0, 0, z1 - THREAD_CH))
    return union([core, th - cut])

def female_cutter(r_maj, z0, h, pitch, radial_clr):
    r_crest = r_maj + radial_clr
    r_root = r_maj - THREAD_DEPTH + radial_clr
    z1 = z0 + h
    th = helix_thread(r_root, r_crest, z0 - 0.2, z1 + 0.2, pitch, add=0.02)
    bore = cyl(r_root, h + 0.6).translate((0, 0, z0 - 0.3))
    mouth = Manifold.cylinder(THREAD_CH + 0.3, r_crest + 0.4, r_root, NSEG)
    mouth = mouth.translate((0, 0, z0 - 0.05))
    return union([th, bore, mouth])

def thread_r(g):
    """Male major radius chosen so the lid OD lands close to the flange OD."""
    return g["r_flange"] - 2.6 - THREAD_CLR

def thread_h(p):
    return p["pitch"] * THREAD_TURNS

def lid_r_out(p, g=None):
    """Finished outer radius of the lid wall (not including grip proud)."""
    if g is None:
        g = geom(p)
    return thread_r(g) + p["thread_clr"] + LID_WALL

def lid_z_top(p):
    """Print-orientation height of the lid (open rim), including the rounded lip."""
    return LID_TOP + thread_h(p) + 1.0 + LID_RIM_FILLET

def lid_r_bound(p, g=None):
    """Bounding radius of the lid (divots and knurl are cut inward)."""
    return lid_r_out(p, g)

def outer_corner_chamfer(r_out, z_corner, run, upward=True):
    """Small 45° chamfer on a circular outer corner, for softening a flange lip.
    upward=True: the corner is the TOP outer edge (at z_corner, cutting downward).
    upward=False: the corner is the BOTTOM outer edge (at z_corner, cutting upward).
    """
    run = float(run)
    h = run + 0.05
    if upward:
        cone = Manifold.cylinder(h, r_out + 0.02, r_out - run, NSEG)
        cut = cyl(r_out + 2.0, h) - cone
        return cut.translate((0, 0, z_corner - run))
    cone = Manifold.cylinder(h, r_out - run, r_out + 0.02, NSEG)
    cut = cyl(r_out + 2.0, h) - cone
    return cut.translate((0, 0, z_corner - 0.02))

# ------------------------------------------------------------------ parts
def make_bottom(p):
    """Flat-floor cup: disc + flange under the tube + ridged plug going in.
    Print floor-down. Interior floor and plug bore stay smooth."""
    g = geom(p)
    h = p["plug"]
    floor = bed_chamfer_disc(g["r_flange"], FLOOR)
    # soften the exposed top outer lip (the tube still sits on the flat annulus)
    floor = floor - outer_corner_chamfer(g["r_flange"], FLOOR, 0.7, upward=True)
    plug = ridged_plug(g, p, FLOOR, h, free_end="up")
    body = union([floor, plug])
    # labels on the bed face, X-mirrored, 1 mm inside the chamfered rim
    r_out_bed = _bed_outer_after_chamfer(g["r_flange"])
    r_t = max(10.0, r_out_bed - 8.0)
    c1, _, _, _ = fit_label_in_disc("BASE", r_out_bed, r_t, 0, cap=3.6, angle=90,
                                    depth=0.5, name="bottom:BASE")
    c2, _, _, _ = fit_label_in_disc(f"{p['id']:.0f}", r_out_bed, -r_t, 0, cap=3.6, angle=-90,
                                    depth=0.5, name="bottom:ID")
    return body - c1 - c2

def make_connector(p):
    """Open coupler: ridged plug down, thin mid flange, ridged plug up.
    Print standing, lower plug on the bed (mouth chamfer widens upward — no supports).
    The flange is the only plastic between two stacked tube ends."""
    g = geom(p)
    h = p["plug"]
    t = p["flange_t"]
    bot = ridged_plug(g, p, 0.0, h, free_end="down")
    fl = thin_flange(g, h, t)
    # tiny outer-edge chamfer on the flange underside so the overhang starts cleanly;
    # the seat on the cardboard rim stays mostly flat.
    run = min(0.7, t * 0.45)
    z_u = h
    under = (cyl(g["r_flange"] + 1, run + 0.05)
             - Manifold.cylinder(run + 0.05, g["r_flange"] - run, g["r_flange"] + 0.02, NSEG))
    fl = fl - under.translate((0, 0, z_u - 0.02))
    fl = fl - outer_corner_chamfer(g["r_flange"], h + t, min(0.45, t * 0.32), upward=True)
    top = ridged_plug(g, p, h + t, h, free_end="up")
    body = union([bot, fl, top])
    # labels on an inward land on the bed-facing mouth (the face that sits on the plate)
    land, cutters = bed_label_land(g, ["JOIN", f"{p['id']:.0f}"], name="connector")
    return union([body, land]) - cutters

def make_top(p):
    """Ridged plug (into the tube) + thin flange on the rim + open male thread.
    Print plug-down (mouth on the bed), threads up. No supports."""
    g = geom(p)
    h = p["plug"]
    t = p["flange_t"]
    plug = ridged_plug(g, p, 0.0, h, free_end="down")
    fl = thin_flange(g, h, t)
    run = min(0.7, t * 0.45)
    under = (cyl(g["r_flange"] + 1, run + 0.05)
             - Manifold.cylinder(run + 0.05, g["r_flange"] - run, g["r_flange"] + 0.02, NSEG))
    fl = fl - under.translate((0, 0, h - 0.02))
    fl = fl - outer_corner_chamfer(g["r_flange"], h + t, min(0.45, t * 0.32), upward=True)
    r_maj = thread_r(g)
    th_h = thread_h(p)
    r_root = r_maj - THREAD_DEPTH
    r_bore = g["r_inner"]
    # neck sits on the flange, same bore as the plug so the can stays open
    neck = tube(max(r_root, g["r_smooth"]), r_bore, NECK).translate((0, 0, h + t))
    th = male_thread(r_maj, h + t + NECK, th_h, p["pitch"], r_bore=r_bore)
    body = union([plug, fl, neck, th])
    land, cutters = bed_label_land(g, ["TOP", f"{p['id']:.0f}"], name="top")
    return union([body, land]) - cutters

def _arc_pts(cx, cy, rad, a0, a1, n=12):
    return [(cx + rad * math.cos(a0 + (a1 - a0) * i / n),
             cy + rad * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]

def _lid_body_cs(r_out, z_top, run, bed_ch, rim_f):
    """Meridional profile (x=r, y=z) of the solid lid before hollowing: flat bed
    face, printable outer chamfer, vertical wall, quarter-round open rim."""
    pts = [(0.0, 0.0), (r_out - run, 0.0), (r_out, bed_ch), (r_out, z_top - rim_f)]
    pts += _arc_pts(r_out - rim_f, z_top - rim_f, rim_f, 0.0, math.pi / 2, 12)
    pts += [(0.0, z_top)]
    return CrossSection([pts])

def _teardrop_divot_cutter(r_out, depth, width, height, edge=0.6):
    """One teardrop/U scoop on +X, open at the bed face (z=0).

    A large sphere at the top edge hulls to a smaller sphere lower on the
    wall, so the cut is wide and rounded at the crown and tapers to a
    rounded point — the scooped cap silhouette from the reference photo.
    The cutter is clipped so it cannot reach the lid bore.
    """
    depth = max(0.4, float(depth))
    width = max(4.0, float(width))
    height = max(4.0, float(height))
    edge = max(0.0, float(edge))
    # Remaining wall must stay at least 0.85 mm.
    depth = min(depth, LID_WALL - 0.85)
    # Sphere radius that makes a chord of `width` at inset `depth`.
    R = ( (width / 2.0) ** 2 + depth ** 2 ) / (2.0 * depth)
    cx = r_out - depth + R
    s_top = Manifold.sphere(R, 28).translate((cx, 0.0, 0.0))
    r_bot = max(0.8, min(2.4, width * 0.16, depth + 0.4))
    depth_bot = depth * 0.82
    cx_bot = r_out - depth_bot + r_bot
    z_bot = max(r_bot + 1.0, height - r_bot)
    s_bot = Manifold.sphere(r_bot, 20).translate((cx_bot, 0.0, z_bot))
    cutter = Manifold.batch_hull([s_top, s_bot])
    if edge > 0.05:
        cutter = cutter.minkowski_sum(Manifold.sphere(edge, 12))
    # Keep the cut on the outside of the wall only.
    r_safe = r_out - depth - edge - 0.08
    z_hi = z_bot + r_bot + edge + 1.0
    ring = tube(r_out + R + edge + 8.0, max(1.0, r_safe), z_hi + 6.0)
    ring = ring.translate((0, 0, -6.0))
    return cutter ^ ring


def _divot_cutters(r_out, n, depth, width, height, edge=0.6):
    n = max(3, int(n))
    one = _teardrop_divot_cutter(r_out, depth, width, height, edge=edge)
    return union([one.rotate((0, 0, 360.0 * i / n)) for i in range(n)])


def _diamond_knurl_cutter(r_out, z0, z1, depth, pitch):
    """Outside-only diamond knurl: a lattice of rounded diamond dents.

    Cutters live outside r_out - depth, so the bore and the inner thread
    are never touched.
    """
    depth = max(0.25, min(float(depth), LID_WALL - 0.9))
    pitch = max(1.6, float(pitch))
    s = pitch / 2.0  # half-diagonal of one diamond on the surface
    n_th = max(16, int(round(2.0 * math.pi * r_out / pitch)))
    dth = 360.0 / n_th
    # One diamond: octahedron with an inward tip and an outward tip.
    pts = np.array([
        [r_out + depth + 0.4, 0.0, 0.0],
        [r_out - depth,       0.0, 0.0],
        [r_out,  s, 0.0],
        [r_out, -s, 0.0],
        [r_out, 0.0,  s],
        [r_out, 0.0, -s],
    ], float)
    raw = Manifold.hull_points(pts)
    # Tiny rounding so the knurl edges are not knife-sharp.
    one = raw.minkowski_sum(Manifold.sphere(0.18, 8))
    # Rows, staggered by half a diamond.
    zs = []
    z = z0 + s
    row = 0
    while z <= z1 - s + 1e-6:
        zs.append((z, row))
        z += s
        row += 1
    if not zs:
        return Manifold()
    cutters = []
    for zc, row in zs:
        off = 0.5 if row % 2 else 0.0
        ring = []
        for i in range(n_th):
            ring.append(one.rotate((0, 0, (i + off) * dth)).translate((0, 0, zc)))
        cutters.append(union(ring))
    cuts = union(cutters)
    r_safe = r_out - depth - 0.25
    clip = tube(r_out + depth + 4.0, max(1.0, r_safe), (z1 - z0) + 4.0).translate((0, 0, z0 - 2.0))
    return cuts ^ clip


def make_lid(p, thread_clr=None, label="LID"):
    """Flat-top screw lid, female thread from the MakerWorld jar recipe.

    Default grip: teardrop/U divots cut into the upper outer edge (the bed
    face / outside top). Alternative: a diamond knurl band on the outside
    wall only. Interior stays flat and smooth. Print top-on-bed, skirt up.
    """
    g = geom(p)
    r_maj = thread_r(g)
    clr = p["thread_clr"] if thread_clr is None else float(thread_clr)
    th_h = thread_h(p)
    r_out = r_maj + clr + LID_WALL
    r_in = r_maj - THREAD_DEPTH - 0.2
    rim_f = LID_RIM_FILLET
    bed_ch = LID_BED_CH
    run = bed_ch / math.tan(math.radians(LID_BED_DEG))
    z_top = LID_TOP + th_h + 1.0 + rim_f
    style = str(p.get("lid_grip", "divots")).strip().lower()

    body = _lid_body_cs(r_out, z_top, run, bed_ch, rim_f).revolve(NSEG)
    # inner cavity from the underside of the top disc, rounded inner lip at the rim
    sq = (CrossSection.square((rim_f + 0.08, rim_f + 0.08), True)
          .translate((r_in + (rim_f + 0.08) / 2.0, z_top - (rim_f + 0.08) / 2.0)))
    circ = CrossSection.circle(rim_f, 20).translate((r_in + rim_f, z_top - rim_f))
    cavity = cyl(r_in, z_top - LID_TOP + 1.0).translate((0, 0, LID_TOP)) + (sq - circ).revolve(NSEG)
    body = body - cavity

    if style == "knurl":
        z0 = bed_ch + 0.35
        z1 = z_top - rim_f - 0.35
        knurl = _diamond_knurl_cutter(
            r_out, z0, z1,
            p.get("lid_knurl_depth", LID_KNURL_DEPTH_DEFAULT),
            p.get("lid_knurl_pitch", LID_KNURL_PITCH_DEFAULT),
        )
        if not knurl.is_empty():
            body = body - knurl
    else:
        n = int(p.get("lid_divot_n", LID_DIVOT_N_DEFAULT))
        depth = float(p.get("lid_divot_depth", LID_DIVOT_DEPTH_DEFAULT))
        width = float(p.get("lid_divot_w", LID_DIVOT_W_DEFAULT))
        height = min(float(p.get("lid_divot_h", LID_DIVOT_H_DEFAULT)),
                     z_top - rim_f - 1.2)
        divots = _divot_cutters(r_out, n, depth, width, height, edge=LID_DIVOT_EDGE_DEFAULT)
        body = body - divots
        # Soften the cut lips without touching the later thread or label.
        try:
            body = body.smooth_out(30.0, 0.12)
        except Exception:
            pass

    body = body - female_cutter(r_maj, LID_TOP, th_h + 0.8, p["pitch"], clr)

    # label on the outside top (bed face), between two divots, inward of the scoops
    n_grip = int(p.get("lid_divot_n", LID_DIVOT_N_DEFAULT)) if style != "knurl" else 8
    ang = 180.0 / max(3, n_grip)
    r_out_bed = r_out - run
    r_t = max(8.0, r_out_bed - 8.0)
    x = math.cos(math.radians(ang)) * r_t
    y = math.sin(math.radians(ang)) * r_t
    cutter, _, _, _ = fit_label_in_disc(label, r_out_bed, x, y, cap=3.6, angle=ang + 90,
                                        depth=0.5, name="lid:LID")
    return clean_manifold(body - cutter)

def make_tube(p):
    """Cardboard core stand-in (not for printing)."""
    g = geom(p)
    return tube(g["r_od"], g["r_id"], p["height"])

# ------------------------------------------------------------------ fit test
def make_fit_ring(p, ridge, label):
    """Short open test plug: thin flange + ~10 mm ridged plug, no floor.
    Print flange-down, plug up. Press into the clean end of the tube.
    The bite value is debossed into the bed face of the flange, X-mirrored
    so it reads correctly when the ring is flipped off the plate."""
    q = dict(p)
    q["ridge"] = float(ridge)
    g = geom(q)
    fl_h = FIT_FLANGE_H
    run = chamfer_run(EDGE)
    r_out_bed = g["r_flange"] - run
    cutter, cap, pos, pts, r_land_in = widen_annulus_until_label_fits(
        label, g["r_inner"], r_out_bed, prefer_cap=3.6, min_cap=2.4,
        max_inward=8.0, angle=0.0, depth=0.5, name=f"fit:{label}",
    )
    fl = tube(g["r_flange"], r_land_in, fl_h)
    # small bed chamfer on the flange outer edge (does not reach the text)
    fl = fl - (cyl(g["r_flange"] + 1, EDGE + 0.05)
               - Manifold.cylinder(EDGE + 0.05, g["r_flange"] - run, g["r_flange"] + 0.02, NSEG))
    fl = fl - outer_corner_chamfer(g["r_flange"], fl_h, 0.4, upward=True)
    plug = ridged_plug(g, q, fl_h, FIT_PLUG_H, free_end="up")
    body = union([fl, plug]) - cutter
    return body, g["r_flange"]

def _pack_separate(pieces_radii, gap=FIT_GAP):
    """Place rings in a 2x2 with at least `gap` mm of clear air between them.
    No bars, stems, or name plates — the union stays four separate bodies."""
    if gap < 5.0 - 1e-9:
        raise ValueError(f"fit-test gap must be >= 5 mm, got {gap}")
    radii = [r for _, r in pieces_radii]
    left = max(radii[0], radii[2])
    right = max(radii[1], radii[3])
    top = max(radii[0], radii[1])
    bot = max(radii[2], radii[3])
    xs = [-(left + gap / 2), (right + gap / 2)]
    ys = [(top + gap / 2), -(bot + gap / 2)]
    placed = [ring.translate((xs[i % 2], ys[i // 2], 0))
              for i, (ring, _) in enumerate(pieces_radii)]
    return union(placed)

def make_fit_test(p):
    """Ridge-bite half of the dual test: four separate short bottom rings.
    No bridges, no name plate. The screw-lid half is make_lid_test()."""
    pieces = []
    for ridge in RIDGE_STEPS:
        ring, r_f = make_fit_ring(p, ridge, f"{ridge:.2f}")
        pieces.append((ring, r_f))
    return _pack_separate(pieces, gap=FIT_GAP)

def make_fit_top(p):
    """Short ridged top ring + screw neck, same lid interface as the full top.
    Print plug-down. Paired with the unchanged lid for the screw-lid test."""
    q = dict(p)
    q["plug"] = FIT_PLUG_H
    return make_top(q)

def _pack_pair(a, ra, b, rb, gap=FIT_GAP):
    if gap < 5.0 - 1e-9:
        raise ValueError(f"lid-test gap must be >= 5 mm, got {gap}")
    return union([
        a.translate((-(ra + gap / 2.0), 0, 0)),
        b.translate(((rb + gap / 2.0), 0, 0)),
    ])

def make_lid_test(p):
    """Screw-lid half of the dual test: short ridged top + the lid (v3.4 grip).
    Two separate bodies, no bridges or name plates. Threads follow the
    documented MakerWorld jar recipe. The default lid uses teardrop divots."""
    top = make_fit_top(p)
    lid = make_lid(p)
    g = geom(p)
    r_top = g["r_flange"]
    r_lid = lid_r_bound(p, g)
    return _pack_pair(top, r_top, lid, r_lid, gap=FIT_GAP)

def plate_parts(p):
    """2×2 of bottom, lid, top, connector, all on the bed."""
    parts = [
        ("bottom", make_bottom(p)),
        ("lid", make_lid(p)),
        ("top", make_top(p)),
        ("connector", make_connector(p)),
    ]
    tms = []
    # pack by approximate radii from geom
    g = geom(p)
    # measure after build
    import trimesh
    meshes = []
    for name, m in parts:
        tm = to_tm(m)
        meshes.append((name, m, tm))
    # place in a 2×2 using bounding radii in XY
    def rad(tm):
        b = tm.bounds
        return 0.5 * max(b[1][0]-b[0][0], b[1][1]-b[0][1])
    rs = [rad(tm) for _, _, tm in meshes]
    gap = 8.0
    left, right = max(rs[0], rs[2]), max(rs[1], rs[3])
    top, bot = max(rs[0], rs[1]), max(rs[2], rs[3])
    xs = [-(left + gap / 2), (right + gap / 2)]
    ys = [(top + gap / 2), -(bot + gap / 2)]
    placed = []
    for i, (name, m, tm) in enumerate(meshes):
        placed.append(m.translate((xs[i % 2], ys[i // 2], 0)))
    return union(placed)

def _aabb_xy_gap(a, b):
    """Clear air in XY between two bounding boxes (xmin,ymin,zmin,xmax,ymax,zmax)."""
    gx = max(a[0] - b[3], b[0] - a[3])
    gy = max(a[1] - b[4], b[1] - a[4])
    if gx < 0 and gy < 0:
        return -min(-gx, -gy)
    if gx < 0:
        return gy
    if gy < 0:
        return gx
    return math.hypot(gx, gy)

def verify_fit_test_stl(path, expect=4, min_gap=5.0, manifold=None, label="fit_test"):
    """Count connected components and the clear air between them.

    The official count is Manifold.decompose() on the solid (and the same
    count on the written STL after welding vertices). Tiny boolean slivers
    are stripped by clean_manifold() before export, so no extra body remains.
    """
    import trimesh
    from trimesh import graph

    def fail(msg):
        raise SystemExit(msg)

    n_man = ming_man = None
    if manifold is not None:
        bodies = clean_manifold(manifold).decompose()
        n_man = len(bodies)
        bbs = [b.bounding_box() for b in bodies]
        gaps = [_aabb_xy_gap(bbs[i], bbs[j]) for i in range(n_man) for j in range(i + 1, n_man)]
        ming_man = min(gaps) if gaps else None
        print(f"  {label} manifold bodies={n_man} (expect {expect})  "
              f"min AABB gap={ming_man if ming_man is None else f'{ming_man:.2f} mm'} "
              f"(need >= {min_gap})")
        if n_man != expect:
            fail(f"{label} solid has {n_man} connected components, expected {expect}")
        if ming_man is None or ming_man < min_gap - 1e-3:
            fail(f"{label} bodies are only {ming_man} mm apart, need >= {min_gap}")

    tm = trimesh.load(path, force="mesh", process=False)
    if isinstance(tm, trimesh.Scene):
        tm = tm.dump(concatenate=True)
    tm.merge_vertices(merge_tex=True, merge_norm=True)
    tm.remove_unreferenced_vertices()
    # Threads and dense ridges can drop a few 2-face slivers on an STL
    # round-trip. Count only large face-adjacency components as bodies.
    cc = list(graph.connected_components(tm.face_adjacency)) if len(tm.face_adjacency) else []
    large = [faces for faces in cc if len(faces) >= 50]
    comps = []
    for faces in large:
        sub = tm.submesh([list(faces)], append=True)
        comps.append(sub)
    n = len(comps)
    n_sliver = len(cc) - n
    if n_sliver:
        print(f"  {label} STL ignored {n_sliver} tiny sliver(s); {n} large bodies")
    bbs = []
    for c in comps:
        b = c.bounds  # (2,3)
        bbs.append((float(b[0, 0]), float(b[0, 1]), float(b[0, 2]),
                    float(b[1, 0]), float(b[1, 1]), float(b[1, 2])))
    gaps = [_aabb_xy_gap(bbs[i], bbs[j]) for i in range(n) for j in range(i + 1, n)]
    ming = min(gaps) if gaps else None
    print(f"  {label} STL bodies={n} (expect {expect})  "
          f"min AABB gap={ming if ming is None else f'{ming:.2f} mm'} (need >= {min_gap})")
    if n != expect:
        fail(f"{label} has {n} connected components, expected {expect} (no other body should exist)")
    if ming is None or ming < min_gap - 1e-3:
        fail(f"{label} STL bodies are only {ming} mm apart, need >= {min_gap}")
    return n, ming

def export_all():
    p = defaults()
    parts = {
        "bottom": make_bottom(p),
        "connector": make_connector(p),
        "top": make_top(p),
        "lid": make_lid(p),
        "lid_knurl": make_lid(dict(p, lid_grip="knurl")),
        "fit_test": make_fit_test(p),
        "lid_test": make_lid_test(p),
        "plate_all": plate_parts(p),
        "tube_ref": make_tube(p),
    }
    info = {}
    for name, m in parts.items():
        path = os.path.join(STL, f"spoolcore_v3.5_{name}.stl")
        tm = write_stl(m, path)
        ext = tm.extents
        rec = dict(
            tris=int(len(tm.faces)),
            volume=float(getattr(tm, 'volume', 0.0) or 0.0),
            extent=[round(float(ext[0]), 1), round(float(ext[1]), 1), round(float(ext[2]), 1)],
        )
        info[name] = rec
        print(f"  {name:22s} {rec['tris']:5d} tris  vol {rec['volume']:8.0f}  "
              f"ext {rec['extent'][0]:6.1f}x{rec['extent'][1]:6.1f}x{rec['extent'][2]:5.1f}")
        if name in ("fit_test", "lid_test"):
            expect = len(RIDGE_STEPS) if name == "fit_test" else 2
            n, gap = verify_fit_test_stl(path, expect=expect, min_gap=5.0, manifold=m, label=name)
            rec["bodies"] = n
            rec["min_gap_mm"] = round(float(gap), 2)
    with open(os.path.join(HERE, "info.json"), "w") as f:
        json.dump({"params": p, "parts": info}, f, indent=2)
    return parts, info

if __name__ == "__main__":
    export_all()
