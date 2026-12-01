#!/usr/bin/env python3
"""v2 test coupon: Z-tapered bowtie keys (wide top, narrow bottom) with 2°/4°/6° drafts.

Labels are engraved on the BOTTOM (bed) face only, mirrored so they read
correctly when you look at the underside. Print every part label-down:
keys narrow-end-down, sides pockets-up.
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
from matplotlib.patches import FancyArrowPatch, PathPatch, Polygon as MplPolygon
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

# --- Plan-view bowtie (recommended starting size), at the KEY BOTTOM (narrow end) ---
ANGLE_DEG = 25.0
WAIST = 6.0
WING = 6.0
KEY_LENGTH = 2 * WING
TIP = WAIST + 2 * WING * math.tan(math.radians(ANGLE_DEG))
CLEARANCE = 0.15  # mm per side, applied at every height (same draft on key and pocket)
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
ENGRAVE = 0.5  # 0.4–0.6 mm, two or three 0.20 mm layers
TEXT_H = 4.5  # >= 4 mm
GAP = 8.0
TOP_EDGE_CHAMFER = 0.8  # geometric TOP cue, no text on the top face

# Draft angles, left to right along the 20 mm pitch
DRAFTS = (2.0, 4.0, 6.0)
POCKET_CENTERS = [END_MARGIN + i * PITCH for i in range(N_POCKETS)]
POCKET_FLOOR = SHELF_THICKNESS - POCKET_DEPTH  # 3.0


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
    label = bottom_label(f"{theta:g}°")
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
    for cx, theta in zip(POCKET_CENTERS, DRAFTS):
        solid = to_manifold(solid - pocket_cutter_half(-1, cx, 0.0, theta))
    solid = top_edge_chamfer(solid, y_edge=-BODY_DEPTH, y_inward=1.0)
    solid = engrave_bottom(solid, bottom_label("BOTTOM A"), LENGTH / 2.0, -16.0)
    for cx, theta in zip(POCKET_CENTERS, DRAFTS):
        solid = engrave_bottom(solid, bottom_label(f"{theta:g}°"), cx, -9.0)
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
    for cx, theta in zip(POCKET_CENTERS, DRAFTS):
        solid = to_manifold(solid - pocket_cutter_half(+1, cx, 0.0, theta))
    solid = top_edge_chamfer(solid, y_edge=BODY_DEPTH, y_inward=-1.0)
    solid = engrave_bottom(solid, bottom_label("BOTTOM B"), LENGTH / 2.0, 16.0)
    for cx, theta in zip(POCKET_CENTERS, DRAFTS):
        solid = engrave_bottom(solid, bottom_label(f"{theta:g}°"), cx, 9.0)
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


def render_mesh_iso(ax, mesh: trimesh.Trimesh, color: str, ox: float = 0.0, oy: float = 0.0, lw: float = 0.15) -> None:
    verts = mesh.vertices
    faces = mesh.faces
    tri = verts[faces]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ln = np.linalg.norm(n, axis=1)
    ok = ln > 1e-12
    tri, n, ln = tri[ok], n[ok], ln[ok]
    n = n / ln[:, None]
    # Camera looks from +X, -Y, +Z (above, from the side-A side).
    view = np.array([0.55, -0.75, 1.35])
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
    for name in ["bowtie_key_2deg", "bowtie_key_4deg", "bowtie_key_6deg"]:
        m = parts[name].copy()
        m.apply_translation([-m.bounds[0][0] + x, -m.bounds[0][1] + y_row2, -m.bounds[0][2]])
        placed[name] = m
        x = m.bounds[1][0] + GAP
    return placed


def draw_section(ax, theta: float = 4.0) -> None:
    """Dimensioned YZ section through the waist of one tapered key in its pocket."""
    # Key occupies y = ±(KEY_LENGTH/2 + flare from bottom), z = floor .. floor+H
    # At the waist, the "length" direction is Y.
    c = CLEARANCE
    z0 = POCKET_FLOOR
    zk = z0 + KEY_THICKNESS
    ztop = SHELF_THICKNESS
    # Half-length of the key (Y) at a height above the key bottom:
    def key_half(h):
        return KEY_LENGTH / 2.0 + flare(theta, h)

    def pocket_half(h):
        return KEY_LENGTH / 2.0 + c + flare(theta, h)

    # Shelf body, two sides, leaving the pocket
    # A: y <= 0, B: y >= 0, z 0..8, pocket carved from z0 up
    shelf_color = "#3B6FA0"
    shelf_b = "#2A9D8F"
    key_color = "#E9C46A"

    # A and B blocks in section (from y=-20 to 0 and 0 to 20), minus pocket
    ya, yb = -BODY_DEPTH, BODY_DEPTH
    # Draw shelf as two polygons around the pocket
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

    # Key trapezoid in YZ (the long axis)
    key_poly = [
        (-key_half(0), z0),
        (key_half(0), z0),
        (key_half(KEY_THICKNESS), zk),
        (-key_half(KEY_THICKNESS), zk),
    ]
    ax.add_patch(MplPolygon(key_poly, closed=True, facecolor=key_color, edgecolor="#8a6a1f", lw=0.8, alpha=0.95, zorder=3))

    # Draft angle mark on the right wall
    x1, z1 = key_half(0), z0
    x2, z2 = key_half(KEY_THICKNESS), zk
    ax.plot([x1, x1], [z1, z2], color="#444", lw=0.5, ls="--")
    midy = (z1 + z2) / 2
    ax.annotate(
        f"{theta:g}° draft",
        xy=((x1 + x2) / 2 + 0.15, midy),
        xytext=(x2 + 3.2, midy + 0.6),
        fontsize=8,
        color="#222",
        arrowprops=dict(arrowstyle="-", color="#444", lw=0.6),
    )

    # Dimension: key thickness, pocket depth, clearance at top and bottom
    ax.annotate("", xy=(ya + 2, z0), xytext=(ya + 2, zk), arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(ya + 2.4, (z0 + zk) / 2, "4.8 mm key", va="center", fontsize=7, color="#222")
    ax.annotate("", xy=(yb - 2, z0), xytext=(yb - 2, ztop), arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(yb - 2.4, (z0 + ztop) / 2, "5 mm pocket", va="center", ha="right", fontsize=7, color="#222")

    # Bottom and top width notes
    ax.text(0, z0 - 1.1, "BOTTOM  ·  narrow  ·  label here, on the bed", ha="center", fontsize=7.5, color="#222")
    ax.text(0, ztop + 1.2, "TOP  ·  wide  ·  no label", ha="center", fontsize=7.5, color="#222")
    ax.text(0, zk + 0.45, f"0.15 mm clearance at top and bottom  ·  {theta:g}° per wall", ha="center", fontsize=7, color="#444")

    ax.set_aspect("equal")
    ax.set_xlim(ya - 1, yb + 1)
    ax.set_ylim(-2.4, ztop + 2.6)
    ax.axis("off")
    ax.set_title(f"Section through the {theta:g}° key  —  small end down, large end up", fontsize=11, color="#222", pad=6)


def draw_bottom_view(ax, parts: dict[str, trimesh.Trimesh]) -> None:
    """Underside as you see it after flipping the parts (pancake flip about Y: x → −x)."""
    colors = {
        "side_A_lower_lip": "#3B6FA0",
        "side_B_upper_rebate": "#2A9D8F",
        "bowtie_key_2deg": "#F4A261",
        "bowtie_key_4deg": "#E9C46A",
        "bowtie_key_6deg": "#E76F51",
    }
    # Lay out in a row for the bottom view: A, three keys, B — using original (not plate) meshes,
    # flipped so the underside faces the camera and text reads correctly.
    slots = [
        ("side_A_lower_lip", "Side A"),
        ("bowtie_key_2deg", "Key 2°"),
        ("bowtie_key_4deg", "Key 4°"),
        ("bowtie_key_6deg", "Key 6°"),
        ("side_B_upper_rebate", "Side B"),
    ]
    x = 0.0
    for name, caption in slots:
        m = parts[name].copy()
        # Translate so min corner is at origin, then pancake-flip about Y
        # (x' = width - x, z' stays, we then look from -Z by plotting x', y and
        # slicing near z = 0). After this flip, bottom-face text that was
        # mirrored in X reads correctly, left-to-right.
        m.apply_translation([-m.bounds[0][0], -m.bounds[0][1], -m.bounds[0][2]])
        width = float(m.extents[0])
        T = np.eye(4)
        T[0, 0] = -1.0
        T[0, 3] = width
        m.apply_transform(T)
        m.apply_translation([x, 0.0, 0.0])
        # Slice through the engraving (0.25 mm above the bottom)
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
        ax.text(c[0], m.bounds[0][1] - 2.6, caption, ha="center", va="top", fontsize=8, color="#222")
        x = m.bounds[1][0] + GAP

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
        "Pockets are 2°, 4°, 6° left-to-right when the part sits upright (wide end / top up). "
        "Flipping a piece to see these labels reverses left and right, so 6° is on the left here.",
        transform=ax.transAxes,
        ha="center",
        va="top",
        fontsize=7.5,
        color="#444",
        wrap=True,
    )


def render_preview(parts: dict[str, trimesh.Trimesh], path: Path) -> tuple[int, int]:
    fig, axes = plt.subplots(3, 1, figsize=(11.2, 15.0), dpi=160, gridspec_kw={"height_ratios": [1.15, 0.95, 1.05]})
    fig.patch.set_facecolor("white")
    for ax in axes:
        ax.set_facecolor("white")

    colors = {
        "side_A_lower_lip": "#3B6FA0",
        "side_B_upper_rebate": "#2A9D8F",
        "bowtie_key_2deg": "#F4A261",
        "bowtie_key_4deg": "#E9C46A",
        "bowtie_key_6deg": "#E76F51",
    }

    # --- Assembly iso ---
    ax = axes[0]
    ax.set_aspect("equal")
    ax.axis("off")
    render_mesh_iso(ax, parts["side_A_lower_lip"], colors["side_A_lower_lip"])
    render_mesh_iso(ax, parts["side_B_upper_rebate"], colors["side_B_upper_rebate"])
    key_names = ["bowtie_key_2deg", "bowtie_key_4deg", "bowtie_key_6deg"]
    for cx, name, theta in zip(POCKET_CENTERS, key_names, DRAFTS):
        k = parts[name].copy()
        k.apply_translation([cx, 0.0, POCKET_FLOOR])
        render_mesh_iso(ax, k, colors[name])
        add_label(ax, f"{theta:g}° key", (cx, 0.0, SHELF_THICKNESS + 0.4), dx=0, dy=28)
    add_label(ax, "Side A  (lower lip)", (10, -20, 0.0), dx=-18, dy=-24)
    add_label(ax, "Side B  (rebate)", (10, 20, SHELF_THICKNESS), dx=-8, dy=28)
    ax.autoscale_view()
    x0, x1 = ax.get_xlim()
    y0, y1 = ax.get_ylim()
    ax.set_xlim(x0 - (x1 - x0) * 0.10, x1 + (x1 - x0) * 0.12)
    ax.set_ylim(y0 - (y1 - y0) * 0.18, y1 + (y1 - y0) * 0.22)
    ax.set_title("Assembled v2 coupon  —  three tapered keys, small end down, 2° / 4° / 6° drafts", fontsize=11, color="#222", pad=8)

    # --- Section ---
    axes[1].set_facecolor("white")
    draw_section(axes[1], theta=4.0)

    # --- Bottom view ---
    axes[2].set_facecolor("white")
    draw_bottom_view(axes[2], parts)

    fig.tight_layout(h_pad=2.0)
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


def main() -> None:
    print(f"Nominal tip (bottom) = {TIP:.4f} mm")
    print(f"Side length = {LENGTH:.1f} mm, pockets at {POCKET_CENTERS}, drafts {DRAFTS}")
    for th in DRAFTS:
        print(
            f"  {th:g}°  flare over 4.8 mm = {flare(th, KEY_THICKNESS):.3f} mm/side, "
            f"over 5.0 mm = {flare(th, POCKET_DEPTH):.3f} mm/side"
        )

    print("Building keys…")
    keys_m = {th: make_key(th) for th in DRAFTS}
    print("Building side A…")
    side_a_m = make_side_a()
    print("Building side B…")
    side_b_m = make_side_b()

    parts_m = {
        "bowtie_key_2deg": keys_m[2.0],
        "bowtie_key_4deg": keys_m[4.0],
        "bowtie_key_6deg": keys_m[6.0],
        "side_A_lower_lip": side_a_m,
        "side_B_upper_rebate": side_b_m,
    }
    parts = {name: manifold_to_trimesh(m) for name, m in parts_m.items()}
    reports = [mesh_report(name, mesh) for name, mesh in parts.items()]

    # --- Fit at bottom (just above the chamfer) and at the key top ---
    z_bot = CHAMFER + 0.15  # in key frame; assembly z = POCKET_FLOOR + z_bot
    z_top = KEY_THICKNESS - 0.05
    fit: dict = {}
    assembled = side_a_m + side_b_m
    for th in DRAFTS:
        bot_key, top_key = key_profiles(th)
        # Profiles at the two slice heights, including the draft growth from the bottom
        key_at_bot = bot_key.offset(flare(th, z_bot), JoinType.Round)
        key_at_top = bot_key.offset(flare(th, z_top), JoinType.Round)
        pocket_at_bot = pocket_profile_at(th, z_bot)
        pocket_at_top = pocket_profile_at(th, z_top)
        entry = {
            "draft_deg": th,
            "flare_key_mm_per_side": flare(th, KEY_THICKNESS),
            "flare_pocket_mm_per_side": flare(th, POCKET_DEPTH),
            "bottom": xy_clearance(key_at_bot, pocket_at_bot),
            "top": xy_clearance(key_at_top, pocket_at_top),
        }
        key_seated = keys_m[th].translate((POCKET_CENTERS[DRAFTS.index(th)], 0.0, POCKET_FLOOR))
        inter = key_seated ^ assembled
        intersects = (not inter.is_empty()) and inter.volume() > 1e-6
        entry["intersects_sides"] = bool(intersects)
        entry["intersection_volume_mm3"] = float(inter.volume()) if not inter.is_empty() else 0.0
        entry["z_play_mm"] = float(SHELF_THICKNESS - (POCKET_FLOOR + KEY_THICKNESS))
        fit[f"{th:g}deg"] = entry

    sides_inter = side_a_m ^ side_b_m
    sides_intersect = (not sides_inter.is_empty()) and sides_inter.volume() > 1e-6
    fit["sides"] = {
        "intersects": bool(sides_intersect),
        "intersection_volume_mm3": float(sides_inter.volume()) if not sides_inter.is_empty() else 0.0,
        "designed_lap_clearance_mm": LAP_CLEARANCE,
    }

    print("Fit:")
    print(json.dumps(fit, indent=2))
    print("Meshes:")
    print(json.dumps(reports, indent=2))

    stl_names = {
        "bowtie_key_2deg": "bowtie_key_2deg.stl",
        "bowtie_key_4deg": "bowtie_key_4deg.stl",
        "bowtie_key_6deg": "bowtie_key_6deg.stl",
        "side_A_lower_lip": "side_A_lower_lip.stl",
        "side_B_upper_rebate": "side_B_upper_rebate.stl",
    }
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

    sizes = {}
    for th in DRAFTS:
        bot, top = key_profiles(th)
        bb = bot.bounds()
        tb = top.bounds()
        sizes[f"{th:g}deg"] = {
            "bottom_width_x_mm": bb[2] - bb[0],
            "bottom_length_y_mm": bb[3] - bb[1],
            "top_width_x_mm": tb[2] - tb[0],
            "top_length_y_mm": tb[3] - tb[1],
        }

    report = {
        "version": 2,
        "drafts_deg": list(DRAFTS),
        "draft_justification": (
            "2°, 4°, and 6° per wall are all easy FDM overhangs when printed narrow-end-down "
            "(the walls lean out by only 2–6° from vertical). 2° is a gentle, easy-to-remove "
            "draft; 4° is a middle value in the common 3–5° furniture-wedge range; 6° is more "
            "self-locking, with about 0.50 mm of flare per side over the 4.8 mm key. "
            "Clearance is a uniform 0.15 mm per side at every height so the three angles are "
            "the only variable. A matching draft with uniform clearance seats on the pocket "
            "floor rather than locking mid-travel; if a key rattles after this coupon, tighten "
            "the bottom clearance (for example 0.10 mm at the bottom, 0.15 mm at the top) in "
            "the next revision."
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
            "label_depth_mm": ENGRAVE,
            "label_face": "bottom only, mirrored in X, printed on the bed",
            "sizes_by_draft": sizes,
            "z_play_mm": SHELF_THICKNESS - (POCKET_FLOOR + KEY_THICKNESS),
        },
        "meshes": reports,
        "fit": fit,
        "print_settings": {
            "material": "Elegoo PLA (or the PLA you will use for production)",
            "nozzle_mm": 0.4,
            "layer_height_mm": 0.20,
            "walls": 3,
            "top_bottom_layers": 5,
            "infill_percent": 15,
            "supports": "none",
            "orientation": {
                "keys": "Narrow end and label on the bed (small face down). Walls flare out 2°, 4°, or 6° — no supports. The 0.5 mm chamfer is on the bed face and is the insertion lead-in.",
                "sides": "Labels on the bed, pockets facing up (wide opening on top). Pocket walls flare out 2–6° into the cavity; still no supports. A 0.8 mm chamfer on the top outer edge marks the top without putting text there.",
            },
            "elephant_foot_compensation": "Leave the slicer default. Models already have a 0.5 mm × 45° chamfer on the bed face of each key and on each pocket mouth.",
        },
    }
    (OUT / "fit-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("wrote", OUT / "fit-report.json")

    bad_meshes = [r["name"] for r in reports if not (r["watertight"] and r["is_volume"])]
    bad_fit = []
    for th in DRAFTS:
        e = fit[f"{th:g}deg"]
        if e["intersects_sides"] or not e["bottom"]["key_inside_pocket"] or not e["top"]["key_inside_pocket"]:
            bad_fit.append(f"{th:g}deg")
    if sides_intersect:
        bad_fit.append("sides")
    if bad_meshes or bad_fit:
        raise SystemExit(f"Verification failed. meshes={bad_meshes} fit={bad_fit}")
    print("OK: watertight volumes; each tapered key sits in its pocket at top and bottom with no intersection.")


if __name__ == "__main__":
    main()
