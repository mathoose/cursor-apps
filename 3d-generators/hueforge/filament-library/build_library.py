#!/usr/bin/env python3
"""Build Mattheus's Elegoo + Sunlu HueForge filament library from sourced data only."""

from __future__ import annotations

import csv
import json
import re
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "sources"

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def norm_hex(value: str | None) -> str:
    if not value:
        return ""
    value = value.strip()
    if not value.startswith("#"):
        value = "#" + value
    if re.fullmatch(r"#[0-9A-Fa-f]{6}", value):
        return value.upper()
    return ""


def fmt_td(value) -> str:
    if value is None or value == "":
        return ""
    n = float(value)
    if n == int(n) and abs(n) >= 1 and n != 100:
        # keep 10, 5, 6 as integers; keep 100 as 100; keep 0.1 as 0.1
        if n >= 1 and n == int(n):
            return str(int(n))
    # Prefer compact representation (2.3, 0.1, 100, 5.29)
    s = f"{n:.3f}".rstrip("0").rstrip(".")
    return s



def _hex_close(a: str, b: str, max_channel: int = 40, max_euc: float = 50.0) -> bool:
    """True when two 6-digit hex colors are the same or very close."""
    a, b = norm_hex(a), norm_hex(b)
    if not a or not b:
        return False
    if a == b:
        return True
    def rgb(h):
        h = h.lstrip("#")
        return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
    ra, ga, ba = rgb(a)
    rb, gb, bb = rgb(b)
    ch = (abs(ra - rb), abs(ga - gb), abs(ba - bb))
    euc = (ch[0] ** 2 + ch[1] ** 2 + ch[2] ** 2) ** 0.5
    return max(ch) <= max_channel and euc <= max_euc


def source_join(hex_src: str, td_src: str) -> str:
    hx = hex_src or "unmeasured"
    td = td_src or "unmeasured"
    if hx == td:
        return hx
    return f"hex: {hx}; td: {td}"


def close_enough_hex(a: str, b: str) -> bool:
    """True if two hexes are identical or both empty. Not used to invent midpoints."""
    return norm_hex(a) == norm_hex(b)


# ---------------------------------------------------------------------------
# Load sourced datasets
# ---------------------------------------------------------------------------

official_sunlu = json.loads((SRC / "Sunlu_hueforge_official.json").read_text())["Filaments"]
elegoo_td1s = json.loads((SRC / "Elegoo_PLA_TD-1s_Results.json").read_text())["Filaments"]
elegoo_matte_pb = json.loads((SRC / "elegoo_matte_pastebin.json").read_text())["Filaments"]
fc_rows = json.loads((SRC / "filamentcolors_elegoo_sunlu.json").read_text())
swatches = json.loads((SRC / "elegoo_official_swatches.json").read_text())

# Official Elegoo collection swatches, first hex wins for a lowercased key
elegoo_swatch: dict[str, str] = {}
for rec in swatches:
    name = rec["name"].strip().lower()
    hx = norm_hex(rec.get("hex") or rec.get("value"))
    if hx and name not in elegoo_swatch:
        elegoo_swatch[name] = hx
# Official site also lists #white
if "white" not in elegoo_swatch and elegoo_swatch.get("#white"):
    elegoo_swatch["white"] = elegoo_swatch["#white"]
elif "#white" in elegoo_swatch:
    elegoo_swatch.setdefault("white", elegoo_swatch["#white"])


ELEGOO_SWATCH_SRC = (
    "Elegoo official collection swatch, product-card-swatches-raw-data "
    "on https://www.elegoo.com/collections/pla-filament (fetched 2026-11-30)"
)
ELEGOO_RFID_SRC = (
    "Elegoo RFID filament-tag color, Ganja-Panda 'Elegoo PLA TD-1s Results.json' "
    "(https://github.com/Ganja-Panda/Elegoo-Centauri-Carbon-Series)"
)
ELEGOO_TD1S_SRC = (
    "Ganja-Panda BIQU TD-1S measurement, 'Elegoo PLA TD-1s Results.json' "
    "(https://github.com/Ganja-Panda/Elegoo-Centauri-Carbon-Series)"
)
ELEGOO_MATTE_SRC = (
    "Community HueForge JSON posted to r/HueForge by u/Pepsis__Formosa "
    "(https://www.reddit.com/r/HueForge/comments/15vm0g2/, pastebin.com/TK8euv8r)"
)
HF_SUNLU_SRC = (
    "HueForge official vendor library Sunlu.json "
    "(https://shop.thehueforge.com/pages/affiliates, "
    "https://cdn.shopify.com/s/files/1/0737/9632/1561/files/Sunlu.json?v=1726174731)"
)


def fc_src(row: dict) -> str:
    url = row.get("url") or f"https://filamentcolors.xyz/swatch/{row.get('slug')}/"
    return f"filamentcolors.xyz measured swatch {url}"


