#!/usr/bin/env python3
"""v4 simple dovetail coupon: one male pin and one female through-socket.

Both taper along the full vertical height (wide top, narrow bottom) at 4°
per wall, so the male drops in from above. 25° plan-view flanks, 0.15 mm
per-side clearance. Labels are engraved on the BOTTOM (bed) face only,
mirrored so they read correctly from below.
"""

from __future__ import annotations

import json
import math
import zipfile
from pathlib import Path

import numpy as np
import trimesh
from matplotlib import font_manager
from matplotlib.collections import PolyCollection
from matplotlib.font_manager import FontProperties
from matplotlib.patches import PathPatch, Polygon as MplPolygon
from matplotlib.path import Path as MPath
from matplotlib.textpath import TextPath
import matplotlib.pyplot as plt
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

# --- Plan-view single dovetail, at the MALE BOTTOM (narrow end of the Z taper) ---
ANGLE_DEG = 25.0
DRAFT_DEG = 4.0
CLEARANCE = 0.15  # mm per side, uniform at every height
NARROW = 8.0  # short parallel of the trapezoid, at the bottom
LENGTH = 18.0  # distance between the two parallels
WIDE = NARROW + 2.0 * LENGTH * math.tan(math.radians(ANGLE_DEG))
HEIGHT = 8.00  # exact multiple of the 0.20 mm Standard layer height
CHAMFER = 0.40  # 2 × 0.20 mm
CORNER_FILLET = 1.0
ENGRAVE = 0.40  # 2 × 0.20 mm, in the 0.4–0.6 mm band
TEXT_H = 4.5
GAP = 10.0

# Female block, centered on the origin in XY, z = 0..HEIGHT
FEMALE_X = 44.0
FEMALE_Y = 40.0

LAYER_HEIGHT = 0.20
FIRST_LAYER = 0.20


def flare(theta_deg: float, height: float) -> float:
    return height * math.tan(math.radians(theta_deg))


def dovetail_points() -> np.ndarray:
    n = NARROW / 2.0
    w = WIDE / 2.0
    d = LENGTH / 2.0
    # CCW, required by FillRule.Positive. Narrow end at -Y, wide end at +Y.
    return np.array(
        [
            [-n, -d],
            [n, -d],
            [w, d],
            [-w, d],
        ],
        dtype=np.float64,
    )


def nominal_cs() -> CrossSection:
    cs = CrossSection([dovetail_points()], FillRule.Positive)
    if CORNER_FILLET > 0:
        cs = cs.offset(CORNER_FILLET, JoinType.Round).offset(-CORNER_FILLET, JoinType.Round)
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


def male_profile_at(height_from_bottom: float) -> CrossSection:
    return nominal_cs().offset(flare(DRAFT_DEG, height_from_bottom), JoinType.Round)


def female_profile_at(height_from_bottom: float) -> CrossSection:
    return nominal_cs().offset(CLEARANCE + flare(DRAFT_DEG, height_from_bottom), JoinType.Round)


def text_cs(text: str, size: float) -> CrossSection:
    font = FontProperties(fname=font_manager.findfont(FontProperties(family="DejaVu Sans")))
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


def bottom_label(text: str, size: float = TEXT_H) -> CrossSection:
    """Centered, mirrored in X so the underside reads correctly after a pancake flip."""
    return center_cs(text_cs(text, size)).scale((-1.0, 1.0))


def engrave_bottom(solid: Manifold, cs: CrossSection, ox: float, oy: float, depth: float = ENGRAVE) -> Manifold:
    cutter = cs.translate((ox, oy)).extrude(depth + 0.15).translate((0.0, 0.0, -0.05))
    return to_manifold(solid - cutter)


def make_male() -> Manifold:
    bot = male_profile_at(0.0)
    bot_ch = bot.offset(-CHAMFER, JoinType.Round)
    at_ch = male_profile_at(CHAMFER)
    top = male_profile_at(HEIGHT)
    stations = [
        (0.0, rings_of(bot_ch)[0]),
        (CHAMFER, rings_of(at_ch)[0]),
        (HEIGHT, rings_of(top)[0]),
    ]
    male = loft_stack(stations)
    # "MALE" along the 18 mm length of the bottom face.
    return engrave_bottom(male, bottom_label("MALE"), 0.0, 0.0)


