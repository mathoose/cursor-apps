#!/usr/bin/env python3
"""Renders and 2D section diagrams for the screw fit test explainer."""
import importlib.util, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from manifold3d import Manifold, CrossSection, OpType
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_screw as S
spec = importlib.util.spec_from_file_location("rc35", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "v3.5", "render_core.py")))
RC = importlib.util.module_from_spec(spec); spec.loader.exec_module(RC)
PREV = os.path.join(HERE, "Previews")
os.makedirs(PREV, exist_ok=True)

BG = (236, 232, 225)
CARD = (247, 244, 239)
TOP_C = (214, 190, 150)     # threaded top (PLA, sand)
LID_C = (52, 122, 132)      # lid ring (teal)
TUBE_C = (176, 128, 80)     # cardboard
INK, MUTED = (28, 25, 23), (90, 82, 74)
GAP_C = (240, 170, 40)
PAIR_COL = {0.20: (0, 114, 178), 0.25: (0, 158, 115), 0.30: (230, 159, 0), 0.35: (213, 94, 0)}

def F(size, bold=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if bold else ""), size)

def tm(m):
    return S.to_tm(m)

# ------------------------------------------------------------------ 3D renders
def render_all_3d():
    lids = {L: S.make_lid(L)[0] for L in S.LID_SHARES}
    tops = {T: S.make_top(T)[0] for T in S.TOP_SHARES}
    # plate
    _, placed = S.plate({**{f"lid_L{L:.2f}": lids[L] for L in S.LID_SHARES},
                         **{f"top_T{T:.2f}": tops[T] for T in S.TOP_SHARES}})
    cols = [LID_C, LID_C, TOP_C, TOP_C]
    RC.render([(tm(m), c) for m, c in zip(placed, cols)], os.path.join(PREV, "plate.png"),
              az=-62, el=38, size=1300, ss=2, bg=CARD)
    # iso views of single parts (as printed)
    RC.render([(tm(S.lid_print(lids[0.10])), LID_C)], os.path.join(PREV, "lid_ring_iso.png"),
              az=-50, el=32, size=900, ss=2, bg=CARD)
    RC.render([(tm(tops[0.10]), TOP_C)], os.path.join(PREV, "top_iso.png"),
              az=-50, el=24, size=900, ss=2, bg=CARD)
    # assembled cutaway: L 0.10 seated on T 0.15
    L, T = 0.10, 0.15
    cut = Manifold.cube((120, 120, 120)).translate((0, -120, -60))   # remove a quarter (x>0, y<0)
    def half(m):
        return m - cut
    items = [(tm(half(tops[T])), TOP_C), (tm(half(lids[L])), LID_C)]
    RC.render(items, os.path.join(PREV, "assembled_cutaway.png"), az=-50, el=20, size=1400, ss=2, bg=CARD)
    # exploded (lid lifted) for "what you print" context
    items = [(tm(tops[T]), TOP_C), (tm(lids[L].translate((0, 0, 20))), LID_C)]
    RC.render(items, os.path.join(PREV, "exploded.png"), az=-55, el=22, size=1200, ss=2, bg=CARD)

def label_map(m_print, fn, color, size=700, z=0.3, flip="y"):
    """Bed face drawn from a slice of the PRINT mesh at z, mirrored the way you
    see it after flipping the part off the plate. Dark = debossed."""
    polys = []
    for p in m_print.slice(z).to_polygons():
        q = np.asarray(p, float).copy(); q[:, 0 if flip == "y" else 1] *= -1   # turn the part over
        polys.append(Polygon(q).buffer(0))
    big = [g for g in polys if g.area > 500]
    small = [g for g in polys if g.area <= 500]
    outer = max(big, key=lambda g: g.area)
    face = outer
    for g in big:
        if g is not outer:
            face = face.difference(g)
    pk = None
    for g in small:
        pk = g if pk is None else pk.symmetric_difference(g)
    W = H = size
    R = 53.0
    sc = (W / 2 - 10) / R
    Tf = lambda x, y: (W / 2 + x * sc, H / 2 - y * sc)
    im = Image.new("RGB", (W, H), CARD)
    d = ImageDraw.Draw(im)
    draw_poly(d, face, Tf, color)
    dark = tuple(int(c * 0.35) for c in color)
    if pk is not None:
        draw_poly(d, pk, Tf, dark, hole=color)
    im.save(fn)
    return im


