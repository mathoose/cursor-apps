#!/usr/bin/env python3
"""Spool Core Container v3.7 — no stop ring / flange on the top screw or connector.

Changes vs v3.6 (Mattheus 2026-11-30 4:29 PM: "The connector and top screw shouldn't
need that extra lip ... it will take up space in the container"):
  * Connector: plain double-ended ridged sleeve (24 mm), no divider ring. The two
    cardboard cores butt end-to-end in the middle; nothing sits between them and
    nothing is wider than the core ID + ridge bite (OD 83.0 at the ridge tips).
  * Top screw: no 88.4 ring. A small stop collar (Ø84.0, inside the core wall,
    1.5 mm above the core end) rests on the cardboard rim's inner edge, then the
    same 12 mm thread. The collar is hidden inside the lid.
  * Lid: seats on the cardboard core end face itself (lid OD 88.8 vs core OD 89).
    A Ø85.0 x 1.8 mm counterbore in the mouth clears the collar.
  * Thread unchanged: tested 4 mm pitch / 30 deg / 0.10 + 0.10 (L0.10 x T0.10).
  * Ridges unchanged: 0.50 mm bite, 116 ridges, 20% lead-in.
"""
import json, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import build_v36 as V
from build_v36 import B, S, Manifold, OpType

VERSION = "v3.7"
COL_R = 42.0          # stop collar radius (Ø84.0): 1.0 mm onto the 3.5 mm cardboard wall
COL_DEG = 45.0        # collar underside cone, from vertical
COL_BAND = 0.5        # vertical band above the cone
CB_R = 42.5           # lid counterbore radius (clears the collar and the mouth lead-in)
CB_CLEAR = 0.3        # counterbore floor above the collar top
LID_RIM_F = 0.4
STL = os.path.join(HERE, "STL")


def collar_geom(g, h):
    r_s = g["r_smooth"]
    rise = (COL_R - r_s) / math.tan(math.radians(COL_DEG))
    z_card = h + (g["r_id"] - r_s) / math.tan(math.radians(COL_DEG))   # where the cone meets the ID
    zs = h + rise + COL_BAND
    return rise, z_card, zs


def make_connector(p):
    g = B.geom(p)
    h = p["plug"]
    lower = B.ridged_plug(g, p, 0.0, h, free_end="down")
    upper = B.ridged_plug(g, p, h, h, free_end="up")
    land, cut = V.label_land(g, ["JOIN", f"{p['id']:.0f}"])
    return S.clean(B.union([lower, upper, land]) - cut)


def make_top(p):
    g = B.geom(p)
    h = p["plug"]
    lower = B.ridged_plug(g, p, 0.0, h, free_end="down")
    rise, z_card, zs = collar_geom(g, h)
    # cone starts 0.1 mm inside the plug body so the 96-gon plug wall never peeks out as a ledge
    cone = Manifold.cylinder(rise + 0.1, g["r_smooth"] - 0.1, COL_R, B.NSEG).translate((0, 0, h - 0.1))
    band = B.cyl(COL_R, COL_BAND, B.NSEG).translate((0, 0, h + rise))
    T = V.TOP_T
    r_core = S.R_MIN - T
    z_top = zs + V.THREAD_LEN
    core = S.cyl(r_core, zs - 0.5, z_top)
    a_start = (zs + 0.6) / S.PITCH * 360.0
    teeth = V.helix_teeth(-T, zs - 2.5, z_top + 2.5, fade=(a_start, a_start + S.FADE_DEG, r_core - 0.15))
    teeth = teeth.rotate((0, 0, 0.5))
    teeth = teeth ^ S.slab(zs, z_top)
    keep = S.cone(r_core + S.TOP_CH, r_core, z_top - S.TOP_CH, z_top + 0.001)
    keep = keep + S.cyl(80.0, zs - 1, z_top - S.TOP_CH + 0.0005, 96)
    teeth = teeth ^ keep
    body = Manifold.batch_boolean([lower, cone, band, core, teeth], OpType.Add)
    body = body - S.cyl(g["r_inner"], -1.0, z_top + 1.0, S.NCIRC)
    land, cutters = V.label_land(g, ["TOP", f"{p['id']:.0f}"])
    body = B.union([body, land]) - cutters
    return S.clean(body), dict(z_card=z_card, z_stop=zs, z_top=z_top, collar_above_card=zs - z_card)


