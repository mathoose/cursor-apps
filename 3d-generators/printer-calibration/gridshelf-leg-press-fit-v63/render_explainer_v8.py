#!/usr/bin/env python3
"""GridShelf v6.3 leg press-fit explainer v8 — fit-size coloring.

Same overall look as v6/v7 (cream, tags, 3D from underneath, zoomed
sections, footer check line) but FIT is the main encoding: every hole
and every peg is colored by its size, matching the legend. Overhang
angles are reduced to one footer check line. Adds a mid-shaft peg
(and hole) size comparison with a 12× exaggerated inset.

All numbers are measured from the STLs / sliced 3MF.

Writes only leg_press_fit_explainer_v8.png / .pdf.
"""
from __future__ import annotations

import importlib.util, inspect, json, math, os, sys
from pathlib import Path

import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch
from shapely.affinity import translate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from shapely.geometry.polygon import orient

HERE = Path(__file__).resolve().parent
STL = HERE / "stls"
PREV = HERE / "v8_preview"
PREV.mkdir(exist_ok=True)
OUT_PNG = HERE / "leg_press_fit_explainer_v8.png"
OUT_PDF = HERE / "leg_press_fit_explainer_v8.pdf"
STATS = json.load(open(HERE / "fit_overhang_stats.json"))

spec = importlib.util.spec_from_file_location("rc", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "spoolcore", "v3.5", "render_core.py")))
RC = importlib.util.module_from_spec(spec)
spec.loader.exec_module(RC)

# Slightly flatter lighting than v7 so size colors stay readable
_src = inspect.getsource(RC.render).replace(
    "lam = 0.28 + 0.62 * np.clip(n @ key, 0, 1) + 0.22 * np.clip(n @ fill, 0, 1)",
    "lam = 0.86 + 0.18 * np.abs(n @ cam)",
)
_ns = dict(RC.__dict__)
exec(_src, _ns)
flat_render = _ns["render"]

BG = (247, 244, 239)
INK = (28, 25, 23)
MUTED = (90, 82, 74)
GREEN_LINE = (30, 110, 50)
CUTC = (150, 190, 225)
COUPON_BODY = (214, 206, 194)
SAND = (0.95, 0.90, 0.82)

# Fit ramps — more saturated than v7 so the five steps stay distinct
# after 3D shading. Overlapping sizes (13.95 / 14.00 / 14.05) share
# roughly the same lightness between teal and violet.
HOLE_SIZES = [13.85, 13.90, 13.95, 14.00, 14.05]
PEG_SIZES = [14.15, 14.10, 14.05, 14.00, 13.95]  # plate order, large to small in y
HOLE_FILL = {
    13.85: (150, 216, 204),
    13.90: (110, 192, 180),
    13.95: (70, 164, 156),
    14.00: (32, 132, 128),
    14.05: (8, 100, 100),
}
HOLE_INK = {
    13.85: (20, 100, 92),
    13.90: (14, 90, 84),
    13.95: (8, 80, 76),
    14.00: (4, 68, 66),
    14.05: (0, 54, 54),
}
PEG_FILL = {
    13.95: (186, 150, 220),
    14.00: (154, 108, 196),
    14.05: (122, 70, 170),
    14.10: (96, 42, 142),
    14.15: (70, 22, 112),
}
PEG_INK = {
    13.95: (96, 52, 130),
    14.00: (84, 40, 118),
    14.05: (72, 28, 104),
    14.10: (60, 18, 90),
    14.15: (48, 10, 76),
}

# Geometry (measured from the STLs)
HOLE_XY = {13.85: (12.0, 10.0), 13.90: (36.0, 10.0), 13.95: (60.0, 10.0),
           14.00: (84.0, 10.0), 14.05: (108.0, 10.0)}
PLATE_PEG_Y = {14.15: 51.0, 14.10: 93.0, 14.05: 135.0, 14.00: 177.0, 13.95: 219.0}
BODY = 13.40
BODY_HALF = BODY / 2.0
Y_CENTER = 9.0
BODY_Y0, BODY_Y1 = 2.300, 15.700
PEG_LEN = 6.00
HOLE_DEPTH = 12.70
BED_CH_Z = 0.50
TOP_CH_Z0 = 12.20
BED_LEAD_DEG = 40.21
TOP_LEAD_DEG = 45.00
BED_LEAD_RUN = 0.4226
SLICE = dict(weight=42.07, seconds=5234, layers=90, support=False,
             layer_height=0.2, walls=2, infill="15%", nozzle=0.4,
             preset="0.20 mm Standard @BBL P1P", filament="PLA Basic (GFA00)")
MAX_FACE = {
    "coupon": STATS["coupon"]["slivers"]["max_real"],
    "13.95": STATS["peg_13.95"]["slivers"]["max_real"],
    "14.00": STATS["peg_14.00"]["slivers"]["max_real"],
    "14.05": STATS["peg_14.05"]["slivers"]["max_real"],
    "14.10": STATS["peg_14.10"]["slivers"]["max_real"],
    "14.15": STATS["peg_14.15"]["slivers"]["max_real"],
    "plate": STATS["plate"]["slivers"]["max_real"],
}
# Default-pair axis used to place hole outlines on the peg mid-shaft plot
AXIS_Z = 14.05 / 2.0  # 7.025
EXAG = 12.0  # comparison inset: protrusion from the 13.40 body
EXAG_E = 8.0  # panel C (fits): radial only


def F(s, b=False):
    return ImageFont.truetype(
        "/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s
    )


def rgb01(c):
    return tuple(v / 255.0 for v in c)


