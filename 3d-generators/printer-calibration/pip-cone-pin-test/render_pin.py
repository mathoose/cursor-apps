#!/usr/bin/env python3
"""Renders and true-scale sections for the 45 deg cone pin test explainer."""
import importlib.util, math, os, sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from manifold3d import Manifold, OpType
from shapely.geometry import Polygon, box as sbox
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_pin as B
spec = importlib.util.spec_from_file_location("rc35", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "spoolcore", "v3.5", "render_core.py")))
RC = importlib.util.module_from_spec(spec); spec.loader.exec_module(RC)
PREV = os.path.join(HERE, "Previews"); os.makedirs(PREV, exist_ok=True)

CARD = (247, 244, 239)
BAR_C = (214, 190, 150)
SIDE_C = {"A": (32, 118, 130), "B": (118, 82, 160)}
INK, MUTED = (28, 25, 23), (90, 82, 74)
GAP_C = (240, 170, 40)
RED, GREY = (200, 40, 30), (150, 146, 140)

def F(size, bold=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if bold else ""), size)

BAR, LEAVES, _ = B.build()
tm = B.to_tm

def sgn(s):
    return 1 if s == "A" else -1

def shp(polys):
    g = None
    for p in polys:
        q = Polygon(np.asarray(p, float)).buffer(0)
        g = q if g is None else g.symmetric_difference(q)
    return g

def draw_poly(d, geom, T, fill, outline=None, width=2, hole=CARD):
    if geom is None:
        return
    gs = list(geom.geoms) if hasattr(geom, "geoms") else [geom]
    for g in gs:
        if g.is_empty or g.geom_type != "Polygon":
            continue
        d.polygon([T(x, y) for x, y in g.exterior.coords], fill=fill, outline=outline)
        for h in g.interiors:
            d.polygon([T(x, y) for x, y in h.coords], fill=hole)
        if outline:
            d.line([T(x, y) for x, y in g.exterior.coords], fill=outline, width=width)

# ------------------------------------------------------------------ 3D
def render_3d():
    items = [(tm(BAR), BAR_C)] + [(tm(m), SIDE_C[k[0]]) for k, m in LEAVES.items()]
    RC.render(items, os.path.join(PREV, "plate.png"), az=-62, el=36, size=1300, ss=2, bg=CARD)
    # cutaway: one hinge (A4, 3.0 mm cone, 0.20 gap), everything above the axis removed
    i = 3; s = "A"
    a, b = B.leaf_x(i)
    keep = B.box(a - 7.5, b + 7.5, B.YA - 9.0, B.YA + 12.0, -1, B.R)
    items = [(tm(BAR ^ keep), BAR_C), (tm(LEAVES[(s, i)] ^ keep), SIDE_C[s])]
    RC.render(items, os.path.join(PREV, "cutaway.png"), az=-70, el=48, size=1300, ss=2, bg=CARD)
    # swing view: leaves of hinge 2 lifted 90 deg (A) and 60 deg (B) to show they move
    def about_axis(m, s, deg):
        ya = sgn(s) * B.YA
        return m.translate((0, -ya, -B.R)).rotate((deg, 0, 0)).translate((0, ya, B.R))
    items = [(tm(BAR), BAR_C)]
    for k, m in LEAVES.items():
        if k[1] == 1:
            m = about_axis(m, k[0], sgn(k[0]) * 90)
        items.append((tm(m), SIDE_C[k[0]]))
    RC.render(items, os.path.join(PREV, "swing.png"), az=-62, el=30, size=1300, ss=2, bg=CARD)

