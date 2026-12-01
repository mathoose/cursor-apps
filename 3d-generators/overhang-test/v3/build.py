#!/usr/bin/env python3
"""Overhang chamfer test v3 — common short base, narrower back.

Six separate posts with a 9 mm ledge at 45–70 degrees from vertical.
Every coupon uses the same 6.8 mm stem below the chamfer (the v2 45°
base). Overall height then follows the angle. The back of the post
(non-overhang depth) is 20% smaller than v1/v2 (16.0 → 12.8 mm).
Spool-core geometry is unchanged.

usage: python build.py
"""
import json, math, os
import numpy as np
from manifold3d import Manifold, CrossSection, FillRule

HERE = os.path.dirname(os.path.abspath(__file__))
STL = os.path.join(HERE, "STL")
os.makedirs(STL, exist_ok=True)

ANGLES = (45, 50, 55, 60, 65, 70)
WIDTH = 20.0          # Y, mm
V12_STEM_X = 16.0     # v1/v2 post depth (bed-face X)
STEM_X = V12_STEM_X * 0.80  # v3: back of the post is 20% smaller (12.8 mm)
JUT = 9.0             # ledge protrusion, mm (unchanged)
TOP_T = 2.4           # horizontal top slab (unchanged)
BASE_H = 6.8          # common stem height below the chamfer (v2 45° value)
TEXT_CAP = 5.0        # slightly smaller so labels keep a healthy margin on the 12.8 mm face
TEXT_DEPTH = 0.50
LABEL_MARGIN = 1.5
CAP_EM = 0.72906
# Tight visual spacing for the combined (non-print) plate STL
VISUAL_GAP = 8.0

_GLYPHS = json.load(open(os.path.join(HERE, "glyphs.json")))


def to_tm(m):
    import trimesh
    mm = m.to_mesh()
    return trimesh.Trimesh(np.array(mm.vert_properties)[:, :3], np.array(mm.tri_verts), process=False)


def write_stl(m, path):
    import trimesh
    tm = to_tm(m)
    tm.update_faces(tm.unique_faces())
    tm.remove_unreferenced_vertices()
    tm.export(path)
    return tm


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


def text_on_bed(s, x0, y0, cap=TEXT_CAP, depth=TEXT_DEPTH, angle=0):
    """Deboss cutter for the bed face. X-mirrored so the letters read
    correctly after the part is flipped off the plate (180° around X)."""
    cs, w = text_cs(s, cap)
    body = cs.extrude(depth + 0.1)
    body = body.mirror((1, 0, 0))
    if angle:
        body = body.rotate((0, 0, angle))
    bb = body.bounding_box()
    x0 = x0 - (bb[0] + bb[3]) / 2
    y0 = y0 - (bb[1] + bb[4]) / 2
    return body.translate((x0, y0, -0.05))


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


def glyph_points_bed(s, cap, cx, cy):
    polys, _ = _glyph_polys_local(s, cap)
    out = []
    for p in polys:
        q = np.array(p, float)
        q[:, 0] *= -1.0  # match text_on_bed X-mirror
        out.append(q)
    if not out:
        return np.zeros((0, 2))
    allp = np.vstack(out)
    mid = 0.5 * (allp.min(0) + allp.max(0))
    shift = np.array([cx, cy], float) - mid
    pts = []
    for q in out:
        q = q + shift
        pts.append(q)
        for i in range(len(q)):
            a, b = q[i], q[(i + 1) % len(q)]
            for t in np.linspace(0, 1, 7)[1:-1]:
                pts.append((a + t * (b - a)).reshape(1, 2))
    return np.vstack(pts)


def assert_glyphs_in_rect(pts, x0, x1, y0, y1, margin, name):
    if len(pts) == 0:
        raise RuntimeError(f"{name}: no glyph points")
    lo_x, hi_x = x0 + margin, x1 - margin
    lo_y, hi_y = y0 + margin, y1 - margin
    bad = (
        (pts[:, 0] < lo_x - 1e-6) | (pts[:, 0] > hi_x + 1e-6)
        | (pts[:, 1] < lo_y - 1e-6) | (pts[:, 1] > hi_y + 1e-6)
    )
    if np.any(bad):
        raise RuntimeError(
            f"{name}: glyphs leave the bed face "
            f"(x={pts[:,0].min():.3f}..{pts[:,0].max():.3f}, "
            f"y={pts[:,1].min():.3f}..{pts[:,1].max():.3f}, "
            f"allowed {lo_x:.3f}..{hi_x:.3f} x {lo_y:.3f}..{hi_y:.3f})"
        )