def fmt_mm(v):
    if abs(v) < 0.005:
        return "line-on-line"
    if abs(v * 100 - round(v * 100)) < 1e-6:
        return f"{v:.2f} mm/side"
    return f"{v:.3f} mm/side"


def interference(hole, peg=14.05):
    return (peg - hole) / 2.0


# ---------------------------------------------------------------------- size colors
def colors_peg(size):
    rgb = np.array(PEG_FILL[size], float)

    def f(m):
        return np.tile(rgb, (len(m.faces), 1))

    return f


def colors_coupon(m):
    c = m.triangles_center
    col = np.tile(np.array(COUPON_BODY, float), (len(m.faces), 1))
    dist_best = np.full(len(c), 1e9)
    for hsz, (hx, hy) in HOLE_XY.items():
        d = np.hypot(c[:, 0] - hx, c[:, 1] - hy)
        r = hsz / 2.0 + 4.0
        mask = (d <= r) & (d < dist_best)
        col[mask] = HOLE_FILL[hsz]
        dist_best[mask] = d[mask]
    return col


def colors_coupon_cut(yc):
    def f(m):
        col = colors_coupon(m)
        n = m.face_normals
        c = m.triangles_center
        col[(np.abs(n[:, 1]) > 0.97) & (np.abs(c[:, 1] - yc) < 0.05)] = CUTC
        return col
    return f


# ---------------------------------------------------------------------- 2D profiles from STLs
def _polygonize(sec, ix, iy):
    segs = []
    for e in sec.entities:
        pts = sec.vertices[e.points]
        for a, b in zip(pts[:-1], pts[1:]):
            segs.append(LineString([
                (float(a[ix]), float(a[iy])),
                (float(b[ix]), float(b[iy])),
            ]))
    polys = [orient(p, 1.0) for p in polygonize(unary_union(segs)) if not p.is_empty]
    return polys


def midshaft_polygon(peg_mesh, x=3.0):
    """YZ mid-shaft section of a peg, as a shapely polygon in (y, z)."""
    sec = peg_mesh.section(plane_origin=[x, 9.0, 0.0], plane_normal=[1, 0, 0])
    polys = _polygonize(sec, 1, 2)
    if not polys:
        raise RuntimeError("no mid-shaft polygon")
    return max(polys, key=lambda p: p.area)


def hole_polygon(coupon, hsz, z=6.0):
    """Mid-bore hole outline, translated so the hole center is at (0, 0)."""
    cx, cy = HOLE_XY[hsz]
    sec = coupon.section(plane_origin=[cx, cy, z], plane_normal=[0, 0, 1])
    polys = _polygonize(sec, 0, 1)
    pt = Point(cx, cy)
    found = None
    for p in sorted(polys, key=lambda q: -q.area):
        for interior in p.interiors:
            ring = Polygon(interior)
            if ring.contains(pt) or ring.distance(pt) < 0.2:
                found = orient(ring, 1.0)
                break
        if found is not None:
            break
        if (not p.interiors) and p.area < 250 and (p.contains(pt) or p.exterior.distance(pt) < 0.2):
            found = p
            break
    if found is None:
        raise RuntimeError(f"no hole outline for {hsz}")
    moved = translate(found, xoff=-cx, yoff=-cy)
    # sanity
    minx, miny, maxx, maxy = moved.bounds
    w, h = maxx - minx, maxy - miny
    if abs(w - hsz) > 0.02 or abs(h - hsz) > 0.02:
        print(f"WARN hole {hsz}: outline {w:.4f} x {h:.4f}")
    return moved


def exag_xy(y, z, ex=EXAG):
    """Protrusion from the 13.40 body, ×ex. Body itself stays true scale.
    y, z may be arrays. Returns y' (centered at 0) and z' (bed at 0).
    """
    y = np.asarray(y, float)
    z = np.asarray(z, float)
    dy = y - Y_CENTER
    overflow = np.abs(dy) - BODY_HALF
    y2 = np.sign(dy) * (BODY_HALF + np.where(overflow > 0, overflow * ex, 0.0)
                        + np.where(overflow <= 0, np.abs(dy), 0.0) * 0  # keep inside as |dy|
                        )
    # rewrite more clearly
    y2 = np.where(overflow > 0,
                  np.sign(dy) * (BODY_HALF + overflow * ex),
                  dy)
    z2 = np.where(z > BODY, BODY + (z - BODY) * ex, z)
    return y2, z2


def transform_poly_exag(poly, y_is_first=True, z_off=0.0, y_off=0.0, ex=EXAG):
    """Return list of (y_exag, z_exag) for a polygon in (y, z) or (x, y)."""
    ext = np.asarray(orient(poly, 1.0).exterior.coords)
    if y_is_first:
        y, z = ext[:, 0] + y_off, ext[:, 1] + z_off
    else:
        y, z = ext[:, 0] + y_off, ext[:, 1] + z_off
    return exag_xy(y, z, ex=ex)


# ---------------------------------------------------------------------- 3D helpers
def project(pts, az, el, center, scale, w, h, yoff=0):
    right, up, cam = RC.rot(az, el)
    P = np.asarray(pts, float) - np.asarray(center, float)
    x = (P @ right) * scale + w / 2
    y = h / 2 - (P @ up) * scale + yoff
    return np.stack([x, y], 1)


def tag(d, xy, text, outline, font=None, pad=7, hbox=14):
    font = font or F(18, True)
    x, y = xy
    tw = d.textlength(text, font=font)
    d.rounded_rectangle(
        (x - tw / 2 - pad, y - hbox, x + tw / 2 + pad, y + hbox),
        7, fill=(255, 255, 255), outline=outline, width=3,
    )
    d.text((x - tw / 2, y - 11), text, font=font, fill=INK)


