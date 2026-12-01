#!/usr/bin/env python3
"""Build a HueForge-style filament-painted tile from a manga panel.

Layer scheme: 6 x 0.16 mm solid base (0.96 mm), then 0.08 mm layers.
Heights and swaps land on Z = 0.96 + n*0.08.
Front-lit blend model: hiding distance HD = TD/10, Beer-Lambert
T = 10^(-thickness/HD); color = (1-T)*filament + T*below.
"""

from __future__ import annotations

import json
import struct
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from shapely.geometry import Polygon, box as shapely_box
import trimesh

OUT = Path(__file__).resolve().parent
SOURCE = OUT / "source.webp"

# Geometry
TILE_Y_MM = 150.0
BASE_MM = 0.96
BASE_LAYER_MM = 0.16
N_BASE_LAYERS = 6
LAYER_MM = 0.08
TARGET_PX_MM = 0.18  # ~0.18 mm per vertex; keeps STL under 100 MB
CORNER_RADIUS_MM = 2.0  # slight plan-view rounding, all four corners
CORNER_ARC_SEGMENTS = 32  # quarter-circle tessellation (~0.15 mm chords)

# Filament stack, bottom to top. Three filaments only: Black, one grey, White.
# Elegoo PLA Grey (#747C7E, TD 2.5) was chosen over Matte Slate Grey
# (#969799, TD 1.9): it is darker and more translucent, so the first 0.08 mm
# step is ~64 lum instead of ~94, midtone MAE is ~9.5 vs ~14, and dark
# hatching on this panel is covered more evenly. Both stacks still reach
# near-white (~254) with enough White on top.
STACK = [
    {"name": "Elegoo PLA Black", "hex": "#000000", "rgb": (0, 0, 0), "td": 0.1},
    {"name": "Elegoo PLA Grey", "hex": "#747C7E", "rgb": (0x74, 0x7C, 0x7E), "td": 2.5},
    {"name": "Elegoo PLA White", "hex": "#FFFFFF", "rgb": (255, 255, 255), "td": 4.9},
]

# Relief layer counts after the 0.96 mm base (each 0.08 mm)
N_GREY = 7    # 0.56 mm  (Z 0.96 -> 1.52); Grey is essentially opaque here
N_WHITE = 14  # 1.12 mm  (Z 1.52 -> 2.64)
N_RELIEF = N_GREY + N_WHITE  # 21 layers, 1.68 mm relief
Z_MAX = BASE_MM + N_RELIEF * LAYER_MM  # 2.64 mm

# Swap start Z (the new filament begins at this height / this layer)
# Layer 1-6: 0.16 mm base. Layer 7 is the first 0.08 mm layer at Z=0.96.
Z_GREY = BASE_MM                    # 0.96, layer 7
Z_WHITE = BASE_MM + N_GREY * LAYER_MM  # 1.52, layer 14


def rec709(rgb: np.ndarray) -> np.ndarray:
    if rgb.ndim == 1:
        return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
    return (
        0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    )


def layer_number_at_start_z(z: float) -> int:
    """1-based layer index of the layer that BEGINS at height z."""
    if z <= 0:
        return 1
    if z <= BASE_MM + 1e-9:
        # within or at the end of the 0.16 mm base
        # z=0 starts layer 1; z=0.16 starts layer 2; z=0.96 starts layer 7
        n = int(round(z / BASE_LAYER_MM)) + 1
        return n
    n_relief = int(round((z - BASE_MM) / LAYER_MM))
    return N_BASE_LAYERS + 1 + n_relief


def color_at_height(h: float) -> np.ndarray:
    """Front-lit Beer-Lambert blend of the stack at total height h (mm)."""
    z_starts = [0.0, Z_GREY, Z_WHITE]
    colors = [np.array(f["rgb"], dtype=np.float64) for f in STACK]
    tds = [f["td"] for f in STACK]
    result = np.zeros(3, dtype=np.float64)
    for i, (c, td) in enumerate(zip(colors, tds)):
        z0 = z_starts[i]
        z1 = z_starts[i + 1] if i + 1 < len(z_starts) else 1e9
        thick = max(0.0, min(h, z1) - z0)
        if thick <= 0:
            continue
        hd = td / 10.0  # front-lit hiding distance
        T = 10 ** (-thick / hd)
        result = (1.0 - T) * c + T * result
    return result


