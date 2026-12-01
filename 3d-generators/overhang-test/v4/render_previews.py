#!/usr/bin/env python3
"""v4 renders: close-up profile with callouts, plus U1 and P1P by-object build plates."""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import trimesh

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from render_core import render, rot
from build import (
    ANGLES, U1_ANGLES, P1P_ANGLES, WIDTH, STEM_X, JUT, TOP_T, VISUAL_GAP,
    TEXT_CAP, LETTER_CAP, LETTER_GAP, CAP_EM,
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
    65: (206, 176, 96),
    70: (214, 140, 78),
    75: (196, 102, 78),
    80: (176, 76, 78),
    82: (156, 60, 88),
    84: (132, 48, 92),
}

import json as _json
_POS = _json.load(open(os.path.join(HERE, "slice", "plate_positions.json")))
PLATE_XY_U1 = {int(k): tuple(v) for k, v in _POS["u1"].items()}
PLATE_XY_P1P = {int(k): tuple(v) for k, v in _POS["p1p"].items()}
BED_U1 = 270.0
BED_P1P = 256.0
PRINT_ORDER_U1 = {ang: i + 1 for i, ang in enumerate(U1_ANGLES)}
PRINT_ORDER_P1P = {ang: i + 1 for i, ang in enumerate(P1P_ANGLES)}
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


def load_pieces(letter, angles=None):
    out = {}
    for ang in (angles or ANGLES):
        mesh, z_start, h = make_piece(ang, letter)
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
        "Overhang chamfer test v4  —  65° to 84°, same 6.8 mm base",
        "Steeper follow-up after v3 passed 45–70° on the P1P. The 9 mm ledge and 6.8 mm base are unchanged. 84° is only 6° from a flat overhang. S = Snapmaker, B = Bambu.",
        width=1600,
    )
    fn = os.path.join(OUT, "overhang_test_v4_hero.png")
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


def _draw_bed_face(draw, x, y, w_px, h_px, ang, letter):
    """Top view of the stem bed face with a readable engraved number and S/B."""
    col = PALETTE[ang]
    face = tuple(int(c * 0.92 + 255 * 0.08) for c in col)
    inset_col = tuple(max(0, int(c * 0.55)) for c in col)
    draw.rounded_rectangle([x, y, x + w_px, y + h_px], radius=6, fill=face, outline=col, width=2)

    n_polys, _ = _readable_glyph_polys(f"{int(ang)}", TEXT_CAP)
    l_polys, _ = _readable_glyph_polys(letter, LETTER_CAP)
    if not n_polys or not l_polys:
        return

    def _center(polys):
        allp = np.vstack(polys)
        mid = 0.5 * (allp.min(0) + allp.max(0))
        return [p - mid for p in polys], allp.max(0) - allp.min(0)

    n_polys, nsz = _center(n_polys)
    l_polys, lsz = _center(l_polys)
    # Letter sits beside the number along face Y (glyph +Y), matching the print.
    l_shift = 0.5 * nsz[1] + LETTER_GAP + 0.5 * lsz[1]
    l_polys = [p + np.array([0.0, l_shift]) for p in l_polys]
    allp = np.vstack(n_polys + l_polys)
    lo, hi = allp.min(0), allp.max(0)
    src_w, src_h = max(hi[0] - lo[0], 1e-6), max(hi[1] - lo[1], 1e-6)
    margin = 0.14 * min(w_px, h_px)
    sc = min((w_px - 2 * margin) / src_w, (h_px - 2 * margin) / src_h)
    mid = 0.5 * (lo + hi)
    cx, cy = x + w_px / 2, y + h_px / 2
    for poly in n_polys + l_polys:
        q = (poly - mid) * sc
        pts = [(cx + px, cy - py) for px, py in q]
        if len(pts) >= 3:
            draw.polygon(pts, fill=inset_col)