def fc_lookup(brand: str, type_names: list[str], color_names: list[str]) -> dict | None:
    type_set = {t.lower() for t in type_names}
    color_set = {c.lower() for c in color_names}
    brand_l = brand.lower()
    hits = [
        r
        for r in fc_rows
        if r["manufacturer"].lower() == brand_l
        and (r.get("type") or "").lower() in type_set
        and (r.get("color_name") or "").lower() in color_set
    ]
    # Prefer a row that has TD
    hits_td = [r for r in hits if r.get("td") is not None]
    return (hits_td or hits or [None])[0]


# Ganja-Panda standard Elegoo PLA (RFID hex + TD-1S)
elegoo_pla_td1s = {}
for f in elegoo_td1s:
    elegoo_pla_td1s[f["Name"].strip().lower()] = {
        "hex": norm_hex(f["Color"]),
        "td": f["Transmissivity"],
        "uuid": f.get("uuid"),
    }

# Elegoo Matte community JSON, keyed by official color name
MATTE_PASTEBIN_NAME_MAP = {
    "matte black": "Matte Black",
    "matte white": "Matte White",
    "matte ruby red": "Ruby Red",
    "matte grey": "Slate Grey",
    "matte lavender purple": "Lavender Purple",
    "matte navy blue": "Navy Blue",
    "matte yellow sunshine": "Sunshine Yellow",
    "matte teal green": "Teal Green",
    "matte ice blue": "Ice Blue",
    "matte beige": "Beige",
    "matte mint green": "Mint Green",
}
elegoo_matte_meas = {}
for f in elegoo_matte_pb:
    official_name = MATTE_PASTEBIN_NAME_MAP.get(f["Name"].strip().lower())
    if not official_name:
        continue
    elegoo_matte_meas[official_name.lower()] = {
        "hex": norm_hex(f["Color"]),
        "td": f["Transmissivity"],
        "pastebin_name": f["Name"],
    }

# Official HueForge Sunlu library, PLA-family only (skip PETG)
hf_sunlu_by_key = {}
merged_hf_keys: set[tuple] = set()
for f in official_sunlu:
    if (f.get("Type") or "").upper() == "PETG":
        continue
    brand = f["Brand"].strip()
    typ = f["Type"].strip()
    # Map official HF brand/type to a line label
    if brand == "Sunlu Matte":
        line = "PLA Matte"
    elif brand == "Sunlu Meta":
        line = "PLA Meta"
    elif typ == "PLA+":
        line = "PLA+"
    else:
        line = typ  # PLA
    key = (line, f["Name"].strip().lower())
    hf_sunlu_by_key[key] = f


# ---------------------------------------------------------------------------
# Official current catalogs (color names from brand sites, 2026-11-30)
# ---------------------------------------------------------------------------

ELEGOO_CATALOG = {
    "PLA": [
        # Standard / RFID PLA, 40 colors from elegoo.com PLA product variants
        "Black", "White", "Grey", "Neon Green", "Dark Blue", "Red", "Yellow",
        "Orange", "Pink", "Purple", "Translucent", "Sky Blue", "Sea Green",
        "Space Grey", "Wood color", "Brown", "Beige", "Ocean Blue",
        "Mango Yellow", "Olive Green", "Teal Green", "Bone White",
        "Porcelain White", "Pumpkin Orange", "Sakura Pink", "Cherry Red",
        "Chocolate Brown", "Coffee Brown", "Chestnut Black", "Midnight Black",
        "Oak Wood Color", "True Green", "Lavender Purple", "Burgundy Red",
        "Cold White", "Light Blue", "Green", "Blue", "Dark Purple", "True Red",
    ],
    "PLA Basic": [
        "Black", "Red", "Yellow", "Cyan", "Purple", "Cocoa Brown", "Hot Pink",
        "Sunflower Yellow", "Cobalt Blue", "Apple Green", "Turquoise Green",
        "White", "Grey", "Beige", "Pink", "Translucent", "Green", "Misty Blue",
        "Orange", "Deep Grey", "Light Cyan", "Megenta", "Cream Yellow",
        "Dark Green", "Olive Green",
    ],
    "PLA+": [
        "Beige", "Black", "Blue", "Bone White", "Brown", "Cherry Red",
        "Chestnut Black", "Chocolate Brown", "Coffee Brown", "Green", "Grey",
        "Lavender Purple", "Magenta", "Mango Yellow", "Midnight Black",
        "Oak Wood Color", "Ocean Blue", "Olive Green", "Orange", "Pink",
        "Porcelain White", "Pumpkin Orange", "Purple", "Red", "Sakura Pink",
        "Sea Green", "Sky Blue", "Space Grey", "Teal Green", "Translucent",
        "True Green", "True Red", "White", "Wood color", "Yellow",
    ],
    "PLA Matte": [
        "Beige", "Earth Brown", "Ice Blue", "Lavender Purple", "Matte Black",
        "Matte White", "Mint Green", "Navy Blue", "Orange", "Ruby Red",
        "Sakura Pink", "Slate Grey", "Sunshine Yellow", "Teal Green",
    ],
    "PLA Silk": [
        "Silk Black", "Silk Black Green", "Silk Black Purple", "Silk Black Red",
        "Silk Blue Green", "Silk Blue Green Orange", "Silk Blue Magenta",
        "Silk Blue Purple", "Silk Blue Purple Black", "Silk Bluish Purple",
        "Silk Copper", "Silk Coral Pink", "Silk Gold", "Silk Golden Yellow",
        "Silk Gradient Mystic Forest", "Silk Gradient Rainbow Candy",
        "Silk Gradient Starry Night", "Silk Gradient Summer Lagoon",
        "Silk Green Purple Copper", "Silk Green Red", "Silk Holly Green",
        "Silk Mint Green", "Silk Peach Pink", "Silk Red Blue Green",
        "Silk Red Yellow Blue", "Silk Sakura Pink", "Silk Silver",
        "Silk Sky Blue", "Silk True Red", "Silk White", "Silk Yellow Green",
        "Silk Yellow Purple",
    ],
    "PLA Galaxy": ["Galaxy Black", "Galaxy Peacock Blue", "Galaxy Purple"],
    "PLA Sparkle": [
        "Sparkle Black", "Sparkle Dark Grey", "Sparkle Gold", "Sparkle Green",
        "Sparkle Purplish Grey", "Sparkle Red", "Sparkle Turquoise",
    ],
    "PLA Pro": [
        "Black", "Blue", "Burgundy Red", "Green", "Grey", "Light Blue",
        "Purple", "Silver", "White", "Yellow",
    ],
    "Rapid PLA+": [
        "Beige", "Black", "Blue", "Bone White", "Brown", "Chestnut Black",
        "Chocolate Brown", "Coffee Brown", "Green", "Grey", "Lavender Purple",
        "Mango Yellow", "Midnight Black", "Oak Wood Color", "Ocean Blue",
        "Olive Green", "Orange", "Porcelain White", "Pumpkin Orange", "Red",
        "Sakura Pink", "Silver", "Teal Green", "True Green", "White", "Yellow",
    ],
    "PLA-CF": ["Carbon Fiber Black"],
}

