#!/usr/bin/env python3
"""Pin test v4.1 overhang map (same style as the v3.2 / v4 maps)."""
sys_path_dummy = 0
import importlib.util, inspect, json, math, os, sys
import numpy as np, trimesh
from PIL import Image, ImageDraw, ImageFont
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from shapely.geometry import LineString
from shapely.ops import polygonize, unary_union
from shapely.geometry.polygon import orient
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = HERE
import os, sys; sys.path.insert(0, HERE)
import build_v41 as V
spec = importlib.util.spec_from_file_location("rc", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "spoolcore", "v3.5", "render_core.py")))
RC = importlib.util.module_from_spec(spec); spec.loader.exec_module(RC)
OUT = os.path.join(HERE, "Previews")
BG = (247, 244, 239); INK = (28, 25, 23); MUTED = (90, 82, 74)
VER = json.load(open(os.path.join(HERE, "verify.json")))
LC = VER["layers"]
GAP = json.load(open(os.path.join(HERE, "gap_survival.json")))
FEAT = json.load(open(os.path.join(HERE, "feature_locations.json")))
def F(s, b=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s)
YA = V.YA; CL = V.CLEAR; SG = {"A": 1, "B": -1}; leaf_x = V.leaf_x; ANG = V.ALPHA

BANDS = [(0, 45.05, (70, 160, 90), "≤45°"), (45.05, 60, (170, 200, 60), "45–60°"), (60, 70, (245, 190, 40), "60–70°"),
         (70, 75.05, (240, 120, 30), "70–75° (75° = your limit)"), (75.05, 91, (215, 30, 30), ">75° (would need support)")]
UPC = (205, 205, 210); BEDC = (150, 150, 160); CUTC = (150, 190, 225)
def band_rgb(a):
    for lo, hi, cc, _ in BANDS:
        if lo <= a < hi: return cc
    return UPC
def colors(m):
    n = m.face_normals; c = m.triangles_center; ar = m.area_faces
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))
    down = (n[:, 2] < -1e-4) & (c[:, 2] > 0.05) & (ar > 1e-4)
    col = np.tile(np.array(UPC, float), (len(n), 1))
    for lo, hi, cc, _ in BANDS:
        col[down & (ang >= lo) & (ang < hi)] = cc
    col[(n[:, 2] < -0.99) & (c[:, 2] <= 0.05)] = BEDC
    return col
def colors_cut_at(zc):
    def f(m):
        col = colors(m); n = m.face_normals; c = m.triangles_center
        col[(n[:, 2] < -0.99) & (np.abs(c[:, 2] - zc) < 1e-3)] = CUTC
        return col
    return f
src = inspect.getsource(RC.render).replace(
    "lam = 0.28 + 0.62 * np.clip(n @ key, 0, 1) + 0.22 * np.clip(n @ fill, 0, 1)",
    "lam = 0.80 + 0.25 * np.abs(n @ cam)")
ns = dict(RC.__dict__); exec(src, ns); flat_render = ns["render"]

S = os.path.join(HERE, "STL")
bar = trimesh.load(os.path.join(S, "pin_test_v4.1_body_bar.stl"))
leaves = {}
for s in "AB":
    for i in range(4):
        leaves[(s, i)] = trimesh.load(os.path.join(S, f"pin_test_v4.1_leaf_{s}_{CL[s]:.2f}_{V.lab_leaf(i)}deg.stl"))
plate = trimesh.load(os.path.join(HERE, "Pin_test_v4.1_plate.stl"))

# face stats (normals), steepest real faces per body
def face_stats(tm):
    n = tm.face_normals; a = tm.area_faces; c = tm.triangles_center
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], -1, 1)))
    m_ = (n[:, 2] < -1e-9) & (c[:, 2] > 1e-4)
    real = m_ & (a > 1e-4)
    return dict(max_real=round(float(ang[real].max()), 2), sliver_area_over75=float(a[m_ & (ang > 75.05)].sum()),
                area_ge_44_9=round(float(a[real & (ang >= 44.9)].sum()), 2),
                z_45=[round(float(c[real & (ang >= 44.9), 2].min()), 2), round(float(c[real & (ang >= 44.9), 2].max()), 2)])
FS = {"bar": face_stats(bar)}
for (s, i), m in leaves.items(): FS[f"leaf_{s}{V.lab_leaf(i)}"] = face_stats(m)
json.dump(FS, open(os.path.join(HERE, "face_stats.json"), "w"), indent=1)
print(json.dumps(FS))

