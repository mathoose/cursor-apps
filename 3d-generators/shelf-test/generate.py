#!/usr/bin/env python3
"""Generate printable test STLs for a 20 mm bowtie-key shelf joint.

Starting dimensions from the 20 mm Interlocking Shelf System page.
Not a published standard — print the coupon and keep the clearance that fits.

A 4 mm half-lap on an 8 mm shelf would leave almost no pocket engagement in
the lower tongue (5 mm pocket vs 4 mm lap). This test uses a shallow 2 mm
bottom lip instead, so the 5 mm top pockets stay in full-thickness material
and the lip still takes vertical shear.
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
from matplotlib.patches import FancyArrowPatch, Rectangle
from matplotlib.textpath import TextPath
import matplotlib.pyplot as plt
from matplotlib.transforms import Affine2D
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

# --- Recommended starting dimensions (mm) ---
ANGLE_DEG = 25.0
WAIST = 6.0
WING = 6.0
KEY_LENGTH = 2 * WING
TIP = WAIST + 2 * WING * math.tan(math.radians(ANGLE_DEG))
POCKET_CLEARANCE = 0.15  # per side; pocket is larger than the nominal key
KEY_THICKNESS = 4.8
POCKET_DEPTH = 5.0
SHELF_THICKNESS = 8.0
CHAMFER = 0.5
TOP_CHAMFER = 0.5
WAIST_FILLET = 1.0
PITCH = 20.0
END_MARGIN = 12.0
N_POCKETS = 3
BODY_DEPTH = 22.0
LENGTH = 2 * END_MARGIN + (N_POCKETS - 1) * PITCH  # 64 mm
# Shallow bottom lip (not a 4 mm half-lap — see module docstring)
LAP_THICKNESS = 2.0
LAP_WIDTH = 4.0
LAP_CLEARANCE = 0.20  # rebate larger than the lip, per face
ENGRAVE = 0.4
KEY_LABEL_SIZE = 2.2
GAP = 8.0  # plate spacing

POCKET_CENTERS = [END_MARGIN + i * PITCH for i in range(N_POCKETS)]
POCKET_FLOOR = SHELF_THICKNESS - POCKET_DEPTH  # 3.0
CLEARANCES = (0.10, 0.15, 0.20, 0.25)


def bowtie_points() -> np.ndarray:
    w = WAIST / 2.0
    t = TIP / 2.0
    d = WING
    # CCW winding (required by FillRule.Positive)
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


def nominal_key_cs() -> CrossSection:
    cs = CrossSection([bowtie_points()], FillRule.Positive)
    if WAIST_FILLET > 0:
        # Grow then shrink: fillets the concave waist corners.
        cs = cs.offset(WAIST_FILLET, JoinType.Round).offset(-WAIST_FILLET, JoinType.Round)
    return cs


def key_cs_for_clearance(clearance: float) -> CrossSection:
    """Key profile that leaves `clearance` mm per side in the 0.15 mm pocket."""
    return nominal_key_cs().offset(POCKET_CLEARANCE - clearance, JoinType.Round)


def pocket_cs() -> CrossSection:
    return nominal_key_cs().offset(POCKET_CLEARANCE, JoinType.Round)


def rings_of(cs: CrossSection) -> list[np.ndarray]:
    out = []
    for poly in cs.to_polygons():
        pts = np.asarray(poly, dtype=np.float64)
        if len(pts) < 3:
            continue
        if np.allclose(pts[0], pts[-1]):
            pts = pts[:-1]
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
    # Collapse slivers so a float32 STL stay watertight after vertex welding.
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
    # Winding: keep CCW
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


def loft_profiles(bottom: np.ndarray, top: np.ndarray, z0: float, z1: float, n: int = 256) -> Manifold:
    b = resample_ring(bottom, n)
    t = resample_ring(top, n)
    verts = np.vstack(
        [
            np.column_stack([b, np.full(n, z0)]),
            np.column_stack([t, np.full(n, z1)]),
        ]
    )
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, j, n + j])
        faces.append([i, n + j, n + i])

    def cap(offset: int, reverse: bool) -> None:
        # fan from vertex 0 of the ring; rings are convex-enough after fillet? waist is concave.
        # Use earcut on the 2D ring.
        import mapbox_earcut as earcut

        ring = verts[offset : offset + n, :2]
        idx = earcut.triangulate_float64(ring, np.array([n], dtype=np.uint32))
        tris = np.asarray(idx, dtype=np.int64).reshape(-1, 3)
        if reverse:
            tris = tris[:, ::-1]
        faces.extend((tris + offset).tolist())

    cap(0, reverse=True)  # bottom, normals down
    cap(n, reverse=False)  # top, normals up
    mesh = Mesh(
        vert_properties=np.asarray(verts, dtype=np.float32),
        tri_verts=np.asarray(faces, dtype=np.uint32),
    )
    return to_manifold(Manifold(mesh))


def loft_stack(stations: list[tuple[float, np.ndarray]], n: int = 256) -> Manifold:
    """Watertight loft through many Z stations. Each ring is resampled to n points."""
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


def chamfered_extrude(profile: CrossSection, height: float, bot_ch: float, top_ch: float) -> Manifold:
    """Solid of `height` with 45° chamfers on the bottom and top perimeters."""
    rings = rings_of(profile)
    if len(rings) != 1:
        raise RuntimeError(f"Expected one contour, got {len(rings)}")
    full = rings[0]
    inset_bot = rings_of(profile.offset(-bot_ch, JoinType.Round))[0] if bot_ch > 0 else full
    inset_top = rings_of(profile.offset(-top_ch, JoinType.Round))[0] if top_ch > 0 else full
    stations = []
    if bot_ch > 0:
        stations.append((0.0, inset_bot))
        stations.append((bot_ch, full))
    else:
        stations.append((0.0, full))
    mid_top = height - top_ch
    if mid_top > stations[-1][0] + 1e-9:
        stations.append((mid_top, full))
    if top_ch > 0:
        stations.append((height, inset_top))
    elif abs(stations[-1][0] - height) > 1e-9:
        stations.append((height, full))
    return loft_stack(stations, 256)


def text_polygons(text: str, size: float) -> list[np.ndarray]:
    font = FontProperties(fname=font_manager.findfont(FontProperties(family="DejaVu Sans")))
    path = TextPath((0, 0), text, size=size, prop=font)
    # to_polygons returns a list of Nx2 arrays, holes after their parent (same as matplotlib)
    raw = path.to_polygons()
    polys = []
    for p in raw:
        pts = np.asarray(p, dtype=np.float64)
        if len(pts) < 3:
            continue
        if np.allclose(pts[0], pts[-1]):
            pts = pts[:-1]
        if len(pts) >= 3:
            polys.append(pts)
    return polys


def text_cs(text: str, size: float) -> CrossSection:
    polys = text_polygons(text, size)
    if not polys:
        raise RuntimeError(f"No polygons for text {text!r}")
    # Even-odd so holes in letters like 0 and 8 work when contours overlap
    return CrossSection(polys, FillRule.EvenOdd)


def center_cs(cs: CrossSection) -> CrossSection:
    x0, y0, x1, y1 = cs.bounds()
    cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    return cs.translate((-cx, -cy))


def engrave(solid: Manifold, cs: CrossSection, z_top: float, depth: float, ox: float, oy: float) -> Manifold:
    cutter = cs.translate((ox, oy)).extrude(depth + 0.2).translate((0.0, 0.0, z_top - depth))
    return to_manifold(solid - cutter)


def make_key(clearance: float, label: bool = True) -> Manifold:
    cs = key_cs_for_clearance(clearance)
    key = chamfered_extrude(cs, KEY_THICKNESS, CHAMFER, TOP_CHAMFER)
    if label:
        txt = center_cs(text_cs(f"{clearance:.2f}", KEY_LABEL_SIZE))
        # Sit the label on the key center; 0.15 is the nominal
        key = engrave(key, txt, KEY_THICKNESS, ENGRAVE, 0.0, 0.0)
    return key


def pocket_cutter_half(sign: int, cx: float, cy: float) -> Manifold:
    """Half-pocket cutter for a piece on the `sign` side of the seam (sign=-1 is A, +1 is B).

    The pocket is the nominal key offset by 0.15 mm, open at the top, with a
    0.5 mm × 45° mouth chamfer, clipped to this side of y = cy (the seam).
    """
    profile = pocket_cs()
    mouth = profile.offset(CHAMFER, JoinType.Round)
    # Full pocket, then trim to this side. Overlap the seam by 0.05 mm so the
    # opening is clean when the two halves meet.
    z_floor = POCKET_FLOOR
    z_chamfer = SHELF_THICKNESS - CHAMFER
    z_top = SHELF_THICKNESS + 1.0

    # Body of the pocket (slightly through the floor by 0 so the boolean is clean)
    body = profile.extrude(z_chamfer - z_floor + 0.02).translate((0.0, 0.0, z_floor - 0.01))
    mouth_loft = loft_profiles(
        rings_of(profile)[0],
        rings_of(mouth)[0],
        z_chamfer,
        SHELF_THICKNESS + 0.02,
        256,
    )
    # cap above the top so the cut is definitely through the top face
    cap = mouth.extrude(z_top - SHELF_THICKNESS).translate((0.0, 0.0, SHELF_THICKNESS))
    cutter = to_manifold(body + mouth_loft + cap).translate((cx, cy, 0.0))
    # Keep the half on this piece, plus a hair past the seam
    # A (sign=-1) keeps y <= cy+0.05; B (sign=+1) keeps y >= cy-0.05
    # trim_by_plane: keep the side the normal points toward? Check docs later if needed.
    # split_by_plane / trim: I'll use a large cutting cube instead, more obvious.
    if sign < 0:
        keep = Manifold.cube((200.0, 200.0, 40.0), True).translate((0.0, cy + 0.05 - 100.0, 10.0))
    else:
        keep = Manifold.cube((200.0, 200.0, 40.0), True).translate((0.0, cy - 0.05 + 100.0, 10.0))
    return to_manifold(cutter ^ keep)


def make_side_a() -> Manifold:
    """Lower-lip piece. Occupies y <= 0, lip protrudes to +y, pockets along y=0."""
    # Body: x=0..LENGTH, y=-BODY_DEPTH..0, z=0..THICKNESS
    body = Manifold.cube((LENGTH, BODY_DEPTH, SHELF_THICKNESS), True).translate(
        (LENGTH / 2.0, -BODY_DEPTH / 2.0, SHELF_THICKNESS / 2.0)
    )
    # Lip: x=0..LENGTH, y=0..LAP_WIDTH, z=0..LAP_THICKNESS, with a lead-in chamfer
    lip = Manifold.cube((LENGTH, LAP_WIDTH, LAP_THICKNESS), True).translate(
        (LENGTH / 2.0, LAP_WIDTH / 2.0, LAP_THICKNESS / 2.0)
    )
    # 0.3 mm chamfer on the leading top edge of the lip (y = LAP_WIDTH, z = LAP_THICKNESS)
    # Approximate with a 45° triangular prism subtracted from the lip's front top.
    ch = 0.3
    prism = Manifold.cube((LENGTH + 0.2, ch * 2, ch * 2), True).rotate((45.0, 0.0, 0.0)).translate(
        (LENGTH / 2.0, LAP_WIDTH, LAP_THICKNESS)
    )
    lip = to_manifold(lip - prism)
    solid = to_manifold(body + lip)
    for cx in POCKET_CENTERS:
        solid = to_manifold(solid - pocket_cutter_half(-1, cx, 0.0))
    # Labels on the top, away from the pockets
    label = center_cs(text_cs("A", 5.0))
    solid = engrave(solid, label, SHELF_THICKNESS, ENGRAVE, LENGTH / 2.0, -14.0)
    return solid


def make_side_b() -> Manifold:
    """Matching rebate piece. Occupies y >= 0, rebate under the lip."""
    body = Manifold.cube((LENGTH, BODY_DEPTH, SHELF_THICKNESS), True).translate(
        (LENGTH / 2.0, BODY_DEPTH / 2.0, SHELF_THICKNESS / 2.0)
    )
    rebate_y = LAP_WIDTH + LAP_CLEARANCE
    rebate_z = LAP_THICKNESS + LAP_CLEARANCE
    rebate = Manifold.cube((LENGTH + 0.2, rebate_y + 0.05, rebate_z + 0.05), True).translate(
        (LENGTH / 2.0, (rebate_y + 0.05) / 2.0 - 0.05, (rebate_z + 0.05) / 2.0 - 0.05)
    )
    solid = to_manifold(body - rebate)
    for cx in POCKET_CENTERS:
        solid = to_manifold(solid - pocket_cutter_half(+1, cx, 0.0))
    label = center_cs(text_cs("B", 5.0))
    solid = engrave(solid, label, SHELF_THICKNESS, ENGRAVE, LENGTH / 2.0, 14.0)
    return solid


def export_stl(mesh: trimesh.Trimesh, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    mesh.export(path, file_type="stl")


def mesh_report(name: str, mesh: trimesh.Trimesh) -> dict:
    # Manifold-ness / watertightness
    extents = mesh.extents
    bounds = mesh.bounds
    info = {
        "name": name,
        "watertight": bool(mesh.is_watertight),
        "is_volume": bool(mesh.is_volume),
        "is_winding_consistent": bool(mesh.is_winding_consistent),
        "euler_number": int(mesh.euler_number),
        "faces": int(len(mesh.faces)),
        "vertices": int(len(mesh.vertices)),
        "volume_mm3": float(mesh.volume) if mesh.is_volume else None,
        "extents_mm": [float(x) for x in extents],
        "bounds_min": [float(x) for x in bounds[0]],
        "bounds_max": [float(x) for x in bounds[1]],
    }
    return info


def xy_clearance(key_profile: CrossSection, pocket_profile: CrossSection, samples: int = 720) -> dict:
    """Per-side clearance: distance from key boundary to pocket boundary."""
    from shapely.geometry import LinearRing, Point, Polygon

    kr = rings_of(key_profile)[0]
    pr = rings_of(pocket_profile)[0]
    key_poly = Polygon(kr)
    pocket_poly = Polygon(pr)
    inside = key_poly.within(pocket_poly) or key_poly.buffer(1e-6).within(pocket_poly)
    ring = LinearRing(pr) if np.allclose(pr[0], pr[-1]) else LinearRing(np.vstack([pr, pr[0]]))
    k = resample_ring(kr, samples)
    dists = np.array([ring.distance(Point(x, y)) for x, y in k])
    # Also the inverse: pocket should be outside the key
    return {
        "key_inside_pocket": bool(inside),
        "min_mm": float(dists.min()),
        "max_mm": float(dists.max()),
        "mean_mm": float(dists.mean()),
        "median_mm": float(np.median(dists)),
    }


def iso_project(points: np.ndarray, ox: float = 0.0, oy: float = 0.0) -> np.ndarray:
    x, y, z = points[:, 0], points[:, 1], points[:, 2]
    return np.column_stack([(x - y) * 0.86602540378 + ox, (x + y) * 0.5 - z + oy])


def render_mesh_iso(ax, mesh: trimesh.Trimesh, color: str, ox: float, oy: float, alpha: float = 1.0, lw: float = 0.15) -> None:
    verts = mesh.vertices
    faces = mesh.faces
    tri = verts[faces]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ln = np.linalg.norm(n, axis=1)
    ok = ln > 1e-12
    tri, n, ln = tri[ok], n[ok], ln[ok]
    n = n / ln[:, None]
    # Camera looks from roughly (+X, -Y, +Z) for this isometric projection.
    view = np.array([1.0, -1.0, 1.2])
    view = view / np.linalg.norm(view)
    front = n.dot(view) > 0.0
    tri, n = tri[front], n[front]
    light = np.array([-0.25, -0.45, 0.85])
    light = light / np.linalg.norm(light)
    shade = np.clip(n.dot(light), 0.22, 1.0)
    depth = tri.mean(axis=1).dot(-view)
    order = np.argsort(depth)
    proj = iso_project(tri.reshape(-1, 3), ox, oy).reshape(-1, 3, 2)
    rgb = np.array(plt.matplotlib.colors.to_rgb(color))
    facecolors = np.clip(rgb[None, :] * (0.40 + 0.60 * shade[:, None]), 0, 1)
    coll = PolyCollection(
        proj[order],
        facecolors=facecolors[order],
        edgecolors=np.clip(facecolors[order] * 0.82, 0, 1),
        linewidths=lw,
        alpha=alpha,
    )
    ax.add_collection(coll)


def render_mesh_top(ax, mesh: trimesh.Trimesh, color: str, lw: float = 0.25) -> None:
    """Top-down (looking toward -Z), only upward-facing triangles."""
    verts = mesh.vertices
    faces = mesh.faces
    tri = verts[faces]
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ln = np.linalg.norm(n, axis=1)
    ok = ln > 1e-12
    tri, n, ln = tri[ok], n[ok], ln[ok]
    n = n / ln[:, None]
    front = n[:, 2] > 0.05
    tri, n = tri[front], n[front]
    shade = np.clip(n[:, 2], 0.35, 1.0)
    order = np.argsort(tri[:, :, 2].mean(axis=1))
    proj = tri[order][:, :, :2]
    rgb = np.array(plt.matplotlib.colors.to_rgb(color))
    facecolors = np.clip(rgb[None, :] * (0.45 + 0.55 * shade[order, None]), 0, 1)
    coll = PolyCollection(
        proj,
        facecolors=facecolors,
        edgecolors=np.clip(facecolors * 0.75, 0, 1),
        linewidths=lw,
    )
    ax.add_collection(coll)


def add_label(ax, text: str, xyz, ox, oy, dx=0, dy=14, color="#222") -> None:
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


def render_preview(parts: dict[str, trimesh.Trimesh], plate: trimesh.Trimesh, path: Path) -> tuple[int, int]:
    # Build an assembled scene (copies, not the plate)
    side_a = parts["side_A_lower_lip"]
    side_b = parts["side_B_upper_rebate"]
    key = parts["bowtie_key"]  # nominal 0.15
    # Extra keys hovering for the clearance set, and three keys seated
    fig, axes = plt.subplots(2, 1, figsize=(10.8, 11.4), dpi=170)
    fig.patch.set_facecolor("white")
    for ax in axes:
        ax.set_aspect("equal")
        ax.axis("off")
        ax.set_facecolor("white")

    colors = {
        "side_A_lower_lip": "#3B6FA0",
        "side_B_upper_rebate": "#2A9D8F",
        "bowtie_key": "#E9C46A",
        "bowtie_key_c010": "#F4A261",
        "bowtie_key_c020": "#E9C46A",
        "bowtie_key_c025": "#E76F51",
    }

    # --- Assembly, isometric ---
    ax = axes[0]
    ox, oy = 0.0, 0.0
    render_mesh_iso(ax, side_a, colors["side_A_lower_lip"], ox, oy)
    render_mesh_iso(ax, side_b, colors["side_B_upper_rebate"], ox, oy)
    for cx in POCKET_CENTERS:
        k = key.copy()
        k.apply_translation([cx, 0.0, POCKET_FLOOR])
        render_mesh_iso(ax, k, colors["bowtie_key"], ox, oy)
    add_label(ax, "Side A  (lower lip)", (8, -18, SHELF_THICKNESS), ox, oy, dx=-8, dy=-18)
    add_label(ax, "Side B  (rebate)", (8, 18, SHELF_THICKNESS), ox, oy, dx=-8, dy=20)
    add_label(ax, "Key 0.15 mm", (POCKET_CENTERS[2], 0, SHELF_THICKNESS + 0.5), ox, oy, dx=28, dy=18)
    p0 = iso_project(np.array([[POCKET_CENTERS[0], 0, SHELF_THICKNESS + 8]], float), ox, oy)[0]
    p1 = iso_project(np.array([[POCKET_CENTERS[1], 0, SHELF_THICKNESS + 8]], float), ox, oy)[0]
    ax.annotate("", xy=p1, xytext=p0, arrowprops=dict(arrowstyle="<->", color="#444", lw=0.8), annotation_clip=False)
    mid = (p0 + p1) / 2
    ax.text(mid[0], mid[1] + 6, "20 mm pitch", ha="center", fontsize=8, color="#444")
    ax.set_title("Assembled test joint — three 0.15 mm keys dropped in from the top", fontsize=11, pad=10, color="#222")

    # --- Plate, top-down ---
    ax = axes[1]
    laid = layout_parts(parts)
    labels = {
        "side_A_lower_lip": "Side A",
        "side_B_upper_rebate": "Side B",
        "bowtie_key": "Key 0.15",
        "bowtie_key_c010": "Key 0.10",
        "bowtie_key_c020": "Key 0.20",
        "bowtie_key_c025": "Key 0.25",
    }
    for name, mesh in laid.items():
        z = float(mesh.bounds[1][2] - 0.15)
        try:
            slice3d = mesh.section(plane_origin=[0.0, 0.0, z], plane_normal=[0.0, 0.0, 1.0])
        except Exception:
            slice3d = None
        rgb = plt.matplotlib.colors.to_rgb(colors[name])
        drawn = False
        if slice3d is not None and getattr(slice3d, "discrete", None):
            from matplotlib.path import Path as MPath
            from matplotlib.patches import PathPatch

            verts = []
            codes = []
            for loop in slice3d.discrete:
                pts = loop[:, :2]
                if len(pts) < 3:
                    continue
                verts.append(pts[0])
                codes.append(MPath.MOVETO)
                for pt in pts[1:]:
                    verts.append(pt)
                    codes.append(MPath.LINETO)
                verts.append(pts[0])
                codes.append(MPath.CLOSEPOLY)
            if verts:
                path2d = MPath(verts, codes)
                ax.add_patch(
                    PathPatch(
                        path2d,
                        facecolor=rgb,
                        edgecolor=tuple(c * 0.55 for c in rgb),
                        lw=0.7,
                        alpha=0.95,
                        zorder=2,
                    )
                )
                drawn = True
        if not drawn:
            render_mesh_top(ax, mesh, colors[name])
        c = mesh.bounding_box.centroid
        if name.startswith("bowtie"):
            ax.text(c[0], mesh.bounds[1][1] + 2.8, labels[name], ha="center", va="bottom", fontsize=8, color="#222")
        else:
            ax.text(c[0], mesh.bounds[0][1] - 2.8, labels[name], ha="center", va="top", fontsize=8, color="#222")

    ax.set_title("Print plate, top view — pockets face up, keys lie on their chamfered bed face", fontsize=11, pad=10, color="#222")

    for ax in axes:
        ax.autoscale_view()
        x0, x1 = ax.get_xlim()
        y0, y1 = ax.get_ylim()
        pad_x, pad_y = (x1 - x0) * 0.08, (y1 - y0) * 0.12
        ax.set_xlim(x0 - pad_x, x1 + pad_x)
        ax.set_ylim(y0 - pad_y, y1 + pad_y)

    fig.tight_layout(h_pad=2.4)
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=170, facecolor="white", bbox_inches="tight")
    plt.close(fig)
    from PIL import Image

    im = Image.open(path)
    return im.size


def layout_parts(parts: dict[str, trimesh.Trimesh]) -> dict[str, trimesh.Trimesh]:
    """Sit every part on z=0, arranged in two rows, with GAP spacing."""
    # Row 1: sides. Row 2: keys.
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
    for name in ["bowtie_key_c010", "bowtie_key", "bowtie_key_c020", "bowtie_key_c025"]:
        m = parts[name].copy()
        m.apply_translation([-m.bounds[0][0] + x, -m.bounds[0][1] + y_row2, -m.bounds[0][2]])
        placed[name] = m
        x = m.bounds[1][0] + GAP
    return placed


def write_3mf(meshes: dict[str, trimesh.Trimesh], path: Path) -> None:
    scene = trimesh.Scene()
    for name, mesh in meshes.items():
        scene.add_geometry(mesh, geom_name=name, node_name=name)
    path.parent.mkdir(parents=True, exist_ok=True)
    scene.export(path, file_type="3mf")


def main() -> None:
    print(f"TIP width = {TIP:.4f} mm")
    print(f"Side length = {LENGTH:.1f} mm, pockets at {POCKET_CENTERS}")

    print("Building keys…")
    key_manifolds = {
        0.15: make_key(0.15, label=True),
        0.10: make_key(0.10, label=True),
        0.20: make_key(0.20, label=True),
        0.25: make_key(0.25, label=True),
    }
    print("Building side A…")
    side_a_m = make_side_a()
    print("Building side B…")
    side_b_m = make_side_b()

    parts_m = {
        "bowtie_key": key_manifolds[0.15],
        "bowtie_key_c010": key_manifolds[0.10],
        "bowtie_key_c020": key_manifolds[0.20],
        "bowtie_key_c025": key_manifolds[0.25],
        "side_A_lower_lip": side_a_m,
        "side_B_upper_rebate": side_b_m,
    }
    parts = {name: manifold_to_trimesh(m) for name, m in parts_m.items()}

    # --- Mesh quality ---
    reports = [mesh_report(name, mesh) for name, mesh in parts.items()]

    # --- Numerical fit ---
    pocket = pocket_cs()
    fit = {}
    for c in CLEARANCES:
        kcs = key_cs_for_clearance(c)
        fit[f"c{c:.2f}"] = xy_clearance(kcs, pocket)
        # 3D mid-slab gap between seated key and the assembled sides
        key_seated = key_manifolds[c].translate((POCKET_CENTERS[1], 0.0, POCKET_FLOOR))
        assembled = side_a_m + side_b_m
        inter = key_seated ^ assembled
        intersects = (not inter.is_empty()) and inter.volume() > 1e-6
        gap = assembled.min_gap(key_seated, 1.0)
        # Z play: key top vs shelf top
        key_top = POCKET_FLOOR + KEY_THICKNESS
        z_play = SHELF_THICKNESS - key_top
        fit[f"c{c:.2f}"].update(
            {
                "intersects_sides": bool(intersects),
                "intersection_volume_mm3": float(inter.volume()) if not inter.is_empty() else 0.0,
                "min_gap_3d_mm": float(gap),
                "z_play_mm": float(z_play),
            }
        )

    # Lip fit: male lip vs female rebate should not intersect, with ~0.20 mm gap
    # Build just the lip region check via min_gap of sides
    sides_inter = side_a_m ^ side_b_m
    sides_intersect = (not sides_inter.is_empty()) and sides_inter.volume() > 1e-6
    sides_gap = side_a_m.min_gap(side_b_m, 1.0)
    fit["sides"] = {
        "intersects": bool(sides_intersect),
        "intersection_volume_mm3": float(sides_inter.volume()) if not sides_inter.is_empty() else 0.0,
        "min_gap_3d_mm": float(sides_gap),
        "designed_lap_clearance_mm": LAP_CLEARANCE,
    }

    print("Fit:")
    print(json.dumps(fit, indent=2))
    print("Meshes:")
    print(json.dumps(reports, indent=2))

    # --- Export STLs ---
    stl_names = {
        "bowtie_key": "bowtie_key.stl",
        "bowtie_key_c010": "bowtie_key_c010.stl",
        "bowtie_key_c020": "bowtie_key_c020.stl",
        "bowtie_key_c025": "bowtie_key_c025.stl",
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
        print("3MF via trimesh failed:", exc)
        # Minimal fallback: zip of STLs is not 3MF. Re-raise after trying scene export of concatenated.
        try:
            plate.export(OUT / "plate.3mf", file_type="3mf")
            print("wrote single-mesh", OUT / "plate.3mf")
        except Exception as exc2:
            print("3MF export failed entirely:", exc2)

    w, h = render_preview(parts, plate, OUT / "preview.png")
    print(f"wrote preview {w}x{h}", OUT / "preview.png")

    report = {
        "dimensions": {
            "angle_deg": ANGLE_DEG,
            "waist_mm": WAIST,
            "wing_mm": WING,
            "key_length_mm": KEY_LENGTH,
            "tip_mm": TIP,
            "pocket_clearance_per_side_mm": POCKET_CLEARANCE,
            "key_thickness_mm": KEY_THICKNESS,
            "pocket_depth_mm": POCKET_DEPTH,
            "shelf_thickness_mm": SHELF_THICKNESS,
            "chamfer_mm": CHAMFER,
            "waist_fillet_mm": WAIST_FILLET,
            "pitch_mm": PITCH,
            "end_margin_mm": END_MARGIN,
            "side_length_mm": LENGTH,
            "side_body_depth_mm": BODY_DEPTH,
            "pocket_centers_mm": POCKET_CENTERS,
            "lap": {
                "type": "shallow bottom lip, not a 4 mm half-lap",
                "reason": "A 4 mm half-lap on an 8 mm shelf leaves only 0.8 mm of pocket in the lower tongue under a 5 mm / 4.8 mm key. The 2 mm lip sits under the 3 mm pocket floor, so the pockets stay in full-thickness material.",
                "lip_thickness_mm": LAP_THICKNESS,
                "lip_width_mm": LAP_WIDTH,
                "rebate_clearance_mm": LAP_CLEARANCE,
            },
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
            "brim": "optional; keys are small and usually do not need one",
            "elephant_foot_compensation": "leave the slicer default (often 0.075–0.2 mm); the models already have a 0.5 mm × 45° chamfer on the bed face of each key and on each pocket mouth",
            "orientation": {
                "keys": "Flat on the bed, bowtie profile in XY, engraved label facing up. The 0.5 mm chamfer is on the bed face.",
                "sides": "Flat on the bed, pockets facing up, so pocket walls are perimeters. Side A has the lip; Side B has the matching rebate on the underside.",
            },
        },
    }
    (OUT / "fit-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("wrote", OUT / "fit-report.json")

    # Fail the run if any mesh is not a volume or a key intersects the sides
    bad_meshes = [r["name"] for r in reports if not (r["watertight"] and r["is_volume"])]
    bad_fit = [k for k, v in fit.items() if k.startswith("c") and (v["intersects_sides"] or not v["key_inside_pocket"])]
    if sides_intersect:
        bad_fit.append("sides")
    if bad_meshes or bad_fit:
        raise SystemExit(f"Verification failed. meshes={bad_meshes} fit={bad_fit}")
    print("OK: all meshes watertight volumes; keys sit in the pockets with no intersection.")
    print("Note: 3D min_gap is ~0 because each key rests on the pocket floor (0.2 mm play is on top).")
    print("      Mating faces of the two sides are designed to butt (0 mm gap); the lip has 0.20 mm rebate clearance.")


if __name__ == "__main__":
    main()
