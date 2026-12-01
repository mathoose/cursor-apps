Riri & Finley HueForge magnet files
===================================
Rebuilt from the filaments you actually have, including black and white
(treated as Elegoo PLA Black #000000 TD 0.1 and Elegoo PLA White #FFFFFF TD 4.9).
All magnets use Elegoo Black as the base so eyes and nose read black.

THIS KIT
--------
Two new high-res Riri magnets (riri_A and riri_B) built from the close-ups
you sent, plus the existing Finley magnet (untouched). The older low-res
Riri (from riri_2_grass_bandana.jpg, face crop only ~285 × 276 px) is kept
in old/riri/ so you can compare. That low resolution is why her nose used
to print as a flat blob next to Finley's.

See riri_compare.png for old preview vs A vs B, with originals and zoomed
noses.

OPENING THE PROJECT IN HUEFORGE
-------------------------------
File > Open Project  (Windows/Linux: Ctrl+O,  macOS: Command+O)

Open:
  riri_A/riri_A.hfp
  riri_B/riri_B.hfp
  finley/finley.hfp
  old/riri/riri.hfp          (previous 64 mm test, optional)

You can also use File > Browse Projects (Ctrl+B / Command+B).

Each .hfp is a HueForge 0.9 project (file_format 2) with the face cutout
embedded, the stack loaded, and the sliders already set. Once it is open
you can move the sliders, tweak TD, and re-export an STL.

A copy of the cutout PNG sits in the same folder (*_cutout.png). If the
embedded image does not appear, HueForge should still pick up this sidecar
file; or use File > Open Image and select it.

Import my_spools_HueForge.json into HueForge/Filaments/Vendor Libraries/
and restart HueForge if you want the full 10-spool set available while you
tweak (Owned is already set to true).

YOUR SPOOLS (10)
----------------
Used in these prints:
  Elegoo PLA Black              #000000   TD 0.1    (assumed; from filaments.csv)
  Bambu Lab PLA Matte Caramel   #AE835B   TD 1.5    (photo 2, medium-high confidence)
  Sunlu PLA Matte Sunny Orange  #ED7334   TD 2.7    (Riri A rust glaze, and Finley)
  Sunlu PLA Beige               #F0E0D6   TD 7.6    (YOUR measurement)

In the library JSON but not in these stacks:
  Elegoo PLA White                   #FFFFFF  TD 4.9   (assumed; tried as a
                                                       highlight, looked chalky)
  Sunlu PLA Oak                      #C2B29A  TD 1.2   (YOUR measurement)
  Sunlu PLA Coffee Brown             #623412  TD 0.29
  Polymaker PolyLite PLA Beige       #C2AB72  TD 1.5
  Polymaker PolyTerra PLA Wood Brown #AB7449  TD 0.2
  Polymaker PolyLite PLA Dark Grey Green #4C5F46  TD 0.1
    (dark charcoal cardboard spool; official color is olive-grey-green and
     left a green cast, so it is not in the stacks)

Full sources are in my_spools.csv.

WHAT YOU WILL SEE (IMPORTANT — LAYER NUMBERS)
---------------------------------------------
HueForge supports a separate first-layer height (base_layer_height = 0.16 mm)
and then a uniform 0.08 mm layer height. It does NOT have a "4 x 0.16 mm
base" setting.

To keep the same physical swap heights as the test STLs (0.64 mm of Black
before the first color), the .hfp uses 7 HueForge layers of Elegoo Black:
  1 x 0.16 mm  +  6 x 0.08 mm  =  0.64 mm.

Riri A — indoor pillow close-up (1158 × 1341 px face crop)
  73.57 × 85.00 mm, min 0.64 mm, max 1.84 mm
  Start with Elegoo PLA Black
  At HueForge layer  8 (START 0.64 mm)  -> Sunlu PLA Matte Sunny Orange
  At HueForge layer  9 (START 0.72 mm)  -> Bambu Lab PLA Matte Caramel
  At HueForge layer 12 (START 0.96 mm)  -> Sunlu PLA Beige
  Finish at layer 22 / 1.84 mm
  .hfp slider_values: [7, 8, 11, 22]
  Mean Lab Delta-E: 12.72

  Slicer (your 4 × 0.16 mm then 0.08 mm modifier), for the included STL:
    Start with Elegoo PLA Black
    At layer  5 (Z = 0.64 mm) -> Sunlu PLA Matte Sunny Orange
    At layer  6 (Z = 0.72 mm) -> Bambu Lab PLA Matte Caramel
    At layer  9 (Z = 0.96 mm) -> Sunlu PLA Beige
    Finish at layer 19 / 1.84 mm

  Notes: The source photo crops the right ear at the frame edge, and the
  left ear tip may kiss the left edge. Crown tuft is complete. Pillow, grey
  plaid, and the curly paw are excluded. A thin Sunny Orange glaze (one
  0.08 mm layer) under Caramel keeps the warm indoor apricot and gives the
  nose a midtone step so the leather is not a flat black blob. A gentle
  local-contrast boost was applied on the nose and eyes.

