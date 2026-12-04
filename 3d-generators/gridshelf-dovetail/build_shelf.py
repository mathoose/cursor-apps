#!/usr/bin/env python3
"""GridShelf with sliding joiners that lock both plates.

The press-in dovetail keys lifted back out, so the two plates did not stay
locked. Each joiner is a separate piece that reaches into both plates.
It drops into a window on the seam, then slides along the seam until a
wall stops it. Past that wall the head is buried behind solid plastic, so
the plates cannot pull apart and the joiner cannot slide through.

Corner feet stay the Warren truss from the lightened-leg study, with the
tested 14.05 mm peg in the 13.95 mm hole.

Each plate is 150 × 100 mm. They butt on the 150 mm edge, so the shelf
is 150 × 200 mm, 12.7 mm thick, 100 mm clear underneath.
"""
from __future__ import annotations

import json
import math
import sys
import zipfile
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
from manifold3d import CrossSection, Error, FillRule, Manifold, OpType

LIB = Path(__file__).resolve().parents[1] / "gridshelf-lib"
sys.path.insert(0, str(LIB))

import build as B
from render_core import render as rc_render

# Sliding joiner. Local x runs along the seam, toward the stop.
# Local y is across the seam: +y into plate A, -y into plate B.
# Local z is up from the pocket floor.
CLEAR = 0.20
NECK_X = 6.0
NECK_Y = 2.6
HEAD_X = 8.0
HEAD_Y0 = 2.6
HEAD_Y1 = 8.2
MALE_H = 5.2
TAB_Z = 12.5          # neck top; sits 3 mm above the 12.7 mm panel
TRAVEL = 6.0
OVERHANG = 3.2        # how far the head leads the neck, so it passes the groove
LEAD_GAP = 0.20
FLOOR_Z = 3.2
POCKET_H = 6.0
ROOF_COVER = 3.6      # cantilever of the roof over the head, from the inner end
DETENT_H = 0.45
DETENT_LEN = 1.4
NOTCH_DEPTH = 0.75
CHAMFER = 1.0

NECK_DROP_X0 = CLEAR
NECK_SEAT_X0 = NECK_DROP_X0 + TRAVEL
HEAD_DROP_X0 = NECK_DROP_X0 + NECK_X - HEAD_X + OVERHANG
HEAD_SEAT_X0 = HEAD_DROP_X0 + TRAVEL
GROOVE_X0 = 0.0
GROOVE_X1 = NECK_SEAT_X0 + NECK_X + CLEAR
GROOVE_Y = NECK_Y + CLEAR
POCKET_X0 = HEAD_DROP_X0 - CLEAR
POCKET_X1 = HEAD_SEAT_X0 + HEAD_X + LEAD_GAP
POCKET_Y0 = HEAD_Y0 - CLEAR
POCKET_Y1 = HEAD_Y1 + CLEAR
WINDOW_X0 = HEAD_DROP_X0 - 0.40
WINDOW_X1 = HEAD_DROP_X0 + HEAD_X + 0.60
SLOT_LEN = POCKET_X1

LABEL_STRAIGHT = 0.4
ROOF_DEG = 30.0
ROOF_H = 2.2
DEG_OD = 0.46
DEG_ID = 0.26
DEG_GAP = 0.10


def box(x0, x1, y0, y1, z0, z1) -> Manifold:
    return Manifold.cube((x1 - x0, y1 - y0, z1 - z0), False).translate((x0, y0, z0))


def _y_pair(y0, y1):
    return (y0, y1) if y0 <= y1 else (y1, y0)


def _circle(cx, cy, r, n=48, ccw=True):
    s = 1.0 if ccw else -1.0
    return [
        (cx + r * math.cos(s * 2.0 * math.pi * i / n),
         cy + r * math.sin(s * 2.0 * math.pi * i / n))
        for i in range(n)
    ]


def angle_label_cs(text: str, cap: float):
    has_deg = text.endswith("°")
    body = text[:-1] if has_deg else text
    cs, w = B.text_cs(body, cap=cap, stroke=0.8)
    if has_deg:
        od = DEG_OD * cap
        id_ = DEG_ID * cap
        gap = DEG_GAP * cap
        cx = w + gap + od / 2.0
        cy = cap - od / 2.0
        ring = CrossSection(
            [_circle(cx, cy, od / 2.0, ccw=True), _circle(cx, cy, id_ / 2.0, ccw=False)],
            FillRule.EvenOdd,
        )
        cs = cs + ring
    return cs


def _clean_cutter(m):
    if m.is_empty() or m.status() != Error.NoError:
        raise RuntimeError(f"label cutter status {m.status()}")
    return m


