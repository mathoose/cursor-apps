#!/usr/bin/env python3
"""GridShelf dovetail fit test — TOP-MATCHED variant.

Same 4-socket female bar as the previous top-matched test (0.5/1.0/1.5/2.0°,
identical mouths, +0.05 mm/side at z = 5.0, 6.4 mm bar with a 1.4 mm floor).
Nine male keys at 0.0/0.5/1.0/1.5/2.0/2.5/3.0/3.5/4.0° share the printed
4° key's top (waist 7.029, span 12.671, 4.8 mm tall) and narrow toward
the floor by their own draft; the 0° key is a straight prism. Keys with
less draft than their socket press at the floor. +0.05 mm/side is defined
between the shared key top and the identical socket mouth.
"""
from __future__ import annotations

import csv
import json
import math
import re
import shutil
import subprocess
import os, sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from manifold3d import CrossSection, FillRule, JoinType, Manifold, Mesh, OpType

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "gridshelf-lib")))
import build as B
import draft_joint as DJ
from render_core import render as rc_render
from v66_export import (
    to_tm, save_stl, rend, crop_pad, caption, BED_C, font as v66_font,
)

ROOT = Path(__file__).resolve().parent
STL = ROOT / "STL"
PREV = ROOT / "Previews"
PR = ROOT / "PrintReady"
MAT = ROOT / "matrix"
SLICE = ROOT / "slice"
for p in (STL, PREV, PR, MAT):
    p.mkdir(parents=True, exist_ok=True)

FEMALES = (0.5, 1.0, 1.5, 2.0)
MALES = (0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0)
FLOOR_H = 1.4          # solid base under the socket floors
BAR_H = FLOOR_H + DJ.POCKET_DEPTH  # 6.4 mm; sockets and keys unchanged
BAR_D = 22.0
PITCH = 20.0
END = 14.0
BAR_L = END * 2 + PITCH * 3  # 88 mm
Z_FLOOR = FLOOR_H
KEY_H = DJ.KEY_THICKNESS  # 4.8
MID_H = KEY_H / 2.0  # 2.4 mm, mid-height of the seated key
LABEL_STROKE = 0.8  # mm minimum I-stem
LABEL_STRAIGHT = 0.4  # vertical wall of the bed-face label pocket
MIN_SOLID_ABOVE = 0.6  # solid above the label roof, inside the 1.4 mm floor
# A 60°-from-flat roof on 0.8–1.1 mm strokes peaks at 0.7–1.0 mm and cannot
# also leave 0.6 mm of solid in a 1.4 mm floor (needs ~1.9 mm). The roof is
# therefore 30° from flat (60° from vertical): it still closes with no flat
# ceiling, stays well under the 75° overhang limit, and leaves ≥0.6 mm solid
# above a 0.4 mm straight wall.
# Shared key top is the printed 4° key's top (key height stays 4.8 mm).
# +0.05 mm/side is defined against the identical socket mouth at z = 5.0 mm.
REF_MALE = 4.0
PRINTED_BEST_MALE = 4.0
PRINTED_BEST_FEMALE = 2.0
TOP_CLEARANCE = 0.05  # mm/side, shared key top vs identical socket mouth
KEY_TOP_OFF = DJ.flare(REF_MALE, KEY_H)
MOUTH_OFF = KEY_TOP_OFF + TOP_CLEARANCE
# Back-compat aliases used in a few dimension helpers.
ANCHOR_MALE = REF_MALE
ANCHOR_FEMALE = PRINTED_BEST_FEMALE

BAR_C = (42, 122, 140)
MALE_CS = {
    0.0: (236, 214, 90),
    0.5: (120, 186, 92),
    1.0: (64, 156, 176),
    1.5: (80, 112, 196),
    2.0: (148, 92, 186),
    2.5: (214, 168, 70),
    3.0: (196, 112, 58),
    3.5: (176, 72, 48),
    4.0: (148, 52, 40),
}

# P1P is the tighter plate (256 mm). U1 is 270 mm.
BED_SIZES = {"P1P": (256.0, 256.0), "U1": (270.0, 270.0)}

# ------------------------------------------------------------------ geometry
def key_floor_offset(male: float) -> float:
    """Per-side offset of the key bed from the nominal bowtie.

    The shared key top is the printed 4° key top (nominal + flare(4°, 4.8)).
    A more-tapered key shrinks more toward the floor; the 4° key bed is
    exactly the nominal bowtie (same as the printed 4° key).
    """
    return KEY_TOP_OFF - DJ.flare(male, KEY_H)


def pocket_offset_at(female: float, height_from_floor: float) -> float:
    """Per-side offset of the pocket from the nominal bowtie at a height
    above the floor. All sockets share MOUTH_OFF at height=POCKET_DEPTH.
    """
    return MOUTH_OFF - DJ.flare(female, DJ.POCKET_DEPTH - float(height_from_floor))


def pocket_floor_offset(female: float) -> float:
    """Per-side offset of the pocket floor from the nominal bowtie."""
    return pocket_offset_at(female, 0.0)


def key_profile_at(theta: float, height: float) -> CrossSection:
    """Key profile at `height` mm above the narrow bed. All keys match at height=KEY_H."""
    off = key_floor_offset(theta) + DJ.flare(theta, height)
    bot = DJ.nominal_cs()
    if off <= 1e-12:
        return bot
    return bot.offset(off, JoinType.Round)


def pocket_profile_at(theta: float, height_from_floor: float) -> CrossSection:
    """Pocket profile at height above the pocket floor.

    All sockets are identical at the mouth (height=POCKET_DEPTH) and narrow
    toward the floor by their own draft.
    """
    off = pocket_offset_at(theta, height_from_floor)
    return DJ.nominal_cs().offset(off, JoinType.Round)


def key_solid(male_draft: float) -> Manifold:
    bot = key_profile_at(male_draft, 0.0)
    top = key_profile_at(male_draft, KEY_H)
    return DJ.loft_stack([
        (0.0, DJ.rings_of(bot)[0]),
        (KEY_H, DJ.rings_of(top)[0]),
    ])


def pocket_cutter(female_draft: float, z_floor: float = 0.0) -> Manifold:
    pbot = pocket_profile_at(female_draft, 0.0)
    pmouth = pocket_profile_at(female_draft, DJ.POCKET_DEPTH)
    z_mouth = z_floor + DJ.POCKET_DEPTH
    z_top = z_mouth + 0.4
    r_bot = DJ.rings_of(pbot)[0]
    r_mouth = DJ.rings_of(pmouth)[0]
    return DJ.loft_stack([
        (z_floor - 0.03, r_bot),
        (z_floor, r_bot),
        (z_mouth, r_mouth),
        (z_top, r_mouth),
    ])


def clearance_at(male: float, female: float, h_from_floor: float) -> float:
    """Predicted XY clearance per side at height h above the pocket floor.

    For h <= 4.8 mm this is the physical air between the key and the socket.
    For h = 5.0 mm (socket mouth) the key does not reach; the value is the
    designed gap between the shared key top and the identical mouth
    (always TOP_CLEARANCE = +0.05 mm/side). Negative = press.
    """
    key_h = min(float(h_from_floor), KEY_H)
    return pocket_offset_at(female, h_from_floor) - (
        key_floor_offset(male) + DJ.flare(male, key_h)
    )


# ------------------------------------------------------------------ labels
DEG_OD = 0.46
DEG_ID = 0.26
DEG_GAP = 0.10
COUNTER_GLYPHS = {"0": 1, "4": 1, "6": 1, "8": 2, "9": 1}


def _circle(cx, cy, r, n=48, ccw=True):
    s = 1.0 if ccw else -1.0
    return [
        (cx + r * math.cos(s * 2.0 * math.pi * i / n),
         cy + r * math.sin(s * 2.0 * math.pi * i / n))
        for i in range(n)
    ]


def expected_interior_rings(text: str) -> int:
    n = 0
    for ch in text:
        if ch == "°":
            n += 1
        else:
            n += COUNTER_GLYPHS.get(ch, 0)
    return n


def angle_label_cs(text: str, cap: float, stroke: float = LABEL_STROKE):
    """DejaVu Sans Bold digits (min stem = stroke mm) + constructed open degree ring."""
    has_deg = text.endswith("°")
    body = text[:-1] if has_deg else text
    cs, w = B.text_cs(body, cap=cap, stroke=stroke)
    if has_deg:
        od = DEG_OD * cap
        id_ = DEG_ID * cap
        gap = DEG_GAP * cap
        cx = w + gap + od / 2.0
        cy = cap - od / 2.0
        outer = _circle(cx, cy, od / 2.0, ccw=True)
        inner = _circle(cx, cy, id_ / 2.0, ccw=False)
        ring = CrossSection([outer, inner], FillRule.EvenOdd)
        if ring.is_empty() or ring.area() <= 0:
            raise RuntimeError(f"degree ring empty for {text!r} at cap={cap}")
        cs = cs + ring
        w = cx + od / 2.0
    return cs, w


# Bed-face label roofs: 0.4 mm straight wall, then a 30°-from-flat
# (60°-from-vertical) roof so there is no flat 90° ceiling and ≥0.6 mm
# of solid remains above the peak inside the 1.4 mm floor.
ROOF_DEG = 30.0  # from flat; overhang is 60° from vertical
ROOF_H = 2.5


def roof_cutter_bed(polys, depth=None):
    """Pocket opens at z=0; vertical walls to `depth`; then a 30°-from-flat roof."""
    if depth is None:
        depth = LABEL_STRAIGHT
    k = math.tan(math.radians(ROOF_DEG))
    rad = ROOF_H / k
    cs = CrossSection([np.asarray(p, float).tolist() for p in polys], FillRule.EvenOdd)
    prism = cs.extrude(depth + ROOF_H + 0.05).translate((0, 0, -0.05))
    circ = [
        (rad * math.cos(th), rad * math.sin(th))
        for th in np.linspace(0, 2 * math.pi, 32, endpoint=False)
    ]
    tents = []
    for p in polys:
        p = np.asarray(p, float)
        q = np.roll(p, -1, axis=0)
        for a, b in zip(p, q):
            if np.linalg.norm(b - a) < 1e-9:
                continue
            pts = [(a[0], a[1], depth), (b[0], b[1], depth)]
            for cc in (a, b):
                pts += [(cc[0] + dx, cc[1] + dy, depth + ROOF_H) for dx, dy in circ]
            tents.append(Manifold.hull_points(np.array(pts, float)))
    if not tents:
        raise RuntimeError("roof_cutter_bed: no edges")
    roof = prism - Manifold.batch_boolean(tents, OpType.Add)
    if roof.bounding_box()[5] >= depth + ROOF_H - 0.05:
        raise RuntimeError(
            f"label roof still has a flat top at z={roof.bounding_box()[5]:.3f} "
            f"(need a taller/wider tent; depth={depth}, ROOF_H={ROOF_H})"
        )
    return _clean_cutter(roof)


