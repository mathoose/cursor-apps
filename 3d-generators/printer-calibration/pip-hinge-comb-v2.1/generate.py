#!/usr/bin/env python3
"""v2.1 print-in-place hinge comb (same geometry as v2, larger labels).

One central body bar with 6 independent paddle leaves on each long side
(12 full 3-knuckle PIP hinges). Neighbors along a side vary the cone
overhang angle (45–70° from vertical). Leaves directly across share an
angle but differ in cone engagement depth into the adjacent body knuckle:
shallow 1.5 mm vs deep 3.0 mm.

All moving-part clearances are 0.15 mm. Hinge axes are horizontal; the
comb prints flat on the bed with no supports at Standard 0.20 mm.

Typography (vs v2)
------------------
Engraved labels use DejaVu Sans Bold with ~0.6 mm or thicker strokes,
at least 1 mm from edges and knuckles, and are still mirrored on the
bed face. Bar text is shortened where needed (`DEEP 3`, `SHAL 1.5`)
and staggered along the bar so each label can be larger. Leaf angles
drop the degree symbol. Hinge geometry is unchanged from v2.

Angle convention
----------------
Overhang is measured FROM VERTICAL, the usual 3D-printing / BOSL2
convention. 0° is a vertical wall, 90° is a horizontal ceiling. The
downward-facing side of each cone is the printed overhang, and that is
what the engraved angle names. This is NOT the angle from the bed.
"""

from __future__ import annotations

import csv
import json
import math
import zipfile
from pathlib import Path

import numpy as np
import trimesh
from matplotlib import font_manager
from matplotlib.font_manager import FontProperties
from matplotlib.patches import Arc, FancyBboxPatch, Polygon as MplPolygon, Rectangle
from matplotlib.textpath import TextPath
import matplotlib.pyplot as plt
from manifold3d import (
    CrossSection,
    Error,
    FillRule,
    Manifold,
    set_circular_segments,
)

OUT = Path(__file__).resolve().parent
SEGMENTS = 64
set_circular_segments(SEGMENTS)

# --- Design constants ------------------------------------------------------
LAYER_HEIGHT = 0.20
FIRST_LAYER = 0.20
CLEARANCE = 0.15
ANGLES = [45, 50, 55, 60, 65, 70]
SHALLOW = 1.50
DEEP = 3.00
CONE_R = 3.50          # base radius; 45° + 3.0 mm still leaves a 0.50 mm tip
WALL = 1.60
R_OUTER = CONE_R + CLEARANCE + WALL  # 5.25
AXIS_Z_SINK = 0.20     # bury the barrel slightly so it has a flat on the bed
AXIS_Z = R_OUTER - AXIS_Z_SINK
LEAF_BARREL = 5.00
END_WALL = 1.60
BAR_T = 4.00
LEAF_T = 3.60
LEAF_LEN = 16.00       # paddle length, away from the bar (Y)
END_CAP = 9.00         # bar overhang past the first/last hinge
LEAF_GAP = 3.30        # X gap between neighboring leaves
ENGRAVE = 0.40
CHAMFER = 0.35
LABEL_MARGIN = 1.00          # mm from edges and knuckles
# v2 typography (regular DejaVu Sans), kept for the README before/after table:
V2_LEAF_TEXT = 3.4          # e.g. "70°"
V2_BAR_CLR_TEXT = 5.0       # "0.15"
V2_BAR_DEPTH_TEXT = 2.6     # "SHALLOW  1.5" / "DEEP  3.0" / "CLR"
V2_BAR_END_TEXT = 2.2       # "45" / "70"
BAR_CLR_LABEL = "0.15"
BAR_DEEP_LABEL = "DEEP 3"
BAR_SHAL_LABEL = "SHAL 1.5"

# Derived
HINGE_DEEP = (DEEP + END_WALL) * 2 + CLEARANCE * 2 + LEAF_BARREL      # 14.50
HINGE_SHALLOW = (SHALLOW + END_WALL) * 2 + CLEARANCE * 2 + LEAF_BARREL  # 11.50
LEAF_W = HINGE_DEEP                                                    # leaves line up across the bar
PITCH = LEAF_W + LEAF_GAP                                              # 17.80
N = len(ANGLES)
BAR_LEN = N * PITCH + 2 * END_CAP                                      # 124.80
AXIS_Y = 13.50
Y_BAR = AXIS_Y - CLEARANCE / 2.0                                       # 13.425
PADDLE_Y0 = AXIS_Y + R_OUTER + CLEARANCE  # just outside the barrels, 18.90


def to_manifold(m: Manifold) -> Manifold:
    if m.status() != Error.NoError:
        raise RuntimeError(f"Manifold error: {m.status()}")
    if m.is_empty():
        raise RuntimeError("Manifold is empty")
    return m


def manifold_to_trimesh(m: Manifold, simplify_tol: float = 0.008) -> trimesh.Trimesh:
    to_manifold(m)
    if simplify_tol and simplify_tol > 0:
        m = to_manifold(m.simplify(simplify_tol))
    raw = m.to_mesh()
    verts = np.asarray(raw.vert_properties, dtype=np.float64)
    faces = np.asarray(raw.tri_verts, dtype=np.int64)
    if verts.ndim == 2 and verts.shape[1] > 3:
        verts = verts[:, :3]
    mesh = trimesh.Trimesh(vertices=verts, faces=faces, process=False)
    if not mesh.is_watertight:
        mesh.merge_vertices()
        mesh.remove_unreferenced_vertices()
        trimesh.repair.fix_normals(mesh)
    return mesh


def box(x0, x1, y0, y1, z0, z1) -> Manifold:
    return Manifold.cube((x1 - x0, y1 - y0, z1 - z0), False).translate((x0, y0, z0))


def frustum_x(x0, x1, r0, r1) -> Manifold:
    h = x1 - x0
    if h <= 1e-9:
        raise ValueError("zero-length frustum")
    cyl = Manifold.cylinder(h, max(r0, 0.05), max(r1, 0.05), SEGMENTS)
    return cyl.rotate((0.0, 90.0, 0.0)).translate((x0, 0.0, 0.0))


def revolve_along_x(stations: list[tuple[float, float]]) -> Manifold:
    parts = []
    for (x0, r0), (x1, r1) in zip(stations, stations[1:]):
        if x1 - x0 <= 1e-7:
            continue
        parts.append(frustum_x(x0, x1, r0, r1))
    if not parts:
        raise RuntimeError("no solids to revolve")
    out = parts[0]
    for p in parts[1:]:
        out = out + p
    return to_manifold(out)


def offset_open_profile(stations: list[tuple[float, float]], dist: float) -> list[tuple[float, float]]:
    """True normal offset of an open (x, r) meridian, outward from the axis."""
    pts = [np.array([x, r], dtype=np.float64) for x, r in stations]
    if dist == 0.0 or len(pts) < 2:
        return list(stations)
    segs = []
    for a, b in zip(pts, pts[1:]):
        d = b - a
        length = float(np.linalg.norm(d))
        if length < 1e-9:
            continue
        tang = d / length
        n1 = np.array([-tang[1], tang[0]])
        n2 = -n1
        mid = 0.5 * (a + b)
        n = n1 if abs(mid[1] + n1[1]) >= abs(mid[1] + n2[1]) else n2
        segs.append((a, b, n, tang))
    if not segs:
        return list(stations)

    def offset_point(vertex, n_a, t_a, n_b, t_b):
        p_a = vertex + n_a * dist
        p_b = vertex + n_b * dist
        mat = np.column_stack([t_a, -t_b])
        det = float(np.linalg.det(mat))
        if abs(det) < 1e-10:
            n = n_a + n_b
            ln = float(np.linalg.norm(n))
            n = (n / ln) if ln > 1e-10 else n_a
            return vertex + n * dist
        s, _u = np.linalg.solve(mat, p_b - p_a)
        if abs(s) > 4.0:
            n = n_a + n_b
            ln = float(np.linalg.norm(n))
            n = (n / ln) if ln > 1e-10 else n_a
            return vertex + n * dist
        return p_a + s * t_a

    out = []
    a0, b0, n0, t0 = segs[0]
    out.append(a0 + n0 * dist - t0 * 0.05)
    for i in range(len(segs) - 1):
        vertex = segs[i][1]
        out.append(offset_point(vertex, segs[i][2], segs[i][3], segs[i + 1][2], segs[i + 1][3]))
    aN, bN, nN, tN = segs[-1]
    out.append(bN + nN * dist + tN * max(dist, 0.05))
    return [(float(pt[0]), float(max(pt[1], 0.08))) for pt in out]


