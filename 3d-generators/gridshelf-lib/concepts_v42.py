"""Six lightened standard-leg_100 concepts for visual comparison (v4.2 exploration).
Does not change default build.py / designer output.
"""
import os, json, math
import numpy as np
from pathlib import Path
from manifold3d import Manifold, CrossSection, FillRule
from scipy.spatial import Voronoi
from PIL import Image, ImageDraw, ImageFont

import build as B
from render_core import render

OUT = Path(__file__).resolve().parent / "Previews" / "concepts"
STL_OUT = Path(__file__).resolve().parent / "concepts_out"
OUT.mkdir(parents=True, exist_ok=True)
STL_OUT.mkdir(parents=True, exist_ok=True)

PLA = 1.24          # g/cm^3, Bambu PLA Basic
WALL = 2.6          # side-rail / outer wall (mm), >= 2.4
STRUT = 2.4         # min web between cutouts (mm)
END = 10.0          # solid column at each end, in addition to the pegs (mm)
H = 100.0
ORANGE = np.array([225, 140, 50], float)
INNER = np.array([110, 68, 32], float)   # cutaway cavity
BED = np.array([90, 90, 100], float)

def fy():
    return B.HOLE_REF / 2 - B.PEG_FLAT_CLR

def col_box():
    y0, y1 = -fy(), -fy() + B.COL
    x0, x1 = -B.COL / 2, B.COL / 2
    z0, z1 = B.PEG_LEN, B.PEG_LEN + H
    return x0, x1, y0, y1, z0, z1

def cut_span():
    x0, x1, y0, y1, z0, z1 = col_box()
    return x0 + WALL, x1 - WALL, z0 + END, z1 - END   # inner x,z window for through-cuts

def ccw(poly):
    p = np.asarray(poly, float)
    if ((p[0] - p[-1]) ** 2).sum() < 1e-16:
        p = p[:-1]
    c = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1])
    if c < 0:
        p = p[::-1].copy()
    return p

def cs_of(poly):
    p = ccw(poly)
    return CrossSection([p.tolist()], FillRule.NonZero)

def inset_polys(poly, d):
    cs = cs_of(poly).offset(-float(d))
    if cs.is_empty() or cs.area() <= 0.5:
        return []
    return [np.array(g, float) for g in cs.to_polygons() if len(g) >= 3]

def prism_y(poly_xz, y0, y1):
    """Extrude an XZ polygon through Y (bed face to top face as printed)."""
    p = ccw(poly_xz)
    cs = CrossSection([p.tolist()], FillRule.NonZero)
    m = cs.extrude(y1 - y0 + 2.0).translate((0, 0, y0 - 1.0))
    # (x, z_up, y_ext) -> (x, y_ext, z_up)
    return m.rotate((-90, 0, 0)).mirror((0, 0, 1))

def union(ms):
    ms = [m for m in ms if m is not None]
    if not ms:
        return None
    return B.union(ms)

def solid_leg():
    return B.leg(H, B.FIT[B.FIT_DEFAULT], corner=False, base=False)

# ---------------------------------------------------------------------- 1 enclosed diamond channel
def cavity_diamond(z_a, z_b):
    x0, x1, y0, y1, _, _ = col_box()
    cx, cy = 0.0, 0.5 * (y0 + y1)
    hx = (x1 - x0) / 2 - WALL          # 6.4
    hy = (y1 - y0) / 2 - WALL
    # diamond, points on +/-x and +/-y (45 deg roof and floor as printed)
    poly = [(cx + hx, cy), (cx, cy + hy), (cx - hx, cy), (cx, cy - hy)]
    # CrossSection in XY (already the cavity cross-section), extrude along Z
    cs = cs_of([(p[0], p[1]) for p in poly])
    # slightly shorter than [z_a,z_b] is already the solid-end span
    return cs.extrude(z_b - z_a).translate((0, 0, z_a))

def concept_enclosed():
    x0, x1, y0, y1, z0, z1 = col_box()
    cav = cavity_diamond(z0 + END, z1 - END)
    return solid_leg() - cav