def angle_label_on_bed(s, x0, y0, cap=2.6):
    """X-mirrored bed-face deboss. 0.4 mm walls, then a 30°-from-flat roof (no flat ceiling)."""
    cs = angle_label_cs(s, cap)
    polys = [np.asarray(r, float) for r in cs.to_polygons()]
    polys = [np.column_stack([-p[:, 0], p[:, 1]]) for p in polys]
    allp = np.vstack(polys)
    mid = 0.5 * (allp.min(0) + allp.max(0))
    polys = [p - mid + np.array([x0, y0], float) for p in polys]
    depth = LABEL_STRAIGHT
    k = math.tan(math.radians(ROOF_DEG))
    rad = ROOF_H / k
    prism = CrossSection([p.tolist() for p in polys], FillRule.EvenOdd).extrude(depth + ROOF_H + 0.05)
    prism = prism.translate((0, 0, -0.05))
    circ = [(rad * math.cos(th), rad * math.sin(th)) for th in np.linspace(0, 2 * math.pi, 24, endpoint=False)]
    tents = []
    for p in polys:
        q = np.roll(p, -1, axis=0)
        for a, b in zip(p, q):
            if np.linalg.norm(b - a) < 1e-6:
                continue
            pts = [(a[0], a[1], depth), (b[0], b[1], depth)]
            for cc in (a, b):
                pts += [(cc[0] + dx, cc[1] + dy, depth + ROOF_H) for dx, dy in circ]
            tents.append(Manifold.hull_points(np.array(pts, float)))
    roof = prism - Manifold.batch_boolean(tents, OpType.Add)
    return _clean_cutter(roof)

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
STL = OUT / "STL"
PREV = OUT / "Previews"
for p in (STL, PREV):
    p.mkdir(parents=True, exist_ok=True)

# Two plates, each 150 × 100 mm, butted on the 150 mm edge.
# 100 mm is five cells. 150 mm is not a multiple of 20, so seven holes
# are centered on that edge: the first and last hole centers sit 15 mm
# from the ends, then the 20 mm pitch. Connectors on the 1st, 4th and
# 7th holes (60 mm apart, one every 3rd cell). That edge hole is left solid.
PLATE_L = 150.0
PLATE_D = 100.0
LEG_H = 100.0
BED = 256.0
MARGIN = 6.0
GAP = 8.0

# Warren truss, copied from the leg study (concepts_v42 concept #2).
# Side rails 2.6 mm, webs 2.4 mm, 10 mm of solid column at each end.
# Through-cuts run bed-to-top as printed, so the walls stay vertical.
WALL = 2.6
STRUT = 2.4
END_SOLID = 10.0


def _centers(length, n):
    span = (n - 1) * B.PITCH
    x0 = (length - span) / 2.0
    return [x0 + i * B.PITCH for i in range(n)]


HOLE_X = _centers(PLATE_L, 7)          # 15, 35, …, 135
HOLE_Y = _centers(PLATE_D, 5)          # 10, 30, 50, 70, 90
CONN_IDX = (0, 3, 6)
CONN_X = [HOLE_X[i] for i in CONN_IDX]


def entry_for(idx):
    """Low-x end of the slot. Every joiner slides toward +x, into the stop."""
    half = B.HOLE_DEFAULT / 2.0
    left = 3.5
    right = PLATE_L - 3.5
    if idx > 0:
        left = max(left, HOLE_X[idx - 1] + half)
    if idx < len(HOLE_X) - 1:
        right = min(right, HOLE_X[idx + 1] - half)
    entry = left + 2.0
    if entry + SLOT_LEN + 2.2 > right:
        raise RuntimeError(
            f"joiner slot at x={HOLE_X[idx]:.1f} does not fit between {left:.2f} and {right:.2f}"
        )
    return entry


ENTRY_X = [entry_for(i) for i in CONN_IDX]


def _ccw(poly):
    p = np.asarray(poly, float)
    if ((p[0] - p[-1]) ** 2).sum() < 1e-16:
        p = p[:-1]
    c = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    if c < 0:
        p = p[::-1].copy()
    return p


def _inset_polys(poly, d):
    cs = CrossSection([_ccw(poly).tolist()], FillRule.NonZero).offset(-float(d))
    if cs.is_empty() or cs.area() <= 0.5:
        return []
    return [np.array(g, float) for g in cs.to_polygons() if len(g) >= 3]


def _prism_y(poly_xz, y0, y1):
    """Extrude an XZ polygon through Y (bed face to top face as printed)."""
    p = _ccw(poly_xz)
    cs = CrossSection([p.tolist()], FillRule.NonZero)
    m = cs.extrude(y1 - y0 + 2.0).translate((0, 0, y0 - 1.0))
    return m.rotate((-90, 0, 0)).mirror((0, 0, 1))


def warren_cutters(z0, z1):
    """The study's Warren openings, in the standing frame of a base foot."""
    fy = B.HOLE_REF / 2 - B.PEG_FLAT_CLR
    y0, y1 = -fy, -fy + B.COL
    x0, x1 = -B.COL / 2, B.COL / 2
    xi0, xi1 = x0 + WALL, x1 - WALL
    zi0, zi1 = z0 + END_SOLID, z1 - END_SOLID
    n_bay = 5
    pitch = (zi1 - zi0) / n_bay
    top = np.array([[xi1, zi0 + i * pitch] for i in range(n_bay + 1)])
    bot = np.array([[xi0, zi0 + (i + 0.5) * pitch] for i in range(n_bay)])
    tris = []
    for i in range(n_bay):
        tris.append([top[i], top[i + 1], bot[i]])
    tris.append([np.array([xi0, zi0]), bot[0], top[0]])
    for i in range(n_bay - 1):
        tris.append([bot[i], bot[i + 1], top[i + 1]])
    tris.append([bot[-1], np.array([xi0, zi1]), top[-1]])
    cutters = []
    for t in tris:
        poly = [(float(p[0]), float(p[1])) for p in t]
        for q in _inset_polys(poly, STRUT / 2):
            cutters.append(_prism_y(q, y0, y1))
    return cutters