def render_label_maps():
    for L in S.LID_SHARES:
        label_map(S.lid_print(S.make_lid(L)[0]), os.path.join(PREV, f"label_lid_L{L:.2f}.png"), LID_C, flip="x")
    for T in S.TOP_SHARES:
        label_map(S.top_print(S.make_top(T)[0]), os.path.join(PREV, f"label_top_T{T:.2f}.png"), TOP_C)

# ------------------------------------------------------------------ 2D sections
def section(m, theta=0.0):
    mm = m.rotate((0, 0, -theta)).rotate((90, 0, 0))
    polys = []
    for p in mm.slice(0.0).to_polygons():
        p = np.asarray(p, float)
        q = np.column_stack((p[:, 0], -p[:, 1]))
        if q[:, 0].mean() > 0:
            polys.append(q)
    # even-odd -> shapely
    shp = None
    for q in polys:
        g = Polygon(q).buffer(0)
        shp = g if shp is None else shp.symmetric_difference(g)
    return shp

def draw_poly(d, geom, T, fill, outline=None, width=2, hole=CARD):
    gs = list(geom.geoms) if hasattr(geom, "geoms") else [geom]
    for g in gs:
        if g.is_empty or g.geom_type != "Polygon":
            continue
        d.polygon([T(x, y) for x, y in g.exterior.coords], fill=fill, outline=outline)
        for h in g.interiors:
            d.polygon([T(x, y) for x, y in h.coords], fill=hole)
        if outline:
            d.line([T(x, y) for x, y in g.exterior.coords], fill=outline, width=width)

def arrow(d, p0, p1, col, w=3, head=12):
    d.line([p0, p1], fill=col, width=w)
    for a, b in ((p0, p1), (p1, p0)):
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        for s in (+1, -1):
            d.line([b, (b[0] - head * math.cos(ang + s * 0.45), b[1] - head * math.sin(ang + s * 0.45))], fill=col, width=w)

def zoom_section(L, T, fn, size=(1100, 900), z_mid=None, r_win=(39.2, 43.0), z_span=6.0,
                 annotate=True, title=None):
    """Axial section at theta = 0 around the middle of the engagement."""
    lid = S.make_lid(L, with_label=False)[0]
    top = S.make_top(T, with_label=False)[0]
    sl, st = section(lid), section(top)
    if z_mid is None:
        # centre on a male crest: tooth centre z = PITCH * a / 360 at a = 0 -> multiples of PITCH
        z_mid = S.PITCH * round(((S.Z_LOW + S.Z_TOP) / 2) / S.PITCH)
    z0, z1 = z_mid - z_span / 2, z_mid + z_span / 2
    win = box(r_win[0], z0, r_win[1], z1)
    W, H = size
    pad = 40
    sx = (W - 2 * pad) / (r_win[1] - r_win[0])
    sy = (H - 2 * pad) / (z1 - z0)
    s = min(sx, sy)
    ox = pad + ((W - 2 * pad) - s * (r_win[1] - r_win[0])) / 2
    oy = pad + ((H - 2 * pad) - s * (z1 - z0)) / 2
    def Tf(x, y):
        return (ox + (x - r_win[0]) * s, oy + (z1 - y) * s)
    im = Image.new("RGB", (W, H), CARD)
    d = ImageDraw.Draw(im)
    gap = win.difference(sl).difference(st)
    # only the thin band between parts (exclude open air beyond the bore)
    gap = gap.intersection(box(S.R_MIN - T - 0.02, z0, S.R_MAJ + L + 0.02, z1))
    draw_poly(d, gap, Tf, GAP_C)
    draw_poly(d, st.intersection(win), Tf, TOP_C, outline=(120, 100, 70))
    draw_poly(d, sl.intersection(win), Tf, LID_C, outline=(20, 70, 78))
    return im, d, Tf, s, z_mid