# ---------------------------------------------------------------------- 2 warren truss
def concept_warren():
    xi0, xi1, zi0, zi1 = cut_span()
    y0, y1 = col_box()[2], col_box()[3]
    L = zi1 - zi0
    n_bay = 5
    P = L / n_bay
    # top rail x = xi1, bottom x = xi0; alternating mid nodes
    top = np.array([[xi1, zi0 + i * P] for i in range(n_bay + 1)])
    bot = np.array([[xi0, zi0 + (i + 0.5) * P] for i in range(n_bay)])
    # also close ends with nodes at bottom corners so end triangles don't leave big openings at the ends
    bot_full = np.vstack([[[xi0, zi0]], bot, [[xi0, zi1]]])
    tris = []
    # downward triangles: top[i], top[i+1], bot_full[i+1]  (bot_full has n_bay+2 pts)
    # Warren: for i in 0..n_bay-1:
    #   tri (top[i], top[i+1], bot[i])
    # plus the two end "half" triangles (top[0], bot_full[0], bot[0]) and (top[-1], bot[-1], bot_full[-1])
    for i in range(n_bay):
        tris.append([top[i], top[i + 1], bot[i]])
    # lower triangles between bot nodes and the top node they share
    # (bot[i], bot[i+1], top[i+1]) for i = 0..n_bay-2, plus ends:
    # (bot_full[0]=end, bot[0], top[0]) and (bot[-1], bot_full[-1], top[-1])
    tris.append([np.array([xi0, zi0]), bot[0], top[0]])
    for i in range(n_bay - 1):
        tris.append([bot[i], bot[i + 1], top[i + 1]])
    tris.append([bot[-1], np.array([xi0, zi1]), top[-1]])
    cutters = []
    for t in tris:
        poly = [(float(p[0]), float(p[1])) for p in t]
        for q in inset_polys(poly, STRUT / 2):
            cutters.append(prism_y(q, y0, y1))
    return solid_leg() - union(cutters)

# ---------------------------------------------------------------------- 3 oval windows
def concept_ovals():
    xi0, xi1, zi0, zi1 = cut_span()
    y0, y1 = col_box()[2], col_box()[3]
    W = xi1 - xi0
    L = zi1 - zi0
    n = 6
    # side clearance already in window; gap between ovals = STRUT
    rx = W / 2 - 0.15
    # n * 2 rz + (n+1) * 0?  we want strut between and no extra at ends beyond the window
    # place n ovals with strut gaps: n*2*rz + (n-1)*STRUT = L, ends flush to window? leave STRUT/2 at ends
    # n*2*rz + (n+1)*STRUT = L  -> 2 rz = (L - (n+1)*STRUT)/n
    rz = (L - (n + 1) * STRUT) / (2 * n)
    cx = 0.5 * (xi0 + xi1)
    cutters = []
    for i in range(n):
        cz = zi0 + STRUT + rz + i * (2 * rz + STRUT)
        a = np.linspace(0, 2 * np.pi, 48, endpoint=False)
        poly = np.column_stack([cx + rx * np.cos(a), cz + rz * np.sin(a)])
        cutters.append(prism_y(poly, y0, y1))
    return solid_leg() - union(cutters)

# ---------------------------------------------------------------------- 4 waisted arch (bone silhouette + long arch slot)
def width_at(z, z0, z1, w_end, w_mid):
    if z <= z0 or z >= z1:
        return w_end
    t = (z - z0) / (z1 - z0)
    s = 0.5 * (1 - np.cos(2 * math.pi * t))  # 0 at ends, 1 at mid
    return w_end + (w_mid - w_end) * s