def label_font() -> FontProperties:
    return FontProperties(fname=font_manager.findfont(
        FontProperties(family="DejaVu Sans", weight="bold")
    ))


def text_cs(text: str, size: float) -> CrossSection:
    font = label_font()
    path = TextPath((0, 0), text, size=size, prop=font)
    polys = []
    for p in path.to_polygons():
        pts = np.asarray(p, dtype=np.float64)
        if len(pts) < 3:
            continue
        if np.allclose(pts[0], pts[-1]):
            pts = pts[:-1]
        if len(pts) >= 3:
            polys.append(pts)
    if not polys:
        raise RuntimeError(f"No polygons for text {text!r}")
    return CrossSection(polys, FillRule.EvenOdd)


def center_cs(cs: CrossSection) -> CrossSection:
    x0, y0, x1, y1 = cs.bounds()
    return cs.translate((-(x0 + x1) / 2.0, -(y0 + y1) / 2.0))


def bottom_label(text: str, size: float) -> CrossSection:
    # Mirror in X so the engraving reads correctly on the bed face.
    return center_cs(text_cs(text, size)).scale((-1.0, 1.0))


def measure_text(text: str, size: float) -> tuple[float, float]:
    x0, y0, x1, y1 = center_cs(text_cs(text, size)).bounds()
    return (x1 - x0, y1 - y0)


def fit_text_size(text: str, max_w: float, max_h: float) -> float:
    w, h = measure_text(text, 1.0)
    if w <= 0 or h <= 0:
        raise RuntimeError(f"empty text bounds for {text!r}")
    return min(max_w / w, max_h / h)


def engrave_bottom(solid: Manifold, cs: CrossSection, ox: float, oy: float, depth: float = ENGRAVE) -> Manifold:
    cutter = cs.translate((ox, oy)).extrude(depth + 0.15).translate((0.0, 0.0, -0.05))
    return to_manifold(solid - cutter)


# ---------------------------------------------------------------------------
# Label layout — as large as the faces allow, >= 1 mm margins, bold strokes
# ---------------------------------------------------------------------------

def _compute_label_layout() -> dict:
    """Stagger bar labels along X so each one can use more of the clear strip.

    The barrels occupy |y| >= AXIS_Y - R_OUTER (8.25 mm). Labels stay at least
    LABEL_MARGIN inside that and inside the bar / paddle outlines. Depth labels
    stay on their own side of the bar (DEEP at +Y, SHAL at -Y). End-cap '45'
    and '70' sit in the free bar ends, clear of the first and last knuckles.
    Leaf angles share one size, limited by the widest two-digit number.
    """
    m = LABEL_MARGIN
    bar_clear_y = AXIS_Y - R_OUTER - m  # 7.25 mm
    last_right1 = END_CAP + (N - 1) * PITCH + LEAF_W  # last deep knuckle ends here
    # End-cap labels
    left_max_w = END_CAP - 2 * m
    right_max_w = BAR_LEN - last_right1 - 2 * m
    max_end_h = 2 * Y_BAR - 2 * m
    end_size = min(
        fit_text_size("45", left_max_w, max_end_h),
        fit_text_size("70", right_max_w, max_end_h),
    )
    w45, h45 = measure_text("45", end_size)
    w70, h70 = measure_text("70", end_size)
    x45 = 0.5 * (m + (END_CAP - m))
    x70 = 0.5 * ((last_right1 + m) + (BAR_LEN - m))

    # Height caps: 0.15 can use the full clear strip; depth labels stay on
    # their side, leaving a small gap at the mid-line.
    mid_gap = 0.40
    max_h_clr = 2 * bar_clear_y
    max_h_depth = bar_clear_y - mid_gap

    # Search a 0.15 size that leaves enough X for the depth labels at their
    # own height-limited size (or as large as the leftover width allows).
    def leftover_depth_size(s_clr: float) -> float:
        w0, h0 = measure_text(BAR_CLR_LABEL, s_clr)
        if h0 / 2.0 > bar_clear_y + 1e-9:
            return -1.0
        left0 = x45 + w45 / 2.0 + m
        left1 = BAR_LEN / 2.0 - w0 / 2.0 - m
        right0 = BAR_LEN / 2.0 + w0 / 2.0 + m
        right1 = x70 - w70 / 2.0 - m
        if left1 - left0 <= 0.5 or right1 - right0 <= 0.5:
            return -1.0
        s_shal = fit_text_size(BAR_SHAL_LABEL, left1 - left0, max_h_depth)
        s_deep = fit_text_size(BAR_DEEP_LABEL, right1 - right0, max_h_depth)
        return min(s_shal, s_deep)

    s_clr_hi = fit_text_size(BAR_CLR_LABEL, BAR_LEN, max_h_clr)
    # Maximize the smaller of (clearance size, depth size). The clearance
    # glyph is short, so a modest s_clr often lets the depth labels grow.
    best = None
    for i in range(0, 81):
        s_clr = s_clr_hi * (0.35 + 0.65 * i / 80.0)
        s_dep = leftover_depth_size(s_clr)
        if s_dep <= 0:
            continue
        score = (min(s_clr, s_dep), s_dep, s_clr)
        if best is None or score > best[0]:
            best = (score, s_clr, s_dep)
    if best is None:
        raise RuntimeError("could not place bar labels")
    _, s_clr, s_dep = best
    w0, h0 = measure_text(BAR_CLR_LABEL, s_clr)
    ws, hs = measure_text(BAR_SHAL_LABEL, s_dep)
    wd, hd = measure_text(BAR_DEEP_LABEL, s_dep)
    left0 = x45 + w45 / 2.0 + m
    left1 = BAR_LEN / 2.0 - w0 / 2.0 - m
    right0 = BAR_LEN / 2.0 + w0 / 2.0 + m
    right1 = x70 - w70 / 2.0 - m
    x_shal = 0.5 * (left0 + left1)
    x_deep = 0.5 * (right0 + right1)
    y_shal = -(mid_gap + hs / 2.0)
    y_deep = +(mid_gap + hd / 2.0)
    x_clr, y_clr = BAR_LEN / 2.0, 0.0

    # Leaf angles: one size for every paddle, no degree symbol.
    leaf_max_w = LEAF_W - 2 * m
    leaf_max_h = LEAF_LEN - 2 * m
    leaf_size = min(fit_text_size(f"{ang:g}", leaf_max_w, leaf_max_h) for ang in ANGLES)

    def pack(text, size, x, y, where):
        w, h = measure_text(text, size)
        return {
            "text": text, "size": size, "x": x, "y": y,
            "w": w, "h": h, "where": where,
            "x0": x - w / 2.0, "x1": x + w / 2.0,
            "y0": y - h / 2.0, "y1": y + h / 2.0,
        }

    labels = [
        pack(BAR_CLR_LABEL, s_clr, x_clr, y_clr, "bar"),
        pack(BAR_SHAL_LABEL, s_dep, x_shal, y_shal, "bar"),
        pack(BAR_DEEP_LABEL, s_dep, x_deep, y_deep, "bar"),
        pack("45", end_size, x45, 0.0, "bar-end"),
        pack("70", end_size, x70, 0.0, "bar-end"),
    ]
    return {
        "bar_labels": labels,
        "leaf_size": leaf_size,
        "bar_clear_y": bar_clear_y,
        "end_size": end_size,
        "clr_size": s_clr,
        "depth_size": s_dep,
        "last_right1": last_right1,
    }


LABELS = _compute_label_layout()


