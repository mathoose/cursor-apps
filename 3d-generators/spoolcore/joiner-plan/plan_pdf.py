"""One-page joiner PLAN, in the v3.5 ridge-explainer visual style."""
import os, sys, math, os, numpy as np
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "v3.5")))
import build as B, joiner as J
from render_core import render
from render_previews import cutaway, PLA, KRAFT
from render_explainer import (
    _fonts, _header, _badge, _paste_fit, _draw_wrapped, _round_rect,
    _crop_content, INK, MUTED, RULE, CARD, PLUG_2D, PLUG_DK, BUFFER_INK, W, H,
)
from PIL import Image, ImageDraw

OUT = os.path.dirname(os.path.abspath(__file__))
OK = (0, 130, 85)
RIDGE = (240, 190, 110)
KRAFT_DK = (120, 80, 40)

p = B.defaults()
p["ridge"] = 0.50
m, info = J.make_joiner(p)
g = B.geom(p)
S = J.overhang_summary(p)
t = J.to_trimesh(m)
t.export(f"{OUT}/joiner_plan_preview.stl")
h = p["plug"]
zr0, zrt, tot = info["z_ring0"], info["z_ring_top"], info["total"]
ri, rs, ro, rr = g["r_inner"], g["r_smooth"], info["r_o"], g["r_ridge"]
tl = B.ridge_taper_length(h, rr - rs, 0.2)
ang_lead = math.degrees(math.atan((rr - rs) / tl))
cone_at = lambda r: zr0 + (r - rs) / math.tan(math.radians(J.RING_CONE_DEG))

iso = render([(t, PLA)], f"{OUT}/render_iso.png", az=-38, el=26, size=900)
cut = cutaway(t, 0.0)
t1 = J.to_trimesh(J.short_tube(p, -14, cone_at(g["r_id"])))
t2 = J.to_trimesh(J.short_tube(p, zrt, tot + 14))
stack = [(cut, PLA), (cutaway(t1, 0.0), KRAFT), (cutaway(t2, 0.0), KRAFT)]
cw = render(stack, f"{OUT}/render_cutaway.png", az=180, el=16, size=900)
zc = np.array([0.0, -(rs + ro) / 2.0, (zr0 + zrt) / 2.0])
zm_full = render(stack, f"{OUT}/render_ring_zoom_full.png", az=210, el=8, size=800, center=zc, scale=40)
# Tight window around the divider (cone, both rims). Pixel box is on the 800² render.
zm = zm_full.crop((180, 160, 640, 580))
zm.save(f"{OUT}/render_ring_zoom.png")

F = _fonts()
cv = Image.new("RGB", (W, H), CARD)
d = ImageDraw.Draw(cv)
_header(
    d, F, "Spool joiner  ·  PLAN, not a print file",
    "Double-ended ridged coupler for two 82 mm cores  ·  75° max overhang (P1P + U1, overhang test v4)  ·  bite stays a parameter",
)

def section(y, num, title, sub=""):
    _badge(d, F, 40, y, num)
    d.text((112, y + 6), title, fill=INK, font=F["h2"])
    if sub:
        _draw_wrapped(d, sub, F["s"], MUTED, 112, y + 38, 1420)

# ------------------------------------------------------------------ 1
y = 122
section(
    y, "1", "Joiner overview",
    "Prints standing: spool-side ridged plug on the bed, divider ring in the middle, mirrored ridged plug on top. Open bore. No supports.",
)
_paste_fit(cv, _crop_content(iso), (60, y + 72, 780, y + 470))
_paste_fit(cv, _crop_content(cw), (820, y + 72, 1540, y + 470))
d.text((70, y + 476), "Full joiner in print orientation (shown at 0.50 bite)", fill=MUTED, font=F["xs"])
d.text((830, y + 476), "Cutaway seated between two tubes (tube 1 below, tube 2 above)", fill=MUTED, font=F["xs"])

