#!/usr/bin/env python3
"""Overhang chamfer test v4 — steeper angles, S/B printer letters.

Same geometry as v3: 6.8 mm common base, 12.8 mm post back, 9 mm ledge.
Snapmaker (S) coupons: 65, 70, 75, 80, 82, 84° from vertical.
Bambu (B) coupons: 75, 80, 82, 84°.
Each bed face is debossed with the angle and a printer letter (S or B),
X-mirrored so it reads after a 180° flip off the plate.

usage: python build.py
"""
import json, math, os
import numpy as np
from manifold3d import Manifold, CrossSection, FillRule

HERE = os.path.dirname(os.path.abspath(__file__))
STL = os.path.join(HERE, "STL")
os.makedirs(STL, exist_ok=True)

U1_ANGLES = (65, 70, 75, 80, 82, 84)
P1P_ANGLES = (75, 80, 82, 84)
# All unique angles, used by the profile render
ANGLES = (65, 70, 75, 80, 82, 84)

WIDTH = 20.0
V12_STEM_X = 16.0
STEM_X = V12_STEM_X * 0.80  # 12.8 mm
JUT = 9.0
TOP_T = 2.4
BASE_H = 6.8
TEXT_CAP = 5.0
LETTER_CAP = 5.0
LETTER_GAP = 1.2  # mm between angle and S/B along the 20 mm face axis
TEXT_DEPTH = 0.50
LABEL_MARGIN = 1.5
CAP_EM = 0.72906
VISUAL_GAP = 8.0

_GLYPHS = json.load(open(os.path.join(HERE, "glyphs.json")))


def to_tm(m):
    import trimesh
    mm = m.to_mesh()
    return trimesh.Trimesh(np.array(mm.vert_properties)[:, :3], np.array(mm.tri_verts), process=False)


def write_stl(m, path):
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


def _mirrored_text_body(s, cap, depth=TEXT_DEPTH):
    """X-mirrored glyph solid, not yet placed on the face."""
    cs, _ = text_cs(s, cap)
    return cs.extrude(depth + 0.1).mirror((1, 0, 0))


def _center_xy(body):
    bb = body.bounding_box()
    return body.translate((-(bb[0] + bb[3]) / 2, -(bb[1] + bb[4]) / 2, 0.0))


def label_cutter(num, letter, cx, cy, cap=TEXT_CAP, letter_cap=LETTER_CAP,
                 gap=LETTER_GAP, depth=TEXT_DEPTH):
    """Angle number with S/B beside it along Y (the long 20 mm axis).
    Both glyphs are X-mirrored; the group is centered on (cx, cy)."""
    n = _center_xy(_mirrored_text_body(num, cap, depth))
    l = _center_xy(_mirrored_text_body(letter, letter_cap, depth))
    nb, lb = n.bounding_box(), l.bounding_box()
    n_half = (nb[4] - nb[1]) / 2
    l_half = (lb[4] - lb[1]) / 2
    l = l.translate((0.0, n_half + gap + l_half, 0.0))
    comb = n + l
    bb = comb.bounding_box()
    return comb.translate((cx - (bb[0] + bb[3]) / 2,
                           cy - (bb[1] + bb[4]) / 2,
                           -0.05))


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


def _mirror_center_polys(s, cap):
    polys, _ = _glyph_polys_local(s, cap)
    out = []
    for p in polys:
        q = np.array(p, float)
        q[:, 0] *= -1.0
        out.append(q)
    if not out:
        return []
    allp = np.vstack(out)
    mid = 0.5 * (allp.min(0) + allp.max(0))
    return [q - mid for q in out]


def glyph_points_label(num, letter, cx, cy, cap=TEXT_CAP, letter_cap=LETTER_CAP, gap=LETTER_GAP):
    """Sample points for the composed number+letter label, in bed-face XY."""
    n_polys = _mirror_center_polys(num, cap)
    l_polys = _mirror_center_polys(letter, letter_cap)
    if not n_polys or not l_polys:
        return np.zeros((0, 2))
    n_all = np.vstack(n_polys)
    l_all = np.vstack(l_polys)
    n_half = 0.5 * (n_all[:, 1].max() - n_all[:, 1].min())
    l_half = 0.5 * (l_all[:, 1].max() - l_all[:, 1].min())
    l_shift = n_half + gap + l_half
    placed = list(n_polys) + [q + np.array([0.0, l_shift]) for q in l_polys]
    allp = np.vstack(placed)
    mid = 0.5 * (allp.min(0) + allp.max(0))
    shift = np.array([cx, cy], float) - mid
    pts = []
    for q in placed:
        q = q + shift
        pts.append(q)
        for i in range(len(q)):
            a, b = q[i], q[(i + 1) % len(q)]
            for t in np.linspace(0, 1, 7)[1:-1]:
                pts.append((a + t * (b - a)).reshape(1, 2))
    return np.vstack(pts)


