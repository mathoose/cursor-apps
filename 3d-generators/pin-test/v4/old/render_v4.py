#!/usr/bin/env python3
"""Pin test v4 overhang heatmap (Spool Core v3.6 overhang-map style) + build plate image."""
import importlib.util, inspect, json, math, os, sys
import numpy as np, trimesh
from PIL import Image, ImageDraw, ImageFont
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from shapely.geometry import LineString
from shapely.ops import polygonize, unary_union
from shapely.geometry.polygon import orient
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build_v4 as V
spec = importlib.util.spec_from_file_location("rc", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "spoolcore", "v3.5", "render_core.py")))
RC = importlib.util.module_from_spec(spec); spec.loader.exec_module(RC)
OUT = os.path.join(HERE, "Previews")
BG = (247, 244, 239); INK = (28, 25, 23); MUTED = (90, 82, 74)
VER = json.load(open(os.path.join(HERE, "verify.json")))
GAP = json.load(open(os.path.join(HERE, "gap_survival.json")))
FEAT = json.load(open(os.path.join(HERE, "feature_locations.json")))
def F(s, b=False):
    return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s)

# bands: 75.0 itself is the limit -> orange "at the line"; red only beyond 75.05
BANDS = [(0, 45, (70, 160, 90), "<45°"), (45, 60, (170, 200, 60), "45–60°"), (60, 70, (245, 190, 40), "60–70°"),
         (70, 75.05, (240, 120, 30), "70–75° (75° = your limit, on the red line)"), (75.05, 91, (215, 30, 30), ">75° (would need support)")]
UPC = (205, 205, 210); BEDC = (150, 150, 160)
def band_rgb(a):
    for lo, hi, cc, _ in BANDS:
        if lo <= a < hi: return cc
    return UPC

def colors(m):
    n = m.face_normals; c = m.triangles_center; ar = m.area_faces
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))
    down = (n[:, 2] < -1e-4) & (c[:, 2] > 0.05) & (ar > 1e-4)   # <1e-4 mm2 = mesh slivers
    col = np.tile(np.array(UPC, float), (len(n), 1))
    for lo, hi, cc, _ in BANDS:
        col[down & (ang >= lo) & (ang < hi)] = cc
    col[(n[:, 2] < -0.99) & (c[:, 2] <= 0.05)] = BEDC
    return col

CUTC = (150, 190, 225)
def colors_cut(m):
    col = colors(m); n = m.face_normals; c = m.triangles_center
    col[(n[:, 2] < -0.99) & (np.abs(c[:, 2] - V.R) < 1e-3)] = CUTC
    return col

src = inspect.getsource(RC.render).replace(
    "lam = 0.28 + 0.62 * np.clip(n @ key, 0, 1) + 0.22 * np.clip(n @ fill, 0, 1)",
    "lam = 0.80 + 0.25 * np.abs(n @ cam)")
ns = dict(RC.__dict__); exec(src, ns); flat_render = ns["render"]

bar = trimesh.load(os.path.join(HERE, "STL", "pin_test_v4_body_bar.stl"))
leaves = [trimesh.load(os.path.join(HERE, "STL", f"pin_test_v4_leaf_{V.lab_leaf(i)}deg.stl")) for i in range(4)]
plate = trimesh.load(os.path.join(HERE, "pin_test_v4_plate.stl"))
CEN = np.array([0, 16.75, 4.0])

def tile(items, az, el, title, sub, w=1300, h=640, scale=None):
    fn = os.path.join(OUT, "_t.png")
    im = flat_render(items, fn, az=az, el=el, size=w, ss=2, center=CEN, scale=scale, bg=BG, aspect=w / (h - 90))
    os.remove(fn)
    t = Image.new("RGB", (w, h), BG); t.paste(im, (0, 90))
    d = ImageDraw.Draw(t)
    d.text((18, 12), title, font=F(28, True), fill=INK); d.text((18, 50), sub, font=F(17), fill=MUTED)
    return t, d

def cut_box(m, keep_lower=None, keep_upper=None):
    """slice a mesh with a z plane and cap it."""
    if keep_upper is not None:
        return trimesh.intersections.slice_mesh_plane(m, [0, 0, 1], [0, 0, keep_upper], cap=True)
    return m

SC = 2 * 12.0   # px per mm at ss=2
# A: whole plate from underneath
tA, dA = tile([(plate, colors)], -70, -40, "A · whole plate from underneath",
              "bed faces dark grey · what you see is every downward face of bar + 4 leaves · leaves numbered by angle", scale=SC)