def concept_waisted_arch():
    x0, x1, y0, y1, z0, z1 = col_box()
    zi0, zi1 = z0 + END, z1 - END
    w_end, w_mid = B.COL, 14.0
    # loft the column with a cosine waist on X only; bed face (y=y0) stays flat and full length
    zs = np.linspace(z0, z1, 33)
    slices = []
    ch = B.COL_CH
    s = B.SHOULDER / 2
    cb = B.COL_CB
    for z in zs:
        w = width_at(z, zi0, zi1, w_end, w_mid)
        xa, xb = -w / 2, w / 2
        # shoulder only at the very ends
        if z <= z0 + ch + 1e-6:
            # near bottom shoulder: interpolate from shoulder to full (handled by later union with solid? )
            xa, xb = xa, xb
        slices.append((z, xa, xb))
    # pairwise hull of profiles
    parts = []
    e = 0.02
    # bottom shoulder of the solid leg: keep the standard shoulder by building the waisted mid and
    # using the normal shoulder ends from a solid column's end caps. Easier: start from solid and
    # subtract two side "cheeks" that carve the waist, then subtract the arch slot.
    # Cheeks: for each z, remove x < -w(z)/2 and x > w(z)/2, for y in [y0-1, y1+1].
    # Build a cheek as a loft of rectangles outside the waist.
    def cheek(side):
        # side = -1 (left, x negative) or +1
        pts_lofts = []
        secs = []
        for z, xa, xb in slices:
            if side < 0:
                # box x from -30 to xa, y from y0-1 to y1+1
                secs.append(np.array([
                    [-30, y0 - 1, z], [xa, y0 - 1, z], [xa, y1 + 1, z], [-30, y1 + 1, z],
                ]))
            else:
                secs.append(np.array([
                    [xb, y0 - 1, z], [30, y0 - 1, z], [30, y1 + 1, z], [xb, y1 + 1, z],
                ]))
        hs = []
        for i in range(len(secs) - 1):
            hs.append(Manifold.hull_points(np.vstack([secs[i], secs[i + 1]])))
        return union(hs)
    m = solid_leg() - cheek(-1) - cheek(+1)
    # long stadium / arch slot, width tracks the waist so side walls stay >= STRUT
    # slot half-width at mid: w_mid/2 - STRUT, slot ends with semicircles
    # Build as CS in XZ, but width varies... approximate with a stadium of constant width
    # based on the *minimum* waist so walls stay >= STRUT everywhere.
    slot_rx = w_mid / 2 - STRUT          # 4.6
    # length: zi0+STRUT+slot_rx  to zi1-STRUT-slot_rx, stadium
    za = zi0 + STRUT + slot_rx
    zb = zi1 - STRUT - slot_rx
    # stadium: rectangle + two caps. CS:
    a = np.linspace(math.pi / 2, 3 * math.pi / 2, 20)
    cap_a = np.column_stack([slot_rx * np.cos(a), za + slot_rx * np.sin(a)])  # left cap? 
    # better: centerline from za to zb, caps at za and zb
    ang1 = np.linspace(math.pi, 2 * math.pi, 18)  # bottom cap at za? z is "vertical" in the face
    # rectangle ( -rx, za) to (rx, zb) with semicircles at z=za (toward -z) and z=zb (toward +z)
    # semicircle at za: z = za + rx*sin, but sin from pi to 2pi -> sin negative, z < za. 
    # Use: cap at za: angles pi..2pi in (x,z-za)/rx ; cap at zb: 0..pi
    a0 = np.linspace(math.pi, 2 * math.pi, 20)
    cap0 = np.column_stack([slot_rx * np.cos(a0), za + slot_rx * np.sin(a0)])
    a1 = np.linspace(0, math.pi, 20)
    cap1 = np.column_stack([slot_rx * np.cos(a1), zb + slot_rx * np.sin(a1)])
    poly = np.vstack([cap0, cap1])
    m = m - prism_y(poly, y0, y1)
    return m

# ---------------------------------------------------------------------- 5 voronoi
def concept_voronoi():
    xi0, xi1, zi0, zi1 = cut_span()
    y0, y1 = col_box()[2], col_box()[3]
    rng = np.random.default_rng(42)
    nx, nz = 2, 8
    # jittered grid, keep a margin so cells don't smear the frame
    pad = STRUT / 2 + 0.2
    xs = np.linspace(xi0 + pad, xi1 - pad, nx)
    zs = np.linspace(zi0 + pad, zi1 - pad, nz)
    dx = (xs[1] - xs[0]) if nx > 1 else (xi1 - xi0)
    dz = (zs[1] - zs[0]) if nz > 1 else (zi1 - zi0)
    # stagger odd rows like a honeycomb for nicer cells
    pts = []
    for j, z in enumerate(zs):
        off = 0.5 * dx if (j % 2) else 0.0
        for x in xs:
            xx = x + off
            if xx < xi0 + pad or xx > xi1 - pad:
                # wrap/skip if stagger pushed it out; clamp slightly inward
                xx = np.clip(xx, xi0 + pad, xi1 - pad)
            pts.append([
                xx + 0.28 * dx * (rng.random() * 2 - 1),
                z + 0.28 * dz * (rng.random() * 2 - 1),
            ])
    pts = np.array(pts)
    # far sentinel points so every interior region is finite
    pad_far = 400.0
    extra = np.array([
        [xi0 - pad_far, zi0 - pad_far], [xi1 + pad_far, zi0 - pad_far],
        [xi0 - pad_far, zi1 + pad_far], [xi1 + pad_far, zi1 + pad_far],
        [(xi0 + xi1) / 2, zi0 - pad_far], [(xi0 + xi1) / 2, zi1 + pad_far],
        [xi0 - pad_far, (zi0 + zi1) / 2], [xi1 + pad_far, (zi0 + zi1) / 2],
    ])
    vor = Voronoi(np.vstack([pts, extra]))
    frame = cs_of([(xi0, zi0), (xi1, zi0), (xi1, zi1), (xi0, zi1)])
    cutters = []
    for i in range(len(pts)):
        region_idx = vor.point_region[i]
        verts = vor.regions[region_idx]
        if not verts or -1 in verts:
            continue
        poly = vor.vertices[verts]
        cell = cs_of(poly) ^ frame if False else (cs_of(poly) - (cs_of(poly) - frame) if False else None)
        # intersect with frame
        cell = _cs_and(cs_of(poly), frame)
        if cell is None or cell.is_empty() or cell.area() < 8:
            continue
        # inset, then a tiny out-in to fillet corners and avoid sliver failures
        inset = cell.offset(-STRUT / 2)
        if inset.is_empty() or inset.area() < 6:
            continue
        inset = inset.offset(-0.35).offset(0.35)
        if inset.is_empty() or inset.area() < 4:
            continue
        for g in inset.to_polygons():
            if len(g) >= 3 and cs_of(g).area() >= 4:
                cutters.append(prism_y(g, y0, y1))
    return solid_leg() - union(cutters)

