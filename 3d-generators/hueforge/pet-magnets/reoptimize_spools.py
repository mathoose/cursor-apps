#!/usr/bin/env python3
"""Re-optimize Riri and Finley magnets using only Mattheus's actual spools.

Loads the existing final cutouts (does not recut). Sizes stay 64x62.06 and
85x73.26 mm. Base is 0.64 mm (4x0.16 in the STL / swaps.txt scheme).
"""
from __future__ import annotations

import json
import math
import sys
from itertools import combinations
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import Polygon, MultiPolygon

# Make local imports work
ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "filament-library"))

import build_magnets as bm
import generate_hfp as hfp

bm.brand_penalty = lambda stack: 0.0  # every spool here is one he actually has

LIB = Path(__file__).resolve().parents[1] / "filament-library"
WORK = ROOT / "work"
EXAMPLE = Path(__file__).resolve().parents[1] / "hfp-research" / "TEST.hfp"

# Previous sizes (do not change the cutout scale)
SIZES = {
    "Riri": (64.0, 62.05880425524598),
    "Finley": (85.0, 73.25862939216243),
}
SOURCE = {
    "Riri": "riri_2_grass_bandana.jpg",
    "Finley": "finley_4_car_closeup.jpg",
}
WHY = {
    "Riri": "Same cutout as the previous test magnet (riri_2, front-facing bust).",
    "Finley": "Same cutout as the previous test magnet (finley_4, car close-up).",
}

# Previous Elegoo dE, for the report
OLD_DE = {"Riri": 11.61388101374485, "Finley": 15.006933816141194}


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def load_spools() -> list[dict]:
    import csv

    rows = []
    with open(LIB / "my_spools.csv", newline="") as f:
        for r in csv.DictReader(f):
            rgb = hex_to_rgb(r["hex"])
            name = f"{r['brand']} {r['line']} {r['color_name']}".replace("  ", " ")
            rows.append(
                {
                    "name": name,
                    "brand": r["brand"],
                    "line": r["line"],
                    "color_name": r["color_name"],
                    "hex": r["hex"].upper(),
                    "rgb": rgb,
                    "td": float(r["td"]),
                    "lum": float(bm.rec709(np.array(rgb, dtype=np.float64))),
                    "source": r["source"],
                }
            )
    return rows


def load_hfp_filaments() -> dict[str, dict]:
    """Map 'Brand|Name' (and color_name) to a generate_hfp filament dict."""
    data = json.loads((LIB / "my_spools_HueForge.json").read_text())
    out = {}
    for f in data["Filaments"]:
        hf = {
            "Brand": f["Brand"],
            "Color": f["Color"],
            "Name": f["Name"],
            "Owned": True,
            "Tags": list(f.get("Tags") or []),
            "Transmissivity": f["Transmissivity"],
            "Type": f["Type"],
            "uuid": f["uuid"],
        }
        out[f"{f['Brand']}|{f['Name']}".lower()] = hf
        out[f['Name'].lower()] = hf
    return out


def spool_to_hfp(spool: dict, hfp_map: dict) -> dict:
    # Match by official JSON name when possible
    key_try = [
        f"{spool['color_name']}".lower(),
        f"sunlu|{spool['color_name']}".lower(),
        f"sunlu matte|{spool['color_name']}".lower(),
        f"bambulab matte|{spool['color_name']}".lower(),
        f"polylite|{spool['color_name']}".lower(),
        f"polyterra|{spool['color_name']}".lower(),
    ]
    for k in key_try:
        if k in hfp_map:
            return hfp_map[k]
    # Fallback by hex
    hx = spool["hex"].lower()
    for f in hfp_map.values():
        if f["Color"].lower() == hx:
            return f
    raise KeyError(spool["name"])