def warren_foot(height, delta):
    """Base foot with the Warren truss. Peg only on top, so the shelf stands."""
    body = B.leg(height, delta, base=True) - B.union(warren_cutters(0.0, float(height)))
    # "100" sits in the solid 10 mm above the foot, across the 18 mm face,
    # clear of the truss openings.
    label = B.text_on_leg_top("100", 5.0, cap=3.2, along="x")
    hit = body ^ label
    if hit.is_empty() or float(hit.volume()) < 0.4:
        raise RuntimeError("leg label missed the solid end of the truss foot")
    return body - label

PAPER = (246, 245, 242)
BG = (245, 245, 248)
INK = (28, 32, 38)
MUTED = (90, 96, 106)
BLUE = (86, 138, 176)
ORANGE = (196, 112, 58)
GOLD = (214, 168, 62)
LEG_C = (36, 90, 112)

FONT_B = "/usr/share/fonts/truetype/macos/Inter-Bold.ttf"
FONT_R = "/usr/share/fonts/truetype/macos/Inter-Regular.ttf"
if not Path(FONT_B).exists():
    FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    FONT_R = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def font(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT_R, size)


def to_tm(m):
    mm = m.to_mesh()
    return trimesh.Trimesh(
        np.array(mm.vert_properties)[:, :3],
        np.array(mm.tri_verts),
        process=False,
    )


def solid_ok(m, name):
    if m.is_empty() or m.status() != Error.NoError:
        raise RuntimeError(f"{name} manifold status {m.status()}")
    t = to_tm(m)
    if not t.is_watertight or not t.is_winding_consistent:
        raise RuntimeError(f"{name} not watertight")
    if abs(float(t.volume) - float(m.volume())) > max(1.0, 0.01 * abs(float(m.volume()))):
        raise RuntimeError(f"{name} volume mismatch")
    return t


def save_stl(m, path):
    t = solid_ok(m, path.name)
    t.export(str(path))
    bb = t.bounds
    print(f"  stl {path.name}  {t.volume:.1f} mm3  {np.round(bb[1] - bb[0], 2).tolist()}", flush=True)
    return t


def rend(parts, path, az=-40, el=26, size=1100, center=None):
    meshes = [(to_tm(m), (lambda c: (lambda _m, c=c: np.tile([list(c)], (len(_m.faces), 1))))(c)) for m, c in parts]
    rc_render(meshes, str(path), az=az, el=el, size=size, ss=2, center=center, bg=BG)
    return Image.open(path).convert("RGB")


def crop_pad(im, pad=28, bg=BG, tol=18):
    a = np.array(im)
    diff = np.abs(a.astype(int) - np.array(bg)[None, None, :]).sum(axis=2)
    mask = diff > tol
    if not mask.any():
        return im
    ys, xs = np.where(mask)
    box = (
        max(int(xs.min()) - pad, 0),
        max(int(ys.min()) - pad, 0),
        min(int(xs.max()) + pad + 1, im.width),
        min(int(ys.max()) + pad + 1, im.height),
    )
    return im.crop(box)


def place(m, x, y, z=0.0):
    b = m.bounding_box()
    return m.translate((-b[0] + x, -b[1] + y, -b[2] + z))


def _notch_x():
    """Notch in the seated joiner, wide enough to clear the detent ramp."""
    center = NECK_SEAT_X0 + NECK_X / 2.0
    steep = center + 0.55
    ramp0 = steep - DETENT_LEN - DETENT_H
    return ramp0 - 0.25, steep + 0.30


def joiner_local():
    """Seated joiner. Local +y is the head that lands in plate A."""
    neck = box(NECK_SEAT_X0, NECK_SEAT_X0 + NECK_X, -NECK_Y, NECK_Y, 0.0, TAB_Z)
    heads = []
    x0 = HEAD_SEAT_X0
    x1 = HEAD_SEAT_X0 + HEAD_X
    for sign in (1.0, -1.0):
        y0, y1 = _y_pair(sign * HEAD_Y0, sign * HEAD_Y1)
        heads.append(box(x0, x1, y0, y1, 0.0, MALE_H))
    m = B.union([neck, *heads])
    nx0, nx1 = _notch_x()
    m = m - box(nx0, nx1, -(NECK_Y + 0.3), NECK_Y + 0.3, -0.05, NOTCH_DEPTH)
    # Lead-in on the top front of each head, so it noses under the roof.
    for sign in (1.0, -1.0):
        y0, y1 = _y_pair(sign * HEAD_Y0, sign * HEAD_Y1)
        pts = []
        for y in (y0 - 0.05, y1 + 0.05):
            pts += [
                (x1 - CHAMFER, y, MALE_H + 0.2),
                (x1 + 0.2, y, MALE_H + 0.2),
                (x1 + 0.2, y, MALE_H - CHAMFER),
            ]
        m = m - Manifold.hull_points(np.array(pts, float))
    # Arrow on the pinch tab, pointing the way it slides.
    cx = NECK_SEAT_X0 + NECK_X / 2.0
    arrow = CrossSection([np.array([
        (cx + 1.6, 0.0),
        (cx - 1.2, 1.15),
        (cx - 1.2, -1.15),
    ], float)], FillRule.Positive).extrude(0.45).translate((0, 0, TAB_Z - 0.4))
    return m - arrow


