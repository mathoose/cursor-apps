#!/usr/bin/env python3
"""'How it slices' renders: per-layer cross sections (as the slicer cuts them,
0.2 mm layers) and vertical sections through hinge A4, with every overhang
(any part of a layer that hangs past the layer below / any downward face)
in red and its angle from vertical labelled. Orca's own Bridge lines from the
P1P G-code are overlaid on the layer where they occur."""
import math, os, sys, json, re
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon, MultiPolygon, box as sbox, Point, LineString
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build_pin as B
PREV = os.path.join(HERE, "Previews")
CARD = (247, 244, 239); BAR_C = (214, 190, 150); LEAF_C = (32, 118, 130)
INK, MUTED, RED, LAYER = (28, 25, 23), (90, 82, 74), (214, 32, 24), (200, 194, 186)
def F(s, b=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s)
LH = 0.2
BAR, LEAVES, _ = B.build()
LEAF = LEAVES[("A", 3)]
XL, XR = B.leaf_x(3)
XC = (XL + XR) / 2
CROP = (XC - 12.5, 4.0, XC + 12.5, 34.0)   # model x0,y0,x1,y1

def hsec(m, z):
    g = None
    for p in m.slice(z).to_polygons():
        q = Polygon(np.asarray(p, float)).buffer(0)
        g = q if g is None else g.symmetric_difference(q)
    return g if g is not None else Polygon()

def polys(g):
    if g.is_empty: return []
    return [g] if g.geom_type == "Polygon" else [q for q in g.geoms if q.geom_type == "Polygon"]

def draw_geom(d, g, T, fill, outline=None, w=1):
    for p in polys(g):
        d.polygon([T(x, y) for x, y in p.exterior.coords], fill=fill, outline=outline)
        for r in p.interiors:
            d.polygon([T(x, y) for x, y in r.coords], fill=CARD, outline=outline)

def orca_bridges(z_top):
    """Bridge / Overhang wall lines of the P1P G-code at this layer, model coords."""
    fn = os.path.join(HERE, "slice/out_p1p/plate_1.gcode")
    z = 0; x = y = 0; t = None; out = []
    for ln in open(fn):
        if ln.startswith('; Z_HEIGHT:'): z = float(ln.split(':')[1])
        elif ln.startswith('; FEATURE:'): t = ln.split(':', 1)[1].strip()
        elif ln.startswith('G1'):
            dd = dict(re.findall(r'([XYE])([-\d.]+)', ln)); nx = float(dd.get('X', x)); ny = float(dd.get('Y', y))
            if 'E' in dd and float(dd['E']) > 0 and abs(z - z_top) < 1e-3 and t in ("Bridge", "Overhang wall"):
                out.append((x - 128.0, y - 126.0, nx - 128.0, ny - 126.0))
            x, y = nx, ny
    return out

def layer_tile(z_top, title, S=24):
    zc, zp = z_top - LH / 2, z_top - 1.5 * LH
    x0, y0, x1, y1 = CROP
    W, H = int((x1 - x0) * S), int((y1 - y0) * S)
    im = Image.new("RGB", (W, H), CARD); d = ImageDraw.Draw(im)
    T = lambda x, y: ((x - x0) * S, (y1 - y) * S)      # top-down, +Y up
    clip = sbox(x0, y0, x1, y1)
    worst = 0.0
    for m, col in ((BAR, BAR_C), (LEAF, LEAF_C)):
        cur = hsec(m, zc).intersection(clip)
        draw_geom(d, cur, T, col, outline=tuple(int(c * 0.7) for c in col))
    for m in (BAR, LEAF):
        cur = hsec(m, zc).intersection(clip)
        prev = hsec(m, zp) if zp > 0 else cur
        over = cur.difference(prev).buffer(-0.002).buffer(0.002)
        for p in polys(over):
            if p.area < 1e-4: continue
            reach = max(prev.boundary.distance(Point(c)) for c in p.exterior.coords)
            worst = max(worst, reach)
            draw_geom(d, p.buffer(0.10), T, RED)   # drawn 0.10 mm wider so thin slivers stay visible
    br = orca_bridges(round(z_top, 2))
    nb = 0
    for a, b_, c, e in br:
        if x0 <= a <= x1 and y0 <= b_ <= y1:
            d.line([T(a, b_), T(c, e)], fill=(110, 0, 0), width=2); nb += 1
    deg = math.degrees(math.atan2(worst, LH))
    return im, dict(z=z_top, worst_mm=round(worst, 3), worst_deg=round(deg, 1), orca_lines=nb, title=title)

def vsec_xz(m, y):
    import trimesh
    tm = B.to_tm(m)
    s = tm.section(plane_origin=[0, y, 0], plane_normal=[0, 1, 0])
    g = None
    for ent in s.discrete:
        if len(ent) < 3: continue
        q = Polygon([(p[0], p[2]) for p in ent]).buffer(0)
        g = q if g is None else g.symmetric_difference(q)
    return g if g is not None else Polygon()

def vsec_yz(m, x):
    import trimesh
    tm = B.to_tm(m)
    s = tm.section(plane_origin=[x, 0, 0], plane_normal=[1, 0, 0])
    g = None
    for ent in s.discrete:
        if len(ent) < 3: continue
        q = Polygon([(p[1], p[2]) for p in ent]).buffer(0)
        g = q if g is None else g.symmetric_difference(q)
    return g if g is not None else Polygon()

