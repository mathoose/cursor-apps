#!/usr/bin/env python3
"""GridShelf with press-in dovetail connectors.

Follows the bowtie-connector guide (two panels, flush butt, half a pocket
in each edge, a separate key pressed in from above) and the measured fit:
2.5° male in a 2.0° socket, top-matched, +0.05 mm per side at the mouth.

The middle-leg / seam Y-leg connector is not part of this shelf. The two
dovetails hold the seam. Corner feet use the tested 14.05 mm peg in the
13.95 mm hole so the shelf stands.

Each panel is 4 cells along the seam by 3 cells deep (80 × 60 mm).
Butted, the shelf is 80 × 120 mm, 12.7 mm thick, 100 mm clear underneath.
"""
from __future__ import annotations

import json
import math
import os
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
import draft_joint as DJ
from render_core import render as rc_render

# Winning pair from the top-matched dovetail test (2 Dec 2026):
# 2.5° male in a 2.0° socket. Every key shares the printed 4° key's top.
# +0.05 mm per side is the gap between that shared top and the socket mouth.
MALE = 2.5
FEMALE = 2.0
REF_MALE = 4.0
KEY_H = DJ.KEY_THICKNESS
TOP_CLEARANCE = 0.05
KEY_TOP_OFF = DJ.flare(REF_MALE, KEY_H)
MOUTH_OFF = KEY_TOP_OFF + TOP_CLEARANCE
LABEL_STRAIGHT = 0.4
ROOF_DEG = 30.0
ROOF_H = 2.2
DEG_OD = 0.46
DEG_ID = 0.26
DEG_GAP = 0.10


def key_floor_offset(male: float) -> float:
    return KEY_TOP_OFF - DJ.flare(male, KEY_H)


def pocket_offset_at(female: float, height_from_floor: float) -> float:
    return MOUTH_OFF - DJ.flare(female, DJ.POCKET_DEPTH - float(height_from_floor))


def key_profile_at(theta: float, height: float) -> CrossSection:
    off = key_floor_offset(theta) + DJ.flare(theta, height)
    bot = DJ.nominal_cs()
    if off <= 1e-12:
        return bot
    return bot.offset(off, DJ.JoinType.Round)


def pocket_profile_at(theta: float, height_from_floor: float) -> CrossSection:
    return DJ.nominal_cs().offset(pocket_offset_at(theta, height_from_floor), DJ.JoinType.Round)


def key_solid(male_draft: float) -> Manifold:
    bot = key_profile_at(male_draft, 0.0)
    top = key_profile_at(male_draft, KEY_H)
    return DJ.loft_stack([
        (0.0, DJ.rings_of(bot)[0]),
        (KEY_H, DJ.rings_of(top)[0]),
    ])


def pocket_cutter(female_draft: float, z_floor: float = 0.0) -> Manifold:
    pbot = pocket_profile_at(female_draft, 0.0)
    pmouth = pocket_profile_at(female_draft, DJ.POCKET_DEPTH)
    z_mouth = z_floor + DJ.POCKET_DEPTH
    r_bot = DJ.rings_of(pbot)[0]
    r_mouth = DJ.rings_of(pmouth)[0]
    return DJ.loft_stack([
        (z_floor - 0.03, r_bot),
        (z_floor, r_bot),
        (z_mouth, r_mouth),
        (z_mouth + 0.4, r_mouth),
    ])


def clearance_at(male: float, female: float, h_from_floor: float) -> float:
    key_h = min(float(h_from_floor), KEY_H)
    return pocket_offset_at(female, h_from_floor) - (key_floor_offset(male) + DJ.flare(male, key_h))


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

# Guide layout. Connectors sit on the 1st and 4th cells of the 4-cell edge
# (60 mm apart, one every 3rd cell). That edge hole is left solid.
NX_ALONG = 4
NY_DEEP = 3
CONN_CELLS = (0, 3)
LEG_H = 100.0
BED = 256.0
MARGIN = 6.0
GAP = 8.0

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


def conn_x():
    return [(i + 0.5) * B.PITCH for i in CONN_CELLS]