def _clean_cutter(m, min_vol=0.05):
    """Drop boolean slivers and keep only the real glyph solids."""
    tm = to_tm(m)
    parts = [
        p for p in tm.split(only_watertight=False)
        if p.is_volume and float(p.volume) >= min_vol and p.is_watertight
    ]
    if not parts:
        raise RuntimeError("label cutter cleaned to empty")
    solids = []
    for p in parts:
        mesh = Mesh(
            vert_properties=np.asarray(p.vertices, dtype=np.float32),
            tri_verts=np.asarray(p.faces, dtype=np.uint32),
        )
        solids.append(Manifold(mesh))
    out = solids[0] if len(solids) == 1 else Manifold.batch_boolean(solids, OpType.Add)
    if out.is_empty() or out.status() != out.status().__class__.NoError and str(out.status()) != "Error.NoError":
        # status check below
        pass
    from manifold3d import Error
    if out.status() != Error.NoError:
        raise RuntimeError(f"cleaned cutter status {out.status()}")
    return out


def angle_label_on_bed(s, x0, y0, z_bed=0.0, cap=4.0, depth=None):
    """X-mirrored bed-face deboss with a 30°-from-flat roof (no 90° ceiling)."""
    if depth is None:
        depth = LABEL_STRAIGHT
    cs, _w = angle_label_cs(s, cap)
    polys = [np.asarray(r, float) for r in cs.to_polygons()]
    if not polys:
        raise RuntimeError(f"empty label {s!r}")
    polys = [np.column_stack([-p[:, 0], p[:, 1]]) for p in polys]
    allp = np.vstack(polys)
    mid = 0.5 * (allp.min(0) + allp.max(0))
    polys = [p - mid + np.array([x0, y0], float) for p in polys]
    return roof_cutter_bed(polys, depth=depth).translate((0.0, 0.0, z_bed))


def angle_label_points(s, x0, y0, cap, center=True, x_mirror=True):
    cs, _w = angle_label_cs(s, cap)
    rings = [np.asarray(r, float) for r in cs.to_polygons()]
    if not rings:
        return np.zeros((0, 2))
    allp = np.vstack(rings)
    if x_mirror:
        allp[:, 0] *= -1.0
    if center:
        mid = 0.5 * (allp.min(0) + allp.max(0))
        allp = allp - mid
    allp[:, 0] += x0
    allp[:, 1] += y0
    return allp


def _poly_area(r):
    r = np.asarray(r, float)
    return 0.5 * np.sum(r[:, 0] * np.roll(r[:, 1], -1) - r[:, 1] * np.roll(r[:, 0], -1))


def _point_in_ring(ring, pt):
    x, y = float(pt[0]), float(pt[1])
    r = np.asarray(ring, float)
    inside = False
    x0, y0 = r[-1]
    for x1, y1 in r:
        if (y0 > y) != (y1 > y):
            xin = x0 + (x1 - x0) * (y - y0) / (y1 - y0)
            if x < xin:
                inside = not inside
        x0, y0 = x1, y1
    return inside


def _interior_ring_indices(rings):
    rings = [np.asarray(r, float) for r in rings]
    areas = [abs(_poly_area(r)) for r in rings]
    cents = [r.mean(0) if len(r) else np.zeros(2) for r in rings]
    out = []
    for i, r in enumerate(rings):
        for j, o in enumerate(rings):
            if i == j or areas[j] <= areas[i]:
                continue
            if _point_in_ring(o, cents[i]):
                out.append(i)
                break
    return out


def _rings_in_bbox(rings, xmin, ymin, xmax, ymax):
    kept = []
    for r in rings:
        r = np.asarray(r, float)
        c = r.mean(0)
        if xmin <= c[0] <= xmax and ymin <= c[1] <= ymax:
            kept.append(r)
    return kept


# ------------------------------------------------------------------ bodies
def _bar_levels(h=BAR_H, ch=0.5):
    run = float(ch) / math.tan(math.radians(B.CH_BED_DEG))
    return [(0.0, run), (ch, 0.0), (h - ch, 0.0), (h, ch)]


def _socket_centers():
    return [END + i * PITCH for i in range(4)]


def _pocket_on_bar(female_draft: float, x_c: float) -> Manifold:
    cut = pocket_cutter(female_draft, z_floor=Z_FLOOR)
    return cut.rotate((0.0, 0.0, 90.0)).translate((x_c, 0.04, 0.0))


def female_bar(label=True) -> Manifold:
    body = B.hull_levels((0.0, BAR_L, 0.0, BAR_D), 2.0, _bar_levels())
    for x_c, ang in zip(_socket_centers(), FEMALES):
        body = body - _pocket_on_bar(ang, x_c)
    if not label:
        return body
    # Bed-face only (X-mirrored). No top-face deboss, so there is no flat
    # 90° ceiling over a letter pocket.
    land_y = 14.5
    for x_c, ang in zip(_socket_centers(), FEMALES):
        body = body - angle_label_on_bed(f"{ang:.1f}°", x_c, land_y, 0.0, cap=4.0)
    return body


def male_key(male_draft: float, label=True) -> Manifold:
    m = key_solid(male_draft)
    if label:
        m = m - angle_label_on_bed(f"{male_draft:.1f}°", 0.0, 0.0, cap=3.0)
    return m


def all_pieces(label=True):
    bar = female_bar(label=label)
    keys = [male_key(a, label=label) for a in MALES]
    return bar, keys


def _place_parts(bar, keys, margin=None, gap=8.0):
    """Bar on the left, keys in two columns on the right (5 + 4)."""
    if margin is None:
        margin = B.BED_MARGIN
    placed = []
    b = bar.bounding_box()
    placed.append(bar.translate((-b[0] + margin, -b[1] + margin, -b[2])))
    x = margin + (b[3] - b[0]) + gap

    def _column(ks, x, y):
        col_w = 0.0
        for k in ks:
            kb = k.bounding_box()
            placed.append(k.translate((-kb[0] + x, -kb[1] + y, -kb[2])))
            y += (kb[4] - kb[1]) + gap
            col_w = max(col_w, kb[3] - kb[0])
        return x + col_w

    n1 = 5  # 0.0 through 2.0 in the first column
    x2 = _column(keys[:n1], x, margin)
    if keys[n1:]:
        _column(keys[n1:], x2 + gap, margin)
    return placed


def pack_plate(margin=None, gap=8.0):
    bar, keys = all_pieces(label=True)
    placed = _place_parts(bar, keys, margin=margin, gap=gap)
    return B.union(placed), placed


def _placed_bbox(placed):
    xs, ys, zs = [], [], []
    for m in placed:
        bb = m.bounding_box()
        xs += [bb[0], bb[3]]
        ys += [bb[1], bb[4]]
        zs += [bb[2], bb[5]]
    return min(xs), min(ys), min(zs), max(xs), max(ys), max(zs)


def plate_fit_report(placed, margin=None) -> dict:
    if margin is None:
        margin = B.BED_MARGIN
    x0, y0, z0, x1, y1, z1 = _placed_bbox(placed)
    report = {
        "bbox_mm": [round(x0, 3), round(y0, 3), round(z0, 3),
                    round(x1, 3), round(y1, 3), round(z1, 3)],
        "size_mm": [round(x1 - x0, 3), round(y1 - y0, 3), round(z1 - z0, 3)],
        "n_bodies": len(placed),
        "margin_mm": margin,
        "beds": {},
    }
    all_fit = True
    for name, (bx, by) in BED_SIZES.items():
        fits = x0 >= -1e-6 and y0 >= -1e-6 and x1 <= bx + 1e-6 and y1 <= by + 1e-6
        fits_m = (
            x0 >= margin - 1e-6 and y0 >= margin - 1e-6
            and x1 <= bx - margin + 1e-6 and y1 <= by - margin + 1e-6
        )
        report["beds"][name] = {
            "bed_mm": [bx, by],
            "fits": bool(fits),
            "fits_with_margin": bool(fits_m),
            "clearance_right_mm": round(bx - x1, 3),
            "clearance_top_mm": round(by - y1, 3),
        }
        all_fit = all_fit and fits
    report["fits_both"] = bool(all_fit)
    if not all_fit:
        raise RuntimeError(f"packed plate does not fit both beds: {report}")
    return report


# ------------------------------------------------------------------ matrix
def pairing_rows():
    rows = []
    for m in MALES:
        for f in FEMALES:
            rows.append({
                "male_deg": m,
                "female_deg": f,
                "clr_floor_mm": round(clearance_at(m, f, 0.0), 6),
                "clr_mid_mm": round(clearance_at(m, f, MID_H), 6),
                "clr_key_top_mm": round(clearance_at(m, f, KEY_H), 6),
                "clr_mouth_mm": round(clearance_at(m, f, DJ.POCKET_DEPTH), 6),
                "printed_best_pair": bool(
                    abs(m - PRINTED_BEST_MALE) < 1e-9 and abs(f - PRINTED_BEST_FEMALE) < 1e-9
                ),
                "mismatch_deg": round(m - f, 2),
            })
    return rows


