#!/usr/bin/env python3
"""v3 finer Z-taper bowtie test.

Same geometry and angle definition as the printed v2 coupon
(/workspace/shelf-test/v2): through-thickness draft per wall, top larger,
bottom narrower, keys print narrow-end-down. Plan-view flank is a separate
constant 25°. Uniform CLEARANCE = 0.15 mm per side at every height.

Males: 2.5°, 3.0°, 3.5°. Females: 0.5°, 1.0°, 1.5°. Ranges were swapped
so the male is the steeper draft, matching the printed press-fit direction
(4° male in 2° female, and 6° male in 4° female). Several pairs are
predicted to press at the top, close to the 4-in-2 result of −0.018 mm/side.

Labels are engraved on the BOTTOM (bed) face only, mirrored so they read
correctly when you look at the underside. Print every part label-down:
keys narrow-end-down, sides pockets-up. Five separate bodies, no supports.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
import trimesh
from matplotlib import font_manager
from matplotlib.collections import PolyCollection
from matplotlib.font_manager import FontProperties
from matplotlib.patches import FancyArrowPatch, FancyBboxPatch, PathPatch, Polygon as MplPolygon, Rectangle
from matplotlib.path import Path as MPath
from matplotlib.textpath import TextPath
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
from manifold3d import (
    CrossSection,
    Error,
    FillRule,
    JoinType,
    Manifold,
    Mesh,
    set_circular_segments,
)

OUT = Path(__file__).resolve().parent
set_circular_segments(64)

# --- Plan-view bowtie (identical to v2), at the KEY BOTTOM (narrow end) ---
ANGLE_DEG = 25.0
WAIST = 6.0
WING = 6.0
KEY_LENGTH = 2 * WING
TIP = WAIST + 2 * WING * math.tan(math.radians(ANGLE_DEG))
CLEARANCE = 0.15  # mm per side, applied at every height
KEY_THICKNESS = 4.8
POCKET_DEPTH = 5.0
SHELF_THICKNESS = 8.0
CHAMFER = 0.5
WAIST_FILLET = 1.0
PITCH = 20.0
END_MARGIN = 12.0
N_POCKETS = 3
BODY_DEPTH = 22.0
LENGTH = 2 * END_MARGIN + (N_POCKETS - 1) * PITCH  # 64
LAP_THICKNESS = 2.0
LAP_WIDTH = 4.0
LAP_CLEARANCE = 0.20
ENGRAVE = 0.5
TEXT_H = 6.5          # side-body preferred cap; keys auto-fit so the 1 mm stem still has a 1 mm margin
TEXT_STROKE = 1.0     # mm stem width (2.5 nozzle widths); floor 0.8
TEXT_STROKE_MIN = 0.8
LABEL_MARGIN = 1.0
_LABEL_FITS: dict = {}
GAP = 8.0
TOP_EDGE_CHAMFER = 0.8

# v3 ranges, taken literally
MALE_DRAFTS = (2.5, 3.0, 3.5)
FEMALE_DRAFTS = (0.5, 1.0, 1.5)
POCKET_CENTERS = [END_MARGIN + i * PITCH for i in range(N_POCKETS)]
POCKET_FLOOR = SHELF_THICKNESS - POCKET_DEPTH  # 3.0

# Recorded v2 cross-pairs (for the explainer, not part of this plate)
PREV_PAIRS = ((4.0, 2.0), (6.0, 4.0))
REF_4IN2_GAP = None  # filled after flare() is defined, see _init_ref()


def deg_slug(theta: float) -> str:
    return f"{theta:g}".replace(".", "p") + "deg"


def key_part_name(theta: float) -> str:
    return f"bowtie_key_{deg_slug(theta)}"


def top_gap_mm(male: float, female: float, height: float = KEY_THICKNESS) -> float:
    """Predicted XY clearance per side at `height` above the pocket floor / key bottom.

    Positive = gap (loose). Negative = interference (press / wedge).
    """
    return CLEARANCE + flare(female, height) - flare(male, height)


def flare(theta_deg: float, height: float) -> float:
    """XY offset per side produced by a draft of `theta_deg` over `height` mm."""
    return height * math.tan(math.radians(theta_deg))


def bowtie_points() -> np.ndarray:
    w = WAIST / 2.0
    t = TIP / 2.0
    d = WING
    # CCW, required by FillRule.Positive
    return np.array(
        [
            [-w, 0.0],
            [-t, -d],
            [t, -d],
            [w, 0.0],
            [t, d],
            [-t, d],
        ],
        dtype=np.float64,
    )


def nominal_cs() -> CrossSection:
    cs = CrossSection([bowtie_points()], FillRule.Positive)
    if WAIST_FILLET > 0:
        cs = cs.offset(WAIST_FILLET, JoinType.Round).offset(-WAIST_FILLET, JoinType.Round)
    return cs


def rings_of(cs: CrossSection) -> list[np.ndarray]:
    out = []
    for poly in cs.to_polygons():
        pts = np.asarray(poly, dtype=np.float64)
        if len(pts) < 3:
            continue
        if np.allclose(pts[0], pts[-1]):
            pts = pts[:-1]
        if len(pts) >= 3:
            out.append(pts)
    return out


def to_manifold(m: Manifold) -> Manifold:
    if m.status() != Error.NoError:
        raise RuntimeError(f"Manifold error: {m.status()}")
    if m.is_empty():
        raise RuntimeError("Manifold is empty")
    return m


def manifold_to_trimesh(m: Manifold, simplify_tol: float = 0.01) -> trimesh.Trimesh:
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


def resample_ring(pts: np.ndarray, n: int, start: str = "maxy") -> np.ndarray:
    if np.allclose(pts[0], pts[-1]):
        pts = pts[:-1]
    area = 0.5 * np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - pts[:, 1] * np.roll(pts[:, 0], -1))
    if area < 0:
        pts = pts[::-1]
    if start == "maxy":
        i0 = int(np.argmax(pts[:, 1]))
        pts = np.roll(pts, -i0, axis=0)
    closed = np.vstack([pts, pts[0]])
    seg = np.linalg.norm(np.diff(closed, axis=0), axis=1)
    s = np.concatenate([[0.0], np.cumsum(seg)])
    u = np.linspace(0.0, s[-1], n, endpoint=False)
    x = np.interp(u, s, closed[:, 0])
    y = np.interp(u, s, closed[:, 1])
    return np.column_stack([x, y])


def loft_stack(stations: list[tuple[float, np.ndarray]], n: int = 256) -> Manifold:
    rings = [resample_ring(ring, n) for _, ring in stations]
    zs = [z for z, _ in stations]
    verts = np.vstack([np.column_stack([r, np.full(n, z)]) for r, z in zip(rings, zs)])
    faces: list[list[int]] = []
    n_st = len(stations)
    for s in range(n_st - 1):
        a = s * n
        b = (s + 1) * n
        for i in range(n):
            j = (i + 1) % n
            faces.append([a + i, a + j, b + j])
            faces.append([a + i, b + j, b + i])

    def cap(offset: int, reverse: bool) -> None:
        import mapbox_earcut as earcut

        ring = verts[offset : offset + n, :2]
        idx = earcut.triangulate_float64(ring, np.array([n], dtype=np.uint32))
        tris = np.asarray(idx, dtype=np.int64).reshape(-1, 3)
        if reverse:
            tris = tris[:, ::-1]
        faces.extend((tris + offset).tolist())

    cap(0, reverse=True)
    cap((n_st - 1) * n, reverse=False)
    mesh = Mesh(
        vert_properties=np.asarray(verts, dtype=np.float32),
        tri_verts=np.asarray(faces, dtype=np.uint32),
    )
    return to_manifold(Manifold(mesh))


def key_profiles(theta: float) -> tuple[CrossSection, CrossSection]:
    """Bottom (narrow, nominal size) and top (flared) profiles of the key."""
    bot = nominal_cs()
    top = bot.offset(flare(theta, KEY_THICKNESS), JoinType.Round)
    return bot, top


def pocket_profile_at(theta: float, height_from_floor: float) -> CrossSection:
    return nominal_cs().offset(CLEARANCE + flare(theta, height_from_floor), JoinType.Round)


LABEL_FONT_PATH = "/usr/share/fonts/truetype/sand-box/google/Barlow Condensed/BarlowCondensed-Black.ttf"
# Barlow Condensed Black I-stem is 0.941 mm at cap 5.0, so ~0.1882 * size.


def _label_font() -> FontProperties:
    return FontProperties(fname=LABEL_FONT_PATH)


def stem_width_mm(size: float) -> float:
    """I-stem width of the label font at `size` (no extra offset)."""
    return 0.941 * (float(size) / 5.0)


def text_cs(text: str, size: float, stroke: float = 0.0) -> CrossSection:
    """Barlow Condensed Black outlines. Optional `stroke` offset is unused by default:
    this face already reaches a 1.0 mm stem at cap 5.3 mm without closing open figures."""
    path = TextPath((0, 0), text, size=size, prop=_label_font())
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


def bottom_label(text: str, size: float = TEXT_H, stroke: float = 0.0) -> CrossSection:
    """Centered, mirrored in X so the underside reads correctly after a pancake flip."""
    return oriented_bottom_label(text, size, rot=0.0, stroke=stroke)


def oriented_bottom_label(text: str, size: float = TEXT_H, rot: float = 0.0, stroke: float = 0.0) -> CrossSection:
    """Rotate the readable glyph first, then X-mirror for the bed face.

    Rotation and reflection do not commute: mirroring first and then rotating
    produces backwards digits when the part is flipped to read.
    """
    cs = center_cs(text_cs(text, size, stroke=stroke))
    if abs(rot) > 1e-9:
        cs = cs.rotate(rot)
    return cs.scale((-1.0, 1.0))


def fit_bottom_label(text: str, max_w: float, max_h: float, margin: float = LABEL_MARGIN,
                     preferred: float = TEXT_H, min_size: float = 3.2) -> tuple[CrossSection, float, float]:
    """Largest cap that keeps `text` inside (max_w x max_h) with `margin`.

    Prefers a cap whose I-stem is at least TEXT_STROKE (1.0 mm). Falls back to
    any cap whose stem is at least TEXT_STROKE_MIN (0.8 mm). Returns (cs, cap, stem).
    """
    inner_w = max_w - 2.0 * margin
    inner_h = max_h - 2.0 * margin
    if inner_w <= 0 or inner_h <= 0:
        raise RuntimeError(f"no room for label {text!r} in {max_w:.2f}x{max_h:.2f} with {margin} mm margin")
    best = None
    size = float(preferred)
    while size >= min_size - 1e-9:
        cs = bottom_label(text, size)
        x0, y0, x1, y1 = cs.bounds()
        if (x1 - x0) <= inner_w + 1e-6 and (y1 - y0) <= inner_h + 1e-6:
            stem = stem_width_mm(size)
            cand = (cs, size, stem)
            if stem + 1e-6 >= TEXT_STROKE:
                return cand
            if best is None and stem + 1e-6 >= TEXT_STROKE_MIN:
                best = cand
        size -= 0.1
    if best is not None:
        return best
    raise RuntimeError(f"label {text!r} does not fit in {inner_w:.2f}x{inner_h:.2f} mm with a {TEXT_STROKE_MIN} mm stem")


def cs_to_shapely(cs: CrossSection):
    from shapely.geometry import Polygon

    sh = None
    for r in cs.to_polygons():
        pts = np.asarray(r, dtype=np.float64)
        if len(pts) < 3:
            continue
        poly = Polygon(pts)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if poly.is_empty:
            continue
        sh = poly if sh is None else sh.symmetric_difference(poly)
    return sh


def add_shapely_patch(ax, geom, **kw):
    """Fill a shapely polygon / multipolygon, honoring holes (even-odd)."""
    if geom is None or geom.is_empty:
        return
    geoms = [geom] if geom.geom_type == "Polygon" else list(geom.geoms)
    verts, codes = [], []
    for poly in geoms:
        ext = np.asarray(poly.exterior.coords)
        verts.append(ext[0]); codes.append(MPath.MOVETO)
        for pt in ext[1:]:
            verts.append(pt); codes.append(MPath.LINETO)
        verts.append(ext[0]); codes.append(MPath.CLOSEPOLY)
        for inter in poly.interiors:
            pts = np.asarray(inter.coords)
            verts.append(pts[0]); codes.append(MPath.MOVETO)
            for pt in pts[1:]:
                verts.append(pt); codes.append(MPath.LINETO)
            verts.append(pts[0]); codes.append(MPath.CLOSEPOLY)
    if verts:
        ax.add_patch(PathPatch(MPath(verts, codes), **kw))


def flip_shapely_x(geom, origin_x: float = 0.0):
    from shapely import affinity

    return affinity.scale(geom, xfact=-1.0, yfact=1.0, origin=(origin_x, 0.0))


def fit_label_in_face(text: str, face_cs: CrossSection, margin: float = LABEL_MARGIN,
                      rot: float = 0.0, preferred: float = TEXT_H, min_size: float = 3.0,
                      oy_span: tuple[float, float] = (-3.0, 3.0), oy_steps: int = 25):
    """Largest cap whose (optionally rotated) label stays `margin` inside `face_cs`.

    Returns (cs, cap, stem, ox, oy, rot). Prefers a 1.0 mm stem, then 0.8 mm, then
    the largest cap that still respects the outline margin (never clipped).
    """
    safe_cs = face_cs.offset(-margin, JoinType.Round)
    if safe_cs is None or safe_cs.is_empty():
        raise RuntimeError(f"no safe region for label {text!r} with {margin} mm margin")
    safe = cs_to_shapely(safe_cs)
    oys = [0.0] if abs(rot) < 1e-9 else list(np.linspace(oy_span[0], oy_span[1], oy_steps))
    best_target = best_min = best_any = None
    size = float(preferred)
    while size >= min_size - 1e-9:
        stem = stem_width_mm(size)
        for oy in oys:
            lab = oriented_bottom_label(text, size, rot=rot).translate((0.0, float(oy)))
            sh = cs_to_shapely(lab)
            if sh is None or sh.is_empty or not safe.contains(sh):
                continue
            cand = (lab, float(size), float(stem), 0.0, float(oy), float(rot))
            if best_any is None:
                best_any = cand
            if stem + 1e-6 >= TEXT_STROKE and best_target is None:
                return cand
            if stem + 1e-6 >= TEXT_STROKE_MIN and best_min is None:
                best_min = cand
            break
        size -= 0.05
    picked = best_target or best_min or best_any
    if picked is None:
        raise RuntimeError(f"label {text!r} does not fit inside the face with a {margin} mm margin")
    return picked


def engrave_bottom(solid: Manifold, cs: CrossSection, ox: float, oy: float, depth: float = ENGRAVE) -> Manifold:
    cutter = cs.translate((ox, oy)).extrude(depth + 0.15).translate((0.0, 0.0, -0.05))
    return to_manifold(solid - cutter)


def make_key(theta: float) -> Manifold:
    bot, top = key_profiles(theta)
    bot_ch = bot.offset(-CHAMFER, JoinType.Round)
    at_ch = bot.offset(flare(theta, CHAMFER), JoinType.Round)
    stations = [
        (0.0, rings_of(bot_ch)[0]),
        (CHAMFER, rings_of(at_ch)[0]),
        (KEY_THICKNESS, rings_of(top)[0]),
    ]
    key = loft_stack(stations)
    # The chamfered bed is a bowtie, not a rectangle: horizontal "3.5°" at a
    # 1 mm stem clips the waist. Run the label along the long axis (-90°) and
    # size every key from the widest string so stroke weight stays consistent
    # and the 1 mm outline margin is never broken.
    if "_key_style" not in _LABEL_FITS:
        _, size, stem, ox, oy, rot = fit_label_in_face(
            "2.5°", bot_ch, margin=LABEL_MARGIN, rot=-90.0, preferred=TEXT_H
        )
        _LABEL_FITS["_key_style"] = {
            "cap_mm": size, "stroke_mm": stem, "ox": ox, "oy": oy, "rot": rot,
            "margin_mm": LABEL_MARGIN,
        }
    st = _LABEL_FITS["_key_style"]
    label = oriented_bottom_label(f"{theta:g}°", st["cap_mm"], rot=st["rot"]).translate((st["ox"], st["oy"]))
    safe = bot_ch.offset(-LABEL_MARGIN, JoinType.Round)
    if not cs_to_shapely(safe).contains(cs_to_shapely(label)):
        raise RuntimeError(f"key label {theta:g}° violates the {LABEL_MARGIN} mm outline margin")
    _LABEL_FITS[f"key_{theta:g}"] = {
        "text": f"{theta:g}°", "cap_mm": st["cap_mm"], "stroke_mm": st["stroke_mm"],
        "ox": st["ox"], "oy": st["oy"], "rot": st["rot"], "margin_mm": LABEL_MARGIN,
    }
    return engrave_bottom(key, label, 0.0, 0.0)


def pocket_cutter_half(sign: int, cx: float, cy: float, theta: float) -> Manifold:
    pbot = pocket_profile_at(theta, 0.0)
    z_floor = POCKET_FLOOR
    z_ch = SHELF_THICKNESS - CHAMFER
    z_top = SHELF_THICKNESS + 0.4
    h_ch = z_ch - POCKET_FLOOR
    prof_ch = pocket_profile_at(theta, h_ch)
    prof_mouth = prof_ch.offset(CHAMFER, JoinType.Round)
    stations = [
        (z_floor - 0.03, rings_of(pbot)[0]),
        (z_floor, rings_of(pbot)[0]),
        (z_ch, rings_of(prof_ch)[0]),
        (SHELF_THICKNESS, rings_of(prof_mouth)[0]),
        (z_top, rings_of(prof_mouth)[0]),
    ]
    cutter = loft_stack(stations).translate((cx, cy, 0.0))
    if sign < 0:
        keep = Manifold.cube((200.0, 200.0, 40.0), True).translate((0.0, cy + 0.05 - 100.0, 10.0))
    else:
        keep = Manifold.cube((200.0, 200.0, 40.0), True).translate((0.0, cy - 0.05 + 100.0, 10.0))
    return to_manifold(cutter ^ keep)


def top_edge_chamfer(solid: Manifold, y_edge: float, y_inward: float) -> Manifold:
    """45° chamfer along the top of the outer long edge, a no-text TOP cue."""
    ch = TOP_EDGE_CHAMFER
    # A long 45° prism along X, sitting on the top outer corner.
    prism = (
        Manifold.cube((LENGTH + 2.0, ch * 2.2, ch * 2.2), True)
        .rotate((45.0, 0.0, 0.0))
        .translate((LENGTH / 2.0, y_edge, SHELF_THICKNESS))
    )
    return to_manifold(solid - prism)


def make_side_a() -> Manifold:
    body = Manifold.cube((LENGTH, BODY_DEPTH, SHELF_THICKNESS), True).translate(
        (LENGTH / 2.0, -BODY_DEPTH / 2.0, SHELF_THICKNESS / 2.0)
    )
    lip = Manifold.cube((LENGTH, LAP_WIDTH, LAP_THICKNESS), True).translate(
        (LENGTH / 2.0, LAP_WIDTH / 2.0, LAP_THICKNESS / 2.0)
    )
    ch = 0.3
    prism = Manifold.cube((LENGTH + 0.2, ch * 2, ch * 2), True).rotate((45.0, 0.0, 0.0)).translate(
        (LENGTH / 2.0, LAP_WIDTH, LAP_THICKNESS)
    )
    lip = to_manifold(lip - prism)
    solid = to_manifold(body + lip)
    for cx, theta in zip(POCKET_CENTERS, FEMALE_DRAFTS):
        solid = to_manifold(solid - pocket_cutter_half(-1, cx, 0.0, theta))
    solid = top_edge_chamfer(solid, y_edge=-BODY_DEPTH, y_inward=1.0)
    # Body face is LENGTH x BODY_DEPTH, y in [-BODY_DEPTH, 0]. Keep 1 mm inside.
    lab, sz, st = fit_bottom_label("BOTTOM A", LENGTH, 10.0, preferred=TEXT_H)
    _LABEL_FITS["side_A_BOTTOM"] = {"text": "BOTTOM A", "cap_mm": sz, "stroke_mm": stem_width_mm(sz)}
    solid = engrave_bottom(solid, lab, LENGTH / 2.0, -16.0)
    for cx, theta in zip(POCKET_CENTERS, FEMALE_DRAFTS):
        lab, sz, st = fit_bottom_label(f"{theta:g}°", 18.0, 10.0, preferred=TEXT_H)
        _LABEL_FITS[f"side_A_{theta:g}"] = {"text": f"{theta:g}°", "cap_mm": sz, "stroke_mm": stem_width_mm(sz)}
        solid = engrave_bottom(solid, lab, cx, -9.0)
    return solid


def make_side_b() -> Manifold:
    body = Manifold.cube((LENGTH, BODY_DEPTH, SHELF_THICKNESS), True).translate(
        (LENGTH / 2.0, BODY_DEPTH / 2.0, SHELF_THICKNESS / 2.0)
    )
    rebate_y = LAP_WIDTH + LAP_CLEARANCE
    rebate_z = LAP_THICKNESS + LAP_CLEARANCE
    rebate = Manifold.cube((LENGTH + 0.2, rebate_y + 0.05, rebate_z + 0.05), True).translate(
        (LENGTH / 2.0, (rebate_y + 0.05) / 2.0 - 0.05, (rebate_z + 0.05) / 2.0 - 0.05)
    )
    solid = to_manifold(body - rebate)
    for cx, theta in zip(POCKET_CENTERS, FEMALE_DRAFTS):
        solid = to_manifold(solid - pocket_cutter_half(+1, cx, 0.0, theta))
    solid = top_edge_chamfer(solid, y_edge=BODY_DEPTH, y_inward=-1.0)
    lab, sz, st = fit_bottom_label("BOTTOM B", LENGTH, 10.0, preferred=TEXT_H)
    _LABEL_FITS["side_B_BOTTOM"] = {"text": "BOTTOM B", "cap_mm": sz, "stroke_mm": stem_width_mm(sz)}
    solid = engrave_bottom(solid, lab, LENGTH / 2.0, 16.0)
    for cx, theta in zip(POCKET_CENTERS, FEMALE_DRAFTS):
        lab, sz, st = fit_bottom_label(f"{theta:g}°", 18.0, 10.0, preferred=TEXT_H)
        _LABEL_FITS[f"side_B_{theta:g}"] = {"text": f"{theta:g}°", "cap_mm": sz, "stroke_mm": stem_width_mm(sz)}
        solid = engrave_bottom(solid, lab, cx, 9.0)
    return solid


def export_stl(mesh: trimesh.Trimesh, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    mesh.export(path, file_type="stl")


def mesh_report(name: str, mesh: trimesh.Trimesh) -> dict:
    bounds = mesh.bounds
    return {
        "name": name,
        "watertight": bool(mesh.is_watertight),
        "is_volume": bool(mesh.is_volume),
        "is_winding_consistent": bool(mesh.is_winding_consistent),
        "euler_number": int(mesh.euler_number),
        "faces": int(len(mesh.faces)),
        "vertices": int(len(mesh.vertices)),
        "volume_mm3": float(mesh.volume) if mesh.is_volume else None,
        "extents_mm": [float(x) for x in mesh.extents],
        "bounds_min": [float(x) for x in bounds[0]],
        "bounds_max": [float(x) for x in bounds[1]],
    }


def xy_clearance(key_cs: CrossSection, pocket_cs: CrossSection, samples: int = 720) -> dict:
    from shapely.geometry import LinearRing, Point, Polygon

    kr = rings_of(key_cs)[0]
    pr = rings_of(pocket_cs)[0]
    key_poly = Polygon(kr)
    pocket_poly = Polygon(pr)
    inside = key_poly.within(pocket_poly) or key_poly.buffer(1e-6).within(pocket_poly)
    ring = LinearRing(np.vstack([pr, pr[0]]) if not np.allclose(pr[0], pr[-1]) else pr)
    k = resample_ring(kr, samples)
    dists = np.array([ring.distance(Point(x, y)) for x, y in k])
    return {
        "key_inside_pocket": bool(inside),
        "min_mm": float(dists.min()),
        "max_mm": float(dists.max()),
        "mean_mm": float(dists.mean()),
        "median_mm": float(np.median(dists)),
    }


def iso_project(points: np.ndarray, ox: float = 0.0, oy: float = 0.0) -> np.ndarray:
    # Standard cabinet-style isometric from above: +Z goes up on the page.
    x, y, z = points[:, 0], points[:, 1], points[:, 2]
    return np.column_stack([(x - y) * 0.86602540378 + ox, (x + y) * 0.5 + z + oy])


def render_mesh_iso(ax, mesh: trimesh.Trimesh, color: str, ox: float = 0.0, oy: float = 0.0, lw: float = 0.15, view=None) -> None:
    verts = mesh.vertices
    faces = mesh.faces
    tri = verts[faces]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ln = np.linalg.norm(n, axis=1)
    ok = ln > 1e-12
    tri, n, ln = tri[ok], n[ok], ln[ok]
    n = n / ln[:, None]
    # Camera looks from +X, -Y, +Z (above, from the side-A side).
    if view is None:
        view = np.array([0.55, -0.75, 1.35])
    else:
        view = np.asarray(view, dtype=float)
    view = view / np.linalg.norm(view)
    # Cull back faces, and also any face that points mostly down so engraved
    # underside text cannot paint over the top through the painter's algorithm.
    front = (n.dot(view) > 0.05) & (n[:, 2] > -0.15)
    # Hide the 0.5 mm underside engraving so its vertical walls cannot
    # paint over the top face in this isometric (far-bottom overlaps near-top).
    # Use each mesh's own min Z so seated keys (translated up to the pocket floor)
    # also have their bed-face labels hidden.
    zc = tri.mean(axis=1)[:, 2]
    front = front & (zc > float(mesh.bounds[0][2]) + 0.8)
    tri, n = tri[front], n[front]
    light = np.array([-0.2, -0.35, 0.9])
    light = light / np.linalg.norm(light)
    shade = np.clip(n.dot(light), 0.22, 1.0)
    depth = tri.mean(axis=1).dot(-view)
    order = np.argsort(depth)
    proj = iso_project(tri.reshape(-1, 3), ox, oy).reshape(-1, 3, 2)
    rgb = np.array(plt.matplotlib.colors.to_rgb(color))
    facecolors = np.clip(rgb[None, :] * (0.40 + 0.60 * shade[:, None]), 0, 1)
    ax.add_collection(
        PolyCollection(
            proj[order],
            facecolors=facecolors[order],
            edgecolors=np.clip(facecolors[order] * 0.82, 0, 1),
            linewidths=0.0 if lw < 0.2 else lw,
        )
    )


def add_label(ax, text, xyz, ox=0.0, oy=0.0, dx=0.0, dy=16.0, color="#222") -> None:
    p = iso_project(np.array([xyz], dtype=float), ox, oy)[0]
    ax.annotate(
        text,
        xy=p,
        xytext=(p[0] + dx, p[1] + dy),
        fontsize=8,
        color=color,
        ha="center",
        arrowprops=dict(arrowstyle="-", color=color, lw=0.6),
        annotation_clip=False,
    )


def layout_parts(parts: dict[str, trimesh.Trimesh]) -> dict[str, trimesh.Trimesh]:
    placed = {}
    x = 0.0
    row1 = ["side_A_lower_lip", "side_B_upper_rebate"]
    row1_meshes = []
    for name in row1:
        m = parts[name].copy()
        m.apply_translation([-m.bounds[0][0] + x, -m.bounds[0][1], -m.bounds[0][2]])
        placed[name] = m
        row1_meshes.append(m)
        x = m.bounds[1][0] + GAP
    y_row2 = max(m.bounds[1][1] for m in row1_meshes) + GAP
    x = 0.0
    for theta in MALE_DRAFTS:
        name = key_part_name(theta)
        m = parts[name].copy()
        m.apply_translation([-m.bounds[0][0] + x, -m.bounds[0][1] + y_row2, -m.bounds[0][2]])
        placed[name] = m
        x = m.bounds[1][0] + GAP
    return placed


def draw_section(ax, key_theta: float, pocket_theta: float = None, title: str = None) -> None:
    """Dimensioned YZ section through the waist of a tapered key in a (possibly different) pocket."""
    if pocket_theta is None:
        pocket_theta = key_theta
    c = CLEARANCE
    z0 = POCKET_FLOOR
    zk = z0 + KEY_THICKNESS
    ztop = SHELF_THICKNESS

    def key_half(h):
        return KEY_LENGTH / 2.0 + flare(key_theta, h)

    def pocket_half(h):
        return KEY_LENGTH / 2.0 + c + flare(pocket_theta, h)

    shelf_color = "#3B6FA0"
    shelf_b = "#2A9D8F"
    key_color = "#E9C46A"

    ya, yb = -BODY_DEPTH, BODY_DEPTH
    pA = [
        (ya, 0),
        (0, 0),
        (0, z0),
        (-pocket_half(0), z0),
        (-pocket_half(POCKET_DEPTH), ztop),
        (ya, ztop),
    ]
    pB = [
        (0, 0),
        (yb, 0),
        (yb, ztop),
        (pocket_half(POCKET_DEPTH), ztop),
        (pocket_half(0), z0),
        (0, z0),
    ]
    ax.add_patch(MplPolygon(pA, closed=True, facecolor=shelf_color, edgecolor="#1f3d5c", lw=0.7, alpha=0.9))
    ax.add_patch(MplPolygon(pB, closed=True, facecolor=shelf_b, edgecolor="#1a5c54", lw=0.7, alpha=0.9))

    key_poly = [
        (-key_half(0), z0),
        (key_half(0), z0),
        (key_half(KEY_THICKNESS), zk),
        (-key_half(KEY_THICKNESS), zk),
    ]
    ax.add_patch(MplPolygon(key_poly, closed=True, facecolor=key_color, edgecolor="#8a6a1f", lw=0.8, alpha=0.95, zorder=3))

    gap = top_gap_mm(key_theta, pocket_theta)
    if gap >= 0:
        gap_txt = f"top gap {gap:.3f} mm/side"
        gap_col = "#1a5c54"
    else:
        gap_txt = f"top interference {abs(gap):.3f} mm/side"
        gap_col = "#9b2226"

    ax.annotate("", xy=(ya + 2, z0), xytext=(ya + 2, zk), arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(ya + 2.4, (z0 + zk) / 2, "4.8 mm key", va="center", fontsize=7, color="#222")
    ax.annotate("", xy=(yb - 2, z0), xytext=(yb - 2, ztop), arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(yb - 2.4, (z0 + ztop) / 2, "5 mm pocket", va="center", ha="right", fontsize=7, color="#222")

    ax.text(0, z0 - 1.1, "BOTTOM  ·  narrow  ·  label here, on the bed", ha="center", fontsize=7.5, color="#222")
    ax.text(0, ztop + 1.2, "TOP  ·  wide  ·  no label", ha="center", fontsize=7.5, color="#222")
    ax.text(0, zk + 0.55, gap_txt, ha="center", fontsize=8, color=gap_col, fontweight="semibold")

    ax.set_aspect("equal")
    ax.set_xlim(ya - 1, yb + 2.2)
    ax.set_ylim(-2.4, ztop + 2.6)
    ax.axis("off")
    if title is None:
        if abs(key_theta - pocket_theta) < 1e-9:
            title = f"Section  —  {key_theta:g}° key in a matching {pocket_theta:g}° hole"
        else:
            title = f"Section  —  {key_theta:g}° male in a {pocket_theta:g}° female hole"
    ax.set_title(title, fontsize=10, color="#222", pad=6)


def draw_bottom_view(ax, parts: dict[str, trimesh.Trimesh]) -> None:
    """Flipped-to-read underside, painted from the exact bed outline + label CS."""
    colors = {
        "side_A_lower_lip": "#3B6FA0",
        "side_B_upper_rebate": "#2A9D8F",
    }
    key_colors = ["#F4A261", "#E9C46A", "#E76F51"]
    for theta, col in zip(MALE_DRAFTS, key_colors):
        colors[key_part_name(theta)] = col

    slots = [("side_A_lower_lip", "Side A  ·  females 0.5° / 1° / 1.5°")]
    for theta in MALE_DRAFTS:
        slots.append((key_part_name(theta), f"Key {theta:g}°"))
    slots.append(("side_B_upper_rebate", "Side B  ·  females 0.5° / 1° / 1.5°"))

    x_cursor = 0.0
    for name, caption in slots:
        face, labels, origin_x, xmin, xmax, ymin, ymax = _bed_face_artists(name)
        width = xmax - xmin
        # X-flip about the part mid so already-mirrored bed text reads correctly.
        mid = 0.5 * (xmin + xmax)
        face_f = flip_shapely_x(face, mid)
        # Shift so the flipped part sits at x_cursor, y starting at 0
        from shapely import affinity
        dx = x_cursor - min(face_f.bounds[0], xmin)  # after flip, bounds x still [xmin,xmax]
        # After scale about mid, x bounds stay [xmin, xmax]. Translate by -xmin + x_cursor, -ymin.
        face_f = affinity.translate(face_f, xoff=-xmin + x_cursor, yoff=-ymin)
        rgb = plt.matplotlib.colors.to_rgb(colors[name])
        add_shapely_patch(ax, face_f, facecolor=rgb, edgecolor=tuple(c * 0.5 for c in rgb), lw=0.7, alpha=0.95)
        for lab in labels:
            lab_f = affinity.translate(flip_shapely_x(lab, mid), xoff=-xmin + x_cursor, yoff=-ymin)
            add_shapely_patch(ax, lab_f, facecolor="white", edgecolor="#222", lw=0.25, alpha=1.0)
        cx = x_cursor + width / 2.0
        ax.text(cx, -2.6, caption, ha="center", va="top", fontsize=7.5, color="#222")
        x_cursor += width + GAP

    ax.set_aspect("equal")
    ax.autoscale_view()
    x0, x1 = ax.get_xlim()
    y0, y1 = ax.get_ylim()
    ax.set_xlim(x0 - 4, x1 + 4)
    ax.set_ylim(y0 - 6, y1 + 4)
    ax.axis("off")
    ax.set_title("Bottom view  —  every label is on the underside and reads correctly when flipped", fontsize=11, color="#222", pad=6)
    ax.text(
        0.5,
        -0.08,
        "Female pockets are 0.5°, 1°, 1.5° left-to-right when the part sits upright (wide end / top up). "
        "Flipping a piece to see these labels reverses left and right, so 1.5° is on the left here. "
        "Key degree marks run along the long axis so a 1 mm outline margin is kept.",
        transform=ax.transAxes,
        ha="center",
        va="top",
        fontsize=7.5,
        color="#444",
    )


def _bed_face_artists(name: str):
    """Exact bed-face outline and already-X-mirrored label CS, in model XY.

    Returns (face_shapely, [label_shapely...], origin_x, xmin, xmax, ymin, ymax).
    """
    from shapely.geometry import box

    if name.startswith("bowtie_key_"):
        theta = {"bowtie_key_2p5deg": 2.5, "bowtie_key_3deg": 3.0, "bowtie_key_3p5deg": 3.5}[name]
        bot_ch = nominal_cs().offset(-CHAMFER, JoinType.Round)
        face = cs_to_shapely(bot_ch)
        st = _LABEL_FITS["_key_style"]
        lab = oriented_bottom_label(f"{theta:g}°", st["cap_mm"], rot=st["rot"]).translate((st["ox"], st["oy"]))
        x0, y0, x1, y1 = face.bounds
        return face, [cs_to_shapely(lab)], 0.0, x0, x1, y0, y1

    if name == "side_A_lower_lip":
        # Main body on the bed: x 0..LENGTH, y -BODY_DEPTH..LAP_WIDTH (lip).
        face = box(0.0, -BODY_DEPTH, LENGTH, LAP_WIDTH)
        labels = []
        sz = _LABEL_FITS["side_A_BOTTOM"]["cap_mm"]
        labels.append(cs_to_shapely(bottom_label("BOTTOM A", sz).translate((LENGTH / 2.0, -16.0))))
        for cx, theta in zip(POCKET_CENTERS, FEMALE_DRAFTS):
            sz = _LABEL_FITS[f"side_A_{theta:g}"]["cap_mm"]
            labels.append(cs_to_shapely(bottom_label(f"{theta:g}°", sz).translate((cx, -9.0))))
        return face, labels, LENGTH / 2.0, 0.0, LENGTH, -BODY_DEPTH, LAP_WIDTH

    if name == "side_B_upper_rebate":
        face = box(0.0, 0.0, LENGTH, BODY_DEPTH)
        labels = []
        sz = _LABEL_FITS["side_B_BOTTOM"]["cap_mm"]
        labels.append(cs_to_shapely(bottom_label("BOTTOM B", sz).translate((LENGTH / 2.0, 16.0))))
        for cx, theta in zip(POCKET_CENTERS, FEMALE_DRAFTS):
            sz = _LABEL_FITS[f"side_B_{theta:g}"]["cap_mm"]
            labels.append(cs_to_shapely(bottom_label(f"{theta:g}°", sz).translate((cx, 9.0))))
        return face, labels, LENGTH / 2.0, 0.0, LENGTH, 0.0, BODY_DEPTH

    raise KeyError(name)


def render_preview(parts: dict[str, trimesh.Trimesh], path: Path) -> tuple[int, int]:
    fig, axes = plt.subplots(3, 1, figsize=(11.2, 15.0), dpi=160, gridspec_kw={"height_ratios": [1.15, 0.95, 1.05]})
    fig.patch.set_facecolor("white")
    for ax in axes:
        ax.set_facecolor("white")

    colors = {
        "side_A_lower_lip": "#3B6FA0",
        "side_B_upper_rebate": "#2A9D8F",
    }
    key_colors = ["#F4A261", "#E9C46A", "#E76F51"]
    for theta, col in zip(MALE_DRAFTS, key_colors):
        colors[key_part_name(theta)] = col

    ax = axes[0]
    ax.set_aspect("equal")
    ax.axis("off")
    render_mesh_iso(ax, parts["side_A_lower_lip"], colors["side_A_lower_lip"])
    render_mesh_iso(ax, parts["side_B_upper_rebate"], colors["side_B_upper_rebate"])
    # Seated matching-index is just a display of all three keys in the three holes;
    # they are not matching drafts — this is the "every pair is possible" plate.
    for cx, theta in zip(POCKET_CENTERS, MALE_DRAFTS):
        name = key_part_name(theta)
        k = parts[name].copy()
        k.apply_translation([cx, 0.0, POCKET_FLOOR])
        render_mesh_iso(ax, k, colors[name])
        add_label(ax, f"{theta:g}° key", (cx, 0.0, SHELF_THICKNESS + 0.4), dx=0, dy=28)
    for cx, theta in zip(POCKET_CENTERS, FEMALE_DRAFTS):
        add_label(ax, f"{theta:g}° hole", (cx, 0.0, 0.0), dx=0, dy=-26)
    add_label(ax, "Side A  (lower lip)", (10, -20, 0.0), dx=-18, dy=-24)
    add_label(ax, "Side B  (rebate)", (10, 20, SHELF_THICKNESS), dx=-8, dy=28)
    ax.autoscale_view()
    x0, x1 = ax.get_xlim()
    y0, y1 = ax.get_ylim()
    ax.set_xlim(x0 - (x1 - x0) * 0.10, x1 + (x1 - x0) * 0.12)
    ax.set_ylim(y0 - (y1 - y0) * 0.22, y1 + (y1 - y0) * 0.22)
    ax.set_title(
        "Assembled v3 coupon  —  try any male (2.5 / 3 / 3.5°) in any female hole (0.5 / 1 / 1.5°)",
        fontsize=11, color="#222", pad=8,
    )

    # Default section: pair closest to the 4-in-2 press (3.5 in 1.5)
    draw_section(axes[1], 3.5, 1.5, title="Closest to the 4-in-2 press  —  3.5° male in a 1.5° female hole")

    draw_bottom_view(axes[2], parts)

    fig.tight_layout(h_pad=2.0)
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=160, facecolor="white", bbox_inches="tight")
    plt.close(fig)
    from PIL import Image
    im = Image.open(path)
    return im.size


def render_pieces(parts: dict[str, trimesh.Trimesh], path: Path) -> tuple[int, int]:
    """Isometric contact sheet of the five separate bodies."""
    order = ["side_A_lower_lip", "side_B_upper_rebate"] + [key_part_name(t) for t in MALE_DRAFTS]
    captions = {
        "side_A_lower_lip": "Side A  ·  lower lip\nPockets 0.5° / 1° / 1.5° L→R upright",
        "side_B_upper_rebate": "Side B  ·  upper rebate\nPockets 0.5° / 1° / 1.5° L→R upright",
    }
    colors = {
        "side_A_lower_lip": "#3B6FA0",
        "side_B_upper_rebate": "#2A9D8F",
        key_part_name(2.5): "#F4A261",
        key_part_name(3.0): "#E9C46A",
        key_part_name(3.5): "#E76F51",
    }
    for t in MALE_DRAFTS:
        captions[key_part_name(t)] = f"Male key  {t:g}°\nNarrow end and label on the bed"

    fig, axes = plt.subplots(1, 5, figsize=(16.0, 4.8), dpi=160)
    fig.patch.set_facecolor("white")
    fig.suptitle("Finer taper test  —  five separate bodies, print-flat, supports off", fontsize=13, color="#222", y=0.98)
    for ax, name in zip(axes, order):
        ax.set_facecolor("white")
        ax.set_aspect("equal")
        ax.axis("off")
        m = parts[name].copy()
        m.apply_translation([-m.bounds[0][0], -m.bounds[0][1], -m.bounds[0][2]])
        # Steeper view on the thin keys so the top bowtie face reads as a solid.
        view = (0.15, -0.25, 1.0) if name.startswith("bowtie_key_") else None
        render_mesh_iso(ax, m, colors[name], view=view)
        ax.autoscale_view()
        x0, x1 = ax.get_xlim()
        y0, y1 = ax.get_ylim()
        ax.set_xlim(x0 - (x1 - x0) * 0.12, x1 + (x1 - x0) * 0.12)
        ax.set_ylim(y0 - (y1 - y0) * 0.18, y1 + (y1 - y0) * 0.16)
        ax.set_title(captions[name], fontsize=8, color="#222", pad=6)
    fig.tight_layout(rect=(0, 0, 1, 0.93))
    fig.savefig(path, dpi=160, facecolor="white", bbox_inches="tight")
    plt.close(fig)
    from PIL import Image
    im = Image.open(path)
    return im.size


def render_build_plate(laid: dict[str, trimesh.Trimesh], path: Path) -> tuple[int, int]:
    """Top-down of the compact plate on a P1P 256 mm bed."""
    colors = {
        "side_A_lower_lip": "#3B6FA0",
        "side_B_upper_rebate": "#2A9D8F",
        key_part_name(2.5): "#F4A261",
        key_part_name(3.0): "#E9C46A",
        key_part_name(3.5): "#E76F51",
    }
    bed = 256.0
    margin = 6.0
    fig, ax = plt.subplots(figsize=(8.4, 8.8), dpi=160)
    fig.patch.set_facecolor("white")
    ax.set_facecolor("#d5d0c8")
    ax.add_patch(Rectangle((0, 0), bed, bed, facecolor="#d5d0c8", edgecolor="#8a8680", lw=1.2, zorder=0))
    ax.add_patch(Rectangle((margin, margin), bed - 2 * margin, bed - 2 * margin,
                           fill=False, edgecolor="#6e6a64", lw=0.6, ls="--", zorder=1))
    # Place the plate in the front-left with a small inset
    inset = 10.0
    for name, mesh in laid.items():
        m = mesh.copy()
        m.apply_translation([inset, inset, 0.0])
        # Top face outline at z near top
        z = float(m.bounds[1][2] - 0.15)
        try:
            slice3d = m.section(plane_origin=[0.0, 0.0, z], plane_normal=[0.0, 0.0, 1.0])
        except Exception:
            slice3d = None
        rgb = plt.matplotlib.colors.to_rgb(colors[name])
        if slice3d is not None and getattr(slice3d, "discrete", None):
            verts, codes = [], []
            for loop in slice3d.discrete:
                pts = loop[:, :2]
                if len(pts) < 3:
                    continue
                verts.append(pts[0]); codes.append(MPath.MOVETO)
                for pt in pts[1:]:
                    verts.append(pt); codes.append(MPath.LINETO)
                verts.append(pts[0]); codes.append(MPath.CLOSEPOLY)
            if verts:
                ax.add_patch(PathPatch(MPath(verts, codes), facecolor=rgb, edgecolor=tuple(c * 0.45 for c in rgb),
                                       lw=0.6, alpha=0.95, zorder=2))
    # Labels next to keys / sides from laid bounds
    ax.set_aspect("equal")
    ax.set_xlim(-4, bed + 4)
    ax.set_ylim(-8, bed + 8)
    ax.axis("off")
    ax.set_title("Build plate  —  P1P 256×256 mm, supports off, labels on the bed", fontsize=12, color="#222", pad=10)
    ax.text(bed / 2, -5.5, "Five separate bodies. Keys narrow-end-down. Sides pockets-up. No supports.",
            ha="center", va="top", fontsize=8, color="#444")
    fig.tight_layout()
    fig.savefig(path, dpi=160, facecolor="white", bbox_inches="tight")
    plt.close(fig)
    from PIL import Image
    im = Image.open(path)
    return im.size



def render_label_closeup(parts: dict[str, trimesh.Trimesh], path: Path) -> tuple[int, int]:
    """Zoomed underside of every bed-face label, painted from the exact label CS."""
    from PIL import Image as PILImage
    from shapely import affinity

    key_colors = {2.5: "#F4A261", 3.0: "#E9C46A", 3.5: "#E76F51"}
    side_colors = {"side_A_lower_lip": "#3B6FA0", "side_B_upper_rebate": "#2A9D8F"}
    st = _LABEL_FITS.get("_key_style", {})
    cap_k = st.get("cap_mm")
    stem_k = st.get("stroke_mm")
    cap_s = _LABEL_FITS.get("side_A_BOTTOM", {}).get("cap_mm", TEXT_H)
    stem_s = stem_width_mm(cap_s)

    fig = plt.figure(figsize=(15.6, 8.6), dpi=200)
    fig.patch.set_facecolor("white")
    title_stem = (
        f"Bed-face labels, flipped to read  ·  Barlow Condensed Black  ·  "
        f"keys {cap_k:.1f} mm cap / {stem_k:.2f} mm stem, along the long axis  ·  "
        f"sides {cap_s:.1f} mm cap / {stem_s:.2f} mm stem  ·  {LABEL_MARGIN:.1f} mm outline margin"
    )
    fig.suptitle(title_stem, fontsize=12, color="#222", y=0.99)

    gs = fig.add_gridspec(2, 3, height_ratios=[1.15, 1.0], hspace=0.32, wspace=0.16,
                          left=0.04, right=0.98, top=0.90, bottom=0.07)

    def panel(ax, face, labels, color, caption, crop=None):
        ax.set_facecolor("white")
        ax.set_aspect("equal")
        ax.axis("off")
        mid = 0.5 * (face.bounds[0] + face.bounds[2])
        face_f = flip_shapely_x(face, mid)
        rgb = plt.matplotlib.colors.to_rgb(color)
        add_shapely_patch(ax, face_f, facecolor=rgb, edgecolor=tuple(c * 0.45 for c in rgb),
                          lw=0.7, alpha=0.97)
        for lab in labels:
            add_shapely_patch(ax, flip_shapely_x(lab, mid), facecolor="white",
                              edgecolor="#222", lw=0.3, alpha=1.0)
        if crop is None:
            x0, y0, x1, y1 = face_f.bounds
            pad = 1.6
            crop = (x0 - pad, x1 + pad, y0 - pad, y1 + pad)
        ax.set_xlim(crop[0], crop[1])
        ax.set_ylim(crop[2], crop[3])
        # 1 mm scale bar
        bar_x = crop[0] + 0.6
        bar_y = crop[2] + 0.55
        ax.plot([bar_x, bar_x + 1.0], [bar_y, bar_y], color="#222", lw=1.6, solid_capstyle="butt")
        ax.text(bar_x + 0.5, bar_y + 0.22, "1 mm", ha="center", va="bottom", fontsize=7, color="#222")
        ax.set_title(caption, fontsize=8.5, color="#222", pad=6)

    for i, theta in enumerate(MALE_DRAFTS):
        ax = fig.add_subplot(gs[0, i])
        face, labels, *_ = _bed_face_artists(key_part_name(theta))
        panel(ax, face, labels, key_colors[theta], f"Key {theta:g}°  ·  bed face")

    # Sides: crop to the label band so the type is readable
    ax = fig.add_subplot(gs[1, 0:2])
    face, labels, *_ = _bed_face_artists("side_A_lower_lip")
    mid = 0.5 * (face.bounds[0] + face.bounds[2])
    face_f = flip_shapely_x(face, mid)
    # After flip, y is unchanged; labels sit around y=-16 and y=-9. Crop y to the body band.
    # Include a little of the body around the text (y from -22 to about -4).
    panel(ax, face, labels, side_colors["side_A_lower_lip"],
          "Side A  ·  bed face  (1.5° is on the left after the flip)",
          crop=(-2.0, LENGTH + 2.0, -BODY_DEPTH - 1.2, -3.0))

    ax = fig.add_subplot(gs[1, 2])
    face, labels, *_ = _bed_face_artists("side_B_upper_rebate")
    # Side B labels at y=16 and y=9. Crop that band. This panel is narrower; still readable.
    panel(ax, face, labels, side_colors["side_B_upper_rebate"],
          "Side B  ·  bed face",
          crop=(-2.0, LENGTH + 2.0, 3.0, BODY_DEPTH + 1.2))

    # Footer
    fig.text(
        0.5, 0.015,
        "Painted from the exact engraved cross-section, not a mid-engrave mesh slice. "
        "Open figures (2, 3, 5) stay open. Key text runs along the long axis so it stays inside the chamfered bowtie.",
        ha="center", va="bottom", fontsize=8, color="#444",
    )
    fig.savefig(path, dpi=200, facecolor="white", bbox_inches="tight")
    plt.close(fig)
    im = PILImage.open(path)
    return im.size


def render_pairing_matrix(path: Path) -> tuple[int, int]:
    """Pairing-matrix explainer with zoomed section callouts and the v2 result."""
    fig = plt.figure(figsize=(15.2, 18.2), dpi=170)
    fig.patch.set_facecolor("white")
    fig.suptitle(
        "Finer bowtie taper test  —  pairing matrix",
        fontsize=18, color="#1a1a1a", y=0.985, fontweight="semibold",
    )
    fig.text(
        0.5, 0.958,
        "Same through-thickness Z-draft as the printed 2° / 4° / 6° coupon.  "
        "Males 2.5° · 3.0° · 3.5°.   Females 0.5° · 1.0° · 1.5°.  "
        "Every pair is on the plate.",
        ha="center", va="top", fontsize=10, color="#333",
    )

    gs = fig.add_gridspec(
        5, 2,
        height_ratios=[0.78, 0.62, 1.45, 1.20, 0.28],
        hspace=0.42, wspace=0.18,
        left=0.06, right=0.97, top=0.93, bottom=0.03,
    )

    # --- Recorded v2 result ---
    ax = fig.add_subplot(gs[0, :])
    ax.axis("off")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.add_patch(FancyBboxPatch((0.01, 0.06), 0.98, 0.90, boxstyle="round,pad=0.012,rounding_size=0.02",
                                facecolor="#f4f1ea", edgecolor="#c9c2b2", lw=0.8, transform=ax.transAxes))
    ax.text(0.03, 0.82, "What the printed v2 test showed", fontsize=12, fontweight="semibold", color="#222",
            transform=ax.transAxes, va="center")
    g42 = top_gap_mm(4.0, 2.0)
    g64 = top_gap_mm(6.0, 4.0)
    ax.text(
        0.03, 0.38,
        "•  4° male in a 2° female hole had the best fit: a press fit, but could be just slightly tighter.\n"
        "•  6° male in a 4° female hole was also decent, still a little loose — also a press fit.\n"
        f"•  Both are the same mechanism: same narrow bottom, steeper male flares more than the shallower female,\n"
        f"   wedging at the top. Predicted interference at the 4.8 mm key top: 4° in 2° = {abs(g42):.3f} mm/side;  "
        f"6° in 4° = {abs(g64):.3f} mm/side\n"
        "   (almost the same ~2° mismatch; the slightly looser 6-in-4 print is consistent with ordinary print variation).",
        fontsize=9, color="#222", transform=ax.transAxes, va="center", linespacing=1.45,
    )

    # --- Convention note ---
    ax = fig.add_subplot(gs[1, :])
    ax.axis("off")
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.add_patch(FancyBboxPatch((0.01, 0.04), 0.98, 0.92, boxstyle="round,pad=0.012,rounding_size=0.02",
                                facecolor="#f4f1ea", edgecolor="#c9c2b2", lw=0.8, transform=ax.transAxes))
    ax.text(0.03, 0.78, "Angle convention  —  same Z-draft as the printed coupon", fontsize=12,
            fontweight="semibold", color="#3b1414", transform=ax.transAxes, va="center")
    ax.text(
        0.03, 0.32,
        "Draft is through the thickness, per wall, from vertical. The top is larger, the bottom narrower. Keys print\n"
        "narrow-end-down. The plan-view bowtie flank is a separate constant 25°. This is not the GridShelf Y-leg’s\n"
        "22.62° plan-view angle. The numbers on this plate mean the same thing as the 2 / 4 / 6° coupon you already printed.\n"
        "Males are now the steeper drafts (2.5–3.5°) and females the shallower (0.5–1.5°), the same mismatch direction\n"
        "as the printed press fits. Negative cells below are a top press; positive cells are a top gap.",
        fontsize=9, color="#3b1414", transform=ax.transAxes, va="center", linespacing=1.45,
    )

    # --- Matrix ---
    ax = fig.add_subplot(gs[2, :])
    ax.set_title("Predicted top interference (mm per side) at the 4.8 mm key top.  Negative = press.  Positive = gap.",
                 fontsize=11, color="#222", pad=8)
    n_r, n_c = len(MALE_DRAFTS), len(FEMALE_DRAFTS)
    data = np.array([[top_gap_mm(m, f) for f in FEMALE_DRAFTS] for m in MALE_DRAFTS], dtype=float)
    # Color: press (neg) red, 0.15 matching olive, looser yellow/cream
    vmax = max(0.30, float(data.max()) + 0.02)
    vmin = min(-0.04, float(data.min()) - 0.02)
    cmap = LinearSegmentedColormap.from_list(
        "fit", ["#9b2226", "#f4a261", "#e9c46a", "#f7f1d8"], N=256
    )
    im = ax.imshow(data, cmap=cmap, vmin=vmin, vmax=vmax, aspect="equal")
    ax.set_xticks(range(n_c), [f"{t:g}° female" for t in FEMALE_DRAFTS], fontsize=10)
    ax.set_yticks(range(n_r), [f"{t:g}° male" for t in MALE_DRAFTS], fontsize=10)
    ax.tick_params(length=0)
    ax.spines[:].set_visible(False)
    target = top_gap_mm(4.0, 2.0)  # printed 4-in-2 press, ~-0.018 mm/side
    highlight = None
    best_d = 1e9
    for i, m in enumerate(MALE_DRAFTS):
        for j, f in enumerate(FEMALE_DRAFTS):
            v = data[i, j]
            d = abs(v - target)
            if d < best_d:
                best_d = d
                highlight = (i, j, m, f, v)
            color = "#f7f1d8" if v < -0.05 else "#1a1a1a"
            ax.text(j, i, f"{v:.3f}", ha="center", va="center", fontsize=13, fontweight="semibold", color=color)
    for i, m in enumerate(MALE_DRAFTS):
        for j, f in enumerate(FEMALE_DRAFTS):
            if (i, j) == (highlight[0], highlight[1]):
                ax.add_patch(Rectangle((j - 0.48, i - 0.48), 0.96, 0.96, fill=False, edgecolor="#1a1a1a", lw=1.6))
    cbar = fig.colorbar(im, ax=ax, fraction=0.046, pad=0.04)
    cbar.ax.tick_params(labelsize=8)
    cbar.set_label("mm / side", fontsize=8)
    ax.set_ylabel("Male key", fontsize=9, color="#333", labelpad=8)
    ax.set_xlabel(
        "Female hole  (left to right on the coupon, upright)\n"
        f"4-in-2 press = {target:+.3f} mm/side.  Outlined cell is closest to that.  "
        "No pair is only slightly tighter; next tighter band ≈ −0.060 mm/side.",
        fontsize=8, color="#333", labelpad=10,
    )

    # --- Zoomed callouts ---
    axL = fig.add_subplot(gs[3, 0])
    draw_section(axL, 4.0, 2.0, title="Zoom  —  printed winner: 4° male in 2° female  (press)")
    axR = fig.add_subplot(gs[3, 1])
    tm, tf, tv = highlight[2], highlight[3], highlight[4]
    kind = "press" if tv < 0 else "gap"
    draw_section(axR, tm, tf, title=f"Zoom  —  closest to 4-in-2: {tm:g}° male in {tf:g}° female  ({kind})")

    ax = fig.add_subplot(gs[4, :])
    ax.axis("off")
    ax.text(
        0.5, 0.55,
        "Y-leg implication: the winning mechanism is this through-thickness Z-draft with a ~2° male-over-female mismatch,\n"
        "not the GridShelf plan-view 22.62° bowtie extruded at a constant profile. The seam Y-leg has been reverted to the\n"
        "previous two short floored pockets and will not be redesigned until you give the exact test-model settings.",
        ha="center", va="center", fontsize=8.5, color="#222", linespacing=1.45,
    )

    fig.savefig(path, dpi=170, facecolor="white")
    plt.close(fig)
    from PIL import Image
    im = Image.open(path)
    return im.size


def write_3mf(meshes: dict[str, trimesh.Trimesh], path: Path) -> None:
    scene = trimesh.Scene()
    for name, mesh in meshes.items():
        scene.add_geometry(mesh, geom_name=name, node_name=name)
    path.parent.mkdir(parents=True, exist_ok=True)
    scene.export(path, file_type="3mf")


def pair_fit(male: float, female: float, keys_m: dict, assembled: Manifold, cx: float) -> dict:
    z_bot = CHAMFER + 0.15
    z_top = KEY_THICKNESS - 0.05
    bot_key, _ = key_profiles(male)
    key_at_bot = bot_key.offset(flare(male, z_bot), JoinType.Round)
    key_at_top = bot_key.offset(flare(male, z_top), JoinType.Round)
    pocket_at_bot = pocket_profile_at(female, z_bot)
    pocket_at_top = pocket_profile_at(female, z_top)
    key_seated = keys_m[male].translate((cx, 0.0, POCKET_FLOOR))
    inter = key_seated ^ assembled
    intersects = (not inter.is_empty()) and inter.volume() > 1e-6
    return {
        "male_deg": male,
        "female_deg": female,
        "top_gap_mm_per_side": top_gap_mm(male, female),
        "bottom_gap_mm_per_side": top_gap_mm(male, female, z_bot),  # same formula at z_bot
        "bottom": xy_clearance(key_at_bot, pocket_at_bot),
        "top": xy_clearance(key_at_top, pocket_at_top),
        "intersects_sides": bool(intersects),
        "intersection_volume_mm3": float(inter.volume()) if not inter.is_empty() else 0.0,
        "z_play_mm": float(SHELF_THICKNESS - (POCKET_FLOOR + KEY_THICKNESS)),
    }


def main() -> None:
    print(f"Nominal tip (bottom) = {TIP:.4f} mm")
    print(f"Side length = {LENGTH:.1f} mm, pockets at {POCKET_CENTERS}")
    print(f"Males {MALE_DRAFTS}   Females {FEMALE_DRAFTS}")
    for th in sorted(set(MALE_DRAFTS + FEMALE_DRAFTS)):
        print(
            f"  {th:g}°  flare over 4.8 mm = {flare(th, KEY_THICKNESS):.4f} mm/side, "
            f"over 5.0 mm = {flare(th, POCKET_DEPTH):.4f} mm/side"
        )
    print("Previous v2 results (predicted top gap mm/side):")
    for m, f in PREV_PAIRS:
        print(f"  {m:g}° male in {f:g}° female: {top_gap_mm(m, f):+.4f}")
    print("New matrix (predicted top gap mm/side):")
    for m in MALE_DRAFTS:
        row = ", ".join(f"{f:g}°={top_gap_mm(m, f):+.4f}" for f in FEMALE_DRAFTS)
        print(f"  male {m:g}°: {row}")

    print("Building keys…")
    keys_m = {th: make_key(th) for th in MALE_DRAFTS}
    print("Building side A…")
    side_a_m = make_side_a()
    print("Building side B…")
    side_b_m = make_side_b()

    parts_m = {key_part_name(th): keys_m[th] for th in MALE_DRAFTS}
    parts_m["side_A_lower_lip"] = side_a_m
    parts_m["side_B_upper_rebate"] = side_b_m
    parts = {name: manifold_to_trimesh(m) for name, m in parts_m.items()}
    reports = [mesh_report(name, mesh) for name, mesh in parts.items()]

    assembled = side_a_m + side_b_m
    fit: dict = {}
    # All 9 pairs. Seat each key in each pocket centre for the boolean check.
    for male in MALE_DRAFTS:
        for female, cx in zip(FEMALE_DRAFTS, POCKET_CENTERS):
            fit[f"male_{deg_slug(male)}_in_female_{deg_slug(female)}"] = pair_fit(
                male, female, keys_m, assembled, cx
            )

    sides_inter = side_a_m ^ side_b_m
    sides_intersect = (not sides_inter.is_empty()) and sides_inter.volume() > 1e-6
    fit["sides"] = {
        "intersects": bool(sides_intersect),
        "intersection_volume_mm3": float(sides_inter.volume()) if not sides_inter.is_empty() else 0.0,
        "designed_lap_clearance_mm": LAP_CLEARANCE,
    }
    fit["recorded_v2_cross_pairs"] = {
        "male_4_in_female_2": {
            "result": "best fit; press fit; could be just slightly tighter",
            "predicted_top_gap_mm_per_side": top_gap_mm(4.0, 2.0),
        },
        "male_6_in_female_4": {
            "result": "decent; still a little loose; also a press fit",
            "predicted_top_gap_mm_per_side": top_gap_mm(6.0, 4.0),
        },
        "note": (
            "Ranges were swapped so males are 2.5–3.5° and females are 0.5–1.5°, "
            "the same mismatch direction as these press fits. "
            "The pair closest to the 4-in-2 result (−0.018 mm/side) is 3.5° male in 1.5° female (−0.018 mm/side). "
            "No pair is only slightly tighter than 4-in-2; the next tighter band is 3° in 0.5° and 3.5° in 1° at ~−0.060 mm/side."
        ),
    }

    print("Fit matrix top gaps:")
    for k, e in fit.items():
        if isinstance(e, dict) and "top_gap_mm_per_side" in e:
            print(f"  {k}: {e['top_gap_mm_per_side']:+.4f}  inside={e['top']['key_inside_pocket']}  inter={e['intersects_sides']}")

    stl_names = {key_part_name(th): f"{key_part_name(th)}.stl" for th in MALE_DRAFTS}
    stl_names["side_A_lower_lip"] = "side_A_lower_lip.stl"
    stl_names["side_B_upper_rebate"] = "side_B_upper_rebate.stl"
    for name, filename in stl_names.items():
        export_stl(parts[name], OUT / filename)
        print("wrote", OUT / filename)

    laid = layout_parts(parts)
    plate = trimesh.util.concatenate(list(laid.values()))
    export_stl(plate, OUT / "plate.stl")
    print("wrote", OUT / "plate.stl", "extents", plate.extents)
    try:
        write_3mf(laid, OUT / "plate.3mf")
        print("wrote", OUT / "plate.3mf")
    except Exception as exc:
        print("3MF failed:", exc)
        plate.export(OUT / "plate.3mf", file_type="3mf")

    w, h = render_preview(parts, OUT / "preview.png")
    print(f"wrote preview {w}x{h}", OUT / "preview.png")
    w, h = render_pieces(parts, OUT / "pieces.png")
    print(f"wrote pieces {w}x{h}", OUT / "pieces.png")
    w, h = render_build_plate(laid, OUT / "build_plate.png")
    print(f"wrote build plate {w}x{h}", OUT / "build_plate.png")
    w, h = render_label_closeup(parts, OUT / "labels_closeup.png")
    print(f"wrote labels closeup {w}x{h}", OUT / "labels_closeup.png")
    w, h = render_pairing_matrix(OUT / "pairing_matrix.png")
    print(f"wrote pairing matrix {w}x{h}", OUT / "pairing_matrix.png")

    sizes = {}
    for th in MALE_DRAFTS:
        bot, top = key_profiles(th)
        bb = bot.bounds()
        tb = top.bounds()
        sizes[f"male_{deg_slug(th)}"] = {
            "bottom_width_x_mm": bb[2] - bb[0],
            "bottom_length_y_mm": bb[3] - bb[1],
            "top_width_x_mm": tb[2] - tb[0],
            "top_length_y_mm": tb[3] - tb[1],
        }

    report = {
        "version": 3,
        "parent_test": "shelf-test/v2 (printed 2/4/6° Z-draft coupon)",
        "male_drafts_deg": list(MALE_DRAFTS),
        "female_drafts_deg": list(FEMALE_DRAFTS),
        "angle_convention": (
            "Through-thickness Z-draft per wall, identical to v2. Top is larger, bottom narrower. "
            "Keys print narrow-end-down. Plan-view flank is a constant 25°. Uniform 0.15 mm per-side "
            "clearance at every height. This is not the GridShelf Y-leg 22.62° plan-view bowtie angle."
        ),
        "convention_warning": (
            "Ranges were swapped at the user's request so males are 2.5–3.5° and females are 0.5–1.5°. "
            "That is the same mismatch direction as the printed press fits (steeper male into shallower female). "
            "Three pairs sit within 0.0004 mm/side of the 4-in-2 result of −0.018 mm/side: "
            "3.5° in 1.5° (−0.018), 3.0° in 1.0° (−0.018), and 2.5° in 0.5° (−0.018). "
            "None is meaningfully tighter; tan() makes a 2° mismatch almost identical at these angles. "
            "The next tighter band is a 2.5–3° mismatch: 3.0° in 0.5° and 3.5° in 1.0° at −0.060 mm/side."
        ),
        "recorded_v2_results": fit["recorded_v2_cross_pairs"],
        "y_leg_implication": (
            "The winning mechanism is a through-thickness Z-draft with a ~2° male-over-female mismatch "
            "and ~0.018 mm/side top interference, not the GridShelf plan-view 22.62° constant-profile "
            "bowtie. The v6.6 seam Y-leg has been reverted to the previous two short floored pockets "
            "and will not be redesigned until exact test-model settings are provided."
        ),
        "dimensions": {
            "plan_angle_deg": ANGLE_DEG,
            "waist_mm_at_bottom": WAIST,
            "wing_mm_at_bottom": WING,
            "key_length_mm_at_bottom": KEY_LENGTH,
            "tip_mm_at_bottom": TIP,
            "clearance_per_side_mm": CLEARANCE,
            "key_thickness_mm": KEY_THICKNESS,
            "pocket_depth_mm": POCKET_DEPTH,
            "shelf_thickness_mm": SHELF_THICKNESS,
            "bottom_chamfer_mm": CHAMFER,
            "waist_fillet_mm": WAIST_FILLET,
            "pitch_mm": PITCH,
            "end_margin_mm": END_MARGIN,
            "side_length_mm": LENGTH,
            "side_body_depth_mm": BODY_DEPTH,
            "pocket_centers_mm": POCKET_CENTERS,
            "label_height_mm": TEXT_H,
            "label_stroke_mm": TEXT_STROKE,
            "label_font": "Barlow Condensed Black; sides 6.5 mm cap / 1.22 mm stem; keys 4.1 mm cap / 0.77 mm stem along the long axis (1 mm outline margin)",
            "label_fits": _LABEL_FITS,
            "label_depth_mm": ENGRAVE,
            "label_face": "bottom only, mirrored in X, printed on the bed",
            "sizes_by_male_draft": sizes,
            "z_play_mm": SHELF_THICKNESS - (POCKET_FLOOR + KEY_THICKNESS),
        },
        "meshes": reports,
        "fit": fit,
        "print_settings": {
            "material": "generic PLA (or the PLA you will use for production)",
            "printer": "Bambu P1P",
            "nozzle_mm": 0.4,
            "layer_height_mm": 0.20,
            "profile": "0.20 Standard",
            "supports": "none",
            "orientation": {
                "keys": "Narrow end and label on the bed (small face down). Walls flare out 2.5°, 3°, or 3.5° — no supports. The 0.5 mm chamfer is on the bed face and is the insertion lead-in.",
                "sides": "Labels on the bed, pockets facing up (wide opening on top). Pocket walls flare out 0.5–1.5° into the cavity; still no supports. A 0.8 mm chamfer on the top outer edge marks the top without putting text there.",
            },
            "elephant_foot_compensation": "Leave the slicer default. Models already have a 0.5 mm × 45° chamfer on the bed face of each key and on each pocket mouth.",
        },
    }
    (OUT / "fit-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("wrote", OUT / "fit-report.json")

    bad_meshes = [r["name"] for r in reports if not (r["watertight"] and r["is_volume"])]
    bad_fit = []
    for k, e in fit.items():
        if not isinstance(e, dict) or "top_gap_mm_per_side" not in e:
            continue
        if not e["bottom"]["key_inside_pocket"]:
            bad_fit.append(k + ":bottom_not_inside")
            continue
        gap = e["top_gap_mm_per_side"]
        if gap >= 0:
            if e["intersects_sides"] or not e["top"]["key_inside_pocket"]:
                bad_fit.append(k + ":unexpected_press")
        else:
            if e["top"]["key_inside_pocket"] and not e["intersects_sides"]:
                bad_fit.append(k + ":expected_press_but_free")
    if sides_intersect:
        bad_fit.append("sides")
    if bad_meshes or bad_fit:
        raise SystemExit(f"Verification failed. meshes={bad_meshes} fit={bad_fit}")
    print("OK: watertight volumes; loose pairs sit free; predicted press pairs interfere at the top as expected.")


if __name__ == "__main__":
    main()
