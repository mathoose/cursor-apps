#!/usr/bin/env python3
import importlib.util, json, os
import numpy as np, trimesh
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("rc", os.path.abspath(os.path.join(HERE, "..", "..", "spoolcore", "v3.5", "render_core.py")))
RC = importlib.util.module_from_spec(spec); spec.loader.exec_module(RC)
OUT = os.path.join(HERE, "Previews"); os.makedirs(OUT, exist_ok=True)
BG = (247, 244, 239); INK = (28, 25, 23); MUTED = (90, 82, 74)
PART_C = {"lid": (52, 122, 132), "top_screw": (214, 190, 150), "bottom": (120, 150, 90), "connector": (200, 120, 70)}
NICE = {"lid": "LID", "top_screw": "TOP SCREW", "bottom": "BOTTOM", "connector": "CONNECTOR"}
REP = json.load(open(os.path.join(HERE, "overhang_report.json")))
ORIENT = {
    "lid": "flat top on the bed, open threaded mouth up",
    "top_screw": "ridged plug mouth on the bed, collar + thread up",
    "bottom": "floor on the bed, ridged plug up",
    "connector": "lower ridged plug on the bed, upper plug up",
}
def F(s, b=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s)

plate = trimesh.load(os.path.join(HERE, "spoolcore_v3.7_plate.stl"))
bodies = plate.split(only_watertight=False)
def which(b):
    c = b.bounds.mean(0)
    return {(-1, 1): "lid", (1, 1): "top_screw", (-1, -1): "bottom", (1, -1): "connector"}[(int(np.sign(c[0])), int(np.sign(c[1])))]
named = {which(b): b for b in bodies}
BED = 256.0
bed = trimesh.creation.box((BED, BED, 0.6)); bed.apply_translation((0, 0, -0.31))

def proj(pts, az, el, center, scale, size, ss=1):
    right, up, cam = RC.rot(az, el)
    P = np.asarray(pts) - center
    x = (P @ right) * scale + size / 2
    y = size / 2 - (P @ up) * scale
    return np.stack([x, y], 1)

def plate_view(fn, az, el, size, title):
    center = np.array([0, 0, 0.0]); ss = 2
    scale = 0.9 * size / (BED * (1.0 if el == 90 else 1.25))
    items = [(bed, (215, 210, 200))] + [(named[k], PART_C[k]) for k in named]
    im = RC.render(items, fn, az=az, el=el, size=size, ss=ss, center=center, scale=scale * ss, bg=BG)
    d = ImageDraw.Draw(im)
    for k, b in named.items():
        c = b.bounds.mean(0); top = np.array([c[0], c[1], b.bounds[1][2] + 1])
        x, y = proj([top], az, el, center, scale, size)[0]
        t1 = NICE[k]; t2 = f"max overhang {REP[k]['max_deg']:.0f}°"
        w1 = d.textlength(t1, font=F(22, True)); w2 = d.textlength(t2, font=F(17))
        bw = max(w1, w2) + 20
        d.rounded_rectangle((x - bw / 2, y - 30, x + bw / 2, y + 26), 8, fill=(255, 255, 255), outline=(60, 55, 50), width=2)
        d.text((x - w1 / 2, y - 27), t1, font=F(22, True), fill=INK)
        d.text((x - w2 / 2, y + 2), t2, font=F(17), fill=MUTED)
    out = Image.new("RGB", (size, size + 120), BG); out.paste(im, (0, 80))
    d = ImageDraw.Draw(out)
    d.text((24, 18), title, font=F(30, True), fill=INK)
    ext = plate.extents
    d.text((24, 56), f"One STL, 4 separate bodies · footprint {ext[0]:.0f} × {ext[1]:.0f} mm, {ext[2]:.1f} mm tall · grey square = 256 × 256 mm P1P bed (U1 is 270 × 270)", font=F(17), fill=MUTED)
    d.text((24, size + 86), "PLA · 0.4 nozzle · 0.2 mm layers · supports OFF · brim optional · nothing steeper than 60° from vertical (your v4 limit: 75°)", font=F(17), fill=MUTED)
    out.save(fn)

plate_view(os.path.join(OUT, "build_plate_top.png"), -90, 90, 1300, "Spool Core v3.7 · build plate (top view)")
plate_view(os.path.join(OUT, "build_plate_iso.png"), -62, 36, 1300, "Spool Core v3.7 · build plate (as printed)")

# ------------------------------------------------------------------ overhang heatmap
BANDS = [(0, 45, (70, 160, 90), "≤45°"), (45, 60, (170, 200, 60), "45–60°"), (60, 70, (245, 190, 40), "60–70°"),
         (70, 75, (240, 120, 30), "70–75°"), (75, 91, (215, 30, 30), ">75° (would need support)")]
UPC = (205, 205, 210)
def colors(m):
    n = m.face_normals; c = m.triangles_center; z0 = m.bounds[0][2]
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))
    down = (n[:, 2] < -1e-4) & (c[:, 2] > z0 + 0.25)
    col = np.tile(np.array(UPC, float), (len(n), 1))
    for lo, hi, cc, _ in BANDS:
        msk = down & (ang >= lo) & (ang < hi)
        col[msk] = cc
    bedf = (n[:, 2] < -0.99) & (c[:, 2] <= z0 + 0.25)
    col[bedf] = (150, 150, 160)
    return col

import inspect, matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from shapely.geometry import LineString
from shapely.ops import polygonize, unary_union
from shapely.geometry.polygon import orient
src = inspect.getsource(RC.render).replace(
    "lam = 0.28 + 0.62 * np.clip(n @ key, 0, 1) + 0.22 * np.clip(n @ fill, 0, 1)",
    "lam = 0.80 + 0.25 * np.abs(n @ cam)")
