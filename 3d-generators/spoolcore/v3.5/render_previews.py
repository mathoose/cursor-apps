#!/usr/bin/env python3
"""v3.5 previews: teardrop lid divots / knurl variant, MakerWorld thread, dense ridges."""
import os
import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
from build import (
    defaults, geom, make_bottom, make_connector, make_top, make_lid, make_tube,
    make_fit_test, make_fit_ring, make_fit_top, make_lid_test, to_tm, FLOOR, NECK, LID_TOP, PITCH, THREAD_CLR, THREAD_FLANK,
    THREAD_DEPTH, RIDGE_STEPS, FIT_PLUG_H, FIT_FLANGE_H, LID_GRIPS, thread_r, thread_h, WALL,
)
from render_core import render, save_captioned, _font
from render_overlay import render_fit_overlay

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "Previews")
os.makedirs(OUT, exist_ok=True)
PLA, PLA2, KRAFT, RINGC = (232, 214, 186), (214, 196, 168), (176, 126, 72), (245, 236, 220)
BG = (236, 232, 225)

def tm(m):
    t = to_tm(m)
    t.fix_normals()
    return t

def flip_z(mesh, z_build, z_use):
    """180° around X so the bed face of the lid becomes the outside top."""
    m = mesh.copy()
    M = np.eye(4)
    M[1, 1] = -1
    M[2, 2] = -1
    m.apply_transform(M)
    m.apply_translation((0, 0, z_use + z_build))
    return m

def cutaway(mesh, x0=0.0):
    try:
        sliced = mesh.slice_plane(np.array([x0, 0.0, 0.0]), np.array([1.0, 0.0, 0.0]), cap=True)
        if sliced is not None and len(getattr(sliced, "faces", [])) > 10:
            return sliced
    except Exception:
        pass
    c = mesh.triangles_center
    keep = c[:, 0] >= x0
    if keep.sum() < 10:
        return mesh
    return trimesh.Trimesh(mesh.vertices.copy(), mesh.faces[keep], process=False)

def stacked_parts(p, two=True, lift_lid=0.0):
    g = geom(p)
    h = p["plug"]
    t = p["flange_t"]
    th_h = thread_h(p)
    bot = tm(make_bottom(p))
    tube = tm(make_tube(p))
    top = tm(make_top(p))
    lid = tm(make_lid(p))

    z_t1 = FLOOR
    z_t1_top = FLOOR + p["height"]
    parts = [(bot, PLA)]
    t1 = tube.copy(); t1.apply_translation((0, 0, z_t1))
    parts.append((t1, KRAFT))
    if two:
        conn = tm(make_connector(p))
        # lower mouth at t1_top - plug; flange sits on t1 rim
        z_conn = z_t1_top - h
        conn.apply_translation((0, 0, z_conn))
        parts.append((conn, PLA2))
        z_t2 = z_t1_top + t
        t2 = tube.copy(); t2.apply_translation((0, 0, z_t2))
        parts.append((t2, KRAFT))
        z_t2_top = z_t2 + p["height"]
        z_top = z_t2_top - h
    else:
        z_top = z_t1_top - h
    top.apply_translation((0, 0, z_top))
    parts.append((top, PLA))
    z_male0 = z_top + h + t + NECK
    # ceiling sits at the male tip so the skirt stays above the tube rim
    lid = flip_z(lid, LID_TOP, z_male0 + th_h + lift_lid)
    parts.append((lid, RINGC))
    return parts, z_male0