def rib_local():
    """Floor rib in the neck groove. The steep face is on +x, so it resists sliding back."""
    center = NECK_SEAT_X0 + NECK_X / 2.0
    steep = center + 0.55
    flat0 = steep - DETENT_LEN
    ramp0 = flat0 - DETENT_H
    z0 = 0.0
    z1 = DETENT_H
    poly = [(ramp0, z0), (flat0, z1), (steep, z1), (steep, z0)]
    # Stay inside the neck. The groove is 0.2 mm deeper, and the head starts there.
    return prism_y(poly, -0.01, NECK_Y - 0.05)


def prism_y(poly_xz, y0, y1):
    pts = [(x, y, z) for y in (y0, y1) for x, z in poly_xz]
    return Manifold.hull_points(np.array(pts, float))


def map_into_plate(m, entry, seam, sign):
    """Local +y goes into the plate. sign is -1 for A (inward is -Y) and +1 for B."""
    if sign < 0:
        m = m.mirror((0, 1, 0))
    return m.translate((entry, seam, FLOOR_Z))


def slot_cutters(entry, seam, sign):
    """Voids for one plate, plus the detent rib that is added back after the cut."""
    z_through = B.T - FLOOR_Z + 0.5
    groove = box(GROOVE_X0, GROOVE_X1, -0.04, GROOVE_Y, -0.04, z_through)
    pocket = box(POCKET_X0, POCKET_X1, POCKET_Y0, POCKET_Y1, -0.04, POCKET_H)
    window = box(WINDOW_X0, WINDOW_X1, POCKET_Y0, POCKET_Y1, POCKET_H - 0.02, z_through)
    # Leave a roof only over the outer part of the head, past the drop window.
    open_strip = box(
        POCKET_X0, POCKET_X1, POCKET_Y0, POCKET_Y1 - ROOF_COVER, POCKET_H - 0.02, z_through,
    )
    cuts = [map_into_plate(c, entry, seam, sign) for c in (groove, pocket, window, open_strip)]
    rib = map_into_plate(rib_local(), entry, seam, sign)
    return cuts, rib


def panel_body(side):
    """side 'A' mates on +Y (north). side 'B' mates on -Y (south)."""
    body = B.hull_levels((0, PLATE_L, 0, PLATE_D), B.PANEL_R, B.panel_levels())
    edge_y = HOLE_Y[-1] if side == "A" else HOLE_Y[0]
    skip = {(round(x, 3), round(edge_y, 3)) for x in CONN_X}
    holes = [B.hole_cutter(x, y) for x in HOLE_X for y in HOLE_Y
             if (round(x, 3), round(y, 3)) not in skip]
    body = body - B.union(holes)
    seam_y = PLATE_D if side == "A" else 0.0
    sign = -1.0 if side == "A" else 1.0
    cuts = []
    ribs = []
    for entry in ENTRY_X:
        c, rib = slot_cutters(entry, seam_y, sign)
        cuts.extend(c)
        ribs.append(rib)
    body = body - B.union(cuts)
    body = body + B.union(ribs)
    lx = CONN_X[0]
    ly = edge_y - 6.0 if side == "A" else edge_y + 6.0
    body = body - angle_label_on_bed(side, lx, ly, cap=6.0)
    return body


def joiner_print():
    return joiner_local()


def joiner_at(entry, seam_y, slide=0.0, lift=0.0):
    """Assembled pose. slide=0 is home against the stop. Negative slide backs toward the window."""
    m = joiner_local().mirror((0, 1, 0))
    return m.translate((entry + slide, seam_y, FLOOR_Z + lift))


def measure_joint():
    head_end = HEAD_SEAT_X0 + HEAD_X
    return {
        "joint": "sliding joiner, stop at the end",
        "clearance_per_side_mm": CLEAR,
        "travel_mm": TRAVEL,
        "head_mm": [HEAD_X, round(HEAD_Y1 - HEAD_Y0, 3), MALE_H],
        "neck_mm": [NECK_X, NECK_Y * 2, TAB_Z],
        "lock_overhang_mm": round(head_end - GROOVE_X1, 3),
        "lead_gap_mm": LEAD_GAP,
        "roof_cantilever_mm": ROOF_COVER,
        "roof_mm": round(B.T - FLOOR_Z - POCKET_H, 3),
        "tab_above_panel_mm": round(FLOOR_Z + TAB_Z - B.T, 3),
        "slot_len_mm": round(SLOT_LEN, 3),
        "entries_mm": [round(x, 3) for x in ENTRY_X],
        "panel_thick_mm": B.T,
        "connector_pitch_mm": round(CONN_X[1] - CONN_X[0], 3),
        "plate_mm": [PLATE_L, PLATE_D],
        "shelf_mm": [PLATE_L, PLATE_D * 2],
        "connectors": len(CONN_X),
    }