# Official unique swatch keys that clearly belong to a given Elegoo line.
# Shared generic names (black, red, grey...) are applied separately.
ELEGOO_LINE_UNIQUE_SWATCH = {
    "PLA Basic": {
        "cyan", "cocoa brown", "hot pink", "sunflower yellow", "cobalt blue",
        "apple green", "turquoise green",
    },
    "PLA Matte": {
        "matte black", "matte white", "ruby red", "navy blue", "teal green",
        "sunshine yellow", "slate grey", "lavender purple", "sakura pink",
        "ice blue", "mint green",
        # beige is in the matte group on the site list but also a generic earlier beige
    },
    "PLA Silk": {
        "silk gold", "silk silver", "silk coral pink", "silk mint green",
        "silk bronze", "silk copper", "silk white",
    },
    "PLA Pro": {"silver", "burgundy red", "light blue"},
    "PLA-CF": {"carbon fiber black"},
}

# Generic Elegoo swatch names safe to use across solid-color PLA lines
# (not applied to Matte/Silk/Galaxy/Sparkle/CF, which have distinct finishes).
ELEGOO_GENERIC_SOLID = {
    "black", "white", "grey", "red", "yellow", "orange", "pink", "purple",
    "green", "beige", "brown", "sky blue", "sea green", "space grey",
    "wood color", "burgundy red", "light blue", "silver",
}