def panel_body(side):
    """side 'A' mates on +Y (north). side 'B' mates on -Y (south)."""
    W, D = NX_ALONG * B.PITCH, NY_DEEP * B.PITCH
    body = B.hull_levels((0, W, 0, D), B.PANEL_R, B.panel_levels())
    edge_j = NY_DEEP - 1 if side == "A" else 0
    skip = {(i, edge_j) for i in CONN_CELLS}
    holes = []
    for i in range(NX_ALONG):
        for j in range(NY_DEEP):
            if (i, j) in skip:
                continue
            holes.append(B.hole_cutter((i + 0.5) * B.PITCH, (j + 0.5) * B.PITCH))
    body = body - B.union(holes)
    seam_y = D if side == "A" else 0.0
    z_floor = B.T - DJ.POCKET_DEPTH
    cuts = []
    for cx in conn_x():
        # Bowtie X is across the seam. Rz(-90) maps that onto panel Y.
        # The bowtie is symmetric, so the same cutter serves both edges:
        # one wing lands in the panel, the other wing falls outside the solid.
        cut = pocket_cutter(FEMALE, z_floor=z_floor)
        cut = cut.rotate((0.0, 0.0, -90.0)).translate((cx, seam_y, 0.0))
        cuts.append(cut)
    body = body - B.union(cuts)
    # Letter on the bed, in the first solid cell (the omitted edge hole).
    lx = conn_x()[0]
    ly = (edge_j + 0.5) * B.PITCH
    # Shift the letter toward the interior so it stays clear of the pocket
    # in plan and of the outer round-over. The pocket does not reach the bed.
    if side == "A":
        ly -= 6.0
    else:
        ly += 6.0
    body = body - angle_label_on_bed(side, lx, ly, cap=6.0)
    return body


def key_body():
    m = key_solid(MALE)
    m = m - angle_label_on_bed(f"{MALE:.1f}°", 0.0, 0.0, cap=2.6)
    return m


def seated_key(cx, seam_y):
    """Narrow end on the pocket floor, wide end 0.2 mm under the top face."""
    k = key_solid(MALE)
    z_floor = B.T - DJ.POCKET_DEPTH
    return k.rotate((0.0, 0.0, -90.0)).translate((cx, seam_y, z_floor))


def profile_span(cs):
    ring = DJ.rings_of(cs)[0]
    return float(ring[:, 0].max() - ring[:, 0].min()), float(ring[:, 1].max() - ring[:, 1].min())


def measure_joint():
    """Plan sizes of the winning pair, in the bowtie frame (X across, Y along)."""
    top = key_profile_at(MALE, KEY_H)
    floor = key_profile_at(MALE, 0.0)
    mouth = pocket_profile_at(FEMALE, DJ.POCKET_DEPTH)
    top_x, top_y = profile_span(top)
    return {
        "male_deg": MALE,
        "female_deg": FEMALE,
        "key_top_span_across_mm": round(top_x, 3),
        "key_top_flared_along_mm": round(top_y, 3),
        "key_top_waist_mm": round(_waist(top), 3),
        "key_floor_span_across_mm": round(profile_span(floor)[0], 3),
        "clearance_per_side_mm": {
            "floor_0.0": round(clearance_at(MALE, FEMALE, 0.0), 4),
            "mid_2.4": round(clearance_at(MALE, FEMALE, 2.4), 4),
            "key_top_4.8": round(clearance_at(MALE, FEMALE, 4.8), 4),
            "mouth_5.0": round(clearance_at(MALE, FEMALE, 5.0), 4),
        },
        "key_tall_mm": DJ.KEY_THICKNESS,
        "pocket_deep_mm": DJ.POCKET_DEPTH,
        "floor_solid_mm": round(B.T - DJ.POCKET_DEPTH, 3),
        "key_below_face_mm": round(DJ.POCKET_DEPTH - DJ.KEY_THICKNESS, 3),
        "panel_thick_mm": B.T,
        "connector_pitch_mm": (CONN_CELLS[1] - CONN_CELLS[0]) * B.PITCH,
    }


