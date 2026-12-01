#!/usr/bin/env python3
"""One-page portrait explainer for the 45 deg cone pin test (ridge-test format:
1600x2400 PNG + 150 DPI PDF, same fonts, cards, section rhythm as the ridge,
dovetail and screw explainers)."""
import json, os, sys, importlib.util
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("sx", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "spoolcore", "screw-test", "render_screw_explainer.py")))
SX = importlib.util.module_from_spec(spec); spec.loader.exec_module(SX)
sys.path.insert(0, HERE)
import build_pin as B
PREV = os.path.join(HERE, "Previews")
SX.PREV = PREV
INK, MUTED, RULE, CARD, BG, W, H = SX.INK, SX.MUTED, SX.RULE, SX.CARD, SX.BG, SX.W, SX.H
A_C, B_C, BAR_T = (32, 118, 130), (118, 82, 160), (138, 104, 52)
_round_rect, _paste_fit, _draw_wrapped, _header, _badge, _load = SX._round_rect, SX._paste_fit, SX._draw_wrapped, SX._header, SX._badge, SX._load

def img(name):
    return Image.open(os.path.join(PREV, name)).convert("RGB")

def main():
    fonts = SX._fonts()
    ver = json.load(open(os.path.join(HERE, "verify.json")))
    sl = json.load(open(os.path.join(PREV, "slices.json")))
    bs = json.load(open(os.path.join(HERE, "bridge_support.json")))
    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)
    RED = (214, 32, 24)
    _header(d, fonts, "Print-in-place pin test explainer",
            "v3.2  ·  45° cone pins in 45° cone sockets  ·  side A 0.20 mm, side B 0.15 mm clearance  ·  cone depth 1.5 / 2.0 / 2.5 / 3.0 mm")

    # ---- 1. What you print
    y = 132
    d.text((48, y), "1   What you print", fill=INK, font=fonts["h2"])
    d.text((48, y + 28), "Print the plate in PLA, 0.2 mm layers, supports off, labels on the bed. One body bar and eight hinge leaves, already assembled: do not auto-arrange.",
           fill=MUTED, font=fonts["s"])
    S1H = 400
    pa = (40, y + 54, 780, y + 54 + S1H)
    _round_rect(d, pa, 14, fill=CARD, outline=RULE, width=1)
    d.text((54, y + 62), "Build plate, top-down  ·  side A at the back, side B at the front  ·  labels on the bed (mirrored)", fill=INK, font=fonts["xs"])
    _paste_fit(canvas, img("build_plate_crop.png"), (50, y + 82, 770, y + 54 + S1H - 8), bg=CARD)
    cards = [
        ("0.20", BAR_T, "label_bar_0.20.png", "Bar, side A: clearance on every A hinge (mm)"),
        ("0.15", BAR_T, "label_bar_0.15.png", "Bar, side B: clearance on every B hinge (mm)"),
        ("1.5", A_C, "label_leaf_1.5.png", "Leaf: the cone pin reaches 1.5 mm into it"),
        ("3.0", A_C, "label_leaf_3.0.png", "Leaf: the cone pin reaches 3.0 mm into it"),
    ]
    lx, ly = 800, y + 54
    lw, lh, lg = 370, 108, 12
    for i, (title, col, fn, line) in enumerate(cards):
        ci, row = i % 2, i // 2
        x = lx + ci * (lw + lg)
        yy = ly + row * (lh + lg)
        _round_rect(d, (x, yy, x + lw, yy + lh), 12, fill=CARD, outline=RULE, width=1)
        _paste_fit(canvas, img(fn), (x + 8, yy + 8, x + 150, yy + lh - 8), bg=CARD)
        d.text((x + 160, yy + 12), title, fill=col, font=fonts["h3"])
        d.text((x + 160, yy + 34), "Flip off the bed to read.", fill=MUTED, font=fonts["xs"])
        _draw_wrapped(d, line, fonts["xs"], INK, x + 160, yy + 52, lw - 170, leading=17)
    pb = (800, ly + 2 * (lh + lg), 1560, y + 54 + S1H)
    _round_rect(d, pb, 14, fill=CARD, outline=RULE, width=1)
    d.text((816, pb[1] + 8), "Same plate in 3D  ·  teal = side A (0.20)  ·  purple = side B (0.15)", fill=MUTED, font=fonts["xs"])
    _paste_fit(canvas, _load("plate.png", pad=12), (pb[0] + 10, pb[1] + 26, pb[2] - 10, pb[3] - 8), bg=CARD)

    # ---- 2. How it works
    y = y + 54 + S1H + 16
    d.text((48, y), "2   How it works  ·  a 45° cone pin inside a 45° cone socket", fill=INK, font=fonts["h2"])
    _draw_wrapped(d,
        "Each leaf is a full 3-knuckle hinge, like the video: the bar's knuckles carry a cone pin on each side, pointing into matching cone sockets in the leaf's knuckle, so the leaf is trapped but swings. The hinge axis lies flat on the bed.",
        fonts["s"], MUTED, 48, y + 26, 1510, leading=20)
    y2 = y + 70
    h2 = 270
    a = (40, y2, 780, y2 + h2); b = (800, y2, 1560, y2 + h2)
    _round_rect(d, a, 14, fill=CARD, outline=RULE, width=1)
    _round_rect(d, b, 14, fill=CARD, outline=RULE, width=1)
    d.text((56, y2 + 8), "One hinge cut level with the pin axis (side A, 3.0 mm cone)", fill=INK, font=fonts["xs"])
    d.text((816, y2 + 8), "Same hinge, true-scale section on the axis  ·  orange = air, 0.20 mm all round", fill=INK, font=fonts["xs"])
    _paste_fit(canvas, _load("cutaway.png", pad=14), (50, y2 + 28, 770, y2 + h2 - 8), bg=CARD)
    _paste_fit(canvas, _load("section_45.png", pad=8), (810, y2 + 28, 1550, y2 + h2 - 8), bg=CARD)

    # ---- 3. How it slices
    y = y2 + h2 + 16
    d.text((48, y), "3   How it slices  ·  layer by layer from the bed (hinge A 3.0 shown, every hinge is the same)", fill=INK, font=fonts["h2"])
    p1, u1 = bs["P1P"], bs["U1"]
    _draw_wrapped(d,
        "Red = the part of a layer that hangs past the layer below (drawn wider so it shows), with the steepest angle from vertical. "
        "Nothing passes 45° except the corner where a knuckle foot meets its bed V-groove (51°); your limit is 75°. "
        f"Orca finds no overhang walls and no supports. Its only \"Bridge\" lines (dark red) are the closing layers over the bed labels: "
        f"{p1['on_plastic_pct']:.0f}% of those lines sit on plastic, and the widest gap under one is {max(p1['max_unsupported_mm'], u1['max_unsupported_mm']):.2f} mm.",
        fonts["s"], MUTED, 48, y + 26, 1510, leading=20)
    yt = y + 92
    th = 252
    gw = (1520 - 5 * 12) / 6
    caps = {0.4: "Bed face. Labels open; 45° V-grooves start at the knuckle gaps.",
            1.6: "Label ceilings close in 0.12 mm steps. Dark red: Orca Bridge lines.",
            3.0: "Knuckle feet narrow; pin flanks grow at 45°.",
            5.0: "Hinge axis: pins sit in the sockets, gap all round.",
            7.6: "Socket ceilings step in over the pins at 45°.",
            9.8: "Knuckle tops. Nothing hangs."}
    for i, L in enumerate(sl["layers"]):
        z = L["z"]
        x = 40 + i * (gw + 12)
        _round_rect(d, (x, yt, x + gw, yt + th), 12, fill=CARD, outline=RULE, width=1)
        d.text((x + 10, yt + 8), f"Layer {round(z / 0.2)}  ·  z {z - 0.2:.1f}–{z:.1f} mm", fill=INK, font=fonts["b"])
        _paste_fit(canvas, img(f"slice_layer_{z:.1f}.png"), (x + 8, yt + 30, x + gw - 8, yt + th - 64), bg=CARD)
        _draw_wrapped(d, caps[z], fonts["xxs"], MUTED, x + 10, yt + th - 60, gw - 20, leading=14)
        dg = L["worst_deg"]
        d.text((x + 10, yt + th - 22), ("steepest: " + (f"{dg:.0f}°" if dg > 0.5 else "none")), fill=RED if dg > 0.5 else MUTED, font=fonts["b"])
    yr = yt + th + 12
    rh = 220
    for k, (fn, title, notes) in enumerate((
            ("slice_side_axis.png", "Cut along the hinge axis",
             ["Grey lines: the 0.2 mm layers.", "Red: every face that points down.", "Pin undersides and socket", "ceilings: 45°.", "Bed V-grooves: 45°.", "No flat ceilings."]),
            ("slice_side_across.png", "Cut across the leaf knuckle",
             ["Knuckle underside: arc, then", "a straight 37° foot to the bed.", "Label pockets on the bed:", "30° roof up to a ridge.", f"Steepest: {sl['side_across_worst_deg']:.0f}°", "(faceting on the 30° roof)."]))):
        x0 = 40 + k * 760
        _round_rect(d, (x0, yr, x0 + 740, yr + rh), 12, fill=CARD, outline=RULE, width=1)
        d.text((x0 + 14, yr + 8), title, fill=INK, font=fonts["b"])
        _paste_fit(canvas, _load(fn, pad=4), (x0 + 10, yr + 30, x0 + 520, yr + rh - 8), bg=CARD)
        yy = yr + 40
        for ln in notes:
            d.text((x0 + 530, yy), ln, fill=RED if ("°" in ln and "Steepest" in ln) else MUTED, font=fonts["xs"]); yy += 20

    # ---- 4. Side by side
    y = yr + rh + 16
    d.text((48, y), "4   Side by side  ·  what changes between the hinges", fill=INK, font=fonts["h2"])
    _draw_wrapped(d,
        "Across the bar only the clearance changes. On a 45° face the gap measured straight up is 1.41× the clearance: 0.28 mm on side A, 0.21 mm on side B, just over one 0.2 mm layer. Side B is the tight end: it shows whether a hinge that tight still breaks free.",
        fonts["s"], MUTED, 48, y + 26, 1510, leading=20)
    yc = y + 70
    ph = 176
    for k, s in enumerate("AB"):
        c = B.CLEAR[s]
        x0 = 40 + k * 760
        _round_rect(d, (x0, yc, x0 + 740, yc + ph), 12, fill=CARD, outline=RULE, width=1)
        col = A_C if s == "A" else B_C
        d.text((x0 + 14, yc + 10), f"Side {s}  ·  bar label {c:.2f}", fill=col, font=fonts["h3"])
        h_ = ver["hinges"][f"{s}4"]; fg = ver["feature_gaps_mm"][f"{s}4"]
        lines = [f"Clearance {c:.2f} mm, square to every face that meets:",
                 f"cone flank {fg['cone_flank_normal']['min']:.2f}, cone tip {fg['cone_tip_axial']['min']:.2f}, knuckle ends {fg['knuckle_end_face_axial']['min']:.2f} mm.",
                 f"Free play: up {h_['free_play_mm']['lift']:.2f} mm  ·  sideways {h_['free_play_mm']['slide+X']:.2f} mm",
                 "Same knuckle, cone and leaf as the other side.",
                 "Only the gap differs."]
        yy = yc + 38
        for ln in lines:
            d.text((x0 + 16, yy), ln, fill=INK if "mm" in ln else MUTED, font=fonts["xs"]); yy += 20
        _paste_fit(canvas, _load(f"gap_{s}_{c:.2f}.png", pad=6), (x0 + 440, yc + 8, x0 + 730, yc + ph - 8), bg=CARD)
    yd = yc + ph + 10
    dh = 132
    gw = (1520 - 3 * 16) / 4
    for i, D in enumerate(B.DEPTHS):
        x = 40 + i * (gw + 16)
        _round_rect(d, (x, yd, x + gw, yd + dh), 12, fill=CARD, outline=RULE, width=1)
        d.text((x + 12, yd + 8), f"Leaf {D:.1f}", fill=INK, font=fonts["h3"])
        tip = 2 * (B.RB - D)
        d.text((x + 12, yd + 30), f"pin reaches {D:.1f} mm in", fill=MUTED, font=fonts["xs"])
        d.text((x + 12, yd + 48), f"tip Ø {tip:.1f} · base Ø 7.0 mm", fill=MUTED, font=fonts["xs"])
        _paste_fit(canvas, _load(f"depth_{D:.1f}.png", pad=4), (x + 220, yd + 6, x + gw - 8, yd + dh - 6), bg=CARD)
        _draw_wrapped(d, ("Shortest grip: easiest to free." if i == 0 else "Longest grip: least wobble." if i == 3 else "In between."),
                      fonts["xxs"], MUTED, x + 12, yd + dh - 40, 200, leading=15)

    # ---- 5. Step by step
    y = yd + dh + 14
    d.text((48, y), "5   Step by step", fill=INK, font=fonts["h2"])
    steps = [
        ("1", "Print the plate", "PLA, 0.2 mm, supports off, labels on the bed. Don't auto-arrange or split it: the leaves are already in the bar's knuckles."),
        ("2", "Flip to read the labels", "Bar number = clearance for that side (0.20 or 0.15 mm). Leaf number = how far the pin reaches into it (mm)."),
        ("3", "Break each leaf free", "Let it cool. Hold the bar, lift each leaf gently. Note: swings free, needs a snap, or fused. No tools first."),
        ("4", "Swing it", "Lift each leaf to at least 90° and back a few times. Feel for grinding, a stiff spot or a click."),
        ("5", "Feel the play", "Wiggle each leaf along the bar and up and down. Wobble: none, slight or a lot."),
        ("6", "Pick a working pin", "The tighter side that still broke free, with the shortest cone that still feels solid."),
    ]
    y4 = y + 32
    col_w, row_h = 496, 88
    for i, (num, title, body) in enumerate(steps):
        col, row = i % 3, i // 3
        x0 = 40 + col * (col_w + 16)
        y0 = y4 + row * (row_h + 8)
        _round_rect(d, (x0, y0, x0 + col_w, y0 + row_h), 12, fill=CARD, outline=RULE, width=1)
        _badge(d, fonts, x0, y0 - 2, num)
        d.text((x0 + 60, y0 + 10), title, fill=INK, font=fonts["b"])
        end = _draw_wrapped(d, body, fonts["xs"], MUTED, x0 + 60, y0 + 32, col_w - 72, leading=17)
        if end > y0 + row_h:
            print("WARNING: step overflow", num, end, y0 + row_h)

    # ---- 6. What to report back
    y = y4 + 2 * (row_h + 8) + 8
    d.text((48, y), "6   What to report back", fill=INK, font=fonts["h2"])
    y += 30
    _round_rect(d, (40, y, 1560, H - 24), 16, fill=CARD, outline=RULE, width=1)
    report = [
        "For each of the 8 leaves (A or B, 1.5 / 2.0 / 2.5 / 3.0): broke free easily, needed force, or fused, and wobble none, slight or a lot.",
        "Which side felt better, 0.20 or 0.15, and whether any 0.15 leaf stayed stuck.",
        "Whether the pin flanks, socket ceilings and label pockets printed clean (no droop or stringing), and which printer you used.",
        "Anything else: labels, first layer, how the plate came off the bed.",
    ]
    yy = y + 12
    for line in report:
        d.ellipse([60, yy + 5, 72, yy + 17], fill=INK)
        _draw_wrapped(d, line, fonts["s"], INK, 86, yy, 1450, leading=18)
        yy += 26
    d.text((60, min(yy + 2, H - 44)), "Send those notes back and the clearance and cone depth can be locked in for real print-in-place hinges.", fill=MUTED, font=fonts["xs"])
    print("report card y", y, "text end", yy + 20, "H", H)
    path = os.path.join(HERE, "PIP_cone_pin_test_v3_explainer.png")
    canvas.save(path, quality=95)
    canvas.convert("RGB").save(os.path.splitext(path)[0] + ".pdf", "PDF", resolution=150)
    print("wrote", path)

if __name__ == "__main__":
    main()