def wrap_text(d, text, font, max_w):
    words = text.split(" ")
    lines, line = [], ""
    for w_ in words:
        trial = (line + " " + w_).strip()
        if d.textlength(trial, font=font) <= max_w:
            line = trial
        else:
            if line:
                lines.append(line)
            line = w_
    if line:
        lines.append(line)
    return lines


def draw_title_block(d, title, sub, w, x=18, y_title=10):
    d.text((x, y_title), title, font=F(28, True), fill=INK)
    y = 50
    for line in wrap_text(d, sub, F(16), w - 36):
        d.text((x, y), line, font=F(16), fill=MUTED)
        y += 20
    return y


def leader_tag(d, anchor, text, outline, label_xy, font=None, pad=6, ink=INK):
    font = font or F(16, True)
    lines = text.split("\n")
    widths = [d.textlength(ln, font=font) for ln in lines]
    tw = max(widths) if widths else 10
    th = len(lines) * (font.size + 1) + (2 if len(lines) > 1 else 0)
    lx, ly = label_xy
    box_ = (lx - tw / 2 - pad, ly - th / 2 - pad, lx + tw / 2 + pad, ly + th / 2 + pad)
    ax, ay = anchor
    cx = min(max(ax, box_[0]), box_[2])
    cy = min(max(ay, box_[1]), box_[3])
    if not (box_[0] <= ax <= box_[2] and box_[1] <= ay <= box_[3]):
        d.line([(ax, ay), (cx, cy)], fill=outline, width=2)
    r = 3.2
    d.ellipse((ax - r, ay - r, ax + r, ay + r), fill=outline, outline=(255, 255, 255), width=1)
    d.rounded_rectangle(box_, 7, fill=(255, 255, 255), outline=outline, width=3)
    ty = box_[1] + pad - 1
    for ln in lines:
        lw = d.textlength(ln, font=font)
        d.text((lx - lw / 2, ty), ln, font=font, fill=ink)
        ty += font.size + 1


def project_one(pt, az, el, center, scale, w, h, yoff=0):
    xy = project([pt], az, el, center, scale / 2.0, w, h, yoff=yoff)[0]
    return float(xy[0]), float(xy[1])


def place_labels(d, labels, az, el, center, scale, w, plot_h, yoff=96):
    scr = scale / 2.0
    pts = [p for _, p, _ in labels]
    xy = project(pts, az, el, center, scr, w, plot_h, yoff=yoff)
    for (text, _, col), (x, y) in zip(labels, xy):
        tag(d, (x, y), text, col)


def fit_scale(vertices, az, el, center, w, h, ss=2, margin=0.90):
    right, up, _ = RC.rot(az, el)
    P = np.stack([(vertices - center) @ right, (vertices - center) @ up], 1)
    ptx, pty = max(float(np.ptp(P[:, 0])), 1e-6), max(float(np.ptp(P[:, 1])), 1e-6)
    return margin * min((w * ss) / ptx, (h * ss) / pty)


def render_view(items, az, el, w, h, center, scale, ss=2):
    fn = str(PREV / "_t.png")
    im = flat_render(
        items, fn, az=az, el=el, size=w, ss=ss,
        center=center, scale=scale, bg=BG, aspect=w / h,
    )
    if os.path.exists(fn):
        os.remove(fn)
    return im


# ---------------------------------------------------------------------- comparison panel
def _dim_line(ax, x0, x1, y, text, color, fontsize=8, text_dy=-0.55):
    ax.annotate(
        "", xy=(x0, y), xytext=(x1, y),
        arrowprops=dict(arrowstyle="<->", color=color, lw=0.9),
        zorder=6,
    )
    ax.text((x0 + x1) / 2, y + text_dy, text, ha="center", va="center",
            fontsize=fontsize, fontweight="bold", color=color, zorder=7,
            bbox=dict(boxstyle="round,pad=0.12", fc="white", ec="none", alpha=0.92))


def make_peg_row(pegs_poly):
    """Five mid-shaft sections, true scale, each in its size color."""
    fig, axes = plt.subplots(1, 5, figsize=(16.2, 4.15), dpi=120)
    xlim, ylim = (0.15, 17.85), (-2.15, 16.55)
    for ax, psz in zip(axes, sorted(set(PEG_SIZES))):
        poly = pegs_poly[psz]
        ext = np.asarray(orient(poly, 1.0).exterior.coords)
        ymin, ymax = float(poly.bounds[0]), float(poly.bounds[2])
        zmin, zmax = float(poly.bounds[1]), float(poly.bounds[3])
        ax.fill(ext[:, 0], ext[:, 1], color=rgb01(PEG_FILL[psz]), zorder=2, closed=True)
        ax.plot(ext[:, 0], ext[:, 1], color=rgb01(PEG_INK[psz]), lw=1.35, zorder=3,
                solid_capstyle="round")
        # 13.40 body, as a dashed rectangle (walls measured at y=2.30 and 15.70)
        ax.plot([BODY_Y0, BODY_Y1, BODY_Y1, BODY_Y0, BODY_Y0],
                [0.0, 0.0, BODY, BODY, 0.0],
                color=(0.45, 0.40, 0.30), lw=0.8, ls="--", zorder=4)
        ax.plot([ymin, ymax], [0, 0], color=(0.35, 0.32, 0.28), lw=2.0, zorder=4)
        _dim_line(ax, ymin, ymax, -1.15, f"{psz:.2f}", rgb01(PEG_INK[psz]), fontsize=9, text_dy=-0.02)
        # body dim only as a short interior label
        ax.text(Y_CENTER, 6.55, "13.40 body", ha="center", va="center",
                fontsize=7.5, color=(0.40, 0.35, 0.28), zorder=5)
        ax.set_xlim(*xlim)
        ax.set_ylim(*ylim)
        ax.set_aspect("equal")
        ax.set_title(f"{psz:.2f} peg", fontsize=11, fontweight="bold", color=rgb01(PEG_INK[psz]))
        ax.tick_params(labelsize=7)
        ax.set_xlabel("width (mm)", fontsize=7.5)
        if ax is axes[0]:
            ax.set_ylabel("height as printed (mm)", fontsize=7.5)
        else:
            ax.set_yticklabels([])
        for s in ax.spines.values():
            s.set_color((0.75, 0.72, 0.68))
        ax.set_facecolor(rgb01(BG))
    fig.tight_layout(pad=0.35)
    fn = PREV / "_peg_row.png"
    fig.savefig(fn, facecolor=rgb01(BG))
    plt.close(fig)
    return Image.open(fn).convert("RGB")