def barrel(x0: float, x1: float, y_axis: float, radius: float = R_OUTER) -> Manifold:
    """Horizontal cylinder along X, flattened on the bed (z >= 0)."""
    h = x1 - x0
    cyl = Manifold.cylinder(h, radius, radius, SEGMENTS)
    cyl = cyl.rotate((0.0, 90.0, 0.0)).translate((x0, y_axis, AXIS_Z))
    return to_manifold(cyl.trim_by_plane((0.0, 0.0, 1.0), 0.0))


def tip_radius(angle_deg: float, engagement: float) -> float:
    return CONE_R - engagement / math.tan(math.radians(angle_deg))


def male_cone_stations(x_face: float, direction: int, engagement: float, angle_deg: float, back: float = 0.5):
    """Meridian of a male cone that starts at a knuckle face and goes into the neighbor.

    direction = +1 toward +X, -1 toward -X.
    back: how far the cone base is rooted back into its own knuckle for a solid union.
    """
    tip_r = tip_radius(angle_deg, engagement)
    d = float(direction)
    x0 = x_face - d * back
    x1 = x_face
    x2 = x_face + d * (CLEARANCE + engagement)
    # Walk in +X order for the offset helper
    pts = [
        (x0, CONE_R),
        (x1, CONE_R),
        (x2, tip_r),
    ]
    pts.sort(key=lambda p: p[0])
    return pts


def female_cutter(x_face: float, direction: int, engagement: float, angle_deg: float) -> Manifold:
    # Build the male meridian crossing this face, then offset it and extend the tip.
    sta = male_cone_stations(x_face, direction, engagement, angle_deg, back=0.2)
    # Add a little extra length at the tip end for axial clearance
    if direction > 0:
        sta = sta + [(sta[-1][0] + CLEARANCE, sta[-1][1])]
    else:
        sta = [(sta[0][0] - CLEARANCE, sta[0][1])] + sta
    off = offset_open_profile(sta, CLEARANCE)
    return revolve_along_x(off)


def male_cone(x_face: float, direction: int, engagement: float, angle_deg: float) -> Manifold:
    return revolve_along_x(male_cone_stations(x_face, direction, engagement, angle_deg, back=0.5))


def hinge_x_bounds(index: int, engagement: float) -> dict:
    """X layout of one hinge, centered in its pitch cell.

    The leaf paddle is always LEAF_W wide (the deep hinge length) so leaves
    line up across the bar. The actual knuckles are centered in that width
    and are shorter on the shallow side.
    """
    cell0 = END_CAP + index * PITCH
    leaf_x0 = cell0
    leaf_x1 = cell0 + LEAF_W
    mid = 0.5 * (leaf_x0 + leaf_x1)
    body_len = engagement + END_WALL
    total = body_len * 2 + CLEARANCE * 2 + LEAF_BARREL
    x_left0 = mid - total / 2.0
    x_left1 = x_left0 + body_len
    x_leaf_k0 = x_left1 + CLEARANCE
    x_leaf_k1 = x_leaf_k0 + LEAF_BARREL
    x_right0 = x_leaf_k1 + CLEARANCE
    x_right1 = x_right0 + body_len
    return {
        "leaf_x0": leaf_x0,
        "leaf_x1": leaf_x1,
        "left0": x_left0,
        "left1": x_left1,
        "leaf_k0": x_leaf_k0,
        "leaf_k1": x_leaf_k1,
        "right0": x_right0,
        "right1": x_right1,
        "mid": mid,
    }


def gap_face_chamfer(x_face: float, y_axis: float, toward: int) -> Manifold:
    """45° wedge along the bottom of a knuckle face, so elephant's foot
    does not close the 0.15 mm axial gap."""
    s = CHAMFER * 1.42
    cube = Manifold.cube((s, R_OUTER * 2 + 2.0, s), True)
    cube = cube.rotate((0.0, 45.0, 0.0))  # diamond in XZ
    return cube.translate((x_face, y_axis, 0.0))


def make_body() -> tuple[Manifold, list[dict]]:
    bar = box(0.0, BAR_LEN, -Y_BAR, Y_BAR, 0.0, BAR_T)
    # Bottom chamfer on the long outer edges and the two ends of the bar.
    bar = chamfer_bottom_box(bar, 0.0, BAR_LEN, -Y_BAR, Y_BAR)

    cutters = []
    records = []
    solids = bar
    for side, y_axis, engagement, side_name in (
        (-1, -AXIS_Y, SHALLOW, "shallow"),
        (+1, +AXIS_Y, DEEP, "deep"),
    ):
        for i, ang in enumerate(ANGLES):
            xs = hinge_x_bounds(i, engagement)
            left = barrel(xs["left0"], xs["left1"], y_axis)
            right = barrel(xs["right0"], xs["right1"], y_axis)
            # Chamfer the gap faces at the bed so first-layer squish cannot weld
            left = to_manifold(left - gap_face_chamfer(xs["left1"], y_axis, toward=+1))
            right = to_manifold(right - gap_face_chamfer(xs["right0"], y_axis, toward=-1))
            # Notch the bar first (flush with the body-knuckle faces) so the
            # slot does not nibble the barrels and the axial gap stays 0.15 mm.
            relief = barrel(
                xs["left1"],
                xs["right0"],
                y_axis,
                radius=R_OUTER + CLEARANCE,
            )
            solids = to_manifold(solids - relief)
            solids = solids + left + right
            # Female sockets follow the male cones that start at the leaf
            # knuckle faces and reach into the body knuckles.
            cut_l = female_cutter(xs["leaf_k0"], direction=-1, engagement=engagement, angle_deg=ang)
            cut_r = female_cutter(xs["leaf_k1"], direction=+1, engagement=engagement, angle_deg=ang)
            cutters.append(cut_l.translate((0.0, y_axis, AXIS_Z)))
            cutters.append(cut_r.translate((0.0, y_axis, AXIS_Z)))
            records.append({
                "side": side_name,
                "sign": side,
                "y_axis": y_axis,
                "engagement": engagement,
                "angle": ang,
                "index": i,
                **xs,
            })

    for c in cutters:
        solids = solids - c
    solids = to_manifold(solids)

    # Labels on the bed face of the bar, mirrored, using the v2.1 layout.
    for lab in LABELS["bar_labels"]:
        solids = engrave_bottom(solids, bottom_label(lab["text"], lab["size"]), lab["x"], lab["y"])
    return solids, records


def chamfer_bottom_box(solid: Manifold, x0, x1, y0, y1, dist=CHAMFER) -> Manifold:
    """45° chamfer along the bottom perimeter of an axis-aligned box."""
    def yz_wedge(xa, xb, y_edge):
        length = (xb - xa) + 0.4
        cube = Manifold.cube((length, dist * 1.42, dist * 1.42), True)
        cube = cube.rotate((45.0, 0.0, 0.0))
        return cube.translate(((xa + xb) / 2.0, y_edge, 0.0))

    def xz_wedge(ya, yb, x_edge):
        length = (yb - ya) + 0.4
        cube = Manifold.cube((dist * 1.42, length, dist * 1.42), True)
        cube = cube.rotate((0.0, 45.0, 0.0))
        return cube.translate((x_edge, (ya + yb) / 2.0, 0.0))

    cut = yz_wedge(x0, x1, y0) + yz_wedge(x0, x1, y1)
    cut = cut + xz_wedge(y0, y1, x0) + xz_wedge(y0, y1, x1)
    return to_manifold(solid - cut)


