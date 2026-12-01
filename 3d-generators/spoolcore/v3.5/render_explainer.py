#!/usr/bin/env python3
"""Two one-page portrait explainers for v3.5: ridge fit test, and screw/lid test."""
import os
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from build import (
    defaults, geom, make_fit_ring, make_fit_test, make_fit_top, make_lid,
    make_lid_test, make_tube, RIDGE_STEPS, FIT_FLANGE_H, FIT_PLUG_H, LID_TOP,
    ridge_taper_length, RIDGE_TAPER_DEFAULT, RIDGE_MAX_OVERHANG_DEG,
    NECK, thread_h, lid_r_out, LID_BED_CH, LID_BED_DEG,
    PITCH, THREAD_CLR, THREAD_FLANK, THREAD_DEPTH, THREAD_TURNS, THREAD_CH,
    THREAD_SOURCE, THREAD_PREVIOUS,
)
from render_core import render, _font
from render_previews import flip_z, tm, cutaway, PLA, RINGC, BG, KRAFT
from render_overlay import View, _arc, _sector, _ridge_poly

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "Previews")
BITES = {
    0.30: ((0, 114, 178), "82.60"),
    0.45: ((0, 158, 115), "82.90"),
    0.60: ((230, 159, 0), "83.20"),
    0.75: ((213, 94, 0), "83.50"),
}
INK, MUTED, RULE = (28, 25, 23), (90, 82, 74), (221, 214, 204)
CARD = (247, 244, 239)
PLUG_2D, PLUG_DK = (232, 214, 186), (110, 96, 80)
KRAFT_DK, BORE = (120, 80, 40), (245, 242, 236)
BUFFER_FILL, BUFFER_INK = (210, 226, 236), (40, 90, 140)
W, H = 1600, 2400


def _fonts():
    def T(name, size):
        path = f"/usr/share/fonts/truetype/dejavu/{name}.ttf"
        try:
            return ImageFont.truetype(path, size)
        except Exception:
            return _font(size)
    return dict(
        h1=T("DejaVuSans-Bold", 36),
        h2=T("DejaVuSans-Bold", 22),
        h3=T("DejaVuSans-Bold", 16),
        b=T("DejaVuSans-Bold", 15),
        s=T("DejaVuSans", 15),
        xs=T("DejaVuSans", 13),
        xxs=T("DejaVuSans", 12),
    )