def make_hole_row(holes_poly):
    """Five mid-bore hole outlines, true scale, same mm window as the pegs."""
    fig, axes = plt.subplots(1, 5, figsize=(16.2, 3.55), dpi=120)
    # same 17.7 mm window, centered
    half_win = (17.85 - 0.15) / 2.0
    for ax, hsz in zip(axes, HOLE_SIZES):
        poly = holes_poly[hsz]
        ext = np.asarray(orient(poly, 1.0).exterior.coords)
        ax.fill(ext[:, 0], ext[:, 1], color=rgb01(HOLE_FILL[hsz]), alpha=0.35, zorder=2)
        ax.plot(ext[:, 0], ext[:, 1], color=rgb01(HOLE_INK[hsz]), lw=2.0, zorder=3,
                solid_capstyle="round")
        minx, miny, maxx, maxy = poly.bounds
        _dim_line(ax, minx, maxx, -hsz / 2 - 1.05, f"{hsz:.2f}",
                  rgb01(HOLE_INK[hsz]), fontsize=9, text_dy=-0.02)
        ax.set_xlim(-half_win, half_win)
        ax.set_ylim(-half_win + 0.6, half_win - 0.2)
        ax.set_aspect("equal")
        ax.set_title(f"{hsz:.2f} hole", fontsize=11, fontweight="bold", color=rgb01(HOLE_INK[hsz]))
        ax.tick_params(labelsize=7)
        ax.set_xlabel("mm", fontsize=7.5)
        if ax is axes[0]:
            ax.set_ylabel("mm", fontsize=7.5)
        else:
            ax.set_yticklabels([])
        for s in ax.spines.values():
            s.set_color((0.75, 0.72, 0.68))
        ax.set_facecolor(rgb01(BG))
    fig.tight_layout(pad=0.35)
    fn = PREV / "_hole_row.png"
    fig.savefig(fn, facecolor=rgb01(BG))
    plt.close(fig)
    return Image.open(fn).convert("RGB")


