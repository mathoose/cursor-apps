#!/usr/bin/env python3
"""Spool Core Container v3.6 — full set (bottom, connector, top, lid) on one plate.

Changes vs v3.5:
  * Screw: the tested thread from the screw fit test v2 (own design, 4.0 mm pitch,
    1.5 mm deep, 30 deg flanks -> 60 deg overhang upright) replaces the MakerWorld
    5 mm / 45 deg recipe. Default clearance 0.10 mm on BOTH ends: lid female grown
    0.10, top male shrunk 0.10 (0.20 mm total gap) = the snug L0.10 x T0.10 pair.
  * Ridges: 0.50 mm bite (ridge fit test winner) on bottom, connector and top.
  * Connector: joiner-plan geometry (70 deg cone stop ring, OD 88.4) replaces the
    flat 1.4 mm flange, whose underside was a ~2.4 mm flat 90 deg ledge.
  * Top: same 70 deg cone stop ring instead of the flat flange; threaded neck
    (12 mm, fade-in start, 45 deg top chamfer) starts right on the ring top, the
    same as the stop base on the screw test.
  * Lid: v3.5 flat-top lid with 8 teardrop divots, now cut with the tested
    female thread (+0.10), 12.6 mm deep inside, outer rim fillet 0.8 (was 1.6)
    so the rim has a flat seat on the ring.
"""
import json, math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
_GEN_ROOT = os.path.abspath(os.path.join(HERE, ".."))
sys.path.insert(0, os.path.join(_GEN_ROOT, "spoolcore", "screw-test"))
sys.path.insert(0, os.path.join(_GEN_ROOT, "spoolcore", "joiner-plan"))
sys.path.insert(0, os.path.join(_GEN_ROOT, "spoolcore", "v3.5"))
import build as B                       # v3.5 official geometry
import build_screw as S                 # tested thread (screw fit test v2)
import joiner as J                      # 70 deg stop-ring connector plan
from manifold3d import Manifold, CrossSection, OpType

VERSION = "v3.6"
LID_L = 0.10          # lid female grown (per face)
TOP_T = 0.10          # top male shrunk (per face)
THREAD_LEN = 12.0     # male neck length above the stop ring (same as the test)
LID_CEIL_GAP = 0.6    # male top end to lid ceiling
LID_RIM_F = 0.8
STL = os.path.join(HERE, "STL")
os.makedirs(STL, exist_ok=True)


def params():
    p = B.defaults()
    assert abs(p["ridge"] - 0.50) < 1e-9
    return p


# ------------------------------------------------------------------ overlapping helix (no coincident hull seams)
def helix_teeth(offset, z_lo, z_hi, fade=None, base_r=None, overlap=0.35):
    """Same tooth sweep as the screw fit test (S.helix_teeth), but each 2 deg hull
    reaches `overlap` deg into the next one, so neighbouring hulls overlap in
    volume instead of sharing a face (that left non-manifold seam edges)."""
    if base_r is None:
        base_r = S.R_MIN - 1.0
    q0 = S.tooth_quad(offset, base_r)
    a_lo, a_hi = z_lo / S.PITCH * 360.0, z_hi / S.PITCH * 360.0
    n = int(math.ceil((a_hi - a_lo) / (360.0 / S.SEG_TURN)))
    angs = np.linspace(a_lo, a_hi, n + 1)
    r_full = float(q0[:, 0].max())

    def prof(a):
        q = q0
        if fade is not None:
            fa0, fa1, r_root = fade
            if a <= fa0:
                return None
            if a < fa1:
                t = (a - fa0) / (fa1 - fa0)
                t = t * t * (3 - 2 * t)
                rm = r_root + t * (r_full - r_root)
                if rm <= r_root + 0.02:
                    return None
                q = S.clip_quad_r(q0, rm)
                if q is None:
                    return None
        zc = S.PITCH * a / 360.0
        ca, sa = math.cos(math.radians(a)), math.sin(math.radians(a))
        return [(r * ca, r * sa, z + zc) for r, z in q]

    hulls = []
    for a0, a1 in zip(angs[:-1], angs[1:]):
        p0, p1 = prof(a0), prof(min(a1 + overlap, a_hi))
        if p0 is not None and p1 is not None:
            hulls.append(Manifold.hull_points(np.array(p0 + p1, float)))
    return Manifold.batch_boolean(hulls, OpType.Add)


