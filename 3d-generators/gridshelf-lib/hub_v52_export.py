#!/usr/bin/env python3
"""v5.2 export: slide-in explainer, 5-leg cabinet, hub STLs/renders, P1P slices."""
import os, json, math, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import trimesh

import build as B
from manifold3d import Manifold
from render_core import render, rot
from joint_export import (font, ghost_box, assemble_shelf, floor_plane,
                          render_parts, label_dims, SHELF_COLS, LEG_COL, BASE_COL, BG)

ROOT = Path(__file__).resolve().parent
STL = ROOT / "STL"
HUB_STL = STL / "hub_182"
PREV = ROOT / "Previews" / "hub"
JOINT_PREV = ROOT / "Previews" / "joint"
PR = ROOT / "PrintReady"
for p in (HUB_STL, PREV, JOINT_PREV, PR):
    p.mkdir(parents=True, exist_ok=True)

INTER = "/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf"
INK, MUTED, LINE = (20, 20, 22), (80, 80, 86), (220, 220, 226)
BLUE, ORANGE, TEAL, RED = (70, 130, 180), (200, 120, 50), (31, 138, 102), (196, 68, 54)

def fnt(size, weight=600):
    f = ImageFont.truetype(INTER, size)
    f.set_variation_by_axes([18 if size < 28 else 32, weight])
    return f

def col(rgb):
    rgb = np.array(rgb, float)
    def fn(m):
        return np.tile([rgb], (len(m.faces), 1)).astype(float)
    return fn

def clean_tm(m):
    t = m if hasattr(m, "vertices") else B.to_tm(m)
    try:
        parts = t.split(only_watertight=False)
        if parts:
            t = max(parts, key=lambda p: float(p.volume))
    except Exception:
        pass
    try:
        t.fill_holes()
        t.process(validate=False)
    except Exception:
        pass
    return t

def save_stl(m, path):
    t = clean_tm(m)
    t.export(str(path))
    print("  stl", path, "wt", t.is_watertight, "mm3", round(float(t.volume), 1),
          "bounds", np.round(t.bounds, 1).tolist())
    return t

def rend(parts, path, az=-40, el=28, size=1400, center=None, scale=None):
    meshes = []
    for m, c in parts:
        meshes.append((clean_tm(m), col(c)))
    render(meshes, str(path), az=az, el=el, size=size, ss=2, center=center, scale=scale, bg=BG)
    print("  render", path)
    return Image.open(path).convert("RGB")

# ------------------------------------------------------------------ STLs
def export_stls():
    d = B.FIT[B.FIT_DEFAULT]
    print("=== hub STLs 182 mm ===")
    save_stl(B.hub_y(182, d, base=True, piece=0), HUB_STL / "hub_base_182_spine.stl")
    save_stl(B.hub_y(182, d, base=True, piece=1), HUB_STL / "hub_base_182_cap.stl")
    save_stl(B.hub_print_plate(182, d, base=True), HUB_STL / "plate_hub_base_182.stl")
    save_stl(B.hub_y(182, d, base=False, piece=0), HUB_STL / "hub_std_182_spine.stl")
    save_stl(B.hub_y(182, d, base=False, piece=1), HUB_STL / "hub_std_182_cap_top.stl")
    save_stl(B.hub_cap(182, d, at_top=False), HUB_STL / "hub_std_182_cap_bot.stl")
    save_stl(B.hub_print_plate(182, d, base=False), HUB_STL / "plate_hub_std_182.stl")
    save_stl(B.hub_y(182, d, base=True, kind="tee_x"), HUB_STL / "hub_T_base_182.stl")
    # 4 base + 4 standard corner plates already exist; refresh anyway
    save_stl(B.union([B.lying(B.leg(182, d, base=True)).translate((0, j * 22, 0)) for j in range(4)]),
             STL / "plate_base_182_x4.stl")
    save_stl(B.union([B.lying(B.leg(182, d)).translate((0, j * 22, 0)) for j in range(4)]),
             STL / "plate_legs_182_x4.stl")
    plan = B.plan_cabinet(400, 280, 400, n_shelves=2, bed_name="P1P")
    (HUB_STL / "plan.json").write_text(json.dumps({
        k: v for k, v in plan.items()
    }, indent=2, default=str))
    return plan

