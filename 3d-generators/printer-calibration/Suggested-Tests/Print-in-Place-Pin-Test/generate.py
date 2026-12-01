#!/usr/bin/env python3
"""Print-in-place pin / hinge test coupons for the P1P and U1.

Each coupon is two leaves printed already assembled: leaf A carries a captured
cone-tipped pin, leaf B carries the matching socket. No supports.

Angle convention
----------------
Overhang angle is measured FROM VERTICAL, the usual 3D-printing / BOSL2
convention. 0° is a vertical wall, 90° is a horizontal ceiling. A 45° cone
is the common starting point; a 65° cone is pointier and a steeper overhang.
This is NOT the angle from the bed / horizontal.

Interpretation of the user's request
------------------------------------
- "Pin height" is treated as pin diameter (the size of the pin, and also how
  tall the joint sits off the bed when the hinge axis is horizontal).
- "Depth of pin" is pin engagement length: how far the pin reaches into the
  female socket, measured along the hinge axis.

Print orientation
-----------------
Hinge axis is HORIZONTAL (parallel to the bed). Leaves lie flat. This is the
orientation Snapmaker recommends for pin strength (layers run along the pin)
and the orientation in which a cone tip is actually an overhang, which is
what Series A is testing.
"""

from __future__ import annotations

import csv
import json
import math
import zipfile
from dataclasses import asdict, dataclass, field
from pathlib import Path

import numpy as np
import trimesh
from matplotlib import font_manager
from matplotlib.font_manager import FontProperties
from matplotlib.patches import FancyBboxPatch, Polygon as MplPolygon, Rectangle, FancyArrowPatch, Arc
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

LAYER_HEIGHT = 0.20
FIRST_LAYER = 0.20
WALL = 1.60
GAP = 0.40          # axial gap between knuckle faces (constant)
MOUTH = 0.60        # short neck-sized opening into the female
END_WALL = 1.60
MALE_ROOT = 3.20
LEAF_THICK = 3.20
LEAF_Y = 16.0
LEAF_X = 16.0
ENGRAVE = 0.40
CHAMFER = 0.40
TEXT_H = 3.4
TEXT_H2 = 2.4
BASELINE_D = 4.0
BASELINE_L = 6.0
BASELINE_ANG = 45.0
BASELINE_CLR = 0.20
TIP_IDEAL = 0.50
NECK_REDUCE = 0.80  # radial step from pin radius down to the neck, if possible
MIN_NECK = 0.70


@dataclass
class PinProfile:
    diameter: float
    engagement: float
    angle_deg: float
    clearance: float
    neck_r: float
    tip_r: float
    mouth: float
    flare_len: float
    land_len: float
    taper_len: float
    notes: str = ""

    @property
    def pin_r(self) -> float:
        return self.diameter / 2.0

    @property
    def tan_a(self) -> float:
        return math.tan(math.radians(self.angle_deg))


@dataclass
class CouponSpec:
    coupon_id: str
    series: str
    title: str
    short_label: str   # engraved on leaf A (mirrored, bed face)
    series_label: str  # engraved on leaf B
    diameter: float = BASELINE_D
    engagement: float = BASELINE_L
    angle_deg: float = BASELINE_ANG
    clearance: float = BASELINE_CLR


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


def bottom_label(text: str, size: float) -> CrossSection:
    # Mirror in X so the engraving reads correctly on the bed face.
    return center_cs(text_cs(text, size)).scale((-1.0, 1.0))


def engrave_bottom(solid: Manifold, cs: CrossSection, ox: float, oy: float, depth: float = ENGRAVE) -> Manifold:
    cutter = cs.translate((ox, oy)).extrude(depth + 0.15).translate((0.0, 0.0, -0.05))
    return to_manifold(solid - cutter)


def box(x0: float, x1: float, y0: float, y1: float, z0: float, z1: float) -> Manifold:
    return Manifold.cube((x1 - x0, y1 - y0, z1 - z0), False).translate((x0, y0, z0))


def frustum_x(x0: float, x1: float, r0: float, r1: float) -> Manifold:
    """Circular frustum along +X, axis at y=0, z=0 in cylinder space, then rotated."""
    h = x1 - x0
    if h <= 1e-9:
        raise ValueError("zero-length frustum")
    # Degenerate to a tiny radius rather than a true point (boolean-safer).
    r0e = max(r0, 0.05)
    r1e = max(r1, 0.05)
    cyl = Manifold.cylinder(h, r0e, r1e, SEGMENTS)
    return cyl.rotate((0.0, 90.0, 0.0)).translate((x0, 0.0, 0.0))


def solve_profile(diameter: float, engagement: float, angle_deg: float, clearance: float) -> PinProfile:
    tan_a = math.tan(math.radians(angle_deg))
    pin_r = diameter / 2.0
    neck_r = max(MIN_NECK, pin_r - NECK_REDUCE)
    # Keep a usable capture shoulder on very small pins.
    if pin_r - neck_r < 0.35:
        neck_r = max(0.55, pin_r - 0.35)
    tip_r = min(TIP_IDEAL, neck_r)
    mouth = min(MOUTH, max(0.40, engagement * 0.20))
    notes = []
    remaining = engagement - mouth
    if remaining < 0.80:
        mouth = max(0.35, engagement * 0.18)
        remaining = engagement - mouth
        notes.append(f"short mouth {mouth:.2f} mm to fit L={engagement:.2f}")

    flare = (pin_r - neck_r) * tan_a
    taper = (pin_r - tip_r) * tan_a
    land = remaining - flare - taper
    if land >= 0.15:
        pass
    elif remaining >= flare + 0.20:
        land = 0.0
        taper = remaining - flare
        tip_r = pin_r - (taper / tan_a if tan_a else 0.0)
        tip_r = max(0.20, tip_r)
        notes.append(f"blunt tip r={tip_r:.2f} (no full taper)")
    else:
        land = 0.0
        # Keep as much flare as we can for capture, then whatever taper remains.
        flare = min(flare, max(0.30, remaining * 0.65))
        taper = max(0.0, remaining - flare)
        if taper > 0 and tan_a:
            tip_r = pin_r - taper / tan_a
            tip_r = max(0.20, tip_r)
        else:
            tip_r = pin_r
            taper = 0.0
        notes.append("short engagement: truncated cone head")

    # Numerical tidy-up so stations sum to L.
    total = mouth + flare + land + taper
    if abs(total - engagement) > 1e-6 and total > 0:
        scale = engagement / total
        mouth *= scale
        flare *= scale
        land *= scale
        taper *= scale
        notes.append("profile lengths scaled to match L")

    return PinProfile(
        diameter=diameter,
        engagement=engagement,
        angle_deg=angle_deg,
        clearance=clearance,
        neck_r=neck_r,
        tip_r=tip_r,
        mouth=mouth,
        flare_len=flare,
        land_len=land,
        taper_len=taper,
        notes="; ".join(notes),
    )