def wall_report(side):
    """Gap from the head pocket to the next hole, and the plain edge wall."""
    seam_y = PLATE_D if side == "A" else 0.0
    sign = -1.0 if side == "A" else 1.0
    entry = ENTRY_X[0]
    # Inner corner of the head pocket, on the stop side.
    px = entry + POCKET_X1
    py = seam_y + sign * POCKET_Y1
    edge_y = HOLE_Y[-1] if side == "A" else HOLE_Y[0]
    half = B.HOLE_DEFAULT / 2.0
    gap = 1e9
    for hx in HOLE_X:
        for hy in HOLE_Y:
            if (round(hx, 3), round(hy, 3)) == (round(CONN_X[0], 3), round(edge_y, 3)):
                continue
            dx = 0.0 if abs(px - hx) <= half else abs(px - hx) - half
            dy = 0.0 if abs(py - hy) <= half else abs(py - hy) - half
            gap = min(gap, math.hypot(max(dx, 0.0), max(dy, 0.0)))
    edge_wall = abs(seam_y - edge_y) - half
    return {"wall_to_next_hole_mm": round(gap, 2), "plain_edge_wall_mm": round(edge_wall, 2)}


def overhang_report(m, name):
    t = to_tm(m)
    n = t.face_normals
    z = t.triangles[:, :, 2]
    on_bed = z.max(axis=1) < 0.05
    # 75° from vertical → downward normal steeper than sin(75°).
    limit = -math.sin(math.radians(75.0))
    area = t.area_faces
    # The joiner roof is a short horizontal cantilever (ROOF_COVER), which
    # prints as a bridge. Steep sloped overhangs still count.
    ceiling = n[:, 2] < -0.98
    bad = (n[:, 2] < limit) & ~ceiling & ~on_bed & (area > 0.02)
    worst = float(n[:, 2].min()) if len(n) else 0.0
    worst_deg = math.degrees(math.asin(min(1.0, max(0.0, -worst))))
    return {
        "name": name,
        "faces_over_75deg": int(bad.sum()),
        "steepest_from_vertical_deg": round(worst_deg, 2),
    }


def intersect_vol(a, b):
    hit = a ^ b
    if hit.is_empty():
        return 0.0
    return float(hit.volume())


def pack_row(parts, y, x0=MARGIN):
    placed = []
    x = x0
    height = 0.0
    for m in parts:
        p = place(m, x, y)
        b = p.bounding_box()
        placed.append(p)
        x = b[3] + GAP
        height = max(height, b[4] - y)
    return placed, x, y + height


def write_3mf(objects, path):
    """A model 3MF with one object per part, already in plate coordinates."""
    def mesh_xml(mesh, oid, name):
        v = mesh.vertices
        f = mesh.faces
        verts = "".join(f'<vertex x="{p[0]:.5f}" y="{p[1]:.5f}" z="{p[2]:.5f}"/>' for p in v)
        tris = "".join(
            f'<triangle v1="{int(a)}" v2="{int(b)}" v3="{int(c)}"/>' for a, b, c in f
        )
        return (
            f'<object id="{oid}" type="model" name="{name}">'
            f"<mesh><vertices>{verts}</vertices><triangles>{tris}</triangles></mesh>"
            f"</object>"
        )

    objs = []
    items = []
    for i, (name, mesh) in enumerate(objects, start=1):
        objs.append(mesh_xml(mesh, i, name))
        items.append(f'<item objectid="{i}"/>')
    model = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<model unit="millimeter" xml:lang="en-US" '
        'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">'
        f'<resources>{"".join(objs)}</resources>'
        f'<build>{"".join(items)}</build></model>'
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>'
        "</Types>"
    )
    rels = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Target="/3D/3dmodel.model" Id="rel0" '
        'Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>'
        "</Relationships>"
    )
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", content_types)
        z.writestr("_rels/.rels", rels)
        z.writestr("3D/3dmodel.model", model)
    print(f"  3mf {path.name}  {path.stat().st_size} bytes", flush=True)


