#!/usr/bin/env python3
"""Pin test v4 instructions, ridge-test format (cards, numbered sections, step badges), shorter page."""
import json, os, sys, importlib.util, math
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
spec = importlib.util.spec_from_file_location("sx", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "spoolcore", "screw-test", "render_screw_explainer.py")))
SX = importlib.util.module_from_spec(spec); spec.loader.exec_module(SX)
import build_v4 as V
PREV = os.path.join(HERE, "Previews"); SX.PREV = PREV
INK, MUTED, RULE, CARD, BG, W = SX.INK, SX.MUTED, SX.RULE, SX.CARD, SX.BG, SX.W
H = 1850
_round_rect, _paste_fit, _draw_wrapped, _header, _badge = SX._round_rect, SX._paste_fit, SX._draw_wrapped, SX._header, SX._badge
PC = [(52, 122, 132), (96, 130, 70), (196, 150, 20), (190, 100, 50)]
SL = json.load(open(os.path.join(HERE, "slice_stats.json")))
def img(n): return Image.open(os.path.join(PREV, n)).convert("RGB")
fonts = SX._fonts()
cv = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(cv)
_header(d, fonts, "Print-in-place pin test v4 explainer",
        "v4  ·  one hinge per pin angle: 45° / 55° / 65° / 75°  ·  0.15 mm fit (your v3.2 winner)  ·  75° pin thinner (Ø4.0)  ·  all pins reach 2.0 mm in")
y = 132
d.text((48, y), "1   What you print", fill=INK, font=fonts["h2"])
d.text((48, y + 28), "PLA, 0.2 mm layers, supports off, labels on the bed. One bar and four leaves, already assembled: do not auto-arrange or split to objects.", fill=MUTED, font=fonts["s"])
pa = (40, y + 54, 900, y + 454)
_round_rect(d, pa, 14, fill=CARD, outline=RULE, width=1)
_paste_fit(cv, img("pin_test_v4_build_plate.png").crop((0, 80, 1400, 900)), (50, y + 64, 890, y + 444), bg=CARD)
rows = [("45", "Ø7.0 pin → Ø3.0 tip", "Control: same as your v3.2 0.15 mm, 2.0 mm hinge."),
        ("55", "Ø7.0 pin → Ø4.2 tip", "Steeper cone, same pin size."),
        ("65", "Ø7.0 pin → Ø5.1 tip", "Steeper cone, same pin size."),
        ("75", "Ø4.0 pin → Ø2.9 tip", "At your 75° overhang limit. Thinner pin.")]
for i, (a, l1, l2) in enumerate(rows):
    yy = y + 54 + i * 102
    _round_rect(d, (920, yy, 1560, yy + 92), 12, fill=CARD, outline=RULE, width=1)
    d.text((940, yy + 14), a, fill=PC[i], font=fonts["h1"] if "h1" in fonts else fonts["h2"])
    d.text((1030, yy + 12), l1, fill=INK, font=fonts["b"])
    _draw_wrapped(d, l2, fonts["xs"], MUTED, 1030, yy + 40, 510, leading=17)
d.text((920, y + 466 - 8), "Bar labels 0.15 and V4. Leaf label = pin angle. Flip off the bed to read.", fill=MUTED, font=fonts["xs"])

y = y + 490
d.text((48, y), "2   How it works  ·  cut through each hinge, true scale", fill=INK, font=fonts["h2"])
_draw_wrapped(d, "Each bar knuckle carries a cone pin that points into a matching cone socket in the leaf. The angle is the overhang from vertical on the pin's underside and on the socket's ceiling, the same way your overhang test measures it. Every hinge keeps the exact gap that worked on v3.2's 0.15 side: 0.15 mm on the knuckle ends and cone tip, and 0.21 mm straight up and down between pin and socket.",
              fonts["s"], MUTED, 48, y + 26, 1510, leading=20)