def load_existing_dog(name: str) -> dict:
    width_mm, height_mm = SIZES[name]
    path = WORK / f"{name.lower()}_final_cutout.png"
    rgba = np.array(Image.open(path).convert("RGBA"))
    mask = rgba[..., 3] >= 128
    rgb = rgba[..., :3].copy()
    rgb[~mask] = 0
    h_px, w_px = mask.shape

    from skimage import measure

    contours = measure.find_contours(mask.astype(np.float64), 0.5)
    contours = sorted(contours, key=len, reverse=True)
    cnt = contours[0]
    poly_px = Polygon([(float(c), float(r)) for r, c in cnt])
    if not poly_px.is_valid:
        poly_px = poly_px.buffer(0)
    if isinstance(poly_px, MultiPolygon):
        poly_px = max(poly_px.geoms, key=lambda g: g.area)

    # Convert y-down px -> y-up mm, then scale so bounds match the official size
    # with the same 0.15 mm margin used previously.
    def to_mm(coords, px_per_mm):
        return [(x / px_per_mm, (h_px - 1 - y) / px_per_mm) for x, y in coords]

    # Provisional scale from raster
    px_per_mm = max(w_px, h_px) / max(width_mm, height_mm)
    poly = Polygon(to_mm(list(poly_px.exterior.coords), px_per_mm))
    if not poly.is_valid:
        poly = poly.buffer(0)
    if isinstance(poly, MultiPolygon):
        poly = max(poly.geoms, key=lambda g: g.area)
    minx, miny, maxx, maxy = poly.bounds
    margin = 0.15
    poly = Polygon([(x - minx + margin, y - miny + margin) for x, y in poly.exterior.coords])
    w0 = (maxx - minx) + 2 * margin
    h0 = (maxy - miny) + 2 * margin
    # Fit into the official width x height box (uniform scale, then we accept
    # the official dimensions as the build size — slight letterboxing is fine
    # because build_one uses width_mm/height_mm for the mesh extent).
    scale = min(width_mm / w0, height_mm / h0)
    poly = Polygon([(x * scale, y * scale) for x, y in poly.exterior.coords])
    print(f"  {name} cutout {w_px}x{h_px}px  poly bounds {poly.bounds}  official {width_mm:.3f}x{height_mm:.3f} mm")
    return {
        "name": name,
        "rgb": rgb,
        "mask": mask,
        "poly": poly,
        "width_mm": width_mm,
        "height_mm": height_mm,
        "target_mm": max(width_mm, height_mm),
        "nearly_square": abs(width_mm / height_mm - 1) < 0.08,
        "source_name": SOURCE[name],
        "why": WHY[name],
    }


def lab_de(a: dict, b: dict) -> float:
    lab = bm.srgb_to_lab(np.array([a["rgb"], b["rgb"]], dtype=np.float64))
    return float(bm.delta_e76(lab[0], lab[1]))


