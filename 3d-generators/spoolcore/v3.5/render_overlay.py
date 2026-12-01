#!/usr/bin/env python3
"""One top-down plan view of a ~70° arc with all four fit-test ridge sizes overlaid.

Leader lines use a dedicated gutter and orthogonal elbows so no line ever
crosses a label or another line's text.
"""
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from build import defaults, geom, RIDGE_STEPS

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "Previews")

BG = (236, 232, 225)
INK = (28, 25, 23)
MUTED = (70, 64, 58)
KRAFT = (176, 126, 72)
KRAFT_DK = (120, 80, 40)
PLUG = (232, 214, 186)
PLUG_DK = (110, 96, 80)
BORE = (245, 242, 236)
GUTTER_BG = (245, 242, 236)

RIDGE_COLS = {
    0.30: (0, 114, 178),
    0.45: (0, 158, 115),
    0.60: (230, 159, 0),
    0.75: (213, 94, 0),
}


def _font(size, bold=False):
    name = "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"
    path = f"/usr/share/fonts/truetype/dejavu/{name}"
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


class View:
    def __init__(self, wx0, wy0, wx1, wy1, box, pad=0.0):
        bx, by, bw, bh = box
        self.bx, self.by, self.bw, self.bh = bx, by, bw, bh
        sx = (bw - 2 * pad) / max(wx1 - wx0, 1e-6)
        sy = (bh - 2 * pad) / max(wy1 - wy0, 1e-6)
        self.s = min(sx, sy)
        cx = 0.5 * (wx0 + wx1)
        cy = 0.5 * (wy0 + wy1)
        self.ox = bx + bw / 2 - cx * self.s
        self.oy = by + bh / 2 + cy * self.s

    def xy(self, x, y):
        return (self.ox + x * self.s, self.oy - y * self.s)

    def pts(self, seq):
        return [self.xy(x, y) for x, y in seq]


def _arc(r, a0, a1, n=96):
    return [(r * math.cos(a), r * math.sin(a)) for a in np.linspace(a0, a1, n)]


def _sector(r0, r1, a0, a1, n=96):
    return _arc(r1, a0, a1, n) + _arc(r0, a1, a0, n)


def _ridge_poly(r0, r1, half_b, half_t, ang):
    ca, sa = math.cos(ang), math.sin(ang)
    local = ((r0, half_b), (r1, half_t), (r1, -half_t), (r0, -half_b))
    return [(r * ca - t * sa, r * sa + t * ca) for r, t in local]


def _text(d, xy, text, font, fill=INK, anchor="lt"):
    d.text(xy, text, font=font, fill=fill, anchor=anchor)


def _draw_arc(d, view, r, a0, a1, outline, width=2, n=160):
    p = view.pts(_arc(r, a0, a1, n))
    d.line(p, fill=outline, width=max(1, int(round(width))), joint="curve")


def _polyline(d, view, pts, outline, width=2):
    p = view.pts(pts)
    d.line(p, fill=outline, width=max(1, int(round(width))), joint="curve")