# B: bar alone from underneath (pins exposed)
tB, dB = tile([(bar, colors)], 78, -30, "B · body bar alone, from underneath (leaves hidden)",
              "seen from the leaf side, below: the 8 cone pins stick out of the knuckle faces · view is mirrored: 75° hinge on the left, its pins thinner (Ø4.0 base)", scale=None)
# C: leaves cut at the hinge axis, top halves seen from below -> socket ceilings
cut = [cut_box(l, keep_upper=V.R) for l in leaves]
tC, dC = tile([(m, colors_cut) for m in cut], 78, -30, "C · leaves cut at the hinge axis, top halves seen from below (mirrored)",
              "blue = the cut face (not a real surface) · coloured = socket ceilings, which hang at the pin's angle over the 0.212 mm gap", scale=SC * 1.25)

# label leaves on A/C
def put_labels(t, d, az, el, items, sc=None):
    sc = sc or SC
    right, up, cam = RC.rot(az, el)
    w, h = 1300, 550
    for txt, p in items:
        P = np.asarray(p) - CEN
        x = (P @ right) * sc / 2 + w / 2; y = h / 2 - (P @ up) * sc / 2 + 90
        tw = d.textlength(txt, font=F(20, True))
        d.rounded_rectangle((x - tw / 2 - 8, y - 15, x + tw / 2 + 8, y + 15), 7, fill=(255, 255, 255), outline=(60, 55, 50), width=2)
        d.text((x - tw / 2, y - 12), txt, font=F(20, True), fill=INK)
put_labels(tA, dA, -70, -40, [(f"{a:.0f}°", ((V.leaf_x(i)[0] + V.leaf_x(i)[1]) / 2, 30.0, 0.0)) for i, a in enumerate(V.ALPHA)])

put_labels(tC, dC, 78, -30, [(f"{a:.0f}°", ((V.leaf_x(i)[0] + V.leaf_x(i)[1]) / 2, V.YA, 11.5)) for i, a in enumerate(V.ALPHA)], sc=SC * 1.25)
# D: text panel
tD = Image.new("RGB", (1300, 640), BG); dD = ImageDraw.Draw(tD)
dD.text((18, 12), "D · steepest faces (face normals, every body)", font=F(28, True), fill=INK)
rows = []
for k, nm in [("bar", "bar")] + [(f"leaf_{V.lab_leaf(i)}", f"leaf {V.lab_leaf(i)}°") for i in range(4)]:
    g = [x for x in VER["faces"][k]["steepest_groups"] if x["deg"] < 89][:1][0]
    rows.append((nm, g["deg"], g["area"], g["z"]))
y = 60
where = {"bar": "75° pin undersides (z 3.2–3.4)", "leaf 45°": "45° socket ceilings + teardrop feet", "leaf 55°": "55° socket ceiling",
         "leaf 65°": "65° socket ceiling", "leaf 75°": "75° socket ceiling (z 6.8–7.0)"}
for nm, deg, ar, z in rows:
    dD.rectangle((24, y + 4, 44, y + 24), fill=band_rgb(deg), outline=(60, 60, 60))
    dD.text((56, y), f"{deg:5.1f}°  {nm:<9}  {where[nm]}", font=F(19), fill=INK); y += 32
y += 6
lc = VER["layers"]
dD.text((24, y), "Slicer view (each 0.2 mm layer vs the one below):", font=F(19, True), fill=INK); y += 30
dD.text((24, y), f"bar reaches {lc['bar']['max_reach']:.3f} mm = {lc['bar']['max_reach_deg']:.1f}° (75° pins) · leaf 75° {lc['leaf_75']['max_reach_deg']:.1f}° · "
        f"65° {lc['leaf_65']['max_reach_deg']:.0f}° · 55° {lc['leaf_55']['max_reach_deg']:.0f}°", font=F(18), fill=INK); y += 28
dD.text((24, y), "area past 75° (0.746 mm per layer): 0.000 mm² on every body", font=F(18), fill=INK); y += 38
dD.text((24, y), "Sliced G-code, gap between bar and leaf plastic:", font=F(19, True), fill=INK); y += 30
def fmtadj(v):
    return "touch" if v < 0 else f"{v:+.3f}"
for p in ("P1P", "U1"):
    hs = GAP[p]["hinges"]
    s = " · ".join(f"{V.lab_leaf(i)}° {hs[f'A{i+1}']['same_layer_gap_mm']:.2f}/{fmtadj(hs[f'A{i+1}']['adjacent_layer_gap_mm'])}" for i in range(4))
    dD.text((24, y), f"{p}: same layer / layer-to-layer  {s}", font=F(17), fill=INK); y += 26
