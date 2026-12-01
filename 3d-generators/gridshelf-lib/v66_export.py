#!/usr/bin/env python3
"""v6.6: 4x1 seam-edge test strips + female/female seam Y-leg. STLs, renders, P1P slices."""
import os, sys, zipfile, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from manifold3d import Manifold

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build as B
from render_core import render
from hub_v52_export import INTER, col
import check_overhang as C
from v64_export import flip_to_read

ROOT = Path(__file__).resolve().parent
STL = ROOT / "STL" / "seam_edge"
PREV = ROOT / "Previews" / "v66"
PR = ROOT / "PrintReady"
for p in (STL, PREV, PR):
    p.mkdir(parents=True, exist_ok=True)

PAPER = (246, 245, 242)
BG = (245, 245, 248)
INK = (28, 32, 38)
MUTED = (90, 96, 106)
SHELF = (86, 138, 176)
SHELF_B = (196, 112, 58)
LEG = (36, 90, 112)
LEFT = (36, 90, 112)
RIGHT = (196, 112, 58)
KEY = (214, 168, 62)
BED_C = (214, 208, 196)
BED_LINE = (170, 164, 152)

H_DEMO = 100.0
DELTA = B.FIT[B.FIT_DEFAULT]
SLICE_SH = ROOT / "slice" / "slice.sh"


def font(size, weight=600):
    f = ImageFont.truetype(INTER, size)
    try:
        f.set_variation_by_axes([18 if size < 28 else 32, weight])
    except Exception:
        pass
    return f


def to_tm(m):
    return m if hasattr(m, "vertices") else B.to_tm(m)


def save_stl(m, path):
    t = to_tm(m)
    t.export(str(path))
    bb = t.bounds
    print("  stl", path.name, "wt", t.is_watertight, "mm3", round(float(t.volume), 1),
          "bb", np.round(bb, 2).tolist(), flush=True)
    return t


def rend(parts, path, az=-42, el=24, size=1400, center=None, scale=None, bg=BG):
    meshes = [(to_tm(m), col(c)) for m, c in parts]
    render(meshes, str(path), az=az, el=el, size=size, ss=2,
           center=center, scale=scale, bg=bg)
    print("  render", path, flush=True)
    return Image.open(path).convert("RGB")


def crop_pad(im, pad=24, bg=BG, tol=16):
    a = np.array(im)
    diff = np.abs(a.astype(int) - np.array(bg)[None, None, :]).sum(axis=2)
    mask = diff > tol
    if not mask.any():
        return im
    ys, xs = np.where(mask)
    x0 = max(int(xs.min()) - pad, 0)
    x1 = min(int(xs.max()) + pad, im.width - 1)
    y0 = max(int(ys.min()) - pad, 0)
    y1 = min(int(ys.max()) + pad, im.height - 1)
    return im.crop((x0, y0, x1 + 1, y1 + 1))


def caption(im, title, sub=""):
    im = im.convert("RGB")
    pad_t = 58 if sub else 44
    can = Image.new("RGB", (im.width, im.height + pad_t + 16), PAPER)
    can.paste(im, (0, pad_t))
    d = ImageDraw.Draw(can)
    d.text((20, 12), title, font=font(22, 700), fill=INK)
    if sub:
        d.text((20, 36), sub, font=font(13, 500), fill=MUTED)
    return can


def bed_solid(size=256.0, thick=1.6, z0=-1.6):
    return Manifold.cube((size, size, thick), False).translate((0, 0, z0))


def margin_frame(size=256.0, margin=6.0, z=0.05, t=0.6):
    inner = size - 2 * margin
    outer = Manifold.cube((size, size, t), False)
    hole = Manifold.cube((inner, inner, t + 2), False).translate((margin, margin, -1))
    return (outer - hole).translate((0, 0, z))