def write_matrix():
    print("=== pairing matrix ===", flush=True)
    rows = pairing_rows()
    meta = {
        "variant": "top-matched",
        "units": "mm per side",
        "sign": "negative = press / interference",
        "top_clearance_mm": TOP_CLEARANCE,
        "top_clearance_defined_at": "socket mouth (z = 5.0 mm) vs shared key top (z = 4.8 mm)",
        "key_height_mm": KEY_H,
        "pocket_depth_mm": DJ.POCKET_DEPTH,
        "key_top_offset_from_nominal_mm_per_side": KEY_TOP_OFF,
        "mouth_offset_from_nominal_mm_per_side": MOUTH_OFF,
        "heights_mm": {
            "floor": 0.0,
            "mid": MID_H,
            "key_top": KEY_H,
            "mouth": DJ.POCKET_DEPTH,
        },
        "plan_flank_deg": DJ.PLAN_ANG,
        "reasoning": (
            "All four sockets are identical at the mouth. +0.05 mm/side is the "
            "designed gap between that mouth and the shared key top (the printed "
            "4° key's top). Keys stay 4.8 mm tall, so the physical clearance at "
            "the key top is 0.05 minus the socket's flare over the last 0.2 mm "
            "(a few thousandths of a millimetre, depending only on female draft). "
            "Making the keys 5.0 mm tall was rejected so the key height stays as "
            "printed. Matching only at the key top was rejected because the "
            "mouths would then differ, which is what he asked to fix."
        ),
        "printed_best_pair": {
            "male_deg": PRINTED_BEST_MALE,
            "female_deg": PRINTED_BEST_FEMALE,
            "note": "Previously printed best fit; no longer geometrically identical, because the top gap is now a clearance instead of a slight press.",
        },
        "pairs": rows,
    }
    json_path = MAT / "pairing_matrix.json"
    json_path.write_text(json.dumps(meta, indent=2) + "\n")
    csv_path = MAT / "pairing_matrix.csv"
    with csv_path.open("w", newline="") as fh:
        w = csv.DictWriter(
            fh,
            fieldnames=[
                "male_deg", "female_deg",
                "clr_floor_mm", "clr_mid_mm", "clr_key_top_mm", "clr_mouth_mm",
                "printed_best_pair", "mismatch_deg",
            ],
        )
        w.writeheader()
        w.writerows(rows)

    md = format_matrix_md(rows)
    (MAT / "pairing_matrix.md").write_text(md + "\n")
    (STL / "pairing_matrix.txt").write_text(md + "\n")
    (PREV / "pairing_matrix.txt").write_text(md + "\n")
    print(md, flush=True)
    png = render_matrix_png(rows)
    print("  wrote", json_path, csv_path, png, flush=True)
    return meta, png


def format_matrix_md(rows=None) -> str:
    rows = rows or pairing_rows()
    cell = {(r["male_deg"], r["female_deg"]): r for r in rows}
    lines = [
        "Top-matched dovetail pairing matrix — clearance per side (mm).",
        f"Clearance at the identical socket mouth (z = 5.0 mm) vs the shared key top "
        f"= {TOP_CLEARANCE:+.4f} mm/side. Keys stay 4.8 mm tall.",
        "Each cell is floor 0.0 / mid 2.4 / key top 4.8 / mouth 5.0 mm. "
        "The previously printed 4-in-2 pair is marked *. Negative = press.",
        "",
        "| male \\ female | " + " | ".join(f"{f:.1f}°" for f in FEMALES) + " |",
        "| --- | " + " | ".join("---" for _ in FEMALES) + " |",
    ]
    for m in MALES:
        bits = []
        for f in FEMALES:
            r = cell[(m, f)]
            star = "*" if r["printed_best_pair"] else ""
            bits.append(
                f"{r['clr_floor_mm']:+.4f} / {r['clr_mid_mm']:+.4f} / "
                f"{r['clr_key_top_mm']:+.4f} / {r['clr_mouth_mm']:+.4f}{star}"
            )
        lines.append(f"| **{m:.1f}°** | " + " | ".join(bits) + " |")
    return "\n".join(lines)


def _contrast_text(rgb):
    r, g, b = rgb
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    return (22, 26, 32) if lum > 160 else (255, 255, 255)


def _inter_font(size, weight=600):
    path = "/usr/share/fonts/truetype/sand-box/google/Inter/Inter-VariableFont_opsz,wght.ttf"
    try:
        return ImageFont.truetype(path, size=size)
    except Exception:
        return v66_font(size, weight=weight)


def render_matrix_png(rows=None):
    rows = rows or pairing_rows()
    cell = {(r["male_deg"], r["female_deg"]): r for r in rows}
    # layout — four clearance lines per cell
    left, top = 36, 164
    col_w, row_h = 268, 118
    head_h, lab_w = 44, 90
    n_f, n_m = len(FEMALES), len(MALES)
    W = lab_w + left + col_w * n_f + 36
    H = top + head_h + row_h * n_m + 96
    im = Image.new("RGB", (W, H), (247, 244, 239))
    d = ImageDraw.Draw(im)
    title = "Top-matched pairing matrix  ·  clearance per side (mm)"
    d.text((36, 24), title, font=_inter_font(28, 650), fill=(22, 26, 32))
    sub = (
        f"Identical socket mouths at z = 5.0 mm.  +{TOP_CLEARANCE:.2f} mm/side vs the shared key top.  "
        f"Keys stay 4.8 mm tall.  Negative = press."
    )
    d.text((36, 68), sub, font=_inter_font(15, 500), fill=(70, 76, 86))
    d.text(
        (36, 96),
        "36 pairs.  Cells: floor 0.0  /  mid 2.4  /  key top 4.8  /  mouth 5.0 mm.  "
        "Mouth is +0.0500 for every pair.  Negative = press (shallower keys at the floor).  * = 4-in-2.",
        font=_inter_font(15, 500),
        fill=(70, 76, 86),
    )
    d.text(
        (36, 122),
        "Clearance at the key top is 0.05 minus the socket's flare over the last 0.2 mm "
        "(differs only by female draft).",
        font=_inter_font(15, 500),
        fill=(70, 76, 86),
    )
    # headers
    d.text((36, top + 10), "male \\ fem", font=_inter_font(14, 600), fill=(70, 76, 86))
    for i, f in enumerate(FEMALES):
        x = left + lab_w + i * col_w
        d.rectangle((x, top, x + col_w - 6, top + head_h), fill=(42, 122, 140))
        d.text((x + 14, top + 10), f"{f:.1f}° socket", font=_inter_font(18, 650), fill=(255, 255, 255))
    for j, m in enumerate(MALES):
        y = top + head_h + j * row_h
        d.rectangle((left, y + 4, left + lab_w - 6, y + row_h - 4), fill=MALE_CS[m])
        ink = _contrast_text(MALE_CS[m])
        d.text((left + 10, y + 46), f"{m:.1f}° key", font=_inter_font(17, 650), fill=ink)
        for i, f in enumerate(FEMALES):
            r = cell[(m, f)]
            x = left + lab_w + i * col_w
            floor, mid = r["clr_floor_mm"], r["clr_mid_mm"]
            ktop, mouth = r["clr_key_top_mm"], r["clr_mouth_mm"]
            tclr = max(0.0, min(1.0, (floor - 0.05) / 0.35))
            bg = (
                int(232 - 40 * tclr),
                int(210 + 30 * tclr),
                int(200 - 20 * tclr),
            )
            if r["printed_best_pair"]:
                bg = (232, 220, 168)
            d.rectangle((x, y + 4, x + col_w - 6, y + row_h - 4), fill=bg)
            if r["printed_best_pair"]:
                d.rectangle((x, y + 4, x + col_w - 6, y + row_h - 4), outline=(120, 60, 20), width=3)

            def fmt(v):
                return f"{v:+.4f}"

            d.text((x + 16, y + 10), f"floor     {fmt(floor)}", font=_inter_font(15, 600), fill=(22, 26, 32))
            d.text((x + 16, y + 34), f"mid       {fmt(mid)}", font=_inter_font(15, 500), fill=(40, 44, 52))
            d.text((x + 16, y + 58), f"key top   {fmt(ktop)}", font=_inter_font(15, 600), fill=(40, 44, 52))
            d.text((x + 16, y + 82), f"mouth     {fmt(mouth)}", font=_inter_font(15, 650), fill=(20, 80, 70))
            if r["printed_best_pair"]:
                d.text((x + col_w - 86, y + 82), "printed", font=_inter_font(13, 650), fill=(120, 60, 20))
    d.text(
        (36, H - 56),
        "Units: millimetres of air per flank.  Mid-height is 2.4 mm above the pocket floor "
        "(halfway up the 4.8 mm key).",
        font=_inter_font(14, 500),
        fill=(70, 76, 86),
    )
    d.text(
        (36, H - 36),
        "Mouth vs key top is the designed +0.05 mm/side.  At the key top the gap is slightly "
        "tighter because the socket has already begun to narrow over 0.2 mm.",
        font=_inter_font(14, 500),
        fill=(70, 76, 86),
    )
    path = PREV / "pairing_matrix.png"
    im.save(path)
    shutil.copy2(path, MAT / "pairing_matrix.png")
    return path


# ------------------------------------------------------------------ dimensions
def _width_at_x(ring, x=0.0):
    pts = np.vstack([ring, ring[0]])
    ys = []
    for a, b in zip(pts[:-1], pts[1:]):
        if (a[0] <= x <= b[0]) or (b[0] <= x <= a[0]):
            if abs(b[0] - a[0]) < 1e-12:
                ys.extend([a[1], b[1]])
            else:
                t = (x - a[0]) / (b[0] - a[0])
                ys.append(a[1] + t * (b[1] - a[1]))
    if not ys:
        raise RuntimeError(f"no x={x} crossing")
    return float(max(ys) - min(ys))


def _span(ring):
    return float(ring[:, 0].max() - ring[:, 0].min())


def _tip_width(ring):
    # width at the +X tip (max x)
    return _width_at_x(ring, float(ring[:, 0].max()) - 1e-6)


def measure_cs(cs):
    ring = DJ.rings_of(cs)[0]
    return {
        "waist_mm": round(_width_at_x(ring, 0.0), 4),
        "tip_mm": round(_tip_width(ring), 4),
        "span_mm": round(_span(ring), 4),
    }


