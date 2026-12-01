#!/usr/bin/env python3
import json, os, sys, importlib.util, math
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
spec = importlib.util.spec_from_file_location("sx", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "spoolcore", "screw-test", "render_screw_explainer.py")))
SX = importlib.util.module_from_spec(spec); spec.loader.exec_module(SX)
import build_v41 as V
PREV = os.path.join(HERE, "Previews"); SX.PREV = PREV
INK, MUTED, RULE, CARD, BG, W = SX.INK, SX.MUTED, SX.RULE, SX.CARD, SX.BG, SX.W
H = 1980
_round_rect, _paste_fit, _draw_wrapped, _header, _badge = SX._round_rect, SX._paste_fit, SX._draw_wrapped, SX._header, SX._badge
A_C, B_C = (32, 118, 130), (118, 82, 160)
SL = json.load(open(os.path.join(HERE, "slice_stats.json")))
img = lambda n: Image.open(os.path.join(PREV, n)).convert("RGB")
fonts = SX._fonts()
cv = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(cv)
_header(d, fonts, "Print-in-place pin test v4.1 explainer",
        "v4.1  ·  45° / 55° / 65° / 75° pins  ×  0.20 and 0.15 mm  ·  every pin 1.5 mm deep with a Ø1.0 tip  ·  1.5 mm wall above and below every pin")
y = 132
d.text((48, y), "1   What you print", fill=INK, font=fonts["h2"])
d.text((48, y + 28), "PLA, 0.2 mm layers, supports off, labels on the bed. One bar and eight leaves, already assembled: do not auto-arrange or split to objects.", fill=MUTED, font=fonts["s"])
_round_rect(d, (40, y + 54, 900, y + 474), 14, fill=CARD, outline=RULE, width=1)
_paste_fit(cv, img("Pin_test_v4.1_build_plate.png").crop((0, 80, 1400, 900)), (50, y + 64, 890, y + 464), bg=CARD)
rows = [(f"{a:.0f}°", f"pin Ø{2*V.RB(i):.1f} → Ø1.0 · knuckle Ø{2*V.RK(i):.1f}") for i, a in enumerate(V.ALPHA)]
for i, (a, l1) in enumerate(rows):
    yy = y + 54 + i * 88
    _round_rect(d, (920, yy, 1560, yy + 78), 12, fill=CARD, outline=RULE, width=1)
    d.text((940, yy + 16), a, fill=INK, font=fonts["h1"])
    d.text((1060, yy + 14), l1, fill=INK, font=fonts["b"])
    d.text((1060, yy + 42), "leaf label = angle · straight across = same angle", fill=MUTED, font=fonts["xs"])
yy = y + 54 + 4 * 88
_round_rect(d, (920, yy, 1560, y + 474), 12, fill=CARD, outline=RULE, width=1)
d.text((940, yy + 10), "Bar labels:  0.20 / V4.1 = teal side (back)", fill=A_C, font=fonts["b"])
d.text((940, yy + 36), "0.15 / 0.15 = purple side (front). Flip to read.", fill=B_C, font=fonts["b"])
y = y + 494
d.text((48, y), "2   How it works  ·  cut through each hinge, true scale (top 0.20, bottom 0.15)", fill=INK, font=fonts["h2"])
_draw_wrapped(d, "Like v3.2, each bar knuckle carries a cone pin pointing into a cone socket in the leaf. Now every pin reaches 1.5 mm in and ends in the Ø1.0 tip of v3.2's 3.0 mm pin, and keeps 1.5 mm of straight knuckle wall above and below its base. A steeper cone drops less height over those 1.5 mm, so its pin and knuckle are smaller: the 75° pin is the thinnest.",
              fonts["s"], MUTED, 48, y + 26, 1510, leading=20)
yc = y + 96; gw = (1520 - 3 * 12) / 4; ch = 300
for r, s in enumerate("AB"):
    for i, a in enumerate(V.ALPHA):
        x = 40 + i * (gw + 12); yt = yc + r * (ch + 10)
        _round_rect(d, (x, yt, x + gw, yt + ch), 12, fill=CARD, outline=RULE, width=1)
        _paste_fit(cv, img(f"section_{s}_{a:.0f}.png"), (x + 6, yt + 6, x + gw - 6, yt + ch - 6), bg=CARD)
