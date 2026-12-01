"""Coupon-exact Z-draft dovetail (printed v2/v3 test model).

Draft is through the height of the key and socket, per wall from vertical,
top wider, bottom narrower. Each flank is a single planar face from the
pocket floor (or key bed) to the top: male 2.5°, female 0.5°. There is no
chamfer or elephant-foot band along the dovetail flanks. Plan-view flank
is a separate constant 25°. Clearance is 0.15 mm per side at every height.
Keys print narrow-end-down.

Used by the seam Y-leg (female 0.5° sockets, male 2.5° key) and the
single-pair joiner test.
"""
from __future__ import annotations

import math
import numpy as np
from manifold3d import (
    CrossSection,
    Error,
    FillRule,
    JoinType,
    Manifold,
    Mesh,
)

# --- Taken exactly from the printed coupon (shelf-test v2 / v3) ---
PLAN_ANG = 25.0
WAIST = 6.0
WING = 6.0
SPAN = 2.0 * WING  # 12 mm across the seam
TIP = WAIST + 2.0 * WING * math.tan(math.radians(PLAN_ANG))  # ~11.5958
CLEARANCE = 0.15
MALE_DRAFT = 2.5
FEMALE_DRAFT = 0.5
KEY_THICKNESS = 4.8
POCKET_DEPTH = 5.0
# Flank chamfer removed (was 0.5 mm and visually ate the 2.5° draft).
# No elephant-foot relief on the flanks; walls start at z=0.
CHAMFER = 0.0
WAIST_FILLET = 1.0


def flare(theta_deg: float, height: float) -> float:
    """XY offset per side produced by a draft of `theta_deg` over `height` mm."""
    return float(height) * math.tan(math.radians(float(theta_deg)))


def top_gap_mm(male: float = MALE_DRAFT, female: float = FEMALE_DRAFT,
               height: float = KEY_THICKNESS) -> float:
    """Predicted XY clearance per side at the key top. Negative = press."""
    return CLEARANCE + flare(female, height) - flare(male, height)


def _bowtie_points() -> np.ndarray:
    """Plan bowtie in the Y-leg frame: X is across the seam (±SPAN/2), Y is along the stem.

    This is the printed coupon's 25° bowtie, rotated 90° so the waist sits on
    the seam and the flared tips sit 6 mm into each half.
    """
    s = SPAN / 2.0
    n2 = WAIST / 2.0
    e2 = TIP / 2.0
    # CCW, FillRule.Positive. Waist at x=0, tips at x=±s.
    return np.array(
        [
            [-s, -e2],
            [0.0, -n2],
            [ s, -e2],
            [ s,  e2],
            [0.0, n2],
            [-s,  e2],
        ],
        dtype=np.float64,
    )


def nominal_cs() -> CrossSection:
    """Plan-view bowtie at the key bottom (narrow end), before clearance or draft."""
    cs = CrossSection([_bowtie_points()], FillRule.Positive)
    if WAIST_FILLET > 0:
        cs = cs.offset(WAIST_FILLET, JoinType.Round).offset(-WAIST_FILLET, JoinType.Round)
    return cs


def key_profile_at(theta: float, height: float) -> CrossSection:
    """Key profile at `height` above the narrow bed. height=0 is the nominal bowtie."""
    bot = nominal_cs()
    if height <= 1e-12:
        return bot
    return bot.offset(flare(theta, height), JoinType.Round)


def pocket_profile_at(theta: float, height_from_floor: float) -> CrossSection:
    return nominal_cs().offset(CLEARANCE + flare(theta, height_from_floor), JoinType.Round)


def rings_of(cs: CrossSection) -> list[np.ndarray]:
    out = []
    for poly in cs.to_polygons():
        pts = np.asarray(poly, dtype=np.float64)
        if len(pts) < 3:
            continue
        if np.allclose(pts[0], pts[-1]):
            pts = pts[:-1]
        if len(pts) >= 3:
            out.append(pts)
    return out


def resample_ring(pts: np.ndarray, n: int, start: str = "maxy") -> np.ndarray:
    if np.allclose(pts[0], pts[-1]):
        pts = pts[:-1]
    area = 0.5 * np.sum(pts[:, 0] * np.roll(pts[:, 1], -1) - pts[:, 1] * np.roll(pts[:, 0], -1))
    if area < 0:
        pts = pts[::-1]
    if start == "maxy":
        i0 = int(np.argmax(pts[:, 1]))
        pts = np.roll(pts, -i0, axis=0)
    closed = np.vstack([pts, pts[0]])
    seg = np.linalg.norm(np.diff(closed, axis=0), axis=1)
    s = np.concatenate([[0.0], np.cumsum(seg)])
    u = np.linspace(0.0, s[-1], n, endpoint=False)
    x = np.interp(u, s, closed[:, 0])
    y = np.interp(u, s, closed[:, 1])
    return np.column_stack([x, y])