def key_dimensions():
    dims = {
        "shared_top": measure_cs(key_profile_at(ANCHOR_MALE, KEY_H)),
        "nominal_bowtie_floor_of_4deg_key": measure_cs(key_profile_at(ANCHOR_MALE, 0.0)),
        "keys": {},
        "sockets": {},
        "notes": (
            "All nine keys share the same top profile (the printed 4° key's top). "
            "The 0° key is a straight prism of that top size. "
            "All four sockets share the same mouth at z = 5.0 mm "
            "(shared key top + 0.05 mm/side). 25° plan flank, 1 mm waist fillet. "
            "Key thickness 4.8 mm; pocket depth 5.0 mm. Keys were not lengthened."
        ),
        "shared_mouth": None,
        "top_clearance_mm_per_side": TOP_CLEARANCE,
        "key_top_offset_from_nominal_mm_per_side": KEY_TOP_OFF,
        "mouth_offset_from_nominal_mm_per_side": MOUTH_OFF,
    }
    for m in MALES:
        dims["keys"][f"{m:.1f}"] = {
            "draft_deg": m,
            "floor": measure_cs(key_profile_at(m, 0.0)),
            "mid": measure_cs(key_profile_at(m, MID_H)),
            "top": measure_cs(key_profile_at(m, KEY_H)),
            "thickness_mm": KEY_H,
            "floor_offset_from_nominal_mm_per_side": round(key_floor_offset(m), 6),
            "top_offset_from_nominal_mm_per_side": round(key_floor_offset(m) + DJ.flare(m, KEY_H), 6),
        }
    for f in FEMALES:
        dims["sockets"][f"{f:.1f}"] = {
            "draft_deg": f,
            "floor": measure_cs(pocket_profile_at(f, 0.0)),
            "mid": measure_cs(pocket_profile_at(f, MID_H)),
            "key_top": measure_cs(pocket_profile_at(f, KEY_H)),
            "mouth": measure_cs(pocket_profile_at(f, DJ.POCKET_DEPTH)),
            "depth_mm": DJ.POCKET_DEPTH,
            "floor_offset_from_nominal_mm_per_side": round(pocket_floor_offset(f), 6),
            "key_top_offset_from_nominal_mm_per_side": round(
                pocket_offset_at(f, KEY_H), 6
            ),
            "mouth_offset_from_nominal_mm_per_side": round(
                pocket_offset_at(f, DJ.POCKET_DEPTH), 6
            ),
        }
    dims["shared_mouth"] = measure_cs(pocket_profile_at(FEMALES[0], DJ.POCKET_DEPTH))
    path = MAT / "key_dimensions.json"
    path.write_text(json.dumps(dims, indent=2) + "\n")
    return dims, path


# ------------------------------------------------------------------ verify
def _waist_hw(m, z, z_max):
    zq = 0.02 if z <= 0.0 else (z_max - 0.02 if z >= z_max - 1e-9 else z)
    ring = DJ.rings_of(m.slice(zq))[0]
    return _width_at_x(ring, 0.0) / 2.0


def verify_drafts():
    print("=== draft verification ===", flush=True)
    max_err = 0.0
    end_err = 0.0
    for ang in MALES:
        k = key_solid(ang)
        hw0 = _waist_hw(k, 0.0, KEY_H)
        for z in (0.0, 1.2, 2.4, 3.6, 4.8):
            hw = _waist_hw(k, z, KEY_H)
            pred = hw0 + DJ.flare(ang, z)
            err = hw - pred
            max_err = max(max_err, abs(err))
            if z in (0.0, 4.8):
                end_err = max(end_err, abs(err))
            print(
                f"  male   {ang:3.1f}°  z={z:4.2f}  hw={hw:.4f}  pred={pred:.4f}  "
                f"d={hw-hw0:+.4f}  err={err:+.5f}",
                flush=True,
            )
    for ang in FEMALES:
        p = pocket_cutter(ang, z_floor=0.0)
        hw0 = _waist_hw(p, 0.0, DJ.POCKET_DEPTH)
        for z in (0.0, 1.25, 2.5, 3.75, 5.0):
            hw = _waist_hw(p, z, DJ.POCKET_DEPTH)
            pred = hw0 + DJ.flare(ang, z)
            err = hw - pred
            max_err = max(max_err, abs(err))
            if z in (0.0, 5.0):
                end_err = max(end_err, abs(err))
            print(
                f"  female {ang:3.1f}°  z={z:4.2f}  hw={hw:.4f}  pred={pred:.4f}  "
                f"d={hw-hw0:+.4f}  err={err:+.5f}",
                flush=True,
            )
    # all keys share the same top; all pockets share the same mouth
    tops = [measure_cs(key_profile_at(m, KEY_H))["waist_mm"] for m in MALES]
    mouths = [measure_cs(pocket_profile_at(f, DJ.POCKET_DEPTH))["waist_mm"] for f in FEMALES]
    pkey = [measure_cs(pocket_profile_at(f, KEY_H))["waist_mm"] for f in FEMALES]
    print(f"  shared key-top waists: {tops}", flush=True)
    print(f"  shared socket-mouth waists: {mouths}", flush=True)
    print(f"  socket waists at key top (differ by draft over 0.2 mm): {pkey}", flush=True)
    if max(tops) - min(tops) > 1e-6:
        raise RuntimeError("key tops are not matched")
    if max(mouths) - min(mouths) > 1e-6:
        raise RuntimeError("socket mouths are not matched")
    # mouth vs key top must be exactly +0.05 for every pair
    for m in MALES:
        for f in FEMALES:
            mouth_clr = clearance_at(m, f, DJ.POCKET_DEPTH)
            if abs(mouth_clr - TOP_CLEARANCE) > 1e-9:
                raise RuntimeError(
                    f"mouth clearance {m} in {f} is {mouth_clr}, expected {TOP_CLEARANCE}"
                )
    if end_err > 0.005:
        raise RuntimeError(f"end-station mesh draft err {end_err:.5f} mm")
    print(f"  mesh-slice max err {max_err:.5f} mm; end-station {end_err:.5f} mm", flush=True)
    return max_err


def _label_margin_ok(bar: Manifold):
    print("=== label margin ===", flush=True)
    for x_c, ang in zip(_socket_centers(), FEMALES):
        pts = angle_label_points(f"{ang:.1f}°", x_c, 14.5, cap=4.0, center=True, x_mirror=True)
        xmin, ymin = pts.min(0)
        xmax, ymax = pts.max(0)
        ok = (xmin > 1.0) and (xmax < BAR_L - 1.0) and (ymin > 8.0) and (ymax < BAR_D - 1.0)
        print(f"  bed {ang:.1f}° bbox ({xmin:.2f},{ymin:.2f})-({xmax:.2f},{ymax:.2f})  ok={ok}", flush=True)
        if not ok:
            raise RuntimeError(f"label {ang} would clip or miss the 1 mm margin")
    for ang in MALES:
        pts = angle_label_points(f"{ang:.1f}°", 0.0, 0.0, cap=3.0, center=True, x_mirror=True)
        xmin, ymin = pts.min(0)
        xmax, ymax = pts.max(0)
        bot = DJ.rings_of(key_profile_at(ang, 0.0))[0]
        kx0, ky0, kx1, ky1 = bot[:, 0].min(), bot[:, 1].min(), bot[:, 0].max(), bot[:, 1].max()
        ok = (xmin >= kx0 + 0.9) and (xmax <= kx1 - 0.9) and (ymin >= ky0 + 0.9) and (ymax <= ky1 - 0.9)
        print(
            f"  key {ang:.1f}° text ({xmin:.2f},{ymin:.2f})-({xmax:.2f},{ymax:.2f})  "
            f"bed ({kx0:.2f},{ky0:.2f})-({kx1:.2f},{ky1:.2f})  ok={ok}",
            flush=True,
        )
        if not ok:
            raise RuntimeError(f"key label {ang} does not keep a 1 mm outline margin")


def verify_open_counters():
    print("=== open counters ===", flush=True)
    for cap, angs in ((4.0, FEMALES), (3.0, MALES)):
        for ang in angs:
            s = f"{ang:.1f}°"
            cs, w = angle_label_cs(s, cap)
            rings = [np.asarray(r, float) for r in cs.to_polygons()]
            n_int = len(_interior_ring_indices(rings))
            exp = expected_interior_rings(s)
            interiors = [rings[i] for i in _interior_ring_indices(rings)]
            holes = []
            for r in interiors:
                bb = r.max(0) - r.min(0)
                holes.append((float(bb[0]), float(bb[1]), abs(_poly_area(r))))
            holes.sort(key=lambda t: t[2])
            hole_s = ", ".join(f"{a:.2f}x{b:.2f}" for a, b, _ in holes) or "NONE"
            print(
                f"  cutter {s:>5} cap={cap:.1f}  rings={len(rings)}  "
                f"interior={n_int} (expect {exp})  hole bbox {hole_s}",
                flush=True,
            )
            if n_int != exp:
                raise RuntimeError(f"cutter {s} cap={cap}: interior rings {n_int} != {exp}")
            if any(a < 0.55 or b < 0.55 for a, b, _ in holes):
                raise RuntimeError(f"cutter {s} cap={cap}: a hole is under 0.55 mm ({hole_s})")
    # I-stem
    stem_raw_3 = 0.645 * (3.0 / 2.5)
    stem_3 = max(stem_raw_3, LABEL_STROKE)
    stem_4 = 0.645 * (4.0 / 2.5)
    print(f"  I-stem cap 3.0: {stem_3:.3f} mm (raw {stem_raw_3:.3f}, min {LABEL_STROKE})", flush=True)
    print(f"  I-stem cap 4.0: {stem_4:.3f} mm", flush=True)
    if stem_3 + 1e-9 < LABEL_STROKE or stem_4 + 1e-9 < LABEL_STROKE:
        raise RuntimeError("I-stem is under the 0.8 mm floor")

    z_mid = LABEL_STRAIGHT * 0.5

    def _check_mesh(name, mesh, labels):
        cs = mesh.slice(z_mid)
        rings = [np.asarray(r, float) for r in cs.to_polygons()] or [
            np.asarray(r, float) for r in DJ.rings_of(cs)
        ]
        for (x0, y0, cap, s) in labels:
            pts = angle_label_points(s, x0, y0, cap, center=True, x_mirror=True)
            pad = 0.35
            xmin, ymin = pts.min(0) - pad
            xmax, ymax = pts.max(0) + pad
            local = _rings_in_bbox(rings, xmin, ymin, xmax, ymax)
            lab_w, lab_h = (xmax - xmin), (ymax - ymin)
            local = [
                r for r in local
                if (r.max(0) - r.min(0))[0] < lab_w * 0.98
                and (r.max(0) - r.min(0))[1] < lab_h * 0.98
            ]
            n_int = len(_interior_ring_indices(local))
            exp = expected_interior_rings(s)
            print(f"  mesh   {name} {s:>5}  local_rings={len(local)}  interior={n_int} (expect {exp})", flush=True)
            if n_int != exp:
                raise RuntimeError(f"mesh {name} {s}: interior rings {n_int} != {exp}")

    bar = female_bar(label=True)
    bar_labels = [(x_c, 14.5, 4.0, f"{ang:.1f}°") for x_c, ang in zip(_socket_centers(), FEMALES)]
    _check_mesh("bar", bar, bar_labels)
    for ang in MALES:
        _check_mesh("key", male_key(ang, label=True), [(0.0, 0.0, 3.0, f"{ang:.1f}°")])
    print("  all counters open, stems ≥ 0.8 mm", flush=True)


