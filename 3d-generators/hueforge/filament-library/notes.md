# Elegoo + Sunlu HueForge filament library

Built 30 November 2026 (America/New_York) for Mattheus’s HueForge photo / filament-painted prints (Bambu Lab P1P and Snapmaker U1). “Sunlight” in the original request is treated as **Sunlu**. Elegoo is the preferred brand when choosing a starter stack.

No hex or Transmission Distance (TD) value in this library was invented. If a sourced measurement or official published value could not be found, the field is blank and the `source` column says `unmeasured`.

## Files

- `filaments.csv` — full inventory (current official catalog + unmatched official HueForge library entries).
- `Elegoo_Sunlu_PLA_HueForge.json` — HueForge-importable library. **Format confirmed** from HueForge’s own vendor JSONs and the official community-library template ([thehueforge/hueforge-community-library-example](https://github.com/thehueforge/hueforge-community-library-example)): a top-level `Filaments` array; each entry has `Brand`, `Color` (hex), `Name`, `Owned`, `Transmissivity` (TD), `Type`, and a unique braced `uuid`, plus optional `Tags`. Only colors that have **both** a sourced hex and a sourced TD are included (89 entries). `Owned` is set to `true` because this library assumes you have these spools.
- `Sunlu_HueForge_official.json` — untouched official HueForge vendor file for Sunlu (includes PETG; `Owned` is `false`). Drop-in copy of the file published at [shop.thehueforge.com/pages/affiliates](https://shop.thehueforge.com/pages/affiliates).
- `build_library.py` and `sources/` — rebuild script and raw source extracts. Not required to use the library.

**How to import the JSON:** save `Elegoo_Sunlu_PLA_HueForge.json` into your `HueForge/Filaments/Vendor Libraries/` folder (on macOS that is `~/Documents/HueForge/Filaments/Vendor Libraries/`) and restart HueForge, or use HueForge’s filament-library import if your version has one. If you also drop in the official `Sunlu_HueForge_official.json`, you will see some overlapping Sunlu colors; official UUIDs were reused so HueForge should treat those as the same official filaments rather than duplicates.

## Coverage (30 November 2026 catalogs)

Current official color names come from [elegoo.com/collections/pla-filament](https://www.elegoo.com/collections/pla-filament) and the matching product pages on [sunlu.com](https://www.sunlu.com/). Standard PLA is listed in full. PLA+, PLA Basic, PLA Matte, PLA Silk / Silk PLA+, PLA Pro, Rapid PLA+, Galaxy, Sparkle, Meta, Metallic, Wood, Rainbow, Glow, and PLA-CF are included as labeled optional lines.

| Brand | Current catalog colors | With sourced TD | With sourced hex | Both hex + TD | Fully unmeasured |
| --- | ---: | ---: | ---: | ---: | ---: |
| Elegoo | 193 | 39 | 94 | 39 | 99 |
| Sunlu | 144 | 26 | 138 | 26 | 6 |
| **Current catalog total** | **337** | **65** | **232** | **65** | **105** |

Sunlu has an additional **24** official HueForge library colors that are not on the current sunlu.com color tables, or that use a substantially different published hex for the same name (possible older batch / formulation). Those rows are labeled `PLA+ (HueForge official library)` (and similar). All 24 have both hex and TD.

**Entire CSV:** 361 rows; 89 with a sourced TD; 256 with a sourced hex.

### Elegoo, by line

| Line | Colors | TD | Hex | Notes |
| --- | ---: | ---: | ---: | --- |
| PLA (standard / RFID) | 40 | 16 | 20 | Best TD coverage. 15 colors from a BIQU TD-1S + RFID hex set; Translucent/Clear from filamentcolors.xyz |
| PLA Basic | 25 | 0 | 17 | Names and many official swatch hexes only |
| PLA+ | 35 | 3 | 15 | TD only for Black (0.2), Orange (5), Purple (2) |
| PLA Matte | 14 | 11 | 12 | Strong community TD coverage; Earth Brown, Orange, Sakura Pink lack TD |
| PLA Silk | 32 | 6 | 8 | Dual-color / gradient silks often have no single official hex |
| PLA Pro | 10 | 1 | 9 | Only Purple has a sourced TD (1.8) |
| Rapid PLA+ | 26 | 0 | 10 | |
| PLA Galaxy | 3 | 2 | 2 | Peacock Blue unmeasured |
| PLA Sparkle | 7 | 0 | 0 | Official swatches are images, not hex codes |
| PLA-CF | 1 | 0 | 1 | Carbon Fiber Black hex only |

### Sunlu, by current line

| Line | Colors | TD | Hex |
| --- | ---: | ---: | ---: |
| PLA | 20 | 5 | 20 |
| PLA+ | 20 | 8 | 20 |
| PLA+ 2.0 | 20 | 0 | 20 |
| PLA Matte | 16 | 4 | 16 |
| PLA Meta | 16 | 6 | 16 |
| Silk PLA+ | 16 | 1 | 16 |
| Silk PLA+ 2.0 | 16 | 0 | 16 |
| PLA Galaxy | 4 | 2 | 2 |
| PLA Metallic | 3 | 0 | 3 |
| PLA Wood | 4 | 0 | 4 |
| PLA Rainbow | 4 | 0 | 0 |
| PLA Glow | 5 | 0 | 5 |

Sunlu official color tables published a hex for almost every current solid color. TD coverage is much thinner, especially on PLA+ 2.0, Silk PLA+ 2.0, Wood, Metallic, Rainbow, and Glow.

## Sources and how values were chosen

**Hex, in order of preference**

1. Official brand color table (Sunlu product pages list Color / Hex Code).
2. Elegoo official collection swatches (`product-card-swatches-raw-data` on the US PLA collection page). Unique names (Apple Green, Matte Black, Cobalt Blue, etc.) are used with confidence. Shared names such as Red or Grey are marked “shared color-name swatch, not line-specific.”
3. Elegoo RFID filament-tag hex for the 15 standard PLA colors in the Ganja-Panda library (preferred over the shared site swatch for that standard PLA line).
4. filamentcolors.xyz colorimeter-measured printed swatches, only when no official hex exists for that color.

**TD, in order of preference**

1. HueForge official vendor library (`Sunlu.json`), when the official catalog hex and the library hex agree closely (same color, not just the same name).
2. Ganja-Panda BIQU TD-1S measurements for Elegoo standard PLA.
3. filamentcolors.xyz community TD, matched on brand + filament line + color name (no cross-line copying, e.g. standard PLA is never used as PLA Basic or PLA+).
4. Community HueForge JSON for Elegoo Matte (u/Pepsis__Formosa, r/HueForge, pastebin.com/TK8euv8r). Official names are used (e.g. pastebin “Matte Grey” → official “Slate Grey”).

If a HueForge official profile shares a name with a current catalog color but the hex is substantially different, the catalog row keeps the official hex and is left `unmeasured` for TD, and the HueForge profile is stored separately under `*(HueForge official library)*`. Example: current Sunlu PLA+ Green is `#1DAA27` with a filamentcolors TD of 5.2; the official HueForge “Green” is `#00F52C` at TD 10.

## Important caveats

- **Measure your own spools when you can.** TD varies by batch, pigment load, and meter (TD-1S, TD Free, visual test cards). Community and even official library values are a starting point, not a guarantee.
- **Elegoo standard PLA Space Grey is listed at TD 0.1** in the TD-1S set — the same as Black. Treat that as nearly opaque, not as a mid-grey, until you measure your spool.
- filamentcolors hex values are measured from printed swatches and often do not match a manufacturer’s marketed `#FFFFFF` / `#000000`. When an official hex exists, the CSV uses the official hex and only borrows the TD.
- 3dfilamentprofiles.com has additional community-voted TDs, but the site blocked direct fetches (HTTP 403/429 and an API key requirement), so those numbers were **not** copied into the CSV.
- Individual Reddit reports (including January 2026 Sunlu TD Free readings such as PLA White 1.44 / Black 0.03) disagree sharply with both the official HueForge library and filamentcolors. They are noted here only as a reminder of batch variance, not used as catalog TDs.
- Silk, sparkle, galaxy, wood, and glow filaments are poor first choices for photographic filament painting (sheen, flake, or glow breaks the usual TD model). They are in the inventory because they are current PLA-family colors, not because they belong in a photo stack.
- Elegoo’s US store lists one PLA Basic color as **Megenta** (their spelling); that official name is kept in the CSV.

## Suggested starter stack for photo prints

Elegoo-first, **only colors with a sourced TD**. A typical HueForge photo print wants an almost opaque dark base, one or two mid greys, a higher-TD white, then optional warm and cool accents.

**Core greyscale (print these first)**

| Role | Filament | Hex | TD |
| --- | --- | --- | ---: |
| Near-opaque base | Elegoo PLA Black | `#000000` | 0.1 |
| Dark mid-grey | Elegoo PLA Matte Slate Grey | `#969799` | 1.9 |
| Mid-grey | Elegoo PLA Grey | `#747C7E` | 2.5 |
| Highlight / white | Elegoo PLA White | `#FFFFFF` | 4.9 |

If a print needs more highlight layers, swap or add **Elegoo PLA Matte White** (`#F6F6F6`, TD 6.5). Do not use Elegoo PLA Space Grey as a grey step (TD 0.1).

**Useful accents (add as the photo needs them)**

| Role | Filament | Hex | TD |
| --- | --- | --- | ---: |
| Skin / warm mid | Elegoo PLA Beige | `#FFEEC5` | 2.3 |
| Warm shadow | Elegoo PLA Brown | `#9B6A4D` | 2.4 |
| Pink | Elegoo PLA Pink | `#FBAFBC` | 5.3 |
| Red | Elegoo PLA Red | `#FF0000` | 4.7 |
| Orange | Elegoo PLA Orange | `#E97B47` | 5.7 |
| Yellow | Elegoo PLA Yellow | `#FFC800` | 6.0 |
| Sky / cyan | Elegoo PLA Sky Blue | `#24A2CC` | 3.1 |
| Deep blue | Elegoo PLA Dark Blue | `#2323F7` | 2.8 |
| Green / teal | Elegoo PLA Sea Green | `#09C299` | 1.9 |
| Purple | Elegoo PLA Purple | `#9E69E8` | 2.1 |

A practical everyday set is the four-color greyscale plus Beige, Brown, Red, Yellow, and Sky Blue. Pull the other accents only when the image actually needs them, so you are not swapping eight or ten times on a simple portrait.

If an Elegoo color is out of stock and you must use Sunlu, the closest known-TD greyscale stand-ins are Sunlu PLA Black (TD 0.1), Sunlu PLA Grey (TD 1.3), and Sunlu PLA White (TD 7.1). Sunlu PLA Meta White (TD 8) is a high-TD white if you want more transition layers; Meta Black (TD 1) is *not* as opaque as the standard blacks above.