# ------------------------------------------------------------------ slide explainer
def two_panels():
    """Two 5x3 demo panels with an E-W sliding joint, open at Y=0."""
    A = B.panel(5, 3, joints={"E": "male"}, open_ends={"E": "start"})
    Bpan = B.panel(5, 3, joints={"W": "female"}, open_ends={"W": "start"})
    return A, Bpan, 80.0, 60.0  # B origin x, depth

def slide_frames():
    A, Bp, ox, D = two_panels()
    # slide is the male panel shifted in -Y (pulled out the front)
    steps = [
        ("1. Apart", 70.0, "The tenon (the hook) sits on the left panel. The slot is on the right panel, open at the front."),
        ("2. Line up", 8.0, "Bring the tenon to the mouth of the slot and line them up, still from the front."),
        ("3. Halfway in", 30.0, "Slide from the front. The 45° hook is now inside the groove and can't lift out or drop through."),
        ("4. Seated", 0.0, "Pushed home. The last 8 mm of the slot is solid — an end stop — so it can't come out the far end."),
    ]
    # For "halfway" I used 30 which is half of 60; "line up" 8 mm is the lead-in.
    # Reorder values: apart 70, line-up 8, half 30 is wrong order for the list.
    steps = [
        ("1. Apart", 70.0, "The tenon (the hook) lives on the left panel. The slot is on the right panel and is open at the front."),
        ("2. Line up at the front", 10.0, "Walk the tenon up to the mouth of the slot. You always slide in from this open end."),
        ("3. Halfway in", 28.0, "As it goes in, the 45° hook rides under the 45° roof. It can no longer lift out or drop through."),
        ("4. Seated against the end stop", 0.0, "Pushed home. The last 8 mm of the slot is solid, so the tenon cannot come out the far end."),
    ]
    imgs = []
    for title, dy, blurb in steps:
        parts = [
            (A.translate((0, -dy, 0)), BLUE),
            (Bp.translate((ox, 0, 0)), ORANGE),
        ]
        # look from the front-left, slightly above, so the open end is in the foreground
        im = rend(parts, PREV / f"slide_{title[0]}.png", az=-110, el=22, size=900,
                  center=np.array([70, 30 - dy * 0.4, 6]), scale=None)
        imgs.append((title, blurb, im))
    return imgs

def joint_section():
    """Transverse cross-section of the seated joint, looking along the slide."""
    A, Bp, ox, D = two_panels()
    seated = B.union([A, Bp.translate((ox, 0, 0))])
    # keep a 2.4 mm slab at y=30 (mid tenon)
    slab = Manifold.cube((200, 2.4, 40), False).translate((-10, 28.8, -5))
    sec = seated ^ slab
    im = rend([(sec, TEAL)], PREV / "joint_section.png", az=-90, el=0, size=900,
              center=np.array([90, 30, 6]), scale=14.0)
    return im

def end_stop_view():
    """View from the far end, showing the solid stop and the tenon butting it."""
    A, Bp, ox, D = two_panels()
    parts = [(A, BLUE), (Bp.translate((ox, 0, 0)), ORANGE)]
    # look from +Y (the far / stop end)
    im = rend(parts, PREV / "end_stop.png", az=90, el=18, size=900,
              center=np.array([90, 56, 6]), scale=12.0)
    return im