def assemble():
    A = panel_body("A")
    Bp = panel_body("B")
    # B's mating edge is local y=0. Slide it up so the edges touch.
    B_world = Bp.translate((0.0, PLATE_D, 0.0))
    A_world = A
    seam_y = PLATE_D
    seated = [joiner_at(entry, seam_y) for entry in ENTRY_X]
    dropped = [joiner_at(entry, seam_y, slide=-TRAVEL) for entry in ENTRY_X]
    shelf_z = LEG_H
    panels = [
        A_world.translate((0, 0, shelf_z)),
        B_world.translate((0, 0, shelf_z)),
    ]
    joiners_up = [k.translate((0, 0, shelf_z)) for k in seated]
    delta = B.FIT[B.FIT_DEFAULT]
    # Outer corners of the assembled shelf. The seam-edge holes at the
    # connectors are solid, so the feet use the far row of each plate.
    holes = [
        (HOLE_X[0], HOLE_Y[0]),
        (HOLE_X[-1], HOLE_Y[0]),
        (HOLE_X[0], PLATE_D + HOLE_Y[-1]),
        (HOLE_X[-1], PLATE_D + HOLE_Y[-1]),
    ]
    foot = warren_foot(LEG_H, delta)
    solid = B.leg(LEG_H, delta, base=True)
    legs = [foot.translate((hx, hy, 0.0)) for hx, hy in holes]
    return {
        "A": A,
        "B": Bp,
        "A_world": A_world,
        "B_world": B_world,
        "joiners_print": [joiner_print() for _ in CONN_X],
        "joiners_seated": seated,
        "joiners_dropped": dropped,
        "panels_up": panels,
        "joiners_up": joiners_up,
        "legs": legs,
        "leg_print": B.lying(foot),
        "leg_saved_pct": round(100.0 * (1.0 - float(foot.volume()) / float(solid.volume())), 1),
        "leg_volume_mm3": round(float(foot.volume()), 1),
        "solid_leg_volume_mm3": round(float(solid.volume()), 1),
    }


def checks(parts, dims):
    problems = []
    if dims["lock_overhang_mm"] < 2.5:
        problems.append(f"head does not pass the groove far enough ({dims['lock_overhang_mm']} mm)")
    if dims["roof_cantilever_mm"] > 4.0:
        problems.append("roof cantilever is over 4 mm")
    if abs(dims["tab_above_panel_mm"] - 3.0) > 0.05:
        problems.append(f"pinch tab is {dims['tab_above_panel_mm']} mm above the panel")
    if WINDOW_X1 < HEAD_DROP_X0 + HEAD_X:
        problems.append("drop window does not clear the head")
    if HEAD_DROP_X0 < WINDOW_X0:
        problems.append("head starts before the drop window")

    for name, side in (("A", "A"), ("B", "B")):
        walls = wall_report(side)
        dims[f"walls_{side}"] = walls
        if walls["wall_to_next_hole_mm"] < 4.0:
            problems.append(f"{name} wall to next hole is {walls['wall_to_next_hole_mm']} mm")
        if abs(walls["plain_edge_wall_mm"] - 3.0) > 0.15:
            problems.append(f"edge wall {walls['plain_edge_wall_mm']} != 3.0")

    seam_gap = intersect_vol(parts["A_world"], parts["B_world"])
    dims["panel_overlap_mm3"] = round(seam_gap, 4)
    if seam_gap > 0.5:
        problems.append(f"panels overlap by {seam_gap:.3f} mm3")

    both = B.union([parts["A_world"], parts["B_world"]])
    for i, joiner in enumerate(parts["joiners_seated"]):
        vol = intersect_vol(joiner, both)
        dims[f"joiner{i}_seated_overlap_mm3"] = round(vol, 4)
        if vol > 0.05:
            problems.append(f"seated joiner {i} intersects the panels by {vol:.3f} mm3")
        # Past the stop: the head runs into the end wall.
        jammed = joiner.translate((1.2, 0, 0))
        hit = intersect_vol(jammed, both)
        dims[f"joiner{i}_past_stop_mm3"] = round(hit, 2)
        if hit < 2.0:
            problems.append(f"joiner {i} does not hit a stop ({hit:.2f} mm3)")
        # Pulling it back out of plate A (toward +Y) runs the head into the wall
        # beside the neck groove.
        pulled = intersect_vol(joiner.translate((0, 1.0, 0)), parts["A_world"])
        dims[f"joiner{i}_pull_A_mm3"] = round(pulled, 2)
        if pulled < 2.0:
            problems.append(f"joiner {i} pulls out of plate A ({pulled:.2f} mm3)")
        lifted = intersect_vol(joiner.translate((0, 0, 1.5)), both)
        dims[f"joiner{i}_lift_mm3"] = round(lifted, 2)
        if lifted < 1.0:
            problems.append(f"joiner {i} lifts out from under the roof ({lifted:.2f} mm3)")

    for i, joiner in enumerate(parts["joiners_dropped"]):
        vol = intersect_vol(joiner, both)
        dims[f"joiner{i}_drop_overlap_mm3"] = round(vol, 4)
        if vol > 0.05:
            problems.append(f"joiner {i} does not fit the drop window ({vol:.3f} mm3)")

    for name, m in (
        ("panel A", parts["A"]),
        ("panel B", parts["B"]),
        ("joiner", parts["joiners_print"][0]),
        ("leg", parts["leg_print"]),
    ):
        rep = overhang_report(m, name)
        dims.setdefault("overhang", []).append(rep)
        if rep["faces_over_75deg"]:
            problems.append(f"{name} has {rep['faces_over_75deg']} faces over 75°")
    if problems:
        raise RuntimeError("shelf checks failed:\n  " + "\n  ".join(problems))
    print("  checks ok", flush=True)