def render_all():
    p = defaults()
    g = geom(p)
    h = p["plug"]
    t = p["flange_t"]
    shots = []

    # 1. Assembled single can, tube cut away so the plug is visible
    parts, _ = stacked_parts(p, two=False)
    vis = []
    for mesh, col in parts:
        # cut only the cardboard so the plug and lid stay whole, or cut everything?
        # brief: assembled with tube ghosted/cutaway showing plug inside
        is_kraft = (col == KRAFT)
        vis.append((cutaway(mesh, 0.0) if is_kraft else mesh, col))
    im = render(vis, os.path.join(OUT, "assembled.png"), az=-38, el=22, size=1400)
    save_captioned(im, os.path.join(OUT, "assembled.png"),
                   "Assembled  ·  dense ridged plug inside the tube  ·  teardrop-divot screw lid  ·  82 mm ID / 89 mm OD  ·  0.20 mm buffer")
    shots.append("assembled.png")

    # 2. Exploded (two cores + connector)
    gap = 22.0
    bot = tm(make_bottom(p))
    z = FLOOR + gap
    t1 = tm(make_tube(p)); t1.apply_translation((0, 0, z))
    z = z + p["height"] + gap
    conn = tm(make_connector(p)); conn.apply_translation((0, 0, z))
    z = z + 2 * h + t + gap
    t2 = tm(make_tube(p)); t2.apply_translation((0, 0, z))
    z = z + p["height"] + gap
    top = tm(make_top(p)); top.apply_translation((0, 0, z))
    lid = flip_z(tm(make_lid(p)), LID_TOP, z + h + t + NECK + thread_h(p) + thread_h(p) + gap)
    im = render(
        [(bot, PLA), (t1, KRAFT), (conn, PLA2), (t2, KRAFT), (top, PLA), (lid, RINGC)],
        os.path.join(OUT, "exploded.png"), az=-40, el=14, size=1400,
    )
    save_captioned(im, os.path.join(OUT, "exploded.png"),
                   "Exploded  ·  bottom plug  ·  core  ·  thin-flange connector  ·  core  ·  screw top  ·  divot lid")
    shots.append("exploded.png")

    # 3. Stacked two tubes with connector
    parts, _ = stacked_parts(p, two=True)
    im = render(parts, os.path.join(OUT, "stacked.png"), az=-38, el=18, size=1400)
    save_captioned(im, os.path.join(OUT, "stacked.png"),
                   "Stacked  ·  two cores joined by a thin mid flange  ·  a dense ridged plug in each end")
    shots.append("stacked.png")

    # 4. Full cutaway of the stack, showing ridges against the tube wall + threads
    parts, _ = stacked_parts(p, two=True, lift_lid=7.0)
    cut = [(cutaway(m, 0.0), c) for m, c in parts]
    im = render(cut, os.path.join(OUT, "cutaway.png"), az=150, el=18, size=1400)
    save_captioned(im, os.path.join(OUT, "cutaway.png"),
                   "Cutaway  ·  dense outer ridges score the inside of the tube  ·  thin flange between cores")
    shots.append("cutaway.png")

    # 5. Lid close-up — 8 grip ridges, slightly unscrewed
    top = tm(make_top(p))
    lid = flip_z(tm(make_lid(p)), LID_TOP, h + t + NECK + thread_h(p) + 4.0)
    im = render([(top, PLA), (lid, RINGC)], os.path.join(OUT, "lid_closeup.png"),
                az=-30, el=28, size=1400)
    save_captioned(im, os.path.join(OUT, "lid_closeup.png"),
                   f"Screw lid  ·  teardrop divots in the upper outer edge  ·  {PITCH:.0f} mm pitch, {THREAD_CLR:.2f} mm radial clearance")
    shots.append("lid_closeup.png")
    # straight-above outside view of the lid alone (bed face up after flip)
    lid_only = flip_z(tm(make_lid(p)), 0.0, 0.0)
    imt = render([(lid_only, RINGC)], os.path.join(OUT, "lid_closeup_top.png"),
                 az=0, el=89, size=1400, aspect=1.0, center=np.array([0.0, 0.0, 0.0]))
    save_captioned(imt, os.path.join(OUT, "lid_closeup_top.png"),
                   "Lid from above  ·  outside top  ·  LID deboss reads correctly  ·  teardrop divots at the rim")
    shots.append("lid_closeup_top.png")
    # knurl lid variant — outside wall only
    lid_kn = flip_z(tm(make_lid(dict(p, lid_grip="knurl"))), 0.0, 0.0)
    imk = render([(lid_kn, RINGC)], os.path.join(OUT, "lid_knurl_closeup.png"),
                 az=-40, el=22, size=1400)
    save_captioned(imk, os.path.join(OUT, "lid_knurl_closeup.png"),
                   f"Knurl lid variant  ·  diamond knurl on the outside wall only  ·  {PITCH:.0f} mm pitch, {THREAD_CLR:.2f} mm radial clearance")
    shots.append("lid_knurl_closeup.png")
    imkt = render([(lid_kn, RINGC)], os.path.join(OUT, "lid_knurl_closeup_top.png"),
                  az=0, el=89, size=1400, aspect=1.0, center=np.array([0.0, 0.0, 0.0]))
    save_captioned(imkt, os.path.join(OUT, "lid_knurl_closeup_top.png"),
                   "Knurl lid from above  ·  outside top  ·  LID deboss reads correctly  ·  knurl is on the side wall only")
    shots.append("lid_knurl_closeup_top.png")

    # 6. Zoomed ridge-vs-wall cutaway of just the bottom + a short tube
    bot = tm(make_bottom(p))
    tube = tm(make_tube(p)); tube.apply_translation((0, 0, FLOOR))
    # keep only the lower ~25 mm of the tube for a tight crop
    zcut = FLOOR + 22
    try:
        tube = tube.slice_plane(np.array([0, 0, zcut]), np.array([0, 0, -1.0]), cap=True)
    except Exception:
        pass
    im = render(
        [(cutaway(bot, 0.0), PLA), (cutaway(tube, 0.0), KRAFT)],
        os.path.join(OUT, "ridge_cutaway.png"), az=150, el=18, size=1400,
    )
    save_captioned(im, os.path.join(OUT, "ridge_cutaway.png"),
                   f"Ridge fit  ·  {p['n_ridges']} ridges, {p['ridge_w']:.1f} mm wide  ·  plug body {p['clearance']:.2f} mm inside the {p['id']:.0f} mm ID")
    shots.append("ridge_cutaway.png")

    # 6b. Zoomed callouts of the 20% insertion taper (0.60 mm ring)
    from build import FIT_FLANGE_H, FIT_PLUG_H
    ring60, _ = make_fit_ring(p, 0.60, "0.60")
    rmesh = tm(ring60)
    g60 = geom(dict(p, ridge=0.60))
    z_tip = FIT_FLANGE_H + FIT_PLUG_H
    rcut = cutaway(rmesh, 0.0)
    imt = render(
        [(rcut, PLA)], os.path.join(OUT, "ridge_taper_closeup.png"),
        az=90, el=2, size=1500, aspect=1.7,
        center=np.array([g60["r_smooth"], 0.0, z_tip - 1.6]), scale=36,
    )
    save_captioned(imt, os.path.join(OUT, "ridge_taper_closeup.png"),
                   "Lead-in taper  ·  last 20% of the ridge shrinks to the Ø 81.60 mm body  ·  45° or shallower, no supports")
    shots.append("ridge_taper_closeup.png")
    imi = render(
        [(rmesh, PLA)], os.path.join(OUT, "ridge_taper_iso.png"),
        az=-35, el=32, size=1400, aspect=1.15,
        center=np.array([0.0, 8.0, z_tip - 2.5]), scale=20,
    )
    save_captioned(imi, os.path.join(OUT, "ridge_taper_iso.png"),
                   "0.60 mm fit ring  ·  20% insertion taper at the free end  ·  flange-down, self-supporting")
    shots.append("ridge_taper_iso.png")


    render_fit_explainer(p)
    render_fit_labels_bottom(p)
    render_lid_test(p)
    render_fit_overlay(p)
    from render_explainer import render_ridge_explainer, render_screw_explainer
    render_ridge_explainer(p)
    render_screw_explainer(p)
    shots += ["fit_test.png", "ridge_fit_explainer.png", "ridge_fit_explainer.pdf",
              "screw_lid_explainer.png", "screw_lid_explainer.pdf",
              "fit_test_labels_bottom.png", "lid_test.png", "fit_test_overlay.png"]
    print("wrote", shots)
    return shots

