#!/usr/bin/env python3
"""Build my_spools.csv and my_spools_HueForge.json from Mattheus's actual inventory."""
from __future__ import annotations

import csv
import json
import uuid
from pathlib import Path

OUT = Path(__file__).resolve().parent
# Same AutoForge/HFP namespace used for earlier .hfp files
_NS = uuid.UUID("5b0f6c2e-8a51-4d0e-9c3a-2f6d4b1e7a90")

# Official HueForge vendor-library UUIDs, reused only when hex+TD match closely.
UUID_POLYLITE_BEIGE = "{ad10bf8e-91fc-a96f-7947-5ba679425019}"  # official TD 1.5; hex updated #c6ad74 -> #c2ab72


def uid(*parts) -> str:
    return "{%s}" % uuid.uuid5(_NS, "|".join(str(p) for p in parts))


def td_val(x: float):
    return int(x) if float(x).is_integer() else float(x)


# Inventory: only spools in the photos / named by Mattheus.
# Hex is official manufacturer unless noted. His measured TDs win.
SPOOLS = [
    {
        "brand": "Elegoo",
        "line": "PLA",
        "color_name": "Black",
        "hex": "#000000",
        "td": 0.1,
        "json_brand": "Elegoo",
        "json_type": "PLA",
        "json_name": "Black",
        "uuid": "{287d6292-51dd-465c-83e2-c1974d65ac5e}",  # from Elegoo_Sunlu_PLA_HueForge.json
        "estimated": False,
        "source": (
            "Assumed from Mattheus ('I also have black and white'); treated as Elegoo PLA Black. "
            "hex and td: filaments.csv (Ganja-Panda Elegoo RFID hex + BIQU TD-1S measurement, "
            "https://github.com/Ganja-Panda/Elegoo-Centauri-Carbon-Series). Official values #000000 / TD 0.1."
        ),
    },
    {
        "brand": "Elegoo",
        "line": "PLA",
        "color_name": "White",
        "hex": "#FFFFFF",
        "td": 4.9,
        "json_brand": "Elegoo",
        "json_type": "PLA",
        "json_name": "White",
        "uuid": "{233a5696-5021-4b97-b161-7e1052d9050a}",  # from Elegoo_Sunlu_PLA_HueForge.json
        "estimated": False,
        "source": (
            "Assumed from Mattheus ('I also have black and white'); treated as Elegoo PLA White. "
            "hex and td: filaments.csv (Ganja-Panda Elegoo RFID hex + BIQU TD-1S measurement, "
            "https://github.com/Ganja-Panda/Elegoo-Centauri-Carbon-Series). Official values #FFFFFF / TD 4.9."
        ),
    },
    {
        "brand": "Sunlu",
        "line": "PLA",
        "color_name": "Beige",
        "hex": "#F0E0D6",
        "td": 7.6,
        "json_brand": "Sunlu",
        "json_type": "PLA",
        "json_name": "Beige",
        "uuid": uid("Sunlu", "PLA", "Beige", "#f0e0d6", 7.6),
        "estimated": False,
        "source": (
            "hex: Sunlu official color table (https://www.sunlu.com/products/pla-3d-printing-filament); "
            "td: Mattheus measured (handwritten TD=7.6 on the black-spool label). "
            "Label reads 'PLA Beige Ø1.75mm' (standard PLA, not PLA+)."
        ),
    },
    {
        "brand": "Sunlu",
        "line": "PLA",
        "color_name": "Oak",
        "hex": "#C2B29A",
        "td": 1.2,
        "json_brand": "Sunlu",
        "json_type": "PLA",
        "json_name": "Oak",
        "uuid": uid("Sunlu", "PLA", "Oak", "#c2b29a", 1.2),
        "estimated": False,
        "source": (
            "hex: Sunlu official color table (https://www.sunlu.com/products/pla-3d-printing-filament); "
            "td: Mattheus measured (handwritten TD=1.2 on the blue-spool label). "
            "Label reads 'PLA Oak', SKU 03360304A."
        ),
    },
    {
        "brand": "Sunlu",
        "line": "PLA",
        "color_name": "Coffee Brown",
        "hex": "#623412",
        "td": 0.29,
        "json_brand": "Sunlu",
        "json_type": "PLA",
        "json_name": "Coffee Brown",
        "uuid": uid("Sunlu", "PLA", "Coffee Brown", "#623412", 0.29),
        "estimated": False,
        "source": (
            "hex: Sunlu official color table (https://www.sunlu.com/products/pla-3d-printing-filament); "
            "td: community TD Free measurement of Sunlu PLA Coffee Brown, "
            "r/HueForge 2026-01-19 by u/Thediverdk (https://www.reddit.com/r/HueForge/comments/1qh7kue/sunlu_filament_td_values/). "
            "3dfilamentprofiles.com also lists TD 0.1 (6 votes) but under hex #362111, which is Sunlu's official PLA+ Coffee Brown hex, not this standard-PLA #623412. "
            "Label on this spool: 'PLA Coffee Brown Ø1.75mm 1kg', SKU 07060303A. "
            "Do not use the official HueForge 'Sunlu Coffee' PLA+ profile (#977133, TD 3) — that is a different, lighter color."
        ),
    },
    {
        "brand": "Sunlu",
        "line": "PLA Matte",
        "color_name": "Sunny Orange",
        "hex": "#ED7334",
        "td": 2.7,
        "json_brand": "Sunlu Matte",
        "json_type": "PLA",
        "json_name": "Sunny Orange",
        "uuid": uid("Sunlu Matte", "PLA", "Sunny Orange", "#ed7334", 2.7),
        "estimated": False,
        "source": (
            "hex: Sunlu official color table (https://www.sunlu.com/products/pla-matte-filament); "
            "td: filamentcolors.xyz measured swatch (already in filaments.csv) "
            "https://filamentcolors.xyz/swatch/sunlu-sunny-orange-matte. "
            "Label reads 'PLA Matte Filament Sunny Orange', SKU 06360524A. "
            "Not the official HueForge PLA+ Sunny Orange (#ff7713, TD 8)."
        ),
    },
    {
        "brand": "Bambu Lab",
        "line": "PLA Matte",
        "color_name": "Caramel",
        "hex": "#AE835B",
        "td": 1.5,
        "json_brand": "BambuLab Matte",
        "json_type": "PLA",
        "json_name": "Caramel",
        "uuid": uid("BambuLab Matte", "PLA", "Caramel", "#ae835b", 1.5),
        "estimated": False,
        "identity_note": (
            "Identified from photo 2 (translucent Bambu reusable/refill spool, warm caramel/tan). "
            "Best official match is PLA Matte Caramel #AE835B. "
            "Ruled out: PLA Basic Brown #9D432C (too red/rust), PLA Basic Cocoa Brown #6F5034 (too dark/chocolate), "
            "PLA Matte Latte Brown #D3B7A7 (too pale/pink), PLA Matte Dark Brown #7D6556 (too grey), "
            "PLA Matte Dark Chocolate #4D3324 (much too dark). "
            "Confidence: medium-high (~80%). Photo lighting is warm; the filament also has a slight sheen that can appear on Matte under direct light."
        ),
        "source": (
            "identity: photo appearance vs official Bambu hex table (https://us.store.bambulab.com/products/pla-matte), medium-high confidence (~80%) that this is PLA Matte Caramel, not Basic Brown / Latte / Cocoa. "
            "hex: official Bambu Lab PLA Matte hex table, Caramel #AE835B. "
            "td: HueForge official library value 1.5, recorded 2026-04-16 on 3dprintsbyvic.com/filaments/bambu-lab/bambu-lab-matte-caramel "
            "(the older shop.thehueforge.com BambuLab.json still hosted with v=1726174731 does not yet include Caramel). "
            "A community measurement of 0.8 exists but is marked superseded by the official library value."
        ),
    },
    {
        "brand": "Polymaker",
        "line": "PolyLite PLA",
        "color_name": "Beige",
        "hex": "#C2AB72",
        "td": 1.5,
        "json_brand": "PolyLite",
        "json_type": "PLA",
        "json_name": "Beige",
        "uuid": UUID_POLYLITE_BEIGE,
        "estimated": False,
        "source": (
            "hex: official Polymaker wiki, SKU PA02055, current value #C2AB72 "
            "(https://wiki.polymaker.com/polymaker-products/more-about-our-products/hex-codes-and-transmission-distances). "
            "td: HueForge official vendor library Polymaker.json (TD 1.5, older hex #c6ad74 — close enough to keep the official TD and UUID). "
            "3dfilamentprofiles.com lists TD 1.6 at the current wiki hex. "
            "Mapped to the pale khaki/yellow-green cardboard spool at the bottom of the stack (PolyLite Beige is a yellow-khaki beige, which reads slightly olive in the photo's lighting)."
        ),
    },
    {
        "brand": "Polymaker",
        "line": "PolyLite PLA",
        "color_name": "Dark Grey Green",
        "hex": "#4C5F46",
        "td": 0.1,
        "json_brand": "PolyLite",
        "json_type": "PLA",
        "json_name": "Dark Grey Green",
        "uuid": uid("PolyLite", "PLA", "Dark Grey Green", "#4c5f46", 0.1),
        "estimated": False,
        "source": (
            "hex: official Polymaker wiki, SKU PA02095, #4C5F46 "
            "(https://wiki.polymaker.com/polymaker-products/more-about-our-products/hex-codes-and-transmission-distances). Wiki lists no TD. "
            "td: 3dfilamentprofiles.com community value 0.1 (hex listed there as #4C5E46, one digit off). "
            "Not in the 2024 HueForge official Polymaker.json still on the affiliates page. "
            "FilaScope's TD 1.8 / hex #B59C6B was discarded (wrong hex, low confidence). "
            "Mapped to the dark charcoal spool in the stack (kraft-cardboard lower flange, same family as the other two Polymaker cardboard spools). "
            "In the indoor photo the windings read nearly black; official #4C5F46 is a dark olive-grey-green, so a printed swatch may show more green than the photo suggests. "
            "This is not being treated as an unnamed black."
        ),
    },
    {
        "brand": "Polymaker",
        "line": "PolyTerra PLA",
        "color_name": "Wood Brown",
        "hex": "#AB7449",
        "td": 0.2,
        "json_brand": "PolyTerra",
        "json_type": "PLA",
        "json_name": "Wood Brown",
        "uuid": uid("PolyTerra", "PLA", "Wood Brown", "#ab7449", 0.2),
        "estimated": False,
        "source": (
            "hex and td: official Polymaker wiki, SKU PM70976, Matte Wood Brown #AB7449, TD 0.2 "
            "(https://wiki.polymaker.com/polymaker-products/more-about-our-products/hex-codes-and-transmission-distances). "
            "The older HueForge official Polymaker.json still lists #ad7441 / TD 0.3; the current manufacturer values are used instead (new UUID so it will not collide with the official library entry). "
            "Mapped to the medium tan cardboard spool, second from the bottom of the stack."
        ),
    },
]


