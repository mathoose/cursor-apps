#!/usr/bin/env python3
"""Build two HueForge-style filament-painted face-cutout magnets (Riri, Finley).

Layer scheme: 4 x 0.16 mm solid base (0.64 mm), then 0.08 mm relief layers.
Heights and swaps land on Z = 0.64 + n*0.08.
Front-lit blend model: hiding distance HD = TD/10, Beer-Lambert
T = 10^(-thickness/HD); color = (1-T)*filament + T*below.
"""
from __future__ import annotations

import csv
import json
import math
import struct
import zipfile
from itertools import combinations
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage
from scipy.interpolate import UnivariateSpline
from shapely.geometry import Polygon, box as shapely_box, MultiPolygon
from shapely import contains_xy
import cv2
import trimesh

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "source"
WORK = ROOT / "work"
LIB = Path(__file__).resolve().parents[1] / "filament-library" / "filaments.csv"

BASE_MM = 0.64
BASE_LAYER_MM = 0.16
N_BASE_LAYERS = 4
LAYER_MM = 0.08
TARGET_PX_MM = 0.15
# Longest side. Nearly-square cutouts use the smaller size.
LONG_MM = 85.0
SQUARE_MM = 64.0
SQUARE_ASPECT_MAX = 0.08  # |W/H - 1| below this counts as nearly square

# Relief height is chosen per dog by the color optimizer, within this range.
N_RELIEF_CHOICES = (15, 16, 18, 20, 22)  # 1.20 .. 1.76 mm


def rec709(rgb: np.ndarray) -> np.ndarray:
    if rgb.ndim == 1:
        return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def layer_number_at_start_z(z: float) -> int:
    """1-based layer index of the layer that BEGINS at height z."""
    if z <= 0:
        return 1
    if z <= BASE_MM + 1e-9:
        return int(round(z / BASE_LAYER_MM)) + 1
    n_relief = int(round((z - BASE_MM) / LAYER_MM))
    return N_BASE_LAYERS + 1 + n_relief


def srgb_to_lab(rgb: np.ndarray) -> np.ndarray:
    """sRGB 0-255 -> CIE Lab (D65). Accepts (..., 3)."""
    c = np.clip(np.asarray(rgb, dtype=np.float64), 0.0, 255.0) / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    M = np.array(
        [
            [0.4124564, 0.3575761, 0.1804375],
            [0.2126729, 0.7151522, 0.0721750],
            [0.0193339, 0.1191920, 0.9503041],
        ],
        dtype=np.float64,
    )
    xyz = lin @ M.T
    w = np.array([0.95047, 1.0, 1.08883])
    t = xyz / w
    delta = 6.0 / 29.0
    f = np.where(t > delta ** 3, np.cbrt(t), t / (3.0 * delta ** 2) + 4.0 / 29.0)
    L = 116.0 * f[..., 1] - 16.0
    a = 500.0 * (f[..., 0] - f[..., 1])
    b = 200.0 * (f[..., 1] - f[..., 2])
    return np.stack([L, a, b], axis=-1)


def delta_e76(lab1: np.ndarray, lab2: np.ndarray) -> np.ndarray:
    d = lab1 - lab2
    return np.sqrt(np.sum(d * d, axis=-1))


# ---------------------------------------------------------------------------
# Beer-Lambert stack
# ---------------------------------------------------------------------------
def colors_at_heights(zs: np.ndarray, stack: list[dict], z_starts: list[float]) -> np.ndarray:
    """Front-lit blend of `stack` at each height in zs. Returns (N, 3) in 0-255."""
    result = np.zeros((len(zs), 3), dtype=np.float64)
    n = len(stack)
    for i, f in enumerate(stack):
        z0 = z_starts[i]
        z1 = z_starts[i + 1] if i + 1 < n else 1e9
        thick = np.clip(np.minimum(zs, z1) - z0, 0.0, None)
        hd = f["td"] / 10.0
        # avoid div by 0; TD is always > 0 in the library
        T = np.where(thick > 0, 10.0 ** (-thick / hd), 1.0)
        c = np.array(f["rgb"], dtype=np.float64)
        active = thick > 0
        result[active] = (1.0 - T[active, None]) * c + T[active, None] * result[active]
    return result


def color_at_height(h: float, stack: list[dict], z_starts: list[float]) -> np.ndarray:
    return colors_at_heights(np.array([h], dtype=np.float64), stack, z_starts)[0]


# ---------------------------------------------------------------------------
# Filament library
# ---------------------------------------------------------------------------
def load_filaments() -> list[dict]:
    rows = []
    with open(LIB, newline="") as f:
        for r in csv.DictReader(f):
            if not r["hex"] or not r["td"]:
                continue
            rgb = hex_to_rgb(r["hex"])
            name = f"{r['brand']} {r['line']} {r['color_name']}".replace("  ", " ")
            rows.append(
                {
                    "name": name,
                    "brand": r["brand"],
                    "line": r["line"],
                    "color_name": r["color_name"],
                    "hex": r["hex"].upper() if r["hex"].startswith("#") else "#" + r["hex"].upper(),
                    "rgb": rgb,
                    "td": float(r["td"]),
                    "lum": rec709(np.array(rgb, dtype=np.float64)),
                }
            )
    return rows


# Coat-relevant shortlist. Black is always the base and is added separately.
SHORTLIST_KEYS = {
    # Elegoo (preferred)
    ("Elegoo", "PLA", "Brown"),
    ("Elegoo", "PLA", "Beige"),
    ("Elegoo", "PLA Matte", "Beige"),
    ("Elegoo", "PLA", "Orange"),
    ("Elegoo", "PLA", "Yellow"),
    ("Elegoo", "PLA", "White"),
    ("Elegoo", "PLA Matte", "Matte White"),
    ("Elegoo", "PLA Matte", "Sunshine Yellow"),
    ("Elegoo", "PLA", "Red"),
    # Sunlu warm tones
    ("Sunlu", "PLA+", "Beige"),
    ("Sunlu", "PLA+", "Skin"),
    ("Sunlu", "PLA+", "Burly Wood"),
    ("Sunlu", "PLA+", "Coffee"),
    ("Sunlu", "PLA+", "Gold"),
    ("Sunlu", "PLA+", "Light Gold"),
    ("Sunlu", "PLA", "Red"),
    ("Sunlu", "PLA", "Sunny Orange"),
    ("Sunlu", "PLA", "White"),
    ("Sunlu", "PLA+", "White"),
    ("Sunlu", "PLA Matte", "White"),
    ("Sunlu", "Silk PLA+", "Red Copper"),
    ("Sunlu", "PLA Galaxy", "Star Brown"),
}


def shortlist(all_filaments: list[dict]) -> tuple[dict, list[dict]]:
    black = None
    others = []
    for f in all_filaments:
        key = (f["brand"], f["line"], f["color_name"])
        if key == ("Elegoo", "PLA", "Black"):
            black = f
        elif key in SHORTLIST_KEYS:
            others.append(f)
    if black is None:
        raise RuntimeError("Elegoo PLA Black missing from library")
    return black, others


# ---------------------------------------------------------------------------
# Image / mask helpers
# ---------------------------------------------------------------------------
def keep_largest(mask: np.ndarray) -> np.ndarray:
    lab, n = ndimage.label(mask)
    if n == 0:
        return mask
    counts = np.bincount(lab.ravel())
    counts[0] = 0
    return lab == int(counts.argmax())


def pad_rgba(arr: np.ndarray, top: int, bottom: int, left: int, right: int) -> np.ndarray:
    h, w = arr.shape[:2]
    out = np.zeros((h + top + bottom, w + left + right, 4), dtype=np.uint8)
    out[top : top + h, left : left + w] = arr
    return out


def extend_crown(rgba: np.ndarray, mask: np.ndarray, bump: int, x_lo: int, x_hi: int) -> tuple[np.ndarray, np.ndarray]:
    """Mirror a rounded cap of fur above a photo-clipped crown.

    bump is in pixels. The ellipse sits on the current top edge between x_lo and x_hi.
    """
    h, w = mask.shape
    # Ensure we have headroom
    if bump + 4 > 0:
        rgba = pad_rgba(rgba, bump + 4, 0, 0, 0)
        mask = np.pad(mask, ((bump + 4, 0), (0, 0)), mode="constant", constant_values=False)
        h, w = mask.shape

    top_y = np.full(w, h, dtype=np.int32)
    for x in range(w):
        col = np.flatnonzero(mask[:, x])
        if col.size:
            top_y[x] = int(col[0])

    cx = 0.5 * (x_lo + x_hi)
    a = 0.5 * (x_hi - x_lo)
    if a < 8:
        return rgba, mask
    # Peak of the cap is `bump` pixels above the median top along the flat stretch
    mid = top_y[x_lo : x_hi + 1]
    mid = mid[mid < h]
    y_peak_base = int(np.median(mid)) if mid.size else int(top_y.min())
    cy = y_peak_base  # ellipse center at the current top
    b = float(bump)

    yy, xx = np.indices((h, w))
    # ellipse: ((x-cx)/a)^2 + ((y-cy)/b)^2 <= 1 and y <= cy
    inside_cap = ((xx - cx) / a) ** 2 + ((yy - cy) / max(b, 1)) ** 2 <= 1.0
    cap = inside_cap & (yy <= cy) & (xx >= x_lo) & (xx <= x_hi) & ~mask

    # Mirror colors from existing fur below the old top
    rgba = rgba.copy()
    mask = mask.copy()
    xs, ys = np.where(cap.T)  # doesn't work that way; do per column
    for x in range(max(0, x_lo), min(w, x_hi + 1)):
        col_new = np.flatnonzero(cap[:, x])
        if col_new.size == 0:
            continue
        old_top = int(top_y[x]) if top_y[x] < h else y_peak_base
        # source rows just below the old top
        for y in col_new:
            src = old_top + (old_top - y) - 1
            src = int(np.clip(src, old_top, min(h - 1, old_top + bump + 8)))
            # if source isn't fur, walk down a little
            if not mask[src, x]:
                found = np.flatnonzero(mask[old_top : min(h, old_top + 30), x])
                if found.size == 0:
                    continue
                src = old_top + int(found[0])
            rgba[y, x] = rgba[src, x]
            mask[y, x] = True
    return rgba, mask


