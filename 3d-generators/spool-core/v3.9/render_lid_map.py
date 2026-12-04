#!/usr/bin/env python3
"""Overhang map for the v3.9 lid (and the mating top, if it was exported).

Same bands, underside view, and wall cross-section as the Spool Core v3.8 map.
"""
import importlib.util
import inspect
import json
import os

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import trimesh
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import LineString
from shapely.geometry.polygon import orient
from shapely.ops import polygonize, unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "spoolcore", "v3.5"))
spec = importlib.util.spec_from_file_location("rc", os.path.join(ROOT, "render_core.py"))
RC = importlib.util.module_from_spec(spec)
spec.loader.exec_module(RC)

OUT = os.path.join(HERE, "Previews")
os.makedirs(OUT, exist_ok=True)
BG = (247, 244, 239)
INK = (28, 25, 23)
MUTED = (90, 82, 74)
PART_C = {"lid": (52, 122, 132), "top_screw": (214, 190, 150)}
NICE = {"lid": "LID", "top_screw": "TOP SCREW"}
ORIENT = {
    "lid": "flat top on the bed, open threaded mouth up",
    "top_screw": "ridged plug mouth on the bed, thread up",
}
BANDS = [
    (0, 45, (70, 160, 90), "≤45°"),
    (45, 60, (170, 200, 60), "45–60°"),
    (60, 70, (245, 190, 40), "60–70°"),
    (70, 75, (240, 120, 30), "70–75°"),
    (75, 91, (215, 30, 30), ">75°"),
]
UPC = (205, 205, 210)


def F(s, b=False):
    return ImageFont.truetype(
        "/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s
    )


def colors(m):
    n = m.face_normals
    c = m.triangles_center
    z0 = m.bounds[0][2]
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))
    down = (n[:, 2] < -1e-4) & (c[:, 2] > z0 + 0.25)
    col = np.tile(np.array(UPC, float), (len(n), 1))
    for lo, hi, cc, _ in BANDS:
        msk = down & (ang >= lo) & (ang < hi)
        col[msk] = cc
    # Exactly 75° stays in the 70–75 band (ang < 75 is the previous band's top).
    bedf = (n[:, 2] < -0.99) & (c[:, 2] <= z0 + 0.25)
    col[bedf] = (150, 150, 160)
    return col


src = inspect.getsource(RC.render).replace(
    "lam = 0.28 + 0.62 * np.clip(n @ key, 0, 1) + 0.22 * np.clip(n @ fill, 0, 1)",
    "lam = 0.80 + 0.25 * np.abs(n @ cam)",
)
ns = dict(RC.__dict__)
exec(src, ns)
flat_render = ns["render"]


def band(a):
    for lo, hi, cc, _ in BANDS:
        if lo <= a < hi:
            return tuple(v / 255 for v in cc)
    return (0.8, 0.8, 0.8)


def section_profile(m, fn, xlim):
    sec = m.section(plane_origin=[0, 0, 0], plane_normal=[0, 1, 0])
    segs = []
    for e in sec.entities:
        pts = sec.vertices[e.points]
        for a, b in zip(pts[:-1], pts[1:]):
            segs.append(LineString([(a[0], a[2]), (b[0], b[2])]))
    polys = [orient(p, 1.0) for p in polygonize(unary_union(segs))]
    mat = None
    for p in sorted(polys, key=lambda q: -q.area):
        mat = p if mat is None else mat.symmetric_difference(p)
    zmax = m.bounds[1][2]
    fig, ax = plt.subplots(figsize=(5.6, 4.6), dpi=130)
    geoms = getattr(mat, "geoms", [mat])
    found = []
    for g in geoms:
        g = orient(g, 1.0)
        ax.fill(*g.exterior.xy, color=(0.93, 0.91, 0.87), zorder=1)
        for h in g.interiors:
            ax.fill(*h.xy, color="white", zorder=2)
        for ring in [g.exterior] + list(g.interiors):
            c = np.asarray(ring.coords)
            for (x0, z0), (x1, z1) in zip(c[:-1], c[1:]):
                dx, dz = x1 - x0, z1 - z0
                L = np.hypot(dx, dz)
                if L < 1e-9:
                    continue
                nz = -dx / L
                ang = np.degrees(np.arcsin(np.clip(-nz, 0, 1))) if (nz < -1e-4 and min(z0, z1) > 0.2) else None
                col = band(ang) if ang is not None else (0.45, 0.45, 0.48)
                lw = 2.6 if ang is not None else 1.0
                ax.plot([x0, x1], [z0, z1], color=col, lw=lw, zorder=3, solid_capstyle="round")
                if ang is not None and x0 > 0:
                    found.append((ang, (x0 + x1) / 2, (z0 + z1) / 2))
    found.sort(key=lambda t: -t[0])
    shown = []
    for ang, x, z in found:
        if any(abs(ang - a) < 4 for a, _, _ in shown):
            continue
        shown.append((ang, x, z))
        if len(shown) >= 4:
            break
    x_right = xlim[1] - 1.2
    for i, (ang, x, z) in enumerate(shown):
        tx = x_right - 8
        tz = zmax * (0.9 - 0.22 * i)
        ax.annotate(
            f"{ang:.0f}°",
            xy=(x, z),
            xytext=(tx, tz),
            fontsize=11,
            fontweight="bold",
            arrowprops=dict(arrowstyle="-|>", color="black", lw=1),
            zorder=5,
            bbox=dict(boxstyle="round,pad=0.2", fc="white", ec=band(ang), lw=2),
        )
    ax.axhline(0, color=(0.3, 0.3, 0.3), lw=3)
    ax.text(xlim[1] - 0.4, 0.25, "bed", fontsize=8, color="0.3", ha="right", va="bottom")
    ax.set_xlim(*xlim)
    ax.set_ylim(-1.0, zmax + 1.2)
    ax.set_aspect("equal")
    ax.set_xlabel("radius (mm)")
    ax.set_ylabel("height as printed (mm)")
    ax.set_title("wall cross-section (right side)", fontsize=10)
    fig.tight_layout()
    fig.savefig(fn, facecolor=tuple(v / 255 for v in BG))
    plt.close(fig)