dD.text((24, y), "0 extrusion lines sit in any gap · supports: 0 on both printers", font=F(17), fill=INK); y += 26
dD.text((24, y), "45° = v3.2's 0.15 side exactly (same µm edge-touch on its cone; it broke free with a push).", font=F(17), fill=MUTED); y += 26
dD.text((24, y), "Orca 'overhang wall' (slower, more fan, NOT support): 65° + 75° pin/socket walls only.", font=F(17), fill=MUTED)

# E: cross sections through the hinge axis (y = YA), zoom on the left pin of each hinge
def section_polys(m):
    sec = m.section(plane_origin=[0, V.YA, 0], plane_normal=[0, 1, 0])
    segs = []
    for e in sec.entities:
        pts = sec.vertices[e.points]
        for a, b in zip(pts[:-1], pts[1:]):
            segs.append(LineString([(a[0], a[2]), (b[0], b[2])]))
    polys = [orient(p, 1.0) for p in polygonize(unary_union(segs))]
    mat = None
    for p in sorted(polys, key=lambda q: -q.area):
        mat = p if mat is None else mat.symmetric_difference(p)
    return mat

def draw_mat(ax, mat, fill, xl, zl):
    for g in getattr(mat, "geoms", [mat]):
        g = orient(g, 1.0)
        ax.fill(*g.exterior.xy, color=fill, zorder=1)
        for hh in g.interiors: ax.fill(*hh.xy, color="white", zorder=2)
        for ring in [g.exterior] + list(g.interiors):
            c = np.asarray(ring.coords)
            for (x0, z0), (x1, z1) in zip(c[:-1], c[1:]):
                dx, dz = x1 - x0, z1 - z0; L = math.hypot(dx, dz)
                if L < 1e-9: continue
                nz = -dx / L
                down = nz < -1e-4 and min(z0, z1) > 0.05
                ang = math.degrees(math.asin(min(1, -nz))) if down else None
                col = tuple(v / 255 for v in band_rgb(ang)) if ang is not None else (0.45, 0.45, 0.48)
                ax.plot([x0, x1], [z0, z1], color=col, lw=3.0 if ang is not None else 0.9, zorder=3, solid_capstyle="round")

secs = []
barsec = section_polys(bar)
for i in range(4):
    a_, b_ = V.leaf_x(i); f0 = a_ - V.C; s = V.slope(i); rb = V.RBASE[i]; al = V.ALPHA[i]
    lm = section_polys(leaves[i])
    fig, ax = plt.subplots(figsize=(6.5, 6.2), dpi=100)
    xl = (f0 - 2.6, f0 + 3.6); zl = (V.R - 4.4, V.R + 4.4)
    draw_mat(ax, barsec, (0.80, 0.87, 0.89), xl, zl)
    draw_mat(ax, lm, (0.95, 0.90, 0.82), xl, zl)
    xm = f0 + 0.9
    zu = V.R - (rb - s * 0.9); zc = V.R + (rb - s * 0.9) + V.DR
    c = band_rgb(al); cc = tuple(v / 255 for v in c)
    kw = dict(fontsize=11, fontweight="bold", zorder=6, arrowprops=dict(arrowstyle="-|>", color="black", lw=1))
    ax.annotate(f"{al:.0f}° pin underside", xy=(xm, zu), xytext=(f0 - 2.45, V.R - 3.9), bbox=dict(boxstyle="round,pad=0.2", fc="white", ec=cc, lw=2), **kw)
    ax.annotate(f"{al:.0f}° socket ceiling", xy=(xm + 0.15, zc), xytext=(f0 - 2.45, V.R + 3.6), bbox=dict(boxstyle="round,pad=0.2", fc="white", ec=cc, lw=2), **kw)
    k2 = dict(fontsize=9.5, zorder=6, arrowprops=dict(arrowstyle="-", color="0.25", lw=0.8),
              bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="0.6", lw=0.8))
    ax.annotate(f"gap 0.212 vertical\n({V.DR*math.sin(math.radians(al)):.3f} normal)", xy=(f0 + 1.3, V.R - (rb - s * 1.3) - V.DR / 2),
                xytext=(f0 + 1.0, V.R - 2.6 if rb > 3 else V.R - 3.0), **k2)
    ax.annotate("tip 0.15", xy=(f0 + V.D + V.C / 2, V.R), xytext=(f0 + 2.55, V.R + 0.25), **k2)
    ax.annotate("knuckle\ngap 0.15", xy=(f0 + V.C / 2, V.R + rb + 0.6), xytext=(f0 + 0.7, V.R + 2.35 + (0 if rb > 3 else -0.6)), **k2)
    ax.text(xl[0] + 0.05, zl[0] + 0.05, "bar (pin)", fontsize=9, color="0.25", va="bottom")
    ax.text(xl[1] - 0.05, zl[0] + 0.05, "leaf (socket)", fontsize=9, color="0.25", va="bottom", ha="right")
    ax.set_xlim(*xl); ax.set_ylim(*zl); ax.set_aspect("equal")
    ax.set_xlabel("along the hinge axis (mm)"); ax.set_ylabel("height as printed (mm)")
    ax.set_title(f"{al:.0f}° · pin Ø{2*rb:.1f} → tip Ø{2*(rb - s*V.D):.2f}, 2.0 deep", fontsize=12, fontweight="bold")
    fig.tight_layout(); fn = os.path.join(OUT, f"_s{i}.png"); fig.savefig(fn, facecolor=tuple(v / 255 for v in BG)); plt.close(fig)
    secs.append(Image.open(fn).convert("RGB")); os.replace(fn, os.path.join(OUT, f"section_{al:.0f}.png"))

