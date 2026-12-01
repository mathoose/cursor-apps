#!/usr/bin/env python3
"""v5 dovetail test: two adjacent blocks that join at an edge.

Block A has an integral tapered male tail on its mating edge.
Block B has a matching tapered female socket on its mating edge.
The male drops in from above (wide top, narrow bottom, 4° per wall).
25° plan-view flanks, 0.15 mm per-side clearance.

Labels are engraved on the BOTTOM (bed) face only, mirrored so they read
correctly from below.
"""

from __future__ import annotations

import json
import math
import zipfile
from pathlib import Path

import numpy as np
import trimesh
from matplotlib import font_manager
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

ANGLE_DEG = 25.0
DRAFT_DEG = 4.0
CLEARANCE = 0.15
# Tail at the BOTTOM (narrow end of the Z taper): neck at the shoulder, wide at the tip
NARROW = 10.0
TAIL_LEN = 12.0
WIDE = NARROW + 2.0 * TAIL_LEN * math.tan(math.radians(ANGLE_DEG))
HEIGHT = 8.00
CHAMFER = 0.40  # 2 × 0.20 mm
CORNER_FILLET = 1.0
ENGRAVE = 0.40
TEXT_H = 4.5
GAP = 10.0
BODY_X = 40.0
BODY_Y = 40.0
TAIL_OVERLAP = 0.8  # tail/cutter extends into the body so the boolean is solid
LAYER_HEIGHT = 0.20
FIRST_LAYER = 0.20


def flare(theta_deg: float, height: float) -> float:
    return height * math.tan(math.radians(theta_deg))


def tail_points(extend_back: float = 0.0, extend_tip: float = 0.0) -> np.ndarray:
    """Male bottom trapezoid: neck at x=0, tip at x=TAIL_LEN. CCW.

    extend_back is subtracted from x at the neck (into the male body).
    extend_tip is added at the tip.
    """
    n = NARROW / 2.0
    w = WIDE / 2.0
    x0 = -extend_back
    x1 = TAIL_LEN + extend_tip
    # If we extend the neck into the body, keep the neck width (don't continue the flare backward)
    return np.array(
        [
            [x0, -n],
            [x1, -w],
            [x1, w],
            [x0, n],
        ],
        dtype=np.float64,
    )


def nominal_cs(extend_back: float = 0.0, extend_tip: float = 0.0) -> CrossSection:
    cs = CrossSection([tail_points(extend_back, extend_tip)], FillRule.Positive)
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


def male_profile_at(height: float, extend_back: float = TAIL_OVERLAP, extend_tip: float = 0.0) -> CrossSection:
    return nominal_cs(extend_back, extend_tip).offset(flare(DRAFT_DEG, height), JoinType.Round)


def female_profile_at(height: float, extend_back: float = 1.2, extend_tip: float = CLEARANCE) -> CrossSection:
    return nominal_cs(extend_back, extend_tip).offset(CLEARANCE + flare(DRAFT_DEG, height), JoinType.Round)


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
    return center_cs(text_cs(text, size)).scale((-1.0, 1.0))


def engrave_bottom(solid: Manifold, cs: CrossSection, ox: float, oy: float, depth: float = ENGRAVE) -> Manifold:
    cutter = cs.translate((ox, oy)).extrude(depth + 0.15).translate((0.0, 0.0, -0.05))
    return to_manifold(solid - cutter)


