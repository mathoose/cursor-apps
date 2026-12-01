#!/usr/bin/env python3
"""Rebuild section 1 of the ridge-format explainer; restyle section 2 headers only."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

import build_explainer as be

ROOT = Path(__file__).resolve().parent
SRC_PNG = ROOT / "leg_press_fit_explainer_v1_reviewed.png"  # frozen 12:33 original for sections 2–4 content
OUT_PNG = ROOT / "leg_press_fit_explainer.png"
OUT_PDF = ROOT / "leg_press_fit_explainer.pdf"
PHONE = ROOT / "leg_press_fit_explainer_phone.png"

W, H = be.W, be.H
MARGIN = be.MARGIN
HEADER_H = 119
SEC2_Y = 721
SEC4_END = 1976
BOTTOM_PAD = 24

PEG_LABELS = ["14.15", "14.10", "14.05", "14.00", "13.95"]
PEG_SIZES = [14.15, 14.10, 14.05, 14.00, 13.95]
HOLES = [13.85, 13.90, 13.95, 14.00, 14.05]
BODY = 13.40
HOLE_REF_WALL = 13.95
RIB_BASE = 1.4
RIB_TOP = 0.4
EXAG_RIB = 12.0
EXAG_HOLE = 20.0

# Two-family size scheme. Lightness is matched by absolute size so a 13.95 hole
# and a 13.95 peg share the same step; hue separates holes (teal) from pegs (orange).
# Larger sizes are darker / more saturated.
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
    13.95: (248, 200, 120),
    14.00: (236, 176, 88),
    14.05: (220, 152, 64),
    14.10: (196, 120, 44),
    14.15: (168, 92, 28),
}
PEG_INK = {
    13.95: (148, 100, 24),
    14.00: (136, 88, 20),
    14.05: (124, 76, 16),
    14.10: (112, 64, 14),
    14.15: (96, 52, 12),
}
BODY_FILL = (236, 226, 200)
BODY_INK = be.GOLD
WALL_FILL = (196, 192, 186)
AIR = be.CARD


def darken(rgb, f=0.72):
    return tuple(max(0, min(255, int(c * f))) for c in rgb)


def vis_mm(size: float) -> float:
    """Visual width on the shared diameter scale (20× on the 0.05 mm steps)."""
    return 13.85 + EXAG_HOLE * (size - 13.85)


def paste_center(canvas, img, box, bg=be.CARD):
    x0, y0, x1, y1 = box
    iw, ih = img.size
    bw, bh = max(1, x1 - x0), max(1, y1 - y0)
    scale = min(bw / iw, bh / ih)
    nw, nh = max(1, int(iw * scale)), max(1, int(ih * scale))
    img = img.resize((nw, nh), Image.Resampling.LANCZOS)
    px = x0 + (bw - nw) // 2
    py = y0 + (bh - nh) // 2
    canvas.paste(img, (px, py))


def draw_rib_vs_wall(label: str, cell_w: int, cell_h: int, px_per_exag_mm: float) -> Image.Image:
    """Ridge-test-style close-up: one crush rib against the 13.95 hole wall."""
    ss = 3
    Wim, Him = cell_w * ss, cell_h * ss
    scale = px_per_exag_mm * ss
    im = Image.new("RGB", (Wim, Him), AIR)
    d = ImageDraw.Draw(im)

    across = float(label)
    rib_h = (across - BODY) / 2.0
    wall = (HOLE_REF_WALL - BODY) / 2.0
    past = rib_h - wall
    fill = PEG_FILL[across]
    ink = PEG_INK[across]
    wall_ink = HOLE_INK[HOLE_REF_WALL]

    tallest = (14.15 - BODY) / 2.0 * EXAG_RIB
    mat_e = 1.35
    body_e = 2.2
    pad_l, pad_r = 16 * ss, 14 * ss
    pad_t, pad_b = 10 * ss, 10 * ss
    x_face = pad_l + body_e * scale

    def Xr(true_mm: float) -> float:
        return x_face + true_mm * EXAG_RIB * scale

    y_scale = (Him - pad_t - pad_b) / 3.6
    y_mid = Him / 2

    def Y(face_mm: float) -> float:
        return y_mid - face_mm * y_scale

    wall_x = Xr(wall)
    d.rectangle([wall_x, pad_t, Wim - pad_r, Him - pad_b], fill=WALL_FILL)
    d.rectangle([x_face, pad_t, wall_x, Him - pad_b], fill=(247, 244, 239))

    body_x0 = x_face - body_e * scale
    d.rectangle([body_x0, pad_t, x_face, Him - pad_b], fill=BODY_FILL, outline=BODY_INK)
    d.line([(x_face, pad_t), (x_face, Him - pad_b)], fill=BODY_INK, width=2 * ss)

    hb, ht = RIB_BASE / 2, RIB_TOP / 2
    rib = [
        (x_face, Y(-hb)),
        (Xr(rib_h), Y(-ht)),
        (Xr(rib_h), Y(ht)),
        (x_face, Y(hb)),
    ]
    d.polygon(rib, fill=fill, outline=ink)
    d.line(rib + [rib[0]], fill=ink, width=2 * ss)

    if past > 0.005:
        t = wall / rib_h
        yw = hb + t * (ht - hb)
        past_poly = [
            (wall_x, Y(-yw)),
            (Xr(rib_h), Y(-ht)),
            (Xr(rib_h), Y(ht)),
            (wall_x, Y(yw)),
        ]
        d.polygon(past_poly, fill=darken(fill, 0.68))
        d.line(past_poly + [past_poly[0]], fill=darken(ink, 0.85), width=max(ss, 2))

    d.line([(wall_x, pad_t), (wall_x, Him - pad_b)], fill=wall_ink, width=3 * ss)

    # thin card border in the peg's shade
    d.rounded_rectangle([1, 1, Wim - 2, Him - 2], radius=8 * ss, outline=ink, width=max(2, 2 * ss))

    def vtext(text, cx, cy, color, fnt):
        tw, th = be.measure(d, text, fnt)
        lab = Image.new("RGBA", (tw + 2, th + 2), (0, 0, 0, 0))
        ImageDraw.Draw(lab).text((1, 1), text, font=fnt, fill=color)
        lab = lab.rotate(90, expand=True, resample=Image.Resampling.BICUBIC)
        lw, lh = lab.size
        im.paste(lab, (int(cx - lw / 2), int(cy - lh / 2)), lab)

    lab_f = be.font(12 * ss, 650, opsz=13)
    vtext("13.40 body", (body_x0 + x_face) / 2, y_mid, BODY_INK, lab_f)
    wall_cx = (wall_x + (Wim - pad_r)) / 2
    vtext("13.95 wall", wall_cx, pad_t + 70 * ss, wall_ink, lab_f)

    im = im.resize((cell_w, cell_h), Image.Resampling.LANCZOS)
    return im



def draw_fixed_peg_vs_wall(hole: float, cell_w: int, cell_h: int, px_per_exag_mm: float) -> Image.Image:
    """Wall-zoom close-up: the 14.05 peg is fixed; only the hole wall moves.

    Body face and rib geometry are at the same pixel position in every panel.
    """
    ss = 3
    Wim, Him = cell_w * ss, cell_h * ss
    scale = px_per_exag_mm * ss
    im = Image.new("RGB", (Wim, Him), AIR)
    d = ImageDraw.Draw(im)

    peg_across = 14.05
    rib_h = (peg_across - BODY) / 2.0  # 0.325 mm, constant
    wall = (hole - BODY) / 2.0
    past = rib_h - wall
    fill = PEG_FILL[peg_across]
    ink = PEG_INK[peg_across]
    wall_fill = HOLE_FILL[hole]
    wall_ink = HOLE_INK[hole]

    body_e = 2.2
    pad_l, pad_r = 16 * ss, 14 * ss
    pad_t, pad_b = 10 * ss, 10 * ss
    x_face = pad_l + body_e * scale

    def Xr(true_mm: float) -> float:
        return x_face + true_mm * EXAG_RIB * scale

    y_scale = (Him - pad_t - pad_b) / 3.6
    y_mid = Him / 2

    def Y(face_mm: float) -> float:
        return y_mid - face_mm * y_scale

    wall_x = Xr(wall)
    # hole material in that hole's teal; air between body and wall
    d.rectangle([wall_x, pad_t, Wim - pad_r, Him - pad_b], fill=wall_fill)
    d.rectangle([x_face, pad_t, wall_x, Him - pad_b], fill=(247, 244, 239))

    body_x0 = x_face - body_e * scale
    d.rectangle([body_x0, pad_t, x_face, Him - pad_b], fill=BODY_FILL, outline=BODY_INK)
    d.line([(x_face, pad_t), (x_face, Him - pad_b)], fill=BODY_INK, width=2 * ss)

    hb, ht = RIB_BASE / 2, RIB_TOP / 2
    rib = [
        (x_face, Y(-hb)),
        (Xr(rib_h), Y(-ht)),
        (Xr(rib_h), Y(ht)),
        (x_face, Y(hb)),
    ]
    d.polygon(rib, fill=fill, outline=ink)
    d.line(rib + [rib[0]], fill=ink, width=2 * ss)

    if past > 0.005:
        t = wall / rib_h
        yw = hb + t * (ht - hb)
        past_poly = [
            (wall_x, Y(-yw)),
            (Xr(rib_h), Y(-ht)),
            (Xr(rib_h), Y(ht)),
            (wall_x, Y(yw)),
        ]
        d.polygon(past_poly, fill=darken(fill, 0.68))
        d.line(past_poly + [past_poly[0]], fill=darken(ink, 0.85), width=max(ss, 2))

    d.line([(wall_x, pad_t), (wall_x, Him - pad_b)], fill=wall_ink, width=3 * ss)

    d.rounded_rectangle([1, 1, Wim - 2, Him - 2], radius=8 * ss, outline=wall_ink, width=max(2, 2 * ss))

    def vtext(text, cx, cy, color, fnt):
        tw, th = be.measure(d, text, fnt)
        lab = Image.new("RGBA", (tw + 2, th + 2), (0, 0, 0, 0))
        ImageDraw.Draw(lab).text((1, 1), text, font=fnt, fill=color)
        lab = lab.rotate(90, expand=True, resample=Image.Resampling.BICUBIC)
        lw, lh = lab.size
        im.paste(lab, (int(cx - lw / 2), int(cy - lh / 2)), lab)

    lab_f = be.font(11 * ss, 650, opsz=12)
    vtext("14.05", (body_x0 + x_face) / 2, y_mid, ink, lab_f)
    wall_cx = (wall_x + (Wim - pad_r)) / 2
    # keep the wall label in the upper material, away from the rib
    vtext(f"{hole:.2f}", wall_cx, pad_t + 52 * ss, wall_ink, lab_f)

    im = im.resize((cell_w, cell_h), Image.Resampling.LANCZOS)
    return im


def draw_locator(width: int, height: int):
    """Small top-down 14.05 peg in a 13.95 hole, with a zoom circle on one rib at the wall.

    Returns (image, (callout_x, callout_y)) in image coordinates — the circle center.
    """
    im = Image.new("RGB", (width, height), be.CARD)
    d = ImageDraw.Draw(im)
    cap_f = be.font(12, 400, opsz=13)
    lab_f = be.font(12, 650, opsz=13)

    hole, body, ribs = 13.95, 13.40, 14.05
    cap_h = 16
    scale = min((width - 28) / ribs, (height - cap_h - 10) / ribs)
    cx, cy = width // 2, cap_h + 4 + int((height - cap_h - 8) / 2)
    r_hole = 3.0 * scale
    r_body = 2.2 * scale

    def sq(across, radius, outline, width=3, fill=None):
        half = across * scale / 2
        box = (cx - half, cy - half, cx + half, cy + half)
        d.rounded_rectangle(box, radius=radius, outline=outline, width=width, fill=fill)

    sq(hole, r_hole, None, fill=HOLE_FILL[13.95])
    sq(hole, r_hole, HOLE_INK[13.95], width=3)

    half_b = body * scale / 2
    half_r = ribs * scale / 2
    rib_w = 1.4 * scale
    vis_r = half_b + max(5, half_r - half_b)
    spread = 3.3 * scale / 2
    rib_fill, rib_ink = PEG_FILL[14.05], PEG_INK[14.05]
    for sign in (1, -1):
        for off in (-spread, spread):
            y0, y1 = cy + sign * half_b, cy + sign * vis_r
            d.rounded_rectangle(
                (cx + off - rib_w / 2, min(y0, y1), cx + off + rib_w / 2, max(y0, y1)),
                radius=3, fill=rib_fill,
            )
            x0, x1 = cx + sign * half_b, cx + sign * vis_r
            d.rounded_rectangle(
                (min(x0, x1), cy + off - rib_w / 2, max(x0, x1), cy + off + rib_w / 2),
                radius=3, fill=rib_fill,
            )

    sq(body, r_body, None, fill=BODY_FILL)
    sq(body, r_body, BODY_INK, width=2)

    # Zoom circle: upper rib on the right face, where it meets the 13.95 wall
    half_h = hole * scale / 2
    call_x = cx + half_h
    call_y = cy - spread
    rad = max(16, 0.55 * scale * 3.0)
    d.text((call_x + rad + 5, call_y - 8), "13.95", font=lab_f, fill=HOLE_INK[13.95])
    # halo then stroke
    d.ellipse((call_x - rad - 2, call_y - rad - 2, call_x + rad + 2, call_y + rad + 2), outline=be.CARD, width=4)
    d.ellipse((call_x - rad, call_y - rad, call_x + rad, call_y + rad), outline=HOLE_INK[13.95], width=3)
    d.ellipse((call_x - rad + 2, call_y - rad + 2, call_x + rad - 2, call_y + rad - 2), outline=rib_ink, width=1)

    # compact caption
    cap = "Default pair  ·  14.05 peg in a 13.95 hole"
    tw, th = be.measure(d, cap, cap_f)
    d.text(((width - tw) / 2, 2), cap, font=cap_f, fill=be.INK_SOFT)

    return im, (call_x, call_y, rad)


def draw_size_tiers(width: int, height: int) -> Image.Image:
    """Parked: tiered hole/peg bar chart. Kept for a later pass; not drawn this revision."""
    ss = 3
    Wim, Him = width * ss, height * ss
    im = Image.new("RGB", (Wim, Him), be.CARD)
    d = ImageDraw.Draw(im)
    lab_f = be.font(16 * ss, 700, opsz=16)
    cap_f = be.font(13 * ss, 400, opsz=14)
    tiny_f = be.font(11 * ss, 600, opsz=12)
    body_f = be.font(13 * ss, 650, opsz=14)

    legend_h = 44 * ss
    note_h = 22 * ss
    pad_l, pad_r = 20 * ss, 90 * ss
    pad_t = 6 * ss
    pad_b = 8 * ss + note_h + legend_h

    n_holes = len(HOLES)
    row_gap = 6 * ss
    peg_row_h = 70 * ss
    hole_area = Him - pad_t - pad_b - peg_row_h - row_gap * 2
    hole_row_h = (hole_area - (n_holes - 1) * row_gap) / n_holes

    avail = Wim - pad_l - pad_r
    px_per_mm = avail / vis_mm(14.15)
    cx = pad_l + avail / 2

    def bar_xs(size: float):
        half = vis_mm(size) * px_per_mm / 2
        return cx - half, cx + half

    # --- hole rows ---
    for i, hsz in enumerate(HOLES):
        y0 = pad_t + i * (hole_row_h + row_gap)
        y1 = y0 + hole_row_h
        x0, x1 = bar_xs(hsz)
        fill, ink = HOLE_FILL[hsz], HOLE_INK[hsz]
        d.rounded_rectangle([x0, y0, x1, y1], radius=5 * ss, fill=fill, outline=ink, width=2 * ss)
        d.line([(x0, y0 - 2 * ss), (x0, y1 + 2 * ss)], fill=ink, width=2 * ss)
        d.line([(x1, y0 - 2 * ss), (x1, y1 + 2 * ss)], fill=ink, width=2 * ss)
        t = f"{hsz:.2f}"
        tw, th = be.measure(d, t, lab_f)
        d.text((x1 + 12 * ss, (y0 + y1) / 2 - th / 2), t, font=lab_f, fill=ink)

    # --- peg row: 13.40 body with nested rib extensions on both ends ---
    peg_y0 = pad_t + n_holes * (hole_row_h + row_gap) + row_gap
    peg_y1 = peg_y0 + peg_row_h
    bar_top = peg_y0 + 18 * ss
    bar_bot = peg_y1 - 6 * ss

    # largest first so the end bands remain visible
    for sz in sorted(PEG_SIZES, reverse=True):
        x0, x1 = bar_xs(sz)
        d.rounded_rectangle(
            [x0, bar_top, x1, bar_bot],
            radius=6 * ss,
            fill=PEG_FILL[sz],
            outline=PEG_INK[sz],
            width=2 * ss,
        )

    # 13.40 body core
    bx0, bx1 = bar_xs(BODY)
    d.rounded_rectangle(
        [bx0, bar_top, bx1, bar_bot],
        radius=6 * ss,
        fill=BODY_FILL,
        outline=BODY_INK,
        width=2 * ss,
    )
    bt = "13.40 body"
    tw, th = be.measure(d, bt, body_f)
    d.text(((bx0 + bx1) / 2 - tw / 2, (bar_top + bar_bot) / 2 - th / 2), bt, font=body_f, fill=BODY_INK)

    # Labels only where they fit: 13.95 sits in its wide exclusive band;
    # 14.15 is the outer tip (right of the bar, like the hole sizes).
    # 14.00 / 14.05 / 14.10 are identified by shade and the legend — their
    # end bands are only one 0.05 mm step and can't hold a label cleanly.
    mid_1395 = cx + (vis_mm(BODY) + vis_mm(13.95)) * px_per_mm / 4
    t1395 = "13.95"
    tw, th = be.measure(d, t1395, tiny_f)
    d.text((mid_1395 - tw / 2, peg_y0), t1395, font=tiny_f, fill=PEG_INK[13.95])

    # end ticks on the outermost (14.15) bar
    ox0, ox1 = bar_xs(14.15)
    d.line([(ox0, bar_top - 2 * ss), (ox0, bar_bot + 2 * ss)], fill=PEG_INK[14.15], width=2 * ss)
    d.line([(ox1, bar_top - 2 * ss), (ox1, bar_bot + 2 * ss)], fill=PEG_INK[14.15], width=2 * ss)

    tag = "14.15"
    tw, th = be.measure(d, tag, lab_f)
    d.text((ox1 + 12 * ss, (bar_top + bar_bot) / 2 - th / 2), tag, font=lab_f, fill=PEG_INK[14.15])

    # centerline through holes + pegs
    d.line([(cx, pad_t - 2 * ss), (cx, bar_bot + 4 * ss)], fill=(200, 196, 190), width=ss)

    # --- note ---
    note = "Holes: smooth rounded-rectangle walls — no grooves for the ribs.  0.50 mm lead-in at each end (50° bed / 45° top).  Through 12.70 mm.  Pegs: 13.40 mm body with crush-rib reach shown on both ends."
    ny = bar_bot + 8 * ss
    for ln in be.wrap(d, note, cap_f, Wim - 40 * ss):
        lw, lh = be.measure(d, ln, cap_f)
        d.text(((Wim - lw) / 2, ny), ln, font=cap_f, fill=be.INK_SOFT)
        ny += lh + 2 * ss

    # --- legend ---
    ly = Him - legend_h + 6 * ss
    sw, sh = 18 * ss, 14 * ss
    gap = 8 * ss
    # compose as two groups centered
    items = []
    # holes group
    items.append(("Holes", None, be.TEAL, True))
    for hsz in HOLES:
        items.append((f"{hsz:.2f}", HOLE_FILL[hsz], HOLE_INK[hsz], False))
    items.append(("·", None, be.INK_SOFT, True))
    items.append(("Pegs", None, BODY_INK, True))
    for psz in sorted(PEG_SIZES):
        items.append((f"{psz:.2f}", PEG_FILL[psz], PEG_INK[psz], False))
    items.append(("·  same size, same lightness", None, be.INK_SOFT, True))

    # measure total width
    def item_w(text, is_label):
        tw, _ = be.measure(d, text, tiny_f if not is_label else cap_f)
        return (sw + 4 * ss + tw) if not is_label else tw

    total = sum(item_w(t, lab) for t, f, i, lab in items) + gap * (len(items) - 1)
    x = (Wim - total) / 2
    for text, fill, ink, is_label in items:
        tw, th = be.measure(d, text, cap_f if is_label else tiny_f)
        if not is_label:
            d.rounded_rectangle([x, ly, x + sw, ly + sh], radius=3 * ss, fill=fill, outline=ink, width=ss)
            d.text((x + sw + 4 * ss, ly + (sh - th) / 2), text, font=tiny_f, fill=ink)
            x += sw + 4 * ss + tw + gap
        else:
            d.text((x, ly + (sh - th) / 2), text, font=cap_f, fill=ink)
            x += tw + gap

    im = im.resize((width, height), Image.Resampling.LANCZOS)
    return im


def apply_section2_colors(canvas: Image.Image) -> None:
    """Tint matrix headers (and anatomy size labels where practical). Content unchanged."""
    d = ImageDraw.Draw(canvas)
    # Measured from the frozen original as pasted at y=1121.
    # Right-hand card stroke starts at y=1193; table is pasted at card_y+34.
    card_y = 1193
    table_x = 816
    table_y = card_y + 34
    left, top = 62, 28
    table_w, table_h = 722, 430
    col_w = (table_w - left - 16) / (len(PEG_SIZES) + 0.15)
    row_h = (table_h - top - 36) / (len(HOLES) + 0.2)
    head_f = be.font(11, 650, opsz=12)

    # column headers (pegs) — color chip under the number + recolor the glyphs
    for j, peg in enumerate(PEG_SIZES):
        x = table_x + left + j * col_w
        cx = x + (col_w - 8) / 2
        label = f"{peg:.2f}"
        tw, th = be.measure(d, label, head_f)
        tx = cx - tw / 2
        ty = table_y + 8
        # light pill behind the number
        pad = 4
        d.rounded_rectangle(
            [tx - pad, ty - 2, tx + tw + pad, ty + th + 3],
            radius=4,
            fill=PEG_FILL[peg],
        )
        d.text((tx, ty), label, font=head_f, fill=PEG_INK[peg])

    # row headers (holes)
    for i, hole in enumerate(HOLES):
        y = table_y + top + i * row_h
        label = f"{hole:.2f}"
        tw, th = be.measure(d, label, head_f)
        tx = table_x + left - 8 - tw
        ty = y + 10
        pad = 3
        d.rounded_rectangle(
            [tx - pad, ty - 1, tx + tw + pad, ty + th + 2],
            radius=4,
            fill=HOLE_FILL[hole],
        )
        d.text((tx, ty), label, font=head_f, fill=HOLE_INK[hole])


def build():
    src = Image.open(SRC_PNG).convert("RGB")
    header = src.crop((0, 0, W, HEADER_H))
    rest = src.crop((0, SEC2_Y, W, SEC4_END))
    budget = H - HEADER_H - rest.height - BOTTOM_PAD
    print(f"section 1 budget={budget}px  rest={rest.height}  pad={BOTTOM_PAD}")

    canvas = Image.new("RGB", (W, H), be.PAGE)
    canvas.paste(header, (0, 0))
    d = ImageDraw.Draw(canvas)

    section_f = be.font(22, 700, opsz=24)
    lede_f = be.font(15, 400, opsz=16)
    cap_f = be.font(13, 400, opsz=14)
    lab_f = be.font(18, 700, opsz=18)
    sub_f = be.font(12, 400, opsz=13)
    call_f = be.font(12, 650, opsz=13)

    y = HEADER_H + 22
    d.text((MARGIN, y), "1  What you print", font=section_f, fill=be.INK)
    y += 30
    lede = (
        "Print the plate in PLA, 0.2 mm layers, supports off. One coupon with five holes and five labeled pegs, already in print orientation — do not auto-arrange. About 42 g, roughly 1 h 27 min on the P1P."
    )
    for ln in be.wrap(d, lede, lede_f, W - 2 * MARGIN):
        d.text((MARGIN, y), ln, font=lede_f, fill=be.INK_SOFT)
        y += 20
    y += 6

    gap_before_2 = 20
    card_top = y
    card_h = budget - (card_top - HEADER_H) - gap_before_2
    print(f"card_top={card_top} card_h={card_h}")
    be.rounded(d, (MARGIN, card_top, W - MARGIN, card_top + card_h), 18, be.CARD, be.CARD_LINE)

    inner_l = MARGIN + 16
    inner_r = W - MARGIN - 16
    inner_w = inner_r - inner_l
    cy = card_top + 12

    # --- top strip: thumbnail + settings ---
    strip_h = 96
    thumb = Image.open(ROOT / "plate_preview.png").convert("RGB")
    thumb_w = 200
    be.rounded(d, (inner_l, cy, inner_l + thumb_w, cy + strip_h), 10, be.CARD, be.CARD_LINE)
    paste_center(
        canvas,
        thumb,
        (inner_l + 4, cy + 4, inner_l + thumb_w - 4, cy + strip_h - 4),
        bg=(245, 245, 248),
    )
    tx = inner_l + thumb_w + 16
    d.text(
        (tx, cy + 6),
        "Whole plate  ·  already in print orientation  ·  do not auto-arrange",
        font=cap_f,
        fill=be.INK_SOFT,
    )
    settings = (
        "PLA, 0.2 mm Standard, supports off. Open GridShelf_v63_leg_press_fit_P1P_PLA_0.2mm.gcode.3mf. "
        "Coupon prints flat; pegs already lie on their long flat face. Labels are debossed 0.5 mm into the top as-printed face, not the bed, and read left to right from above."
    )
    ty = cy + 28
    for ln in be.wrap(d, settings, cap_f, inner_r - tx):
        d.text((tx, ty), ln, font=cap_f, fill=be.INK)
        ty += 16

    cy = cy + strip_h + 10

    # --- row 1: pegs change, wall stays constant ---
    head_f = be.font(15, 700, opsz=16)
    d.text(
        (inner_l, cy),
        "Pegs change, wall stays constant  ·  13.95 mm hole  ·  radial scale exaggerated 12×",
        font=head_f,
        fill=be.INK,
    )
    cy += 22

    remain = (card_top + card_h - 12) - cy
    # wall-zoom row needs locator + 5 panels + labels + a compact legend
    wall_block = 408
    peg_block = remain - wall_block - 8
    label_h = 58
    fig_h = peg_block - label_h
    gap = 12
    col_w = (inner_w - 4 * gap) // 5

    tallest_e = (14.15 - BODY) / 2.0 * EXAG_RIB
    body_e, mat_e = 2.2, 1.35
    total_e = body_e + tallest_e + 0.15 + mat_e
    px_per_exag_mm = (col_w - 30) / total_e

    def fmt_mm(v):
        if abs(v * 100 - round(v * 100)) < 1e-6:
            return f"{v:.2f}"
        return f"{v:.3f}"

    for i, lab in enumerate(PEG_LABELS):
        x = inner_l + i * (col_w + gap)
        across = float(lab)
        over = across - BODY
        rib_h = over / 2.0
        wall = (HOLE_REF_WALL - BODY) / 2.0
        past = rib_h - wall
        ink = PEG_INK[across]

        fig = draw_rib_vs_wall(lab, col_w, fig_h, px_per_exag_mm)
        canvas.paste(fig, (x, cy))

        ly = cy + fig_h + 2
        tw, th = be.measure(d, lab, lab_f)
        d.text((x + (col_w - tw) / 2, ly), lab, font=lab_f, fill=ink)
        sub = f"+{over:.2f} over the 13.40 body"
        sw, sh = be.measure(d, sub, sub_f)
        d.text((x + (col_w - sw) / 2, ly + 20), sub, font=sub_f, fill=ink)
        if abs(past) < 0.005:
            call = "line-on-line with the 13.95 wall"
        elif past > 0:
            call = f"{fmt_mm(past)} mm into the 13.95 wall"
        else:
            call = f"{fmt_mm(-past)} mm short of the 13.95 wall"
        cw, ch = be.measure(d, call, call_f)
        d.text((x + (col_w - cw) / 2, ly + 36), call, font=call_f, fill=ink)

    cy = cy + peg_block + 8

    # --- row 2: wall changes, 14.05 peg stays constant ---
    d.text(
        (inner_l, cy),
        "Wall changes, peg stays constant  ·  14.05 mm peg  ·  same scale",
        font=head_f,
        fill=be.INK,
    )
    cy += 22

    # locator (top-down default pair) centered above the 13.95 panel (index 2)
    loc_h = 150
    loc_w = 280
    loc_cx = inner_l + 2 * (col_w + gap) + col_w / 2
    loc_x = int(loc_cx - loc_w / 2)
    loc_x = max(inner_l, min(loc_x, inner_r - loc_w))
    locator, (call_lx, call_ly, call_rad) = draw_locator(loc_w, loc_h)
    canvas.paste(locator, (loc_x, cy))

    # 5 wall-zoom panels, aligned with the peg columns above
    wall_cy = cy + loc_h + 8
    wall_label_h = 50
    wall_fig_h = (card_top + card_h - 12) - wall_cy - wall_label_h - 22  # 22 for compact legend
    if wall_fig_h < 110:
        wall_fig_h = 110

    # leader from the bottom of the zoom circle straight down to the 13.95 panel
    # Straight down from the circle onto the 13.95 panel (the circle sits
    # on that panel's right half; a diagonal to the panel center would cut the peg).
    p0 = (loc_x + call_lx, cy + call_ly + call_rad)
    p1 = (loc_x + call_lx, wall_cy)
    d.line([p0, p1], fill=HOLE_INK[13.95], width=2)
    d.polygon(
        [(p1[0], p1[1]), (p1[0] - 5, p1[1] - 8), (p1[0] + 5, p1[1] - 8)],
        fill=HOLE_INK[13.95],
    )

    peg_across = 14.05
    for i, hsz in enumerate(HOLES):
        x = inner_l + i * (col_w + gap)
        past = (peg_across - hsz) / 2.0
        ink = HOLE_INK[hsz]
        fig = draw_fixed_peg_vs_wall(hsz, col_w, wall_fig_h, px_per_exag_mm)
        canvas.paste(fig, (x, wall_cy))

        ly = wall_cy + wall_fig_h + 2
        t = f"{hsz:.2f}"
        tw, th = be.measure(d, t, lab_f)
        d.text((x + (col_w - tw) / 2, ly), t, font=lab_f, fill=ink)
        if abs(past) < 0.005:
            call = "line-on-line"
        elif past > 0:
            call = f"{fmt_mm(past)} mm/side into the wall"
        else:
            call = f"{fmt_mm(-past)} mm/side gap"
        cw, ch = be.measure(d, call, call_f)
        d.text((x + (col_w - cw) / 2, ly + 20), call, font=call_f, fill=ink)

    # compact color legend (the bars are gone, but the ramps still need a key)
    legend_y = wall_cy + wall_fig_h + wall_label_h - 2
    tiny_f = be.font(11, 600, opsz=12)
    sw, sh = 14, 11
    items = [("Holes", None, be.TEAL, True)]
    for hsz in HOLES:
        items.append((f"{hsz:.2f}", HOLE_FILL[hsz], HOLE_INK[hsz], False))
    items.append(("·", None, be.INK_SOFT, True))
    items.append(("Pegs", None, BODY_INK, True))
    for psz in sorted(PEG_SIZES):
        items.append((f"{psz:.2f}", PEG_FILL[psz], PEG_INK[psz], False))
    items.append(("·  same size, same lightness", None, be.INK_SOFT, True))

    def item_w(text, is_label):
        tw, _ = be.measure(d, text, tiny_f if not is_label else cap_f)
        return (sw + 4 + tw) if not is_label else tw

    total = sum(item_w(txt, lab) for txt, f, i, lab in items) + 8 * (len(items) - 1)
    x = inner_l + max(0, (inner_w - total) / 2)
    for text, fill, ink, is_label in items:
        tw, th = be.measure(d, text, cap_f if is_label else tiny_f)
        if not is_label:
            d.rounded_rectangle([x, legend_y, x + sw, legend_y + sh], radius=2, fill=fill, outline=ink, width=1)
            d.text((x + sw + 4, legend_y + (sh - th) / 2), text, font=tiny_f, fill=ink)
            x += sw + 4 + tw + 8
        else:
            d.text((x, legend_y + (sh - th) / 2), text, font=cap_f, fill=ink)
            x += tw + 8

    sec1_end = HEADER_H + budget
    print(f"sec1_end={sec1_end} card bottom={card_top + card_h} wall_fig_h={wall_fig_h} fig_h={fig_h} loc={loc_w}x{loc_h}")
    canvas.paste(rest, (0, sec1_end))
    apply_section2_colors(canvas)
    return canvas


def main():
    img = build()
    img.save(OUT_PNG, "PNG", optimize=True)
    img.convert("RGB").save(OUT_PDF, "PDF", resolution=150.0, title="leg_press_fit_explainer")
    phone_w = 390
    phone_h = int(H * phone_w / W)
    phone = img.resize((phone_w, phone_h), Image.Resampling.LANCZOS)
    phone.save(PHONE, "PNG", optimize=True)
    print("wrote", OUT_PNG, OUT_PNG.stat().st_size)
    print("wrote", OUT_PDF, OUT_PDF.stat().st_size)
    print("wrote", PHONE, phone.size)


if __name__ == "__main__":
    main()
