#!/usr/bin/env python3
"""Pin test v3.2 overhang map, in the v4 overhang map style (which follows the Spool Core v3.6 style)."""
import importlib.util, inspect, json, math, os, sys
import numpy as np, trimesh
from PIL import Image, ImageDraw, ImageFont
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from shapely.geometry import LineString
from shapely.ops import polygonize, unary_union
from shapely.geometry.polygon import orient
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "printer-calibration", "pip-cone-pin-test"))
spec = importlib.util.spec_from_file_location("rc", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "spoolcore", "v3.5", "render_core.py")))
RC = importlib.util.module_from_spec(spec); spec.loader.exec_module(RC)
OUT = os.path.join(HERE, "Previews")
BG = (247, 244, 239); INK = (28, 25, 23); MUTED = (90, 82, 74)
LC = json.load(open(os.path.join(SRC, "layer_check.json")))
GAP = json.load(open(os.path.join(SRC, "gap_survival.json")))
VER = json.load(open(os.path.join(SRC, "verify.json")))
def F(s, b=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s)
R, YA, LM, PITCH = 5.0, 13.5, 9.0, 18.0
RB = 3.5; DEPTHS = (1.5, 2.0, 2.5, 3.0); CL = {"A": 0.20, "B": 0.15}; SG = {"A": 1, "B": -1}
def leaf_x(i):
    xc = (i - 1.5) * PITCH; return xc - LM / 2, xc + LM / 2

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
def colors_cut(m):
    col = colors(m); n = m.face_normals; c = m.triangles_center
    col[(n[:, 2] < -0.99) & (np.abs(c[:, 2] - R) < 1e-3)] = CUTC
    return col
src = inspect.getsource(RC.render).replace(
    "lam = 0.28 + 0.62 * np.clip(n @ key, 0, 1) + 0.22 * np.clip(n @ fill, 0, 1)",
    "lam = 0.80 + 0.25 * np.abs(n @ cam)")
ns = dict(RC.__dict__); exec(src, ns); flat_render = ns["render"]

S = os.path.join(SRC, "STL")
bar = trimesh.load(os.path.join(S, "pip_cone_pin_test_body_bar.stl"))
leaves = {}
for s in "AB":
    for i, D in enumerate(DEPTHS):
        leaves[(s, i)] = trimesh.load(os.path.join(S, f"pip_cone_pin_test_leaf_{s}{i+1}_c{CL[s]:.2f}_d{D:.1f}.stl"))
plate = trimesh.load(os.path.join(S, "pip_cone_pin_test_plate.stl"))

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
for (s, i), m in leaves.items(): FS[f"leaf_{s}{i+1}"] = face_stats(m)
json.dump(FS, open(os.path.join(HERE, "face_stats.json"), "w"), indent=1)
print(json.dumps(FS))

CEN = np.array([0, 0, 4.0])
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
tA, dA = tile([(plate, colors)], -70, -42, "A · whole plate from underneath",
              "dark grey = on the bed · coloured = every downward face of the bar and all 8 leaves (teardrop feet, V-grooves, label roofs)", scale=SC)
put_labels(dA, -70, -42, [(f"{s} {D:.1f}", ((leaf_x(i)[0] + leaf_x(i)[1]) / 2, SG[s] * 27.0, 0.0), A_C if s == "A" else B_C)
                          for s in "AB" for i, D in enumerate(DEPTHS)], SC)
tB, dB = tile([(bar, colors)], -70, -42, "B · body bar alone, from underneath (leaves hidden)",
              "the 16 cone pins (2 per hinge) stick out of the knuckle faces · every pin underside is 45° (green, on the line)", scale=SC * 1.1)
cut = {k: trimesh.intersections.slice_mesh_plane(m, [0, 0, 1], [0, 0, R], cap=True) for k, m in leaves.items()}
tC, dC = tile([(m, colors_cut) for m in cut.values()], -70, -42, "C · leaves cut at the hinge axis, top halves seen from below",
              "blue = the cut face (not a real surface) · coloured = socket ceilings, 45° over the pin", scale=SC * 1.1)
put_labels(dC, -70, -42, [(f"{s} {D:.1f}", ((leaf_x(i)[0] + leaf_x(i)[1]) / 2, SG[s] * (YA + 7.5), R), A_C if s == "A" else B_C)
                          for s in "AB" for i, D in enumerate(DEPTHS)], SC * 1.1)