def pin_stations(p: PinProfile, radius_offset: float = 0.0, extra_tip: float = 0.0) -> list[tuple[float, float]]:
    """(x, radius) stations for the pin or the socket cutter, axis along +X.

    x=0 is the start of the male knuckle / pin root.
    """
    r_shaft = p.pin_r + radius_offset
    r_neck = p.neck_r + radius_offset
    r_tip = p.tip_r + radius_offset
    x = 0.0
    st = [(x, r_shaft)]
    x = MALE_ROOT - min(1.20, MALE_ROOT * 0.40)
    st.append((x, r_shaft))
    x = MALE_ROOT
    st.append((x, r_neck))
    x = MALE_ROOT + GAP
    st.append((x, r_neck))
    x += p.mouth
    st.append((x, r_neck))
    x += p.flare_len
    st.append((x, r_shaft))
    if p.land_len > 1e-6:
        x += p.land_len
        st.append((x, r_shaft))
    x += p.taper_len
    st.append((x, r_tip))
    if extra_tip > 0:
        x += extra_tip
        st.append((x, r_tip))
    # Drop zero-length duplicates
    cleaned = [st[0]]
    for xi, ri in st[1:]:
        if abs(xi - cleaned[-1][0]) > 1e-7:
            cleaned.append((xi, ri))
        else:
            cleaned[-1] = (xi, ri)
    return cleaned


def offset_open_profile(stations: list[tuple[float, float]], dist: float) -> list[tuple[float, float]]:
    """Outward (+radius) offset of an open (x, r) meridian. This is a true
    normal offset, so a cone gets the labeled air gap rather than a smaller
    perpendicular distance than the radial step."""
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
        # Outward = farther from the pin axis (r = 0).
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
        n_a, t_a = segs[i][2], segs[i][3]
        n_b, t_b = segs[i + 1][2], segs[i + 1][3]
        out.append(offset_point(vertex, n_a, t_a, n_b, t_b))
    aN, bN, nN, tN = segs[-1]
    out.append(bN + nN * dist + tN * max(dist, 0.05))
    return [(float(pt[0]), float(max(pt[1], 0.08))) for pt in out]


def revolve_along_x(stations: list[tuple[float, float]]) -> Manifold:
    parts = []
    for (x0, r0), (x1, r1) in zip(stations, stations[1:]):
        if x1 - x0 <= 1e-7:
            continue
        parts.append(frustum_x(x0, x1, r0, r1))
    if not parts:
        raise RuntimeError("no pin solids")
    out = parts[0]
    for p in parts[1:]:
        out = out + p
    return to_manifold(out)


def z_axis_height(p: PinProfile) -> float:
    return p.pin_r + p.clearance + WALL


def chamfer_bottom_box(solid: Manifold, x0, x1, y0, y1, dist=CHAMFER) -> Manifold:
    """Cut a 45° chamfer along the bottom perimeter of an axis-aligned box."""
    # Four wedges: each is a triangular prism along one edge at z=0.
    cutters = []
    # Edge y=y0, inward +Y: region y < y0 + (dist-z)
    # Use a long 45° square rod centered on the edge, 2*dist on the diagonal.
    s = dist * 2.0
    # y = y0 edge
    rod = Manifold.cube((x1 - x0 + 2, s, s), False).rotate((45.0, 0.0, 0.0))
    # After 45° rot about X, a square at origin... easier: cube from
    # (x0, y0 - dist, -dist) rotated. Let's just use a triangle extrusion.

    def wedge(length, along="x"):
        # Right triangle in the cross section: (0,0), (dist,0), (0,dist)
        cs = CrossSection([[[0.0, 0.0], [dist, 0.0], [0.0, dist]]], FillRule.Positive)
        return cs.extrude(length)

    # y = y0 (inward +Y): triangle in YZ, extruded along X
    w = wedge(x1 - x0 + 0.2)
    # wedge is in XY (x=horiz dist, y=z height) extruded along Z... CrossSection is XY, extrude Z.
    # We want triangle in YZ, extruded along X.
    # Start: triangle in XY, extrude Z, then rotate.
    # triangle (y, z) = (0,0), (dist,0), (0,dist) → map x_cs=y, y_cs=z, then rotate to X extrusion.
    c = w.rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, 90.0))
    # After these rotations the extrusion should run along X and the triangle sit in YZ.
    # We'll place by bounding-box snap.
    cutters.append(("y0", c, x0 - 0.1, y0, 0.0, 1, 1))  # placeholder, we'll bbox-place below

    # Simpler placement: build triangle as a 2D CS in the YZ plane by rotating an extrusion.
    def yz_wedge(x_a, x_b, y_edge, y_sign, z_edge=0.0):
        # CS in XY: x=Y, y=Z, extrude then rotate to X
        poly = [[0.0, 0.0], [dist * y_sign, 0.0], [0.0, dist]]
        cs = CrossSection([poly], FillRule.Positive)
        body = cs.extrude((x_b - x_a) + 0.2)
        body = body.rotate((0.0, 90.0, 0.0)).rotate((0.0, 0.0, 90.0))
        # After rotate (0,90,0): (x,y,z)->(z,y,-x) wait this is getting messy.
        # Construct directly with a tiny cube? Use three points loft? 
        # Frustum trick: just use a cube rotated 45° about the edge.
        length = (x_b - x_a) + 0.4
        cube = Manifold.cube((length, dist * 1.42, dist * 1.42), True)
        cube = cube.rotate((45.0, 0.0, 0.0))
        # The cube is centered at origin, diamond in YZ. Shift so the lower-outward
        # corner sits at the edge, with half the diamond outside the part.
        # Center of the rotated square should be at (mid_x, y_edge, 0) and we
        # keep the half that cuts the inside corner.
        cube = cube.translate(((x_a + x_b) / 2.0, y_edge, 0.0))
        return cube

    def xz_wedge(y_a, y_b, x_edge, x_sign):
        length = (y_b - y_a) + 0.4
        cube = Manifold.cube((dist * 1.42, length, dist * 1.42), True)
        cube = cube.rotate((0.0, 45.0, 0.0))
        cube = cube.translate((x_edge, (y_a + y_b) / 2.0, 0.0))
        return cube

    cut = yz_wedge(x0, x1, y0, +1) + yz_wedge(x0, x1, y1, -1)
    cut = cut + xz_wedge(y0, y1, x0, +1) + xz_wedge(y0, y1, x1, -1)
    return to_manifold(solid - cut)


