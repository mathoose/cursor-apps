# Spool core container v3.5

The printed parts **plug inside** the cardboard filament-spool core. Dense vertical crush ridges on the **outside** of each plug score the tube’s interior wall for a snug press fit.

v1 through v3.4 in `/workspace/spoolcore/` are unchanged. This folder adds a 20% insertion taper on every ridge and a 45° overhang cap; lid grips and the MakerWorld thread recipe stay as in v3.4.

## What changed from v3.4

- **20% lead-in taper.** The leading 20% of each ridge (the insertion end, away from the flange) tapers inward. Tip radius goes from the full bite down to the plug body (Ø 81.60 mm at an 82 mm ID) at the free end, so the ring starts easily into the tube. Applied to all four fit-test rings and to the real bottom, top, and connector plugs. A designer slider sets the taper fraction (default 20%).
- **45° max overhang.** No ridge face or ridge top is a flat or shallow overhang in the print orientation. The lead-in ramp is never steeper than 45° from vertical (if 20% of the ridge would be steeper, the taper lengthens to 45°). A short 45° lip remains on the smooth body at the mouth. Flange-down plugs (fit rings, bottom) have a self-supporting inward taper at the top. Mouth-down plugs (top, connector) flare upward at 45° or less.
- **Ridge explainer** updated with zoomed callouts of the taper, and still shows the inside-the-tube view, the four bite sizes at the same scale, and the 0.20 mm radial buffer.
- **Fit-test 3mf** sliced for the Bambu P1P (as before) and for the Snapmaker U1 (OrcaSlicer built-in Snapmaker U1 0.4, 0.20 Standard, Generic PLA).

116 ridges, 1.1 mm rounded-rectangle profile, 0.20 mm buffer, bed-face mirrored debossed labels, and separate test bodies are unchanged. Lid divots/knurl and the MakerWorld thread values are unchanged.

## Measured size

Mattheus measured the core at **82 mm interior and 89 mm outside**. Those diameters stay the default. A **radial buffer** of **0.20 mm** keeps the smooth plug body at Ø **81.60 mm**. Ridge tips reach past the ID by **exactly the bite** (default 0.50 mm) and touch the cardboard. Tips stay inside the plug’s own footprint plus the bite — they never cut the flange or stick out past the 89 mm OD.

The flange matches the 89 mm OD (or can be a bit smaller with the slider). It never overhangs the tube.

Elegoo’s 89 / 95.5 cardboard core stays available as a designer preset, along with Bambu / SUNLU and 90 × 4.5 mm.

## Parts

1. **Bottom** — flat disc (smooth interior floor) with a flange under the tube and a densely ridged plug that goes into the tube.
2. **Connector** — a thin mid flange (~1.4 mm, the only plastic between two stacked cores) with a ridged plug up and a ridged plug down. Open in the middle, no floor.
3. **Top** — ridged plug into the tube top, thin flange on the rim, then an open male screw neck.
4. **Screw lid** — internal thread from the MakerWorld recipe, flat smooth top and inside, **teardrop divots in the upper outer edge** (default) or a **diamond knurl** on the outside wall (variant STL). All hard edges rounded.

Parametric sliders live in `spoolcore_v3.5_designer.html` (lead-in taper, grip style, divot count/depth/width, knurl depth/pitch). Official STLs come from `build.py`.

## Defaults

**82 mm ID / 89 mm OD / 60 mm height**, **116** crush ridges, **1.1 mm** ridge width, **0.20 mm buffer**, **0.50 mm** ridge bite, **20%** lead-in taper, 12 mm plug depth, 1.4 mm flange flush with the OD.

Lid grips (default divots): **8** scoops, **1.8 mm** deep, **12 mm** wide, **10 mm** down the wall. Knurl variant: **0.55 mm** deep, **3.0 mm** pitch, outside wall only. Open-rim fillet **1.6 mm**. Bed-face chamfer **1.5 mm** at 50°.

Bite tip diameters (2 × (41.0 + bite)): **Ø 82.60 / 82.90 / 83.20 / 83.50 mm** for 0.30 / 0.45 / 0.60 / 0.75 mm.

## Screw tolerances

