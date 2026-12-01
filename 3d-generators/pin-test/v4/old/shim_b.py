import build_v4 as V
YOFF = -16.75
N = V.N; R = V.R; YA = V.YA + YOFF; CLEAR = {"A": V.C}
leaf_x = V.leaf_x
def build(with_labels=True):
    bar, leaves, info = V.build(with_labels)
    return bar.translate((0, YOFF, 0)), {("A", i): l.translate((0, YOFF, 0)) for i, l in leaves.items()}, info