def make_coupon(spec: CouponSpec) -> dict:
    p = solve_profile(spec.diameter, spec.engagement, spec.angle_deg, spec.clearance)
    z_ax = z_axis_height(p)
    kn_half_y = z_ax  # knuckle extends ±z_ax in Y, 0..2*z_ax in Z
    kn_h = 2.0 * z_ax

    pin = revolve_along_x(pin_stations(p, radius_offset=0.0)).translate((0.0, 0.0, z_ax))
    # Socket is a true normal offset of the pin meridian, plus a little extra
    # length at the tip, so the labeled clearance is the actual air gap on
    # both the cylinder and the cone.
    cavity_profile = offset_open_profile(
        pin_stations(p, radius_offset=0.0, extra_tip=max(p.clearance, 0.20)),
        p.clearance,
    )
    cavity = revolve_along_x(cavity_profile).translate((0.0, 0.0, z_ax))

    x_fem0 = MALE_ROOT + GAP
    x_fem1 = x_fem0 + p.engagement + END_WALL
    x_male0 = 0.0
    x_male1 = MALE_ROOT

    # Knuckles (housings), flat on the bed.
    male_kn = box(x_male0, x_male1, -kn_half_y, kn_half_y, 0.0, kn_h)
    fem_kn = box(x_fem0, x_fem1, -kn_half_y, kn_half_y, 0.0, kn_h)

    # Leaves: 16 x 16 x 3.2 mm plates on the bed, on opposite sides of the axis.
    # Each leaf stays on its own side of the axial gap so it cannot overlap
    # the other knuckle. It extends outward along X for label area.
    def leaf_bounds(kn_x0, kn_x1, y_side, outward):
        if outward < 0:
            lx0, lx1 = kn_x1 - LEAF_X, kn_x1
        else:
            lx0, lx1 = kn_x0, kn_x0 + LEAF_X
        # Tiny Y overlap with this part's own knuckle for a solid union.
        if y_side > 0:
            ly0, ly1 = kn_half_y - 0.2, kn_half_y + LEAF_Y
        else:
            ly0, ly1 = -kn_half_y - LEAF_Y, -kn_half_y + 0.2
        return lx0, lx1, ly0, ly1

    ax0, ax1, ay0, ay1 = leaf_bounds(x_male0, x_male1, +1, -1)
    bx0, bx1, by0, by1 = leaf_bounds(x_fem0, x_fem1, -1, +1)
    male_leaf = box(ax0, ax1, ay0, ay1, 0.0, LEAF_THICK)
    fem_leaf = box(bx0, bx1, by0, by1, 0.0, LEAF_THICK)

    male = to_manifold(male_kn + male_leaf + pin)
    female = to_manifold((fem_kn + fem_leaf) - cavity)

    # Bottom chamfers on the leaf/knuckle boxes (not on the pin — it's above the bed).
    try:
        male = chamfer_bottom_box(male, min(ax0, x_male0), max(ax1, x_male1), min(ay0, -kn_half_y), max(ay1, kn_half_y))
        female = chamfer_bottom_box(female, min(bx0, x_fem0), max(bx1, x_fem1), min(by0, -kn_half_y), max(by1, kn_half_y))
    except Exception as exc:
        print(f"  chamfer skipped for {spec.coupon_id}: {exc}")

    # Engrave labels on the bed face of each leaf, mirrored.
    axc, ayc = 0.5 * (ax0 + ax1), 0.5 * (ay0 + ay1)
    bxc, byc = 0.5 * (bx0 + bx1), 0.5 * (by0 + by1)
    male = engrave_bottom(male, bottom_label(spec.short_label, TEXT_H), axc, ayc + 1.2)
    male = engrave_bottom(male, bottom_label(spec.series_label, TEXT_H2), axc, ayc - 2.2)
    female = engrave_bottom(female, bottom_label(spec.short_label, TEXT_H), bxc, byc - 1.2)
    female = engrave_bottom(female, bottom_label("PIP", TEXT_H2), bxc, byc + 2.2)

    inter = male ^ female
    inter_vol = 0.0 if inter.is_empty() else float(inter.volume())
    gap = float(male.min_gap(female, 2.0))

    info = {
        "coupon_id": spec.coupon_id,
        "series": spec.series,
        "title": spec.title,
        "short_label": spec.short_label,
        "diameter_mm": p.diameter,
        "engagement_mm": p.engagement,
        "overhang_deg_from_vertical": p.angle_deg,
        "clearance_per_side_mm": p.clearance,
        "neck_r_mm": p.neck_r,
        "tip_r_mm": p.tip_r,
        "mouth_mm": p.mouth,
        "flare_len_mm": p.flare_len,
        "land_len_mm": p.land_len,
        "taper_len_mm": p.taper_len,
        "profile_notes": p.notes,
        "z_axis_mm": z_ax,
        "knuckle_height_mm": kn_h,
        "intersection_volume_mm3": inter_vol,
        "intersects": inter_vol > 1e-6,
        "min_gap_mm": gap,
        "clearance_ok": (not inter_vol > 1e-6) and (gap + 1e-3 >= p.clearance * 0.75),
        "male_x0": ax0,
        "male_x1": max(ax1, x_male1),
        "fem_x0": min(bx0, x_fem0),
        "fem_x1": bx1,
        "y0": min(by0, -kn_half_y),
        "y1": max(ay1, kn_half_y),
    }
    return {"spec": spec, "profile": p, "male": male, "female": female, "info": info}