def compose_slide_explainer(frames, section, stop):
    W, H = 2400, 2000
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((60, 36), "How the panels slide together", font=fnt(44, 700), fill=INK)
    d.text((60, 92), "A 45° rising-wedge dovetail, slid in from the front. It prints flat, no supports.",
           font=fnt(20, 430), fill=MUTED)
    # 4 frames in a row
    pad, top, fw, fh = 48, 150, 540, 540
    for i, (title, blurb, fr) in enumerate(frames):
        x = 48 + i * (fw + 24)
        thumb = fr.copy()
        thumb.thumbnail((fw, fh - 140))
        im.paste(thumb, (x + (fw - thumb.width) // 2, top))
        d.text((x, top + fh - 125), title, font=fnt(20, 700), fill=INK)
        # wrap blurb
        words, lines, cur = blurb.split(), [], ""
        for w in words:
            t = (cur + " " + w).strip()
            if d.textlength(t, font=fnt(14, 430)) <= fw - 8:
                cur = t
            else:
                if cur: lines.append(cur)
                cur = w
        if cur: lines.append(cur)
        for li, line in enumerate(lines[:4]):
            d.text((x, top + fh - 96 + li * 20), line, font=fnt(14, 430), fill=MUTED)
        if i < 3:
            # arrow between frames
            ax = x + fw + 2
            ay = top + 200
            d.polygon([(ax, ay), (ax + 18, ay + 10), (ax, ay + 20)], fill=ORANGE)

    # lower row: cross-section + end stop
    y2 = top + fh + 20
    d.text((60, y2), "Why it can't drop through, lift out, or slide out the back", font=fnt(28, 700), fill=INK)
    sec = section.copy(); sec.thumbnail((700, 700))
    sto = stop.copy(); sto.thumbnail((700, 700))
    im.paste(sec, (60, y2 + 50))
    im.paste(sto, (860, y2 + 50))
    # captions on the section
    d.text((60, y2 + 50 + sec.height + 8), "Cross-section (looking along the slide)", font=fnt(18, 700), fill=INK)
    note = ("The tenon is short at the opening and full-height at the back. The top of the hook is 45° — the same angle as the slot roof, so both print without supports. Once it is in, you cannot lift the left panel off, and it cannot fall through. The fit has 0.20 mm of clearance per face (a sliding PLA start; the test plate tries 0.10–0.30). It is a real lock, but a modest one: about 8 mm of hook, not a heavy furniture dovetail.")
    words, lines, cur = note.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=fnt(15, 430)) <= 700:
            cur = t
        else:
            if cur: lines.append(cur)
            cur = w
    if cur: lines.append(cur)
    for li, line in enumerate(lines):
        d.text((60, y2 + 50 + sec.height + 36 + li * 22), line, font=fnt(15, 430), fill=MUTED)

    d.text((860, y2 + 50 + sto.height + 8), "The end stop, seen from the far end", font=fnt(18, 700), fill=INK)
    note2 = "The groove is closed for the last 8 mm. The tenon bumps this solid wall and cannot slide out the back. You assemble on the table, sliding from the open (front) end, then stand the shelf up."
    words, lines, cur = note2.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=fnt(15, 430)) <= 700:
            cur = t
        else:
            if cur: lines.append(cur)
            cur = w
    if cur: lines.append(cur)
    for li, line in enumerate(lines):
        d.text((860, y2 + 50 + sto.height + 36 + li * 22), line, font=fnt(15, 430), fill=MUTED)

    out = JOINT_PREV / "slide_in_explainer.png"
    im.save(out, quality=95)
    print("  composed", out)
    return out

# ------------------------------------------------------------------ cabinet + hub renders
def five_leg_stack(plan):
    offx = (plan["interior"][0] - plan["W"]) / 2
    offy = (plan["interior"][1] - plan["D"]) / 2
    h0 = plan["legs"]["base_h"]
    h1 = plan["legs"]["standard_h"][0]
    T, PITCH, PEG = B.T, B.PITCH, B.PEG_LEN
    dlt = B.FIT[B.FIT_DEFAULT]
    parts = [(floor_plane(400, 280, 0), np.array([200, 198, 190], float))]
    for z in (h0, h0 + T + h1):
        for m, c in assemble_shelf(plan, z=z):
            parts.append((m.translate((offx, offy, 0)), c))
    # 4 corners + hub, two tiers
    corners = plan["layout"]["corners"]
    hubs = plan["layout"]["hubs"]
    for c in corners:
        x, y = offx + c["x"], offy + c["y"]
        parts.append((B.leg(h0, dlt, base=True).translate((x, y, 0)), BASE_COL))
        parts.append((B.leg(h1, dlt).translate((x, y, h0 + T - PEG)), LEG_COL))
    for h in hubs:
        x, y = offx + h["x"], offy + h["y"]
        kind = h["kind"]
        parts.append((B.hub_assembled(h0, dlt, base=True, kind=kind).translate((x, y, 0)), np.array(ORANGE, float)))
        parts.append((B.hub_assembled(h1, dlt, base=False, kind=kind).translate((x, y, h0 + T - PEG)), np.array([180, 90, 40], float)))
    parts += ghost_box(400, 280, 400)
    return parts, offx, offy, h0