def make_overlay(pegs_poly, holes_poly):
    """All five peg mid-shafts and five hole outlines, overlaid.
    Protrusion from the 13.40 body is drawn at 12×; the body is true scale.
    Holes are placed on the default-pair axis (y = 0, z = 7.025).
    """
    fig, ax = plt.subplots(figsize=(9.4, 8.15), dpi=120)

    # Body box (true scale), behind everything
    ax.plot([-BODY_HALF, BODY_HALF, BODY_HALF, -BODY_HALF, -BODY_HALF],
            [0.0, 0.0, BODY, BODY, 0.0],
            color=(0.45, 0.40, 0.30), lw=1.1, ls="--", zorder=3, label="13.40 body")
    ax.axvline(0, color=(0.8, 0.78, 0.74), lw=0.5, zorder=1)
    ax.axhline(0, color=(0.8, 0.78, 0.74), lw=0.5, zorder=1)

    # Holes first (under), then pegs
    for hsz in HOLE_SIZES:
        # hole outline in (x, y) centered at 0; map to (y, z) with center at (0, AXIS_Z)
        poly = holes_poly[hsz]
        ext = np.asarray(orient(poly, 1.0).exterior.coords)
        y = ext[:, 0] + Y_CENTER  # restore to same space as peg y, then exag
        z = ext[:, 1] + AXIS_Z
        ye, ze = exag_xy(y, z)
        lw = 2.6 if hsz == 13.95 else 1.4
        ax.plot(ye, ze, color=rgb01(HOLE_INK[hsz]), lw=lw, zorder=4, solid_capstyle="round")

    for psz in sorted(set(PEG_SIZES)):
        poly = pegs_poly[psz]
        ext = np.asarray(orient(poly, 1.0).exterior.coords)
        ye, ze = exag_xy(ext[:, 0], ext[:, 1])
        ax.fill(ye, ze, color=rgb01(PEG_FILL[psz]), alpha=0.22, zorder=2, closed=True)
        lw = 2.6 if psz == 14.05 else 1.5
        ax.plot(ye, ze, color=rgb01(PEG_INK[psz]), lw=lw, zorder=5, solid_capstyle="round")

    # Default-pair interference band on the +Y side, at mid-height
    y_h = BODY_HALF + (13.95 / 2.0 - BODY_HALF) * EXAG
    y_p = BODY_HALF + (14.05 / 2.0 - BODY_HALF) * EXAG
    ax.fill([y_h, y_p, y_p, y_h], [4.6, 4.6, 9.4, 9.4],
            color=rgb01(PEG_FILL[14.05]), alpha=0.28, zorder=3.5)

    ax.annotate(
        "14.05 peg in 13.95 hole\n0.05 mm/side  ·  default",
        xy=((y_h + y_p) / 2, 7.0),
        xytext=(11.55, 5.55),
        fontsize=8.5, fontweight="bold", color=rgb01(PEG_INK[14.05]),
        arrowprops=dict(arrowstyle="-|>", color=rgb01(PEG_INK[14.05]), lw=0.9),
        bbox=dict(boxstyle="round,pad=0.25", fc="white", ec=rgb01(PEG_INK[14.05]), lw=1.4),
        va="center", ha="left", zorder=9,
    )
    from matplotlib.lines import Line2D
    handles, labels_ = [], []
    for hsz in HOLE_SIZES:
        handles.append(Line2D([0], [0], color=rgb01(HOLE_INK[hsz]), lw=2.6))
        labels_.append(f"{hsz:.2f}  hole")
    for psz in sorted(set(PEG_SIZES)):
        handles.append(Line2D([0], [0], color=rgb01(PEG_INK[psz]),
                              lw=3.0 if psz == 14.05 else 2.4))
        labels_.append(f"{psz:.2f}  peg" + ("  · default" if psz == 14.05 else ""))
    ax.legend(handles, labels_, loc="center left", bbox_to_anchor=(1.02, 0.52),
              fontsize=9, title="holes  ·  pegs", title_fontsize=9,
              frameon=True, fancybox=False, edgecolor=(0.75, 0.72, 0.68),
              facecolor=rgb01(BG), borderpad=0.6, labelspacing=0.45)
    # scale bar: one 0.05 mm step at 12× = 0.60 mm on the figure
    sb0, sb1 = 0.3, 0.3 + 0.05 * EXAG
    ax.plot([sb0, sb1], [1.15, 1.15], color="0.2", lw=1.8, zorder=8, solid_capstyle="butt")
    ax.plot([sb0, sb0], [1.00, 1.30], color="0.2", lw=1.4, zorder=8)
    ax.plot([sb1, sb1], [1.00, 1.30], color="0.2", lw=1.4, zorder=8)
    ax.text((sb0 + sb1) / 2, 0.72, "0.05 mm  (drawn 12×)", ha="center", va="top",
            fontsize=8, color="0.25", zorder=8)

    ax.text(0, 6.55, "13.40\nbody", ha="center", va="center", fontsize=8,
            color=(0.40, 0.35, 0.28), zorder=6)
    ax.text(0, -0.55, "flat bed face  ·  no rib", ha="center", va="top",
            fontsize=8, color="0.4", zorder=6)
    ax.text(0, BODY + 0.45, "top crush rib  (×12 from 13.40)", ha="center", va="bottom",
            fontsize=8, color="0.4", zorder=6)

    # room for the 14.15 top rib: 13.40 + 0.75*12 = 22.40
    ax.set_xlim(-12.2, 13.15)
    ax.set_ylim(-1.9, 23.8)
    ax.set_aspect("equal")
    ax.set_xlabel("width from center (mm)  ·  protrusion from the 13.40 body ×12", fontsize=8)
    ax.set_ylabel("height as printed (mm)  ·  top-rib protrusion ×12, body true", fontsize=8)
    ax.set_title("All five pegs overlaid, and all five holes\n"
                 "protrusion from the 13.40 body exaggerated 12×",
                 fontsize=11, fontweight="bold")
    ax.set_facecolor(rgb01(BG))
    for s in ax.spines.values():
        s.set_color((0.75, 0.72, 0.68))
    fig.set_size_inches(11.4, 9.6)
    fig.tight_layout(pad=0.35)

    fn = PREV / "_overlay.png"
    fig.savefig(fn, facecolor=rgb01(BG), bbox_inches="tight", pad_inches=0.15)
    plt.close(fig)
    return Image.open(fn).convert("RGB")


def _fit(im, max_w, max_h):
    s = min(max_w / im.size[0], max_h / im.size[1], 1.0)
    # allow modest upscale so the overlay can fill the column
    s = min(max_w / im.size[0], max_h / im.size[1])
    return im.resize((int(im.size[0] * s), int(im.size[1] * s)), Image.Resampling.LANCZOS)


def make_comparison(pegs_poly, holes_poly, w=2600, h=1080):
    peg_row = make_peg_row(pegs_poly)
    hole_row = make_hole_row(holes_poly)
    overlay = make_overlay(pegs_poly, holes_poly)

    t = Image.new("RGB", (w, h), BG)
    d = ImageDraw.Draw(t)
    draw_title_block(
        d,
        "B  ·  The five peg sizes, compared  ·  mid-shaft cuts from the STLs",
        "Left: each peg at true scale, with the constant 13.40 body dashed in.  "
        "Under them: the five hole openings at the same true scale as the pegs.  "
        "The 0.05 mm steps are almost invisible at 1:1 — the inset on the right "
        "redraws every outline with protrusion from the 13.40 body exaggerated 12×.",
        w,
    )
    left_w = 1640
    right_w = w - left_w - 28
    top = 92
    avail_h = h - top - 16
    # Same scale for peg row and hole row so 1 mm is the same size in both
    # (both figures already share a 17.7 mm horizontal window and the same dpi).
    stack_h = peg_row.size[1] + hole_row.size[1] + 8
    scale_l = min(left_w / peg_row.size[0], avail_h / stack_h)
    peg_r = peg_row.resize((int(peg_row.size[0] * scale_l), int(peg_row.size[1] * scale_l)),
                           Image.Resampling.LANCZOS)
    hole_r = hole_row.resize((int(hole_row.size[0] * scale_l), int(hole_row.size[1] * scale_l)),
                             Image.Resampling.LANCZOS)
    t.paste(peg_r, (12, top))
    t.paste(hole_r, (12, top + peg_r.size[1] + 8))
    overlay_r = _fit(overlay, right_w, avail_h)
    ox = left_w + 16 + (right_w - overlay_r.size[0]) // 2
    oy = top + (avail_h - overlay_r.size[1]) // 2
    t.paste(overlay_r, (ox, oy))
    d.line([(left_w + 6, top), (left_w + 6, h - 10)], fill=(200, 194, 184), width=1)
    t.save(PREV / "B.png")
    return t


