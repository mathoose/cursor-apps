#!/usr/bin/env python3
"""v3 renders: profile with callouts, plus U1 and P1P by-object build plates."""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import trimesh

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from render_core import render, rot
from build import (
    ANGLES, WIDTH, STEM_X, JUT, TOP_T, VISUAL_GAP, TEXT_CAP, CAP_EM,
    make_piece, chamfer_rise, to_tm, piece_profile, glyph_points_bed,
    _glyph_polys_local, piece_height, base_height,
)

OUT = os.path.join(HERE, "Previews")
os.makedirs(OUT, exist_ok=True)

PAPER = (246, 245, 242)
INK = (28, 32, 38)
MUTED = (90, 96, 106)
RULE = (200, 196, 188)
BED = (214, 208, 196)
BED_LINE = (170, 164, 152)
WHITE = (255, 255, 255)
FONT_PATH = "/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf"

PALETTE = {
    45: (92, 150, 126),
    50: (140, 166, 108),
    55: (206, 176, 96),
    60: (214, 140, 78),
    65: (196, 102, 78),
    70: (176, 76, 78),
}

import json as _json
_POS = _json.load(open(os.path.join(HERE, "slice", "plate_positions.json")))
PLATE_XY_U1 = {int(k): tuple(v) for k, v in _POS["u1"].items()}
PLATE_XY_P1P = {int(k): tuple(v) for k, v in _POS["p1p"].items()}
BED_U1 = 270.0
BED_P1P = 256.0
PRINT_ORDER = {ang: i + 1 for i, ang in enumerate(ANGLES)}
H_MAX = max(piece_height(a) for a in ANGLES)


def font(size, weight=560):
    try:
        f = ImageFont.truetype(FONT_PATH, size)
        if hasattr(f, "set_variation_by_axes"):
            try:
                f.set_variation_by_axes([14, weight])
            except Exception:
                pass
        return f
    except Exception:
        return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", size)


def tm(m):
    t = to_tm(m)
    t.fix_normals()
    return t


def load_pieces():
    out = {}
    for ang in ANGLES:
        mesh, z_start, h = make_piece(ang)
        out[ang] = (tm(mesh), z_start, h)
    return out


def crop_pad(im, pad=28, bg=PAPER):
    a = np.array(im)
    ink = np.any(np.abs(a.astype(int) - np.array(bg)[None, None, :]) > 8, axis=2)
    ys, xs = np.where(ink)
    if len(xs) == 0:
        return im
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, a.shape[1] - 1)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, a.shape[0] - 1)
    return im.crop((x0, y0, x1 + 1, y1 + 1))


def wrap_text(draw, text, font_, max_w):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if draw.textbbox((0, 0), trial, font=font_)[2] <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def caption_bar(im, title, sub, width=None):
    if width is None:
        width = im.width
    if im.width != width:
        h = int(round(im.height * width / im.width))
        im = im.resize((width, h), Image.Resampling.LANCZOS)
    dprobe = ImageDraw.Draw(im)
    fs, ss = font(28, 650), font(16, 430)
    lines = wrap_text(dprobe, sub, ss, width - 100) if sub else []
    bar = 96 + 24 * max(len(lines) - 1, 0)
    if not sub:
        bar = 78
    canvas = Image.new("RGB", (width, im.height + bar), PAPER)
    canvas.paste(im, (0, 0))
    d = ImageDraw.Draw(canvas)
    d.text((36, im.height + 18), title, font=fs, fill=INK)
    y = im.height + 56
    for line in lines:
        d.text((36, y), line, font=ss, fill=MUTED)
        y += 22
    return canvas


def project_pts(pts, az, el, center, scale, W, H):
    """scale and W,H must be in the same pixel space as the image being annotated."""
    right, up, cam = rot(az, el)
    P = np.stack([(pts - center) @ right, (pts - center) @ up, (pts - center) @ cam], 1)
    X = P[:, 0] * scale + W / 2
    Y = H / 2 - P[:, 1] * scale
    return np.column_stack((X, Y))