def render_fit_explainer(p):
    fit = tm(make_fit_test(p))
    im = render([(fit, PLA)], os.path.join(OUT, "fit_test.png"), az=-40, el=55, size=1600, aspect=1.25)
    save_captioned(im, os.path.join(OUT, "fit_test.png"),
                   "Ridge fit test  ·  four separate rings, no bridges  ·  0.30  0.45  0.60  0.75 mm  ·  116 dense ridges, 0.20 mm buffer")

    W, H = 1600, 1550
    canvas = Image.new("RGB", (W, H), BG)
    iso = Image.open(os.path.join(OUT, "fit_test.png")).convert("RGB")
    iso = iso.crop((0, 0, iso.size[0], iso.size[1] - 48))
    iso.thumbnail((1520, 620), Image.LANCZOS)
    canvas.paste(iso, ((W - iso.size[0]) // 2, 70))
    d = ImageDraw.Draw(canvas)
    font, font_b = _font(20), _font(22)
    try:
        font_h = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 28)
        font_b = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 20)
    except Exception:
        font_h = _font(28)

    d.text((60, 22), "Bottom fit test  ·  what the numbers mean", fill=(28, 25, 23), font=font_h)

    # half-section diagram of plug vs tube ID
    g = geom(p)
    diag = Image.new("RGB", (720, 640), BG)
    dd = ImageDraw.Draw(diag)
    r0, r1 = g["r_inner"] - 2, g["r_flange"] + 2
    world_w, world_h = r1 - r0, 18
    sc = min((720 - 240) / world_w, (640 - 140) / world_h)
    ox, oz = 40 - r0 * sc, 640 - 70
    def xy(r, z):
        return (ox + r * sc, oz - z * sc)
    def rect(ra, rb, z0, z1, fill):
        a, b = xy(ra, z1), xy(rb, z0)
        dd.rectangle([a[0], a[1], b[0], b[1]], fill=fill)
    # cardboard (starts above the flange)
    rect(g["r_id"], g["r_od"], 2.2, 16, tuple(KRAFT))
    # printed flange
    rect(g["r_inner"], g["r_flange"], 0, 2.0, tuple(PLA))
    # plug wall
    rect(g["r_inner"], g["r_smooth"], 2.0, 14, tuple(PLA))
    # ridge (thin outward band)
    rect(g["r_smooth"], g["r_ridge"], 3.0, 13, (190, 90, 70))
    font17 = _font(16)
    def lab(r, z, text, color=(60, 50, 45)):
        x, y = xy(r, z)
        dd.ellipse([x-3, y-3, x+3, y+3], fill=color)
        dd.line([(x, y), (x+48, y)], fill=color, width=1)
        dd.text((x+52, y-9), text, fill=color, font=font17)
    lab(g["r_id"], 14.5, f"tube ID  {p['id']:.1f}", (120, 70, 30))
    lab(g["r_smooth"], 8.0, f"buffer  {p['clearance']:.2f} mm (plug inside the ID)", (80, 60, 40))
    lab(g["r_ridge"], 4.2, f"bite  +{p['ridge']:.2f} mm past the ID", (150, 50, 30))
    lab(g["r_od"], 11.0, f"tube OD  {p['od']:.1f}  (flange matches)", (80, 60, 40))
    dd.text((20, 16), "Half-section  ·  only the ridge tips pass the ID", fill=(28, 25, 23), font=font_b)
    canvas.paste(diag, (40, 720))

    tx, ty = 800, 740
    lines = [
        (font_b, (28, 25, 23), "The printed plug goes inside the core."),
        (font, (70, 64, 58), f"Measured size: {p['id']:.0f} mm ID / {p['od']:.0f} mm OD."),
        (font, (70, 64, 58), f"A {p['clearance']:.2f} mm radial buffer keeps the smooth"),
        (font, (70, 64, 58), "plug smaller than the ID, so the bottom will fit."),
        (font, (70, 64, 58), ""),
        (font_b, (28, 25, 23), "What changes"),
        (font, (70, 64, 58), "Only the ridge bite changes. The number is how far"),
        (font, (70, 64, 58), "the ridge tips reach past the ID into the cardboard."),
        (font, (70, 64, 58), "The plug body stays the same on every ring."),
        (font, (70, 64, 58), ""),
        (font_b, (28, 25, 23), "How to read a result"),
        (font, (70, 64, 58), "Press each ring into the clean end of the tube."),
        (font, (70, 64, 58), "0.30    may slide in easily, can feel loose"),
        (font, (70, 64, 58), "0.45    snug"),
        (font, (70, 64, 58), "0.50    the default, if you skip the test"),
        (font, (70, 64, 58), "0.60    firm hand pressure"),
        (font, (70, 64, 58), "0.75    tight  —  stop if it starts to split the rim"),
        (font, (70, 64, 58), "Pick the tightest ring that seats fully by hand."),
        (font, (70, 64, 58), "Tell me that number and I’ll make it the default."),
    ]
    y = ty
    for fnt, col, text in lines:
        d.text((tx, y), text, fill=col, font=fnt)
        y += 28 if fnt is font_b or text == "" else 26
    canvas.save(os.path.join(OUT, "fit_test_meaning.png"))
    print("fit meaning done")