# ------------------------------------------------------------------ 2
y = 630
section(
    y, "2", "Cutaway section  ·  every downward face ≤ 75°",
    "One wall at one ridge, true scale. Angles from vertical, as in the overhang test: 0° is a wall, 90° is a flat ceiling. Ridges stay a symmetric rounded rectangle — a sawtooth back is not needed, because the upper half is a Z-mirror with its lead-in at the free end.",
)
d.text((112, y + 76), f"Mesh check, all four test bites: worst structural face {S['worst_struct']:.1f}°  ·  0 faces over 75°.", fill=OK, font=F["b"])
bx0, by0, bx1, by1 = 60, y + 110, 1540, y + 700
_round_rect(d, (bx0, by0, bx1, by1), 12, fill=(255, 255, 255), outline=RULE)
s = 20.0
rmin = ri - 4.0
ox = bx0 + 70
oy = by1 - 50
X = lambda r: ox + (r - rmin) * s
Y = lambda z: oy - z * s

# cardboard
d.polygon(
    [
        (X(g["r_id"]), Y(-1.2)),
        (X(g["r_od"]), Y(-1.2)),
        (X(g["r_od"]), Y(min(cone_at(min(g["r_od"], ro)), zr0 + info["rise"]))),
        (X(g["r_id"]), Y(cone_at(g["r_id"]))),
    ],
    fill=KRAFT,
)
d.rectangle((X(g["r_id"]), Y(tot + 1.4), X(g["r_od"]), Y(zrt)), fill=KRAFT)
body = [
    (ri, 0), (rs - B.CH, 0), (rs, B.CH), (rs, zr0),
    (ro, zr0 + info["rise"]), (ro, zrt - J.RING_TOP_CH),
    (ro - J.RING_TOP_CH, zrt), (rs, zrt),
    (rs, tot - B.CH), (rs - B.CH, tot), (ri, tot),
]
d.polygon([(X(r), Y(z)) for r, z in body], fill=PLUG_2D, outline=PLUG_DK)
for poly in (
    [(rs, 0.08), (rr, 0.08 + tl), (rr, cone_at(rr)), (rs, zr0)],
    [(rs, zrt), (rr, zrt), (rr, tot - tl), (rs, tot - 0.08)],
):
    d.polygon([(X(r), Y(z)) for r, z in poly], fill=RIDGE, outline=PLUG_DK)
d.rectangle((X(ri - 3.2), Y(B.LAND_T), X(ri), Y(0)), fill=PLUG_2D, outline=PLUG_DK)
d.line((bx0 + 18, Y(0), X(g["r_od"]) + 36, Y(0)), fill=INK, width=3)
d.text((bx0 + 22, Y(0) + 6), "print bed", fill=INK, font=F["xs"])
d.text((bx0 + 18, Y(tot + 0.4) - 6), "tube 2", fill=KRAFT_DK, font=F["b"])
d.text((bx0 + 18, Y(5)), "tube 1", fill=KRAFT_DK, font=F["b"])

gutter = X(g["r_od"]) + 44
colx = gutter + 22

def callout(pt, ty, head, body_txt, col=OK):
    x, yy = X(pt[0]), Y(pt[1])
    d.ellipse((x - 5, yy - 5, x + 5, yy + 5), outline=col, fill=(255, 255, 255), width=2)
    d.line((x + 5, yy, gutter, yy), fill=col, width=2)
    d.line((gutter, yy, gutter, ty + 8), fill=col, width=2)
    d.line((gutter, ty + 8, colx - 8, ty + 8), fill=col, width=2)
    d.text((colx, ty), head, fill=col, font=F["b"])
    _draw_wrapped(d, body_txt, F["xs"], MUTED, colx, ty + 20, bx1 - colx - 24, leading=17)

