#!/usr/bin/env python3
"""One-page portrait explainer for overhang test v4.

Layout, type, colors, and PNG+PDF export match /workspace/test-template/README.md
(the spool-core ridge fit-test template).

Label typography: DejaVu Sans Bold, no outward offset or stroke, so counters
in 0, 6, 8, 9 and ° stay open. Bed-face callouts are rasterized from the
printed STLs (EvenOdd glyph cutters, already open) and flipped to the
readable orientation. The STL labels themselves were not thickened.
"""
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import trimesh

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "Previews")
STL = os.path.join(HERE, "STL")

import sys
sys.path.insert(0, HERE)
from build import (
    ANGLES, U1_ANGLES, P1P_ANGLES, WIDTH, STEM_X, JUT, TOP_T, BASE_H,
    chamfer_rise, piece_height, piece_profile, make_piece, to_tm,
)
from render_core import render

INK, MUTED, RULE = (28, 25, 23), (90, 82, 74), (221, 214, 204)
CARD = (247, 244, 239)
BG = (236, 232, 225)
W, H = 1600, 2400

PALETTE = {
    65: (206, 176, 96),
    70: (214, 140, 78),
    75: (196, 102, 78),
    80: (176, 76, 78),
    82: (156, 60, 88),
    84: (132, 48, 92),
}

META = {
    65: {"h": 13.40, "rise": 4.20, "plates": "U1 only"},
    70: {"h": 12.48, "rise": 3.28, "plates": "U1 only"},
    75: {"h": 11.61, "rise": 2.41, "plates": "U1 and P1P"},
    80: {"h": 10.79, "rise": 1.59, "plates": "U1 and P1P"},
    82: {"h": 10.47, "rise": 1.26, "plates": "U1 and P1P"},
    84: {"h": 10.15, "rise": 0.95, "plates": "U1 and P1P"},
}


def _fonts():
    def T(name, size):
        path = f"/usr/share/fonts/truetype/dejavu/{name}.ttf"
        try:
            return ImageFont.truetype(path, size)
        except Exception:
            return ImageFont.load_default()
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