def neck_parabola(width: int, pts: np.ndarray) -> np.ndarray:
    A = np.column_stack([pts[:, 0] ** 2, pts[:, 0], np.ones(len(pts))])
    coef, *_ = np.linalg.lstsq(A, pts[:, 1], rcond=None)
    xx = np.arange(width, dtype=np.float64)
    return coef[0] * xx ** 2 + coef[1] * xx + coef[2]


def neck_spline(width: int, pts: np.ndarray, s: float = 8.0) -> np.ndarray:
    order = np.argsort(pts[:, 0])
    pts = pts[order]
    spl = UnivariateSpline(pts[:, 0], pts[:, 1], k=3, s=s)
    xx = np.arange(width, dtype=np.float64)
    y = spl(xx)
    # Clamp extrapolation to end values so the spline cannot explode
    y[xx < pts[0, 0]] = pts[0, 1]
    y[xx > pts[-1, 0]] = pts[-1, 1]
    return y


def build_riri_cutout() -> tuple[np.ndarray, np.ndarray]:
    """Return (rgba cropped loosely, boolean mask) for Riri's head."""
    im = Image.open(WORK / "riri_2_grass_bandana_cutout.png").convert("RGBA")
    arr = pad_rgba(np.asarray(im), 8, 8, 8, 8)
    rgb, alpha = arr[..., :3], arr[..., 3]
    # pads shift coordinates by +8
    p = 8
    h, w = alpha.shape
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    green = (
        (hsv[..., 0] >= 35)
        & (hsv[..., 0] <= 95)
        & (hsv[..., 1] >= 50)
        & (hsv[..., 2] >= 40)
        & (alpha > 40)
    )
    # Control points are in the unpadded image; add pad.
    pts = np.array(
        [
            [150.0 + p, 345.0 + p],
            [275.0 + p, 400.0 + p],
            [435.0 + p, 345.0 + p],
        ]
    )
    y_line = neck_parabola(w, pts)
    yy, _ = np.indices((h, w))
    mask = (alpha > 40) & ~green
    # Keep the rembg silhouette through the ears; apply the neck curve below them.
    ear_keep = 330 + p
    mask = mask & ((yy < ear_keep) | (yy <= y_line[None, :]))
    mask = keep_largest(mask)
    mask = ndimage.binary_fill_holes(mask)
    return arr, mask


def build_finley_cutout() -> tuple[np.ndarray, np.ndarray]:
    """Return (rgba padded, boolean mask) for Finley's head, with a rounded crown."""
    im = Image.open(WORK / "finley_4_car_closeup_cutout.png").convert("RGBA")
    # Pad left/right/top so the clipped crown and left ear have room
    arr = pad_rgba(np.asarray(im), 8, 8, 24, 24)
    p_top, p_left = 8, 24
    rgb, alpha = arr[..., :3], arr[..., 3]
    h, w = alpha.shape
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    # Light-blue / cyan collar only — do NOT key brown fur as red.
    cyan = (
        (hsv[..., 0] >= 80)
        & (hsv[..., 0] <= 110)
        & (hsv[..., 1] >= 40)
        & (hsv[..., 2] >= 80)
        & (alpha > 40)
    )
    pts = np.array(
        [
            [10.0 + p_left, 520.0 + p_top],
            [80.0 + p_left, 600.0 + p_top],
            [180.0 + p_left, 720.0 + p_top],
            [320.0 + p_left, 830.0 + p_top],
            [560.0 + p_left, 870.0 + p_top],
            [780.0 + p_left, 810.0 + p_top],
            [920.0 + p_left, 680.0 + p_top],
            [1000.0 + p_left, 580.0 + p_top],
            [1040.0 + p_left, 520.0 + p_top],
        ]
    )
    y_line = neck_spline(w, pts, s=8.0)
    yy, _ = np.indices((h, w))
    mask = (alpha > 40) & ~cyan
    ear_keep = 560 + p_top
    mask = mask & ((yy < ear_keep) | (yy <= y_line[None, :]))
    mask = keep_largest(mask)
    mask = ndimage.binary_fill_holes(mask)
    # Do not invent a crown cap: the photo clips the top of the head, and a
    # mirrored bump reads as a pasted-on hat. Outline smoothing will slightly
    # round the flat photo edge.
    return arr, mask


def smooth_mask_and_polygon(
    rgba: np.ndarray,
    mask: np.ndarray,
    px_per_mm: float,
) -> tuple[np.ndarray, np.ndarray, Polygon, np.ndarray]:
    """Smooth the silhouette, crop to a tight bbox, return rgba, mask, polygon (mm), and mm-per-pixel later from caller.

    The polygon is in millimetres with origin at the *bottom-left* of the cropped raster,
    but we first work in pixel space and convert after cropping.
    """
    # Morphology in mm
    close_r = max(1, int(round(0.30 * px_per_mm)))
    open_r = max(1, int(round(0.40 * px_per_mm)))
    blur_s = max(0.6, 0.35 * px_per_mm)

    m = mask.astype(bool)
    if close_r:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * close_r + 1, 2 * close_r + 1))
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, k).astype(bool)
    if open_r:
        k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * open_r + 1, 2 * open_r + 1))
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, k).astype(bool)
    m = keep_largest(m)
    m = ndimage.binary_fill_holes(m)

    # Gaussian rounding of the outline, then re-threshold
    blur = ndimage.gaussian_filter(m.astype(np.float64), sigma=blur_s)
    m = blur >= 0.5
    m = keep_largest(m)
    m = ndimage.binary_fill_holes(m)

    # Tight crop with a 2 px margin so the outline isn't on the array edge
    ys, xs = np.where(m)
    pad = 2
    y0, y1 = max(0, int(ys.min()) - pad), min(m.shape[0], int(ys.max()) + 1 + pad)
    x0, x1 = max(0, int(xs.min()) - pad), min(m.shape[1], int(xs.max()) + 1 + pad)
    m_c = m[y0:y1, x0:x1]
    rgba_c = rgba[y0:y1, x0:x1].copy()
    # Zero rgba outside the mask so any later bilinear sample is clean
    rgba_c[~m_c] = 0

    # Contour in pixel coordinates (row, col) with sub-pixel positions, origin top-left
    from skimage import measure

    contours = measure.find_contours(m_c.astype(np.float64), 0.5)
    if not contours:
        raise RuntimeError("no contour")
    contours = sorted(contours, key=len, reverse=True)
    # (row, col) -> (x, y_from_top)
    cnt = contours[0]
    # Drop other contours; mask should be a single component

    h, w = m_c.shape
    # polygon in pixel space, y-down
    coords_px = [(float(c), float(r)) for r, c in cnt]
    poly_px = Polygon(coords_px)
    if not poly_px.is_valid:
        poly_px = poly_px.buffer(0)
    if isinstance(poly_px, MultiPolygon):
        poly_px = max(poly_px.geoms, key=lambda g: g.area)
    # Min-width cleanup in pixel units (0.4 mm open / 0.3 mm close already done;
    # a light shapely open/close in mm happens after we know the final scale.)
    return rgba_c, m_c, poly_px, np.array([x0, y0, x1, y1])