callouts = [
    ((rs + B.CH * 0.3, tot - B.CH * 0.3), by0 + 16,
     "Upper mouth 45°, slopes inward  ·  0° overhang",
     "Top plug tapers inward as it rises, so it is self-supporting."),
    (((rs + rr) / 2, tot - tl / 2), by0 + 86,
     "Upper ridge lead-in  ·  tapers inward  ·  0° overhang",
     f"Last 20% ({tl:.1f} mm) runs from full bite down to the Ø{rs*2:.2f} body. Free end at the top, nothing hangs."),
    ((rr, zrt + 0.15), by0 + 164,
     "Upper ridge root  ·  starts on the ring top",
     "Root sits on the flat top of the divider, so there is no floating start. The ridge back faces up."),
    (((rs + ro) / 2, cone_at((rs + ro) / 2)), by0 + 242,
     f"Divider underside  ·  {J.RING_CONE_DEG:.0f}° cone, replaces a flat 90° ledge",
     f"Runs {info['run']:.2f} mm out, {info['rise']:.2f} mm up. That leaves 5° of margin under the 75° limit."),
    ((rr, cone_at(rr)), by0 + 328,
     "Lower ridge top  ·  buried in the cone",
     "Full-bite tip meets the cone, so there is no flat ridge back under the ring."),
    (((rs + rr) / 2, 0.08 + tl / 2), by0 + 406,
     f"Lower ridge lead-in  ·  {ang_lead:.0f}° at 0.50 bite (≤ 22° at 0.75)",
     "Ridge widens upward from the bed. A gentle overhang, well under the limit."),
    ((rs - B.CH / 2, B.CH / 2), by0 + 484,
     "Bed mouth chamfer  ·  45°",
     "Elephant-foot relief on the smooth body. Same as v3.5."),
]
for pt, ty, head, body_txt in callouts:
    callout(pt, ty, head, body_txt)
callout(
    (ri - 1.6, B.LAND_T), by0 + 546,
    "Label land  ·  sits on the bed, top face points up",
    "The only faces over 75° are the 0.5 mm letter ceilings, the same short bridges as every v3.5 bed label.",
    col=MUTED,
)

# ------------------------------------------------------------------ 3
y = 1358
section(y, "3", "Divider ring (flange stop)  ·  zoom")
zb = (60, y + 48, 800, y + 390)
_round_rect(d, zb, 12, fill=(255, 255, 255), outline=RULE)
s2 = 88.0
ox2 = zb[0] + 56
oy2 = zb[3] - 64
X2 = lambda r: ox2 + (r - (rs - 0.5)) * s2
Y2 = lambda z: oy2 - (z - (zr0 - 0.4)) * s2
ring = [
    (rs - 0.5, zr0 - 0.4), (rs, zr0 - 0.4), (rs, zr0),
    (ro, zr0 + info["rise"]), (ro, zrt - J.RING_TOP_CH),
    (ro - J.RING_TOP_CH, zrt), (rs, zrt), (rs, zrt + 0.4), (rs - 0.5, zrt + 0.4),
]
d.polygon([(X2(r), Y2(z)) for r, z in ring], fill=PLUG_2D, outline=PLUG_DK, width=2)
# 70° from vertical at the cone start
cx, cy = X2(rs), Y2(zr0)
d.line((cx, cy, cx, cy - 120), fill=OK, width=1)
# cone direction in image space: +r right, +z up
rad = 78
d.arc((cx - rad, cy - rad, cx + rad, cy + rad), -90, -90 + J.RING_CONE_DEG, fill=OK, width=3)
d.text((cx + 36, cy - 108), f"{J.RING_CONE_DEG:.0f}°", fill=OK, font=F["h2"])

def dim(a, b, txt, off):
    d.line((*a, *b), fill=BUFFER_INK, width=2)
    for q in (a, b):
        d.ellipse((q[0] - 4, q[1] - 4, q[0] + 4, q[1] + 4), fill=BUFFER_INK)
    d.text(((a[0] + b[0]) / 2 + off[0], (a[1] + b[1]) / 2 + off[1]), txt, fill=BUFFER_INK, font=F["b"])