def main():
    csv_path = OUT / "my_spools.csv"
    with csv_path.open("w", newline="") as f:
        w = csv.DictWriter(
            f,
            fieldnames=["brand", "line", "color_name", "hex", "td", "estimated", "source"],
        )
        w.writeheader()
        for s in SPOOLS:
            w.writerow(
                {
                    "brand": s["brand"],
                    "line": s["line"],
                    "color_name": s["color_name"],
                    "hex": s["hex"],
                    "td": s["td"],
                    "estimated": "yes" if s["estimated"] else "no",
                    "source": s["source"],
                }
            )
    print(f"Wrote {csv_path}")

    filaments = []
    for s in SPOOLS:
        filaments.append(
            {
                "Brand": s["json_brand"],
                "Color": s["hex"].lower(),
                "Name": s["json_name"],
                "Owned": True,
                "Tags": [],
                "Transmissivity": td_val(s["td"]),
                "Type": s["json_type"],
                "uuid": s["uuid"],
            }
        )
    js_path = OUT / "my_spools_HueForge.json"
    js_path.write_text(json.dumps({"Filaments": filaments}, indent=2) + "\n")
    print(f"Wrote {js_path} ({len(filaments)} filaments, all Owned=true)")
    for s in SPOOLS:
        print(f"  {s['brand']:12} {s['line']:16} {s['color_name']:18} {s['hex']}  TD={s['td']}")


if __name__ == "__main__":
    main()
