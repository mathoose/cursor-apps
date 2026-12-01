#!/usr/bin/env python3
"""v6.4: joint-test explainer (PNG+PDF), separate-body STLs, 20 mm border STLs and previews."""
import os, sys, zipfile
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build as B
from render_core import render
from hub_v52_export import INTER, col

ROOT = Path(__file__).resolve().parent
STL = ROOT / "STL"
JDIR = STL / "joint_test_pieces"
BDIR = STL / "border"
PREV = ROOT / "Previews" / "v64"
for p in (JDIR, BDIR, PREV):
    p.mkdir(parents=True, exist_ok=True)

NAVY, SAND, GOLD, FOREST = (40, 70, 110), (210, 180, 140), (210, 160, 50), (40, 110, 80)
PINK, GRAY, TEAL, WALNUT = (180, 90, 110), (140, 140, 148), (50, 130, 130), (120, 82, 54)
SHELF_C, INK, MUTED, PAPER, LINE, ACC = (70, 130, 180), (28, 32, 40), (90, 96, 108), (248, 247, 244), (220, 216, 208), (176, 72, 52)
BG = (245, 245, 248)

def font(size, weight=600):
    f = ImageFont.truetype(INTER, size)
    f.set_variation_by_axes([18 if size < 28 else 32, weight])
    return f

def to_tm(m):
    raw = m.to_mesh()
    return trimesh.Trimesh(vertices=np.asarray(raw.vert_properties)[:, :3],
                           faces=np.asarray(raw.tri_verts), process=False)

import trimesh

def save_stl(m, path):
    t = to_tm(m)
    t.export(str(path))
    print("  stl", path.name, "wt", t.is_watertight, "mm3", round(float(t.volume), 1),
          "bb", np.round(t.bounds, 1).tolist(), flush=True)
    return t

def rend(parts, path, az=-40, el=28, size=1000, center=None, scale=None, bg=BG):
    meshes = [(to_tm(m) if not hasattr(m, "vertices") else m, col(c)) for m, c in parts]
    render(meshes, str(path), az=az, el=el, size=size, ss=2, center=center, scale=scale, bg=bg)
    return Image.open(path).convert("RGB")

def crop_pad(im, pad=16, bg=BG, tol=18):
    a = np.array(im)
    diff = np.abs(a.astype(int) - np.array(bg)[None, None, :]).sum(axis=2)
    mask = diff > tol
    if not mask.any():
        return im
    ys, xs = np.where(mask)
    x0, x1 = max(int(xs.min()) - pad, 0), min(int(xs.max()) + pad, im.width - 1)
    y0, y1 = max(int(ys.min()) - pad, 0), min(int(ys.max()) + pad, im.height - 1)
    return im.crop((x0, y0, x1 + 1, y1 + 1))

