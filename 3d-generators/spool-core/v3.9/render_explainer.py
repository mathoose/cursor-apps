#!/usr/bin/env python3
"""One-page ridge-format explainer for the Spool Core v3.9 lid."""
import os
import sys

import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", "..", "spoolcore", "v3.5")))
from render_core import render

INK, MUTED, RULE = (28, 25, 23), (90, 82, 74), (221, 214, 204)
CARD = (247, 244, 239)
BG = (236, 232, 225)
W, H = 1600, 2400
LID_C = (32, 104, 114)
TOP_C = (138, 104, 52)


def _fonts():
    def T(name, size):
        return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/{name}.ttf", size)
    return dict(
        h1=T("DejaVuSans-Bold", 34),
        h2=T("DejaVuSans-Bold", 22),
        h3=T("DejaVuSans-Bold", 16),
        b=T("DejaVuSans-Bold", 15),
        s=T("DejaVuSans", 15),
        xs=T("DejaVuSans", 13),
        xxs=T("DejaVuSans", 12),
    )


def _round_rect(d, box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle(tuple(int(v) for v in box), radius=r, fill=fill, outline=outline, width=width)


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
    tw = bbox[2] - bbox[0]
    d.text((x0 + 31 - tw / 2, y0 + 22), num, fill=(247, 244, 239), font=fonts["b"])


def _shot(name, az, el, size=640):
    m = trimesh.load(os.path.join(HERE, "STL", f"spoolcore_v3.9_{name}.stl"))
    m.apply_translation(-m.bounds.mean(0))
    color = (52, 122, 132) if name == "lid" else (196, 168, 120)
    fn = os.path.join(HERE, f"_shot_{name}.png")
    im = render([(m, color)], fn, az=az, el=el, size=size, ss=1, bg=CARD)
    os.remove(fn)
    return im


def _scale_card(fonts):
    """Old 12 mm neck beside the new 4 mm neck, same millimetres per pixel."""
    im = Image.new("RGB", (720, 430), CARD)
    d = ImageDraw.Draw(im)
    d.text((16, 8), "Thread neck above the stop ring, same scale", fill=INK, font=fonts["h3"])
    d.text((16, 32), "Pitch stays 4.0 mm. Each tick is one turn.", fill=MUTED, font=fonts["xs"])
    ppm = 22  # px per mm
    base_y = 390
    for i, (label, length, col, x) in enumerate((
        ("v3.8   12.0 mm   3.0 turns", 12.0, (160, 150, 140), 70),
        ("v3.9    4.0 mm   1.0 turn", 4.0, LID_C, 420),
    )):
        h = int(length * ppm)
        d.rectangle((x, base_y - h, x + 70, base_y), fill=col)
        d.line((x - 16, base_y, x + 110, base_y), fill=INK, width=3)
        d.text((x - 16, base_y + 6), "stop ring", fill=MUTED, font=fonts["xxs"])
        turns = int(round(length / 4.0))
        for t in range(1, turns + 1):
            y = base_y - int(t * 4.0 * ppm)
            d.line((x + 70, y, x + 88, y), fill=INK, width=2)
            d.text((x + 94, y - 8), f"{t} turn" if t == 1 else f"{t}", fill=INK, font=fonts["xs"])
        d.text((x - 10, base_y - h - 22), label, fill=col, font=fonts["xs"])
    return im


def main():
    fonts = _fonts()
    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)
    _header(
        d, fonts, "Spool Core lid",
        "v3.9  ·  female 0.15 mm and male 0.15 mm  ·  thread neck 4.0 mm (1 turn)  ·  ridge bite 0.60 mm",
    )

    y = 136
    d.text((48, y), "1   What you print", fill=INK, font=fonts["h2"])
    _draw_wrapped(
        d,
        "Two parts, PLA, 0.2 mm layers, supports off. The lid is the new part. The top screw is the mating half: its thread is now 0.15 mm smaller per face and only 4.0 mm tall, and its plug ridges bite 0.60 mm. A v3.8 top will not seat in this lid.",
        fonts["s"], MUTED, 48, y + 32, 1500, leading=20,
    )
    y += 100
    box_h = 360
    _round_rect(d, (40, y, 780, y + box_h), 14, fill=CARD, outline=RULE, width=1)
    _round_rect(d, (800, y, 1560, y + box_h), 14, fill=CARD, outline=RULE, width=1)
    d.text((56, y + 10), "LID  ·  flat top on the bed, threaded mouth up", fill=LID_C, font=fonts["h3"])
    d.text((816, y + 10), "TOP SCREW  ·  ridged plug on the bed, thread up", fill=TOP_C, font=fonts["h3"])
    lid = _shot("lid", az=-58, el=24, size=560)
    top = _shot("top_screw", az=-58, el=22, size=560)
    _paste_fit(canvas, lid, (56, y + 40, 764, y + box_h - 36))
    _paste_fit(canvas, top, (816, y + 40, 1544, y + box_h - 36))
    d.text((56, y + box_h - 28), "spoolcore_v3.9_lid.stl   ·   88.8 × 88.8 × 7.2 mm", fill=MUTED, font=fonts["xs"])
    d.text((816, y + box_h - 28), "spoolcore_v3.9_top_screw.stl   ·   88.4 × 88.4 × 18.0 mm", fill=MUTED, font=fonts["xs"])

    y = y + box_h + 22
    d.text((48, y), "2   The change, at the same scale", fill=INK, font=fonts["h2"])
    _draw_wrapped(
        d,
        "Same 4.0 mm pitch and the same 30° flanks (60° overhang when printed upright). Only the neck is shorter, and each thread face has 0.05 mm more air.",
        fonts["s"], MUTED, 48, y + 32, 1500, leading=20,
    )
    y += 84
    card_h = 470
    _round_rect(d, (40, y, 780, y + card_h), 14, fill=CARD, outline=RULE, width=1)
    _paste_fit(canvas, _scale_card(fonts), (52, y + 8, 768, y + card_h - 8))
    _round_rect(d, (800, y, 1560, y + card_h), 14, fill=CARD, outline=RULE, width=1)
    rows = [
        ("Female clearance", "0.10 mm", "0.15 mm", "lid thread grown, per face"),
        ("Male clearance", "0.10 mm", "0.15 mm", "top thread shrunk, per face"),
        ("Gap, both faces", "0.20 mm", "0.30 mm", "L + T"),
        ("Thread length", "12.0 mm", "4.0 mm", "one third of the old neck"),
        ("Turns to close", "3.0", "1.0", "length ÷ 4.0 mm pitch"),
        ("Pitch", "4.0 mm", "4.0 mm", "unchanged"),
        ("Flanks", "30°", "30°", "60° from vertical, unchanged"),
        ("Ridge bite", "0.50 mm", "0.60 mm", "one notch up on the fit plate"),
    ]
    yy = y + 16
    d.text((824, yy), "", fill=MUTED, font=fonts["xs"])
    d.text((1040, yy), "Was", fill=MUTED, font=fonts["xs"])
    d.text((1200, yy), "Now", fill=INK, font=fonts["xs"])
    yy += 22
    for name, old, new, note in rows:
        d.text((824, yy), name, fill=INK, font=fonts["xs"])
        d.text((1040, yy), old, fill=MUTED, font=fonts["xs"])
        d.text((1200, yy), new, fill=LID_C, font=fonts["b"])
        yy += 18
        d.text((1040, yy), note, fill=MUTED, font=fonts["xxs"])
        yy += 28
    d.text((824, yy + 4), "Fit-plate ridge steps: 0.30, 0.45, 0.60, 0.75 mm.", fill=INK, font=fonts["xs"])
    yy = _draw_wrapped(
        d,
        "0.60 mm is the step above the 0.50 mm default. The tip radius on this top measures 41.60 mm, which is 0.60 mm past the 82 mm core.",
        fonts["xxs"], MUTED, 824, yy + 26, 700, leading=16,
    )

    y = y + card_h + 22
    d.text((48, y), "3   Step by step", fill=INK, font=fonts["h2"])
    steps = [
        ("1", "Slice both files yourself",
         "PLA, 0.2 mm, supports off. Lid: flat top on the bed, mouth up. Top: plug on the bed, thread up. Do not flip either one."),
        ("2", "Screw the lid onto this top",
         "It should start by hand and sit on the stop ring in about one turn. The old 12 mm top is the wrong mate."),
        ("3", "Seat the plug in a spool",
         "Press the top’s ridged plug into an 82 mm cardboard core. The ridges are 0.60 mm, not the old 0.50 mm."),
        ("4", "Look at the undersides",
         "Thread flanks are 60° from vertical. The stop ring is 70°. Nothing on either part is over 75°."),
    ]
    y4 = y + 36
    col_w, row_h = 740, 92
    for i, (num, title, body) in enumerate(steps):
        col, row = i % 2, i // 2
        x0 = 40 + col * (col_w + 20)
        y0 = y4 + row * (row_h + 10)
        _round_rect(d, (x0, y0, x0 + col_w, y0 + row_h), 12, fill=CARD, outline=RULE, width=1)
        _badge(d, fonts, x0, y0 - 2, num)
        d.text((x0 + 60, y0 + 10), title, fill=INK, font=fonts["b"])
        end = _draw_wrapped(d, body, fonts["xs"], MUTED, x0 + 60, y0 + 34, col_w - 76, leading=16)
        if end > y0 + row_h - 4:
            print("WARNING step overflow", num, end, y0 + row_h)

    y = y4 + 2 * (row_h + 10) + 16
    d.text((48, y), "4   What to report back", fill=INK, font=fonts["h2"])
    y += 32
    _round_rect(d, (40, y, 1560, H - 28), 16, fill=CARD, outline=RULE, width=1)
    report = [
        "Did 0.15 mm on 0.15 mm start cleanly, close in about one turn, and sit on the stop ring? Snug, loose, binds, or wobbles once seated.",
        "Did the 0.60 mm ridges seat in the cardboard by hand without splitting the rim, and did they score the core?",
        "Any droop or stringing on the thread flanks or the stop-ring underside, and which printer you used.",
    ]
    yy = y + 16
    for line in report:
        d.ellipse([60, yy + 6, 72, yy + 18], fill=INK)
        yy = _draw_wrapped(d, line, fonts["s"], INK, 86, yy, 1440, leading=20) + 8
    d.text((60, yy + 4),
           "75° from vertical is the measured limit. These other fit numbers are the starting point for this lid. The 0.15 mm pin clearance is a different joint and is not part of this print.",
           fill=MUTED, font=fonts["xs"])
    if yy > H - 70:
        print("WARNING report overflow", yy)

    png = os.path.join(HERE, "spoolcore_v3.9_lid_explainer.png")
    pdf = os.path.join(HERE, "spoolcore_v3.9_lid.pdf")
    canvas.save(png, quality=95)
    canvas.convert("RGB").save(pdf, "PDF", resolution=150)
    print("wrote", png, canvas.size)
    print("wrote", pdf)


if __name__ == "__main__":
    main()
