#!/usr/bin/env python3
"""Alternate explainer: two overlaid cross-sections in section 1.

Writes only leg_press_fit_explainer_overlay.pdf / .png.
Does not touch the live explainer, the 3MFs, or the hub.
"""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

import build_explainer as be
import compose_explainer as ce

ROOT = Path(__file__).resolve().parent
SRC_PNG = ce.SRC_PNG  # frozen 12:33 original for sections 2–4
OUT_PNG = ROOT / "leg_press_fit_explainer_overlay.png"
OUT_PDF = ROOT / "leg_press_fit_explainer_overlay.pdf"
PHONE = ROOT / "leg_press_fit_explainer_overlay_phone.png"

W, H = be.W, be.H
MARGIN = be.MARGIN
HEADER_H = ce.HEADER_H
SEC2_Y = ce.SEC2_Y
SEC4_END = ce.SEC4_END
BOTTOM_PAD = ce.BOTTOM_PAD

PEG_SIZES = [14.15, 14.10, 14.05, 14.00, 13.95]  # largest first (back)
HOLES = [13.85, 13.90, 13.95, 14.00, 14.05]
BODY = ce.BODY
HOLE_REF_WALL = ce.HOLE_REF_WALL
RIB_BASE = ce.RIB_BASE
RIB_TOP = ce.RIB_TOP
EXAG = 16.0  # shared radial exaggeration for both overlay figures

HOLE_FILL = ce.HOLE_FILL
HOLE_INK = ce.HOLE_INK
PEG_FILL = ce.PEG_FILL
PEG_INK = ce.PEG_INK
BODY_FILL = ce.BODY_FILL
BODY_INK = ce.BODY_INK
WALL_FILL = ce.WALL_FILL
AIR = ce.AIR
PAGE = be.PAGE
CARD = be.CARD
INK = be.INK
INK_SOFT = be.INK_SOFT

# Plot geometry in true mm (radial from the body face)
BODY_SHOW = 2.15
MAT_SHOW = 1.55
MAX_RADIAL = (14.15 - BODY) / 2.0  # 0.375 mm, the longest rib
PLOT_PAD_L = 18
PLOT_PAD_R = 10
PLOT_PAD_T = 22
PLOT_PAD_B = 22


def fmt_mm(v: float) -> str:
    if abs(v * 100 - round(v * 100)) < 1e-6:
        return f"{v:.2f}"
    return f"{v:.3f}"


def interference_label(past: float) -> str:
    if abs(past) < 0.005:
        return "line-on-line"
    return f"{fmt_mm(past)} mm/side"


def _alpha(rgb, a: int):
    return (int(rgb[0]), int(rgb[1]), int(rgb[2]), int(a))


def _hatch_zone(im: Image.Image, box, wash, hatch, ss: int, step: int = 10):
    """Fill + clipped diagonal hatch, confined to box."""
    x0, y0, x1, y1 = [int(round(v)) for v in box]
    if x1 <= x0 or y1 <= y0:
        return im
    zw, zh = x1 - x0, y1 - y0
    zimg = Image.new("RGBA", (zw, zh), wash)
    zd = ImageDraw.Draw(zimg)
    step *= ss
    for i in range(-zh, zw + step, step):
        zd.line([(i, 0), (i + zh, zh)], fill=hatch, width=max(1, ss))
    im.paste(zimg, (x0, y0), zimg)
    return im


def _tick_flag(d, x, y, text, ink, fill, ss):
    """Compact horizontal flag just inside the top of a vertical line."""
    f = be.font(11 * ss, 700, opsz=12)
    tw, th = be.measure(d, text, f)
    pad_x, pad_y = 5 * ss, 3 * ss
    w, h = tw + 2 * pad_x, th + 2 * pad_y
    bx0 = x + 6 * ss  # sit just to the right of the line
    by0 = y
    d.rounded_rectangle(
        [bx0, by0, bx0 + w, by0 + h],
        radius=3 * ss,
        fill=_alpha(fill, 245),
        outline=ink,
        width=max(1, ss),
    )
    d.text((bx0 + pad_x, by0 + pad_y), text, font=f, fill=ink)


