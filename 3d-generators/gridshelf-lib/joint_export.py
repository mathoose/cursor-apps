"""Export sliding-joint test, 400x280 cabinet panels, Warren truss x4, and renders."""
import os, json, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

import build as B
from manifold3d import Manifold
import concepts_v42 as C
from render_core import render, rot
from check_overhang import mesh_check, layer_check

ROOT = Path(__file__).resolve().parent
STL = ROOT / "STL"
PREV = ROOT / "Previews"
CAB = STL / "cabinet_400x280"
JOINT_PREV = PREV / "joint"
WARREN_PREV = PREV / "warren"
for p in (CAB, JOINT_PREV, WARREN_PREV):
    p.mkdir(parents=True, exist_ok=True)

INTER = "/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf"
def font(size, weight=600):
    f = ImageFont.truetype(INTER, size)
    f.set_variation_by_axes([18, weight])
    return f

BG = (244, 245, 248)
INFO = {}

def save(m, path, info=INFO):
    path = str(path)
    t = B.save(m, path, info)
    print("  wrote", path, "wt", t.is_watertight, "mm3", round(t.volume, 1))
    return t

# ------------------------------------------------------------------ STLs
def export_stls():
    print("=== slide test ===")
    save(B.slide_test_plate(), STL / "slide_test_plate.stl")
    for clr in B.JOINT_CLRS:
        save(B.slide_male_coupon(clr), STL / f"slide_male_{clr:.2f}.stl")
        save(B.slide_female_coupon(clr), STL / f"slide_female_{clr:.2f}.stl")

    print("=== 400x280 cabinet panels (P1P 2x2 of 10x7) ===")
    plan = B.plan_cabinet(400, 280, 400, n_shelves=2, bed_name="P1P")
    for t in plan["tiles"]:
        m = B.panel(t["nx"], t["ny"], hole=plan["hole"],
                    joints=t["joints"], joint_clr=plan["joint_clr"],
                    open_ends=t["open_ends"])
        save(m, CAB / f"{t['name']}.stl")
    # also a default 2-tier leg plate? skip — designer will export. Save suggested legs as singles + x4.
    d = B.FIT[B.FIT_DEFAULT]
    h = plan["legs"]["base_h"]
    save(B.lying(B.leg(h, d, base=True)), STL / f"leg_base_{h}.stl")
    save(B.union([B.lying(B.leg(h, d, base=True)).translate((0, j * 22, 0)) for j in range(4)]),
         STL / f"plate_base_{h}_x4.stl")
    h2 = plan["legs"]["standard_h"][0]
    save(B.lying(B.leg(h2, d)), STL / f"leg_{h2}.stl")
    save(B.union([B.lying(B.leg(h2, d)).translate((0, j * 22, 0)) for j in range(4)]),
         STL / f"plate_legs_{h2}_x4.stl")
    (CAB / "plan.json").write_text(json.dumps({k: v for k, v in plan.items()}, indent=2))
    print("plan written")

    print("=== Warren truss 100 mm x4 ===")
    legs = [B.lying(C.concept_warren()).translate((0, j * 22.0, 0)) for j in range(4)]
    save(B.union(legs), STL / "plate_warren_truss_100_x4.stl")
    save(B.lying(C.concept_warren()), STL / "leg_warren_truss_100.stl")
    return plan

# ------------------------------------------------------------------ renders
CABB = (30, 30, 32)
SHELF_COLS = [
    np.array([70, 130, 190], float),
    np.array([40, 150, 130], float),
    np.array([200, 120, 50], float),
    np.array([160, 70, 90], float),
]
LEG_COL = np.array([200, 110, 50], float)
BASE_COL = np.array([180, 130, 60], float)