W = 2600
SH = secs[0].size[1]
sheet = Image.new("RGB", (W, 150 + 640 * 2 + 70 + SH + 130), BG)
d = ImageDraw.Draw(sheet)
d.text((24, 18), "Pin Test v4 · overhang map (print orientation, as on the bed)", font=F(34, True), fill=INK)
d.text((24, 60), "Angle from vertical, the same way your overhang test measures it: 0° = wall, 90° = flat ceiling. Grey = faces pointing up or sideways; dark grey = on the bed.", font=F(17), fill=MUTED)
x = 24
for lo, hi, cc, lab in BANDS:
    d.rectangle((x, 96, x + 30, 120), fill=cc, outline=(60, 60, 60)); d.text((x + 38, 98), lab, font=F(18), fill=INK)
    x += 70 + d.textlength(lab, font=F(18))
d.rectangle((x, 96, x + 30, 120), fill=UPC, outline=(60, 60, 60)); d.text((x + 38, 98), "up / vertical", font=F(18), fill=INK)
sheet.paste(tA, (0, 140)); sheet.paste(tB, (1300, 140)); sheet.paste(tC, (0, 780)); sheet.paste(tD, (1300, 780))
y0 = 1420
d.text((24, y0 + 10), "E · cut through each hinge axis, zoomed on one pin (the other end is a mirror image) · coloured edges = downward faces", font=F(26, True), fill=INK)
for i, im in enumerate(secs):
    sheet.paste(im, (i * 650, y0 + 60))
yb = y0 + 60 + SH + 16
over = max(VER["faces"][k]["area_over_75_00"] for k in VER["faces"])
d.text((24, yb), "No red anywhere: 0 faces past 75° on any body (largest real face 74.9°), 0 mm² past 75° in any 0.2 mm layer, 0 supports, 0 lines in any gap.",
       font=F(21, True), fill=(30, 110, 50))
d.text((24, yb + 36), "The 75° pin underside and socket ceiling sit exactly ON your 75° limit (orange, right at the red line): the facets read 74.4–74.9°, the cone line itself is 75.0°. Nothing is steeper.",
       font=F(18), fill=INK)
d.text((24, yb + 64), f"(Mesh-only slivers: under {over*1e6:.1f}·10⁻⁶ mm² per body where label pocket walls meet their roofs; too small for a slicer to see, not drawn.)", font=F(15), fill=MUTED)
sheet.save(os.path.join(OUT, "pin_test_v4_overhang_heatmap.png"))

# build plate image (iso, colored by part)
PC = [(52, 122, 132), (120, 150, 90), (245, 190, 40), (200, 120, 70)]
items = [(bar, (214, 190, 150))] + [(l, PC[i]) for i, l in enumerate(leaves)]
fn = os.path.join(OUT, "pin_test_v4_build_plate.png")
im = RC.render(items, fn, az=-62, el=40, size=1400, ss=2, center=CEN, bg=BG, aspect=1400 / 820)
out = Image.new("RGB", (1400, 960), BG); out.paste(im, (0, 80)); dd = ImageDraw.Draw(out)
dd.text((24, 16), "Pin Test v4 · build plate as printed (labels on the bed, mirrored)", font=F(30, True), fill=INK)
ext = plate.extents
dd.text((24, 54), f"One STL, 5 bodies already assembled (bar + leaves 45° / 55° / 65° / 75°) · {ext[0]:.1f} × {ext[1]:.1f} × {ext[2]:.0f} mm · do not auto-arrange", font=F(18), fill=MUTED)
dd.text((24, 912), "PLA · 0.4 nozzle · 0.20 mm layers · supports OFF · leaf colours: teal 45°, green 55°, yellow 65°, orange 75° (thinner Ø4 pin)", font=F(18), fill=MUTED)
out.save(fn)
print("ok")