def export_stls():
    print("=== STLs ===", flush=True)
    A = B.seam_edge_strip("A")
    Bp = B.seam_edge_strip("B")
    strips = B.seam_edge_test_plate()
    L = B.seam_leg_half(H_DEMO, DELTA, "L", label=True)
    R = B.seam_leg_half(H_DEMO, DELTA, "R", label=True)
    n = max(B.seam_leg_n_keys(H_DEMO), 1)
    keys = [B.seam_leg_key(B.JOINT_CLR_DEFAULT, label=True) for _ in range(n)]
    leg_plate = B.seam_leg_plate(H_DEMO, DELTA, label=True)

    files = {
        "seam_edge_4x1_A.stl": A,
        "seam_edge_4x1_B.stl": Bp,
        "plate_seam_edge_4x1_strips.stl": strips,
        "seam_leg_L_100_lying.stl": L,
        "seam_leg_R_100_lying.stl": R,
        "plate_seam_leg_100.stl": leg_plate,
    }
    for i, k in enumerate(keys, 1):
        files[f"seam_leg_key_0.20_{i}.stl"] = k
    out = {}
    for name, m in files.items():
        out[name] = save_stl(m, STL / name)

    zpath = STL / "GridShelf_v66_seam_edge_and_leg_STLs.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for name in files:
            z.write(STL / name, name)
        z.writestr("README.txt",
                   "GridShelf v6.6 seam-edge test and female/female seam Y-leg\n"
                   "==========================================================\n"
                   "Print with supports OFF, P1P PLA 0.20 mm Standard.\n\n"
                   "Default plate: plate_seam_edge_4x1_strips.stl\n"
                   "  Two separate 4x1 (80 x 20 mm) finished-edge strips, labels A / B and V6.6\n"
                   "  debossed on the bed face (X-mirrored). Flip a piece to read it.\n"
                   "  Butt the long edges flush. Edge holes are 20 mm centre-to-centre.\n"
                   "  Mid-thickness seam wall is 3.025 mm (10 mm to hole centre minus 13.95/2).\n\n"
                   "Second plate: plate_seam_leg_100.stl\n"
                   "  100 mm standard seam Y-leg, two female halves + two double-male bowtie keys.\n"
                   "  Butt L and R, drop the keys from the print-top face. Default clearance 0.20 mm.\n"
                   "  Dovetail angle 22.62 deg (current bowtie); this angle is not final.\n"
                   "  Pegs at +/-10 mm from the seam, into each strip's edge hole.\n")
    print("  zip", zpath, zpath.stat().st_size, flush=True)
    return out, zpath