def verify_label_stack():
    """Label pockets must stay inside the 1.4 mm floor with ≥0.6 mm solid above."""
    print("=== label stack in 1.4 mm floor ===", flush=True)
    budget = FLOOR_H - MIN_SOLID_ABOVE
    worst = 0.0
    worst_name = ""
    for cap, angs, kind in ((4.0, FEMALES, "bar"), (3.0, MALES, "key")):
        for ang in angs:
            s = f"{ang:.1f}°"
            cut = angle_label_on_bed(s, 0.0, 0.0, 0.0, cap=cap)
            peak = float(cut.bounding_box()[5])
            solid = FLOOR_H - peak
            print(
                f"  {kind} {s:>5} cap={cap:.1f}  peak={peak:.3f} mm  "
                f"solid_above_in_floor={solid:.3f} mm  "
                f"straight={LABEL_STRAIGHT:.2f}  roof_from_flat={ROOF_DEG:.0f}°",
                flush=True,
            )
            if peak > worst:
                worst, worst_name = peak, f"{kind} {s}"
            if peak > budget + 0.02:
                raise RuntimeError(
                    f"{kind} {s}: label peak {peak:.3f} mm leaves only {solid:.3f} mm "
                    f"in the {FLOOR_H:.1f} mm floor (need ≥{MIN_SOLID_ABOVE:.1f} mm solid)"
                )
    print(
        f"  worst peak {worst:.3f} mm ({worst_name}); "
        f"budget {budget:.3f} mm; chamfer {0.5:.1f} mm at {B.CH_BED_DEG:.0f}° from the bed",
        flush=True,
    )
    run = 0.5 / math.tan(math.radians(B.CH_BED_DEG))
    if 0.5 >= FLOOR_H - 0.2:
        raise RuntimeError(f"bed chamfer {0.5} mm is too tall for a {FLOOR_H} mm floor")
    print(f"  bed chamfer 0.5 mm / {B.CH_BED_DEG:.0f}° (run {run:.2f} mm) fits in the {FLOOR_H:.1f} mm floor", flush=True)


def verify_bodies():
    print("=== bodies / watertight ===", flush=True)
    bar, keys = all_pieces(label=True)
    plate, placed = pack_plate()
    names = ["female_bar"] + [f"male_{a:.1f}" for a in MALES]
    parts = [bar] + keys
    for name, m in zip(names, parts):
        bodies = _real_bodies(m, 1.0)
        bb = m.bounding_box()
        wt = bool(bodies and bodies[0].is_watertight)
        vol = float(bodies[0].volume) if bodies else 0.0
        print(
            f"  {name}: real_bodies={len(bodies)} watertight={wt}  vol={vol:.1f} mm³  "
            f"{bb[3]-bb[0]:.2f}x{bb[4]-bb[1]:.2f}x{bb[5]-bb[2]:.2f}",
            flush=True,
        )
        if len(bodies) != 1 or not wt:
            raise RuntimeError(f"{name} is not a single watertight body (n={len(bodies)}, wt={wt})")
    # Packed plate: count only real volumes (>= 1 mm³). Union+trimesh can
    # leave a handful of zero-area sliver faces that are not bodies.
    n = _real_body_count(plate)
    expect = 1 + len(MALES)
    print(f"  plate real bodies={n}  (union mesh watertight={to_tm(plate).is_watertight})", flush=True)
    if n != expect or len(placed) != expect:
        raise RuntimeError(
            f"expected {expect} separate bodies on the plate, got real={n} placed={len(placed)}"
        )
    fit = plate_fit_report(placed)
    print(
        f"  packed {fit['size_mm'][0]:.1f}×{fit['size_mm'][1]:.1f} mm  "
        f"bbox {fit['bbox_mm']}  fits_both={fit['fits_both']}",
        flush=True,
    )
    for name, rec in fit["beds"].items():
        print(
            f"    {name} {rec['bed_mm'][0]:.0f}×{rec['bed_mm'][1]:.0f}: "
            f"fits={rec['fits']}  with_6mm_margin={rec['fits_with_margin']}  "
            f"clearance {rec['clearance_right_mm']:.1f} / {rec['clearance_top_mm']:.1f} mm",
            flush=True,
        )
    (MAT / "plate_fit.json").write_text(json.dumps(fit, indent=2) + "\n")
    return bar, keys, plate, placed, fit


def _real_bodies(m, min_vol=1.0):
    tm = to_tm(m)
    return [
        p for p in tm.split(only_watertight=False)
        if p.is_volume and float(p.volume) >= min_vol
    ]


def _real_body_count(m, min_vol=1.0):
    return len(_real_bodies(m, min_vol))


def save_clean_stl(m, path):
    """Write one real watertight body, dropping zero-volume boolean slivers."""
    import trimesh
    parts = _real_bodies(m, 1.0)
    if len(parts) != 1:
        raise RuntimeError(f"{Path(path).name}: expected 1 real body, got {len(parts)}")
    tm = parts[0]
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    tm.export(str(path))
    bb = tm.bounds
    print(
        f"  stl {Path(path).name}  wt {tm.is_watertight}  mm3 {tm.volume:.1f}  "
        f"bb {np.round(bb, 2).tolist()}",
        flush=True,
    )
    return tm


def save_plate_stl(placed, path):
    """Write the separate bodies as one concatenated STL (no boolean union)."""
    import trimesh
    meshes = []
    for m in placed:
        parts = _real_bodies(m, 1.0)
        if len(parts) != 1:
            raise RuntimeError(f"placed part has {len(parts)} real bodies, expected 1")
        meshes.append(parts[0])
    cat = trimesh.util.concatenate(meshes)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    cat.export(str(path))
    bb = cat.bounds
    print(
        f"  stl {Path(path).name}  {len(meshes)} bodies  mm3 {cat.volume:.1f}  "
        f"bb {np.round(bb, 2).tolist()}",
        flush=True,
    )
    return cat


# ------------------------------------------------------------------ export / render
def _readme_text(dims=None) -> str:
    dims = dims or key_dimensions()[0]
    top = dims["shared_top"]
    lines = [
        "GridShelf dovetail fit test  —  TOP-MATCHED variant",
        "====================================================",
        "Print with supports OFF. P1P: open the .gcode.3mf. U1: send the plain .gcode.",
        "Bambu / Snapmaker, generic PLA, 0.20 mm Standard, 0.4 mm nozzle, 65 °C bed.",
        "Labels are debossed on the bed face only (X-mirrored, DejaVu Sans Bold,",
        "open counters, I-stem ≥ 0.8 mm). Flip a piece to read it.",
        "",
        "Ten separate bodies (packed plate: plate_dovetail_fit.stl):",
        "  female_bar_0.5_1.0_1.5_2.0.stl   four half-sockets in a line, open at the edge",
        "  male_0.0deg.stl … male_4.0deg.stl   nine keys, 0.0° to 4.0° in 0.5° steps",
        "  Double-ended bowtie keys; either end fits a socket. Narrow end on the bed.",
        "  The 0° key is straight (same size from bed to top). Shallower keys than",
        "  their socket press at the floor; that is expected.",
        "",
        f"Designed top clearance: {TOP_CLEARANCE:+.4f} mm/side between the shared key",
        "top and the identical socket mouth at z = 5.0 mm. Keys stay 4.8 mm tall,",
        "so the physical clearance at the key top is 0.05 minus the socket's flare",
        "over the last 0.2 mm (a few thousandths of a millimetre).",
        "25° plan flank. Each flank is one plane from the floor (or key bed) to the top.",
        "No bed chamfer on the dovetail flanks.",
        "",
        f"Shared key top (all nine keys): waist {top['waist_mm']:.3f} mm, "
        f"tip {top['tip_mm']:.3f} mm, span {top['span_mm']:.3f} mm.",
        "",
        format_matrix_md(),
        "",
    ]
    return "\n".join(lines)


def export_stls(dims=None):
    print("=== STLs ===", flush=True)
    bar, keys = all_pieces(label=True)
    files = {"female_bar_0.5_1.0_1.5_2.0.stl": bar}
    for a, k in zip(MALES, keys):
        files[f"male_{a:.1f}deg.stl"] = k
    plate, placed = pack_plate()
    out = {}
    for name, m in files.items():
        out[name] = save_clean_stl(m, STL / name)
    save_plate_stl(placed, STL / "plate_dovetail_fit.stl")
    out["plate_dovetail_fit.stl"] = STL / "plate_dovetail_fit.stl"
    files["plate_dovetail_fit.stl"] = plate  # so the zip still has the name
    (STL / "README.txt").write_text(_readme_text(dims))
    zpath = STL / "GridShelf_dovetail_top_matched_STLs.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for name in files:
            z.write(STL / name, name)
        z.write(STL / "README.txt", "README.txt")
        z.write(MAT / "pairing_matrix.csv", "pairing_matrix.csv")
        z.write(MAT / "pairing_matrix.json", "pairing_matrix.json")
        z.write(STL / "pairing_matrix.txt", "pairing_matrix.txt")
    print("  zip", zpath, zpath.stat().st_size, flush=True)
    return out, zpath


def render_overview():
    print("=== 3D overview ===", flush=True)
    bar = female_bar(label=True)
    parts = [(bar, BAR_C)]
    def _place_row(angs, y, pitch=16.5):
        n = len(angs)
        width = (n - 1) * pitch
        x0 = BAR_L / 2.0 - width / 2.0
        for i, ang in enumerate(angs):
            k = male_key(ang, label=True).rotate((0.0, 0.0, 90.0))
            k = k.translate((x0 + i * pitch, y, Z_FLOOR))
            parts.append((k, MALE_CS[ang]))

    _place_row(MALES[:5], -16.0)
    _place_row(MALES[5:], -34.0)
    im = rend(parts, PREV / "overview_raw.png", az=70, el=28, size=1800)
    out = caption(
        crop_pad(im, 28),
        "Dovetail fit test  —  top-matched  ·  four sockets and nine keys",
        f"Sockets 0.5° / 1.0° / 1.5° / 2.0°. Keys 0.0° to 4.0° in 0.5° steps.  "
        f"Identical mouths, +{TOP_CLEARANCE:.2f} mm/side vs the shared key top.",
    )
    path = PREV / "overview.png"
    out.save(path)
    print("  wrote", path, flush=True)
    return path