SUNLU_OFFICIAL_HEX = {
    # https://www.sunlu.com/products/pla-3d-printing-filament
    "PLA": {
        "Grey": "#75787B",
        "Black": "#000000",
        "Red": "#BC2726",
        "Yellow": "#FFF13F",
        "Green": "#1DAA27",
        "Cyan": "#00A3E0",
        "Beige": "#F0E0D6",
        "Ceramic": "#F4F9FF",
        "Bone White": "#EEE7D4",
        "Oak": "#C2B29A",
        "Vivid Yellow": "#EAC642",
        "Coffee Brown": "#623412",
        "Magenta": "#D9027D",
        "Roasted Chestnut": "#1D0E07",
        "Olive Green": "#5A6D3D",
        "Sunny Orange": "#ED7334",
        "Midnight": "#28334A",
        "Klein Blue": "#1729AB",
        "Lavender Purple": "#685BC7",
        "White": "#FFFFFF",
    },
    # https://www.sunlu.com/products/pla-plus-filament
    "PLA+": {
        "Grey": "#75787B",
        "White": "#FFFFFF",
        "Black": "#000000",
        "Red": "#BC2726",
        "Yellow": "#FFF13F",
        "Green": "#1DAA27",
        "Cyan": "#00A3E0",
        "Beige": "#F0E0D6",
        "Ceramic": "#F4F9FF",
        "Bone White": "#EEE7D4",
        "Oak": "#C2B29A",
        "Vivid Yellow": "#EAC642",
        "Coffee Brown": "#362111",
        "Magenta": "#C52E79",
        "Roasted Chestnut": "#1D0E07",
        "Olive Green": "#5A6D3D",
        "Sunny Orange": "#ED7334",
        "Midnight": "#28334A",
        "Klein Blue": "#1729AB",
        "Lavender Purple": "#685BC7",
    },
    # https://www.sunlu.com/products/pla-plus-2.0-3d-printing-filament (same published table as PLA+)
    "PLA+ 2.0": {
        "Grey": "#75787B",
        "White": "#FFFFFF",
        "Black": "#000000",
        "Red": "#BC2726",
        "Yellow": "#FFF13F",
        "Green": "#1DAA27",
        "Cyan": "#00A3E0",
        "Beige": "#F0E0D6",
        "Ceramic": "#F4F9FF",
        "Bone White": "#EEE7D4",
        "Oak": "#C2B29A",
        "Vivid Yellow": "#EAC642",
        "Coffee Brown": "#362111",
        "Magenta": "#C52E79",
        "Roasted Chestnut": "#1D0E07",
        "Olive Green": "#5A6D3D",
        "Sunny Orange": "#ED7334",
        "Midnight": "#28334A",
        "Klein Blue": "#1729AB",
        "Lavender Purple": "#685BC7",
    },
    # https://www.sunlu.com/products/pla-matte-filament
    "PLA Matte": {
        "Grey": "#75787B",
        "White": "#FFFFFF",
        "Black": "#000000",
        "Red": "#BC2726",
        "Yellow": "#FFF13F",
        "Green": "#1DAA27",
        "Pink": "#E684B4",
        "Bone White": "#EEE7D4",
        "Oak": "#C2B29A",
        "Clay": "#978F81",
        "Sunny Orange": "#ED7334",
        "Sprout Green": "#DDF650",
        "Olive Green": "#5A6D3D",
        "Ocean Blue": "#A6D4E8",
        "Klein Blue": "#1729AB",
        "Lavender Purple": "#685BC7",
    },
    # https://www.sunlu.com/products/261 and /products/pla-meta-filament
    "PLA Meta": {
        "Grey": "#75787B",
        "Black": "#000000",
        "Teal": "#009CA6",
        "Cream White": "#EEE7D4",
        "Cherry Red": "#ED374D",
        "Sunny Orange": "#FC8B4C",
        "Lemon Yellow": "#FBF9AF",
        "Olive Green": "#5A6D3D",
        "Mint Green": "#03CCB5",
        "Sky Blue": "#0AB4E5",
        "Taro Purple": "#AF98DF",
        "Sakura Pink": "#FDD4DE",
        "Chocolate": "#895A4E",
        "White": "#FFFFFF",
        "Ice Blue": "#9FECF7",
        "Apple Green": "#A9EAA7",
    },
    # https://www.sunlu.com/products/244
    "Silk PLA+": {
        "Light Gold": "#F1BE48",
        "White": "#FFFFF9",
        "Grey": "#7F95A5",
        "Black": "#1D1C1B",
        "Red": "#E13E52",
        "Orange": "#FF7F32",
        "Yellow": "#F7DE02",
        "Green": "#04C7B1",
        "Blue": "#00AAEA",
        "Pink": "#FFC2D8",
        "Silver": "#91A2C0",
        "Brass": "#FFAE11",
        "Red Copper": "#A45E49",
        "Bronze": "#779E7C",
        "Candy Dandy": "#FB637E",
        "Black Jade": "#3D493E",
    },
    # https://www.sunlu.com/products/350
    "Silk PLA+ 2.0": {
        "Violet": "#753BBD",
        "Black": "#000000",
        "Copper Red": "#A55F49",
        "Silver": "#919CAC",
        "Titanium Steel": "#8C8B89",
        "Light Gilded Gold": "#AC906A",
        "Gold": "#F1BE48",
        "Metallic Green": "#679A6F",
        "Glossy Lake Cyan": "#009CA6",
        "Shiny Blue": "#0072CE",
        "Vivid Rose": "#E31C79",
        "Luxury Bright Red": "#D6001C",
        "Satin Glow Orange": "#FF6720",
        "Soft Satin Pink": "#F8B5C4",
        "Streamer Blue": "#A7C6ED",
        "White": "#FFFFFF",
    },
    # https://www.sunlu.com/products/galaxy-pla-filament — names only, no official hex
    "PLA Galaxy": ["Starlit Flow", "Galaxy Green", "Stardust Purple", "Star Brown"],
    # https://www.sunlu.com/products/pla-metallic-3d-printing-filament
    "PLA Metallic": {
        "Marrakech Bronze": "#946B3A",
        "Brass Gold": "#796734",
        "Azurite": "#295D8A",
    },
    # https://www.sunlu.com/products/wood-pla-filament
    "PLA Wood": {
        "Wood": "#AA876E",
        "Maple Wood": "#DBB690",
        "Walnut Wood": "#58473F",
        "Cherry Wood": "#AC7575",
    },
    # https://www.sunlu.com/products/rainbow-pla-filament — names only
    "PLA Rainbow": ["Rainbow01", "Rainbow02", "Rainbow03", "Rainbow04"],
    # https://www.sunlu.com/products/glow-in-the-dark-pla-filament
    "PLA Glow": {
        "Cyber Orange": "#FF833F",
        "Future Green": "#42E726",
        "Tech Blue": "#0073CB",
        "Glow in the Dark White (to Green)": "#DCEABE",
        "Glow in the Dark White (to Blue)": "#F1F4ED",
    },
}