def make_female() -> Manifold:
    body = Manifold.cube((FEMALE_X, FEMALE_Y, HEIGHT), True).translate((0.0, 0.0, HEIGHT / 2.0))
    # Through-hole cutter, slightly proud of both faces, with a 45° mouth
    # chamfer at the TOP (wide) opening so the male starts easily.
    pbot = female_profile_at(0.0)
    z_ch = HEIGHT - CHAMFER
    prof_ch = female_profile_at(z_ch)
    prof_mouth = prof_ch.offset(CHAMFER, JoinType.Round)
    stations = [
        (-0.4, rings_of(pbot)[0]),
        (0.0, rings_of(pbot)[0]),
        (z_ch, rings_of(prof_ch)[0]),
        (HEIGHT, rings_of(prof_mouth)[0]),
        (HEIGHT + 0.4, rings_of(prof_mouth)[0]),
    ]
    cutter = loft_stack(stations)
    solid = to_manifold(body - cutter)
    # Labels live in the solid margins beside the hole, on the bed face.
    solid = engrave_bottom(solid, bottom_label("FEMALE"), 0.0, -15.4)
    solid = engrave_bottom(solid, bottom_label("4°  .15", size=4.0), 0.0, 15.4)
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


def xy_clearance(inner_cs: CrossSection, outer_cs: CrossSection, samples: int = 720) -> dict:
    from shapely.geometry import LinearRing, Point, Polygon

    kr = rings_of(inner_cs)[0]
    pr = rings_of(outer_cs)[0]
    inner_poly = Polygon(kr)
    outer_poly = Polygon(pr)
    inside = inner_poly.within(outer_poly) or inner_poly.buffer(1e-6).within(outer_poly)
    ring = LinearRing(np.vstack([pr, pr[0]]) if not np.allclose(pr[0], pr[-1]) else pr)
    k = resample_ring(kr, samples)
    dists = np.array([ring.distance(Point(x, y)) for x, y in k])
    return {
        "male_inside_female": bool(inside),
        "min_mm": float(dists.min()),
        "max_mm": float(dists.max()),
        "mean_mm": float(dists.mean()),
        "median_mm": float(np.median(dists)),
    }


def iso_project(points: np.ndarray, ox: float = 0.0, oy: float = 0.0) -> np.ndarray:
    x, y, z = points[:, 0], points[:, 1], points[:, 2]
    return np.column_stack([(x - y) * 0.86602540378 + ox, (x + y) * 0.5 + z + oy])


def render_mesh_iso(ax, mesh: trimesh.Trimesh, color: str, ox: float = 0.0, oy: float = 0.0, lw: float = 0.0) -> None:
    verts = mesh.vertices
    faces = mesh.faces
    tri = verts[faces]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ln = np.linalg.norm(n, axis=1)
    ok = ln > 1e-12
    tri, n, ln = tri[ok], n[ok], ln[ok]
    n = n / ln[:, None]
    view = np.array([0.55, -0.75, 1.35])
    view = view / np.linalg.norm(view)
    front = (n.dot(view) > 0.05) & (n[:, 2] > -0.15)
    # Hide only underside engraving walls (low Z, not on the outer silhouette)
    # so the block's bottom edges stay intact in the isometric.
    zc = tri.mean(axis=1)[:, 2]
    xy = tri.mean(axis=1)[:, :2]
    xmin, ymin, _ = mesh.bounds[0]
    xmax, ymax, _ = mesh.bounds[1]
    on_outer = (
        (xy[:, 0] < xmin + 0.7)
        | (xy[:, 0] > xmax - 0.7)
        | (xy[:, 1] < ymin + 0.7)
        | (xy[:, 1] > ymax - 0.7)
    )
    front = front & ((zc > float(mesh.bounds[0][2]) + 0.8) | on_outer)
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
            edgecolors=np.clip(facecolors[order] * 0.85, 0, 1),
            linewidths=lw,
        )
    )