def optimize_with_bases(
    bases: list[dict],
    others: list[dict],
    rgb_img: np.ndarray,
    mask: np.ndarray,
    n_samples: int = 12000,
) -> dict:
    """Like bm.optimize_stack, but tries each dark filament as the base and
    skips near-identical pairs by Lab ΔE, not luminance (Orange and Caramel
    have almost the same lum but very different hue).
    """
    ys, xs = np.where(mask)
    rgb_pix = rgb_img[ys, xs].astype(np.float64)
    if len(rgb_pix) > n_samples:
        rng = np.random.default_rng(42)
        pick = rng.choice(len(rgb_pix), size=n_samples, replace=False)
        rgb_pix = rgb_pix[pick]
    lum_raw = bm.rec709(rgb_pix)
    lo, hi = np.percentile(lum_raw, [1.0, 99.5])
    if hi - lo < 8:
        lo, hi = 0.0, 255.0
    lum_top = 240.0
    lum_s = np.clip((lum_raw - lo) / (hi - lo) * lum_top, 0.0, 255.0)
    lab_tgt = bm.srgb_to_lab(rgb_pix)

    others_sorted = sorted(others, key=lambda f: (f["lum"], f["name"]))
    candidates = []
    n_combos = 0
    for base in bases:
        coat = [f for f in others_sorted if f["name"] != base["name"]]
        for n_upper in (2, 3):
            for combo in combinations(coat, n_upper):
                stack = [base, *combo]
                # reject if any consecutive pair is nearly the same color (Lab)
                if any(lab_de(stack[i], stack[i + 1]) < 8.0 for i in range(len(stack) - 1)):
                    continue
                n_combos += 1
                for n_relief in (18,):
                    splits = [c for c in bm.iter_splits(n_relief, n_upper) if bm.splits_ok(stack, c)]
                    if not splits:
                        continue
                    if len(splits) > 16:
                        idxs = {
                            0,
                            len(splits) // 5,
                            2 * len(splits) // 5,
                            3 * len(splits) // 5,
                            4 * len(splits) // 5,
                            len(splits) - 1,
                        }
                        even = max(1, n_relief // n_upper)
                        target = tuple([even] * (n_upper - 1) + [n_relief - even * (n_upper - 1)])
                        for i, s in enumerate(splits):
                            if s == target or (s[-1] >= 4 and s[-1] == max(s)):
                                idxs.add(i)
                        splits = [splits[i] for i in sorted(i for i in idxs if 0 <= i < len(splits))]
                    for counts in splits:
                        z_starts = bm.counts_to_zstarts(counts)
                        score, de, *_ = bm.evaluate_stack(stack, z_starts, n_relief, lum_s, lab_tgt)
                        candidates.append((score, de, stack, z_starts, n_relief, counts))

    candidates.sort(key=lambda t: t[0])
    print(f"  stage1 evaluated {len(candidates)} (from {n_combos} combos); top 10:")
    for row in candidates[:10]:
        score, de, stack, z_starts, n_relief, counts = row
        names = " > ".join(f["color_name"] for f in stack)
        print(f"    dE={de:.2f} score={score:.2f}  {names}  relief={n_relief} counts={counts}")

    seen = set()
    top_stacks = []
    for row in candidates:
        key = tuple(f["name"] for f in row[2])
        if key in seen:
            continue
        seen.add(key)
        top_stacks.append(row[2])
        if len(top_stacks) >= 16:
            break

    refined = []
    for stack in top_stacks:
        n_upper = len(stack) - 1
        for n_relief in bm.N_RELIEF_CHOICES:
            for counts in bm.iter_splits(n_relief, n_upper):
                if not bm.splits_ok(stack, counts):
                    continue
                z_starts = bm.counts_to_zstarts(counts)
                score, de, *_ = bm.evaluate_stack(stack, z_starts, n_relief, lum_s, lab_tgt)
                refined.append((score, de, stack, z_starts, n_relief, counts))
    refined.sort(key=lambda t: t[0])
    score, de, stack, z_starts, n_relief, counts = refined[0]
    print(
        f"  BEST  dE={de:.2f} score={score:.2f}  "
        + " > ".join(f["name"] for f in stack)
        + f"  relief={n_relief} counts={counts} z={z_starts}"
    )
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
        "all_top": refined[:12],
        "lo": float(lo),
        "hi": float(hi),
    }


def unique_top_plans(plan: dict, k: int = 8) -> list[dict]:
    seen = set()
    out = []
    for score, de, stack, z_starts, n_relief, counts in plan["all_top"]:
        key = (tuple(f["name"] for f in stack), counts, n_relief)
        if key in seen:
            continue
        seen.add(key)
        out.append(
            {
                "stack": stack,
                "z_starts": z_starts,
                "n_relief": n_relief,
                "counts": counts,
                "de": de,
                "score": score,
                "lum_lo": plan["lum_lo"],
                "lum_hi": plan["lum_hi"],
                "lum_top": plan["lum_top"],
            }
        )
        if len(out) >= k:
            break
    return out


def render_preview(dog: dict, plan: dict, size: int = 360) -> Image.Image:
    """Fast preview at modest resolution (no STL)."""
    n_relief = plan["n_relief"]
    # Use a moderate grid
    long = max(dog["width_mm"], dog["height_mm"])
    n_long = 280
    spacing = long / (n_long - 1)
    if dog["width_mm"] >= dog["height_mm"]:
        nx, ny = n_long, int(round(dog["height_mm"] / spacing)) + 1
    else:
        ny, nx = n_long, int(round(dog["width_mm"] / spacing)) + 1
    idx, heights, zs, lut_rgb, lut_lum = bm.make_heightmap(
        dog["rgb"], dog["mask"], plan, nx, ny
    )
    # idx is image-top. Build RGBA preview
    pred = lut_rgb[idx].astype(np.uint8)
    # mask at this size: idx==0 and outside? make_heightmap sets outside?
    # Use a resized mask
    m = Image.fromarray((dog["mask"].astype(np.uint8) * 255)).resize((nx, ny), Image.Resampling.BILINEAR)
    msk = np.asarray(m) >= 128
    arr = np.zeros((ny, nx, 4), dtype=np.uint8)
    arr[msk, :3] = pred[msk]
    arr[msk, 3] = 255
    im = Image.fromarray(arr, "RGBA")
    # fit into size x size on a mid-grey
    im.thumbnail((size, size), Image.Resampling.LANCZOS)
    bg = Image.new("RGB", (size, size), (40, 40, 40))
    x = (size - im.size[0]) // 2
    y = (size - im.size[1]) // 2
    bg.paste(im, (x, y), im)
    return bg


