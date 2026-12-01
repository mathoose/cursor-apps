#!/usr/bin/env python3
"""One-page portrait explainer for the Spool Core screw fit test.

Adapted from /workspace/test-template/render_dovetail_explainer.py (itself from
/workspace/spoolcore/v3.5/render_explainer.py) so fonts, sizes, colors, section
rhythm, and PNG+PDF export match the ridge fit-test template.
"""
import json, os
from PIL import Image, ImageDraw, ImageFont
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
PREV = os.path.join(HERE, "Previews")
OUT = HERE

INK, MUTED, RULE = (28, 25, 23), (90, 82, 74), (221, 214, 204)
CARD = (247, 244, 239)
BG = (236, 232, 225)
W, H = 1600, 2400
LID_C = (32, 104, 114)
TOP_TXT = (138, 104, 52)
PAIRS = [(0.10, 0.10), (0.10, 0.15), (0.20, 0.10), (0.20, 0.15)]
PAIR_COL = {0.20: (0, 114, 178), 0.25: (0, 158, 115), 0.30: (230, 159, 0), 0.35: (213, 94, 0)}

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
    box = tuple(int(v) for v in box)
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def _paste_fit(canvas, im, box, bg=CARD):
    x0, y0, x1, y1 = map(int, box)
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


def _crop_content(im, bg=BG, pad=24):
    """Trim even background so a tight 3D crop fills its card."""
    arr = np.asarray(im.convert("RGB"))
    mask = np.any(np.abs(arr.astype(int) - np.asarray(bg, dtype=int).reshape(1, 1, 3)) > 12, axis=2)
    ys, xs = np.where(mask)
    if len(xs) < 20:
        return im
    x0, x1 = max(0, int(xs.min()) - pad), min(arr.shape[1], int(xs.max()) + pad + 1)
    y0, y1 = max(0, int(ys.min()) - pad), min(arr.shape[0], int(ys.max()) + pad + 1)
    return im.crop((x0, y0, x1, y1))



def _load(name, crop=True, pad=20, bg=CARD):
    im = Image.open(os.path.join(PREV, name)).convert("RGB")
    if crop:
        im = _crop_content(im, bg=bg, pad=pad)
    return im


def _label_crop(name, top=True):
    """Zoom on the debossed text of a bed-face map (text sits at the top or bottom)."""
    im = Image.open(os.path.join(PREV, name)).convert("RGB")
    w, h = im.size
    box = (int(w * 0.28), 0, int(w * 0.72), int(h * 0.16)) if top else (int(w * 0.28), int(h * 0.79), int(w * 0.72), int(h * 0.95))
    return im.crop(box)