# ------------------------------------------------------------------ stop ring (from the joiner plan)
def stop_ring(g, z0):
    r_o = J.RING_OD / 2.0
    r_s = g["r_smooth"]
    rise, run = J.ring_rise(r_s, r_o, J.RING_CONE_DEG)
    cone = Manifold.cylinder(rise, r_s, r_o, B.NSEG).translate((0, 0, z0))
    band = B.cyl(r_o, J.RING_EDGE).translate((0, 0, z0 + rise))
    ring = B.union([cone, band]) - B.cyl(g["r_inner"], 80).translate((0, 0, -10))
    zt = z0 + rise + J.RING_EDGE
    ring = ring - B.outer_corner_chamfer(r_o, zt, J.RING_TOP_CH, upward=True)
    return ring, zt


# ------------------------------------------------------------------ teardrop divot with a pointed top
def divot_cutter(r_out, depth, width, height, edge=0.6):
    """v3.5 teardrop scoop plus a 45 deg pointed apex above the lower sphere.
    v3.5's round scoop top met the wall at ~77 deg; the apex keeps it under 50."""
    depth = min(max(0.4, depth), B.LID_WALL - 0.85)
    R = ((width / 2.0) ** 2 + depth ** 2) / (2.0 * depth)
    cx = r_out - depth + R
    s_top = Manifold.sphere(R, 28).translate((cx, 0.0, 0.0))
    r_bot = max(0.8, min(2.4, width * 0.16, depth + 0.4))
    depth_bot = depth * 0.82
    cx_bot = r_out - depth_bot + r_bot
    z_bot = max(r_bot + 1.0, height - r_bot)
    s_bot = Manifold.sphere(r_bot, 20).translate((cx_bot, 0.0, z_bot))
    apex = Manifold.sphere(0.05, 8).translate((cx_bot + 0.3, 0.0, z_bot + r_bot * math.sqrt(2.0)))
    cutter = Manifold.batch_hull([s_top, s_bot, apex])
    if edge > 0.05:
        cutter = cutter.minkowski_sum(Manifold.sphere(edge, 12))
    r_safe = r_out - depth - edge - 0.08
    z_hi = z_bot + r_bot * 1.5 + edge + 2.0
    ring = B.tube(r_out + R + edge + 8.0, max(1.0, r_safe), z_hi + 6.0).translate((0, 0, -6.0))
    return cutter ^ ring


def divot_cutters(r_out, n, depth, width, height, edge=0.6):
    one = divot_cutter(r_out, depth, width, height, edge)
    return B.union([one.rotate((0, 0, 360.0 * i / n)) for i in range(n)])


# ------------------------------------------------------------------ bed-face labels with sloped (55 deg) pocket roofs
LABEL_CAP = 4.0


def label_land(g, labels, cap=LABEL_CAP):
    """Flat land on the bed inside the plug bore; labels on +y / -y, mirrored."""
    r_out = g["r_inner"]
    r_in = r_out - (cap + 2 * S.LABEL_MARGIN + 1.6)
    land = B.tube(r_out + 0.4, r_in, B.LAND_T)
    cuts = []
    for s, sign in zip(labels, (1, -1)):
        cy = S.best_center(s, sign, True, r_in, r_out, cap)
        ok, rmin, rmax = S.check_label_in_annulus(s, 0.0, cy, True, r_in, r_out, cap)
        assert ok, s
        cuts.append(S.label_cutter(s, 0.0, cy, 0.0, up=False, mirror_x=True, cap=cap).rotate((0, 0, 0.73)))
    return land, B.union(cuts)


def disc_labels(labels, r_disc, cap=LABEL_CAP):
    cuts = []
    for s, sign in zip(labels, (1, -1)):
        cy = S.best_center(s, sign, True, 6.0, r_disc, cap)
        cuts.append(S.label_cutter(s, 0.0, cy, 0.0, up=False, mirror_x=True, cap=cap))
    return B.union(cuts)