def _cs_and(a, b):
    # intersect: a - (a - b)
    try:
        return a - (a - b)
    except Exception:
        from manifold3d import OpType
        return CrossSection.batch_boolean([a, b], OpType.Intersect)

# ---------------------------------------------------------------------- 6 honeycomb (single column of hex windows — readable, 2.4 mm webs)
def hex_poly(cx, cz, R):
    # pointy-top hex, circumradius R (vertex-to-center)
    ang = np.pi / 2 + np.arange(6) * np.pi / 3
    return np.column_stack([cx + R * np.cos(ang), cz + R * np.sin(ang)])

def concept_honeycomb():
    xi0, xi1, zi0, zi1 = cut_span()
    y0, y1 = col_box()[2], col_box()[3]
    W, L = xi1 - xi0, zi1 - zi0
    # 1 column of pointy-top hexes, flat-to-flat in X = W (touches the inner frame)
    # After inset of STRUT/2 the remaining side rails of the *column* are WALL, and
    # the web between hexes is STRUT. So the *grid* circumradius is sized from the
    # un-inset hex that would share edges, then we inset.
    # Use inset approach: place hexes with circumradius such that a STRUT gap remains.
    # Horizontal: we want the inset hex to leave WALL rails (already the frame).
    # So the cutout's max |x| <= W/2, i.e. after inset, apothem_x or vertex_x <= W/2.
    # Pointy-top: vertices at left/right are at x = ±R * cos(30)? pointy-top vertices
    # at 90, 150, 210, 270, 330, 30 deg. Left/right vertices at 30 and 150: x = ±R*cos(30)= ±R*√3/2.
    # So half-width = (√3/2) R = apothem. Cutout half-width = (√3/2) R_cut <= W/2,
    # R_cut = W/√3.
    R_cut = W / math.sqrt(3)
    # vertical: hex height = 2 R_cut (point to point). Pitch between centers so the
    # remaining web at the vertices is STRUT: center distance = 2 R_cut + STRUT? 
    # Adjacent pointy-top hexes vertically share... the neighbor is at dz = 1.5 * R_grid
    # where R_grid is the un-inset hex. Easier: dz such that the gap between the
    # bottom vertex of one cutout and the top vertex of the next is STRUT.
    # Point-to-point height of cutout = 2 R_cut, so dz = 2 R_cut + STRUT.
    # That leaves a long strut (not a honeycomb stagger). For a chain of hexes
    # that's correct for 1 column: they sit vertex-to-vertex with a STRUT gap.
    # For a tighter honeycomb look with flats closer: actually 1-column pointy-top
    # neighbors along z are vertex-to-vertex. Yes dz = 2*R_cut + STRUT.
    # That can be a large gap visually if R_cut is ~7.4 and STRUT=2.4, dz=17.2,
    # along L=80: 80/17.2≈4.65, so 4 hexes with leftover. Let's compute n to fill evenly.
    n = 5
    # fit n hexes: n * 2 R_cut + (n+1)*STRUT = L  -> 2 R_cut = (L-(n+1)*STRUT)/n
    # but also R_cut limited by width. Take the min, then center the row.
    R_from_len = (L - (n + 1) * STRUT) / (2 * n)
    R_from_w = W / math.sqrt(3)
    # We want both: if R_from_len < R_from_w, hexes don't reach the side frame (thicker rails, ok).
    # if R_from_len > R_from_w, they'd overflow the frame — then use R_from_w and distribute leftover as end pads.
    R_cut = min(R_from_len, R_from_w)
    pitch = 2 * R_cut + STRUT
    total = n * 2 * R_cut + (n - 1) * STRUT
    z_start = zi0 + (L - total) / 2 + R_cut
    cx = 0.5 * (xi0 + xi1)
    cutters = []
    for i in range(n):
        cz = z_start + i * pitch
        poly = hex_poly(cx, cz, R_cut)
        cutters.append(prism_y(poly, y0, y1))
    return solid_leg() - union(cutters)