CEN = np.array([0, 0, 3.0])
def tile(items, az, el, title, sub, w=1300, h=700, scale=None):
    fn = os.path.join(OUT, "_t.png")
    im = flat_render(items, fn, az=az, el=el, size=w, ss=2, center=CEN, scale=scale, bg=BG, aspect=w / (h - 90))
    os.remove(fn)
    t = Image.new("RGB", (w, h), BG); t.paste(im, (0, 90))
    d = ImageDraw.Draw(t)
    d.text((18, 12), title, font=F(28, True), fill=INK); d.text((18, 50), sub, font=F(17), fill=MUTED)
    return t, d
def put_labels(d, az, el, items, sc, w=1300, h=610):
    right, up, cam = RC.rot(az, el)
    for txt, p, col in items:
        P = np.asarray(p) - CEN
        x = (P @ right) * sc / 2 + w / 2; y = h / 2 - (P @ up) * sc / 2 + 90
        tw = d.textlength(txt, font=F(18, True))
        d.rounded_rectangle((x - tw / 2 - 7, y - 14, x + tw / 2 + 7, y + 14), 7, fill=(255, 255, 255), outline=col, width=3)
        d.text((x - tw / 2, y - 11), txt, font=F(18, True), fill=INK)
A_C, B_C = (32, 118, 130), (118, 82, 160)
SC = 2 * 7.6
def nm(s, i): return f"{CL[s]:.2f} · {ANG[i]:.0f}°"
tA, dA = tile([(plate, colors)], -70, -42, "A · whole plate from underneath",
              "dark grey = on the bed · knuckles shrink from Ø7.0 (45°) to Ø4.8 (75°) · teal tags side A 0.20, purple side B 0.15", scale=SC)
put_labels(dA, -70, -42, [(nm(s, i), ((leaf_x(i)[0] + leaf_x(i)[1]) / 2, SG[s] * 27.0, 0.0), A_C if s == "A" else B_C)
                          for s in "AB" for i in range(4)], SC)
tB, dB = tile([(bar, colors)], -70, -42, "B · body bar alone, from underneath (leaves hidden)",
              "16 cone pins, all Ø1.0 at the tip · pin bases Ø4.0 / 3.1 / 2.4 / 1.8 for 45 / 55 / 65 / 75° · 75° pins in orange, on the line", scale=SC * 1.1)
cuts = []
for (s, i), m in leaves.items():
    zc = V.RK(i) + 0.02
    cuts.append((trimesh.intersections.slice_mesh_plane(m, [0, 0, 1], [0, 0, zc], cap=True), colors_cut_at(zc)))
tC, dC = tile(cuts, -70, -42, "C · leaves cut at their hinge axis, top halves seen from below",
              "blue = the cut face (not a real surface) · coloured = socket ceilings, at each pin's angle", scale=SC * 1.1)
put_labels(dC, -70, -42, [(nm(s, i), ((leaf_x(i)[0] + leaf_x(i)[1]) / 2, SG[s] * (YA + 3.0), 2 * V.RK(i) + 1.5), A_C if s == "A" else B_C)
                          for s in "AB" for i in range(4)], SC * 1.1)

tD = Image.new("RGB", (1300, 700), BG); dD = ImageDraw.Draw(tD)
dD.text((18, 12), "D · steepest faces and checks", font=F(28, True), fill=INK)
y = 58
def line(t, col=INK, f=19, b=False, dy=30):
    global y; dD.text((24, y), t, font=F(f, b), fill=col); y += dy
mx = max(v["max_real"] for v in FS.values())
for a, txt in [(FS["bar"]["max_real"], "bar · 75° pin undersides (z ≈ 1.6–1.8), the rest of the bar ≤ 65°"),
               (FS["leaf_A75"]["max_real"], "leaves 75° · socket ceilings over the Ø1.8 pins"),
               (FS["leaf_A65"]["max_real"], "leaves 65° · socket ceilings"),
               (FS["leaf_A55"]["max_real"], "leaves 55° · socket ceilings"),
               (FS["leaf_A45"]["max_real"], "leaves 45° · socket ceilings + teardrop feet (every knuckle)")]:
    dD.rectangle((24, y + 4, 44, y + 24), fill=band_rgb(a), outline=(60, 60, 60)); dD.text((56, y), f"{a:.1f}°  {txt}", font=F(19), fill=INK); y += 31