def render_profile(pieces):
    """Close-up side elevation: what each number means, plus S/B bed-face labels."""
    W, H = 2000, 1280
    im = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(im)

    mm = 12.0  # closer than v3 so the shallow 80–84° ledges are readable
    gap = 28
    piece_w = (STEM_X + JUT) * mm
    total_w = 6 * piece_w + 5 * gap
    x0 = (W - total_w) / 2
    baseline = 390

    f_ang = font(28, 680)
    f_dim = font(16, 500)
    f_title = font(26, 650)
    f_small = font(15, 430)

    for i, ang in enumerate(ANGLES):
        poly, z_start, h = piece_profile(ang)
        ox = x0 + i * (piece_w + gap)

        def xy(pt, _ox=ox):
            return (_ox + pt[0] * mm, baseline - pt[1] * mm)

        pts = [xy(p) for p in poly]
        col = PALETTE[ang]
        d.polygon(pts, fill=col)
        d.line(pts + [pts[0]], fill=INK, width=2, joint="curve")

        rise = chamfer_rise(ang)
        p_corner = xy([STEM_X, z_start])
        # Keep the dashed vertical inside the air pocket (rise is tiny at 84°).
        p_vert = xy([STEM_X, z_start + rise * 0.92])
        _dashed(d, p_corner, p_vert, INK, width=2, dash=5)

        arc_r_mm = min(5.4, 0.62 * JUT, 0.72 * rise)
        nseg = 28
        arc = []
        for k in range(nseg + 1):
            a = math.radians(ang) * k / nseg
            arc.append(xy([STEM_X + arc_r_mm * math.sin(a),
                           z_start + arc_r_mm * math.cos(a)]))
        d.line(arc, fill=INK, width=3)

        text = f"{ang}°"
        bb = d.textbbox((0, 0), text, font=f_ang)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        tip = xy([STEM_X + JUT, h])
        lx = tip[0] + 8
        ly = tip[1] - th - 2
        d.text((lx, ly), text, font=f_ang, fill=INK)
        d.line([(tip[0] + 2, tip[1] - 2), (lx - 3, ly + th * 0.7)], fill=MUTED, width=1)

        if ang == 65:
            ydim = baseline - (h + 4.2) * mm
            xa = ox + STEM_X * mm
            xb = ox + (STEM_X + JUT) * mm
            ytop = baseline - h * mm
            d.line([(xa, ytop - 2), (xa, ydim), (xb, ydim), (xb, ytop - 2)], fill=MUTED, width=2)
            t = "9 mm jut"
            bb = d.textbbox((0, 0), t, font=f_dim)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            d.text(((xa + xb) / 2 - tw / 2, ydim - th - 4), t, font=f_dim, fill=MUTED)

            xh = ox - 16
            yb, yt = baseline, baseline - h * mm
            d.line([(xh + 8, yt), (xh, yt), (xh, yb), (xh + 8, yb)], fill=MUTED, width=2)
            t = f"{h:.1f} mm"
            bb = d.textbbox((0, 0), t, font=f_dim)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            d.text((xh - tw - 6, (yt + yb) / 2 - th / 2), t, font=f_dim, fill=MUTED)

            y_base = baseline - z_start * mm
            xb2 = ox + STEM_X * mm + 8
            d.line([(ox + STEM_X * mm + 2, baseline), (xb2, baseline),
                    (xb2, y_base), (ox + STEM_X * mm + 2, y_base)], fill=MUTED, width=2)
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

        if ang == 84:
            # Leader from the shallow underside, text below so it does not hit the 84° label.
            under = xy([STEM_X + JUT * 0.55, z_start + rise * 0.5])
            tx = ox + 8
            ty = baseline + 20
            d.line([under, (under[0], ty - 2)], fill=MUTED, width=1)
            t = f"{rise:.2f} mm rise  ·  6° from flat"
            bb = d.textbbox((0, 0), t, font=f_dim)
            tw, th = bb[2] - bb[0], bb[3] - bb[1]
            # right-align to the 84 piece
            d.text((ox + piece_w - tw, ty), t, font=f_dim, fill=MUTED)

    y_common = baseline - 6.8 * mm
    for i in range(5):
        gx0 = x0 + (i + 1) * piece_w + i * gap
        d.line([(gx0, y_common), (gx0 + gap, y_common)], fill=RULE, width=1)

    d.line([(80, 520), (W - 80, 520)], fill=RULE, width=1)
    face_note = (
        "The engraved number is the angle from vertical (90° would be a flat overhang). "
        "S = Snapmaker, B = Bambu. Debossed and X-mirrored so they read after you flip the part off the plate."
    )
    d.text((80, 534), face_note, font=f_small, fill=MUTED)

    face_w = 108
    face_h = int(face_w / (STEM_X / WIDTH))
    face_gap = 28

    def _face_row(angles, letter, fy, heading, fx0):
        d.text((80, fy - 22), heading, font=f_dim, fill=MUTED)
        for i, ang in enumerate(angles):
            fx = fx0 + i * (face_w + face_gap)
            _draw_bed_face(d, fx, fy, face_w, face_h, ang, letter)
            cap = f"{ang} {letter}"
            bb = d.textbbox((0, 0), cap, font=f_dim)
            tw = bb[2] - bb[0]
            d.text((fx + face_w / 2 - tw / 2, fy + face_h + 8), cap, font=f_dim, fill=PALETTE[ang])

    s_row_w = len(U1_ANGLES) * face_w + (len(U1_ANGLES) - 1) * face_gap
    fx0_s = (W - s_row_w) / 2
    # Align Bambu 75–84 under the matching Snapmaker faces
    fx0_b = fx0_s + 2 * (face_w + face_gap)
    _face_row(U1_ANGLES, "S", 580, "Snapmaker U1  ·  S", fx0_s)
    _face_row(P1P_ANGLES, "B", 580 + face_h + 48, "Bambu P1P  ·  B", fx0_b)

    title = "The number is the angle from vertical. S is Snapmaker, B is Bambu."
    sub = (
        "Same geometry as v3: 6.8 mm base on every coupon, 12.8 mm back, 9 mm ledge, 2.4 mm top. "
        "Overall height follows the angle — 13.4 mm at 65° down to 10.1 mm at 84°. "
        "At 84° the underside rises only 0.95 mm over that 9 mm ledge, so it is just 6° from a flat overhang. The jut was not shortened."
    )
    d.text((80, 1088), title, font=f_title, fill=INK)
    for j, line in enumerate(wrap_text(d, sub, f_small, W - 160)):
        d.text((80, 1132 + j * 22), line, font=f_small, fill=MUTED)

    fn = os.path.join(OUT, "overhang_test_v4_closeup.png")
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