dim((X2(rs), Y2(zr0) + 30), (X2(ro), Y2(zr0) + 30), f"{info['run']:.2f} mm outward run", (-90, 6))
xd = X2(ro) + 28
dim((xd, Y2(zr0)), (xd, Y2(zr0 + info["rise"])), f"{info['rise']:.2f} rise", (10, -10))
dim((xd, Y2(zr0 + info["rise"])), (xd, Y2(zrt)), f"{J.RING_EDGE:.1f} edge", (10, -10))
d.text((X2(rs) + 6, Y2((zrt + zr0 + info["rise"]) / 2) - 8), "flat seat for tube 2", fill=MUTED, font=F["xs"])
d.text((X2(ro) + 36, Y2(zrt) - 26), "0.4 × 45°", fill=MUTED, font=F["xs"])
d.text((X2(ro) + 36, Y2(zrt) - 10), "break, faces up", fill=MUTED, font=F["xs"])
_paste_fit(cv, zm, (820, y + 48, 1540, y + 390))
d.text((830, y + 396), "Cone under the ring, tube 1 rim below, tube 2 on the flat top", fill=MUTED, font=F["xs"])
for i, line in enumerate((
    f"OD Ø {J.RING_OD:.1f} mm vs tube OD Ø {p['od']:.0f} mm (0.3 mm radial inset)  ·  bore Ø {ri*2:.1f} mm, same as the plugs",
    f"Thickness {info['ring_t']:.2f} mm at the plug, {J.RING_EDGE:.1f} mm at the OD (the v3.5 connector flange was a flat 1.4 mm)",
    f"Underside {J.RING_CONE_DEG:.0f}° cone  ·  top flat with a 0.4 mm × 45° break  ·  tube 1 rim bears on the inner part of the cone",
)):
    d.text((60, y + 418 + i * 22), "•  " + line, fill=INK, font=F["s"])

# ------------------------------------------------------------------ 4
y = 1860
section(y, "4", "Bite, wall, mating, label")
for i, line in enumerate((
    f"Bite is one parameter for both halves. Fit-test values 0.30 / 0.45 / 0.60 / 0.75; shown at 0.50. All four pass the 75° check.",
    f"Each plug: {h:.0f} mm, 116 × 1.1 mm ridges, 20% lead-in, 0.20 mm buffer, Ø{rs*2:.2f} body, {B.WALL:.1f} mm wall (bore Ø{ri*2:.1f}). Overall height {tot:.1f} mm.",
    "Mating: this replaces the v3.5 connector between two tubes. Each tube keeps the v3.5 bottom or top on its far end, with the same plug and ridges.",
    "Label: JOIN + 82, debossed 0.5 mm on a 2 mm inward bed land. DejaVu Sans Bold, open counters, X-mirrored, no name plate.",
)):
    _draw_wrapped(d, "•  " + line, F["s"], INK, 60, y + 46 + i * 40, 1480, leading=18)

# ------------------------------------------------------------------ 5
y = 2078
section(y, "5", "Open questions for Mattheus")
qs = [
    "Which bite from the ridge test should we lock for both halves?",
    "Ring OD: 88.4 mm (0.3 mm inset, as drawn) or flush 89.0 mm to match the top and bottom flanges?",
    "Tube 1 only bears on the inner edge of the 70° cone (about 1.2 mm open at the OD). Accept that, or steepen the cone to 75° (thinner ring, about 0.9 mm open)?",
    "Once bite is locked, should the bed label also carry the bite (for example JOIN 82 0.50)?",
    "Keep the v3.5 name “connector,” or switch to “joiner”? Build this as v3.6, replacing the current connector, when you are ready?",
    "Keep each plug at 12 mm to match the top and bottom, or make a shorter joiner?",
]
for i, q in enumerate(qs):
    _draw_wrapped(d, f"{i+1}.  {q}", F["s"], INK, 60, y + 46 + i * 40, 1480, leading=18)

d.text(
    (60, 2366),
    "Plan only — no print files in this drop. Default bite 0.50 until the ridge test is signed off.",
    fill=MUTED, font=F["xs"],
)
cv.save(f"{OUT}/joiner_plan.png")
cv.save(f"{OUT}/joiner_plan.pdf", resolution=150)
print("wrote", f"{OUT}/joiner_plan.pdf", "struct", round(S["worst_struct"], 1))
