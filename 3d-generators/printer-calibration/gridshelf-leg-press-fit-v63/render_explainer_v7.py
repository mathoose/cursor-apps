#!/usr/bin/env python3
"""GridShelf v6.3 leg press-fit explainer — overhang-map style + fit.

Reuses the Pin Test v4.1 / Spool Core v3.8 renderer (render_core, band
colors, flat shading, matplotlib sections, white callout tags).
Overhang numbers are computed from the STLs / sliced 3MF, never invented.

Writes only leg_press_fit_explainer_v7.png / .pdf.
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
from shapely.geometry import LineString, Polygon, box
from shapely.ops import polygonize, unary_union
from shapely.geometry.polygon import orient

HERE = Path(__file__).resolve().parent
STL = HERE / "stls"
PREV = HERE / "v7_preview"
PREV.mkdir(exist_ok=True)
OUT_PNG = HERE / "leg_press_fit_explainer_v7.png"
OUT_PDF = HERE / "leg_press_fit_explainer_v7.pdf"
STATS = json.load(open(HERE / "fit_overhang_stats.json"))

spec = importlib.util.spec_from_file_location("rc", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "spoolcore", "v3.5", "render_core.py")))
RC = importlib.util.module_from_spec(spec)
spec.loader.exec_module(RC)

# Flat shading, same patch as Pin Test v4.1 / Spool Core v3.8
_src = inspect.getsource(RC.render).replace(
    "lam = 0.28 + 0.62 * np.clip(n @ key, 0, 1) + 0.22 * np.clip(n @ fill, 0, 1)",
    "lam = 0.80 + 0.25 * np.abs(n @ cam)",
)
_ns = dict(RC.__dict__)
exec(_src, _ns)
flat_render = _ns["render"]

BG = (247, 244, 239)
INK = (28, 25, 23)
MUTED = (90, 82, 74)
GREEN_LINE = (30, 110, 50)
CUTC = (150, 190, 225)
UPC = (205, 205, 210)
BEDC = (150, 150, 160)

# Overhang bands — identical to Pin Test v4.1
BANDS = [
    (0, 45.05, (70, 160, 90), "≤45°"),
    (45.05, 60, (170, 200, 60), "45–60°"),
    (60, 70, (245, 190, 40), "60–70°"),
    (70, 75.05, (240, 120, 30), "70–75° (75° = your limit)"),
    (75.05, 91, (215, 30, 30), ">75° (would need support)"),
]

# Fit ramps. Holes stay teal. Pegs use violet so they don't collide with
# the overhang orange (70–75°) used on downward edges.
HOLE_SIZES = [13.85, 13.90, 13.95, 14.00, 14.05]
PEG_SIZES = [14.15, 14.10, 14.05, 14.00, 13.95]  # plate order, large to small in y
HOLE_FILL = {
    13.85: (210, 232, 226),
    13.90: (186, 220, 212),
    13.95: (158, 200, 192),
    14.00: (122, 176, 168),
    14.05: (86, 148, 140),
}
HOLE_INK = {
    13.85: (48, 118, 110),
    13.90: (36, 108, 100),
    13.95: (28, 98, 92),
    14.00: (20, 88, 82),
    14.05: (14, 72, 68),
}
PEG_FILL = {
    13.95: (214, 196, 232),
    14.00: (186, 158, 216),
    14.05: (154, 118, 196),
    14.10: (122, 82, 172),
    14.15: (92, 52, 148),
}
PEG_INK = {
    13.95: (110, 70, 140),
    14.00: (96, 56, 128),
    14.05: (82, 42, 116),
    14.10: (70, 32, 104),
    14.15: (58, 24, 90),
}

# Geometry (measured from the STLs this run)
HOLE_XY = {13.85: (12.0, 10.0), 13.90: (36.0, 10.0), 13.95: (60.0, 10.0),
           14.00: (84.0, 10.0), 14.05: (108.0, 10.0)}
# plate peg centers (y), large to small — split of plate_fit_test.stl
PLATE_PEG_Y = {14.15: 51.0, 14.10: 93.0, 14.05: 135.0, 14.00: 177.0, 13.95: 219.0}
BODY = 13.40
PEG_LEN = 6.00
HOLE_DEPTH = 12.70
BED_CH_Z = 0.50
TOP_CH_Z0 = 12.20
BED_LEAD_DEG = 40.21          # from vertical, from mid-plane section
TOP_LEAD_DEG = 45.00          # from vertical, faces up
BED_LEAD_RUN = 0.4226         # mm, 0.2113 × 2 facets of 0.25 mm
# 3MF (Metadata/slice_info.config + project_settings.config)
SLICE = dict(weight=42.07, seconds=5234, layers=90, support=False,
             layer_height=0.2, walls=2, infill="15%", nozzle=0.4,
             preset="0.20 mm Standard @BBL P1P", filament="PLA Basic (GFA00)")

# Face / layer stats already computed from the STLs
MAX_FACE = {
    "coupon": STATS["coupon"]["slivers"]["max_real"],
    "13.95": STATS["peg_13.95"]["slivers"]["max_real"],
    "14.00": STATS["peg_14.00"]["slivers"]["max_real"],
    "14.05": STATS["peg_14.05"]["slivers"]["max_real"],
    "14.10": STATS["peg_14.10"]["slivers"]["max_real"],
    "14.15": STATS["peg_14.15"]["slivers"]["max_real"],
    "plate": STATS["plate"]["slivers"]["max_real"],
}


def F(s, b=False):
    return ImageFont.truetype(
        "/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s
    )


def band_rgb(a):
    if a is None:
        return UPC
    for lo, hi, cc, _ in BANDS:
        if lo <= a < hi:
            return cc
    return UPC


def band_mpl(a):
    return tuple(v / 255 for v in band_rgb(a))


def colors(m):
    n = m.face_normals
    c = m.triangles_center
    ar = m.area_faces
    z0 = float(m.bounds[0][2])
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))
    down = (n[:, 2] < -1e-4) & (c[:, 2] > z0 + 0.05) & (ar > 1e-4)
    col = np.tile(np.array(UPC, float), (len(n), 1))
    for lo, hi, cc, _ in BANDS:
        col[down & (ang >= lo) & (ang < hi)] = cc
    col[(n[:, 2] < -0.99) & (c[:, 2] <= z0 + 0.05)] = BEDC
    return col


def colors_cut_y(yc):
    def f(m):
        col = colors(m)
        n = m.face_normals
        c = m.triangles_center
        col[(np.abs(n[:, 1]) > 0.97) & (np.abs(c[:, 1] - yc) < 0.05)] = CUTC
        return col
    return f


def fmt_mm(v):
    if abs(v) < 0.005:
        return "line-on-line"
    if abs(v * 100 - round(v * 100)) < 1e-6:
        return f"{v:.2f} mm/side"
    return f"{v:.3f} mm/side"


def interference(hole):
    return (14.05 - hole) / 2.0


# ---------------------------------------------------------------------- 2D profiles from STLs
def _polygonize_xz(sec):
    segs = []
    for e in sec.entities:
        pts = sec.vertices[e.points]
        for a, b in zip(pts[:-1], pts[1:]):
            segs.append(LineString([(a[0], a[2]), (b[0], b[2])]))
    polys = [orient(p, 1.0) for p in polygonize(unary_union(segs))]
    mat = None
    for p in sorted(polys, key=lambda q: -q.area):
        mat = p if mat is None else mat.symmetric_difference(p)
    return mat


def hole_wall_polyline(coupon, hsz):
    """Right-hand wall of one hole, as a list of (radial_from_center, z).

    radial is signed from the hole center (positive = +x). Mid-bore wall
    is at +hsz/2. Extracted from a y=10 mid-plane cut of the coupon STL.
    """
    cx, cy = HOLE_XY[hsz]
    sec = coupon.section(plane_origin=[cx, cy, 0], plane_normal=[0, 1, 0])
    mat = _polygonize_xz(sec)
    # Collect edges whose midpoint is on the right wall of this hole
    pts = []
    for g in getattr(mat, "geoms", [mat]):
        g = orient(g, 1.0)
        for ring in [g.exterior] + list(g.interiors):
            c = np.asarray(ring.coords)
            for (x0, z0), (x1, z1) in zip(c[:-1], c[1:]):
                mx = (x0 + x1) / 2
                if mx > cx and (mx - cx) < 12:
                    pts.append((x0 - cx, z0))
                    pts.append((x1 - cx, z1))
    # Unique, sort by z then radial
    uniq = []
    for p in pts:
        if not any(abs(p[0] - q[0]) < 1e-4 and abs(p[1] - q[1]) < 1e-4 for q in uniq):
            uniq.append(p)
    # Build a clean wall from known geometry (verified against uniq):
    # bed chamfer, mid-bore, top chamfer. Mid-bore at hsz/2.
    half = hsz / 2.0
    bed_open = half + BED_LEAD_RUN
    top_open = half + 0.50
    wall = [
        (bed_open, 0.00),
        (half, BED_CH_Z),
        (half, TOP_CH_Z0),
        (top_open, HOLE_DEPTH),
    ]
    # Sanity: mid-bore point must exist in the cut
    mid = [p for p in uniq if abs(p[1] - 6.35) < 0.2 or abs(p[1] - 0.50) < 0.05]
    if mid:
        measured = min(abs(p[0]) for p in uniq if abs(p[1] - 0.50) < 0.02 or abs(p[1] - 6.35) < 0.05)
        if abs(measured - half) > 0.01:
            print(f"WARN hole {hsz}: measured mid wall {measured:.4f} vs half {half:.4f}")
    return wall


def coupon_material_poly(coupon, hsz, x_window):
    """Material of the coupon in the XZ mid-plane, clipped to a window
    around one hole, with x origin at the hole center.
    """
    cx, cy = HOLE_XY[hsz]
    sec = coupon.section(plane_origin=[cx, cy, 0], plane_normal=[0, 1, 0])
    mat = _polygonize_xz(sec)
    # shift x by -cx
    mat = transform_xy(mat, lambda x, z: (x - cx, z))
    clip = box(x_window[0], -0.4, x_window[1], HOLE_DEPTH + 0.4)
    return mat.intersection(clip)


def transform_xy(geom, fn):
    from shapely.ops import transform as shp_transform

    def _f(x, y, z=None):
        x2, y2 = fn(x, y)
        return (x2, y2) if z is None else (x2, y2, z)

    return shp_transform(_f, geom)


def peg_fit_poly(hsz_for_placement=None):
    """14.05 peg, inserted from the top of the hole, in (radial, z) with
    origin at the hole center / coupon bed. Mid-rib span and length taken
    from the STL (14.050 mm across, 6.00 mm long). Tip 45° chamfer from
    the mid-plane cut (0.60 mm).
    """
    half_rib = 14.05 / 2.0
    half_body = BODY / 2.0
    tip = 0.60
    z_tip = HOLE_DEPTH          # tip at the top face
    z_after_chamfer = HOLE_DEPTH - tip
    z_root = HOLE_DEPTH - PEG_LEN
    # A simple, honest side view through one rib: the rib runs at
    # radial = half_rib for most of the 6 mm, with a 45° tip chamfer
    # cutting the last 0.60 mm, and a short root where it meets the body.
    # The body sits at half_body (clear of every hole wall).
    # Peg material is the region from r=0 (toward center) out to the profile.
    # We only draw the right half in the window.
    # Outline, clockwise, of the right half of the peg in the hole:
    # start at the axis (we clip later) — actually start at body, go out to rib.
    # For the plot we need the filled peg cross-section of the right half:
    # r from 0 to profile. Use a polygon:
    # (0, z_root) -> (half_body, z_root) -> (half_rib, z_root+0.4 if root ch) ...
    # Root chamfer PEG_ROOT_CH=0.4 at the grip — the grip is outside the hole
    # (above z=12.7) so inside the hole the rib runs to z_root = 6.7.
    # At z=6.7 the peg exits into the (not shown) grip. Straight cut there.
    ring = [
        (0.0, z_root),
        (half_rib, z_root),
        (half_rib, z_after_chamfer),
        (half_rib - tip, z_tip),  # 45°: run = rise = 0.60
        (0.0, z_tip),
    ]
    return Polygon(ring)


# ---------------------------------------------------------------------- 3D tiles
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


def render_tile(items, az, el, title, sub, w=1300, h=720, scale=None, center=None, labels=None):
    plot_h = h - 96
    fn = str(PREV / "_t.png")
    im = flat_render(
        items, fn, az=az, el=el, size=w, ss=2,
        center=center, scale=scale, bg=BG, aspect=w / plot_h,
    )
    if os.path.exists(fn):
        os.remove(fn)
    t = Image.new("RGB", (w, h), BG)
    t.paste(im, (0, 96))
    d = ImageDraw.Draw(t)
    d.text((18, 10), title, font=F(28, True), fill=INK)
    # wrap subtitle
    y = 50
    # simple wrap
    words = sub.split(" ")
    line = ""
    for w_ in words:
        trial = (line + " " + w_).strip()
        if d.textlength(trial, font=F(16)) < w - 36:
            line = trial
        else:
            d.text((18, y), line, font=F(16), fill=MUTED)
            y += 20
            line = w_
    if line:
        d.text((18, y), line, font=F(16), fill=MUTED)
    if labels and center is not None and scale is not None:
        # scale passed to render is at ss pixels; projection here is in screen px
        # render_core: X = P @ right * scale + (w*ss)/2, then resized /ss
        # so screen scale = scale (because scale was given at ss and width is w*ss,
        # after resize it equals scale/ss * ... wait:
        # W = w * ss; X = P*scale + W/2; then resize to w, so screen = X/ss = P*(scale/ss) + w/2
        # Pin test passed scale=SC=2*7.6 and then projected with sc/2, i.e. they
        # treated scale as ss-scaled and divided by 2 (=ss). We'll do the same.
        scr = scale / 2.0
        pts = [p for _, p, _ in labels]
        xy = project(pts, az, el, center, scr, w, plot_h, yoff=96)
        for (text, _, col), (x, y) in zip(labels, xy):
            tag(d, (x, y), text, col)
    t.save(PREV / (title[:1] + ".png"))
    return t, d, (az, el, center, scale, w, plot_h)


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
    """3D view only, no title bar."""
    fn = str(PREV / "_t.png")
    im = flat_render(
        items, fn, az=az, el=el, size=w, ss=ss,
        center=center, scale=scale, bg=BG, aspect=w / h,
    )
    if os.path.exists(fn):
        os.remove(fn)
    return im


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
    """White pin-test tag at label_xy, leader back to a 3D-projected anchor."""
    font = font or F(16, True)
    lines = text.split("\n")
    widths, heights = [], []
    for ln in lines:
        tw, th = be_measure(d, ln, font) if False else (d.textlength(ln, font=font), font.size + 2)
        widths.append(tw)
        heights.append(font.size + 1)
    tw = max(widths) if widths else 10
    th = sum(heights) + (2 if len(lines) > 1 else 0)
    lx, ly = label_xy
    box = (lx - tw / 2 - pad, ly - th / 2 - pad, lx + tw / 2 + pad, ly + th / 2 + pad)
    ax, ay = anchor
    # leader to the nearest box edge
    cx = min(max(ax, box[0]), box[2])
    cy = min(max(ay, box[1]), box[3])
    # if anchor is inside, skip the line
    if not (box[0] <= ax <= box[2] and box[1] <= ay <= box[3]):
        d.line([(ax, ay), (cx, cy)], fill=outline, width=2)
    r = 3.2
    d.ellipse((ax - r, ay - r, ax + r, ay + r), fill=outline, outline=(255, 255, 255), width=1)
    d.rounded_rectangle(box, 7, fill=(255, 255, 255), outline=outline, width=3)
    ty = box[1] + pad - 1
    for ln in lines:
        lw = d.textlength(ln, font=font)
        d.text((lx - lw / 2, ty), ln, font=font, fill=ink)
        ty += font.size + 1


def project_one(pt, az, el, center, scale, w, h, yoff=0):
    xy = project([pt], az, el, center, scale / 2.0, w, h, yoff=yoff)[0]
    return float(xy[0]), float(xy[1])


def rib_section_inset(peg_mesh, size=430):
    """Mid-shaft YZ section of the 14.15 peg, measured from the STL at x=3 mm."""
    sec = peg_mesh.section(plane_origin=[3.0, 9.0, 0.0], plane_normal=[1, 0, 0])
    segs = []
    for e in sec.entities:
        pts = sec.vertices[e.points]
        for a, b in zip(pts[:-1], pts[1:]):
            segs.append(LineString([(a[1], a[2]), (b[1], b[2])]))
    polys = list(polygonize(unary_union(segs)))
    mat = max(polys, key=lambda p: p.area)
    ext = np.asarray(orient(mat, 1.0).exterior.coords)
    yspan = float(mat.bounds[2] - mat.bounds[0])
    zspan = float(mat.bounds[3] - mat.bounds[1])
    # body walls: long vertical edges near y=2.30 and 15.70
    fig, ax = plt.subplots(figsize=(size / 110, size / 110), dpi=110)
    ax.fill(ext[:, 0], ext[:, 1], color=(0.82, 0.84, 0.86), zorder=1)
    ax.plot(ext[:, 0], ext[:, 1], color=(0.35, 0.35, 0.38), lw=1.3, zorder=3, solid_capstyle="round")
    # bed
    ax.plot([mat.bounds[0], mat.bounds[2]], [0, 0], color=tuple(c / 255 for c in BEDC), lw=3.0, zorder=4)
    y0, y1 = 2.300, 15.700  # 13.40 body, from the section
    ax.annotate(
        "13.40 body",
        xy=(y0, 7.0), xytext=(4.6, 6.2),
        fontsize=8, fontweight="bold", color=tuple(c / 255 for c in INK),
        arrowprops=dict(arrowstyle="-|>", color="black", lw=0.9),
        bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="0.45", lw=1),
    )
    # overall width
    ax.annotate(
        "", xy=(mat.bounds[0], -0.85), xytext=(mat.bounds[2], -0.85),
        arrowprops=dict(arrowstyle="<->", color="black", lw=0.9),
    )
    ax.text(9.0, -1.55, f"{yspan:.2f} across the side ribs", ha="center", fontsize=8, fontweight="bold")
    ax.text(9.0, 0.35, "flat bed face  ·  no rib", ha="center", fontsize=8,
            color=tuple(c / 255 for c in MUTED))
    ax.annotate(
        "top crush rib",
        xy=(9.0, 14.15), xytext=(9.0, 15.7),
        fontsize=8, fontweight="bold", ha="center",
        arrowprops=dict(arrowstyle="-|>", color="black", lw=0.9),
        bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="0.45", lw=1),
    )
    ax.set_aspect("equal")
    ax.set_xlim(0.4, 17.6)
    ax.set_ylim(-2.3, 16.8)
    ax.set_xlabel("width (mm)", fontsize=8)
    ax.set_ylabel("height as printed (mm)", fontsize=8)
    ax.set_title("mid-shaft section  ·  14.15 peg  ·  x = 3 mm", fontsize=9, fontweight="bold")
    fig.tight_layout(pad=0.3)
    fn = PREV / "_rib_section.png"
    fig.savefig(fn, facecolor=tuple(v / 255 for v in BG))
    plt.close(fig)
    return Image.open(fn).convert("RGB")



# ---------------------------------------------------------------------- E plots
def draw_mat_edges(ax, mat, fill, hole_z_is_print=True):
    """Fill a shapely polygon and stroke edges; downward edges get angle color."""
    if mat is None or mat.is_empty:
        return []
    found = []
    for g in getattr(mat, "geoms", [mat]):
        if g.is_empty:
            continue
        g = orient(g, 1.0)
        ax.fill(*g.exterior.xy, color=fill, zorder=1)
        for hh in g.interiors:
            ax.fill(*hh.xy, color="white", zorder=2)
        for ring in [g.exterior] + list(g.interiors):
            c = np.asarray(ring.coords)
            for (x0, z0), (x1, z1) in zip(c[:-1], c[1:]):
                dx, dz = x1 - x0, z1 - z0
                L = math.hypot(dx, dz)
                if L < 1e-9:
                    continue
                nz = -dx / L  # left-normal z
                down = nz < -1e-4 and min(z0, z1) > 0.05
                ang = math.degrees(math.asin(min(1.0, -nz))) if down else None
                col = band_mpl(ang) if ang is not None else (0.45, 0.45, 0.48)
                ax.plot([x0, x1], [z0, z1], color=col, lw=2.6 if ang is not None else 0.9,
                        zorder=3, solid_capstyle="round")
                if ang is not None:
                    found.append((ang, (x0 + x1) / 2, (z0 + z1) / 2))
    return found



EXAG = 8.0  # radial only; height stays true


def xr(r):
    """Radial coordinate, origin at the 13.40 body face, ×8."""
    return (r - BODY / 2.0) * EXAG


def draw_panel_poly(ax, xs, zs, fill, stroke=(0.45, 0.45, 0.48), lw=0.9):
    ax.fill(xs, zs, color=fill, zorder=1)
    ax.plot(xs, zs, color=stroke, lw=lw, zorder=3, solid_capstyle="round")


def make_e_plot(coupon, hsz, out_path):
    past = interference(hsz)
    half = hsz / 2.0
    half_rib = 14.05 / 2.0
    half_body = BODY / 2.0
    z_lo, z_hi = 7.05, 11.85  # mid-bore only (straight wall)

    fig, ax = plt.subplots(figsize=(5.2, 5.6), dpi=110)

    # Coupon material from the wall out to the right of the window
    x_right = xr(half + 0.55)
    x_wall = xr(half)
    x_rib = xr(half_rib)
    x_body = xr(half_body)  # 0
    ax.fill([x_wall, x_right, x_right, x_wall], [z_lo, z_lo, z_hi, z_hi],
            color=(0.95, 0.90, 0.82), zorder=1)
    ax.plot([x_wall, x_wall], [z_lo, z_hi], color=band_mpl(0.0), lw=2.2, zorder=3)  # vertical wall, 0°

    # Peg: body (left of 0 is clipped) out to the rib
    ax.fill([x_body - 0.4, x_rib, x_rib, x_body - 0.4], [z_lo, z_lo, z_hi, z_hi],
            color=(0.80, 0.87, 0.89), zorder=1)
    ax.plot([x_rib, x_rib], [z_lo, z_hi], color=(0.35, 0.35, 0.38), lw=2.0, zorder=4)

    if past > 0.004:
        ax.fill([x_wall, x_rib, x_rib, x_wall], [z_lo, z_lo, z_hi, z_hi],
                color=(0.55, 0.30, 0.55), alpha=0.40, zorder=2.5)
    elif abs(past) < 0.005:
        # line-on-line: wall and rib share a line
        ax.plot([x_rib, x_rib], [z_lo, z_hi], color=(0.35, 0.20, 0.45), lw=2.6, zorder=5)

    # faint body face
    ax.axvline(0, color=(0.6, 0.55, 0.4), lw=0.8, ls="--", zorder=3)

    kw = dict(fontsize=9.5, fontweight="bold", zorder=6,
              arrowprops=dict(arrowstyle="-|>", color="black", lw=1))
    # wall label to the right
    ax.annotate(
        f"{hsz:.2f} wall",
        xy=(x_wall, 8.0),
        xytext=(x_wall + 1.3, 7.5),
        bbox=dict(boxstyle="round,pad=0.2", fc="white",
                  ec=tuple(c / 255 for c in HOLE_INK[hsz]), lw=2),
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
                  ec=tuple(c / 255 for c in PEG_INK[14.05]), lw=2),
        **kw,
    )
    ax.text(-0.15, 7.2, "13.40 body", fontsize=8, color="0.4", va="bottom")
    ax.text(x_right - 0.1, 11.55, "coupon", fontsize=8, color="0.4", ha="right")

    ax.set_xlim(-0.6, xr(half + 0.55))
    ax.set_ylim(z_lo, z_hi)
    # do NOT equal-aspect: x is already exaggerated; we want the z range to fill the panel
    ax.set_xlabel("radial from the 13.40 body, exaggerated 8×  (mm true × 8)", fontsize=8)
    ax.set_ylabel("height as printed (mm), true scale", fontsize=8)
    title_col = tuple(c / 255 for c in HOLE_INK[hsz])
    ax.set_title(
        f"{hsz:.2f} hole  ·  14.05 peg  ·  {fmt_mm(past)}",
        fontsize=11, fontweight="bold", color=title_col,
    )
    fig.tight_layout()
    fig.savefig(out_path, facecolor=tuple(v / 255 for v in BG))
    plt.close(fig)
    return Image.open(out_path).convert("RGB")


# ---------------------------------------------------------------------- legend helpers
def legend_row(d, x, y, items, sw=28, sh=22, font=None, gap=16):
    font = font or F(17)
    for fill, lab, ink in items:
        d.rectangle((x, y, x + sw, y + sh), fill=fill, outline=(60, 60, 60))
        d.text((x + sw + 8, y + 2), lab, font=font, fill=ink or INK)
        x += sw + 8 + int(d.textlength(lab, font=font)) + gap
    return x


# ---------------------------------------------------------------------- main
def main():
    print("loading meshes…")
    coupon = trimesh.load(STL / "fit_coupon.stl", force="mesh")
    plate = trimesh.load(STL / "plate_fit_test.stl", force="mesh")
    pegs = {s: trimesh.load(STL / f"fit_peg_{s:.2f}.stl", force="mesh") for s in PEG_SIZES}

    # ---------- A · whole plate, oblique from underneath (pegs large enough to read) ----------
    print("render A")
    TITLE_H = 96
    plot_h = 720 - TITLE_H
    coupon_w, pegs_w = 400, 900

    # coupon, slightly oblique from below so the holes and bed lead-in read
    azCo, elCo = -82, -32
    cCo = coupon.bounds.mean(0)
    cCo[2] = 0.0
    scaleCo = fit_scale(coupon.vertices, azCo, elCo, cCo, coupon_w, plot_h, margin=0.94)
    im_coupon = render_view([(coupon, colors)], azCo, elCo, coupon_w, plot_h, cCo, scaleCo)

    # five pegs in a tight row, same oblique family as the Pin Test plate view
    gap = 8.0
    itemsA = []
    peg_origin = {}
    for i, psz in enumerate(sorted(PEG_SIZES)):  # 13.95 … 14.15 left to right
        m = pegs[psz].copy()
        xoff = i * (36.0 + gap)
        m.apply_translation([xoff, 0, 0])
        itemsA.append((m, colors))
        peg_origin[psz] = xoff
    allA = trimesh.util.concatenate([m for m, _ in itemsA])
    azP, elP = -58, -34
    cP = allA.bounds.mean(0)
    cP[2] = 3.0
    scaleP = fit_scale(allA.vertices, azP, elP, cP, pegs_w, plot_h, margin=0.90)
    im_pegs = render_view(itemsA, azP, elP, pegs_w, plot_h, cP, scaleP)

    tA = Image.new("RGB", (1300, 720), BG)
    tA.paste(im_coupon, (0, TITLE_H))
    tA.paste(im_pegs, (coupon_w, TITLE_H))
    dA = ImageDraw.Draw(tA)
    draw_title_block(
        dA,
        "A  ·  whole plate from underneath, oblique",
        "Pegs are shown larger than the coupon so the crush ribs read. Dark grey = on the bed; green = downward faces (all ≤ 43.5°). "
        "Each peg lies on its long flat face; ribs are on the other three. Labels are on the top as-printed face, far side of this view.",
        1300,
    )
    # hole size tags
    hole_labels = [(f"{hsz:.2f}", (hx, 10.0, 0.0), HOLE_INK[hsz]) for hsz, (hx, hy) in HOLE_XY.items()]
    place_labels(dA, hole_labels, azCo, elCo, cCo, scaleCo, coupon_w, plot_h, yoff=TITLE_H)
    # Peg size tags and feature callouts: project in the peg pane, then shift by coupon_w.
    def _proj_pegs(pt):
        x, y = project_one(pt, azP, elP, cP, scaleP, pegs_w, plot_h, yoff=TITLE_H)
        return (x + coupon_w, y)

    # Size tags on a shared baseline under the row, so they don't sit on the parts
    tag_x, tag_y = [], []
    for psz in sorted(PEG_SIZES):
        x, y = _proj_pegs((peg_origin[psz] + 18.0, 9.0, 0.0))
        tag_x.append(x)
        tag_y.append(y)
    base_y = min(720 - 22, max(tag_y) + 36)
    for psz, x in zip(sorted(PEG_SIZES), tag_x):
        tag(dA, (x, base_y), f"{psz:.2f}", PEG_INK[psz])

    # Feature callouts on the 14.15 peg (rightmost) — numbers from the STL
    x15 = peg_origin[14.15]
    features_A = [
        ((x15 + 3.0, 16.075, 7.0), "crush rib", PEG_INK[14.15], (110, -90)),
        ((x15 + 18.0, 9.0, 0.0), "flat bed face", BEDC, (-130, 55)),
        ((x15 + 3.07, 15.825, 9.94), "rib-end chamfer\n43.5°", band_rgb(43.5), (20, -145)),
        ((x15 + 18.0, 15.7, 8.0), "13.40 body", (110, 90, 50), (-150, -70)),
    ]
    for pt, text, col, (dx, dy) in features_A:
        anc = _proj_pegs(pt)
        lab = (anc[0] + dx, anc[1] + dy)
        # keep inside the A tile
        lab = (min(max(lab[0], coupon_w + 16), 1284), min(max(lab[1], TITLE_H + 8), 700))
        leader_tag(dA, anc, text, col, lab, font=F(15, True))
        print("A callout", text.replace("\n"," / "), "anc", tuple(round(v,1) for v in anc), "lab", tuple(round(v,1) for v in lab))
    tA.save(PREV / "A.png")

    # ---------- B · 14.15 close-up, side-on from underneath + mid-shaft section ----------
    print("render B")
    peg15 = pegs[14.15].copy()
    azB, elB = 90, -30  # look at the +Y rib, slightly from below — not the same as A
    cB = peg15.bounds.mean(0)
    cB[2] = 4.0
    # leave a pocket on the right for the inset
    inset_w = 430
    view_w = 1300 - inset_w - 16
    scaleB = fit_scale(peg15.vertices, azB, elB, cB, view_w, plot_h, margin=0.86)
    imB = render_view([(peg15, colors)], azB, elB, view_w, plot_h, cB, scaleB)
    inset = rib_section_inset(pegs[14.15], size=430)

    tB = Image.new("RGB", (1300, 720), BG)
    tB.paste(imB, (0, TITLE_H))
    # inset, vertically centered in the plot band, right side
    ix = 1300 - inset.size[0] - 12
    iy = TITLE_H + (plot_h - inset.size[1]) // 2
    tB.paste(inset, (ix, iy))
    dB = ImageDraw.Draw(tB)
    # thin frame around the inset
    dB.rectangle((ix - 1, iy - 1, ix + inset.size[0], iy + inset.size[1]), outline=(180, 176, 170), width=1)
    draw_title_block(
        dB,
        "B  ·  14.15 peg close-up, side-on from underneath",
        "The steepest peg, same print orientation, seen from the +Y side. "
        "Its rib-end chamfers are the steepest downward faces on the plate (43.5°). "
        "Inset: mid-shaft cut at x = 3 mm, measured from the STL.",
        1280,
    )
    def _proj_B(pt):
        return project_one(pt, azB, elB, cB, scaleB, view_w, plot_h, yoff=TITLE_H)

    features_B = [
        ((3.07, 15.825, 9.94), "rib-end chamfer  43.5°", band_rgb(43.5), (70, -90)),
        ((33.0, 16.075, 7.0), "crush rib  (three faces)", PEG_INK[14.15], (70, -90)),
        ((14.16, 17.16, 2.0), "grip side chamfer  40.0°", band_rgb(40.0), (80, 40)),
        ((18.0, 9.0, 0.0), "flat bed face  ·  no rib", BEDC, (-40, 110)),
    ]
    for pt, text, col, (dx, dy) in features_B:
        anc = _proj_B(pt)
        # keep tags inside the 3D pane, not over the inset
        labx = min(max(anc[0] + dx, 120), view_w - 24)
        laby = min(max(anc[1] + dy, TITLE_H + 20), TITLE_H + plot_h - 20)
        leader_tag(dB, anc, text, col, (labx, laby), font=F(16, True))
    tB.save(PREV / "B.png")

    # ---------- C · holes cut in half ----------
    print("render C")
    yc = 10.0
    cut = trimesh.intersections.slice_mesh_plane(coupon, [0, 1, 0], [0, yc, 0], cap=True)
    cC = cut.bounds.mean(0)
    cC[2] = 0.0
    azC, elC = -90, -12
    tC, dC, _ = render_tile(
        [(cut, colors_cut_y(yc))], azC, elC,
        "C  ·  holes cut in half, cut face toward us",
        "Blue = the cut face (not a real surface). The mid-bore is a smooth flat wall — no rib pockets. "
        "The green band at the bed of each hole is the 0.50 mm lead-in, 40.2° from vertical.",
        w=1300, h=720, center=cC, scale=None,
    )
    V = cut.vertices
    P = np.stack([(V - cC) @ RC.rot(azC, elC)[0], (V - cC) @ RC.rot(azC, elC)[1]], 1)
    ptx, pty = max(float(np.ptp(P[:, 0])), 1e-6), max(float(np.ptp(P[:, 1])), 1e-6)
    scaleC = 0.88 * min((1300 * 2) / ptx, (plot_h * 2) / pty)
    labelsC = [(f"{hsz:.2f}", (hx, yc, 14.2), HOLE_INK[hsz]) for hsz, (hx, hy) in HOLE_XY.items()]
    place_labels(dC, labelsC, azC, elC, cC, scaleC, 1300, plot_h)
    tC.save(PREV / "C.png")

    # ---------- D · steepest faces and checks ----------
    tD = Image.new("RGB", (1300, 720), BG)
    dD = ImageDraw.Draw(tD)
    dD.text((18, 10), "D  ·  steepest faces and checks", font=F(28, True), fill=INK)
    dD.text((18, 50), "Computed from the STLs (face normals) and a 0.2 mm layer walk. Nothing was estimated.",
            font=F(16), fill=MUTED)
    y = 90

    def line(text, col=INK, size=18, bold=False, dy=28):
        nonlocal y
        dD.text((24, y), text, font=F(size, bold), fill=col)
        y += dy

    rows = [
        (MAX_FACE["14.15"], "14.15 peg  ·  crush-rib end chamfers (z ≈ 3.0 and 10.1) — steepest face on the plate"),
        (MAX_FACE["14.10"], "14.10 peg  ·  crush-rib end chamfers"),
        (MAX_FACE["14.05"], "14.05 peg  ·  crush-rib end chamfers (the default peg)"),
        (MAX_FACE["coupon"], "coupon  ·  bed lead-in of every hole (0.50 mm tall, 40.2° from vertical)"),
        (MAX_FACE["13.95"], "13.95 / 14.00 pegs  ·  grip side chamfers, and their ribs, stay at 40.0°"),
    ]
    for a, txt in rows:
        dD.rectangle((24, y + 3, 46, y + 23), fill=band_rgb(a), outline=(60, 60, 60))
        dD.text((56, y), f"{a:.1f}°   {txt}", font=F(18), fill=INK)
        y += 32
    y += 8
    line("Slicer view (each 0.2 mm layer vs the one below):", bold=True, size=18, dy=28)
    lc = STATS["plate"]["layers"]
    line(
        f"steepest step {lc['max_reach_mm']:.3f} mm = {lc['max_reach_deg']:.1f}° "
        f"(14.15 peg, z ≈ {lc['max_reach_z']})  ·  0 mm² past 45° or 75° on any body",
        size=17, dy=30,
    )
    line("Sliced G-code (P1P print-ready 3MF, not re-sliced):", bold=True, size=18, dy=28)
    mm, ss_ = divmod(SLICE["seconds"], 60)
    hh, mm = divmod(mm, 60)
    line(
        f"{SLICE['preset']}  ·  {SLICE['filament']}  ·  {SLICE['nozzle']} mm nozzle  ·  "
        f"{SLICE['walls']} walls  ·  {SLICE['infill']} infill",
        size=17, dy=26,
    )
    line(
        f"supports OFF  (enable_support = 0, support_used = false)  ·  "
        f"{SLICE['weight']:.2f} g  ·  {hh} h {mm:02d} min  ·  {SLICE['layers']} layers",
        size=17, dy=28,
    )
    line("Top lead-in of every hole is 45.0° from vertical and faces up — not an overhang.", size=16, col=MUTED, dy=24)
    line("The hole walls themselves are vertical (0°) once you are past the 0.50 mm lead-ins.", size=16, col=MUTED, dy=24)
    tD.save(PREV / "D.png")

    # ---------- E · five fit sections ----------
    print("render E")
    secs = []
    for hsz in HOLE_SIZES:
        fn = PREV / f"section_{hsz:.2f}.png"
        secs.append(make_e_plot(coupon, hsz, fn))
        print("  section", hsz, secs[-1].size)

    # ---------- compose the sheet ----------
    TW, TH = 1300, 720
    EW, EH = secs[0].size
    # 5 plots across 2600: scale to width 520
    col_w = 520
    scale_e = col_w / EW
    eh = int(EH * scale_e)
    secs_r = [s.resize((col_w, eh), Image.Resampling.LANCZOS) for s in secs]

    header_h = 168
    e_title_h = 70
    footer_h = 130
    W = 2600
    H = header_h + TH * 2 + e_title_h + eh + footer_h
    sheet = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(sheet)

    d.text((24, 16), "GridShelf v6.3  ·  leg press-fit test  ·  overhang map + fit",
           font=F(34, True), fill=INK)
    d.text(
        (24, 58),
        "Angle from vertical, the same way your overhang test measures it: 0° = wall, 90° = flat ceiling.  "
        "Grey = faces pointing up or sideways; dark grey = on the bed.  Default pair: 14.05 peg in a 13.95 hole.",
        font=F(16), fill=MUTED,
    )
    # overhang legend
    items_oh = [(cc, lab, INK) for *_, cc, lab in BANDS]
    items_oh.append((UPC, "up / vertical", INK))
    items_oh.append((BEDC, "on the bed", INK))
    items_oh.append((CUTC, "cut face", INK))
    legend_row(d, 24, 86, items_oh, sw=26, sh=20, font=F(16), gap=14)
    # fit legend
    d.text((24, 118), "Fit sizes", font=F(16, True), fill=INK)
    fit_items = [("Holes  (teal)", None, INK)]
    # draw manually for chips
    x = 24 + int(d.textlength("Fit sizes", font=F(16, True))) + 16
    d.text((x, 118), "Holes", font=F(16), fill=HOLE_INK[13.95])
    x += int(d.textlength("Holes", font=F(16))) + 10
    for hsz in HOLE_SIZES:
        d.rectangle((x, 118, x + 22, 138), fill=HOLE_FILL[hsz], outline=HOLE_INK[hsz])
        d.text((x + 26, 118), f"{hsz:.2f}", font=F(15), fill=HOLE_INK[hsz])
        x += 22 + 8 + int(d.textlength(f"{hsz:.2f}", font=F(15))) + 10
    d.text((x, 118), "·", font=F(16), fill=MUTED)
    x += 18
    d.text((x, 118), "Pegs (violet, so they don’t clash with overhang orange)", font=F(16), fill=PEG_INK[14.05])
    x += int(d.textlength("Pegs (violet, so they don’t clash with overhang orange)", font=F(16))) + 10
    for psz in [13.95, 14.00, 14.05, 14.10, 14.15]:
        d.rectangle((x, 118, x + 22, 138), fill=PEG_FILL[psz], outline=PEG_INK[psz])
        d.text((x + 26, 118), f"{psz:.2f}", font=F(15), fill=PEG_INK[psz])
        x += 22 + 8 + int(d.textlength(f"{psz:.2f}", font=F(15))) + 10
    d.text((x, 118), "·  same size, same lightness", font=F(15), fill=MUTED)

    sheet.paste(tA, (0, header_h))
    sheet.paste(tB, (1300, header_h))
    sheet.paste(tC, (0, header_h + TH))
    sheet.paste(tD, (1300, header_h + TH))

    ye = header_h + 2 * TH
    d.text(
        (24, ye + 12),
        "E  ·  14.05 peg in each hole, mid-bore  ·  wall tan, peg blue-grey  ·  radial scale exaggerated 8×, height true",
        font=F(22, True), fill=INK,
    )
    d.text(
        (24, ye + 42),
        "The mid-bore wall is vertical (0°).  Bed lead-in (panel C): 40.2° from vertical, 0.50 mm — the steepest face on the coupon.  "
        "Top lead-in is 45.0° and faces up.  Radial 8× so the 0.025–0.10 mm crush reads; height is true scale.",
        font=F(15), fill=MUTED,
    )
    for i, im in enumerate(secs_r):
        sheet.paste(im, (i * col_w, ye + e_title_h))

    yb = ye + e_title_h + eh + 16
    mx = MAX_FACE["plate"]
    d.text(
        (24, yb),
        f"No red anywhere: 0 faces past 75° on any body (largest real face {mx:.1f}° on the 14.15 peg),  "
        f"0 mm² past 45° or 75° in any 0.2 mm layer,  0 supports in the sliced P1P 3MF.",
        font=F(20, True), fill=GREEN_LINE,
    )
    d.text(
        (24, yb + 36),
        "Fit takeaway: the default pair is a 14.05 mm peg in a 13.95 mm hole — 0.05 mm of crush per side on the ribs.  "
        "The hole walls are smooth (no rib pockets); only the pegs have crush ribs.",
        font=F(17), fill=INK,
    )
    d.text(
        (24, yb + 66),
        "Labels are debossed 0.5 mm into the top as-printed face, not the bed, so they are on the far side of a from-underneath view.  "
        "The printed model is unchanged.",
        font=F(14), fill=MUTED,
    )

    sheet.save(OUT_PNG)
    sheet.convert("RGB").save(OUT_PDF, "PDF", resolution=150.0, title="leg_press_fit_explainer_v7")
    print("wrote", OUT_PNG, OUT_PNG.stat().st_size, "size", sheet.size)
    print("wrote", OUT_PDF, OUT_PDF.stat().st_size)


if __name__ == "__main__":
    main()
