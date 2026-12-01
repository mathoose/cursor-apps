#!/usr/bin/env python3
"""Build HueForge v0.9.0 (file_format 2) .hfp project files for Riri and Finley.

Structure is copied key-for-key from a real HueForge 0.9.0 project
(Strates tests/fixtures/TEST.hfp, itself a sanitized official-format export)
and cross-checked against a real v0.5.2 project (thushan/hueforge-models
cody-proud.hfp) plus the swap semantics in its _describe.txt.
"""
from __future__ import annotations

import base64
import hashlib
import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
WORK = ROOT / "work"
EXAMPLE = Path(__file__).resolve().parents[1] / "hfp-research" / "TEST.hfp"

# Official HueForge float32 encodings for the standard 0.16 / 0.08 pair
BLH = float(np.float32(0.16))  # 0.1599999964237213
LH = float(np.float32(0.08))   # 0.07999999821186066

# Stable UUIDs so the same Elegoo color keeps one id across both projects.
_NS = uuid.UUID("5b0f6c2e-8a51-4d0e-9c3a-2f6d4b1e7a90")  # AutoForge's HFP namespace


def f32(x: float) -> float:
    return float(np.float32(x))


def hfp_uuid(key: str) -> str:
    return "{%s}" % uuid.uuid5(_NS, key)


def filament(brand: str, name: str, color: str, td: float, typ: str) -> dict:
    color = color.lower()
    if not color.startswith("#"):
        color = "#" + color
    return {
        "Brand": brand,
        "Color": color,
        "Name": name,
        "Owned": True,
        "Tags": [],
        "Transmissivity": int(td) if float(td).is_integer() else float(td),
        "Type": typ,
        "uuid": hfp_uuid(f"{brand}|{typ}|{name}|{color}|{td}"),
    }


# From filaments.csv (sourced hex + TD)
F_BLACK = filament("Elegoo", "Black", "#000000", 0.1, "PLA")
F_BROWN = filament("Elegoo", "Brown", "#9B6A4D", 2.4, "PLA")
F_MATTE_BEIGE = filament("Elegoo", "Matte Beige", "#C4A68E", 2.4, "PLA Matte")
F_BEIGE = filament("Elegoo", "Beige", "#FFEEC5", 2.3, "PLA")
F_ORANGE = filament("Elegoo", "Orange", "#E97B47", 5.7, "PLA")


def core_item(f: dict, layers_owned: int) -> dict:
    return {
        "brand": f["Brand"],
        "color": f["Color"],
        "layers_owned": layers_owned,
        "name": f["Name"],
        "td": f["Transmissivity"],
        "type": f["Type"],
        "uuid": f["uuid"],
    }


def stack_entry(f: dict, last_layer: int) -> dict:
    return {
        "enabled": True,
        "filamentDef": {
            "Brand": f["Brand"],
            "Color": f["Color"],
            "Name": f["Name"],
            "Owned": f["Owned"],
            "Tags": list(f["Tags"]),
            "Transmissivity": f["Transmissivity"],
            "Type": f["Type"],
            "uuid": f["uuid"],
        },
        "strictness": 0,
        "value": last_layer,
    }


def core_graph(print_order: list[tuple[dict, int]], last_layer: int) -> dict:
    seg_id = "{%s}" % uuid.uuid4()
    return {
        "data": {
            "root": seg_id,
            "segments": [
                {
                    "children": [],
                    "first_layer": 1,
                    "gate_threshold": 0,
                    "gate_type": 0,
                    "id": seg_id,
                    "last_layer": last_layer,
                    "mesh_stack": [],
                    "mode": 2,
                    "name": "Core",
                    "parent": "",
                    "stack": [stack_entry(f, last) for f, last in print_order],
                    "tie_order": 0,
                    "tier": 0,
                }
            ],
        },
        "version": 1,
    }


def encode_image(path: Path) -> tuple[str, str, str]:
    """Return (filename, base64 of PNG bytes, sha1 hex). Encoding of image_binary
    is inferred: the v0.9 field is a JSON string; public fixtures leave it empty.
    Standard Base64 of the raw PNG is the natural encoding (Qt QByteArray).
    A sidecar PNG with the same filename as `image` is also shipped.
    """
    data = path.read_bytes()
    b64 = base64.b64encode(data).decode("ascii")
    sha1 = hashlib.sha1(data).hexdigest()
    return path.name, b64, sha1