def loft_tapered(profile_at, z0: float, z1: float, chamfer_bottom: bool = False, chamfer_top: bool = False) -> Manifold:
    stations = []
    if chamfer_bottom:
        bot = profile_at(0.0).offset(-CHAMFER, JoinType.Round)
        stations.append((min(z0, 0.0), rings_of(bot)[0]))
        stations.append((CHAMFER, rings_of(profile_at(CHAMFER))[0]))
    else:
        stations.append((z0, rings_of(profile_at(max(z0, 0.0)))[0]))
        if z0 < 0:
            stations.append((0.0, rings_of(profile_at(0.0))[0]))
    if chamfer_top:
        z_ch = HEIGHT - CHAMFER
        stations.append((z_ch, rings_of(profile_at(z_ch))[0]))
        mouth = profile_at(HEIGHT).offset(CHAMFER, JoinType.Round)
        stations.append((HEIGHT, rings_of(mouth)[0]))
        if z1 > HEIGHT:
            stations.append((z1, rings_of(mouth)[0]))
    else:
        stations.append((min(z1, HEIGHT), rings_of(profile_at(min(z1, HEIGHT)))[0]))
        if z1 > HEIGHT:
            stations.append((z1, rings_of(profile_at(HEIGHT))[0]))
    # Drop duplicate consecutive Z
    cleaned = [stations[0]]
    for z, ring in stations[1:]:
        if abs(z - cleaned[-1][0]) > 1e-6:
            cleaned.append((z, ring))
    return loft_stack(cleaned)


def make_male() -> Manifold:
    body = Manifold.cube((BODY_X, BODY_Y, HEIGHT), True).translate((-BODY_X / 2.0, 0.0, HEIGHT / 2.0))
    tail = loft_tapered(lambda h: male_profile_at(h), z0=0.0, z1=HEIGHT, chamfer_bottom=True, chamfer_top=False)
    solid = to_manifold(body + tail)
    # Labels on the body, away from the tail
    solid = engrave_bottom(solid, bottom_label("MALE"), -BODY_X / 2.0 - 6.0, -6.0)
    solid = engrave_bottom(solid, bottom_label("4°  .15", size=4.0), -BODY_X / 2.0 - 6.0, 6.0)
    return solid


def make_female() -> Manifold:
    body = Manifold.cube((BODY_X, BODY_Y, HEIGHT), True).translate((BODY_X / 2.0, 0.0, HEIGHT / 2.0))
    cutter = loft_tapered(
        lambda h: female_profile_at(h),
        z0=-0.5,
        z1=HEIGHT + 0.5,
        chamfer_bottom=False,
        chamfer_top=True,
    )
    solid = to_manifold(body - cutter)
    solid = engrave_bottom(solid, bottom_label("FEMALE"), BODY_X / 2.0 + 6.0, -6.0)
    solid = engrave_bottom(solid, bottom_label("4°  .15", size=4.0), BODY_X / 2.0 + 6.0, 6.0)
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


# ---------- Clean preview: z-buffer iso (no painter-algorithm sliver triangles) ----------

ISO_VIEW = np.array([0.55, -0.75, 1.35], dtype=np.float64)
ISO_VIEW /= np.linalg.norm(ISO_VIEW)
ISO_LIGHT = np.array([-0.2, -0.35, 0.9], dtype=np.float64)
ISO_LIGHT /= np.linalg.norm(ISO_LIGHT)


def iso_project(points: np.ndarray) -> np.ndarray:
    x, y, z = points[:, 0], points[:, 1], points[:, 2]
    return np.column_stack([(x - y) * 0.86602540378, (x + y) * 0.5 + z])


def _collect_tris(mesh: trimesh.Trimesh, color: str, hide_engrave: bool = True):
    verts = mesh.vertices
    faces = mesh.faces
    tri = verts[faces]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ln = np.linalg.norm(n, axis=1)
    ok = ln > 1e-12
    tri, n, ln = tri[ok], n[ok], ln[ok]
    n = n / ln[:, None]
    front = n.dot(ISO_VIEW) > 0.04
    if hide_engrave:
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
        front = front & ((zc > float(mesh.bounds[0][2]) + 0.7) | on_outer)
    tri, n = tri[front], n[front]
    n = n.copy()
    # Snap almost-flat caps to +Z so boolean slivers share one shade
    cap = n[:, 2] > 0.8
    n[cap] = np.array([0.0, 0.0, 1.0])
    shade = np.clip(n.dot(ISO_LIGHT), 0.28, 1.0)
    rgb = np.array(plt.matplotlib.colors.to_rgb(color))
    facecolors = np.clip(rgb[None, :] * (0.38 + 0.62 * shade[:, None]), 0, 1)
    depth = tri.mean(axis=1).dot(ISO_VIEW)  # larger = closer to camera
    return tri, facecolors, depth