y += 4
line("Slicer view (each 0.2 mm layer vs the one below):", b=True)
line(f"steepest step {LC['bar']['max_reach']:.3f} mm = {LC['bar']['max_reach_deg']:.1f}° (75° pins) · 0 mm² past 75° on any body", f=17, dy=32)
line("Sliced G-code, gap between bar and leaf plastic (same layer / layer-to-layer):", b=True)
fa = lambda v: "edge-touch" if v < 0 else f"+{v:.3f}"
for p in ("P1P", "U1"):
    hs = GAP[p]["hinges"]
    for s in "AB":
        t = " · ".join(f"{ANG[i]:.0f}° {hs[f'{s}{i+1}']['same_layer_gap_mm']:.2f}/{fa(hs[f'{s}{i+1}']['adjacent_layer_gap_mm'])}" for i in range(4))
        line(f"{p} {CL[s]:.2f}: {t}", f=16, dy=23)
line("0 extrusion lines in any gap · 0 supports on both printers", f=17, dy=26)
line("The only edge-touch is U1 0.15 · 45°, the same spot as v3.2's 0.15 side (it broke free with a push).", f=16, col=MUTED, dy=24)
line("Orca 'overhang wall' (slower + more fan, not support) only on the 65° and 75° pins and sockets.", f=16, col=MUTED, dy=24)

def section_polys(m, ya):
    sec = m.section(plane_origin=[0, ya, 0], plane_normal=[0, 1, 0])
    segs = []
    for e in sec.entities:
        pts = sec.vertices[e.points]
        for a, b in zip(pts[:-1], pts[1:]): segs.append(LineString([(a[0], a[2]), (b[0], b[2])]))
    polys = [orient(p, 1.0) for p in polygonize(unary_union(segs))]
    mat = None
    for p in sorted(polys, key=lambda q: -q.area): mat = p if mat is None else mat.symmetric_difference(p)
    return mat
def draw_mat(ax, mat, fill):
    for g in getattr(mat, "geoms", [mat]):
        g = orient(g, 1.0)
        ax.fill(*g.exterior.xy, color=fill, zorder=1)
        for hh in g.interiors: ax.fill(*hh.xy, color="white", zorder=2)
        for ring in [g.exterior] + list(g.interiors):
            c = np.asarray(ring.coords)
            for (x0, z0), (x1, z1) in zip(c[:-1], c[1:]):
                dx = x1 - x0; L = math.hypot(dx, z1 - z0)
                if L < 1e-9: continue
                nz = -dx / L; down = nz < -1e-4 and min(z0, z1) > 0.05
                ang = math.degrees(math.asin(min(1, -nz))) if down else None
                col = tuple(v / 255 for v in band_rgb(ang)) if ang is not None else (0.45, 0.45, 0.48)
                ax.plot([x0, x1], [z0, z1], color=col, lw=3.0 if ang is not None else 0.9, zorder=3, solid_capstyle="round")
secs = {}
bs = {s: section_polys(bar, SG[s] * YA) for s in "AB"}
for s in "AB":
    c = CL[s]; dr = c * math.sqrt(2)
    for i in range(4):
        R = V.RK(i); rb = V.RB(i); sl = V.slope(i); al = ANG[i]; D = V.D
        a_, b_ = leaf_x(i); f0 = a_ - c
        lm = section_polys(leaves[(s, i)], SG[s] * YA)
        fig, ax = plt.subplots(figsize=(6.5, 5.4), dpi=100)
        xl = (f0 - 2.2, f0 + 3.0); zl = (-0.3, 7.4)
        draw_mat(ax, bs[s], (0.80, 0.87, 0.89)); draw_mat(ax, lm, (0.95, 0.90, 0.82))
        ax.axhline(0, color=(0.3, 0.3, 0.3), lw=2.5, zorder=4)
        xm = f0 + 0.55
        zu = R - (rb - sl * 0.55); zc = R + (rb - sl * 0.55) + dr
        cc = tuple(v / 255 for v in band_rgb(al))
        kw = dict(fontsize=10.5, fontweight="bold", zorder=6, arrowprops=dict(arrowstyle="-|>", color="black", lw=1))
        ax.annotate(f"{al:.0f}° pin underside", xy=(xm, zu), xytext=(f0 - 2.1, 0.25), bbox=dict(boxstyle="round,pad=0.2", fc="white", ec=cc, lw=2), **kw)
        ax.annotate(f"{al:.0f}° socket ceiling", xy=(xm + 0.1, zc), xytext=(f0 - 2.1, 6.75), bbox=dict(boxstyle="round,pad=0.2", fc="white", ec=cc, lw=2), **kw)
        k2 = dict(fontsize=9, zorder=6, arrowprops=dict(arrowstyle="-", color="0.25", lw=0.8),
                  bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="0.6", lw=0.8))
        xg = f0 + 1.0
        ax.annotate(f"gap {dr:.3f} vertical\n({dr*math.sin(math.radians(al)):.3f} square to cone)", xy=(xg, R - (rb - sl * 1.0) - dr / 2),
                    xytext=(f0 + 0.35, 0.95), **k2)
        ax.annotate(f"tip Ø1.0 · gap {c:.2f}", xy=(f0 + D + c / 2, R), xytext=(f0 + D + 0.25, R + 1.6), **k2)
        ax.annotate(f"knuckle gap {c:.2f}\n1.5 wall", xy=(f0 + c / 2, R + rb + 0.75), xytext=(f0 + 0.3, 5.75 if R > 3 else R + rb + 1.6), **k2)
        ax.text(xl[1] - 0.05, 6.2, "leaf (socket)", fontsize=9, color="0.25", ha="right")
        ax.text(xl[0] + 0.05, 5.5, "bar (pin)", fontsize=9, color="0.25")
        ax.set_xlim(*xl); ax.set_ylim(*zl); ax.set_aspect("equal")
        ax.set_xlabel("along the hinge axis (mm)", fontsize=9); ax.set_ylabel("height as printed (mm)", fontsize=9)
        ax.set_title(f"{c:.2f} · {al:.0f}° · pin Ø{2*rb:.1f} → Ø1.0, 1.5 deep · knuckle Ø{2*R:.1f}", fontsize=11, fontweight="bold",
                     color=tuple(v / 255 for v in (A_C if s == "A" else B_C)))
        fig.tight_layout(); fn = os.path.join(OUT, f"section_{s}_{al:.0f}.png")
        fig.savefig(fn, facecolor=tuple(v / 255 for v in BG)); plt.close(fig)
        secs[(s, i)] = Image.open(fn).convert("RGB")