def ghost_box(w=400, d=280, h=400, t=1.2):
    """12 edge sticks of a ghost cabinet."""
    parts = []
    def stick(a, b):
        a, b = np.array(a, float), np.array(b, float)
        mid = 0.5 * (a + b); L = np.linalg.norm(b - a) + 0.2
        # axis-aligned only
        if abs(b[0]-a[0]) > 0.1:
            c = Manifold.cube((L, t, t), True).translate((mid[0], mid[1], mid[2]))
        elif abs(b[1]-a[1]) > 0.1:
            c = Manifold.cube((t, L, t), True).translate((mid[0], mid[1], mid[2]))
        else:
            c = Manifold.cube((t, t, L), True).translate((mid[0], mid[1], mid[2]))
        return c
    # 8 corners
    xs, ys, zs = [0, w], [0, d], [0, h]
    # 12 edges
    for y in ys:
        for z in zs:
            parts.append(stick((0, y, z), (w, y, z)))
    for x in xs:
        for z in zs:
            parts.append(stick((x, 0, z), (x, d, z)))
    for x in xs:
        for y in ys:
            parts.append(stick((x, y, 0), (x, y, h)))
    return [(B.union(parts), np.array(CABB, float))]

def floor_plane(w=400, d=280, z=0):
    return Manifold.cube((w, d, 1.0), False).translate((0, 0, z - 1.0))

def assemble_shelf(plan, z=0, explode=(0, 0)):
    parts = []
    for i, t in enumerate(plan["tiles"]):
        m = B.panel(t["nx"], t["ny"], hole=plan["hole"],
                    joints=t["joints"], joint_clr=plan["joint_clr"],
                    open_ends=t["open_ends"])
        ex = explode[0] * (1 if t["ix"] else -1) if explode[0] else 0
        ey = explode[1] * (1 if t["iy"] else -1) if explode[1] else 0
        # iy=0 is front (y=0); explode front toward -Y, back toward +Y
        if explode[1]:
            ey = explode[1] * (1 if t["iy"] else -1)
        m = m.translate((t["ox"] + ex, t["oy"] + ey, z))
        parts.append((m, SHELF_COLS[i % 4]))
    return parts

def stack_assembly(plan):
    """2-tier stack on base legs, inside 400x400x280 cabinet, origin at cabinet corner
    with 10 mm side clearance."""
    offx = (400 - plan["W"]) / 2
    offy = (280 - plan["D"]) / 2
    h0 = plan["legs"]["base_h"]
    h1 = plan["legs"]["standard_h"][0]
    T = B.T
    parts = []
    # floor
    parts.append((floor_plane(400, 280, 0), np.array([200, 198, 190], float)))
    # shelves
    for k, z in enumerate((h0, h0 + T + h1)):
        for m, c in assemble_shelf(plan, z=z):
            parts.append((m.translate((offx, offy, 0)), c))
    # legs: 4 corners of each 180x140 bay, plus mid if useful. Use holes that exist.
    # Each 10x7 tile: holes skip last col if E male, first if W female, last row if N male, first if S female.
    # Place a standard/base leg at the 4 corners of the 380x260 that still have holes,
    # and one mid per edge. Corner holes:
    # Front-left tile (0,0): holes i=0..8, j=0..5 (skip i=9 E, j=6 N)
    # A corner at (0.5, 0.5)*20 is good; near the seam use i=8, j=5.
    dlt = B.FIT[B.FIT_DEFAULT]
    def hole_ok(gx, gy):
        # global cell indices 0..18, 0..12; missing seam col 9 and seam row 6
        return gx not in (9,) and gy not in (6,)
    positions = []
    for gx in (0, 4, 8, 10, 14, 18):
        for gy in (0, 3, 5, 7, 9, 12):
            if hole_ok(gx, gy):
                # keep a reasonable subset: edges
                if gx in (0, 8, 10, 18) or gy in (0, 5, 7, 12):
                    positions.append((gx, gy))
    # unique
    positions = sorted(set(positions))
    for gx, gy in positions:
        x = offx + (gx + 0.5) * B.PITCH
        y = offy + (gy + 0.5) * B.PITCH
        parts.append((B.leg(h0, dlt, base=True).translate((x, y, 0)), BASE_COL))
        parts.append((B.leg(h1, dlt).translate((x, y, h0 + T - B.PEG_LEN)), LEG_COL))
    parts += [(m.translate((0, 0, 0)), c) for m, c in ghost_box(400, 280, 400)]
    return parts, positions

def _col(rgb):
    rgb = np.array(rgb, float)
    def f(m):
        return np.tile([rgb], (len(m.faces), 1)).astype(float)
    return f