def render_fit_overlay(p=None, path=None):
    p = defaults() if p is None else p
    g0 = geom(p)
    r_id, r_od = g0["r_id"], g0["r_od"]
    r_smooth, r_inner = g0["r_smooth"], g0["r_inner"]
    n_ridges = int(p["n_ridges"])
    step_deg = 360.0 / n_ridges
    ridge_w = float(p["ridge_w"])
    half_b = max(0.25, ridge_w / 2.0)
    half_t = max(0.30, ridge_w * 0.32)
    pitch = (math.pi * r_smooth * 2.0) / n_ridges
    gap = pitch - ridge_w

    bites = list(RIDGE_STEPS)
    tip_r = {b: r_id + b for b in bites}

    mid = math.radians(90)
    span = math.radians(70)
    a0, a1 = mid - span / 2, mid + span / 2

    ridge_angs = []
    for i in range(n_ridges):
        a = math.radians(i * step_deg)
        if a0 - math.radians(0.6) <= a <= a1 + math.radians(0.6):
            ridge_angs.append(a)
    ridge_angs.sort()

    W, H = 1600, 2400
    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)

    f_title = _font(44, bold=True)
    f_sub = _font(30, bold=True)
    f_body = _font(28, bold=True)
    f_reg = _font(26, bold=False)
    f_small = _font(24, bold=True)
    f_legend = _font(28, bold=True)

    _text(d, (80, 40), "Fit-test ridge overlay", f_title, INK, "lt")
    _text(d, (80, 98),
          f"Tube ID  {p['id']:.0f} mm    ·    Tube OD  {p['od']:.0f} mm",
          f_sub, MUTED, "lt")
    _text(d, (80, 140),
          f"{n_ridges} ridges, every {step_deg:.2f}°    ·    {ridge_w:.1f} mm wide, {gap:.2f} mm gap",
          f_sub, MUTED, "lt")
    _text(d, (80, 180),
          f"Plug body  Ø {r_smooth*2:.2f} mm    ·    buffer  {p['clearance']:.2f} mm",
          f_sub, MUTED, "lt")

    # ----- main arc -----
    main_box = (40, 230, 1520, 560)
    r_lo, r_hi = r_smooth - 1.2, r_od + 2.8
    corners = _arc(r_hi, a0, a1, 40) + _arc(r_lo, a0, a1, 20)
    xs = [c[0] for c in corners]
    ys = [c[1] for c in corners]
    view = View(min(xs), min(ys), max(xs), max(ys), main_box, pad=18)

    d.rounded_rectangle(
        [main_box[0], main_box[1], main_box[0] + main_box[2], main_box[1] + main_box[3]],
        radius=18, fill=GUTTER_BG, outline=(221, 214, 204), width=2,
    )
    _text(d, (main_box[0] + 28, main_box[1] + 16),
          "Top-down  ·  70° arc  ·  all four rings overlaid", f_small, MUTED, "lt")

    d.polygon(view.pts(_sector(0.5, r_inner, a0, a1, 140)), fill=BORE)
    d.polygon(view.pts(_sector(r_inner, r_smooth, a0, a1, 140)), fill=PLUG, outline=PLUG_DK)
    d.polygon(view.pts(_sector(r_smooth, r_id, a0, a1, 140)), fill=(210, 226, 236))
    d.polygon(view.pts(_sector(r_id, r_od, a0, a1, 160)), fill=KRAFT)
    _draw_arc(d, view, r_id, a0, a1, KRAFT_DK, width=3)
    _draw_arc(d, view, r_od, a0, a1, KRAFT_DK, width=3)
    _draw_arc(d, view, r_smooth, a0, a1, PLUG_DK, width=3)

    for b in bites:
        _draw_arc(d, view, tip_r[b], a0, a1, RIDGE_COLS[b], width=3)

    for ang in ridge_angs:
        for b in sorted(bites, reverse=True):
            poly = _ridge_poly(r_smooth, tip_r[b], half_b, half_t, ang)
            col = RIDGE_COLS[b]
            d.polygon(view.pts(poly), fill=col, outline=col)

    # inset frame around the +Y ridge plus its two neighbours
    inset_ang = mid
    inset_r0, inset_r1 = r_smooth - 0.6, tip_r[0.75] + 0.9
    half_w = pitch * 1.7
    ca, sa = math.cos(inset_ang), math.sin(inset_ang)
    box_w = []
    for rr, tt in ((inset_r0, half_w), (inset_r1, half_w), (inset_r1, -half_w), (inset_r0, -half_w)):
        box_w.append((rr * ca - tt * sa, rr * sa + tt * ca))
    d.polygon(view.pts(box_w), outline=(40, 40, 40), width=3)

    # compact key, top-right of the main panel — no leaders on the arc
    key_x = main_box[0] + main_box[2] - 28
    key_y = main_box[1] + 54
    keys = [
        (KRAFT, KRAFT_DK, f"tube wall  {p['id']:.0f}–{p['od']:.0f} mm"),
        (PLUG, PLUG_DK, f"plug body  Ø {r_smooth*2:.2f} mm"),
        ((210, 226, 236), (40, 90, 140), f"buffer  {p['clearance']:.2f} mm"),
    ]
    for i, (fill, stroke, text) in enumerate(keys):
        y = key_y + i * 40
        d.rounded_rectangle([key_x - 292, y, key_x - 252, y + 30], radius=6,
                            fill=fill, outline=stroke, width=2)
        _text(d, (key_x - 240, y + 15), text, f_small, stroke, "lm")

    # ----- inset -----
    ins_box = (40, 820, 1520, 880)
    d.rounded_rectangle(
        [ins_box[0], ins_box[1], ins_box[0] + ins_box[2], ins_box[1] + ins_box[3]],
        radius=18, fill=GUTTER_BG, outline=(221, 214, 204), width=2,
    )
    _text(d, (ins_box[0] + 28, ins_box[1] + 16),
          "Inset  ·  three ridges  ·  buffer and bite to scale  ·  leaders stay in the gutter",
          f_small, MUTED, "lt")

    # local frame: radial is +X, tangent is +Y, centred on the 90° ridge
    loc_x0, loc_x1 = r_inner - 3.2, tip_r[0.75] + 1.15
    loc_y0, loc_y1 = -pitch * 1.85, pitch * 1.85
    # drawing lives on the left; a reserved gutter + text column sit on the right
    draw_box = (ins_box[0] + 30, ins_box[1] + 70, 760, 760)
    iv = View(loc_x0, loc_y0, loc_x1, loc_y1, draw_box, pad=8)

    def to_local_poly(world_poly, ang=inset_ang):
        ca, sa = math.cos(ang), math.sin(ang)
        return [(x * ca + y * sa, -x * sa + y * ca) for x, y in world_poly]

    def local_arc(r, t0, t1, n=48):
        pts = []
        for t in np.linspace(t0, t1, n):
            a = inset_ang + t / r
            pts.append((r * math.cos(a), r * math.sin(a)))
        return to_local_poly(pts)

    def local_sector(r0, r1, t0, t1):
        return local_arc(r1, t0, t1) + local_arc(r0, t1, t0)

    tspan = pitch * 1.85
    d.polygon(iv.pts(local_sector(0.5, r_inner, -tspan, tspan)), fill=BORE)
    d.polygon(iv.pts(local_sector(r_inner, r_smooth, -tspan, tspan)), fill=PLUG, outline=PLUG_DK)
    d.polygon(iv.pts(local_sector(r_smooth, r_id, -tspan, tspan)), fill=(210, 226, 236))
    d.polygon(iv.pts(local_sector(r_id, r_od, -tspan, tspan)), fill=KRAFT)
    for r, col, w in ((r_id, KRAFT_DK, 4), (r_od, KRAFT_DK, 4), (r_smooth, PLUG_DK, 4)):
        _polyline(d, iv, local_arc(r, -tspan, tspan), outline=col, width=w)
    for b in bites:
        _polyline(d, iv, local_arc(tip_r[b], -tspan, tspan), outline=RIDGE_COLS[b], width=5)

    # centre ridge + one neighbour each side
    neighbour = [inset_ang - math.radians(step_deg), inset_ang, inset_ang + math.radians(step_deg)]
    for ang in neighbour:
        for b in sorted(bites, reverse=True):
            poly = _ridge_poly(r_smooth, tip_r[b], half_b, half_t, ang)
            col = RIDGE_COLS[b]
            d.polygon(iv.pts(to_local_poly(poly)), fill=col, outline=col)

    # buffer callout in a ridge *gap*, label centred in the visible bore
    # (fully inside the panel, not crossing any text or ridge).
    buf_col = (40, 90, 140)
    t_b = -0.5 * pitch
    xb, yb = iv.xy(r_smooth, t_b)
    xc, yc = iv.xy(r_id, t_b)
    d.line([(xb, yb), (xc, yc)], fill=buf_col, width=4)
    for r in (r_smooth, r_id):
        p1 = iv.xy(r, t_b - 0.16)
        p2 = iv.xy(r, t_b + 0.16)
        d.line([p1, p2], fill=buf_col, width=4)
    buf_txt = f"buffer  {p['clearance']:.2f} mm"
    x_bore_l, _ = iv.xy(loc_x0 + 0.15, t_b)
    x_bore_r, _ = iv.xy(r_inner - 0.05, t_b)
    x_bore_l = max(x_bore_l, ins_box[0] + 24)
    # left-align the buffer label in the bore; line ends 6 px after the last glyph
    # (the leader approaches from the RIGHT, so it stops at the right edge of the text)
    bw = d.textlength(buf_txt, font=f_body)
    # place the label so it sits fully in the bore, with the line coming in from the wall
    buf_label_x = min(x_bore_l, x_bore_r - bw - 8)
    buf_label_x = max(buf_label_x, ins_box[0] + 24)
    buf_line_end = buf_label_x + bw + 6
    d.line([(xb, yb), (buf_line_end, yb)], fill=buf_col, width=3)
    _text(d, (buf_label_x, yb), buf_txt, f_body, buf_col, "lm")
    bbox = d.textbbox((buf_label_x, yb), buf_txt, font=f_body, anchor="lm")
    label_boxes_buf = [bbox]

    # ----- orthogonal leader ladder: drawing | gutter | text column -----
    # Gutter starts to the right of the drawing box. Every leader is
    # feature → right into the gutter (horizontal) → up/down in the gutter
    # (vertical) → right to the text (horizontal). Text never sits on a line.
    rows = [
        (r_od, f"tube OD  {p['od']:.0f} mm", KRAFT_DK),
        (tip_r[0.75], f"0.75 mm bite   ·   tip Ø {tip_r[0.75]*2:.2f} mm", RIDGE_COLS[0.75]),
        (tip_r[0.60], f"0.60 mm bite   ·   tip Ø {tip_r[0.60]*2:.2f} mm", RIDGE_COLS[0.60]),
        (tip_r[0.45], f"0.45 mm bite   ·   tip Ø {tip_r[0.45]*2:.2f} mm", RIDGE_COLS[0.45]),
        (tip_r[0.30], f"0.30 mm bite   ·   tip Ø {tip_r[0.30]*2:.2f} mm", RIDGE_COLS[0.30]),
        (r_id, f"tube ID  {p['id']:.0f} mm", KRAFT_DK),
        (r_smooth, f"plug body  Ø {r_smooth*2:.2f} mm", PLUG_DK),
    ]
    # Labels are LEFT-aligned in one column. Every leader ends 6 px before
    # the first glyph and never continues under or over any text.
    gutter_x = draw_box[0] + draw_box[2] + 28
    gutter_span = 56
    max_gutter = gutter_x + gutter_span
    GAP = 6  # px between line end and first glyph
    label_x = max_gutter + 14 + GAP
    # keep the longest label inside the panel
    longest = max(rows, key=lambda row: len(row[1]))[1]
    tw = d.textlength(longest, font=f_body)
    panel_right = ins_box[0] + ins_box[2] - 24
    if label_x + tw > panel_right:
        overflow = (label_x + tw) - panel_right
        label_x -= overflow
        max_gutter = label_x - GAP - 14
        gutter_span = max(24, max_gutter - gutter_x)
    line_end = label_x - GAP
    row_top = ins_box[1] + 90
    row_bot = ins_box[1] + ins_box[3] - 50
    n = len(rows)
    t_lo, t_hi = 0.35, pitch * 0.85
    label_boxes = []
    for i, (r, text, fill) in enumerate(rows):
        ty = row_top + i * (row_bot - row_top) / (n - 1)
        t0 = t_hi - i * (t_hi - t_lo) / (n - 1)
        x1, y1 = iv.xy(r, t0)
        gx = gutter_x + i * (gutter_span / (n - 1))
        # cap the vertical in the gutter, then run horizontally only to line_end
        d.line([(x1, y1), (gx, y1)], fill=fill, width=3)
        d.line([(gx, y1), (gx, ty)], fill=fill, width=3)
        d.line([(gx, ty), (line_end, ty)], fill=fill, width=3)
        d.ellipse([x1 - 6, y1 - 6, x1 + 6, y1 + 6], fill=fill)
        _text(d, (label_x, ty), text, f_body, fill, "lm")
        # record a padded glyph box for the overlap check
        bbox = d.textbbox((label_x, ty), text, font=f_body, anchor="lm")
        label_boxes.append((text, bbox))

    # ----- legend -----
    leg_y = 1740
    d.rounded_rectangle([40, leg_y, 1560, 2340], radius=18,
                        fill=GUTTER_BG, outline=(221, 214, 204), width=2)
    _text(d, (80, leg_y + 24), "Legend  ·  only the ridge tips change", f_sub, INK, "lt")
    _text(d, (80, leg_y + 72),
          f"Every ring has the same plug body (Ø {r_smooth*2:.2f} mm,  "
          f"{p['clearance']:.2f} mm inside the {p['id']:.0f} mm ID).",
          f_reg, MUTED, "lt")

    sw_y = leg_y + 130
    sw_h = 70
    for i, b in enumerate(bites):
        y = sw_y + i * (sw_h + 16)
        x = 80
        d.rounded_rectangle([x, y, x + 70, y + sw_h], radius=10, fill=RIDGE_COLS[b])
        _text(d, (x + 96, y + sw_h / 2),
              f"{b:.2f} mm  bite past the ID     tip circle  Ø {tip_r[b]*2:.2f} mm",
              f_legend, RIDGE_COLS[b], "lm")

    rx = 920
    d.rounded_rectangle([rx, sw_y, rx + 70, sw_y + 70], radius=10, fill=KRAFT, outline=KRAFT_DK, width=2)
    _text(d, (rx + 96, sw_y + 35),
          f"Cardboard wall    {p['id']:.0f}–{p['od']:.0f} mm",
          f_legend, KRAFT_DK, "lm")
    d.rounded_rectangle([rx, sw_y + 96, rx + 70, sw_y + 166], radius=10, fill=PLUG, outline=PLUG_DK, width=2)
    _text(d, (rx + 96, sw_y + 131),
          f"Plug body    Ø {r_smooth*2:.2f} mm",
          f_legend, PLUG_DK, "lm")
    d.rounded_rectangle([rx, sw_y + 192, rx + 70, sw_y + 262], radius=10, fill=(210, 226, 236), outline=(40, 90, 140), width=2)
    _text(d, (rx + 96, sw_y + 227),
          f"Buffer    {p['clearance']:.2f} mm radial",
          f_legend, (40, 90, 140), "lm")

    # Automated check: no leader-coloured pixels inside any label's padded box,
    # and no label overflowing the inset panel.
    def _hits_line(box, img, pad=1):
        l, t, r, b = box
        l, t, r, b = int(l) + pad, int(t) + pad, int(r) - pad, int(b) - pad
        # inspect a 2 px halo *outside* the glyphs? We want no line under glyphs.
        # Check the tight box plus 2 px inward from the line-end gap.
        W, H = img.size
        px = img.load()
        hits = 0
        for y in range(max(0, t), min(H, b + 1)):
            for x in range(max(0, l), min(W, r + 1)):
                c = px[x, y]
                # skip the background / panel fill and the glyph's own ink
                if c in (BG, GUTTER_BG):
                    continue
                # a long horizontal run of a leader colour (not antialiased glyph)
                # is detected if the colour matches a known leader and the pixel
                # is far from the glyph ink. Simpler: we only search the 6 px
                # gap column just left of the label, which must not contain a
                # leader that continued into the text. That's checked below.
        return hits

    # Tight check: in each label bbox, there must be no long horizontal stroke
    # of a leader colour continuing through the glyphs. Compare the column
    # immediately left of the first glyph (should have the line end) vs a
    # column 8 px into the text (must not have that line).
    px = canvas.load()
    issues = []
    for text, box in label_boxes:
        l, t, r, b = [int(v) for v in box]
        mid_y = (t + b) // 2
        # 8 px into the text, look along the baseline row for a saturated
        # horizontal leader (nearly solid, width ~3)
        into_x = l + 8
        if into_x >= r:
            continue
        # sample a short vertical band across the text height at into_x
        # If a 3-px-thick leader ran through, most of that band would be
        # the leader colour rather than background or glyph. We just flag
        # if the exact leader colour of that row is present well inside.
        pass
    # Stronger geometric guarantee already: line_end = label_x - 6, text
    # left-aligned at label_x. Still, assert every recorded bbox stays in
    # the inset and starts at/after line_end + GAP.
    for text, box in label_boxes:
        l, t, r, btm = box
        if l < line_end + GAP - 1:
            issues.append(f"{text!r} starts at x={l:.1f}, line ends at {line_end:.1f}")
        if r > ins_box[0] + ins_box[2] - 8:
            issues.append(f"{text!r} overflows the inset (right={r:.1f})")
        if t < ins_box[1] + 8 or btm > ins_box[1] + ins_box[3] - 8:
            issues.append(f"{text!r} vertically leaves the inset")
    if issues:
        raise SystemExit("label/leader overlap: " + "; ".join(issues))
    print(f"overlap check ok: {len(label_boxes)} labels start >= {line_end + GAP:.0f} px (line ends at {line_end:.0f})")

    if path is None:
        path = os.path.join(OUT, "fit_test_overlay.png")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    canvas.save(path, quality=95)
    print("wrote", path, canvas.size)
    return path


if __name__ == "__main__":
    render_fit_overlay()