SUNLU_HEX_PAGE = {
    "PLA": "https://www.sunlu.com/products/pla-3d-printing-filament",
    "PLA+": "https://www.sunlu.com/products/pla-plus-filament",
    "PLA+ 2.0": "https://www.sunlu.com/products/pla-plus-2.0-3d-printing-filament",
    "PLA Matte": "https://www.sunlu.com/products/pla-matte-filament",
    "PLA Meta": "https://www.sunlu.com/products/pla-meta-filament",
    "Silk PLA+": "https://www.sunlu.com/products/244",
    "Silk PLA+ 2.0": "https://www.sunlu.com/products/350",
    "PLA Galaxy": "https://www.sunlu.com/products/galaxy-pla-filament",
    "PLA Metallic": "https://www.sunlu.com/products/pla-metallic-3d-printing-filament",
    "PLA Wood": "https://www.sunlu.com/products/wood-pla-filament",
    "PLA Rainbow": "https://www.sunlu.com/products/rainbow-pla-filament",
    "PLA Glow": "https://www.sunlu.com/products/glow-in-the-dark-pla-filament",
}


def sunlu_official_src(line: str) -> str:
    return f"Sunlu official color table ({SUNLU_HEX_PAGE[line]}, fetched 2026-11-30)"


# filamentcolors type names that correspond to our line labels
FC_TYPE_FOR_LINE = {
    # Only exact filamentcolors type names for that line — never fall back to
    # a sibling PLA family (e.g. do not use standard PLA TD for PLA Basic).
    ("Elegoo", "PLA"): ["PLA"],
    ("Elegoo", "PLA+"): ["PLA+"],
    ("Elegoo", "PLA Matte"): ["Matte PLA", "PLA Matte"],
    ("Elegoo", "PLA Silk"): ["Silk PLA"],
    ("Elegoo", "PLA Pro"): ["PLA Pro"],
    ("Elegoo", "PLA Galaxy"): ["PLA Galaxy"],
    ("Elegoo", "PLA Basic"): ["PLA Basic"],
    ("Sunlu", "PLA"): ["PLA"],
    ("Sunlu", "PLA+"): ["PLA+"],
    ("Sunlu", "PLA Matte"): ["Matte PLA", "PLA Matte"],
    ("Sunlu", "PLA Meta"): ["PLA Meta"],
    ("Sunlu", "Silk PLA+"): ["Silk PLA+"],
    ("Sunlu", "PLA Galaxy"): ["PLA Galaxy"],
    ("Sunlu", "PLA Wood"): ["PLA Wood"],
    ("Sunlu", "PLA Glow"): ["Glow PLA"],
}

# Aliases when looking up filamentcolors / HF by color name
COLOR_LOOKUP_ALIASES = {
    ("Elegoo", "PLA", "Translucent"): ["Translucent", "Clear"],
    ("Elegoo", "PLA Basic", "Translucent"): ["Translucent", "Clear"],
    ("Elegoo", "PLA+", "Translucent"): ["Translucent", "Clear"],
    ("Elegoo", "PLA Galaxy", "Galaxy Black"): ["Galaxy Black"],
    ("Elegoo", "PLA Galaxy", "Galaxy Purple"): ["Galaxy Purple"],
    ("Elegoo", "PLA Silk", "Silk Copper"): ["Silk Copper", "Copper"],
    ("Elegoo", "PLA Silk", "Silk Silver"): ["Silk Silver", "Silver"],
    ("Elegoo", "PLA Silk", "Silk Green Red"): ["Silk Green Red", "Red/Green", "Green Red"],
    ("Elegoo", "PLA Silk", "Silk Gold"): ["Silk Gold", "Gold"],
    ("Elegoo", "PLA Silk", "Silk Coral Pink"): ["Silk Coral Pink", "Coral Pink"],
    ("Elegoo", "PLA Silk", "Silk Black Red"): ["Silk Black Red", "Black Red"],
    ("Sunlu", "PLA Wood", "Walnut Wood"): ["Walnut Wood", "Walnut"],
    ("Sunlu", "PLA Galaxy", "Galaxy Green"): ["Galaxy Green"],
    ("Sunlu", "PLA Galaxy", "Star Brown"): ["Star Brown"],
}


# ---------------------------------------------------------------------------
# Build catalog rows
# ---------------------------------------------------------------------------

rows: list[dict] = []
# For JSON: track official HF records to reuse uuid / brand / type / hex+td pair
json_overrides: dict[tuple, dict] = {}


def add_row(
    brand: str,
    line: str,
    color_name: str,
    hex_val: str,
    td_val,
    hex_src: str,
    td_src: str,
    extra: dict | None = None,
):
    rows.append({
        "brand": brand,
        "line": line,
        "color_name": color_name,
        "hex": norm_hex(hex_val),
        "td": fmt_td(td_val) if td_val is not None and td_val != "" else "",
        "source": source_join(hex_src, td_src),
        "_hex_src": hex_src,
        "_td_src": td_src,
        **(extra or {}),
    })