def render_parts(parts, path, az=-48, el=18, size=1400, center=None, scale=None, ss=2):
    if center is None:
        center = np.array([200.0, 140.0, 200.0])
    if scale is None:
        scale = (size * 2 * 0.88) / 520.0
    meshes = []
    for m, c in parts:
        tm = m if hasattr(m, "vertices") else B.to_tm(m)
        meshes.append((tm, _col(c)))
    render(meshes, str(path), az=az, el=el, size=size, ss=ss, center=center, scale=scale, bg=BG)
    print("  render", path)
    return Image.open(path).convert("RGB")

def label_dims(im, size=1400):
    """400 / 280 / 400 labels around the cabinet, same camera as kitchen layouts."""
    PAD = 110
    canvas = Image.new("RGB", (im.width + 2 * PAD, im.height + 2 * PAD), BG)
    canvas.paste(im, (PAD, PAD))
    az, el, ss = -48, 18, 2
    center = np.array([200.0, 140.0, 200.0])
    scale = (size * 2 * 0.88) / 520.0
    S = size * ss
    right, up, cam = rot(az, el)
    def project(pts):
        P = np.stack([(pts - center) @ right, (pts - center) @ up, (pts - center) @ cam], 1)
        X = P[:, 0] * scale + S / 2
        Y = S / 2 - P[:, 1] * scale
        return np.column_stack([X / ss + PAD, Y / ss + PAD])
    w, d, h = 400, 280, 400
    corners = np.array([[0,0,0],[w,0,0],[w,d,0],[0,d,0],[0,0,h],[w,0,h],[w,d,h],[0,d,h]], float)
    pix = project(corners)
    DIM = (50, 50, 58)
    d = ImageDraw.Draw(canvas)
    def dim(p0, p1, off, text, extra=(0, 0)):
        p0, p1 = np.array(p0, float), np.array(p1, float)
        off = np.array(off, float)
        a, b = p0 + off, p1 + off
        d.line([tuple(a), tuple(b)], fill=DIM, width=3)
        n = off / (np.linalg.norm(off) + 1e-6)
        for p in (a, b):
            d.line([tuple(p - n * 8), tuple(p + n * 3)], fill=DIM, width=3)
        mid = (a + b) / 2 + np.array(extra, float)
        # rotated if mostly vertical
        lab = Image.new("RGBA", (320, 60), (0, 0, 0, 0))
        ld = ImageDraw.Draw(lab)
        fb = font(30, 650)
        cx, cy = lab.size[0] // 2, lab.size[1] // 2
        ld.text((cx, cy), text, font=fb, fill=(255, 255, 255, 255), anchor="mm", stroke_width=6, stroke_fill=(255, 255, 255, 255))
        ld.text((cx, cy), text, font=fb, fill=DIM + (255,), anchor="mm")
        angle = 90 if abs(b[0] - a[0]) < abs(b[1] - a[1]) * 0.6 else 0
        if angle:
            lab = lab.rotate(90, expand=True, resample=Image.BICUBIC)
        canvas.paste(lab, (int(mid[0] - lab.width / 2), int(mid[1] - lab.height / 2)), lab)
    dim(pix[0], pix[1], (0, 34), "400 mm wide", (0, 28))
    v = pix[2] - pix[1]
    n = np.array([v[1], -v[0]]); n = n / np.linalg.norm(n)
    if n[1] < 0: n = -n
    dim(pix[1], pix[2], n * 28, "280 mm deep", tuple(n * 18))
    dim(pix[0], pix[4], np.array([-36.0, 0.0]), "400 mm high", (-26, 0))
    return canvas