def section_mesh(parts):
    """Horizontal cut through the seated heads, so the stop and the buried head are visible."""
    shelf_z = LEG_H
    z0 = shelf_z + FLOOR_Z + 1.4
    slab = Manifold.cube((PLATE_L + 30, PLATE_D * 2 + 30, 2.4), False).translate((-15, -15, z0))
    out = []
    for m, c in (
        (parts["panels_up"][0], BLUE),
        (parts["panels_up"][1], ORANGE),
        *[(k, GOLD) for k in parts["joiners_up"]],
    ):
        cut = m ^ slab
        if not cut.is_empty() and cut.volume() > 1.0:
            out.append((cut, c))
    return out


def render_all(parts):
    print("=== renders ===", flush=True)
    shelf_z = LEG_H
    assembled = [
        (parts["panels_up"][0], BLUE),
        (parts["panels_up"][1], ORANGE),
    ] + [(k, GOLD) for k in parts["joiners_up"]] + [(leg, LEG_C) for leg in parts["legs"]]
    center = (PLATE_L / 2, PLATE_D, shelf_z * 0.55)
    im = rend(assembled, PREV / "assembled_raw.png", az=-38, el=24, size=1200, center=center)
    crop_pad(im).save(PREV / "assembled.png")

    # Above the drop windows, before the slide toward the stop.
    lifted = [(k.translate((0, 0, 18)), GOLD) for k in parts["joiners_dropped"]]
    exploded = [
        (parts["A_world"], BLUE),
        (parts["B_world"], ORANGE),
    ] + lifted
    im = rend(exploded, PREV / "exploded_raw.png", az=-40, el=28, size=1200,
              center=(PLATE_L / 2, PLATE_D, 16))
    crop_pad(im).save(PREV / "exploded.png")

    sec = section_mesh(parts)
    im = rend(sec, PREV / "section_raw.png", az=-90, el=55, size=1100,
              center=(PLATE_L / 2, PLATE_D, shelf_z + 6))
    crop_pad(im, pad=20).save(PREV / "section.png")
    return {
        "assembled": PREV / "assembled.png",
        "exploded": PREV / "exploded.png",
        "section": PREV / "section.png",
    }


def pack_plates(parts):
    print("=== plates ===", flush=True)
    # Plate 1: both panels and the three keys. A 150 mm plate will not sit
    # beside another on a 256 mm bed, so the panels stack and the keys go
    # in the gap to the right. Pockets up, letters on the bed.
    panel_a = place(parts["A"], MARGIN, MARGIN)
    panel_b = place(parts["B"], MARGIN, panel_a.bounding_box()[4] + GAP)
    key_x = panel_a.bounding_box()[3] + GAP
    keys = []
    y = MARGIN
    for key in parts["joiners_print"]:
        p = place(key, key_x, y)
        keys.append(p)
        y = p.bounding_box()[4] + GAP
    plate1 = [panel_a, panel_b] + keys
    # Plate 2: four feet, lying.
    legs = []
    y = MARGIN
    x = MARGIN
    row_h = 0.0
    for i in range(4):
        p = place(parts["leg_print"], x, y)
        b = p.bounding_box()
        if b[3] > BED - MARGIN:
            x = MARGIN
            y = y + row_h + GAP
            p = place(parts["leg_print"], x, y)
            b = p.bounding_box()
            row_h = 0.0
        legs.append(p)
        x = b[3] + GAP
        row_h = max(row_h, b[4] - (b[1]))
    for label, group in (("panels", plate1), ("feet", legs)):
        bb = np.array([p.bounding_box() for p in group])
        hi = bb[:, 3:5].max(axis=0)
        if hi[0] > BED - MARGIN + 0.1 or hi[1] > BED - MARGIN + 0.1:
            raise RuntimeError(f"{label} plate exceeds the P1P bed: {hi}")
        print(f"  {label} plate extent {hi.round(1).tolist()}", flush=True)
    return plate1, legs