def _plot_geometry(plot_w: int, plot_h: int, ss: int, px_per_exag_mm: float):
    scale = px_per_exag_mm * ss
    pad_l, pad_r = PLOT_PAD_L * ss, PLOT_PAD_R * ss
    pad_t, pad_b = PLOT_PAD_T * ss, PLOT_PAD_B * ss
    x_face = pad_l + BODY_SHOW * scale

    def Xr(true_mm: float) -> float:
        return x_face + true_mm * EXAG * scale

    y_mid = plot_h * ss / 2
    face_span = 3.7  # mm of face (vertical) shown
    y_scale = (plot_h * ss - pad_t - pad_b) / face_span

    def Y(face_mm: float) -> float:
        return y_mid - face_mm * y_scale

    return {
        "scale": scale,
        "pad_l": pad_l,
        "pad_r": pad_r,
        "pad_t": pad_t,
        "pad_b": pad_b,
        "x_face": x_face,
        "Xr": Xr,
        "Y": Y,
        "y_mid": y_mid,
        "plot_w": plot_w * ss,
        "plot_h": plot_h * ss,
        "ss": ss,
    }


def _draw_frame(d, g, title: str):
    Wim, Him = g["plot_w"], g["plot_h"]
    pad_t, pad_b, pad_l = g["pad_t"], g["pad_b"], g["pad_l"]
    ss = g["ss"]
    # plot window
    d.rectangle(
        [pad_l - 4 * ss, pad_t - 4 * ss, Wim - g["pad_r"] + 2 * ss, Him - pad_b + 4 * ss],
        outline=(196, 192, 186),
        width=max(2, ss),
    )
    # small title, overhang-map style
    f = be.font(11 * ss, 600, opsz=12)
    tw, th = be.measure(d, title, f)
    d.text(
        (pad_l, pad_t - 4 * ss - th - 2 * ss),
        title,
        font=f,
        fill=INK_SOFT,
    )
    # axis caption
    cap = be.font(10 * ss, 500, opsz=11)
    axis = "radial, exaggerated 16×  →"
    aw, ah = be.measure(d, axis, cap)
    d.text(
        (g["x_face"], Him - pad_b + 5 * ss),
        axis,
        font=cap,
        fill=INK_SOFT,
    )


def _vtext(im, text, cx, cy, color, fnt):
    lab = Image.new("RGBA", (4, 4), (0, 0, 0, 0))
    td = ImageDraw.Draw(lab)
    tw, th = be.measure(td, text, fnt)
    lab = Image.new("RGBA", (tw + 4, th + 4), (0, 0, 0, 0))
    ImageDraw.Draw(lab).text((2, 2), text, font=fnt, fill=color)
    lab = lab.rotate(90, expand=True, resample=Image.Resampling.BICUBIC)
    lw, lh = lab.size
    im.paste(lab, (int(cx - lw / 2), int(cy - lh / 2)), lab)


def _rib_poly(g, across: float):
    rib_h = (across - BODY) / 2.0
    hb, ht = RIB_BASE / 2, RIB_TOP / 2
    Xr, Y = g["Xr"], g["Y"]
    x_face = g["x_face"]
    return [
        (x_face, Y(-hb)),
        (Xr(rib_h), Y(-ht)),
        (Xr(rib_h), Y(ht)),
        (x_face, Y(hb)),
    ], rib_h


def _past_poly(g, across: float, wall_true: float):
    rib_h = (across - BODY) / 2.0
    if rib_h <= wall_true + 0.005:
        return None
    hb, ht = RIB_BASE / 2, RIB_TOP / 2
    t = wall_true / rib_h
    yw = hb + t * (ht - hb)
    Xr, Y = g["Xr"], g["Y"]
    wall_x = Xr(wall_true)
    return [
        (wall_x, Y(-yw)),
        (Xr(rib_h), Y(-ht)),
        (Xr(rib_h), Y(ht)),
        (wall_x, Y(yw)),
    ]