def build_project(
    *,
    width_mm: float,
    height_mm: float,
    max_depth: float,
    min_depth: float,
    # print order (bottom/black first): (filament, layers_owned)
    print_filaments: list[tuple[dict, int]],
    image_path: Path,
    sidecar_name: str,
    stl_name: str,
) -> dict:
    # slider_values: last layer of each color in PRINT order (black first)
    sliders = []
    acc = 0
    print_order_with_last = []
    for f, n in print_filaments:
        acc += n
        sliders.append(acc)
        print_order_with_last.append((f, acc))
    total_layers = sliders[-1]
    # TEST.hfp uses last_layer = last slider + 1
    graph_last = total_layers + 1

    # filament_set is TOP (lightest) first, BLACK last — confirmed in both real files
    filament_set = [f for f, _ in reversed(print_filaments)]

    fname, image_b64, image_id = encode_image(image_path)
    # Use the kit's sidecar name so the relative `image` path resolves
    # when the .hfp lives next to the existing cutout PNG.
    image_name = sidecar_name

    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    # Key order is exactly TEST.hfp (HueForge 0.9.0 file_format 2).
    project = {
        "base_layer_height": BLH,
        "blue_shift": 0,
        "border_height": 0,  # no decorative border on a face cutout
        "border_width": 0,
        "borderless": True,
        "bright_adjust_zero": False,
        "brightness_compensation_name": "Standard",
        "bw_tolerance": 8,
        "color_aware_region_ends": [0.334, 0.668],
        "color_match_method": 2,
        "core_graph_color": core_graph(print_order_with_last, graph_last),
        "core_graph_mesh": core_graph(print_order_with_last, graph_last),
        "depth_mode": 2,
        "edit_image": False,
        "external_border": False,
        "extra_gap": 2,
        "filament_set": filament_set,
        "filament_usage": {
            "color_core": [core_item(f, n) for f, n in print_filaments],
            "computed_at": now,
            "excluded": "default-core",
            "first_layer_mm": BLH,
            "layer_height_mm": LH,
            "pixel_mm": [0, 0],
            "schema": 1,
        },
        "file_format": 2,
        "flat_image_scaling": False,
        "flatten": False,
        "flatten_first_slider": False,
        "full_range": True,
        "green_shift": 0,
        "gs_threshold": 0,
        "height_in_mm": height_mm,
        "hsl_invert": False,
        "ignore_blue": False,
        "ignore_green": False,
        "ignore_red": False,
        "image": image_name,
        "image_binary": image_b64,
        "image_embed_only": False,  # also resolve the sidecar PNG in the same folder
        "image_id": image_id,
        "invert_blue": False,
        "invert_green": False,
        "invert_red": False,
        "inverted_color_pop": False,
        "layer_fixes": [],
        "layer_height": LH,
        "legacy_lab": False,
        "legacy_luminance": False,
        "light_intensity": 20,
        "light_kelvin": 4000,
        "light_temperature": 1,
        "lighting_visualizer": 0,
        "luminance_factor": 0,
        "luminance_method": 2,
        "luminance_offset": 0,
        "luminance_offset_max": 100,
        "luminance_power": 2,
        "luminance_weight": 100,
        "match_fixes": [],
        "match_slider_strictness": [0] * len(sliders),
        "max_depth": f32(max_depth),
        "median": 0,
        "mesh_style_edit": True,
        "min_depth": f32(min_depth),
        "min_detail": f32(0.2),
        "min_reader_format": 0,
        "multi_band_luminance_model": 1,
        "negative": True,
        "pipeline": {},
        "pluginDataStore": {"data": {}, "version": 1},
        "red_shift": 0,
        "reverse_litho": True,
        "slider_values": sliders,
        "smoothing": 0,
        "spot_fixes": [],
        "spotfix_version": 2,
        "srgb_linearize": False,
        "std_luminance_model": 0,
        "stl": stl_name,
        "strict_tolerance": False,
        "thumbnail": "",
        "thumbnail_key": "",
        "transparency": True,  # transparent PNG pixels become a zero-height cutout
        "use_lab_bright_adjust": False,
        "version": "0.9.0",
        "width_in_mm": width_mm,
    }
    return project