def render_screw_explainer(path=None):
    fonts = _fonts()
    ver = json.load(open(os.path.join(HERE, "verify.json")))
    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)
    _header(d, fonts, "Screw fit-test explainer",
            "Spool core  ·  two lid rings and two threaded tops  ·  4 mm pitch, 30° flanks (60° overhang), gaps 0.20 / 0.25 / 0.30 / 0.35 mm")

    # ---- 1. What you print
    y = 132
    d.text((48, y), "1   What you print", fill=INK, font=fonts["h2"])
    d.text((48, y + 28),
           "Print the plate in PLA, 0.2 mm layers, supports off, labels on the bed. Four separate bodies: two lid rings and two threaded tops, all flat-side down.",
           fill=MUTED, font=fonts["s"])
    S1H = 520
    pa = (40, y + 54, 780, y + 54 + S1H)
    _round_rect(d, pa, 14, fill=CARD, outline=RULE, width=1)
    d.text((54, y + 62), "Build plate, top-down  ·  lids at the back, tops at the front  ·  labels on the bed (mirrored)", fill=INK, font=fonts["xs"])
    _paste_fit(canvas, Image.open(os.path.join(PREV, "build_plate.png")).convert("RGB").crop((52, 102, 1448, 1498)), (50, y + 80, 770, y + 54 + S1H - 8), bg=CARD)
    cards = [
        ("L 0.10", LID_C, "label_lid_L0.10.png", True, "Lid ring  ·  adds 0.10 mm to the gap"),
        ("L 0.20", LID_C, "label_lid_L0.20.png", True, "Lid ring  ·  adds 0.20 mm to the gap"),
        ("T 0.10", TOP_TXT, "label_top_T0.10.png", False, "Threaded top  ·  adds 0.10 mm to the gap"),
        ("T 0.15", TOP_TXT, "label_top_T0.15.png", False, "Threaded top  ·  adds 0.15 mm to the gap"),
    ]
    lx, ly = 800, y + 54
    lw, lh, lg = 370, 133, 14
    # 3D view of the plate under the label cards
    pb = (800, ly + 2 * (lh + lg), 1560, y + 54 + S1H)
    _round_rect(d, pb, 14, fill=CARD, outline=RULE, width=1)
    d.text((816, pb[1] + 8), "Same plate in 3D", fill=MUTED, font=fonts["xs"])
    _paste_fit(canvas, _load("plate.png", pad=12), (pb[0] + 10, pb[1] + 26, pb[2] - 10, pb[3] - 8), bg=CARD)
    for i, (title, col, fn, top, line) in enumerate(cards):
        ci, row = i % 2, i // 2
        x = lx + ci * (lw + lg)
        yy = ly + row * (lh + lg)
        _round_rect(d, (x, yy, x + lw, yy + lh), 12, fill=CARD, outline=RULE, width=1)
        _paste_fit(canvas, _label_crop(fn, top), (x + 6, yy + 6, x + 150, yy + lh - 6), bg=CARD)
        d.text((x + 160, yy + 22), title, fill=col, font=fonts["h3"])
        d.text((x + 160, yy + 46), "Flip off the bed to read.", fill=MUTED, font=fonts["xs"])
        _draw_wrapped(d, line, fonts["xs"], INK, x + 160, yy + 66, lw - 170, leading=17)

    # ---- 2. How it works
    y = y + 54 + S1H + 18
    d.text((48, y), "2   How it works  ·  the lid ring screws onto the threaded top", fill=INK, font=fonts["h2"])
    _draw_wrapped(d,
           "Thread-only test print with no inner lips. The lid ring screws down the top's thread until it sits on the top's flat base. The gap is the lid number plus the top number, on every thread face.",
           fonts["s"], MUTED, 48, y + 26, 1500, leading=20)
    y2 = y + 70
    h3d = 310
    a = (40, y2, 780, y2 + h3d)
    b = (800, y2, 1560, y2 + h3d)
    _round_rect(d, a, 14, fill=CARD, outline=RULE, width=1)
    _round_rect(d, b, 14, fill=CARD, outline=RULE, width=1)
    d.text((56, y2 + 8), "L 0.10 screwed onto T 0.15, seated on the base (quarter cut away)", fill=INK, font=fonts["xs"])
    d.text((816, y2 + 8), "Close-up of the cut  ·  true scale  ·  orange = air: 0.10 + 0.15 = 0.25 mm on crest, flank and root", fill=INK, font=fonts["xs"])
    _paste_fit(canvas, _load("assembled_cutaway.png", pad=16), (50, y2 + 28, 770, y2 + h3d - 8), bg=CARD)
    _paste_fit(canvas, _load("gap_closeup.png", pad=10), (810, y2 + 28, 1550, y2 + h3d - 8), bg=CARD)

    # ---- 3. Thread profile
    y = y2 + h3d + 16
    d.text((48, y), "3   Thread profile  ·  built on your 75° overhang result", fill=INK, font=fonts["h2"])
    _draw_wrapped(d,
           "Own profile, not copied from any model. Printed upright, the steepest downward face on either part is 60° from vertical, 15° inside the 75° your P1P and U1 printed clean. Label pocket ceilings slope 35° from flat (55° overhang), so nothing is flat or bridged.",
           fonts["s"], MUTED, 48, y + 26, 1500, leading=20)
    y3 = y + 70
    h3 = 310
    a = (40, y3, 780, y3 + h3)
    b = (800, y3, 1560, y3 + h3)
    _round_rect(d, a, 14, fill=CARD, outline=RULE, width=1)
    _round_rect(d, b, 14, fill=CARD, outline=RULE, width=1)
    d.text((56, y3 + 8), "One tooth of each part, as it sits on the bed", fill=INK, font=fonts["xs"])
    _paste_fit(canvas, _load("overhang_profile.png", pad=8), (50, y3 + 28, 770, y3 + h3 - 8), bg=CARD)
    rows = [
        ("Pitch", "4.0 mm  ·  single start  ·  right-hand  ·  about 2½ turns to the stop"),
        ("Depth", "1.5 mm  ·  flat crest and flat root, 1.13 mm each"),
        ("Flanks", "30° from flat, both sides  →  60° overhang as printed"),
        ("Diameter", "zero-gap thread Ø 83.40 outside / Ø 80.40 root"),
        ("Gap", "lid grows by L, top shrinks by T, square to every face"),
        ("Stop", "top: Ø 88.4 × 3 mm flat base  ·  lid: Ø 104 × 11 mm sleeve"),
    ]
    yy = y3 + 10
    d.text((816, yy), "Thread recipe", fill=INK, font=fonts["h3"])
    yy += 26
    for k, v in rows:
        d.text((816, yy), k, fill=MUTED, font=fonts["xs"])
        d.text((920, yy), v, fill=INK, font=fonts["xs"])
        yy += 20
    yy += 8
    d.text((816, yy), "What screw-top jar designs use (read 30 Nov 2026)", fill=INK, font=fonts["h3"])
    yy += 24
    refs = [
        "BnB3D jar generator: 0.3 tight / 0.4 standard; lid printed upside down. bnb3d.eu/en/blog/3d-printed-screw-top-jar",
        "KapyCAD printable threads: 2.5–4 mm pitch, depth 0.35–0.45 × pitch, about 0.3 mm flank gap on jar lids. kapycad.com/en/academy/standards/printable-threads",
        "Parametric Studio screw-top jar: 3 mm trapezoid, 0.25 default, 0.2–0.3 runs smooth. parametricstudio.ai/parts/screw-top-jar",
        "MeasureOnce thread fit test: 0.35 default. SPI 'L' bottle finish: 30° flanks. threadcalc.com/reference/packaging",
    ]
    for r in refs:
        d.ellipse([818, yy + 6, 824, yy + 12], fill=MUTED)
        yy = _draw_wrapped(d, r, fonts["xxs"], MUTED, 832, yy, 712, leading=16) + 3
    if yy > y3 + h3 - 4:
        print("WARNING: recipe card overflow", yy, y3 + h3)

    # ---- 4. Side by side
    y = y3 + h3 + 16
    d.text((48, y), "4   Four pairings  ·  same scale, side by side", fill=INK, font=fonts["h2"])
    d.text((48, y + 26),
           "Every lid ring fits every top: add the two numbers for the gap. Orange is air between the threads, cut from the real parts. Only the gap changes.",
           fill=MUTED, font=fonts["s"])
    yc = y + 54
    ph = 250
    gutter = 16
    pw = (1520 - 3 * gutter) / 4
    for i, (L, T) in enumerate(PAIRS):
        tot = round(L + T, 2)
        rec = ver["pairs"][f"L{L:.2f}+T{T:.2f}"]
        x = 40 + i * (pw + gutter)
        _round_rect(d, (x, yc, x + pw, yc + ph), 12, fill=CARD, outline=RULE, width=1)
        col = PAIR_COL[tot]
        d.text((x + 12, yc + 8), f"{tot:.2f} mm gap", fill=col, font=fonts["h3"])
        tw = d.textlength(f"L {L:.2f} + T {T:.2f}", font=fonts["xs"])
        d.text((x + pw - 12 - tw, yc + 10), f"L {L:.2f} + T {T:.2f}", fill=INK, font=fonts["xs"])
        _paste_fit(canvas, _load(f"pair_L{L:.2f}_T{T:.2f}.png", pad=6), (x + 8, yc + 32, x + pw - 8, yc + ph - 30), bg=CARD)
        d.text((x + 12, yc + ph - 24),
               f"measured gap {rec['min_gap_any_face']:.2f} mm  ·  thread overlap {min(rec['radial_engagement']):.2f} mm",
               fill=MUTED, font=fonts["xxs"])

    # ---- 5. Step by step
    y = yc + ph + 14
    d.text((48, y), "5   Step by step", fill=INK, font=fonts["h2"])
    steps = [
        ("1", "Print the plate",
         "PLA, 0.2 mm, supports off. Everything prints flat-side down with the label on the bed. Four separate bodies."),
        ("2", "Flip to read the labels",
         "L = lid ring, T = threaded top. The number is that part's share of the thread gap, in mm."),
        ("3", "Try the threads, loosest first",
         "Hold a top by its base. L 0.20 on T 0.15 (0.35), then L 0.20 on T 0.10 (0.30), L 0.10 on T 0.15 (0.25), L 0.10 on T 0.10 (0.20)."),
        ("4", "What a good fit looks like",
         "Starts first try, turns with your fingers, no hard spots, about 2½ turns until the lid sits on the base, no rattle once closed."),
        ("5", "Too tight or too loose",
         "Binds or needs a grip: too tight. Rocks, clicks or skips a thread: too loose. Pick the tightest pair that still turns smoothly."),
        ("6", "Check the print",
         "Look at the thread faces and the label pockets: clean, no droop or stringing. Screw your best pair on and off ten times."),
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
        end = _draw_wrapped(d, body, fonts["s"], MUTED, x0 + 60, y0 + 32, col_w - 76, leading=18)
        if end > y0 + row_h:
            print("WARNING: step overflow", num)

    # ---- 6. What to report back
    y = y4 + 3 * (row_h + 8) + 12
    d.text((48, y), "6   What to report back", fill=INK, font=fonts["h2"])
    y += 30
    card_bottom = H - 24
    _round_rect(d, (40, y, 1560, card_bottom), 16, fill=CARD, outline=RULE, width=1)
    report = [
        "For each pairing (0.20, 0.25, 0.30, 0.35 mm): smooth, snug, binds, or loose — and which one you would keep.",
        "Whether any lid started crooked or skipped a thread, and whether it closed all the way down onto the top's base.",
        "Whether the downward thread faces printed clean on both parts (no droop or stringing), and which printer you used.",
        "Anything else: labels, the base, how the parts came off the plate.",
    ]
    yy = y + 14
    for line in report:
        d.ellipse([60, yy + 5, 72, yy + 17], fill=INK)
        _draw_wrapped(d, line, fonts["s"], INK, 86, yy, 1450, leading=18)
        yy += 36
    d.text((60, min(yy + 2, H - 40)),
           "Send those notes back and the lid and top clearances can be locked in for the real lid and top.",
           fill=MUTED, font=fonts["xs"])
    if y > H - 120:
        print("WARNING: report section starts late at y=", y)

    if path is None:
        path = os.path.join(OUT, "screw_fit_explainer.png")
    canvas.save(path, quality=95)
    pdf_path = os.path.splitext(path)[0] + ".pdf"
    canvas.convert("RGB").save(pdf_path, "PDF", resolution=150)
    canvas.save(os.path.join(PREV, "screw_fit_explainer.png"), quality=95)
    print("wrote", path, canvas.size)
    print("wrote", pdf_path)
    print("layout y_report", y, "footer", yy, "H", H)
    return path


if __name__ == "__main__":
    render_screw_explainer()