def compose_pdf(images, dims):
    print("=== instructions ===", flush=True)
    W, H = 1600, 2200
    page = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(page)
    x0 = 64

    def text(s, y, size=28, bold=False, fill=INK, x=x0):
        d.text((x, y), s, font=font(size, bold), fill=fill)
        return y + size + 8

    y = 48
    y = text("GridShelf", y, 22, True, MUTED)
    y = text("Lock the two plates", y, 48, True)
    y = text("Two plates, three sliding joiners, four Warren truss feet.", y, 26, False, MUTED)
    y += 8

    facts = (
        f"150 × 200 mm shelf  ·  12.7 mm thick  ·  100 mm clear underneath\n"
        f"Each plate is 150 × 100 mm. They butt on the 150 mm edge.\n"
        f"Each joiner drops in, then slides until a wall stops it.\n"
        f"Feet are the Warren truss: {dims['leg_saved_pct']:.0f}% lighter than a solid foot, same 100 mm height.\n"
        f"PLA, 0.20 mm, supports off. Letters are on the bed. The arrow points the way the joiner slides."
    )
    for line in facts.split("\n"):
        y = text(line, y, 24)

    y += 10
    y = text("1   What to print", y, 32, True)
    y = text("Open each plate in OrcaSlicer or Bambu Studio. Do not add supports.", y, 24)
    y = text("Plate 1 is the two 150 × 100 mm panels and three joiners. Plate 2 is the four truss feet.", y, 24)
    y += 6

    def paste(path, y, max_h):
        im = Image.open(path).convert("RGB")
        max_w = W - 2 * x0
        scale = min(max_w / im.width, max_h / im.height)
        im = im.resize((int(im.width * scale), int(im.height * scale)), Image.Resampling.LANCZOS)
        page.paste(im, (x0 + (max_w - im.width) // 2, y))
        return y + im.height + 16

    y = paste(images["exploded"], y, 460)
    y = text("2   Join the panels", y, 32, True)
    steps = [
        "Set both panels with the windows up. The letter (A or B) stays on the underside.",
        "Butt the 150 mm edges that are missing three holes. The seam is flush, with no gap. The windows line up across that seam.",
        "Hold a joiner by the tab. The arrow points along the seam. Drop both heads into the window. It should go in by hand.",
        "Slide it the way the arrow points until it stops. A small rib clicks into the notch. The wall at the end is the lock: it cannot slide through, and the plates cannot pull apart.",
    ]
    for i, line in enumerate(steps, 1):
        d.ellipse((x0, y + 4, x0 + 28, y + 32), fill=(28, 32, 38))
        d.text((x0 + 8, y + 6), str(i), font=font(18, True), fill=(255, 255, 255))
        # wrap
        words = line.split()
        line_y = y
        buf = ""
        for w in words:
            trial = (buf + " " + w).strip()
            if d.textlength(trial, font=font(24)) > W - x0 - 120:
                d.text((x0 + 44, line_y), buf, font=font(24), fill=INK)
                line_y += 30
                buf = w
            else:
                buf = trial
        d.text((x0 + 44, line_y), buf, font=font(24), fill=INK)
        y = line_y + 40

    y += 6
    y = text("3   Stand it up", y, 32, True)
    y = text("Turn the shelf over. Press a truss foot into each corner hole until the shoulder sits flat.", y, 24)
    y = text("The peg is 14.05 mm across the ribs in the 13.95 mm hole. The foot is the flat end. Turn it right side up.", y, 24)
    y += 8
    y = paste(images["assembled"], y, 520)
    y = text("Report back: did each joiner drop in and slide home by hand, did it stop and stay,", y, 24, False, MUTED)
    y = text("and can you pull the plates apart once all three are home?", y, 24, False, MUTED)

    # If the page overflowed, the last paste would have gone past H. Guard.
    if y > H - 20:
        raise RuntimeError(f"instruction page overflowed to y={y}")
    png = PREV / "GridShelf_joiner_assembly.png"
    pdf = PREV / "GridShelf_joiner_assembly.pdf"
    page.save(png)
    page.save(pdf, "PDF", resolution=150.0, title="GridShelf sliding joiner — assembly")
    print(f"  pdf {pdf.name}", flush=True)
    return pdf, png


def main():
    print("=== joint ===", flush=True)
    dims = measure_joint()
    print(json.dumps(dims, indent=2), flush=True)
    print("=== meshes ===", flush=True)
    parts = assemble()
    dims["leg_saved_pct"] = parts["leg_saved_pct"]
    dims["leg_volume_mm3"] = parts["leg_volume_mm3"]
    dims["solid_leg_volume_mm3"] = parts["solid_leg_volume_mm3"]
    dims["leg"] = "Warren truss base foot, 100 mm clear"
    checks(parts, dims)
    print("=== stl ===", flush=True)
    for old in STL.glob("*"):
        old.unlink()
    save_stl(parts["A"], STL / "GridShelf_joiner_panel_A.stl")
    save_stl(parts["B"], STL / "GridShelf_joiner_panel_B.stl")
    save_stl(parts["joiners_print"][0], STL / "GridShelf_joiner.stl")
    save_stl(parts["leg_print"], STL / "GridShelf_joiner_foot_100.stl")

    plate1, plate2 = pack_plates(parts)
    names1 = ["Panel A", "Panel B"] + ["Joiner"] * len(parts["joiners_print"])
    write_3mf([(n, to_tm(m)) for n, m in zip(names1, plate1)],
              STL / "GridShelf_joiner_plate1_panels.3mf")
    write_3mf([(f"Foot {i}", to_tm(m)) for i, m in enumerate(plate2, 1)],
              STL / "GridShelf_joiner_plate2_feet.3mf")

    images = render_all(parts)
    pdf, png = compose_pdf(images, dims)
    (OUT / "report.json").write_text(json.dumps(dims, indent=2) + "\n")
    zpath = OUT / "GridShelf_joiner_shelf_STLs.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(STL.glob("*.stl")):
            z.write(p, p.name)
        z.write(pdf, pdf.name)
    print("  zip", zpath, zpath.stat().st_size, flush=True)
    print("DONE", flush=True)


if __name__ == "__main__":
    main()