y = yc + 2 * (ch + 10) + 8
d.text((48, y), "3   The gaps, and what to watch", fill=INK, font=fonts["h2"])
_round_rect(d, (40, y + 32, 1560, y + 196), 14, fill=CARD, outline=RULE, width=1)
txt = ["Same fit rule as v3.2: each side keeps v3.2's air gap straight up and down on every cone (0.28 mm on the 0.20 side, 0.21 mm on the 0.15 side), and 0.20 / 0.15 mm on the knuckle ends and tip. So the 45° hinges are exactly v3.2's fit, and steeper cones get a little more room square to the face (0.15 side: 0.15 / 0.17 / 0.19 / 0.21 mm).",
       "Why not 0.15 straight up and down: that is less than one 0.2 mm layer, so the pin layers would sit on the socket layers and weld, on every hinge of the 0.15 side.",
       "The 75° and 65° pins are small (Ø1.8 and Ø2.4 at the base, Ø1.0 tip, about 5 layers tall at the tip). They print, but are the ones most likely to snap: break those leaves free gently."]
yy = y + 44
for t in txt:
    d.ellipse([60, yy + 6, 72, yy + 18], fill=INK); yy = _draw_wrapped(d, t, fonts["s"], INK, 86, yy, 1450, leading=20) + 8
y = y + 212
d.text((48, y), "4   Step by step", fill=INK, font=fonts["h2"])
steps = [("1", "Print the plate", f"P1P: the .gcode.3mf (about {SL['P1P']['time']}, {SL['P1P']['grams']:.0f} g). U1: the plain .gcode (about {SL['U1']['time']}, {SL['U1']['grams']:.0f} g). Supports off."),
         ("2", "Expect slow walls", "Orca prints the 65° and 75° pins and sockets as 'overhang wall' (slower, more fan). That is normal: no support."),
         ("3", "Break each leaf free", "Let it cool. Hold the bar, lift each leaf gently, small pins last. Note: swings free, needs a push, needs force, fused or snapped."),
         ("4", "Swing it", "Lift each leaf past 90° and back a few times. Feel for grinding, a stiff spot or a click."),
         ("5", "Feel the play", "Wiggle each leaf up and down and along the bar. Wobble: none, slight or a lot."),
         ("6", "Pick the hinge", "The steepest, smallest pin that still swings like the 45° and doesn't snap, and which gap side.")]
y4 = y + 32; col_w, row_h = 496, 92
for i, (num, title, body) in enumerate(steps):
    col, row = i % 3, i // 3
    x0 = 40 + col * (col_w + 16); y0 = y4 + row * (row_h + 8)
    _round_rect(d, (x0, y0, x0 + col_w, y0 + row_h), 12, fill=CARD, outline=RULE, width=1)
    _badge(d, fonts, x0, y0 - 2, num)
    d.text((x0 + 60, y0 + 10), title, fill=INK, font=fonts["b"])
    end = _draw_wrapped(d, body, fonts["xs"], MUTED, x0 + 60, y0 + 32, col_w - 72, leading=17)
    if end > y0 + row_h: print("WARNING overflow", num, end, y0 + row_h)
y = y4 + 2 * (row_h + 8) + 8
d.text((48, y), "5   What to report back", fill=INK, font=fonts["h2"])
y += 30
_round_rect(d, (40, y, 1560, H - 24), 16, fill=CARD, outline=RULE, width=1)
rep = ["For each of the 8 leaves (0.20 or 0.15 × 45 / 55 / 65 / 75): broke free easily, needed a push, needed force, fused or snapped, and wobble none, slight or a lot.",
       "Did the 0.15 side still need only a light push at 65° and 75°? Any droop or stringing on the small pins?",
       "Which printer you used."]
yy = y + 14
for line in rep:
    d.ellipse([60, yy + 5, 72, yy + 17], fill=INK); yy = _draw_wrapped(d, line, fonts["s"], INK, 86, yy, 1450, leading=18) + 8
print("end", yy, "H", H)
out = os.path.join(HERE, "Pin_test_v4.1_instructions.png")
cv.save(out); cv.save(os.path.splitext(out)[0] + ".pdf", "PDF", resolution=150); print("wrote")