def _round_rect(d, box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def _paste_fit(canvas, im, box, bg=BG):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    tile = Image.new("RGB", (w, h), bg)
    img = im.convert("RGB")
    img.thumbnail((w, h), Image.LANCZOS)
    tile.paste(img, ((w - img.size[0]) // 2, (h - img.size[1]) // 2))
    canvas.paste(tile, (x0, y0))


def _draw_wrapped(d, text, font, fill, x, y, width, leading=20):
    words = text.split()
    line = ""
    yy = y
    for w in words:
        trial = (line + " " + w).strip()
        if d.textlength(trial, font=font) <= width:
            line = trial
        else:
            d.text((x, yy), line, fill=fill, font=font)
            yy += leading
            line = w
    if line:
        d.text((x, yy), line, fill=fill, font=font)
        yy += leading
    return yy


def _header(d, fonts, title, subtitle):
    _round_rect(d, (0, 0, W, 118), 0, fill=(36, 32, 29))
    d.text((48, 22), title, fill=(247, 244, 239), font=fonts["h1"])
    d.text((48, 70), subtitle, fill=(200, 192, 182), font=fonts["s"])


def _badge(d, fonts, x0, y0, num):
    d.ellipse([x0 + 14, y0 + 16, x0 + 48, y0 + 50], fill=INK)
    bbox = d.textbbox((0, 0), num, font=fonts["b"])
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text((x0 + 31 - tw / 2, y0 + 22), num, fill=(247, 244, 239), font=fonts["b"])


def _cleanup(prefix="_ex_"):
    if not os.path.isdir(OUT):
        return
    for fn in os.listdir(OUT):
        if fn.startswith(prefix):
            try:
                os.remove(os.path.join(OUT, fn))
            except Exception:
                pass



def _crop_content(im, bg=BG, pad=36):
    """Trim even background so a tight 3D crop fills its card."""
    arr = np.asarray(im.convert("RGB"))
    bg = np.asarray(bg, dtype=np.uint8)
    mask = np.any(np.abs(arr.astype(int) - bg.reshape(1, 1, 3)) > 12, axis=2)
    ys, xs = np.where(mask)
    if len(xs) < 20:
        return im
    x0, x1 = max(0, xs.min() - pad), min(arr.shape[1], xs.max() + pad + 1)
    y0, y1 = max(0, ys.min() - pad), min(arr.shape[0], ys.max() + pad + 1)
    return im.crop((x0, y0, x1, y1))


def _render_inside_shots(p):
    """A ring seated in a cutaway 82 mm tube, plus a close-up of ridges biting."""
    os.makedirs(OUT, exist_ok=True)
    shots = {}
    bite = 0.60  # mid-tight, so the bite into the wall reads clearly
    g = geom(dict(p, ridge=float(bite)))
    ring_mf, _ = make_fit_ring(p, bite, f"{bite:.2f}")
    tube_mf = make_tube(dict(p, height=16.0)).translate((0, 0, FIT_FLANGE_H))
    tube_bitten = tube_mf - ring_mf
    ring_m = tm(ring_mf)
    tube = tm(tube_bitten)
    tube_half = cutaway(tube, 0.0)
    ring_half = cutaway(ring_m, 0.0)
    seated = render(
        [(ring_m, PLA), (tube_half, KRAFT)],
        os.path.join(OUT, "_exr_inside_seated.png"),
        az=145, el=30, size=1400, aspect=1.25,
        center=np.array([8.0, 0.0, 6.0]), scale=18,
    )
    shots["inside_seated"] = _crop_content(seated, pad=48)
    cy, cz = g["r_id"], FIT_FLANGE_H + 5.5
    close = render(
        [(ring_half, PLA), (tube_half, KRAFT)],
        os.path.join(OUT, "_exr_inside_bite.png"),
        az=168, el=11, size=1500, aspect=1.2,
        center=np.array([0.6, cy - 2.0, cz]), scale=50,
    )
    shots["inside_bite"] = _crop_content(close, pad=40)
    return shots


def _radial_section_tile(w, h, p, loc_x0, loc_x1, loc_y0, loc_y1, bites, pad=6):
    """Clipped left-to-right radial section (plug | buffer | wall).
    `bites` is a list of (bite, local_y_center) pairs. One window, no overflow.
    Returns (tile, view).
    """
    tile = Image.new("RGB", (int(w), int(h)), CARD)
    td = ImageDraw.Draw(tile)
    iv = View(loc_x0, loc_y0, loc_x1, loc_y1, (0, 0, int(w), int(h)), pad=pad)
    g = geom(p)
    r_id, r_od = g["r_id"], g["r_od"]
    r_smooth, r_inner = g["r_smooth"], g["r_inner"]
    n_ridges = int(p["n_ridges"])
    ridge_w = float(p["ridge_w"])
    half_b = max(0.25, ridge_w / 2.0)
    half_t = max(0.30, ridge_w * 0.32)
    mid = math.radians(90)
    tspan = max(abs(loc_y0), abs(loc_y1)) * 1.05  # slightly past the window; tile clips

    def to_local(poly, ang=mid):
        ca, sa = math.cos(ang), math.sin(ang)
        return [(x * ca + y * sa, -x * sa + y * ca) for x, y in poly]

    def larc(r, t0, t1, n=48):
        pts = []
        for t in np.linspace(t0, t1, n):
            a = mid + t / max(r, 1e-6)
            pts.append(to_local([(r * math.cos(a), r * math.sin(a))])[0])
        return pts

    def lsector(ra, rb, t0, t1):
        return larc(rb, t0, t1) + larc(ra, t1, t0)

    r_wall = min(r_od, loc_x1 + 0.02)
    td.polygon(iv.pts(lsector(max(r_inner, loc_x0), r_smooth, -tspan, tspan)), fill=PLUG_2D)
    td.polygon(iv.pts(lsector(r_smooth, r_id, -tspan, tspan)), fill=BUFFER_FILL)
    td.polygon(iv.pts(lsector(r_id, r_wall, -tspan, tspan)), fill=KRAFT)
    # crisp ID and plug-body lines
    td.line(iv.pts(larc(r_smooth, -tspan, tspan, 36)), fill=PLUG_DK, width=1)
    td.line(iv.pts(larc(r_id, -tspan, tspan, 36)), fill=KRAFT_DK, width=1)

    for bite, y_c in bites:
        # build the ridge in local coords, shifted in tangent by y_c
        r_tip = r_id + bite
        world = _ridge_poly(r_smooth, r_tip, half_b, half_t, mid)
        local = [(x, y + y_c) for x, y in to_local(world)]
        col = BITES[bite][0]
        td.polygon(iv.pts(local), fill=col, outline=col)
    return tile, iv



def _overlay_arc_tile(w, h, p, pad=10):
    """Compact 70° top-down arc in the same colors as the fit-test overlay.
    All four tip radii are drawn as colored arcs. No leaders.
    """
    w, h = int(w), int(h)
    tile = Image.new("RGB", (w, h), CARD)
    td = ImageDraw.Draw(tile)
    g = geom(p)
    r_id, r_od = g["r_id"], g["r_od"]
    r_smooth, r_inner = g["r_smooth"], g["r_inner"]
    mid = math.radians(90)
    span = math.radians(70)
    a0, a1 = mid - span / 2, mid + span / 2
    r_hi = r_od + 0.6
    wx0 = -r_hi * math.sin(span / 2) - 0.4
    wx1 = r_hi * math.sin(span / 2) + 0.4
    wy0 = r_inner * math.cos(span / 2) - 1.2
    wy1 = r_hi + 0.4
    iv = View(wx0, wy0, wx1, wy1, (0, 0, w, h), pad=pad)
    td.polygon(iv.pts(_sector(max(0.4, wy0), r_inner, a0, a1, 80)), fill=BORE)
    td.polygon(iv.pts(_sector(r_inner, r_smooth, a0, a1, 80)), fill=PLUG_2D)
    td.polygon(iv.pts(_sector(r_smooth, r_id, a0, a1, 80)), fill=BUFFER_FILL)
    td.polygon(iv.pts(_sector(r_id, r_od, a0, a1, 90)), fill=KRAFT)
    def draw_arc(r, col, width):
        pts = iv.pts(_arc(r, a0, a1, 120))
        td.line(pts, fill=col, width=width, joint="curve")
    draw_arc(r_od, KRAFT_DK, 2)
    draw_arc(r_id, KRAFT_DK, 2)
    draw_arc(r_smooth, PLUG_DK, 2)
    n_ridges = int(p["n_ridges"])
    ridge_w = float(p["ridge_w"])
    half_b = max(0.25, ridge_w / 2.0)
    half_t = max(0.30, ridge_w * 0.32)
    # 0.60 ridges for body, plus all four tip arcs overlaid
    for i in range(n_ridges):
        ang = i * 2 * math.pi / n_ridges
        if a0 - math.radians(0.8) <= ang <= a1 + math.radians(0.8):
            poly = _ridge_poly(r_smooth, r_id + 0.60, half_b, half_t, ang)
            td.polygon(iv.pts(poly), fill=BITES[0.60][0])
    for bite in RIDGE_STEPS:
        draw_arc(r_id + bite, BITES[bite][0], 3)
    return tile


def _draw_buffer_panel(canvas, d, box, p, fonts):
    """Overlay-style zoomed section with the 0.20 mm radial buffer dimensioned.
    Radial axis runs left-to-right (plug → gap → wall). Labels sit in a
    gutter; no leader crosses text.
    """
    x0, y0, x1, y1 = box
    _round_rect(d, box, 14, fill=CARD, outline=RULE, width=1)
    d.text((x0 + 16, y0 + 10), "Internal gap  ·  0.20 mm radial buffer", fill=INK, font=fonts["h3"])
    d.text((x0 + 16, y0 + 30),
           "Same on every ring. The smooth plug body is Ø 81.60 mm — 0.20 mm inside the 82 mm tube wall. Only the ridge tips pass the ID.",
           fill=MUTED, font=fonts["xs"])

    g = geom(p)
    r_id = g["r_id"]
    r_smooth = g["r_smooth"]
    n_ridges = int(p["n_ridges"])
    pitch = (math.pi * r_smooth * 2.0) / n_ridges
    clr = float(p["clearance"])
    bite = 0.60
    col = BITES[bite][0]

    loc_x0, loc_x1 = r_smooth - 0.45, r_id + 0.85
    loc_y0, loc_y1 = -0.70, 0.70
    gutter_w = 320
    max_w = (x1 - x0) - gutter_w - 32
    max_h = (y1 - y0) - 64
    wx, wy = (loc_x1 - loc_x0), (loc_y1 - loc_y0)
    pad = 8
    sc = min((max_w - 2 * pad) / wx, (max_h - 2 * pad) / wy)
    tw, th = int(round(wx * sc + 2 * pad)), int(round(wy * sc + 2 * pad))
    tx, ty = x0 + 20, y0 + 52 + (max_h - th) // 2
    tile, iv = _radial_section_tile(
        tw, th, p, loc_x0, loc_x1, loc_y0, loc_y1,
        bites=[(bite, -0.5 * pitch), (bite, 0.5 * pitch)],
        pad=pad,
    )
    canvas.paste(tile, (int(tx), int(ty)))
    d.rounded_rectangle([tx, ty, tx + tw, ty + th], radius=8, outline=RULE, width=1)

    # dimension in tile coordinates, then offset onto the canvas
    p0 = iv.xy(r_smooth, 0.0)
    p1 = iv.xy(r_id, 0.0)
    off = (tx, ty)
    a = (p0[0] + off[0], p0[1] + off[1])
    b = (p1[0] + off[0], p1[1] + off[1])
    midp = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    tick = 10
    d.line([a, b], fill=BUFFER_INK, width=3)
    d.line([(a[0], a[1] - tick), (a[0], a[1] + tick)], fill=BUFFER_INK, width=3)
    d.line([(b[0], b[1] - tick), (b[0], b[1] + tick)], fill=BUFFER_INK, width=3)
    lab = f"{clr:.2f} mm"
    lw = d.textlength(lab, font=fonts["b"])
    lx_lab, ly_lab = midp[0] - lw / 2, midp[1] + 14
    d.rounded_rectangle([lx_lab - 5, ly_lab - 1, lx_lab + lw + 5, ly_lab + 18],
                        radius=3, fill=CARD)
    d.text((lx_lab, ly_lab), lab, fill=BUFFER_INK, font=fonts["b"])

    # 70° overlay-style arc fills the middle of the card; notes stay in the right gutter
    notes_w = 280
    lx = x1 - 16 - notes_w
    arc_x = tx + tw + 18
    arc_w = max(120, lx - 16 - arc_x)
    arc_h = th
    arc_y = ty
    if arc_w >= 200:
        arc = _overlay_arc_tile(arc_w, arc_h, p, pad=10)
        canvas.paste(arc, (int(arc_x), int(arc_y)))
        d.rounded_rectangle([arc_x, arc_y, arc_x + arc_w, arc_y + arc_h], radius=8, outline=RULE, width=1)
        d.text((arc_x + 10, arc_y + 8), "70° arc  ·  all four tip radii overlaid", fill=MUTED, font=fonts["xs"])

    ly = ty
    d.text((lx, ly), f"{clr:.2f} mm radial buffer", fill=BUFFER_INK, font=fonts["b"])
    notes = [
        (PLUG_DK, f"Plug body  Ø {r_smooth*2:.2f} mm"),
        (KRAFT_DK, f"Tube ID  {p['id']:.0f} mm"),
        (KRAFT_DK, f"Tube OD  {p['od']:.0f} mm"),
        (col, "Amber ridges: 0.60 mm"),
        (MUTED, "Colored arcs: all four"),
        (MUTED, "tip radii, overlaid."),
    ]
    yy = ly + 26
    for fill, text in notes:
        d.text((lx, yy), text, fill=fill, font=fonts["xs"])
        yy += 20
    keys = [
        (PLUG_2D, PLUG_DK, f"plug  Ø {r_smooth*2:.2f} mm"),
        (BUFFER_FILL, BUFFER_INK, f"buffer  {clr:.2f} mm"),
        (KRAFT, KRAFT_DK, f"tube wall  {p['id']:.0f}–{p['od']:.0f} mm"),
    ]
    ky = min(yy + 16, y1 - 16 - 20 * len(keys))
    for fill, stroke, text in keys:
        d.rounded_rectangle([lx, ky, lx + 18, ky + 14], radius=3, fill=fill, outline=stroke, width=1)
        d.text((lx + 24, ky - 2), text, fill=stroke, font=fonts["xs"])
        ky += 20


def _draw_bite_compare(canvas, d, box, p, fonts):
    """Four same-scale cross-section close-ups of the four ridge bites.
    Radial axis is left-to-right on every panel so tip length is easy to compare.
    """
    x0, y0, x1, y1 = box
    g0 = geom(p)
    r_id = g0["r_id"]
    r_smooth = g0["r_smooth"]
    n_ridges = int(p["n_ridges"])
    ridge_w = float(p["ridge_w"])
    half_b = max(0.25, ridge_w / 2.0)
    pitch = (math.pi * r_smooth * 2.0) / n_ridges

    # identical world window on every panel
    loc_x0, loc_x1 = r_smooth - 0.35, r_id + 0.95
    loc_y0, loc_y1 = -(half_b + 0.50), (half_b + 0.50)

    n = 4
    gap = 14
    pw = (x1 - x0 - gap * (n - 1)) // n
    ph = y1 - y0
    head_h, cap_h = 48, 48

    for i, bite in enumerate(RIDGE_STEPS):
        px = x0 + i * (pw + gap)
        _round_rect(d, (px, y0, px + pw, y1), 12, fill=CARD, outline=RULE, width=1)
        col, tip = BITES[bite]
        d.text((px + 12, y0 + 8), f"{bite:.2f} mm bite", fill=col, font=fonts["b"])
        d.text((px + 12, y0 + 26), f"tip Ø {tip} mm", fill=MUTED, font=fonts["xs"])
        dw, dh = pw - 20, ph - head_h - cap_h
        tile, iv = _radial_section_tile(
            dw, dh, p, loc_x0, loc_x1, loc_y0, loc_y1,
            bites=[(bite, 0.0)], pad=6,
        )
        canvas.paste(tile, (int(px + 10), int(y0 + head_h)))
        # bite tick at the top of the tile, still inside it
        ox, oy = px + 10, y0 + head_h
        a = iv.xy(r_id, loc_y1 - 0.06)
        b = iv.xy(r_id + bite, loc_y1 - 0.06)
        # draw ticks on the canvas but they must stay inside the tile
        def _pt(pxy):
            return (pxy[0] + ox, pxy[1] + oy)
        pa, pb = _pt(a), _pt(b)
        d.line([pa, pb], fill=col, width=2)
        d.line([(pa[0], pa[1] - 5), (pa[0], pa[1] + 5)], fill=col, width=2)
        d.line([(pb[0], pb[1] - 5), (pb[0], pb[1] + 5)], fill=col, width=2)
        d.text((px + 12, y1 - 42), "Same plug  Ø 81.60 mm", fill=MUTED, font=fonts["xxs"])
        d.text((px + 12, y1 - 24), f"Tips {bite:.2f} mm past the ID", fill=col, font=fonts["xs"])


def _render_ridge_shots(p):
    os.makedirs(OUT, exist_ok=True)
    shots = {}
    shots["plate"] = render(
        [(tm(make_fit_test(p)), PLA)], os.path.join(OUT, "_exr_plate.png"),
        az=-40, el=55, size=1100, aspect=1.05,
    )
    h = FIT_FLANGE_H + FIT_PLUG_H
    for bite in RIDGE_STEPS:
        ring, _ = make_fit_ring(p, bite, f"{bite:.2f}")
        mesh = flip_z(tm(ring), h, 0.0)
        g = geom(dict(p, ridge=float(bite)))
        r_mid = 0.5 * (g["r_inner"] + g["r_flange"])
        shots[f"lab_{bite:.2f}"] = render(
            [(mesh, PLA)], os.path.join(OUT, f"_exr_lab_{bite:.2f}.png"),
            az=90, el=80, size=700, aspect=1.0,
            center=np.array([0.0, r_mid, h]), scale=70,
        )
    return shots


def _render_screw_shots(p):
    os.makedirs(OUT, exist_ok=True)
    shots = {}
    shots["plate"] = render(
        [(tm(make_lid_test(p)), PLA)],
        os.path.join(OUT, "_exs_plate.png"),
        az=-30, el=35, size=1100, aspect=1.15,
    )
    top = tm(make_fit_top(p))
    th = thread_h(p)
    h = FIT_PLUG_H
    t = p["flange_t"]
    lid_pair = flip_z(tm(make_lid(p)), LID_TOP, h + t + NECK + th + 4.0)
    shots["pair"] = render(
        [(top, PLA), (lid_pair, RINGC)],
        os.path.join(OUT, "_exs_pair.png"),
        az=-30, el=28, size=1100,
    )
    lid_m = tm(make_lid(p))
    lid_out = flip_z(lid_m, 0.0, 0.0)
    shots["lid_iso"] = render(
        [(lid_out, RINGC)], os.path.join(OUT, "_exs_lid_iso.png"),
        az=-40, el=28, size=900, aspect=1.0,
    )
    # slightly raked so the LID glyph catches light
    shots["lid_top"] = render(
        [(lid_out, RINGC)], os.path.join(OUT, "_exs_lid_top.png"),
        az=0, el=70, size=900, aspect=1.0,
        center=np.array([0.0, 0.0, 0.0]), scale=16,
    )
    g = geom(p)
    r_out = lid_r_out(p, g)
    run = LID_BED_CH / math.tan(math.radians(LID_BED_DEG))
    r_out_bed = r_out - run
    r_t = max(8.0, r_out_bed - 8.0)
    n_grip = int(p.get("lid_divot_n", 8))
    ang = 180.0 / max(3, n_grip)
    x = math.cos(math.radians(ang)) * r_t
    y = math.sin(math.radians(ang)) * r_t
    shots["lab_lid"] = render(
        [(lid_out, RINGC)], os.path.join(OUT, "_exs_lab_lid.png"),
        az=-20, el=60, size=800, aspect=1.0,
        center=np.array([x, -y, 0.0]), scale=20,
    )
    top_bed = flip_z(tm(make_fit_top(p)), 0.0, 0.0)
    shots["lab_top"] = render(
        [(top_bed, PLA)], os.path.join(OUT, "_exs_lab_top.png"),
        az=40, el=62, size=800, aspect=1.0,
        center=np.array([0.0, 0.0, 0.0]), scale=16,
    )
    return shots



def _render_taper_shots(p):
    """Zoomed views of the 20% insertion taper at the free end of a ring."""
    os.makedirs(OUT, exist_ok=True)
    shots = {}
    bite = 0.60
    ring_mf, _ = make_fit_ring(p, bite, f"{bite:.2f}")
    mesh = tm(ring_mf)
    g = geom(dict(p, ridge=float(bite)))
    z_tip = FIT_FLANGE_H + FIT_PLUG_H
    # True side profile of a half-cut ring so the 20% lead-in is obvious.
    mesh_c = cutaway(mesh, 0.0)
    close = render(
        [(mesh_c, PLA)],
        os.path.join(OUT, "_exr_taper_close.png"),
        az=90, el=2, size=1500, aspect=1.7,
        center=np.array([g["r_smooth"], 0.0, z_tip - 1.6]), scale=36,
    )
    shots["taper_close"] = _crop_content(close, pad=24)
    iso = render(
        [(mesh, PLA)],
        os.path.join(OUT, "_exr_taper_iso.png"),
        az=-35, el=32, size=1200, aspect=1.1,
        center=np.array([0.0, 8.0, z_tip - 2.5]), scale=20,
    )
    shots["taper_iso"] = _crop_content(iso, pad=40)
    return shots


def _draw_taper_diagram(canvas, d, box, p, fonts, bite=0.60):
    """Side-view of one ridge, laid on its side: left = full bite, right = free end."""
    x0, y0, x1, y1 = box
    _round_rect(d, box, 14, fill=CARD, outline=RULE, width=1)
    d.text((x0 + 16, y0 + 8), "Lead-in  ·  side view of one ridge  (free end at the right)", fill=INK, font=fonts["xs"])
    g = geom(dict(p, ridge=float(bite)))
    r_smooth, r_ridge, r_id = g["r_smooth"], g["r_ridge"], g["r_id"]
    length = FIT_PLUG_H - 0.16
    proud = r_ridge - r_smooth
    taper_len = ridge_taper_length(length, proud, p.get("ridge_taper", RIDGE_TAPER_DEFAULT))
    col = BITES[bite][0]
    z_full = length - taper_len
    # world x = z along the plug, y = radius. Zoom on the lead-in.
    loc_x0, loc_x1 = z_full - 1.8, length + 0.45
    loc_y0, loc_y1 = r_smooth - 0.45, r_ridge + 0.55
    gutter = 250
    max_w = (x1 - x0) - gutter - 24
    max_h = (y1 - y0) - 30
    wx, wy = loc_x1 - loc_x0, loc_y1 - loc_y0
    pad = 12
    sc = min((max_w - 2 * pad) / wx, (max_h - 2 * pad) / wy)
    tw, th = int(round(wx * sc + 2 * pad)), int(round(wy * sc + 2 * pad))
    tx, ty = x0 + 14, y0 + 26 + max(0, (max_h - th) // 2)
    tile = Image.new("RGB", (tw, th), CARD)
    td = ImageDraw.Draw(tile)
    iv = View(loc_x0, loc_y0, loc_x1, loc_y1, (0, 0, tw, th), pad=pad)
    # body (below the ridge)
    td.polygon(iv.pts([(loc_x0, r_smooth - 0.4), (length + 0.2, r_smooth - 0.4),
                       (length + 0.2, r_smooth), (loc_x0, r_smooth)]), fill=PLUG_2D, outline=PLUG_DK)
    # ridge: full bite then taper to the body at the free end
    ridge = [(z_full - 1.8, r_smooth), (z_full - 1.8, r_ridge), (z_full, r_ridge),
             (length, r_smooth), (z_full - 1.8, r_smooth)]
    td.polygon(iv.pts(ridge), fill=col, outline=col)
    # tube wall above the ID
    td.polygon(iv.pts([(loc_x0, r_id), (length + 0.3, r_id),
                       (length + 0.3, loc_y1), (loc_x0, loc_y1)]), fill=KRAFT)
    td.line(iv.pts([(loc_x0, r_id), (length + 0.25, r_id)]), fill=KRAFT_DK, width=1)
    canvas.paste(tile, (tx, ty))
    d.rounded_rectangle([tx, ty, tx + tw, ty + th], radius=8, outline=RULE, width=1)
    def pt(z, r):
        px, py = iv.xy(z, r)
        return (px + tx, py + ty)
    # horizontal dimension under the taper, ticks only — label in the gutter
    a = pt(z_full, r_smooth - 0.18)
    b = pt(length, r_smooth - 0.18)
    # keep ticks inside the tile if possible; otherwise skip the line and rely on the gutter
    if ty <= a[1] <= ty + th and ty <= b[1] <= ty + th:
        d.line([a, b], fill=col, width=2)
        d.line([(a[0], a[1] - 5), (a[0], a[1] + 5)], fill=col, width=2)
        d.line([(b[0], b[1] - 5), (b[0], b[1] + 5)], fill=col, width=2)
    frac = p.get("ridge_taper", RIDGE_TAPER_DEFAULT)
    lx = tx + tw + 14
    ly = y0 + 28
    d.text((lx, ly), f"{frac*100:.0f}% lead-in taper", fill=col, font=fonts["b"])
    notes = [
        (MUTED, f"{taper_len:.2f} mm of the {length:.1f} mm ridge"),
        (col, f"{bite:.2f} mm bite  ·  tip Ø {BITES[bite][1]}"),
        (PLUG_DK, "Tapers to the plug body"),
        (PLUG_DK, f"Ø {r_smooth*2:.2f} mm at the free end"),
        (BUFFER_INK, f"Ramp {math.degrees(math.atan(proud/taper_len)):.0f}° from vertical"),
        (MUTED, f"(capped at {RIDGE_MAX_OVERHANG_DEG:.0f}° — no supports)"),
        (MUTED, "Flange-down: taper is at the top"),
        (MUTED, "and is self-supporting."),
    ]
    yy = ly + 22
    for fill, text in notes:
        d.text((lx, yy), text, fill=fill, font=fonts["xs"])
        yy += 18



def render_ridge_explainer(p=None, path=None):
    p = p or defaults()
    fonts = _fonts()
    shots = _render_ridge_shots(p)
    shots.update(_render_inside_shots(p))
    shots.update(_render_taper_shots(p))
    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)
    _header(d, fonts, "Ridge fit-test explainer",
            "Spool core v3.5  ·  plate A, four rings  ·  20% lead-in taper, inside the tube, ridge sizes, 0.20 mm gap")

    # ---- 1. What you print (compact)
    y = 132
    d.text((48, y), "1   What you print", fill=INK, font=fonts["h2"])
    d.text((48, y + 28),
           "Print plate A in PLA, 0.2 mm layers, supports off, flanges on the bed, plugs up. Four separate rings — no bridges.",
           fill=MUTED, font=fonts["s"])
    pa = (40, y + 54, 780, y + 54 + 250)
    _round_rect(d, pa, 14, fill=CARD, outline=RULE, width=1)
    d.text((54, y + 62), "Plate A  ·  ridge rings  ·  flange on the bed, plug up", fill=MUTED, font=fonts["xs"])
    _paste_fit(canvas, shots["plate"], (50, y + 80, 770, y + 54 + 240), bg=CARD)

    # four label zooms on the right
    labs = [
        ("0.30", f"0.30 mm bite  ·  tip Ø {BITES[0.30][1]}", BITES[0.30][0], shots["lab_0.30"]),
        ("0.45", f"0.45 mm bite  ·  tip Ø {BITES[0.45][1]}", BITES[0.45][0], shots["lab_0.45"]),
        ("0.60", f"0.60 mm bite  ·  tip Ø {BITES[0.60][1]}", BITES[0.60][0], shots["lab_0.60"]),
        ("0.75", f"0.75 mm bite  ·  tip Ø {BITES[0.75][1]}", BITES[0.75][0], shots["lab_0.75"]),
    ]
    lx, ly = 800, y + 54
    lw, lh, lg = 370, 118, 14
    for i, (title, line, col, im) in enumerate(labs):
        col_i, row = i % 2, i // 2
        x = lx + col_i * (lw + lg)
        yy = ly + row * (lh + lg)
        _round_rect(d, (x, yy, x + lw, yy + lh), 12, fill=CARD, outline=RULE, width=1)
        _paste_fit(canvas, im, (x + 6, yy + 6, x + 150, yy + lh - 6), bg=CARD)
        d.text((x + 160, yy + 28), title, fill=col, font=fonts["h3"])
        d.text((x + 160, yy + 52), "Flip off the bed to read.", fill=MUTED, font=fonts["xs"])
        d.text((x + 160, yy + 70), line, fill=INK, font=fonts["xs"])

    # ---- 2. Inside the tube
    y = y + 54 + 250 + 22
    d.text((48, y), "2   Inside the tube  ·  a ring seated in the 82 mm core", fill=INK, font=fonts["h2"])
    d.text((48, y + 26),
           "The plug goes inside the cardboard. Ridges on the outside of the plug score the inner wall. The 0.60 mm ring is shown; only the tip length changes between rings.",
           fill=MUTED, font=fonts["s"])
    y2 = y + 52
    h3d = 280
    a = (40, y2, 780, y2 + h3d)
    b = (800, y2, 1560, y2 + h3d)
    _round_rect(d, a, 14, fill=CARD, outline=RULE, width=1)
    _round_rect(d, b, 14, fill=CARD, outline=RULE, width=1)
    d.text((56, y2 + 8), "Seated inside a cutaway of the tube", fill=INK, font=fonts["xs"])
    d.text((816, y2 + 8), "Close-up  ·  ridge tips biting into the wall", fill=INK, font=fonts["xs"])
    _paste_fit(canvas, shots["inside_seated"], (50, y2 + 28, 770, y2 + h3d - 8), bg=CARD)
    _paste_fit(canvas, shots["inside_bite"], (810, y2 + 28, 1550, y2 + h3d - 8), bg=CARD)

    yb = y2 + h3d + 12
    _draw_buffer_panel(canvas, d, (40, yb, 1560, yb + 280), p, fonts)

    # ---- 3. Ridge sizes compared
    # ---- 3. Lead-in taper
    y = yb + 280 + 12
    d.text((48, y), "3   Lead-in taper  ·  20% of the ridge, inward for easy insertion", fill=INK, font=fonts["h2"])
    d.text((48, y + 24),
           "The end away from the flange tapers from the full bite down to the Ø 81.60 mm plug body. The ramp is 20% of the ridge length, and never steeper than 45° from vertical.",
           fill=MUTED, font=fonts["s"])
    yt = y + 50
    ht = 230
    _round_rect(d, (40, yt, 780, yt + ht), 14, fill=CARD, outline=RULE, width=1)
    d.text((56, yt + 8), "Free end of the 0.60 mm ring  ·  flange-down, taper at the top", fill=INK, font=fonts["xs"])
    _paste_fit(canvas, shots["taper_close"], (50, yt + 26, 770, yt + ht - 8), bg=CARD)
    _draw_taper_diagram(canvas, d, (800, yt, 1560, yt + ht), p, fonts, bite=0.60)

    # ---- 4. Ridge sizes compared
    y = yt + ht + 12
    d.text((48, y), "4   Ridge sizes  ·  same scale, side by side", fill=INK, font=fonts["h2"])
    d.text((48, y + 26),
           "Every ring has the same Ø 81.60 mm plug body and the same 0.20 mm buffer. Only the tips change: 0.30 / 0.45 / 0.60 / 0.75 mm past the 82 mm ID (tip Ø 82.60 / 82.90 / 83.20 / 83.50 mm).",
           fill=MUTED, font=fonts["s"])
    yc = y + 54
    _draw_bite_compare(canvas, d, (40, yc, 1560, yc + 310), p, fonts)

    # ---- 4. Steps
    y = yc + 310 + 10
    d.text((48, y), "5   Step by step", fill=INK, font=fonts["h2"])
    steps = [
        ("1", "Print plate A",
         "PLA, 0.2 mm, supports off. Leave the rings flange-down, plug up."),
        ("2", "Flip to read the labels",
         "The deboss on the bed face should read the right way around after you flip the ring over."),
        ("3", "Test loosest to tightest",
         "Start with 0.30, then 0.45, 0.60, and 0.75. The 20% taper should start each ring into a clean end of the core."),
        ("4", "What a good fit looks like",
         "It seats fully by hand. The flange sits flush on the rim. No wobble. The ridges score the inside of the cardboard."),
        ("5", "What is too tight",
         "It will not seat, or the rim starts to crack or split. Stop that ring. Pick the tightest one that still fully seats."),
        ("6", "Leave the lid for plate B",
         "The screw/lid test is a separate plate and a separate explainer."),
    ]
    y4 = y + 32
    col_w, row_h, gutter = 740, 86, 20
    for i, (num, title, body) in enumerate(steps):
        col, row = i % 2, i // 2
        x0 = 40 + col * (col_w + gutter)
        y0 = y4 + row * (row_h + 8)
        _round_rect(d, (x0, y0, x0 + col_w, y0 + row_h), 12, fill=CARD, outline=RULE, width=1)
        _badge(d, fonts, x0, y0 - 2, num)
        d.text((x0 + 60, y0 + 10), title, fill=INK, font=fonts["b"])
        _draw_wrapped(d, body, fonts["s"], MUTED, x0 + 60, y0 + 32, col_w - 76, leading=18)

    # ---- 5. Report
    y = y4 + 3 * (row_h + 8) + 12
    d.text((48, y), "6   What to report back", fill=INK, font=fonts["h2"])
    y += 30
    _round_rect(d, (40, y, 1560, min(H - 24, y + 200)), 16, fill=CARD, outline=RULE, width=1)
    report = [
        "Which bite was the tightest that fully seated by hand (and which, if any, was too tight or cracked the rim).",
        "Whether the flange sat flush on the cardboard rim, and whether the seated ring had any wobble.",
        "Whether you could see or feel the ridges scoring the inside of the core.",
        "Anything else you noticed about the rings — edges, labels, or how they came off the plate.",
    ]
    yy = y + 14
    for line in report:
        d.ellipse([60, yy + 5, 72, yy + 17], fill=INK)
        _draw_wrapped(d, line, fonts["s"], INK, 86, yy, 1450, leading=18)
        yy += 32
    d.text((60, min(yy + 2, H - 40)),
           "Send those notes back and the default bite can be locked in. Use the screw/lid explainer for the other plate.",
           fill=MUTED, font=fonts["xs"])
    if y > H - 120:
        print("WARNING: report section starts late at y=", y)

    if path is None:
        path = os.path.join(OUT, "ridge_fit_explainer.png")
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    canvas.save(path, quality=95)
    pdf_path = os.path.splitext(path)[0] + ".pdf"
    canvas.convert("RGB").save(pdf_path, "PDF", resolution=150)
    print("wrote", path, canvas.size)
    print("wrote", pdf_path)
    print("layout y_report", y, "H", H)
    _cleanup("_exr_")
    return path


def render_screw_explainer(p=None, path=None):
    p = p or defaults()
    fonts = _fonts()
    shots = _render_screw_shots(p)
    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)
    _header(d, fonts, "Screw / lid test explainer",
            "Spool core v3.5  ·  plate B, short top + lid  ·  thread recipe, steps, what to report")

    y = 140
    d.text((48, y), "1   What you print", fill=INK, font=fonts["h2"])
    d.text((48, y + 32),
           "Print plate B in PLA, 0.2 mm layers, supports off. Two separate pieces — no bridges. Lid prints top-on-bed, skirt up.",
           fill=MUTED, font=fonts["s"])

    # three cards: plate, pair iso, lid top
    cards = [
        (40, "Plate B  ·  as printed", "Short top mouth-on-bed (threads up)  ·  lid top-on-bed", shots["plate"]),
        (560, "Assembled, slightly unscrewed", "Teardrop divots in the upper outer edge", shots["pair"]),
        (1080, "Lid from outside", "LID deboss reads correctly after the flip", shots["lid_top"]),
    ]
    y1 = y + 68
    card_h = 400
    for x0, title, sub, im in cards:
        _round_rect(d, (x0, y1, x0 + 500, y1 + card_h), 16, fill=CARD, outline=RULE, width=1)
        d.text((x0 + 16, y1 + 12), title, fill=INK, font=fonts["h3"])
        d.text((x0 + 16, y1 + 34), sub, fill=MUTED, font=fonts["xs"])
        _paste_fit(canvas, im, (x0 + 10, y1 + 58, x0 + 490, y1 + card_h - 10), bg=CARD)

    # lid iso + label zooms
    y2 = y1 + card_h + 16
    zooms = [
        (40, "Lid iso  ·  teardrop / U divots, rounded edges", shots["lid_iso"]),
        (560, "LID label  ·  readable from the outside", shots["lab_lid"]),
        (1080, "TOP / 82  ·  short-top bed face", shots["lab_top"]),
    ]
    zh = 300
    for x0, title, im in zooms:
        _round_rect(d, (x0, y2, x0 + 500, y2 + zh), 12, fill=CARD, outline=RULE, width=1)
        d.text((x0 + 16, y2 + 10), title, fill=INK, font=fonts["xs"])
        _paste_fit(canvas, im, (x0 + 10, y2 + 32, x0 + 490, y2 + zh - 10), bg=CARD)

    # 2. Thread spec
    y = y2 + zh + 24
    d.text((48, y), "2   Thread recipe  ·  MakerWorld source, old vs new", fill=INK, font=fonts["h2"])
    y += 34
    _round_rect(d, (40, y, 1560, y + 348), 16, fill=CARD, outline=RULE, width=1)
    src = THREAD_SOURCE
    prev = THREAD_PREVIOUS
    _draw_wrapped(d,
        f"Parameters reimplemented (mesh not copied) from {src['name']}. "
        f"{src['url']}  ·  License: {src['license']}. "
        "The page describes a 2-turn trapezoid thread (45° flanks, 10 mm long, 0.2 mm clearance on every face). "
        "Pitch is 10 mm / 2 turns = 5.0 mm. Thread depth and lead-in length were not stated on the page, so the previous 1.3 mm depth and 1.0 mm chamfered start are kept so the profile still prints without supports.",
        fonts["s"], INK, 60, y + 16, 1480, leading=20)

    # table header
    ty = y + 130
    cols = [60, 520, 1040]
    d.text((cols[1], ty), "v3.3  (previous)", fill=MUTED, font=fonts["b"])
    d.text((cols[2], ty), "v3.4 / v3.5  (this print)", fill=INK, font=fonts["b"])
    d.line([(60, ty + 26), (1540, ty + 26)], fill=RULE, width=1)
    rows = [
        ("Pitch", f"{prev['pitch']:.1f} mm", f"{src['pitch']:.1f} mm"),
        ("Turns  /  length", f"{prev['turns']:.0f}  ·  {prev['length_mm']:.1f} mm", f"{src['turns']:.0f}  ·  {src['length_mm']:.1f} mm"),
        ("Profile  /  flanks", f"{prev['profile']}  ·  {prev['flank_deg']:.0f}°", f"{src['profile']}  ·  {src['flank_deg']:.0f}°"),
        ("Radial clearance", f"{prev['clearance_mm']:.2f} mm", f"{src['clearance_mm']:.2f} mm  (on every face)"),
        ("Starts", f"{prev['starts']}", f"{src['starts']}  (implied)"),
        ("Depth  /  lead-in", f"{prev['depth_mm']:.1f} mm  ·  {prev['lead_in_mm']:.1f} mm chamfer",
         f"{src['depth_mm']:.1f} mm  ·  {src['lead_in_mm']:.1f} mm chamfer  (kept; not on the source page)"),
    ]
    yy = ty + 36
    for i, (label, old, new) in enumerate(rows):
        if i % 2 == 0:
            d.rectangle([60, yy - 4, 1540, yy + 26], fill=(239, 235, 228))
        d.text((cols[0], yy), label, fill=MUTED, font=fonts["s"])
        d.text((cols[1], yy), old, fill=MUTED, font=fonts["s"])
        d.text((cols[2], yy), new, fill=INK, font=fonts["s"])
        yy += 30

    # 3. Steps
    y = y + 348 + 24
    d.text((48, y), "3   Step by step", fill=INK, font=fonts["h2"])
    steps = [
        ("1", "Print plate B",
         "PLA, 0.2 mm, supports off. Leave the short top mouth-on-the-bed (threads up) and the lid top-on-the-bed."),
        ("2", "Flip to read the labels",
         "The short top should read TOP and 82 after a flip. The lid’s LID should read correctly from the outside (the bed face)."),
        ("3", "Press the short top in",
         "Press the short ridged top into a clean end of the cardboard core, flange sitting on the rim."),
        ("4", "Screw the lid on",
         "Start the thread by hand and turn it down. Note whether it starts easily, then whether it runs smooth, binds, or feels sloppy."),
        ("5", "Feel the divots",
         "The eight scoops at the top edge should feel like smooth teardrop or U hollows — easy to grip, no sharp edges."),
        ("6", "Screw it off again",
         "It should back off cleanly without catching. Leave it on or off; just tell us how it felt."),
    ]
    y4 = y + 34
    col_w, row_h, gutter = 740, 108, 20
    for i, (num, title, body) in enumerate(steps):
        col, row = i % 2, i // 2
        x0 = 40 + col * (col_w + gutter)
        y0 = y4 + row * (row_h + 8)
        _round_rect(d, (x0, y0, x0 + col_w, y0 + row_h), 12, fill=CARD, outline=RULE, width=1)
        _badge(d, fonts, x0, y0, num)
        d.text((x0 + 60, y0 + 14), title, fill=INK, font=fonts["b"])
        _draw_wrapped(d, body, fonts["s"], MUTED, x0 + 60, y0 + 38, col_w - 76)

    # 4. Report
    y = y4 + 3 * (row_h + 8) + 16
    d.text((48, y), "4   What to report back", fill=INK, font=fonts["h2"])
    y += 32
    _round_rect(d, (40, y, 1560, H - 28), 16, fill=CARD, outline=RULE, width=1)
    report = [
        "How the lid started on the short top, and how it threaded: smooth, tight / binding, or sloppy.",
        "Whether it backed off cleanly, and whether the 5 mm pitch / 2-turn / 0.20 mm clearance felt right.",
        "How the teardrop divots felt in the hand — grip, sharpness, and whether you would rather try the knurl-lid variant.",
        "Whether the LID label read correctly from the outside, and anything else about edges or print quality.",
    ]
    yy = y + 16
    for line in report:
        d.ellipse([60, yy + 6, 72, yy + 18], fill=INK)
        _draw_wrapped(d, line, fonts["s"], INK, 86, yy, 1450)
        yy += 36
    d.text((60, min(yy + 2, H - 48)),
           "Send those notes back and the thread and grip defaults can be locked in.",
           fill=MUTED, font=fonts["xs"])

    if path is None:
        path = os.path.join(OUT, "screw_lid_explainer.png")
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    canvas.save(path, quality=95)
    pdf_path = os.path.splitext(path)[0] + ".pdf"
    canvas.convert("RGB").save(pdf_path, "PDF", resolution=150)
    print("wrote", path, canvas.size)
    print("wrote", pdf_path)
    # crash if the report card overflowed the canvas
    if y >= H - 80:
        print("WARNING: report section starts late at y=", y)
    _cleanup("_exs_")
    return path


def render_test_explainer(p=None):
    """Compatibility: write both one-page explainers."""
    render_ridge_explainer(p)
    return render_screw_explainer(p)


if __name__ == "__main__":
    render_ridge_explainer()
    render_screw_explainer()