def _waist(cs):
    """Width along Y at the seam (x ≈ 0)."""
    ring = DJ.rings_of(cs)[0]
    near = ring[np.abs(ring[:, 0]) < 0.4]
    if len(near) < 2:
        return float("nan")
    return float(near[:, 1].max() - near[:, 1].min())


def wall_report(panel, side):
    """Distance from the key top outline to the next hole, and the plain edge wall."""
    seam_y = NY_DEEP * B.PITCH if side == "A" else 0.0
    cx = conn_x()[0]
    top = key_profile_at(MALE, KEY_H)
    ring = DJ.rings_of(top)[0]
    # Rz(-90): (x, y) -> (y, -x), then translate to (cx, seam_y)
    world = np.column_stack([ring[:, 1] + cx, -ring[:, 0] + seam_y])
    # Next hole along the seam is the following cell (index 1), same edge row.
    edge_j = NY_DEEP - 1 if side == "A" else 0
    hole_c = np.array([(1 + 0.5) * B.PITCH, (edge_j + 0.5) * B.PITCH])
    half = B.HOLE_DEFAULT / 2.0
    # Closest point of the key outline to that hole's square.
    gap = 1e9
    for p in world:
        dx = 0.0 if abs(p[0] - hole_c[0]) <= half else abs(p[0] - hole_c[0]) - half
        dy = 0.0 if abs(p[1] - hole_c[1]) <= half else abs(p[1] - hole_c[1]) - half
        gap = min(gap, math.hypot(dx, dy))
    # Plain edge wall: a kept hole on the mating row, index 1.
    edge_wall = B.PITCH / 2.0 - half
    return {"wall_to_next_hole_mm": round(gap, 2), "plain_edge_wall_mm": round(edge_wall, 2)}


def overhang_report(m, name):
    t = to_tm(m)
    n = t.face_normals
    z = t.triangles[:, :, 2]
    on_bed = z.max(axis=1) < 0.05
    # 75° from vertical → downward normal steeper than sin(75°).
    limit = -math.sin(math.radians(75.0))
    area = t.area_faces
    bad = (n[:, 2] < limit) & ~on_bed & (area > 0.02)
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
    # B's mating edge is local y=0. Slide it up so the edges touch at y = 60.
    B_world = Bp.translate((0.0, NY_DEEP * B.PITCH, 0.0))
    A_world = A
    seam_y = NY_DEEP * B.PITCH
    keys = [seated_key(cx, seam_y) for cx in conn_x()]
    shelf_z = LEG_H
    panels = [
        A_world.translate((0, 0, shelf_z)),
        B_world.translate((0, 0, shelf_z)),
    ]
    keys_up = [k.translate((0, 0, shelf_z)) for k in keys]
    delta = B.FIT[B.FIT_DEFAULT]
    holes = [
        (0.5 * B.PITCH, 0.5 * B.PITCH),
        ((NX_ALONG - 0.5) * B.PITCH, 0.5 * B.PITCH),
        (0.5 * B.PITCH, (2 * NY_DEEP - 0.5) * B.PITCH),
        ((NX_ALONG - 0.5) * B.PITCH, (2 * NY_DEEP - 0.5) * B.PITCH),
    ]
    legs = []
    for hx, hy in holes:
        leg = B.leg(LEG_H, delta, base=True)
        zc = LEG_H / 2.0
        leg = leg - B.text_on_leg_top("100", zc, cap=4.0)
        legs.append(leg.translate((hx, hy, 0.0)))
    return {
        "A": A,
        "B": Bp,
        "A_world": A_world,
        "B_world": B_world,
        "keys_print": [key_body() for _ in conn_x()],
        "keys_seated": keys,
        "panels_up": panels,
        "keys_up": keys_up,
        "legs": legs,
        "leg_print": B.lying(B.leg(LEG_H, delta, base=True) - B.text_on_leg_top("100", LEG_H / 2.0, cap=4.0)),
    }


