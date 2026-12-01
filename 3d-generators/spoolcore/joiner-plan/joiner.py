"""Prototype geometry for the double-ended spool joiner PLAN.

Not a release. Used only to check overhangs and to render the plan PDF.
Ridge parameters (bite included) stay on the same hooks as v3.5 so the
finished part can drop in as a replacement for `make_connector`.
"""
from __future__ import annotations

import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "v3.5")))
import build as B
from build import (
    LAND_T,
    NSEG,
    Manifold,
    bed_label_land,
    cyl,
    defaults,
    geom,
    ridged_plug,
    tube,
    union,
)

# Proposed divider (all of these are the plan, not locked).
RING_OD = 88.4          # 0.3 mm radial inset vs the 89 mm tube OD
RING_EDGE = 0.8         # vertical band at the OD, mm
RING_CONE_DEG = 70.0    # underside, from vertical (tested clean max is 75°)
RING_TOP_CH = 0.4       # 45° break on the upward-facing outer lip
LIMIT_DEG = 75.0


def ring_rise(r_smooth, r_ring, cone_deg=RING_CONE_DEG):
    run = r_ring - r_smooth
    return run / math.tan(math.radians(cone_deg)), run


def make_joiner(
    p=None,
    ring_od=RING_OD,
    cone_deg=RING_CONE_DEG,
    edge=RING_EDGE,
    top_ch=RING_TOP_CH,
):
    if p is None:
        p = defaults()
    g = geom(p)
    h = float(p["plug"])
    r_o = ring_od / 2.0
    r_s = g["r_smooth"]
    rise, run = ring_rise(r_s, r_o, cone_deg)
    z0 = h
    # Bury the lower ridge roots into the cone so the full-bite tips do not
    # leave a downward ledge under the ring. Rise needed = proud / tan(cone).
    proud = max(0.0, g["r_ridge"] - r_s)
    bury = max(0.30, proud / math.tan(math.radians(cone_deg)) + 0.10)

    # Temporarily deepen the built-in bury by starting the lower plug a hair
    # below the cone and letting the existing 0.25 mm bury add on top.
    lower = ridged_plug(g, p, 0.0, h, free_end="down")

    cone = Manifold.cylinder(rise, r_s, r_o, NSEG).translate((0, 0, z0))
    band = cyl(r_o, edge).translate((0, 0, z0 + rise))
    ring = union([cone, band]) - cyl(g["r_inner"], 80).translate((0, 0, -10))
    zt = z0 + rise + edge
    ring = ring - B.outer_corner_chamfer(r_o, zt, top_ch, upward=True)
    upper = ridged_plug(g, p, zt, h, free_end="up")
    body = union([lower, ring, upper])
    land, cut = bed_label_land(g, ["JOIN", f"{p['id']:.0f}"], name="joiner")
    body = union([body, land]) - cut
    info = dict(
        rise=rise,
        run=run,
        ring_t=rise + edge,
        z_ring0=z0,
        z_ring_top=zt,
        total=zt + h,
        r_o=r_o,
        r_s=r_s,
        r_inner=g["r_inner"],
        r_ridge=g["r_ridge"],
        bury=bury,
        cone_deg=cone_deg,
        edge=edge,
        top_ch=top_ch,
        ring_od=ring_od,
        bite=p["ridge"],
        land_t=LAND_T,
    )
    return body, info


def short_tube(p, z0, z1):
    """Open cardboard-tube stub, for stacked renders only."""
    g = geom(p)
    h = max(0.2, z1 - z0)
    return tube(g["r_od"], g["r_id"], h).translate((0, 0, z0))


def to_trimesh(m):
    raw = m.to_mesh()
    t = __import__("trimesh").Trimesh(
        np.asarray(raw.vert_properties[:, :3]),
        np.asarray(raw.tri_verts),
        process=False,
    )
    try:
        t.fix_normals()
    except Exception:
        pass
    return t


def overhangs(mesh_or_m, zmin=0.3):
    t = mesh_or_m if hasattr(mesh_or_m, "face_normals") else to_trimesh(mesh_or_m)
    n = t.face_normals
    c = t.triangles_center
    down = (n[:, 2] < -1e-4) & (c[:, 2] > zmin)
    # angle from vertical: 0 = vertical wall, 90 = flat ceiling
    ang = np.degrees(np.arcsin(np.clip(-n[:, 2], 0, 1)))
    return t, ang, down


def overhang_summary(p=None):
    m, info = make_joiner(p)
    t, ang, down = overhangs(m)
    c = t.triangles_center
    r = np.hypot(c[:, 0], c[:, 1])
    a = ang
    lab = down & (c[:, 2] < info["land_t"] + 0.2) & (r < info["r_inner"] + 0.4)
    struct = down & ~lab
    def mx(mask):
        return float(a[mask].max()) if mask.any() else 0.0
    ring = struct & (c[:, 2] >= info["z_ring0"] - 0.2) & (c[:, 2] <= info["z_ring_top"] + 0.2)
    lower = struct & (c[:, 2] < info["z_ring0"] - 0.2)
    upper = struct & (c[:, 2] > info["z_ring_top"] + 0.2)
    return dict(
        worst_struct=mx(struct),
        worst_letter=mx(lab),
        n_struct_over=int((struct & (a > LIMIT_DEG)).sum()),
        n_letter=int(lab.sum()),
        ring=mx(ring),
        lower=mx(lower),
        upper=mx(upper),
        info=info,
    )


if __name__ == "__main__":
    for bite in B.RIDGE_STEPS + [0.50]:
        p = defaults()
        p["ridge"] = bite
        s = overhang_summary(p)
        i = s["info"]
        print(
            f"bite {bite:.2f}: struct {s['worst_struct']:.1f}°  "
            f"ring {s['ring']:.1f} lower {s['lower']:.1f} upper {s['upper']:.1f}  "
            f"letters {s['worst_letter']:.1f}° (n={s['n_letter']})  "
            f">75 structural={s['n_struct_over']}  "
            f"ring_t={i['ring_t']:.2f} total={i['total']:.2f}"
        )