# ---------------------------------------------------------------------- mass, section, render
def to_tm(m):
    # Do not process(validate=True): trimesh "repairs" a hollow body by
    # adding the cavity back as a second solid.
    return B.to_tm(m)

def mass_g(vol_mm3):
    return vol_mm3 / 1000.0 * PLA

def poly_area_moments(poly):
    """Area, centroid, Ixx, Iyy, Ixy about centroid. poly (N,2) CCW, not closed."""
    p = np.asarray(poly, float)
    if ((p[0] - p[-1]) ** 2).sum() < 1e-16:
        p = p[:-1]
    x, y = p[:, 0], p[:, 1]
    x1, y1 = np.roll(x, -1), np.roll(y, -1)
    cr = x * y1 - x1 * y
    A = 0.5 * cr.sum()
    if abs(A) < 1e-12:
        return dict(A=0, cx=0, cy=0, Ixx=0, Iyy=0, Ixy=0)
    cx = (1 / (6 * A)) * ((x + x1) * cr).sum()
    cy = (1 / (6 * A)) * ((y + y1) * cr).sum()
    # second moments about origin
    Ixx_o = (1 / 12) * ((y ** 2 + y * y1 + y1 ** 2) * cr).sum()
    Iyy_o = (1 / 12) * ((x ** 2 + x * x1 + x1 ** 2) * cr).sum()
    Ixy_o = (1 / 24) * ((x * y1 + 2 * x * y + 2 * x1 * y1 + x1 * y) * cr).sum()
    # parallel axis to centroid
    Ixx = Ixx_o - A * cy * cy
    Iyy = Iyy_o - A * cx * cx
    Ixy = Ixy_o - A * cx * cy
    return dict(A=A, cx=cx, cy=cy, Ixx=Ixx, Iyy=Iyy, Ixy=Ixy)

def _pip(pt, poly):
    """Even-odd point-in-polygon. poly is (N,2), may be closed."""
    x, y = pt
    p = np.asarray(poly, float)
    if ((p[0] - p[-1]) ** 2).sum() < 1e-16:
        p = p[:-1]
    n = len(p)
    inside = False
    j = n - 1
    for i in range(n):
        xi, yi = p[i]; xj, yj = p[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-30) + xi):
            inside = not inside
        j = i
    return inside

def section_at(mesh, z):
    sl = mesh.section(plane_origin=[0, 0, float(z)], plane_normal=[0, 0, 1])
    if sl is None or not len(getattr(sl, "entities", [])):
        return None
    loops = []
    for e in sl.entities:
        idx = getattr(e, "points", None)
        if idx is None or len(idx) < 4:
            continue
        xy = np.asarray(sl.vertices)[np.asarray(idx)][:, :2]
        mom = poly_area_moments(xy)
        if abs(mom["A"]) < 1e-6:
            continue
        loops.append((xy, mom))
    if not loops:
        return None
    loops.sort(key=lambda t: -abs(t[1]["A"]))
    signs = []
    cents = [(m["cx"], m["cy"]) for _, m in loops]
    for i, (xy, mom) in enumerate(loops):
        depth = 0
        for j in range(i):
            if _pip(cents[i], loops[j][0]):
                depth += 1
        signs.append(1 if depth % 2 == 0 else -1)
    # Moments must be taken about the COMMON centroid, not each loop's own.
    A = 0.0
    Ax = Ay = 0.0
    pieces = []
    for sign, (_, mom) in zip(signs, loops):
        a = sign * abs(mom["A"])
        A += a
        Ax += a * mom["cx"]
        Ay += a * mom["cy"]
        pieces.append((a, mom))
    if A <= 1e-6:
        return None
    cx, cy = Ax / A, Ay / A
    Ixx = Iyy = 0.0
    for a, mom in pieces:
        # a is signed area; Ixx/Iyy stored on each loop are about that loop's centroid
        sgn = 1.0 if a >= 0 else -1.0
        Ixx += sgn * (abs(mom["Ixx"]) + abs(mom["A"]) * (mom["cy"] - cy) ** 2)
        Iyy += sgn * (abs(mom["Iyy"]) + abs(mom["A"]) * (mom["cx"] - cx) ** 2)
    if A <= 1e-6:
        return None
    return dict(A=A, Ixx=Ixx, Iyy=Iyy, Imin=min(abs(Ixx), abs(Iyy)))