def elegoo_hex_for(line: str, color: str) -> tuple[str, str]:
    """Return (hex, source) for an official Elegoo catalog color. Never invent."""
    key = color.lower()

    # 1. RFID hex is specific to standard Elegoo PLA (the 15 measured colors)
    if line == "PLA" and key in elegoo_pla_td1s:
        return elegoo_pla_td1s[key]["hex"], ELEGOO_RFID_SRC

    # 2. Line-unique official swatches
    unique = ELEGOO_LINE_UNIQUE_SWATCH.get(line, set())
    if key in unique and key in elegoo_swatch:
        return elegoo_swatch[key], ELEGOO_SWATCH_SRC

    # 3. Generic solid swatches, only on solid (non-effect) lines
    solid_lines = {"PLA", "PLA Basic", "PLA+", "PLA Pro", "Rapid PLA+"}
    if line in solid_lines and key in ELEGOO_GENERIC_SOLID and key in elegoo_swatch:
        # Don't override a more specific RFID already handled
        return elegoo_swatch[key], ELEGOO_SWATCH_SRC + " (shared color-name swatch, not line-specific)"

    # 4. PLA Matte Beige: a generic beige swatch exists AND a community hex exists;
    #    official unique list didn't include beige as unique. Prefer official generic
    #    only if we clearly want it; safer to use official generic beige? The matte
    #    group on the site does include beige as a later generic key, but the early
    #    'beige' #F4E0B8 is the standard PLA beige. Do not use it for Matte.
    return "", ""


def td_from_fc(brand: str, line: str, color: str) -> tuple[str | None, str, dict | None]:
    types = FC_TYPE_FOR_LINE.get((brand, line), [])
    aliases = COLOR_LOOKUP_ALIASES.get((brand, line, color), [color])
    rec = fc_lookup(brand, types, aliases)
    if rec and rec.get("td") is not None:
        return rec["td"], fc_src(rec), rec
    return None, "", rec


# --- Elegoo official catalog ---
for line, colors in ELEGOO_CATALOG.items():
    for color in colors:
        hx, hx_src = elegoo_hex_for(line, color)
        td, td_src = None, ""

        if line == "PLA" and color.lower() in elegoo_pla_td1s:
            td = elegoo_pla_td1s[color.lower()]["td"]
            td_src = ELEGOO_TD1S_SRC

        if line == "PLA Matte" and color.lower() in elegoo_matte_meas:
            meas = elegoo_matte_meas[color.lower()]
            if not hx:
                hx, hx_src = meas["hex"], ELEGOO_MATTE_SRC + f" (listed as '{meas['pastebin_name']}')"
            td, td_src = meas["td"], ELEGOO_MATTE_SRC + f" (listed as '{meas['pastebin_name']}')"

        if td is None:
            fctd, fcsrc, fcrec = td_from_fc("Elegoo", line, color)
            if fctd is not None:
                td, td_src = fctd, fcsrc
            if not hx and fcrec and fcrec.get("hex"):
                aliases = {a.lower() for a in COLOR_LOOKUP_ALIASES.get(("Elegoo", line, color), [color])}
                if (fcrec.get("color_name") or "").lower() in aliases:
                    hx, hx_src = fcrec["hex"], fc_src(fcrec)

        # Explicit cross-type lookups that filamentcolors labeled under a neighboring type
        # but that unambiguously name this catalog color.
        if line == "PLA" and color.lower() == "translucent" and td is None:
            rec = fc_lookup("Elegoo", ["PLA"], ["Clear", "Translucent"])
            if rec:
                if rec.get("td") is not None:
                    td, td_src = rec["td"], fc_src(rec)
                if not hx and rec.get("hex"):
                    hx, hx_src = rec["hex"], fc_src(rec)
        if line == "PLA Galaxy" and td is None:
            rec = fc_lookup("Elegoo", ["PLA"], [color, color.replace("Galaxy ", "")])
            if rec and (rec.get("color_name") or "").lower() == color.lower():
                if rec.get("td") is not None:
                    td, td_src = rec["td"], fc_src(rec)
                if not hx and rec.get("hex"):
                    hx, hx_src = rec["hex"], fc_src(rec)
        if line == "PLA Silk" and color == "Silk Black Red" and td is None:
            rec = fc_lookup("Elegoo", ["PLA"], ["Silk Black Red"])
            if rec:
                if rec.get("td") is not None:
                    td, td_src = rec["td"], fc_src(rec)
                if not hx and rec.get("hex"):
                    hx, hx_src = rec["hex"], fc_src(rec)

        add_row("Elegoo", line, color, hx, td, hx_src, td_src)