# ------------------------------------------------------------------ build plate (top-down, first layer)
def build_plate(fn, W=1500):
    bed = 256.0
    H = W + 150
    im = Image.new("RGB", (W, H), CARD)
    d = ImageDraw.Draw(im)
    pad = 60; oy = 110
    sc = (W - 2 * pad) / bed
    Tf = lambda x, y: (pad + (x + bed / 2) * sc, oy + (bed / 2 - y) * sc)
    BEDC, GRID = (58, 60, 64), (72, 74, 79)
    d.rectangle([Tf(-bed / 2, bed / 2), Tf(bed / 2, -bed / 2)], fill=BEDC)
    for g in np.arange(-bed / 2, bed / 2 + 0.1, 10.0):
        d.line([Tf(g, -bed / 2), Tf(g, bed / 2)], fill=GRID, width=1)
        d.line([Tf(-bed / 2, g), Tf(bed / 2, g)], fill=GRID, width=1)
    d.text((pad, 24), "Build plate  ·  top-down, as laid out on the bed (256 × 256 mm shown)", fill=INK, font=F(34, True))
    d.text((pad, 68), "One print, nine separate bodies already assembled. Labels are debossed into the bed face, so from above they lie mirrored.",
           fill=MUTED, font=F(23))
    bodies = [(BAR, BAR_C, None)] + [(m, SIDE_C[k[0]], k) for k, m in LEAVES.items()]
    for m, col, k in bodies:
        g = shp(m.slice(0.3).to_polygons())
        draw_poly(d, g, Tf, col, outline=INK, width=2, hole=tuple(int(c * 0.3) for c in col))
    # side tags
    f1, f2 = F(28, True), F(22)
    for s in "AB":
        y = sgn(s) * (B.YA + B.LEAF_LEN + 6.5)
        t = f"Side {s}  ·  {B.CLEAR[s]:.2f} mm clearance"
        p = Tf(0, y)
        tw = d.textlength(t, font=f1)
        d.text((p[0] - tw / 2, p[1] - 18), t, fill=(250, 248, 244), font=f1)
    p = Tf(B.X_MIN - 3, 0)
    for k, t in enumerate(("body", "bar")):
        tw = d.textlength(t, font=f2)
        d.text((p[0] - tw - 8, p[1] - 26 + 26 * k), t, fill=(250, 248, 244), font=f2)
    a, b = Tf(-bed / 2 + 8, -bed / 2 - 6), Tf(-bed / 2 + 58, -bed / 2 - 6)
    d.line([a, b], fill=INK, width=5)
    d.text((b[0] + 12, b[1] - 16), "50 mm", fill=INK, font=F(24, True))
    bb = B.plate(BAR, LEAVES).bounding_box()
    d.text((pad + 330, H - 52), f"Plate {bb[3]-bb[0]:.0f} × {bb[4]-bb[1]:.0f} mm, 10 mm tall  ·  do not auto-arrange or split to parts",
           fill=MUTED, font=F(24))
    im.save(fn)
    # tight crop of the parts for the explainer
    x0, y0 = Tf(B.X_MIN - 22, B.YA + B.LEAF_LEN + 12)
    x1, y1 = Tf(B.X_MAX + 6, -(B.YA + B.LEAF_LEN + 20))
    im.crop((int(x0), int(y0), int(x1), int(y1))).save(os.path.join(PREV, "build_plate_crop.png"))
    return im

# ------------------------------------------------------------------ sections
def xz_section(m, y):
    mm = m.translate((0, -y, 0)).rotate((90, 0, 0))
    polys = [np.column_stack((np.asarray(p, float)[:, 0], -np.asarray(p, float)[:, 1])) for p in mm.slice(0.0).to_polygons()]
    return shp(polys)

def section_view(s, i, win, size, fn=None, gapcol=True):
    """True-scale section on the hinge axis plane (y = axis), x horizontal, z up."""
    ya = sgn(s) * B.YA
    bar = xz_section(BAR, ya)
    lf = xz_section(LEAVES[(s, i)], ya)
    x0, x1, z0, z1 = win
    W, H = size
    pad = 24
    sc = min((W - 2 * pad) / (x1 - x0), (H - 2 * pad) / (z1 - z0))
    ox = (W - sc * (x1 - x0)) / 2; oy = (H - sc * (z1 - z0)) / 2
    Tf = lambda x, z: (ox + (x - x0) * sc, oy + (z1 - z) * sc)
    im = Image.new("RGB", (W, H), CARD)
    d = ImageDraw.Draw(im)
    w = sbox(x0, z0, x1, z1)
    if gapcol:
        # air within 0.6 mm of both parts = the clearance band
        band = bar.buffer(0.45).intersection(lf.buffer(0.45)).difference(bar).difference(lf).intersection(w)
        band = band.intersection(sbox(x0, 0.02, x1, 2 * B.R - 0.02))
        draw_poly(d, band, Tf, GAP_C)
    draw_poly(d, bar.intersection(w), Tf, BAR_C, outline=(120, 100, 70))
    draw_poly(d, lf.intersection(w), Tf, SIDE_C[s], outline=tuple(int(c * 0.5) for c in SIDE_C[s]))
    if z0 <= 0:
        d.line([Tf(x0, 0), Tf(x1, 0)], fill=INK, width=4)
    return im, d, Tf, sc