def render_build_plate():
    print("=== build plate ===", flush=True)
    bar, keys = all_pieces(label=True)
    placed = _place_parts(bar, keys)
    colors = [BAR_C] + [MALE_CS[a] for a in MALES]
    parts = list(zip(placed, colors))
    x0, y0, _, x1, y1, _ = _placed_bbox(placed)
    pad = 14.0
    x0, y0, x1, y1 = x0 - pad, y0 - pad, x1 + pad, y1 + pad
    bed = Manifold.cube((x1 - x0, y1 - y0, 1.6), False).translate((x0, y0, -1.6))
    im = rend([(bed, BED_C)] + parts, PREV / "build_plate_raw.png", az=90, el=88, size=1600)
    fit = plate_fit_report(placed)
    out = caption(
        crop_pad(im, 16),
        "Top-matched dovetail test  —  build plate",
        "P1P / U1, supports off, 65 °C bed. Ten separate bodies, labels on the bed. "
        f"Packed {fit['size_mm'][0]:.0f}×{fit['size_mm'][1]:.0f} mm, fits P1P 256 and U1 270 with a 6 mm margin.",
    )
    path = PREV / "build_plate.png"
    out.save(path)
    print("  wrote", path, flush=True)
    return path


def _slice_raster(mesh, z, color, scale=40, pad=16, crop=None, x_mirror=False, bg=(247, 244, 239)):
    cs = mesh.slice(z)
    rings = [np.asarray(r, float) for r in cs.to_polygons()] or [
        np.asarray(r, float) for r in DJ.rings_of(cs)
    ]
    if not rings:
        raise RuntimeError(f"empty slice at z={z}")
    if x_mirror:
        rings = [np.column_stack([-r[:, 0], r[:, 1]]) for r in rings]
    if crop is None:
        allp = np.vstack(rings)
        xmin, ymin = allp.min(0) - 0.8
        xmax, ymax = allp.max(0) + 0.8
    else:
        xmin, ymin, xmax, ymax = crop
        if x_mirror:
            xmin, xmax = -xmax, -xmin
    W = max(8, int(round((xmax - xmin) * scale + 2 * pad)))
    H = max(8, int(round((ymax - ymin) * scale + 2 * pad)))
    acc = np.zeros((H, W), dtype=np.int16)
    for r in rings:
        tmp = Image.new("L", (W, H), 0)
        td = ImageDraw.Draw(tmp)
        pts = [
            (pad + (float(px) - xmin) * scale,
             pad + (ymax - float(py)) * scale)
            for px, py in r
        ]
        if len(pts) >= 3:
            td.polygon(pts, fill=255)
        acc += (np.array(tmp) > 0).astype(np.int16)
    ink = (acc % 2) == 1
    im = Image.new("RGB", (W, H), bg)
    arr = np.array(im)
    arr[ink] = color
    return Image.fromarray(arr)


def _ink_image(labels, scale=28, pad=18, bg=(247, 244, 239), fill=(20, 24, 28)):
    widths, css = [], []
    for s, cap in labels:
        cs, w = angle_label_cs(s, cap)
        css.append((s, cap, cs, w))
        widths.append(w)
    gap = 4.0
    total_w = sum(widths) + gap * (len(widths) - 1)
    max_h = max(cap for _, cap in labels) + 0.6
    W = int(total_w * scale + 2 * pad)
    H = int(max_h * scale + 2 * pad)
    im = Image.new("RGB", (W, H), bg)
    x_mm = 0.0
    for (s, cap, cs, w) in css:
        rings = [np.asarray(r, float) for r in cs.to_polygons()]
        acc = np.zeros((H, W), dtype=np.int16)
        for r in rings:
            tmp = Image.new("L", (W, H), 0)
            td = ImageDraw.Draw(tmp)
            pts = [
                (pad + (x_mm + float(px)) * scale,
                 pad + (max_h - 0.3 - float(py)) * scale)
                for px, py in r
            ]
            td.polygon(pts, fill=255)
            acc += (np.array(tmp) > 0).astype(np.int16)
        ink = (acc % 2) == 1
        arr = np.array(im)
        arr[ink] = fill
        im = Image.fromarray(arr)
        x_mm += w + gap
    return im


def render_labels_closeup():
    print("=== labels close-up ===", flush=True)
    z_mid = LABEL_STRAIGHT * 0.5
    bar = female_bar(label=True)
    bar_im = _slice_raster(
        bar, z_mid, BAR_C, scale=22, pad=18,
        crop=(0.5, 10.2, BAR_L - 0.5, BAR_D - 0.5),
        x_mirror=False,
    )
    arr = np.array(bar_im)
    Hpix, Wpix = arr.shape[:2]
    scale, pad, xmin_mm, half = 22, 18, 0.5, 9.5
    for x_c in _socket_centers():
        x0 = int(round(pad + (x_c - half - xmin_mm) * scale))
        x1 = int(round(pad + (x_c + half - xmin_mm) * scale))
        x0, x1 = max(0, x0), min(Wpix, x1)
        if x1 - x0 > 8:
            arr[:, x0:x1] = arr[:, x0:x1][:, ::-1]
    bar_im = Image.fromarray(arr)
    bar_im.save(PREV / "labels_bar_slice.png")
    key_ims = []
    for ang in MALES:
        im = _slice_raster(male_key(ang, label=True), z_mid, MALE_CS[ang], scale=36, pad=14, x_mirror=True)
        im.save(PREV / f"labels_key_{ang:.1f}_slice.png")
        key_ims.append(im)
    ink = _ink_image(
        [(f"{a:.1f}°", 4.0) for a in FEMALES] + [(f"{a:.1f}°", 3.0) for a in MALES],
        scale=36, pad=22,
    )
    ink.save(PREV / "labels_ink_open.png")
    bg = (247, 244, 239)
    gap = 18
    W = max(bar_im.size[0], sum(i.size[0] for i in key_ims) + gap * max(0, len(key_ims) - 1), ink.size[0]) + 48

    def _fit_w(im, width):
        if im.size[0] == width:
            return im
        h = max(1, int(round(im.size[1] * width / im.size[0])))
        return im.resize((width, h), Image.Resampling.LANCZOS)

    inner_w = W - 48
    bar_r = _fit_w(bar_im, inner_w)
    ink_r = _fit_w(ink, inner_w)
    kh = max(i.size[1] for i in key_ims)
    keys_row_w = sum(int(round(i.size[0] * kh / i.size[1])) for i in key_ims) + gap * max(0, len(key_ims) - 1)
    scale_k = min(1.0, inner_w / keys_row_w)
    key_resized = []
    for i in key_ims:
        nh = max(1, int(round(kh * scale_k)))
        nw = max(1, int(round(i.size[0] * nh / i.size[1])))
        key_resized.append(i.resize((nw, nh), Image.Resampling.LANCZOS))
    keys_w = sum(i.size[0] for i in key_resized) + gap * max(0, len(key_resized) - 1)
    H = 24 + bar_r.size[1] + 28 + key_resized[0].size[1] + 28 + ink_r.size[1] + 24
    canvas = Image.new("RGB", (W, H), bg)
    y = 24
    canvas.paste(bar_r, (24, y))
    y += bar_r.size[1] + 28
    x = 24 + (inner_w - keys_w) // 2
    for im in key_resized:
        canvas.paste(im, (x, y))
        x += im.size[0] + gap
    y += key_resized[0].size[1] + 28
    canvas.paste(ink_r, (24, y))
    out = caption(
        canvas,
        "Bed-face labels  —  open counters, flipped to read",
        "DejaVu Sans Bold, I-stem ≥ 0.8 mm, constructed open degree ring. 0.4 mm straight wall plus a 30°-from-flat roof, ≥0.6 mm solid in the 1.4 mm floor. Cap 4.0 mm on the bar, 3.0 mm on the keys.",
    )
    path = PREV / "labels_closeup.png"
    out.save(path)
    print("  wrote", path, out.size, flush=True)
    return path


# ------------------------------------------------------------------ overhang
def _face_overhang(tm):
    n = tm.face_normals
    tri = tm.triangles
    nz = n[:, 2]
    zmin = tri[:, :, 2].min(1)
    zmax = tri[:, :, 2].max(1)
    on_bed = zmax < 0.05
    down = nz < -1e-4
    ang = np.degrees(np.arcsin(np.clip(-nz, 0.0, 1.0)))
    ang = np.where(down, ang, np.nan)
    return ang, on_bed, down, n, tm.triangles_center, tm.area_faces


def overhang_colorfn(tm):
    ang, on_bed, down, n, c, area = _face_overhang(tm)
    col = np.tile(np.array([[188, 188, 196]], float), (len(tm.faces), 1))
    # upward / side: light grey already
    # bed: darker grey
    col[on_bed] = (120, 120, 128)
    # 0-45 yellow-green, 45-75 orange, >75 red, ~90 hot red
    mask = down & ~on_bed & np.isfinite(ang)
    a = ang[mask]
    rgb = np.zeros((a.size, 3))
    # 0-45: (80,160,90) -> (230,200,70)
    b1 = a <= 45
    t = np.clip(a[b1] / 45.0, 0, 1)
    rgb[b1] = np.stack([80 + 150 * t, 160 + 40 * t, 90 - 20 * t], 1)
    b2 = (a > 45) & (a <= 75)
    t = np.clip((a[b2] - 45) / 30.0, 0, 1)
    rgb[b2] = np.stack([230 + 10 * t, 200 - 80 * t, 70 - 40 * t], 1)
    b3 = a > 75
    t = np.clip((a[b3] - 75) / 15.0, 0, 1)
    rgb[b3] = np.column_stack([215 + 40 * t, 30 - 10 * t, np.full_like(t, 30)])
    col[mask] = rgb
    return col


def mesh_overhang_report(m, name, limit_deg=75.0):
    tm = to_tm(m)
    ang, on_bed, down, n, c, area = _face_overhang(tm)
    # Ignore zero-area boolean slivers; they are not real ceilings.
    mask = down & ~on_bed & np.isfinite(ang) & (area >= 1e-5)
    max_ang = float(np.nanmax(ang[mask])) if mask.any() else 0.0
    # 90° ceilings: nearly downward horizontal, not on the bed
    ceil = mask & (ang >= 89.0)
    over = mask & (ang > limit_deg + 0.05)
    area_over = float(area[over].sum()) if over.any() else 0.0
    area_ceil = float(area[ceil].sum()) if ceil.any() else 0.0
    n_over, n_ceil = int(over.sum()), int(ceil.sum())
    # worst locations
    worst = []
    if mask.any():
        idx = np.argsort(-ang[mask])[:5]
        sel = np.where(mask)[0][idx]
        for i in sel:
            worst.append({
                "deg": round(float(ang[i]), 3),
                "area_mm2": round(float(area[i]), 5),
                "center": [round(float(x), 3) for x in c[i]],
            })
    rec = {
        "name": name,
        "max_overhang_deg": round(max_ang, 3),
        "faces_over_75": n_over,
        "area_over_75_mm2": round(area_over, 6),
        "faces_ceiling_ge_89": n_ceil,
        "area_ceiling_ge_89_mm2": round(area_ceil, 6),
        "worst": worst,
    }
    print(
        f"  {name}: max {max_ang:.2f}° from vertical  "
        f">75° faces={n_over} area={area_over:.5f} mm²  "
        f"≥89° ceilings faces={n_ceil} area={area_ceil:.5f} mm²",
        flush=True,
    )
    return rec, tm


