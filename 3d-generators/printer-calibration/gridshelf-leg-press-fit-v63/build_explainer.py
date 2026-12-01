#!/usr/bin/env python3
"""One-page GridShelf leg press-fit explainer in the ridge-test format (1600x2400 PNG + 768x1152 pt PDF)."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

OUT = Path(__file__).resolve().parent
PREVIEW = OUT / "plate_preview.png"
PNG_PATH = OUT / "leg_press_fit_explainer.png"
PDF_PATH = OUT / "leg_press_fit_explainer.pdf"

W, H = 1600, 2400
# Ridge palette
HEADER = (36, 32, 29)
TITLE = (247, 243, 240)
SUB = (169, 165, 162)
PAGE = (236, 231, 225)
CARD = (247, 244, 239)
CARD_LINE = (224, 221, 216)
INK = (76, 73, 70)
INK_SOFT = (110, 106, 102)
TEAL = (31, 111, 102)
GOLD = (138, 106, 31)
STEP_BG = (36, 32, 29)
STEP_FG = (247, 243, 240)
WIN_BG = (214, 232, 228)
WIN_LINE = (31, 111, 102)
TIGHT_BG = (236, 222, 214)
LOOSE_BG = (236, 230, 214)
SNUG_BG = (226, 232, 220)
FONT_PATH = "/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf"

MARGIN = 54

HOLES = [13.85, 13.90, 13.95, 14.00, 14.05]
PEGS = [14.15, 14.10, 14.05, 14.00, 13.95]


def font(size: float, weight: int = 400, opsz: float | None = None) -> ImageFont.FreeTypeFont:
    f = ImageFont.truetype(FONT_PATH, size)
    if opsz is None:
        opsz = min(32, max(14, size * 0.6))
    if hasattr(f, "set_variation_by_axes"):
        f.set_variation_by_axes([opsz, weight])
    return f


def measure(draw: ImageDraw.ImageDraw, text: str, fnt) -> tuple[int, int]:
    x0, y0, x1, y1 = draw.textbbox((0, 0), text, font=fnt)
    return x1 - x0, y1 - y0


def wrap(draw, text: str, fnt, max_w: int) -> list[str]:
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = w if not cur else cur + " " + w
        if measure(draw, trial, fnt)[0] <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [""]


def rounded(draw, box, r, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def paste_fit(canvas: Image.Image, img: Image.Image, box, pad=16, bg=CARD) -> None:
    x0, y0, x1, y1 = box
    inner_w = max(1, x1 - x0 - 2 * pad)
    inner_h = max(1, y1 - y0 - 2 * pad)
    gray = img.convert("L")
    mask = ImageOps.invert(gray)
    bbox = mask.getbbox()
    if bbox:
        img = img.crop(bbox)
    img = img.convert("RGBA")
    bg_im = Image.new("RGBA", img.size, bg + (255,))
    bg_im.alpha_composite(img)
    img = bg_im
    iw, ih = img.size
    scale = min(inner_w / iw, inner_h / ih)
    nw, nh = max(1, int(iw * scale)), max(1, int(ih * scale))
    img = img.resize((nw, nh), Image.Resampling.LANCZOS)
    px = x0 + (x1 - x0 - nw) // 2
    py = y0 + (y1 - y0 - nh) // 2
    canvas.paste(img, (px, py))


def draw_anatomy(size: tuple[int, int]) -> Image.Image:
    """Top view of default 14.05 peg in 13.95 hole, plus a side section below."""
    w, h = size
    im = Image.new("RGB", (w, h), CARD)
    d = ImageDraw.Draw(im)
    lab_f = font(13, 650, opsz=14)
    tiny_f = font(12, 400, opsz=13)

    # Split: top view in the upper ~62%, side section in the remainder.
    top_h = int(h * 0.62)

    hole, body, ribs = 13.95, 13.40, 14.05
    # Leave label margins around the hole
    scale = min((w - 200) / ribs, (top_h - 86) / ribs)
    cx, cy = w // 2, 28 + int((top_h - 36) / 2)
    r_hole = 3.0 * scale
    r_body = 2.2 * scale

    def sq(across, radius, outline, width=3, fill=None):
        half = across * scale / 2
        box = (cx - half, cy - half, cx + half, cy + half)
        d.rounded_rectangle(box, radius=radius, outline=outline, width=width, fill=fill)

    sq(hole, r_hole, None, fill=(226, 230, 228))
    sq(hole, r_hole, TEAL, width=3)

    half_b = body * scale / 2
    half_r = ribs * scale / 2
    rib_w = 1.4 * scale
    # Exaggerate rib stick-out slightly so the interference is visible
    vis_r = half_b + max(5, half_r - half_b)
    spread = 3.3 * scale / 2
    for sign in (1, -1):
        for off in (-spread, spread):
            y0, y1 = cy + sign * half_b, cy + sign * vis_r
            d.rounded_rectangle(
                (cx + off - rib_w / 2, min(y0, y1), cx + off + rib_w / 2, max(y0, y1)),
                radius=3, fill=GOLD,
            )
            x0, x1 = cx + sign * half_b, cx + sign * vis_r
            d.rounded_rectangle(
                (min(x0, x1), cy + off - rib_w / 2, max(x0, x1), cy + off + rib_w / 2),
                radius=3, fill=GOLD,
            )

    sq(body, r_body, None, fill=(232, 220, 190))
    sq(body, r_body, GOLD, width=2)

    # Labels well outside the shape
    half_h = hole * scale / 2
    d.text((cx + half_h + 12, cy - 10), "hole 13.95", font=lab_f, fill=TEAL)
    d.line((cx + half_h, cy, cx + half_h + 10, cy), fill=TEAL, width=1)
    d.text((cx - 42, cy - half_h - 22), "ribs 14.05", font=lab_f, fill=GOLD)
    d.line((cx, cy - vis_r, cx, cy - half_h - 4), fill=GOLD, width=1)
    body_lab = "body 13.40  (always)"
    tw, _ = measure(d, body_lab, lab_f)
    d.text((cx - tw / 2, cy + half_h + 8), body_lab, font=lab_f, fill=GOLD)

    # --- side section ---
    sy = top_h + 6
    # horizontal section of a 12.7 mm panel with a 6.0 mm peg seated from above
    mm = min(8.5, (h - sy - 28) / 16.0)
    panel_t = 12.7 * mm
    peg_l = 6.0 * mm
    panel_w = min(w - 160, 28 * mm)
    px = (w - panel_w) // 2
    py = sy + 4
    panel_fill = (214, 210, 204)
    d.rounded_rectangle((px, py, px + panel_w, py + panel_t), radius=5, fill=panel_fill, outline=INK, width=2)

    bore_w = 9.0 * mm
    bore_x = px + (panel_w - bore_w) / 2
    ch = 0.5 * mm * 1.6
    # through-bore (card-colored slot + lead-ins)
    d.polygon(
        [
            (bore_x - ch, py),
            (bore_x, py + ch),
            (bore_x, py + panel_t - ch),
            (bore_x - ch, py + panel_t),
            (bore_x + bore_w + ch, py + panel_t),
            (bore_x + bore_w, py + panel_t - ch),
            (bore_x + bore_w, py + ch),
            (bore_x + bore_w + ch, py),
        ],
        fill=(228, 232, 230),
    )
    d.rounded_rectangle((px, py, px + panel_w, py + panel_t), radius=5, outline=INK, width=2)

    peg_w = 7.4 * mm
    peg_x = bore_x + (bore_w - peg_w) / 2
    peg_top = py - 2
    peg_bot = py + peg_l
    tip = 0.6 * mm
    d.rounded_rectangle((peg_x, peg_top, peg_x + peg_w, peg_bot - tip), radius=3, fill=(210, 168, 96), outline=GOLD, width=2)
    d.polygon(
        [
            (peg_x, peg_bot - tip),
            (peg_x + 3, peg_bot),
            (peg_x + peg_w - 3, peg_bot),
            (peg_x + peg_w, peg_bot - tip),
        ],
        fill=(210, 168, 96),
        outline=GOLD,
    )

    # peg length dimension on the right
    dim_x = px + panel_w + 12
    d.line((dim_x, peg_top, dim_x, peg_bot), fill=GOLD, width=1)
    d.line((dim_x - 3, peg_top, dim_x + 3, peg_top), fill=GOLD, width=1)
    d.line((dim_x - 3, peg_bot, dim_x + 3, peg_bot), fill=GOLD, width=1)
    d.text((dim_x + 6, (peg_top + peg_bot) / 2 - 8), "6.0", font=lab_f, fill=GOLD)
    # panel thickness on the left
    dim_l = px - 12
    d.line((dim_l, py, dim_l, py + panel_t), fill=INK, width=1)
    d.line((dim_l - 3, py, dim_l + 3, py), fill=INK, width=1)
    d.line((dim_l - 3, py + panel_t, dim_l + 3, py + panel_t), fill=INK, width=1)
    tw, th = measure(d, "12.7", lab_f)
    d.text((dim_l - 8 - tw, py + panel_t / 2 - th / 2), "12.7", font=lab_f, fill=INK)
    cap = "through hole 12.7 mm  ·  peg seats 6.0 mm  ·  a second peg can enter from below"
    tw, _ = measure(d, cap, tiny_f)
    d.text(((w - tw) / 2, py + panel_t + 6), cap, font=tiny_f, fill=INK_SOFT)

    return im


def draw_clearance_table(size: tuple[int, int]) -> Image.Image:
    w, h = size
    im = Image.new("RGB", (w, h), CARD)
    d = ImageDraw.Draw(im)
    head_f = font(11, 650, opsz=12)
    cell_f = font(13, 650, opsz=14)
    hint_f = font(10, 400, opsz=11)
    axis_f = font(11, 600, opsz=12)

    # clearance[hole_i][peg_j] = hole - peg
    def clr(hole, peg):
        return round(hole - peg, 2)

    def style(val, hole, peg):
        if hole == 13.95 and peg == 14.05:
            return WIN_BG, WIN_LINE, "your fit"
        if val <= -0.20:
            return TIGHT_BG, CARD_LINE, "very tight"
        if val <= -0.10:
            return SNUG_BG, CARD_LINE, "firm"
        if val < 0:
            return SNUG_BG, CARD_LINE, "snug"
        if val == 0:
            return (236, 234, 228), CARD_LINE, "line-on-line"
        return LOOSE_BG, CARD_LINE, "loose"

    left = 62
    top = 28
    # leave room for row labels
    table_w = w - left - 16
    table_h = h - top - 36
    col_w = table_w / (len(PEGS) + 0.15)
    row_h = table_h / (len(HOLES) + 0.2)

    # column headers (pegs)
    d.text((10, 8), "hole \\ peg", font=axis_f, fill=INK_SOFT)
    for j, peg in enumerate(PEGS):
        x = left + j * col_w
        label = f"{peg:.2f}"
        tw, th = measure(d, label, head_f)
        d.text((x + (col_w - 8) / 2 - tw / 2, 8), label, font=head_f, fill=INK)
        tw2, _ = measure(d, "peg", hint_f)
        # skip "peg" under each to save space

    for i, hole in enumerate(HOLES):
        y = top + i * row_h
        rl = f"{hole:.2f}"
        tw, th = measure(d, rl, head_f)
        d.text((left - 8 - tw, y + 10), rl, font=head_f, fill=INK)
        for j, peg in enumerate(PEGS):
            x = left + j * col_w
            val = clr(hole, peg)
            bg, outline, hint = style(val, hole, peg)
            box = (x, y, x + col_w - 6, y + row_h - 6)
            rounded(d, box, 7, bg, outline, width=2 if (hole == 13.95 and peg == 14.05) else 1)
            txt = f"{val:+.2f}"
            tw, th = measure(d, txt, cell_f)
            cx = (box[0] + box[2]) / 2
            d.text((cx - tw / 2, y + 6), txt, font=cell_f, fill=INK)
            tw, th = measure(d, hint, hint_f)
            d.text((cx - tw / 2, y + 24), hint, font=hint_f, fill=INK_SOFT)

    return im


def build() -> Image.Image:
    canvas = Image.new("RGB", (W, H), PAGE)
    d = ImageDraw.Draw(canvas)

    header_h = 119
    d.rectangle((0, 0, W, header_h), fill=HEADER)
    title_f = font(40, 700, opsz=32)
    sub_f = font(16, 400, opsz=18)
    d.text((MARGIN, 28), "Leg press-fit explainer", font=title_f, fill=TITLE)
    d.text(
        (MARGIN, 78),
        "GridShelf v6.3  ·  5 holes 13.85–14.05 mm  ·  5 pegs 13.95–14.15 mm across crush ribs  ·  default 14.05 in 13.95",
        font=sub_f,
        fill=SUB,
    )

    y = header_h + 28
    section_f = font(22, 700, opsz=24)
    lede_f = font(15, 400, opsz=16)
    cap_f = font(13, 400, opsz=14)
    step_title_f = font(15, 650, opsz=16)
    step_body_f = font(13, 400, opsz=14)
    bullet_f = font(14, 400, opsz=15)
    foot_f = font(12, 400, opsz=14)
    num_f = font(15, 700, opsz=16)

    def section(num, title, lede, y):
        line = f"{num}  {title}"
        d.text((MARGIN, y), line, font=section_f, fill=INK)
        y += 30
        if lede:
            for ln in wrap(d, lede, lede_f, W - 2 * MARGIN):
                d.text((MARGIN, y), ln, font=lede_f, fill=INK_SOFT)
                y += 20
            y += 8
        else:
            y += 6
        return y

    plate = Image.open(PREVIEW).convert("RGB")

    # --- 1 What you print ---
    y = section(
        1,
        "What you print",
        "Print the plate in PLA, 0.2 mm layers, supports off. One coupon with five holes and five labeled pegs, already in print orientation — do not auto-arrange. About 42 g, roughly 1 h 27 min on the P1P.",
        y,
    )
    card_top = y
    card_h = 490
    rounded(d, (MARGIN, card_top, W - MARGIN, card_top + card_h), 18, CARD, CARD_LINE)
    d.text(
        (MARGIN + 18, card_top + 14),
        "As-printed view  ·  coupon flat, pegs lying on their long flat face  ·  labels on the top face, reading left to right from above  ·  do not auto-arrange",
        font=cap_f,
        fill=INK_SOFT,
    )
    paste_fit(canvas, plate, (MARGIN + 10, card_top + 40, W - MARGIN - 10, card_top + card_h - 10), pad=4)
    y = card_top + card_h + 20

    # --- 2 How it works ---
    y = section(
        2,
        "How the press fit works  ·  what it is testing",
        "Each peg is a short stand-in for a modular-storage leg. The number on a peg is the size across the crush ribs, not the smooth 13.40 mm body. Start at 14.05 in 13.95: the body slips, and the ribs interfere 0.10 mm across (0.05 mm per side) for a snug, rattle-free fit.",
        y,
    )
    gap = 16
    col_w = (W - 2 * MARGIN - gap) // 2
    card_h = 470
    x0 = MARGIN
    rounded(d, (x0, y, x0 + col_w, y + card_h), 18, CARD, CARD_LINE)
    d.text((x0 + 16, y + 12), "Default pair  ·  14.05 peg in a 13.95 hole", font=cap_f, fill=INK_SOFT)
    anatomy = draw_anatomy((col_w - 16, card_h - 40))
    canvas.paste(anatomy, (x0 + 8, y + 34))
    x1 = MARGIN + col_w + gap
    rounded(d, (x1, y, x1 + col_w, y + card_h), 18, CARD, CARD_LINE)
    d.text(
        (x1 + 16, y + 12),
        "Clearance = hole − peg (mm).  Negative is a press fit.",
        font=cap_f,
        fill=INK_SOFT,
    )
    table = draw_clearance_table((col_w - 16, card_h - 40))
    canvas.paste(table, (x1 + 8, y + 34))
    y = y + card_h + 20

    # --- 3 Step by step ---
    y = section(3, "Step by step", "", y)
    steps = [
        (
            "1",
            "Print the plate",
            "PLA, 0.2 mm, supports off. Open GridShelf_v63_leg_press_fit_P1P_PLA_0.2mm.gcode.3mf at Standard 0.20 mm. Do not auto-arrange.",
        ),
        (
            "2",
            "Read the labels from above",
            "Numbers are debossed 0.5 mm into the top as-printed face, not the bed, and read left to right from above. A peg’s number is the size across the crush ribs, not the 13.40 mm body.",
        ),
        (
            "3",
            "Start with the default pair",
            "Press the 14.05 peg into the 13.95 hole by hand. That pair won the earlier test and is the designer default. The body should slip; the ribs should crush and hold.",
        ),
        (
            "4",
            "Judge the feel",
            "It should press in firmly by hand and come out without cracking or wobble. If it is too tight, step to a looser pair (smaller peg or larger hole). If it wobbles, step tighter.",
        ),
        (
            "5",
            "Try neighbors if needed",
            "Clearance = hole − peg (across the ribs). Negative is a press fit. Pick the tightest pair that still fully seats by hand, and try both ends of the peg.",
        ),
        (
            "6",
            "Lock in the working pair",
            "Write down the peg × hole pair you will use for the legs. A shelf hole is through, so a peg from above and one from below can share it — keep both flat faces pointing the same way.",
        ),
    ]
    step_h = 128
    step_gap_x = 16
    step_gap_y = 14
    step_w = (W - 2 * MARGIN - step_gap_x) // 2
    for i, (num, title, body) in enumerate(steps):
        col = i % 2
        row = i // 2
        sx = MARGIN + col * (step_w + step_gap_x)
        sy = y + row * (step_h + step_gap_y)
        rounded(d, (sx, sy, sx + step_w, sy + step_h), 16, CARD, CARD_LINE)
        cx, cy, cr = sx + 28, sy + 28, 14
        d.ellipse((cx - cr, cy - cr, cx + cr, cy + cr), fill=STEP_BG)
        tw, th = measure(d, num, num_f)
        d.text((cx - tw / 2, cy - th / 2 - 1), num, font=num_f, fill=STEP_FG)
        tx = sx + 50
        d.text((tx, sy + 12), title, font=step_title_f, fill=INK)
        by = sy + 36
        for ln in wrap(d, body, step_body_f, step_w - 66):
            d.text((tx, by), ln, font=step_body_f, fill=INK_SOFT)
            by += 18
    y = y + 3 * (step_h + step_gap_y) + 8

    # --- 4 What to report back ---
    y = section(4, "What to report back", "", y)
    bullets = [
        "Default pair: did the 14.05 peg fully seat in the 13.95 hole by hand? press / snug / loose / will not go. Any wobble or cracking?",
        "Working pair: peg ______ mm    hole ______ mm. Was that the tightest pair that still fully seated?",
        "Any other pairs you tried, and how they felt.",
        "Printer and filament, plus anything else — first-layer issues, hard-to-read labels, or how the parts came off the plate.",
    ]
    text_w = W - 2 * MARGIN - 40
    lines_h = 0
    wrapped = []
    for b in bullets:
        ls = wrap(d, b, bullet_f, text_w)
        wrapped.append(ls)
        lines_h += len(ls) * 22 + 10
    foot = "Send those notes back and the working pair can be locked in."
    card_h = 22 + lines_h + 36
    # keep the card on the page
    if y + card_h > H - 24:
        card_h = H - 24 - y
    rounded(d, (MARGIN, y, W - MARGIN, y + card_h), 18, CARD, CARD_LINE)
    by = y + 16
    for ls in wrapped:
        bx, by_mid = MARGIN + 22, by + 8
        d.polygon(
            [(bx, by_mid - 4), (bx + 4, by_mid), (bx, by_mid + 4), (bx - 4, by_mid)],
            fill=STEP_BG,
        )
        tx = MARGIN + 36
        for ln in ls:
            d.text((tx, by), ln, font=bullet_f, fill=INK)
            by += 22
        by += 10
    d.text((MARGIN, by) if False else (MARGIN + 36, by), foot, font=foot_f, fill=INK_SOFT)

    return canvas


def write_pdf(png: Path, pdf: Path) -> None:
    im = Image.open(png).convert("RGB")
    im.save(pdf, "PDF", resolution=150.0, title="leg_press_fit_explainer")


def main() -> None:
    img = build()
    img.save(PNG_PATH, "PNG", optimize=True)
    write_pdf(PNG_PATH, PDF_PATH)
    print("wrote", PNG_PATH, PNG_PATH.stat().st_size)
    print("wrote", PDF_PATH, PDF_PATH.stat().st_size)


if __name__ == "__main__":
    main()
