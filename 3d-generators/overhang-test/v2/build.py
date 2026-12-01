#!/usr/bin/env python3
"""Overhang chamfer test v2 — base post below the ledge is half of v1.

Six separate posts with a 9 mm ledge whose underside is a plane at 45, 50,
55, 60, 65, or 70 degrees from vertical. v1 used a 25 mm overall height;
the stem below the chamfer is now half as tall, so overall height varies
by angle (~15.3–18.2 mm). Spool-core geometry is unchanged.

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
STEM_X = 16.0         # X depth of the post (bed-face width)
JUT = 9.0             # ledge protrusion, mm
V1_HEIGHT = 25.0      # v1 overall height, used only to recover the original base
TOP_T = 2.4           # horizontal top slab (unchanged)
BASE_SCALE = 0.5      # v2: stem below the chamfer is half as tall as v1
TEXT_CAP = 5.5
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


def v1_base_height(angle_deg):
    """v1 stem height below the chamfer, with a fixed 25 mm overall height."""
    return (V1_HEIGHT - TOP_T) - chamfer_rise(angle_deg)


def base_height(angle_deg):
    return v1_base_height(angle_deg) * BASE_SCALE


def piece_height(angle_deg):
    return base_height(angle_deg) + chamfer_rise(angle_deg) + TOP_T


def piece_profile(angle_deg):
    """XZ profile, CCW, origin at bed-back corner."""
    rise = chamfer_rise(angle_deg)
    z_start = base_height(angle_deg)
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
        name = f"overhang_test_v2_{ang}deg.stl"
        path = os.path.join(STL, name)
        tm = write_stl(m, path)
        print(f"wrote {path}  verts={len(tm.vertices)} faces={len(tm.faces)}  "
              f"base={z_start:.3f} (v1 {v1_base_height(ang):.3f})  "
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
    plate_path = os.path.join(STL, "overhang_test_v2_plate_visual.stl")
    write_stl(combined, plate_path)
    print(f"wrote {plate_path}")

    info = {
        "version": 2,
        "angles_from_vertical_deg": list(ANGLES),
        "width_mm": WIDTH,
        "stem_x_mm": STEM_X,
        "ledge_jut_mm": JUT,
        "top_slab_mm": TOP_T,
        "base_scale": BASE_SCALE,
        "v1_overall_height_mm": V1_HEIGHT,
        "base_height_mm": {str(a): round(base_height(a), 3) for a in ANGLES},
        "v1_base_height_mm": {str(a): round(v1_base_height(a), 3) for a in ANGLES},
        "overall_height_mm": {str(a): round(piece_height(a), 3) for a in ANGLES},
        "label": "debossed on bed face, X-mirrored, cap {:.1f} mm, depth {:.2f} mm, margin {:.1f} mm".format(
            TEXT_CAP, TEXT_DEPTH, LABEL_MARGIN
        ),
        "files": [n for _, n, _, _ in meta] + ["overhang_test_v2_plate_visual.stl"],
        "note": "v2 halves the v1 stem below the chamfer. Angle is from vertical: 45 is the usual safe FDM chamfer, 70 is a flatter overhang.",
    }
    with open(os.path.join(HERE, "info.json"), "w") as f:
        json.dump(info, f, indent=2)
        f.write("\n")
    return meta


if __name__ == "__main__":
    export_all()
