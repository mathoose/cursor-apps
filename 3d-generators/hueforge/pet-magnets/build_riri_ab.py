#!/usr/bin/env python3
"""Build high-res Riri A (pillow) and Riri B (grass) magnets from new close-ups.

Keeps existing Finley files untouched. Old low-res Riri is left on disk and
copied into old/ for the kit.
"""
from __future__ import annotations

import json
import math
import shutil
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from shapely.geometry import Polygon, MultiPolygon

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

import build_magnets as bm
import generate_hfp as hfp
import reoptimize_spools as rs

bm.brand_penalty = lambda stack: 0.0

WORK = ROOT / "work"
SRC = ROOT / "source"
TMP = Path("/tmp/riri-new")
LIB = Path(__file__).resolve().parents[1] / "filament-library"
EXAMPLE = Path(__file__).resolve().parents[1] / "hfp-research" / "TEST.hfp"

# Forced long-side size: 85 mm for both, even if B is nearly square, so the
# noses print at a comparable size to each other and to Finley (85 x 73 mm).
TARGET_MM = 85.0

WHY = {
    "riri_A": (
        "New higher-res indoor close-up (head on an orange pillow). "
        "Face fills the frame; right ear is cropped by the photo's right edge "
        "and the left ear tip may kiss the left frame. Crown tuft appears complete. "
        "Pillow, grey plaid, and the curly paw are excluded."
    ),
    "riri_B": (
        "New higher-res outdoor close-up (front-facing on grass). "
        "Both ears and the crown tuft are complete. Cut under the chin to "
        "remove the green bandana and the gold collar ring."
    ),
}
SOURCE = {
    "riri_A": "riri_A_pillow_closeup.jpg",
    "riri_B": "riri_B_grass_closeup.jpg",
}


def spool_to_hfp_by_hex(spool: dict, hfp_map: dict) -> dict:
    """Match by hex so the two Beige entries cannot collide."""
    hx = spool["hex"].lstrip("#").lower()
    seen = {}
    for f in hfp_map.values():
        seen[f["Color"].lstrip("#").lower()] = f
    if hx in seen:
        return seen[hx]
    raise KeyError(f"no HueForge filament for {spool['name']} hex={spool['hex']}")


rs.spool_to_hfp = spool_to_hfp_by_hex


def enhance_local(rgb: np.ndarray, mask: np.ndarray, regions) -> np.ndarray:
    """Gentle unsharp on L, stronger over nose/eyes so leather texture survives."""
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)
    L = lab[:, :, 0].astype(np.float64)
    blur = cv2.GaussianBlur(L, (0, 0), 2.6)
    detail = L - blur
    w = np.full(L.shape, 0.28, dtype=np.float64)
    yy, xx = np.indices(L.shape)
    for cy, cx, rad, amt in regions:
        d2 = (yy - cy) ** 2 + (xx - cx) ** 2
        fall = np.exp(-d2 / (2.0 * (rad / 2.15) ** 2))
        w = np.maximum(w, 0.28 + (amt - 0.28) * fall)
    w *= mask.astype(np.float64)
    L2 = np.clip(L + w * detail, 0, 255)
    lab[:, :, 0] = L2.astype(np.uint8)
    out = cv2.cvtColor(lab, cv2.COLOR_LAB2RGB)
    out[~mask] = 0
    return out