# ------------------------------------------------------------------ parts (print frame, z=0 on the bed)
def make_bottom(p):
    """v3.5 bottom geometry, sloped-roof bed labels."""
    g = B.geom(p)
    floor = B.bed_chamfer_disc(g["r_flange"], B.FLOOR)
    floor = floor - B.outer_corner_chamfer(g["r_flange"], B.FLOOR, 0.7, upward=True)
    plug = B.ridged_plug(g, p, B.FLOOR, p["plug"], free_end="up")
    body = B.union([floor, plug])
    r_bed = B._bed_outer_after_chamfer(g["r_flange"])
    return body - disc_labels(["BASE", f"{p['id']:.0f}"], r_bed)


def make_connector(p):
    """Joiner-plan geometry: ridged plug down, 70 deg cone stop ring (OD 88.4), ridged plug up."""
    g = B.geom(p)
    h = p["plug"]
    lower = B.ridged_plug(g, p, 0.0, h, free_end="down")
    ring, zt = stop_ring(g, h)
    upper = B.ridged_plug(g, p, zt, h, free_end="up")
    body = B.union([lower, ring, upper])
    land, cut = label_land(g, ["JOIN", f"{p['id']:.0f}"])
    return S.clean(B.union([body, land]) - cut)


def make_top(p):
    g = B.geom(p)
    h = p["plug"]
    lower = B.ridged_plug(g, p, 0.0, h, free_end="down")
    ring, zs = stop_ring(g, h)
    T = TOP_T
    r_core = S.R_MIN - T
    z_top = zs + THREAD_LEN
    core = S.cyl(r_core, zs - 0.5, z_top)
    # same phase rule as the test: thread fades in 0.6 mm above the stop face
    a_start = (zs + 0.6) / S.PITCH * 360.0
    teeth = helix_teeth(-T, zs - 2.5, z_top + 2.5, fade=(a_start, a_start + S.FADE_DEG, r_core - 0.15))
    teeth = teeth.rotate((0, 0, 0.5))   # keep helix sections off the 1 deg cylinder facets
    teeth = teeth ^ S.slab(zs, z_top)
    keep = S.cone(r_core + S.TOP_CH, r_core, z_top - S.TOP_CH, z_top + 0.001)
    keep = keep + S.cyl(80.0, zs - 1, z_top - S.TOP_CH + 0.0005, 96)
    teeth = teeth ^ keep
    body = Manifold.batch_boolean([lower, ring, core, teeth], OpType.Add)
    body = body - S.cyl(g["r_inner"], -1.0, z_top + 1.0, S.NCIRC)
    land, cutters = label_land(g, ["TOP", f"{p['id']:.0f}"])
    body = B.union([body, land]) - cutters
    return S.clean(body), dict(z_stop=zs, z_top=z_top, r_core=r_core)


def lid_female_cutter(L, z_mouth, z_ceil):
    """Assembly frame: lid mouth at z_mouth (sits on the stop ring), ceiling at z_ceil."""
    r_core = S.R_MIN + L
    core = S.cyl(r_core, z_mouth - 3.0, z_ceil)
    teeth = helix_teeth(+L, z_mouth - 5.5, z_ceil + 2.5)
    teeth = teeth.rotate((0, 0, 0.5))
    teeth = teeth ^ S.slab(z_mouth - 3.0, z_ceil)
    r_root_f = S.R_MAJ + L
    r_m = r_root_f + S.MOUTH_CH
    mouth = S.cone(r_m, r_core - 0.05, z_mouth - 0.01, z_mouth + (r_m - r_core) + 0.05)
    below = S.cyl(r_m, z_mouth - 3.0, z_mouth)
    return Manifold.batch_boolean([core, teeth, mouth, below], OpType.Add), r_m


