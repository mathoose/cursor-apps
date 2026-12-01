#!/usr/bin/env python3
"""One-page hinge-comb explainer in the ridge-test format (1600x2400 PNG + 768x1152 pt PDF)."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

OUT = Path(__file__).resolve().parent
PREVIEW = OUT / "preview.png"
PNG_PATH = OUT / "hinge_comb_explainer.png"
PDF_PATH = OUT / "hinge_comb_explainer.pdf"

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
FONT_PATH = "/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf"

MARGIN = 54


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
    # Trim near-white margins
    gray = img.convert("L")
    mask = ImageOps.invert(gray)
    bbox = mask.getbbox()
    if bbox:
        img = img.crop(bbox)
    img = img.convert("RGBA")
    # Paint white to card color for seamless sit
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


def crop_preview_parts():
    prev = Image.open(PREVIEW).convert("RGB")
    # Comb with side captions, but not the "Underside / bed-face view" title
    # (that caption is written on the card instead).
    comb = prev.crop((200, 475, 1944, 1155))
    # Skip matplotlib titles; those become card captions.
    sec = prev.crop((80, 1315, 2064, 1760))
    w, h = sec.size
    depth = sec.crop((0, 0, w // 2 - 10, h))
    angle = sec.crop((w // 2 + 10, 0, w, h))
    return comb, depth, angle


def build() -> Image.Image:
    canvas = Image.new("RGB", (W, H), PAGE)
    d = ImageDraw.Draw(canvas)

    # --- Header ---
    header_h = 119
    d.rectangle((0, 0, W, header_h), fill=HEADER)
    title_f = font(40, 700, opsz=32)
    sub_f = font(16, 400, opsz=18)
    d.text((MARGIN, 28), "PIP hinge-comb explainer", font=title_f, fill=TITLE)
    d.text(
        (MARGIN, 78),
        "v2.2  ·  12 full 3-knuckle hinges  ·  45–70° from vertical, shallow 1.5 / deep 3.0 mm, 0.15 mm clearance",
        font=sub_f,
        fill=SUB,
    )

    y = header_h + 28
    section_f = font(22, 700, opsz=24)
    lede_f = font(15, 400, opsz=16)
    cap_f = font(13, 400, opsz=14)
    body_f = font(14, 400, opsz=15)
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

    comb, depth, angle = crop_preview_parts()

    # --- 1 What you print ---
    y = section(
        1,
        "What you print",
        "Print the comb in PLA, 0.2 mm layers, supports off, labels on the bed. One body bar and 12 leaves, already assembled — do not auto-arrange.",
        y,
    )
    card_top = y
    card_h = 640
    rounded(d, (MARGIN, card_top, W - MARGIN, card_top + card_h), 18, CARD, CARD_LINE)
    d.text(
        (MARGIN + 18, card_top + 14),
        "Underside / bed-face view  ·  labels right-reading as engraved (mirrored on the part)  ·  do not auto-arrange",
        font=cap_f,
        fill=INK_SOFT,
    )
    paste_fit(canvas, comb, (MARGIN + 10, card_top + 44, W - MARGIN - 10, card_top + card_h - 12), pad=2)
    y = card_top + card_h + 22

    # --- 2 How to read it / what it tests ---
    y = section(
        2,
        "How the comb is laid out  ·  what it is testing",
        "Along each side, neighbors go 45° → 70° overhang from vertical (the usual 3D-printing / BOSL2 convention, not from the bed). Directly across the bar, the same angle with a different cone depth into the body knuckle: shallow 1.5 mm vs deep 3.0 mm. Clearance is 0.15 mm everywhere. A steeper cone packs the same depth into a smaller diameter, which is how later hinges can shrink.",
        y,
    )
    gap = 16
    col_w = (W - 2 * MARGIN - gap) // 2
    card_h = 500
    # left depth
    x0 = MARGIN
    rounded(d, (x0, y, x0 + col_w, y + card_h), 18, CARD, CARD_LINE)
    d.text((x0 + 16, y + 12), "Same 45° cone, two depths into the body knuckle", font=cap_f, fill=INK_SOFT)
    paste_fit(canvas, depth, (x0 + 6, y + 32, x0 + col_w - 6, y + card_h - 6), pad=6)
    # right angle
    x1 = MARGIN + col_w + gap
    rounded(d, (x1, y, x1 + col_w, y + card_h), 18, CARD, CARD_LINE)
    d.text((x1 + 16, y + 12), "Overhang is from vertical  ·  70° packs 3 mm into a smaller Δr", font=cap_f, fill=INK_SOFT)
    paste_fit(canvas, angle, (x1 + 6, y + 32, x1 + col_w - 6, y + card_h - 6), pad=6)
    y = y + card_h + 22

    # --- 3 Step by step ---
    y = section(3, "Step by step", "", y)
    steps = [
        (
            "1",
            "Print the comb",
            "PLA, 0.2 mm, supports off, labels on the bed. Open pip_hinge_comb_v2.2_P1P_PLA_0.2mm.gcode.3mf at Standard 0.20 mm. Do not auto-arrange.",
        ),
        (
            "2",
            "Flip to read the labels",
            "The engraving on the bed face should read the right way after you flip the plate: angles on each leaf, SHAL 1.5 / 0.15 / DEEP 3 on the bar.",
        ),
        (
            "3",
            "Break each leaf free",
            "After it cools, lift each paddle by hand. Note fused / hard / medium / easy. Do not pry with tools on the first try.",
        ),
        (
            "4",
            "Swing at least 90°",
            "Lift the paddle off the bed, then back. Feel for crunching (droop or strings) versus a smooth action.",
        ),
        (
            "5",
            "Compare depth and angle",
            "At the same angle, is 3.0 mm clearly steadier than 1.5 mm? Along a side, does 45° print cleaner than 70°, and does 70° still clear?",
        ),
        (
            "6",
            "Pick a working pair",
            "The angle + depth you will use when you start shrinking a hinge. Score wobble: none / slight / lots.",
        ),
    ]
    step_h = 128
    step_gap_x = 16
    step_gap_y = 16
    step_w = (W - 2 * MARGIN - step_gap_x) // 2
    # pairs: 1 2 / 3 4 / 5 6  like the ridge (left odd, right even)
    # ridge is 1 2 on first row, 3 4, 5 6 — yes left column 1,3,5 and right 2,4,6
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
        # wrap body
        by = sy + 36
        for ln in wrap(d, body, step_body_f, step_w - 66):
            d.text((tx, by), ln, font=step_body_f, fill=INK_SOFT)
            by += 18
    y = y + 3 * (step_h + step_gap_y) + 10

    # --- 4 What to report back ---
    y = section(4, "What to report back", "", y)
    bullets = [
        "For each leaf (or at least the ones that failed or felt different): broke free? force? swings a clean 90°? wobble?",
        "At each angle, was 3.0 mm clearly steadier than 1.5 mm?",
        "Along a side, did 45° print cleaner than 70°, and did 70° still clear?",
        "Working pair: angle ______ °    depth ______ mm    clearance 0.15 mm. Anything else — droop, strings, first-layer weld, or how the parts came off the plate.",
    ]
    # compute card height
    text_w = W - 2 * MARGIN - 40
    lines_h = 0
    wrapped = []
    for b in bullets:
        ls = wrap(d, b, bullet_f, text_w)
        wrapped.append(ls)
        lines_h += len(ls) * 22 + 10
    foot = "Send those notes back and the working pair can be locked in."
    card_h = 22 + lines_h + 36
    rounded(d, (MARGIN, y, W - MARGIN, y + card_h), 18, CARD, CARD_LINE)
    by = y + 16
    for ls in wrapped:
        # diamond bullet
        bx, by_mid = MARGIN + 22, by + 8
        d.polygon(
            [(bx, by_mid - 4), (bx + 4, by_mid), (bx, by_mid + 4), (bx - 4, by_mid)],
            fill=STEP_BG,
        )
        tx = MARGIN + 36
        for i, ln in enumerate(ls):
            d.text((tx, by), ln, font=bullet_f, fill=INK)
            by += 22
        by += 10
    d.text((MARGIN + 36, by), foot, font=foot_f, fill=INK_SOFT)

    return canvas


def write_pdf(png: Path, pdf: Path) -> None:
    im = Image.open(png).convert("RGB")
    # 1600x2400 at 150 dpi → 768 x 1152 pt, same as the ridge explainer
    im.save(pdf, "PDF", resolution=150.0, title="hinge_comb_explainer")


def main() -> None:
    img = build()
    img.save(PNG_PATH, "PNG", optimize=True)
    write_pdf(PNG_PATH, PDF_PATH)
    print("wrote", PNG_PATH, PNG_PATH.stat().st_size)
    print("wrote", PDF_PATH, PDF_PATH.stat().st_size)


if __name__ == "__main__":
    main()