def coupon_catalog() -> list[CouponSpec]:
    A = "A overhang"
    B = "B clearance"
    C = "C diameter"
    D = "D length"
    return [
        CouponSpec("A-oh45", A, "45° overhang from vertical", "45°", "A  OH", angle_deg=45.0),
        CouponSpec("A-oh65", A, "65° overhang from vertical", "65°", "A  OH", angle_deg=65.0),
        CouponSpec("B-c020", B, "0.20 mm clearance per side", "0.20", "B  CLR", clearance=0.20),
        CouponSpec("B-c0175", B, "0.175 mm clearance per side", "0.175", "B  CLR", clearance=0.175),
        CouponSpec("B-c015", B, "0.15 mm clearance per side", "0.15", "B  CLR", clearance=0.15),
        CouponSpec("B-c0125", B, "0.125 mm clearance per side", "0.125", "B  CLR", clearance=0.125),
        CouponSpec("B-c010", B, "0.10 mm clearance per side", "0.10", "B  CLR", clearance=0.10),
        CouponSpec("C-d2", C, "2 mm pin diameter", "Ø2", "C  DIA", diameter=2.0),
        CouponSpec("C-d3", C, "3 mm pin diameter", "Ø3", "C  DIA", diameter=3.0),
        CouponSpec("C-d4", C, "4 mm pin diameter", "Ø4", "C  DIA", diameter=4.0),
        CouponSpec("C-d5", C, "5 mm pin diameter", "Ø5", "C  DIA", diameter=5.0),
        CouponSpec("C-d6", C, "6 mm pin diameter", "Ø6", "C  DIA", diameter=6.0),
        CouponSpec("D-l2", D, "2 mm pin engagement", "L2", "D  LEN", engagement=2.0),
        CouponSpec("D-l3", D, "3 mm pin engagement", "L3", "D  LEN", engagement=3.0),
        CouponSpec("D-l4", D, "4 mm pin engagement", "L4", "D  LEN", engagement=4.0),
        CouponSpec("D-l6", D, "6 mm pin engagement", "L6", "D  LEN", engagement=6.0),
        CouponSpec("D-l8", D, "8 mm pin engagement", "L8", "D  LEN", engagement=8.0),
    ]


def mesh_report(name: str, mesh: trimesh.Trimesh) -> dict:
    return {
        "name": name,
        "watertight": bool(mesh.is_watertight),
        "is_volume": bool(getattr(mesh, "is_volume", mesh.is_watertight)),
        "volume_mm3": float(mesh.volume) if mesh.is_watertight else None,
        "triangles": int(len(mesh.faces)),
        "extents_mm": [float(x) for x in mesh.extents],
        "bounds_min": [float(x) for x in mesh.bounds[0]],
        "bounds_max": [float(x) for x in mesh.bounds[1]],
    }