def camera_scale(meshes, az, el, center, w, h, ss, margin=0.88):
    """Return the scale render() will use at supersample resolution, and the final
    (downsampled) scale for annotating the saved image."""
    right, up, cam = rot(az, el)
    V = np.vstack([m.vertices if hasattr(m, "vertices") else m[0].vertices for m in meshes])
    P = np.stack([(V - center) @ right, (V - center) @ up, (V - center) @ cam], 1)
    ptx, pty = max(float(np.ptp(P[:, 0])), 1e-6), max(float(np.ptp(P[:, 1])), 1e-6)
    scale_ss = margin * min((w * ss) / ptx, (h * ss) / pty)
    return scale_ss, scale_ss / ss


# ---------------------------------------------------------------------- hero
def render_hero(pieces):
    gap = 10.0
    dx = STEM_X + JUT + gap
    parts = []
    for i, ang in enumerate(ANGLES):
        mesh = pieces[ang][0].copy()
        mesh.apply_translation((i * dx, 0, 0))
        parts.append((mesh, PALETTE[ang]))
    span = 6 * (STEM_X + JUT) + 5 * gap
    center = np.array([span / 2, WIDTH / 2, H_MAX / 2], float)
    az, el, size, ss, aspect = -38, 24, 1800, 2, 16 / 9
    w, h = size, int(size / aspect)
    raw = os.path.join(OUT, "_hero_raw.png")
    render(parts, raw, az=az, el=el, size=size, ss=ss, center=center,
           bg=PAPER, aspect=aspect)
    im = crop_pad(Image.open(raw).convert("RGB"), 48)

    # Color-coded legend row under the models, not projected (survives crop).
    legend_h = 64
    row = Image.new("RGB", (im.width, im.height + legend_h), PAPER)
    row.paste(im, (0, 0))
    d = ImageDraw.Draw(row)
    f = font(22, 640)
    labels = [f"{ang}°" for ang in ANGLES]
    widths = [d.textbbox((0, 0), t, font=f)[2] for t in labels]
    total = sum(widths) + 36 * (len(labels) - 1)
    x = (im.width - total) / 2
    y = im.height + 18
    for ang, t, tw in zip(ANGLES, labels, widths):
        # swatch
        d.rounded_rectangle([x - 22, y + 2, x - 6, y + 18], radius=3, fill=PALETTE[ang])
        d.text((x, y), t, font=f, fill=INK)
        x += tw + 36

    out = caption_bar(
        row,
        "Overhang chamfer test v3  —  45° to 70°, common 6.8 mm base",
        "The post below the ledge is half as tall as v1. Ledges still jut 9 mm. 45° is the usual safe FDM limit; 70° is a flatter, harder overhang.",
        width=1600,
    )
    fn = os.path.join(OUT, "overhang_test_v3_hero.png")
    out.save(fn)
    print("wrote", fn, out.size)
    return fn


# ---------------------------------------------------------------------- profile (2D explainer)
def _readable_glyph_polys(s, cap):
    """Glyph contours as they read after the part is flipped off the plate.
    text_on_bed X-mirrors; a 180° flip around X then makes them readable."""
    polys, adv = _glyph_polys_local(s, cap)
    # Do NOT X-mirror here — this is the readable (post-flip) view.
    return polys, adv


def _draw_bed_face(draw, x, y, w_px, h_px, ang, cap_px=28):
    """Top view of the stem bed face with a readable engraved number."""
    col = PALETTE[ang]
    face = tuple(int(c * 0.92 + 255 * 0.08) for c in col)
    inset_col = tuple(max(0, int(c * 0.55)) for c in col)
    draw.rounded_rectangle([x, y, x + w_px, y + h_px], radius=6, fill=face, outline=col, width=2)
    # Draw glyphs centered, readable.
    label = f"{int(ang)}"
    polys, adv = _readable_glyph_polys(label, TEXT_CAP)
    if not polys:
        return
    allp = np.vstack(polys)
    lo, hi = allp.min(0), allp.max(0)
    src_w, src_h = max(hi[0] - lo[0], 1e-6), max(hi[1] - lo[1], 1e-6)
    # Fit inside the face with margin
    margin = 0.18 * min(w_px, h_px)
    sc = min((w_px - 2 * margin) / src_w, (h_px - 2 * margin) / src_h)
    mid = 0.5 * (lo + hi)
    cx, cy = x + w_px / 2, y + h_px / 2
    for p in polys:
        q = (p - mid) * sc
        # screen y is down, glyph y is up
        pts = [(cx + px, cy - py) for px, py in q]
        if len(pts) >= 3:
            draw.polygon(pts, fill=inset_col)