Riri B — outdoor grass close-up (1119 × 1052 px face crop)
  85.00 × 79.58 mm, min 0.64 mm, max 1.84 mm
  Start with Elegoo PLA Black
  At HueForge layer  8 (START 0.64 mm)  -> Bambu Lab PLA Matte Caramel
  At HueForge layer 12 (START 0.96 mm)  -> Sunlu PLA Beige
  Finish at layer 22 / 1.84 mm
  .hfp slider_values: [7, 11, 22]
  Mean Lab Delta-E: 11.73

  Slicer (your 4 × 0.16 mm then 0.08 mm modifier), for the included STL:
    Start with Elegoo PLA Black
    At layer  5 (Z = 0.64 mm) -> Bambu Lab PLA Matte Caramel
    At layer  9 (Z = 0.96 mm) -> Sunlu PLA Beige
    Finish at layer 19 / 1.84 mm

  Notes: Both ears and the crown tuft are complete. The chin is cut just
  under the beard, above the bandana and collar ring. Outdoor light is
  cooler than photo A, so there is no orange glaze (it pushed her toward
  pumpkin). White as a highlight looked chalky and was dropped; dE was
  essentially the same without it (11.73 vs 11.71). Same 85 mm long-side
  size as A and Finley, even though the cutout is nearly square (the 55–65
  mm square rule would have made the nose smaller than Finley's).

Finley (85 × 73.26 mm, min 0.64 mm, max 1.84 mm)  — unchanged
  Start with Elegoo PLA Black
  At HueForge layer  8 (START 0.64 mm)  -> Sunlu PLA Matte Sunny Orange
  At HueForge layer  9 (START 0.72 mm)  -> Bambu Lab PLA Matte Caramel
  At HueForge layer 12 (START 0.96 mm)  -> Sunlu PLA Beige
  Finish at layer 22 / 1.84 mm
  .hfp slider_values: [7, 8, 11, 22]
  Mean Lab Delta-E: 21.70  (earlier Elegoo-library test was 15.01)

  Slicer (your 4 x 0.16 mm then 0.08 mm modifier), for the included STL:
    Start with Elegoo PLA Black
    At layer  5 (Z = 0.64 mm) -> Sunlu PLA Matte Sunny Orange
    At layer  6 (Z = 0.72 mm) -> Bambu Lab PLA Matte Caramel
    At layer  9 (Z = 0.96 mm) -> Sunlu PLA Beige
    Finish at layer 19 / 1.84 mm

Old Riri (in old/riri/, 64 × 62.06 mm, max 1.84 mm)
  HueForge: Black, Caramel at layer 8 (0.64 mm), Beige at layer 13 (1.04 mm),
  finish layer 22. slider_values: [7, 12, 22]. dE 13.67.
  Slicer: Caramel at layer 5, Beige at layer 10, finish layer 19.

If you RE-EXPORT the STL from HueForge, slice it the HueForge way:
  first layer 0.16 mm, then 0.08 mm, 100% infill, no 4-layer height-range
  modifier. Use the HueForge layer numbers above.

If you print the existing magnet.stl from this zip, keep YOUR usual
height-range modifier (4 x 0.16 mm base, then 0.08 mm) and use the layer
numbers in *_swaps.txt (first color at your layer 5, etc.). Those numbers
count four 0.16 mm layers; HueForge's numbers do not.

Transparency is on, and the outline is borderless, so the transparent
background of the PNG should cut out as a face-shaped magnet (HueForge may
still show a "lazy programmer rectangle" of zero height; it disappears when
sliced).

WHICH RIRI PHOTO I'D PRINT
--------------------------
B (the outdoor grass close-up). The head is complete (both ears and the
tuft), the wet-nose highlight and nostrils are sharper, the lighting is
even, and dE is a little better (11.73 vs 12.72). A's pillow photo has
lovely leather texture too, but the right ear is cropped by the frame, so
the silhouette magnet will look abruptly cut on that side. A is a good
second print if you prefer the sleepy pose.

OTHER FILES IN EACH DOG FOLDER
------------------------------
  *_cutout.png      Face cutout, transparent background (sidecar for the .hfp)
  heightmap.png     Heightmap (brighter = taller). Optional reference.
  magnet.stl        Ready-to-print test STL (0.64 mm base, 4x0.16 then 0.08)
  swaps.txt         Filament stack with YOUR slicer layer numbers (4x0.16 scheme)
                    plus the HueForge layer numbers
  preview.png       Simulated print colors
  *.hfp             HueForge project

Print face-up, 100% infill, no supports. Glue a disc magnet to the flat back.