def build_lut() -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Discrete heights, predicted RGB, and Rec.709 luminance."""
    ns = np.arange(0, N_RELIEF + 1)
    zs = BASE_MM + ns * LAYER_MM
    rgbs = np.array([color_at_height(z) for z in zs])
    lums = rec709(rgbs)
    return zs, rgbs, lums


def process_image(src: Image.Image, nx: int, ny: int) -> np.ndarray:
    """Return luminance 0-255 at mesh resolution (row 0 = top of image)."""
    rgb = np.asarray(src.convert("RGB"), dtype=np.float64)
    lum = rec709(rgb)
    # Gentle levels crush for webp/scan noise in solid ink and paper.
    black_point, white_point = 8.0, 248.0
    lum = (lum - black_point) / (white_point - black_point) * 255.0
    lum = np.clip(lum, 0.0, 255.0)
    # 16-bit LANCZOS resize preserves fine hatching better than 8-bit.
    lum16 = np.clip(np.round(lum * 257.0), 0, 65535).astype(np.uint16)
    im16 = Image.fromarray(lum16)
    im16 = im16.resize((nx, ny), Image.Resampling.LANCZOS)
    # Mild unsharp to restore line crispness after the slight downscale.
    # ImageFilter.UnsharpMask wants L or RGB; convert through 16-bit L.
    arr16 = np.asarray(im16)
    arr8 = (arr16 / 257.0).astype(np.uint8)
    im8 = Image.fromarray(arr8, mode="L")
    im8 = im8.filter(ImageFilter.UnsharpMask(radius=1.0, percent=55, threshold=2))
    out = np.asarray(im8, dtype=np.float64)
    # Re-crush solids after resize/unsharp so SFX stays pure black/white.
    out = np.where(out < 6.0, 0.0, out)
    out = np.where(out > 249.0, 255.0, out)
    return out


def lum_to_height_index(lum: np.ndarray, curve_lums: np.ndarray) -> np.ndarray:
    """Map each pixel luminance to the stack step with the closest predicted lum."""
    # lum: (ny, nx), curve_lums: (N,)
    d = np.abs(lum[..., None] - curve_lums[None, None, :])
    return np.argmin(d, axis=-1).astype(np.int32)


def write_binary_stl(path: Path, vertices: np.ndarray, faces: np.ndarray) -> None:
    v = vertices[faces].astype(np.float32, copy=False)  # (M, 3, 3)
    n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
    norm = np.linalg.norm(n, axis=1, keepdims=True)
    n = np.divide(n, np.where(norm == 0, 1.0, norm))
    dtype = np.dtype([
        ("n", "<f4", 3),
        ("v", "<f4", (3, 3)),
        ("attr", "<u2"),
    ])
    data = np.empty(len(faces), dtype=dtype)
    data["n"] = n.astype(np.float32)
    data["v"] = v
    data["attr"] = 0
    header = b"HueForge One Piece tile, mm, flat back" + b" " * 80
    with open(path, "wb") as f:
        f.write(header[:80])
        f.write(struct.pack("<I", len(faces)))
        f.write(data.tobytes())



def points_inside_rounded_rect(x, y, width_mm, height_mm, radius, eps=1e-12):
    """True where (x, y) is inside the rounded rectangle, including the boundary."""
    x = np.asarray(x, dtype=np.float64)
    y = np.asarray(y, dtype=np.float64)
    W, H, R = width_mm, height_mm, radius
    in_box = (x >= -eps) & (x <= W + eps) & (y >= -eps) & (y <= H + eps)
    r2 = R * R + eps
    in_bl = (x < R) & (y < R) & ((x - R) ** 2 + (y - R) ** 2 > r2)
    in_br = (x > W - R) & (y < R) & ((x - (W - R)) ** 2 + (y - R) ** 2 > r2)
    in_tl = (x < R) & (y > H - R) & ((x - R) ** 2 + (y - (H - R)) ** 2 > r2)
    in_tr = (x > W - R) & (y > H - R) & ((x - (W - R)) ** 2 + (y - (H - R)) ** 2 > r2)
    return in_box & ~in_bl & ~in_br & ~in_tl & ~in_tr


def sd_rounded_rect(x, y, width_mm, height_mm, radius):
    """Signed distance to a rounded rectangle [0,W]x[0,H]; negative inside."""
    # Inigo Quilez rounded-box SDF, then shift from centered coords.
    px = np.abs(x - width_mm / 2.0)
    py = np.abs(y - height_mm / 2.0)
    qx = px - (width_mm / 2.0 - radius)
    qy = py - (height_mm / 2.0 - radius)
    return np.minimum(np.maximum(qx, qy), 0.0) + np.hypot(np.maximum(qx, 0.0), np.maximum(qy, 0.0)) - radius


def bilinear_height(x, y, xs, ys, heights):
    j = int(np.searchsorted(xs, x) - 1)
    i = int(np.searchsorted(ys, y) - 1)
    j = max(0, min(j, len(xs) - 2))
    i = max(0, min(i, len(ys) - 2))
    x0, x1 = xs[j], xs[j + 1]
    y0, y1 = ys[i], ys[i + 1]
    tx = 0.0 if x1 == x0 else (x - x0) / (x1 - x0)
    ty = 0.0 if y1 == y0 else (y - y0) / (y1 - y0)
    h00 = heights[i, j]
    h10 = heights[i, j + 1]
    h01 = heights[i + 1, j]
    h11 = heights[i + 1, j + 1]
    return (
        h00 * (1.0 - tx) * (1.0 - ty)
        + h10 * tx * (1.0 - ty)
        + h01 * (1.0 - tx) * ty
        + h11 * tx * ty
    )


def rounded_rect_ring(width_mm, height_mm, radius, xs, ys, n_arc):
    """CCW plan-view outline: straight grid points plus quarter-circle samples."""
    W, H, R = width_mm, height_mm, radius

    def arc(cx, cy, a0, a1):
        # a0 -> a1 inclusive, n_arc segments
        angles = np.linspace(a0, a1, n_arc + 1)
        return list(zip(cx + R * np.cos(angles), cy + R * np.sin(angles)))

    def edge_pts(axis, lo, hi, increasing):
        """Grid coordinates on a straight edge between lo and hi, exclusive of endpoints."""
        coords = xs if axis == "x" else ys
        pts = [float(v) for v in coords if lo < v < hi]
        if not increasing:
            pts.reverse()
        return pts

    ring = []
    # Left edge, y: R -> H-R, including tangents
    ring.append((0.0, R))
    for y in edge_pts("y", R, H - R, True):
        ring.append((0.0, y))
    ring.append((0.0, H - R))
    # TL arc, exclusive of start, inclusive of end (R, H)
    ring.extend(arc(R, H - R, np.pi, np.pi / 2)[1:])
    # Top edge, exclusive of tangents
    for x in edge_pts("x", R, W - R, True):
        ring.append((x, H))
    ring.append((W - R, H))
    # TR arc
    ring.extend(arc(W - R, H - R, np.pi / 2, 0.0)[1:])
    # Right edge, y decreasing
    for y in edge_pts("y", R, H - R, False):
        ring.append((W, y))
    ring.append((W, R))
    # BR arc
    ring.extend(arc(W - R, R, 0.0, -np.pi / 2)[1:])
    # Bottom edge, x decreasing
    for x in edge_pts("x", R, W - R, False):
        ring.append((x, 0.0))
    ring.append((R, 0.0))
    # BL arc, exclusive of start and of the closing point (0, R) already first
    ring.extend(arc(R, R, -np.pi / 2, -np.pi)[1:-1])
    return ring


class _VertexMap:
    def __init__(self, ndigits=9):
        self.ndigits = ndigits
        self.xy_to_id = {}
        self.verts = []

    def add(self, x, y, z):
        key = (round(float(x), self.ndigits), round(float(y), self.ndigits))
        idx = self.xy_to_id.get(key)
        if idx is not None:
            return idx
        idx = len(self.verts)
        self.verts.append((float(x), float(y), float(z)))
        self.xy_to_id[key] = idx
        return idx


def _fan_faces(ids):
    if len(ids) < 3:
        return []
    faces = []
    a = ids[0]
    for k in range(1, len(ids) - 1):
        faces.append((a, ids[k], ids[k + 1]))
    return faces


def _boundary_loop(top_faces):
    """Ordered loop of top-vertex ids from unshared triangle edges.

    Walk is undirected so mixed triangle windings cannot stall it.
    The caller checks XY area and reverses the loop if it is clockwise.
    """
    from collections import defaultdict

    top_faces = np.asarray(top_faces, dtype=np.int64)
    edge_count = defaultdict(int)
    for a, b, c in top_faces:
        a, b, c = int(a), int(b), int(c)
        for u, v in ((a, b), (b, c), (c, a)):
            key = (u, v) if u < v else (v, u)
            edge_count[key] += 1
    adj = defaultdict(list)
    for (u, v), cnt in edge_count.items():
        if cnt == 1:
            adj[u].append(v)
            adj[v].append(u)
        elif cnt != 2:
            raise RuntimeError(f"non-manifold top edge {(u, v)} count={cnt}")
    if not adj:
        raise RuntimeError("top surface has no boundary")
    bad = [vid for vid, nbrs in adj.items() if len(nbrs) != 2]
    if bad:
        raise RuntimeError(
            f"{len(bad)} boundary vertices are not degree 2; e.g. {bad[:8]}"
        )
    start = next(iter(adj))
    loop = [start]
    prev = None
    cur = start
    while True:
        n0, n1 = adj[cur]
        nxt = n1 if n0 == prev else n0
        if nxt == start:
            break
        loop.append(nxt)
        prev, cur = cur, nxt
        if len(loop) > len(adj) + 1:
            raise RuntimeError("boundary walk ran away")
    if len(loop) != len(adj):
        raise RuntimeError(
            f"boundary walk covered {len(loop)} of {len(adj)} boundary verts"
        )
    return loop


def build_mesh(heights: np.ndarray, width_mm: float, height_mm: float):
    """heights is (ny, nx) with row 0 at Y=0 (image bottom). Z is in mm.

    Plan-view outline is a rounded rectangle of radius CORNER_RADIUS_MM,
    cut through the full thickness with vertical walls.
    """
    ny, nx = heights.shape
    xs = np.linspace(0.0, width_mm, nx, dtype=np.float64)
    ys = np.linspace(0.0, height_mm, ny, dtype=np.float64)
    W, H, R = width_mm, height_mm, CORNER_RADIUS_MM
    if R <= 0:
        raise ValueError("corner radius must be positive")
    if R * 2 >= min(W, H):
        raise ValueError("corner radius too large for the tile")

    xx, yy = np.meshgrid(xs, ys)
    inside = points_inside_rounded_rect(xx, yy, W, H, R)

    vmap = _VertexMap()
    # Add every interior (and on-boundary) grid vertex first so regular
    # quads share IDs with clipped cells along the interface.
    grid_id = np.full((ny, nx), -1, dtype=np.int64)
    ir, ic = np.nonzero(inside)
    for r, c in zip(ir.tolist(), ic.tolist()):
        grid_id[r, c] = vmap.add(xs[c], ys[r], heights[r, c])

    fully = inside[:-1, :-1] & inside[:-1, 1:] & inside[1:, :-1] & inside[1:, 1:]
    rs, cs = np.nonzero(fully)
    v00 = grid_id[rs, cs]
    v10 = grid_id[rs, cs + 1]
    v01 = grid_id[rs + 1, cs]
    v11 = grid_id[rs + 1, cs + 1]
    top_faces = np.column_stack([
        np.column_stack([v00, v10, v11]),
        np.column_stack([v00, v11, v01]),
    ]).reshape(-1, 3).tolist()

    # Cells that overlap a corner square may be cut by an arc.
    rr, cc = np.meshgrid(np.arange(ny - 1), np.arange(nx - 1), indexing="ij")
    overlap = (
        ((xs[cc] < R) & (ys[rr] < R))
        | ((xs[cc + 1] > W - R) & (ys[rr] < R))
        | ((xs[cc] < R) & (ys[rr + 1] > H - R))
        | ((xs[cc + 1] > W - R) & (ys[rr + 1] > H - R))
    )
    clip_r, clip_c = np.nonzero(overlap & ~fully)

    ring = rounded_rect_ring(W, H, R, xs, ys, CORNER_ARC_SEGMENTS)
    poly = Polygon(ring)
    if not poly.is_valid:
        poly = poly.buffer(0)
    if poly.area <= 0 or not poly.is_valid:
        raise RuntimeError("rounded-rect polygon is invalid")

    # Ensure every outline sample exists as a top vertex (for clean arcs).
    for x, y in ring:
        vmap.add(x, y, bilinear_height(x, y, xs, ys, heights))

    for r, c in zip(clip_r.tolist(), clip_c.tolist()):
        x0, x1 = float(xs[c]), float(xs[c + 1])
        y0, y1 = float(ys[r]), float(ys[r + 1])
        cell = shapely_box(x0, y0, x1, y1)
        inter = cell.intersection(poly)
        if inter.is_empty or inter.area <= 1e-16:
            continue
        geoms = []
        if inter.geom_type == "Polygon":
            geoms = [inter]
        elif inter.geom_type == "MultiPolygon":
            geoms = list(inter.geoms)
        else:
            continue
        for g in geoms:
            coords = list(g.exterior.coords)
            if len(coords) >= 2 and coords[0] == coords[-1]:
                coords = coords[:-1]
            ids = [vmap.add(x, y, bilinear_height(x, y, xs, ys, heights)) for x, y in coords]
            # Drop any consecutive duplicates after snapping.
            dedup = [ids[0]]
            for vid in ids[1:]:
                if vid != dedup[-1]:
                    dedup.append(vid)
            if len(dedup) >= 3 and dedup[0] == dedup[-1]:
                dedup = dedup[:-1]
            if len(dedup) < 3:
                continue
            top_faces.extend(_fan_faces(dedup))

    top_faces = np.asarray(top_faces, dtype=np.int64)
    # Force heightmap triangles to be CCW in XY so the top surface is consistent.
    pts = np.asarray(vmap.verts, dtype=np.float64)
    a, b, c = pts[top_faces[:, 0]], pts[top_faces[:, 1]], pts[top_faces[:, 2]]
    signed = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    flip = signed < 0
    if np.any(flip):
        top_faces = top_faces.copy()
        top_faces[flip] = top_faces[flip][:, [0, 2, 1]]
    loop = _boundary_loop(top_faces)

    top_verts = np.asarray(vmap.verts, dtype=np.float64)
    n_top = len(top_verts)
    n_b = len(loop)
    bot_b = np.column_stack([
        top_verts[loop, 0],
        top_verts[loop, 1],
        np.zeros(n_b, dtype=np.float64),
    ])
    center = np.array([[W / 2.0, H / 2.0, 0.0]])
    vertices = np.vstack([top_verts, bot_b, center])
    bot_off = n_top
    center_id = bot_off + n_b

    # Confirm the loop is CCW in XY (positive area) so wall/bottom windings work.
    lx = top_verts[loop, 0]
    ly = top_verts[loop, 1]
    area2 = np.dot(lx, np.roll(ly, -1)) - np.dot(ly, np.roll(lx, -1))
    if area2 < 0:
        loop = loop[::-1]
        # bot_b was built from the old order; rebuild to match.
        bot_b = np.column_stack([
            top_verts[loop, 0],
            top_verts[loop, 1],
            np.zeros(n_b, dtype=np.float64),
        ])
        vertices = np.vstack([top_verts, bot_b, center])

    i = np.arange(n_b)
    j = (i + 1) % n_b
    t0, t1 = np.asarray(loop, dtype=np.int64)[i], np.asarray(loop, dtype=np.int64)[j]
    b0, b1 = bot_off + i, bot_off + j
    side_faces = np.vstack([
        np.column_stack([t0, b0, b1]),
        np.column_stack([t0, b1, t1]),
    ])
    bottom_faces = np.column_stack([
        np.full(n_b, center_id, dtype=np.int64),
        b1,
        b0,
    ])
    faces = np.vstack([top_faces, side_faces, bottom_faces]).astype(np.int64)
    return vertices, faces, {
        "top_tris": int(len(top_faces)),
        "side_tris": int(len(side_faces)),
        "bottom_tris": int(len(bottom_faces)),
        "boundary_verts": n_b,
        "corner_radius_mm": R,
    }


def write_swaps(path: Path, width_mm: float, nx: int, ny: int, spacing_x: float, spacing_y: float,
                zs: np.ndarray, lums: np.ndarray, stl_bytes: int, n_tris: int) -> None:
    lines = []
    a = lines.append
    a("HueForge-style filament swap plan")
    a("Tile: One Piece manga panel (Luffy punch)")
    a("")
    a("DIMENSIONS")
    a(f"  X (width):   {width_mm:.4f} mm   (source 1200 px, aspect-scaled)")
    a(f"  Y (height):  {TILE_Y_MM:.4f} mm")
    a(f"  Z (total):   {Z_MAX:.2f} mm")
    a(f"  Base:        {BASE_MM:.2f} mm  (6 x {BASE_LAYER_MM:.2f} mm, solid Black)")
    a(f"  Max relief:  {N_RELIEF * LAYER_MM:.2f} mm  ({N_RELIEF} x {LAYER_MM:.2f} mm above the base)")
    a(f"  Mesh:        {nx} x {ny} vertices, {spacing_x:.4f} x {spacing_y:.4f} mm/vertex")
    a(f"  STL:         tile.stl, binary, {n_tris:,} triangles, {stl_bytes / (1024*1024):.1f} MB")
    a(f"  Corner radius: {CORNER_RADIUS_MM:.2f} mm on all four plan-view corners")
    a(f"  The rounded outline is cut through the full {Z_MAX:.2f} mm thickness")
    a("  with clean vertical walls. Filament swaps and the heightmap are unchanged.")
    a("")
    a("LAYER SCHEME (height range modifier in the slicer)")
    a("  Z = 0.00 to 0.96 mm : 0.16 mm layers  (layers 1-6)")
    a("  Z = 0.96 mm to end  : 0.08 mm layers  (layer 7 onward)")
    a("  All swaps land on 0.96 + n*0.08 mm, i.e. real layer boundaries.")
    a("")
    a("  Layer 1 ends at 0.16 mm")
    a("  Layer 2 ends at 0.32 mm")
    a("  Layer 3 ends at 0.48 mm")
    a("  Layer 4 ends at 0.64 mm")
    a("  Layer 5 ends at 0.80 mm")
    a("  Layer 6 ends at 0.96 mm")
    a("  Layer 7 starts at 0.96 mm and ends at 1.04 mm")
    a("  Layer k (k >= 7) starts at 0.96 + (k-7)*0.08 mm")
    a("")
    a("FILAMENT STACK (bottom to top, print face-up, 3 filaments)")
    a("  Chosen grey: Elegoo PLA Grey (#747C7E, TD 2.5), not Matte Slate Grey")
    a("  (#969799, TD 1.9). Grey is darker and more translucent, so the first")
    a("  0.08 mm step is ~64 lum instead of ~94 and midtone error is lower")
    a("  (~9.5 vs ~14 MAE). That covers this panel's hatching more evenly.")
    a("  Both options still reach near-white (~254) with enough White on top.")
    a("")

    rows = [
        ("Elegoo PLA Black", "#000000", "0.1", 0.00, 1, "Solid base, 0.16 mm layers. Do not swap yet."),
        ("Elegoo PLA Grey", "#747C7E", "2.5", Z_GREY, layer_number_at_start_z(Z_GREY),
         f"{N_GREY} layers (0.56 mm). Midtones / hatching."),
        ("Elegoo PLA White", "#FFFFFF", "4.9", Z_WHITE, layer_number_at_start_z(Z_WHITE),
         f"{N_WHITE} layers (1.12 mm). Highlights and paper white, through Z={Z_MAX:.2f} mm."),
    ]
    a("  Filament                      Hex      TD    Start Z    Start layer")
    a("  ----------------------------- -------- ----- ---------- -----------")
    for name, hx, td, z, layer, note in rows:
        a(f"  {name:<29} {hx:<8} {td:<5} {z:>6.2f} mm   layer {layer:<3}  {note}")
    a("")
    a("SLICER COLOR CHANGES")
    a("  Start the print with Elegoo PLA Black.")
    a(f"  At layer {layer_number_at_start_z(Z_GREY)}  (Z = {Z_GREY:.2f} mm, after the 0.96 mm base) : swap to Elegoo PLA Grey.")
    a(f"  At layer {layer_number_at_start_z(Z_WHITE)} (Z = {Z_WHITE:.2f} mm) : swap to Elegoo PLA White.")
    a(f"  Finish at layer {layer_number_at_start_z(Z_MAX) - 1} (Z = {Z_MAX:.2f} mm).")
    a("")
    a("  In OrcaSlicer / Bambu / PrusaSlicer, a color change at layer N means")
    a("  the new filament is used starting WITH that layer (the tool change")
    a("  happens after the previous layer finishes). Set the height-range")
    a("  modifier first so layers 1-6 are 0.16 mm and layer 7+ are 0.08 mm,")
    a("  otherwise the layer numbers above will not match.")
    a("")
    a("PRINT SETTINGS (recommended)")
    a("  Print face-up, flat back on the bed. No supports.")
    a("  100% infill (solid) — HueForge color depends on solid layers.")
    a("  0.08 mm layer height above the base (see height range modifier).")
    a("  0.4 mm nozzle is fine; a 0.2 mm nozzle will hold finer hatching.")
    a("  A brim helps a 190 x 150 mm tile stay down.")
    a("")
    a("PREDICTED LUMINANCE AT EACH HEIGHT")
    a("  (front-lit model, HD = TD/10, T = 10^(-d/HD))")
    a("  Z mm    After layer   Predicted lum")
    for z, L in zip(zs, lums):
        after = N_BASE_LAYERS + int(round((z - BASE_MM) / LAYER_MM))
        a(f"  {z:5.2f}   {after:3d}            {L:6.1f}")
    a("")
    a("NOTES / CAVEATS")
    a("  - TD values are published starting points and vary by spool/batch.")
    a("    If midtones print too dark or too light, move the Grey or White")
    a("    swap by one or two 0.08 mm layers and reprint a small swatch.")
    a("  - Front-lit hiding is much shorter than backlit TD (about TD/10),")
    a("    which is why a 1.68 mm relief can still reach near-white.")
    a("  - The first 0.08 mm of Grey already jumps from lum 0 to ~64, so")
    a("    very dark greys (lum 1-32) snap to either solid black or that")
    a("    first grey step. The first White layer then jumps from ~122 to")
    a("    ~164. Both gaps are a limit of this 3-filament stack at 0.08 mm.")
    a("    Using only one grey (no Slate) leaves a larger hole around lum")
    a("    122-164 than the previous 4-filament plan.")
    a("  - Whites should read clean (predicted lum ~253 at 2.64 mm) but will")
    a("    be slightly warmer/greyer than paper, which is normal over a")
    a("    black base.")
    a("  - This STL was generated in Python (HueForge itself is not installed).")
    a("    The color preview is a model, not a photograph of a real print.")
    a("")
    path.write_text("\n".join(lines) + "\n")


def main() -> None:
    src = Image.open(SOURCE)
    src_w, src_h = src.size
    width_mm = TILE_Y_MM * (src_w / src_h)

    ny = int(round(TILE_Y_MM / TARGET_PX_MM)) + 1
    dy = TILE_Y_MM / (ny - 1)
    nx = int(round(width_mm / dy)) + 1
    dx = width_mm / (nx - 1)

    print(f"Source: {src_w}x{src_h}")
    print(f"Tile:   {width_mm:.4f} x {TILE_Y_MM:.4f} x {Z_MAX:.2f} mm")
    print(f"Mesh:   {nx} x {ny} vertices, dx={dx:.4f} mm, dy={dy:.4f} mm")
    print(f"Relief: {N_RELIEF * LAYER_MM:.2f} mm  ({N_RELIEF} layers)")
    print(f"Corners: {CORNER_RADIUS_MM:.2f} mm radius, {CORNER_ARC_SEGMENTS} segments/quarter")
    print(f"Swaps:  Grey @{Z_GREY:.2f} L{layer_number_at_start_z(Z_GREY)}, "
          f"White @{Z_WHITE:.2f} L{layer_number_at_start_z(Z_WHITE)}")

    zs, curve_rgb, curve_lum = build_lut()
    print("Luminance curve:")
    for z, L in zip(zs, curve_lum):
        print(f"  {z:.2f} -> {L:.1f}")

    lum = process_image(src, nx, ny)
    idx = lum_to_height_index(lum, curve_lum)
    # heights for the mesh: flip so row 0 is image bottom (Y=0)
    idx_mesh = np.flipud(idx)
    heights = BASE_MM + idx_mesh.astype(np.float64) * LAYER_MM

    # Heightmap PNG is unchanged from the current 3-filament plan (same luminance
    # mapping and swap heights). Do not overwrite it when only the outline changes.

    # Preview: simulated front-lit color of the actual heightmap, 2x nearest,
    # with an antialiased rounded-rect alpha so the clipped corners read clearly.
    prev = curve_rgb[idx].clip(0, 255).astype(np.uint8)
    prev_im = Image.fromarray(prev, mode="RGB")
    prev_im = prev_im.resize((nx * 2, ny * 2), Image.Resampling.NEAREST)
    pw, ph = prev_im.size
    xs_p = (np.arange(pw) + 0.5) / pw * width_mm
    ys_top = (np.arange(ph) + 0.5) / ph * TILE_Y_MM  # image row 0 is the top
    xx_p, yy_top = np.meshgrid(xs_p, ys_top)
    yy_p = TILE_Y_MM - yy_top  # plan Y, origin at the bottom of the tile
    sd = sd_rounded_rect(xx_p, yy_p, width_mm, TILE_Y_MM, CORNER_RADIUS_MM)
    px_mm = width_mm / pw
    alpha = np.clip(0.5 - sd / px_mm, 0.0, 1.0)
    rgba = np.asarray(prev_im.convert("RGBA")).copy()
    rgba[..., 3] = np.round(alpha * 255.0).astype(np.uint8)
    Image.fromarray(rgba, mode="RGBA").save(OUT / "preview.png", optimize=True)

    print("Building mesh...")
    vertices, faces, counts = build_mesh(heights, width_mm, TILE_Y_MM)
    mesh_out = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    trimesh.repair.fix_normals(mesh_out)
    if mesh_out.volume < 0:
        mesh_out.invert()
    vertices = np.asarray(mesh_out.vertices)
    faces = np.asarray(mesh_out.faces)
    stl_path = OUT / "tile.stl"
    write_binary_stl(stl_path, vertices, faces)
    stl_bytes = stl_path.stat().st_size
    print(f"Wrote {stl_path} ({stl_bytes / (1024*1024):.2f} MB), "
          f"{len(faces):,} tris ({counts})")

    print("Verifying with trimesh...")
    mesh = trimesh.load(str(stl_path), force="mesh", process=False)
    print(f"  raw faces={len(mesh.faces)} raw verts={len(mesh.vertices)}")
    # Binary STL stores unshared vertices; merge before the watertight test.
    mesh.merge_vertices()
    mesh.remove_unreferenced_vertices()
    watertight = bool(mesh.is_watertight)
    is_volume = bool(mesh.is_volume)
    if not watertight:
        print("  Not watertight after merge; attempting repair...")
        mesh.update_faces(mesh.unique_faces())
        mesh.remove_unreferenced_vertices()
        trimesh.repair.fix_normals(mesh)
        trimesh.repair.fill_holes(mesh)
        watertight = bool(mesh.is_watertight)
        is_volume = bool(mesh.is_volume)
        if watertight:
            mesh.export(str(stl_path), file_type="stl")
            stl_bytes = stl_path.stat().st_size
            print(f"  re-exported {stl_bytes / (1024*1024):.2f} MB")
    extents = mesh.extents
    bounds = mesh.bounds
    volume = float(mesh.volume) if (watertight or is_volume) else float("nan")
    print(f"  watertight={watertight} is_volume={is_volume} euler={mesh.euler_number}")
    print(f"  extents={extents}")
    print(f"  bounds=\n{bounds}")
    print(f"  volume={volume:.2f} mm^3  faces={len(mesh.faces)} verts={len(mesh.vertices)}")

    write_swaps(OUT / "swaps.txt", width_mm, nx, ny, dx, dy, zs, curve_lum, stl_bytes, len(faces))

    unique, counts_h = np.unique(idx, return_counts=True)
    print("Height index histogram (index, Z, lum, fraction):")
    for u, c in zip(unique, counts_h):
        print(f"  {int(u):2d}  Z={zs[u]:.2f}  lum={curve_lum[u]:.1f}  {c/idx.size*100:.2f}%")

    meta = {
        "width_mm": width_mm,
        "height_mm": TILE_Y_MM,
        "total_z_mm": Z_MAX,
        "base_mm": BASE_MM,
        "max_relief_mm": N_RELIEF * LAYER_MM,
        "nx": nx,
        "ny": ny,
        "dx_mm": dx,
        "dy_mm": dy,
        "triangles": int(len(faces)),
        "stl_bytes": int(stl_bytes),
        "watertight": watertight,
        "extents": extents.tolist(),
        "swaps": [
            {"filament": "Elegoo PLA Black", "start_z": 0.0, "layer": 1},
            {"filament": "Elegoo PLA Grey", "start_z": Z_GREY, "layer": layer_number_at_start_z(Z_GREY)},
            {"filament": "Elegoo PLA White", "start_z": Z_WHITE, "layer": layer_number_at_start_z(Z_WHITE)},
        ],
        "chosen_grey": "Elegoo PLA Grey #747C7E TD 2.5",
        "corner_radius_mm": CORNER_RADIUS_MM,
    }
    (OUT / "build_meta.json").write_text(json.dumps(meta, indent=2))

    zip_path = OUT / "onepiece-tile.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        zf.write(OUT / "tile.stl", arcname="tile.stl")
        zf.write(OUT / "swaps.txt", arcname="swaps.txt")
    print(f"Wrote {zip_path} ({zip_path.stat().st_size / (1024*1024):.2f} MB)")
    print("Done.")


if __name__ == "__main__":
    main()