def render_profile(pieces):
    """Crisp side-elevation explainer with angle arcs, dimensions, and bed-face labels."""
    W, H = 2000, 1280
    im = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(im)

    # Layout: profiles in a row, sitting on a baseline
    mm = 9.0  # px per mm  (18.2 mm * 9 = 164 px tall)
    gap = 28
    piece_w = (STEM_X + JUT) * mm
    total_w = 6 * piece_w + 5 * gap
    x0 = (W - total_w) / 2
    # leave room above for 9 mm dim, below for bed faces + captions
    baseline = 430

    f_ang = font(28, 680)
    f_dim = font(16, 500)
    f_body = font(18, 450)
    f_title = font(26, 650)
    f_small = font(15, 430)

    # "from vertical" sits next to the 45° dashed reference, after the profiles are drawn
    from_vertical_anchor = None

    for i, ang in enumerate(ANGLES):
        poly, z_start, h = piece_profile(ang)
        ox = x0 + i * (piece_w + gap)
        # map mm profile (x right, z up) to pixels (x right, y down)
        def xy(pt):
            return (ox + pt[0] * mm, baseline - pt[1] * mm)

        pts = [xy(p) for p in poly]
        col = PALETTE[ang]
        d.polygon(pts, fill=col)
        # crisp outline
        d.line(pts + [pts[0]], fill=INK, width=2, joint="curve")

        # vertical reference at the stem face, from chamfer start upward
        # (stays in the open pocket under the ledge)
        rise = chamfer_rise(ang)
        p_corner = xy([STEM_X, z_start])
        p_vert = xy([STEM_X, z_start + max(rise * 0.92, 3.0)])
        _dashed(d, p_corner, p_vert, INK, width=2, dash=6)

        # Arc must stay inside the air pocket under the ledge.
        arc_r_mm = min(5.4, 0.62 * JUT, 0.72 * rise)
        nseg = 28
        arc = []
        for k in range(nseg + 1):
            a = math.radians(ang) * k / nseg
            arc.append(xy([STEM_X + arc_r_mm * math.sin(a),
                           z_start + arc_r_mm * math.cos(a)]))
        d.line(arc, fill=INK, width=3)

        # Angle label sits above and to the right of the tip, clear of the solid.
        text = f"{ang}°"
        bb = d.textbbox((0, 0), text, font=f_ang)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        tip = xy([STEM_X + JUT, h])
        lx = tip[0] + 10
        ly = tip[1] - th - 2
        d.text((lx, ly), text, font=f_ang, fill=INK)
        # a short leader from the tip corner toward the label
        d.line([(tip[0] + 2, tip[1] - 2), (lx - 3, ly + th * 0.7)], fill=MUTED, width=1)

        # 9 mm jut dimension on 45 only, so it never collides with a 70° label
        if ang == 45:
            ydim = baseline - (h + 5.5) * mm
            xa = ox + STEM_X * mm
            xb = ox + (STEM_X + JUT) * mm
            ytop = baseline - h * mm
            d.line([(xa, ytop - 2), (xa, ydim), (xb, ydim), (xb, ytop - 2)], fill=MUTED, width=2)
            t = "9 mm jut"
            bb = d.textbbox((0, 0), t, font=f_dim)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            d.text(((xa + xb) / 2 - tw / 2, ydim - th - 4), t, font=f_dim, fill=MUTED)

        # Overall height, common base, and slimmer back on 45 only
        if ang == 45:
            xh = ox - 16
            yb, yt = baseline, baseline - h * mm
            d.line([(xh + 8, yt), (xh, yt), (xh, yb), (xh + 8, yb)], fill=MUTED, width=2)
            t = f"{h:.1f} mm"
            bb = d.textbbox((0, 0), t, font=f_dim)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            d.text((xh - tw - 6, (yt + yb) / 2 - th / 2), t, font=f_dim, fill=MUTED)
            # base (stem below the chamfer) — same 6.8 mm on every coupon
            y_base = baseline - z_start * mm
            xb2 = ox + STEM_X * mm + 8
            d.line([(ox + STEM_X * mm + 2, baseline), (xb2, baseline),
                    (xb2, y_base), (ox + STEM_X * mm + 2, y_base)], fill=MUTED, width=2)
            # label sits under the 12.8 mm dim so it does not collide with 50°
            # 12.8 mm back depth, just below the bed line
            ystem = baseline + 16
            xa, xb = ox, ox + STEM_X * mm
            d.line([(xa, baseline + 2), (xa, ystem), (xb, ystem), (xb, baseline + 2)], fill=MUTED, width=2)
            t = "12.8 mm back"
            bb = d.textbbox((0, 0), t, font=f_dim)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            d.text(((xa + xb) / 2 - tw / 2, ystem + 2), t, font=f_dim, fill=MUTED)
            t = f"{z_start:.1f} mm base, all six"
            bb = d.textbbox((0, 0), t, font=f_dim)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            d.text((xa, ystem + 2 + th + 2), t, font=f_dim, fill=MUTED)

    # Common base height: short ticks in the gaps so we do not cut through the solids
    y_common = baseline - 6.8 * mm
    for i in range(5):
        gx0 = x0 + (i + 1) * piece_w + i * gap
        d.line([(gx0, y_common), (gx0 + gap, y_common)], fill=RULE, width=1)
    # Bed-face row
    d.line([(80, 575), (W - 80, 575)], fill=RULE, width=1)
    face_note = "Bed-face labels  ·  debossed, X-mirrored on the print so they read after you flip the part off the plate. Shown here the readable way."
    d.text((80, 590), face_note, font=f_small, fill=MUTED)

    face_w, face_h = 128, 200  # 12.8 × 20 mm aspect
    face_h = int(face_w / (STEM_X / WIDTH))
    row_w = 6 * face_w + 5 * 36
    fx0 = (W - row_w) / 2
    fy = 630
    for i, ang in enumerate(ANGLES):
        fx = fx0 + i * (face_w + 36)
        _draw_bed_face(d, fx, fy, face_w, face_h, ang)
        cap = f"{ang}"
        bb = d.textbbox((0, 0), cap, font=f_dim)
        tw = bb[2] - bb[0]
        d.text((fx + face_w / 2 - tw / 2, fy + face_h + 10), cap, font=f_dim, fill=PALETTE[ang])

    # Captions
    title = "v3: every coupon has the same 6.8 mm base. The back of the post is 20% slimmer."
    sub = ("Angle is measured from vertical. The straight post under the ledge is 6.8 mm on all six (the v2 45° value); overall height then follows the angle (18.2 mm at 45° down to 12.5 mm at 70°). "
           "The back of the post is 12.8 mm deep, 20% smaller than v1/v2. The 9 mm ledge is unchanged. 45° is the usual safe chamfer (a 1:1 slope). 70° is only 20° from a flat overhang.")
    d.text((80, 1088), title, font=f_title, fill=INK)
    for j, line in enumerate(wrap_text(d, sub, f_small, W - 160)):
        d.text((80, 1132 + j * 22), line, font=f_small, fill=MUTED)

    fn = os.path.join(OUT, "overhang_test_v3_profile.png")
    im.save(fn)
    print("wrote", fn, im.size)
    return fn