# D: list + checks + his result
tD = Image.new("RGB", (1300, 700), BG); dD = ImageDraw.Draw(tD)
dD.text((18, 12), "D · steepest faces and checks", font=F(28, True), fill=INK)
y = 58
def line(t, col=INK, f=19, b=False, dy=30):
    global y; dD.text((24, y), t, font=F(f, b), fill=col); y += dy
mx = max(v["max_real"] for v in FS.values())
for txt in [f"{FS['bar']['max_real']:.1f}°  bar · 16 cone pin undersides (45° cones) + knuckle teardrop feet",
            f"{max(FS[f'leaf_{s}{i+1}']['max_real'] for s in 'AB' for i in range(4)):.1f}°  all 8 leaves · socket ceilings over the pins + teardrop feet",
            "30°  label pocket roofs (60° roof, no flat ceilings)"]:
    a = float(txt.split("°")[0])
    dD.rectangle((24, y + 4, 44, y + 24), fill=band_rgb(a), outline=(60, 60, 60)); dD.text((56, y), txt, font=F(19), fill=INK); y += 32
y += 6
line("Slicer view (each 0.2 mm layer vs the one below):", b=True)
line(f"steepest step {LC['bar']['max_reach']:.2f} mm = {LC['bar']['max_reach_deg']:.0f}° (one corner where a knuckle foot meets", f=17, dy=24)
line("its bed V-groove) · everything else ≤45° · 0 mm² past 75° on any body", f=17, dy=34)
line("Sliced G-code, gap between bar and leaf plastic:", b=True)
for p in ("P1P", "U1"):
    sA, sB = GAP[p]["sides"]["A"], GAP[p]["sides"]["B"]
    fa = lambda v: "edge-touch" if v < 0 else f"+{v:.3f}"
    line(f"{p}: A 0.20 → {sA['min_same_layer_gap_mm']:.2f} same layer / {fa(sA['min_adjacent_layer_gap_mm'])} layer-to-layer · "
         f"B 0.15 → {sB['min_same_layer_gap_mm']:.2f} / {fa(sB['min_adjacent_layer_gap_mm'])}", f=17, dy=26)
line("0 extrusion lines in any gap · 0 supports · 0 Orca overhang walls on both printers", f=17, dy=40)
dD.rounded_rectangle((18, y, 1282, y + 150), 12, fill=(234, 244, 236), outline=(30, 110, 50), width=3)
dD.text((36, y + 12), "His result (2026-11-30): all 8 leaves swing.", font=F(22, True), fill=(30, 110, 50))
dD.text((36, y + 48), "Side A 0.20 mm: free right off the plate.", font=F(19), fill=INK)
dD.text((36, y + 76), "Side B 0.15 mm: each needed a light push, then moved smoothly.", font=F(19), fill=INK)
dD.text((36, y + 108), "That matches the slice: B's cone layer steps only just clear (≈0 mm), A's clear by ~0.07 mm.", font=F(16), fill=MUTED)