def glyph_points_bed(s, cap, cx, cy):
    """Kept for the profile render of a single string."""
    polys, _ = _glyph_polys_local(s, cap)
    out = []
    for p in polys:
        q = np.array(p, float)
        q[:, 0] *= -1.0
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
    if rise < 0.4:
        raise RuntimeError(f"{angle_deg}: chamfer rise too thin to print ({rise:.3f})")
    return [
        [0.0, 0.0],
        [STEM_X, 0.0],
        [STEM_X, z_start],
        [STEM_X + JUT, z_under],
        [STEM_X + JUT, h],
        [0.0, h],
    ], z_start, h


def make_piece(angle_deg, letter):
    poly, z_start, h = piece_profile(angle_deg)
    cs = CrossSection([poly], FillRule.NonZero)
    body = cs.extrude(WIDTH)
    body = body.rotate((90, 0, 0))
    body = body.translate((0.0, WIDTH, 0.0))
    num = f"{int(angle_deg)}"
    letter = letter.upper()
    cx, cy = STEM_X / 2.0, WIDTH / 2.0
    pts = glyph_points_label(num, letter, cx, cy)
    assert_glyphs_in_rect(pts, 0.0, STEM_X, 0.0, WIDTH, LABEL_MARGIN,
                          f"{num}{letter}")
    cutter = label_cutter(num, letter, cx, cy)
    return body - cutter, z_start, h


def _export_set(angles, letter, tag):
    meshes = []
    files = []
    for ang in angles:
        m, z_start, h = make_piece(ang, letter)
        name = f"overhang_test_v4_{ang}deg_{letter}.stl"
        path = os.path.join(STL, name)
        tm = write_stl(m, path)
        # report label bbox for the log
        pts = glyph_points_label(f"{int(ang)}", letter, STEM_X / 2.0, WIDTH / 2.0)
        print(f"wrote {path}  verts={len(tm.vertices)} faces={len(tm.faces)}  "
              f"base={z_start:.3f}  stem_x={STEM_X:.2f}  "
              f"rise={chamfer_rise(ang):.3f}  height={h:.3f}  "
              f"label x={pts[:,0].min():.2f}..{pts[:,0].max():.2f} "
              f"y={pts[:,1].min():.2f}..{pts[:,1].max():.2f}")
        meshes.append(m)
        files.append(name)

    dx = STEM_X + JUT + VISUAL_GAP
    parts = [meshes[0]]
    for i, m in enumerate(meshes[1:], 1):
        parts.append(m.translate((i * dx, 0, 0)))
    combined = parts[0]
    for p in parts[1:]:
        combined = combined + p
    plate_name = f"overhang_test_v4_{letter}_{tag}_plate_visual.stl"
    plate_path = os.path.join(STL, plate_name)
    write_stl(combined, plate_path)
    print(f"wrote {plate_path}")
    files.append(plate_name)
    return files


def export_all():
    files_s = _export_set(U1_ANGLES, "S", "U1")
    files_b = _export_set(P1P_ANGLES, "B", "P1P")
    rises = {str(a): round(chamfer_rise(a), 3) for a in ANGLES}
    info = {
        "version": 4,
        "u1_angles_from_vertical_deg": list(U1_ANGLES),
        "p1p_angles_from_vertical_deg": list(P1P_ANGLES),
        "width_mm": WIDTH,
        "v12_stem_x_mm": V12_STEM_X,
        "stem_x_mm": STEM_X,
        "stem_depth_scale": 0.80,
        "ledge_jut_mm": JUT,
        "top_slab_mm": TOP_T,
        "base_height_mm": BASE_H,
        "chamfer_rise_mm": rises,
        "overall_height_mm": {str(a): round(piece_height(a), 3) for a in ANGLES},
        "from_horizontal_deg": {str(a): 90 - a for a in ANGLES},
        "label": (
            "debossed on bed face, X-mirrored, angle cap {:.1f} mm plus "
            "S (Snapmaker) or B (Bambu) beside it along the 20 mm axis, "
            "letter cap {:.1f} mm, gap {:.1f} mm, depth {:.2f} mm, margin {:.1f} mm"
            .format(TEXT_CAP, LETTER_CAP, LETTER_GAP, TEXT_DEPTH, LABEL_MARGIN)
        ),
        "files_S_U1": files_s,
        "files_B_P1P": files_b,
        "note": (
            "v4 keeps v3 geometry (6.8 mm base, 12.8 mm back, 9 mm ledge). "
            "84° rise is only {:.3f} mm over the 9 mm ledge (6° from a flat overhang); "
            "the 9 mm jut and 2.4 mm top slab are unchanged."
            .format(chamfer_rise(84))
        ),
    }
    path = os.path.join(HERE, "info.json")
    with open(path, "w") as f:
        json.dump(info, f, indent=2)
        f.write("\n")
    print("wrote", path)
    return info


if __name__ == "__main__":
    export_all()