def loft_stack(stations: list[tuple[float, np.ndarray]], n: int = 256) -> Manifold:
    import mapbox_earcut as earcut

    rings = [resample_ring(ring, n) for _, ring in stations]
    zs = [z for z, _ in stations]
    verts = np.vstack([np.column_stack([r, np.full(n, z)]) for r, z in zip(rings, zs)])
    faces: list[list[int]] = []
    n_st = len(stations)
    for s in range(n_st - 1):
        a = s * n
        b = (s + 1) * n
        for i in range(n):
            j = (i + 1) % n
            faces.append([a + i, a + j, b + j])
            faces.append([a + i, b + j, b + i])

    def cap(offset: int, reverse: bool) -> None:
        ring = verts[offset : offset + n, :2]
        idx = earcut.triangulate_float64(ring, np.array([n], dtype=np.uint32))
        tris = np.asarray(idx, dtype=np.int64).reshape(-1, 3)
        if reverse:
            tris = tris[:, ::-1]
        faces.extend((tris + offset).tolist())

    cap(0, reverse=True)
    cap((n_st - 1) * n, reverse=False)
    mesh = Mesh(
        vert_properties=np.asarray(verts, dtype=np.float32),
        tri_verts=np.asarray(faces, dtype=np.uint32),
    )
    m = Manifold(mesh)
    if m.status() != Error.NoError:
        raise RuntimeError(f"loft Manifold error: {m.status()}")
    if m.is_empty():
        raise RuntimeError("loft produced an empty mesh")
    return m


def key_solid(male_draft: float = MALE_DRAFT) -> Manifold:
    """Male key, print frame: z=0 is the narrow bed, z=KEY_THICKNESS is the wide top.

    Each flank is one planar face, drafted 2.5° from vertical over the full 4.8 mm.
    """
    bot = key_profile_at(male_draft, 0.0)
    top = key_profile_at(male_draft, KEY_THICKNESS)
    stations = [
        (0.0, rings_of(bot)[0]),
        (KEY_THICKNESS, rings_of(top)[0]),
    ]
    return loft_stack(stations)


def key_bed_cs(male_draft: float = MALE_DRAFT) -> CrossSection:
    """Narrow bed face of the key (no flank chamfer), for label fitting."""
    return key_profile_at(male_draft, 0.0)


def pocket_cutter(female_draft: float = FEMALE_DRAFT, z_floor: float = 0.0) -> Manifold:
    """Female socket cutter in the print frame.

    Pocket floor is at z_floor (narrow), mouth at z_floor + POCKET_DEPTH (wide).
    Each flank is one planar face, drafted 0.5° from vertical over the full 5.0 mm.
    A short vertical overshoot past the mouth is only for a clean boolean.
    """
    pbot = pocket_profile_at(female_draft, 0.0)
    pmouth = pocket_profile_at(female_draft, POCKET_DEPTH)
    z_mouth = z_floor + POCKET_DEPTH
    z_top = z_mouth + 0.4
    r_bot = rings_of(pbot)[0]
    r_mouth = rings_of(pmouth)[0]
    stations = [
        (z_floor - 0.03, r_bot),
        (z_floor, r_bot),
        (z_mouth, r_mouth),
        (z_top, r_mouth),
    ]
    return loft_stack(stations)


def key_seated_in_standing(male_draft: float = MALE_DRAFT, y_mouth: float = 0.0, zc: float = 0.0) -> Manifold:
    """Key in the Y-leg standing frame: narrow end at the pocket floor, wide end near the mouth.

    Print-frame z=0 (narrow) lands at y = y_mouth - POCKET_DEPTH.
    """
    k = key_solid(male_draft)
    y_floor = y_mouth - POCKET_DEPTH
    return k.rotate((-90.0, 0.0, 0.0)).translate((0.0, y_floor, zc))


def pocket_cutter_standing(female_draft: float = FEMALE_DRAFT, y_mouth: float = 0.0, zc: float = 0.0) -> Manifold:
    """Female socket cutter in the Y-leg standing frame, mouth at y_mouth, floor toward -Y."""
    cut = pocket_cutter(female_draft, z_floor=0.0)
    y_floor = y_mouth - POCKET_DEPTH
    return cut.rotate((-90.0, 0.0, 0.0)).translate((0.0, y_floor, zc))