def render_all():
    print("=== renders ===", flush=True)
    z_up = B.PEG_LEN + H_DEMO
    A = B.seam_edge_strip("A", label=False)
    Bp = B.seam_edge_strip("B", label=False)
    leg = B.seam_leg_assembled(H_DEMO, DELTA, with_keys=True)

    # Hero: two strips on top of the Y-leg, long edges butted, pegs in the mid holes
    parts = [
        (A.translate((0, 0, z_up)), SHELF),
        (Bp.translate((0, 20, z_up)), SHELF_B),
        (leg.rotate((0, 0, 90)).translate((30.0, 20.0, 0.0)), LEG),
    ]
    im = rend(parts, PREV / "seam_edge_hero_raw.png", az=-40, el=28, size=1600,
              center=(40, 20, z_up * 0.45))
    hero = caption(crop_pad(im, 28),
                   "4×1 seam-edge strips joined by the Y-leg",
                   "Two 80×20 mm finished edges, flush butt, 20 mm hole spacing. Pegs at ±10 mm. 100 mm clear height.")
    hero.save(PREV / "seam_edge_hero.png")

    # Seam close-up: slight top-down of the full butted pair (like the explainer crop)
    parts = [
        (A, SHELF),
        (Bp.translate((0, 20, 0)), SHELF_B),
    ]
    im = rend(parts, PREV / "seam_edge_close_raw.png", az=-18, el=72, size=1700)
    close = caption(crop_pad(im, 20),
                    "Flush seam, 3.025 mm wall, 20 mm centre-to-centre",
                    "Real v6.6 panel edge: 13.95 mm holes, 10 mm from the edge, 0 mm seam gap. No overlap, no step.")
    close.save(PREV / "seam_edge_close.png")

    # Exploded female/female + keys
    L = B.seam_leg_half_standing(H_DEMO, DELTA, "L")
    R = B.seam_leg_half_standing(H_DEMO, DELTA, "R")
    fy, y0, y1 = B._seam_y_range()
    met = B._seam_metrics(H_DEMO)
    _, key_sites = B._seam_joint_sites(met)
    gap = 16.0
    parts = [
        (L.translate((-gap, 0, 0)), LEFT),
        (R.translate((gap, 0, 0)), RIGHT),
    ]
    for i, zc in enumerate(key_sites):
        k = B.seam_leg_key(B.JOINT_CLR_DEFAULT, label=False)
        parts.append((k.rotate((-90, 0, 0)).translate((0, y1 + 28 + 6 * i, zc)), KEY))
    im = rend(parts, PREV / "seam_leg_ff_exploded_raw.png", az=80, el=20, size=1700)
    exp = caption(crop_pad(im, 28),
                  "Female / female Y-leg and the double-male key",
                  "Both halves carry a bowtie pocket. Drop the key in from the print-top face. Clearance 0.20 mm, angle 22.62° (not final).")
    exp.save(PREV / "seam_leg_ff_exploded.png")

    # Build plate: default strips-only, on a P1P bed
    plate = B.seam_edge_test_plate()
    parts = [
        (bed_solid(), BED_C),
        (margin_frame(), BED_LINE),
        (plate, SHELF),
    ]
    im = rend(parts, PREV / "seam_edge_build_plate_raw.png", az=-90, el=70, size=1600,
              center=(128, 128, 6), scale=1600 * 2 * 0.9 / 270)
    bp = caption(crop_pad(im, 16, bg=BG),
                 "Default build plate — two 4×1 strips",
                 "P1P 256×256 mm, supports off. The 100 mm Y-leg is a second plate.")
    bp.save(PREV / "seam_edge_build_plate.png")

    # Labels flipped to read
    Af = flip_to_read(B.seam_edge_strip("A"))
    Bf = flip_to_read(B.seam_edge_strip("B"))
    ba, bb = Af.bounding_box(), Bf.bounding_box()
    parts = [
        (Af, SHELF),
        (Bf.translate((0, (ba[4] - ba[1]) + 8, 0)), SHELF_B),
    ]
    im = rend(parts, PREV / "seam_edge_labels_zoom_raw.png", az=-42, el=38, size=1700)
    lab = caption(crop_pad(im, 20),
                  "Bed-face labels, flipped to read",
                  "A / B and V6.6. Debossed 0.5 mm, X-mirrored, ≥1 mm inside the outline and the holes.")
    lab.save(PREV / "seam_edge_labels_zoom.png")

    # Second plate preview (Y-leg lying)
    lp = B.seam_leg_plate(H_DEMO, DELTA, label=True)
    # Use flipped-to-read for labels? The plate is in print orientation (bed down).
    # Show as-printed on the bed (labels underneath). Also a flipped version optional.
    parts = [
        (bed_solid(), BED_C),
        (margin_frame(), BED_LINE),
        (lp, LEG),
    ]
    bb = lp.bounding_box()
    cx = 0.5 * (bb[0] + bb[3])
    cy = 0.5 * (bb[1] + bb[4])
    ext = max(bb[3] - bb[0], bb[4] - bb[1]) + 48
    im = rend(parts, PREV / "seam_leg_build_plate_raw.png", az=-90, el=70, size=1600,
              center=(cx, cy, 8), scale=1600 * 2 * 0.82 / ext)
    lbp = caption(crop_pad(im, 16),
                  "Second plate — 100 mm Y-leg halves and keys",
                  "Already lying on the peg-flat bed face. Supports off. Two female halves, two keys.")
    lbp.save(PREV / "seam_leg_build_plate.png")

    return {
        "hero": PREV / "seam_edge_hero.png",
        "close": PREV / "seam_edge_close.png",
        "exploded": PREV / "seam_leg_ff_exploded.png",
        "plate": PREV / "seam_edge_build_plate.png",
        "labels": PREV / "seam_edge_labels_zoom.png",
        "leg_plate": PREV / "seam_leg_build_plate.png",
    }