def _draw_callout_column(im: Image.Image, anchors, entries, col_box, ss: int):
    """Fan leader lines from anchors to a right-hand column of labels.

    entries: list of dicts with keys lines (list[str]), ink, fill, default (bool)
    col_box: (x0, y0, x1, y1) in image pixels (already *ss)
    """
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = col_box
    n = len(entries)
    if n == 0:
        return

    title_f = be.font(16 * ss, 700, opsz=16)
    sub_f = be.font(13 * ss, 500, opsz=14)
    # measure tallest entry
    row_gap = 10 * ss
    heights = []
    widths = []
    for e in entries:
        tws, ths = [], []
        for i, line in enumerate(e["lines"]):
            f = title_f if i == 0 else sub_f
            tw, th = be.measure(d, line, f)
            tws.append(tw)
            ths.append(th)
        heights.append(sum(ths) + (2 * ss if len(ths) > 1 else 0) + 8 * ss)
        widths.append(max(tws) + 28 * ss)
    total_h = sum(heights) + row_gap * (n - 1)
    # vertically center the stack in the column, with a little air
    avail = y1 - y0
    start_y = y0 + max(0, (avail - total_h) / 2)

    # label boxes
    boxes = []
    y = start_y
    for i, e in enumerate(entries):
        h = heights[i]
        w = min(widths[i], x1 - x0)
        # left-align in the column so leaders are short and even
        bx0 = x0 + 8 * ss
        boxes.append((bx0, y, bx0 + w, y + h))
        y += h + row_gap

    # leaders first (under the pills)
    for i, (ax, ay) in enumerate(anchors):
        bx0, by0, bx1, by1 = boxes[i]
        ink = entries[i]["ink"]
        mid_y = (by0 + by1) / 2
        elbow_x = bx0 - 10 * ss
        # small target at the feature
        r = 3.6 * ss
        # white halo first so the tick reads on both dark ribs and dark walls
        d.ellipse([ax - r - ss, ay - r - ss, ax + r + ss, ay + r + ss], fill=(255, 255, 255, 255))
        d.ellipse([ax - r, ay - r, ax + r, ay + r], fill=ink, outline=(255, 255, 255, 255), width=max(1, ss))
        d.line([(ax + r, ay), (elbow_x, mid_y), (bx0, mid_y)], fill=ink, width=max(2, int(1.6 * ss)))

    # pills + text
    for i, e in enumerate(entries):
        bx0, by0, bx1, by1 = boxes[i]
        fill = e["fill"]
        ink = e["ink"]
        # soft pill
        d.rounded_rectangle(
            [bx0, by0, bx1, by1],
            radius=5 * ss,
            fill=_alpha(fill, 230),
            outline=ink,
            width=max(2, ss) if e.get("default") else max(1, ss),
        )
        # color chip
        chip = 11 * ss
        cx0 = bx0 + 6 * ss
        cy0 = by0 + (by1 - by0 - chip) / 2
        d.rounded_rectangle([cx0, cy0, cx0 + chip, cy0 + chip], radius=2 * ss, fill=fill, outline=ink, width=max(1, ss))
        tx = cx0 + chip + 6 * ss
        ty = by0 + 4 * ss
        for j, line in enumerate(e["lines"]):
            f = title_f if j == 0 else sub_f
            d.text((tx, ty), line, font=f, fill=ink)
            tw, th = be.measure(d, line, f)
            ty += th + (2 * ss if j == 0 else 0)