def rasterize_iso(items: list[tuple[trimesh.Trimesh, str]], scale: int = 22, pad: float = 8.0, aa: int = 2):
    """Z-buffer isometric render. Returns an RGBA uint8 image and the data-space bbox."""
    all_tri, all_col, all_dep = [], [], []
    for mesh, color in items:
        tri, col, dep = _collect_tris(mesh, color)
        if len(tri):
            all_tri.append(tri)
            all_col.append(col)
            all_dep.append(dep)
    if not all_tri:
        raise RuntimeError("No triangles to render")
    tri = np.concatenate(all_tri, axis=0)
    col = np.concatenate(all_col, axis=0)
    dep = np.concatenate(all_dep, axis=0)

    proj = iso_project(tri.reshape(-1, 3)).reshape(-1, 3, 2)
    pts = proj.reshape(-1, 2)
    xmin, ymin = pts.min(axis=0) - pad
    xmax, ymax = pts.max(axis=0) + pad
    w = int(math.ceil((xmax - xmin) * scale * aa))
    h = int(math.ceil((ymax - ymin) * scale * aa))
    w = max(w, 8)
    h = max(h, 8)

    # Image y grows downward; data y grows up
    def to_px(xy):
        x = (xy[..., 0] - xmin) * scale * aa
        y = (ymax - xy[..., 1]) * scale * aa
        return np.stack([x, y], axis=-1)

    pix = to_px(proj)
    zbuf = np.full((h, w), -np.inf, dtype=np.float32)
    img = np.zeros((h, w, 4), dtype=np.float32)

    for i in range(len(tri)):
        p = pix[i]
        xs, ys = p[:, 0], p[:, 1]
        minx = int(max(0, math.floor(xs.min())))
        maxx = int(min(w - 1, math.ceil(xs.max())))
        miny = int(max(0, math.floor(ys.min())))
        maxy = int(min(h - 1, math.ceil(ys.max())))
        if maxx < minx or maxy < miny:
            continue
        # Barycentric setup
        x0, y0 = p[0]
        x1, y1 = p[1]
        x2, y2 = p[2]
        denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
        if abs(denom) < 1e-8:
            continue
        xs_g = np.arange(minx, maxx + 1) + 0.5
        ys_g = np.arange(miny, maxy + 1) + 0.5
        XX, YY = np.meshgrid(xs_g, ys_g)
        a = ((y1 - y2) * (XX - x2) + (x2 - x1) * (YY - y2)) / denom
        b = ((y2 - y0) * (XX - x2) + (x0 - x2) * (YY - y2)) / denom
        c = 1.0 - a - b
        mask = (a >= -1e-5) & (b >= -1e-5) & (c >= -1e-5)
        if not mask.any():
            continue
        # Per-pixel depth: interpolate vertex depths along the view direction.
        # Centroid depth let large side faces paint a false dark wedge over the top.
        v = tri[i]
        vd = v.dot(ISO_VIEW)
        d = a * vd[0] + b * vd[1] + c * vd[2]
        zslice = zbuf[miny : maxy + 1, minx : maxx + 1]
        closer = mask & (d > zslice)
        if not closer.any():
            continue
        zslice[closer] = d[closer]
        img[miny : maxy + 1, minx : maxx + 1][closer, :3] = col[i]
        img[miny : maxy + 1, minx : maxx + 1][closer, 3] = 1.0

    # Downsample AA (trim to a multiple of the factor)
    if aa > 1:
        h2, w2 = (h // aa) * aa, (w // aa) * aa
        img = img[:h2, :w2].reshape(h2 // aa, aa, w2 // aa, aa, 4).mean(axis=(1, 3))
    rgba = (np.clip(img, 0, 1) * 255).astype(np.uint8)
    return rgba, (xmin, ymin, xmax, ymax)


def show_iso(ax, items, labels, title: str) -> None:
    from matplotlib.offsetbox import AnnotationBbox, OffsetImage

    rgba, (xmin, ymin, xmax, ymax) = rasterize_iso(items, scale=24, pad=10.0, aa=2)
    ax.imshow(rgba, extent=(xmin, xmax, ymin, ymax), origin="upper", interpolation="nearest", zorder=1)
    ax.set_xlim(xmin, xmax)
    ax.set_ylim(ymin, ymax)
    ax.set_aspect("equal")
    ax.axis("off")
    for text, xyz, dx, dy in labels:
        p = iso_project(np.array([xyz], dtype=float))[0]
        ax.annotate(
            text,
            xy=p,
            xytext=(p[0] + dx, p[1] + dy),
            fontsize=9,
            color="#222",
            ha="center",
            arrowprops=dict(arrowstyle="-", color="#222", lw=0.6),
            annotation_clip=False,
            zorder=5,
        )
    ax.set_title(title, fontsize=11, color="#222", pad=8)


def layout_parts(parts: dict[str, trimesh.Trimesh]) -> dict[str, trimesh.Trimesh]:
    placed = {}
    x = 0.0
    # Male first (tail points +X, so leave room), then female
    for name in ["dovetail-test-male", "dovetail-test-female"]:
        m = parts[name].copy()
        m.apply_translation([-m.bounds[0][0] + x, -m.bounds[0][1], -m.bounds[0][2]])
        placed[name] = m
        x = m.bounds[1][0] + GAP
    return placed


def draw_section(ax) -> None:
    """XZ section through y=0, showing the 4° full-height taper of the tail in the socket."""
    # At y=0 (centerline), half-width isn't what we need — we want the length-direction
    # walls: the shoulder (x=0) and the tip (x=TAIL_LEN), both flaring in X with draft...
    # Actually the tip wall is at x = TAIL_LEN + flare (the end face moves out).
    # A cleaner mid-plane section is the XY? No: XZ at y=0 cuts through the middle of the
    # tail, showing the top and bottom of the tail as horizontal lines and the tip wall
    # leaning out, plus the neck at the mating face.
    tip0 = TAIL_LEN
    tipH = TAIL_LEN + flare(DRAFT_DEG, HEIGHT)
    # Male tail occupies x=0..tip, z=0..H, with tip wall slanted
    # Female body x=0..BODY_X, with a socket 0..tip+clearance (approx)

    # Approximate tip clearance along X as CLEARANCE (offset of the whole profile)
    fem_tip0 = TAIL_LEN + CLEARANCE
    fem_tipH = TAIL_LEN + CLEARANCE + flare(DRAFT_DEG, HEIGHT)

    # Male body
    ax.add_patch(MplPolygon(
        [(-BODY_X, 0), (0, 0), (0, HEIGHT), (-BODY_X, HEIGHT)],
        closed=True, facecolor="#E9C46A", edgecolor="#8a6a1f", lw=0.7, alpha=0.95, zorder=2,
    ))
    # Male tail (tip wall slanted)
    ax.add_patch(MplPolygon(
        [(0, 0), (tip0, 0), (tipH, HEIGHT), (0, HEIGHT)],
        closed=True, facecolor="#F4A261", edgecolor="#8a6a1f", lw=0.7, alpha=0.95, zorder=3,
    ))
    # Female body minus socket
    ax.add_patch(MplPolygon(
        [(fem_tip0, 0), (BODY_X, 0), (BODY_X, HEIGHT), (fem_tipH, HEIGHT)],
        closed=True, facecolor="#3B6FA0", edgecolor="#1f3d5c", lw=0.7, alpha=0.95, zorder=2,
    ))
    # Female upper and lower rails above/below? At y=0 we're in the tail, so the socket
    # is open — the female doesn't appear between 0 and fem_tip. Good.

    ax.plot([tip0, tip0], [0, HEIGHT], color="#444", lw=0.5, ls="--")
    ax.annotate(
        f"{DRAFT_DEG:g}° draft",
        xy=((tip0 + tipH) / 2, HEIGHT / 2),
        xytext=(tipH + 6, HEIGHT / 2 + 0.4),
        fontsize=8,
        color="#222",
        arrowprops=dict(arrowstyle="-", color="#444", lw=0.6),
    )
    ax.annotate("", xy=(-BODY_X - 1.8, 0), xytext=(-BODY_X - 1.8, HEIGHT),
                arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(-BODY_X - 2.3, HEIGHT / 2, "8.00 mm\nfull height", va="center", ha="right", fontsize=7.5, color="#222")
    ax.text((tip0) / 2, -1.5, "BOTTOM  ·  narrow  ·  labels on the bed", ha="center", fontsize=7.5, color="#222")
    ax.text((tip0) / 2, HEIGHT + 1.5, "TOP  ·  wide  ·  no label", ha="center", fontsize=7.5, color="#222")
    ax.text((tip0) / 2, -2.6, "0.15 mm clearance at top and bottom", ha="center", fontsize=7, color="#444")
    ax.text(-BODY_X / 2, HEIGHT / 2, "A  (male)", ha="center", va="center", fontsize=8, color="#5c4a12")
    ax.text((BODY_X + fem_tipH) / 2 + 6, HEIGHT / 2, "B  (female)", ha="center", va="center", fontsize=8, color="#14324d")
    ax.set_aspect("equal")
    ax.set_xlim(-BODY_X - 12, BODY_X + 3)
    ax.set_ylim(-3.6, HEIGHT + 2.8)
    ax.axis("off")
    ax.set_title("Section along the joint  —  4° taper, full height, wide top / narrow bottom", fontsize=11, color="#222", pad=6)


def draw_plan(ax) -> None:
    """Top-down plan of the assembled joint, bottom profiles in solid, top as a tint."""
    def trap(cs, color, alpha, zorder):
        pts = rings_of(cs)[0]
        # clip to x>=0 for the female hole outline? show full male tail + female opening
        ax.add_patch(MplPolygon(pts, closed=True, facecolor=color, edgecolor="#333", lw=0.6, alpha=alpha, zorder=zorder))

    # Block outlines
    ax.add_patch(MplPolygon(
        [(-BODY_X, -BODY_Y / 2), (0, -BODY_Y / 2), (0, BODY_Y / 2), (-BODY_X, BODY_Y / 2)],
        closed=True, facecolor="#E9C46A", edgecolor="#8a6a1f", lw=0.8, alpha=0.35, zorder=1,
    ))
    ax.add_patch(MplPolygon(
        [(0, -BODY_Y / 2), (BODY_X, -BODY_Y / 2), (BODY_X, BODY_Y / 2), (0, BODY_Y / 2)],
        closed=True, facecolor="#3B6FA0", edgecolor="#1f3d5c", lw=0.8, alpha=0.22, zorder=1,
    ))
    # Use profiles that start at x=0 (no overlap) for a clean plan
    def male_plan(h):
        return nominal_cs(0.0, 0.0).offset(flare(DRAFT_DEG, h), JoinType.Round)

    def fem_plan(h):
        return nominal_cs(0.0, 0.0).offset(CLEARANCE + flare(DRAFT_DEG, h), JoinType.Round)

    trap(fem_plan(HEIGHT), "#3B6FA0", 0.18, 2)
    trap(male_plan(HEIGHT), "#E9C46A", 0.40, 3)
    trap(male_plan(0.0), "#F4A261", 0.95, 4)

    n, w, L = NARROW / 2, WIDE / 2, TAIL_LEN
    ax.annotate("", xy=(L, -w - 2.2), xytext=(L, w + 2.2), arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(L + 3.2, w + 5.0, f"bottom tip  {WIDE:.2f} mm", ha="left", va="bottom", fontsize=7.5, color="#222")
    ax.annotate("", xy=(-1.2, -n), xytext=(-1.2, n), arrowprops=dict(arrowstyle="<->", color="#333", lw=0.7))
    ax.text(-2.2, 0, f"neck\n{NARROW:.2f} mm", va="center", ha="right", fontsize=7.5, color="#222")
    ax.text(-BODY_X / 2 - 4, 0, "A  MALE", ha="center", va="center", fontsize=9, color="#5c4a12")
    ax.text(BODY_X * 0.78, -BODY_Y / 2 + 5, "B  FEMALE", ha="center", va="center", fontsize=9, color="#14324d")
    ax.text(L / 2, -BODY_Y / 2 - 3.2, f"25° flanks  ·  tail projects {TAIL_LEN:.0f} mm", ha="center", fontsize=8, color="#333")
    ax.set_aspect("equal")
    ax.set_xlim(-BODY_X - 4, BODY_X + 8)
    ax.set_ylim(-BODY_Y / 2 - 7, BODY_Y / 2 + 6)
    ax.axis("off")
    ax.set_title("Plan  —  two adjacent blocks, tail on A fits the socket on B", fontsize=11, color="#222", pad=6)


def draw_bottom_view(ax, parts: dict[str, trimesh.Trimesh]) -> None:
    colors = {"dovetail-test-male": "#E9C46A", "dovetail-test-female": "#3B6FA0"}
    captions = {"dovetail-test-male": "MALE  (underside of block A)", "dovetail-test-female": "FEMALE  (underside of block B)"}
    x = 0.0
    for name in ["dovetail-test-male", "dovetail-test-female"]:
        m = parts[name].copy()
        m.apply_translation([-m.bounds[0][0], -m.bounds[0][1], -m.bounds[0][2]])
        width = float(m.extents[0])
        T = np.eye(4)
        T[0, 0] = -1.0
        T[0, 3] = width
        m.apply_transform(T)
        m.apply_translation([x, 0.0, 0.0])
        z = float(m.bounds[0][2] + 0.20)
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
        ax.text(c[0], m.bounds[0][1] - 2.8, captions[name], ha="center", va="top", fontsize=8.5, color="#222")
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
    male = parts["dovetail-test-male"]
    female = parts["dovetail-test-female"]
    fem_ex = female.copy()
    fem_ex.apply_translation([22.0, 0.0, 0.0])
    mal_ex = male.copy()
    mal_ex.apply_translation([0.0, 0.0, 3.0])

    fig, axes = plt.subplots(3, 2, figsize=(12.2, 14.4), dpi=160, gridspec_kw={"height_ratios": [1.15, 0.95, 1.0]})
    fig.patch.set_facecolor("white")
    for ax in axes.ravel():
        ax.set_facecolor("white")

    show_iso(
        axes[0, 0],
        [(female, "#3B6FA0"), (male, "#E9C46A")],
        labels=[
            ("MALE  (block A)", (-BODY_X / 2, 0.0, HEIGHT), -18, 14),
            ("FEMALE  (block B)", (BODY_X / 2, 0.0, HEIGHT), 18, 14),
            ("TOP  (wide)", (TAIL_LEN / 2, 0.0, HEIGHT), 0, 16),
        ],
        title="Assembled  —  block A’s tail drops into block B’s socket from above",
    )
    show_iso(
        axes[0, 1],
        [(fem_ex, "#3B6FA0"), (mal_ex, "#E9C46A")],
        labels=[
            ("MALE tail", (TAIL_LEN / 2, 0.0, HEIGHT + 3), -6, 16),
            ("FEMALE socket", (22.0 + TAIL_LEN / 2, 0.0, HEIGHT), 16, 12),
        ],
        title="Exploded  —  integral tail on A, matching edge socket on B",
    )
    draw_section(axes[1, 0])
    draw_plan(axes[1, 1])
    axes[2, 0].axis("off")
    axes[2, 1].axis("off")
    # Bottom view spans both columns
    gs = axes[2, 0].get_gridspec()
    axes[2, 0].remove()
    axes[2, 1].remove()
    ax_bot = fig.add_subplot(gs[2, :])
    ax_bot.set_facecolor("white")
    draw_bottom_view(ax_bot, parts)

    fig.tight_layout(h_pad=1.8, w_pad=1.4)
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
        "notes": (
            "Print both blocks with the engraved labels on the bed. "
            "Male: narrow tail on the bed, wide end up. "
            "Female: label on the bed, wide socket opening up. No supports."
        ),
    }
    (path.parent / "print-settings-standard-0.20.json").write_text(json.dumps(settings, indent=2), encoding="utf-8")
    tmp = path.with_suffix(".3mf.tmp")
    with zipfile.ZipFile(path, "r") as zin, zipfile.ZipFile(tmp, "w", compression=zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename.endswith(".model") and data.lstrip().startswith(b"<?xml"):
                text = data.decode("utf-8")
                marker = "<resources>"
                meta = (
                    "<metadata name=\"Application\">v5 dovetail test</metadata>"
                    f"<metadata name=\"Title\">dovetail test — Standard {LAYER_HEIGHT} mm</metadata>"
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
        zout.writestr("Metadata/recommended_process.json", json.dumps(settings, indent=2).encode("utf-8"))
    tmp.replace(path)


def main() -> None:
    top_flare = flare(DRAFT_DEG, HEIGHT)
    print(f"Male tail bottom: neck={NARROW:.3f}  tip={WIDE:.4f}  length={TAIL_LEN:.3f}")
    print(f"4° flare over {HEIGHT:.2f} mm = {top_flare:.3f} mm/side")
    print(
        f"Male tail top:    neck={NARROW + 2*top_flare:.3f}  "
        f"tip={WIDE + 2*top_flare:.4f}  length={TAIL_LEN + top_flare:.3f} (tip face also flares)"
    )

    print("Building male (block A)…")
    male_m = make_male()
    print("Building female (block B)…")
    female_m = make_female()

    parts_m = {"dovetail-test-male": male_m, "dovetail-test-female": female_m}
    parts = {name: manifold_to_trimesh(m) for name, m in parts_m.items()}
    reports = [mesh_report(name, mesh) for name, mesh in parts.items()]

    # Fit uses the visible tail/socket profiles (no body overlap extension)
    def m_at(h):
        return nominal_cs(0.0, 0.0).offset(flare(DRAFT_DEG, h), JoinType.Round)

    def f_at(h):
        return nominal_cs(0.0, 0.0).offset(CLEARANCE + flare(DRAFT_DEG, h), JoinType.Round)

    z_bot = CHAMFER + 0.15
    z_top = HEIGHT - 0.05
    fit = {
        "draft_deg": DRAFT_DEG,
        "clearance_per_side_mm": CLEARANCE,
        "flare_over_height_mm_per_side": top_flare,
        "bottom": xy_clearance(m_at(z_bot), f_at(z_bot)),
        "top": xy_clearance(m_at(z_top), f_at(z_top)),
    }
    inter = male_m ^ female_m
    intersects = (not inter.is_empty()) and inter.volume() > 1e-6
    fit["intersects"] = bool(intersects)
    fit["intersection_volume_mm3"] = float(inter.volume()) if not inter.is_empty() else 0.0

    from shapely.geometry import Polygon

    male_bot = Polygon(rings_of(m_at(0.0))[0])
    male_top = Polygon(rings_of(m_at(HEIGHT))[0])
    fem_bot = Polygon(rings_of(f_at(0.0))[0])
    fem_top = Polygon(rings_of(f_at(HEIGHT))[0])
    fit["male_bottom_enters_female_top"] = bool(male_bot.within(fem_top) or male_bot.buffer(1e-6).within(fem_top))
    fit["male_top_fits_in_female_bottom"] = bool(male_top.within(fem_bot) or male_top.buffer(1e-6).within(fem_bot))
    fit["note"] = (
        "Matching 4° draft with uniform 0.15 mm clearance on a through-height edge socket "
        "means the male can slide all the way through once it is started; the taper still "
        "enforces orientation (wide end up) and the 25° flanks lock the joint against being "
        "pulled apart along the table. It does not self-wedge vertically. Tighten the bottom "
        "clearance in a later revision if a locking fit is wanted."
    )

    print("Fit:")
    print(json.dumps(fit, indent=2))
    print("Meshes:")
    print(json.dumps(reports, indent=2))

    export_stl(parts["dovetail-test-male"], OUT / "dovetail-test-male.stl")
    export_stl(parts["dovetail-test-female"], OUT / "dovetail-test-female.stl")
    print("wrote STLs")

    laid = layout_parts(parts)
    plate = trimesh.util.concatenate(list(laid.values()))
    export_stl(plate, OUT / "dovetail-test-plate.stl")
    print("wrote plate.stl", "extents", plate.extents)
    write_3mf(laid, OUT / "dovetail-test-plate.3mf")
    print("wrote plate.3mf")

    w, h = render_preview(parts, OUT / "dovetail-test-preview.png")
    print(f"wrote preview {w}x{h}")

    report = {
        "version": 5,
        "kind": "two adjacent blocks: integral male tail on A, female edge socket on B",
        "draft_deg": DRAFT_DEG,
        "plan_angle_deg": ANGLE_DEG,
        "clearance_per_side_mm": CLEARANCE,
        "layer_height_mm": LAYER_HEIGHT,
        "first_layer_mm": FIRST_LAYER,
        "dimensions": {
            "height_mm": HEIGHT,
            "block_body_mm": [BODY_X, BODY_Y, HEIGHT],
            "tail_length_mm": TAIL_LEN,
            "male_bottom_neck_mm": NARROW,
            "male_bottom_tip_mm": WIDE,
            "male_top_neck_mm": NARROW + 2 * top_flare,
            "male_top_tip_mm": WIDE + 2 * top_flare,
            "flare_mm_per_side": top_flare,
            "chamfer_mm": CHAMFER,
            "corner_fillet_mm": CORNER_FILLET,
            "label_height_mm": TEXT_H,
            "label_depth_mm": ENGRAVE,
            "label_face": "bottom only, mirrored in X, printed on the bed",
            "male_extents_mm": [float(x) for x in parts["dovetail-test-male"].extents],
            "female_extents_mm": [float(x) for x in parts["dovetail-test-female"].extents],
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
        },
        "v4_preview_triangles": (
            "The v4 explainer used a painter’s-algorithm isometric of a booleaned mesh. "
            "Cutting the through-hole broke the female’s top face into long sliver triangles. "
            "Those coplanar slivers overlapped in screen space, so internal triangle edges "
            "and depth-sorting errors showed up as weird triangles (especially at the top left). "
            "v5 rasters the iso views with a z-buffer and no triangle edges."
        ),
    }
    (OUT / "fit-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("wrote fit-report.json")

    male_r = next(r for r in reports if r["name"] == "dovetail-test-male")
    fem_r = next(r for r in reports if r["name"] == "dovetail-test-female")
    bad = []
    if not (male_r["watertight"] and male_r["is_volume"] and male_r["euler_number"] == 2):
        bad.append(f"male {male_r}")
    if not (fem_r["watertight"] and fem_r["is_volume"] and fem_r["euler_number"] == 2):
        bad.append(f"female euler/wt {fem_r['euler_number']} {fem_r['watertight']}")
    if fit["intersects"] or not fit["bottom"]["male_inside_female"] or not fit["top"]["male_inside_female"]:
        bad.append("fit")
    if not fit["male_bottom_enters_female_top"]:
        bad.append("cannot_insert_from_top")
    if fit["male_top_fits_in_female_bottom"]:
        bad.append("upside_down_also_fits")
    if bad:
        raise SystemExit(f"Verification failed: {bad}")
    print("OK: watertight volumes; male tail enters the female socket from the top with no intersection.")


if __name__ == "__main__":
    main()
