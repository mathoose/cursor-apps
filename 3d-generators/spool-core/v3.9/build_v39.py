#!/usr/bin/env python3
"""Spool Core lid v3.9. Same generator as v3.8 / v3.6, three numbers changed.

Female clearance 0.15 mm per face (was 0.10). Male clearance 0.15 mm per face
(was 0.10). Thread neck above the stop ring cut to one third: 4.0 mm (was 12.0).
Pitch stays 4.0 mm and both flanks stay 30° from the radial plane. Ridge bite on
the top plug is 0.60 mm (was 0.50). The v3.8 open bore (no inner label land) stays.
Bottom and connector are not rebuilt.
"""
import json
import os
import sys

import trimesh

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import build_v36 as V
from build_v36 import B, Manifold

VERSION = "v3.9"
# One third of the v3.6 / v3.8 neck (12.0 mm). Pitch is S.PITCH (4.0 mm), so this
# neck is 1.0 turn. The old neck was 12.0 / 4.0 = 3.0 turns.
THREAD_LEN = 12.0 / 3.0
LID_L = 0.15
TOP_T = 0.15
RIDGE = 0.60

V.VERSION = VERSION
V.LID_L = LID_L
V.TOP_T = TOP_T
V.THREAD_LEN = THREAD_LEN
# v3.8: no inner bed-level label land on the top screw.
V.label_land = lambda g, labels, cap=V.LABEL_CAP: (Manifold(), Manifold())

STL = os.path.join(HERE, "STL")
os.makedirs(STL, exist_ok=True)


def params():
    p = B.defaults()
    p["ridge"] = RIDGE
    return p


def export_part(m, name):
    bb = m.bounding_box()
    mc = m.translate((128 - (bb[0] + bb[3]) / 2, 128 - (bb[1] + bb[4]) / 2, -bb[2]))
    path = os.path.join(STL, f"spoolcore_{VERSION}_{name}.stl")
    B.write_stl(mc, path)
    tm = trimesh.load(path)
    info = dict(
        tris=len(tm.faces),
        watertight=bool(tm.is_watertight),
        winding=bool(tm.is_winding_consistent),
        volume=round(float(tm.volume), 1),
        extent=[round(float(v), 2) for v in tm.extents],
        bodies=int(tm.body_count),
    )
    print(name, info, flush=True)
    return path, info


def main():
    p = params()
    assert abs(p["ridge"] - RIDGE) < 1e-9
    assert abs(V.THREAD_LEN - 4.0) < 1e-9
    top, tinfo = V.make_top(p)
    # make_lid's L default was bound at import (0.10). Pass 0.15 explicitly.
    lid, linfo = V.make_lid(p, L=LID_L)
    parts = {
        "top_screw": V.to_bed(top),
        "lid": V.to_bed(lid),
    }
    out = {
        "version": VERSION,
        "female_clearance_mm": LID_L,
        "male_clearance_mm": TOP_T,
        "thread_len_mm": THREAD_LEN,
        "pitch_mm": V.S.PITCH,
        "flank_deg": V.S.FLANK,
        "turns": THREAD_LEN / V.S.PITCH,
        "previous_thread_len_mm": 12.0,
        "previous_turns": 12.0 / V.S.PITCH,
        "ridge_mm": p["ridge"],
        "infos": {"top": tinfo, "lid": linfo},
        "params_ridge": p["ridge"],
    }
    for name, m in parts.items():
        path, info = export_part(m, name)
        out[name] = info
        out[name]["path"] = os.path.basename(path)
    json.dump(out, open(os.path.join(HERE, "info.json"), "w"), indent=2)
    print("turns", out["turns"], "thread_len", THREAD_LEN, "ridge", p["ridge"])


if __name__ == "__main__":
    main()