def draw_pegs_overlay(cell_w: int, cell_h: int, px_per_exag_mm: float) -> Image.Image:
    """Wall fixed at 13.95; all five peg ribs overlaid, largest at the back."""
    ss = 3
    # split: plot left, callouts right
    call_w = 430
    plot_w = cell_w - call_w
    if plot_w < 420:
        call_w = int(cell_w * 0.36)
        plot_w = cell_w - call_w

    g = _plot_geometry(plot_w, cell_h, ss, px_per_exag_mm)
    Wim, Him = plot_w * ss, cell_h * ss
    im = Image.new("RGBA", (cell_w * ss, cell_h * ss), (*CARD, 255))
    plot = Image.new("RGBA", (Wim, Him), (*CARD, 255))
    d = ImageDraw.Draw(plot)

    Xr, Y = g["Xr"], g["Y"]
    x_face = g["x_face"]
    pad_t, pad_b, pad_r = g["pad_t"], g["pad_b"], g["pad_r"]
    wall_true = (HOLE_REF_WALL - BODY) / 2.0
    wall_x = Xr(wall_true)
    body_x0 = x_face - BODY_SHOW * g["scale"]
    air = (247, 244, 239, 255)

    # air (bore) then coupon material past the wall
    d.rectangle([x_face, pad_t, wall_x, Him - pad_b], fill=air)
    d.rectangle([wall_x, pad_t, Wim - pad_r, Him - pad_b], fill=_alpha(HOLE_FILL[13.95], 255))

    # interference zone wash (from the wall out to the longest tip only)
    tip_x = Xr(MAX_RADIAL)
    # leave a quiet band at the top for the wall flag
    zone = (wall_x, pad_t + 28 * ss, tip_x + 1 * ss, Him - pad_b)
    plot = _hatch_zone(plot, zone, (196, 110, 50, 42), (160, 80, 30, 58), ss, step=10)
    d = ImageDraw.Draw(plot)

    # body
    d.rectangle([body_x0, pad_t, x_face, Him - pad_b], fill=_alpha(BODY_FILL, 255), outline=BODY_INK)
    d.line([(x_face, pad_t), (x_face, Him - pad_b)], fill=BODY_INK, width=2 * ss)

    # ribs, largest at the back, semi-transparent
    alphas = {14.15: 105, 14.10: 125, 14.05: 150, 14.00: 175, 13.95: 210}
    anchors = []  # will fill in size order for labels (largest at top)
    tip_pts = {}
    for across in PEG_SIZES:  # 14.15 ... 13.95
        poly, rib_h = _rib_poly(g, across)
        layer = Image.new("RGBA", (Wim, Him), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        ld.polygon(poly, fill=_alpha(PEG_FILL[across], alphas[across]))
        # darker past-the-wall portion
        past = _past_poly(g, across, wall_true)
        if past is not None:
            ld.polygon(past, fill=_alpha(ce.darken(PEG_FILL[across], 0.72), min(255, alphas[across] + 50)))
        stroke = 3 * ss if across == 14.05 else 2 * ss
        ld.line(poly + [poly[0]], fill=_alpha(PEG_INK[across], 230), width=stroke)
        plot = Image.alpha_composite(plot, layer)
        # Park every tick just below the tip so leaders stay under the
        # stack and never cut through a longer rib (esp. 13.95 → its label).
        ht = RIB_TOP / 2
        tip_pts[across] = (Xr(rib_h), Y(-ht) + 7 * ss)

    d = ImageDraw.Draw(plot)

    # wall on top, marked as the fixed reference
    d.line([(wall_x, pad_t), (wall_x, Him - pad_b)], fill=HOLE_INK[13.95], width=4 * ss)

    # body caption; wall gets a flag at the top of the line (not a mid-field label)
    lab_f = be.font(11 * ss, 650, opsz=12)
    _vtext(plot, "13.40 body", (body_x0 + x_face) / 2, g["y_mid"], BODY_INK, lab_f)
    d = ImageDraw.Draw(plot)
    _tick_flag(d, wall_x, pad_t + 4 * ss, "13.95 wall", HOLE_INK[13.95], HOLE_FILL[13.95], ss)

    _draw_frame(ImageDraw.Draw(plot), g, "wall cross-section  ·  rib vs. hole")

    # paste plot into the full figure
    im.paste(plot, (0, 0))

    # callouts, largest at top
    entries = []
    anchors = []
    for across in PEG_SIZES:
        past = (across - HOLE_REF_WALL) / 2.0
        line2 = interference_label(past)
        if across == 14.05:
            line2 = line2 + "  ·  default"
        entries.append(
            {
                "lines": [f"{across:.2f} peg", line2],
                "ink": PEG_INK[across],
                "fill": PEG_FILL[across],
                "default": across == 14.05,
            }
        )
        anchors.append(tip_pts[across])

    col_box = (Wim + 8 * ss, 16 * ss, cell_w * ss - 4 * ss, Him - 16 * ss)
    # anchors are in plot coords; already origin-aligned
    _draw_callout_column(im, anchors, entries, col_box, ss)

    return im.resize((cell_w, cell_h), Image.Resampling.LANCZOS).convert("RGB")


def draw_walls_overlay(cell_w: int, cell_h: int, px_per_exag_mm: float) -> Image.Image:
    """Peg fixed at 14.05; all five hole walls overlaid."""
    ss = 3
    call_w = 430
    plot_w = cell_w - call_w
    if plot_w < 420:
        call_w = int(cell_w * 0.36)
        plot_w = cell_w - call_w

    g = _plot_geometry(plot_w, cell_h, ss, px_per_exag_mm)
    Wim, Him = plot_w * ss, cell_h * ss
    im = Image.new("RGBA", (cell_w * ss, cell_h * ss), (*CARD, 255))
    plot = Image.new("RGBA", (Wim, Him), (*CARD, 255))
    d = ImageDraw.Draw(plot)

    Xr, Y = g["Xr"], g["Y"]
    x_face = g["x_face"]
    pad_t, pad_b, pad_r = g["pad_t"], g["pad_b"], g["pad_r"]
    body_x0 = x_face - BODY_SHOW * g["scale"]
    air = (247, 244, 239, 255)

    # air from body face to the tightest wall; coupon bands after
    tight_x = Xr((13.85 - BODY) / 2.0)
    d.rectangle([x_face, pad_t, tight_x, Him - pad_b], fill=air)

    # wall bands: smallest hole first (light fill from its wall to the right),
    # then progressively darker bands for larger holes.
    for hsz in HOLES:
        wx = Xr((hsz - BODY) / 2.0)
        layer = Image.new("RGBA", (Wim, Him), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        ld.rectangle([wx, pad_t, Wim - pad_r, Him - pad_b], fill=_alpha(HOLE_FILL[hsz], 165))
        plot = Image.alpha_composite(plot, layer)
    d = ImageDraw.Draw(plot)

    # body
    d.rectangle([body_x0, pad_t, x_face, Him - pad_b], fill=_alpha(BODY_FILL, 255), outline=BODY_INK)
    d.line([(x_face, pad_t), (x_face, Him - pad_b)], fill=BODY_INK, width=2 * ss)

    # fixed 14.05 peg rib, opaque, with a soft crush tint past the default wall
    poly, rib_h = _rib_poly(g, 14.05)
    d.polygon(poly, fill=_alpha(PEG_FILL[14.05], 255))
    past = _past_poly(g, 14.05, (HOLE_REF_WALL - BODY) / 2.0)
    if past is not None:
        d.polygon(past, fill=_alpha(ce.darken(PEG_FILL[14.05], 0.72), 255))
    d.line(poly + [poly[0]], fill=_alpha(PEG_INK[14.05], 255), width=3 * ss)

    # wall lines on top; default 13.95 is heavier
    wall_pts = {}
    # stagger attachment y so leaders fan like the overhang map
    ys = []
    n = len(HOLES)
    # start below the "default 13.95" flag so the 13.85 leader does not clip it
    usable_t = pad_t + 40 * ss
    usable_b = Him - pad_b - 16 * ss
    for i in range(n):
        ys.append(usable_t + (usable_b - usable_t) * (i / (n - 1)))
    for i, hsz in enumerate(HOLES):
        wx = Xr((hsz - BODY) / 2.0)
        width = 5 * ss if hsz == HOLE_REF_WALL else 3 * ss
        d.line([(wx, pad_t), (wx, Him - pad_b)], fill=HOLE_INK[hsz], width=width)
        wall_pts[hsz] = (wx, ys[i])

    # body caption; heading already names the 14.05 peg. Flag the default wall.
    lab_f = be.font(11 * ss, 650, opsz=12)
    _vtext(plot, "13.40 body", (body_x0 + x_face) / 2, g["y_mid"], BODY_INK, lab_f)
    d = ImageDraw.Draw(plot)
    def_x = Xr((HOLE_REF_WALL - BODY) / 2.0)
    _tick_flag(d, def_x, pad_t + 4 * ss, "default 13.95", HOLE_INK[13.95], HOLE_FILL[13.95], ss)

    _draw_frame(ImageDraw.Draw(plot), g, "wall cross-section  ·  rib vs. hole")

    im.paste(plot, (0, 0))

    entries = []
    anchors = []
    peg = 14.05
    for hsz in HOLES:
        past_v = (peg - hsz) / 2.0
        line2 = interference_label(past_v)
        if hsz == HOLE_REF_WALL:
            line2 = line2 + "  ·  default"
        entries.append(
            {
                "lines": [f"{hsz:.2f} wall", line2],
                "ink": HOLE_INK[hsz],
                "fill": HOLE_FILL[hsz],
                "default": hsz == HOLE_REF_WALL,
            }
        )
        anchors.append(wall_pts[hsz])

    col_box = (Wim + 8 * ss, 16 * ss, cell_w * ss - 4 * ss, Him - 16 * ss)
    _draw_callout_column(im, anchors, entries, col_box, ss)

    return im.resize((cell_w, cell_h), Image.Resampling.LANCZOS).convert("RGB")


def draw_legend(d, x, y, max_w):
    """Compact two-family color key, same scheme as the live explainer."""
    tiny_f = be.font(11, 600, opsz=12)
    cap_f = be.font(13, 400, opsz=14)
    sw, sh = 14, 11
    items = [("Holes", None, be.TEAL, True)]
    for hsz in HOLES:
        items.append((f"{hsz:.2f}", HOLE_FILL[hsz], HOLE_INK[hsz], False))
    items.append(("·", None, INK_SOFT, True))
    items.append(("Pegs", None, BODY_INK, True))
    for psz in sorted(ce.PEG_SIZES):
        items.append((f"{psz:.2f}", PEG_FILL[psz], PEG_INK[psz], False))
    items.append(("·  same size, same lightness", None, INK_SOFT, True))

    def item_w(text, is_label):
        tw, _ = be.measure(d, text, cap_f if is_label else tiny_f)
        return (sw + 4 + tw) if not is_label else tw

    total = sum(item_w(txt, lab) for txt, f, i, lab in items) + 8 * (len(items) - 1)
    x = x + max(0, (max_w - total) / 2)
    for text, fill, ink, is_label in items:
        tw, th = be.measure(d, text, cap_f if is_label else tiny_f)
        if not is_label:
            d.rounded_rectangle([x, y, x + sw, y + sh], radius=2, fill=fill, outline=ink, width=1)
            d.text((x + sw + 4, y + (sh - th) / 2), text, font=tiny_f, fill=ink)
            x += sw + 4 + tw + 8
        else:
            d.text((x, y + (sh - th) / 2), text, font=cap_f, fill=ink)
            x += tw + 8


def build():
    src = Image.open(SRC_PNG).convert("RGB")
    header = src.crop((0, 0, W, HEADER_H))
    rest = src.crop((0, SEC2_Y, W, SEC4_END))
    budget = H - HEADER_H - rest.height - BOTTOM_PAD
    print(f"section 1 budget={budget}px  rest={rest.height}  pad={BOTTOM_PAD}")

    canvas = Image.new("RGB", (W, H), PAGE)
    canvas.paste(header, (0, 0))
    d = ImageDraw.Draw(canvas)

    section_f = be.font(22, 700, opsz=24)
    lede_f = be.font(15, 400, opsz=16)
    cap_f = be.font(13, 400, opsz=14)
    head_f = be.font(15, 700, opsz=16)

    y = HEADER_H + 22
    d.text((MARGIN, y), "1  What you print", font=section_f, fill=INK)
    y += 30
    lede = (
        "Print the plate in PLA, 0.2 mm layers, supports off. One coupon with five holes and five labeled pegs, already in print orientation — do not auto-arrange. About 42 g, roughly 1 h 27 min on the P1P."
    )
    for ln in be.wrap(d, lede, lede_f, W - 2 * MARGIN):
        d.text((MARGIN, y), ln, font=lede_f, fill=INK_SOFT)
        y += 20
    y += 6

    gap_before_2 = 20
    card_top = y
    card_h = budget - (card_top - HEADER_H) - gap_before_2
    print(f"card_top={card_top} card_h={card_h}")
    be.rounded(d, (MARGIN, card_top, W - MARGIN, card_top + card_h), 18, CARD, be.CARD_LINE)

    inner_l = MARGIN + 16
    inner_r = W - MARGIN - 16
    inner_w = inner_r - inner_l
    cy = card_top + 12

    # --- top strip: thumbnail + settings (same as the live explainer) ---
    strip_h = 90
    thumb = Image.open(ROOT / "plate_preview.png").convert("RGB")
    thumb_w = 200
    be.rounded(d, (inner_l, cy, inner_l + thumb_w, cy + strip_h), 10, CARD, be.CARD_LINE)
    ce.paste_center(
        canvas,
        thumb,
        (inner_l + 4, cy + 4, inner_l + thumb_w - 4, cy + strip_h - 4),
        bg=(245, 245, 248),
    )
    tx = inner_l + thumb_w + 16
    d.text(
        (tx, cy + 4),
        "Whole plate  ·  already in print orientation  ·  do not auto-arrange",
        font=cap_f,
        fill=INK_SOFT,
    )
    settings = (
        "PLA, 0.2 mm Standard, supports off. Open GridShelf_v63_leg_press_fit_P1P_PLA_0.2mm.gcode.3mf. "
        "Coupon prints flat; pegs already lie on their long flat face. Labels are debossed 0.5 mm into the top as-printed face, not the bed, and read left to right from above."
    )
    ty = cy + 24
    for ln in be.wrap(d, settings, cap_f, inner_r - tx):
        d.text((tx, ty), ln, font=cap_f, fill=INK)
        ty += 16

    cy = cy + strip_h + 8

    # shared scale for both overlay figures
    # plot width is inner_w minus the callout column (~430)
    call_w = 430
    plot_w = inner_w - call_w
    tallest_e = MAX_RADIAL * EXAG
    total_e = BODY_SHOW + tallest_e + 0.15 + MAT_SHOW
    px_per_exag_mm = (plot_w - PLOT_PAD_L - PLOT_PAD_R) / total_e
    print(f"px_per_exag_mm={px_per_exag_mm:.2f}  0.025 mm step={(0.025 * EXAG * px_per_exag_mm):.1f}px")

    legend_h = 20
    remain = (card_top + card_h - 12) - cy - legend_h
    head_h = 22
    fig_h = (remain - 2 * head_h - 8) // 2
    print(f"fig_h={fig_h} remain={remain}")

    # --- figure 1: wall fixed, pegs overlaid ---
    d.text(
        (inner_l, cy),
        "Wall fixed, pegs overlaid  ·  13.95 mm hole  ·  radial scale exaggerated 16×",
        font=head_f,
        fill=INK,
    )
    cy += head_h
    fig1 = draw_pegs_overlay(inner_w, fig_h, px_per_exag_mm)
    canvas.paste(fig1, (inner_l, cy))
    cy += fig_h + 8

    # --- figure 2: peg fixed, walls overlaid ---
    d.text(
        (inner_l, cy),
        "Peg fixed, walls overlaid  ·  14.05 mm peg  ·  same scale",
        font=head_f,
        fill=INK,
    )
    cy += head_h
    fig2 = draw_walls_overlay(inner_w, fig_h, px_per_exag_mm)
    canvas.paste(fig2, (inner_l, cy))
    cy += fig_h + 4

    draw_legend(d, inner_l, cy, inner_w)

    sec1_end = HEADER_H + budget
    print(f"sec1_end={sec1_end} card bottom={card_top + card_h} fig_h={fig_h}")
    canvas.paste(rest, (0, sec1_end))
    ce.apply_section2_colors(canvas)
    return canvas


def main():
    # Refuse to write the live explainer filenames.
    assert OUT_PNG.name == "leg_press_fit_explainer_overlay.png"
    assert OUT_PDF.name == "leg_press_fit_explainer_overlay.pdf"
    img = build()
    img.save(OUT_PNG, "PNG", optimize=True)
    img.convert("RGB").save(OUT_PDF, "PDF", resolution=150.0, title="leg_press_fit_explainer_overlay")
    phone_w = 390
    phone_h = int(H * phone_w / W)
    phone = img.resize((phone_w, phone_h), Image.Resampling.LANCZOS)
    phone.save(PHONE, "PNG", optimize=True)
    print("wrote", OUT_PNG, OUT_PNG.stat().st_size)
    print("wrote", OUT_PDF, OUT_PDF.stat().st_size)
    print("wrote", PHONE, phone.size)


if __name__ == "__main__":
    main()