def make_leaf(rec: dict) -> Manifold:
    y_axis = rec["y_axis"]
    sign = rec["sign"]  # -1 shallow (y<0), +1 deep (y>0)
    engagement = rec["engagement"]
    ang = rec["angle"]
    # Wide paddle stays outside every barrel; a narrow neck joins it to the
    # leaf knuckle in the slot between the two body knuckles.
    if sign > 0:
        py0, py1 = PADDLE_Y0, PADDLE_Y0 + LEAF_LEN
        ny0, ny1 = y_axis + 1.0, PADDLE_Y0 + 0.4
    else:
        py0, py1 = -PADDLE_Y0 - LEAF_LEN, -PADDLE_Y0
        ny0, ny1 = -PADDLE_Y0 - 0.4, y_axis - 1.0
    paddle = box(rec["leaf_x0"], rec["leaf_x1"], py0, py1, 0.0, LEAF_T)
    paddle = chamfer_bottom_box(paddle, rec["leaf_x0"], rec["leaf_x1"], py0, py1)
    neck = box(rec["leaf_k0"], rec["leaf_k1"], ny0, ny1, 0.0, LEAF_T)
    kn = barrel(rec["leaf_k0"], rec["leaf_k1"], y_axis)
    kn = to_manifold(kn - gap_face_chamfer(rec["leaf_k0"], y_axis, toward=-1))
    kn = to_manifold(kn - gap_face_chamfer(rec["leaf_k1"], y_axis, toward=+1))
    cone_l = male_cone(rec["leaf_k0"], direction=-1, engagement=engagement, angle_deg=ang)
    cone_r = male_cone(rec["leaf_k1"], direction=+1, engagement=engagement, angle_deg=ang)
    cones = (cone_l + cone_r).translate((0.0, y_axis, AXIS_Z))
    leaf = to_manifold(paddle + neck + kn + cones)
    # Angle label, mirrored, on the paddle bed face
    leaf = engrave_bottom(
        leaf,
        bottom_label(f"{ang:g}", LABELS["leaf_size"]),
        rec["mid"],
        0.5 * (py0 + py1),
    )
    return leaf


def rotate_about_axis(m: Manifold, y_axis: float, angle_x_deg: float) -> Manifold:
    return m.translate((0.0, -y_axis, -AXIS_Z)).rotate((angle_x_deg, 0.0, 0.0)).translate((0.0, y_axis, AXIS_Z))


def mesh_report(name: str, mesh: trimesh.Trimesh) -> dict:
    return {
        "name": name,
        "watertight": bool(mesh.is_watertight),
        "volume_mm3": float(mesh.volume) if mesh.is_watertight else None,
        "triangles": int(len(mesh.faces)),
        "extents_mm": [float(x) for x in mesh.extents],
        "bounds_min": [float(x) for x in mesh.bounds[0]],
        "bounds_max": [float(x) for x in mesh.bounds[1]],
    }