yc = y + 96; ch = 470; gw = (1520 - 3 * 12) / 4
for i, a in enumerate(V.ALPHA):
    x = 40 + i * (gw + 12)
    _round_rect(d, (x, yc, x + gw, yc + ch), 12, fill=CARD, outline=RULE, width=1)
    _paste_fit(cv, img(f"section_{a:.0f}.png"), (x + 6, yc + 6, x + gw - 6, yc + ch - 6), bg=CARD)

y = yc + ch + 16
d.text((48, y), "3   Why the 75° pin is thinner, and why the gap stays 0.21 mm up and down", fill=INK, font=fonts["h2"])
_round_rect(d, (40, y + 32, 1560, y + 236), 14, fill=CARD, outline=RULE, width=1)
txt = [
    "Thinner: a 75° cone only narrows 0.27 mm per mm of depth (a 45° cone narrows 1 mm). So a Ø4.0 pin still ends in a Ø2.9 tip at 2.0 mm deep, about the Ø3.0 tip of the 45° pin you already know holds and swings. Ø4.0 is the smallest pin that keeps that tip.",
    "Strong enough: the pin lies flat, so its layers run along its length and bending pulls along the lines, not between layers. A Ø4 pin is fully solid at 4 walls, and its 12.6 mm² root takes roughly 300 N in shear. Leaves only need a few newtons.",
    "Same fit: 0.15 mm square to a 45° cone gave 0.21 mm of air straight up and down, just over one 0.2 mm layer. A steeper cone at 0.15 mm square gets less than one layer up and down (0.155 mm at 75°), so the pin layers would land on the socket layers and weld. v4 keeps 0.21 mm up and down on every cone (0.17 / 0.19 / 0.21 mm square at 55 / 65 / 75°) and 0.15 mm everywhere else, so only the angle changes.",
]
yy = y + 44
for t in txt:
    d.ellipse([60, yy + 6, 72, yy + 18], fill=INK)
    yy = _draw_wrapped(d, t, fonts["s"], INK, 86, yy, 1450, leading=20) + 10
y = y + 252
d.text((48, y), "4   Step by step", fill=INK, font=fonts["h2"])
steps = [("1", "Print the plate", f"P1P: the .gcode.3mf (about {SL['P1P']['time']}, {SL['P1P']['grams']:.0f} g). U1: the plain .gcode (about {SL['U1']['time']}, {SL['U1']['grams']:.0f} g). Supports off."),
         ("2", "Watch the 75° hinge", "It has Orca's slow 'overhang wall' moves on the pin and socket (65° too). That is normal; there is no support."),
         ("3", "Break each leaf free", "Let it cool. Hold the bar, lift each leaf gently. Note: swings free, needs a push, needs a snap, or fused."),
         ("4", "Swing it", "Lift each leaf past 90° and back a few times. Feel for grinding, a stiff spot or a click."),
         ("5", "Feel the play", "Wiggle each leaf up and down and along the bar. Wobble: none, slight or a lot."),
         ("6", "Try to break the 75°", "Once it swings, bend that leaf firmly up and down a few times. Does the thinner pin hold?")]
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
rep = ["For each leaf (45 / 55 / 65 / 75): broke free easily, needed a push, needed force, or fused, and wobble none, slight or a lot.",
       "Did the 75° pin survive firm bending? Any droop or stringing on the pin undersides or socket ceilings?",
       "Which printer you used, and the steepest angle that still swings as well as the 45°."]
yy = y + 14
for line in rep:
    d.ellipse([60, yy + 5, 72, yy + 17], fill=INK)
    yy = _draw_wrapped(d, line, fonts["s"], INK, 86, yy, 1450, leading=18) + 8
print("end", yy, "H", H)
out = os.path.join(HERE, "Pin_test_v4_instructions.png")
cv.save(out); cv.save(os.path.splitext(out)[0] + ".pdf", "PDF", resolution=150)
print("wrote", out)