def stiffness_scan(mesh, z0, z1, n=41):
    zs = np.linspace(z0, z1, n)
    recs = []
    for z in zs:
        r = section_at(mesh, z)
        if r:
            recs.append(r)
    if not recs:
        return None
    Amin = min(r["A"] for r in recs)
    Imin_min = min(r["Imin"] for r in recs)
    Imin_avg = float(np.mean([r["Imin"] for r in recs]))
    Ixx_avg = float(np.mean([r["Ixx"] for r in recs]))
    Iyy_avg = float(np.mean([r["Iyy"] for r in recs]))
    Aavg = float(np.mean([r["A"] for r in recs]))
    return dict(Amin=Amin, Aavg=Aavg, Imin_min=Imin_min, Imin_avg=Imin_avg,
                Ixx_avg=Ixx_avg, Iyy_avg=Iyy_avg, n=len(recs))

def color_leg(cutaway=False, cavity_fn=None):
    def f(m):
        n = m.face_normals
        c = np.tile(ORANGE, (len(m.faces), 1))
        z = m.triangles[:, :, 2].mean(1)
        # bed faces (as printed after lying — we'll color after lying; here upright)
        return c
    return f

def color_lying(cutaway=False):
    def f(m):
        n = m.face_normals
        cen = m.triangles.mean(1)
        c = np.tile(ORANGE, (len(m.faces), 1))
        # bed contact (z≈0 as printed)
        on_bed = np.abs(m.triangles[:, :, 2]).max(1) < 1e-3
        c[on_bed] = BED
        if cutaway:
            # cavity interior: faces whose centroid is inside the diamond / away from the outer skin
            x0, x1, y0, y1, _, _ = col_box()
            # after lying(): L(x,y,z)=(-z,-x,y) then shift to origin. This is messy.
            # Heuristic: darker faces that are not the outer envelope — inward-facing
            # relative to bbox center in YZ (the section plane).
            bb0, bb1 = m.bounds
            cx = 0.5 * (bb0[0] + bb1[0])  # mid length
            # cut is at upright x=0, which after lying (and shift) is a Y face.
            # Darken faces with centroid near the cut plane if they look like cavity walls.
            # After lying + origin shift, upright x becomes -y_printed + offset.
            # Just darken faces whose normals point mostly -X or that sit inside the column.
            inner = (cen[:, 2] > 2.5) & (cen[:, 2] < 15.5) & (cen[:, 1] > 2.0) & (cen[:, 1] < 16.0)
            # exclude outer +Z (top as printed) and outer sides by requiring not near bbox
            near_outer = (
                (cen[:, 2] > bb1[2] - 0.4)
                | (cen[:, 1] < bb0[1] + 0.4)
                | (cen[:, 1] > bb1[1] - 0.4)
            )
            c[inner & ~near_outer & ~on_bed] = INNER
        return c
    return f

def half_cutaway_printed(m_lying):
    """Cut the lying mesh on the camera-facing half (low Y) so the diamond channel is visible."""
    # mid-width is y=9; take a bite past the mid so the cavity is clearly opened
    cutter = Manifold.cube((200.0, 9.4, 40.0), False).translate((-40.0, -0.2, -10.0))
    return m_lying - cutter

def save_stl(m, name):
    t = to_tm(B.lying(m))
    path = STL_OUT / f"{name}.stl"
    t.export(str(path))
    return t, path

# consistent camera from the solid lying bbox
def camera_for(lying_mesh, size=900):
    bb = lying_mesh.bounds
    center = 0.5 * (bb[0] + bb[1])
    # use a shared framing based on the solid 112x18x18
    center = np.array([56.0, 9.0, 9.0])
    scale = size * 0.9 / 112.0 * 1.05   # a bit of margin; render() uses scale so that
    # In render_core, X = P*scale + S/2 with S=size*ss, ss=2, and
    # default scale = size*ss*0.9/ext. We'll pass scale explicitly for the
    # *internal* supersampled space? Looking at the code: `scale` is applied
    # to projected coords before adding S/2, and S=size*ss. Default
    # scale=size*ss*0.9/ext. So for consistent framing, scale = size*2*0.9/120
    return center, (size * 2 * 0.86) / 120.0

def render_iso(lying_tm, path, cutaway=False, size=900, label=None):
    center, scale = camera_for(lying_tm, size)
    render([(lying_tm, color_lying(cutaway=cutaway))], str(path),
           az=-48, el=28, size=size, ss=2, center=center, scale=scale,
           bg=(245, 245, 248))
    im = Image.open(path).convert("RGB")
    if label:
        d = ImageDraw.Draw(im)
        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 36)
        except Exception:
            font = ImageFont.load_default()
        d.rectangle([0, 0, im.width, 52], fill=(255, 255, 255))
        d.text((16, 8), label, fill=(25, 25, 28), font=font)
        im.save(path)
    return im