def make_lid(p, L=LID_L):
    """v3.5 lid body (flat top, 50 deg bed chamfer, teardrop divots, LID label),
    tested female thread. Built in print frame: top on the bed, mouth up."""
    r_out = S.R_MAJ + L + B.LID_WALL          # 44.40
    rim_f = LID_RIM_F
    bed_ch = B.LID_BED_CH
    run = bed_ch / math.tan(math.radians(B.LID_BED_DEG))
    z_top = B.LID_TOP + THREAD_LEN + LID_CEIL_GAP  # 15.2 total
    body = B._lid_body_cs(r_out, z_top, run, bed_ch, rim_f).revolve(B.NSEG * 2)
    n = B.LID_DIVOT_N_DEFAULT
    height = min(B.LID_DIVOT_H_DEFAULT, z_top - rim_f - 1.2)
    divots = divot_cutters(r_out, n, B.LID_DIVOT_DEPTH_DEFAULT, B.LID_DIVOT_W_DEFAULT,
                              height, edge=B.LID_DIVOT_EDGE_DEFAULT)
    body = body - divots
    try:
        body = body.smooth_out(30.0, 0.12)
    except Exception:
        pass
    # female thread in the assembly frame, then flip into the print frame
    z_ceil = z_top - B.LID_TOP
    cut, r_m = lid_female_cutter(L, 0.0, z_ceil)
    cut = cut.rotate((180, 0, 0)).translate((0, 0, z_top))   # mouth -> z_top, ceiling -> LID_TOP
    body = body - cut
    cutter = disc_labels(["LID"], r_out - run - 4.0, cap=5.0)
    return S.clean(body - cutter), dict(r_out=r_out, z_top=z_top, r_mouth=r_m)


def to_bed(m):
    bb = m.bounding_box()
    return m.translate((0, 0, -bb[2]))


def build_all():
    p = params()
    parts = {}
    parts["bottom"] = to_bed(make_bottom(p))
    parts["connector"] = to_bed(make_connector(p))
    top, tinfo = make_top(p)
    parts["top_screw"] = to_bed(top)
    lid, linfo = make_lid(p)
    parts["lid"] = to_bed(lid)
    return p, parts, dict(top=tinfo, lid=linfo)


GAP = 8.0
ORDER = [("lid", -1, 1), ("top_screw", 1, 1), ("bottom", -1, -1), ("connector", 1, -1)]


def plate(parts):
    placed = {}
    for name, sx, sy in ORDER:
        m = parts[name]
        bb = m.bounding_box()
        cx, cy = (bb[0] + bb[3]) / 2, (bb[1] + bb[4]) / 2
        step = 89.0 / 2 + GAP / 2
        placed[name] = m.translate((sx * step - cx, sy * step - cy, 0))
    return Manifold.batch_boolean(list(placed.values()), OpType.Add), placed


if __name__ == "__main__":
    import time, trimesh
    t0 = time.time()
    p, parts, infos = build_all()
    out = {"version": VERSION, "params": p, "infos": infos}
    pl, placed = plate(parts)
    for name, m in placed.items():
        # Near-coincident boolean vertices at the origin merge into non-manifold
        # STL edges; parts exported away from the origin stay clean. Per-part STLs
        # are centred at (128, 128), the middle of a 256 mm bed.
        bb = m.bounding_box()
        mc = m.translate((128 - (bb[0] + bb[3]) / 2, 128 - (bb[1] + bb[4]) / 2, -bb[2]))
        path = os.path.join(STL, f"spoolcore_{VERSION}_{name}.stl")
        B.write_stl(mc, path)
        tm = trimesh.load(path)
        out[name] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight),
                         winding=bool(tm.is_winding_consistent),
                         volume=float(tm.volume), extent=[round(float(v), 2) for v in tm.extents],
                         bodies=int(tm.body_count))
        print(name, out[name], f"{time.time()-t0:.1f}s", flush=True)
    tm = B.write_stl(pl, os.path.join(HERE, f"spoolcore_{VERSION}_plate.stl"))
    bb = pl.bounding_box()
    out["plate"] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight),
                        extent=[round(float(v), 2) for v in tm.extents], bodies=len(pl.decompose()),
                        bbox=[round(float(v), 2) for v in bb])
    print("plate", out["plate"])
    json.dump(out, open(os.path.join(HERE, "info.json"), "w"), indent=2, default=str)
    print(f"done {time.time()-t0:.1f}s")
