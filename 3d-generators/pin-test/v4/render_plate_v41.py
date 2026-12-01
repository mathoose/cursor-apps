import os
import importlib.util, os, sys, numpy as np, trimesh
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import build_v41 as V
spec = importlib.util.spec_from_file_location("rc", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "spoolcore", "v3.5", "render_core.py")))
RC = importlib.util.module_from_spec(spec); spec.loader.exec_module(RC)
BG = (247, 244, 239); INK = (28, 25, 23); MUTED = (90, 82, 74)
F = lambda s, b=False: ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf" % ("-Bold" if b else ""), s)
S = os.path.join(HERE, "STL")
bar = trimesh.load(os.path.join(S, "pin_test_v4.1_body_bar.stl"))
PC = {"A": (52, 122, 132), "B": (118, 82, 160)}
items = [(bar, (214, 190, 150))]
for s in "AB":
    for i in range(4):
        items.append((trimesh.load(os.path.join(S, f"pin_test_v4.1_leaf_{s}_{V.CLEAR[s]:.2f}_{V.lab_leaf(i)}deg.stl")), PC[s]))
fn = os.path.join(HERE, "Previews", "Pin_test_v4.1_build_plate.png")
im = RC.render(items, fn, az=-62, el=38, size=1400, ss=2, center=np.array([0, 0, 2.5]), bg=BG, aspect=1400 / 820)
out = Image.new("RGB", (1400, 960), BG); out.paste(im, (0, 80)); d = ImageDraw.Draw(out)
d.text((24, 16), "Pin Test v4.1 · build plate as printed (labels on the bed, mirrored)", font=F(30, True), fill=INK)
d.text((24, 54), "One STL, 9 bodies already assembled: bar + 8 leaves · 77.6 × 67.0 × 7.0 mm · do not auto-arrange", font=F(18), fill=MUTED)
d.text((24, 912), "teal = 0.20 side, purple = 0.15 side · left to right 45° / 55° / 65° / 75° · knuckles shrink Ø7.0 → Ø4.8 · supports OFF", font=F(18), fill=MUTED)
out.save(fn); print("ok")