def stiffness_note(st, st_solid, kind):
    if not st or not st_solid:
        return "stiffness n/a"
    ax = 100.0 * st["Aavg"] / st_solid["Aavg"]
    bmin = 100.0 * st["Imin_avg"] / st_solid["Imin_avg"]
    bworst = 100.0 * st["Imin_min"] / st_solid["Imin_min"]
    if kind == "truss":
        # continuous side rails carry most of the bending; min-section is pessimistic
        # report average I (along the length) as the estimate, mention min
        return f"bending ~{bmin:.0f}% of solid (avg section; min {bworst:.0f}%); axial ~{ax:.0f}%"
    if kind == "shell":
        return f"bending ~{bmin:.0f}% of solid (box section); axial ~{ax:.0f}%"
    if kind == "waist":
        return f"bending ~{bmin:.0f}% of solid (waisted mid); axial ~{ax:.0f}%"
    return f"bending ~{bmin:.0f}% of solid (avg section); axial ~{ax:.0f}%"

def short_stiff(st, st_solid, kind):
    if not st or not st_solid:
        return "n/a"
    weak = 100.0 * st["Imin_avg"] / st_solid["Imin_avg"]
    strong = 100.0 * max(st["Ixx_avg"], st["Iyy_avg"]) / max(st_solid["Ixx_avg"], st_solid["Iyy_avg"])
    if kind == "shell":
        return f"bending ~{weak:.0f}–{strong:.0f}% of solid  (box section, both axes)"
    if kind == "waist":
        return f"weaker-axis bending ~{weak:.0f}% of solid  (stronger ~{strong:.0f}%)"
    return f"weaker-axis bending ~{weak:.0f}% of solid  (stronger ~{strong:.0f}%)"

CONCEPTS = [
    dict(key="1_enclosed_channel", num=1, name="Enclosed diamond channel",
         short="Enclosed channel", kind="shell", fn=concept_enclosed, cutaway=True),
    dict(key="2_warren_truss", num=2, name="Warren truss",
         short="Warren truss", kind="truss", fn=concept_warren, cutaway=False),
    dict(key="3_oval_cutouts", num=3, name="Oval windows",
         short="Oval windows", kind="truss", fn=concept_ovals, cutaway=False),
    dict(key="4_waisted_arch", num=4, name="Waisted arch",
         short="Waisted arch", kind="waist", fn=concept_waisted_arch, cutaway=False),
    dict(key="5_voronoi", num=5, name="Voronoi lattice",
         short="Voronoi lattice", kind="truss", fn=concept_voronoi, cutaway=False),
    dict(key="6_honeycomb", num=6, name="Honeycomb windows",
         short="Honeycomb", kind="truss", fn=concept_honeycomb, cutaway=False),
]