def true_angles(m, edges, plane):
    """replace each section edge's apparent angle by the overhang angle of the
    actual mesh face it lies on (a slanted cut can make a face look flatter)."""
    import trimesh
    if not edges: return edges
    tm = B.to_tm(m)
    pts = []
    for a, b, deg, L in edges:
        u, w = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        pts.append((u, plane[1], w) if plane[0] == "xz" else (plane[1], u, w))
    _, _, tri = trimesh.proximity.closest_point(tm, np.array(pts))
    nz = tm.face_normals[tri][:, 2]
    return [(a, b, math.degrees(math.asin(min(1.0, max(0.0, -n)))), L) for (a, b, _, L), n in zip(edges, nz)]

def down_edges(g):
    """edges of material facing downward (not on the bed): (p, q, overhang deg from vertical)"""
    out = []
    for p in polys(g):
        p = orient(p, 1.0)
        for ring in [p.exterior] + list(p.interiors):
            c = list(ring.coords)
            for a, b in zip(c[:-1], c[1:]):
                dx, dz = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dz)
                if L < 1e-6: continue
                nx, nz = dz / L, -dx / L
                if nz < -0.02 and min(a[1], b[1]) > 0.02:
                    out.append((a, b, math.degrees(math.asin(min(1, -nz))), L))
    return out

def side_section(kind, S=40):
    if kind == "xz":
        win = (XC - 12.5, -0.6, XC + 12.5, 10.6); cut = lambda m: vsec_xz(m, B.YA); plane = ("xz", B.YA)
    else:
        win = (B.YA - 9.0, -0.6, B.YA + 12.0, 10.6); cut = lambda m: vsec_yz(m, XC + 1.0); plane = ("yz", XC + 1.0)
    x0, z0, x1, z1 = win
    W, H = int((x1 - x0) * S), int((z1 - z0) * S)
    im = Image.new("RGB", (W, H), CARD); d = ImageDraw.Draw(im)
    T = lambda x, z: ((x - x0) * S, (z1 - z) * S)
    for k in range(0, 51):                       # the 0.2 mm layers
        zz = k * LH
        d.line([T(x0, zz), T(x1, zz)], fill=LAYER if k % 5 else (176, 168, 158), width=1)
    clip = sbox(x0, z0, x1, z1)
    edges = []
    for m, col in ((BAR, BAR_C), (LEAF, LEAF_C)):
        g = cut(m).intersection(clip)
        draw_geom(d, g, T, col, outline=tuple(int(c * 0.7) for c in col))
        edges += true_angles(m, down_edges(g), plane)
    d.line([T(x0, 0), T(x1, 0)], fill=INK, width=3)
    worst = 0.0
    for a, b, deg, L in edges:
        worst = max(worst, deg if L > 0.05 else 0)
        d.line([T(*a), T(*b)], fill=RED, width=7)
    # label groups: merge consecutive edges with similar angle, label if long
    f = F(28, True); groups = []
    for a, b, deg, L in edges:
        if groups and math.dist(groups[-1]["b"], a) < 1e-6 and abs(groups[-1]["deg"] - deg) < 8:
            g_ = groups[-1]; g_["b"] = b; g_["L"] += L; g_["degs"].append(deg)
        else:
            groups.append(dict(a=a, b=b, deg=deg, L=L, degs=[deg]))
    placed = []
    for g_ in sorted(groups, key=lambda g: -g["L"]):
        if g_["L"] < 0.6: continue
        mx, mz = (g_["a"][0] + g_["b"][0]) / 2, (g_["a"][1] + g_["b"][1]) / 2
        px, pz = T(mx, mz)
        if any(math.dist((px, pz), q) < 110 for q in placed): continue
        placed.append((px, pz))
        txt = f"{max(g_['degs']):.0f}°"
        tw = d.textlength(txt, font=f)
        bx, by = px - tw / 2, pz + 6
        d.rectangle([bx - 4, by - 2, bx + tw + 4, by + 32], fill=(255, 255, 255), outline=RED)
        d.text((bx, by), txt, fill=RED, font=f)
    return im, round(worst, 1)

if __name__ == "__main__":
    tiles = [(0.4, "Layers 1-2: bed face, label pockets open, 45° V-grooves at the knuckle gaps"),
             (1.6, "Label pocket ceilings close (60° roof, 0.12 mm steps)"),
             (3.0, "Knuckle feet narrow at 45°, cone pins appear"),
             (5.0, "Hinge axis: pins inside sockets, 0.20 mm gap all round"),
             (7.6, "Upper half: socket ceilings step in at 45°"),
             (9.8, "Knuckle tops close")]
    meta = []
    for z, t in tiles:
        im, info = layer_tile(z, t)
        im.save(os.path.join(PREV, f"slice_layer_{z:.1f}.png")); meta.append(info); print(info)
    im, w1 = side_section("xz"); im.save(os.path.join(PREV, "slice_side_axis.png"))
    im, w2 = side_section("yz"); im.save(os.path.join(PREV, "slice_side_across.png"))
    print("side worst", w1, w2)
    json.dump(dict(layers=meta, side_axis_worst_deg=w1, side_across_worst_deg=w2), open(os.path.join(PREV, "slices.json"), "w"), indent=1)