def how_section(fn):
    """Hinge A4 (3.0 mm cone, 0.20 mm) on the axis plane, with the 45 deg callout."""
    s, i = "A", 3
    a, b = B.leaf_x(i)
    c = B.CLEAR[s]; D = B.DEPTHS[i]
    win = (a - 6.5, b + 6.5, -1.4, 11.2)
    im, d, Tf, sc = section_view(s, i, win, (1300, 820))
    fb, fs = F(28, True), F(24)
    # 45 deg callout on the left pin's lower flank: from (f0, R-RB) to (f0+D, R-RB+D)
    f0 = a - c
    pA = Tf(f0, B.R - B.RB); pB = Tf(f0 + D, B.R - B.RB + D)
    d.line([pA, pB], fill=RED, width=6)
    Lr = 150
    d.line([pA, (pA[0], pA[1] - Lr)], fill=GREY, width=3)
    d.text((pA[0] + 8, pA[1] - Lr - 4), "vertical", fill=MUTED, font=F(22))
    e75 = (pA[0] + Lr * math.sin(math.radians(75)), pA[1] - Lr * math.cos(math.radians(75)))
    for t in np.arange(0, 1, 0.1):
        p = (pA[0] + (e75[0] - pA[0]) * t, pA[1] + (e75[1] - pA[1]) * t)
        q = (pA[0] + (e75[0] - pA[0]) * (t + 0.05), pA[1] + (e75[1] - pA[1]) * (t + 0.05))
        d.line([p, q], fill=GREY, width=3)
    d.arc([pA[0] - 60, pA[1] - 60, pA[0] + 60, pA[1] + 60], -90, -45, fill=RED, width=4)
    d.arc([pA[0] - 95, pA[1] - 95, pA[0] + 95, pA[1] + 95], -90, -15, fill=GREY, width=3)
    # text labels
    tx, ty = pA[0] - 360, pA[1] - 250
    d.text((tx, ty), "45° pin flank", fill=RED, font=fb)
    d.text((tx, ty + 34), "45° from vertical, 30° inside", fill=INK, font=F(22))
    d.text((tx, ty + 62), "your 75° max (dashed)", fill=INK, font=F(22))
    mid = ((pA[0] + pB[0]) / 2, (pA[1] + pB[1]) / 2)
    d.line([(tx + 120, ty + 92), (mid[0] - 6, mid[1] + 4)], fill=RED, width=2)
    t = Tf(a + 0.6, 9.2); d.text(t, "LEAF knuckle (socket)", fill=(250, 250, 250), font=F(24, True))
    t = Tf(a - 6.2, 9.6); d.text(t, "BODY", fill=(110, 84, 44), font=F(24, True))
    t = Tf(b + 0.7, 9.6); d.text(t, "BODY", fill=(110, 84, 44), font=F(24, True))
    t = Tf(win[0] + 0.2, -0.45); d.text((t[0], t[1] - 2), "print bed", fill=INK, font=F(22))
    im.save(fn)
    return im