def make_lid(p, collar_above):
    L = V.LID_L
    r_out = S.R_MAJ + L + B.LID_WALL          # 44.40, same as v3.6
    cb_h = collar_above + CB_CLEAR            # counterbore depth from the rim
    depth = cb_h + V.THREAD_LEN + V.LID_CEIL_GAP - (collar_above + CB_CLEAR - collar_above)  # ceiling = male top + 0.6
    depth = collar_above + V.THREAD_LEN + V.LID_CEIL_GAP
    z_top = B.LID_TOP + depth
    bed_ch = B.LID_BED_CH
    run = bed_ch / math.tan(math.radians(B.LID_BED_DEG))
    body = B._lid_body_cs(r_out, z_top, run, bed_ch, LID_RIM_F).revolve(B.NSEG * 2)
    n = B.LID_DIVOT_N_DEFAULT
    divots = V.divot_cutters(r_out, n, B.LID_DIVOT_DEPTH_DEFAULT, B.LID_DIVOT_W_DEFAULT,
                             min(B.LID_DIVOT_H_DEFAULT, z_top - LID_RIM_F - 1.2), edge=B.LID_DIVOT_EDGE_DEFAULT)
    body = body - divots
    try:
        body = body.smooth_out(30.0, 0.12)
    except Exception:
        pass
    # assembly frame: rim (on the cardboard) at z=0, counterbore floor = thread mouth at cb_h
    cut, r_m = V.lid_female_cutter(L, cb_h, depth)
    cb = S.cyl(CB_R, -3.0, cb_h)
    cut = Manifold.batch_boolean([cut, cb], OpType.Add)
    cut = cut.rotate((180, 0, 0)).translate((0, 0, z_top))
    body = body - cut
    cutter = V.disc_labels(["LID"], r_out - run - 4.0, cap=5.0)
    return S.clean(body - cutter), dict(r_out=r_out, z_top=z_top, depth=depth, counterbore=(2 * CB_R, cb_h), r_mouth=r_m)


GAP = 8.0
ORDER = [("lid", -1, 1), ("top_screw", 1, 1), ("bottom", -1, -1), ("connector", 1, -1)]


def build_all():
    p = V.params()
    parts = {}
    parts["bottom"] = V.to_bed(V.make_bottom(p))
    parts["connector"] = V.to_bed(make_connector(p))
    top, ti = make_top(p)
    parts["top_screw"] = V.to_bed(top)
    lid, li = make_lid(p, ti["collar_above_card"])
    parts["lid"] = V.to_bed(lid)
    return p, parts, dict(top=ti, lid=li)


def plate(parts):
    placed = {}
    step = 89.0 / 2 + GAP / 2
    for name, sx, sy in ORDER:
        m = parts[name]; bb = m.bounding_box()
        placed[name] = m.translate((sx * step - (bb[0] + bb[3]) / 2, sy * step - (bb[1] + bb[4]) / 2, 0))
    return Manifold.batch_boolean(list(placed.values()), OpType.Add), placed


if __name__ == "__main__":
    import trimesh
    p, parts, infos = build_all()
    out = {"version": VERSION, "infos": infos}
    pl, placed = plate(parts)
    for name, m in placed.items():
        bb = m.bounding_box()
        mc = m.translate((128 - (bb[0] + bb[3]) / 2, 128 - (bb[1] + bb[4]) / 2, -bb[2]))
        path = os.path.join(STL, f"spoolcore_{VERSION}_{name}.stl")
        B.write_stl(mc, path)
        tm = trimesh.load(path)
        out[name] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight), volume=round(float(tm.volume), 1),
                         extent=[round(float(v), 2) for v in tm.extents], bodies=int(tm.body_count))
        print(name, out[name], flush=True)
    tm = B.write_stl(pl, os.path.join(HERE, f"spoolcore_{VERSION}_plate.stl"))
    tm = trimesh.load(os.path.join(HERE, f"spoolcore_{VERSION}_plate.stl"))
    out["plate"] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight),
                        extent=[round(float(v), 2) for v in tm.extents], bodies=int(tm.body_count))
    print("plate", out["plate"]); print(infos)
    json.dump(out, open(os.path.join(HERE, "info.json"), "w"), indent=2, default=str)