def finalize_polygon_mm(poly_px: Polygon, height_px: int, px_per_mm: float) -> Polygon:
    """Convert a y-down pixel polygon to y-up millimetres, then smooth in mm."""
    def to_mm(coords):
        out = []
        for x, y in coords:
            out.append((x / px_per_mm, (height_px - 1 - y) / px_per_mm))
        return out

    ext = to_mm(list(poly_px.exterior.coords))
    poly = Polygon(ext)
    if not poly.is_valid:
        poly = poly.buffer(0)
    if isinstance(poly, MultiPolygon):
        poly = max(poly.geoms, key=lambda g: g.area)
    # Light close then open in mm: drop hair-thin spikes, keep ear character
    poly = poly.buffer(0.25).buffer(-0.25)
    poly = poly.buffer(-0.40).buffer(0.40)
    if isinstance(poly, MultiPolygon):
        poly = max(poly.geoms, key=lambda g: g.area)
    if not poly.is_valid:
        poly = poly.buffer(0)
    # Mild simplification — keep ~0.12 mm chords so walls stay smooth but light
    poly = poly.simplify(0.12, preserve_topology=True)
    if not poly.is_valid:
        poly = poly.buffer(0)
    if isinstance(poly, MultiPolygon):
        poly = max(poly.geoms, key=lambda g: g.area)
    if poly.area <= 0:
        raise RuntimeError("polygon collapsed during smoothing")
    return poly


def rasterize_mask(poly: Polygon, nx: int, ny: int, width_mm: float, height_mm: float) -> np.ndarray:
    xs = np.linspace(0.0, width_mm, nx)
    ys = np.linspace(0.0, height_mm, ny)  # row 0 = Y=0 = bottom
    xx, yy = np.meshgrid(xs, ys)
    return contains_xy(poly, xx, yy)



# ---------------------------------------------------------------------------
# Color-stack optimizer
# ---------------------------------------------------------------------------
def brand_penalty(stack: list[dict]) -> float:
    """Small Delta-E penalty so Elegoo wins when close; silk/galaxy slightly discouraged."""
    p = 0.0
    for f in stack:
        if f["brand"] != "Elegoo":
            p += 0.35
        line = f["line"].lower()
        if "silk" in line or "galaxy" in line:
            p += 0.6
    return p


def max_useful_layers(td: float, t_cutoff: float = 0.025) -> int:
    """Layers of this filament after which the residual transmission is tiny."""
    hd = td / 10.0
    n = math.ceil((-math.log10(t_cutoff)) * hd / LAYER_MM)
    return int(max(3, n))


def splits_ok(stack: list[dict], counts: tuple[int, ...]) -> bool:
    """Reject splits that waste opaque mid-layers or starve the top color."""
    if counts[-1] < 3:
        return False
    for f, n in zip(stack[1:], counts):
        if n > max_useful_layers(f["td"]) + 1:
            return False
    return True


def gap_penalty(lut_lum: np.ndarray, lum_samples: np.ndarray) -> float:
    """Penalize large luminance jumps that many coat pixels fall into."""
    p = 0.0
    for i in range(len(lut_lum) - 1):
        lo, hi = float(lut_lum[i]), float(lut_lum[i + 1])
        gap = hi - lo
        if gap < 8:
            continue
        frac = float(np.mean((lum_samples > lo + 2) & (lum_samples < hi - 2)))
        p += frac * ((gap - 8) / 6.0)
    return p


def unused_layer_penalty(lut_lum: np.ndarray) -> float:
    d = np.diff(lut_lum)
    return 0.45 * float(np.sum(d < 1.5))


def evaluate_stack(
    stack: list[dict],
    z_starts: list[float],
    n_relief: int,
    lum_samples: np.ndarray,
    lab_tgt: np.ndarray,
) -> tuple[float, float, np.ndarray, np.ndarray]:
    zs = BASE_MM + np.arange(n_relief + 1, dtype=np.float64) * LAYER_MM
    lut_rgb = colors_at_heights(zs, stack, z_starts)
    lut_lum = rec709(lut_rgb)
    # Closest luminance (HueForge heightmap-from-brightness)
    idx = np.argmin(np.abs(lum_samples[:, None] - lut_lum[None, :]), axis=1)
    lab_lut = srgb_to_lab(lut_rgb)
    de = float(delta_e76(lab_lut[idx], lab_tgt).mean())
    score = de + brand_penalty(stack) + gap_penalty(lut_lum, lum_samples) + unused_layer_penalty(lut_lum)
    return score, de, zs, lut_rgb


def iter_splits(n_relief: int, n_upper: int):
    """Yield layer counts for the filaments after the base, summing to n_relief.

    n_upper is the number of filaments that start at or above BASE_MM (all but the base).
    First of those always starts at BASE_MM. Each filament gets at least 1 layer
    (except we allow the last to receive the remainder, still >= 1).
    """
    if n_upper == 1:
        yield (n_relief,)
        return
    # compositions of n_relief into n_upper positive integers
    # recursive
    def rec(remaining, k):
        if k == 1:
            if remaining >= 1:
                yield (remaining,)
            return
        # leave at least 1 layer for each later filament
        for i in range(1, remaining - (k - 1) + 1):
            for rest in rec(remaining - i, k - 1):
                yield (i,) + rest

    yield from rec(n_relief, n_upper)


def counts_to_zstarts(counts: tuple[int, ...]) -> list[float]:
    # base filament at 0; first upper at BASE_MM; then accumulate
    z = [0.0, BASE_MM]
    acc = 0
    for c in counts[:-1]:
        acc += c
        z.append(BASE_MM + acc * LAYER_MM)
    return z