def prepare_from_mask(key: str, rgba_full: np.ndarray, mask_full: np.ndarray, regions):
    """Contrast-boost, smooth silhouette, size to 85 mm long side, save cutout."""
    # Pad so cropped ear tips (A touches the left/right frame) are not on the
    # array edge; otherwise find_contours closes early and the polygon collapses.
    pad = 24
    rgba_full = bm.pad_rgba(rgba_full, pad, pad, pad, pad)
    mask_full = np.pad(mask_full.astype(bool), pad, constant_values=False)
    regions = [(cy + pad, cx + pad, rad, amt) for cy, cx, rad, amt in regions]

    rgb_full = rgba_full[..., :3].copy()
    boosted = enhance_local(rgb_full, mask_full, regions)
    rgba = np.zeros_like(rgba_full)
    rgba[..., :3] = boosted
    rgba[..., 3] = np.where(mask_full, 255, 0).astype(np.uint8)

    ys, xs = np.where(mask_full)
    bw, bh = int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)
    aspect = bw / bh
    nearly_square = abs(aspect - 1.0) < bm.SQUARE_ASPECT_MAX
    print(
        f"  {key} raw face crop {bw}x{bh}px  aspect={aspect:.3f}  "
        f"|a-1|={abs(aspect-1):.3f}  auto-square={nearly_square}  "
        f"FORCED long side {TARGET_MM:.0f} mm"
    )

    px_per_mm_src = max(bw, bh) / TARGET_MM
    rgba_c, mask_c, poly_px, bbox = bm.smooth_mask_and_polygon(rgba, mask_full, px_per_mm_src)
    h_px, w_px = mask_c.shape
    aspect2 = w_px / h_px
    nearly_square = abs(aspect2 - 1.0) < bm.SQUARE_ASPECT_MAX
    if w_px >= h_px:
        width_mm = TARGET_MM
        height_mm = TARGET_MM * (h_px / w_px)
        px_per_mm = w_px / width_mm
    else:
        height_mm = TARGET_MM
        width_mm = TARGET_MM * (w_px / h_px)
        px_per_mm = h_px / height_mm

    poly = bm.finalize_polygon_mm(poly_px, h_px, px_per_mm)
    minx, miny, maxx, maxy = poly.bounds
    margin = 0.15
    poly = Polygon([(x - minx + margin, y - miny + margin) for x, y in poly.exterior.coords])
    width_mm = (maxx - minx) + 2 * margin
    height_mm = (maxy - miny) + 2 * margin
    scale = TARGET_MM / max(width_mm, height_mm)
    poly = Polygon([(x * scale, y * scale) for x, y in poly.exterior.coords])
    width_mm *= scale
    height_mm *= scale
    print(f"  {key} smoothed crop {w_px}x{h_px}px  final size {width_mm:.3f} x {height_mm:.3f} mm")

    rgb = rgba_c[..., :3].copy()
    debug = np.zeros((h_px, w_px, 4), dtype=np.uint8)
    debug[mask_c, :3] = rgb[mask_c]
    debug[mask_c, 3] = 255
    cut_path = WORK / f"{key}_final_cutout.png"
    Image.fromarray(debug).save(cut_path)

    # also save an un-boosted crop (same bbox) for the compare sheet originals
    x0, y0, x1, y1 = [int(v) for v in bbox]
    raw_c = rgba_full[y0:y1, x0:x1].copy()
    raw_c[~mask_c] = 0
    Image.fromarray(raw_c).save(WORK / f"{key}_raw_cutout.png")

    return {
        "name": key,
        "rgb": rgb,
        "mask": mask_c,
        "poly": poly,
        "width_mm": width_mm,
        "height_mm": height_mm,
        "target_mm": TARGET_MM,
        "nearly_square": nearly_square,
        "source_name": SOURCE[key],
        "why": WHY[key],
        "raw_crop_px": (bw, bh),
        "smoothed_crop_px": (w_px, h_px),
        "cut_path": cut_path,
    }


def usable_spools(spools: list[dict]) -> tuple[list[dict], list[dict]]:
    """Black base only. Drop DGG / Coffee / Wood as coat colors (known failure modes)."""
    skip_coat = {"Dark Grey Green", "Coffee Brown", "Wood Brown"}
    base = [s for s in spools if s["color_name"] == "Black"]
    others = [s for s in spools if s["color_name"] not in skip_coat and s is not base[0]]
    # keep Black out of the coat list too
    others = [s for s in others if s["color_name"] != "Black"]
    return base, others


def write_hfp_for(dog: dict, plan: dict, out_dir: Path, hfp_map: dict, example: dict) -> Path:
    stack = plan["stack"]
    counts = plan["counts"]
    n_relief = plan["n_relief"]
    z_max = bm.BASE_MM + n_relief * bm.LAYER_MM
    print_fils = []
    print_fils.append((spool_to_hfp_by_hex(stack[0], hfp_map), 7))
    for f, n in zip(stack[1:], counts):
        print_fils.append((spool_to_hfp_by_hex(f, hfp_map), int(n)))
    assert sum(n for _, n in print_fils) == 7 + n_relief
    image_path = dog["cut_path"]
    sidecar = f"{dog['name']}_cutout.png"
    project = hfp.build_project(
        width_mm=dog["width_mm"],
        height_mm=dog["height_mm"],
        max_depth=z_max,
        min_depth=bm.BASE_MM,
        print_filaments=print_fils,
        image_path=image_path,
        sidecar_name=sidecar,
        stl_name="magnet.stl",
    )
    hfp.validate_against_example(project, example, dog["name"])
    sliders = project["slider_values"]
    hfp.report_swaps(dog["name"], print_fils, sliders)
    text = json.dumps(project, indent=4) + "\n"
    parsed = json.loads(text)
    assert parsed["slider_values"] == sliders
    import base64

    dec = base64.b64decode(parsed["image_binary"])
    assert dec == image_path.read_bytes(), "image_binary round-trip failed"
    dest = out_dir / f"{dog['name']}.hfp"
    dest.write_text(text)
    print(f"  wrote {dest} ({dest.stat().st_size/1024:.1f} KB)  sliders={sliders}")
    # sidecar next to the project
    shutil.copy2(image_path, out_dir / sidecar)
    return dest, sliders, print_fils