W = 2600; SH = secs[("A", 0)].size[1]; TH = 700
sheet = Image.new("RGB", (W, 140 + TH * 2 + 60 + 2 * SH + 40 + 120), BG)
d = ImageDraw.Draw(sheet)
d.text((24, 18), "Pin Test v4.1 · overhang map (45 / 55 / 65 / 75° pins × 0.20 and 0.15 mm, 1.5 mm deep, Ø1.0 tips)", font=F(34, True), fill=INK)
d.text((24, 60), "Angle from vertical, the same way your overhang test measures it: 0° = wall, 90° = flat ceiling. Grey = faces pointing up or sideways; dark grey = on the bed.", font=F(17), fill=MUTED)
x = 24
for lo, hi, cc, lab in BANDS:
    d.rectangle((x, 96, x + 30, 120), fill=cc, outline=(60, 60, 60)); d.text((x + 38, 98), lab, font=F(18), fill=INK)
    x += 70 + d.textlength(lab, font=F(18))
d.rectangle((x, 96, x + 30, 120), fill=UPC, outline=(60, 60, 60)); d.text((x + 38, 98), "up / vertical", font=F(18), fill=INK)
sheet.paste(tA, (0, 140)); sheet.paste(tB, (1300, 140)); sheet.paste(tC, (0, 140 + TH)); sheet.paste(tD, (1300, 140 + TH))
y0 = 140 + 2 * TH
d.text((24, y0 + 10), "E · cut through every hinge axis, true scale, one pin each (the other end is a mirror image) · top row 0.20, bottom row 0.15 · every pin starts 1.5 mm above the bed",
       font=F(23, True), fill=INK)
for r, s in enumerate("AB"):
    for i in range(4):
        sheet.paste(secs[(s, i)], (i * 650, y0 + 50 + r * SH))
yb = y0 + 50 + 2 * SH + 16
d.text((24, yb), f"No red anywhere: 0 faces past 75° on any body (largest real face {mx:.1f}°), 0 mm² past 75° in any 0.2 mm layer, 0 supports, 0 lines in any gap.",
       font=F(21, True), fill=(30, 110, 50))
d.text((24, yb + 36), "The 75° pin undersides and socket ceilings sit exactly ON your 75° limit (orange, right at the red line): facets read 74.9°, the cone line itself is 75.0°. Nothing is steeper.",
       font=F(18), fill=INK)
sl = max(v["sliver_area_over75"] for v in FS.values())
d.text((24, yb + 64), f"(Mesh-only slivers under {sl*1e6:.1f}·10⁻⁶ mm² per body where label pocket walls meet their roofs; too small for a slicer to see, not drawn.)", font=F(15), fill=MUTED)
sheet.save(os.path.join(OUT, "Pin_test_v4.1_overhang_heatmap.png"))
print("ok", sheet.size)
