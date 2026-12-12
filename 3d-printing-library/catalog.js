/* 3d print hub catalog.
   Future agents: when you add a model, copy an entry below.
   Set testPrint when someone should print it and report back.
   Set archivedAt (or archived: true) to hide a project for everyone.
   gallery is optional: [{ src, alt, caption, w, h }]. print is optional slice stats.
   If the license forbids redistribution, commit preview images only — not the 3MF, STL, or G-code.
   See README.md in this folder.
   added / updated are the git timestamps for that project. */
(function () {
  var PREVIEW = "https://htmlpreview.github.io/?https://github.com/mathoose/public-playground/blob/";
  var CDN = "https://cdn.jsdelivr.net/gh/mathoose/public-playground@main/";

  function designer(branch, id) {
    return PREVIEW + branch + "/" + id + "/index.html";
  }
  function file(path, label) {
    return { label: label, kind: "stl", href: CDN + path };
  }

  window.PRINT_HUB = {
    etsy: "https://www.etsy.com/shop/Mathoose3Dprints",
    github: "https://github.com/mathoose/public-playground/tree/main/3d-printing",
    privateHref: designer("cursor/private-models-a7fd", "private"),
    projects: [
      {
        id: "milwaukee-paper-towel-holder",
        title: "Milwaukee paper towel holder",
        blurb: "Mechanical style holder by CHEMARK (MakerWorld 3533829), sliced for the Snapmaker U1 in PLA. The model files stay on MakerWorld.",
        added: "2026-12-12T00:41:00Z",
        updated: "2026-12-12T00:41:00Z",
        thumb: "box",
        image: "prints/milwaukee-paper-towel-holder/summary.png",
        imageFit: "contain",
        links: {
          makerworld: "https://makerworld.com/models/3533829"
        },
        files: [],
        gallery: [
          {
            src: "prints/milwaukee-paper-towel-holder/summary.png",
            alt: "Totals for the Milwaukee paper towel holder: 6 hours 34 minutes, 188.92 grams, three plates",
            caption: "All plates — time and filament",
            w: 1900,
            h: 820
          },
          {
            src: "prints/milwaukee-paper-towel-holder/plate1-exterior.jpg",
            alt: "Plate 1 exterior preview of the red base and two arms, 3 hours 34 minutes, 115.09 grams",
            caption: "Plate 1 exterior — base and two arms",
            w: 2000,
            h: 1983
          },
          {
            src: "prints/milwaukee-paper-towel-holder/plate1-section.jpg",
            alt: "Plate 1 feature-colored cross-sections of the base and arms",
            caption: "Plate 1 cross-section — walls, infill, and supports",
            w: 2000,
            h: 1489
          },
          {
            src: "prints/milwaukee-paper-towel-holder/plate2-exterior.jpg",
            alt: "Plate 2 exterior preview of the black tube, caps, and small parts, 2 hours 55 minutes, 71.68 grams",
            caption: "Plate 2 exterior — tube, caps, and small parts",
            w: 2000,
            h: 1983
          },
          {
            src: "prints/milwaukee-paper-towel-holder/plate2-section.jpg",
            alt: "Plate 2 feature-colored cross-sections of the tube and caps",
            caption: "Plate 2 cross-section — walls, infill, and supports",
            w: 2000,
            h: 1489
          },
          {
            src: "prints/milwaukee-paper-towel-holder/plate3-exterior.jpg",
            alt: "Plate 3 exterior preview of two red logo discs with white lightning bolts, 4 minutes 42 seconds, 2.15 grams",
            caption: "Plate 3 exterior — two logo discs",
            w: 2000,
            h: 1983
          },
          {
            src: "prints/milwaukee-paper-towel-holder/plate3-section.jpg",
            alt: "Plate 3 feature-colored cross-sections of the two logo discs",
            caption: "Plate 3 cross-section — walls and infill",
            w: 2000,
            h: 1489
          }
        ],
        print: {
          printer: "Snapmaker U1",
          profile: "0.20 mm Standard",
          material: "PLA",
          walls: "2 walls",
          infill: "15% grid",
          supports: "Tree supports on plates 1–2",
          toolheads: [
            { id: "T0", name: "Red", hex: "#C12E1F" },
            { id: "T1", name: "White", hex: "#FFFFFF" },
            { id: "T2", name: "Black", hex: "#161616" },
            { id: "T3", name: "Empty", hex: "" }
          ],
          plates: [
            {
              name: "Plate 1",
              parts: "Base + two arms",
              time: "3h 34m 34s",
              total: "115.09 g",
              filaments: [
                { name: "Red", grams: "114.67 g" },
                { name: "White", grams: "0.42 g" }
              ]
            },
            {
              name: "Plate 2",
              parts: "Tube + caps + small parts",
              time: "2h 55m 18s",
              total: "71.68 g",
              filaments: [
                { name: "Black", grams: "71.68 g" }
              ]
            },
            {
              name: "Plate 3",
              parts: "Two logo discs",
              time: "4m 42s",
              total: "2.15 g",
              filaments: [
                { name: "Red", grams: "2.10 g" },
                { name: "White", grams: "0.04 g" }
              ]
            }
          ],
          colors: [
            { name: "Red", grams: "116.77 g" },
            { name: "White", grams: "0.46 g" },
            { name: "Black", grams: "71.68 g" }
          ],
          totalTime: "6h 34m 34s",
          totalWeight: "188.92 g",
          note: "Plates are separate prints. No prime tower. Tree supports on plates 1 and 2, on the build plate only. Plate 3 needs none.",
          license: "MakerWorld Standard Digital File License. The mesh and G-code stay on MakerWorld."
        }
      },
      {
        id: "closet-cubby",
        title: "Closet cubby",
        blurb: "A bin for a wire closet shelf. Type the width, depth, height, and the front rod, then download the STL. The hooks drop over the rod.",
        added: "2026-12-06T17:30:00-05:00",
        updated: "2026-12-06T17:30:00-05:00",
        thumb: "bin",
        image: "review-images/closet-cubby.png",
        designer: designer("cursor/closet-cubby-4eba", "closet-cubby"),
        links: {},
        files: []
      },
      {
        id: "christmas-bulb",
        title: "Christmas bulb",
        blurb: "Green ring tapes over a ceiling-light hole. The colored shell twists off in about one turn, so you can swap colors.",
        added: "2026-12-06T17:20:00-05:00",
        updated: "2026-12-06T17:20:00-05:00",
        thumb: "ornament",
        image: "review-images/christmas-bulb.png",
        designer: "https://htmlpreview.github.io/?https://github.com/mathoose/public-playground/blob/cursor/christmas-bulb-cover-4eba/christmas-bulb/index.html",
        links: {},
        files: [
          { label: "Green ring", kind: "3mf", href: "https://drive.google.com/file/d/1z24FVI3pLj5tSIILmHVr_R2jhY9Tvzdc/view?usp=drive_link" },
          { label: "Color shell", kind: "3mf", href: "https://drive.google.com/file/d/1H4LJuowYsU_dTCtm3mUfUWT8R4OIxmIm/view?usp=drive_link" },
          { label: "STLs", kind: "zip", href: "https://drive.google.com/file/d/1_smzQ88nMsK6Vaq1wmfrVJjj3mk4brDc/view" }
        ],
        testPrint: { requested: "2026-12-06T17:20:00-05:00", by: "agent" }
      },
      {
        id: "gridshelf",
        title: "GridShelf",
        blurb: "One shelf page. The two plates lock with a flat grid tile that slides until the holes line up and a wall stops it. Then set the clearance. Clearance is the leg length, not including the peg.",
        added: "2026-11-28T18:57:31-05:00",
        updated: "2026-12-06T17:10:00-05:00",
        thumb: "shelf",
        image: CDN + "gridshelf/iso.png",
        designer: "https://htmlpreview.github.io/?https://github.com/mathoose/public-playground/blob/cursor/gridshelf-slide-lock-4eba/gridshelf/index.html",
        links: {},
        files: [
          { label: "Panels and grid tiles", kind: "3mf", href: "https://drive.google.com/file/d/1J6n9meTIuLX63BO4KL05aau49pMEK6wY/view?usp=drive_link" },
          { label: "Warren truss feet, 100 mm", kind: "3mf", href: "https://drive.google.com/file/d/1b-GSVrD04VSezGKlETjqUSxrfDSUWLrN/view?usp=drive_link" },
          { label: "Leg and hole test plate", kind: "3mf", href: "https://drive.google.com/file/d/1KkYlJ_jgmopMlf9zTWWYuPHL9osObYjO/view?usp=drive_link" },
          { label: "Shelf STLs", kind: "zip", href: "https://drive.google.com/file/d/1nJ7eoiSXGEc1LoEFQOVl96dF8j6qX7_4/view" }
        ],
        testPrint: { requested: "2026-12-06T17:10:00-05:00", by: "agent" }
      },
      {
        id: "lithophane-ornament",
        title: "Lithophane ornament",
        blurb: "80 mm photo disc with a rim and hanging loop. Spin it in 3D, switch on a simulated backlight, and download the STL.",
        added: "2026-11-28T15:46:47-05:00",
        updated: "2026-11-28T15:46:47-05:00",
        thumb: "ornament",
        image: "lithophane/card-thumb.jpg",
        href: "lithophane.html",
        links: {},
        files: [
          { label: "Tree ornament, 80 mm", kind: "stl", href: "lithophane/lithophane-ornament-sample.stl" }
        ],
        testPrint: { requested: "2026-11-28T15:46:47-05:00", by: "agent" }
      },
      {
        id: "bubble-frame",
        title: "Bubble frame",
        blurb: "Hemisphere bead frame around a photo, back plate with hanging holes, and a stand behind the beads.",
        added: "2026-09-19T15:52:30-04:00",
        updated: "2026-10-30T23:49:11Z",
        thumb: "beads",
        designer: designer("main", "bubble-frame"),
        links: {},
        files: [
          file("bubble-frame/bubble-frame-4x6in-frame.stl", "Frame (4×6 default)"),
          file("bubble-frame/bubble-frame-4x6in-back.stl", "Back plate"),
          file("bubble-frame/bubble-frame-4x6in-stand.stl", "Stand")
        ],
        testPrint: { requested: "2026-09-19T15:52:30-04:00", by: "agent" }
      },
      {
        id: "striped-frame",
        title: "Striped frame",
        blurb: "Alternating color bands along the frame path (2–4 colors). Per-color thickness and layer height.",
        added: "2026-09-20T16:46:47-04:00",
        updated: "2026-10-30T11:56:19-04:00",
        thumb: "stripes",
        designer: designer("main", "striped-frame"),
        links: {},
        files: [
          file("striped-frame/striped-frame-4x6in-frame.stl", "Frame (4×6 default)"),
          file("striped-frame/striped-frame-4x6in-back.stl", "Back plate"),
          file("striped-frame/striped-frame-4x6in-stand.stl", "Stand")
        ],
        testPrint: { requested: "2026-09-20T16:46:47-04:00", by: "agent" }
      },
      {
        id: "power-bank-wrap",
        title: "Power bank wrap",
        blurb: "Slide-on sleeve for the mint SYJ-F37F with cord wrap lanes and elastic clip pockets.",
        added: "2026-10-05T20:51:26-04:00",
        updated: "2026-10-30T07:24:04-04:00",
        thumb: "wrap",
        image: CDN + "power-bank-wrap/iso.png",
        designer: designer("main", "power-bank-wrap"),
        links: {},
        files: [
          file("power-bank-wrap/power-bank-wrap-v7.stl", "Wrap v7")
        ],
        testPrint: { requested: "2026-10-05T20:51:26-04:00", by: "agent" }
      },
      {
        id: "photive-snap-box",
        title: "Photive snap box",
        blurb: "Tray + snap lid for the 6-port Photive brick and USB spacer comb. Sliders for fit and cord slot.",
        added: "2026-10-05T14:04:57-04:00",
        updated: "2026-10-30T07:24:04-04:00",
        thumb: "box",
        image: CDN + "photive-snap-box/iso.png",
        designer: designer("main", "photive-snap-box"),
        links: {},
        files: [
          file("photive-snap-box/photive-snap-box-base.stl", "Base tray"),
          file("photive-snap-box/photive-snap-box-lid.stl", "Snap lid"),
          file("photive-snap-box/photive-snap-box-usb-spacer.stl", "USB spacer comb")
        ],
        testPrint: { requested: "2026-10-05T14:04:57-04:00", by: "agent" }
      },
      {
        id: "henson-razor-tool",
        title: "Henson razor tool",
        blurb: "Cradle for the AL13 / Ti22 head by the cap; optional knurled handle grip sleeve.",
        added: "2026-10-05T18:51:29-04:00",
        updated: "2026-10-30T07:24:04-04:00",
        thumb: "razor",
        image: CDN + "henson-razor-tool/iso.png",
        designer: designer("main", "henson-razor-tool"),
        links: {},
        files: [
          file("henson-razor-tool/henson-head-cradle-v1.stl", "Head cradle v1"),
          file("henson-razor-tool/henson-handle-grip-v1.stl", "Handle grip v1")
        ],
        testPrint: { requested: "2026-10-05T18:51:29-04:00", by: "agent" }
      },
      {
        id: "postit-wall-clip",
        title: "Post-it clip",
        blurb: "Wall clip for a Post-it pad. Print on its side — chamfered putty slot along the back.",
        added: "2026-09-15T21:06:09-04:00",
        updated: "2026-10-30T07:24:04-04:00",
        thumb: "clip",
        image: CDN + "postit-wall-clip/postit-wall-clip-iso.png",
        designer: designer("main", "postit-wall-clip"),
        links: {},
        files: [
          file("postit-wall-clip/postit-wall-clip-v3.stl", "Clip v3"),
          file("postit-wall-clip/postit-wall-clip-wide-v3.stl", "Clip wide v3"),
          file("postit-wall-clip/postit-wall-clip-v2.stl", "Clip v2"),
          file("postit-wall-clip/postit-wall-clip-wide-v2.stl", "Clip wide v2")
        ],
        testPrint: { requested: "2026-09-15T21:06:09-04:00", by: "agent" }
      },
      {
        id: "poop-bag-holder",
        title: "Poop bag holder",
        blurb: "Screw cap dispenser with S-slot split rim and keyring tab. Preview until that branch lands on main.",
        added: "2026-10-06T17:09:52Z",
        updated: "2026-10-06T17:09:52Z",
        preview: true,
        thumb: "bag",
        image: "https://cdn.jsdelivr.net/gh/mathoose/public-playground@cursor/poop-bag-holder-a333/poop-bag-holder/iso.png",
        designer: designer("cursor/poop-bag-holder-a333", "poop-bag-holder"),
        links: {},
        files: [],
        testPrint: { requested: "2026-10-06T17:09:52Z", by: "agent" }
      }
    ]
  };
})();