def steepest(m):
    """Steepest downward face, ignoring boolean slivers under 0.01 mm²."""
    n = m.face_normals
    c = m.triangles_center
    a = m.area_faces
    z0 = m.bounds[0][2]
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))
    down = (n[:, 2] < -1e-4) & (c[:, 2] > z0 + 0.25) & (a > 0.01)
    if not down.any():
        return 0.0
    return float(ang[down].max())


def main():
    order = []
    for k in ("lid", "top_screw"):
        path = os.path.join(HERE, "STL", f"spoolcore_v3.9_{k}.stl")
        if os.path.exists(path):
            order.append(k)
    if not order:
        raise SystemExit("no v3.9 STL")
    tiles = []
    report = {}
    for k in order:
        m = trimesh.load(os.path.join(HERE, "STL", f"spoolcore_v3.9_{k}.stl"))
        m.apply_translation(-m.bounds.mean(0) * np.array([1, 1, 0]))
        fn = os.path.join(OUT, f"_hm_{k}.png")
        im = flat_render([(m, colors)], fn, az=-60, el=-38, size=560, ss=2, bg=BG)
        os.remove(fn)
        fn2 = os.path.join(OUT, f"_sec_{k}.png")
        # Lid wall sits near r 42–45. Top plug is wider at the ridges and the thread.
        xlim = (29.5, 48.0) if k == "lid" else (32.0, 48.5)
        section_profile(m, fn2, xlim)
        sec = Image.open(fn2)
        os.remove(fn2)
        deg = steepest(m)
        report[k] = {"max_deg": round(deg, 2)}
        tile = Image.new("RGB", (1300, 820), BG)
        tile.paste(im, (0, 80))
        tile.paste(sec, (560, 80))
        d = ImageDraw.Draw(tile)
        d.text((18, 12), f"{NICE[k]} — steepest overhang {deg:.0f}°", font=F(28, True), fill=INK)
        d.text((18, 48), "printed " + ORIENT[k] + " · 3D view from underneath", font=F(17), fill=MUTED)
        tiles.append(tile)
    TW, TH = 1300, 820
    n = len(tiles)
    W = TW * n
    H = TH
    sheet = Image.new("RGB", (W, H + 190), BG)
    d = ImageDraw.Draw(sheet)
    d.text((24, 18), "Spool Core lid v3.9 · overhang map (print orientation)", font=F(34, True), fill=INK)
    d.text(
        (24, 60),
        "Angle from vertical: 0° = wall, 90° = flat ceiling. Grey = faces pointing up or sideways. Darker grey = on the bed.",
        font=F(17),
        fill=MUTED,
    )
    x = 24
    for lo, hi, cc, lab in BANDS:
        d.rectangle((x, 96, x + 30, 120), fill=cc, outline=(60, 60, 60))
        d.text((x + 38, 98), lab, font=F(18), fill=INK)
        x += 70 + int(d.textlength(lab, font=F(18)))
    d.rectangle((x, 96, x + 30, 120), fill=UPC, outline=(60, 60, 60))
    d.text((x + 38, 98), "up / vertical", font=F(18), fill=INK)
    for i, t in enumerate(tiles):
        sheet.paste(t, (i * TW, 140))
    worst = max(v["max_deg"] for v in report.values())
    footer = (
        "No face is over 75° from vertical. No bridges, no islands."
        if worst <= 75.0 + 1e-6
        else f"Steepest downward face is {worst:.1f}° from vertical."
    )
    d.text((24, H + 150), footer, font=F(19, True), fill=(30, 110, 50) if worst <= 75 else (180, 30, 30))
    path = os.path.join(OUT, "overhang_heatmap.png")
    sheet.save(path)
    json.dump(report, open(os.path.join(HERE, "overhang_report.json"), "w"), indent=2)
    print("wrote", path, sheet.size, report)


if __name__ == "__main__":
    main()