def export_stl(mesh: trimesh.Trimesh, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    mesh.export(path, file_type="stl")


def write_3mf(meshes: dict[str, trimesh.Trimesh], path: Path) -> None:
    scene = trimesh.Scene()
    for name, mesh in meshes.items():
        scene.add_geometry(mesh, geom_name=name, node_name=name)
    path.parent.mkdir(parents=True, exist_ok=True)
    scene.export(path, file_type="3mf")
    inject_print_settings(path)


def inject_print_settings(path: Path) -> None:
    settings = {
        "preset_name": "Standard 0.20",
        "layer_height": LAYER_HEIGHT,
        "initial_layer_print_height": FIRST_LAYER,
        "wall_loops": 3,
        "top_shell_layers": 5,
        "bottom_shell_layers": 5,
        "sparse_infill_density": "15%",
        "enable_support": 0,
        "brim_type": "no_brim",
        "elephant_foot_compensation_mm": 0.20,
        "notes": (
            "v2.1 PIP hinge comb, Standard 0.20 mm. Print with engraved labels on "
            "the bed. No supports. Do not auto-arrange: the body and 12 leaves "
            "are already in their assembled print-in-place positions. A 0.20 mm "
            "elephant-foot compensation is recommended."
        ),
    }
    (path.parent / "print-settings-standard-0.20.json").write_text(
        json.dumps(settings, indent=2), encoding="utf-8"
    )
    tmp = path.with_suffix(".3mf.tmp")
    with zipfile.ZipFile(path, "r") as zin, zipfile.ZipFile(tmp, "w", compression=zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename.endswith(".model") and data.lstrip().startswith(b"<?xml"):
                text = data.decode("utf-8")
                marker = "<resources>"
                meta = (
                    "<metadata name=\"Application\">PIP hinge comb v2.1</metadata>"
                    f"<metadata name=\"Title\">Print-in-Place Hinge Comb v2.1 — Standard {LAYER_HEIGHT} mm</metadata>"
                    f"<metadata name=\"Description\">Recommended process: Bambu/Orca Standard, "
                    f"layer_height={LAYER_HEIGHT}, initial_layer_print_height={FIRST_LAYER}, "
                    "wall_loops=3, sparse_infill_density=15%, enable_support=0, "
                    "elephant_foot_compensation=0.20 mm. Print labels on the bed. "
                    "No supports. Do not auto-arrange; body and leaves are pre-assembled.</metadata>"
                    f"<metadata name=\"layer_height\">{LAYER_HEIGHT}</metadata>"
                    f"<metadata name=\"initial_layer_print_height\">{FIRST_LAYER}</metadata>"
                )
                if marker in text and "<metadata" not in text:
                    text = text.replace(marker, meta + marker, 1)
                    data = text.encode("utf-8")
            zout.writestr(item, data)
        zout.writestr("Metadata/recommended_process.json", json.dumps(settings, indent=2).encode("utf-8"))
    tmp.replace(path)


# ---------------------------------------------------------------------------
# Preview — 2D comb in the reference style, plus a section of depth vs angle
# ---------------------------------------------------------------------------

def _draw_data_text(ax, x: float, y: float, text: str, size_mm: float, color: str, zorder: int = 6) -> None:
    """Draw label glyphs in data (mm) coordinates, actual engraved size."""
    from matplotlib.path import Path as MplPath
    from matplotlib.patches import PathPatch
    path = TextPath((0, 0), text, size=size_mm, prop=label_font())
    verts = path.vertices.copy()
    codes = path.codes
    x0, y0 = verts[:, 0].min(), verts[:, 1].min()
    x1, y1 = verts[:, 0].max(), verts[:, 1].max()
    verts[:, 0] += x - 0.5 * (x0 + x1)
    verts[:, 1] += y - 0.5 * (y0 + y1)
    ax.add_patch(PathPatch(MplPath(verts, codes), facecolor=color, edgecolor="none", zorder=zorder, lw=0))


def render_preview(path: Path) -> tuple[int, int]:
    fig = plt.figure(figsize=(13.4, 15.2), dpi=160)
    fig.patch.set_facecolor("white")
    gs = fig.add_gridspec(
        4, 2, height_ratios=[0.34, 1.28, 0.92, 0.72], hspace=0.32, wspace=0.18,
        left=0.06, right=0.97, top=0.94, bottom=0.04,
    )

    ax_t = fig.add_subplot(gs[0, :])
    ax_t.set_facecolor("white")
    ax_t.axis("off")
    ax_t.set_xlim(0, 1)
    ax_t.set_ylim(0, 1)
    ax_t.text(0.0, 0.82, "Print-in-Place Hinge Comb  ·  v2.1", fontsize=20, fontweight="bold", color="#1a1a1a", va="top")
    ax_t.text(
        0.0, 0.42,
        "Same hinge geometry as v2, with larger bold bed-face labels.  One body bar, 12 full 3-knuckle PIP hinges.\n"
        "Along each side, neighbors go 45° → 70° overhang from vertical.  Across the bar, the same angle with a\n"
        "different cone depth into the body knuckle: shallow 1.5 mm vs deep 3.0 mm.  Clearance is 0.15 mm everywhere.",
        fontsize=9.6, color="#222", va="top", linespacing=1.45,
    )

    # --- Top-down comb -----------------------------------------------------
    ax = fig.add_subplot(gs[1, :])
    ax.set_facecolor("white")
    # Bar
    ax.add_patch(Rectangle((0, -Y_BAR), BAR_LEN, 2 * Y_BAR,
                           facecolor="#3A3A3A", edgecolor="#1a1a1a", lw=0.7, zorder=2))

    shallow_color = "#E9C46A"
    deep_color = "#2A9D8F"
    for rec_side, color, sign, y_axis, engagement in (
        ("shallow", shallow_color, -1, -AXIS_Y, SHALLOW),
        ("deep", deep_color, +1, +AXIS_Y, DEEP),
    ):
        for i, ang in enumerate(ANGLES):
            xs = hinge_x_bounds(i, engagement)
            if sign > 0:
                py0, py1 = PADDLE_Y0, PADDLE_Y0 + LEAF_LEN
            else:
                py0, py1 = -PADDLE_Y0 - LEAF_LEN, -PADDLE_Y0
            ax.add_patch(Rectangle(
                (xs["leaf_x0"], py0), LEAF_W, py1 - py0,
                facecolor=color, edgecolor="#222", lw=0.6, zorder=3,
            ))
            # Barrel footprints (circles at the joint)
            for xk0, xk1 in ((xs["left0"], xs["left1"]), (xs["leaf_k0"], xs["leaf_k1"]), (xs["right0"], xs["right1"])):
                ax.add_patch(Rectangle(
                    (xk0, y_axis - R_OUTER), xk1 - xk0, 2 * R_OUTER,
                    facecolor="#555" if rec_side == "shallow" and sign < 0 and xk0 != xs["leaf_k0"] else
                    ("#1f6f66" if rec_side == "deep" and xk0 != xs["leaf_k0"] else color),
                    edgecolor="#222", lw=0.4, zorder=5, alpha=0.95,
                ))
            _draw_data_text(ax, xs["mid"], 0.5 * (py0 + py1), f"{ang:g}",
                            LABELS["leaf_size"], "#111", zorder=6)

    for lab in LABELS["bar_labels"]:
        color = "#F4A261" if lab["text"].startswith("DEEP") else (
            "#E9C46A" if lab["text"].startswith("SHAL") else "white"
        )
        _draw_data_text(ax, lab["x"], lab["y"], lab["text"], lab["size"], color, zorder=6)

    ax.set_aspect("equal")
    ax.set_xlim(-6, BAR_LEN + 6)
    ax.set_ylim(-PADDLE_Y0 - LEAF_LEN - 8, PADDLE_Y0 + LEAF_LEN + 8)
    ax.axis("off")
    ax.set_title("Underside / bed-face view  ·  labels right-reading as engraved (mirrored on the part)  ·  do not auto-arrange",
                 fontsize=10.5, color="#222", pad=6)
    ax.text(BAR_LEN / 2, PADDLE_Y0 + LEAF_LEN + 4.5, "deep side  ·  3.0 mm into the body knuckle", ha="center", fontsize=8, color="#1f6f66")
    ax.text(BAR_LEN / 2, -PADDLE_Y0 - LEAF_LEN - 4.5, "shallow side  ·  1.5 mm into the body knuckle", ha="center", fontsize=8, color="#8a6a1f")

    # --- Section diagrams --------------------------------------------------
    ax_s = fig.add_subplot(gs[2, 0])
    _draw_depth_section(ax_s)
    ax_a = fig.add_subplot(gs[2, 1])
    _draw_angle_section(ax_a)

    ax_n = fig.add_subplot(gs[3, :])
    ax_n.set_facecolor("#f7f7f5")
    ax_n.axis("off")
    ax_n.set_xlim(0, 1)
    ax_n.set_ylim(0, 1)
    ax_n.add_patch(FancyBboxPatch((0.01, 0.08), 0.98, 0.84, boxstyle="round,pad=0.012,rounding_size=0.02",
                                  facecolor="#f7f7f5", edgecolor="#cccccc", lw=0.6))
    ax_n.text(0.04, 0.80, "How to test", fontsize=12, fontweight="bold", color="#222", va="top")
    ax_n.text(
        0.04, 0.62,
        "1. Open pip-hinge-comb-plate.3mf, Standard 0.20 mm, labels on the bed, supports off. Do not auto-arrange.\n"
        "2. After it cools, lift each paddle by hand: break-free feel, then swing at least 90° off the bed.\n"
        "3. Score every leaf on the tally sheet: fused / tight / OK / loose, and whether it reaches a clean 90°.\n"
        "4. Compare across the bar at the same angle (1.5 vs 3.0 mm depth) and along a side (45° → 70°).\n"
        "5. A steeper cone packs the same depth into a smaller diameter, which is how later hinges can shrink.",
        fontsize=8.7, color="#222", va="top", linespacing=1.5,
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=160, facecolor="white")
    plt.close(fig)
    from PIL import Image
    im = Image.open(path)
    return im.size


def _draw_depth_section(ax) -> None:
    """Side view along the axis: 1.5 vs 3.0 mm engagement at 45°."""
    ax.set_facecolor("white")
    ax.set_title("Same 45° cone, two depths into the body knuckle", fontsize=10.5, color="#222", pad=6)

    def row(y_off, L, color, caption):
        # Body knuckle block, gap, leaf knuckle, cone into the body
        body = [0, 0 + (L + END_WALL)]
        gap0 = body[1]
        leaf0 = gap0 + CLEARANCE
        leaf1 = leaf0 + LEAF_BARREL
        tip_r = tip_radius(45, L)
        # Housing
        ax.add_patch(MplPolygon(
            [(body[0], y_off - 3.6), (body[1], y_off - 3.6), (body[1], y_off + 3.6), (body[0], y_off + 3.6)],
            closed=True, facecolor="#3B6FA0", edgecolor="#1f3d5c", lw=0.6, alpha=0.35, zorder=1,
        ))
        ax.add_patch(MplPolygon(
            [(leaf0, y_off - 3.6), (leaf1, y_off - 3.6), (leaf1, y_off + 3.6), (leaf0, y_off + 3.6)],
            closed=True, facecolor=color, edgecolor="#333", lw=0.6, alpha=0.4, zorder=1,
        ))
        # Male cone (from leaf face into body)
        face = leaf0  # left face of leaf, cone going -X into the body? Let's draw the right interface.
        # Draw the RIGHT cone: leaf face at leaf1, into a second body knuckle
        body2_0 = leaf1 + CLEARANCE
        body2_1 = body2_0 + L + END_WALL
        ax.add_patch(MplPolygon(
            [(body2_0, y_off - 3.6), (body2_1, y_off - 3.6), (body2_1, y_off + 3.6), (body2_0, y_off + 3.6)],
            closed=True, facecolor="#3B6FA0", edgecolor="#1f3d5c", lw=0.6, alpha=0.35, zorder=1,
        ))
        # Cone into the right body
        tip_x = leaf1 + CLEARANCE + L
        pin = [
            (leaf1, y_off + CONE_R), (tip_x, y_off + tip_r),
            (tip_x, y_off - tip_r), (leaf1, y_off - CONE_R),
        ]
        ax.add_patch(MplPolygon(pin, closed=True, facecolor=color, edgecolor="#333", lw=0.8, zorder=3))
        ax.annotate(
            f"{L:g} mm",
            xy=((leaf1 + tip_x) / 2, y_off + 0.15),
            xytext=((leaf1 + tip_x) / 2, y_off + 5.0),
            ha="center", fontsize=8, color="#222",
            arrowprops=dict(arrowstyle="<->", color="#222", lw=0.7),
        )
        ax.text((leaf0 + leaf1) / 2, y_off, "leaf", ha="center", va="center", fontsize=7, color="#222")
        ax.text((body2_0 + body2_1) / 2 + 0.2, y_off, "body", ha="center", va="center", fontsize=7, color="#14324d")
        ax.text(-0.4, y_off, caption, ha="right", va="center", fontsize=8, color="#222")

    row(8.5, DEEP, "#2A9D8F", "deep")
    row(-2.0, SHALLOW, "#E9C46A", "shallow")
    ax.set_aspect("equal")
    ax.set_xlim(-8, 18)
    ax.set_ylim(-8.5, 15.5)
    ax.axis("off")


def _draw_angle_section(ax) -> None:
    """45° vs 70° from vertical, same 3 mm depth — why steeper cones can be smaller."""
    ax.set_facecolor("white")
    ax.set_title("Overhang is from vertical  ·  70° packs 3 mm into a smaller Δr", fontsize=10.5, color="#222", pad=6)

    def cone_at(x_origin, angle, color):
        L = DEEP
        tan_a = math.tan(math.radians(angle))
        # Use the actual CONE_R tip
        tr = tip_radius(angle, L)
        x1 = x_origin
        x2 = x_origin + L
        top = [(x1, CONE_R), (x2, tr)]
        bot = [(x2, -tr), (x1, -CONE_R)]
        ax.add_patch(MplPolygon(top + bot, closed=True, facecolor=color, edgecolor="#333", lw=0.8, zorder=3))
        # vertical ref at the base, lower side
        ax.plot([x1, x1], [-CONE_R, -CONE_R - 2.6], color="#333", lw=0.6)
        arc = Arc((x1, -CONE_R), 3.2, 3.2, angle=0, theta1=270, theta2=270 + angle, color="#9b2226", lw=1.2)
        ax.add_patch(arc)
        mid = math.radians(270 + angle / 2)
        ax.text(x1 + 2.1 * math.cos(mid), -CONE_R + 2.1 * math.sin(mid),
                f"{angle:g}° from vertical", color="#9b2226", fontsize=7.5, fontweight="bold")
        ax.annotate("", xy=(x1, -CONE_R - 3.4), xytext=(x2, -CONE_R - 3.4),
                    arrowprops=dict(arrowstyle="<->", color="#222", lw=0.7))
        ax.text((x1 + x2) / 2, -CONE_R - 4.0, "3.0 mm deep", ha="center", fontsize=7, color="#222")
        dr = CONE_R - tr
        ax.text(x2 + 0.3, 0, f"Δr {dr:.2f} mm", ha="left", va="center", fontsize=7.5, color="#222")

    cone_at(0.0, 45, "#E9C46A")
    cone_at(12.0, 70, "#2A9D8F")
    ax.plot([-1, 22], [0, 0], color="#444", lw=0.4, ls="--")
    ax.set_aspect("equal")
    ax.set_xlim(-2.5, 22.5)
    ax.set_ylim(-9.5, 6.5)
    ax.axis("off")


def typography_report() -> dict:
    """Before/after glyph sizes for the README and fit-report."""
    def measure_regular(text: str, size: float) -> tuple[float, float]:
        font = FontProperties(fname=font_manager.findfont(
            FontProperties(family="DejaVu Sans", weight="normal")
        ))
        path = TextPath((0, 0), text, size=size, prop=font)
        pts = np.vstack([np.asarray(poly) for poly in path.to_polygons() if len(poly) >= 3])
        return float(pts[:, 0].max() - pts[:, 0].min()), float(pts[:, 1].max() - pts[:, 1].min())

    v2_leaf_w, v2_leaf_h = measure_regular("70°", V2_LEAF_TEXT)
    v2_clr_w, v2_clr_h = measure_regular("0.15", V2_BAR_CLR_TEXT)
    v2_depth_w, v2_depth_h = measure_regular("SHALLOW  1.5", V2_BAR_DEPTH_TEXT)
    v2_end_w, v2_end_h = measure_regular("70", V2_BAR_END_TEXT)
    leaf_w, leaf_h = measure_text("70", LABELS["leaf_size"])
    clr = next(l for l in LABELS["bar_labels"] if l["text"] == BAR_CLR_LABEL)
    shal = next(l for l in LABELS["bar_labels"] if l["text"] == BAR_SHAL_LABEL)
    deep = next(l for l in LABELS["bar_labels"] if l["text"] == BAR_DEEP_LABEL)
    end = next(l for l in LABELS["bar_labels"] if l["text"] == "70")
    return {
        "font": "DejaVu Sans Bold",
        "engrave_depth_mm": ENGRAVE,
        "min_margin_mm": LABEL_MARGIN,
        "nominal_stroke_per_em": 0.13,
        "v2_leaf_example": "70°",
        "v2_leaf_size_mm": V2_LEAF_TEXT,
        "v2_leaf_width_mm": v2_leaf_w,
        "v2_leaf_height_mm": v2_leaf_h,
        "v21_leaf_example": "70",
        "v21_leaf_size_mm": LABELS["leaf_size"],
        "v21_leaf_width_mm": leaf_w,
        "v21_leaf_height_mm": leaf_h,
        "v2_clr_size_mm": V2_BAR_CLR_TEXT,
        "v2_clr_width_mm": v2_clr_w,
        "v2_clr_height_mm": v2_clr_h,
        "v21_clr_size_mm": clr["size"],
        "v21_clr_width_mm": clr["w"],
        "v21_clr_height_mm": clr["h"],
        "v2_depth_example": "SHALLOW  1.5 / DEEP  3.0",
        "v2_depth_size_mm": V2_BAR_DEPTH_TEXT,
        "v2_depth_width_mm": v2_depth_w,
        "v2_depth_height_mm": v2_depth_h,
        "v21_depth_example": "SHAL 1.5 / DEEP 3",
        "v21_depth_size_mm": shal["size"],
        "v21_depth_width_mm": shal["w"],
        "v21_depth_height_mm": shal["h"],
        "v21_shal": {k: shal[k] for k in ("text", "size", "x", "y", "w", "h")},
        "v21_deep": {k: deep[k] for k in ("text", "size", "x", "y", "w", "h")},
        "v2_end_example": "45 / 70",
        "v2_end_size_mm": V2_BAR_END_TEXT,
        "v2_end_width_mm": v2_end_w,
        "v2_end_height_mm": v2_end_h,
        "v21_end_size_mm": end["size"],
        "v21_end_width_mm": end["w"],
        "v21_end_height_mm": end["h"],
        "approx_min_stroke_mm": 0.13 * min(LABELS["leaf_size"], clr["size"], shal["size"], end["size"]),
        "dimension_changes": "none — paddle, bar, knuckle, clearance, angle and depth are unchanged from v2",
    }


def write_readme(report: dict) -> None:
    lines = []
    add = lines.append
    add("# Print-in-Place Hinge Comb  ·  v2.1 (latest)")
    add("")
    add("This is the same comb as v2, with **larger bold engraved labels**. Hinge geometry, clearances, angles, and depths are unchanged. Each leaf is a **full 3-knuckle print-in-place hinge** that should swing at least 90° off the bed, in the same comb layout as the Windrose / Bambu forum “Print in Place Tolerance Test,” but the variables are angle and engagement depth rather than clearance.")
    add("")
    add("Latest file to slice: `pip-hinge-comb-plate.3mf`.")
    add("")
    add("## Layout")
    add("")
    add("- One central body bar, 6 paddle leaves on each long side (**12 hinges**).")
    add("- Each hinge is three barrels on a horizontal axis: body knuckle, leaf knuckle, body knuckle. The leaf knuckle has a male cone on each end that engages a female socket in the adjacent body knuckle, so the leaf is captured and can swing on its own.")
    add("- **Along a side**, neighbors are 45°, 50°, 55°, 60°, 65°, 70°.")
    add("- **Directly across** the bar, the two leaves share the same angle and differ only in how far the cone goes into the body knuckle: **shallow 1.5 mm** on one side, **deep 3.0 mm** on the other.")
    add("- **Clearance is 0.15 mm everywhere** that parts must stay separate: around the cones (true normal air gap), in the 0.15 mm axial gap between knuckle faces, and in the 0.15 mm gap between each leaf and the bar.")
    add("")
    add("## Overhang-angle convention")
    add("")
    add("The engraved angles are **overhang from vertical**, the usual 3D-printing convention and the same one BOSL2 uses for print-in-place cones. 0° is a vertical wall; 90° is a horizontal ceiling. The downward-facing side of the cone is what the printer has to hang, and that is the angle on the leaf. This is **not** the angle from the bed / horizontal.")
    add("")
    add("A 45° cone is the common starting point. A 70° cone is pointier and a steeper overhang. The P1P already clears overhang tests to 70°, so the top of this range is a fair test.")
    add("")
    add("## Why depth and why these two depths")
    add("")
    add("For a cone, engagement depth into the adjacent knuckle is")
    add("")
    add("    L = Δr × tan(α)")
    add("")
    add("where α is the overhang from vertical and Δr is how much the radius shrinks from the cone base to the tip. A larger angle gives more depth for the same diameter — or the same depth in a smaller hinge, which is why a steeper cone is what lets you shrink later designs.")
    add("")
    add("| | Shallow side | Deep side |")
    add("| --- | --- | --- |")
    add("| Engagement into the body knuckle | **1.5 mm** | **3.0 mm** |")
    add("| What it is testing | Short capture: does a stubby cone still swing cleanly? | Longer capture: less wobble, but more overhang surface to print |")
    add("")
    add("Both sides use the **same cone base diameter (7.0 mm)** and the **same knuckle outside diameter (10.5 mm)** so size does not confound the comparison. Those diameters are set by the hardest fit: a 3.0 mm deep cone at 45°, which still ends in a 0.50 mm tip (Δr = 3.0 mm at 45°). At 70°, the same 3.0 mm depth only needs Δr = 1.09 mm — the extra diameter is unused, which is the “you could make this hinge smaller” lesson.")
    add("")
    add("## Dimensions")
    add("")
    add("| Quantity | Value |")
    add("| --- | --- |")
    add(f"| Clearance (radial / axial / leaf-to-bar) | {CLEARANCE} mm |")
    add(f"| Cone base diameter | {2*CONE_R:.2f} mm |")
    add(f"| Knuckle outside diameter | {2*R_OUTER:.2f} mm |")
    add(f"| Wall around the socket | {WALL:.2f} mm |")
    add(f"| Leaf (middle) knuckle length | {LEAF_BARREL:.2f} mm |")
    add(f"| Body-knuckle back wall | {END_WALL:.2f} mm |")
    add(f"| Deep hinge length along the axis | {HINGE_DEEP:.2f} mm |")
    add(f"| Shallow hinge length along the axis | {HINGE_SHALLOW:.2f} mm |")
    add(f"| Leaf paddle | {LEAF_W:.2f} × {LEAF_LEN:.2f} × {LEAF_T:.2f} mm |")
    add(f"| Bar thickness | {BAR_T:.2f} mm |")
    add(f"| Pitch along the bar | {PITCH:.2f} mm |")
    add(f"| Bar length (plate X) | {BAR_LEN:.2f} mm |")
    add(f"| Plate width (Y, leaf tip to leaf tip) | {2*(PADDLE_Y0+LEAF_LEN):.2f} mm |")
    add("")
    add("The plate is about 125 × 60 mm, under the 150 mm target, and fits the P1P and the U1 with room to spare. Plate size is unchanged from v2.")
    add("")
    add("## Labels (v2.1 typography)")
    add("")
    add("All labels are **DejaVu Sans Bold**, engraved 0.40 mm deep on the bed face and **mirrored** so they read correctly on the underside. Strokes are about 0.13 × font size (well above 0.6 mm at these sizes). Every glyph stays at least 1 mm from edges and from the barrels. The degree symbol was dropped on the leaves, and the long bar captions were shortened to `DEEP 3` and `SHAL 1.5`, so the letters could grow. Bar captions are staggered along the length of the bar (`SHAL 1.5` on the shallow side, `0.15` in the middle, `DEEP 3` on the deep side) instead of being stacked in one column, which is what makes the larger size possible. Paddle and bar dimensions are the same as v2.")
    add("")
    add("| Label | v2 (regular) | v2.1 (bold) | Glyph height v2 → v2.1 |")
    add("| --- | --- | --- | --- |")
    typo = report["typography"]
    add(f"| Leaf angles | `{typo['v2_leaf_example']}` at {typo['v2_leaf_size_mm']:.2f} mm | `{typo['v21_leaf_example']}` at {typo['v21_leaf_size_mm']:.2f} mm | {typo['v2_leaf_height_mm']:.2f} → {typo['v21_leaf_height_mm']:.2f} mm |")
    add(f"| Clearance on the bar | `0.15` at {typo['v2_clr_size_mm']:.2f} mm | `0.15` at {typo['v21_clr_size_mm']:.2f} mm | {typo['v2_clr_height_mm']:.2f} → {typo['v21_clr_height_mm']:.2f} mm |")
    add(f"| Deep / shallow on the bar | `DEEP  3.0` / `SHALLOW  1.5` at {typo['v2_depth_size_mm']:.2f} mm | `DEEP 3` / `SHAL 1.5` at {typo['v21_depth_size_mm']:.2f} mm | {typo['v2_depth_height_mm']:.2f} → {typo['v21_depth_height_mm']:.2f} mm |")
    add(f"| Bar-end 45 / 70 | `{typo['v2_end_example']}` at {typo['v2_end_size_mm']:.2f} mm | `45` / `70` at {typo['v21_end_size_mm']:.2f} mm | {typo['v2_end_height_mm']:.2f} → {typo['v21_end_height_mm']:.2f} mm |")
    add("")
    add("The small separate `CLR` caption from v2 is folded into the larger `0.15`.")
    add("")
    add("## Angle / depth table")
    add("")
    add("| Leaf | Side | Angle (from vertical) | Depth | Tip radius at 7 mm base |")
    add("| --- | --- | --- | --- | --- |")
    for engagement, side in ((SHALLOW, "shallow"), (DEEP, "deep")):
        for ang in ANGLES:
            tr = tip_radius(ang, engagement)
            add(f"| {side[0].upper()}{ang:g} | {side} | {ang:g}° | {engagement:g} mm | {tr:.2f} mm |")
    add("")
    add("## How to print")
    add("")
    add("1. Open `pip-hinge-comb-plate.3mf` in Bambu Studio or Snapmaker Orca.")
    add("2. Use **Standard 0.20 mm**. If the slicer opens only the shapes, pick that preset yourself (3 walls, 15% infill, no supports).")
    add("3. **Do not auto-arrange.** The body and the 12 leaves are already in their assembled positions. Spreading them apart will ruin the hinges.")
    add("4. Print with the engraved labels on the bed. They are mirrored so they read correctly on the underside: the angle (without a degree symbol) is on each leaf; `SHAL 1.5`, `0.15`, and `DEEP 3` are staggered along the bar, with `45` and `70` at the ends.")
    add("5. Turn supports off. Enable about **0.20 mm elephant-foot compensation**. The knuckle faces also have a small bottom chamfer so the first layer is less likely to weld the 0.15 mm axial gaps.")
    add("6. Use the same Elegoo PLA and the same 0.20 mm profile you will use for real PIP parts.")
    add("")
    add("## How to test")
    add("")
    add("After the plate cools, work one leaf at a time and write the result on `results-tally.csv`:")
    add("")
    add("1. **Break-free.** A gentle lift or twist should free the joint. Note fused / hard / medium / easy. Do not pry with tools on the first try.")
    add("2. **Swing.** Lift the paddle at least 90° off the bed, then back. Feel for crunching (droop or strings) versus a smooth action.")
    add("3. **Wobble.** Hold the bar and wiggle the leaf around and along the axis. Score none / slight / lots.")
    add("4. **Compare.** At each angle, is 3.0 mm clearly steadier than 1.5 mm? Along a side, does 45° print cleaner than 70°, and does 70° still clear? The working pair (angle + depth) is what you should use when you start shrinking a hinge.")
    add("")
    add("## Files")
    add("")
    add("- `pip-hinge-comb-plate.3mf` — the plate to slice (body + 12 leaves, pre-assembled)")
    add("- `stls/` — `body.stl` and one STL per leaf (`deep-45.stl`, `shallow-45.stl`, …), already in position")
    add("- `preview.png` — labeled comb preview")
    add("- `results-tally.csv` / `results-tally.md` — score sheet")
    add("- `generate.py` — this generator")
    add("- `pip-hinge-comb-v2.1.zip` — everything in one archive")
    add("")
    add("The previous v2 comb (same hinges, smaller regular-weight labels) sits next to this folder as `v2 - hinge comb`. The v1 separate-coupon pin test is archived as `old - v1 coupons`. It was not a full hinge and should not be printed for this purpose.")
    add("")
    add("## Caveats")
    add("")
    add("- 70° is a steep overhang on the underside of the cone. If those leaves droop and lock, use 60° or 65° in real parts, or keep the deeper 3.0 mm engagement only at shallower angles.")
    add("- 1.5 mm at 70° is a very slight taper (tip radius almost the full 3.5 mm). It may feel looser or be easier to pull than the same depth at 45°.")
    add("- Horizontal barrels are slightly faceted by layer lines, so the clearance is not a perfect circle.")
    add("- The 3MF stores the 0.20 mm setting as metadata. If Bambu Studio opens it as only the shapes, pick Standard 0.20 yourself.")
    add("- This comb is a motion test, not a first-layer or flow test. Tune those first if tight hinges fuse at the bed.")
    add("")
    (OUT / "README.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def write_tally() -> None:
    fields = [
        "leaf_id", "side", "angle_deg_from_vertical", "engagement_mm",
        "broke_free", "break_free_force", "swings_90", "swing_feel", "wobble",
        "printer", "filament", "date", "notes",
    ]
    rows = []
    for side, engagement in (("shallow", SHALLOW), ("deep", DEEP)):
        for ang in ANGLES:
            rows.append({
                "leaf_id": f"{side}-{ang:g}",
                "side": side,
                "angle_deg_from_vertical": ang,
                "engagement_mm": engagement,
                "broke_free": "",
                "break_free_force": "",
                "swings_90": "",
                "swing_feel": "",
                "wobble": "",
                "printer": "",
                "filament": "Elegoo PLA",
                "date": "",
                "notes": "",
            })
    with (OUT / "results-tally.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)
    md = [
        "# PIP hinge comb v2.1 — results tally",
        "",
        "Printer: ________    Filament: Elegoo PLA ________    Date: ________    Layer height: 0.20 mm    Clearance: 0.15 mm",
        "",
        "Break-free force: fused / hard / medium / easy.  Swing feel: crunchy / ok / smooth.  Wobble: none / slight / lots.",
        "",
        "| Leaf | Side | Angle (from vert.) | Depth | Broke free? | Force | Swings 90°? | Swing | Wobble | Notes |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for r in rows:
        md.append(
            f"| {r['leaf_id']} | {r['side']} | {r['angle_deg_from_vertical']:g}° | {r['engagement_mm']:g} mm |  |  |  |  |  |  |"
        )
    md += [
        "",
        "Working pair I will use:  angle ______ °    depth ______ mm    clearance 0.15 mm",
        "",
    ]
    (OUT / "results-tally.md").write_text("\n".join(md), encoding="utf-8")


def main() -> None:
    stl_dir = OUT / "stls"
    stl_dir.mkdir(parents=True, exist_ok=True)

    print(f"Bar length {BAR_LEN:.2f} mm, plate width {2*(PADDLE_Y0+LEAF_LEN):.2f} mm")
    print(f"Deep hinge {HINGE_DEEP:.2f}, shallow hinge {HINGE_SHALLOW:.2f}, pitch {PITCH:.2f}")
    typo = typography_report()
    print(
        f"Labels v2.1 bold: leaf {typo['v21_leaf_size_mm']:.2f} mm "
        f"(was {typo['v2_leaf_size_mm']:.2f}), "
        f"0.15 {typo['v21_clr_size_mm']:.2f} (was {typo['v2_clr_size_mm']:.2f}), "
        f"DEEP/SHAL {typo['v21_depth_size_mm']:.2f} (was {typo['v2_depth_size_mm']:.2f}), "
        f"ends {typo['v21_end_size_mm']:.2f} (was {typo['v2_end_size_mm']:.2f})"
    )
    for lab in LABELS["bar_labels"]:
        print(
            f"  bar {lab['text']!r} size={lab['size']:.2f} "
            f"at ({lab['x']:.2f},{lab['y']:.2f}) "
            f"box {lab['w']:.2f}x{lab['h']:.2f} "
            f"[{lab['x0']:.2f}..{lab['x1']:.2f}, {lab['y0']:.2f}..{lab['y1']:.2f}]"
        )
    print("Building body…")
    body_m, records = make_body()
    body_mesh = manifold_to_trimesh(body_m)
    export_stl(body_mesh, stl_dir / "body.stl")
    meshes = {"body": body_mesh}
    reports = [mesh_report("body", body_mesh)]
    leaf_info = []
    failures = []

    for rec in records:
        name = f"{rec['side']}-{rec['angle']:g}"
        print(f"Building leaf {name} …")
        leaf_m = make_leaf(rec)
        # Clearance vs body at the printed pose (0°)
        inter0 = leaf_m ^ body_m
        inter0_v = 0.0 if inter0.is_empty() else float(inter0.volume())
        gap0 = float(leaf_m.min_gap(body_m, 2.0))
        # 90° swing: lift the paddle off the bed
        # +Y (deep) leaves: +90° about X; -Y (shallow) leaves: -90° about X
        swing = 90.0 if rec["sign"] > 0 else -90.0
        leaf90 = rotate_about_axis(leaf_m, rec["y_axis"], swing)
        inter90 = leaf90 ^ body_m
        inter90_v = 0.0 if inter90.is_empty() else float(inter90.volume())
        gap90 = float(leaf90.min_gap(body_m, 2.0))
        mesh = manifold_to_trimesh(leaf_m)
        export_stl(mesh, stl_dir / f"{name}.stl")
        meshes[name] = mesh
        reports.append(mesh_report(name, mesh))
        info = {
            "name": name,
            "side": rec["side"],
            "angle_deg_from_vertical": rec["angle"],
            "engagement_mm": rec["engagement"],
            "tip_radius_mm": tip_radius(rec["angle"], rec["engagement"]),
            "intersection_0deg_mm3": inter0_v,
            "min_gap_0deg_mm": gap0,
            "intersection_90deg_mm3": inter90_v,
            "min_gap_90deg_mm": gap90,
            "watertight": bool(mesh.is_watertight),
        }
        leaf_info.append(info)
        print(
            f"  gap0={gap0:.3f} inter0={inter0_v:.4f}  "
            f"gap90={gap90:.3f} inter90={inter90_v:.4f}  wt={mesh.is_watertight}"
        )
        ok_clear = (inter0_v <= 1e-6) and (gap0 + 1e-3 >= CLEARANCE * 0.85)
        ok_swing = inter90_v <= 1e-6
        if not ok_clear or not ok_swing or not mesh.is_watertight:
            failures.append({**info, "ok_clear": ok_clear, "ok_swing": ok_swing})

    if not body_mesh.is_watertight:
        failures.append({"name": "body", "watertight": False})
    if failures:
        print("FAILURES:")
        print(json.dumps(failures, indent=2))
        raise SystemExit("Mesh, clearance, or 90° swing checks failed")

    write_3mf(meshes, OUT / "pip-hinge-comb-plate.3mf")
    print("wrote plate 3mf")
    w, h = render_preview(OUT / "preview.png")
    print(f"wrote preview {w}x{h}")

    report = {
        "name": "Print-in-Place Hinge Comb v2.1",
        "layer_height_mm": LAYER_HEIGHT,
        "clearance_mm": CLEARANCE,
        "typography": typography_report(),
        "angle_convention": "overhang degrees from vertical (BOSL2 / 3D-printing convention)",
        "shallow_engagement_mm": SHALLOW,
        "deep_engagement_mm": DEEP,
        "cone_base_diameter_mm": 2 * CONE_R,
        "knuckle_od_mm": 2 * R_OUTER,
        "bar_length_mm": BAR_LEN,
        "plate_width_mm": 2 * (PADDLE_Y0 + LEAF_LEN),
        "pitch_mm": PITCH,
        "preview_px": [w, h],
        "leaves": leaf_info,
        "meshes": reports,
    }
    (OUT / "fit-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    write_readme(report)
    write_tally()

    zip_path = OUT / "pip-hinge-comb-v2.1.zip"
    include = [
        "generate.py", "README.md", "results-tally.csv", "results-tally.md",
        "print-settings-standard-0.20.json", "preview.png",
        "pip-hinge-comb-plate.3mf", "fit-report.json",
    ]
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for name in include:
            zf.write(OUT / name, arcname=name)
        for p in sorted(stl_dir.glob("*.stl")):
            zf.write(p, arcname=f"stls/{p.name}")
    print("wrote", zip_path, "bytes", zip_path.stat().st_size)


if __name__ == "__main__":
    main()