# --- Sunlu official catalog ---
for line, data in SUNLU_OFFICIAL_HEX.items():
    if isinstance(data, list):
        colors = [(c, "", "") for c in data]
    else:
        colors = [(c, norm_hex(h), sunlu_official_src(line)) for c, h in data.items()]

    for color, hx, hx_src in colors:
        td, td_src = None, ""

        # HueForge official library, same line + name. Only attach that TD to
        # the current official catalog color when the official hex and the
        # HueForge library hex agree closely; otherwise keep the official
        # HueForge profile as a separate library-extra row (same name can
        # mean a different batch or formulation).
        hf = hf_sunlu_by_key.get((line, color.lower()))
        if hf is not None:
            hf_hex = norm_hex(hf.get("Color"))
            if not hx or not hf_hex or _hex_close(hx, hf_hex):
                td, td_src = hf["Transmissivity"], HF_SUNLU_SRC
                json_overrides[("Sunlu", line, color)] = hf
                merged_hf_keys.add((line, color.lower()))
            # else: leave catalog TD unset here; the unmatched HF entry is
            # added later as "<line> (HueForge official library)".

        if td is None:
            fctd, fcsrc, fcrec = td_from_fc("Sunlu", line, color)
            if fctd is not None:
                td, td_src = fctd, fcsrc
            if not hx and fcrec and fcrec.get("hex"):
                aliases = {a.lower() for a in COLOR_LOOKUP_ALIASES.get(("Sunlu", line, color), [color])}
                if (fcrec.get("color_name") or "").lower() in aliases:
                    hx, hx_src = fcrec["hex"], fc_src(fcrec)

        add_row("Sunlu", line, color, hx, td, hx_src, td_src)


# --- Additional official HueForge Sunlu entries not merged into the current catalog ---
catalog_keys = {(r["brand"], r["line"], r["color_name"].lower()) for r in rows}
for (line, name_l), f in hf_sunlu_by_key.items():
    color = f["Name"].strip()
    # Skip only if this official profile was merged into the current catalog row
    if (line, name_l) in merged_hf_keys:
        continue
    add_row(
        "Sunlu",
        f"{line} (HueForge official library)",
        color,
        f["Color"],
        f["Transmissivity"],
        HF_SUNLU_SRC + " — not on the current sunlu.com color table for this line (as of 2026-11-30), or published under a different hex/name",
        HF_SUNLU_SRC,
        extra={"_hf": f},
    )


# ---------------------------------------------------------------------------
# Write CSV
# ---------------------------------------------------------------------------

# Stable sort: Elegoo first, then Sunlu; standard PLA first within brand; then name
LINE_ORDER = [
    "PLA", "PLA Basic", "PLA+", "PLA+ 2.0", "PLA Matte", "PLA Meta",
    "PLA Silk", "Silk PLA+", "Silk PLA+ 2.0", "PLA Pro", "Rapid PLA+",
    "PLA Galaxy", "PLA Sparkle", "PLA Metallic", "PLA Wood", "PLA Rainbow",
    "PLA Glow", "PLA-CF",
    "PLA (HueForge official library)",
    "PLA+ (HueForge official library)",
    "PLA Matte (HueForge official library)",
    "PLA Meta (HueForge official library)",
]


def sort_key(r):
    brand_i = 0 if r["brand"] == "Elegoo" else 1
    try:
        line_i = LINE_ORDER.index(r["line"])
    except ValueError:
        line_i = 99
    return (brand_i, line_i, r["color_name"].lower())


rows_sorted = sorted(rows, key=sort_key)

csv_path = ROOT / "filaments.csv"
with csv_path.open("w", newline="", encoding="utf-8") as fh:
    w = csv.DictWriter(fh, fieldnames=["brand", "line", "color_name", "hex", "td", "source"])
    w.writeheader()
    for r in rows_sorted:
        w.writerow({k: r[k] for k in ["brand", "line", "color_name", "hex", "td", "source"]})


# ---------------------------------------------------------------------------
# HueForge-importable JSON (only entries with both hex and TD)
# Format confirmed from official vendor JSONs + HueForge community library template:
# https://github.com/thehueforge/hueforge-community-library-example
# Required: Brand, Color, Name, Owned, Transmissivity, Type, uuid (braced)
# Optional: Tags, Secondary_Color, Secondary_Strength, Secondary_Type
# ---------------------------------------------------------------------------

TYPE_FOR_LINE = {
    "PLA": "PLA",
    "PLA Basic": "PLA",
    "PLA+": "PLA+",
    "PLA+ 2.0": "PLA+",
    "PLA Matte": "PLA",
    "PLA Meta": "PLA",
    "PLA Silk": "PLA",
    "Silk PLA+": "PLA+",
    "Silk PLA+ 2.0": "PLA+",
    "PLA Pro": "PLA",
    "Rapid PLA+": "PLA+",
    "PLA Galaxy": "PLA",
    "PLA Sparkle": "PLA",
    "PLA Metallic": "PLA",
    "PLA Wood": "PLA",
    "PLA Rainbow": "PLA",
    "PLA Glow": "PLA",
    "PLA-CF": "PLA",
    "PLA (HueForge official library)": "PLA",
    "PLA+ (HueForge official library)": "PLA+",
    "PLA Matte (HueForge official library)": "PLA",
    "PLA Meta (HueForge official library)": "PLA",
}