def gap_closeup(L, T, fn, size=(1300, 800), big=True):
    im, d, Tf, s, zm = zoom_section(L, T, fn, size=size, r_win=(38.3, 44.6), z_span=4.9)
    tot = L + T
    col = PAIR_COL[round(tot, 2)]
    fb, fs = F(36, True), F(34)
    if big:
        # callouts: crest (radial), root (radial), flank (normal)
        zc = zm  # male crest centre
        # crest gap: from male crest r = R_MAJ - T to female root r = R_MAJ + L
        p0, p1 = Tf(S.R_MAJ - T, zc + 0.15), Tf(S.R_MAJ + L, zc + 0.15)
        # root gap at z = zc + PITCH/2 (male root centre)
        zr = zc - S.PITCH / 2
        # flank normal
        ang = math.radians(S.FLANK)
        # labels
        def tag(xy, text, anchor_dx=12, anchor_dy=-14, color=INK, font=fs):
            d.text((xy[0] + anchor_dx, xy[1] + anchor_dy), text, fill=color, font=font)
        # crest marker
        c0, c1 = Tf(S.R_MAJ - T, zc), Tf(S.R_MAJ + L, zc)
        d.ellipse([c1[0] + 4, c1[1] - 6, c1[0] + 16, c1[1] + 6], fill=INK)
        tag((c1[0] + 16, c1[1]), f"crest  {tot:.2f} mm", 8, -14)
        r0, r1 = Tf(S.R_MIN - T, zr), Tf(S.R_MIN + L, zr)
        d.ellipse([r0[0] - 16, r0[1] - 6, r0[0] - 4, r0[1] + 6], fill=INK)
        tw = d.textlength(f"root  {tot:.2f} mm", font=fs)
        tag((r0[0] - 16, r0[1]), f"root  {tot:.2f} mm", -tw - 10, -14)
        # flank: midpoint of the upper flank of the crest tooth, normal callout
        zf = zc + S.CREST / 2 + S.RUN / 2
        rf = (S.R_MIN + S.R_MAJ) / 2
        fpt = Tf(rf + L, zf)
        d.ellipse([fpt[0] - 6 + 26, fpt[1] - 6 - 14, fpt[0] + 6 + 26, fpt[1] + 6 - 14], fill=INK)
        tag((fpt[0] + 40, fpt[1] - 14), f"flank  {tot:.2f} mm", 0, -16)
        # part names
        a = Tf(38.5, zc + 0.45)
        d.text((a[0], a[1]), f"THREADED TOP", fill=(110, 84, 44), font=F(30, True))
        d.text((a[0], a[1] + 38), f"T {T:.2f}", fill=(110, 84, 44), font=F(30, True))
        b = Tf(42.6, zc - 1.2)
        d.text((b[0], b[1]), "LID RING", fill=(240, 248, 248), font=F(36, True))
        d.text((b[0], b[1] + 44), f"L {L:.2f}", fill=(240, 248, 248), font=F(36, True))
    return im