def hf_layer_at_z(z: float) -> int:
    """1-based HueForge layer index whose START is z (0.16 first, then 0.08)."""
    # layer 1 starts at 0; layer n>=2 starts at 0.16+(n-2)*0.08
    # For z=0.64: 0.16 + (n-2)*0.08 = 0.64 => n-2 = 6 => n=8
    if z <= 0:
        return 1
    # end of layer k is 0.16 + (k-1)*0.08; start of layer k is that of k-1's end
    # start(k) = 0 if k==1 else 0.16+(k-2)*0.08
    k = int(round((z - 0.16) / 0.08)) + 2
    return k


def append_hueforge_section(path: Path, dog: dict, plan: dict, sliders: list[int]) -> None:
    stack = plan["stack"]
    z_starts = plan["z_starts"]
    n_relief = plan["n_relief"]
    z_max = bm.BASE_MM + n_relief * bm.LAYER_MM
    hf_finish = 7 + n_relief
    lines = [
        "",
        "HUEFORGE PROJECT FILE",
        f"  Open {dog['name']}/{dog['name']}.hfp with File > Open Project  (Ctrl+O / Command+O).",
        "  HueForge uses a 0.16 mm first layer, then 0.08 mm — it cannot represent",
        "  a 4 x 0.16 mm base. The .hfp keeps the same physical swap heights by",
        f"  using 7 HueForge layers of {stack[0]['name']} (1x0.16 + 6x0.08 = 0.64 mm).",
        "",
        "  If you RE-EXPORT the STL from HueForge, slice it the HueForge way:",
        "    first layer 0.16 mm, then 0.08 mm, 100% infill, no 4-layer modifier.",
        "    Use these HueForge layer numbers:",
        f"      Start with {stack[0]['name']}",
    ]
    for i, f in enumerate(stack[1:], start=1):
        z = z_starts[i]
        layer = hf_layer_at_z(z)
        lines.append(f"      At HueForge layer {layer:2d} (starts {z:.2f} mm) -> {f['name']}")
    lines.append(f"      Finish at layer {hf_finish} / {z_max:.2f} mm")
    lines.append(f"    .hfp slider_values: {sliders}")
    lines += [
        "",
        f"  If you print the existing magnet.stl, keep your",
        "  4 x 0.16 mm height-range modifier and use the slicer layer numbers",
        "  in SLICER COLOR CHANGES above, not the HueForge numbers.",
        "",
    ]
    text = path.read_text()
    if "HUEFORGE PROJECT FILE" not in text:
        path.write_text(text.rstrip() + "\n" + "\n".join(lines) + "\n")


def save_cutout_preview(dog, path):
    rgb, mask = dog["rgb"], dog["mask"]
    a = mask.astype(np.float64)[..., None]
    comp = (rgb * a + np.array([255, 0, 255]) * (1 - a)).astype(np.uint8)
    Image.fromarray(comp).save(path, quality=92)