def checks(parts, dims):
    problems = []
    clr = dims["clearance_per_side_mm"]
    if abs(clr["mouth_5.0"] - 0.05) > 0.002:
        problems.append(f"mouth clearance {clr['mouth_5.0']} is not +0.05")
    if clr["key_top_4.8"] <= 0 or clr["floor_0.0"] <= 0:
        problems.append(f"pair interferes: {clr}")
    # Guide top size, shared by every top-matched key including 2.5°.
    if abs(dims["key_top_span_across_mm"] - 12.671) > 0.05:
        problems.append(f"span {dims['key_top_span_across_mm']} != 12.67")
    if abs(dims["key_below_face_mm"] - 0.2) > 0.01:
        problems.append("key is not 0.2 mm below the face")
    if abs(dims["floor_solid_mm"] - 7.7) > 0.05:
        problems.append("floor is not 7.7 mm")

    for name, panel, side in (("A", parts["A_world"], "A"), ("B", parts["B_world"], "B")):
        walls = wall_report(panel, side)
        dims[f"walls_{side}"] = walls
        if walls["wall_to_next_hole_mm"] < 4.0:
            problems.append(f"{name} wall to next hole is {walls['wall_to_next_hole_mm']} mm")
        if abs(walls["plain_edge_wall_mm"] - 3.0) > 0.15:
            problems.append(f"edge wall {walls['plain_edge_wall_mm']} != 3.0")

    seam_gap = intersect_vol(parts["A_world"], parts["B_world"])
    dims["panel_overlap_mm3"] = round(seam_gap, 4)
    if seam_gap > 0.5:
        problems.append(f"panels overlap by {seam_gap:.3f} mm3")

    for i, key in enumerate(parts["keys_seated"]):
        for name, panel in (("A", parts["A_world"]), ("B", parts["B_world"])):
            vol = intersect_vol(key, panel)
            dims[f"key{i}_{name}_overlap_mm3"] = round(vol, 4)
            if vol > 0.05:
                problems.append(f"key {i} intersects panel {name} by {vol:.3f} mm3")

    for name, m in (
        ("panel A", parts["A"]),
        ("panel B", parts["B"]),
        ("key", parts["keys_print"][0]),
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
    """Cut through the first connector, looking along the seam, both panels and the key."""
    cx = conn_x()[0]
    shelf_z = LEG_H
    box = Manifold.cube((80, 160, 40), False).translate((cx, -10, shelf_z - 2))
    out = []
    for m, c in (
        (parts["panels_up"][0], BLUE),
        (parts["panels_up"][1], ORANGE),
        (parts["keys_up"][0], GOLD),
    ):
        cut = m ^ box
        if not cut.is_empty() and cut.volume() > 1.0:
            out.append((cut, c))
    return out


def render_all(parts):
    print("=== renders ===", flush=True)
    shelf_z = LEG_H
    assembled = [
        (parts["panels_up"][0], BLUE),
        (parts["panels_up"][1], ORANGE),
        (parts["keys_up"][0], GOLD),
        (parts["keys_up"][1], GOLD),
    ] + [(leg, LEG_C) for leg in parts["legs"]]
    center = (NX_ALONG * B.PITCH / 2, NY_DEEP * B.PITCH, shelf_z * 0.55)
    im = rend(assembled, PREV / "assembled_raw.png", az=-38, el=24, size=1200, center=center)
    crop_pad(im).save(PREV / "assembled.png")

    # Exploded: panels butted, keys lifted.
    lifted = []
    for k in parts["keys_seated"]:
        lifted.append((k.translate((0, 0, 18)), GOLD))
    exploded = [
        (parts["A_world"], BLUE),
        (parts["B_world"], ORANGE),
    ] + lifted
    im = rend(exploded, PREV / "exploded_raw.png", az=-40, el=28, size=1200,
              center=(40, 60, 10))
    crop_pad(im).save(PREV / "exploded.png")

    sec = section_mesh(parts)
    im = rend(sec, PREV / "section_raw.png", az=-90, el=0, size=1000,
              center=(conn_x()[0] + 8, 60, shelf_z + 6))
    crop_pad(im, pad=20).save(PREV / "section.png")
    return {
        "assembled": PREV / "assembled.png",
        "exploded": PREV / "exploded.png",
        "section": PREV / "section.png",
    }


def pack_plates(parts):
    print("=== plates ===", flush=True)
    # Plate 1: both panels and both keys. Panels print pockets up, letters on the bed.
    row1, _, y1 = pack_row([parts["A"], parts["B"]], MARGIN)
    keys, _, _ = pack_row(parts["keys_print"], y1 + GAP)
    plate1 = row1 + keys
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
    y = text("Assemble the dovetail shelf", y, 48, True)
    y = text("Two panels, two keys, four feet. No middle leg.", y, 26, False, MUTED)
    y += 8

    clr = dims["clearance_per_side_mm"]
    facts = (
        f"80 × 120 mm shelf  ·  12.7 mm thick  ·  100 mm clear underneath\n"
        f"Keys are 2.5° in a 2.0° socket  ·  {clr['mouth_5.0']:+.2f} mm per side at the mouth\n"
        f"PLA, 0.20 mm, supports off. Letters and 2.5° are on the bed."
    )
    for line in facts.split("\n"):
        y = text(line, y, 24)

    y += 10
    y = text("1   What to print", y, 32, True)
    y = text("Open each plate in OrcaSlicer or Bambu Studio. Do not add supports.", y, 24)
    y = text("Plate 1 is the two panels and two keys. Plate 2 is the four feet.", y, 24)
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
        "Set both panels pockets up. The letter (A or B) stays on the underside.",
        "Butt the edges that are missing two holes. Those solid squares hide the pockets. The seam is flush, with no gap.",
        "The two half-pockets become one bowtie. Press each key straight down, narrow end first. The 2.5° label goes in first.",
        "Stop when the key sits just under the top face (0.2 mm). It should seat by hand. It does not slide along the seam.",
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
    y = text("Turn the shelf over. Press a foot into each corner hole until the shoulder sits flat.", y, 24)
    y = text("The peg is 14.05 mm across the ribs in the 13.95 mm hole. Turn it right side up.", y, 24)
    y += 8
    y = paste(images["assembled"], y, 520)
    y = text("The two dovetails hold the seam. There is no middle leg and no connector test to print.", y, 24, False, MUTED)

    # If the page overflowed, the last paste would have gone past H. Guard.
    if y > H - 20:
        raise RuntimeError(f"instruction page overflowed to y={y}")
    png = PREV / "GridShelf_dovetail_assembly.png"
    pdf = PREV / "GridShelf_dovetail_assembly.pdf"
    page.save(png)
    page.save(pdf, "PDF", resolution=150.0, title="GridShelf dovetail shelf — assembly")
    print(f"  pdf {pdf.name}", flush=True)
    return pdf, png


def main():
    print("=== joint ===", flush=True)
    dims = measure_joint()
    print(json.dumps(dims, indent=2), flush=True)
    print("=== meshes ===", flush=True)
    parts = assemble()
    checks(parts, dims)
    print("=== stl ===", flush=True)
    save_stl(parts["A"], STL / "GridShelf_dovetail_panel_A.stl")
    save_stl(parts["B"], STL / "GridShelf_dovetail_panel_B.stl")
    save_stl(parts["keys_print"][0], STL / "GridShelf_dovetail_key_2.5deg.stl")
    save_stl(parts["leg_print"], STL / "GridShelf_dovetail_foot_100.stl")

    plate1, plate2 = pack_plates(parts)
    names1 = ["Panel A", "Panel B", "Key 2.5°", "Key 2.5°"]
    write_3mf([(n, to_tm(m)) for n, m in zip(names1, plate1)],
              STL / "GridShelf_dovetail_plate1_panels.3mf")
    write_3mf([(f"Foot {i}", to_tm(m)) for i, m in enumerate(plate2, 1)],
              STL / "GridShelf_dovetail_plate2_feet.3mf")

    images = render_all(parts)
    pdf, png = compose_pdf(images, dims)
    (OUT / "report.json").write_text(json.dumps(dims, indent=2) + "\n")
    zpath = OUT / "GridShelf_dovetail_shelf_STLs.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(STL.glob("*.stl")):
            z.write(p, p.name)
        z.write(pdf, pdf.name)
    print("  zip", zpath, zpath.stat().st_size, flush=True)
    print("DONE", flush=True)


if __name__ == "__main__":
    main()