def overhang_diagram(fn, size=(1100, 760)):
    """Both parts as printed: top (base on the bed) and lid ring (label end on the bed).
    Marks the only down-facing thread flank: 60 deg from vertical vs the 75 deg limit."""
    W, H = size
    im = Image.new("RGB", (W, H), CARD)
    d = ImageDraw.Draw(im)
    fs, fb = F(22), F(24, True)
    RED, GREY = (200, 40, 30), (150, 146, 140)
    zc, rr, rc = S.CREST / 2, S.R_MIN, S.R_MAJ
    zr = zc + S.RUN
    def panel(x0, title, col, female):
        s = 125.0
        cx, cy = x0 + 270, H / 2 + 10
        def Tf(r, z):
            return (cx + (r - (rr + rc) / 2) * s * (-1 if female else 1), cy - z * s)
        if not female:
            pts = [(rr - 1.3, -2.4), (rr, -2.4), (rr, -zr), (rc, -zc), (rc, zc), (rr, zr), (rr, 2.4), (rr - 1.3, 2.4)]
            A, B2 = (rr, -zr), (rc, -zc)
        else:
            # female tooth: wall at rc, tooth points inward to rr; drawn mirrored so it points left
            pts = [(rr - 1.3, -2.4), (rr, -2.4), (rr, -zr), (rc, -zc), (rc, zc), (rr, zr), (rr, 2.4), (rr - 1.3, 2.4)]
            A, B2 = (rr, -zr), (rc, -zc)
        d.polygon([Tf(*p) for p in pts], fill=col, outline=INK)
        a, b = Tf(*A), Tf(*B2)
        sg = 1 if not female else -1
        Lr = 210
        # vertical reference (up from the start of the overhang)
        d.line([a, (a[0], a[1] - Lr)], fill=GREY, width=3)
        d.text((a[0] - (95 if sg > 0 else -10), a[1] - Lr - 30), "vertical", fill=MUTED, font=fs)
        # 75 deg limit line (15 deg above horizontal)
        e75 = (a[0] + sg * Lr * math.sin(math.radians(75)), a[1] - Lr * math.cos(math.radians(75)))
        for t in np.arange(0, 1, 0.08):
            p = (a[0] + (e75[0] - a[0]) * t, a[1] + (e75[1] - a[1]) * t)
            q = (a[0] + (e75[0] - a[0]) * (t + 0.045), a[1] + (e75[1] - a[1]) * (t + 0.045))
            d.line([p, q], fill=GREY, width=3)
        for k, t75 in enumerate(("75°", "your max")):
            tw = d.textlength(t75, font=fs)
            d.text((e75[0] + (8 if sg > 0 else -tw - 8), e75[1] - 22 + 26 * k), t75, fill=MUTED, font=fs)
        # the flank itself
        d.line([a, b], fill=RED, width=7)
        e60 = (a[0] + sg * Lr * math.sin(math.radians(60)), a[1] - Lr * math.cos(math.radians(60)))
        d.line([b, e60], fill=RED, width=2)
        t60 = "60° flank"
        tw = d.textlength(t60, font=fb)
        d.text((e60[0] + (8 if sg > 0 else -tw - 8), e60[1] - 30), t60, fill=RED, font=fb)
        # arcs from vertical
        for ang, colr, rad in ((60, RED, 70), (75, GREY, 105)):
            st = -90 if sg > 0 else -90 - ang
            en = -90 + ang if sg > 0 else -90
            d.arc([a[0] - rad, a[1] - rad, a[0] + rad, a[1] + rad], st, en, fill=colr, width=3)
        d.text((x0 + 20, 24), title, fill=INK, font=fb)
        d.line([(x0 + 20, H - 46), (x0 + 520, H - 46)], fill=INK, width=4)
        d.text((x0 + 24, H - 38), "print bed (below)", fill=MUTED, font=fs)
    panel(0, "Threaded top  ·  printed base-down", TOP_C, False)
    panel(560, "Lid ring  ·  printed label-end down", LID_C, True)
    d.line([(550, 70), (550, H - 70)], fill=(221, 214, 204), width=2)
    im.save(fn)
    return im

# ------------------------------------------------------------------ top-down build plate
BED = {"P1P": 256.0}