def optimize_stack(
    black: dict,
    others: list[dict],
    rgb_img: np.ndarray,
    mask: np.ndarray,
    max_colors: int = 4,
    n_samples: int = 12000,
) -> dict:
    """Search up to 4-color stacks (black + 2 or 3 coat colors, dark-to-light)."""
    ys, xs = np.where(mask)
    rgb_pix = rgb_img[ys, xs].astype(np.float64)
    if len(rgb_pix) > n_samples:
        rng = np.random.default_rng(42)
        pick = rng.choice(len(rgb_pix), size=n_samples, replace=False)
        rgb_pix = rgb_pix[pick]
    # Soft percentile stretch is applied to the *heightmap*, not the Lab target:
    # the Lab target is the true coat color. Height is assigned from stretched lum.
    lum_raw = rec709(rgb_pix)
    # Use the same stretch we'll use on the full image, computed from these samples
    lo, hi = np.percentile(lum_raw, [1.0, 99.5])
    if hi - lo < 8:
        lo, hi = 0.0, 255.0
    lum_top = 240.0  # headroom so coat highlights don't force a white filament
    lum_s = np.clip((lum_raw - lo) / (hi - lo) * lum_top, 0.0, 255.0)
    lab_tgt = srgb_to_lab(rgb_pix)

    # Sort others by luminance (dark -> light)
    others = sorted(others, key=lambda f: (f["lum"], f["name"]))

    candidates = []  # (score, de, stack, z_starts, n_relief, counts)
    n_combos = 0
    for n_upper in (2, 3):  # total colors 3 or 4
        for combo in combinations(others, n_upper):
            # already sorted by lum since others is sorted and combinations preserves order
            stack = [black, *combo]
            # skip if two consecutive colors are nearly identical
            lums = [f["lum"] for f in stack]
            if any(abs(lums[i + 1] - lums[i]) < 12.0 for i in range(len(lums) - 1)):
                continue
            n_combos += 1
            # Stage 1: even-ish split at mid relief, then we'll refine top hits
            for n_relief in (18,):
                # a few representative splits, not all, in stage 1
                splits = [c for c in iter_splits(n_relief, n_upper) if splits_ok(stack, c)]
                if not splits:
                    continue
                if len(splits) > 16:
                    idxs = set([0, len(splits) // 5, 2 * len(splits) // 5,
                                3 * len(splits) // 5, 4 * len(splits) // 5, len(splits) - 1])
                    even = max(1, n_relief // n_upper)
                    target = tuple([even] * (n_upper - 1) + [n_relief - even * (n_upper - 1)])
                    for i, s in enumerate(splits):
                        if s == target or (s[-1] >= 4 and s[-1] == max(s)):
                            idxs.add(i)
                    splits = [splits[i] for i in sorted(set(i for i in idxs if 0 <= i < len(splits)))]
                for counts in splits:
                    z_starts = counts_to_zstarts(counts)
                    if not splits_ok(stack, counts):
                        continue
                    score, de, *_ = evaluate_stack(stack, z_starts, n_relief, lum_s, lab_tgt)
                    candidates.append((score, de, stack, z_starts, n_relief, counts))

    candidates.sort(key=lambda t: t[0])
    print(f"  stage1 evaluated {len(candidates)} (from {n_combos} combos); top 8:")
    for row in candidates[:8]:
        score, de, stack, z_starts, n_relief, counts = row
        names = " > ".join(f["color_name"] for f in stack)
        print(f"    dE={de:.2f} score={score:.2f}  {names}  relief={n_relief} counts={counts}")

    # Stage 2: for top 20 unique stacks, full split + relief search
    seen = set()
    top_stacks = []
    for row in candidates:
        key = tuple(f["name"] for f in row[2])
        if key in seen:
            continue
        seen.add(key)
        top_stacks.append(row[2])
        if len(top_stacks) >= 20:
            break

    refined = []
    for stack in top_stacks:
        n_upper = len(stack) - 1
        for n_relief in N_RELIEF_CHOICES:
            for counts in iter_splits(n_relief, n_upper):
                if not splits_ok(stack, counts):
                    continue
                z_starts = counts_to_zstarts(counts)
                score, de, *_ = evaluate_stack(stack, z_starts, n_relief, lum_s, lab_tgt)
                refined.append((score, de, stack, z_starts, n_relief, counts))
    refined.sort(key=lambda t: t[0])
    best = refined[0]
    score, de, stack, z_starts, n_relief, counts = best
    print(f"  BEST  dE={de:.2f} score={score:.2f}  "
          + " > ".join(f['name'] for f in stack)
          + f"  relief={n_relief} counts={counts} z={z_starts}")

    # Stretch parameters to reuse on the full image
    return {
        "stack": stack,
        "z_starts": z_starts,
        "n_relief": n_relief,
        "counts": counts,
        "de": de,
        "score": score,
        "lum_lo": float(lo),
        "lum_hi": float(hi),
        "lum_top": float(lum_top),
        "all_top": refined[:8],
    }


def evaluate_existing(plan: dict, rgb_img: np.ndarray, mask: np.ndarray, n_samples: int = 12000) -> float:
    ys, xs = np.where(mask)
    rgb_pix = rgb_img[ys, xs].astype(np.float64)
    if len(rgb_pix) > n_samples:
        rng = np.random.default_rng(42)
        pick = rng.choice(len(rgb_pix), size=n_samples, replace=False)
        rgb_pix = rgb_pix[pick]
    lum_raw = rec709(rgb_pix)
    lo, hi = plan["lum_lo"], plan["lum_hi"]
    lum_top = plan.get("lum_top", 255.0)
    lum_s = np.clip((lum_raw - lo) / (hi - lo) * lum_top, 0.0, 255.0)
    lab_tgt = srgb_to_lab(rgb_pix)
    _score, de, *_ = evaluate_stack(plan["stack"], plan["z_starts"], plan["n_relief"], lum_s, lab_tgt)
    return de


# ---------------------------------------------------------------------------
# Heightmap
# ---------------------------------------------------------------------------
def make_heightmap(
    rgb_img: np.ndarray,
    mask: np.ndarray,
    plan: dict,
    nx: int,
    ny: int,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Resize rgb+mask to (ny, nx) in image orientation (row 0 = top).

    Returns idx (image-top), heights_mesh (row 0 = bottom), zs, lut_rgb, lut_lum.
    """
    h, w = mask.shape
    # LANCZOS resize of RGB, mask as bilinear then threshold
    im = Image.fromarray(rgb_img, mode="RGB").resize((nx, ny), Image.Resampling.LANCZOS)
    m = Image.fromarray((mask.astype(np.uint8) * 255)).resize((nx, ny), Image.Resampling.BILINEAR)
    rgb = np.asarray(im, dtype=np.float64)
    msk = np.asarray(m) >= 128
    lum = rec709(rgb)
    lo, hi = plan["lum_lo"], plan["lum_hi"]
    lum_top = plan.get("lum_top", 255.0)
    lum = np.clip((lum - lo) / (hi - lo) * lum_top, 0.0, 255.0)
    # Mild unsharp so eyes/nose/curls stay crisp after resize
    lum8 = np.clip(np.round(lum), 0, 255).astype(np.uint8)
    lum8 = np.asarray(
        Image.fromarray(lum8, mode="L").filter(
            ImageFilter.UnsharpMask(radius=1.2, percent=50, threshold=2)
        ),
        dtype=np.float64,
    )
    lum = np.where(msk, lum8, 0.0)

    n_relief = plan["n_relief"]
    zs = BASE_MM + np.arange(n_relief + 1, dtype=np.float64) * LAYER_MM
    lut_rgb = colors_at_heights(zs, plan["stack"], plan["z_starts"])
    lut_lum = rec709(lut_rgb)
    d = np.abs(lum[..., None] - lut_lum[None, None, :])
    idx = np.argmin(d, axis=-1).astype(np.int32)
    idx = np.where(msk, idx, 0)

    idx_mesh = np.flipud(idx)
    heights = BASE_MM + idx_mesh.astype(np.float64) * LAYER_MM
    return idx, heights, zs, lut_rgb, lut_lum


# ---------------------------------------------------------------------------
# Mesh
# ---------------------------------------------------------------------------
class _VertexMap:
    def __init__(self, ndigits=9):
        self.ndigits = ndigits
        self.xy_to_id = {}
        self.verts = []

    def add(self, x, y, z):
        key = (round(float(x), self.ndigits), round(float(y), self.ndigits))
        idx = self.xy_to_id.get(key)
        if idx is not None:
            return idx
        idx = len(self.verts)
        self.verts.append((float(x), float(y), float(z)))
        self.xy_to_id[key] = idx
        return idx


def _fan_faces(ids):
    if len(ids) < 3:
        return []
    faces = []
    a = ids[0]
    for k in range(1, len(ids) - 1):
        faces.append((a, ids[k], ids[k + 1]))
    return faces


def _boundary_loop(top_faces):
    from collections import defaultdict

    top_faces = np.asarray(top_faces, dtype=np.int64)
    edge_count = defaultdict(int)
    for a, b, c in top_faces:
        a, b, c = int(a), int(b), int(c)
        for u, v in ((a, b), (b, c), (c, a)):
            key = (u, v) if u < v else (v, u)
            edge_count[key] += 1
    adj = defaultdict(list)
    for (u, v), cnt in edge_count.items():
        if cnt == 1:
            adj[u].append(v)
            adj[v].append(u)
        elif cnt != 2:
            raise RuntimeError(f"non-manifold top edge {(u, v)} count={cnt}")
    if not adj:
        raise RuntimeError("top surface has no boundary")
    bad = [vid for vid, nbrs in adj.items() if len(nbrs) != 2]
    if bad:
        raise RuntimeError(f"{len(bad)} boundary vertices are not degree 2; e.g. {bad[:8]}")
    start = next(iter(adj))
    loop = [start]
    prev = None
    cur = start
    while True:
        n0, n1 = adj[cur]
        nxt = n1 if n0 == prev else n0
        if nxt == start:
            break
        loop.append(nxt)
        prev, cur = cur, nxt
        if len(loop) > len(adj) + 1:
            raise RuntimeError("boundary walk ran away")
    if len(loop) != len(adj):
        raise RuntimeError(f"boundary walk covered {len(loop)} of {len(adj)} boundary verts")
    return loop


def bilinear_height(x, y, xs, ys, heights):
    j = int(np.searchsorted(xs, x) - 1)
    i = int(np.searchsorted(ys, y) - 1)
    j = max(0, min(j, len(xs) - 2))
    i = max(0, min(i, len(ys) - 2))
    x0, x1 = xs[j], xs[j + 1]
    y0, y1 = ys[i], ys[i + 1]
    tx = 0.0 if x1 == x0 else (x - x0) / (x1 - x0)
    ty = 0.0 if y1 == y0 else (y - y0) / (y1 - y0)
    h00 = heights[i, j]
    h10 = heights[i, j + 1]
    h01 = heights[i + 1, j]
    h11 = heights[i + 1, j + 1]
    return (
        h00 * (1.0 - tx) * (1.0 - ty)
        + h10 * tx * (1.0 - ty)
        + h01 * (1.0 - tx) * ty
        + h11 * tx * ty
    )


def build_mesh(heights: np.ndarray, inside: np.ndarray, poly: Polygon,
               width_mm: float, height_mm: float):
    """heights/inside: (ny, nx) with row 0 at Y=0 (image bottom). Vertical walls, flat back."""
    ny, nx = heights.shape
    xs = np.linspace(0.0, width_mm, nx, dtype=np.float64)
    ys = np.linspace(0.0, height_mm, ny, dtype=np.float64)

    vmap = _VertexMap()
    grid_id = np.full((ny, nx), -1, dtype=np.int64)
    ir, ic = np.nonzero(inside)
    for r, c in zip(ir.tolist(), ic.tolist()):
        grid_id[r, c] = vmap.add(xs[c], ys[r], heights[r, c])

    fully = inside[:-1, :-1] & inside[:-1, 1:] & inside[1:, :-1] & inside[1:, 1:]
    rs, cs = np.nonzero(fully)
    top_faces = []
    if rs.size:
        v00 = grid_id[rs, cs]
        v10 = grid_id[rs, cs + 1]
        v01 = grid_id[rs + 1, cs]
        v11 = grid_id[rs + 1, cs + 1]
        top_faces = np.column_stack([
            np.column_stack([v00, v10, v11]),
            np.column_stack([v00, v11, v01]),
        ]).reshape(-1, 3).tolist()

    # Boundary cells: not fully inside, but the cell may overlap the polygon
    near = ndimage.binary_dilation(inside, iterations=2)
    any_near = near[:-1, :-1] | near[:-1, 1:] | near[1:, :-1] | near[1:, 1:]
    clip_r, clip_c = np.nonzero(any_near & ~fully)

    # Ensure every outline sample exists as a top vertex
    for x, y in poly.exterior.coords[:-1]:
        vmap.add(x, y, bilinear_height(x, y, xs, ys, heights))

    for r, c in zip(clip_r.tolist(), clip_c.tolist()):
        x0, x1 = float(xs[c]), float(xs[c + 1])
        y0, y1 = float(ys[r]), float(ys[r + 1])
        cell = shapely_box(x0, y0, x1, y1)
        inter = cell.intersection(poly)
        if inter.is_empty or getattr(inter, "area", 0.0) <= 1e-16:
            continue
        geoms = []
        if inter.geom_type == "Polygon":
            geoms = [inter]
        elif inter.geom_type == "MultiPolygon":
            geoms = list(inter.geoms)
        elif inter.geom_type == "GeometryCollection":
            geoms = [g for g in inter.geoms if g.geom_type in ("Polygon", "MultiPolygon")]
            flat = []
            for g in geoms:
                if g.geom_type == "MultiPolygon":
                    flat.extend(g.geoms)
                else:
                    flat.append(g)
            geoms = flat
        else:
            continue
        for g in geoms:
            coords = list(g.exterior.coords)
            if len(coords) >= 2 and coords[0] == coords[-1]:
                coords = coords[:-1]
            ids = [vmap.add(x, y, bilinear_height(x, y, xs, ys, heights)) for x, y in coords]
            dedup = [ids[0]]
            for vid in ids[1:]:
                if vid != dedup[-1]:
                    dedup.append(vid)
            if len(dedup) >= 3 and dedup[0] == dedup[-1]:
                dedup = dedup[:-1]
            if len(dedup) < 3:
                continue
            top_faces.extend(_fan_faces(dedup))

    top_faces = np.asarray(top_faces, dtype=np.int64)
    pts = np.asarray(vmap.verts, dtype=np.float64)
    a, b, c = pts[top_faces[:, 0]], pts[top_faces[:, 1]], pts[top_faces[:, 2]]
    signed = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    flip = signed < 0
    if np.any(flip):
        top_faces = top_faces.copy()
        top_faces[flip] = top_faces[flip][:, [0, 2, 1]]
    # Drop zero-area
    keep = np.abs(signed) > 1e-16
    # signed was computed before flip copy; recompute
    a, b, c = pts[top_faces[:, 0]], pts[top_faces[:, 1]], pts[top_faces[:, 2]]
    signed = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    keep = np.abs(signed) > 1e-16
    top_faces = top_faces[keep]
    loop = _boundary_loop(top_faces)

    top_verts = np.asarray(vmap.verts, dtype=np.float64)
    n_top = len(top_verts)
    # Bottom vertices: same XY, Z=0, 1:1 with top (needed for a concave-safe bottom)
    bot_verts = top_verts.copy()
    bot_verts[:, 2] = 0.0
    vertices = np.vstack([top_verts, bot_verts])

    # Bottom faces: same triangles, reversed winding, offset by n_top
    bottom_faces = top_faces[:, [0, 2, 1]] + n_top

    # Side walls along the boundary loop (CCW in XY)
    # Confirm CCW and reverse if needed
    lx = top_verts[loop, 0]
    ly = top_verts[loop, 1]
    area2 = np.dot(lx, np.roll(ly, -1)) - np.dot(ly, np.roll(lx, -1))
    if area2 < 0:
        loop = loop[::-1]

    n_b = len(loop)
    i = np.arange(n_b)
    j = (i + 1) % n_b
    t0 = np.asarray(loop, dtype=np.int64)[i]
    t1 = np.asarray(loop, dtype=np.int64)[j]
    b0, b1 = t0 + n_top, t1 + n_top
    side_faces = np.vstack([
        np.column_stack([t0, b0, b1]),
        np.column_stack([t0, b1, t1]),
    ])
    faces = np.vstack([top_faces, side_faces, bottom_faces]).astype(np.int64)
    return vertices, faces, {
        "top_tris": int(len(top_faces)),
        "side_tris": int(len(side_faces)),
        "bottom_tris": int(len(bottom_faces)),
        "boundary_verts": n_b,
        "n_top_verts": n_top,
    }


def write_binary_stl(path: Path, vertices: np.ndarray, faces: np.ndarray, header: str) -> None:
    v = vertices[faces].astype(np.float32, copy=False)
    n = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
    norm = np.linalg.norm(n, axis=1, keepdims=True)
    n = np.divide(n, np.where(norm == 0, 1.0, norm))
    dtype = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("attr", "<u2")])
    data = np.empty(len(faces), dtype=dtype)
    data["n"] = n.astype(np.float32)
    data["v"] = v
    data["attr"] = 0
    hdr = header.encode("ascii", errors="replace") + b" " * 80
    with open(path, "wb") as f:
        f.write(hdr[:80])
        f.write(struct.pack("<I", len(faces)))
        f.write(data.tobytes())


# ---------------------------------------------------------------------------
# Outputs
# ---------------------------------------------------------------------------
def write_swaps(
    path: Path,
    dog: str,
    source_name: str,
    why: str,
    width_mm: float,
    height_mm: float,
    z_max: float,
    n_relief: int,
    plan: dict,
    nx: int,
    ny: int,
    dx: float,
    dy: float,
    zs: np.ndarray,
    lums: np.ndarray,
    stl_bytes: int,
    n_tris: int,
    de: float,
    extents,
    watertight: bool,
    is_volume: bool,
) -> None:
    stack = plan["stack"]
    z_starts = plan["z_starts"]
    counts = plan["counts"]
    lines = []
    a = lines.append
    a("HueForge-style filament swap plan")
    a(f"Magnet: {dog} face cutout (test print)")
    a(f"Source photo: {source_name}")
    a(f"Why this photo: {why}")
    a("")
    a("DIMENSIONS")
    a(f"  X (width):   {width_mm:.3f} mm")
    a(f"  Y (height):  {height_mm:.3f} mm")
    a(f"  Z (total):   {z_max:.2f} mm")
    a(f"  Base:        {BASE_MM:.2f} mm  ({N_BASE_LAYERS} x {BASE_LAYER_MM:.2f} mm, solid {stack[0]['name']})")
    a(f"  Max relief:  {n_relief * LAYER_MM:.2f} mm  ({n_relief} x {LAYER_MM:.2f} mm above the base)")
    a(f"  Mesh:        {nx} x {ny} vertices, {dx:.4f} x {dy:.4f} mm/vertex")
    a(f"  STL:         magnet.stl, binary, {n_tris:,} triangles, {stl_bytes / (1024*1024):.1f} MB")
    a(f"  Extents:     {extents[0]:.3f} x {extents[1]:.3f} x {extents[2]:.3f} mm")
    a(f"  Watertight:  {watertight}    is_volume: {is_volume}")
    a("  Outline follows the dog's silhouette, cut through the full thickness")
    a("  with clean vertical walls and a flat back for gluing a magnet.")
    a("")
    a("LAYER SCHEME (height range modifier in the slicer)")
    a(f"  Z = 0.00 to {BASE_MM:.2f} mm : {BASE_LAYER_MM:.2f} mm layers  (layers 1-{N_BASE_LAYERS})")
    a(f"  Z = {BASE_MM:.2f} mm to end  : {LAYER_MM:.2f} mm layers  (layer {N_BASE_LAYERS + 1} onward)")
    a(f"  All swaps land on {BASE_MM:.2f} + n*{LAYER_MM:.2f} mm, i.e. real layer boundaries.")
    a("")
    a(f"  Layer 1 ends at {BASE_LAYER_MM:.2f} mm")
    a(f"  Layer 2 ends at {2*BASE_LAYER_MM:.2f} mm")
    a(f"  Layer 3 ends at {3*BASE_LAYER_MM:.2f} mm")
    a(f"  Layer 4 ends at {BASE_MM:.2f} mm")
    a(f"  Layer 5 starts at {BASE_MM:.2f} mm and ends at {BASE_MM + LAYER_MM:.2f} mm")
    a(f"  Layer k (k >= 5) starts at {BASE_MM:.2f} + (k-5)*{LAYER_MM:.2f} mm")
    a("")
    a(f"FILAMENT STACK (bottom to top, print face-up, {len(stack)} filaments, max 4)")
    a(f"  Color-match: mean CIE Lab Delta-E 76 = {de:.2f} over the dog mask")
    a("  (front-lit Beer-Lambert model, height assigned by luminance).")
    a("")
    a("  Filament                            Hex      TD    Start Z    Start layer")
    a("  ----------------------------------- -------- ----- ---------- -----------")
    last_layer = layer_number_at_start_z(z_max) - 1
    for i, f in enumerate(stack):
        z = z_starts[i]
        layer = layer_number_at_start_z(z)
        if i == 0:
            note = f"Solid base, {BASE_LAYER_MM:.2f} mm layers. Do not swap yet."
        elif i == len(stack) - 1:
            n_lay = counts[i - 1]
            note = f"{n_lay} layers ({n_lay * LAYER_MM:.2f} mm), through Z={z_max:.2f} mm."
        else:
            n_lay = counts[i - 1]
            note = f"{n_lay} layers ({n_lay * LAYER_MM:.2f} mm)."
        a(f"  {f['name']:<35} {f['hex']:<8} {f['td']:<5} {z:>6.2f} mm   layer {layer:<3}  {note}")
    a("")
    a("SLICER COLOR CHANGES")
    a(f"  Start the print with {stack[0]['name']}.")
    for i, f in enumerate(stack[1:], start=1):
        z = z_starts[i]
        layer = layer_number_at_start_z(z)
        extra = ""
        if i == 1:
            extra = f", after the {BASE_MM:.2f} mm base"
        a(f"  At layer {layer}  (Z = {z:.2f} mm{extra}) : swap to {f['name']}.")
    a(f"  Finish at layer {last_layer} (Z = {z_max:.2f} mm).")
    a("")
    a("  In OrcaSlicer / Bambu / PrusaSlicer, a color change at layer N means")
    a("  the new filament is used starting WITH that layer (the tool change")
    a("  happens after the previous layer finishes). Set the height-range")
    a(f"  modifier first so layers 1-{N_BASE_LAYERS} are {BASE_LAYER_MM:.2f} mm and layer {N_BASE_LAYERS+1}+ are {LAYER_MM:.2f} mm,")
    a("  otherwise the layer numbers above will not match.")
    a("")
    a("PRINT SETTINGS (recommended)")
    a("  Print face-up, flat back on the bed. No supports.")
    a("  100% infill (solid) — HueForge color depends on solid layers.")
    a(f"  {LAYER_MM:.2f} mm layer height above the base (see height range modifier).")
    a("  0.4 mm nozzle is fine; a 0.2 mm nozzle will hold finer fur texture.")
    a("  A small brim or inner brim can help a magnet-sized part stay down.")
    a("  After printing, glue a disc magnet to the flat back.")
    a("")
    a("PREDICTED LUMINANCE AT EACH HEIGHT")
    a("  (front-lit model, HD = TD/10, T = 10^(-d/HD))")
    a("  Z mm    After layer   Predicted lum   Predicted RGB")
    lut_rgb = colors_at_heights(zs, stack, z_starts)
    for z, L, rgb in zip(zs, lums, lut_rgb):
        after = N_BASE_LAYERS + int(round((z - BASE_MM) / LAYER_MM))
        r, g, b = [int(round(c)) for c in rgb]
        a(f"  {z:5.2f}   {after:3d}            {L:6.1f}          ({r:3d},{g:3d},{b:3d})")
    a("")
    a("NOTES / CAVEATS")
    a("  - TD values are published starting points and vary by spool/batch.")
    a("    If midtones print too dark or too light, move a swap by one or two")
    a("    0.08 mm layers and reprint this small test magnet.")
    a("  - Front-lit hiding is much shorter than backlit TD (about TD/10).")
    a("  - Height is assigned from luminance, so hue is only as good as the")
    a("    chosen stack. Pink tongue (Finley) and very cool shadow tones will")
    a("    snap to the nearest brown/tan/cream step.")
    a("  - This STL was generated in Python (HueForge itself is not installed).")
    a("    The color preview is a model, not a photograph of a real print.")
    a("")
    path.write_text("\n".join(lines) + "\n")


def save_heightmap(path: Path, idx: np.ndarray, mask_img: np.ndarray, n_relief: int) -> None:
    """Upright 8-bit heightmap, white = tallest, transparent outside the cutout."""
    vis = (idx.astype(np.float64) / max(n_relief, 1) * 255.0).clip(0, 255).astype(np.uint8)
    # mask_img is at the same orientation as idx (row 0 = top), possibly different size
    m = Image.fromarray((mask_img.astype(np.uint8) * 255)).resize(
        (idx.shape[1], idx.shape[0]), Image.Resampling.BILINEAR
    )
    alpha = np.asarray(m)
    rgba = np.dstack([vis, vis, vis, alpha])
    Image.fromarray(rgba, mode="RGBA").save(path, optimize=True)


def save_preview(path: Path, idx: np.ndarray, lut_rgb: np.ndarray, poly: Polygon,
                 width_mm: float, height_mm: float, scale: int = 3) -> Image.Image:
    """Simulated print colors, transparent outside the cutout. Returns the upright RGBA image."""
    prev = lut_rgb[idx].clip(0, 255).astype(np.uint8)
    ny, nx = idx.shape
    prev_im = Image.fromarray(prev, mode="RGB")
    prev_im = prev_im.resize((nx * scale, ny * scale), Image.Resampling.NEAREST)
    pw, ph = prev_im.size
    xs_p = (np.arange(pw) + 0.5) / pw * width_mm
    ys_top = (np.arange(ph) + 0.5) / ph * height_mm  # image row 0 is the top
    xx_p, yy_top = np.meshgrid(xs_p, ys_top)
    yy_p = height_mm - yy_top
    inside = contains_xy(poly, xx_p, yy_p)
    # Antialiased edge: distance-ish via a slight blur of the mask
    m = inside.astype(np.float64)
    m = ndimage.gaussian_filter(m, sigma=0.7)
    alpha = np.clip(m * 255.0, 0, 255).astype(np.uint8)
    rgba = np.asarray(prev_im.convert("RGBA")).copy()
    rgba[..., 3] = alpha
    im = Image.fromarray(rgba, mode="RGBA")
    im.save(path, optimize=True)
    return im


def composite_on(bg_color, im: Image.Image) -> Image.Image:
    bg = Image.new("RGBA", im.size, bg_color)
    return Image.alpha_composite(bg, im)


def write_compare(path: Path, cards: list[dict]) -> None:
    """Side-by-side original crop vs predicted print, one row per dog."""
    # cards: name, orig (RGBA), preview (RGBA)
    bg_color = (28, 26, 24, 255)
    label_color = (236, 230, 220, 255)
    caption_color = (180, 172, 160, 255)
    tile_bg = (18, 17, 16, 255)

    # Normalize each pair to the same height
    row_h = 820
    gap = 28
    label_h = 70
    caption_h = 90
    margin = 48
    n_rows = len(cards)

    # Scale each image to row_h (fit), keep aspect
    def fit(im, h):
        w = int(round(im.width * (h / im.height)))
        return im.resize((w, h), Image.Resampling.LANCZOS)

    prepared = []
    max_pair_w = 0
    for c in cards:
        o = fit(c["orig"], row_h)
        p = fit(c["preview"], row_h)
        prepared.append((c, o, p))
        max_pair_w = max(max_pair_w, o.width + gap + p.width)

    W = margin * 2 + max_pair_w
    H = margin + n_rows * (label_h + row_h + caption_h) + margin + 20
    canvas = Image.new("RGBA", (W, H), bg_color)
    draw = ImageDraw.Draw(canvas)
    try:
        font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 36)
        font_sub = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
        font_cap = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 18)
    except Exception:
        font_title = font_sub = font_cap = ImageFont.load_default()

    y = margin
    for (c, o, p) in prepared:
        draw.text((margin, y), c["name"], font=font_title, fill=label_color)
        y += label_h
        # center the pair
        pair_w = o.width + gap + p.width
        x = margin + (max_pair_w - pair_w) // 2
        # dark tiles behind
        for im, xx, tag in ((o, x, "Original crop"), (p, x + o.width + gap, "Predicted print")):
            tile = Image.new("RGBA", (im.width, im.height), tile_bg)
            canvas.paste(tile, (xx, y))
            canvas.paste(im, (xx, y), im)
            draw.text((xx, y + im.height + 8), tag, font=font_sub, fill=caption_color)
        # caption under the row
        cap = c.get("caption", "")
        if cap:
            draw.text((margin, y + row_h + 40), cap, font=font_cap, fill=caption_color)
        y += row_h + caption_h

    canvas.convert("RGB").save(path, quality=95, optimize=True)
    print(f"Wrote {path} ({canvas.size})")


# ---------------------------------------------------------------------------
# Per-dog build
# ---------------------------------------------------------------------------
WHY = {
    "Riri": (
        "riri_2_grass_bandana.jpg — sharp enough, fully front-facing, even outdoor light, "
        "and the whole head (both ears, muzzle, eyes) is visible in a classic bust pose "
        "that matches the existing fridge magnets. riri_1 is higher resolution but the "
        "dog is lying down with a paw and pumpkin in frame, which is a weaker portrait cutout."
    ),
    "Finley": (
        "finley_4_car_closeup.jpg — the sharpest, most front-facing close-up, with good "
        "window light and the whole face (eyes, nose, open mouth, both ears) filling the "
        "frame. finley_5 is also front-facing but farther away with a hand and leash in "
        "frame; finley_3 includes a person and a downward angle."
    ),
}

SOURCE_NAME = {
    "Riri": "riri_2_grass_bandana.jpg",
    "Finley": "finley_4_car_closeup.jpg",
}


def prepare_dog(name: str):
    print(f"\n=== Preparing {name} ===")
    if name == "Riri":
        rgba, mask = build_riri_cutout()
    else:
        rgba, mask = build_finley_cutout()

    ys, xs = np.where(mask)
    bw, bh = int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)
    aspect = bw / bh
    nearly_square = abs(aspect - 1.0) < SQUARE_ASPECT_MAX
    target_mm = SQUARE_MM if nearly_square else LONG_MM
    px_per_mm_src = max(bw, bh) / target_mm
    print(f"  raw bbox {bw}x{bh}px  aspect={aspect:.3f}  nearly_square={nearly_square}  "
          f"target={target_mm:.1f} mm  src scale={px_per_mm_src:.2f} px/mm")

    rgba_c, mask_c, poly_px, bbox = smooth_mask_and_polygon(rgba, mask, px_per_mm_src)
    h_px, w_px = mask_c.shape
    # Recompute scale from the smoothed crop (longest side)
    aspect2 = w_px / h_px
    nearly_square = abs(aspect2 - 1.0) < SQUARE_ASPECT_MAX
    target_mm = SQUARE_MM if nearly_square else LONG_MM
    if w_px >= h_px:
        width_mm = target_mm
        height_mm = target_mm * (h_px / w_px)
        px_per_mm = w_px / width_mm
    else:
        height_mm = target_mm
        width_mm = target_mm * (w_px / h_px)
        px_per_mm = h_px / height_mm

    poly = finalize_polygon_mm(poly_px, h_px, px_per_mm)
    minx, miny, maxx, maxy = poly.bounds
    # Shift polygon so it sits in [0, width] x [0, height] with a hair of margin
    # Use the polygon bounds as the official size (slightly tighter than the raster).
    margin = 0.15
    poly = Polygon([(x - minx + margin, y - miny + margin) for x, y in poly.exterior.coords])
    width_mm = (maxx - minx) + 2 * margin
    height_mm = (maxy - miny) + 2 * margin
    long = max(width_mm, height_mm)
    # Rescale so the longest side hits the target exactly
    scale = target_mm / long
    poly = Polygon([(x * scale, y * scale) for x, y in poly.exterior.coords])
    width_mm *= scale
    height_mm *= scale
    print(f"  final size {width_mm:.2f} x {height_mm:.2f} mm  (long={max(width_mm,height_mm):.2f})")

    # Cropped RGB for color matching / heightmap (row 0 = top)
    rgb = rgba_c[..., :3].copy()
    # Save debug cutout
    debug = np.zeros((h_px, w_px, 4), dtype=np.uint8)
    debug[mask_c, :3] = rgb[mask_c]
    debug[mask_c, 3] = 255
    Image.fromarray(debug).save(WORK / f"{name.lower()}_final_cutout.png")

    return {
        "name": name,
        "rgb": rgb,
        "mask": mask_c,
        "poly": poly,
        "width_mm": width_mm,
        "height_mm": height_mm,
        "target_mm": target_mm,
        "nearly_square": nearly_square,
        "source_name": SOURCE_NAME[name],
        "why": WHY[name],
    }


def build_one(dog: dict, plan: dict, out_dir: Path) -> dict:
    name = dog["name"]
    out_dir.mkdir(parents=True, exist_ok=True)
    width_mm = dog["width_mm"]
    height_mm = dog["height_mm"]
    poly = dog["poly"]
    n_relief = plan["n_relief"]
    z_max = BASE_MM + n_relief * LAYER_MM

    # Mesh resolution ~0.15 mm
    long = max(width_mm, height_mm)
    n_long = int(round(long / TARGET_PX_MM)) + 1
    spacing = long / (n_long - 1)
    if width_mm >= height_mm:
        nx = n_long
        ny = int(round(height_mm / spacing)) + 1
    else:
        ny = n_long
        nx = int(round(width_mm / spacing)) + 1
    dx = width_mm / (nx - 1)
    dy = height_mm / (ny - 1)
    print(f"\n=== Building {name} ===")
    print(f"  {width_mm:.3f} x {height_mm:.3f} x {z_max:.2f} mm")
    print(f"  mesh {nx} x {ny}  dx={dx:.4f} dy={dy:.4f}")
    print(f"  stack: " + " > ".join(f['name'] for f in plan['stack']))
    print(f"  swaps at Z={plan['z_starts']}  counts={plan['counts']}  dE={plan['de']:.2f}")

    idx, heights, zs, lut_rgb, lut_lum = make_heightmap(
        dog["rgb"], dog["mask"], plan, nx, ny
    )
    # inside at mesh resolution (row 0 = Y=0 = bottom)
    inside = rasterize_mask(poly, nx, ny, width_mm, height_mm)
    # Heights outside the outline are unused; leave them at base
    heights = np.where(inside, heights, BASE_MM)

    # Heightmap + preview (upright)
    save_heightmap(out_dir / "heightmap.png", idx, dog["mask"], n_relief)
    preview_im = save_preview(
        out_dir / "preview.png", idx, lut_rgb, poly, width_mm, height_mm, scale=3
    )

    # Original crop (RGBA, upright) at a similar visual size for the compare sheet
    orig = Image.fromarray(dog["rgb"], mode="RGB").convert("RGBA")
    m = Image.fromarray((dog["mask"].astype(np.uint8) * 255), mode="L")
    orig.putalpha(m)
    # Rasterize to the same aspect as the preview using the polygon alpha if possible
    # (the photo crop may have a slightly different bbox than the smoothed polygon)
    orig_path = WORK / f"{name.lower()}_orig_rgba.png"
    orig.save(orig_path)

    print("  meshing...")
    vertices, faces, counts = build_mesh(heights, inside, poly, width_mm, height_mm)
    mesh_out = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    trimesh.repair.fix_normals(mesh_out)
    if mesh_out.volume < 0:
        mesh_out.invert()
    vertices = np.asarray(mesh_out.vertices)
    faces = np.asarray(mesh_out.faces)
    stl_path = out_dir / "magnet.stl"
    write_binary_stl(stl_path, vertices, faces, f"HueForge {name} magnet, mm, flat back")
    stl_bytes = stl_path.stat().st_size
    print(f"  wrote {stl_path} ({stl_bytes / (1024*1024):.2f} MB), {len(faces):,} tris ({counts})")

    print("  verifying with trimesh...")
    mesh = trimesh.load(str(stl_path), force="mesh", process=False)
    mesh.merge_vertices()
    mesh.remove_unreferenced_vertices()
    watertight = bool(mesh.is_watertight)
    is_volume = bool(mesh.is_volume)
    if not watertight:
        print("  Not watertight after merge; attempting repair...")
        mesh.update_faces(mesh.unique_faces())
        mesh.remove_unreferenced_vertices()
        trimesh.repair.fix_normals(mesh)
        trimesh.repair.fill_holes(mesh)
        watertight = bool(mesh.is_watertight)
        is_volume = bool(mesh.is_volume)
        if watertight:
            mesh.export(str(stl_path), file_type="stl")
            stl_bytes = stl_path.stat().st_size
            print(f"  re-exported {stl_bytes / (1024*1024):.2f} MB")
    extents = mesh.extents
    bounds = mesh.bounds
    volume = float(mesh.volume) if (watertight or is_volume) else float("nan")
    print(f"  watertight={watertight} is_volume={is_volume} euler={mesh.euler_number}")
    print(f"  extents={extents}")
    print(f"  bounds=\n{bounds}")
    print(f"  volume={volume:.2f} mm^3  faces={len(mesh.faces)} verts={len(mesh.vertices)}")
    if not watertight or not is_volume:
        raise RuntimeError(f"{name} mesh failed watertight/is_volume checks")

    write_swaps(
        out_dir / "swaps.txt",
        name,
        dog["source_name"],
        dog["why"],
        width_mm,
        height_mm,
        z_max,
        n_relief,
        plan,
        nx,
        ny,
        dx,
        dy,
        zs,
        lut_lum,
        stl_bytes,
        len(faces),
        plan["de"],
        extents,
        watertight,
        is_volume,
    )

    unique, counts_h = np.unique(idx[idx.shape[0] * 0 + (np.asarray(
        Image.fromarray((dog["mask"].astype(np.uint8) * 255)).resize((nx, ny), Image.Resampling.BILINEAR)
    ) >= 128)], return_counts=True) if False else (None, None)
    # simpler histogram over the polygon mask at mesh res (image orientation)
    inside_img = np.flipud(inside)
    unique, counts_h = np.unique(idx[inside_img], return_counts=True)
    print("  height histogram (index, Z, lum, fraction):")
    total = counts_h.sum()
    for u, c in zip(unique, counts_h):
        print(f"    {int(u):2d}  Z={zs[u]:.2f}  lum={lut_lum[u]:.1f}  {c/total*100:.2f}%")

    meta = {
        "name": name,
        "source": dog["source_name"],
        "why": dog["why"],
        "width_mm": width_mm,
        "height_mm": height_mm,
        "total_z_mm": z_max,
        "base_mm": BASE_MM,
        "max_relief_mm": n_relief * LAYER_MM,
        "n_relief": n_relief,
        "nx": nx,
        "ny": ny,
        "dx_mm": dx,
        "dy_mm": dy,
        "triangles": int(len(faces)),
        "stl_bytes": int(stl_bytes),
        "watertight": watertight,
        "is_volume": is_volume,
        "extents": extents.tolist(),
        "volume_mm3": volume,
        "delta_e76": plan["de"],
        "stack": [
            {
                "name": f["name"],
                "hex": f["hex"],
                "td": f["td"],
                "start_z": plan["z_starts"][i],
                "layer": layer_number_at_start_z(plan["z_starts"][i]),
            }
            for i, f in enumerate(plan["stack"])
        ],
        "counts": list(plan["counts"]),
    }
    (out_dir / "build_meta.json").write_text(json.dumps(meta, indent=2))
    return {
        "meta": meta,
        "preview": preview_im,
        "orig": orig,
        "plan": plan,
        "stl": stl_path,
        "swaps": out_dir / "swaps.txt",
    }


def make_plan_from_choice(stack, counts, n_relief, rgb_img, mask, n_samples=12000) -> dict:
    """Build a plan dict for a hand-picked stack, with the same stretch as the optimizer."""
    ys, xs = np.where(mask)
    rgb_pix = rgb_img[ys, xs].astype(np.float64)
    if len(rgb_pix) > n_samples:
        rng = np.random.default_rng(42)
        pick = rng.choice(len(rgb_pix), size=n_samples, replace=False)
        rgb_pix = rgb_pix[pick]
    lum_raw = rec709(rgb_pix)
    lo, hi = np.percentile(lum_raw, [1.0, 99.5])
    if hi - lo < 8:
        lo, hi = 0.0, 255.0
    lum_top = 240.0
    lum_s = np.clip((lum_raw - lo) / (hi - lo) * lum_top, 0.0, 255.0)
    lab_tgt = srgb_to_lab(rgb_pix)
    z_starts = counts_to_zstarts(counts)
    score, de, *_ = evaluate_stack(stack, z_starts, n_relief, lum_s, lab_tgt)
    print(f"  CHOSEN dE={de:.2f} score={score:.2f}  "
          + " > ".join(f['name'] for f in stack)
          + f"  relief={n_relief} counts={counts} z={z_starts}")
    return {
        "stack": stack,
        "z_starts": z_starts,
        "n_relief": n_relief,
        "counts": counts,
        "de": de,
        "score": score,
        "lum_lo": float(lo),
        "lum_hi": float(hi),
        "lum_top": float(lum_top),
        "all_top": [],
    }


def main() -> None:
    WORK.mkdir(parents=True, exist_ok=True)
    all_fil = load_filaments()
    black, others = shortlist(all_fil)
    print(f"Library: {len(all_fil)} sourced filaments; shortlist {len(others)} + {black['name']}")

    riri = prepare_dog("Riri")
    finley = prepare_dog("Finley")

    print("\n=== Optimizing Riri stack (search, for reference) ===")
    riri_search = optimize_stack(black, others, riri["rgb"], riri["mask"])
    print("\n=== Optimizing Finley stack (search, for reference) ===")
    finley_search = optimize_stack(black, others, finley["rgb"], finley["mask"])

    # Visual QA over the search winners: raw dE-minimizing stacks drifted too
    # peach (Riri: Orange + light beige) or too grey-white (Finley: 1 orange
    # layer then lots of beige/white). The stacks below stay in the Elegoo
    # library, keep a mid-tone coat ramp, and better match each dog's color.
    by_key = {(f["brand"], f["line"], f["color_name"]): f for f in [black, *others]}
    def F(brand, line, color):
        return by_key[(brand, line, color)]

    print("\n=== Chosen Riri stack (visual + Elegoo preference) ===")
    riri_plan = make_plan_from_choice(
        [F("Elegoo", "PLA", "Black"), F("Elegoo", "PLA", "Brown"),
         F("Elegoo", "PLA Matte", "Beige"), F("Elegoo", "PLA", "Beige")],
        (6, 4, 5), 15, riri["rgb"], riri["mask"],
    )
    print("=== Chosen Finley stack (visual + Elegoo preference) ===")
    finley_plan = make_plan_from_choice(
        [F("Elegoo", "PLA", "Black"), F("Elegoo", "PLA", "Brown"),
         F("Elegoo", "PLA", "Orange"), F("Elegoo", "PLA Matte", "Beige")],
        (5, 8, 5), 18, finley["rgb"], finley["mask"],
    )

    # Cross-evaluate / shared-stack option
    de_riri_on_finley = evaluate_existing(riri_plan, finley["rgb"], finley["mask"])
    de_finley_on_riri = evaluate_existing(finley_plan, riri["rgb"], riri["mask"])
    print("\n=== Cross-stack errors ===")
    print(f"  Riri's stack on Finley: dE={de_riri_on_finley:.2f}  (Finley's own {finley_plan['de']:.2f})")
    print(f"  Finley's stack on Riri: dE={de_finley_on_riri:.2f}  (Riri's own {riri_plan['de']:.2f})")

    # A joint search: evaluate each dog's top stacks as shared, plus a dedicated joint optimize
    # Use the mean of the two dE values on a common stack, taking candidates from both top lists.
    joint_candidates = []
    for src_plan, src_name in ((riri_plan, "riri-top"), (finley_plan, "finley-top")):
        seen = set()
        for row in src_plan["all_top"]:
            score, de, stack, z_starts, n_relief, counts = row
            key = (tuple(f["name"] for f in stack), tuple(z_starts), n_relief)
            if key in seen:
                continue
            seen.add(key)
            plan = {
                "stack": stack,
                "z_starts": z_starts,
                "n_relief": n_relief,
                "counts": counts,
                "lum_lo": riri_plan["lum_lo"],
                "lum_hi": riri_plan["lum_hi"],
            }
            # Use each dog's own stretch when evaluating
            d_r = evaluate_existing({**plan, "lum_lo": riri_plan["lum_lo"], "lum_hi": riri_plan["lum_hi"]},
                                    riri["rgb"], riri["mask"])
            d_f = evaluate_existing({**plan, "lum_lo": finley_plan["lum_lo"], "lum_hi": finley_plan["lum_hi"]},
                                    finley["rgb"], finley["mask"])
            joint_candidates.append((0.5 * (d_r + d_f), d_r, d_f, stack, z_starts, n_relief, counts))
    joint_candidates.sort(key=lambda t: t[0])
    print("  Best shared-stack candidates (mean dE, dE_riri, dE_finley):")
    for row in joint_candidates[:6]:
        mean_de, d_r, d_f, stack, z_starts, n_relief, counts = row
        names = " > ".join(f["color_name"] for f in stack)
        print(f"    mean={mean_de:.2f}  R={d_r:.2f} F={d_f:.2f}  {names}  relief={n_relief} {counts}")

    riri_res = build_one(riri, riri_plan, ROOT / "riri")
    finley_res = build_one(finley, finley_plan, ROOT / "finley")

    def cap(plan, meta, extra=""):
        bits = [f"{f['name'].replace('Elegoo ', '').replace('Sunlu ', '')} @{f['start_z']:.2f} mm"
                for f in meta["stack"]]
        return (
            f"{meta['width_mm']:.1f} x {meta['height_mm']:.1f} x {meta['total_z_mm']:.2f} mm   "
            f"dE={plan['de']:.1f}   " + "  /  ".join(bits) + extra
        )

    write_compare(
        ROOT / "compare.png",
        [
            {
                "name": "Riri",
                "orig": riri_res["orig"],
                "preview": riri_res["preview"],
                "caption": cap(riri_plan, riri_res["meta"]),
            },
            {
                "name": "Finley",
                "orig": finley_res["orig"],
                "preview": finley_res["preview"],
                "caption": cap(finley_plan, finley_res["meta"]),
            },
        ],
    )

    zip_path = ROOT / "riri-finley-magnets.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        zf.write(ROOT / "riri" / "magnet.stl", arcname="riri/magnet.stl")
        zf.write(ROOT / "riri" / "swaps.txt", arcname="riri/swaps.txt")
        zf.write(ROOT / "finley" / "magnet.stl", arcname="finley/magnet.stl")
        zf.write(ROOT / "finley" / "swaps.txt", arcname="finley/swaps.txt")
    print(f"Wrote {zip_path} ({zip_path.stat().st_size / (1024*1024):.2f} MB)")

    # Persist a short report for the parent
    report = {
        "riri": riri_res["meta"],
        "finley": finley_res["meta"],
        "cross": {
            "riri_stack_on_finley": de_riri_on_finley,
            "finley_stack_on_riri": de_finley_on_riri,
            "best_shared": {
                "mean_de": joint_candidates[0][0],
                "de_riri": joint_candidates[0][1],
                "de_finley": joint_candidates[0][2],
                "stack": [f["name"] for f in joint_candidates[0][3]],
                "z_starts": joint_candidates[0][4],
                "n_relief": joint_candidates[0][5],
                "counts": joint_candidates[0][6],
            },
        },
    }
    (ROOT / "build_report.json").write_text(json.dumps(report, indent=2))
    print("Done.")


if __name__ == "__main__":
    main()