def render_plate(pieces, plate_xy, bed_w, angles, print_order, tag, title, sub, out_name):
    parts = [(bed_box(bed_w), BED), (_bed_frame(bed_w), BED_LINE)]
    for ang in angles:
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

    for ang in angles:
        x, y = plate_xy[ang]
        pt = np.array([[x + STEM_X / 2, y - 12.0, 0.0]])
        px, py = project_pts(pt, az, el, center, scale, w, h)[0]
        order = print_order[ang]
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
    pieces_s = load_pieces("S", U1_ANGLES)
    pieces_b = load_pieces("B", P1P_ANGLES)
    render_hero(pieces_s)
    render_profile(pieces_s)
    render_plate(
        pieces_s, PLATE_XY_U1, BED_U1, U1_ANGLES, PRINT_ORDER_U1,
        "Snapmaker U1    270 × 270 mm",
        "U1 build plate  ·  print by object, 65° first",
        "OrcaSlicer 2.4.2 · Snapmaker U1 0.4 nozzle · Generic PLA · 0.2 mm · supports off. Print order 1→6 (65°, 70°, 75°, 80°, 82°, 84°), one object at a time. Each post is marked S. Spaced for 72.5 mm toolhead clearance; tallest is 13.4 mm, under the 27.5 mm rod limit. Send the plain .gcode to the U1.",
        "overhang_test_v4_S_U1_build_plate.png",
    )
    render_plate(
        pieces_b, PLATE_XY_P1P, BED_P1P, P1P_ANGLES, PRINT_ORDER_P1P,
        "Bambu Lab P1P    256 × 256 mm",
        "P1P build plate  ·  print by object, 75° first",
        "OrcaSlicer 2.4.2 · Bambu P1P 0.4 nozzle · 0.20 mm Standard · Generic PLA · supports off. Print order 1→4 (75°, 80°, 82°, 84°), one object at a time. Each post is marked B. Spaced for 68 mm toolhead clearance; tallest is 11.6 mm, under the 34 mm rod limit.",
        "overhang_test_v4_B_P1P_build_plate.png",
    )
    for fn in os.listdir(OUT):
        if fn.startswith("_"):
            os.remove(os.path.join(OUT, fn))
            print("removed temp", fn)


if __name__ == "__main__":
    main()