# E: 8 cross sections through each hinge axis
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
    for i, D in enumerate(DEPTHS):
        a_, b_ = leaf_x(i); f0 = a_ - c
        lm = section_polys(leaves[(s, i)], SG[s] * YA)
        fig, ax = plt.subplots(figsize=(6.5, 6.0), dpi=100)
        xl = (f0 - 2.4, f0 + 4.0); zl = (R - 4.4, R + 4.4)
        draw_mat(ax, bs[s], (0.80, 0.87, 0.89)); draw_mat(ax, lm, (0.95, 0.90, 0.82))
        xm = f0 + D * 0.5
        zu = R - (RB - xm + f0); zc = R + (RB - (xm - f0)) + dr
        cc = tuple(v / 255 for v in band_rgb(45))
        kw = dict(fontsize=11, fontweight="bold", zorder=6, arrowprops=dict(arrowstyle="-|>", color="black", lw=1))
        ax.annotate("45° pin underside", xy=(xm, zu), xytext=(f0 - 2.3, R - 3.95), bbox=dict(boxstyle="round,pad=0.2", fc="white", ec=cc, lw=2), **kw)
        ax.annotate("45° socket ceiling", xy=(xm + 0.1, zc), xytext=(f0 - 2.3, R + 3.65), bbox=dict(boxstyle="round,pad=0.2", fc="white", ec=cc, lw=2), **kw)
        k2 = dict(fontsize=9.5, zorder=6, arrowprops=dict(arrowstyle="-", color="0.25", lw=0.8),
                  bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="0.6", lw=0.8))
        xg = f0 + min(D * 0.75, D - 0.3)
        ax.annotate(f"gap {dr:.3f} vertical\n({c:.2f} square to cone)", xy=(xg, R - (RB - (xg - f0)) - dr / 2),
                    xytext=(f0 + 0.9, R - 2.9 + (0.0 if D < 2.6 else 0.6)), **k2)
        ax.annotate(f"tip {c:.2f}", xy=(f0 + D + c / 2, R), xytext=(f0 + D + 0.5, R + 0.3), **k2)
        ax.annotate(f"knuckle\ngap {c:.2f}", xy=(f0 + c / 2, R + RB + 0.6), xytext=(f0 + 0.7, R + 2.3), **k2)
        ax.text(xl[0] + 0.05, zl[0] + 0.05, "bar (pin)", fontsize=9, color="0.25", va="bottom")
        ax.text(xl[1] - 0.05, zl[0] + 0.05, "leaf (socket)", fontsize=9, color="0.25", va="bottom", ha="right")
        ax.set_xlim(*xl); ax.set_ylim(*zl); ax.set_aspect("equal")
        ax.set_xlabel("along the hinge axis (mm)"); ax.set_ylabel("height as printed (mm)")
        ax.set_title(f"Side {s} · {c:.2f} · {D:.1f} deep · Ø7.0 → tip Ø{2*(RB-D):.1f}", fontsize=12, fontweight="bold",
                     color=tuple(v / 255 for v in (A_C if s == "A" else B_C)))
        fig.tight_layout(); fn = os.path.join(OUT, f"section_{s}{i+1}.png")
        fig.savefig(fn, facecolor=tuple(v / 255 for v in BG)); plt.close(fig)
        secs[(s, i)] = Image.open(fn).convert("RGB")

W = 2600; SH = secs[("A", 0)].size[1]
TH = 700
sheet = Image.new("RGB", (W, 140 + TH * 2 + 60 + 2 * SH + 40 + 150), BG)
d = ImageDraw.Draw(sheet)
d.text((24, 18), "Pin Test v3.2 · overhang map (the one you printed: 45° cones, side A 0.20 / side B 0.15, depths 1.5–3.0 mm)", font=F(34, True), fill=INK)
d.text((24, 60), "Angle from vertical, the same way your overhang test measures it: 0° = wall, 90° = flat ceiling. Grey = faces pointing up or sideways; dark grey = on the bed.", font=F(17), fill=MUTED)
x = 24
for lo, hi, cc, lab in BANDS:
    d.rectangle((x, 96, x + 30, 120), fill=cc, outline=(60, 60, 60)); d.text((x + 38, 98), lab, font=F(18), fill=INK)
    x += 70 + d.textlength(lab, font=F(18))
d.rectangle((x, 96, x + 30, 120), fill=UPC, outline=(60, 60, 60)); d.text((x + 38, 98), "up / vertical", font=F(18), fill=INK)
sheet.paste(tA, (0, 140)); sheet.paste(tB, (1300, 140)); sheet.paste(tC, (0, 140 + TH)); sheet.paste(tD, (1300, 140 + TH))
y0 = 140 + 2 * TH
d.text((24, y0 + 10), "E · cut through every hinge axis, zoomed on one pin (the other end is a mirror image) · top row side A 0.20, bottom row side B 0.15 · coloured edges = downward faces",
       font=F(24, True), fill=INK)
for r, s in enumerate("AB"):
    for i in range(4):
        sheet.paste(secs[(s, i)], (i * 650, y0 + 50 + r * SH))
yb = y0 + 50 + 2 * SH + 16
d.text((24, yb), f"No red anywhere: 0 faces past 75° on any body (largest real face {mx:.1f}°), 0 mm² past 75° in any 0.2 mm layer, 0 supports, 0 lines in any gap.",
       font=F(21, True), fill=(30, 110, 50))
d.text((24, yb + 36), "Your result: all 8 swing. Side A (0.20 mm) was free right off the plate; side B (0.15 mm) needed a light push, then moved smoothly. That is why 0.15 mm is logged as the optimal clearance.",
       font=F(18, True), fill=INK)
sl = max(v["sliver_area_over75"] for v in FS.values())
d.text((24, yb + 66), f"(Mesh-only slivers under {sl*1e6:.1f}·10⁻⁶ mm² per body where label pocket walls meet their roofs; too small for a slicer to see, not drawn.)", font=F(15), fill=MUTED)
sheet.save(os.path.join(OUT, "Pin_test_v3.2_overhang_heatmap.png"))
print("ok", sheet.size)