BRAND_FOR = {
    ("Sunlu", "PLA Matte"): "Sunlu Matte",
    ("Sunlu", "PLA Meta"): "Sunlu Meta",
    ("Sunlu", "PLA Matte (HueForge official library)"): "Sunlu Matte",
    ("Sunlu", "PLA Meta (HueForge official library)"): "Sunlu Meta",
}


def braced_uuid(existing: str | None = None) -> str:
    if existing and re.fullmatch(r"\{[0-9a-fA-F-]{36}\}", existing):
        return existing
    return "{" + str(uuid.uuid4()) + "}"


filaments_json = []
for r in rows_sorted:
    if not r["hex"] or r["td"] == "":
        continue
    hf = r.get("_hf") or json_overrides.get((r["brand"], r["line"].replace(" (HueForge official library)", ""), r["color_name"]))
    # Only reuse official record when it is the actual official row (library extras)
    official = None
    if r.get("_hf"):
        official = r["_hf"]
    elif json_overrides.get((r["brand"], r["line"], r["color_name"])) and r["_td_src"] == HF_SUNLU_SRC:
        official = json_overrides[(r["brand"], r["line"], r["color_name"])]

    if official:
        entry = {
            "Brand": official["Brand"],
            "Color": norm_hex(r["hex"]) if r["hex"] else norm_hex(official["Color"]),
            "Name": official["Name"],
            "Owned": True,
            "Transmissivity": float(official["Transmissivity"]),
            "Type": official["Type"],
            "uuid": official["uuid"],
        }
        # If we kept official TD but official-manufacturer hex, Color may differ from official
        entry["Color"] = r["hex"]
        entry["Transmissivity"] = float(r["td"])
        tags = [r["line"], "catalog" if "HueForge official library" not in r["line"] else "hueforge-official-library"]
        entry["Tags"] = tags
        filaments_json.append(entry)
        continue

    typ = TYPE_FOR_LINE.get(r["line"], "PLA")
    brand = BRAND_FOR.get((r["brand"], r["line"]), r["brand"])
    name = r["color_name"]
    # Distinguish lines that share Type PLA by putting line in the name when needed
    if r["line"] in {"PLA Matte", "PLA Silk", "PLA Basic", "PLA Pro", "PLA Galaxy", "PLA Sparkle", "PLA Metallic", "PLA Wood", "PLA Rainbow", "PLA Glow", "PLA-CF", "PLA Meta"}:
        # Keep official catalog color name; encode line via Brand or Tags
        pass
    if r["brand"] == "Elegoo" and r["line"] == "PLA Matte":
        brand = "Elegoo"
        typ = "PLA"
    if r["brand"] == "Elegoo" and r["line"] == "PLA Silk":
        typ = "PLA"
    if r["brand"] == "Elegoo" and r["line"] == "PLA Basic":
        typ = "PLA"
    entry = {
        "Brand": brand,
        "Color": r["hex"],
        "Name": name,
        "Owned": True,
        "Transmissivity": float(r["td"]),
        "Type": typ,
        "uuid": braced_uuid(),
        "Tags": [r["line"], "elegoo-preferred" if r["brand"] == "Elegoo" else "sunlu"],
    }
    filaments_json.append(entry)


json_path = ROOT / "Elegoo_Sunlu_PLA_HueForge.json"
json_path.write_text(json.dumps({"Filaments": filaments_json}, indent=4) + "\n", encoding="utf-8")

# Also copy official Sunlu vendor JSON for drop-in use
official_copy = ROOT / "Sunlu_HueForge_official.json"
official_copy.write_text((SRC / "Sunlu_hueforge_official.json").read_text(encoding="utf-8"), encoding="utf-8")


# ---------------------------------------------------------------------------
# Stats
# ---------------------------------------------------------------------------
def stats(subset):
    n = len(subset)
    n_td = sum(1 for r in subset if r["td"] != "")
    n_hex = sum(1 for r in subset if r["hex"])
    n_both = sum(1 for r in subset if r["hex"] and r["td"] != "")
    n_neither = sum(1 for r in subset if not r["hex"] and r["td"] == "")
    return n, n_td, n_hex, n_both, n_neither

print("CSV rows", len(rows_sorted))
for brand in ("Elegoo", "Sunlu"):
    sub = [r for r in rows_sorted if r["brand"] == brand]
    n, n_td, n_hex, n_both, n_neither = stats(sub)
    print(f"{brand}: {n} colors, {n_td} with TD, {n_hex} with hex, {n_both} with both, {n_neither} fully unmeasured")
    from collections import Counter
    # per line
    lines = []
    for r in sub:
        lines.append(r["line"])
    for line in LINE_ORDER + sorted({l for l in lines if l not in LINE_ORDER}):
        ls = [r for r in sub if r["line"] == line]
        if not ls:
            continue
        n, n_td, n_hex, n_both, n_neither = stats(ls)
        print(f"  {line}: {n} colors, TD {n_td}, hex {n_hex}, both {n_both}")

print("JSON import entries", len(filaments_json))
print("Wrote", csv_path)
print("Wrote", json_path)
