#!/usr/bin/env python3
"""Spool Core Container v3.8 = v3.6 exactly, minus the inner bed-level label land
(the flat Ø62.8–Ø77.6 x 2 mm floor ring inside the bore) on the TOP SCREW and the
CONNECTOR. Mattheus 2026-11-30 4:42 PM: "Go back to original. Then just remove the
highlighted part here." Their bores are now open; the plug wall goes straight down to
the bed. The TOP 82 / JOIN 82 labels lived on that land, so those two parts are unlabeled.
Lid, bottom, 88.4 mm 70° stop ring, 0.1 x 0.1 thread and 0.5 mm ridges are unchanged."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import build_v36 as V
from build_v36 import B, Manifold

VERSION = "v3.8"
STL = os.path.join(HERE, "STL")
_orig_label_land = V.label_land
V.label_land = lambda g, labels, cap=V.LABEL_CAP: (Manifold(), Manifold())   # no land, no labels

if __name__ == "__main__":
    import trimesh
    p, parts, infos = V.build_all()
    out = {"version": VERSION, "infos": infos}
    pl, placed = V.plate(parts)
    for name, m in placed.items():
        bb = m.bounding_box()
        mc = m.translate((128 - (bb[0] + bb[3]) / 2, 128 - (bb[1] + bb[4]) / 2, -bb[2]))
        path = os.path.join(STL, f"spoolcore_{VERSION}_{name}.stl")
        B.write_stl(mc, path)
        tm = trimesh.load(path)
        out[name] = dict(tris=len(tm.faces), watertight=bool(tm.is_watertight), volume=round(float(tm.volume), 1),
                         extent=[round(float(v), 2) for v in tm.extents], bodies=int(tm.body_count))
        print(name, out[name], flush=True)
    B.write_stl(pl, os.path.join(HERE, f"spoolcore_{VERSION}_plate.stl"))
    tm = trimesh.load(os.path.join(HERE, f"spoolcore_{VERSION}_plate.stl"))
    out["plate"] = dict(watertight=bool(tm.is_watertight), extent=[round(float(v), 2) for v in tm.extents], bodies=int(tm.body_count))
    print("plate", out["plate"])
    json.dump(out, open(os.path.join(HERE, "info.json"), "w"), indent=2, default=str)