def compose_card(img, title, notes, path, size=(2000, 1480)):
    W, H = size
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((40, 20), title, fill=(20, 20, 22), font=font(36, 650))
    d.rounded_rectangle([40, 80, W - 40, H - 40], radius=18, fill=(255, 255, 255))
    # fit image
    arr = np.asarray(img)
    mask = np.linalg.norm(arr.astype(int) - np.array(BG), axis=2) > 12
    if mask.any():
        ys, xs = np.where(mask)
        crop = img.crop((max(xs.min() - 8, 0), max(ys.min() - 8, 0),
                         min(xs.max() + 9, arr.shape[1]), min(ys.max() + 9, arr.shape[0])))
    else:
        crop = img
    box = (56, 96, W - 56, H - 120)
    bw, bh = box[2] - box[0], box[3] - box[1]
    sc = min(bw / crop.width, bh / crop.height)
    crop = crop.resize((int(crop.width * sc), int(crop.height * sc)), Image.LANCZOS)
    im.paste(crop, (box[0] + (bw - crop.width) // 2, box[1] + (bh - crop.height) // 2))
    d = ImageDraw.Draw(im)
    y = H - 100
    for line in notes:
        d.text((60, y), line, fill=(90, 90, 98), font=font(15, 430))
        y += 20
    im.save(path)
    print("  composed", path, im.size)
    return path

def render_all(plan):
    print("=== renders ===")
    parts, _ = stack_assembly(plan)
    raw = render_parts(parts, JOINT_PREV / "assembled_raw.png")
    labeled = label_dims(raw)
    compose_card(labeled, "Assembled 380 × 260 mm shelf  ·  400 × 280 × 400 mm cabinet",
                 ["Ghost box is the 400 × 400 × 280 mm cabinet interior.  10 mm clearance on all four sides (shelf snapped to the 20 mm grid).",
                  "Four 10×7 panels (200 × 140 mm) with sliding dovetails, 2 shelves.  Designer: hole 13.95, peg 14.05, 8 base legs at 182 mm + 8 standard legs at 182 mm (or more if you add mid-span legs).",
                  "Stack 389.4 mm, 10.6 mm under the soffit.  The seam column/row has no leg holes — the 20 mm overlap is the joint."],
                 JOINT_PREV / "assembled_cabinet.png")

    # exploded (one shelf, no cabinet, generous offsets)
    exp = assemble_shelf(plan, z=0, explode=(55, 45))
    # a faint ghost of the assembled outline
    raw = render_parts(exp, JOINT_PREV / "exploded_raw.png",
                       center=np.array([190.0, 130.0, 6.0]), scale=(1400 * 2 * 0.88) / 420.0,
                       az=-48, el=28)
    compose_card(raw, "Exploded  ·  four panels slide together",
                 ["Slide the left and right of each row together first (along the 140 mm depth), on the table.",
                  "Then slide the front row onto the back row from the side (along the width).  Rails stop short of the crossing corner so the second slide can start.",
                  "Each seam is a 20 mm overlap with a 45° rising-wedge dovetail.  Default clearance 0.20 mm per face.  Print every panel flat, supports OFF."],
                 JOINT_PREV / "exploded.png")

    # joint close-up: two small panels, slightly exploded in X, tight crop
    m = B.panel(6, 5, joints={"E": "male"})
    f = B.panel(6, 5, joints={"W": "female"}).translate((20 * 5 + 8, 0, 0))  # 5 cells + 8 mm gap to show the tenon
    # 6-cell male last cell is overlap, body 120 mm, tenon to 114; female at 100+8=108? 
    # assembled overlap is 20 mm: male 0-120, female at 100. Explode by +8: female at 108.
    f = B.panel(6, 5, joints={"W": "female"}).translate((100 + 14, 0, 0))
    parts = [(m, SHELF_COLS[0]), (f, SHELF_COLS[1])]
    raw = render_parts(parts, JOINT_PREV / "closeup_raw.png",
                       center=np.array([110.0, 50.0, 6.0]), scale=(1400 * 2 * 0.95) / 80.0,
                       az=-20, el=18)
    compose_card(raw, "Sliding dovetail  ·  close-up",
                 ["Rising-wedge tenon: sits on the bed, short at the opening, full height at the head.  The 45° top is a support-free roof on the female and the hook that stops the panels pulling apart.",
                  "The joint lives in a 20 mm overlap cell, so the 20 mm hole grid stays on-pitch on both sides.  That seam cell has no leg hole.",
                  "Default clearance 0.20 mm per face (a sliding PLA fit).  The slide-test plate has 0.10, 0.15, 0.20, 0.25 and 0.30 mm so you can pick the tightest pair that still slides by hand."],
                 JOINT_PREV / "joint_closeup.png")
    return True

# ------------------------------------------------------------------ warren renders
def render_warren():
    print("=== warren renders ===")
    upright = [C.concept_warren().translate((j * 28.0, 0, 0)) for j in range(4)]
    cols = [LEG_COL] * 4
    parts = list(zip(upright, cols))
    raw = render_parts(parts, WARREN_PREV / "upright_raw.png",
                       center=np.array([42.0, 0.0, 56.0]), scale=(1400 * 2 * 0.88) / 160.0,
                       az=-60, el=12)
    compose_card(raw, "Warren truss legs  ·  100 mm clear height  ×  4",
                 ["Concept #2: Warren truss, 28% lighter than a solid 18×18 mm leg, about 59% of the solid stiffness on the weaker axis.",
                  "Standard type: peg both ends (peg 14.05), typed height 100 mm is the clear gap.  Printed length 112 mm.  Print lying on the flat bed face, supports OFF.",
                  "Plate of 4 fits a P1P.  Same 20 mm grid and 13.95 holes as the shelves."],
                 WARREN_PREV / "upright.png")
    # bed-side: lying plate, camera looking slightly down onto the bed face (z=0 is bed)
    plate = B.union([B.lying(C.concept_warren()).translate((0, j * 22.0, 0)) for j in range(4)])
    # lying: long axis +X, bed at z=0. Look from +Z (top, which is the +Y of upright) AND a low side to show the flat bed.
    bb = plate.bounding_box()
    cx, cy, cz = 0.5 * (bb[0] + bb[3]), 0.5 * (bb[1] + bb[4]), 0.5 * (bb[2] + bb[5])
    parts = [(plate, LEG_COL)]
    # top view (as printed, from above)
    raw = render_parts(parts, WARREN_PREV / "on_bed_top_raw.png",
                       center=np.array([cx, cy, cz]), scale=(1400 * 2 * 0.88) / 140.0,
                       az=0, el=90)
    compose_card(raw, "Warren truss × 4  ·  on the bed, from above",
                 ["This is the view as printed on a P1P.  The flat bed face is down.  Supports OFF, 0.2 mm, PLA.",
                  "The through-cuts of the Warren truss go through the side faces (the faces that are vertical when printed)."],
                 WARREN_PREV / "on_bed_top.png")
    # bed-side view: look at the -Y of the upright, which after lying is z=0 (from below) — show a slight under/side angle
    # After lying, bed face is z=0. A camera at el=-25 looks at the bed face.
    raw = render_parts(parts, WARREN_PREV / "bed_face_raw.png",
                       center=np.array([cx, cy, 0.0]), scale=(1400 * 2 * 0.88) / 140.0,
                       az=20, el=-28)
    compose_card(raw, "Warren truss  ·  bed-face view",
                 ["The flat face that sits on the bed, the whole length of the column and both pegs.  Down-facing corners are 50° chamfers, so this prints with no supports.",
                  "The Warren openings go through the other axis — they don't break the bed face."],
                 WARREN_PREV / "bed_face.png")

# ------------------------------------------------------------------ slide explainer
def slide_explainer():
    print("=== slide explainer ===")
    # render the plate
    plate = B.slide_test_plate()
    bb = plate.bounding_box()
    cx, cy = 0.5 * (bb[0] + bb[3]), 0.5 * (bb[1] + bb[4])
    raw = render_parts([(plate, np.array([70, 130, 190], float))],
                       JOINT_PREV / "slide_plate_raw.png",
                       center=np.array([cx, cy, 6.0]), scale=(1400 * 2 * 0.88) / 250.0,
                       az=-40, el=45)
    # closeup of one pair
    m = B.slide_male_coupon(0.20)
    f = B.slide_female_coupon(0.20)
    # place male tenon toward female, slightly pulled out
    # female: overlap at x=0..20, tab at 20..38, length along Y
    # male: tab 0..18, overlap 18..38, tenon near x=24-32. Translate male so tenon faces female.
    # Easier: just render each separately in a composite.
    raw_m = render_parts([(m, LEG_COL)], JOINT_PREV / "_m.png",
                         center=np.array([28, 28, 6]), scale=(800 * 2 * 0.9) / 60.0, az=-30, el=25, size=800)
    raw_f = render_parts([(f, SHELF_COLS[0])], JOINT_PREV / "_f.png",
                         center=np.array([28, 28, 6]), scale=(800 * 2 * 0.9) / 60.0, az=-30, el=25, size=800)

    W, H = 2200, 1680
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((48, 28), "Sliding-joint test  ·  what the numbers mean", fill=(20, 20, 22), font=font(36, 650))
    d.text((48, 80), "Clearance is the gap on each face of the dovetail, in millimetres.  Default in the designer is 0.20.  Pick the tightest pair that still slides together by hand and doesn't rattle.",
           fill=(70, 70, 78), font=font(18, 430))
    # plate
    d.rounded_rectangle([40, 130, 1080, 900], radius=16, fill=(255, 255, 255))
    d.text((64, 148), "Test plate  ·  5 female grooves + 5 male sliders  ·  5 mm debossed labels on the TOP face", fill=(20, 20, 22), font=font(16, 600))
    # fit plate image
    arr = np.asarray(raw)
    mask = np.linalg.norm(arr.astype(int) - np.array(BG), axis=2) > 12
    ys, xs = np.where(mask)
    crop = raw.crop((xs.min(), ys.min(), xs.max(), ys.max())).resize((980, 680), Image.LANCZOS)
    im.paste(crop, (70, 190))
    d = ImageDraw.Draw(im)
    # closeups
    d.rounded_rectangle([1100, 130, 2160, 900], radius=16, fill=(255, 255, 255))
    d.text((1124, 148), "Female groove (left) and male slider (right), both 0.20 mm", fill=(20, 20, 22), font=font(16, 600))
    for img, x in ((raw_f, 1120), (raw_m, 1640)):
        arr = np.asarray(img)
        mask = np.linalg.norm(arr.astype(int) - np.array(BG), axis=2) > 12
        ys, xs = np.where(mask)
        crop = img.crop((max(xs.min() - 4, 0), max(ys.min() - 4, 0), xs.max(), ys.max()))
        crop = crop.resize((500, 680), Image.LANCZOS)
        im.paste(crop, (x, 190))
    d = ImageDraw.Draw(im)
    # table
    d.rounded_rectangle([40, 920, 2160, 1620], radius=16, fill=(255, 255, 255))
    d.text((64, 940), "Clearance  =  gap per face (mm).  How to pick the winner.", fill=(20, 20, 22), font=font(22, 650))
    rows = [
        ("0.10", "Very tight", "May need a light tap or a little sanding.  Use if 0.15 rattles."),
        ("0.15", "Snug", "Should push in firmly by hand.  A good everyday pick if it goes together."),
        ("0.20", "Default  ·  sliding fit", "The designer default.  Should slide on by hand and sit without play."),
        ("0.25", "Easy", "Loose-comfortable.  Use if 0.20 is too tight on your printer."),
        ("0.30", "Loose", "Easy to assemble, may have a little rattle.  Last resort."),
    ]
    y = 1000
    d.text((64, y), "Label", fill=(20, 20, 22), font=font(16, 650))
    d.text((220, y), "Feel", fill=(20, 20, 22), font=font(16, 650))
    d.text((520, y), "What to do", fill=(20, 20, 22), font=font(16, 650))
    y += 36
    for lab, feel, tip in rows:
        fill = (230, 245, 235) if lab == "0.20" else (255, 255, 255)
        d.rounded_rectangle([56, y - 4, 2120, y + 52], radius=8, fill=fill)
        d.text((64, y + 10), lab, fill=(20, 20, 22), font=font(22, 650))
        d.text((220, y + 12), feel, fill=(20, 20, 22), font=font(18, 550))
        d.text((520, y + 12), tip, fill=(50, 50, 58), font=font(17, 430))
        y += 58
    d.text((64, 1550), "Labels are debossed 0.5 mm, 5 mm cap, on the TOP face as printed — never on the bed, so there are no overhangs.  Print the plate flat, supports OFF, P1P PLA 0.2 mm.",
           fill=(90, 90, 98), font=font(15, 430))
    d.text((64, 1578), "The number is the clearance on each face of the wedge, not a hole or peg size.  It is independent of the 14.05 peg / 13.95 hole fit.",
           fill=(90, 90, 98), font=font(15, 430))
    im.save(JOINT_PREV / "slide_explainer.png")
    print("  wrote", JOINT_PREV / "slide_explainer.png")

def main():
    import sys
    if "--renders-only" in sys.argv:
        plan = B.plan_cabinet(400, 280, 400, n_shelves=2, bed_name="P1P")
    else:
        plan = export_stls()
    render_all(plan)
    render_warren()
    slide_explainer()
    print("done")

if __name__ == "__main__":
    main()