def export_stl(mesh: trimesh.Trimesh, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    mesh.export(path, file_type="stl")


def layout_plate(coupons: list[dict]) -> dict[str, trimesh.Trimesh]:
    """Place coupons in four rows (A, B, C, D) with a small gutter."""
    rows: dict[str, list[dict]] = {}
    order = []
    for c in coupons:
        s = c["spec"].series
        rows.setdefault(s, []).append(c)
        if s not in order:
            order.append(s)
    laid: dict[str, trimesh.Trimesh] = {}
    y = 0.0
    row_gap = 10.0
    col_gap = 8.0
    for s in order:
        x = 0.0
        row_height = 0.0
        for c in rows[s]:
            info = c["info"]
            # Shift so the coupon's min x,y land at (x, y)
            dx = x - info["male_x0"]
            dy = y - info["y0"]
            for half in ("male", "female"):
                mesh = c[f"{half}_mesh"].copy()
                mesh.apply_translation([dx, dy, 0.0])
                laid[f"{c['spec'].coupon_id}-{half}"] = mesh
            width = info["fem_x1"] - info["male_x0"]
            height = info["y1"] - info["y0"]
            x += width + col_gap
            row_height = max(row_height, height)
        y += row_height + row_gap
    return laid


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
            "Print-in-place pin test, Standard 0.20 mm. Print with engraved labels "
            "on the bed. No supports. Do not auto-arrange: each male/female pair is "
            "already in its assembled position and must stay together. A 0.20 mm "
            "elephant-foot compensation is recommended so the first layer does not "
            "close the clearance."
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
                    "<metadata name=\"Application\">PIP pin test</metadata>"
                    f"<metadata name=\"Title\">Print-in-Place Pin Test — Standard {LAYER_HEIGHT} mm</metadata>"
                    f"<metadata name=\"Description\">Recommended process: Bambu/Orca Standard, "
                    f"layer_height={LAYER_HEIGHT}, initial_layer_print_height={FIRST_LAYER}, "
                    "wall_loops=3, sparse_infill_density=15%, enable_support=0, "
                    "elephant_foot_compensation=0.20 mm. Print labels on the bed. "
                    "No supports. Do not auto-arrange; male/female pairs are pre-assembled.</metadata>"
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
# Preview — 2D only, no 3D mesh rendering (avoids stray triangle artifacts)
# ---------------------------------------------------------------------------

def _draw_angle_panel(ax, angle: float, title: str) -> None:
    """Side-view pin cone with overhang measured from vertical."""
    ax.set_facecolor("white")
    # Pin axis horizontal, cone flaring from a neck to diameter, then a tip.
    pin_r = 2.0
    neck_r = 1.2
    tan_a = math.tan(math.radians(angle))
    flare = (pin_r - neck_r) * tan_a
    taper = (pin_r - 0.5) * tan_a
    land = 1.2
    # z-up, x along axis. Axis at z=0 for the drawing, bed below.
    z_ax = 0.0
    x0 = 0.0
    x1 = x0 + 1.0          # neck
    x2 = x1 + flare        # flare to pin_r
    x3 = x2 + land
    x4 = x3 + taper
    # Outer pin silhouette (top and bottom)
    top = [(x0, neck_r), (x1, neck_r), (x2, pin_r), (x3, pin_r), (x4, 0.5)]
    bot = [(x4, -0.5), (x3, -pin_r), (x2, -pin_r), (x1, -neck_r), (x0, -neck_r)]
    pin_poly = top + bot
    # Socket around it with 0.20 clearance
    c = 0.20
    stop = [(x0, neck_r + c), (x1, neck_r + c), (x2, pin_r + c), (x3, pin_r + c), (x4, 0.5 + c), (x4 + 0.4, 0.5 + c)]
    sbot = [(x4 + 0.4, -0.5 - c), (x4, -0.5 - c), (x3, -pin_r - c), (x2, -pin_r - c), (x1, -neck_r - c), (x0, -neck_r - c)]
    # Housing
    hx0, hx1 = -0.3, x4 + 1.3
    hz0, hz1 = -pin_r - c - 1.4, pin_r + c + 1.4
    ax.add_patch(MplPolygon(
        [(hx0, hz0), (hx1, hz0), (hx1, hz1), (hx0, hz1)],
        closed=True, facecolor="#3B6FA0", edgecolor="#1f3d5c", lw=0.7, alpha=0.18, zorder=1,
    ))
    ax.add_patch(MplPolygon(
        stop + sbot, closed=True, facecolor="#D6E4F0", edgecolor="#1f3d5c", lw=0.6, alpha=0.95, zorder=2,
    ))
    ax.add_patch(MplPolygon(
        pin_poly, closed=True, facecolor="#E9C46A", edgecolor="#8a6a1f", lw=0.8, alpha=0.96, zorder=3,
    ))
    # Axis
    ax.plot([hx0, hx1], [0, 0], color="#444", lw=0.5, ls="--", zorder=4)
    # Vertical reference and overhang arc at the flare (bottom side, the printed overhang)
    # At the flare, the bottom edge goes from (x1, -neck_r) to (x2, -pin_r).
    # That edge's angle from vertical: the vertical down at (x1, -neck_r).
    vx, vz = x1, -neck_r
    ax.plot([vx, vx], [vz, vz - 2.4], color="#333", lw=0.6, zorder=5)
    ax.text(vx - 0.15, vz - 2.5, "vertical", ha="right", va="top", fontsize=7, color="#333")
    # Arc from vertical toward the cone edge
    # Edge angle from +X: atan2(dz, dx) ; from vertical (down, -Z): `angle`
    arc_r = 1.7
    arc = Arc((vx, vz), 2 * arc_r, 2 * arc_r, angle=0.0, theta1=270.0, theta2=270.0 + angle,
              color="#9b2226", lw=1.2, zorder=6)
    ax.add_patch(arc)
    mid = math.radians(270.0 + angle / 2.0)
    ax.text(
        vx + (arc_r + 0.35) * math.cos(mid),
        vz + (arc_r + 0.35) * math.sin(mid),
        f"{angle:g}° from vertical",
        color="#9b2226", fontsize=8, fontweight="bold", ha="left", va="center",
    )
    # Bed line
    bed = hz0 - 0.35
    ax.plot([hx0, hx1], [bed, bed], color="#222", lw=1.2, zorder=5)
    ax.text((hx0 + hx1) / 2, bed - 0.25, "bed", ha="center", va="top", fontsize=7, color="#222")
    ax.set_aspect("equal")
    pad = 0.8
    ax.set_xlim(hx0 - pad, hx1 + pad + 1.2)
    ax.set_ylim(bed - 1.1, hz1 + 0.6)
    ax.axis("off")
    ax.set_title(title, fontsize=11, color="#222", pad=6)


def _draw_plate(ax, coupons: list[dict], laid: dict[str, trimesh.Trimesh]) -> None:
    ax.set_facecolor("white")
    colors = {
        "A overhang": "#E9C46A",
        "B clearance": "#3B6FA0",
        "C diameter": "#2A9D8F",
        "D length": "#E76F51",
    }
    # Group laid meshes by coupon and draw bounding rectangles
    by_id: dict[str, list[trimesh.Trimesh]] = {}
    for name, mesh in laid.items():
        cid = name.rsplit("-", 1)[0]
        by_id.setdefault(cid, []).append(mesh)
    info = {c["spec"].coupon_id: c for c in coupons}
    for cid, meshes in by_id.items():
        mins = np.min([m.bounds[0] for m in meshes], axis=0)
        maxs = np.max([m.bounds[1] for m in meshes], axis=0)
        series = info[cid]["spec"].series
        rect = Rectangle(
            (mins[0], mins[1]),
            maxs[0] - mins[0],
            maxs[1] - mins[1],
            facecolor=colors[series],
            edgecolor="#222",
            lw=0.6,
            alpha=0.85,
            zorder=2,
        )
        ax.add_patch(rect)
        cx, cy = 0.5 * (mins[0] + maxs[0]), 0.5 * (mins[1] + maxs[1])
        ax.text(cx, cy, info[cid]["spec"].short_label, ha="center", va="center",
                fontsize=7, color="#111", zorder=3)
    # Row labels
    row_y: dict[str, list[float]] = {}
    for cid, meshes in by_id.items():
        series = info[cid]["spec"].series
        mins = np.min([m.bounds[0] for m in meshes], axis=0)
        maxs = np.max([m.bounds[1] for m in meshes], axis=0)
        row_y.setdefault(series, []).append(0.5 * (mins[1] + maxs[1]))
    x_left = min(m.bounds[0][0] for m in laid.values())
    for series, ys in row_y.items():
        ax.text(x_left - 3.0, float(np.mean(ys)), series, ha="right", va="center",
                fontsize=8, color="#222", fontweight="bold")
    ax.set_aspect("equal")
    ax.autoscale_view()
    x0, x1 = ax.get_xlim()
    y0, y1 = ax.get_ylim()
    ax.set_xlim(x0 - 18, x1 + 6)
    ax.set_ylim(y0 - 6, y1 + 6)
    ax.axis("off")
    ax.set_title("Plate layout  ·  labels face the bed  ·  do not auto-arrange", fontsize=11, color="#222", pad=6)
    # Legend
    handles = [Rectangle((0, 0), 1, 1, facecolor=c, edgecolor="#222") for c in colors.values()]
    ax.legend(handles, list(colors.keys()), loc="lower right", frameon=False, fontsize=7.5, ncol=2)


def render_preview(coupons: list[dict], laid: dict[str, trimesh.Trimesh], path: Path) -> tuple[int, int]:
    fig = plt.figure(figsize=(13.2, 16.4), dpi=160)
    fig.patch.set_facecolor("white")
    gs = fig.add_gridspec(4, 2, height_ratios=[0.42, 1.05, 1.35, 0.95], hspace=0.38, wspace=0.18,
                          left=0.07, right=0.97, top=0.93, bottom=0.04)

    ax_t = fig.add_subplot(gs[0, :])
    ax_t.set_facecolor("white")
    ax_t.axis("off")
    ax_t.set_xlim(0, 1)
    ax_t.set_ylim(0, 1)
    ax_t.text(0.0, 0.78, "Print-in-Place Pin Test", fontsize=20, fontweight="bold", color="#1a1a1a", va="top")
    ax_t.text(
        0.0, 0.42,
        "17 small hinge coupons on one plate  ·  Standard 0.20 mm  ·  no supports  ·  Elegoo PLA on the P1P or U1\n"
        "Hinge axis is horizontal (leaves flat on the bed). Overhang angles are measured from vertical,\n"
        "the usual 3D-printing / BOSL2 convention — not from the bed. “Pin height” here means pin diameter;\n"
        "“pin depth” means engagement length inside the socket. Clearance is per side (radial).",
        fontsize=9.5, color="#222", va="top", linespacing=1.45,
    )

    ax_a = fig.add_subplot(gs[1, 0])
    _draw_angle_panel(ax_a, 45.0, "Series A  ·  45° overhang from vertical")
    ax_b = fig.add_subplot(gs[1, 1])
    _draw_angle_panel(ax_b, 65.0, "Series A  ·  65° overhang from vertical")

    ax_p = fig.add_subplot(gs[2, :])
    _draw_plate(ax_p, coupons, laid)

    ax_n = fig.add_subplot(gs[3, :])
    ax_n.set_facecolor("#f7f7f5")
    ax_n.axis("off")
    ax_n.set_xlim(0, 1)
    ax_n.set_ylim(0, 1)
    ax_n.add_patch(FancyBboxPatch((0.01, 0.06), 0.98, 0.88, boxstyle="round,pad=0.012,rounding_size=0.02",
                                  facecolor="#f7f7f5", edgecolor="#cccccc", lw=0.6))
    ax_n.text(0.04, 0.84, "How to test", fontsize=12, fontweight="bold", color="#222", va="top")
    ax_n.text(
        0.04, 0.68,
        "1. Print labels-down, no supports, 0.20 mm Standard. Turn off auto-arrange so each pair stays assembled.\n"
        "2. After the plate cools, try each coupon by hand: a gentle twist to break it free, then swing the leaves.\n"
        "3. Score on the tally sheet: fused / tight / OK / loose, and wobble none / slight / lots.\n"
        "4. The “best” clearance is the tightest that breaks free cleanly and swings without crunching.\n"
        "5. A-oh45, B-c020, C-d4 and D-l6 are identical baseline copies (Ø4, L6, 45°, 0.20 mm) — use them as plate controls.",
        fontsize=8.7, color="#222", va="top", linespacing=1.5,
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=160, facecolor="white")
    plt.close(fig)
    from PIL import Image
    im = Image.open(path)
    return im.size


def write_readme(coupons: list[dict], plate_extents, preview_size) -> None:
    lines = []
    add = lines.append
    add("# Print-in-Place Pin Test")
    add("")
    add("Suggested calibration coupons for print-in-place (PIP) hinges. Built for Mattheus’s Bambu Lab P1P and Snapmaker U1, Elegoo PLA, **Standard 0.20 mm**. Seventeen small two-leaf hinges print already assembled, with no supports.")
    add("")
    add("Latest files: `pip-pin-test-plate.3mf` (the one to slice), `preview.png`, the per-coupon STLs in `stls/`, `results-tally.csv`, and `pip-pin-test.zip`.")
    add("")
    add("## What “height” and “depth” mean here")
    add("")
    add("- **Pin height** is interpreted as **pin diameter** (Ø). With the hinge axis horizontal, that diameter is also how large the joint is in Z, so it is the practical “minimum height” of a working pin.")
    add("- **Pin depth** is **engagement length**: how far the pin reaches into the female socket, measured along the hinge axis.")
    add("")
    add("## Overhang-angle convention")
    add("")
    add("Series A compares **45° and 65° overhangs measured from vertical** — the usual 3D-printing convention, and the same one BOSL2 uses for print-in-place cone hinges. 0° is a vertical wall; 90° is a horizontal ceiling. A 45° cone is the common starting point; a 65° cone is pointier and a steeper overhang. This is **not** the angle from the bed / horizontal. The P1P already clears overhang tests to 70°, so 65° is a fair, slightly aggressive pin tip.")
    add("")
    add("## Print orientation")
    add("")
    add("The hinge axis is **horizontal** (parallel to the bed) and the leaves lie flat. Snapmaker recommends this for pin strength: the layers run along the pin instead of across it, so opening the hinge does not peel layer bonds. It is also the orientation in which the cone tip is actually an overhang, which is what Series A is for. A vertical pin prints a rounder hole and can hold a tighter clearance (see the sources below), but it is weaker and would not test these overhangs.")
    add("")
    add("The pin sits in a housing, so the clearance is **off the first layer**. A 0.40 mm bottom chamfer on the housings and a 0.20 mm elephant-foot compensation in the slicer are still recommended so first-layer squish does not creep inward.")
    add("")
    add("## Baseline and the four series")
    add("")
    add("One-factor-at-a-time. The shared baseline is **Ø4 mm, 6 mm engagement, 45° from vertical, 0.20 mm clearance per side**.")
    add("")
    add("| Series | What changes | Coupons | Why these values |")
    add("| --- | --- | --- | --- |")
    add("| A  overhang | Cone tip 45° vs 65° from vertical | `A-oh45`, `A-oh65` | BOSL2’s default PIP cone is 45° from vertical; 65° is a steeper, pointier cone within the P1P’s 70° overhang range. |")
    add("| B  clearance | 0.20, 0.175, 0.15, 0.125, 0.10 mm **per side** (radial) | `B-c020` … `B-c010` | Snapmaker’s PIP sweet spot is a 0.2–0.3 mm gap; well-tuned Bambu users often report 0.15–0.20 mm; 0.10 mm is the tight end of popular MakerWorld / Printables PIP tolerance tests. |")
    add("| C  diameter (“height”) | Ø 2, 3, 4, 5, 6 mm at 0.20 mm clearance | `C-d2` … `C-d6` | Published guidance clusters at 4–6 mm as reliable; 2–3 mm check the minimum that still works. |")
    add("| D  engagement (“depth”) | 2, 3, 4, 6, 8 mm at Ø4 and 45° | `D-l2` … `D-l8` | A common published rule of thumb is **at least 1.5× the pin diameter** (6 mm for a 4 mm pin). The sweep brackets that number so you can feel it yourself. |")
    add("")
    add("`A-oh45`, `B-c020`, `C-d4` and `D-l6` are identical baseline copies. Use them as plate-to-plate controls, or just score one of them.")
    add("")
    add("Clearance is **per side** (the radial gap around the pin). A 0.20 mm clearance on a 4 mm pin means a 4.40 mm bore (0.40 mm on the diameter). The same gap is applied along the cone and as extra room at the tip. The two knuckle faces are held 0.40 mm apart so the leaves do not fuse, independent of the pin clearance being tested.")
    add("")
    add("Each pin is a captured head: a narrower neck, a flare at the test overhang angle (this is the printed overhang), an optional land, then a taper to a blunt tip. Leaf B’s socket is the same shape plus clearance, closed at the end, so the pin cannot pull out.")
    add("")
    add("## How to print")
    add("")
    add("1. Open `pip-pin-test-plate.3mf` in Bambu Studio or Snapmaker Orca.")
    add("2. Set **Standard 0.20 mm**. The 3MF carries that as metadata; if the slicer opens only the shapes, pick the 0.20 Standard preset yourself (3 walls, 15% infill, no supports).")
    add("3. **Do not auto-arrange.** Each male/female pair is already in its assembled print-in-place position. If you spread the parts apart, the hinges will not be captured.")
    add("4. Print with the engraved labels on the bed. The labels are mirrored so they read correctly on the underside.")
    add("5. Turn supports off. Enable about **0.20 mm elephant-foot compensation** if it is not already on.")
    add("6. Use the same Elegoo PLA and the same 0.20 mm profile you will use for real PIP parts. Dry filament helps these tight gaps.")
    add("")
    add("## How to test")
    add("")
    add("After the plate cools, work one coupon at a time and write the result on `results-tally.csv` (or the printed sheet):")
    add("")
    add("1. **Break-free.** A gentle twist or flex should free the joint. Note whether it popped free, needed real force, or stayed fused. Do not pry with tools on the first try — that can break a 2 mm pin and hide a fused result.")
    add("2. **Swing.** Rotate the leaves through a full motion a few times. Feel for crunching (overhang droop or leftover strings) versus a smooth action.")
    add("3. **Wobble.** Hold one leaf and wiggle the other around the axis and along it. Score none / slight / lots.")
    add("4. **Pick a working set.** The tightest clearance that breaks free and swings cleanly is your number for this filament and 0.20 mm profile. For diameter and length, prefer the smallest pin that feels solid, and the shortest engagement that does not wobble more than you like. If 65° tips look ragged or lock the joint, stick to 45°.")
    add("")
    add("## Sources (what other people recommend)")
    add("")
    add("These are starting points, not a promise that one number will work on every printer. This plate is how you test them for yourself.")
    add("")
    add("- **Snapmaker, “3D Printed Hinges” (10 Jun 2026):** 0.2–0.3 mm gap between pin and barrel on a well-calibrated FDM printer; 0.2 mm should be tight and smooth. Print the hinge flat so layers run along the pin; a vertical hinge is weak across layer bonds. Elephant’s foot is the usual reason the bottom of a hinge fuses. <https://blog.snapmaker.com/blog/3d-printed-hinges/>")
    add("- **Prusa Knowledge Base, “Modeling with 3D printing in mind”:** no universal tolerance; an initial good measurement for movable parts such as a hinge is **at least 0.3 mm**. FDM overhangs cleanly in about the 45–60° range (from vertical). <https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135>")
    add("- **BOSL2 `knuckle_hinge()`, print-in-place cones:** default cone is **45° measured from the vertical** (the overhang angle). A larger angle is a pointier cone, harder to print, and leaves a smaller clearance for the same gap value. Default gap is 0.2. Axis is modeled parallel to the bed, leaves flat. <https://github.com/BelfrySCAD/BOSL2/wiki/hinges.scad>")
    add("- **Maker’s Muse, “Incredibly Handy 3D Printed Hinges!”** (YouTube): for a bridged print-in-place butt hinge, Angus offsets faces by **0.3 mm** on a decent 0.4 mm-nozzle printer; he likes a flat pin bottom to help the bridge, and a teardrop bore with about a **70°** overhang. Plastic pins need to be fairly chunky for strength and will be sloppier than a metal pin. <https://www.youtube.com/watch?v=fbY7xHGaeNM>")
    add("- **MakerWorld / Printables, Windrose “Print in Place Tolerance Test”:** a widely used PIP hinge clearance comb from about **0.10 to 0.45 mm**. Bambu forum users often report 0.15–0.20 mm working on tuned X1/P1/A1 machines. <https://makerworld.com/en/models/388977-print-in-place-tolerance-test> · <https://www.printables.com/model/815843-print-in-place-tolerance-test> · <https://forum.bambulab.com/t/print-in-place-hinge-tolerances/111715>")
    add("- **“How to Design Print-in-Place Hinges”, 3D Printer Stuff:** start around 0.3 mm **per side**; recommended pin diameter **4–6 mm**; pin length **at least 1.5× diameter** (a 5 mm pin at least 7.5 mm long) to limit wobble. That length rule is written for a cylindrical pin, often standing up; it is the published number this Series D is built around, not a guarantee for a horizontal cone pin. <https://www.3dprinterstuff.com/workshop/design-print-in-place-hinges-that-work>")
    add("- **Bambu community rule of thumb (r/BambuLab):** at least 0.2 mm between moving parts, 0.3 mm under bridges, and stay near 45° for internal overhangs. <https://www.reddit.com/r/BambuLab/comments/1ajzww6/tips_for_designing_printinplace_parts/>")
    add("- **Research (Procedia CIRP, 2023):** print-in-place hinges aligned with the Z axis can hold tighter critical clearances and show less scatter than hinges printed with the axis in the XY plane. That is the tradeoff against the strength argument for a flat hinge. <https://doi.org/10.1016/j.procir.2023.08.024>")
    add("")
    add("I looked for a CNC Kitchen or Teaching Tech video that states a best PIP pin length. I did not find a dedicated recommendation to cite, so Series D is built around the 1.5×-diameter rule above rather than a CNC Kitchen number.")
    add("")
    add("## Coupon list")
    add("")
    add("| File | Series | Ø mm | L mm | Overhang (from vert.) | Clearance / side | Notes |")
    add("| --- | --- | --- | --- | --- | --- | --- |")
    for c in coupons:
        i = c["info"]
        note = i["profile_notes"] or "—"
        add(
            f"| `{c['spec'].coupon_id}` | {i['series']} | {i['diameter_mm']:g} | {i['engagement_mm']:g} | "
            f"{i['overhang_deg_from_vertical']:g}° | {i['clearance_per_side_mm']:g} mm | {note} |"
        )
    add("")
    add("Per-coupon STLs are in `stls/` as a `*-male.stl` / `*-female.stl` pair, already in the assembled position. Import both and do not auto-arrange, or just use the plate 3MF.")
    add("")
    add("## Caveats")
    add("")
    add("- 0.10–0.125 mm is tight for FDM at 0.20 mm layer height. If those coupons fuse, that is a useful result, not a failed plate. Try 0.15–0.20 mm on real parts, or reprint Series B after flow / elephant-foot is tightened up.")
    add("- A 2 mm pin has thin walls around a 0.20 mm gap and can snap if you force it. Treat fused C-d2 coupons gently.")
    add("- Short engagement (L2, and sometimes L3) uses a truncated, blunter head so the 4 mm pin still fits in the short socket. That changes the shape slightly, which is called out in the table.")
    add("- Horizontal pins are slightly faceted by layer lines, so clearance is not a perfect circle. That is expected.")
    add("- Published “per side” vs “total gap” language is inconsistent across blogs. Every number on this plate is **per side**.")
    add("- The 3MF stores the 0.20 mm setting as metadata. If Bambu Studio opens it as only the shapes, pick Standard 0.20 yourself.")
    add("")
    (OUT / "README.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def write_tally(coupons: list[dict]) -> None:
    path = OUT / "results-tally.csv"
    fields = [
        "coupon_id", "series", "diameter_mm", "engagement_mm",
        "overhang_deg_from_vertical", "clearance_per_side_mm",
        "broke_free", "break_free_force", "swing", "wobble",
        "printer", "filament", "date", "notes",
    ]
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for c in coupons:
            i = c["info"]
            w.writerow({
                "coupon_id": i["coupon_id"],
                "series": i["series"],
                "diameter_mm": i["diameter_mm"],
                "engagement_mm": i["engagement_mm"],
                "overhang_deg_from_vertical": i["overhang_deg_from_vertical"],
                "clearance_per_side_mm": i["clearance_per_side_mm"],
                "broke_free": "",          # Y / N
                "break_free_force": "",    # fused / hard / medium / easy
                "swing": "",               # crunchy / ok / smooth
                "wobble": "",              # none / slight / lots
                "printer": "",             # P1P / U1
                "filament": "Elegoo PLA",
                "date": "",
                "notes": "",
            })
    # A printable markdown sheet too
    md = [
        "# PIP pin test — results tally",
        "",
        "Printer: ________    Filament: Elegoo PLA ________    Date: ________    Layer height: 0.20 mm",
        "",
        "Break-free force: fused / hard / medium / easy.  Swing: crunchy / ok / smooth.  Wobble: none / slight / lots.",
        "",
        "| Coupon | Series | Ø | L | Angle | Clr / side | Broke free? | Force | Swing | Wobble | Notes |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for c in coupons:
        i = c["info"]
        md.append(
            f"| {i['coupon_id']} | {i['series']} | {i['diameter_mm']:g} | {i['engagement_mm']:g} | "
            f"{i['overhang_deg_from_vertical']:g}° | {i['clearance_per_side_mm']:g} |  |  |  |  |  |"
        )
    md += [
        "",
        "Working set I will use:  clearance ______ mm/side    diameter Ø ______    engagement L ______    overhang ______ °",
        "",
    ]
    (OUT / "results-tally.md").write_text("\n".join(md), encoding="utf-8")


def main() -> None:
    stl_dir = OUT / "stls"
    stl_dir.mkdir(parents=True, exist_ok=True)
    coupons = []
    reports = []
    failures = []
    for spec in coupon_catalog():
        print(f"Building {spec.coupon_id} …")
        built = make_coupon(spec)
        male = manifold_to_trimesh(built["male"])
        female = manifold_to_trimesh(built["female"])
        built["male_mesh"] = male
        built["female_mesh"] = female
        mr = mesh_report(f"{spec.coupon_id}-male", male)
        fr = mesh_report(f"{spec.coupon_id}-female", female)
        reports.extend([mr, fr])
        if built["info"]["intersects"] or not mr["watertight"] or not fr["watertight"]:
            failures.append({
                "coupon": spec.coupon_id,
                "intersects": built["info"]["intersects"],
                "intersection_volume_mm3": built["info"]["intersection_volume_mm3"],
                "min_gap_mm": built["info"]["min_gap_mm"],
                "male_watertight": mr["watertight"],
                "female_watertight": fr["watertight"],
            })
        export_stl(male, stl_dir / f"{spec.coupon_id}-male.stl")
        export_stl(female, stl_dir / f"{spec.coupon_id}-female.stl")
        print(
            f"  gap={built['info']['min_gap_mm']:.3f} mm  "
            f"clr={spec.clearance:.3f}  inter={built['info']['intersection_volume_mm3']:.4f}  "
            f"wt={mr['watertight'] and fr['watertight']}  {built['info']['profile_notes']}"
        )
        coupons.append(built)

    if failures:
        print("FAILURES:")
        print(json.dumps(failures, indent=2))
        raise SystemExit("Mesh or clearance checks failed")

    laid = layout_plate(coupons)
    write_3mf(laid, OUT / "pip-pin-test-plate.3mf")
    print("wrote plate 3mf")

    # A non-union visual plate STL is skipped on purpose: a single merged STL
    # can be treated as one solid by some slicers and would fuse the hinges.

    w, h = render_preview(coupons, laid, OUT / "preview.png")
    print(f"wrote preview {w}x{h}")

    xs, ys = [], []
    for m in laid.values():
        xs.extend([m.bounds[0][0], m.bounds[1][0]])
        ys.extend([m.bounds[0][1], m.bounds[1][1]])
    plate_extents = [min(xs), min(ys), max(xs), max(ys)]
    write_readme(coupons, plate_extents, (w, h))
    write_tally(coupons)

    report = {
        "name": "Print-in-Place Pin Test",
        "layer_height_mm": LAYER_HEIGHT,
        "orientation": "hinge axis horizontal, leaves flat on the bed",
        "angle_convention": "overhang degrees from vertical (BOSL2 / 3D-printing convention)",
        "pin_height_means": "pin diameter",
        "pin_depth_means": "axial engagement length inside the female socket",
        "baseline": {
            "diameter_mm": BASELINE_D,
            "engagement_mm": BASELINE_L,
            "overhang_deg_from_vertical": BASELINE_ANG,
            "clearance_per_side_mm": BASELINE_CLR,
        },
        "plate_extents_mm": plate_extents,
        "preview_px": [w, h],
        "coupons": [c["info"] for c in coupons],
        "meshes": reports,
    }
    (OUT / "fit-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print("wrote fit-report.json")

    zip_path = OUT / "pip-pin-test.zip"
    include = [
        "generate.py",
        "README.md",
        "results-tally.csv",
        "results-tally.md",
        "print-settings-standard-0.20.json",
        "preview.png",
        "pip-pin-test-plate.3mf",
        "fit-report.json",
    ]
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for name in include:
            zf.write(OUT / name, arcname=name)
        for p in sorted((OUT / "stls").glob("*.stl")):
            zf.write(p, arcname=f"stls/{p.name}")
    print("wrote", zip_path, "bytes", zip_path.stat().st_size)


if __name__ == "__main__":
    main()