def chamfer_rise(angle_deg):
    return JUT / math.tan(math.radians(angle_deg))


def base_height(angle_deg=None):
    """Common stem height below the chamfer, all angles."""
    return BASE_H


def piece_height(angle_deg):
    return BASE_H + chamfer_rise(angle_deg) + TOP_T


def piece_profile(angle_deg):
    """XZ profile, CCW, origin at bed-back corner."""
    rise = chamfer_rise(angle_deg)
    z_start = BASE_H
    z_under = z_start + rise
    h = z_under + TOP_T
    if z_start < 2.0:
        raise RuntimeError(f"{angle_deg}: chamfer starts too low ({z_start:.3f})")
    return [
        [0.0, 0.0],
        [STEM_X, 0.0],
        [STEM_X, z_start],
        [STEM_X + JUT, z_under],
        [STEM_X + JUT, h],
        [0.0, h],
    ], z_start, h


def make_piece(angle_deg):
    poly, z_start, h = piece_profile(angle_deg)
    cs = CrossSection([poly], FillRule.NonZero)
    body = cs.extrude(WIDTH)          # (x, z_as_y, width_as_z)
    body = body.rotate((90, 0, 0))    # (x, -width, height)
    body = body.translate((0.0, WIDTH, 0.0))
    label = f"{int(angle_deg)}"
    cx, cy = STEM_X / 2.0, WIDTH / 2.0
    pts = glyph_points_bed(label, TEXT_CAP, cx, cy)
    assert_glyphs_in_rect(pts, 0.0, STEM_X, 0.0, WIDTH, LABEL_MARGIN, f"{label}°")
    cutter = text_on_bed(label, cx, cy, cap=TEXT_CAP, depth=TEXT_DEPTH)
    return body - cutter, z_start, h


def export_all():
    meshes = []
    meta = []
    for i, ang in enumerate(ANGLES):
        m, z_start, h = make_piece(ang)
        name = f"overhang_test_v3_{ang}deg.stl"
        path = os.path.join(STL, name)
        tm = write_stl(m, path)
        print(f"wrote {path}  verts={len(tm.vertices)} faces={len(tm.faces)}  "
              f"base={z_start:.3f}  stem_x={STEM_X:.2f}  "
              f"rise={chamfer_rise(ang):.3f}  height={h:.3f}")
        meshes.append(m)
        meta.append((ang, name, z_start, h))

    # Combined visual plate: tight row, ledges pointing +X, not print spacing.
    dx = STEM_X + JUT + VISUAL_GAP
    parts = []
    for i, m in enumerate(meshes):
        parts.append(m.translate((i * dx, 0, 0)))
    combined = parts[0]
    for p in parts[1:]:
        combined = combined + p
    plate_path = os.path.join(STL, "overhang_test_v3_plate_visual.stl")
    write_stl(combined, plate_path)
    print(f"wrote {plate_path}")

    info = {
        "version": 3,
        "angles_from_vertical_deg": list(ANGLES),
        "width_mm": WIDTH,
        "v12_stem_x_mm": V12_STEM_X,
        "stem_x_mm": STEM_X,
        "stem_depth_scale": 0.80,
        "ledge_jut_mm": JUT,
        "top_slab_mm": TOP_T,
        "base_height_mm": BASE_H,
        "overall_height_mm": {str(a): round(piece_height(a), 3) for a in ANGLES},
        "label": "debossed on bed face, X-mirrored, cap {:.1f} mm, depth {:.2f} mm, margin {:.1f} mm".format(
            TEXT_CAP, TEXT_DEPTH, LABEL_MARGIN
        ),
        "files": [n for _, n, _, _ in meta] + ["overhang_test_v3_plate_visual.stl"],
        "note": "v3: common 6.8 mm base (v2 45-degree value); back of the post is 20% smaller (16 to 12.8 mm). Angle is from vertical.",
    }
    with open(os.path.join(HERE, "info.json"), "w") as f:
        json.dump(info, f, indent=2)
        f.write("\n")
    return meta


if __name__ == "__main__":
    export_all()