def validate_against_example(project: dict, example: dict, label: str) -> None:
    ours = list(project.keys())
    theirs = list(example.keys())
    missing = [k for k in theirs if k not in project]
    extra = [k for k in ours if k not in example]
    order_ok = ours == theirs
    print(f"[{label}] keys vs TEST.hfp: missing={missing} extra={extra} same_order={order_ok}")
    if missing:
        raise RuntimeError(f"{label}: missing required keys {missing}")
    # type check
    for k in theirs:
        if type(project[k]) is not type(example[k]) and not (
            isinstance(project[k], (int, float)) and isinstance(example[k], (int, float))
        ):
            # empty list vs list, dict vs dict already same
            if not (isinstance(project[k], type(example[k]))):
                print(f"  WARN type {k}: {type(project[k]).__name__} vs example {type(example[k]).__name__}")


def z_end(layer: int) -> float:
    """HueForge Z at the END of a 1-based layer: 0.16 + (layer-1)*0.08."""
    return BLH + (layer - 1) * LH


def z_start(layer: int) -> float:
    if layer <= 1:
        return 0.0
    return z_end(layer - 1)


def report_swaps(label: str, print_filaments, sliders) -> None:
    print(f"\n{label} HueForge layer plan (first layer 0.16, then 0.08):")
    acc = 0
    for i, ((f, n), last) in enumerate(zip(print_filaments, sliders)):
        first = acc + 1
        acc = last
        print(
            f"  {f['Name']:12s} layers {first:2d}-{last:2d}  "
            f"({n} layers)  Z {z_start(first):.2f} -> {z_end(last):.2f} mm"
        )
        if i > 0:
            print(
                f"      swap AT layer #{first}  "
                f"(HueForge describes this as {z_end(first):.2f} mm = end of that layer; "
                f"new filament STARTS at {z_start(first):.2f} mm)"
            )


def main() -> None:
    example = json.loads(EXAMPLE.read_text())

    riri_fils = [
        (F_BLACK, 7),        # 0.16 + 6*0.08 = 0.64 mm black
        (F_BROWN, 6),        # -> 1.12
        (F_MATTE_BEIGE, 4),  # -> 1.44
        (F_BEIGE, 5),        # -> 1.84
    ]
    finley_fils = [
        (F_BLACK, 7),        # 0.64 mm black
        (F_BROWN, 5),        # -> 1.04
        (F_ORANGE, 8),       # -> 1.68
        (F_MATTE_BEIGE, 5),  # -> 2.08
    ]

    riri = build_project(
        width_mm=64.0,
        height_mm=62.059,
        max_depth=1.84,
        min_depth=0.64,
        print_filaments=riri_fils,
        image_path=WORK / "riri_final_cutout.png",
        sidecar_name="riri_cutout.png",
        stl_name="riri_magnet.stl",
    )
    finley = build_project(
        width_mm=85.0,
        height_mm=73.259,
        max_depth=2.08,
        min_depth=0.64,
        print_filaments=finley_fils,
        image_path=WORK / "finley_final_cutout.png",
        sidecar_name="finley_cutout.png",
        stl_name="finley_magnet.stl",
    )

    validate_against_example(riri, example, "Riri")
    validate_against_example(finley, example, "Finley")

    riri_path = ROOT / "riri" / "riri.hfp"
    finley_path = ROOT / "finley" / "finley.hfp"
    for path, proj, label, fils in (
        (riri_path, riri, "Riri", riri_fils),
        (finley_path, finley, "Finley", finley_fils),
    ):
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("w", encoding="utf-8") as f:
            json.dump(proj, f, indent=4, allow_nan=False)
            f.write("\n")
        # Round-trip
        loaded = json.loads(path.read_text(encoding="utf-8"))
        assert loaded == proj, f"{label} round-trip mismatch"
        assert list(loaded.keys()) == list(example.keys())
        # image_binary decodes back to the PNG
        raw = base64.b64decode(loaded["image_binary"])
        assert raw[:8] == b"\x89PNG\r\n\x1a\n", f"{label} image_binary is not a PNG"
        print(f"Wrote {path} ({path.stat().st_size/1024:.1f} KB), round-trip OK, PNG {len(raw)} bytes")
        report_swaps(label, fils, loaded["slider_values"])
        # sanity: last Z equals max_depth
        last_z = z_end(loaded["slider_values"][-1])
        print(f"  last Z={last_z:.4f} max_depth={loaded['max_depth']:.4f} min_depth={loaded['min_depth']:.4f}")
        print(f"  first-layer {loaded['base_layer_height']}  layer {loaded['layer_height']}")
        print(f"  transparency={loaded['transparency']} borderless={loaded['borderless']}")
        print(f"  slider_values={loaded['slider_values']}")


if __name__ == "__main__":
    main()