# ---------------------------------------------------------------------- E / now C · 14.05 peg in each hole
def xr(r, ex=EXAG_E):
    return (r - BODY_HALF) * ex


def make_e_plot(hsz, out_path):
    past = interference(hsz)
    half = hsz / 2.0
    half_rib = 14.05 / 2.0
    z_lo, z_hi = 7.05, 11.85  # mid-bore only (straight wall)

    fig, ax = plt.subplots(figsize=(5.2, 5.55), dpi=110)
    x_right = xr(half + 0.55)
    x_wall = xr(half)
    x_rib = xr(half_rib)

    # coupon material, in this hole's teal (light wash of the fill)
    wall_fill = rgb01(HOLE_FILL[hsz])
    wall_ink = rgb01(HOLE_INK[hsz])
    peg_fill = rgb01(PEG_FILL[14.05])
    peg_ink = rgb01(PEG_INK[14.05])
    # lighten wall fill a touch so the stroke reads
    wash = tuple(0.45 * a + 0.55 * b for a, b in zip(wall_fill, SAND))
    ax.fill([x_wall, x_right, x_right, x_wall], [z_lo, z_lo, z_hi, z_hi],
            color=wash, zorder=1)
    ax.plot([x_wall, x_wall], [z_lo, z_hi], color=wall_ink, lw=2.6, zorder=4)

    ax.fill([xr(BODY_HALF) - 0.4, x_rib, x_rib, xr(BODY_HALF) - 0.4],
            [z_lo, z_lo, z_hi, z_hi],
            color=peg_fill, zorder=2)
    ax.plot([x_rib, x_rib], [z_lo, z_hi], color=peg_ink, lw=2.2, zorder=5)

    if past > 0.004:
        ax.fill([x_wall, x_rib, x_rib, x_wall], [z_lo, z_lo, z_hi, z_hi],
                color=peg_ink, alpha=0.35, zorder=3)
    elif abs(past) < 0.005:
        ax.plot([x_rib, x_rib], [z_lo, z_hi], color=peg_ink, lw=3.0, zorder=6)

    ax.axvline(0, color=(0.6, 0.55, 0.4), lw=0.8, ls="--", zorder=3)

    kw = dict(fontsize=9.5, fontweight="bold", zorder=7,
              arrowprops=dict(arrowstyle="-|>", color="black", lw=1))
    ax.annotate(
        f"{hsz:.2f} wall",
        xy=(x_wall, 8.0),
        xytext=(x_wall + 1.3, 7.5),
        bbox=dict(boxstyle="round,pad=0.2", fc="white",
                  ec=wall_ink, lw=2),
        **kw,
    )
    label = "line-on-line" if abs(past) < 0.005 else f"{fmt_mm(past)} into the wall"
    if hsz == 13.95:
        label = label + "\n· default"
    ax.annotate(
        f"14.05 rib\n{label}",
        xy=(x_rib, 10.4),
        xytext=(-0.15, 10.3),
        bbox=dict(boxstyle="round,pad=0.2", fc="white",
                  ec=peg_ink, lw=2),
        **kw,
    )
    ax.text(-0.15, 7.2, "13.40 body", fontsize=8, color="0.4", va="bottom")
    ax.text(x_right - 0.1, 11.55, "coupon", fontsize=8, color="0.4", ha="right")

    ax.set_xlim(-0.6, xr(half + 0.55))
    ax.set_ylim(z_lo, z_hi)
    ax.set_xlabel("radial from the 13.40 body, exaggerated 8×  (mm true × 8)", fontsize=8)
    ax.set_ylabel("height as printed (mm), true scale", fontsize=8)
    ax.set_title(
        f"{hsz:.2f} hole  ·  14.05 peg  ·  {fmt_mm(past)}",
        fontsize=11, fontweight="bold", color=wall_ink,
    )
    ax.set_facecolor(rgb01(BG))
    fig.tight_layout()
    fig.savefig(out_path, facecolor=rgb01(BG))
    plt.close(fig)
    return Image.open(out_path).convert("RGB")