def draw_contact(dog: dict, plans: list[dict], path: Path, orig: Image.Image) -> None:
    cols = min(4, len(plans) + 1)
    rows = int(math.ceil((len(plans) + 1) / cols))
    cell, gap, cap_h = 360, 12, 72
    W = cols * cell + (cols + 1) * gap
    H = rows * (cell + cap_h) + (rows + 1) * gap + 40
    canvas = Image.new("RGB", (W, H), (24, 24, 24))
    draw = ImageDraw.Draw(canvas)
    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 14)
        font_b = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 18)
        font_s = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12)
    except Exception:
        font = font_b = font_s = ImageFont.load_default()
    draw.text((gap, 10), f"{dog['name']} — top stacks from his actual spools", fill="white", font=font_b)

    items = [("ORIGINAL", None)] + [(f"#{i+1}", p) for i, p in enumerate(plans)]
    for i, (label, plan) in enumerate(items):
        r, c = divmod(i, cols)
        x = gap + c * (cell + gap)
        y = 40 + gap + r * (cell + cap_h + gap)
        if plan is None:
            im = orig.convert("RGB")
            im.thumbnail((cell, cell), Image.Resampling.LANCZOS)
            bg = Image.new("RGB", (cell, cell), (40, 40, 40))
            bg.paste(im, ((cell - im.size[0]) // 2, (cell - im.size[1]) // 2))
            canvas.paste(bg, (x, y))
            cap = "original cutout"
        else:
            canvas.paste(render_preview(dog, plan, cell), (x, y))
            names = " > ".join(f["color_name"] for f in plan["stack"])
            cap = (
                f"{label}  dE={plan['de']:.2f}  {plan['n_relief']}x0.08 "
                f"zmax={bm.BASE_MM + plan['n_relief']*bm.LAYER_MM:.2f}\n"
                f"{names}\ncounts={plan['counts']}"
            )
        draw.multiline_text((x, y + cell + 4), cap, fill=(220, 220, 220), font=font_s, spacing=2)
    path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(path, quality=92)
    print(f"  wrote {path}")


def write_hfp(dog: dict, plan: dict, out_dir: Path, hfp_map: dict, example: dict) -> Path:
    """HueForge layers: 7 of base (1x0.16+6x0.08=0.64) then one per 0.08 relief layer."""
    stack = plan["stack"]
    counts = plan["counts"]  # relief layers of each color after the base
    n_relief = plan["n_relief"]
    z_max = bm.BASE_MM + n_relief * bm.LAYER_MM
    # print order, layers_owned in HueForge numbering
    print_fils = []
    print_fils.append((spool_to_hfp(stack[0], hfp_map), 7))  # 0.64 mm of base
    for f, n in zip(stack[1:], counts):
        print_fils.append((spool_to_hfp(f, hfp_map), int(n)))
    assert sum(n for _, n in print_fils) == 7 + n_relief
    image_path = WORK / f"{dog['name'].lower()}_final_cutout.png"
    sidecar = f"{dog['name'].lower()}_cutout.png"
    project = hfp.build_project(
        width_mm=dog["width_mm"],
        height_mm=dog["height_mm"],
        max_depth=z_max,
        min_depth=bm.BASE_MM,
        print_filaments=print_fils,
        image_path=image_path,
        sidecar_name=sidecar,
        stl_name=f"{dog['name'].lower()}_magnet.stl",
    )
    hfp.validate_against_example(project, example, dog["name"])
    sliders = project["slider_values"]
    hfp.report_swaps(dog["name"], print_fils, sliders)
    text = json.dumps(project, indent=4) + "\n"
    # round-trip
    parsed = json.loads(text)
    assert parsed["slider_values"] == sliders
    raw = image_path.read_bytes()
    import base64
    dec = base64.b64decode(parsed["image_binary"])
    assert dec == raw, "image_binary round-trip failed"
    dest = out_dir / f"{dog['name'].lower()}.hfp"
    dest.write_text(text)
    print(f"  wrote {dest} ({dest.stat().st_size/1024:.1f} KB)")
    return dest


def make_plan(stack, counts, n_relief, rgb_img, mask, n_samples=12000) -> dict:
    return bm.make_plan_from_choice(stack, counts, n_relief, rgb_img, mask, n_samples)


def main(build: bool = False, chosen: dict | None = None):
    spools = load_spools()
    print("Spools:")
    for s in spools:
        print(f"  {s['name']:42s} {s['hex']}  TD={s['td']:<5}  lum={s['lum']:.1f}")

    # Dark bases: the two darkest (Coffee Brown and Dark Grey Green)
    by_lum = sorted(spools, key=lambda f: f["lum"])
    bases = [f for f in spools if f["color_name"] in ("Coffee Brown", "Dark Grey Green")]
    print("Bases:", [f["name"] for f in bases])
    others = spools  # optimizer will exclude the chosen base

    dogs = {n: load_existing_dog(n) for n in ("Riri", "Finley")}
    plans = {}
    for name, dog in dogs.items():
        print(f"\n=== Optimize {name} ===")
        plan = optimize_with_bases(bases, others, dog["rgb"], dog["mask"])
        plans[name] = plan
        tops = unique_top_plans(plan, 8)
        orig = Image.open(WORK / f"{name.lower()}_final_cutout.png")
        draw_contact(dog, tops, WORK / f"spools_stacks_{name.lower()}.jpg", orig)

    # Persist optimizer output for the optional build pass
    serial = {}
    for name, plan in plans.items():
        serial[name] = {
            "best": {
                "stack_names": [f["name"] for f in plan["stack"]],
                "counts": list(plan["counts"]),
                "n_relief": plan["n_relief"],
                "de": plan["de"],
                "score": plan["score"],
                "z_starts": plan["z_starts"],
            },
            "top": [
                {
                    "stack_names": [f["name"] for f in t["stack"]],
                    "counts": list(t["counts"]),
                    "n_relief": t["n_relief"],
                    "de": t["de"],
                    "score": t["score"],
                }
                for t in unique_top_plans(plan, 8)
            ],
            "lum_lo": plan["lum_lo"],
            "lum_hi": plan["lum_hi"],
            "lum_top": plan["lum_top"],
            "old_de": OLD_DE[name],
        }
    (WORK / "spool_optimize.json").write_text(json.dumps(serial, indent=2))
    print("\nWrote", WORK / "spool_optimize.json")

    if not build:
        print("Optimization only. Inspect contact sheets, then rerun with --build.")
        return plans

    # Build with either numeric best or an explicit chosen override
    name_to_spool = {s["name"]: s for s in spools}
    hfp_map = load_hfp_filaments()
    example = json.loads(EXAMPLE.read_text())
    results = {}
    for name, dog in dogs.items():
        if chosen and name in chosen:
            ch = chosen[name]
            stack = [name_to_spool[n] for n in ch["stack_names"]]
            plan = make_plan(stack, tuple(ch["counts"]), ch["n_relief"], dog["rgb"], dog["mask"])
            print(f"\n=== Building {name} with CHOSEN stack dE={plan['de']:.2f} ===")
        else:
            plan = plans[name]
            print(f"\n=== Building {name} with BEST stack dE={plan['de']:.2f} ===")
        out_dir = ROOT / name.lower()
        meta_holder = bm.build_one(dog, plan, out_dir)
        write_hfp(dog, plan, out_dir, hfp_map, example)
        results[name] = meta_holder
    return results


if __name__ == "__main__":
    do_build = "--build" in sys.argv
    main(build=do_build)