def _dashed(draw, a, b, fill, width=2, dash=8):
    a, b = np.asarray(a, float), np.asarray(b, float)
    vec = b - a
    length = float(np.linalg.norm(vec))
    if length < 1:
        return
    u = vec / length
    n = int(length // (dash * 2)) + 1
    for i in range(n):
        s = a + u * (i * 2 * dash)
        e = a + u * min(i * 2 * dash + dash, length)
        draw.line([tuple(s), tuple(e)], fill=fill, width=width)


# ---------------------------------------------------------------------- build plate
def bed_box(w=BED_U1, t=2.0):
    return trimesh.creation.box(
        extents=(w, w, t),
        transform=trimesh.transformations.translation_matrix((w / 2, w / 2, -t / 2)),
    )


def _bed_frame(w, thick=1.2, height=0.7):
    meshes = []
    specs = [
        ((w, thick, height), (w / 2, thick / 2, height / 2)),
        ((w, thick, height), (w / 2, w - thick / 2, height / 2)),
        ((thick, w, height), (thick / 2, w / 2, height / 2)),
        ((thick, w, height), (w - thick / 2, w / 2, height / 2)),
    ]
    for ext, ctr in specs:
        meshes.append(trimesh.creation.box(
            extents=ext,
            transform=trimesh.transformations.translation_matrix(ctr),
        ))
    return trimesh.util.concatenate(meshes)


def render_plate(pieces, plate_xy, bed_w, tag, title, sub, out_name):
    parts = [(bed_box(bed_w), BED), (_bed_frame(bed_w), BED_LINE)]
    for ang in ANGLES:
        m = pieces[ang][0].copy()
        x, y = plate_xy[ang]
        m.apply_translation((x, y, 0.0))
        parts.append((m, PALETTE[ang]))
    center = np.array([bed_w / 2, bed_w / 2, 8.0], float)
    az, el, size, ss = -58, 46, 1800, 2
    w = h = size
    corners = np.array([
        [0, -18, 0], [bed_w, -18, 0], [bed_w, bed_w + 10, 0], [0, bed_w + 10, 0],
        [0, 0, H_MAX], [bed_w, bed_w, H_MAX],
    ], float)
    right, up, cam = rot(az, el)
    P = np.stack([(corners - center) @ right, (corners - center) @ up, (corners - center) @ cam], 1)
    ptx, pty = max(float(np.ptp(P[:, 0])), 1e-6), max(float(np.ptp(P[:, 1])), 1e-6)
    scale_ss = 0.90 * min((w * ss) / ptx, (h * ss) / pty)
    scale = scale_ss / ss
    raw = os.path.join(OUT, "_plate_raw.png")
    render(parts, raw, az=az, el=el, size=size, ss=ss, center=center,
           scale=scale_ss, bg=PAPER)
    im = Image.open(raw).convert("RGB")
    d = ImageDraw.Draw(im)
    f = font(22, 680)
    f_sm = font(18, 500)

    for ang in ANGLES:
        x, y = plate_xy[ang]
        pt = np.array([[x + STEM_X / 2, y - 12.0, 0.0]])
        px, py = project_pts(pt, az, el, center, scale, w, h)[0]
        order = PRINT_ORDER[ang]
        text = f"{order}  ·  {ang}°"
        bb = d.textbbox((0, 0), text, font=f)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        pad_x, pad_y = 10, 6
        box = [px - tw / 2 - pad_x, py - th / 2 - pad_y,
               px + tw / 2 + pad_x, py + th / 2 + pad_y + 2]
        d.rounded_rectangle(box, radius=11, fill=WHITE, outline=PALETTE[ang], width=3)
        d.text((px - tw / 2, py - th / 2), text, font=f, fill=INK)

    p_tag = project_pts(np.array([[bed_w / 2, bed_w + 8, 0.0]]), az, el, center, scale, w, h)[0]
    bb = d.textbbox((0, 0), tag, font=f_sm)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text((p_tag[0] - tw / 2, p_tag[1] - th / 2), tag, font=f_sm, fill=MUTED)

    im = crop_pad(im, 28)
    out = caption_bar(im, title, sub, width=1600)
    fn = os.path.join(OUT, out_name)
    out.save(fn)
    print("wrote", fn, out.size)
    return fn


def main():
    pieces = load_pieces()
    render_hero(pieces)
    render_profile(pieces)
    render_plate(
        pieces, PLATE_XY_U1, BED_U1,
        "Snapmaker U1    270 × 270 mm",
        "U1 build plate  ·  print by object, 45° first",
        "OrcaSlicer 2.4.2 · Snapmaker U1 0.4 nozzle · Generic PLA · 0.2 mm · supports off. Print order 1→6 (45°–70°), one object at a time. Spaced for 72.5 mm toolhead clearance; tallest is 18.2 mm, under the 27.5 mm rod limit. Send the plain .gcode to the U1.",
        "overhang_test_v3_build_plate_U1.png",
    )
    render_plate(
        pieces, PLATE_XY_P1P, BED_P1P,
        "Bambu Lab P1P    256 × 256 mm",
        "P1P build plate  ·  print by object, 45° first",
        "OrcaSlicer 2.4.2 · Bambu P1P 0.4 nozzle · 0.20 mm Standard · Generic PLA · supports off. Print order 1→6 (45°–70°), one object at a time. Spaced for 68 mm toolhead clearance; tallest is 18.2 mm, under the 34 mm rod limit.",
        "overhang_test_v3_build_plate_P1P.png",
    )
    for fn in os.listdir(OUT):
        if fn.startswith("_"):
            os.remove(os.path.join(OUT, fn))
            print("removed temp", fn)


if __name__ == "__main__":
    main()