def hub_and_panels(plan, explode=0.0, z=0.0):
    dlt = B.FIT[B.FIT_DEFAULT]
    h = plan["layout"]["hubs"][0]
    parts = []
    for i, t in enumerate(plan["tiles"]):
        m = B.panel(t["nx"], t["ny"], joints=t["joints"], joint_clr=plan["joint_clr"], open_ends=t["open_ends"])
        # explode away from the crossing
        sx = 1 if t["ix"] else -1
        sy = 1 if t["iy"] else -1
        m = m.translate((t["ox"] + sx * explode, t["oy"] + sy * explode, z + (12 if explode else 0)))
        parts.append((m, SHELF_COLS[i % 4]))
    hub = B.hub_assembled(182, dlt, base=True, kind=h["kind"])
    parts.append((hub.translate((h["x"], h["y"], 0 if not explode else -40)), np.array(ORANGE, float)))
    return parts, h

def compose_captioned(im, title, sub, path, extra=110):
    canvas = Image.new("RGB", (im.width, im.height + extra), BG)
    canvas.paste(im, (0, 0))
    d = ImageDraw.Draw(canvas)
    d.text((24, im.height + 16), title, font=fnt(26, 700), fill=INK)
    d.text((24, im.height + 52), sub, font=fnt(16, 430), fill=MUTED)
    canvas.save(path)
    print("  captioned", path)
    return path

def all_renders(plan):
    dlt = B.FIT[B.FIT_DEFAULT]
    print("=== renders ===")
    # hub alone, standing, two colors
    spine = B.hub_y(182, dlt, base=True, piece=0)
    cap = B.hub_y(182, dlt, base=True, piece=1)
    im = rend([(spine, BLUE), (cap, ORANGE)], PREV / "hub_alone.png", az=-40, el=20, size=1400,
              center=np.array([0, 0, 94]), scale=5.5)
    compose_captioned(im, "Center hub, 182 mm clear height (base)",
                      "Two print pieces: the spine (blue) and a short cap (orange). Four 14.05 pegs lock the four panels at the crossing.",
                      PREV / "hub_alone.png")

    # lying / bed side
    im = rend([(B.hub_print_plate(182, dlt, base=True), BLUE)], PREV / "hub_on_bed.png",
              az=-30, el=60, size=1400)
    compose_captioned(im, "Hub print plate, lying on the P1P bed (supports off)",
                      "Spine (HUB A 182 BASE) and cap (HUB B 182 BASE). Debossed 5 mm labels on the top face, never on the bed. The cap slides into the open pocket on the spine, then the shelf traps it.",
                      PREV / "hub_on_bed.png")

    # seating 4 panels, assembled + exploded
    parts, h = hub_and_panels(plan, explode=0)
    im = rend(parts, PREV / "hub_seated.png", az=-40, el=30, size=1400,
              center=np.array([190, 130, 20]), scale=3.2)
    compose_captioned(im, "Hub seating the four 200×140 panels",
                      "Each arm carries a peg into the nearest existing hole, 20 mm off the crossing. The shoulder bears on the underside of the panel.",
                      PREV / "hub_seated.png")
    parts, h = hub_and_panels(plan, explode=40)
    im = rend(parts, PREV / "hub_seated_exploded.png", az=-40, el=28, size=1400,
              center=np.array([190, 130, 10]), scale=2.8)
    compose_captioned(im, "Exploded: one hub, four panels",
                      "The four panels of the 2×2 slide together first, then drop onto the hub. The cap (orange) is already on the spine.",
                      PREV / "hub_seated_exploded.png")

    # close-up of one arm locking a corner
    # panel A (SW) + hub, tight crop on the SW peg
    A = None
    for t in plan["tiles"]:
        if t["ix"] == 0 and t["iy"] == 0:
            A = B.panel(t["nx"], t["ny"], joints=t["joints"], joint_clr=plan["joint_clr"], open_ends=t["open_ends"])
            A = A.translate((t["ox"], t["oy"], 182))
    hub = B.hub_assembled(182, dlt, base=True).translate((h["x"], h["y"], 0))
    im = rend([(A, BLUE), (hub, ORANGE)], PREV / "arm_lock_closeup.png",
              az=-50, el=25, size=1400, center=np.array([170, 110, 185]), scale=18)
    compose_captioned(im, "How an arm locks a panel corner",
                      "The 14.05 peg presses into the existing 13.95 hole. The pad under the panel takes the load. The dovetail already stops the panels from dropping through or lifting off each other.",
                      PREV / "arm_lock_closeup.png")

    # full cabinet, 5 legs per shelf, labeled
    parts, offx, offy, h0 = five_leg_stack(plan)
    raw = render_parts(parts, PREV / "cabinet_5legs_raw.png", az=-48, el=18, size=1400,
                       center=np.array([200, 140, 200]), scale=(1400 * 2 * 0.88) / 520.0)
    labeled = label_dims(raw, size=1400)
    # add the leg-count caption (FIX the old "8 base + 8 standard")
    d = ImageDraw.Draw(labeled)
    caption = "5 legs per shelf: 1 center hub + 4 corner legs.  Two-tier insert: 5 base + 5 standard  (not 8+8)."
    # paint a bar at the bottom
    W, H = labeled.size
    d.rectangle((0, H - 86, W, H), fill=BG)
    d.text((40, H - 74), "380 × 260 mm shelf in a 400 × 280 × 400 mm cabinet", font=fnt(22, 700), fill=INK)
    d.text((40, H - 42), caption, font=fnt(18, 600), fill=ORANGE)
    out = PREV / "cabinet_5legs.png"
    labeled.save(out)
    print("  cabinet", out)
    return out