def _section_panel(p, bite, w=720, h=560, title=None):
    """Zoomed, dimensioned half-section of one fit-test ring against the tube wall."""
    q = dict(p)
    q["ridge"] = float(bite)
    g = geom(q)
    img = Image.new("RGB", (w, h), BG)
    dd = ImageDraw.Draw(img)
    font_s, font_b = _font(16), _font(20)
    try:
        font_b = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 20)
        font_s = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 16)
    except Exception:
        pass
    # tight zoom around the contact: a little inside the plug face to just past the OD
    r0, r1 = g["r_smooth"] - 3.2, g["r_od"] + 0.8
    world_w, world_h = r1 - r0, 17
    sc = min((w - 300) / world_w, (h - 120) / world_h)
    ox, oz = 28 - r0 * sc, h - 48
    def xy(r, z):
        return (ox + r * sc, oz - z * sc)
    def rect(ra, rb, z0, z1, fill):
        a = xy(min(ra, rb), max(z0, z1))
        b = xy(max(ra, rb), min(z0, z1))
        dd.rectangle([a[0], a[1], b[0], b[1]], fill=fill)
    # cardboard wall
    rect(g["r_id"], g["r_od"], 2.15, 16.2, tuple(KRAFT))
    # flange flush with OD
    rect(g["r_smooth"] - 3.2, g["r_flange"], 0, 2.05, tuple(PLA))
    # plug body (stops short of the ID)
    rect(g["r_smooth"] - 3.2, g["r_smooth"], 2.05, 14.2, tuple(PLA))
    # clearance gap filled so it reads as a real buffer
    rect(g["r_smooth"], g["r_id"], 2.15, 14.2, (196, 214, 230))
    # ridge: from the plug face, through the gap, into the cardboard by exactly the bite
    rect(g["r_smooth"], g["r_ridge"], 3.3, 13.2, (190, 90, 70))
    # leaders to the right of the OD
    def leader(r, z, text, color, slot):
        a = xy(r, z)
        x2 = xy(g["r_od"], z)[0] + 14
        y2 = 86 + slot * 36
        dd.ellipse([a[0]-3, a[1]-3, a[0]+3, a[1]+3], fill=color)
        dd.line([(a[0], a[1]), (x2, a[1]), (x2, y2), (x2 + 10, y2)], fill=color, width=2)
        dd.text((x2 + 14, y2 - 9), text, fill=color, font=font_s)
    leader(g["r_id"], 15.4, f"tube ID  {q['id']:.0f} mm", (120, 70, 30), 0)
    leader((g["r_smooth"] + g["r_id"]) / 2, 10.6, f"buffer  {q['clearance']:.2f} mm", (40, 90, 140), 1)
    leader((g["r_id"] + g["r_ridge"]) / 2, 7.0, f"bite  {bite:.2f} mm past the ID", (150, 50, 30), 2)
    leader(g["r_od"], 12.4, f"tube OD  {q['od']:.0f} mm  (flange flush)", (80, 60, 40), 3)
    title = title or f"Bite  {bite:.2f} mm"
    dd.text((16, 10), title, fill=(28, 25, 23), font=font_b)
    dd.text((16, 36), f"plug Ø {g['r_smooth']*2:.2f}    tips Ø {g['r_ridge']*2:.2f}",
            fill=(70, 64, 58), font=font_s)
    return img