def stage_cutouts():
    TMP.mkdir(parents=True, exist_ok=True)
    arrA = np.array(Image.open(WORK / "riri_A_rembg.png").convert("RGBA"))
    arrB = np.array(Image.open(WORK / "riri_B_rembg.png").convert("RGBA"))
    maskA = np.load(TMP / "maskA.npy")
    maskB = np.load(TMP / "maskB.npy")
    # extra B chest clip (pale tan under the left ear)
    yy, xx = np.indices(maskB.shape)
    line_y = 980 + (115 / 170.0) * xx
    chest = (xx < 180) & (yy > line_y)
    maskB = maskB & ~chest
    maskB = bm.keep_largest(maskB)

    # full-res nose/eye centers (cy, cx, radius, amount)
    regions_A = [
        (1160, 640, 200, 0.95),  # nose leather
        (790, 400, 100, 0.80),   # left eye
        (810, 850, 100, 0.80),   # right eye
    ]
    regions_B = [
        (760, 680, 190, 0.95),
        (560, 480, 100, 0.80),
        (560, 850, 100, 0.80),
    ]
    dogA = prepare_from_mask("riri_A", arrA, maskA, regions_A)
    dogB = prepare_from_mask("riri_B", arrB, maskB, regions_B)
    save_cutout_preview(dogA, TMP / "A_final_magenta.jpg")
    save_cutout_preview(dogB, TMP / "B_final_magenta.jpg")

    # before/after nose zooms for QA
    for key, arr, mask, regs, raw_name in [
        ("A", arrA, maskA, regions_A, "riri_A"),
        ("B", arrB, maskB, regions_B, "riri_B"),
    ]:
        cy, cx, rad, _ = regs[0]
        y0, y1 = max(0, cy - rad), min(arr.shape[0], cy + rad)
        x0, x1 = max(0, cx - rad), min(arr.shape[1], cx + rad)
        raw = arr[y0:y1, x0:x1, :3]
        boosted = enhance_local(arr[..., :3], mask, regs)
        aft = boosted[y0:y1, x0:x1]
        pair = np.concatenate([raw, aft], axis=1)
        Image.fromarray(pair).save(TMP / f"{key}_nose_before_after.jpg", quality=92)
    return dogA, dogB


def stage_optimize(dogA, dogB):
    spools = rs.load_spools()
    print("Spools:")
    for s in spools:
        print(f"  {s['name']:42s} {s['hex']}  TD={s['td']:<5}  lum={s['lum']:.1f}")
    bases, others = usable_spools(spools)
    print("Base:", [s["name"] for s in bases])
    print("Coat candidates:", [s["color_name"] for s in others])

    plans = {}
    for dog in (dogA, dogB):
        print(f"\n=== Optimize {dog['name']} ===")
        plan = rs.optimize_with_bases(bases, others, dog["rgb"], dog["mask"])
        plans[dog["name"]] = plan
        tops = rs.unique_top_plans(plan, 10)
        orig = Image.open(dog["cut_path"])
        rs.draw_contact(dog, tops, TMP / f"stacks_{dog['name']}.jpg", orig)
        # persist compact summary
        rows = []
        for p in tops:
            rows.append(
                {
                    "stack": [f["name"] for f in p["stack"]],
                    "color_names": [f["color_name"] for f in p["stack"]],
                    "hex": [f["hex"] for f in p["stack"]],
                    "td": [f["td"] for f in p["stack"]],
                    "counts": list(p["counts"]),
                    "n_relief": p["n_relief"],
                    "z_starts": list(p["z_starts"]),
                    "de": p["de"],
                    "score": p["score"],
                }
            )
        (TMP / f"tops_{dog['name']}.json").write_text(json.dumps(rows, indent=2))
        print(f"  wrote {TMP / f'tops_{dog['name']}.json'}")
    return plans


if __name__ == "__main__":
    import argparse

    p = argparse.ArgumentParser()
    p.add_argument("stage", choices=["cutouts", "optimize", "all-prep"])
    args = p.parse_args()
    dogs_path = TMP / "dogs_prep.npz"  # not used; we pickle via a side json + pngs

    if args.stage in ("cutouts", "all-prep"):
        dogA, dogB = stage_cutouts()
        meta = {}
        for d in (dogA, dogB):
            meta[d["name"]] = {
                "width_mm": d["width_mm"],
                "height_mm": d["height_mm"],
                "nearly_square": d["nearly_square"],
                "raw_crop_px": list(d["raw_crop_px"]),
                "smoothed_crop_px": list(d["smoothed_crop_px"]),
                "source_name": d["source_name"],
                "why": d["why"],
            }
        (TMP / "cutout_meta.json").write_text(json.dumps(meta, indent=2))
        print("cutouts done")
    if args.stage in ("optimize", "all-prep"):
        # reload dogs from saved cutouts + meta + we need poly; re-run prepare is cheap
        # but enhance is deterministic, so just re-call stage_cutouts (fast)
        dogA, dogB = stage_cutouts() if args.stage == "optimize" else (dogA, dogB)
        stage_optimize(dogA, dogB)
        print("optimize done")