def gap_zoom(s, i, fn, size=(700, 620)):
    a, b = B.leaf_x(i)
    c = B.CLEAR[s]; D = B.DEPTHS[i]
    f0 = a - c
    win = (f0 - 0.9, f0 + D + 1.2, B.R + 0.3 - 0.2, B.R + B.RB + 0.9)
    im, d, Tf, sc = section_view(s, i, win, size)
    # normal-gap callout across the pin's upper flank (socket ceiling above it)
    xm = f0 + D * 0.45
    zf = B.R + (B.RB - D * 0.45)            # pin upper flank at xm
    n = np.array([1, 1]) / math.sqrt(2)     # outward normal of the upper flank (toward the ceiling)
    p0 = Tf(xm, zf); p1 = Tf(xm + n[0] * c, zf + n[1] * c)
    q0 = Tf(xm - n[0] * 0.9, zf - n[1] * 0.9); q1 = Tf(xm + n[0] * (c + 0.9), zf + n[1] * (c + 0.9))
    d.line([q0, q1], fill=INK, width=3)
    for pp, sg in ((p0, -1), (p1, 1)):
        d.ellipse([pp[0] - 5, pp[1] - 5, pp[0] + 5, pp[1] + 5], fill=INK)
    t = f"{c:.2f} mm"
    tx = min(q1[0] + 8, size[0] - d.textlength("square to the 45° face", font=F(22)) - 12)
    d.text((tx, q1[1] - 40), t, fill=INK, font=F(34, True))
    d.text((tx, q1[1] - 2), "square to the 45° face", fill=MUTED, font=F(22))
    lab = Tf(f0 - 0.75, B.R + 0.55)
    d.text(lab, "PIN (body)", fill=(110, 84, 44), font=F(26, True))
    lab2 = Tf(f0 + D * 0.55, B.R + B.RB + 0.75)
    d.text(lab2, "SOCKET (leaf)", fill=(250, 250, 250), font=F(26, True))
    im.save(fn)
    return im

def depth_view(i, fn, size=(520, 560)):
    s = "A"
    a, b = B.leaf_x(i)
    win = (a - 4.0, a + 5.2, -0.6, 10.6)
    im, d, Tf, sc = section_view(s, i, win, size)
    im.save(fn)
    return im

# ------------------------------------------------------------------ labels (bed face, flipped to read)
def label_view(m, rect, col, fn, size=(520, 300)):
    """Bed-face slice at z=0.3, mirrored in X (= flipped over), cropped to rect."""
    x0, x1, y0, y1 = rect
    g = shp(m.slice(0.3).to_polygons())
    from shapely import affinity
    g = affinity.scale(g, xfact=-1, yfact=1, origin=(0, 0))
    W = size[0]
    H = int(round(W * (y1 - y0) / (x1 - x0)))
    sc = W / (x1 - x0)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    Tf = lambda x, y: (W / 2 + (x + cx) * sc, H / 2 - (y - cy) * sc)  # note: x mirrored about 0
    im = Image.new("RGB", (W, H), CARD)
    d = ImageDraw.Draw(im)
    draw_poly(d, g, Tf, col, hole=tuple(int(c * 0.3) for c in col))
    im.save(fn)
    return im

def render_labels():
    s, i = "A", 0
    a, b = B.leaf_x(i)
    label_view(LEAVES[(s, i)], (a - 4, b + 4, B.YA + B.R + 1, B.YA + B.LEAF_LEN + 0.5), SIDE_C["A"], os.path.join(PREV, "label_leaf_1.5.png"))
    i = 3; a, b = B.leaf_x(i)
    label_view(LEAVES[("A", i)], (a - 4, b + 4, B.YA + B.R + 1, B.YA + B.LEAF_LEN + 0.5), SIDE_C["A"], os.path.join(PREV, "label_leaf_3.0.png"))
    label_view(BAR, (B.PITCH - 10.5, B.PITCH + 10.5, 0.3, B.YA - B.R - 0.2), BAR_C, os.path.join(PREV, "label_bar_0.20.png"))
    label_view(BAR, (B.PITCH - 10.5, B.PITCH + 10.5, -(B.YA - B.R - 0.2), -0.3), BAR_C, os.path.join(PREV, f"label_bar_{B.CLEAR['B']:.2f}.png"))

if __name__ == "__main__":
    what = sys.argv[1:] or ["2d", "3d", "plate", "labels"]
    if "plate" in what:
        build_plate(os.path.join(PREV, "build_plate.png"))
    if "2d" in what:
        how_section(os.path.join(PREV, "section_45.png"))
        for s in "AB":
            gap_zoom(s, 3, os.path.join(PREV, f"gap_{s}_{B.CLEAR[s]:.2f}.png"))
        for i in range(B.N):
            depth_view(i, os.path.join(PREV, f"depth_{B.DEPTHS[i]:.1f}.png"))
    if "labels" in what:
        render_labels()
    if "3d" in what:
        render_3d()
    print("ok")