def add_label(ax, text, xyz, ox=0.0, oy=0.0, dx=0.0, dy=16.0, color="#222") -> None:
    p = iso_project(np.array([xyz], dtype=float), ox, oy)[0]
    ax.annotate(
        text,
        xy=p,
        xytext=(p[0] + dx, p[1] + dy),
        fontsize=9,
        color=color,
        ha="center",
        arrowprops=dict(arrowstyle="-", color=color, lw=0.6),
        annotation_clip=False,
    )


def layout_parts(parts: dict[str, trimesh.Trimesh]) -> dict[str, trimesh.Trimesh]:
    placed = {}
    x = 0.0
    for name in ["female_dovetail", "male_dovetail"]:
        m = parts[name].copy()
        m.apply_translation([-m.bounds[0][0] + x, -m.bounds[0][1], -m.bounds[0][2]])
        placed[name] = m
        x = m.bounds[1][0] + GAP
    return placed


def profile_xy_bounds(cs: CrossSection) -> dict:
    x0, y0, x1, y1 = cs.bounds()
    return {
        "width_x_mm": float(x1 - x0),
        "length_y_mm": float(y1 - y0),
        "narrow_mm": None,
        "wide_mm": None,
    }


def draw_section(ax) -> None:
    """YZ-ish section through the mid-plane (x=0) showing the 4° through-height taper.

    At x=0 the cut hits the two slanted flanks only near the wide end; a cleaner
    picture of the Z taper is a cut across the short (narrow) parallel, i.e. the
    XZ plane at the mid-length, which shows the vertical walls leaning out.
    """
    # Mid-length XZ section: half-widths of male and female at each height.
    def male_half(h):
        # Half-width at mid-length (y=0): interpolate narrow to wide, then add flare.
        mid = (NARROW + WIDE) / 4.0  # (narrow/2 + wide/2) / 2? No:
        # At y=0 (mid-length), width = average of narrow and wide.
        # half = (NARROW + WIDE) / 4  yes: (n/2 + w/2)/2 is wrong.
        # width(y) = NARROW + (WIDE-NARROW)*(y + L/2)/L, at y=0: NARROW + (WIDE-NARROW)/2
        # half = that/2 + flare
        width = NARROW + (WIDE - NARROW) / 2.0
        return width / 2.0 + flare(DRAFT_DEG, h)

    def fem_half(h):
        return male_half(h) + CLEARANCE

    z0, z1 = 0.0, HEIGHT
    # Female block from x = ±FEMALE_X/2, minus the hole
    fx = FEMALE_X / 2.0
    pF = [
        (-fx, 0),
        (-fem_half(0), 0),
        (-fem_half(HEIGHT), HEIGHT),
        (-fx, HEIGHT),
    ]
    pF2 = [
        (fem_half(0), 0),
        (fx, 0),
        (fx, HEIGHT),
        (fem_half(HEIGHT), HEIGHT),
    ]
    male = [
        (-male_half(0), 0),
        (male_half(0), 0),
        (male_half(HEIGHT), HEIGHT),
        (-male_half(HEIGHT), HEIGHT),
    ]
    ax.add_patch(MplPolygon(pF, closed=True, facecolor="#3B6FA0", edgecolor="#1f3d5c", lw=0.7, alpha=0.92))
    ax.add_patch(MplPolygon(pF2, closed=True, facecolor="#3B6FA0", edgecolor="#1f3d5c", lw=0.7, alpha=0.92))
    ax.add_patch(MplPolygon(male, closed=True, facecolor="#E9C46A", edgecolor="#8a6a1f", lw=0.8, alpha=0.96, zorder=3))

    # Draft mark
    x1, x2 = male_half(0), male_half(HEIGHT)
    ax.plot([x1, x1], [0, HEIGHT], color="#444", lw=0.5, ls="--")
    ax.annotate(
        f"{DRAFT_DEG:g}° draft",
        xy=((x1 + x2) / 2 + 0.1, HEIGHT / 2),
        xytext=(x2 + 4.0, HEIGHT / 2 + 0.4),
        fontsize=8,
        color="#222",
        arrowprops=dict(arrowstyle="-", color="#444", lw=0.6),
    )
    ax.annotate("", xy=(-fx - 1.8, 0), xytext=(-fx - 1.8, HEIGHT), arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(-fx - 2.3, HEIGHT / 2, "8.00 mm\nthrough", va="center", ha="right", fontsize=7.5, color="#222")
    ax.text(0, -1.5, "BOTTOM  ·  narrow  ·  MALE / FEMALE labels on the bed", ha="center", fontsize=7.5, color="#222")
    ax.text(0, HEIGHT + 1.5, "TOP  ·  wide  ·  no label", ha="center", fontsize=7.5, color="#222")
    ax.text(0, -2.6, "0.15 mm clearance at top and bottom", ha="center", fontsize=7, color="#444")
    ax.set_aspect("equal")
    ax.set_xlim(-fx - 9.0, fx + 9.0)
    ax.set_ylim(-3.6, HEIGHT + 2.8)
    ax.axis("off")
    ax.set_title("Section through mid-length  —  4° taper, full height, wide top / narrow bottom", fontsize=11, color="#222", pad=6)


def draw_plan(ax) -> None:
    """Top-down overlay of male (gold) inside female hole (blue), at the bottom and top."""
    from matplotlib.patches import FancyBboxPatch

    def trap(cs, zcolor, alpha, label=None, zorder=2):
        pts = rings_of(cs)[0]
        ax.add_patch(
            MplPolygon(pts, closed=True, facecolor=zcolor, edgecolor="#333", lw=0.7, alpha=alpha, zorder=zorder)
        )

    # Show TOP profiles (larger) in light fill, BOTTOM in solid outline
    trap(female_profile_at(HEIGHT), "#3B6FA0", 0.18, zorder=1)
    trap(female_profile_at(0.0), "#3B6FA0", 0.12, zorder=1)
    trap(male_profile_at(HEIGHT), "#E9C46A", 0.45, zorder=3)
    trap(male_profile_at(0.0), "#F4A261", 0.85, zorder=4)

    # Dimension the bottom male
    n, w, d = NARROW / 2, WIDE / 2, LENGTH / 2
    ax.annotate("", xy=(-n, -d - 1.6), xytext=(n, -d - 1.6), arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(0, -d - 2.0, f"bottom narrow  {NARROW:.2f} mm", ha="center", va="top", fontsize=7.5)
    ax.annotate("", xy=(-w, d + 1.6), xytext=(w, d + 1.6), arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(0, d + 2.0, f"bottom wide  {WIDE:.2f} mm    ·    25° flanks", ha="center", va="bottom", fontsize=7.5)
    ax.set_aspect("equal")
    ax.autoscale_view()
    x0, x1 = ax.get_xlim()
    y0, y1 = ax.get_ylim()
    pad = 4
    ax.set_xlim(x0 - pad, x1 + pad)
    ax.set_ylim(y0 - pad - 1, y1 + pad + 1)
    ax.axis("off")
    ax.set_title("Plan  —  solid = male bottom; gold tint = male top; blue tint = female hole", fontsize=11, color="#222", pad=6)


def draw_bottom_view(ax, parts: dict[str, trimesh.Trimesh]) -> None:
    colors = {"female_dovetail": "#3B6FA0", "male_dovetail": "#E9C46A"}
    captions = {"female_dovetail": "FEMALE  (underside)", "male_dovetail": "MALE  (underside)"}
    x = 0.0
    for name in ["female_dovetail", "male_dovetail"]:
        m = parts[name].copy()
        m.apply_translation([-m.bounds[0][0], -m.bounds[0][1], -m.bounds[0][2]])
        width = float(m.extents[0])
        T = np.eye(4)
        T[0, 0] = -1.0
        T[0, 3] = width
        m.apply_transform(T)
        m.apply_translation([x, 0.0, 0.0])
        z = float(m.bounds[0][2] + 0.25)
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
                ax.add_patch(
                    PathPatch(
                        MPath(verts, codes),
                        facecolor=rgb,
                        edgecolor=tuple(c * 0.5 for c in rgb),
                        lw=0.7,
                        alpha=0.95,
                    )
                )
        c = m.bounding_box.centroid
        ax.text(c[0], m.bounds[0][1] - 2.8, captions[name], ha="center", va="top", fontsize=9, color="#222")
        x = m.bounds[1][0] + GAP
    ax.set_aspect("equal")
    ax.autoscale_view()
    x0, x1 = ax.get_xlim()
    y0, y1 = ax.get_ylim()
    ax.set_xlim(x0 - 4, x1 + 4)
    ax.set_ylim(y0 - 7, y1 + 4)
    ax.axis("off")
    ax.set_title("Bottom view  —  labels are on the underside and read correctly when flipped", fontsize=11, color="#222", pad=6)


def render_preview(parts: dict[str, trimesh.Trimesh], path: Path) -> tuple[int, int]:
    fig, axes = plt.subplots(2, 2, figsize=(11.4, 10.6), dpi=160)
    fig.patch.set_facecolor("white")
    for ax in axes.ravel():
        ax.set_facecolor("white")

    # Iso assembly, male seated in the female through-hole
    ax = axes[0, 0]
    ax.set_aspect("equal")
    ax.axis("off")
    render_mesh_iso(ax, parts["female_dovetail"], "#3B6FA0")
    # Hover the male above the socket so the through-hole and the taper are visible.
    hover = parts["male_dovetail"].copy()
    hover.apply_translation([0.0, 0.0, HEIGHT + 7.0])
    render_mesh_iso(ax, hover, "#E9C46A")
    add_label(ax, "FEMALE", (0.0, -FEMALE_Y / 2 + 2, HEIGHT / 2), dx=-28, dy=6)
    add_label(ax, "MALE", (0.0, 0.0, HEIGHT * 2 + 7), dx=20, dy=14)
    add_label(ax, "TOP  (wide)", (0.0, LENGTH / 2, HEIGHT * 2 + 7), dx=-8, dy=16)
    ax.autoscale_view()
    x0, x1 = ax.get_xlim()
    y0, y1 = ax.get_ylim()
    ax.set_xlim(x0 - (x1 - x0) * 0.14, x1 + (x1 - x0) * 0.14)
    ax.set_ylim(y0 - (y1 - y0) * 0.18, y1 + (y1 - y0) * 0.22)
    ax.set_title("Assembled  —  male drops in from the top, narrow end down", fontsize=11, color="#222", pad=8)

    draw_section(axes[0, 1])
    draw_plan(axes[1, 0])
    draw_bottom_view(axes[1, 1], parts)

    fig.tight_layout(h_pad=2.0, w_pad=1.6)
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=160, facecolor="white", bbox_inches="tight")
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
    inject_print_settings(path)


def inject_print_settings(path: Path) -> None:
    """Add 3MF metadata plus a Bambu/Orca-style process snippet.

    A full Bambu Studio project config is large and version-specific; incomplete
    project_settings can make a file fail to open. Metadata + a small sidecar
    JSON is safe for any 3MF reader; Bambu/Orca will still need the Standard 0.20
    process chosen if they ignore unknown metadata.
    """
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
        "notes": "Print both parts with the engraved labels on the bed. Male: narrow end down. Female: wide opening up. No supports.",
    }
    (path.parent / "print-settings-standard-0.20.json").write_text(json.dumps(settings, indent=2), encoding="utf-8")

    # Inject metadata into the existing 3MF (zip of XML) without rewriting meshes.
    tmp = path.with_suffix(".3mf.tmp")
    with zipfile.ZipFile(path, "r") as zin, zipfile.ZipFile(tmp, "w", compression=zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename.endswith(".model") and data.lstrip().startswith(b"<?xml"):
                text = data.decode("utf-8")
                marker = "<resources>"
                meta = (
                    "<metadata name=\"Application\">v4 simple dovetail coupon</metadata>"
                    f"<metadata name=\"Title\">v4 simple dovetail — Standard {LAYER_HEIGHT} mm</metadata>"
                    f"<metadata name=\"Description\">Recommended process: Bambu/Orca Standard, layer_height={LAYER_HEIGHT}, "
                    f"initial_layer_print_height={FIRST_LAYER}, wall_loops=3, sparse_infill_density=15%, enable_support=0. "
                    "Print labels on the bed. No supports.</metadata>"
                    f"<metadata name=\"layer_height\">{LAYER_HEIGHT}</metadata>"
                    f"<metadata name=\"initial_layer_print_height\">{FIRST_LAYER}</metadata>"
                )
                if marker in text and "<metadata" not in text:
                    text = text.replace(marker, meta + marker, 1)
                    data = text.encode("utf-8")
            zout.writestr(item, data)
        zout.writestr(
            "Metadata/recommended_process.json",
            json.dumps(settings, indent=2).encode("utf-8"),
        )
    tmp.replace(path)


def main() -> None:
    top_flare = flare(DRAFT_DEG, HEIGHT)
    print(f"Male bottom: narrow={NARROW:.3f}  wide={WIDE:.4f}  length={LENGTH:.3f}")
    print(f"4° flare over {HEIGHT:.2f} mm = {top_flare:.3f} mm/side")
    print(f"Male top:    narrow={NARROW + 2*top_flare:.3f}  wide={WIDE + 2*top_flare:.4f}  length={LENGTH + 2*top_flare:.3f}")

    print("Building male…")
    male_m = make_male()
    print("Building female…")
    female_m = make_female()

    parts_m = {"male_dovetail": male_m, "female_dovetail": female_m}
    parts = {name: manifold_to_trimesh(m) for name, m in parts_m.items()}
    reports = [mesh_report(name, mesh) for name, mesh in parts.items()]

    z_bot = CHAMFER + 0.15
    z_top = HEIGHT - 0.05
    fit = {
        "draft_deg": DRAFT_DEG,
        "clearance_per_side_mm": CLEARANCE,
        "flare_over_height_mm_per_side": top_flare,
        "bottom": xy_clearance(male_profile_at(z_bot), female_profile_at(z_bot)),
        "top": xy_clearance(male_profile_at(z_top), female_profile_at(z_top)),
    }
    inter = male_m ^ female_m
    intersects = (not inter.is_empty()) and inter.volume() > 1e-6
    fit["intersects"] = bool(intersects)
    fit["intersection_volume_mm3"] = float(inter.volume()) if not inter.is_empty() else 0.0

    # Orientation checks: narrow male must enter the wide female top;
    # the male top must be larger than the female bottom (will not go in upside-down).
    from shapely.geometry import Polygon

    male_bot = Polygon(rings_of(male_profile_at(0.0))[0])
    male_top = Polygon(rings_of(male_profile_at(HEIGHT))[0])
    fem_bot = Polygon(rings_of(female_profile_at(0.0))[0])
    fem_top = Polygon(rings_of(female_profile_at(HEIGHT))[0])
    fit["male_bottom_enters_female_top"] = bool(male_bot.within(fem_top) or male_bot.buffer(1e-6).within(fem_top))
    fit["male_top_fits_in_female_bottom"] = bool(male_top.within(fem_bot) or male_top.buffer(1e-6).within(fem_bot))
    fit["note"] = (
        "Matching 4° draft with uniform 0.15 mm clearance on a through hole means the "
        "male can slide all the way through once it is started; the taper still enforces "
        "orientation (wide end up). It does not self-wedge. Tighten the bottom clearance "
        "in a later revision if a locking fit is wanted."
    )

    print("Fit:")
    print(json.dumps(fit, indent=2))
    print("Meshes:")
    print(json.dumps(reports, indent=2))

    export_stl(parts["male_dovetail"], OUT / "male_dovetail.stl")
    export_stl(parts["female_dovetail"], OUT / "female_dovetail.stl")
    print("wrote STLs")

    laid = layout_parts(parts)
    plate = trimesh.util.concatenate(list(laid.values()))
    export_stl(plate, OUT / "plate.stl")
    print("wrote", OUT / "plate.stl", "extents", plate.extents)
    write_3mf(laid, OUT / "plate.3mf")
    print("wrote", OUT / "plate.3mf")

    w, h = render_preview(parts, OUT / "preview.png")
    print(f"wrote preview {w}x{h}", OUT / "preview.png")

    mb = parts["male_dovetail"].bounds
    fb = parts["female_dovetail"].bounds
    report = {
        "version": 4,
        "kind": "simple through dovetail, one male + one female",
        "draft_deg": DRAFT_DEG,
        "plan_angle_deg": ANGLE_DEG,
        "clearance_per_side_mm": CLEARANCE,
        "layer_height_mm": LAYER_HEIGHT,
        "first_layer_mm": FIRST_LAYER,
        "dimensions": {
            "height_mm": HEIGHT,
            "male_bottom_narrow_mm": NARROW,
            "male_bottom_wide_mm": WIDE,
            "male_bottom_length_mm": LENGTH,
            "male_top_narrow_mm": NARROW + 2 * top_flare,
            "male_top_wide_mm": WIDE + 2 * top_flare,
            "male_top_length_mm": LENGTH + 2 * top_flare,
            "flare_mm_per_side": top_flare,
            "female_block_mm": [FEMALE_X, FEMALE_Y, HEIGHT],
            "chamfer_mm": CHAMFER,
            "corner_fillet_mm": CORNER_FILLET,
            "label_height_mm": TEXT_H,
            "label_depth_mm": ENGRAVE,
            "label_face": "bottom only, mirrored in X, printed on the bed",
            "male_extents_mm": [float(x) for x in parts["male_dovetail"].extents],
            "female_extents_mm": [float(x) for x in parts["female_dovetail"].extents],
        },
        "meshes": reports,
        "fit": fit,
        "print_settings": {
            "preset": "Standard 0.20 (recommended)",
            "material": "Elegoo PLA (or the PLA you will use for production)",
            "nozzle_mm": 0.4,
            "layer_height_mm": LAYER_HEIGHT,
            "first_layer_mm": FIRST_LAYER,
            "walls": 3,
            "top_bottom_layers": 5,
            "infill_percent": 15,
            "supports": "none",
            "orientation": {
                "male": "Narrow end and MALE label on the bed (small face down). Walls flare out 4° — no supports.",
                "female": "FEMALE label on the bed, wide opening of the through-hole facing up. 4° flare into the cavity — no supports.",
            },
        },
    }
    (OUT / "fit-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("wrote", OUT / "fit-report.json")

    # Male should be a ball (Euler 2). Female is a solid with one through-hole (Euler 0).
    male_r = next(r for r in reports if r["name"] == "male_dovetail")
    fem_r = next(r for r in reports if r["name"] == "female_dovetail")
    bad = []
    if not (male_r["watertight"] and male_r["is_volume"] and male_r["euler_number"] == 2):
        bad.append("male")
    if not (fem_r["watertight"] and fem_r["is_volume"]):
        bad.append("female")
    if fit["intersects"] or not fit["bottom"]["male_inside_female"] or not fit["top"]["male_inside_female"]:
        bad.append("fit")
    if not fit["male_bottom_enters_female_top"]:
        bad.append("cannot_insert_from_top")
    if fit["male_top_fits_in_female_bottom"]:
        bad.append("upside_down_also_fits")  # unexpected; taper should prevent this
    if bad:
        raise SystemExit(f"Verification failed: {bad}")
    print("OK: watertight volumes; male enters from the top and fits at top and bottom with no intersection.")


if __name__ == "__main__":
    main()