def legend_row_fit(d, x, y):
    """Draw the hole and peg size chips. Returns the final x."""
    d.text((x, y), "Holes", font=F(16, True), fill=HOLE_INK[13.95])
    x += int(d.textlength("Holes", font=F(16, True))) + 10
    for hsz in HOLE_SIZES:
        d.rectangle((x, y, x + 22, y + 20), fill=HOLE_FILL[hsz], outline=HOLE_INK[hsz])
        d.text((x + 26, y), f"{hsz:.2f}", font=F(15), fill=HOLE_INK[hsz])
        x += 22 + 8 + int(d.textlength(f"{hsz:.2f}", font=F(15))) + 10
    d.text((x, y), "·", font=F(16), fill=MUTED)
    x += 18
    d.text((x, y), "Pegs", font=F(16, True), fill=PEG_INK[14.05])
    x += int(d.textlength("Pegs", font=F(16, True))) + 10
    for psz in [13.95, 14.00, 14.05, 14.10, 14.15]:
        d.rectangle((x, y, x + 22, y + 20), fill=PEG_FILL[psz], outline=PEG_INK[psz])
        d.text((x + 26, y), f"{psz:.2f}", font=F(15), fill=PEG_INK[psz])
        x += 22 + 8 + int(d.textlength(f"{psz:.2f}", font=F(15))) + 10
    d.text((x, y), "·  same size, same lightness", font=F(15), fill=MUTED)
    return x


def color_chip_strip():
    """Standalone swatch for visual QA of the five teals and five violets."""
    im = Image.new("RGB", (900, 200), BG)
    d = ImageDraw.Draw(im)
    d.text((16, 10), "v8 size colors (no shading)", font=F(16, True), fill=INK)
    x = 16
    for hsz in HOLE_SIZES:
        d.rectangle((x, 44, x + 150, 110), fill=HOLE_FILL[hsz], outline=HOLE_INK[hsz], width=2)
        d.text((x + 8, 54), f"hole {hsz:.2f}", font=F(16, True), fill=HOLE_INK[hsz])
        x += 160
    x = 16
    for psz in [13.95, 14.00, 14.05, 14.10, 14.15]:
        d.rectangle((x, 118, x + 150, 184), fill=PEG_FILL[psz], outline=PEG_INK[psz], width=2)
        d.text((x + 8, 128), f"peg {psz:.2f}", font=F(16, True), fill=(255, 255, 255) if psz >= 14.05 else PEG_INK[psz])
        x += 160
    im.save(PREV / "_chips.png")
    return im