Parameters reimplemented from MakerWorld **Customizable Labelled Jar** by Eladisimo:

https://makerworld.com/en/models/3442826-customizable-labelled-jar

License (designer): personal, non-commercial use only. Official print profiles on that model include 80 mm, 100 mm, and 115 mm jars on a P1P, so the size class matches this ~89 mm lid.

The model page describes a **2-turn trapezoid thread (45° flanks, 10 mm long, 0.2 mm clearance on every face)**. That gives:

| | v3.3 (previous) | v3.4 and v3.5 |
| --- | --- | --- |
| Pitch | 3.0 mm | **5.0 mm** (10 mm / 2 turns) |
| Turns | 3 | **2** |
| Thread length | 9.0 mm | **10.0 mm** |
| Profile | trapezoid | trapezoid |
| Flank angle | 45° | **45°** |
| Radial clearance | 0.45 mm | **0.20 mm** |
| Starts | 1 | **1** (implied) |
| Depth | 1.3 mm | 1.3 mm (not stated on the source page; kept) |
| Lead-in | 1.0 mm chamfered start | 1.0 mm chamfered start (not quantified on the source page; kept) |

Fletch’s very popular [Jar Generator](https://makerworld.com/en/models/1178706-jar-generator) (25–160 mm, thousands of downloads) does not publish numeric pitch, clearance, or flank defaults, so it was not used.

## Fit test (dual)

Print both plates first. Two one-page explainers walk through the steps:

- `ridge_fit_explainer.png` / `.pdf` — four rings, the 20% lead-in taper, inside-the-tube view, same-scale bite comparison, the 0.20 mm gap, steps, what to report.
- `screw_lid_explainer.png` / `.pdf` — short top + lid, thread source and old-vs-new values, screw-on steps, what to report.

1. **Ridge rings** — four short bottom-plug rings (thin flange + 10 mm densely ridged plug, no floor), bites **0.30, 0.45, 0.60, and 0.75 mm**, each with the 20% insertion taper. Each ring is its own body, spaced at least 5 mm apart. The bite value is debossed into the bed face of the flange. The smooth plug stays Ø 81.60 mm. Pick the tightest ring that seats fully by hand and does not split the rim.
2. **Lid test** — a short ridged top (same dense ridges, 20% taper, and 0.20 mm buffer, with the screw neck) plus the teardrop-divot lid. Two separate bodies. Press the short top into the other end of the tube and thread the lid on. A knurl-lid STL is included for a later comparison print if you want it.

A single overlay plan (`fit_test_overlay.png`) shows all four ridge sizes on the same 70° arc of the tube wall, with an inset of three ridges. Leader lines end before the labels and do not cross any text.

## Print (PLA, 0.2 mm, supports off)

- Bottom and fit-test rings: floor or flange on the bed, plug up. The 20% taper is at the top and is self-supporting.
- Connector: standing, lower plug mouth on the bed (the mouth and ridge lead-in widen upward at 45° or less, so they print without supports).
- Top and short lid-test top: plug mouth on the bed, threads up.
- Lid: top on the bed, female skirt up. The teardrop divots (open on the bed-face edge) and the rounded rim print without supports. The knurl variant also prints top-on-bed, no supports.

Sliced plates (ridge fit-test only in this revision):

- `spoolcore_v3.5_fit_test_P1P_PLA_0.2mm.gcode.3mf` — Bambu P1P 0.4, 0.20 mm Standard, Bambu PLA Basic (same recipe as v3.4)
- `spoolcore_v3.5_fit_test_U1_PLA_0.2mm.gcode.3mf` — Snapmaker U1 0.4, 0.20 Standard, Generic PLA

## Files

- `build.py` — official geometry
- `spoolcore_v3.5_designer.html` — planner with sliders (lead-in taper, grip style, divot count/depth/width, knurl depth/pitch)
- `STL/` — STLs, including `lid` (divots, default), `lid_knurl` (outside knurl variant), `tube_ref` (cardboard stand-in, not for printing), and `lid_test`
- `Previews/` — exploded, assembled, stacked, cutaway, lid close-ups, taper callouts, the ridge-ring fit test, a flipped bed-face view of the flange labels, the lid test, the overlay plan, and the two one-page explainers