def fit_into(im, w, h, bg=PAPER):
    im = im.convert("RGB")
    s = min(w / im.width, h / im.height)
    nw, nh = max(1, int(im.width * s)), max(1, int(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGB", (w, h), bg)
    canvas.paste(im, ((w - nw) // 2, (h - nh) // 2))
    return canvas

def cover_into(im, w, h, cx=0.5, cy=0.5):
    im = im.convert("RGB")
    s = max(w / im.width, h / im.height)
    nw, nh = max(1, int(im.width * s)), max(1, int(im.height * s))
    im = im.resize((nw, nh), Image.LANCZOS)
    x = int(max(0, min(nw - w, nw * cx - w / 2)))
    y = int(max(0, min(nh - h, nh * cy - h / 2)))
    return im.crop((x, y, x + w, y + h))

# ---------------- STLs ----------------
def export_joint_pieces():
    paths = []
    for name, m in B.joint_test_pieces():
        paths.append(save_stl(m, JDIR / f"{name}.stl"))
    zpath = STL / "GridShelf_v64_joint_test_pieces.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(JDIR.glob("*.stl")):
            z.write(p, arcname=f"gridshelf_joint_test_pieces/{p.name}")
        z.writestr("gridshelf_joint_test_pieces/README.txt",
                   "GridShelf joint test — drop-in tabs + bowtie keys (v6.2+).\n"
                   "25 separate pieces, one body each.\n\n"
                   "The number on each piece is the clearance in millimetres:\n"
                   "  0.10  0.15  0.20 (default)  0.25  0.30\n"
                   "FEMALE / MALE are the puzzle-tab pair. KEY L / KEY R / bowtie are the key pair.\n\n"
                   "Print flat, labels up, supports off. Start with the 0.20 pair.\n"
                   "Tabs: drop the male straight down into the female. Do not slide along the seam.\n"
                   "Keys: butt L and R, drop the matching bowtie in from above.\n"
                   "Good: seats by hand with a firm press, comes out without cracking.\n"
                   "Too tight: will not start, or needs tools. Too loose: rattles or falls out.\n"
                   "Report the winning tab clearance and the winning key clearance (they can differ).\n"
                   "Enter that as Joint clr in the designer.\n\n"
                   "This is not the old sliding dovetail test. The current production joint is drop-in.\n")
    print("zip", zpath, zpath.stat().st_size, flush=True)
    return zpath

def export_borders():
    # unique print-oriented library
    save_stl(B.print_orient_corner(B.border_corner()), BDIR / "border_corner.stl")
    for n in range(1, 12):
        save_stl(B.print_orient_straight(B.border_straight(n)), BDIR / f"border_straight_{n}x20.stl")
    # a 10x6 kit zip (print oriented, unique bodies x qty in name)
    zpath = STL / "GridShelf_v64_border_kit_10x6.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        seen = set()
        bom = B.border_kit_bom(10, 6)
        z.writestr("gridshelf_border_10x6/README.txt",
                   "GridShelf 20 mm border kit for a 10x6 (200x120 mm) shelf.\n"
                   "4 corners + 2x straight 8x20 (160 mm) + 2x straight 4x20 (80 mm).\n"
                   "Corners: print as exported (lip top on the bed, peg pointing up). Flip to install.\n"
                   "Straights: print as exported (lying on the outer face, pegs horizontal).\n"
                   "Supports off, labels debossed, never on the bed face.\n"
                   "Assemble: drop the four corners onto the corner holes, then drop the straights.\n"
                   "Pegs share the perimeter holes with legs from below (6+6=12 mm in a 12.7 mm hole).\n"
                   "End joints are the same drop-in tabs as the panels, so a rail from any bed size\n"
                   "joins any other rail or module on the 20 mm grid.\n"
                   "Styled panels that only have corner holes: use the four corners only, or add edge holes.\n")
        z.write(BDIR / "border_corner.stl", arcname="gridshelf_border_10x6/border_corner_x4.stl")
        z.write(BDIR / "border_straight_8x20.stl", arcname="gridshelf_border_10x6/border_straight_8x20_x2.stl")
        z.write(BDIR / "border_straight_4x20.stl", arcname="gridshelf_border_10x6/border_straight_4x20_x2.stl")
        # also include a 1-cell for splits / 3-cell edges
        z.write(BDIR / "border_straight_1x20.stl", arcname="gridshelf_border_10x6/border_straight_1x20.stl")
    print("zip", zpath, zpath.stat().st_size, flush=True)
    return zpath

def flip_to_read(m):
    """180° about Y so the bed face is up and an X-mirrored bed label reads correctly."""
    m = m.mirror((1, 0, 0)).mirror((0, 0, 1))
    b = m.bounding_box()
    return m.translate((-b[0], -b[1], -b[2]))

# ---------------- renders ----------------
CLR_COLORS = {0.10: PINK, 0.15: GOLD, 0.20: FOREST, 0.25: TEAL, 0.30: NAVY}

def render_pieces_overview():
    parts = []
    # Shown flipped (bed face up) so the X-mirrored bed labels are readable.
    # High Y is up in the top-down render, so female sits at the top of the figure.
    pitch_x, pitch_y = 70.0, 54.0
    bw = B.KEY_BAR_W
    for i, clr in enumerate(B.JOINT_CLRS):
        x = i * pitch_x
        parts.append((flip_to_read(B.tab_female_coupon(clr, length=24.0, tab=16.0)).translate((x, 3 * pitch_y, 0)), CLR_COLORS[clr]))
        parts.append((flip_to_read(B.tab_male_coupon(clr, length=24.0, tab=16.0)).translate((x, 2 * pitch_y, 0)), CLR_COLORS[clr]))
        parts.append((flip_to_read(B.key_pocket_bar(clr, "L")).translate((x, pitch_y, 0)), NAVY))
        parts.append((flip_to_read(B.key_pocket_bar(clr, "R")).translate((x + bw + 2, pitch_y, 0)), TEAL))
        k = B.bowtie_key(clr)
        if k is not None:
            parts.append((flip_to_read(k).translate((x + bw + 1, 8, 0)), GOLD))
    im = rend(parts, PREV / "joint_pieces_iso.png", az=-90, el=90, size=1200)
    im = crop_pad(im, 20)
    im.save(PREV / "joint_pieces_iso.png")
    im2 = rend(parts, PREV / "joint_pieces_iso3d.png", az=-40, el=42, size=1200)
    im2 = crop_pad(im2, 20)
    im2.save(PREV / "joint_pieces_iso3d.png")
    return im, im2

def render_tab_steps():
    f = B.tab_female_coupon(0.20)
    m = B.tab_male_coupon(0.20)
    drop = rend([(f, FOREST), (m.translate((-B.COUPON_GRIP, 0, 18)), SAND)],
                PREV / "tab_drop.png", az=-30, el=28, size=900, center=(4, 14, 12), scale=20)
    seated = rend([(f, FOREST), (m.translate((-B.COUPON_GRIP, 0, 0)), SAND)],
                  PREV / "tab_seated.png", az=-30, el=28, size=900, center=(4, 14, 8), scale=20)
    top = rend([(f, FOREST), (m.translate((-B.COUPON_GRIP, 0, 0)), SAND)],
               PREV / "tab_seated_top.png", az=-90, el=90, size=900, center=(4, 14, 6), scale=22)
    return crop_pad(drop), crop_pad(seated), crop_pad(top)

def render_key_steps():
    L = B.key_pocket_bar(0.20, "L")
    R = B.key_pocket_bar(0.20, "R").translate((B.KEY_BAR_W, 0, 0))
    key = B.bowtie_key(0.20, label=False)
    drop = rend([(L, NAVY), (R, TEAL), (key.translate((B.KEY_BAR_W, 14.0, 18)), GOLD)],
                PREV / "key_drop.png", az=-40, el=32, size=900, center=(B.KEY_BAR_W, 14, 12), scale=18)
    seated = rend([(L, NAVY), (R, TEAL), (key.translate((B.KEY_BAR_W, 14.0, 0)), GOLD)],
                  PREV / "key_seated.png", az=-40, el=32, size=900, center=(B.KEY_BAR_W, 14, 8), scale=18)
    return crop_pad(drop), crop_pad(seated)

def _tab_pair_seated(clr):
    f = B.tab_female_coupon(clr, extra_labels=True)
    m = B.tab_male_coupon(clr, extra_labels=True).translate((-B.COUPON_GRIP, 0, 0))
    return f, m

def render_flipped_label_zoom():
    """Close-up of a flipped female coupon, bed face up, so the X-mirrored label is readable."""
    f = flip_to_read(B.tab_female_coupon(0.20))
    im = rend([(f, FOREST)], PREV / "label_bed_flipped_zoom.png",
              az=-30, el=35, size=1100, scale=36)
    im = crop_pad(im, 12)
    im.save(PREV / "label_bed_flipped_zoom.png")
    return im

def render_clearance_callouts():
    imgs = {}
    for clr, rgb in ((0.10, PINK), (0.20, FOREST), (0.30, NAVY)):
        f, m = _tab_pair_seated(clr)
        im = rend([(f, rgb), (m, SAND)], PREV / f"clr_{clr:.2f}_top.png",
                  az=-90, el=90, size=900, center=(2, 14, 6), scale=55)
        imgs[clr] = crop_pad(im, 12)
        imgs[clr].save(PREV / f"clr_{clr:.2f}_top.png")
    return imgs

def _placed_kit(nx, ny, z=None, max_cells=None):
    if z is None:
        z = B.T
    panel = B.panel(nx, ny)
    parts = [(panel.translate((0, 0, 0)), SHELF_C)]
    for p, m in B.border_kit_meshes(nx, ny, max_cells=max_cells, label=True):
        parts.append((m.translate((0, 0, z)), WALNUT))
    return parts

def render_borders():
    p10 = _placed_kit(10, 6)
    iso = rend(p10, PREV / "border_iso_10x6.png", az=-38, el=32, size=1200)
    iso = crop_pad(iso, 18)
    iso.save(PREV / "border_iso_10x6.png")
    # two different module sizes on the same 20 mm grid, 40 mm aisle
    p6 = _placed_kit(6, 4)
    # place 6x4 to the +X of the 10x6, aligned on the grid, 40 mm gap (2 cells)
    shifted = []
    for m, c in p6:
        shifted.append((m.translate((10 * B.PITCH + 40, 0, 0)) if not hasattr(m, "vertices") else m, c))
    # rebuild with translate on manifolds
    parts = _placed_kit(10, 6)
    for m, c in _placed_kit(6, 4):
        parts.append((m.translate((10 * B.PITCH + 40.0, 0.0, 0.0)), c))
    two = rend(parts, PREV / "border_two_modules.png", az=-42, el=28, size=1400)
    two = crop_pad(two, 18)
    two.save(PREV / "border_two_modules.png")
    # chained 4+4 on a 10x6 as if printed on an A1 mini (max 8, but we force 4+4 = 8)
    # split_straight_cells(8, 4) -> [4,4]
    chained = _placed_kit(10, 6, max_cells=4)
    ch = rend(chained, PREV / "border_chained_4plus4.png", az=-38, el=28, size=1200)
    ch = crop_pad(ch, 18)
    ch.save(PREV / "border_chained_4plus4.png")
    # print orientation: corner + 4-cell straight on a ghost bed
    pc = B.print_orient_corner(B.border_corner())
    ps = B.print_orient_straight(B.border_straight(4)).translate((40, 0, 0))
    pr = rend([(pc, WALNUT), (ps, WALNUT)], PREV / "border_print_orient.png",
              az=-40, el=35, size=1000)
    pr = crop_pad(pr, 18)
    pr.save(PREV / "border_print_orient.png")
    return iso, two, ch, pr

# ---------------- explainer page ----------------
W, H = 1654, 2339  # A4 @ 200 dpi, portrait

def wrapped(d, text, box, fnt, fill=INK, leading=None):
    x, y, w, h = box
    if leading is None:
        leading = int(fnt.size * 1.28)
    words = text.split()
    lines, cur = [], ""
    for word in words:
        trial = (cur + " " + word).strip()
        if d.textlength(trial, font=fnt) <= w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    yy = y
    for ln in lines:
        if yy + leading > y + h:
            break
        d.text((x, yy), ln, font=fnt, fill=fill)
        yy += leading
    return yy

def rounded_rect(d, box, r, fill, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)

def compose_explainer(pieces_iso, pieces_3d, tab_drop, tab_seated, tab_top, key_drop, key_seated, clrs, label_zoom=None):
    page = Image.new("RGB", (W, H), PAPER)
    d = ImageDraw.Draw(page)
    # header bar
    d.rectangle((0, 0, W, 132), fill=(36, 42, 52))
    d.text((56, 28), "GridShelf  ·  Joint test", font=font(42, 650), fill=(250, 248, 244))
    d.text((56, 82), "Drop-in puzzle tabs  +  bowtie keys   ·   print these 25 pieces first",
           font=font(20, 500), fill=(210, 205, 196))
    # honesty strip
    rounded_rect(d, (40, 148, W - 40, 220), 12, (255, 244, 230), (220, 170, 110), 1)
    wrapped(d, "This is the current joint-fit test (v6.2+). It is not the old sliding dovetail. "
            "Do not slide the pieces along the seam — every joint drops straight down from above. "
            "The number on each piece is the clearance in millimetres.",
            (56, 158, W - 112, 56), font(18, 500), fill=(90, 60, 30), leading=24)

    # --- what you print ---
    y = 236
    d.text((56, y), "1   What you print  —  25 separate pieces", font=font(24, 650), fill=INK)
    y += 36
    # left: top view of all pieces, right: counts
    ov_h = 500
    left = fit_into(pieces_iso, 980, ov_h, PAPER)
    page.paste(left, (48, y))
    rx, ry = 1060, y
    rounded_rect(d, (rx, ry, W - 48, ry + ov_h), 14, (255, 255, 255), LINE, 1)
    counts = [
        ("5  female tab coupons", "one of each clearance"),
        ("5  male tab coupons", "pair with the same number"),
        ("5  KEY L bars", "left half of a bowtie pocket"),
        ("5  KEY R bars", "right half of a bowtie pocket"),
        ("5  bowtie keys", "drop into the L+R pocket"),
    ]
    cy = ry + 18
    d.text((rx + 20, cy), "Print all 25", font=font(20, 650), fill=INK)
    cy += 32
    for title, sub in counts:
        d.ellipse((rx + 22, cy + 8, rx + 34, cy + 20), fill=ACC)
        d.text((rx + 46, cy), title, font=font(17, 600), fill=INK)
        d.text((rx + 46, cy + 22), sub, font=font(15, 450), fill=MUTED)
        cy += 54
    d.text((rx + 20, ry + 300), "Print flat, supports off.", font=font(15, 500), fill=MUTED)
    d.text((rx + 20, ry + 322), "Labels are on the bed face", font=font(15, 500), fill=MUTED)
    d.text((rx + 20, ry + 344), "(underneath as printed).", font=font(15, 500), fill=MUTED)
    d.text((rx + 20, ry + 366), "Flip a piece to read it.", font=font(15, 500), fill=MUTED)
    d.text((rx + 20, ry + 396), "Start with the 0.20 pair.", font=font(15, 600), fill=INK)
    y = y + 516

    # --- labels ---
    y += 8
    d.text((56, y), "2   What the labels mean", font=font(24, 650), fill=INK)
    y += 34
    box_h = 250
    rounded_rect(d, (48, y, W - 48, y + box_h), 14, (255, 255, 255), LINE, 1)
    bullets = [
        "The number (0.10, 0.15, 0.20, 0.25, 0.30) is the clearance in millimetres on each face of the joint. Smaller = tighter.",
        "FEMALE is the socket. MALE is the tab that drops into it. Only pair pieces that share the same number.",
        "KEY L and KEY R are two bars that butt together. The bowtie key of the same number drops into the pocket they form.",
        "Labels are debossed 0.5 mm into the bed face (the face that prints face-down), X-mirrored, and stay at least 1 mm inside the outline. Flip the piece over to read them.",
    ]
    by = y + 14
    for b in bullets:
        wrapped(d, "•  " + b, (68, by, 920, 52), font(16, 500), fill=INK, leading=21)
        by += 50
    if label_zoom is not None:
        zx, zy, zw, zh = 1020, y + 10, 580, box_h - 44
        pic = fit_into(label_zoom, zw, zh - 22, (245, 245, 248))
        page.paste(pic, (zx, zy))
        d.text((zx, zy + zh - 18), "Flipped: bed face up, label reads.", font=font(13, 600), fill=INK)

    # --- steps ---
    y += box_h + 18
    d.text((56, y), "3   How to test the slide-lock  (it is a drop-in lock)", font=font(24, 650), fill=INK)
    y += 32
    # four image tiles + steps
    tiles = [
        (tab_drop, "A  Insert — tabs", "Stand the FEMALE on the table. Lower the MALE of the same number straight down into the socket. Do not slide along the seam."),
        (tab_seated, "B  Seat — tabs", "A good pair drops in by hand with a firm press and sits flush. Lift it back out without tools or cracks."),
        (key_drop, "C  Insert — keys", "Butt KEY L and KEY R of the same number end to end so the pockets make a bowtie. Drop the matching key in from above."),
        (key_seated, "D  Seat — keys", "The key should drop in and sit flush, then lift out cleanly. Tab and key clearances can be different — test both."),
    ]
    tw, th = 370, 260
    gap = 18
    x0 = 48
    for i, (im, title, body) in enumerate(tiles):
        x = x0 + i * (tw + gap)
        rounded_rect(d, (x, y, x + tw, y + 430), 14, (255, 255, 255), LINE, 1)
        pic = fit_into(im, tw - 16, th - 8, (245, 245, 248))
        page.paste(pic, (x + 8, y + 8))
        d.text((x + 14, y + th + 8), title, font=font(16, 650), fill=INK)
        wrapped(d, body, (x + 14, y + th + 36, tw - 28, 120), font(14, 500), fill=(50, 54, 62), leading=20)

    y += 450
    # good / tight / loose + callouts
    d.text((56, y), "4   What good, too tight, and too loose look like", font=font(24, 650), fill=INK)
    y += 32
    # three verdict cards + three zoom callouts
    verdicts = [
        ((46, 120, 72), "Good", "Starts by hand, needs a firm press to seat flush, and pulls out without cracking or tools. This is the clearance to use."),
        ((176, 72, 52), "Too tight", "Will not start, or only starts with a mallet or twisting. Do not force it. Try the next larger number (more clearance)."),
        ((40, 90, 130), "Too loose", "Drops in with no resistance, rattles, or falls out under its own weight. Try the next smaller number."),
    ]
    vw = 380
    for i, (color, title, body) in enumerate(verdicts):
        x = 48 + i * (vw + 18)
        rounded_rect(d, (x, y, x + vw, y + 150), 14, (255, 255, 255), LINE, 1)
        d.rectangle((x, y, x + 10, y + 150), fill=color)
        d.text((x + 24, y + 12), title, font=font(20, 650), fill=color)
        wrapped(d, body, (x + 24, y + 44, vw - 40, 96), font(15, 500), fill=INK, leading=21)

    y += 166
    # zoomed clearance callouts — no leader lines at all
    d.text((56, y), "What changes between variants   (same joint, different gap)", font=font(18, 650), fill=INK)
    y += 28
    cw = 500
    captions = {
        0.10: "0.10 mm — tightest. Use only if 0.15 still feels loose.",
        0.20: "0.20 mm — the default. Start here.",
        0.30: "0.30 mm — loosest. Use if 0.25 still binds.",
    }
    for i, clr in enumerate((0.10, 0.20, 0.30)):
        x = 48 + i * (cw + 18)
        rounded_rect(d, (x, y, x + cw, y + 248), 14, (255, 255, 255), LINE, 1)
        pic = cover_into(clrs[clr], cw - 16, 196, cx=0.42, cy=0.5)
        page.paste(pic, (x + 8, y + 8))
        d.text((x + 14, y + 210), captions[clr], font=font(14, 600), fill=INK)

    y += 262
    # report back
    rounded_rect(d, (48, y, W - 48, H - 36), 16, (36, 42, 52), None, 0)
    d.text((68, y + 16), "5   What to report back", font=font(22, 650), fill=(250, 248, 244))
    report = ("Write down the winning tab clearance and the winning key clearance (they can differ). "
              "Enter that value as Joint clr in the GridShelf designer before you print a full shelf. "
              "Please also note your printer, filament (PLA, PETG, …), and layer height. "
              "This test is on Google Drive and in the designer; it is not yet on the public library table page.")
    wrapped(d, report, (68, y + 52, W - 136, 120), font(16, 500), fill=(230, 226, 220), leading=24)

    out_png = PREV / "GridShelf_v64_joint_test_explainer.png"
    out_pdf = PREV / "GridShelf_v64_joint_test_explainer.pdf"
    page = page.convert("RGB")
    page.save(out_png, "PNG", optimize=True, compress_level=9)
    # multi-page-safe single-page PDF
    page.save(out_pdf, "PDF", resolution=200.0, title="GridShelf joint test")
    print("explainer", out_png, out_png.stat().st_size, "pdf", out_pdf.stat().st_size, flush=True)
    return out_png, out_pdf

def main():
    print("=== joint STLs ===", flush=True)
    jzip = export_joint_pieces()
    print("=== border STLs ===", flush=True)
    bzip = export_borders()
    print("=== joint renders ===", flush=True)
    pieces_iso, pieces_3d = render_pieces_overview()
    tab_drop, tab_seated, tab_top = render_tab_steps()
    key_drop, key_seated = render_key_steps()
    clrs = render_clearance_callouts()
    label_zoom = render_flipped_label_zoom()
    print("=== border renders ===", flush=True)
    iso, two, ch, pr = render_borders()
    print("=== compose explainer ===", flush=True)
    png, pdf = compose_explainer(pieces_iso, pieces_3d, tab_drop, tab_seated, tab_top, key_drop, key_seated, clrs, label_zoom)
    print("DONE", png, pdf, jzip, bzip, flush=True)

if __name__ == "__main__":
    main()