def render_fit_measurements(p):
    """One sheet: a cutaway plus a dimensioned section for every fit-test bite."""
    thumbs = []
    short_h = 16.0
    for bite in RIDGE_STEPS:
        q = dict(p)
        q["ridge"] = float(bite)
        q["height"] = short_h
        ring, _ = make_fit_ring(p, bite, f"{bite:.2f}")
        tube = tm(make_tube(q))
        tube.apply_translation((0, 0, 2.0))
        ring_m = tm(ring)
        parts = [(cutaway(ring_m, 0.0), PLA), (cutaway(tube, 0.0), KRAFT)]
        fn = os.path.join(OUT, f"_m_{bite:.2f}.png")
        render(parts, fn, az=150, el=16, size=1100)
        thumbs.append(fn)

    W, H = 1760, 1320
    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)
    font = _font(18)
    try:
        font_h = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 26)
    except Exception:
        font_h = _font(26)
    d.text((40, 16), "Fit-test measurements  ·  plug gap and ridge bite for each ring", fill=(28, 25, 23), font=font_h)
    d.text((40, 50),
           f"Smooth plug body is the same on every ring:  {p['id']:.0f} mm ID  −  2×{p['clearance']:.2f} mm buffer  =  {(p['id']-2*p['clearance']):.2f} mm.  "
           f"Only the tips change.  Flange matches the {p['od']:.0f} mm OD.",
           fill=(70, 64, 58), font=font)

    col_w, row_h = 850, 610
    origin = (30, 88)
    for i, bite in enumerate(RIDGE_STEPS):
        col, row = i % 2, i // 2
        x = origin[0] + col * col_w
        y = origin[1] + row * row_h
        im = Image.open(thumbs[i]).convert("RGB")
        im.thumbnail((400, 560), Image.LANCZOS)
        canvas.paste(im, (x + 6, y + 24))
        sec = _section_panel(p, bite, w=430, h=560, title=f"{bite:.2f} mm bite")
        canvas.paste(sec, (x + 410, y + 16))
        d.rectangle([x, y, x + 840, y + 596], outline=(221, 214, 204), width=1)

    canvas.save(os.path.join(OUT, "fit_test_measurements.png"))
    for fn in thumbs:
        try:
            os.remove(fn)
        except Exception:
            pass
    print("measurements done")