def build_plate(fn, W=1500):
    """Top-down view of the bed with all four parts where they sit on the plate.
    Drawn from slices of the printed meshes at z = 0.3 mm (the first layers),
    so the debossed labels show the way they lie on the bed (mirrored)."""
    parts = {**{f"lid_L{L:.2f}": S.make_lid(L)[0] for L in S.LID_SHARES},
             **{f"top_T{T:.2f}": S.make_top(T)[0] for T in S.TOP_SHARES}}
    _, placed = S.plate(parts)
    names = [f"lid_L{L:.2f}" for L in S.LID_SHARES] + [f"top_T{T:.2f}" for T in S.TOP_SHARES]
    bed = BED["P1P"]
    H = W + 150
    im = Image.new("RGB", (W, H), CARD)
    d = ImageDraw.Draw(im)
    pad = 60
    sc = (W - 2 * pad) / bed
    oy = 110
    Tf = lambda x, y: (pad + (x + bed / 2) * sc, oy + (bed / 2 - y) * sc)
    # bed with 10 mm grid
    d.rectangle([Tf(-bed / 2, bed / 2), Tf(bed / 2, -bed / 2)], fill=(58, 60, 64))
    for g in np.arange(-bed / 2, bed / 2 + 0.1, 10.0):
        d.line([Tf(g, -bed / 2), Tf(g, bed / 2)], fill=(72, 74, 79), width=1)
        d.line([Tf(-bed / 2, g), Tf(bed / 2, g)], fill=(72, 74, 79), width=1)
    d.text((pad, 24), "Build plate  ·  top-down, as laid out on the bed (256 × 256 mm shown)", fill=INK, font=F(34, True))
    d.text((pad, 68), "Labels are debossed into the bed face, so from above they lie mirrored. Flip a part over to read it.",
           fill=MUTED, font=F(24))
    for m, nm in zip(placed, names):
        col = LID_C if nm.startswith("lid") else TOP_C
        # first-layer footprint: big rings = part outline + bore, small loops = label pockets
        polys = [Polygon(np.asarray(p, float)).buffer(0) for p in m.slice(0.3).to_polygons()]
        big = [g for g in polys if g.area > 500]
        small = [g for g in polys if g.area <= 500]
        outer = max(big, key=lambda g: g.area)
        face = outer
        for g in big:
            if g is not outer:
                face = face.difference(g)
        draw_poly(d, face, Tf, col, outline=INK, width=2, hole=(58, 60, 64))
        pk = None
        for g in small:
            pk = g if pk is None else pk.symmetric_difference(g)
        if pk is not None:
            draw_poly(d, pk, Tf, tuple(int(c * 0.3) for c in col), hole=col)
        bb = m.bounding_box()
        cx, cy = (bb[0] + bb[3]) / 2, (bb[1] + bb[4]) / 2
        kind = "Lid ring" if nm.startswith("lid") else "Threaded top"
        txt = ("L " if nm.startswith("lid") else "T ") + nm.split("_")[1][1:]
        p = Tf(cx, cy)
        f1, f2 = F(30, True), F(22)
        for k, (t, f) in enumerate(((txt, f1), (kind, f2))):
            tw = d.textlength(t, font=f)
            d.text((p[0] - tw / 2, p[1] - 30 + 38 * k), t, fill=(250, 248, 244), font=f)
    # scale bar
    a, b = Tf(-bed / 2 + 8, -bed / 2 - 6), Tf(-bed / 2 + 58, -bed / 2 - 6)
    d.line([a, b], fill=INK, width=5)
    d.text((b[0] + 12, b[1] - 16), "50 mm", fill=INK, font=F(24, True))
    bbp = S.plate(parts)[0].bounding_box()
    d.text((pad + 330, H - 52), f"Parts cover {bbp[3]-bbp[0]:.0f} × {bbp[4]-bbp[1]:.0f} mm  ·  6 mm between parts  ·  lids at the back, tops at the front",
           fill=MUTED, font=F(24))
    im.save(fn)
    return im

if __name__ == "__main__":
    what = sys.argv[1:] or ["3d", "2d"]
    if "2d" in what:
        gap_closeup(0.10, 0.15, None).save(os.path.join(PREV, "gap_closeup.png"))
        for L in S.LID_SHARES:
            for T in S.TOP_SHARES:
                im, d, Tf, s, zm = zoom_section(L, T, None, size=(700, 620), r_win=(39.6, 42.4), z_span=4.4)
                im.save(os.path.join(PREV, f"pair_L{L:.2f}_T{T:.2f}.png"))
        overhang_diagram(os.path.join(PREV, "overhang_profile.png"))
    if "labels" in what or "2d" in what:
        render_label_maps()
    if "3d" in what:
        render_all_3d()
    if "plate" in what or "3d" in what:
        build_plate(os.path.join(PREV, "build_plate.png"))
    print("ok")