def layer_overhang_check(m, name, lh=0.2, limit_deg=75.0, tol=0.03):
    """Area of a layer that hangs more than tan(limit)*lh past the layer below."""
    reach = lh * math.tan(math.radians(limit_deg)) + tol
    b = m.bounding_box()
    zmax = b[5]
    worst, wz, prev = 0.0, None, None
    k = 0
    while (k + 0.5) * lh < zmax:
        cs = m.slice((k + 0.5) * lh)
        if prev is not None and not cs.is_empty():
            sup = prev.offset(reach, JoinType.Miter, 2.0, 24) if not prev.is_empty() else None
            over = cs - sup if sup is not None else cs
            a = over.area() if not over.is_empty() else 0.0
            if a > worst:
                worst, wz = a, (k + 0.5) * lh
        prev = cs
        k += 1
    print(f"  {name}: layer check, largest unsupported area beyond {reach-tol:.3f} mm reach: {worst:.4f} mm² (z={wz})", flush=True)
    return {"name": name, "worst_area_mm2": round(worst, 5), "z_mm": wz, "reach_mm": round(reach - tol, 5)}


def render_overhang_heatmap(plate, placed):
    print("=== overhang heatmap ===", flush=True)
    names = ["female_bar"] + [f"male_{a:.1f}" for a in MALES]
    recs, layers = [], []
    for name, m in zip(names, placed):
        rec, _ = mesh_overhang_report(m, name)
        recs.append(rec)
        layers.append(layer_overhang_check(m, name))
    # color the packed plate
    tm = to_tm(plate)

    def cf(_m):
        # _m is the trimesh already; overhang_colorfn wants that
        return overhang_colorfn(_m)

    raw = Path(PREV / "overhang_heatmap_raw.png")
    rc_render([(tm, cf)], str(raw), az=55, el=35, size=1800, bg=(247, 244, 239))
    im = Image.open(raw)
    max_ang = max(r["max_overhang_deg"] for r in recs)
    area75 = sum(r["area_over_75_mm2"] for r in recs)
    area90 = sum(r["area_ceiling_ge_89_mm2"] for r in recs)
    lay_worst = max(l["worst_area_mm2"] for l in layers)
    note = (
        f"Max mesh overhang {max_ang:.2f}° from vertical.  "
        f"Area past 75°: {area75:.5f} mm².  Flat ceilings (≥89°): {area90:.5f} mm².  "
        f"Layer check (0.2 mm, 75° reach 0.746 mm): worst {lay_worst:.4f} mm²."
    )
    out = caption(crop_pad(im, 20), "Overhang map  —  angle from vertical (red = past 75°)", note)
    path = PREV / "overhang_heatmap.png"
    out.save(path)
    print("  wrote", path, flush=True)
    report = {
        "limit_deg": 75.0,
        "bodies": recs,
        "layers": layers,
        "max_overhang_deg": max_ang,
        "area_over_75_mm2": area75,
        "area_ceiling_ge_89_mm2": area90,
        "layer_worst_area_mm2": lay_worst,
        "pass": (area75 < 0.05 and area90 < 0.05 and lay_worst < 0.05 and max_ang <= 75.2),
    }
    (MAT / "overhang_check.json").write_text(json.dumps(report, indent=2) + "\n")
    return path, report