def slice_one(stl, out_name, dest_dir):
    dest = ROOT / "slice" / dest_dir
    dest.mkdir(parents=True, exist_ok=True)
    cmd = ["bash", str(ROOT / "slice" / "slice.sh"), str(stl), out_name, str(dest)]
    print("  slicing", stl, "->", out_name)
    subprocess.run(cmd, check=False)
    # parse gcode comments
    g = None
    for p in dest.rglob("*.gcode"):
        g = p
    info = {}
    if g and g.exists():
        txt = g.read_text(errors="ignore")
        for key, pat in {
            "grams": "total filament used [g] =",
            "time_model": "estimated printing time (normal mode) =",
            "layers": "total layers count =",
        }.items():
            for line in txt.splitlines():
                if pat in line.lower() or pat in line:
                    info[key] = line.split("=")[-1].strip() if "=" in line else line
        # bambu / orca variants
        import re
        m = re.search(r"total filament used \[g\]\s*=\s*([\d.]+)", txt, re.I)
        if m: info["grams"] = m.group(1)
        m = re.search(r"estimated printing time[^\n]*?=\s*([^\n]+)", txt, re.I)
        if m: info["time"] = m.group(1).strip()
        m = re.search(r"total layers count\s*=\s*(\d+)", txt, re.I)
        if m: info["layers"] = m.group(1)
        # also look at comments like ; model printing time
        m = re.search(r"model printing time:\s*([^\n;]+)", txt, re.I)
        if m: info["time_model"] = m.group(1).strip()
        m = re.search(r"total estimated time:\s*([^\n;]+)", txt, re.I)
        if m: info["time_total"] = m.group(1).strip()
        m = re.search(r"total filament used \[g\]\s*=\s*([\d.]+)|filament used \[g\]\s*=\s*([\d.]+)", txt, re.I)
    # copy 3mf if present
    for p in dest.rglob("*.gcode.3mf"):
        dest_3mf = PR / out_name
        dest_3mf.write_bytes(p.read_bytes())
        info["3mf"] = str(dest_3mf)
        info["3mf_kb"] = round(dest_3mf.stat().st_size / 1024, 1)
        print("  3mf", dest_3mf, info)
    print("  slice info", info)
    return info

def main():
    plan = export_stls()
    print("=== slide explainer ===")
    frames = slide_frames()
    section = joint_section()
    stop = end_stop_view()
    compose_slide_explainer(frames, section, stop)
    all_renders(plan)
    print("=== slice ===")
    infos = {}
    infos["hub_base"] = slice_one(HUB_STL / "plate_hub_base_182.stl",
                                  "4_hub_base_182_P1P_PLA_0.2mm.gcode.3mf", "hub_base_182")
    infos["corners_base"] = slice_one(STL / "plate_base_182_x4.stl",
                                      "5_corners_base_182_x4_P1P_PLA_0.2mm.gcode.3mf", "corners_base_182")
    infos["hub_std"] = slice_one(HUB_STL / "plate_hub_std_182.stl",
                                 "6_hub_std_182_P1P_PLA_0.2mm.gcode.3mf", "hub_std_182")
    (HUB_STL / "slice_info.json").write_text(json.dumps(infos, indent=2))
    print("DONE", infos)

if __name__ == "__main__":
    main()