def _paste_fit(canvas, im, box, bg=CARD):
    x0, y0, x1, y1 = box
    w, h = x1 - x0, y1 - y0
    tile = Image.new("RGB", (w, h), bg)
    img = im.convert("RGB")
    img.thumbnail((w, h), Image.LANCZOS)
    tile.paste(img, ((w - img.size[0]) // 2, (h - img.size[1]) // 2))
    canvas.paste(tile, (x0, y0))


def _draw_wrapped(d, text, font, fill, x, y, width, leading=20):
    words = text.split()
    line, yy = "", y
    for w in words:
        trial = (line + " " + w).strip()
        if d.textlength(trial, font=font) <= width:
            line = trial
        else:
            if line:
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
    tw = bbox[2] - bbox[0]
    d.text((x0 + 31 - tw / 2, y0 + 22), num, fill=(247, 244, 239), font=fonts["b"])


def _crop_content(im, bg=None, pad=20, tol=14):
    arr = np.asarray(im.convert("RGB"))
    if bg is None:
        bgv = arr[2, 2].astype(np.int16)
    else:
        bgv = np.asarray(bg, dtype=np.int16)
    mask = np.any(np.abs(arr.astype(np.int16) - bgv.reshape(1, 1, 3)) > tol, axis=2)
    ys, xs = np.where(mask)
    if len(xs) < 20:
        return im
    return im.crop((
        max(0, int(xs.min()) - pad),
        max(0, int(ys.min()) - pad),
        min(arr.shape[1], int(xs.max()) + pad + 1),
        min(arr.shape[0], int(ys.max()) + pad + 1),
    ))


def _drop_caption(im, bar_rgb=(246, 245, 242), min_bar=80):
    """Strip a solid caption bar along the bottom of a preview render."""
    arr = np.asarray(im.convert("RGB"))
    bg = np.asarray(bar_rgb, dtype=np.int16)
    row_is_bar = np.mean(np.max(np.abs(arr.astype(np.int16) - bg.reshape(1, 1, 3)), axis=2), axis=1) < 8
    # Walk up from the bottom while rows are the caption/paper color
    y = arr.shape[0] - 1
    while y > arr.shape[0] // 2 and row_is_bar[y]:
        y -= 1
    if arr.shape[0] - 1 - y >= min_bar:
        return im.crop((0, 0, im.width, y + 1))
    return im


def _bed_face(ang, letter, res=28):
    """Readable bed-face raster from the printed STL. Counters stay open."""
    path = os.path.join(STL, f"overhang_test_v4_{ang}deg_{letter}.stl")
    m = trimesh.load(path, force="mesh")
    mid = m.vertices[m.faces].mean(axis=1)
    bed = (mid[:, 2] < 0.15) & (mid[:, 0] >= -0.05) & (mid[:, 0] <= STEM_X + 0.05) & (mid[:, 1] >= -0.05) & (mid[:, 1] <= WIDTH + 0.05)
    lab = (mid[:, 2] > 0.35) & (mid[:, 2] < 0.70) & (mid[:, 0] >= 0) & (mid[:, 0] <= STEM_X)
    px, py = int(round(STEM_X * res)), int(round(WIDTH * res))
    im = Image.new("RGB", (px, py), CARD)
    d = ImageDraw.Draw(im)
    col = PALETTE[ang]
    face = tuple(int(c * 0.88 + 255 * 0.12) for c in col)
    ink = tuple(max(0, int(c * 0.38)) for c in col)

    def draw_tris(mask, fill):
        tris = m.vertices[m.faces[mask]]
        for t in tris:
            pts = [(p[0] * res, (WIDTH - p[1]) * res) for p in t]
            d.polygon(pts, fill=fill)

    draw_tris(bed, face)
    draw_tris(lab, ink)
    # Flip left-right so the X-mirrored deboss reads the right way around.
    return im.transpose(Image.FLIP_LEFT_RIGHT)


def _dashed(d, a, b, fill, width=2, dash=6):
    ax, ay = a
    bx, by = b
    length = math.hypot(bx - ax, by - ay)
    if length < 1:
        return
    n = max(1, int(length / dash))
    for i in range(0, n, 2):
        t0, t1 = i / n, min((i + 1) / n, 1)
        d.line([(ax + (bx - ax) * t0, ay + (by - ay) * t0),
                (ax + (bx - ax) * t1, ay + (by - ay) * t1)],
               fill=fill, width=width)


def _draw_profile(d, fonts, ox, baseline, mm, ang, labels=False, label_font=None):
    """Side elevation of one post. Text is DejaVu, no stroke or offset."""
    poly, z_start, h = piece_profile(ang)
    rise = chamfer_rise(ang)

    def xy(pt):
        return (ox + pt[0] * mm, baseline - pt[1] * mm)

    pts = [xy(p) for p in poly]
    col = PALETTE[ang]
    d.polygon(pts, fill=col)
    d.line(pts + [pts[0]], fill=INK, width=2, joint="curve")

    p_corner = xy([STEM_X, z_start])
    p_vert = xy([STEM_X, z_start + rise * 0.92])
    _dashed(d, p_corner, p_vert, INK, width=2, dash=5)

    arc_r = min(5.4, 0.62 * JUT, 0.72 * rise)
    arc = []
    nseg = 24
    for k in range(nseg + 1):
        a = math.radians(ang) * k / nseg
        arc.append(xy([STEM_X + arc_r * math.sin(a),
                       z_start + arc_r * math.cos(a)]))
    d.line(arc, fill=INK, width=2)

    f = label_font or fonts["h3"]
    text = f"{ang}°"
    # Natural bold font only — no stroke, no path offset.
    tip = xy([STEM_X + JUT, h])
    bbox = d.textbbox((0, 0), text, font=f)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    if labels:
        # Cutaway: sit the angle just past the tip, clear of the 9 mm dim.
        d.text((tip[0] + 8, tip[1] - th - 2), text, fill=INK, font=f)
    else:
        # Comparison row: park the number above the ledge so 80–84° stay off the solid.
        mid = xy([STEM_X + JUT * 0.62, h])
        d.text((mid[0] - tw / 2, mid[1] - th - 8), text, fill=INK, font=f)

    if labels:
        # 9 mm ledge
        ydim = baseline - (h + 3.6) * mm
        xa = ox + STEM_X * mm
        xb = ox + (STEM_X + JUT) * mm
        ytop = baseline - h * mm
        d.line([(xa, ytop - 2), (xa, ydim), (xb, ydim), (xb, ytop - 2)], fill=MUTED, width=2)
        t = "9 mm ledge"
        bb = d.textbbox((0, 0), t, font=fonts["b"])
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        d.text(((xa + xb) / 2 - tw / 2, ydim - th - 4), t, fill=MUTED, font=fonts["b"])

        # overall height
        xh = ox - 18
        yb, yt = baseline, baseline - h * mm
        d.line([(xh + 8, yt), (xh, yt), (xh, yb), (xh + 8, yb)], fill=MUTED, width=2)
        t = f"{h:.1f} mm"
        bb = d.textbbox((0, 0), t, font=fonts["b"])
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        d.text((xh - tw - 6, (yt + yb) / 2 - th / 2), t, fill=MUTED, font=fonts["b"])

        # 6.8 mm base, to the right of the stem, inside the air pocket if it fits,
        # otherwise under the stem.
        y_base = baseline - z_start * mm
        xb2 = ox + STEM_X * mm + 10
        d.line([(ox + STEM_X * mm + 2, baseline), (xb2, baseline),
                (xb2, y_base), (ox + STEM_X * mm + 2, y_base)], fill=MUTED, width=2)
        t = "6.8 mm base"
        bb = d.textbbox((0, 0), t, font=fonts["b"])
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        # Place to the right of the bracket, mid-height of the base.
        d.text((xb2 + 8, (baseline + y_base) / 2 - th / 2), t, fill=MUTED, font=fonts["b"])

        # 12.8 mm back, under the bed line
        ystem = baseline + 18
        xa, xb = ox, ox + STEM_X * mm
        d.line([(xa, baseline + 2), (xa, ystem), (xb, ystem), (xb, baseline + 2)], fill=MUTED, width=2)
        t = "12.8 mm back"
        bb = d.textbbox((0, 0), t, font=fonts["xs"])
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        d.text(((xa + xb) / 2 - tw / 2, ystem + 3), t, fill=MUTED, font=fonts["xs"])


def _render_cutaway_3d():
    """3/4 view of a 75° post so the underside of the ledge is visible."""
    os.makedirs(OUT, exist_ok=True)
    m, _, h = make_piece(75, "S")
    tm = to_tm(m)
    tm.fix_normals()
    fn = os.path.join(OUT, "_ex_cutaway3d.png")
    center = np.array([STEM_X / 2 + JUT / 3, WIDTH / 2, h / 2], float)
    render(
        [(tm, PALETTE[75])],
        fn, az=20, el=10, size=1400, ss=2, aspect=1.45,
        center=center, bg=CARD,
    )
    return _crop_content(Image.open(fn), bg=CARD, pad=28)


def _neutralize_bed_caption(im, bed=(201, 195, 184)):
    """Paint out the faint 'Snapmaker U1 270 x 270 mm' (and P1P) bed tag
    so a tight cluster crop does not clip it mid-word."""
    arr = np.array(im.convert("RGB"))
    a = arr.astype(np.int16)
    chroma = a.max(axis=2) - a.min(axis=2)
    luma = a.mean(axis=2)
    muted = (chroma < 22) & (luma < 175) & (luma > 80)
    near = np.asarray(
        Image.fromarray((chroma > 35).astype(np.uint8) * 255)
        .filter(ImageFilter.MaxFilter(51))
    ) > 0
    arr[muted & ~near] = bed
    return Image.fromarray(arr)


def _crop_cluster(im, pad=56):
    """Crop to the coupon cluster (and its numbered pills), not the empty bed."""
    arr = np.asarray(im.convert("RGB")).astype(np.int16)
    chroma = arr.max(axis=2) - arr.min(axis=2)
    ys, xs = np.where(chroma > 35)
    if len(xs) < 20:
        return im
    return im.crop((
        max(0, int(xs.min()) - pad),
        max(0, int(ys.min()) - pad),
        min(arr.shape[1], int(xs.max()) + pad + 1),
        min(arr.shape[0], int(ys.max()) + pad + 1),
    ))


def _load_plate(name):
    im = Image.open(os.path.join(OUT, name))
    im = _drop_caption(im)
    im = _neutralize_bed_caption(im)
    return _crop_cluster(im, pad=56)


def render_overhang_explainer(path=None):
    fonts = _fonts()
    os.makedirs(OUT, exist_ok=True)

    plate_s = _load_plate("overhang_test_v4_S_U1_build_plate.png")
    plate_b = _load_plate("overhang_test_v4_B_P1P_build_plate.png")
    faces = {(a, let): _bed_face(a, let) for a, let in
             [(a, "S") for a in U1_ANGLES] + [(a, "B") for a in P1P_ANGLES]}
    cut3d = _render_cutaway_3d()

    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)
    _header(
        d, fonts,
        "Overhang fit-test explainer",
        "Overhang test v4  ·  U1 S plate 65°–84°  ·  P1P B plate 75°–84°  ·  6.8 mm base, 9 mm ledge",
    )

    # ---- 1. What you print
    y = 132
    d.text((48, y), "1   What you print", fill=INK, font=fonts["h2"])
    d.text((48, y + 28),
           "Print in PLA, 0.2 mm layers, supports off, labels on the bed. Two plates, separate bodies — no bridges. The U1 plate is marked S; the P1P plate is marked B.",
           fill=MUTED, font=fonts["s"])

    h_plates = 450
    pa = (40, y + 54, 780, y + 54 + h_plates)
    # two stacked plate cards on the left
    ph, pg = (h_plates - 14) // 2, 14
    for i, (cap, im) in enumerate((
        ("U1  ·  S  ·  65°, 70°, 75°, 80°, 82°, 84°  ·  65° first", plate_s),
        ("P1P  ·  B  ·  75°, 80°, 82°, 84°  ·  75° first", plate_b),
    )):
        yy = y + 54 + i * (ph + pg)
        _round_rect(d, (40, yy, 780, yy + ph), 14, fill=CARD, outline=RULE, width=1)
        d.text((54, yy + 8), cap, fill=MUTED, font=fonts["xs"])
        _paste_fit(canvas, im, (50, yy + 26, 770, yy + ph - 8), bg=CARD)

    # six per-angle cards on the right, 2×3, matching the plate stack height
    lx, ly = 800, y + 54
    lg = 14
    lw, lh = 370, (h_plates - 2 * lg) // 3
    for i, ang in enumerate(ANGLES):
        col_i, row = i % 2, i // 2
        x = lx + col_i * (lw + lg)
        yy = ly + row * (lh + lg)
        _round_rect(d, (x, yy, x + lw, yy + lh), 12, fill=CARD, outline=RULE, width=1)
        # Prefer a letter that exists: S for 65/70, either for the rest — show S
        # for U1-only, and the B face for shared angles so both letters appear.
        letter = "S" if ang in (65, 70) else "B"
        face = faces[(ang, letter)]
        _paste_fit(canvas, face, (x + 6, yy + 6, x + 150, yy + lh - 6), bg=CARD)
        col = PALETTE[ang]
        d.text((x + 160, yy + 22), f"{ang}°", fill=col, font=fonts["h3"])
        d.text((x + 160, yy + 48), "Flip off the bed to read.", fill=MUTED, font=fonts["xs"])
        d.text((x + 160, yy + 70),
               f"{META[ang]['h']:.2f} mm tall  ·  rise {META[ang]['rise']:.2f} mm",
               fill=INK, font=fonts["xs"])
        d.text((x + 160, yy + 90), META[ang]["plates"], fill=MUTED, font=fonts["xs"])

    # ---- 2. How the test works
    y = y + 54 + h_plates + 20
    d.text((48, y), "2   How the test works  ·  a chamfered ledge over air", fill=INK, font=fonts["h2"])
    _draw_wrapped(
        d,
        "Each post has the same 6.8 mm base and the same 9 mm ledge. The number is the angle of the underside from vertical — 45° is a 1:1 slope, 90° would be a flat overhang. A 75° post is shown; only the rise under the ledge changes with the angle. At 84° that rise is just 0.95 mm, 6° from flat.",
        fonts["s"], MUTED, 48, y + 26, 1510, leading=20,
    )
    y2 = y + 70
    hcut = 480
    # left: 3D, right: labeled cutaway profile
    a = (40, y2, 780, y2 + hcut)
    b = (800, y2, 1560, y2 + hcut)
    _round_rect(d, a, 14, fill=CARD, outline=RULE, width=1)
    _round_rect(d, b, 14, fill=CARD, outline=RULE, width=1)
    d.text((56, y2 + 8), "75° post  ·  the ledge prints over air", fill=INK, font=fonts["xs"])
    d.text((816, y2 + 8), "Cutaway  ·  75° from vertical  ·  9 mm ledge  ·  6.8 mm base",
           fill=INK, font=fonts["xs"])
    _paste_fit(canvas, cut3d, (50, y2 + 28, 770, y2 + hcut - 8), bg=CARD)

    # Draw the labeled profile into the right card
    mm = 14.2
    piece_w = (STEM_X + JUT) * mm
    ox = 800 + (760 - piece_w) / 2 + 16
    baseline = y2 + hcut - 58
    _draw_profile(d, fonts, ox, baseline, mm, 75, labels=True, label_font=fonts["h3"])

    # ---- 3. Angles side by side
    y = y2 + hcut + 16
    d.text((48, y), "3   Angles  ·  same scale, side by side", fill=INK, font=fonts["h2"])
    _draw_wrapped(
        d,
        "The base stays 6.8 mm on every coupon. Overall height follows the angle: 13.40 mm at 65° down to 10.15 mm at 84°. Warm colors are the shallower chamfers; darker reds are flatter, harder overhangs.",
        fonts["s"], MUTED, 48, y + 26, 1510, leading=20,
    )
    yc = y + 70
    hc = 300
    _round_rect(d, (40, yc, 1560, yc + hc), 14, fill=CARD, outline=RULE, width=1)
    mm3 = 10.2
    gap = 18
    piece_w3 = (STEM_X + JUT) * mm3
    total = 6 * piece_w3 + 5 * gap
    x0 = 40 + (1520 - total) / 2
    base3 = yc + hc - 40
    for i, ang in enumerate(ANGLES):
        ox = x0 + i * (piece_w3 + gap)
        _draw_profile(d, fonts, ox, base3, mm3, ang, labels=False, label_font=fonts["h3"])

    # ---- 4. Step by step
    y = yc + hc + 14
    d.text((48, y), "4   Step by step", fill=INK, font=fonts["h2"])
    steps = [
        ("1", "Print the P1P plate",
         "PLA, 0.2 mm, supports off, 65 °C bed. Labels on the bed. Four separate bodies, 75° first."),
        ("2", "Send the U1 G-code, not the 3mf",
         "Copy overhang_test_v4_S_U1_PLA_0.2mm.gcode to a USB drive, or upload it in Fluidd. Do not send or re-slice the .gcode.3mf."),
        ("3", "Flip to read the labels",
         "The deboss on the bed face should read the right way around after you flip the post over. S is Snapmaker; B is Bambu. The number is the angle."),
        ("4", "Test from the smallest angle first",
         "On the U1 start at 65°, then 70, 75, 80, 82, and 84. On the P1P start at 75°. Look at the underside of each ledge."),
        ("5", "What a clean overhang looks like",
         "The underside of the ledge is smooth and sharp, with no droop, curl, or sag. The P1P already passed 45°–70° in v3."),
        ("6", "What droop or curl looks like",
         "The edge hangs down, curls up, or goes stringy. Note the first angle where that happens. That is past this printer’s clean limit."),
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

    # ---- 5. What to report back
    y = y4 + 3 * (row_h + 8) + 12
    d.text((48, y), "5   What to report back", fill=INK, font=fonts["h2"])
    y += 30
    _round_rect(d, (40, y, 1560, min(H - 24, y + 220)), 16, fill=CARD, outline=RULE, width=1)
    report = [
        "The steepest clean angle on each printer — the last ledge that stayed sharp, with no droop or curl.",
        "The first angle that drooped, curled, or sagged, if any, on the U1 and on the P1P.",
        "Photos of the undersides, especially the last clean one and the first one that failed.",
        "Anything else — labels, first-layer issues, or how the posts came off the plate. The P1P already passed 45°–70° in v3.",
    ]
    yy = y + 14
    for line in report:
        d.ellipse([60, yy + 5, 72, yy + 17], fill=INK)
        _draw_wrapped(d, line, fonts["s"], INK, 86, yy, 1450, leading=18)
        yy += 36
    d.text((60, min(yy + 2, H - 40)),
           "Send those notes back and the max printable chamfer can be locked in.",
           fill=MUTED, font=fonts["xs"])
    if y > H - 120:
        print("WARNING: report section starts late at y=", y)
    print("layout y_report", y, "H", H, "footer_y", yy)

    if path is None:
        path = os.path.join(OUT, "overhang_fit_explainer.png")
    os.makedirs(os.path.dirname(os.path.abspath(path)) or ".", exist_ok=True)
    canvas.save(path, quality=95)
    pdf_path = os.path.splitext(path)[0] + ".pdf"
    canvas.convert("RGB").save(pdf_path, "PDF", resolution=150)
    print("wrote", path, canvas.size)
    print("wrote", pdf_path)

    # cleanup temp 3D
    tmp = os.path.join(OUT, "_ex_cutaway3d.png")
    if os.path.exists(tmp):
        os.remove(tmp)
    return path


if __name__ == "__main__":
    render_overhang_explainer()