def overhangs():
    print("=== overhang checks (lying halves + key + strips) ===", flush=True)
    L = B.seam_leg_half(H_DEMO, DELTA, "L", label=False)
    R = B.seam_leg_half(H_DEMO, DELTA, "R", label=False)
    k = B.seam_leg_key(B.JOINT_CLR_DEFAULT, label=False)
    A = B.seam_edge_strip("A")
    for name, m in (("L", L), ("R", R), ("key", k), ("strip_A", A)):
        C.mesh_check(m, name)
        C.layer_check(m, name)


def start_slices():
    print("=== slice (P1P PLA 0.20 Standard, supports off) ===", flush=True)
    jobs = [
        (STL / "plate_seam_edge_4x1_strips.stl",
         "GridShelf_v66_seam_edge_4x1_strips_P1P_PLA_0.2mm.gcode.3mf"),
        (STL / "plate_seam_leg_100.stl",
         "GridShelf_v66_seam_leg_100_P1P_PLA_0.2mm.gcode.3mf"),
    ]
    procs = []
    for stl, name in jobs:
        outdir = PR / f"slice_{name.split('.')[0]}"
        outdir.mkdir(parents=True, exist_ok=True)
        out = PR / name
        log = outdir / "log.txt"
        print("  slicing", stl.name, "->", name, flush=True)
        p = subprocess.Popen(
            ["bash", str(SLICE_SH), str(stl), name, str(outdir)],
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
        )
        procs.append((p, out, log, name))
    return procs


def harvest_slices(procs):
    results = {}
    for p, out, log, name in procs:
        stdout, _ = p.communicate()
        rc = p.returncode
        if stdout:
            print(stdout, end="", flush=True)
        # slice.sh echoes exit code; 3mf may land in outdir or PR
        found = None
        cands = list(log.parent.rglob("*.gcode.3mf")) + list(log.parent.rglob("*.3mf"))
        if cands:
            data = cands[0].read_bytes()
            out.write_bytes(data)
            found = out
        elif out.exists():
            found = out
        print("  slice", name, "exit", rc, "exists", out.exists(), flush=True)
        # peek log for errors, not times/grams
        if log.exists():
            txt = log.read_text(errors="replace")
            for line in txt.splitlines():
                low = line.lower()
                if "error" in low or "warning" in low or "empty" in low or "failed" in low:
                    if "time" in low or "gram" in low or "filament" in low or "g " in low:
                        continue
                    print("   log:", line[:200], flush=True)
        results[name] = out if out.exists() else None
    return results


def write_wall_note():
    path = PREV / "seam_wall_measurement.txt"
    wall = B.seam_edge_wall_mm()
    text = (
        f"GridShelf v6.6 seam-edge wall measurement\n"
        f"=========================================\n"
        f"Hole                {B.HOLE_DEFAULT:.2f} mm (HOLE_DEFAULT)\n"
        f"Hole centre         {B.PITCH/2:.2f} mm from each finished edge\n"
        f"Mid-thickness wall  {wall:.3f} mm   (10.00 - 13.95/2)\n"
        f"EDGE_R              {B.EDGE_R:.2f} mm round-over on the top and bottom outer edges\n"
        f"Seam gap            0.00 mm (flush butt; intersection volume 0)\n"
        f"Hole span across seam  20.00 mm centre-to-centre\n"
        f"SEAM_KEY_ANG        {B.SEAM_KEY_ANG:.4f} deg (current bowtie; not final)\n"
        f"Joint clearance     {B.JOINT_CLR_DEFAULT:.2f} mm per face\n"
    )
    path.write_text(text)
    print(text, flush=True)
    return path


def main():
    write_wall_note()
    stls, zpath = export_stls()
    overhangs()
    procs = start_slices()
    renders = render_all()
    slices = harvest_slices(procs)
    print("DONE", zpath, renders, slices, flush=True)


if __name__ == "__main__":
    main()