def render_fit_labels_bottom(p):
    """Bottom-up (flipped-off-the-bed) view of the flange labels, zoomed."""
    h = FIT_FLANGE_H + FIT_PLUG_H
    # overall 2x2, flipped so the bed face is up
    fit = flip_z(tm(make_fit_test(p)), h, 0.0)
    overall = render([(fit, PLA)], os.path.join(OUT, "_fit_bed_all.png"),
                     az=90, el=72, size=1600, aspect=1.15)

    closeups = []
    for bite in RIDGE_STEPS:
        ring, _ = make_fit_ring(p, bite, f"{bite:.2f}")
        mesh = flip_z(tm(ring), h, 0.0)
        g = geom(dict(p, ridge=float(bite)))
        # label sits on a south chord; after the 180° X-flip it is on the +Y flange
        r_mid = 0.5 * (g["r_inner"] + g["r_flange"])
        center = np.array([0.0, r_mid, h])
        fn = os.path.join(OUT, f"_lab_{bite:.2f}.png")
        # ~22 mm window around the letters, high scale so they are readable
        im = render([(mesh, PLA)], fn, az=90, el=80, size=900,
                    center=center, scale=70, aspect=1.15)
        closeups.append((bite, im))

    W, H = 1800, 2150
    canvas = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(canvas)
    try:
        font_h = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 32)
        font_s = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
        font_b = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 24)
    except Exception:
        font_h, font_s, font_b = _font(32), _font(22), _font(24)
    d.text((48, 24), "Fit-test labels  ·  bed face, flipped off the plate", fill=(28, 25, 23), font=font_h)
    d.text((48, 70),
           "Each ring is its own body (no bridges, no name plate).  Letters are debossed into the flange, mirrored so they read correctly when you flip the part over.",
           fill=(70, 64, 58), font=font_s)

    # overall plate at the top, tightly cropped
    ov = overall.convert("RGB")
    # drop a little margin
    ov.thumbnail((1700, 820), Image.LANCZOS)
    canvas.paste(ov, ((W - ov.size[0]) // 2, 110))

    # 2x2 closeups of the four labels
    top = 110 + ov.size[1] + 16
    d.text((48, top), "Zoom  ·  each flange label, 1 mm margin, not clipped", fill=(28, 25, 23), font=font_b)
    grid_top = top + 40
    cell_w, cell_h = 850, 470
    margin_x = 50
    for i, (bite, im) in enumerate(closeups):
        col, row = i % 2, i // 2
        x = margin_x + col * cell_w
        y = grid_top + row * cell_h
        thumb = im.convert("RGB")
        thumb = thumb.crop((0, 0, thumb.size[0], thumb.size[1]))
        thumb.thumbnail((820, 400), Image.LANCZOS)
        canvas.paste(thumb, (x + (cell_w - 20 - thumb.size[0]) // 2, y + 8))
        d.text((x + 16, y + cell_h - 44), f"{bite:.2f} mm bite", fill=(28, 25, 23), font=font_b)
        d.rectangle([x, y, x + cell_w - 20, y + cell_h - 10], outline=(221, 214, 204), width=1)

    out = os.path.join(OUT, "fit_test_labels_bottom.png")
    canvas.save(out)
    for fn in [os.path.join(OUT, "_fit_bed_all.png")] + [os.path.join(OUT, f"_lab_{b:.2f}.png") for b in RIDGE_STEPS]:
        try:
            os.remove(fn)
        except Exception:
            pass
    print("wrote", out)
    return out



def render_lid_test(p):
    """Short ridged top + the v3.4 teardrop-divot screw lid, slightly unscrewed."""
    top = tm(make_fit_top(p))
    th = thread_h(p)
    # lid seats on the short top the same way as on the full top
    h = FIT_PLUG_H
    t = p["flange_t"]
    lid = flip_z(tm(make_lid(p)), LID_TOP, h + t + NECK + th + 4.0)
    im = render([(top, PLA), (lid, RINGC)], os.path.join(OUT, "lid_test.png"),
                az=-30, el=28, size=1400)
    save_captioned(im, os.path.join(OUT, "lid_test.png"),
                   f"Lid test  ·  short ridged top + teardrop-divot lid  ·  {PITCH:.0f} mm pitch, {THREAD_CLR:.2f} mm radial clearance")
    print("wrote lid_test.png")
    return os.path.join(OUT, "lid_test.png")



if __name__ == "__main__":
    render_all()