# ---------------------------------------------------------------------- main
def main():
    print("loading meshes…")
    coupon = trimesh.load(STL / "fit_coupon.stl", force="mesh")
    pegs = {s: trimesh.load(STL / f"fit_peg_{s:.2f}.stl", force="mesh") for s in set(PEG_SIZES)}

    print("extracting mid-shaft and hole outlines…")
    pegs_poly = {}
    for psz in sorted(set(PEG_SIZES)):
        poly = midshaft_polygon(pegs[psz])
        yspan = float(poly.bounds[2] - poly.bounds[0])
        zspan = float(poly.bounds[3] - poly.bounds[1])
        print(f"  peg {psz:.2f} mid-shaft  y={yspan:.4f}  z={zspan:.4f}")
        if abs(yspan - psz) > 0.01 or abs(zspan - psz) > 0.01:
            print("    WARN span does not match label")
        pegs_poly[psz] = poly
    holes_poly = {}
    for hsz in HOLE_SIZES:
        poly = hole_polygon(coupon, hsz)
        w = float(poly.bounds[2] - poly.bounds[0])
        h = float(poly.bounds[3] - poly.bounds[1])
        print(f"  hole {hsz:.2f} mid-bore  {w:.4f} x {h:.4f}")
        holes_poly[hsz] = poly

    color_chip_strip()

    # ---------- A · coupon + five pegs, oblique, size-colored ----------
    print("render A")
    TITLE_H = 96
    W_A, H_A = 2600, 700
    plot_h = H_A - TITLE_H
    coupon_w, pegs_w = 700, 1900

    azCo, elCo = -82, -32
    cCo = coupon.bounds.mean(0)
    cCo[2] = 0.0
    scaleCo = fit_scale(coupon.vertices, azCo, elCo, cCo, coupon_w, plot_h, margin=0.94)
    im_coupon = render_view([(coupon, colors_coupon)], azCo, elCo, coupon_w, plot_h, cCo, scaleCo)

    gap = 8.0
    itemsA = []
    peg_origin = {}
    for i, psz in enumerate(sorted(set(PEG_SIZES))):
        m = pegs[psz].copy()
        xoff = i * (36.0 + gap)
        m.apply_translation([xoff, 0, 0])
        itemsA.append((m, colors_peg(psz)))
        peg_origin[psz] = xoff
    allA = trimesh.util.concatenate([m for m, _ in itemsA])
    azP, elP = -58, -34
    cP = allA.bounds.mean(0)
    cP[2] = 3.0
    scaleP = fit_scale(allA.vertices, azP, elP, cP, pegs_w, plot_h, margin=0.90)
    im_pegs = render_view(itemsA, azP, elP, pegs_w, plot_h, cP, scaleP)

    tA = Image.new("RGB", (W_A, H_A), BG)
    tA.paste(im_coupon, (0, TITLE_H))
    tA.paste(im_pegs, (coupon_w, TITLE_H))
    dA = ImageDraw.Draw(tA)
    draw_title_block(
        dA,
        "A  ·  whole plate from underneath, oblique  ·  color is size",
        "Each hole region is teal and each peg is violet, using the same size colors as the legend.  "
        "Pegs are shown larger than the coupon so the crush ribs read.  "
        "Each peg lies on its long flat face; ribs are on the other three.  "
        "Labels are on the top as-printed face, far side of this view.",
        W_A,
    )
    hole_labels = [(f"{hsz:.2f}", (hx, 10.0, 0.0), HOLE_INK[hsz]) for hsz, (hx, hy) in HOLE_XY.items()]
    place_labels(dA, hole_labels, azCo, elCo, cCo, scaleCo, coupon_w, plot_h, yoff=TITLE_H)

    def _proj_pegs(pt):
        x, y = project_one(pt, azP, elP, cP, scaleP, pegs_w, plot_h, yoff=TITLE_H)
        return (x + coupon_w, y)

    tag_x, tag_y = [], []
    for psz in sorted(set(PEG_SIZES)):
        x, y = _proj_pegs((peg_origin[psz] + 18.0, 9.0, 0.0))
        tag_x.append(x)
        tag_y.append(y)
    base_y = min(H_A - 22, max(tag_y) + 36)
    for psz, x in zip(sorted(set(PEG_SIZES)), tag_x):
        tag(dA, (x, base_y), f"{psz:.2f}", PEG_INK[psz])

    # Anatomy callouts on the 14.15 peg (rightmost) — no angle colors
    x15 = peg_origin[14.15]
    features_A = [
        ((x15 + 3.0, 16.075, 7.0), "crush rib", PEG_INK[14.15], (120, -90)),
        ((x15 + 18.0, 9.0, 0.0), "flat bed face", (90, 82, 74), (-150, 55)),
        ((x15 + 18.0, 15.7, 8.0), "13.40 body", (110, 90, 50), (-160, -70)),
    ]
    for pt, text, col, (dx, dy) in features_A:
        anc = _proj_pegs(pt)
        lab = (anc[0] + dx, anc[1] + dy)
        lab = (min(max(lab[0], coupon_w + 16), W_A - 16),
               min(max(lab[1], TITLE_H + 8), H_A - 20))
        leader_tag(dA, anc, text, col, lab, font=F(15, True))
        print("A callout", text, "anc", tuple(round(v, 1) for v in anc),
              "lab", tuple(round(v, 1) for v in lab))
    tA.save(PREV / "A.png")

    # ---------- B · comparison ----------
    print("render B comparison")
    tB = make_comparison(pegs_poly, holes_poly, w=2600, h=1080)

    # ---------- C · 14.05 peg in each hole ----------
    print("render C fit sections")
    secs = []
    for hsz in HOLE_SIZES:
        fn = PREV / f"section_{hsz:.2f}.png"
        secs.append(make_e_plot(hsz, fn))

    # ---------- compose ----------
    col_w = 2600 // 5
    EW, EH = secs[0].size
    scale_e = col_w / EW
    eh = int(EH * scale_e)
    secs_r = [s.resize((col_w, eh), Image.Resampling.LANCZOS) for s in secs]

    header_h = 148
    e_title_h = 66
    footer_h = 118
    W = 2600
    H = header_h + tA.size[1] + tB.size[1] + e_title_h + eh + footer_h
    sheet = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(sheet)

    d.text((24, 14), "GridShelf v6.3  ·  leg press-fit test",
           font=F(34, True), fill=INK)
    d.text(
        (24, 56),
        "Color is size: teal holes 13.85–14.05, violet pegs 13.95–14.15, same size, same lightness.  "
        "Default pair: 14.05 peg in a 13.95 hole.  The 0.05 mm steps are shown at 12× in panel B.",
        font=F(16), fill=MUTED,
    )
    legend_row_fit(d, 24, 92)

    y = header_h
    sheet.paste(tA, (0, y))
    y += tA.size[1]
    sheet.paste(tB, (0, y))
    y += tB.size[1]

    d.text(
        (24, y + 8),
        "C  ·  14.05 peg in each hole, mid-bore  ·  wall in the hole’s teal, peg in 14.05 violet  ·  radial 8×, height true",
        font=F(22, True), fill=INK,
    )
    d.text(
        (24, y + 40),
        "Same 14.05 peg, five hole walls.  Mid-bore is a smooth vertical wall.  "
        "Radial 8× so the 0.025–0.10 mm crush reads; height is true scale.  "
        "Interference is the violet band where the rib crosses the wall.",
        font=F(15), fill=MUTED,
    )
    y += e_title_h
    for i, im in enumerate(secs_r):
        sheet.paste(im, (i * col_w, y))
    y += eh

    yb = y + 12
    mx = MAX_FACE["plate"]
    mm, ss_ = divmod(SLICE["seconds"], 60)
    hh, mm = divmod(mm, 60)
    d.text(
        (24, yb),
        f"Prints without supports:  steepest real face {mx:.1f}° on the 14.15 peg,  "
        f"0 mm² past 45° in any 0.2 mm layer,  supports OFF in the sliced P1P 3MF"
        f"  ·  {SLICE['weight']:.2f} g  ·  {hh} h {mm:02d} min  ·  {SLICE['layers']} layers"
        f"  ·  {SLICE['preset']}.",
        font=F(18, True), fill=GREEN_LINE,
    )
    d.text(
        (24, yb + 32),
        "Fit takeaway: the default pair is a 14.05 mm peg in a 13.95 mm hole — 0.05 mm of crush per side on the ribs.  "
        "The hole walls are smooth (no rib pockets); only the pegs have crush ribs.",
        font=F(16), fill=INK,
    )
    d.text(
        (24, yb + 58),
        "Labels are debossed 0.5 mm into the top as-printed face, not the bed, so they are on the far side of a from-underneath view.  "
        "The printed model is unchanged.",
        font=F(14), fill=MUTED,
    )

    sheet.save(OUT_PNG)
    sheet.convert("RGB").save(OUT_PDF, "PDF", resolution=150.0, title="leg_press_fit_explainer_v8")
    print("wrote", OUT_PNG, OUT_PNG.stat().st_size, "size", sheet.size)
    print("wrote", OUT_PDF, OUT_PDF.stat().st_size)


if __name__ == "__main__":
    main()