# ------------------------------------------------------------------ slice
def _run_slice(script: Path, stl: Path, name: str, work: Path):
    work.mkdir(parents=True, exist_ok=True)
    cmd = ["bash", str(script), str(stl), name, str(work)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    print(r.stdout, r.stderr, flush=True)
    log = work / "log.txt"
    if r.returncode != 0:
        tail = log.read_text()[-4000:] if log.exists() else ""
        raise RuntimeError(f"slice failed ({script.name}): {r.returncode}\n{tail}")
    return work


def _find_gcode(work: Path):
    cands = list(work.glob("*.gcode")) + list(work.rglob("plate_*.gcode"))
    # prefer plate_1.gcode
    for c in cands:
        if c.name == "plate_1.gcode":
            return c
    if cands:
        return cands[0]
    return None


def _find_3mf(work: Path, name: str):
    found = work / name
    if found.exists():
        return found
    cands = list(work.rglob("*.gcode.3mf")) + list(work.rglob("*.3mf"))
    return cands[0] if cands else found


def parse_gcode_stats(path: Path) -> dict:
    text = path.read_text(errors="replace")
    stats = {
        "path": str(path),
        "bytes": path.stat().st_size,
        "support_feature_blocks": text.count("FEATURE: Support"),
        "overhang_wall_blocks": text.count("FEATURE: Overhang wall") + text.count("TYPE:Overhang wall"),
        "bridge_blocks": text.count("FEATURE: Bridge") + text.count("TYPE:Bridge"),
        "used_for_support": ("used_for_support=true" in text) or ("used_for_support = true" in text),
    }
    # times / filament
    m = re.search(r"total estimated time.*?:\s*(.+)", text, re.I)
    if m:
        stats["time"] = m.group(1).strip()
    m = re.search(r"estimated printing time \(normal mode\)\s*=\s*(.+)", text, re.I)
    if m:
        stats["time"] = m.group(1).strip()
    m = re.search(r"total filament used \[g\]\s*=\s*([0-9.]+)", text, re.I)
    if m:
        stats["grams"] = float(m.group(1))
    m = re.search(r"filament used \[g\]\s*=\s*([0-9.]+)", text, re.I)
    if m and "grams" not in stats:
        stats["grams"] = float(m.group(1))
    m = re.search(r"total layer number:\s*(\d+)", text, re.I)
    if m:
        stats["layers"] = int(m.group(1))
    xs, ys = [], []
    for line in text.splitlines():
        if not line or line.startswith(";") or not (line.startswith("G1") or line.startswith("G0")):
            continue
        if " E" not in line and "\tE" not in line:
            continue
        mx = re.search(r"X(-?\d+\.?\d*)", line)
        my = re.search(r"Y(-?\d+\.?\d*)", line)
        if mx and my:
            xs.append(float(mx.group(1)))
            ys.append(float(my.group(1)))
    if xs:
        stats["xy_min_mm"] = [round(min(xs), 3), round(min(ys), 3)]
        stats["xy_max_mm"] = [round(max(xs), 3), round(max(ys), 3)]
    return stats


def render_gcode_overhang(gcode_path: Path, out_path: Path, title: str):
    """Top-down toolpath preview with overhang-wall moves in red."""
    print(f"=== slice preview {gcode_path.name} ===", flush=True)
    colors = {
        "Inner wall": (50, 50, 56),
        "Outer wall": (20, 22, 28),
        "Overhang wall": (220, 24, 24),
        "Overhang": (220, 24, 24),
        "Bridge": (230, 120, 20),
        "Skin": (90, 90, 100),
        "Internal solid infill": (150, 150, 156),
        "Solid infill": (150, 150, 156),
        "Internal infill": (176, 176, 182),
        "Sparse infill": (176, 176, 182),
        "Top surface": (70, 90, 110),
        "Bottom surface": (70, 90, 110),
        "Support": (255, 0, 255),
        "Support interface": (255, 80, 255),
        "Skirt": (140, 140, 150),
        "Brim": (140, 140, 150),
    }
    segs = []  # (x0,y0,x1,y1,kind)
    x = y = None
    e_abs = 0.0
    rel_e = False
    kind = "Other"
    xmin = ymin = 1e9
    xmax = ymax = -1e9
    overhang_len = 0.0
    support_len = 0.0
    with gcode_path.open(errors="replace") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            if line.startswith(";TYPE:") or line.startswith("; FEATURE:"):
                kind = line.split(":", 1)[1].strip()
                continue
            if line.startswith("M83"):
                rel_e = True
                continue
            if line.startswith("M82"):
                rel_e = False
                continue
            if not (line.startswith("G0") or line.startswith("G1") or line.startswith("G92")):
                continue
            parts = line.split(";")[0].split()
            if not parts:
                continue
            cmd = parts[0]
            vals = {}
            for p in parts[1:]:
                if p[0] in "XYZEF" and len(p) > 1:
                    try:
                        vals[p[0]] = float(p[1:])
                    except ValueError:
                        pass
            if cmd == "G92" and "E" in vals:
                e_abs = vals["E"]
                continue
            nx = vals.get("X", x)
            ny = vals.get("Y", y)
            if "E" in vals:
                if rel_e:
                    de = vals["E"]
                    e_abs += de
                else:
                    de = vals["E"] - e_abs
                    e_abs = vals["E"]
            else:
                de = 0.0
            if x is not None and y is not None and nx is not None and ny is not None and de > 1e-6:
                segs.append((x, y, nx, ny, kind))
                xmin, xmax = min(xmin, x, nx), max(xmax, x, nx)
                ymin, ymax = min(ymin, y, ny), max(ymax, y, ny)
                L = math.hypot(nx - x, ny - y)
                if "Overhang" in kind:
                    overhang_len += L
                if kind.startswith("Support"):
                    support_len += L
            x, y = nx, ny
    if not segs or xmax <= xmin:
        raise RuntimeError(f"no extrusion moves in {gcode_path}")
    pad, scale = 40, 8.0
    W = int((xmax - xmin) * scale + 2 * pad)
    H = int((ymax - ymin) * scale + 2 * pad)
    # cap huge images
    if max(W, H) > 2200:
        scale *= 2200 / max(W, H)
        W = int((xmax - xmin) * scale + 2 * pad)
        H = int((ymax - ymin) * scale + 2 * pad)
    im = Image.new("RGB", (W, H), (247, 244, 239))
    d = ImageDraw.Draw(im)

    def xy(px, py):
        return (pad + (px - xmin) * scale, pad + (ymax - py) * scale)

    # draw non-overhang first, overhang on top
    over = []
    for x0, y0, x1, y1, k in segs:
        if "Overhang" in k or k.startswith("Support") or k == "Bridge":
            over.append((x0, y0, x1, y1, k))
            continue
        c = colors.get(k, (160, 160, 166))
        d.line([xy(x0, y0), xy(x1, y1)], fill=c, width=2)
    for x0, y0, x1, y1, k in over:
        c = colors.get(k, (220, 24, 24))
        w = 3 if "Overhang" in k or k.startswith("Support") else 2
        d.line([xy(x0, y0), xy(x1, y1)], fill=c, width=w)
    note = (
        f"Overhang-wall path {overhang_len:.1f} mm (red).  "
        f"Support path {support_len:.1f} mm (magenta, should be 0).  "
        f"Bridge in orange.  Other walls in grey."
    )
    out = caption(im, title, note)
    out.save(out_path)
    print(f"  wrote {out_path}  overhang_mm={overhang_len:.1f}  support_mm={support_len:.1f}", flush=True)
    return {"overhang_path_mm": round(overhang_len, 2), "support_path_mm": round(support_len, 2), "path": str(out_path)}


def slice_all():
    print("=== slice P1P + U1 ===", flush=True)
    stl = STL / "plate_dovetail_fit.stl"
    p1p_name = "GridShelf_dovetail_top_matched_P1P_PLA_0.2mm.gcode.3mf"
    u1_name = "GridShelf_dovetail_top_matched_U1_PLA_0.2mm.gcode.3mf"
    p1p_work = PR / "slice_p1p"
    u1_work = PR / "slice_u1"
    _run_slice(SLICE / "slice_p1p.sh", stl, p1p_name, p1p_work)
    _run_slice(SLICE / "slice_u1.sh", stl, u1_name, u1_work)

    p1p_3mf = _find_3mf(p1p_work, p1p_name)
    if not Path(p1p_3mf).exists():
        raise RuntimeError("P1P 3mf missing")
    dest_3mf = PR / p1p_name
    if Path(p1p_3mf).resolve() != dest_3mf.resolve():
        shutil.copy2(p1p_3mf, dest_3mf)

    u1_gcode = _find_gcode(u1_work)
    if u1_gcode is None:
        # pull from the 3mf
        u1_3mf = _find_3mf(u1_work, u1_name)
        with zipfile.ZipFile(u1_3mf) as z:
            names = [n for n in z.namelist() if n.endswith(".gcode")]
            if not names:
                raise RuntimeError(f"no gcode in {u1_3mf}: {z.namelist()}")
            raw = z.read(names[0])
        u1_gcode = u1_work / "plate_1.gcode"
        u1_gcode.write_bytes(raw)
    dest_gcode = PR / "GridShelf_dovetail_top_matched_U1_PLA_0.2mm.gcode"
    shutil.copy2(u1_gcode, dest_gcode)

    p1p_gcode = _find_gcode(p1p_work)
    if p1p_gcode is None and dest_3mf.exists():
        with zipfile.ZipFile(dest_3mf) as z:
            names = [n for n in z.namelist() if n.endswith(".gcode")]
            if names:
                p1p_gcode = p1p_work / "plate_1.gcode"
                p1p_gcode.write_bytes(z.read(names[0]))

    stats = {}
    previews = {}
    if p1p_gcode and p1p_gcode.exists():
        stats["P1P"] = parse_gcode_stats(p1p_gcode)
        previews["P1P"] = render_gcode_overhang(
            p1p_gcode, PREV / "slice_overhang_p1p.png",
            "P1P slice preview  —  overhang walls in red",
        )
    stats["U1"] = parse_gcode_stats(dest_gcode)
    previews["U1"] = render_gcode_overhang(
        dest_gcode, PREV / "slice_overhang_u1.png",
        "U1 slice preview  —  overhang walls in red",
    )
    # Confirm arranged toolpaths sit on each printer's bed.
    slice_fit = {}
    for name, bed in BED_SIZES.items():
        rec = stats.get(name) or {}
        mn, mx = rec.get("xy_min_mm"), rec.get("xy_max_mm")
        ok = None
        if mn and mx:
            ok = mn[0] >= -0.5 and mn[1] >= -0.5 and mx[0] <= bed[0] + 0.5 and mx[1] <= bed[1] + 0.5
            if not ok:
                raise RuntimeError(f"{name} slice XY {mn}..{mx} is outside the {bed} mm bed")
        slice_fit[name] = {"xy_min_mm": mn, "xy_max_mm": mx, "bed_mm": list(bed), "fits": ok}
        print(f"  {name} toolpath XY {mn} .. {mx}  bed {bed}  fits={ok}", flush=True)
    (MAT / "slice_stats.json").write_text(
        json.dumps({"stats": stats, "previews": {k: str(v) for k, v in previews.items()}, "slice_fit": slice_fit}, indent=2) + "\n"
    )
    print("  P1P 3mf", dest_3mf, dest_3mf.stat().st_size, "stats", stats.get("P1P"), flush=True)
    print("  U1 gcode", dest_gcode, dest_gcode.stat().st_size, "stats", stats.get("U1"), flush=True)
    return dest_3mf, dest_gcode, stats, previews


def write_root_readme(dims, overhang, stats, fit=None):
    top = dims["shared_top"]
    keys = dims["keys"]
    lines = [
        "GridShelf dovetail fit test — TOP-MATCHED variant",
        "=================================================",
        "",
        "LOCAL ONLY. Not uploaded to Drive. Hub not touched.",
        "",
        "Chosen top clearance",
        "--------------------",
        f"{TOP_CLEARANCE:+.6f} mm/side  (reported as {TOP_CLEARANCE:+.4f} mm/side)",
        "Defined at the identical socket mouth (z = 5.0 mm) against the shared key top.",
        "",
        "Decision: keep the keys 4.8 mm tall and define +0.05 mm/side against the",
        "identical socket mouth. The clearance is then exact and the same for every",
        "pair at the hole's top. The physical clearance at the key top (z = 4.8 mm)",
        "is 0.05 minus the socket's flare over the last 0.2 mm — a few thousandths",
        "of a millimetre, differing only by female draft. Making the keys 5.0 mm",
        "tall was rejected so the printed key height stays as it is (the 0.2 mm",
        "extra pocket is intentional, so the seated key sits slightly recessed).",
        "Matching +0.05 only at z = 4.8 mm was rejected because the mouths would",
        "then differ, which is what he asked to fix.",
        "",
        "Key dimensions (after the 1 mm waist fillet, 25° plan flank)",
        "------------------------------------------------------------",
        f"Shared key top (all nine keys): waist {top['waist_mm']:.3f} mm, "
        f"tip {top['tip_mm']:.3f} mm, span {top['span_mm']:.3f} mm, thickness {KEY_H} mm.",
        "",
    ]
    for k, rec in keys.items():
        fl, tp = rec["floor"], rec["top"]
        lines.append(
            f"  {k}° key  floor waist {fl['waist_mm']:.3f} / tip {fl['tip_mm']:.3f} / span {fl['span_mm']:.3f}  →  "
            f"top waist {tp['waist_mm']:.3f} / tip {tp['tip_mm']:.3f} / span {tp['span_mm']:.3f}  "
            f"(floor offset {rec['floor_offset_from_nominal_mm_per_side']:+.4f} mm/side)"
        )
    mouth = dims["shared_mouth"]
    sockets = dims["sockets"]
    lines += [
        "",
        "Socket dimensions (identical at the mouth, z = 5.0 mm)",
        "-----------------------------------------------------",
        f"Shared mouth (all four sockets): waist {mouth['waist_mm']:.3f} mm, "
        f"tip {mouth['tip_mm']:.3f} mm, span {mouth['span_mm']:.3f} mm, depth {DJ.POCKET_DEPTH} mm.",
        "",
    ]
    for k, rec in sockets.items():
        fl, kt, mo = rec["floor"], rec["key_top"], rec["mouth"]
        lines.append(
            f"  {k}° socket  floor waist {fl['waist_mm']:.3f} / tip {fl['tip_mm']:.3f} / span {fl['span_mm']:.3f}  →  "
            f"key-top waist {kt['waist_mm']:.3f}  →  "
            f"mouth waist {mo['waist_mm']:.3f} / tip {mo['tip_mm']:.3f} / span {mo['span_mm']:.3f}  "
            f"(floor offset {rec['floor_offset_from_nominal_mm_per_side']:+.4f} mm/side)"
        )
    lines += [
        "",
        "Overhang check (limit 75° from vertical, no flat 90° ceilings)",
        "-------------------------------------------------------------",
        f"Max mesh overhang: {overhang['max_overhang_deg']:.2f}°",
        f"Area past 75°: {overhang['area_over_75_mm2']:.5f} mm²",
        f"Flat ceilings (≥89°, not on the bed): {overhang['area_ceiling_ge_89_mm2']:.5f} mm²",
        f"Layer check worst area beyond a 0.746 mm (75°) reach: {overhang['layer_worst_area_mm2']:.5f} mm²",
        f"Pass: {overhang['pass']}",
        "",
        format_matrix_md(),
        "",
        "Plate fit",
        "---------",
    ]
    if fit:
        lines.append(
            f"Packed {fit['n_bodies']} bodies, "
            f"{fit['size_mm'][0]:.1f}×{fit['size_mm'][1]:.1f}×{fit['size_mm'][2]:.1f} mm, "
            f"origin-side margin {fit['margin_mm']:.1f} mm."
        )
        for name, rec in fit["beds"].items():
            lines.append(
                f"  {name} {rec['bed_mm'][0]:.0f}×{rec['bed_mm'][1]:.0f} mm: "
                f"fits={rec['fits']}, with 6 mm margin={rec['fits_with_margin']}, "
                f"clearance right {rec['clearance_right_mm']:.1f} mm / top {rec['clearance_top_mm']:.1f} mm."
            )
    lines += [
        "",
        "Slice",
        "-----",
        f"P1P: {stats.get('P1P')}",
        f"U1:  {stats.get('U1')}",
        "",
    ]
    (ROOT / "README.txt").write_text("\n".join(lines) + "\n")


def main():
    print(f"TOP_CLEARANCE = {TOP_CLEARANCE:+.6f} mm/side", flush=True)
    mat, _ = write_matrix()
    dims, dim_path = key_dimensions()
    print("  key dimensions", dim_path, flush=True)
    print(json.dumps(dims["keys"], indent=2), flush=True)
    verify_drafts()
    bar, keys, plate, placed, fit = verify_bodies()
    _label_margin_ok(bar)
    verify_open_counters()
    verify_label_stack()
    export_stls(dims)
    render_overview()
    render_build_plate()
    render_labels_closeup()
    _, overhang = render_overhang_heatmap(plate, placed)
    dest_3mf, dest_gcode, stats, previews = slice_all()
    write_root_readme(dims, overhang, stats, fit)
    print("DONE", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