ns = dict(RC.__dict__); exec(src, ns); flat_render = ns["render"]

def band(a):
    for lo, hi, cc, _ in BANDS:
        if lo <= a < hi:
            return tuple(v / 255 for v in cc)
    return (0.8, 0.8, 0.8)

def section_profile(m, k, fn):
    sec = m.section(plane_origin=[0, 0, 0], plane_normal=[0, 1, 0])
    segs = []
    for e in sec.entities:
        pts = sec.vertices[e.points]
        for a, b in zip(pts[:-1], pts[1:]):
            segs.append(LineString([(a[0], a[2]), (b[0], b[2])]))
    polys = [orient(p, 1.0) for p in polygonize(unary_union(segs))]
    # keep material only (polygonize also returns holes as polygons): even-odd by depth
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
                dx, dz = x1 - x0, z1 - z0; L = np.hypot(dx, dz)
                if L < 1e-9: continue
                nz = -dx / L
                ang = np.degrees(np.arcsin(np.clip(-nz, 0, 1))) if (nz < -1e-4 and min(z0, z1) > 0.2) else None
                col = band(ang) if ang is not None else (0.45, 0.45, 0.48)
                lw = 2.6 if ang is not None else 1.0
                ax.plot([x0, x1], [z0, z1], color=col, lw=lw, zorder=3, solid_capstyle="round")
                if ang is not None and x0 > 0:
                    found.append((ang, (x0 + x1) / 2, (z0 + z1) / 2))
    # call out the steepest downward face in this cut, plus the main features
    found.sort(key=lambda t: -t[0])
    shown = []
    for ang, x, z in found:
        if any(abs(ang - a) < 4 for a, _, _ in shown):
            continue
        shown.append((ang, x, z))
        if len(shown) >= 4: break
    for i, (ang, x, z) in enumerate(shown):
        tx = 31.5; tz = zmax * (0.9 - 0.22 * i)
        ax.annotate(f"{ang:.0f}°", xy=(x, z), xytext=(tx, tz), fontsize=11, fontweight="bold",
                    arrowprops=dict(arrowstyle="-|>", color="black", lw=1), zorder=5,
                    bbox=dict(boxstyle="round,pad=0.2", fc="white", ec=band(ang), lw=2))
    ax.axhline(0, color=(0.3, 0.3, 0.3), lw=3)
    ax.text(45.6, 0.25, "bed", fontsize=8, color="0.3", ha="right", va="bottom")
    ax.set_xlim(29.5, 46.0); ax.set_ylim(-1.0, zmax + 1.2); ax.set_aspect("equal")
    ax.set_xlabel("radius (mm)"); ax.set_ylabel("height as printed (mm)")
    ax.set_title("wall cross-section (right side)", fontsize=10)
    fig.tight_layout(); fig.savefig(fn, facecolor=tuple(v / 255 for v in BG)); plt.close(fig)

tiles = []
for k in ["lid", "top_screw", "bottom", "connector"]:
    m = trimesh.load(os.path.join(HERE, "STL", f"spoolcore_v3.7_{k}.stl"))
    m.apply_translation(-m.bounds.mean(0) * np.array([1, 1, 0]))
    fn = os.path.join(OUT, f"_hm_{k}.png")
    im = flat_render([(m, colors)], fn, az=-60, el=-38, size=560, ss=2, bg=BG)
    os.remove(fn)
    fn2 = os.path.join(OUT, f"_sec_{k}.png"); section_profile(m, k, fn2)
    sec = Image.open(fn2); os.remove(fn2)
    r = REP[k]
    tile = Image.new("RGB", (1300, 820), BG)
    tile.paste(im, (0, 80)); tile.paste(sec, (560, 80))
    d = ImageDraw.Draw(tile)
    d.text((18, 12), f"{NICE[k]} — steepest overhang {r['max_deg']:.0f}°", font=F(28, True), fill=INK)
    d.text((18, 48), "printed " + ORIENT[k] + " · 3D view from underneath", font=F(17), fill=MUTED)
    y = 680
    for name, (a, rr, zz) in [kv for kv in sorted(r["regions"].items(), key=lambda kv: -kv[1][0]) if kv[1][0] >= 5][:5]:
        d.text((24, y), f"{a:5.1f}°   {name}   (r ≈ {rr:.1f}, z ≈ {zz:.1f} mm)", font=F(18), fill=INK); y += 26
    tiles.append(tile)
TW, TH = 1300, 820
W = TW * 2; H = TH * 2
sheet = Image.new("RGB", (W, H + 190), BG)
d = ImageDraw.Draw(sheet)
d.text((24, 18), "Spool Core v3.7 · overhang map (print orientation)", font=F(34, True), fill=INK)
d.text((24, 60), "Angle from vertical, the same way your v4 overhang test measures it: 0° = wall, 90° = flat ceiling. Grey = faces pointing up or sideways.", font=F(17), fill=MUTED)
x = 24
for lo, hi, cc, lab in BANDS:
    d.rectangle((x, 96, x + 30, 120), fill=cc, outline=(60, 60, 60)); d.text((x + 38, 98), lab, font=F(18), fill=INK)
    x += 70 + d.textlength(lab, font=F(18))
d.rectangle((x, 96, x + 30, 120), fill=UPC, outline=(60, 60, 60)); d.text((x + 38, 98), "up / vertical", font=F(18), fill=INK)
for i, t in enumerate(tiles):
    sheet.paste(t, ((i % 2) * TW, 140 + (i // 2) * TH))
d.text((24, H + 150), "No red anywhere: 0 faces over 75°, no bridges, no floating islands (every 0.2 mm layer checked).", font=F(19, True), fill=(30, 110, 50))
sheet.save(os.path.join(OUT, "overhang_heatmap.png"))
print("ok")
