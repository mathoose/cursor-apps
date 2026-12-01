#!/usr/bin/env python3
"""Z-buffer close-ups of the real v63 peg and coupon STLs for the explainer."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import trimesh
from PIL import Image

ROOT = Path(__file__).resolve().parent
STL = ROOT / "stls"
OUT = ROOT / "renders"
OUT.mkdir(exist_ok=True)

PEG_LABELS = ["14.15", "14.10", "14.05", "14.00", "13.95"]
# hole size, center x from mid-thickness section of fit_coupon.stl
HOLES = [
    (13.85, 12.05),
    (13.90, 35.92),
    (13.95, 59.95),
    (14.00, 83.96),
    (14.05, 107.92),
]
HOLE_CY = 10.00
BODY = 13.40
EXAG = 8.0  # size-difference exaggeration
PEG_ORANGE = np.array([225.0, 140.0, 50.0])
PEG_RIB = np.array([196.0, 112.0, 32.0])
COUPON_BLUE = np.array([70.0, 130.0, 180.0])
CAP_CREAM = np.array([236.0, 226.0, 196.0])
CARD = (247, 244, 239)


def rot(az, el):
    az, el = np.radians(az), np.radians(el)
    cam = np.array([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el)])
    right = np.cross([0, 0, 1.0], cam)
    if np.linalg.norm(right) < 1e-6:
        right = np.array([1.0, 0, 0])
    right /= np.linalg.norm(right)
    up = np.cross(cam, right)
    return right, up, cam


def face_colors(mesh, base, cap_axis=None, cap_value=None, cap_color=CAP_CREAM, rib_radius=None):
    n = len(mesh.faces)
    col = np.tile(np.asarray(base, float), (n, 1))
    if cap_axis is not None:
        tri = mesh.triangles
        on = np.all(np.abs(tri[:, :, cap_axis] - cap_value) < 1.5e-3, axis=1)
        col[on] = cap_color
    if rib_radius is not None:
        # color faces whose centroid is farther than the body radius in YZ (for pegs)
        cen = mesh.triangles.mean(1)
        # peg axis is X, body ref at (y=9, z mid depends). Use yz span from a nominal center
        cy, cz = rib_radius["cy"], rib_radius["cz"]
        body_r = rib_radius["body"]
        r = np.sqrt((cen[:, 1] - cy) ** 2 + (cen[:, 2] - cz) ** 2)
        # don't recolor cap faces
        if cap_axis is not None:
            rib = (r > body_r + 0.04) & (~on)
        else:
            rib = r > body_r + 0.04
        col[rib] = PEG_RIB
    return col


def render_to_image(
    meshes,
    az=-40,
    el=25,
    width=400,
    height=400,
    center=None,
    scale=None,
    bg=CARD,
    ss=2,
):
    """Software z-buffer. meshes: list of (trimesh, (N,3) face colors)."""
    right, up, cam = rot(az, el)
    V, F, C = [], [], []
    off = 0
    for m, cols in meshes:
        V.append(m.vertices)
        F.append(m.faces + off)
        off += len(m.vertices)
        C.append(np.asarray(cols, float))
    V = np.vstack(V)
    F = np.vstack(F)
    C = np.vstack(C)
    tri = V[F]
    nrm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    if center is None:
        center = (V.min(0) + V.max(0)) / 2
    P = np.stack([(V - center) @ right, (V - center) @ up, (V - center) @ cam], 1)
    W, H = width * ss, height * ss
    if scale is None:
        ext = max(np.ptp(P[:, 0]), np.ptp(P[:, 1]), 1e-6)
        scale = min(W, H) * 0.86 / ext
    X = P[:, 0] * scale + W / 2
    Y = H / 2 - P[:, 1] * scale
    Z = P[:, 2]
    key = cam * 0.6 + right * -0.5 + up * 0.7
    key /= np.linalg.norm(key)
    fill = cam * 0.5 + right * 0.7 + up * 0.1
    fill /= np.linalg.norm(fill)
    lam = 0.32 + 0.60 * np.clip(nrm @ key, 0, 1) + 0.22 * np.clip(nrm @ fill, 0, 1)
    lam = np.clip(lam, 0, 1.15)
    col = np.clip(C * lam[:, None], 0, 255)
    img = np.zeros((H, W, 3))
    img[:] = np.array(bg, float)
    zb = np.full((H, W), -1e9)
    for i in range(len(F)):
        f = F[i]
        xs, ys, zs = X[f], Y[f], Z[f]
        x0 = max(int(np.floor(xs.min())), 0)
        x1 = min(int(np.ceil(xs.max())), W - 1)
        y0 = max(int(np.floor(ys.min())), 0)
        y1 = min(int(np.ceil(ys.max())), H - 1)
        if x1 < x0 or y1 < y0:
            continue
        d = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
        if abs(d) < 1e-12:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        a = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / d
        b = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / d
        c = 1 - a - b
        mask = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6)
        if not mask.any():
            continue
        z = a * zs[0] + b * zs[1] + c * zs[2]
        sub = zb[y0 : y1 + 1, x0 : x1 + 1]
        upd = mask & (z > sub)
        if not upd.any():
            continue
        sub[upd] = z[upd]
        cc = col[i]
        if nrm[i] @ cam < 0:
            cc = cc * 0.55
        img[y0 : y1 + 1, x0 : x1 + 1][upd] = cc
    return Image.fromarray(img.astype(np.uint8)).resize((width, height), Image.Resampling.LANCZOS)


def slice_keep(mesh, origin, normal, cap=True):
    origin = np.asarray(origin, float)
    normal = np.asarray(normal, float)
    return mesh.slice_plane(plane_origin=origin, plane_normal=normal, cap=cap)


def crop_aabb(mesh, lo, hi):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float)
    planes = [
        (lo, [1, 0, 0]),
        (hi, [-1, 0, 0]),
        (np.array([0, lo[1], 0]), [0, 1, 0]),
        (np.array([0, hi[1], 0]), [0, -1, 0]),
        (np.array([0, 0, lo[2]]), [0, 0, 1]),
        (np.array([0, 0, hi[2]]), [0, 0, -1]),
    ]
    # fix origins to be 3-vectors
    planes = [
        (np.array([lo[0], 0, 0]), np.array([1.0, 0, 0])),
        (np.array([hi[0], 0, 0]), np.array([-1.0, 0, 0])),
        (np.array([0, lo[1], 0]), np.array([0.0, 1, 0])),
        (np.array([0, hi[1], 0]), np.array([0.0, -1, 0])),
        (np.array([0, 0, lo[2]]), np.array([0.0, 0, 1])),
        (np.array([0, 0, hi[2]]), np.array([0.0, 0, -1])),
    ]
    m = mesh
    for origin, normal in planes:
        m = slice_keep(m, origin, normal, cap=True)
        if m is None or len(m.faces) == 0:
            raise RuntimeError(f"crop emptied mesh at {origin} {normal}")
    return m


def scale_about(mesh, center, axis_scales):
    """Scale vertices about center. axis_scales is (sx,sy,sz)."""
    m = mesh.copy()
    c = np.asarray(center, float)
    s = np.asarray(axis_scales, float)
    m.vertices = c + (m.vertices - c) * s
    return m


def load_peg(label):
    return trimesh.load(str(STL / f"fit_peg_{label}.stl"), force="mesh")


def load_coupon():
    return trimesh.load(str(STL / "fit_coupon.stl"), force="mesh")



def exaggerate_peg_vertices(mesh, exag=EXAG):
    """Push only the crush-rib (outside-the-body) vertices outward."""
    m = mesh.copy()
    v = m.vertices.copy()
    y0, y1 = 9.0 - 6.70, 9.0 + 6.70
    z0, z1 = 0.0, 13.60
    y, z = v[:, 1], v[:, 2]
    yc = np.clip(y, y0, y1)
    zc = np.clip(z, z0, z1)
    v[:, 1] = yc + exag * (y - yc)
    v[:, 2] = zc + exag * (z - zc)
    m.vertices = v
    return m


def render_peg_iso(label, size=440):
    peg = load_peg(label)
    # Keep only the left peg shank (PEG_LEN=6), not the 18 mm grip column.
    end = slice_keep(peg, [5.85, 0, 0], [-1, 0, 0], cap=True)
    cols = face_colors(
        end,
        PEG_ORANGE,
        rib_radius={"cy": 9.0, "cz": 6.8, "body": 6.85},
    )
    center = np.array([2.9, 9.0, 7.0])
    im = render_to_image(
        [(end, cols)],
        az=155,
        el=24,
        width=size,
        height=size,
        center=center,
        scale=None,
        bg=CARD,
        ss=2,
    )
    return im


def render_peg_endon(label, size=440, exaggerate=False):
    """Look down the peg axis at a mid-rib slab (real STL)."""
    peg = load_peg(label)
    slab = slice_keep(peg, [3.25, 0, 0], [1, 0, 0], cap=True)
    slab = slice_keep(slab, [3.75, 0, 0], [-1, 0, 0], cap=True)
    if exaggerate:
        slab = exaggerate_peg_vertices(slab, EXAG)
    cols = face_colors(
        slab,
        PEG_ORANGE,
        cap_axis=0,
        cap_value=3.25,
        rib_radius={"cy": 9.0, "cz": 6.8, "body": 6.85},
    )
    tri = slab.triangles
    on2 = np.all(np.abs(tri[:, :, 0] - 3.75) < 1.5e-3, axis=1)
    cols[on2] = CAP_CREAM
    # after exaggeration the bounding box grows; recentre
    c = (slab.vertices.min(0) + slab.vertices.max(0)) / 2
    center = np.array([3.5, c[1], c[2]])
    im = render_to_image(
        [(slab, cols)],
        az=8,
        el=5,
        width=size,
        height=size,
        center=center,
        scale=None,
        bg=CARD,
        ss=2,
    )
    return im


def render_hole_cutaway(size_mm, cx, size=(340, 460), exaggerate=True):
    """Half-section through the hole center (plane y=cy) so the lead-in taper is visible."""
    coupon = load_coupon()
    block = crop_aabb(coupon, [cx - 16, 0.0, -0.02], [cx + 16, 22.0, 12.72])
    # keep y <= cy: the cut face is the hole's mid-plane
    cut = slice_keep(block, [0, HOLE_CY, 0], [0, -1, 0], cap=True)
    cut = slice_keep(cut, [0, HOLE_CY - 9.0, 0], [0, 1, 0], cap=True)
    if exaggerate:
        h_ex = 13.85 + EXAG * (size_mm - 13.85)
        s = h_ex / size_mm
        cut = scale_about(cut, [cx, HOLE_CY, 6.35], [s, 1.0, 1.0])
    cols = face_colors(cut, COUPON_BLUE, cap_axis=1, cap_value=HOLE_CY)
    w, h = size
    # Look at the cut face (along Y), slight 3D
    center = np.array([cx, HOLE_CY - 2.5, 6.35])
    im = render_to_image(
        [(cut, cols)],
        az=96,
        el=6,
        width=w,
        height=h,
        center=center,
        scale=None,
        bg=CARD,
        ss=2,
    )
    return im


def main():
    for lab in PEG_LABELS:
        iso = render_peg_iso(lab, 440)
        iso.save(OUT / f"peg_{lab}_iso.png")
        end = render_peg_endon(lab, 440, exaggerate=False)
        end.save(OUT / f"peg_{lab}_end.png")
        ex = render_peg_endon(lab, 440, exaggerate=True)
        ex.save(OUT / f"peg_{lab}_end_exag.png")
        print("peg", lab, iso.size, end.size, ex.size)
    for h, cx in HOLES:
        im = render_hole_cutaway(h, cx, size=(360, 500), exaggerate=True)
        im.save(OUT / f"hole_{h:.2f}_cut.png")
        im0 = render_hole_cutaway(h, cx, size=(360, 500), exaggerate=False)
        im0.save(OUT / f"hole_{h:.2f}_cut_true.png")
        print("hole", h, im.size)
    print("wrote", OUT)


if __name__ == "__main__":
    main()