def main():
    x0, x1, y0, y1, z0, z1 = col_box()
    zi0, zi1 = z0 + END, z1 - END
    print("column", x0, x1, y0, y1, z0, z1, "cut window z", zi0, zi1)

    solid = solid_leg()
    solid_tm = to_tm(solid)
    solid_vol = float(solid_tm.volume)
    solid_mass = mass_g(solid_vol)
    print(f"solid  vol={solid_vol:.1f} mm3  mass={solid_mass:.2f} g  wt={solid_tm.is_watertight}")
    st_solid = stiffness_scan(solid_tm, zi0 + 2, zi1 - 2)
    print("solid section", st_solid)
    to_tm(B.lying(solid)).export(str(STL_OUT / "0_solid.stl"))

    results = []
    for c in CONCEPTS:
        print("building", c["key"], "...")
        m = c["fn"]()
        tm_up = to_tm(m)
        vol = float(tm_up.volume)
        wt = bool(tm_up.is_watertight and tm_up.is_volume)
        saved = 100.0 * (1 - vol / solid_vol)
        mass = mass_g(vol)
        st = stiffness_scan(tm_up, zi0 + 2, zi1 - 2)
        note = stiffness_note(st, st_solid, c["kind"])
        short = short_stiff(st, st_solid, c["kind"])
        print(f"  vol={vol:.1f}  mass={mass:.2f} g  saved={saved:.1f}%  wt={wt}  {note}")
        # lying mesh for official iso; cutaway only for render of #1
        lying_full_m = B.lying(m)
        if c["cutaway"]:
            lying_r = to_tm(half_cutaway_printed(lying_full_m))
        else:
            lying_r = to_tm(lying_full_m)
        lying_full = to_tm(B.lying(m))
        lying_full.export(str(STL_OUT / f"{c['key']}.stl"))
        label = f"{c['num']}   {c['name']}"
        path = OUT / f"concept_{c['key']}.png"
        render_iso(lying_r, path, cutaway=c["cutaway"], size=1000, label=label)
        rec = dict(
            key=c["key"], num=c["num"], name=c["name"], short=c["short"], kind=c["kind"],
            vol=round(vol, 1), mass=round(mass, 2), saved=round(saved, 1),
            watertight=wt, stiffness=note, stiffness_short=short,
            section=st, image=str(path),
        )
        results.append(rec)

    # combined comparison 2x3
    try:
        font_t = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 42)
        font_n = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 30)
        font_b = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 24)
        font_s = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
    except Exception:
        font_t = font_n = font_b = font_s = ImageFont.load_default()

    tiles = []
    for rec in results:
        im = Image.open(rec["image"]).convert("RGB")
        # drop the in-image title bar (top 52px) and add a caption block
        im = im.crop((0, 52, im.width, im.height))
        cap_h = 132
        cell = Image.new("RGB", (im.width, im.height + cap_h), (255, 255, 255))
        cell.paste(im, (0, 0))
        d = ImageDraw.Draw(cell)
        title = f"{rec['num']}  {rec['name']}"
        d.text((20, im.height + 10), title, fill=(20, 20, 22), font=font_n)
        line2 = f"{rec['mass']:.1f} g PLA   ({rec['saved']:.0f}% less than solid)"
        if rec["num"] == 1:
            line2 = f"{rec['mass']:.1f} g PLA   ({rec['saved']:.0f}% less than solid)   ·  cutaway"
        d.text((20, im.height + 50), line2, fill=(40, 40, 45), font=font_b)
        d.text((20, im.height + 86), rec["stiffness_short"], fill=(70, 70, 75), font=font_s)
        tiles.append(cell)

    pad, gap, header = 36, 28, 150
    w = 3 * tiles[0].width + 2 * gap + 2 * pad
    h = 2 * tiles[0].height + 1 * gap + header + pad
    board = Image.new("RGB", (w, h), (245, 245, 248))
    d = ImageDraw.Draw(board)
    d.rectangle([0, 0, w, header - 10], fill=(255, 255, 255))
    d.text((pad, 22), "GridShelf  ·  lightened leg concepts  ·  100 mm standard", fill=(20, 20, 22), font=font_t)
    sub = (f"Solid reference: {solid_mass:.1f} g  (model mass at 1.24 g/cm³ PLA, 100% dense).  "
           f"Printed parts with 15% infill will save less than the model % — through-cuts also remove walls; "
           f"an enclosed channel mostly replaces infill.  Pegs, shoulders and 10 mm end zones stay solid; "
           f"min strut {STRUT:.1f} mm.  Through-patterns are cut bed-to-top as printed (vertical walls, no supports).")
    # wrap subtitle
    def wrap(text, font, max_w):
        words = text.split()
        lines, cur = [], ""
        for wrd in words:
            t = (cur + " " + wrd).strip()
            if d.textlength(t, font=font) <= max_w:
                cur = t
            else:
                if cur:
                    lines.append(cur)
                cur = wrd
        if cur:
            lines.append(cur)
        return lines
    y = 78
    for line in wrap(sub, font_s, w - 2 * pad):
        d.text((pad, y), line, fill=(80, 80, 85), font=font_s)
        y += 26
    for i, cell in enumerate(tiles):
        r, col = divmod(i, 3)
        x = pad + col * (cell.width + gap)
        yy = header + r * (cell.height + gap)
        board.paste(cell, (x, yy))
    cmp_path = OUT / "concepts_comparison.png"
    board.save(cmp_path)
    print("wrote", cmp_path, board.size)

    summary = dict(
        solid=dict(vol=round(solid_vol, 1), mass=round(solid_mass, 2), section=st_solid,
                   density_g_cm3=PLA),
        wall_mm=WALL, strut_mm=STRUT, end_solid_mm=END,
        concepts=results,
        comparison=str(cmp_path),
    )
    # json-friendly sections
    def clean(o):
        if isinstance(o, dict):
            return {k: clean(v) for k, v in o.items()}
        if isinstance(o, (np.floating,)):
            return float(o)
        if isinstance(o, (np.integer,)):
            return int(o)
        return o
    (STL_OUT / "stats.json").write_text(json.dumps(clean(summary), indent=2))
    print("done")
    return summary

if __name__ == "__main__":
    main()
