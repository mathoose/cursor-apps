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
      "id": "craft-drawer-gridshelf-base-floor",
      "title": "Craft Drawer GridShelf Base Floor",
      "blurb": "Original craft-drawer GridShelf base floor using the 7 x 9 full-grid deck, 140 x 180 x 12.7 mm. Plate 1, one deck on the Bambu Lab P1P, finished at 1:52 PM ET Dec 31, 2026, and was printed again on Jan 1, finishing at 8:22 AM ET and 11:41 AM ET. Plate 2, one deck on the Snapmaker U1 in T0 white, finished at 5:58 PM ET Dec 31, 2026 after two earlier attempts ended at 0%. The later plate 8 change to 3-peg L corner legs was sliced on Jan 1 but not uploaded or printed, so it is not shown as a printed plate.",
      "added": "2027-01-01T18:05:00-05:00",
      "updated": "2027-01-01T18:05:00-05:00",
      "thumb": "box",
      "image": "prints/craft-drawer-gridshelf-base-floor/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1ZJ1DN0UJ6YZkaK8tl6TxOxJUBb7KK2T5"
      },
      "files": [
        {
          "label": "Craft drawer 7x9 full-grid deck (STL)",
          "kind": "stl",
          "href": "prints/craft-drawer-gridshelf-base-floor/craft_bed_7x9_140x180mm_V4_full_grid_12p7mm.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1ZJ1DN0UJ6YZkaK8tl6TxOxJUBb7KK2T5"
        }
      ],
      "gallery": [
        {
          "src": "prints/craft-drawer-gridshelf-base-floor/cad-iso.jpg",
          "alt": "Unsliced CAD isometric of the craft drawer 7 x 9 full-grid deck",
          "caption": "Unsliced CAD isometric of the craft drawer 7 x 9 full-grid deck",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/craft-drawer-gridshelf-base-floor/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD views and cutaway of the craft drawer full-grid deck",
          "caption": "Three-angle CAD views and cutaway of the craft drawer full-grid deck",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/craft-drawer-gridshelf-base-floor/cad-blueprint.jpg",
          "alt": "Dimensioned CAD blueprint of the craft drawer full-grid deck",
          "caption": "Dimensioned CAD blueprint of the craft drawer full-grid deck",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/craft-drawer-gridshelf-base-floor/assembly.jpg",
          "alt": "Craft drawer GridShelf base-level assembly",
          "caption": "Craft drawer GridShelf base-level assembly",
          "w": 1400,
          "h": 1261
        },
        {
          "src": "prints/craft-drawer-gridshelf-base-floor/plate1-p1p.jpg",
          "alt": "P1P plate 1 preview of the craft drawer full-grid deck",
          "caption": "P1P plate 1 preview of the craft drawer full-grid deck",
          "w": 1200,
          "h": 744
        },
        {
          "src": "prints/craft-drawer-gridshelf-base-floor/plate2-u1.jpg",
          "alt": "U1 plate 2 CAD preview of the craft drawer full-grid deck",
          "caption": "U1 plate 2 CAD preview of the craft drawer full-grid deck",
          "w": 1600,
          "h": 1050
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P and Snapmaker U1",
        "profile": "0.28 mm",
        "material": "PLA",
        "walls": "1 wall",
        "infill": "0%",
        "supports": "None",
        "plates": [
          {
            "name": "Plate 1 \u00b7 full-grid bed 7x9 (P1P, printed)",
            "parts": "1x 7x9 full-grid deck",
            "time": "1h 23m 20s",
            "total": "54.51 g"
          },
          {
            "name": "Plate 2 \u00b7 full-grid bed 7x9 (U1 T0 white, printed)",
            "parts": "1x 7x9 full-grid deck",
            "time": "1h 32m 5s",
            "total": "53.80 g"
          }
        ],
        "note": "Plate 1 model time 1h 23m 20s, total estimate 1h 27m 50s. Plate 2 estimate 1h 32m 5s. Later 3-peg corner-leg plate 8 was sliced but not printed."
      }
    },
    {
      "id": "long-gridfinity-bins-u1",
      "title": "Long Gridfinity Bin Plate (U1)",
      "blurb": "Original Snapmaker U1 plate of six long Gridfinity bins: 4x2 20 mm and 4x1 30 mm with black tops, 4x1 20 mm and 5x2 30 mm with purple tops, and 4x1 30 mm and 5x1 20 mm with gold tops. White bodies. 0.20 mm, 2 walls, 8% lightning infill. Estimate 4h 11m 1s, 160.70 g. Started 6:21 PM ET Dec 31, 2026 and finished at 6:25 AM ET Jan 1, 2027 (100%).",
      "added": "2027-01-01T18:05:00-05:00",
      "updated": "2027-01-01T18:05:00-05:00",
      "thumb": "box",
      "image": "prints/long-gridfinity-bins-u1/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1E_AfSXBzak4eM-jAjZfRrMtb3e7sXAvj"
      },
      "files": [
        {
          "label": "Gridfinity 4x2, 20 mm (STL)",
          "kind": "stl",
          "href": "prints/long-gridfinity-bins-u1/bin_4x2_h20.stl"
        },
        {
          "label": "Gridfinity 4x1, 30 mm (STL)",
          "kind": "stl",
          "href": "prints/long-gridfinity-bins-u1/bin_4x1_h30.stl"
        },
        {
          "label": "Gridfinity 5x2, 30 mm (STL)",
          "kind": "stl",
          "href": "prints/long-gridfinity-bins-u1/bin_5x2_h30.stl"
        },
        {
          "label": "Gridfinity 4x1, 20 mm (STL)",
          "kind": "stl",
          "href": "prints/long-gridfinity-bins-u1/bin_4x1_h20.stl"
        },
        {
          "label": "Gridfinity 5x1, 20 mm (STL)",
          "kind": "stl",
          "href": "prints/long-gridfinity-bins-u1/bin_5x1_h20.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1E_AfSXBzak4eM-jAjZfRrMtb3e7sXAvj"
        }
      ],
      "gallery": [
        {
          "src": "prints/long-gridfinity-bins-u1/plate-layout.jpg",
          "alt": "U1 long Gridfinity bin plate layout, six bins with colored tops",
          "caption": "U1 long Gridfinity bin plate layout, six bins with colored tops",
          "w": 1600,
          "h": 1132
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "8% lightning",
        "supports": "None",
        "plates": [
          {
            "name": "Long Gridfinity bins (U1, printed)",
            "parts": "4x2 20 mm, 4x1 30 mm, 5x2 30 mm, 4x1 20 mm, 4x1 30 mm, 5x1 20 mm",
            "time": "4h 11m 1s",
            "total": "160.70 g"
          }
        ],
        "totalTime": "4h 11m 1s",
        "totalWeight": "160.70 g",
        "note": "Filament estimate: white bodies 134.98 g, black tops 8.32 g, purple tops 9.09 g, gold tops 8.32 g. Finished at 6:25 AM ET Jan 1, 2027."
      }
    },
    {
      "id": "p1p-gridfinity-bin-assortment",
      "title": "P1P Gridfinity Bin Assortment, Tall and Short",
      "blurb": "Original P1P plate of four red Gridfinity bins: one tall 2x1 65 mm bin with 2 compartments, plus short 21 mm bins in 2x2 open, 3x1 open, and 1x1 open. 0.20 mm, 2 walls, 8% lightning infill, hollow floor, trial 10 corner-only perforated pads. Estimate 2h 14m 18s, 67.55 g. First print finished at 7:13 PM ET Dec 31, 2026, and a reprint finished at 2:05 PM ET Jan 1, 2027.",
      "added": "2027-01-01T18:05:00-05:00",
      "updated": "2027-01-01T18:05:00-05:00",
      "thumb": "box",
      "image": "prints/p1p-gridfinity-bin-assortment/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1GY0wgc5GVleB_DRam-hjwXZ5cbAp5UoS"
      },
      "files": [
        {
          "label": "Gridfinity 2x1, 65 mm, 2 compartments (STL)",
          "kind": "stl",
          "href": "prints/p1p-gridfinity-bin-assortment/b_2x1_65_2comp.stl"
        },
        {
          "label": "Gridfinity 2x2, 21 mm, open (STL)",
          "kind": "stl",
          "href": "prints/p1p-gridfinity-bin-assortment/b_2x2_21_open.stl"
        },
        {
          "label": "Gridfinity 3x1, 21 mm, open (STL)",
          "kind": "stl",
          "href": "prints/p1p-gridfinity-bin-assortment/b_3x1_21_open.stl"
        },
        {
          "label": "Gridfinity 1x1, 21 mm, open (STL)",
          "kind": "stl",
          "href": "prints/p1p-gridfinity-bin-assortment/b_1x1_21_open.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1GY0wgc5GVleB_DRam-hjwXZ5cbAp5UoS"
        }
      ],
      "gallery": [
        {
          "src": "prints/p1p-gridfinity-bin-assortment/plate-preview.jpg",
          "alt": "P1P Gridfinity bin assortment plate preview, tall and short bins",
          "caption": "P1P Gridfinity bin assortment plate preview, tall and short bins",
          "w": 1600,
          "h": 1144
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA, red",
        "walls": "2 walls",
        "infill": "8% lightning",
        "supports": "None",
        "plates": [
          {
            "name": "Tall and short bin assortment (P1P, printed)",
            "parts": "2x1 65 mm 2-comp, 2x2 21 mm open, 3x1 21 mm open, 1x1 21 mm open",
            "time": "2h 14m 18s",
            "total": "67.55 g"
          }
        ],
        "totalTime": "2h 14m 18s",
        "totalWeight": "67.55 g",
        "note": "Model time 2h 8m 1s, total estimate 2h 14m 18s. Printed twice."
      }
    },
    {
      "id": "tool-cabinet-drawer3-p1-baseplate",
      "title": "Tool Cabinet Drawer 3 P1 Baseplate",
      "blurb": "Tool cabinet Drawer 3 plate 1, back-left 5x5 v4 engraved baseplate, printed in red PLA on the Bambu Lab P1P with trial 8 corner pads and fast start. 0.20 mm, 2 walls, 15% grid infill. Model time 1h 6m 58s, total estimate 1h 11m 29s, 35.38 g. Started 2:18 PM ET Dec 31, 2026 and finished at 3:27 PM ET (100%).",
      "added": "2027-01-01T18:05:00-05:00",
      "updated": "2027-01-01T18:05:00-05:00",
      "thumb": "box",
      "image": "prints/tool-cabinet-drawer3-p1-baseplate/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1oBSp3rTczLamHU8I_rjIT61PgCggMVcY"
      },
      "files": [
        {
          "label": "Drawer 3 P1 back-left 5x5 v4 engraved baseplate (STL)",
          "kind": "stl",
          "href": "prints/tool-cabinet-drawer3-p1-baseplate/ToolCabinet_D3_P1_back-left_5x5_v4_engraved.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1oBSp3rTczLamHU8I_rjIT61PgCggMVcY"
        }
      ],
      "gallery": [
        {
          "src": "prints/tool-cabinet-drawer3-p1-baseplate/plate-iso.jpg",
          "alt": "P1P plate preview of Tool cabinet Drawer 3 P1 back-left 5x5 baseplate",
          "caption": "P1P plate preview of Tool cabinet Drawer 3 P1 back-left 5x5 baseplate",
          "w": 1200,
          "h": 744
        },
        {
          "src": "prints/tool-cabinet-drawer3-p1-baseplate/plate-topdown.jpg",
          "alt": "Top-down preview of Tool cabinet Drawer 3 P1 baseplate",
          "caption": "Top-down preview of Tool cabinet Drawer 3 P1 baseplate",
          "w": 1120,
          "h": 1120
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA, red",
        "walls": "2 walls",
        "infill": "15% grid",
        "plates": [
          {
            "name": "Drawer 3 P1 back-left 5x5 (P1P, printed)",
            "parts": "1x 5x5 v4 engraved baseplate",
            "time": "1h 6m 58s",
            "total": "35.38 g"
          }
        ],
        "totalTime": "1h 11m 29s",
        "totalWeight": "35.38 g",
        "note": "Finished at 3:27 PM ET Dec 31, 2026 (print history 789)."
      }
    },
    {
      "id": "gridshelf-220x200-fullgrid-u1",
      "title": "GridShelf 220x200 Full-Grid Deck (U1)",
      "blurb": "Original 220 x 200 mm GridShelf deck, 12.7 mm thick, with a full 11 x 10 grid of 110 sockets and four tear-off perforated corner ears. Printing on the Snapmaker U1 in T0 white PLA, started 11:46 AM ET Dec 31, 2026 with fast start and full calibration. Estimate 2h 35m 53s, 91.66 g.",
      "added": "2026-12-31T12:27:41-05:00",
      "updated": "2026-12-31T12:27:41-05:00",
      "thumb": "box",
      "image": "prints/gridshelf-220x200-fullgrid-u1/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1zRsHBKWQMuoJHkPGSrN9NXE7lGgKNC77"
      },
      "files": [
        {
          "label": "220 x 200 mm full-grid deck (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-220x200-fullgrid-u1/GridShelf_220x200_fullgrid_deck.stl"
        },
        {
          "label": "220 x 200 mm full-grid deck with corner ears, U1 plate (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-220x200-fullgrid-u1/GridShelf_220x200_fullgrid_U1_plate.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1zRsHBKWQMuoJHkPGSrN9NXE7lGgKNC77"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridshelf-220x200-fullgrid-u1/cad-iso.jpg",
          "alt": "Unsliced CAD isometric of the 220 x 200 mm full-grid GridShelf deck",
          "caption": "Unsliced CAD isometric of the 220 x 200 mm full-grid GridShelf deck",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridshelf-220x200-fullgrid-u1/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD views and cutaway of the 220 x 200 mm full-grid GridShelf deck",
          "caption": "Three-angle CAD views and cutaway of the 220 x 200 mm full-grid GridShelf deck",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridshelf-220x200-fullgrid-u1/cad-blueprint.jpg",
          "alt": "Dimensioned CAD blueprint of the 220 x 200 mm full-grid GridShelf deck",
          "caption": "Dimensioned CAD blueprint of the 220 x 200 mm full-grid GridShelf deck",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridshelf-220x200-fullgrid-u1/u1-sliced-iso.jpg",
          "alt": "Slice preview of the 220 x 200 mm full-grid deck, U1 T0 white (2h 35m 53s, 91.66 g)",
          "caption": "Slice preview of the 220 x 200 mm full-grid deck, U1 T0 white (2h 35m 53s, 91.66 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridshelf-220x200-fullgrid-u1/u1-sliced-layer.jpg",
          "alt": "Middle-layer slice preview of the 220 x 200 mm full-grid deck",
          "caption": "Middle-layer slice preview of the 220 x 200 mm full-grid deck",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.28 mm",
        "material": "PLA",
        "walls": "1 wall",
        "supports": "None",
        "plates": [
          {
            "name": "220 x 200 mm full-grid deck (U1, printing)",
            "parts": "1x 220 x 200 mm full-grid deck",
            "time": "2h 35m 53s",
            "total": "91.66 g",
            "filaments": [
              {
                "name": "T0 White PLA",
                "grams": "91.66 g"
              }
            ]
          }
        ],
        "totalTime": "2h 35m 53s",
        "totalWeight": "91.66 g",
        "note": "Printing on the Snapmaker U1: started 11:46 AM ET Dec 31, 2026. 46 layers."
      }
    },
    {
      "id": "scraper-holder-v2",
      "title": "Scraper Holder v2",
      "blurb": "Original adhesive side-mounted holder for a 3-inch scraper. Version 2 has a square right edge along the full height of the back plate. Overall 86 x 53 x 16.38 mm (width x height x depth). Printed upright on the Bambu Lab P1P in PLA, 0.20 mm, 2 walls, 15% crosshatch infill, no supports: model 51m 18s, 32.52 g. Started 11:26 AM ET Dec 31, 2026 and finished at 12:23 PM ET (100%).",
      "added": "2026-12-31T12:27:41-05:00",
      "updated": "2026-12-31T12:27:41-05:00",
      "thumb": "box",
      "image": "prints/scraper-holder-v2/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1vIU2Q01YnVsLwUk5Q0R7hzQiwRKKDtH0"
      },
      "files": [
        {
          "label": "Scraper holder v2 (STL)",
          "kind": "stl",
          "href": "prints/scraper-holder-v2/scraper_holder_v2.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1vIU2Q01YnVsLwUk5Q0R7hzQiwRKKDtH0"
        }
      ],
      "gallery": [
        {
          "src": "prints/scraper-holder-v2/cad-iso.jpg",
          "alt": "Unsliced CAD isometric of scraper holder v2",
          "caption": "Unsliced CAD isometric of scraper holder v2",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/scraper-holder-v2/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD views and cutaway of scraper holder v2",
          "caption": "Three-angle CAD views and cutaway of scraper holder v2",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/scraper-holder-v2/cad-blueprint.jpg",
          "alt": "Dimensioned CAD blueprint of scraper holder v2",
          "caption": "Dimensioned CAD blueprint of scraper holder v2",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/scraper-holder-v2/assembled.jpg",
          "alt": "Scraper holder v2 with a scraper",
          "caption": "Scraper holder v2 with a scraper",
          "w": 1500,
          "h": 1500
        },
        {
          "src": "prints/scraper-holder-v2/p1p-sliced-iso.jpg",
          "alt": "P1P slice preview of scraper holder v2",
          "caption": "P1P slice preview of scraper holder v2",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/scraper-holder-v2/p1p-sliced-layer.jpg",
          "alt": "P1P middle-layer slice preview of scraper holder v2",
          "caption": "P1P middle-layer slice preview of scraper holder v2",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "15% crosshatch",
        "supports": "None",
        "plates": [
          {
            "name": "Scraper holder v2 (P1P, printed)",
            "parts": "1x scraper holder v2",
            "time": "51m 18s",
            "total": "32.52 g"
          }
        ],
        "totalTime": "51m 18s",
        "totalWeight": "32.52 g",
        "note": "Finished on the Bambu Lab P1P at 12:23 PM ET Dec 31, 2026 (100%); started 11:26 AM ET. Fast-start slice: model 51m 18s, total estimate 55m 49s; 265 layers."
      }
    },
    {
      "id": "gridshelf-label-printer-table",
      "title": "GridShelf DYMO Label Printer Table 220x220",
      "blurb": "Original table for a DYMO label printer: a 220 x 220 mm, 6 mm thick full-grid GridShelf deck (11 x 11, a socket in every cell) on four 100 mm filleted fused-strut base legs. The legs were printed on the Bambu Lab P1P in white PLA from 8:49 AM to 10:09 AM ET Dec 31, 2026 (100%). The U1 deck print in T1 black PLA started at 9:18 AM ET and was canceled at 0% at 9:25 AM ET; it restarted at 9:27 AM ET and finished at 11:42 AM ET (100%).",
      "added": "2026-12-31T12:27:41-05:00",
      "updated": "2026-12-31T12:27:41-05:00",
      "thumb": "box",
      "image": "prints/gridshelf-label-printer-table/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1UJUeQ2zw6g5Y-UxRttjNeDxMjQmYkhTW"
      },
      "files": [
        {
          "label": "220 x 220 mm full-grid 6 mm deck (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-label-printer-table/DYMO_deck_220x220_fullgrid_6mm.stl"
        },
        {
          "label": "220 x 220 mm full-grid deck with corner ears, printed plate (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-label-printer-table/DYMO_deck_220x220_fullgrid_U1_plate.stl"
        },
        {
          "label": "100 mm truss base leg (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-label-printer-table/DYMO_base_leg_100mm_truss.stl"
        },
        {
          "label": "Four 100 mm legs, P1P printed plate (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-label-printer-table/DYMO_4legs_P1P.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1UJUeQ2zw6g5Y-UxRttjNeDxMjQmYkhTW"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridshelf-label-printer-table/deck-cad-iso.jpg",
          "alt": "Unsliced CAD isometric of the DYMO label printer table 220 x 220 mm full-grid deck",
          "caption": "Unsliced CAD isometric of the DYMO label printer table 220 x 220 mm full-grid deck",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridshelf-label-printer-table/deck-cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD views and cutaway of the DYMO label printer table 220 x 220 mm full-grid deck",
          "caption": "Three-angle CAD views and cutaway of the DYMO label printer table 220 x 220 mm full-grid deck",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridshelf-label-printer-table/deck-cad-blueprint.jpg",
          "alt": "Dimensioned CAD blueprint of the DYMO label printer table 220 x 220 mm full-grid deck",
          "caption": "Dimensioned CAD blueprint of the DYMO label printer table 220 x 220 mm full-grid deck",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridshelf-label-printer-table/deck-u1-sliced-iso.jpg",
          "alt": "U1 slice preview of the printed DYMO full-grid deck with corner ears, T1 black (2h 4m 47s, 65.64 g)",
          "caption": "U1 slice preview of the printed DYMO full-grid deck with corner ears, T1 black (2h 4m 47s, 65.64 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridshelf-label-printer-table/deck-u1-sliced-layer.jpg",
          "alt": "U1 middle-layer slice preview of the DYMO full-grid deck",
          "caption": "U1 middle-layer slice preview of the DYMO full-grid deck",
          "w": 1600,
          "h": 800
        },
        {
          "src": "prints/gridshelf-label-printer-table/legs-cad-iso.jpg",
          "alt": "Unsliced CAD isometric of the four DYMO 100 mm legs",
          "caption": "Unsliced CAD isometric of the four DYMO 100 mm legs",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridshelf-label-printer-table/legs-cad-blueprint.jpg",
          "alt": "Dimensioned CAD blueprint of the four DYMO 100 mm legs",
          "caption": "Dimensioned CAD blueprint of the four DYMO 100 mm legs",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridshelf-label-printer-table/legs-p1p-sliced-iso.jpg",
          "alt": "P1P slice preview of the four printed DYMO legs (model 1h 17m 3s, 49.08 g)",
          "caption": "P1P slice preview of the four printed DYMO legs (model 1h 17m 3s, 49.08 g)",
          "w": 1600,
          "h": 992
        }
      ],
      "print": {
        "printer": "Snapmaker U1 and Bambu Lab P1P",
        "profile": "0.28 mm",
        "material": "PLA",
        "supports": "None",
        "plates": [
          {
            "name": "220 x 220 mm full-grid deck (U1, printed after restart)",
            "parts": "1x 220 x 220 mm full-grid deck",
            "time": "2h 4m 47s",
            "total": "65.64 g",
            "filaments": [
              {
                "name": "T1 Black PLA",
                "grams": "65.64 g"
              }
            ]
          },
          {
            "name": "Four 100 mm base legs (P1P, printed)",
            "parts": "4x 100 mm truss base leg",
            "time": "1h 17m 3s",
            "total": "49.08 g",
            "filaments": [
              {
                "name": "White PLA",
                "grams": "49.08 g"
              }
            ]
          }
        ],
        "totalTime": "3h 21m 50s",
        "totalWeight": "114.72 g",
        "note": "Deck: Snapmaker U1, T1 black PLA, 0.28 mm, 1 wall, 22 layers, 2h 4m 47s, 65.64 g. First attempt started 9:18 AM ET Dec 31, 2026 and was canceled at 0% at 9:25 AM ET; restarted 9:27 AM ET and finished 11:42 AM ET. Legs: Bambu Lab P1P, white PLA, 0.28 mm, 2 walls, 10% grid infill, fast start; model 1h 17m 3s, total estimate 1h 21m 33s, 49.08 g. Finished 10:09 AM ET Dec 31, 2026. Combined time uses the deck estimate and the legs model time."
      }
    },
    {
      "id": "u1-overnight-craft-legs-bins-2026-12-31",
      "title": "U1 Overnight Craft Legs and Gridfinity Bins (Dec 31)",
      "blurb": "Original combined Snapmaker U1 plate with 12 craft cabinet parts (six 183 mm fused-truss base legs, one four-way half connector, two flat connectors and three pins, in T0 white) and three Gridfinity bins: 6x1 42 mm with 4 compartments (T2 purple top), 4x1 42 mm open (T3 gold top) and 4x1 21 mm open (T1 black top). Full-plate estimate 6h 37m 15s, 267.83 g. Started 2:38 AM ET Dec 31, 2026 and canceled at 74% at 8:34 AM ET. The print failed overnight with spaghetti; the report at 8:36 AM ET says nothing from this plate printed.",
      "added": "2026-12-31T12:27:41-05:00",
      "updated": "2026-12-31T12:27:41-05:00",
      "thumb": "box",
      "image": "prints/u1-overnight-craft-legs-bins-2026-12-31/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/18HtsMpUDJtmDz9P9edi_J6USVXHUPkXo"
      },
      "files": [
        {
          "label": "Complete multicolor U1 plate, unsliced model (3MF)",
          "kind": "3mf",
          "href": "prints/u1-overnight-craft-legs-bins-2026-12-31/U1_Overnight_CraftLegs_GridfinityBins_multicolor.3mf"
        },
        {
          "label": "Complete multicolor U1 plate, unsliced model (3MF)",
          "kind": "3mf",
          "href": "prints/u1-overnight-craft-legs-bins-2026-12-31/U1_Overnight_CraftLegs_GridfinityBins_multicolor.3mf"
        },
        {
          "label": "183 mm craft base leg, 6 per plate (STL)",
          "kind": "stl",
          "href": "prints/u1-overnight-craft-legs-bins-2026-12-31/craft_base_leg_183mm.stl"
        },
        {
          "label": "Four-way half connector (STL)",
          "kind": "stl",
          "href": "prints/u1-overnight-craft-legs-bins-2026-12-31/craft_four_way_half.stl"
        },
        {
          "label": "Flat 4-pin connector, 2 per plate (STL)",
          "kind": "stl",
          "href": "prints/u1-overnight-craft-legs-bins-2026-12-31/craft_flat_4pin_connector.stl"
        },
        {
          "label": "Round 6 x 20 mm pin, 3 per plate (STL)",
          "kind": "stl",
          "href": "prints/u1-overnight-craft-legs-bins-2026-12-31/craft_round_pin_6x20.stl"
        },
        {
          "label": "Gridfinity 6x1, 42 mm, 4 compartments (STL)",
          "kind": "stl",
          "href": "prints/u1-overnight-craft-legs-bins-2026-12-31/gf_6x1_42mm_4comp.stl"
        },
        {
          "label": "Gridfinity 4x1, 42 mm open (STL)",
          "kind": "stl",
          "href": "prints/u1-overnight-craft-legs-bins-2026-12-31/gf_4x1_42mm_open.stl"
        },
        {
          "label": "Gridfinity 4x1, 21 mm open (STL)",
          "kind": "stl",
          "href": "prints/u1-overnight-craft-legs-bins-2026-12-31/gf_4x1_21mm_open.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/18HtsMpUDJtmDz9P9edi_J6USVXHUPkXo"
        }
      ],
      "gallery": [
        {
          "src": "prints/u1-overnight-craft-legs-bins-2026-12-31/plate-iso.jpg",
          "alt": "U1 combined plate preview: 12 craft cabinet parts and three Gridfinity bins; print cancelled at 74%",
          "caption": "U1 combined plate preview: 12 craft cabinet parts and three Gridfinity bins; print cancelled at 74%",
          "w": 1600,
          "h": 1138
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.28 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "Craft parts 10% grid; bins 8% lightning",
        "supports": "None",
        "plates": [
          {
            "name": "Craft parts and Gridfinity bins (U1, canceled at 74%, failed)",
            "parts": "12 craft cabinet parts and 3 Gridfinity bins",
            "time": "6h 37m 15s",
            "total": "267.83 g",
            "filaments": [
              {
                "name": "T0 White PLA",
                "grams": "254.89 g"
              },
              {
                "name": "T1 Black PLA",
                "grams": "3.75 g"
              },
              {
                "name": "T2 Purple PLA",
                "grams": "5.44 g"
              },
              {
                "name": "T3 Gold PLA",
                "grams": "3.75 g"
              }
            ]
          }
        ],
        "totalTime": "6h 37m 15s",
        "totalWeight": "267.83 g",
        "note": "Time and filament are the slicer estimates for the full plate, not actual consumption. Started 2:38 AM ET Dec 31, 2026; canceled at 74% at 8:34 AM ET. Failed completely overnight (spaghetti)."
      }
    },
    {
      "id": "p1p-overnight-red-2026-12-31",
      "title": "P1P Overnight Red Craft Legs and Bin (Dec 31)",
      "blurb": "Original Bambu Lab P1P overnight plate sliced for red PLA: five 183 mm Y joiner legs, one four-way half connector and one 5x1 Gridfinity bin 40 mm tall. 0.20 mm, 2 walls, no supports; craft parts use uniform 10% grid infill and the bin uses 8% lightning infill. Model 5h 9m 9s, 213.04 g. Started 2:35 AM ET Dec 31, 2026 and finished at 7:57 AM ET (100%).",
      "added": "2026-12-31T12:27:41-05:00",
      "updated": "2026-12-31T12:27:41-05:00",
      "thumb": "box",
      "image": "prints/p1p-overnight-red-2026-12-31/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1vGlBR_-AVX-07QSX8BO9b68Fd6uAAZvX"
      },
      "files": [
        {
          "label": "183 mm Y joiner leg, 5 per plate (STL)",
          "kind": "stl",
          "href": "prints/p1p-overnight-red-2026-12-31/craft_Y_leg_183mm.stl"
        },
        {
          "label": "Four-way half connector (STL)",
          "kind": "stl",
          "href": "prints/p1p-overnight-red-2026-12-31/craft_four_way_half.stl"
        },
        {
          "label": "5x1 Gridfinity bin, 40 mm (STL)",
          "kind": "stl",
          "href": "prints/p1p-overnight-red-2026-12-31/bin_5x1_h40.stl"
        },
        {
          "label": "Complete P1P plate, without added perforated brim (STL)",
          "kind": "stl",
          "href": "prints/p1p-overnight-red-2026-12-31/P1P_overnight_red_5Y_1half_5x1h40_plate.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1vGlBR_-AVX-07QSX8BO9b68Fd6uAAZvX"
        }
      ],
      "gallery": [
        {
          "src": "prints/p1p-overnight-red-2026-12-31/plate-topdown.jpg",
          "alt": "P1P overnight plate with uniform 10% infill on the craft parts and a 5x1 bin",
          "caption": "P1P overnight plate with uniform 10% infill on the craft parts and a 5x1 bin",
          "w": 1280,
          "h": 1632
        },
        {
          "src": "prints/p1p-overnight-red-2026-12-31/p1p-printing-photo.jpg",
          "alt": "P1P camera photo at 3:00 AM ET Dec 31, 2026, early in the print",
          "caption": "P1P camera photo at 3:00 AM ET Dec 31, 2026, early in the print",
          "w": 1280,
          "h": 720
        },
        {
          "src": "prints/p1p-overnight-red-2026-12-31/y-leg-cad-iso.jpg",
          "alt": "Unsliced CAD isometric of the 183 mm Y joiner leg",
          "caption": "Unsliced CAD isometric of the 183 mm Y joiner leg",
          "w": 1600,
          "h": 1050
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "Craft parts 10% grid; bin 8% lightning",
        "supports": "None",
        "plates": [
          {
            "name": "Five Y legs, four-way half and 5x1 bin (P1P, printed)",
            "parts": "5x 183 mm Y joiner leg, 1x four-way half connector, 1x 5x1 40 mm bin",
            "time": "5h 9m 9s",
            "total": "213.04 g"
          }
        ],
        "totalTime": "5h 9m 9s",
        "totalWeight": "213.04 g",
        "note": "Finished on the Bambu Lab P1P at 7:57 AM ET Dec 31, 2026 (100%); started 2:35 AM ET. Model 5h 9m 9s, total estimate 5h 15m 23s; 205 layers."
      }
    },
    {
      "id": "makerworld-3926398",
      "title": "New Year 2026-7 Glasses v5 (MakerWorld 3926398, U1)",
      "blurb": "Third-party MakerWorld 3926398 by 3DMakerSpace and Noot Noot (modified). New Year 2026-7 Glasses with a T3 gold body and a T1 black outline and press-fit temple arms. Printed on the Snapmaker U1: 0.20 mm, 2 walls, 20% grid infill, no supports, 26 layers; 1h 21m 4s, 33.76 g. Started 11:33 PM ET Dec 30, 2026 and finished 12:57 AM ET Dec 31, 2026 (100%). No-redistribution MakerWorld model: previews, stats, and source link only.",
      "added": "2026-12-31T12:27:41-05:00",
      "updated": "2026-12-31T12:27:41-05:00",
      "thumb": "box",
      "image": "prints/makerworld-3926398/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "makerworld": "https://makerworld.com/en/models/3926398"
      },
      "files": [],
      "gallery": [
        {
          "src": "prints/makerworld-3926398/front.jpg",
          "alt": "New Year 2026-7 Glasses v5, gold and black, front view",
          "caption": "New Year 2026-7 Glasses v5, gold and black, front view",
          "w": 1600,
          "h": 889
        },
        {
          "src": "prints/makerworld-3926398/plate.jpg",
          "alt": "New Year 2026-7 Glasses v5 U1 plate layout",
          "caption": "New Year 2026-7 Glasses v5 U1 plate layout",
          "w": 1500,
          "h": 1630
        },
        {
          "src": "prints/makerworld-3926398/leg-fit.jpg",
          "alt": "Close-up of the New Year glasses temple fit",
          "caption": "Close-up of the New Year glasses temple fit",
          "w": 1600,
          "h": 540
        },
        {
          "src": "prints/makerworld-3926398/u1-sliced-iso.jpg",
          "alt": "U1 slice preview of New Year 2026-7 Glasses v5",
          "caption": "U1 slice preview of New Year 2026-7 Glasses v5",
          "w": 1600,
          "h": 992
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "20% grid",
        "supports": "None",
        "plates": [
          {
            "name": "New Year glasses (U1, printed)",
            "parts": "3 parts: 1 frame and 2 temple arms",
            "time": "1h 21m 4s",
            "total": "33.76 g",
            "filaments": [
              {
                "name": "T3 Gold PLA",
                "grams": "16.53 g"
              },
              {
                "name": "T1 Black PLA",
                "grams": "17.24 g"
              }
            ]
          }
        ],
        "totalTime": "1h 21m 4s",
        "totalWeight": "33.76 g",
        "note": "Finished on the Snapmaker U1 at 12:57 AM ET Dec 31, 2026 (100%); started 11:33 PM ET Dec 30, 2026."
      }
    },
    {
      "id": "gridshelf-l3-corner-legs-138mm",
      "title": "GridShelf 138 mm L Corner Legs (3-peg)",
      "blurb": "Original 138 mm GridShelf corner legs with an L-shaped top and three pegs, made for the 220 x 200 mm deck: 138.1 mm from the flat foot to the shoulder under the deck (144.1 mm overall including pegs). Four legs sliced for the Bambu Lab P1P in PLA, printed flat: 0.28 mm layers, 2 walls, tree supports under the raised pegs (endwall12_supp), 2h 21m 56s, 79.81 g. Finished printing on the P1P at 10:42 PM ET Dec 30, 2026 (100%); started 8:19 PM ET. The images and STL files show the original printed design.",
      "added": "2026-12-30T22:29:11-05:00",
      "updated": "2026-12-31T12:27:41-05:00",
      "thumb": "box",
      "image": "prints/gridshelf-l3-corner-legs-138mm/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1r2OyJz751x89YHkkrcjSCsx0Wr5ByrWK"
      },
      "files": [
        {
          "label": "138 mm 3-peg L corner leg (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-l3-corner-legs-138mm/gridshelf_L3_corner_leg_138mm.stl"
        },
        {
          "label": "Four 138 mm L corner legs, P1P plate (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-l3-corner-legs-138mm/GridShelf_L3_corner_legs_138mm_x4_P1P_endwall12_supp_plate.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1r2OyJz751x89YHkkrcjSCsx0Wr5ByrWK"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridshelf-l3-corner-legs-138mm/cad-iso.jpg",
          "alt": "Unsliced CAD isometric of the original 138 mm 3-peg L corner leg",
          "caption": "CAD isometric, original printed 138 mm L corner leg (144.1 mm overall including pegs)",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridshelf-l3-corner-legs-138mm/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD views and cutaway of the original 138 mm L corner leg",
          "caption": "Three-angle CAD and cutaway, original printed leg",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridshelf-l3-corner-legs-138mm/cad-blueprint.jpg",
          "alt": "Dimensioned blueprint of the original 138 mm L corner leg",
          "caption": "Dimensioned 2D blueprint, original printed leg",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridshelf-l3-corner-legs-138mm/assembly.jpg",
          "alt": "220 by 200 mm GridShelf deck on four original 138 mm L corner legs",
          "caption": "Assembly: 220 x 200 mm deck on four L corner legs, 138.1 mm from foot to deck",
          "w": 1600,
          "h": 1197
        },
        {
          "src": "prints/gridshelf-l3-corner-legs-138mm/p1p-sliced-iso.jpg",
          "alt": "Sliced P1P plate with four original L corner legs and orange tree supports",
          "caption": "P1P sliced plate: four legs with tree supports under the raised pegs (2h 21m 56s, 79.81 g)",
          "w": 1480,
          "h": 1059
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.28 mm",
        "material": "PLA",
        "walls": "2 walls",
        "supports": "Tree supports under raised pegs (endwall12_supp)",
        "plates": [
          {
            "name": "Four 138 mm L corner legs (P1P, printed)",
            "parts": "4x 138 mm 3-peg L corner leg",
            "time": "2h 21m 56s",
            "total": "79.81 g"
          }
        ],
        "totalTime": "2h 21m 56s",
        "totalWeight": "79.81 g",
        "note": "Finished on the Bambu Lab P1P at 10:42 PM ET Dec 30, 2026 (100%); started 8:19 PM ET Dec 30, 2026. Printed file: GridShelf_L3_corner_legs_138mm_x4_P1P_endwall12_supp.gcode.3mf."
      }
    },
    {
      "id": "makerworld-3836455",
      "title": "Midnight Flip Glasses, 2 Sets (MakerWorld 3836455, U1)",
      "blurb": "Third-party MakerWorld 3836455 by Noot Noot. Two full Midnight Flip Glasses sets on one Snapmaker U1 plate: 16 parts, T1 black bodies with T0 red and T3 gold accents, 0.20 mm, 3 walls (4 on dials and spindles), 20% grid infill, no supports, no prime tower, 210 layers and 228 tool changes: 2h 30m 35s, 65.44 g. Both sets finished printing on the U1 at 5:13 PM ET Dec 30, 2026 (100%, 210 of 210 layers). An earlier run of the same file, started at 11:55 AM ET, stopped being tracked at 89.5% around 2:07 PM ET, and the same file was started again at 2:45 PM ET. A single full-set plate and a test-fit plate were also sliced but not started. Evening purple plate: two more sets were sliced for the U1 with T2 purple bodies (60.72 g) and T0 pink accents (4.72 g), 2h 15m 14s, 65.44 g, 210 layers, 0.20 mm, 3 walls, 20% grid infill, no supports. It started at 8:18 PM ET Dec 30, 2026; around 8:50 PM ET it was canceled and restarted from the beginning with white instead of pink in T0 (the file name still says pink). The restarted plate, purple with white accents, finished at 11:15 PM ET Dec 30, 2026 (100%). No-redistribution MakerWorld model: previews, stats, and source link only.",
      "added": "2026-12-30T12:35:00-05:00",
      "updated": "2026-12-31T12:27:41-05:00",
      "thumb": "box",
      "image": "prints/makerworld-3836455/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "makerworld": "https://makerworld.com/en/models/3836455"
      },
      "files": [],
      "gallery": [
        {
          "src": "prints/makerworld-3836455/sliced-iso.jpg",
          "alt": "Sliced U1 preview of two Midnight Flip Glasses sets in black, red and gold",
          "caption": "U1 sliced preview, two sets (2h 30m 35s, 65.44 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/makerworld-3836455/sliced-layer50.jpg",
          "alt": "Mid-height layer preview of the two-set Midnight Flip plate",
          "caption": "50% layer check",
          "w": 1600,
          "h": 800
        },
        {
          "src": "prints/makerworld-3836455/source-1.jpg",
          "alt": "Source plate preview from the MakerWorld 3MF",
          "caption": "Source plate (MakerWorld 3MF)",
          "w": 512,
          "h": 512
        },
        {
          "src": "prints/makerworld-3836455/purple-pink-slice-preview.jpg",
          "alt": "U1 slice preview of two Midnight Flip Glasses sets with purple bodies and pink accents",
          "caption": "Slice preview prepared for purple bodies and pink accents (accents are shown in pink). The restarted print, finished at 11:15 PM ET Dec 30, 2026, used white accents instead.",
          "w": 1600,
          "h": 996
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "3 walls (4 on dials and spindles)",
        "infill": "20% grid",
        "supports": "None",
        "plates": [
          {
            "name": "Two full sets (printed)",
            "parts": "16 parts",
            "time": "2h 30m 35s",
            "total": "65.44 g",
            "filaments": [
              {
                "name": "T1 Black PLA",
                "grams": "60.72 g"
              },
              {
                "name": "T0 Red PLA",
                "grams": "2.36 g"
              },
              {
                "name": "T3 Gold PLA",
                "grams": "2.36 g"
              }
            ]
          },
          {
            "name": "Two full sets, purple with white accents (printed, restarted)",
            "parts": "16 parts",
            "time": "2h 15m 14s",
            "total": "65.44 g",
            "filaments": [
              {
                "name": "T2 Purple PLA",
                "grams": "60.72 g"
              },
              {
                "name": "T0 White PLA (sliced as pink)",
                "grams": "4.72 g"
              }
            ]
          }
        ],
        "totalTime": "4h 45m 49s",
        "totalWeight": "130.88 g",
        "note": "Both sets printed on the U1: finished 5:13 PM ET Dec 30, 2026 (run started 2:45 PM ET). An earlier 11:55 AM ET run of the same file stopped being tracked at 89.5% around 2:07 PM ET. Evening plate: two sets, 2h 15m 14s, 210 layers, 0.20 mm, 3 walls, 20% grid infill, no supports. Started 8:18 PM ET Dec 30, 2026; canceled around 8:50 PM ET and restarted from the beginning with T0 white instead of pink. The restarted plate, purple with white accents, finished at 11:15 PM ET Dec 30, 2026 (100%). The earlier black, red and gold two sets remain recorded as finished at 5:13 PM ET Dec 30, 2026."
      }
    },
    {
      "id": "gridshelf-kitchen-plates-bed",
      "title": "GridShelf Kitchen Plates Bed 11x10 (V4 Stacking)",
      "blurb": "Original standard 11 x 10 GridShelf V4 stacking deck for the kitchen-plates shelf: 220 x 200 x 12.7 mm, one watertight body, the same socket pattern as every other V4 bed. Printed flat on the Bambu Lab P1P with perforated corner ears: 0.28 mm layers, 1 wall (Arachne), 46 layers, Textured PEI at 55 C: 1h 57m 23s, 81.04 g PLA. Started 9:52 AM ET and finished 11:48 AM ET Dec 30, 2026. The planned shelf pairs it with four 100 mm fused-truss legs in the outer end sockets and a record divider wall.",
      "added": "2026-12-30T12:35:00-05:00",
      "updated": "2026-12-30T12:35:00-05:00",
      "thumb": "box",
      "image": "prints/gridshelf-kitchen-plates-bed/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1pRLlJj9PFR508ZVMU_bZtRe_GmYHxw-8"
      },
      "files": [
        {
          "label": "Kitchen plates bed 11x10, 220 x 200 x 12.7 mm (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-kitchen-plates-bed/kitchen_plates_deck_11x10_220x200mm_V4_stacking_12p7mm_STANDARD.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1pRLlJj9PFR508ZVMU_bZtRe_GmYHxw-8"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridshelf-kitchen-plates-bed/sliced-iso.jpg",
          "alt": "Sliced P1P preview of the 11x10 kitchen plates bed",
          "caption": "P1P sliced preview (1h 57m 23s, 81.04 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridshelf-kitchen-plates-bed/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the 11x10 V4 deck",
          "caption": "CAD isometric",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridshelf-kitchen-plates-bed/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the deck",
          "caption": "Three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridshelf-kitchen-plates-bed/cad-blueprint.jpg",
          "alt": "Dimensioned 2D blueprint of the deck",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridshelf-kitchen-plates-bed/assembly-cad.jpg",
          "alt": "CAD of the planned kitchen-plates shelf with legs and a divider",
          "caption": "Planned shelf assembly (CAD)",
          "w": 1600,
          "h": 1378
        },
        {
          "src": "prints/gridshelf-kitchen-plates-bed/sliced-layer50.jpg",
          "alt": "Mid-height layer preview of the deck",
          "caption": "50% layer check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.28 mm",
        "material": "PLA",
        "walls": "1 wall (Arachne)",
        "supports": "None; perforated corner ears",
        "plates": [
          {
            "name": "Kitchen plates bed 11x10 (printed)",
            "parts": "One 220 x 200 x 12.7 mm deck",
            "time": "1h 57m 23s",
            "total": "81.04 g"
          }
        ],
        "totalTime": "1h 57m 23s",
        "totalWeight": "81.04 g",
        "note": "Printed on the P1P 9:52 to 11:48 AM ET Dec 30, 2026."
      }
    },
    {
      "id": "gridshelf-legs-100mm",
      "title": "GridShelf 20 mm 100 mm Fused-Truss Legs",
      "blurb": "Original 100 mm GridShelf legs with the filleted fused-strut truss (1.58 mm diagonals, 3.8 mm rails, 3 mm fillets), 18 x 18 mm, printed flat with 2 walls and no supports. Two sets printed Dec 30, 2026: four double-peg stacking legs (112 mm overall) on the Bambu Lab P1P, 1h 11m 28s and 40.24 g, 8:09 to 9:22 AM ET; and four flat-foot base legs with one top peg (106 mm overall) on the Snapmaker U1 in T2 White, 1h 12m 15s and 42.62 g, 10:06 to 11:29 AM ET. Both at 0.28 mm. Later end-wall revisions were sliced but not printed, so the printed versions are shown.",
      "added": "2026-12-30T12:35:00-05:00",
      "updated": "2026-12-30T12:35:00-05:00",
      "thumb": "box",
      "image": "prints/gridshelf-legs-100mm/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1FCMoKdH-wCATWEPRZsTeCoSnKJiiPNlL"
      },
      "files": [
        {
          "label": "100 mm fused-truss double-peg leg (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-legs-100mm/gridshelf_leg_100mm_fused.stl"
        },
        {
          "label": "Four double-peg legs, P1P plate (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-legs-100mm/gridshelf_legs_100mm_fused_x4_p1p_plate.stl"
        },
        {
          "label": "100 mm fused-truss base leg (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-legs-100mm/gridshelf_base_leg_100mm.stl"
        },
        {
          "label": "Four base legs, U1 plate (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-legs-100mm/GridShelf_20mm_100mm_base_legs_x4_U1_T2_white_plate.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1FCMoKdH-wCATWEPRZsTeCoSnKJiiPNlL"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridshelf-legs-100mm/p1p-sliced-iso.jpg",
          "alt": "Sliced P1P preview of four 100 mm double-peg legs",
          "caption": "P1P: four double-peg legs (1h 11m 28s, 40.24 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridshelf-legs-100mm/u1-sliced-iso.jpg",
          "alt": "Sliced U1 preview of four 100 mm base legs in white",
          "caption": "U1 T2 White: four base legs (1h 12m 15s, 42.62 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridshelf-legs-100mm/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the 100 mm double-peg leg",
          "caption": "CAD isometric, double-peg leg",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridshelf-legs-100mm/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD and cutaway of the double-peg leg",
          "caption": "Three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridshelf-legs-100mm/cad-blueprint.jpg",
          "alt": "Dimensioned blueprint of the double-peg leg",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridshelf-legs-100mm/base-cad-iso.jpg",
          "alt": "Annotated CAD isometric of the 100 mm base leg",
          "caption": "CAD isometric, base leg",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridshelf-legs-100mm/p1p-sliced-layer50.jpg",
          "alt": "Mid-height layer preview of the double-peg legs",
          "caption": "50% layer check (P1P)",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P and Snapmaker U1",
        "profile": "0.28 mm",
        "material": "PLA",
        "walls": "2 walls",
        "supports": "None",
        "plates": [
          {
            "name": "Four double-peg legs (P1P, printed)",
            "parts": "4x 100 mm double-peg leg",
            "time": "1h 11m 28s",
            "total": "40.24 g"
          },
          {
            "name": "Four base legs (U1 T2 White, printed)",
            "parts": "4x 100 mm base leg",
            "time": "1h 12m 15s",
            "total": "42.62 g",
            "filaments": [
              {
                "name": "T2 White PLA",
                "grams": "42.62 g"
              }
            ]
          }
        ],
        "totalTime": "2h 23m 43s",
        "totalWeight": "82.86 g",
        "note": "P1P 8:09 to 9:22 AM ET and U1 10:06 to 11:29 AM ET, Dec 30, 2026."
      }
    },
    {
      "id": "charger-wrap-case",
      "title": "Charger Cord-Wrap Sleeve v2.1",
      "blurb": "Original slide-on cord-wrap sleeve for a charger, with a J-hook and a C-clip. Version 2.1 fixes floating regions at the J-hook tip and the C-clip ramp. Bambu Lab P1P, 0.20 mm, 3 walls, 15% grid infill, Textured PEI at 65 C, no supports, 220 layers: 51m 57s, 23.41 g red PLA. Mattheus approved it and it printed 6:54 to 7:47 AM ET Dec 30, 2026. A fit-test ring set and a v2.2 sleeve were sliced afterward but not printed.",
      "added": "2026-12-30T12:35:00-05:00",
      "updated": "2026-12-30T12:35:00-05:00",
      "thumb": "box",
      "image": "prints/charger-wrap-case/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1pkxcdg6mWm-I3GTgITqb_brktSBDCX5J"
      },
      "files": [
        {
          "label": "Charger cord-wrap sleeve v2.1 (STL)",
          "kind": "stl",
          "href": "prints/charger-wrap-case/charger_wrap_sleeve_v2_1.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1pkxcdg6mWm-I3GTgITqb_brktSBDCX5J"
        }
      ],
      "gallery": [
        {
          "src": "prints/charger-wrap-case/sliced-iso.jpg",
          "alt": "Sliced P1P preview of the charger cord-wrap sleeve v2.1",
          "caption": "P1P sliced preview (51m 57s, 23.41 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/charger-wrap-case/fixes-closeup.jpg",
          "alt": "Close-up of the J-hook tip and C-clip ramp fixes",
          "caption": "v2.1 fixes: J-hook tip and C-clip ramp",
          "w": 1600,
          "h": 886
        },
        {
          "src": "prints/charger-wrap-case/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the sleeve",
          "caption": "CAD isometric",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/charger-wrap-case/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD and cutaway of the sleeve",
          "caption": "Three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/charger-wrap-case/cad-blueprint.jpg",
          "alt": "Dimensioned blueprint of the sleeve",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/charger-wrap-case/p1p-after-layer10.jpg",
          "alt": "P1P camera view after layer 10",
          "caption": "P1P after layer 10",
          "w": 1280,
          "h": 720
        },
        {
          "src": "prints/charger-wrap-case/sliced-layer50.jpg",
          "alt": "Mid-height layer preview of the sleeve",
          "caption": "50% layer check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "3 walls",
        "infill": "15% grid",
        "supports": "None",
        "plates": [
          {
            "name": "Sleeve v2.1 (printed)",
            "parts": "One sleeve",
            "time": "51m 57s",
            "total": "23.41 g",
            "filaments": [
              {
                "name": "Red PLA",
                "grams": "23.41 g"
              }
            ]
          }
        ],
        "totalTime": "51m 57s",
        "totalWeight": "23.41 g",
        "note": "Printed on the P1P 6:54 to 7:47 AM ET Dec 30, 2026."
      }
    },
    {
      "id": "makerworld-1839002",
      "title": "NordcaForm USB-C Universal Cable Saver (MakerWorld 1839002)",
      "blurb": "Third-party MakerWorld 1839002 by NordcaForm. Plate 1 only: one USB-C cable saver at original size (plate 2 not printed). Bambu Lab P1P, 0.20 mm, 2 walls, 15% grid infill, no supports, 40 layers: 19m 22s, 3.83 g red PLA. Mattheus approved it and it printed 6:19 to 6:39 AM ET Dec 30, 2026. No-redistribution MakerWorld model: previews, stats, and source link only.",
      "added": "2026-12-30T12:35:00-05:00",
      "updated": "2026-12-30T12:35:00-05:00",
      "thumb": "box",
      "image": "prints/makerworld-1839002/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "makerworld": "https://makerworld.com/en/models/1839002"
      },
      "files": [],
      "gallery": [
        {
          "src": "prints/makerworld-1839002/sliced-iso.jpg",
          "alt": "Sliced P1P preview of the USB-C cable saver",
          "caption": "P1P sliced preview (19m 22s, 3.83 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/makerworld-1839002/p1p-after-layer10.jpg",
          "alt": "P1P camera view after layer 10",
          "caption": "P1P after layer 10",
          "w": 1280,
          "h": 720
        },
        {
          "src": "prints/makerworld-1839002/sliced-layer50.jpg",
          "alt": "Mid-height layer preview of the cable saver",
          "caption": "50% layer check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "15% grid",
        "supports": "None",
        "plates": [
          {
            "name": "Plate 1 - one cable saver (printed)",
            "parts": "One cable saver",
            "time": "19m 22s",
            "total": "3.83 g",
            "filaments": [
              {
                "name": "Red PLA",
                "grams": "3.83 g"
              }
            ]
          }
        ],
        "totalTime": "19m 22s",
        "totalWeight": "3.83 g",
        "note": "Printed on the P1P 6:19 to 6:39 AM ET Dec 30, 2026."
      }
    },
    {
      "id": "gridshelf-record-divider-v2",
      "title": "GridShelf Record Divider v2",
      "blurb": "Original GridShelf record divider v2: one lattice wall printed flat, 220.0 x 172.7 x 14.1 mm as laid out, with an 11-cell 220 mm base tapering to a 200 mm top and 160 mm height, six pegs, and a fine diamond lattice. Peg fit is 14.10 mm across the crush ribs for the 13.95 mm socket. Four first-layer corner ears. Bambu Lab P1P: 1h 44m 19s, 54.98 g PLA, 51 layers. Mattheus approved it at 9:07 PM ET Dec 29, 2026, and it started on the P1P at 9:11 PM ET. It finished on the P1P at 10:58 PM ET Dec 29. A second copy started at 6:02 AM ET Dec 30 and ended as failed at 6:08 AM ET. Print the one-wall plate twice for a pair.",
      "added": "2026-12-29T22:20:00-05:00",
      "updated": "2026-12-30T12:35:00-05:00",
      "thumb": "box",
      "image": "prints/gridshelf-record-divider-v2/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1Up9PprhmGV7ftRksFrhZG48hYqF1X04E"
      },
      "files": [
        {
          "label": "Record divider wall v2 (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-record-divider-v2/record_divider_wall.stl"
        },
        {
          "label": "Record divider wall v2 with corner ears (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-record-divider-v2/record_divider_wall_with_ears.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1Up9PprhmGV7ftRksFrhZG48hYqF1X04E"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridshelf-record-divider-v2/sliced-iso.jpg",
          "alt": "Sliced P1P preview of one GridShelf record divider v2 wall with corner ears",
          "caption": "P1P sliced preview, one wall (1h 44m 19s, 54.98 g)",
          "w": 1600,
          "h": 1287
        },
        {
          "src": "prints/gridshelf-record-divider-v2/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the GridShelf record divider v2 wall",
          "caption": "CAD isometric",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridshelf-record-divider-v2/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the record divider v2",
          "caption": "Three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridshelf-record-divider-v2/cad-blueprint.jpg",
          "alt": "2D dimensioned blueprint of the record divider v2",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridshelf-record-divider-v2/records-in-deck.jpg",
          "alt": "Record divider walls standing in a V4 GridShelf deck with records",
          "caption": "Records between divider walls",
          "w": 1600,
          "h": 1004
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "supports": "None; four first-layer corner ears",
        "plates": [
          {
            "name": "One record divider wall v2 (printed)",
            "parts": "One wall, printed flat; print twice for a pair",
            "time": "1h 44m 19s",
            "total": "54.98 g"
          }
        ],
        "totalTime": "1h 44m 19s",
        "totalWeight": "54.98 g",
        "note": "Printed on the P1P 9:11 to 10:58 PM ET Dec 29, 2026. A second copy started at 6:02 AM ET Dec 30 and ended as failed at 6:08 AM ET."
      }
    },
    {
      "id": "topshelf-grid",
      "title": "Top Shelf GridShelf V4 Thin Decks",
      "blurb": "Original V4 brickwork thin top shelf: two 6.0 mm decks that assemble to 11 x 17 cells on a 20 mm grid, 220 x 340 mm, sized to fit inside a 9 x 14 inch space. Plate A is the 11x8 deck (220 x 160 mm) and plate B is the 11x9 deck (220 x 180 mm). Both printed on the Bambu Lab P1P. Plate A started at 10:43 AM ET and finished at 11:55 AM ET Dec 29, 2026: 1h 13m 6s, 41.72 g. Plate B, perforation trial 4, started at 7:11 PM ET and finished at 8:36 PM ET the same day: 1h 22m 20s, 47.09 g. A later 12.7 mm stacking revision was sliced and uploaded to the P1P and has not started.",
      "added": "2026-12-29T22:20:00-05:00",
      "updated": "2026-12-29T22:20:00-05:00",
      "thumb": "box",
      "image": "prints/topshelf-grid/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1QS6OZagNcYpufr5zDrJttXmyuzLhUjUU"
      },
      "files": [
        {
          "label": "Top shelf plate A 11x8 thin 6 mm (STL)",
          "kind": "stl",
          "href": "prints/topshelf-grid/topshelf_plate_A_11x8_thin_6mm.stl"
        },
        {
          "label": "Top shelf plate B 11x9 thin 6 mm (STL)",
          "kind": "stl",
          "href": "prints/topshelf-grid/topshelf_plate_B_11x9_thin_6mm.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1QS6OZagNcYpufr5zDrJttXmyuzLhUjUU"
        }
      ],
      "gallery": [
        {
          "src": "prints/topshelf-grid/assembled-cad.jpg",
          "alt": "Assembled V4 brickwork thin top shelf, plates A and B, with corner legs and Y legs",
          "caption": "Assembled top shelf, 220 x 340 mm",
          "w": 1600,
          "h": 1125
        },
        {
          "src": "prints/topshelf-grid/plate-a-cad-iso.jpg",
          "alt": "CAD isometric of top shelf plate A, 11x8 thin deck",
          "caption": "Plate A CAD isometric",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/topshelf-grid/plate-a-cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD and cutaway of top shelf plate A",
          "caption": "Plate A three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/topshelf-grid/plate-a-cad-blueprint.jpg",
          "alt": "2D blueprint of top shelf plate A",
          "caption": "Plate A blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/topshelf-grid/plate-b-cad-iso.jpg",
          "alt": "CAD isometric of top shelf plate B, 11x9 thin deck",
          "caption": "Plate B CAD isometric",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/topshelf-grid/plate-b-cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD and cutaway of top shelf plate B",
          "caption": "Plate B three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/topshelf-grid/plate-b-cad-blueprint.jpg",
          "alt": "2D blueprint of top shelf plate B",
          "caption": "Plate B blueprint",
          "w": 1600,
          "h": 1051
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.28 mm",
        "material": "PLA",
        "walls": "1 wall",
        "infill": "0%",
        "supports": "None",
        "plates": [
          {
            "name": "Plate A · 11x8 thin deck (printed)",
            "parts": "One 220 x 160 mm, 6 mm deck",
            "time": "1h 13m 6s",
            "total": "41.72 g"
          },
          {
            "name": "Plate B · 11x9 thin deck, perforation trial 4 (printed)",
            "parts": "One 220 x 180 mm, 6 mm deck",
            "time": "1h 22m 20s",
            "total": "47.09 g"
          }
        ],
        "totalTime": "2h 35m 26s",
        "totalWeight": "88.81 g",
        "note": "Plate A finished at 11:55 AM ET Dec 29, 2026. Plate B finished at 8:36 PM ET Dec 29, 2026. Stacking 12.7 mm revision uploaded, not started."
      }
    },
    {
      "id": "gridfinity-trays-4x1-65mm-white-red",
      "title": "Gridfinity 4x1 65 mm Trays White + Red (U1)",
      "blurb": "Three original 4x1 Gridfinity bins, each 167.5 x 41.5 x 65 mm: one open, one with two 2x1 bays, and one with four 1x1 bays. Stacking lips and hollow floors. T2 White bodies with a T0 Red accent on the top 4.6 mm (from Z 60.6 mm). The earlier full-brim upload was canceled. Perforated-brim trial 5 uses 3 walls, a 3 mm ring brim with 0.55 mm gap and 2.0 mm tooth spacing, and no mouse ears. Snapmaker U1 at 0.20 mm, 8% lightning infill, 325 layers: 3h 51m 17s, 151.75 g. Started on the U1 at 7:25 PM ET Dec 29, 2026 after Mattheus said the bed was clear The U1 recorded the job as cancelled at 11:10 PM ET after 3h 39m of printing (3h 51m estimate). The perforation log marks trial 5 as failed: the brim left many small pegs (photo 6:01 AM ET Dec 30). The corner-pad brim from trial 7 is now the default.",
      "added": "2026-12-29T12:45:00-05:00",
      "updated": "2026-12-30T12:35:00-05:00",
      "thumb": "box",
      "image": "prints/gridfinity-trays-4x1-65mm-white-red/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/18POJcUwAYyHMzGnYefw-GC4gxdY_6lpb"
      },
      "files": [
        {
          "label": "4x1 65 mm open bin (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-trays-4x1-65mm-white-red/bin1_open.stl"
        },
        {
          "label": "4x1 65 mm bin, two 2x1 bays (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-trays-4x1-65mm-white-red/bin2_two_2x1.stl"
        },
        {
          "label": "4x1 65 mm bin, four 1x1 bays (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-trays-4x1-65mm-white-red/bin3_four_1x1.stl"
        },
        {
          "label": "White + red U1 project with full brim on Drive (3MF)",
          "kind": "3mf",
          "href": "https://drive.google.com/drive/folders/18POJcUwAYyHMzGnYefw-GC4gxdY_6lpb"
        },
        {
          "label": "Trial 5 perforated brim, 3 walls, U1 project on Drive (3MF)",
          "kind": "3mf",
          "href": "https://drive.google.com/file/d/1117MprZharakJZoz5O34TF1ES4t52xE6/view"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/18POJcUwAYyHMzGnYefw-GC4gxdY_6lpb"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridfinity-trays-4x1-65mm-white-red/trial5-preview.jpg",
          "alt": "U1 trial 5 preview of three white and red 4x1 65 mm bins with a perforated ring brim",
          "caption": "Perforated brim trial 5, started 7:25 PM ET Dec 29",
          "w": 1600,
          "h": 978
        },
        {
          "src": "prints/gridfinity-trays-4x1-65mm-white-red/sliced-iso.jpg",
          "alt": "Sliced U1 preview of a 4x1 65 mm tray with white body and red top accent",
          "caption": "U1 sliced preview, red top accent",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridfinity-trays-4x1-65mm-white-red/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the 4x1 65 mm bin with four 1x1 bays",
          "caption": "CAD isometric (four 1x1 bays)",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridfinity-trays-4x1-65mm-white-red/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the 4x1 65 mm bin",
          "caption": "Three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridfinity-trays-4x1-65mm-white-red/cad-blueprint.jpg",
          "alt": "2D dimensioned blueprint of the 4x1 65 mm bin",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridfinity-trays-4x1-65mm-white-red/sliced-layer50.jpg",
          "alt": "Mid-height layer toolpaths of the 4x1 trays plate",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "3 walls",
        "infill": "8% lightning",
        "supports": "None; perforated ring brim trial 5 (0.55 mm gap, 2.0 mm tooth spacing)",
        "plates": [
          {
            "name": "Three 4x1 65 mm trays, perforated brim trial 5 (cancelled near the end; brim left pegs)",
            "parts": "Open, two 2x1 bays, four 1x1 bays",
            "time": "3h 51m 17s",
            "total": "151.75 g",
            "filaments": [
              {
                "name": "T2 White PLA",
                "grams": "138.69 g"
              },
              {
                "name": "T0 Red PLA",
                "grams": "13.07 g"
              }
            ]
          }
        ],
        "totalTime": "3h 51m 17s",
        "totalWeight": "151.75 g",
        "note": "Started on the U1 at 7:25 PM ET Dec 29, 2026. Recorded as cancelled at 11:10 PM ET after 3h 39m of printing. Trial 5 brim failed: left many small pegs."
      }
    },    {
      "id": "gridshelf-legs-6in",
      "title": "GridShelf 20 mm Four 6-inch Legs",
      "blurb": "Original set of four Warren-truss base legs built from the printed GridShelf Spice Rack v4 leg: 152.4 mm (6 in) from foot to shelf underside plus a 6 mm top peg (158.4 mm overall), 14.10 mm across the crush ribs for the 13.95 mm GridShelf socket. Printed flat with no supports and 8 wrap-around perforated breakaway pads (0.50 mm gap, 232 tapered 0.20 mm teeth). 0.20 mm layers, 4 walls, 20% gyroid. Snapmaker U1 T1 Black: 3h 30m 35s, 129.21 g; started 10:06 AM ET Dec 29, 2026 and finished at 3:07 PM ET the same day. The same plate sent to the Bambu Lab P1P started at 10:16 AM ET and ended as failed at 10:25 AM ET.",
      "added": "2026-12-29T12:45:00-05:00",
      "updated": "2026-12-29T17:20:00-05:00",
      "thumb": "box",
      "image": "prints/gridshelf-legs-6in/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/157MkwWls1qSi3uQ-qUFEzuHj0na4h71X"
      },
      "files": [
        {
          "label": "GridShelf 20 mm 6-inch base leg (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-legs-6in/gridshelf_20mm_base_leg_6in.stl"
        },
        {
          "label": "Four 6-inch legs with perforated breakaway pads, plate (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-legs-6in/gridshelf_20mm_base_legs_6in_x4_plate.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/157MkwWls1qSi3uQ-qUFEzuHj0na4h71X"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridshelf-legs-6in/sliced-iso.jpg",
          "alt": "Sliced U1 isometric preview of four 6-inch GridShelf legs with perforated pads",
          "caption": "U1 sliced preview (3h 30m 35s, 129.21 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridshelf-legs-6in/u1-build-plate.jpg",
          "alt": "Top view of the U1 build plate with four legs and eight wrap-around perforated pads",
          "caption": "U1 plate layout",
          "w": 1600,
          "h": 1263
        },
        {
          "src": "prints/gridshelf-legs-6in/perforated-teeth.jpg",
          "alt": "Close-up of the tapered perforated breakaway teeth between leg and pad",
          "caption": "Perforated breakaway teeth",
          "w": 1600,
          "h": 1392
        },
        {
          "src": "prints/gridshelf-legs-6in/brim-versions.jpg",
          "alt": "Comparison of the three brim versions tried for the 6-inch legs",
          "caption": "Brim versions compared",
          "w": 1600,
          "h": 1242
        },
        {
          "src": "prints/gridshelf-legs-6in/sliced-layer50.jpg",
          "alt": "Mid-height layer toolpaths of the 6-inch legs",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Snapmaker U1 (also sent to Bambu Lab P1P)",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "4 walls",
        "infill": "20% gyroid",
        "supports": "None; 8 wrap-around perforated breakaway pads",
        "plates": [
          {
            "name": "Four 6-inch legs (U1 T1 Black, printed)",
            "parts": "4x GridShelf 20 mm base leg, 158.4 mm overall",
            "time": "3h 30m 35s",
            "total": "129.21 g",
            "filaments": [
              {
                "name": "T1 Black PLA",
                "grams": "129.21 g"
              }
            ]
          },
          {
            "name": "Four 6-inch legs (P1P, failed at start)",
            "parts": "Same plate",
            "time": "3h 7m 53s",
            "total": "129.31 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "129.31 g"
              }
            ]
          }
        ],
        "totalTime": "3h 30m 35s",
        "totalWeight": "129.21 g",
        "note": "U1 job started 10:06 AM ET Dec 29, 2026 and finished at 3:07 PM ET. It had been paused at 54% (layer 50/90) at 12:22 PM ET. P1P attempt started 10:16 AM ET and ended failed at 10:25 AM ET."
      }
    },
    {
      "id": "gridfinity-3x1-30mm-3comp",
      "title": "Gridfinity 3x1 30 mm 3-Compartment Bin (P1P)",
      "blurb": "Original 3x1 Gridfinity bin, 125.5 x 41.5 x 30 mm overall including the stacking lip, hollow floor (efficient_floor on), two dividers making three compartments, and eight mouse ears. Sliced for Bambu Lab P1P at 0.20 mm, 2 walls, 8% lightning infill (38m 53s, 21.12 g red PLA). Printed on P1P: started 10:40 PM ET and finished 11:17 PM ET Dec 28, 2026.",
      "added": "2026-12-29T12:45:00-05:00",
      "updated": "2026-12-29T12:45:00-05:00",
      "thumb": "box",
      "image": "prints/gridfinity-3x1-30mm-3comp/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1idcHTQeusGO_EQ7Xl8oUM9t91fpvFDy2"
      },
      "files": [
        {
          "label": "Gridfinity 3x1 30 mm 3-compartment bin (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-3x1-30mm-3comp/bin_3x1_30mm_3comp.stl"
        },
        {
          "label": "3x1 bin with eight mouse ears (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-3x1-30mm-3comp/gridfinity_3x1_30mm_3comp_mouse_ears.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1idcHTQeusGO_EQ7Xl8oUM9t91fpvFDy2"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridfinity-3x1-30mm-3comp/sliced-iso.jpg",
          "alt": "Sliced P1P preview of the 3x1 30 mm bin with three compartments and mouse ears",
          "caption": "P1P sliced preview (38m 53s, 21.12 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridfinity-3x1-30mm-3comp/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Gridfinity 3x1 30 mm bin",
          "caption": "CAD isometric",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridfinity-3x1-30mm-3comp/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the 3x1 bin",
          "caption": "Three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridfinity-3x1-30mm-3comp/cad-blueprint.jpg",
          "alt": "2D dimensioned blueprint of the 3x1 bin",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridfinity-3x1-30mm-3comp/sliced-layer50.jpg",
          "alt": "Mid-height layer toolpaths of the 3x1 bin",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "8% lightning",
        "supports": "None; 8 mouse ears",
        "plates": [
          {
            "name": "3x1 30 mm bin (printed)",
            "parts": "1x Gridfinity 3x1 bin, 125.5 x 41.5 x 30 mm",
            "time": "38m 53s",
            "total": "21.12 g",
            "filaments": [
              {
                "name": "Red PLA",
                "grams": "21.12 g"
              }
            ]
          }
        ],
        "totalTime": "38m 53s",
        "totalWeight": "21.12 g",
        "note": "Printed on P1P: started 10:40 PM ET and finished 11:17 PM ET Dec 28, 2026."
      }
    },
    {
      "id": "gridfinity-1x1-15mm-p1p",
      "title": "Gridfinity 1x1 15mm Bin (P1P)",
      "blurb": "Original standard 1x1 Gridfinity bin, 41.5 x 41.5 x 15.0 mm overall including the stacking lip, 1.2 mm walls, hollow floor (efficient_floor on), no magnets. Printed with 4 circular corner mouse ears at a 0.22 mm gap and no full brim. Sliced for Bambu Lab P1P at 0.20 mm, 2 walls, 8% lightning infill (19m 19s, 4.65 g red PLA). Printed on P1P: started about 5:12 PM ET and finished at 5:36 PM ET Dec 28, 2026.",
      "added": "2026-12-28T17:26:59-05:00",
      "updated": "2026-12-28T22:20:00-05:00",
      "thumb": "box",
      "image": "prints/gridfinity-1x1-15mm-p1p/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1Kku7XflbaWRnJlJIx5SC4PV-90BCxQf1"
      },
      "files": [
        {
          "label": "Gridfinity 1x1 15 mm bin (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-1x1-15mm-p1p/bin_1x1_15mm.stl"
        },
        {
          "label": "1x1 15 mm bin with corner mouse ears (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-1x1-15mm-p1p/gridfinity_1x1_15mm_mouse_ears.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1Kku7XflbaWRnJlJIx5SC4PV-90BCxQf1"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridfinity-1x1-15mm-p1p/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Gridfinity 1x1 15 mm bin",
          "caption": "CAD isometric",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridfinity-1x1-15mm-p1p/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the Gridfinity 1x1 15 mm bin",
          "caption": "Three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridfinity-1x1-15mm-p1p/cad-blueprint.jpg",
          "alt": "2D dimensioned blueprint of the Gridfinity 1x1 15 mm bin",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridfinity-1x1-15mm-p1p/mouse-ears.jpg",
          "alt": "CAD view of the 1x1 bin with four corner mouse ears and a cutaway of the hollow floor",
          "caption": "Corner mouse ears and hollow-floor cutaway",
          "w": 1080,
          "h": 450
        },
        {
          "src": "prints/gridfinity-1x1-15mm-p1p/sliced-iso.jpg",
          "alt": "Sliced isometric preview of the Gridfinity 1x1 15 mm bin",
          "caption": "P1P sliced preview (19m 19s, 4.65 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridfinity-1x1-15mm-p1p/sliced-layer50.jpg",
          "alt": "Mid-height layer preview of the Gridfinity 1x1 15 mm bin",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "8% lightning",
        "supports": "None; 4 corner mouse ears (0.22 mm gap)",
        "plates": [
          {
            "name": "1x1 15 mm bin (started)",
            "parts": "1x Gridfinity 1x1 bin, 41.5 x 41.5 x 15 mm",
            "time": "19m 19s",
            "total": "4.65 g",
            "filaments": [
              {
                "name": "Red PLA",
                "grams": "4.65 g"
              }
            ]
          }
        ],
        "totalTime": "19m 19s",
        "totalWeight": "4.65 g",
        "note": "Printed on P1P: started about 5:12 PM ET and finished at 5:36 PM ET Dec 28, 2026."
      }
    },
    {
      "id": "u1-25mm-trays-white-gold",
      "title": "Gridfinity 25 mm Trays White + Gold Lip (U1)",
      "blurb": "Full Snapmaker U1 bed of 11 original hollow-floor Gridfinity trays, all 25.00 mm tall with 1.2 mm walls: 2x 3x2, 2x 2x2, 2x 3x1, 3x 2x1, 2x 1x1. T2 White bodies with T3 Gold lips from Z 20.6 (one toolchange). 3 Arachne walls fix the loose strings at the start of the lip, and 44 dot-free 20 mm perforated corner brim ears (0.20 mm thick, 0.50 mm gap, tapered tear-off bridges) hold each tray. Supersedes the 30 mm version of the same layout. Printed on U1: started at 3:33 PM ET and finished at 8:16 PM ET Dec 28, 2026 (4h 44m 19s, 177.15 g).",
      "added": "2026-12-28T17:26:59-05:00",
      "updated": "2026-12-28T22:20:00-05:00",
      "thumb": "box",
      "image": "prints/u1-25mm-trays-white-gold/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1dj0F_4dCelTQsqRJDKDWGW7VUI6CXMh9"
      },
      "files": [
        {
          "label": "11-tray White + Gold plate with brim ears on Drive (3MF)",
          "kind": "3mf",
          "href": "https://drive.google.com/file/d/1pFVuNDOTvJZtY-CQd4upcCXmr1_hHjWX/view?usp=drivesdk"
        },
        {
          "label": "Gridfinity 3x2 25 mm tray (STL)",
          "kind": "stl",
          "href": "prints/u1-25mm-trays-white-gold/tray_3x2_25mm.stl"
        },
        {
          "label": "Gridfinity 2x2 25 mm tray (STL)",
          "kind": "stl",
          "href": "prints/u1-25mm-trays-white-gold/tray_2x2_25mm.stl"
        },
        {
          "label": "Gridfinity 3x1 25 mm tray (STL)",
          "kind": "stl",
          "href": "prints/u1-25mm-trays-white-gold/tray_3x1_25mm.stl"
        },
        {
          "label": "Gridfinity 2x1 25 mm tray (STL)",
          "kind": "stl",
          "href": "prints/u1-25mm-trays-white-gold/tray_2x1_25mm.stl"
        },
        {
          "label": "Gridfinity 1x1 25 mm tray (STL)",
          "kind": "stl",
          "href": "prints/u1-25mm-trays-white-gold/tray_1x1_25mm.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1dj0F_4dCelTQsqRJDKDWGW7VUI6CXMh9"
        }
      ],
      "gallery": [
        {
          "src": "prints/u1-25mm-trays-white-gold/plate-iso.jpg",
          "alt": "Isometric layout of the 11 White and Gold 25 mm Gridfinity trays on the U1 bed",
          "caption": "11-tray U1 layout, White bodies and Gold lips",
          "w": 1600,
          "h": 1111
        },
        {
          "src": "prints/u1-25mm-trays-white-gold/plate-preview.jpg",
          "alt": "Plate preview sheet of the 25 mm Gridfinity trays with perforated brim ears",
          "caption": "Plate layout and brim-ear details",
          "w": 1600,
          "h": 960
        },
        {
          "src": "prints/u1-25mm-trays-white-gold/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Gridfinity 3x2 25 mm tray",
          "caption": "CAD isometric",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/u1-25mm-trays-white-gold/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the Gridfinity 3x2 25 mm tray",
          "caption": "Three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/u1-25mm-trays-white-gold/cad-blueprint.jpg",
          "alt": "2D dimensioned blueprint of the Gridfinity 3x2 25 mm tray",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/u1-25mm-trays-white-gold/sliced-iso.jpg",
          "alt": "Sliced isometric preview of the 11-tray 25 mm plate",
          "caption": "U1 sliced preview (4h 44m 19s, 177.15 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/u1-25mm-trays-white-gold/sliced-layer50.jpg",
          "alt": "Mid-height layer preview of the 11-tray 25 mm plate",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        },
        {
          "src": "prints/u1-25mm-trays-white-gold/brim-ears.jpg",
          "alt": "Close-ups of the perforated corner brim ears on layer 1",
          "caption": "Perforated corner brim ears, layer 1",
          "w": 1600,
          "h": 397
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "3 walls (Arachne)",
        "infill": "8% lightning",
        "supports": "None; 44 perforated corner brim ears",
        "toolheads": [
          {
            "id": "T2",
            "name": "White",
            "hex": "#FFFFFF"
          },
          {
            "id": "T3",
            "name": "Gold",
            "hex": "#F0BE02"
          }
        ],
        "plates": [
          {
            "name": "11 trays, 25 mm (started)",
            "parts": "2x 3x2, 2x 2x2, 2x 3x1, 3x 2x1, 2x 1x1 Gridfinity trays, 25 mm tall",
            "time": "4h 44m 19s",
            "total": "177.15 g",
            "filaments": [
              {
                "name": "T2 White PLA",
                "grams": "144.14 g"
              },
              {
                "name": "T3 Gold PLA",
                "grams": "33.01 g"
              }
            ]
          }
        ],
        "totalTime": "4h 44m 19s",
        "totalWeight": "177.15 g",
        "note": "Printed on U1: started at 3:33 PM ET and finished at 8:16 PM ET Dec 28, 2026."
      }
    },
    {
      "id": "spool-core-v41",
      "title": "Spool Core v4.1",
      "blurb": "Original Spool Core v4.1 revision of v4.0 with thinner walls: plug walls 1.6 mm, threaded neck bore wall 1.6 mm with a 45-degree transition, bottom floor 1.6 mm, lid top 1.8 mm and lid wall 2.0 mm. Keeps all 116 ridges at 0.6 mm bite, 12 mm plugs and 0.10 mm per-face screw clearance. Full 4-part plate (lid, top screw, bottom, connector) on Bambu Lab P1P at 0.28 mm, 4 classic walls, 15% crosshatch, no supports, 3 mm perforated brim (1h 35m 30s, 58.83 g). Printed on P1P 1:32 to 3:12 PM ET Dec 28, 2026. For comparison, v4.0 on the updated 0.28 mm profile with 2 walls is 1h 51m 44s and 69.07 g.",
      "added": "2026-12-28T17:26:59-05:00",
      "updated": "2026-12-28T17:26:59-05:00",
      "thumb": "box",
      "image": "prints/spool-core-v41/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/12FzHo1wHeWxN-MHHIvQo_EX-LQ3BfOFA"
      },
      "files": [
        {
          "label": "Full 4-part plate (STL)",
          "kind": "stl",
          "href": "prints/spool-core-v41/spoolcore_v4.1_plate.stl"
        },
        {
          "label": "Lid (STL)",
          "kind": "stl",
          "href": "prints/spool-core-v41/spoolcore_v4.1_lid.stl"
        },
        {
          "label": "Top screw (STL)",
          "kind": "stl",
          "href": "prints/spool-core-v41/spoolcore_v4.1_top_screw.stl"
        },
        {
          "label": "Bottom (STL)",
          "kind": "stl",
          "href": "prints/spool-core-v41/spoolcore_v4.1_bottom.stl"
        },
        {
          "label": "Connector (STL)",
          "kind": "stl",
          "href": "prints/spool-core-v41/spoolcore_v4.1_connector.stl"
        },
        {
          "label": "Spool Core v4.1 Drive folder",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/12FzHo1wHeWxN-MHHIvQo_EX-LQ3BfOFA"
        }
      ],
      "gallery": [
        {
          "src": "prints/spool-core-v41/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Spool Core v4.1 four-part plate",
          "caption": "CAD isometric",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/spool-core-v41/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the Spool Core v4.1 four-part plate",
          "caption": "Three-angle CAD and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/spool-core-v41/cad-blueprint.jpg",
          "alt": "2D dimensioned blueprint of the Spool Core v4.1 four-part plate",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/spool-core-v41/sliced-iso.jpg",
          "alt": "Sliced isometric preview of the Spool Core v4.1 plate",
          "caption": "P1P sliced preview (1h 35m 30s, 58.83 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/spool-core-v41/sliced-layer50.jpg",
          "alt": "Mid-height layer preview of the Spool Core v4.1 plate",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        },
        {
          "src": "prints/spool-core-v41/v40-vs-v41.jpg",
          "alt": "Comparison sheet of Spool Core v4.0 versus v4.1 optimization",
          "caption": "Spool Core v4.0 vs v4.1 optimization",
          "w": 1600,
          "h": 3769
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.28 mm",
        "material": "PLA",
        "walls": "4 classic walls",
        "infill": "15% crosshatch",
        "supports": "None; 3 mm perforated brim",
        "plates": [
          {
            "name": "Full 4-part plate (printed)",
            "parts": "Lid, top screw, bottom and connector; 185.7 x 185.7 x 26.0 mm",
            "time": "1h 35m 30s",
            "total": "58.83 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "58.83 g"
              }
            ]
          }
        ],
        "totalTime": "1h 35m 30s",
        "totalWeight": "58.83 g",
        "note": "Printed on P1P 1:32 to 3:12 PM ET Dec 28, 2026."
      }
    },
    {
      "id": "gridfinity-2x1-45mm-divided",
      "title": "Gridfinity 2x1 45mm Divided Bin",
      "blurb": "Original 2x1 Gridfinity bin, 83.5 x 41.5 x 45.0 mm overall, hollow floor (efficient_floor on), with a 1.2 mm center divider at max height (top 41.25 mm, flush under the stacking lip) forming two 1x1 compartments. Sliced for Bambu Lab P1P at 0.20 mm layers, Textured PEI 55 C, no brim (38m 33s, 20.64 g PLA). Verified, not uploaded or started.",
      "added": "2026-12-28T12:30:00-05:00",
      "updated": "2026-12-28T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/gridfinity-2x1-45mm-divided/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1GP0cklkNUNCwTCUAEmXFbV5vUE0nO2D7"
      },
      "files": [
        {
          "label": "Gridfinity 2x1 45 mm divided bin (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-2x1-45mm-divided/bin_2x1_45mm_divided.stl"
        },
        {
          "label": "Gridfinity 2x1 45 mm divided bin on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1AcsdsmFqR5iB-IGsLG8dm0fLDMqAVh5a/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1GP0cklkNUNCwTCUAEmXFbV5vUE0nO2D7"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridfinity-2x1-45mm-divided/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Gridfinity 2x1 45 mm divided bin",
          "caption": "CAD isometric - 83.5 x 41.5 x 45.0 mm, hollow floor",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridfinity-2x1-45mm-divided/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the Gridfinity 2x1 45 mm divided bin",
          "caption": "Three-angle CAD and cutaway showing 1.2 mm divider",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridfinity-2x1-45mm-divided/cad-blueprint.jpg",
          "alt": "2D dimensioned blueprint of the Gridfinity 2x1 45 mm divided bin",
          "caption": "Dimensioned 2D blueprint",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridfinity-2x1-45mm-divided/sliced-iso.jpg",
          "alt": "Sliced P1P isometric toolpath preview of the Gridfinity 2x1 45 mm divided bin",
          "caption": "P1P sliced preview (38m 33s, 20.64 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridfinity-2x1-45mm-divided/sliced-layer50.jpg",
          "alt": "Mid-height 50% layer toolpath slice of the Gridfinity 2x1 45 mm divided bin",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "material": "PLA",
        "plates": [
          {
            "name": "Plate 1",
            "time": "38m 33s",
            "total": "20.64 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "20.64 g"
              }
            ]
          }
        ],
        "totalTime": "38m 33s",
        "totalWeight": "20.64 g"
      }
    },
    {
      "id": "makerworld-1536181",
      "title": "Under Sink Organizer (MakerWorld 1536181)",
      "blurb": "Third-party MakerWorld 1536181 by Ysoh. Seven-plate under-sink drawer organizer built as two levels, so several plates print twice. Printed so far: Plate 1 front base (U1 T2 White, Dec 28), Plate 6 front drawer (P1P, Dec 28), Plate 7 back drawer (P1P, finished 9:48 PM ET Dec 28), Plate 3 16 long X clips (U1 T2 White, 10:41 to 11:34 PM ET Dec 28), Plate 4 back base (first of two, U1 T2 White, 6:41 to 8:41 AM ET Dec 29), Plate 2 four 200 mm posts (P1P, 6:38 to 8:59 AM ET Dec 29), and Plate 1 front base #2 (P1P red, started 12:24 PM ET and finished 4:08 PM ET Dec 29, printed together with two flat 6-inch GridShelf Y legs). Overnight Dec 29 to 30: Plate 4 back base #2 printed on the P1P with a 6-inch Y leg and three 65 mm Gridfinity bins (11:13 PM to 4:32 AM ET), and Plate 6 front drawer #2 with 5 clips printed on the U1 with four 65 mm bins with gold tops (11:25 PM to 9:38 AM ET). The last two runs, Plate 5 four 100 mm posts and Plate 7 back drawer #2, were combined on one P1P plate in red that started at 12:18 PM ET and finished at 4:39 PM ET Dec 30 (4h 21m 17s, 163.23 g; the drawer printed red instead of white). All 42 of 42 parts printed, none remaining. No-redistribution MakerWorld model: previews, stats, and source link only.",
      "added": "2026-12-28T12:30:00-05:00",
      "updated": "2026-12-30T17:23:58-05:00",
      "thumb": "box",
      "image": "prints/makerworld-1536181/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "makerworld": "https://makerworld.com/en/models/1536181"
      },
      "files": [],
      "gallery": [
        {
          "src": "prints/makerworld-1536181/plates-contact.jpg",
          "alt": "Contact sheet of Under Sink Organizer plates",
          "caption": "All plates contact sheet (original P1P slices)",
          "w": 1600,
          "h": 1200
        },
        {
          "src": "prints/makerworld-1536181/status-2026-12-30.jpg",
          "alt": "Status diagram of the under-sink organizer with 37 of 42 parts printed and 5 printing",
          "caption": "Status Dec 30, 12:22 PM ET: 37 of 42 parts printed, 5 printing",
          "w": 1600,
          "h": 1689
        },
        {
          "src": "prints/makerworld-1536181/status-2026-12-29-pm.jpg",
          "alt": "Exploded status diagram of the under-sink organizer after the second front base was printed",
          "caption": "Status Dec 29, 4:09 PM ET: 30 of 42 parts printed",
          "w": 1600,
          "h": 1689
        },
        {
          "src": "prints/makerworld-1536181/status-2026-12-29.jpg",
          "alt": "Exploded status diagram of the under-sink organizer showing printed and remaining parts",
          "caption": "Status Dec 29, 9:20 AM ET: 29 of 42 parts printed",
          "w": 1600,
          "h": 1689
        },
        {
          "src": "prints/makerworld-1536181/plate-1-u1-iso.jpg",
          "alt": "Sliced Snapmaker U1 preview of Under Sink Organizer Plate 1 front base in White",
          "caption": "Plate 1 - Front base on U1 T2 White (1h 54m 39s, 73.44 g, printed)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/makerworld-1536181/plate-1-u1-layer50.jpg",
          "alt": "Mid-height layer preview of Under Sink Organizer Plate 1 on U1",
          "caption": "Plate 1 U1 50% layer check",
          "w": 1600,
          "h": 800
        },
        {
          "src": "prints/makerworld-1536181/plate-1.jpg",
          "alt": "Under Sink Organizer Plate 1 front base",
          "caption": "Plate 1 - Front base (P1P layout; printed on U1 instead)",
          "w": 968,
          "h": 712
        },
        {
          "src": "prints/makerworld-1536181/plate-2.jpg",
          "alt": "Under Sink Organizer Plate 2 200 mm spacers",
          "caption": "Plate 2 - 200 mm spacers (2h 22m)",
          "w": 782,
          "h": 686
        },
        {
          "src": "prints/makerworld-1536181/plate-3.jpg",
          "alt": "Under Sink Organizer Plate 3 spacer clips",
          "caption": "Plate 3 - Spacer clips (53m)",
          "w": 841,
          "h": 615
        },
        {
          "src": "prints/makerworld-1536181/plate-4.jpg",
          "alt": "Under Sink Organizer Plate 4 back base",
          "caption": "Plate 4 - Back base (2h 00m)",
          "w": 968,
          "h": 712
        },
        {
          "src": "prints/makerworld-1536181/plate-5.jpg",
          "alt": "Under Sink Organizer Plate 5 100 mm spacers",
          "caption": "Plate 5 - 100 mm spacers (1h 20m)",
          "w": 912,
          "h": 738
        },
        {
          "src": "prints/makerworld-1536181/plate-7.jpg",
          "alt": "Under Sink Organizer Plate 7 back drawer",
          "caption": "Plate 7 - Back drawer (3h 01m, printed on P1P)",
          "w": 953,
          "h": 795
        },
        {
          "src": "prints/makerworld-1536181/project-overview.jpg",
          "alt": "Full Under Sink Organizer project overview",
          "caption": "Full multi-plate overview",
          "w": 1600,
          "h": 5644
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P and Snapmaker U1",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "10%",
        "supports": "Tree supports",
        "plates": [
          {
            "name": "Plate 1 - Front base (printed on U1)",
            "parts": "Front base",
            "time": "1h 54m 39s",
            "total": "73.44 g",
            "filaments": [
              {
                "name": "T2 White PLA",
                "grams": "73.44 g"
              }
            ]
          },
          {
            "name": "Plate 6 - Front drawer (printed)",
            "parts": "Front drawer + 5 thin clips",
            "time": "3h 0m 46s"
          },
          {
            "name": "Plate 7 - Back drawer (printed on P1P)",
            "parts": "1 plate",
            "time": "3h 1m 24s",
            "total": "121.23 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "121.23 g"
              }
            ]
          },
          {
            "name": "Plate 3 - 16 long X clips (printed on U1)",
            "parts": "16 long X clips for the spacers",
            "time": "48m 15s",
            "total": "16.54 g",
            "filaments": [
              {
                "name": "T2 White PLA",
                "grams": "16.54 g"
              }
            ]
          },
          {
            "name": "Plate 4 - Back base, 1 of 2 (printed on U1)",
            "parts": "Back base",
            "time": "1h 54m 55s",
            "total": "73.51 g",
            "filaments": [
              {
                "name": "T2 White PLA",
                "grams": "73.51 g"
              }
            ]
          },
          {
            "name": "Plate 2 - 4x 200 mm posts (printed on P1P)",
            "parts": "4x 200 mm posts",
            "time": "2h 21m 33s",
            "total": "78.47 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "78.47 g"
              }
            ]
          },
          {
            "name": "Plate 1 - Front base #2 (printed on P1P with two 6-inch Y legs)",
            "parts": "Front base, plus two 6-inch GridShelf Y legs on the same plate",
            "time": "3h 42m 5s",
            "total": "129.36 g",
            "filaments": [
              {
                "name": "External spool red PLA",
                "grams": "129.36 g"
              }
            ]
          },
          {
            "name": "Plate 4 - Back base #2 (printed on P1P with a 6-inch Y leg and 3 65 mm bins)",
            "parts": "Back base, plus one 6-inch Y leg and three 65 mm Gridfinity bins",
            "time": "5h 33m 19s",
            "total": "191.91 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "191.91 g"
              }
            ]
          },
          {
            "name": "Plate 6 - Front drawer #2 + 5 clips (printed on U1 with 4 65 mm bins)",
            "parts": "Front drawer + 5 thin clips, plus four 65 mm Gridfinity bins with gold tops",
            "time": "7h 9m 47s",
            "total": "284.59 g",
            "filaments": [
              {
                "name": "T2 White PLA",
                "grams": "269.86 g"
              },
              {
                "name": "T3 Gold PLA",
                "grams": "14.73 g"
              }
            ]
          },
          {
            "name": "Plate 5 + Plate 7 back drawer #2 (printed on P1P, red)",
            "parts": "4x 100 mm posts + back drawer",
            "time": "4h 21m 17s",
            "total": "163.23 g",
            "filaments": [
              {
                "name": "Red PLA",
                "grams": "163.23 g"
              }
            ]
          }
        ],
        "note": "42 of 42 parts printed, none remaining. Combined P1P job (Plate 5 posts + Plate 7 back drawer #2) started 12:18 PM ET and finished 4:39 PM ET Dec 30, 2026."
      }
    },
    {
      "id": "minimalist-wall-hook-screw-on",
      "title": "Minimalist Wall Hooks (Screw-On, 100% + 70%)",
      "blurb": "Screw-on hidden-cleat remix derived from MakerWorld 2567526 (superseding the canceled tape-mount slice). Four-piece Bambu Lab P1P plate with 100% smooth hook, 70% fuzzy-skin hook, and matching countersunk wall cleats, supports enabled (1h 34m 0s, 44.54 g PLA). Started on P1P. Previews, stats, and MakerWorld source link only.",
      "added": "2026-12-28T12:30:00-05:00",
      "updated": "2026-12-28T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/minimalist-wall-hook-screw-on/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "makerworld": "https://makerworld.com/en/models/2567526"
      },
      "files": [],
      "gallery": [
        {
          "src": "prints/minimalist-wall-hook-screw-on/cad-screw-on.jpg",
          "alt": "CAD preview of the screw-on Minimalist Wall Hooks and hidden cleats",
          "caption": "4-piece screw-on hook and cleat CAD preview",
          "w": 1600,
          "h": 1321
        },
        {
          "src": "prints/minimalist-wall-hook-screw-on/sliced-iso.jpg",
          "alt": "Sliced P1P isometric preview of the 4-piece Minimalist Wall Hooks plate",
          "caption": "P1P sliced plate (1h 34m, 44.54 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/minimalist-wall-hook-screw-on/sliced-layer50.jpg",
          "alt": "Mid-height 50% layer toolpath slice of the Minimalist Wall Hooks plate",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "material": "PLA",
        "plates": [
          {
            "name": "Plate 1",
            "time": "1h 34m 0s",
            "total": "44.54 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "44.54 g"
              }
            ]
          }
        ],
        "totalTime": "1h 34m 0s",
        "totalWeight": "44.54 g"
      }
    },
    {
      "id": "makerworld-18706-u1-t1-black",
      "title": "50mm Tape Dispenser Cutter (U1 T1 Black)",
      "blurb": "Third-party MakerWorld 18706 50 mm packing-tape dispenser cutter (4 parts). Sliced for Snapmaker U1 T1 Black PLA at 0.20 mm layers, 2 walls, 100% infill, no supports, no brim (1h 6m 41s, 40.27 g). Sliced, not uploaded or started. No-redistribution MakerWorld model: previews, stats, and source link only.",
      "added": "2026-12-28T12:30:00-05:00",
      "updated": "2026-12-28T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/makerworld-18706-u1-t1-black/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "makerworld": "https://makerworld.com/en/models/18706"
      },
      "files": [],
      "gallery": [
        {
          "src": "prints/makerworld-18706-u1-t1-black/sliced-iso.jpg",
          "alt": "Sliced U1 isometric preview of the 4-part 50 mm Tape Dispenser Cutter",
          "caption": "U1 T1 Black sliced plate (1h 6m 41s, 40.27 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/makerworld-18706-u1-t1-black/sliced-layer50.jpg",
          "alt": "Mid-height 50% layer toolpath slice of the 50 mm Tape Dispenser Cutter",
          "caption": "50% layer toolpath check (100% infill)",
          "w": 1600,
          "h": 800
        },
        {
          "src": "prints/makerworld-18706-u1-t1-black/source-1.jpg",
          "alt": "MakerWorld reference photo 1 of the 50 mm Tape Dispenser Cutter",
          "caption": "MakerWorld reference photo 1",
          "w": 1104,
          "h": 1080
        },
        {
          "src": "prints/makerworld-18706-u1-t1-black/source-2.jpg",
          "alt": "MakerWorld reference photo 2 of the 50 mm Tape Dispenser Cutter",
          "caption": "MakerWorld reference photo 2",
          "w": 810,
          "h": 1080
        }
      ],
      "print": {
        "printer": "Snapmaker U1 (T1 Black)",
        "material": "PLA",
        "plates": [
          {
            "name": "Plate 1",
            "time": "1h 6m 41s",
            "total": "40.27 g",
            "filaments": [
              {
                "name": "Black PLA",
                "grams": "40.27 g"
              }
            ]
          }
        ],
        "totalTime": "1h 6m 41s",
        "totalWeight": "40.27 g"
      }
    },
    {
      "id": "hidden-screw-ribbed-wall-hook-v3",
      "title": "Hidden-Screw Ribbed Wall Hook v3",
      "blurb": "Original two-piece hidden-screw ribbed wall hook (33 mm wide hook + 24 mm wall cleat, 0.18 mm clearance). Evolved through v1 (started 7:39 AM ET) and v2 (widened, canceled) to v3, which refines the ribs to wide, gently flattened domes with rounded valleys. Sliced for Bambu Lab P1P with dovetail supports and no brim (58m 19s, 28.53 g Red PLA); started on P1P at 8:45 AM ET.",
      "added": "2026-12-28T12:30:00-05:00",
      "updated": "2026-12-28T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/hidden-screw-ribbed-wall-hook-v3/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1WLt_HuzgyhdKcOAL0Zet7FtopANidgGY"
      },
      "files": [
        {
          "label": "Wall cleat v2 (STL)",
          "kind": "stl",
          "href": "prints/hidden-screw-ribbed-wall-hook-v3/cleat_v2.stl"
        },
        {
          "label": "Ribbed hook v3 on Drive (STL, 39 MB)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1h8fpPFhmxnIQZCBBFm6-ddwo0iHJLDKA/view?usp=drivesdk"
        },
        {
          "label": "Wall cleat v2 on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/15OT-DstUOjn9L3GKhVTH8YTmpmUxmbZL/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1WLt_HuzgyhdKcOAL0Zet7FtopANidgGY"
        }
      ],
      "gallery": [
        {
          "src": "prints/hidden-screw-ribbed-wall-hook-v3/cad-v3.jpg",
          "alt": "CAD preview of Hidden-Screw Ribbed Wall Hook v3 with wide flattened-dome ribs",
          "caption": "v3 CAD preview - wide flattened-dome ribs + 24 mm cleat",
          "w": 1600,
          "h": 1129
        },
        {
          "src": "prints/hidden-screw-ribbed-wall-hook-v3/sliced-iso.jpg",
          "alt": "Sliced P1P isometric preview of Hidden-Screw Ribbed Wall Hook v3",
          "caption": "P1P sliced plate with dovetail supports (58m 19s, 28.53 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/hidden-screw-ribbed-wall-hook-v3/sliced-layer50.jpg",
          "alt": "Mid-height 50% layer toolpath slice of Hidden-Screw Ribbed Wall Hook v3",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "material": "PLA",
        "plates": [
          {
            "name": "Plate 1",
            "time": "58m 19s",
            "total": "28.53 g",
            "filaments": [
              {
                "name": "Red PLA",
                "grams": "28.53 g"
              }
            ]
          }
        ],
        "totalTime": "58m 19s",
        "totalWeight": "28.53 g"
      }
    },
    {
      "id": "u1-ironing-test",
      "title": "U1 Ironing Test (3x3 Grid)",
      "blurb": "Original 3x3 ironing calibration plate for Snapmaker U1 T1 Black PLA sweeping 8%, 10%, and 12% ironing flow against 8, 10, and 15 mm/s ironing speed (0.20 mm layers, rectilinear ironing at 0.15 mm spacing). Sliced and uploaded to U1 (1h 37m 29s, 13.41 g T1 Black PLA).",
      "added": "2026-12-28T12:30:00-05:00",
      "updated": "2026-12-28T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/u1-ironing-test/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1ukbgK3Mh8sMvTfy3Ed_m1QF_elSoGMHG"
      },
      "files": [
        {
          "label": "U1 3x3 ironing test plate (STL)",
          "kind": "stl",
          "href": "prints/u1-ironing-test/u1_ironing_test_plate.stl"
        },
        {
          "label": "U1 3x3 ironing test plate on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1-h6-Gu0BqVjiwSnllBGooCxSuBpE2GtB/view?usp=drivesdk"
        },
        {
          "label": "U1 3x3 ironing test project on Drive (3MF)",
          "kind": "3mf",
          "href": "https://drive.google.com/file/d/1SEcRmEzhNrMOk7jZnS0w_jvjn60AN5R3/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1ukbgK3Mh8sMvTfy3Ed_m1QF_elSoGMHG"
        }
      ],
      "gallery": [
        {
          "src": "prints/u1-ironing-test/layout.jpg",
          "alt": "3x3 ironing calibration grid layout showing flow and speed matrix",
          "caption": "3x3 flow (8/10/12%) x speed (8/10/15 mm/s) layout",
          "w": 1600,
          "h": 1000
        },
        {
          "src": "prints/u1-ironing-test/sliced-iso.jpg",
          "alt": "Sliced U1 isometric preview of the 3x3 ironing test plate",
          "caption": "U1 T1 Black sliced preview (1h 37m 29s, 13.41 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/u1-ironing-test/sliced-layer50.jpg",
          "alt": "Mid-height 50% layer toolpath slice of the 3x3 ironing test plate",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Snapmaker U1 (T1 Black)",
        "material": "PLA",
        "plates": [
          {
            "name": "Plate 1",
            "time": "1h 37m 29s",
            "total": "13.41 g",
            "filaments": [
              {
                "name": "T1 Black PLA",
                "grams": "13.41 g"
              }
            ]
          }
        ],
        "totalTime": "1h 37m 29s",
        "totalWeight": "13.41 g"
      }
    },
    {
      "id": "makerworld-3270644-p1p-fuzzy-red",
      "title": "Japandi Toothbrush Holder (P1P Fuzzy Red)",
      "blurb": "Third-party MakerWorld 3270644 Japandi toothbrush and toothpaste holder sliced for Bambu Lab P1P in Red PLA with 0.20 mm external fuzzy skin, smooth hidden mating faces, 2 walls, 12% gyroid infill, and a 3 mm brim at 0.22 mm gap (5h 14m 50s, 104.61 g). Started on P1P at 11:09 PM ET Dec 27. No-redistribution MakerWorld model: previews, stats, and source link only.",
      "added": "2026-12-28T12:30:00-05:00",
      "updated": "2026-12-28T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/makerworld-3270644-p1p-fuzzy-red/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "makerworld": "https://makerworld.com/en/models/3270644"
      },
      "files": [],
      "gallery": [
        {
          "src": "prints/makerworld-3270644-p1p-fuzzy-red/cover.jpg",
          "alt": "Japandi Toothbrush Holder cover preview",
          "caption": "MakerWorld 3270644 cover view",
          "w": 1365,
          "h": 1024
        },
        {
          "src": "prints/makerworld-3270644-p1p-fuzzy-red/sliced-iso.jpg",
          "alt": "Sliced P1P isometric preview of the Japandi Toothbrush Holder with external fuzzy skin",
          "caption": "P1P fuzzy Red PLA slice (5h 14m 50s, 104.61 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/makerworld-3270644-p1p-fuzzy-red/sliced-layer50.jpg",
          "alt": "Mid-height 50% layer toolpath slice of the Japandi Toothbrush Holder",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "material": "PLA",
        "plates": [
          {
            "name": "Plate 1",
            "time": "5h 14m 50s",
            "total": "104.61 g",
            "filaments": [
              {
                "name": "Red PLA",
                "grams": "104.61 g"
              }
            ]
          }
        ],
        "totalTime": "5h 14m 50s",
        "totalWeight": "104.61 g"
      }
    },
    {
      "id": "p1p-overnight-bins",
      "title": "P1P Overnight Gridfinity Assortment (10 Bins)",
      "blurb": "Original overnight Bambu Lab P1P build plate packing 10 hollow-floor Gridfinity bins (3 short, 3 medium, 4 tall; mix of 1x1, 1x2, 2x1, 2x2, and 3x1 with dividers). Sliced at 0.20 mm layers in Red PLA (6h 45m 32s, 315.45 g). Uploaded to P1P, not queued or started.",
      "added": "2026-12-28T12:30:00-05:00",
      "updated": "2026-12-28T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/p1p-overnight-bins/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1vetC5XrCJwY-Qc6ktX_nMa4a60JvFaiN"
      },
      "files": [
        {
          "label": "10-bin overnight assortment on Drive (3MF)",
          "kind": "3mf",
          "href": "https://drive.google.com/file/d/1DCPw4Xw1JRvEWeKWfAR4O-aVhhOh1UbX/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1vetC5XrCJwY-Qc6ktX_nMa4a60JvFaiN"
        }
      ],
      "gallery": [
        {
          "src": "prints/p1p-overnight-bins/plate-layout.jpg",
          "alt": "Build plate layout of 10 hollow-floor Gridfinity bins for P1P overnight print",
          "caption": "10-bin plate layout (3 short, 3 medium, 4 tall)",
          "w": 1600,
          "h": 1001
        },
        {
          "src": "prints/p1p-overnight-bins/sliced-iso.jpg",
          "alt": "Sliced P1P isometric preview of the 10-bin overnight Gridfinity assortment",
          "caption": "P1P sliced plate (6h 45m 32s, 315.45 g)",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/p1p-overnight-bins/sliced-layer50.jpg",
          "alt": "Mid-height 50% layer toolpath slice of the 10-bin overnight Gridfinity assortment",
          "caption": "50% layer toolpath check",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "material": "PLA",
        "plates": [
          {
            "name": "Plate 1",
            "time": "6h 45m 32s",
            "total": "315.45 g",
            "filaments": [
              {
                "name": "Red PLA",
                "grams": "315.45 g"
              }
            ]
          }
        ],
        "totalTime": "6h 45m 32s",
        "totalWeight": "315.45 g"
      }
    },
    {
      "id": "p1p-nonplanar-test-holder-v1",
      "title": "Swatch Tile Case 10-slot v2",
      "blurb": "Original two-piece snap-closed case for ten 46 x 46 x 5.6 mm v4 swatch tiles, 2 x 5 layout, joined by two 50 mm lengths of 1.75 mm filament. Closed size 241.9 x 114.25 x 9.6 mm. Pockets 46.30 x 46.30 mm, 0.15 mm clearance per side, with corner reliefs for remnants of the corner-mounted ZAA clips. Sliced for the Bambu Lab P1P in red PLA as two plates, base and lid: 0.20 mm layers, 3 walls, 15% crosshatch, no supports, no brim. Base 1h 24m 30s, 56.52 g; lid 1h 16m 41s, 60.23 g; together 2h 41m 11s, 116.75 g. Not uploaded to a printer or started. This sliced v2 supersedes the unsliced v1 draft of the same case.",
      "added": "2026-12-27T22:30:00-05:00",
      "updated": "2026-12-27T22:30:00-05:00",
      "thumb": "box",
      "image": "prints/p1p-nonplanar-test-holder-v1/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1OxSKP4tlYODUGwLrRvUsY7_iu8iyAAuZ"
      },
      "files": [
        {
          "label": "Case base v2 (STL)",
          "kind": "stl",
          "href": "prints/p1p-nonplanar-test-holder-v1/swatch_tile_case_10slot_v2.stl"
        },
        {
          "label": "Case lid v2 (STL)",
          "kind": "stl",
          "href": "prints/p1p-nonplanar-test-holder-v1/swatch_tile_case_10slot_v2_lid.stl"
        },
        {
          "label": "Case base v2 on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1lCzdO6GKiFvvLzD7fxkZq8kzwj76GKpq/view?usp=drivesdk"
        },
        {
          "label": "Case lid v2 on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1Qe9-yR8MEdE3JG3XCfU-fqt73J9MMwbe/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (10-slot swatch case)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1OxSKP4tlYODUGwLrRvUsY7_iu8iyAAuZ"
        }
      ],
      "gallery": [
        {
          "src": "prints/p1p-nonplanar-test-holder-v1/loaded-isometric.jpg",
          "alt": "Unsliced CAD of the loaded 10-slot swatch tile case v2",
          "caption": "Loaded isometric - unsliced CAD",
          "w": 1600,
          "h": 1067
        },
        {
          "src": "prints/p1p-nonplanar-test-holder-v1/empty-case-3views.jpg",
          "alt": "Empty base of the 10-slot swatch tile case v2, three views and sections",
          "caption": "Empty base - views and sections",
          "w": 1600,
          "h": 1200
        },
        {
          "src": "prints/p1p-nonplanar-test-holder-v1/dimension-blueprint.jpg",
          "alt": "Dimension blueprint of the 10-slot swatch tile case v2",
          "caption": "Dimension blueprint",
          "w": 1600,
          "h": 1200
        },
        {
          "src": "prints/p1p-nonplanar-test-holder-v1/hinged-lid-underside.jpg",
          "alt": "Hinged lid and underside of the 10-slot swatch tile case v2",
          "caption": "Hinged lid and underside",
          "w": 1600,
          "h": 1200
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA red",
        "walls": "3 walls",
        "infill": "15% crosshatch",
        "supports": "None (no brim)",
        "plates": [
          {
            "name": "Plate 1 - base (sliced, not uploaded)",
            "parts": "1x case base",
            "time": "1h 24m 30s",
            "total": "56.52 g",
            "filaments": [
              {
                "name": "PLA red",
                "grams": "56.52 g"
              }
            ]
          },
          {
            "name": "Plate 2 - lid (sliced, not uploaded)",
            "parts": "1x case lid",
            "time": "1h 16m 41s",
            "total": "60.23 g",
            "filaments": [
              {
                "name": "PLA red",
                "grams": "60.23 g"
              }
            ]
          }
        ],
        "totalTime": "2h 41m 11s",
        "totalWeight": "116.75 g",
        "note": "Two verified P1P plates. Not uploaded to the printer or started."
      }
    },
    {
      "id": "gridfinity-2x2-50mm",
      "title": "Gridfinity 2x2 50mm Bin",
      "blurb": "Original Gridfinity 2x2 bin, 83.5 x 83.5 x 50.0 mm, 1.2 mm walls, stacking lip, no magnets, no dividers, standard solid 4-foot base. Sliced at 0.20 mm layers, 2 walls, 8% lightning, no supports, no brim. Uploaded, not started: Snapmaker U1 T2 white PLA, 1h 30m 28s, 47.73 g; Bambu Lab P1P red PLA, 1h 2m 31s, 37.24 g. Later comparison models (efficient hollow floor, and a footless body with two diagonal frame feet) and a hollow-floor timing benchmark were estimates only and did not replace this uploaded bin.",
      "added": "2026-12-27T22:30:00-05:00",
      "updated": "2026-12-27T22:30:00-05:00",
      "thumb": "box",
      "image": "prints/gridfinity-2x2-50mm/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1UZYVlGtYKdGDXXmUwj_GEJ_q8GshRoch"
      },
      "files": [
        {
          "label": "Gridfinity 2x2 50 mm bin (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-2x2-50mm/Gridfinity_2x2_50mm.stl"
        },
        {
          "label": "Gridfinity 2x2 50 mm bin on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1ri_kgKYJRqOjKfeTvNLt9mzwy5-jbvKz/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1UZYVlGtYKdGDXXmUwj_GEJ_q8GshRoch"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridfinity-2x2-50mm/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Gridfinity 2x2 50 mm bin, 83.5 x 83.5 x 50.0 mm",
          "caption": "CAD isometric - 83.5 x 83.5 x 50.0 mm",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridfinity-2x2-50mm/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the Gridfinity 2x2 50 mm bin",
          "caption": "3-angle CAD sheet and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridfinity-2x2-50mm/blueprint.jpg",
          "alt": "Blueprint of the Gridfinity 2x2 50 mm bin with dimensions",
          "caption": "Blueprint - dimensions",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/gridfinity-2x2-50mm/cad-preview-iso.jpg",
          "alt": "Unsliced CAD isometric preview of the Gridfinity 2x2 50 mm bin",
          "caption": "Unsliced CAD preview",
          "w": 900,
          "h": 900
        }
      ],
      "print": {
        "printer": "Snapmaker U1 and Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "8% lightning",
        "supports": "None (no brim)",
        "plates": [
          {
            "name": "U1 T2 white PLA (uploaded, not started)",
            "parts": "1x Gridfinity 2x2 bin, 83.5 x 83.5 x 50 mm",
            "time": "1h 30m 28s",
            "total": "47.73 g",
            "filaments": [
              {
                "name": "PLA white (T2)",
                "grams": "47.73 g"
              }
            ]
          },
          {
            "name": "P1P red PLA (uploaded, not started)",
            "parts": "1x Gridfinity 2x2 bin, 83.5 x 83.5 x 50 mm",
            "time": "1h 2m 31s",
            "total": "37.24 g",
            "filaments": [
              {
                "name": "PLA red",
                "grams": "37.24 g"
              }
            ]
          }
        ],
        "note": "Uploaded to the U1 and the P1P. Not started; waiting as requested."
      }
    },
    {
      "id": "bathroom-mirror-cabinet-gridshelf",
      "title": "Bathroom Mirror Cabinet GridShelf",
      "blurb": "GridShelf shelving for the bathroom mirror cabinet (18.75 in / 476.25 mm interior width), reusing already-printed kitchen GridShelf legs. Four plates have been printed so far. The 6 mm starter plate is the bottom-right deck, 238.125 x 95.25 x 8 mm with a 6 mm grid, which mounts on 4 reused kitchen legs: 2h 18m 34s, 55.20 g PLA, started 7:30 AM ET and finished 9:52 AM ET on Dec 27, 2026. The Column 3 Tier 1 deck is the 8.0 mm thick version (20% thinner than the 10 mm deck), 146.05 x 95.25 mm, 15 x 9 grid of 6 mm cells, with 3 extra 6 x 6 mm leg sockets and exterior-only brim tabs, reusing 4 x 76.2 mm kitchen legs: 1h 27m 44s, 33.58 g PLA, started 10:38 AM ET and finished 12:08 PM ET. Both of those P1P plates: 0.20 mm layers, 2 walls, 0% infill, no supports, textured PEI 55 C. The fuller Snapmaker U1 plate in T2 white then printed the 7 mm bottom-left deck (238.125 x 95.25 x 6.4 mm) with 4 low legs, one 6.4 mm Tier 2 deck half, 4 stacking legs and the flat joining key: 11 parts, 4h 52m 49s, 115.68 g PLA, 47 layers, 60 C bed. It started at 12:35 PM ET and finished at 5:19 PM ET on Dec 27, 2026. The final Bambu Lab P1P plate printed the other 6.4 mm Column 2 Tier 2 deck half plus 4 tall legs (2 mirrored) with 4.8 mm top pegs: 5 parts, 2h 39m 4s, 76.59 g PLA, 47 layers, textured PEI 55 C. It started at 1:21 PM ET and finished at 4:04 PM ET on Dec 27, 2026. Those two later plates are 0.20 mm layers, 2 walls, 0% infill, no supports, with exterior-only brim tabs. Earlier comparison slices that were not the plates that printed are not listed here.",
      "added": "2026-12-27T12:40:00-05:00",
      "updated": "2026-12-27T17:30:00-05:00",
      "thumb": "box",
      "image": "prints/bathroom-mirror-cabinet-gridshelf/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1D-0mn6YkwvTWP_-sl7VIxLKSbO5oTgX7"
      },
      "files": [
        {
          "label": "Bottom-right deck, 6 mm grid (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/bottom_right_deck_reused81mm_6mm.stl"
        },
        {
          "label": "Bottom-right deck on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1qhdq3GIXKn0JlsRu1nSpuE6UFiaCMowF/view?usp=drivesdk"
        },
        {
          "label": "Column 3 Tier 1 deck, 8 mm thick (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/top_col3_tier1_deck_8mm_reused76mm.stl"
        },
        {
          "label": "Column 3 Tier 1 deck on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1u-cmkedVYOEBcQcMe6kcJLboQBUt9ahQ/view?usp=drivesdk"
        },
        {
          "label": "7 mm bottom-left deck, 6.4 mm thick (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/bottom_left_deck_7mm_6p4mm.stl"
        },
        {
          "label": "7 mm bottom-left deck on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1IeiJbVe3EuHWn7_rvG-tDxz2rO8Uxv7d/view?usp=drivesdk"
        },
        {
          "label": "Bottom-left low leg, 4.8 mm peg (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/bottom_left_low_leg_4p8mm_peg.stl"
        },
        {
          "label": "Bottom-left low leg on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1gHmFX15-zBinErPgIkYxlNlYRE_6f3Vs/view?usp=drivesdk"
        },
        {
          "label": "Bottom-left low leg, mirrored, 4.8 mm peg (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/bottom_left_low_leg_4p8mm_peg_mirrored.stl"
        },
        {
          "label": "Bottom-left low leg, mirrored, on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1IXYu2Y99ZHjodPnni1e4BPXvDekX5c2q/view?usp=drivesdk"
        },
        {
          "label": "Tier 2 deck half, 6.4 mm thick (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/top_deck_half_6mm_6p4mm.stl"
        },
        {
          "label": "Tier 2 deck half on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1OsiRI_afPuTq73AhEr0oF9t6KoIN09Pb/view?usp=drivesdk"
        },
        {
          "label": "Tier 2 stacking leg (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/top_tier2_stacking_leg_1p8_4p8.stl"
        },
        {
          "label": "Tier 2 stacking leg on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1wPUEaiYgLBhQb36GtAgeQZW89cvDF2RU/view?usp=drivesdk"
        },
        {
          "label": "Tier 2 stacking leg, mirrored (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/top_tier2_stacking_leg_1p8_4p8_mirrored.stl"
        },
        {
          "label": "Tier 2 stacking leg, mirrored, on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1d5jn_g3Dzty887UWVS5zRKwle8wDyQI2/view?usp=drivesdk"
        },
        {
          "label": "Flat joining key (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/flat_joining_key.stl"
        },
        {
          "label": "Flat joining key on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1zOknE9eWmrPfZxDS-9eSKy6RdfL8II0J/view?usp=drivesdk"
        },
        {
          "label": "Column 2 tall leg, 4.8 mm peg (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/top_col2_tall_leg_4p8mm_peg.stl"
        },
        {
          "label": "Column 2 tall leg on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1sKhyfEaz7XHTCovQjCoeWdeR4rv0LP1i/view?usp=drivesdk"
        },
        {
          "label": "Column 2 tall leg, mirrored, 4.8 mm peg (STL)",
          "kind": "stl",
          "href": "prints/bathroom-mirror-cabinet-gridshelf/top_col2_tall_leg_4p8mm_peg_mirrored.stl"
        },
        {
          "label": "Column 2 tall leg, mirrored, on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1aLj_nAigepvzMZIEM3zCbOLlRLhohRxT/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1D-0mn6YkwvTWP_-sl7VIxLKSbO5oTgX7"
        }
      ],
      "gallery": [
        {
          "src": "prints/bathroom-mirror-cabinet-gridshelf/cabinet-progress-elevation.jpg",
          "alt": "Front elevation of the bathroom cabinet with the GridShelf layout over the cabinet photo, showing printed, printing and remaining parts",
          "caption": "Cabinet elevation - layout over the cabinet photo (progress view from the morning of Dec 27)",
          "w": 1600,
          "h": 1342
        },
        {
          "src": "prints/bathroom-mirror-cabinet-gridshelf/cad-iso-reusing-kitchen-legs.jpg",
          "alt": "Unsliced CAD mockup of the bathroom GridShelf reusing kitchen legs, with column and tier labels",
          "caption": "Unsliced CAD mockup - reusing kitchen legs",
          "w": 1600,
          "h": 1467
        },
        {
          "src": "prints/bathroom-mirror-cabinet-gridshelf/starter-bottom-right-deck-plate.jpg",
          "alt": "P1P plate layout of the 6 mm bottom-right deck with four corner brim tabs",
          "caption": "6 mm bottom-right deck starter plate - 2h 18m 34s, 55.20 g PLA. Printed on the P1P, finished 9:52 AM ET Dec 27",
          "w": 1600,
          "h": 1207
        },
        {
          "src": "prints/bathroom-mirror-cabinet-gridshelf/tier1-8mm-deck-plate.jpg",
          "alt": "P1P plate layout of the 8 mm thick Column 3 Tier 1 deck with corner brim tabs and three extra sockets",
          "caption": "8 mm Column 3 Tier 1 deck - 1h 27m 44s, 33.58 g PLA. Printed on the P1P, finished 12:08 PM ET Dec 27",
          "w": 1600,
          "h": 1160
        },
        {
          "src": "prints/bathroom-mirror-cabinet-gridshelf/starter-sliced-iso.jpg",
          "alt": "Sliced preview of the 6 mm bottom-right deck with corner tabs",
          "caption": "Sliced bottom-right deck",
          "w": 512,
          "h": 512
        },
        {
          "src": "prints/bathroom-mirror-cabinet-gridshelf/tier1-sliced-iso.jpg",
          "alt": "Sliced preview of the 8 mm Column 3 Tier 1 deck with corner tabs",
          "caption": "Sliced Column 3 Tier 1 deck",
          "w": 512,
          "h": 512
        },
        {
          "src": "prints/bathroom-mirror-cabinet-gridshelf/u1-fuller-plate.jpg",
          "alt": "Snapmaker U1 plate layout of the fuller T2 white plate: 7 mm bottom-left deck, low legs, one Tier 2 deck half, stacking legs and joining key",
          "caption": "Fuller U1 T2 white plate - 11 parts, 4h 52m 49s, 115.68 g PLA. Printed on the U1, started 12:35 PM ET and finished 5:19 PM ET Dec 27. The preview image was made before the print and still says not uploaded.",
          "w": 1600,
          "h": 1160
        },
        {
          "src": "prints/bathroom-mirror-cabinet-gridshelf/p1p-final-col2-plate.jpg",
          "alt": "P1P plate layout of the final Column 2 Tier 2 deck half and four tall legs",
          "caption": "Final P1P Column 2 Tier 2 plate - 5 parts, 2h 39m 4s, 76.59 g PLA. Printed on the P1P, started 1:21 PM ET and finished 4:04 PM ET Dec 27. The preview image was made before approval and still says awaiting approval.",
          "w": 1600,
          "h": 1160
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P and Snapmaker U1",
        "profile": "0.20 mm, Textured PEI Plate (55 C) on the P1P; 60 C bed on the U1",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "0%",
        "supports": "None; exterior-only corner brim tabs",
        "plates": [
          {
            "name": "6 mm bottom-right deck starter plate (printed)",
            "parts": "1x bottom-right deck, 238.125 x 95.25 x 8 mm, 6 mm grid, on 4 reused kitchen legs",
            "time": "2h 18m 34s",
            "total": "55.20 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "55.20 g"
              }
            ]
          },
          {
            "name": "Column 3 Tier 1 deck, 8 mm thick (printed)",
            "parts": "1x tier 1 deck, 146.05 x 95.25 x 8 mm, 3 extra 6 x 6 mm sockets, on 4 reused 76.2 mm kitchen legs",
            "time": "1h 27m 44s",
            "total": "33.58 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "33.58 g"
              }
            ]
          },
          {
            "name": "Fuller U1 T2 white plate (printed)",
            "parts": "1x 7 mm bottom-left deck, 6.4 mm thick, plus 4 low legs; 1x Tier 2 deck half, 6.4 mm; 4 stacking legs; 1 flat joining key",
            "time": "4h 52m 49s",
            "total": "115.68 g",
            "filaments": [
              {
                "name": "T2 white PLA",
                "grams": "115.68 g"
              }
            ]
          },
          {
            "name": "Final P1P Column 2 Tier 2 plate (printed)",
            "parts": "1x Column 2 Tier 2 deck half, 146.05 x 95.25 x 6.4 mm, plus 4 tall legs (2 mirrored) with 4.8 mm top pegs",
            "time": "2h 39m 4s",
            "total": "76.59 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "76.59 g"
              }
            ]
          }
        ],
        "totalTime": "11h 18m 11s",
        "totalWeight": "281.05 g",
        "note": "Bottom-right deck finished on the P1P at 9:52 AM ET Dec 27, 2026. Column 3 Tier 1 8 mm deck started 10:38 AM ET and finished 12:08 PM ET. Fuller U1 T2 white plate started 12:35 PM ET and finished 5:19 PM ET. Final P1P Column 2 Tier 2 plate started 1:21 PM ET and finished 4:04 PM ET."
      }
    },
    {
      "id": "goodcook-can-opener-handle-v2",
      "title": "GoodCook Can Opener Replacement Handle v2",
      "blurb": "Ergonomic replacement handle for a GoodCook can opener, printed as two mirrored halves that clamp the steel tang (14.0 mm wide, 2.0 mm thick) and are held by the four existing pins. v2 is 108 mm long, 27 mm maximum width and 16 mm assembled thickness, with a palm-side ergonomic contour, 3.0 mm comfort bevels and closed pin sockets (6.0 mm deep, 2.0 mm closed skin). Pin holes use 0.20 mm clearance. The neck from y = 0 to 32 mm uses 50% grid infill and the rest of the grip 25% grid; the exterior grip has fuzzy skin while the pin sockets, tang pocket and first layer stay smooth. Halves only, no pins. Sliced for the Snapmaker U1 in red PLA on T0: 0.20 mm layers, 3 walls, no supports, 46m 9s, 26.70 g. Mattheus approved the print; it started on the U1 at 9:53 AM ET on Dec 27, 2026 and finished at 10:44 AM ET. A P1P slice of the same plate (48m 43s, 26.60 g) was verified but not printed.",
      "added": "2026-12-27T12:40:00-05:00",
      "updated": "2026-12-27T12:40:00-05:00",
      "thumb": "box",
      "image": "prints/goodcook-can-opener-handle-v2/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1smDyAlifwoyVnAnie8PI-p5r3THn2uhv"
      },
      "files": [
        {
          "label": "Handle v2 halves, 0.20 mm clearance (STL)",
          "kind": "stl",
          "href": "prints/goodcook-can-opener-handle-v2/GoodCook_Ergonomic_Handle_v2_halves_0p20.stl"
        },
        {
          "label": "Handle v2 halves on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1jWdNLWni60rg_yJaLPR0mVJPio_0g9kf/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1smDyAlifwoyVnAnie8PI-p5r3THn2uhv"
        }
      ],
      "gallery": [
        {
          "src": "prints/goodcook-can-opener-handle-v2/cad-preview.jpg",
          "alt": "Unsliced CAD sheet of the GoodCook ergonomic replacement handle v2: assembled handle, open mating faces, cross-sections and tang fit detail",
          "caption": "Unsliced CAD - v2 assembled handle, mating faces, 50% neck / 25% grip infill, tang fit",
          "w": 1600,
          "h": 1711
        },
        {
          "src": "prints/goodcook-can-opener-handle-v2/sliced-iso.jpg",
          "alt": "Sliced Snapmaker U1 preview of the two GoodCook handle v2 halves lying mating-face up",
          "caption": "Sliced U1 plate - both halves, red PLA on T0, 46m 9s, 26.70 g. Printed, finished 10:44 AM ET Dec 27",
          "w": 480,
          "h": 480
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.20 mm, exterior fuzzy skin",
        "material": "PLA, T0 red",
        "walls": "3 walls",
        "infill": "50% grid neck (y 0-32 mm), 25% grid grip",
        "supports": "None",
        "plates": [
          {
            "name": "Handle v2 halves (printed)",
            "parts": "Half A + Half B, mating faces up, no pins",
            "time": "46m 9s",
            "total": "26.70 g",
            "filaments": [
              {
                "name": "T0 red PLA",
                "grams": "26.70 g"
              }
            ]
          }
        ],
        "totalTime": "46m 9s",
        "totalWeight": "26.70 g",
        "note": "Printed: U1 started GoodCook_Ergonomic_Handle_v2_Halves_Fuzzy_0p20_U1_Red.gcode at 9:53 AM ET Dec 27, 2026 and finished at 10:44 AM ET."
      }
    },
    {
      "id": "goodcook-can-opener-handle-v1",
      "title": "GoodCook Ergonomic Can Opener Handle v1",
      "blurb": "First ergonomic replacement handle for a GoodCook can opener: two mirrored halves, 105 mm long, 24 mm maximum width and 16 mm assembled thickness, that clamp the steel tang and use the four existing pins (0.20 mm hole clearance). Palm-side ergonomic contour with 3.0 mm comfort bevels. Halves only, no pins on the plate. Sliced for the Bambu Lab P1P textured PEI plate: 0.20 mm layers, 3 walls, 25% grid infill, no supports, 38m 4s, 21.52 g PLA. Mattheus approved the print; it started on the P1P at 6:18 AM ET on Dec 27, 2026 and finished at 6:59 AM ET. Superseded by handle v2.",
      "added": "2026-12-27T12:40:00-05:00",
      "updated": "2026-12-27T12:40:00-05:00",
      "thumb": "box",
      "image": "prints/goodcook-can-opener-handle-v1/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1smDyAlifwoyVnAnie8PI-p5r3THn2uhv"
      },
      "files": [
        {
          "label": "Handle v1 halves only, 0.20 mm clearance (STL)",
          "kind": "stl",
          "href": "prints/goodcook-can-opener-handle-v1/GoodCook_Ergonomic_Handle_v1_halves_only_0p20.stl"
        },
        {
          "label": "Handle v1 halves on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1k0yGRrRc-2ERM5UIVpt9I8EOsEotAeMk/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1smDyAlifwoyVnAnie8PI-p5r3THn2uhv"
        }
      ],
      "gallery": [
        {
          "src": "prints/goodcook-can-opener-handle-v1/cad-preview.jpg",
          "alt": "Unsliced CAD sheet of the GoodCook ergonomic replacement handle v1: assembled handle, open mating faces, cross-sections and build-plate layout",
          "caption": "Unsliced CAD - v1 assembled handle, mating faces, cross-sections",
          "w": 1600,
          "h": 1200
        },
        {
          "src": "prints/goodcook-can-opener-handle-v1/p1p-bed-layout.jpg",
          "alt": "P1P build plate layout of the two GoodCook handle v1 halves, mating faces up",
          "caption": "P1P plate - 2 halves, 38m 4s, 21.52 g PLA, 3 walls, 25% grid",
          "w": 1600,
          "h": 1067
        },
        {
          "src": "prints/goodcook-can-opener-handle-v1/sliced-iso.jpg",
          "alt": "Sliced P1P preview of the two GoodCook handle v1 halves",
          "caption": "Sliced P1P plate - printed, finished 6:59 AM ET Dec 27",
          "w": 480,
          "h": 480
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm, Textured PEI Plate",
        "material": "PLA",
        "walls": "3 walls",
        "infill": "25% grid",
        "supports": "None",
        "plates": [
          {
            "name": "Handle v1 halves (printed)",
            "parts": "Half A + Half B, mating faces up, no pins",
            "time": "38m 4s",
            "total": "21.52 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "21.52 g"
              }
            ]
          }
        ],
        "totalTime": "38m 4s",
        "totalWeight": "21.52 g",
        "note": "Printed: P1P started GoodCook_Ergonomic_Handle_v1_Halves_0p20_P1P at 6:18 AM ET Dec 27, 2026 and finished at 6:59 AM ET."
      }
    },
    {
      "id": "country-meadows-2026-trophy",
      "title": "Country Meadows 2026 Trophy (podium set, U1, 2 plates)",
      "blurb": "Podium set of three bowling-pin trophies for Country Meadows 2026: Gold #1, Silver #2 and Bronze #3. Each is a white pin with red stripes, a red ball and a black base with 'Country Meadows 2026' on top and the rank on the front band (gold, silver or bronze band and text), about 98.2 x 114.6 x 200.0 mm each. Adapted from MakerWorld 3528858 'Bowling Trophy' by Trikarel. Sliced for the Snapmaker U1 in two plates, 0.20 mm layers, 2 walls, 5% infill: Plate 1 holds Gold #1 and Silver #2 (7h 57m 9s, 191.46 g, 1000 layers) with a pause after layer 241 (Z 48.2) to swap black for red on T0; Plate 2 holds Bronze #3 (4h 33m 55s, 95.75 g, 1000 layers). Both plates were sliced and uploaded to the U1, not started. A standalone Gold #1 plate was sliced for the U1 (4h 33m 34s, 95.73 g, 5% infill, 2 walls, no pause; T0 red, T1 black, T2 white, T3 gold). That 5% solo print started on the U1 at 6:17 AM ET on Dec 27, 2026 and was cancelled at 9:37 AM ET at about layer 507 of 1000. Gold #1 was then resliced on Dec 27, 2026 with 10% gyroid infill, 2 walls, a back scarf-joint seam and targeted tree supports under #1: 7h 55m 8s, 159.60 g PLA, 1000 layers (T0 red 45.02 g, T1 black 62.10 g, T2 white 32.86 g, T3 gold 19.63 g). The gyroid reslice was uploaded to the U1 and verified, and has not been started. Plate 1 was resliced at 5:15 PM ET on Dec 26, 2026 after fixing the Silver #2 rank. Personal use only: the source model is under the MakerWorld Standard Digital File License, so only previews, stats and the source link are shared here.",
      "added": "2026-12-26T17:30:00-05:00",
      "updated": "2026-12-27T17:30:00-05:00",
      "thumb": "box",
      "image": "prints/country-meadows-2026-trophy/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "makerworld": "https://makerworld.com/en/models/3528858"
      },
      "files": [],
      "gallery": [
        {
          "src": "prints/country-meadows-2026-trophy/plate1-iso.jpg",
          "alt": "Sliced Snapmaker U1 preview of trophy plate 1: Gold #1 and Silver #2 trophies",
          "caption": "Plate 1 - Gold #1 and Silver #2, 7h 57m 9s, 191.46 g, pause after layer 241 to swap black to red on T0",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/country-meadows-2026-trophy/plate1-band-closeup.jpg",
          "alt": "Close-up of the front base bands: gold band with #1 on the left trophy and silver band with #2 on the right trophy",
          "caption": "Plate 1 front bands after the Silver #2 rank fix - gold #1 and silver #2",
          "w": 1240,
          "h": 540
        },
        {
          "src": "prints/country-meadows-2026-trophy/plate2-iso.jpg",
          "alt": "Sliced Snapmaker U1 preview of trophy plate 2: Bronze #3 trophy",
          "caption": "Plate 2 - Bronze #3, 4h 33m 55s, 95.75 g",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/country-meadows-2026-trophy/podium-v6-cad.jpg",
          "alt": "Unsliced CAD preview of the v6 podium set: Gold #1, Silver #2 and Bronze #3 trophies",
          "caption": "Unsliced CAD preview v6 podium set - Gold #1, Silver #2, Bronze #3",
          "w": 1600,
          "h": 1120
        },
        {
          "src": "prints/country-meadows-2026-trophy/gold-solo-iso.jpg",
          "alt": "Sliced Snapmaker U1 preview of the standalone Gold #1 trophy with the red ball and gold base band",
          "caption": "Standalone Gold #1 - 4h 33m 34s, 95.73 g, 5% infill, 2 walls, no pause. Uploaded to the U1, not started",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/country-meadows-2026-trophy/gold-solo-closeup-iso.jpg",
          "alt": "Close-up of the standalone Gold #1 trophy showing Country Meadows 2026 on the base and the gold #1 band",
          "caption": "Gold #1 solo close-up - Country Meadows 2026 on the base, gold #1 band",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/country-meadows-2026-trophy/gold-solo-closeup-side.jpg",
          "alt": "Side close-up of the standalone Gold #1 trophy base band",
          "caption": "Gold #1 solo side close-up of the base band",
          "w": 1600,
          "h": 720
        },
        {
          "src": "prints/country-meadows-2026-trophy/gold-solo-gyroid-iso.jpg",
          "alt": "Sliced Snapmaker U1 preview of the standalone Gold #1 trophy resliced with 10% gyroid infill and cyan tree supports",
          "caption": "Gold #1 gyroid reslice - 7h 55m 8s, 159.60 g, 10% gyroid, 2 walls, targeted tree supports. Uploaded to the U1, not started",
          "w": 1130,
          "h": 1115
        },
        {
          "src": "prints/country-meadows-2026-trophy/gold-solo-gyroid-front-supports.jpg",
          "alt": "Front view of the Gold #1 gyroid reslice with targeted supports shown and hidden",
          "caption": "Gold #1 gyroid reslice front - targeted supports under #1, base seam on the back",
          "w": 1600,
          "h": 660
        },
        {
          "src": "prints/country-meadows-2026-trophy/gold-solo-gyroid-rear-seam.jpg",
          "alt": "Rear view of the Gold #1 base showing the scarf-joint seam",
          "caption": "Gold #1 gyroid reslice rear - scarf-joint seam up the center of the back",
          "w": 1400,
          "h": 975
        },
        {
          "src": "prints/country-meadows-2026-trophy/gold-solo-gyroid-cutaway.jpg",
          "alt": "Cutaway of the Gold #1 gyroid reslice showing 10% gyroid sparse infill",
          "caption": "Gold #1 gyroid reslice cutaway - 10% gyroid sparse infill",
          "w": 1600,
          "h": 1152
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.20 mm, Snapmaker Orca 2.4.1",
        "material": "Generic PLA: plate 1 T0 black then red (pause swap), T1 gold, T2 white, T3 silver; plate 2 T0 red, T1 black, T2 white, T3 bronze",
        "walls": "2 walls",
        "infill": "5%",
        "supports": "None on the podium plates; targeted tree supports on the Gold #1 gyroid reslice",
        "plates": [
          {
            "name": "Plate 1 - Gold #1 + Silver #2 (staged, not started)",
            "parts": "1 Gold #1 trophy + 1 Silver #2 trophy",
            "time": "7h 57m 9s",
            "total": "191.46 g",
            "filaments": [
              {
                "name": "T0 black, swapped to red at the pause",
                "grams": "141.91 g"
              },
              {
                "name": "T1 gold",
                "grams": "6.46 g"
              },
              {
                "name": "T2 white",
                "grams": "36.62 g"
              },
              {
                "name": "T3 silver",
                "grams": "6.46 g"
              }
            ]
          },
          {
            "name": "Plate 2 - Bronze #3 (staged, not started)",
            "parts": "1 Bronze #3 trophy",
            "time": "4h 33m 55s",
            "total": "95.75 g",
            "filaments": [
              {
                "name": "T0 red",
                "grams": "27.01 g"
              },
              {
                "name": "T1 black",
                "grams": "44.13 g"
              },
              {
                "name": "T2 white",
                "grams": "18.31 g"
              },
              {
                "name": "T3 bronze",
                "grams": "6.29 g"
              }
            ]
          },
          {
            "name": "Standalone Gold #1, 5% infill (started, then cancelled)",
            "parts": "1 Gold #1 trophy",
            "time": "4h 33m 34s",
            "total": "95.73 g",
            "filaments": [
              {
                "name": "T0 red",
                "grams": "27.01 g"
              },
              {
                "name": "T1 black",
                "grams": "44.12 g"
              },
              {
                "name": "T2 white",
                "grams": "18.31 g"
              },
              {
                "name": "T3 gold",
                "grams": "6.29 g"
              }
            ]
          },
          {
            "name": "Standalone Gold #1, 10% gyroid reslice (uploaded, not started)",
            "parts": "1 Gold #1 trophy, back scarf seam, targeted tree supports under #1",
            "time": "7h 55m 8s",
            "total": "159.60 g",
            "filaments": [
              {
                "name": "T0 red",
                "grams": "45.02 g"
              },
              {
                "name": "T1 black",
                "grams": "62.10 g"
              },
              {
                "name": "T2 white",
                "grams": "32.86 g"
              },
              {
                "name": "T3 gold",
                "grams": "19.63 g"
              }
            ]
          }
        ],
        "totalTime": "12h 31m 4s",
        "totalWeight": "287.21 g",
        "note": "Sliced and uploaded to the U1, not started (latest plate 1 reslice 5:15 PM ET Dec 26, 2026). Standalone Gold #1 5% plate started on the U1 at 6:17 AM ET Dec 27, 2026 and was cancelled at 9:37 AM ET at about layer 507 of 1000. The later 10% gyroid reslice (7h 55m 8s, 159.60 g) was uploaded to the U1 and verified, not started. The standalone plates are alternates to the podium plates, so the podium totals above do not include them. Plate 1 pause: T0 prints black through layer 241 (Z 48.2), then red from layer 242 (Z 48.4). 1000 layers per plate. Personal use only; do not share or sell."
      }
    },
    {
      "id": "gridfinity-6x6-100mm-u1",
      "title": "Gridfinity 6x6 x 100 mm White Bin (U1)",
      "blurb": "Standard Gridfinity 6x6 bin, 251.5 x 251.5 x 100.0 mm, with the stacking lip and 49 mouse ears at the grid corners (0.22 mm gap) instead of a brim. Sliced for the Snapmaker U1 on T2 white PLA: 0.20 mm layers, 2 walls, 8% lightning, no brim. 13h 1m 45s, 429.54 g, 500 layers. Started on the U1 at 1:43 PM ET on Dec 26, 2026 and still printing at 5:26 PM ET (46.6%, layer 21 of 500).",
      "added": "2026-12-26T17:30:00-05:00",
      "updated": "2026-12-26T17:30:00-05:00",
      "thumb": "box",
      "image": "prints/gridfinity-6x6-100mm-u1/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1zIODrZoMJ39oLJbY9x0ngVWJL4ANFtX2"
      },
      "files": [
        {
          "label": "6x6 100 mm bin with mouse ears (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-6x6-100mm-u1/gridfinity_6x6_100mm_mouse_ears.stl"
        },
        {
          "label": "6x6 100 mm bin with mouse ears on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1G4xGvbLoCRz6ddCMQt9fAbJ0ZT0sKGOL/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1zIODrZoMJ39oLJbY9x0ngVWJL4ANFtX2"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridfinity-6x6-100mm-u1/sliced-iso.jpg",
          "alt": "Sliced Snapmaker U1 preview of the white Gridfinity 6x6 100 mm bin with mouse ears",
          "caption": "Sliced U1 - T2 white PLA, 13h 1m 45s, 429.54 g, 500 layers, 49 mouse ears",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridfinity-6x6-100mm-u1/preview.jpg",
          "alt": "Preview sheet of the Gridfinity 6x6 100 mm white bin on the U1 bed with the mouse-ear footprint and print info",
          "caption": "Preview - 3D view and bed footprint with 49 mouse ears",
          "w": 1600,
          "h": 819
        },
        {
          "src": "prints/gridfinity-6x6-100mm-u1/live-printing.jpg",
          "alt": "U1 camera view of the white 6x6 bin printing, showing the first layers and mouse ears",
          "caption": "U1 camera during the print - first layers and mouse ears",
          "w": 1600,
          "h": 900
        },
        {
          "src": "prints/gridfinity-6x6-100mm-u1/sliced-layer.jpg",
          "alt": "Sliced layer view at 50% height of the Gridfinity 6x6 100 mm bin",
          "caption": "Sliced layer at 50% height",
          "w": 1600,
          "h": 800
        },
        {
          "src": "prints/gridfinity-6x6-100mm-u1/first-layer-check.jpg",
          "alt": "First layer check of the Gridfinity 6x6 bin with mouse ears",
          "caption": "First layer check - mouse ears",
          "w": 1600,
          "h": 533
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.20 mm, Snapmaker Orca 2.4.1",
        "material": "PLA, T2 white",
        "walls": "2 walls",
        "infill": "8% lightning",
        "supports": "None (49 mouse ears, 0.22 mm gap, no brim)",
        "plates": [
          {
            "name": "Plate 1 - 6x6 100 mm bin (printing)",
            "parts": "1x Gridfinity 6x6 bin, 251.5 x 251.5 x 100 mm, with mouse ears",
            "time": "13h 1m 45s",
            "total": "429.54 g",
            "filaments": [
              {
                "name": "T2 white PLA",
                "grams": "429.54 g"
              }
            ]
          }
        ],
        "totalTime": "13h 1m 45s",
        "totalWeight": "429.54 g",
        "note": "Printing: U1 started U1_gridfinity_6x6_100mm_mouse_ears_T2white.gcode at 1:43 PM ET Dec 26, 2026; 46.6% at layer 21 of 500 at 5:26 PM ET. 500 layers."
      }
    },
    {
      "id": "kitchen-sink-gridshelf-pair",
      "title": "Kitchen Sink GridShelf Pair (6in 5mm + 9in 8mm)",
      "blurb": "Two GridShelf risers for the kitchen sink, printed together on one Bambu Lab P1P plate. Shelf A is 6.0 x 4.75 in (152.40 x 120.65 mm) with 5 mm holes; Shelf B is 9.0 x 4.75 in (228.60 x 120.65 mm) with 8 mm holes. Both decks are 8.0 mm thick. Each shelf has two front legs with 76.2 mm (3.0 in) clear height and two back legs with 81.2 mm clear, 5 mm longer to clear the sink lip; legs print flat and press-fit into the deck sockets. Tier 3 Smart Merged openings. The plate holds 2 decks and 8 legs with eight 14 mm corner brims. Sliced for the P1P textured PEI plate (55 C): 0.20 mm layers, 2 walls, decks 0% and legs 20% gyroid infill. 4h 29m 38s, 119.12 g PLA. Queued at 1:08 PM ET, started on the P1P at 1:14 PM ET on Dec 26, 2026, and finished at 5:46 PM ET. A follow-up plate of eight shortened replacement legs (15 mm front / 20 mm back clear height, plus 6 mm pegs) was sliced for the P1P in red PLA: 31m 7s, 9.41 g, 0.20 mm layers, 2 walls, 12% gyroid, no brim. That plate started at 7:11 PM ET and finished at 7:43 PM ET on Dec 26, 2026.",
      "added": "2026-12-26T17:30:00-05:00",
      "updated": "2026-12-26T22:22:00-05:00",
      "thumb": "box",
      "image": "prints/kitchen-sink-gridshelf-pair/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1rsgl1RwnOReARZmGNnksoALci5JdzvJ-"
      },
      "files": [
        {
          "label": "Shelf A 6 in, 5 mm holes - deck (STL)",
          "kind": "stl",
          "href": "prints/kitchen-sink-gridshelf-pair/shelf_6in_5mm_deck.stl"
        },
        {
          "label": "Shelf A 6 in, 5 mm holes - 4 legs (STL)",
          "kind": "stl",
          "href": "prints/kitchen-sink-gridshelf-pair/shelf_6in_5mm_legs_all4.stl"
        },
        {
          "label": "Shelf B 9 in, 8 mm holes - deck (STL)",
          "kind": "stl",
          "href": "prints/kitchen-sink-gridshelf-pair/shelf_9in_8mm_deck.stl"
        },
        {
          "label": "Shelf B 9 in, 8 mm holes - 4 legs (STL)",
          "kind": "stl",
          "href": "prints/kitchen-sink-gridshelf-pair/shelf_9in_8mm_legs_all4.stl"
        },
        {
          "label": "Shelf A deck on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1dOm9d4QxfQTCs_ZFzkgtjFgqHS7eMlLz/view?usp=drivesdk"
        },
        {
          "label": "Shelf A 4 legs on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1M4tUkf5guDA4GIVFJIUb3oVqqjfLEBEp/view?usp=drivesdk"
        },
        {
          "label": "Shelf B deck on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1yO8ryftxz51p81DpU6-uYFfnvBoKxff8/view?usp=drivesdk"
        },
        {
          "label": "Shelf B 4 legs on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1YxoRZqjN5MSLjqzVtYGNK7s6VSC1BQ06/view?usp=drivesdk"
        },
        {
          "label": "8 shortened legs, 20 mm back (STL)",
          "kind": "stl",
          "href": "prints/kitchen-sink-gridshelf-pair/all_8_legs_20mm_p1p.stl"
        },
        {
          "label": "8 shortened legs on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1h6q5as7mBJM-GnNa1XBkwqDNFknSJfjS/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1rsgl1RwnOReARZmGNnksoALci5JdzvJ-"
        }
      ],
      "gallery": [
        {
          "src": "prints/kitchen-sink-gridshelf-pair/bed-layout.jpg",
          "alt": "P1P bed layout with both kitchen sink shelves: Shelf B deck, Shelf A deck and eight legs with corner brims",
          "caption": "One P1P plate - 2 decks + 8 legs, 4h 29m 38s, 119.12 g PLA, textured PEI 55 C",
          "w": 1600,
          "h": 2320
        },
        {
          "src": "prints/kitchen-sink-gridshelf-pair/sliced-iso.jpg",
          "alt": "Sliced P1P preview of both kitchen sink shelves and their legs on one plate",
          "caption": "Sliced P1P plate - decks and legs laid flat",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/kitchen-sink-gridshelf-pair/cad-iso-pair.jpg",
          "alt": "Unsliced CAD preview of the assembled kitchen sink GridShelf pair: Shelf A 6.0 x 4.75 in with 5 mm holes and Shelf B 9.0 x 4.75 in with 8 mm holes",
          "caption": "Assembled pair, unsliced CAD - Shelf A 6 in 5 mm holes, Shelf B 9 in 8 mm holes",
          "w": 1600,
          "h": 1120
        },
        {
          "src": "prints/kitchen-sink-gridshelf-pair/cad-assembly-details.jpg",
          "alt": "Assembly details: top view with socket types, underside peg fit and flush outer lip, and side elevation with leg heights",
          "caption": "Assembly details - sockets, press-fit pegs, front legs 76.2 mm and back legs 81.2 mm clear",
          "w": 1600,
          "h": 3508
        },
        {
          "src": "prints/kitchen-sink-gridshelf-pair/blueprint.jpg",
          "alt": "Blueprint of both kitchen sink shelves with hole sizes, openings and leg cross-sections",
          "caption": "Blueprint - dimensions, openings and leg cross-sections",
          "w": 1600,
          "h": 5841
        },
        {
          "src": "prints/kitchen-sink-gridshelf-pair/sliced-layer.jpg",
          "alt": "Sliced layer view at 50% height of the combined P1P plate",
          "caption": "Sliced layer at 50% height",
          "w": 1600,
          "h": 800
        },
        {
          "src": "prints/kitchen-sink-gridshelf-pair/corner-brim-closeup.jpg",
          "alt": "Close-up of the corner brims on the deck corners",
          "caption": "Corner brim close-up - 14 mm, 0.20 mm thick",
          "w": 1600,
          "h": 2400
        },
        {
          "src": "prints/kitchen-sink-gridshelf-pair/short-legs-plate.jpg",
          "alt": "Plate layout of eight shortened kitchen sink GridShelf legs: four for the 5 mm shelf and four for the 8 mm shelf, 15 mm front and 20 mm back clear height",
          "caption": "Eight shortened replacement legs - 15 mm front / 20 mm back + 6 mm pegs, 31m 7s, 9.41 g red PLA. Printed on the P1P, finished 7:43 PM ET Dec 26",
          "w": 1600,
          "h": 1775
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm, Textured PEI Plate (55 C)",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "Decks 0%, legs 20% gyroid",
        "supports": "None (legs print flat); eight 14 mm corner brims",
        "plates": [
          {
            "name": "Plate 1 - both shelves (printed)",
            "parts": "Shelf A deck + 4 legs, Shelf B deck + 4 legs",
            "time": "4h 29m 38s",
            "total": "119.12 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "119.12 g"
              }
            ]
          },
          {
            "name": "Shortened legs - 8 replacement legs (printed)",
            "parts": "4 legs for the 6 in 5 mm shelf + 4 legs for the 9 in 8 mm shelf; 15 mm front / 20 mm back clear + 6 mm pegs",
            "time": "31m 7s",
            "total": "9.41 g",
            "filaments": [
              {
                "name": "Red PLA",
                "grams": "9.41 g"
              }
            ]
          }
        ],
        "totalTime": "4h 29m 38s + 31m 7s",
        "totalWeight": "128.53 g",
        "note": "Both shelves finished on the P1P at 5:46 PM ET Dec 26, 2026. Shortened replacement legs plate (31m 7s, 9.41 g red PLA) started 7:11 PM ET and finished 7:43 PM ET."
      }
    },
    {
      "id": "gridfinity-1x1-70mm-pause-p1p",
      "title": "Gridfinity 1x1 70mm Bin with Top Accent Pause (P1P)",
      "blurb": "Standard Gridfinity 1x1 bin, 41.5 x 41.5 x 70.0 mm, with the stacking lip, sliced for the Bambu Lab P1P with a native pause for a top accent color: 0.20 mm layers, 2 walls, 8% lightning, no brim. The M400 U1 pause is at layer 328 of 348, Z 65.6 mm, 4.2 mm below the printed top (Z 69.6 mm). 59m 04s, 18.31 g PLA, 348 layers. Started on the P1P at 7:45 AM ET Dec 26, 2026; it paused at layer 328 at 8:39 AM ET and the job ended as FAILED at 9:00 AM ET while still paused, so the top accent was not printed.",
      "added": "2026-12-26T12:30:00-05:00",
      "updated": "2026-12-26T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/gridfinity-1x1-70mm-pause-p1p/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1nQDrQVaa2d997fnPI3xsyOWFbs4_HEgu"
      },
      "files": [
        {
          "label": "1x1 70 mm bin (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-1x1-70mm-pause-p1p/Gridfinity_1x1_70mm.stl"
        },
        {
          "label": "1x1 70 mm bin on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1TQf2SxxMNbQuox7utT5Ie7QJLCDfH5Dy/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1nQDrQVaa2d997fnPI3xsyOWFbs4_HEgu"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridfinity-1x1-70mm-pause-p1p/sliced-iso.jpg",
          "alt": "Sliced P1P preview of the Gridfinity 1x1 70 mm bin",
          "caption": "Sliced P1P - 59m 04s, 18.31 g PLA, 348 layers, pause at layer 328",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridfinity-1x1-70mm-pause-p1p/sliced-layer.jpg",
          "alt": "Sliced layer near the top of the Gridfinity 1x1 70 mm bin showing the accent band",
          "caption": "Sliced layer near the top - accent band above the pause",
          "w": 1600,
          "h": 800
        },
        {
          "src": "prints/gridfinity-1x1-70mm-pause-p1p/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Gridfinity 1x1 70 mm bin, 41.5 x 41.5 x 70.0 mm",
          "caption": "CAD isometric - 41.5 x 41.5 x 70.0 mm",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridfinity-1x1-70mm-pause-p1p/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the Gridfinity 1x1 70 mm bin",
          "caption": "3-angle CAD sheet and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridfinity-1x1-70mm-pause-p1p/blueprint.jpg",
          "alt": "Blueprint of the Gridfinity 1x1 70 mm bin with dimensions",
          "caption": "Blueprint - dimensions",
          "w": 1600,
          "h": 1051
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "8% lightning",
        "supports": "None (no brim)",
        "plates": [
          {
            "name": "Plate 1 - 1x1 70 mm bin with pause (stopped at pause)",
            "parts": "1x Gridfinity 1x1 bin 41.5 x 41.5 x 70 mm; M400 U1 pause at layer 328 / Z 65.6 mm",
            "time": "59m 04s",
            "total": "18.31 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "18.31 g"
              }
            ]
          }
        ],
        "totalTime": "59m 04s",
        "totalWeight": "18.31 g",
        "note": "P1P paused at layer 328 of 348 at 8:39 AM ET for the accent change, then the job ended FAILED at 9:00 AM ET. Not finished."
      }
    },
    {
      "id": "gridfinity-5x5-100mm-p1p",
      "title": "Gridfinity 5x5 100mm Bin (P1P)",
      "blurb": "Standard Gridfinity 5x5 bin, 209.5 x 209.5 x 100.0 mm, with the stacking lip. Sliced for the Bambu Lab P1P: 0.20 mm layers, 2 walls, 8% lightning, no brim, stock P1P profile with the excluded front-left corner enabled. 4h 21m 39s, 222.60 g PLA, 498 layers. Mattheus chose the 5x5 instead of a 6x6 because a 6x6 cannot clear the P1P 18 x 28 mm excluded front-left corner. Started on the P1P at 1:10 AM ET and finished at 5:29 AM ET on Dec 26, 2026.",
      "added": "2026-12-26T12:30:00-05:00",
      "updated": "2026-12-26T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/gridfinity-5x5-100mm-p1p/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1rZGFIqyK-M6e1RSfzNGV4OzZPCvGg6V-"
      },
      "files": [
        {
          "label": "5x5 100 mm bin (STL)",
          "kind": "stl",
          "href": "prints/gridfinity-5x5-100mm-p1p/bin_5x5_100mm_centered.stl"
        },
        {
          "label": "5x5 100 mm bin on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1zT4rfQ_mV2_Yt-DHthxHMuiFCJCGazQ9/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1rZGFIqyK-M6e1RSfzNGV4OzZPCvGg6V-"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridfinity-5x5-100mm-p1p/sliced-iso.jpg",
          "alt": "Sliced P1P preview of the Gridfinity 5x5 100 mm bin",
          "caption": "Sliced P1P - 4h 21m 39s, 222.60 g PLA, 498 layers, no brim",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/gridfinity-5x5-100mm-p1p/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Gridfinity 5x5 100 mm bin, 209.5 x 209.5 x 100.0 mm",
          "caption": "CAD isometric - 209.5 x 209.5 x 100.0 mm",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/gridfinity-5x5-100mm-p1p/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and cutaway of the Gridfinity 5x5 100 mm bin",
          "caption": "3-angle CAD sheet and cutaway",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/gridfinity-5x5-100mm-p1p/blueprint.jpg",
          "alt": "Blueprint of the Gridfinity 5x5 100 mm bin with dimensions",
          "caption": "Blueprint - dimensions",
          "w": 1600,
          "h": 1051
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "8% lightning",
        "supports": "None (no brim)",
        "plates": [
          {
            "name": "Plate 1 - 5x5 100 mm bin (printed)",
            "parts": "1x Gridfinity 5x5 bin, 209.5 x 209.5 x 100 mm",
            "time": "4h 21m 39s",
            "total": "222.60 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "222.60 g"
              }
            ]
          }
        ],
        "totalTime": "4h 21m 39s",
        "totalWeight": "222.60 g",
        "note": "Printed: P1P finished Gridfinity_5x5_100mm_P1P_PLA_0.2mm_lightning8 at 5:29 AM ET Dec 26, 2026. 498 layers."
      }
    },
    {
      "id": "u1-caliper-gridfinity-plate",
      "title": "U1 Gridfinity Caliper Plate 1 (v2, 21 mm)",
      "blurb": "Snapmaker U1 plate of five Gridfinity bins, all 21 mm tall, white T2 base with one orange T1 top accent: a 6x2 caliper bin (251.5 x 83.5 mm) with a shaped caliper pocket, a 3x6 open bin (125.5 x 251.5 mm) and three 2x1 bins (83.5 x 41.5 mm). v2 per Mattheus: every bin 21 mm. Printed with a 3 mm outer-only brim and 0.22 mm brim gap, 0.20 mm layers, 2 walls, 8% lightning: 9h 47m 32s, 290.64 g white + 17.77 g orange = 308.40 g, 105 layers. The U1 finished it at 10:44 AM ET on Dec 26, 2026. A companion 2x2 21 mm bin STL is included but was not on this plate.",
      "added": "2026-12-26T12:30:00-05:00",
      "updated": "2026-12-26T12:30:00-05:00",
      "thumb": "box",
      "image": "prints/u1-caliper-gridfinity-plate/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1GZgdOUuDLOOgaTlPDIimmx7pVgmyUJJM"
      },
      "files": [
        {
          "label": "Plate 1 v2 project, multi-color (3MF)",
          "kind": "3mf",
          "href": "https://drive.google.com/file/d/18-3l9-I8Zl-vB97Rmn7DkPq1O3edY9IJ/view?usp=drivesdk"
        },
        {
          "label": "6x2 caliper bin, 21 mm (STL)",
          "kind": "stl",
          "href": "prints/u1-caliper-gridfinity-plate/Gridfinity_6x2_21mm_Caliper_Bin.stl"
        },
        {
          "label": "3x6 open bin, 21 mm (STL)",
          "kind": "stl",
          "href": "prints/u1-caliper-gridfinity-plate/Gridfinity_6x3_21mm_Bin.stl"
        },
        {
          "label": "2x1 bin, 21 mm (STL)",
          "kind": "stl",
          "href": "prints/u1-caliper-gridfinity-plate/Gridfinity_2x1_21mm_Bin.stl"
        },
        {
          "label": "2x2 companion bin, 21 mm (STL)",
          "kind": "stl",
          "href": "prints/u1-caliper-gridfinity-plate/Gridfinity_2x2_21mm_Bin.stl"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1GZgdOUuDLOOgaTlPDIimmx7pVgmyUJJM"
        }
      ],
      "gallery": [
        {
          "src": "prints/u1-caliper-gridfinity-plate/sliced-iso.jpg",
          "alt": "Sliced Snapmaker U1 preview of caliper plate 1 v2: five white bins with orange top rims",
          "caption": "Sliced U1 plate - white T2 base, orange T1 top accent, 3 mm outer brim",
          "w": 1600,
          "h": 992
        },
        {
          "src": "prints/u1-caliper-gridfinity-plate/preview-v2.jpg",
          "alt": "Unsliced CAD preview of U1 Gridfinity caliper plate 1 v2 with top-down bed layout and isometric view",
          "caption": "Unsliced CAD preview v2 - all 5 bins 21 mm tall (preview stats are from the earlier no-brim v2 slice)",
          "w": 1600,
          "h": 1188
        },
        {
          "src": "prints/u1-caliper-gridfinity-plate/sliced-layer.jpg",
          "alt": "Mid-height sliced layer of caliper plate 1 v2 showing the caliper pocket",
          "caption": "Sliced layer at mid height - caliper pocket in the 6x2 bin",
          "w": 1600,
          "h": 800
        }
      ],
      "print": {
        "printer": "Snapmaker U1",
        "profile": "0.20 mm",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "8% lightning",
        "supports": "None; 3 mm outer-only brim, 0.22 mm brim gap",
        "plates": [
          {
            "name": "Plate 1 v2 (printed)",
            "parts": "1x 6x2 caliper bin, 1x 3x6 open bin, 3x 2x1 bins, all 21 mm; white T2 base + orange T1 top accent",
            "time": "9h 47m 32s",
            "total": "308.40 g",
            "filaments": [
              {
                "name": "T2 white PLA",
                "grams": "290.64 g"
              },
              {
                "name": "T1 orange PLA",
                "grams": "17.77 g"
              }
            ]
          }
        ],
        "totalTime": "9h 47m 32s",
        "totalWeight": "308.40 g",
        "note": "Printed: U1 finished U1_caliper_plate1_v2_3mmbrim_022_T2white_T1orange.gcode at 10:44 AM ET Dec 26, 2026. 105 layers."
      }
    },
    {
      "id": "straw-brush-3hook-rack-v3",
      "title": "Straw Brush 3-Hook Rack v3",
      "blurb": "Original under-cabinet rack for straw brushes: a 56 x 16 x 2.5 mm adhesive pad with 3 hooks, 2.4 mm wide, 20 mm apart, dropping 19 mm below the cabinet. Overall 56.0 x 17.2 x 19.0 mm. Each hook has a 45 degree gusset and a 6.9 mm gap from tip to pad; the arm rises toward the tip so a brush loop settles into the bottom corner. A single-hook version, 18.0 x 17.2 x 19.0 mm, is included. Printed flipped, adhesive pad flat on the bed, with build-plate tree supports. Sliced for the Bambu Lab P1P: 0.20 mm Standard, 2 walls, 15% crosshatch, 20m 59s, 3.15 g PLA. Handed to Printer Control for the P1P.",
      "added": "2026-12-25T17:25:00-05:00",
      "updated": "2026-12-25T17:25:00-05:00",
      "thumb": "box",
      "image": "prints/straw-brush-3hook-rack-v3/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/11BbiWkQS-zMa6IBhqbnKYyNL44vqwxhn"
      },
      "files": [
        {
          "label": "3-hook rack v3 (STL)",
          "kind": "stl",
          "href": "prints/straw-brush-3hook-rack-v3/straw_brush_3hook_rack_v3.stl"
        },
        {
          "label": "Single hook v3 (STL)",
          "kind": "stl",
          "href": "prints/straw-brush-3hook-rack-v3/straw_brush_1hook_single_v3.stl"
        },
        {
          "label": "3-hook rack v3 on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/177g0xfDcwZWQ5LM6N1r9L-F3FIDgAoYQ/view?usp=drivesdk"
        },
        {
          "label": "Single hook v3 on Drive (STL)",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1l0RFcOLayU3IhXeEbA91HtX4V0Nug75x/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/11BbiWkQS-zMa6IBhqbnKYyNL44vqwxhn"
        }
      ],
      "gallery": [
        {
          "src": "prints/straw-brush-3hook-rack-v3/installed.jpg",
          "alt": "Straw Brush 3-Hook Rack v3 installed under a cabinet, unsliced CAD, with a side view of one hook",
          "caption": "Installed under a cabinet (unsliced CAD) - 3 hooks 20 mm apart, 19 mm drop, 56 mm wide",
          "w": 1600,
          "h": 960
        },
        {
          "src": "prints/straw-brush-3hook-rack-v3/cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Straw Brush 3-Hook Rack v3, 56.0 x 17.2 x 19.0 mm",
          "caption": "CAD isometric - 56.0 x 17.2 x 19.0 mm, 2.74 cm3",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/straw-brush-3hook-rack-v3/cad-3angle-cutaway.jpg",
          "alt": "Three-angle CAD sheet and mid-plane cutaway of the Straw Brush 3-Hook Rack v3",
          "caption": "3-angle CAD sheet and mid-plane cutaway - footprint 56.0 x 17.2 mm",
          "w": 1600,
          "h": 828
        },
        {
          "src": "prints/straw-brush-3hook-rack-v3/blueprint.jpg",
          "alt": "Blueprint of the Straw Brush 3-Hook Rack v3 with dimensions",
          "caption": "Blueprint - 3-hook rack v3 dimensions",
          "w": 1600,
          "h": 1051
        },
        {
          "src": "prints/straw-brush-3hook-rack-v3/single-hook-cad-iso.jpg",
          "alt": "Annotated CAD isometric of the Straw Brush single hook v3, 18.0 x 17.2 x 19.0 mm",
          "caption": "Single hook v3 CAD isometric - 18.0 x 17.2 x 19.0 mm, 0.88 cm3",
          "w": 1600,
          "h": 1050
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm Standard",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "15% crosshatch",
        "supports": "Tree (auto), build plate only",
        "plates": [
          {
            "name": "Plate 1 - 3-hook rack v3",
            "parts": "1x Straw Brush 3-Hook Rack v3, adhesive pad flat on the bed",
            "time": "20m 59s",
            "total": "3.15 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "3.15 g"
              }
            ]
          }
        ],
        "totalTime": "20m 59s",
        "totalWeight": "3.15 g",
        "note": "95 layers, no brim, build-plate tree supports. Handed to Printer Control for the P1P."
      }
    },
    {
      "id": "gridshelf-spice-rack-v4",
      "title": "GridShelf Spice Rack v4",
      "blurb": "Original GridShelf spice rack: standard 20 mm panels, 420 x 100 mm (21 x 5 cells), split 10 + 11 at the x=200 seam. Left plate 200.0 x 100.0 x 12.7 mm; right plate 220.0 x 100.0 x 12.7 mm. Assembled height 146.05 mm (5.75 in): 133.35 mm legs plus the 12.7 mm plate. Four Warren-truss cutout legs sit at the outer corners; one Y-connector leg at the front seam (x=200, y=10) carries two 14.10 mm pegs 20 mm apart. A 39 x 39 x 4 mm 4-pin plate on rows 3-4 (y=50, 70) locks the halves from below. Every foot is engraved 133.4. Back legs reach y=101.1, so total depth is 101.1 mm and fits inside a 114.3 mm cabinet. Updated P1P plates, 0.28 mm, 2 walls, supports off: front-bed shelf plate with the right shelf, 1 cutout leg, Y leg and 4-pin plate (5% concentric, 3h 18m 46s, 136.04 g PLA), plus a separate plate of four 50 mm Gridfinity bins, 2x 1x2 (83.5 x 41.5 x 50 mm) and 2x 1x1 (41.5 x 41.5 x 50 mm) (8% lightning, 1h 31m 01s, 78.22 g PLA, M400 U1 pause at layer 153 / Z 42.48 mm for a color change on the top ~7.5 mm). The U1 plate is still the left shelf + 3 cutout legs (0.20 mm, 4h 36m 36s, 139.84 g).",
      "added": "2026-12-20T01:10:00-05:00",
      "updated": "2026-12-25T17:25:00-05:00",
      "thumb": "shelf",
      "image": "prints/gridshelf-spice-rack-v4/thumb.jpg",
      "imageFit": "contain",
      "links": {
        "drive": "https://drive.google.com/drive/folders/1_JHKKhLpDHdAO_5dVz5QF-9d7bjDGuKA"
      },
      "files": [
        {
          "label": "Left shelf plate, 10 x 5 (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-spice-rack-v4/shelf_plate_left.stl"
        },
        {
          "label": "Right shelf plate, 11 x 5 (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-spice-rack-v4/shelf_plate_right.stl"
        },
        {
          "label": "Cutout base leg, 5.75 in (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-spice-rack-v4/leg_cutout_5p75in.stl"
        },
        {
          "label": "Y-connector leg, 5.75 in (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-spice-rack-v4/leg_y_connector_5p75in.stl"
        },
        {
          "label": "4-pin connector plate (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-spice-rack-v4/connector_4pin_plate.stl"
        },
        {
          "label": "Gridfinity 1x1 bin, 50 mm (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-spice-rack-v4/gridfinity_1x1_50mm.stl"
        },
        {
          "label": "Gridfinity 1x2 bin, 50 mm (STL)",
          "kind": "stl",
          "href": "prints/gridshelf-spice-rack-v4/gridfinity_1x2_50mm.stl"
        },
        {
          "label": "All STLs (zip)",
          "kind": "zip",
          "href": "https://drive.google.com/file/d/1BVXwiUMA8W61hgEwPmo23pwfedqnGOz9/view?usp=drivesdk"
        },
        {
          "label": "Drive Folder (Absolutely Print Next)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1_JHKKhLpDHdAO_5dVz5QF-9d7bjDGuKA"
        }
      ],
      "gallery": [
        {
          "src": "prints/gridshelf-spice-rack-v4/assembled.jpg",
          "alt": "Assembled GridShelf Spice Rack v4 CAD view, 420 x 100 mm, 146.05 mm tall",
          "caption": "Assembled unsliced CAD - 420 x 100 mm, 146.05 mm / 5.75 in, split 10 + 11",
          "w": 1600,
          "h": 1607
        },
        {
          "src": "prints/gridshelf-spice-rack-v4/underside-plan.jpg",
          "alt": "Underside plan of GridShelf Spice Rack v4 showing legs, Y-connector, and 4-pin plate",
          "caption": "Underside plan - 4 cutout legs, 1 Y leg, 4-pin plate, seam at x=200",
          "w": 1600,
          "h": 704
        },
        {
          "src": "prints/gridshelf-spice-rack-v4/exploded-below.jpg",
          "alt": "Exploded underside CAD view of GridShelf Spice Rack v4",
          "caption": "Exploded from below - 4-pin plate and Y-connector leg at the front seam",
          "w": 1600,
          "h": 1831
        },
        {
          "src": "prints/gridshelf-spice-rack-v4/engraving-closeup.jpg",
          "alt": "Close-up of the 133.4 engraving on the cutout and Y-connector feet",
          "caption": "Foot engraving 133.4 - 133.35 mm floor to underside of the shelf",
          "w": 1600,
          "h": 757
        },
        {
          "src": "prints/gridshelf-spice-rack-v4/p1p-028mm-bins-layout.jpg",
          "alt": "Unsliced layout preview of the GridShelf Spice Rack v4 P1P plate with four 50 mm Gridfinity bins, top-down plate layout and side elevation with the color-change pause",
          "caption": "Unsliced layout preview - P1P plate with 4 GridShelf v4 parts + 2x 1x2 and 2x 1x1 Gridfinity bins (50 mm); side elevation shows the M400 pause at layer 153",
          "w": 1600,
          "h": 989
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P + Snapmaker U1",
        "profile": "P1P 0.28 mm; U1 0.20 mm Standard",
        "material": "PLA",
        "walls": "2 walls",
        "infill": "P1P shelf plate 5% concentric; P1P bins plate 8% lightning; U1 15% crosshatch",
        "supports": "Off",
        "plates": [
          {
            "name": "P1P front-bed - right shelf, 1 cutout leg, Y leg, 4-pin plate",
            "parts": "1x right shelf 220.0 x 100.0 x 12.7 mm, 1x cutout leg, 1x Y-connector leg, 1x 4-pin plate",
            "time": "3h 18m 46s",
            "total": "136.04 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "136.04 g"
              }
            ]
          },
          {
            "name": "P1P - 4x 50 mm Gridfinity bins (separate plate)",
            "parts": "2x Gridfinity 1x2 bin 83.5 x 41.5 x 50 mm, 2x Gridfinity 1x1 bin 41.5 x 41.5 x 50 mm; M400 U1 pause at layer 153 / Z 42.48 mm",
            "time": "1h 31m 01s",
            "total": "78.22 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "78.22 g"
              }
            ]
          },
          {
            "name": "U1 T0 - left shelf, 3 cutout legs",
            "parts": "1x left shelf 200.0 x 100.0 x 12.7 mm, 3x cutout legs",
            "time": "4h 36m 36s",
            "total": "139.84 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "139.84 g"
              }
            ]
          }
        ],
        "totalTime": "9h 26m 23s",
        "totalWeight": "354.10 g",
        "note": "Updated P1P plates: front-bed shelf-only plate 0.28 mm, 2 walls, 5% concentric, supports off, 65 layers, no brim (3h 18m 46s, 136.04 g); separate bins plate 0.28 mm, 2 walls, 8% lightning, supports off (1h 31m 01s, 78.22 g), with an M400 U1 pause at the start of layer 153 (Z 42.48 mm) for a color change on the top ~7.5 mm of the bins. U1 left shelf + 3 cutout legs unchanged: 0.20 mm, 2 walls, 15% crosshatch, 4h 36m 36s, 139.84 g. These replace the earlier 0.20 mm P1P plate (4h 34m 3s, 139.91 g)."
      },
      "testPrint": {
        "requested": "2026-12-20T01:10:00-05:00",
        "by": "agent"
      }
    },

    {
      "id": "branch-hanger",
      "title": "Branch Hanger",
      "favorite": true,
      "blurb": "Sculpted tree-branch coat hanger from Mattheus's reference photos: 100.7 x 57.9 x 155.0 mm, flat mounting back, bark-grain texture, knots, two forward-upward branch hooks (left and right) plus a short upper-right stub, and two 4.5 mm screw holes with countersinks 105.2 mm apart. Favorite. Sliced for the Bambu Lab P1P in single-color PLA, printed flat-back-down: 0.20 mm layers, 4 walls, 20% gyroid, no brim, auto tree supports from the build plate only (the slicer flagged floating regions under the branch hooks without supports). 1h 56m 10s, 39.96 g, 288 layers. #4 on the P1P print backlog, not started.",
      "added": "2026-12-18T19:00:00-05:00",
      "updated": "2026-12-18T19:00:00-05:00",
      "thumb": "box",
      "image": "prints/branch-hanger/banner.jpg",
      "links": {},
      "files": [
        {
          "label": "Branch Hanger STL",
          "kind": "stl",
          "href": "https://drive.google.com/file/d/1PydVj0dfq56r8KXS936zSs5a5Dlee7HT/view?usp=drivesdk"
        },
        {
          "label": "Absolutely Print Next (Drive)",
          "kind": "folder",
          "href": "https://drive.google.com/drive/folders/1qY7W6GLJakiRmFt0rZo7J28Xcvg1fEr7"
        }
      ],
      "gallery": [
        {
          "src": "prints/branch-hanger/cad_iso.jpg",
          "alt": "Annotated CAD isometric of the Branch Hanger, 100.7 x 57.9 x 155.0 mm",
          "caption": "CAD isometric - 100.7 x 57.9 x 155.0 mm, 64.0 cm3",
          "w": 1600,
          "h": 1050
        },
        {
          "src": "prints/branch-hanger/views.jpg",
          "alt": "Six views of the Branch Hanger: front, side, isos, from below and above",
          "caption": "Six views: front, left side, isos, from below and above",
          "w": 1600,
          "h": 880
        },
        {
          "src": "prints/branch-hanger/blueprint.jpg",
          "alt": "Blueprint of the Branch Hanger with dimensions and screw hole spacing",
          "caption": "Blueprint - dimensions and screw holes",
          "w": 1600,
          "h": 1051
        }
      ],
      "print": {
        "printer": "Bambu Lab P1P",
        "profile": "0.20 mm Standard",
        "material": "PLA (single color)",
        "walls": "4 walls",
        "infill": "20% gyroid",
        "supports": "Auto tree, build plate only",
        "plates": [
          {
            "name": "Plate 1",
            "parts": "Branch Hanger, flat back on the bed",
            "time": "1h 56m 10s",
            "total": "39.96 g",
            "filaments": [
              {
                "name": "PLA",
                "grams": "39.96 g"
              }
            ]
          }
        ],
        "totalTime": "1h 56m 10s",
        "totalWeight": "39.96 g",
        "note": "288 layers, no brim. Without supports the slicer warned about floating regions under the branch hooks, so auto tree supports from the build plate only are on. #4 on the P1P backlog; not started."
      }
    },
      {
        "id": "flat-alien-mask",
        "title": "Completely Flat Alien Mask with Separate Hex-Mesh Eyes",
        "blurb": "Completely flat version of Mattheus's green alien mask reference photo: 168.0 x 218.7 x 3.0 mm flat slab traced from the photo (wide rounded cranium tapering to a rounded chin), large slanted almond alien eyes (57.4 x 54.4 mm each, 17.7 mm inner gap), and two 3.6 x 14 mm temple strap slots. The eyes print separately: the mask prints face-down with open eye cutouts and a 1.2 mm deep back rabbet, 2.5 mm wide, around each eye (z = 1.8-3.0 mm, facing up, so no supports). Two hex-mesh eye inserts (3.5 mm pitch, 1.05 mm struts, 2.45 mm openings, 1.2 mm thick) have a 2.3 mm flange, giving 0.20 mm clearance in the rabbet; they drop in from the back, sit flush with the back face, and are stopped by the 1.8 mm front lip. Mask sliced for the Snapmaker U1 on toolhead T1 (green #519F61); eye insert pair sliced for the Bambu Lab P1P in black PLA. Both 0.20 mm, 3 walls, no brim, no supports. Mask: 3 top / 3 bottom shell layers, 10% gyroid. Eye inserts: 12% gyroid. Not started.",
        "added": "2026-12-18T14:15:00-05:00",
        "updated": "2026-12-18T14:30:00-05:00",
        "thumb": "box",
        "image": "prints/flat-alien-mask/hub_u1_mask_sliced.jpg",
        "links": {},
        "files": [
          {
            "label": "Flat alien mask with back eye rabbets (STL, U1)",
            "kind": "stl",
            "href": "prints/flat-alien-mask/alien_flat_mask_u1.stl"
          },
          {
            "label": "Hex-mesh eye inserts, pair (STL, P1P)",
            "kind": "stl",
            "href": "prints/flat-alien-mask/alien_flat_eyes_p1p.stl"
          },
          {
            "label": "Flat alien mask, open eye cutouts (STL)",
            "kind": "stl",
            "href": "prints/flat-alien-mask/alien_flat_v1_cutouts.stl"
          },
          {
            "label": "Flat alien mask, integrated hex eye mesh (STL)",
            "kind": "stl",
            "href": "prints/flat-alien-mask/alien_flat_v2_mesh.stl"
          }
        ],
        "gallery": [
          {
            "src": "prints/flat-alien-mask/hub_u1_mask_sliced.jpg",
            "alt": "2-panel sliced preview of the flat alien mask for the Snapmaker U1 on T1 green",
            "caption": "Mask, Snapmaker U1 T1 green - 1h 17m 18s, 47.64 g PLA, 15 layers, 3 top / 3 bottom layers, 10% gyroid, no brim, no supports",
            "w": 1600,
            "h": 663
          },
          {
            "src": "prints/flat-alien-mask/hub_p1p_mask_sliced.jpg",
            "alt": "2-panel sliced preview of the flat alien mask re-sliced for the Bambu Lab P1P",
            "caption": "Mask re-sliced for Bambu Lab P1P - 1h 15m 9s total, 46.90 g PLA, 15 layers, 3 top / 3 bottom layers, 10% gyroid, no brim, no supports",
            "w": 1600,
            "h": 663
          },
          {
            "src": "prints/flat-alien-mask/hub_p1p_eyes_sliced.jpg",
            "alt": "2-panel sliced preview of the hex-mesh eye insert pair for the Bambu Lab P1P",
            "caption": "Eye inserts, Bambu Lab P1P - 29m 32s total, 4.44 g PLA, 6 layers, no brim, no supports",
            "w": 1600,
            "h": 663
          },
          {
            "src": "prints/flat-alien-mask/hub_design_comparison.jpg",
            "alt": "Unsliced design preview of the completely flat alien mask variants",
            "caption": "Approved flat design traced from the reference photo",
            "w": 1600,
            "h": 1879
          },
          {
            "src": "prints/flat-alien-mask/hub_design_annotated.jpg",
            "alt": "Annotated CAD sheet and blueprint of the flat alien mask with reference photo",
            "caption": "Annotated CAD + blueprint - 168.0 x 218.7 x 3.0 mm",
            "w": 1600,
            "h": 1364
          }
        ],
        "print": {
          "printer": "Snapmaker U1 (mask) + Bambu Lab P1P (eyes)",
          "profile": "0.20 mm Standard",
          "material": "PLA - U1 T1 green #519F61; P1P black",
          "walls": "3 walls",
          "infill": "10% gyroid (mask, 3 top / 3 bottom layers); 12% gyroid (eye inserts)",
          "supports": "None (no brim)",
          "plates": [
            {
              "name": "Mask - Snapmaker U1, T1 green",
              "parts": "1x flat alien mask (168.0 x 218.7 x 3.0 mm) with back eye rabbets",
              "time": "1h 17m 18s",
              "total": "47.64 g"
            },
            {
              "name": "Mask - Bambu Lab P1P (re-slice)",
              "parts": "1x flat alien mask (168.0 x 218.7 x 3.0 mm) with back eye rabbets",
              "time": "1h 15m 9s",
              "total": "46.90 g"
            },
            {
              "name": "Eye inserts - Bambu Lab P1P",
              "parts": "2x hex-mesh eye inserts with flange (1.2 mm thick)",
              "time": "29m 32s",
              "total": "4.44 g"
            }
          ],
          "totalTime": "1h 46m 50s",
          "totalWeight": "52.08 g",
          "note": "Mask also re-sliced for the Bambu Lab P1P. P1P mask start was held because the P1P was busy printing another job (glue stick holder)."
        }
      },
      {
        "id": "gridfinity-2x4-vertical-3plier-bin",
        "title": "Gridfinity 2x4 Vertical 3-Plier Bin (v2)",
        "blurb": "v2 of the 2x4 Gridfinity 3-plier drawer bin (83.5 x 167.5 x 60.8 mm), same foot template as v1. Instead of three horizontal slots stacked vertically, the three closed pliers stand on edge (rotated 90 deg) in enclosed, roofed housings side by side across the 83.5 mm width, still angled 10 deg upward toward the user with tips toward the back. Left to right: needle-nose 6 in (housing 15.5 W x 27.0 H + 7.75 roof, 92 mm deep), big thick diagonal cutters (17.5 x 29.0 + 8.75, 84 mm deep), small 3D-printing flush cutters (15.0 x 25.0 + 7.5, 82 mm deep). The 45 deg peaked roofs trap both handles so the spring cannot open the pliers. Handles stay exposed at the front to grab (about 60 / 51 / 46 mm); loaded height stays about 60.8 mm, under the 2.75 in (69.85 mm) drawer limit. Supports: NO.",
        "added": "2026-12-18T12:50:00-05:00",
        "updated": "2026-12-18T12:50:00-05:00",
        "thumb": "box",
        "image": "prints/gridfinity-2x4-vertical-3plier-bin/thumb.jpg",
        "links": {
          "drive": "https://drive.google.com/drive/folders/1xn14rkywFxEsD-0IX8EPooenZYgVkhyf"
        },
        "files": [
          {
            "label": "Gridfinity 2x4 Vertical 3-Plier Bin (STL)",
            "kind": "stl",
            "href": "https://drive.google.com/file/d/10vJjBIcF_qFmcHikCKdsvYcM09L3orTG/view?usp=drivesdk"
          },
          {
            "label": "Print & Fit Instructions (PDF)",
            "kind": "pdf",
            "href": "https://drive.google.com/file/d/189qz1nT1iBYVW-GPdxorxGWcxY4epMEB/view?usp=drivesdk"
          },
          {
            "label": "Drive Folder (Absolutely Print Next)",
            "kind": "folder",
            "href": "https://drive.google.com/drive/folders/1xn14rkywFxEsD-0IX8EPooenZYgVkhyf"
          }
        ],
        "gallery": [
          {
            "src": "prints/gridfinity-2x4-vertical-3plier-bin/multi-angle-renders.jpg",
            "alt": "Empty and loaded renders of the vertical 3-plier bin with three closed pliers on edge side by side",
            "caption": "Empty and loaded renders (red: needle-nose, blue: big thick, green: small 3D-printing)",
            "w": 1600,
            "h": 942
          },
          {
            "src": "prints/gridfinity-2x4-vertical-3plier-bin/cross-section-dimensions.jpg",
            "alt": "Dimensioned transverse section, lengthwise section and top view of the three vertical housings",
            "caption": "Cross-sections and top-down layout with housing sizes",
            "w": 1600,
            "h": 1067
          },
          {
            "src": "prints/gridfinity-2x4-vertical-3plier-bin/build-plate.jpg",
            "alt": "Build plate view on the P1P bed, printed flat on the Gridfinity feet",
            "caption": "Build plate (flat on Gridfinity feet, no supports, no brim)",
            "w": 1200,
            "h": 1125
          },
          {
            "src": "prints/gridfinity-2x4-vertical-3plier-bin/grid-a-exterior.jpg",
            "alt": "GRID_A exterior slicer previews",
            "caption": "GRID_A - Exterior slicer previews (3h 9m 13s, 123.69 g PLA, 8% gyroid, 3 walls)",
            "w": 1600,
            "h": 1662
          },
          {
            "src": "prints/gridfinity-2x4-vertical-3plier-bin/grid-b-cross-sections.jpg",
            "alt": "GRID_B cross-sections coloured by feature",
            "caption": "GRID_B - Slicer cross-sections by line type",
            "w": 1600,
            "h": 1261
          },
          {
            "src": "prints/gridfinity-2x4-vertical-3plier-bin/grid-c-overhangs.jpg",
            "alt": "GRID_C overhang map, supports hidden, Supports: NO",
            "caption": "GRID_C - Overhang map (Supports: NO; roofs <= 45 deg above the feet)",
            "w": 1600,
            "h": 2635
          }
        ],
        "print": {
          "printer": "Bambu Lab P1P",
          "profile": "0.20 mm Standard",
          "material": "PLA",
          "walls": "3 walls",
          "infill": "8% gyroid",
          "supports": "None",
          "plates": [
            {
              "name": "Gridfinity 2x4 Vertical 3-Plier Bin",
              "parts": "1x 2x4 vertical 3-plier bin (83.5 x 167.5 x 60.8 mm)",
              "time": "3h 9m 13s",
              "total": "123.69 g"
            }
          ],
          "totalTime": "3h 9m 13s",
          "totalWeight": "123.69 g",
          "note": "Uploaded to the P1P SD card; not started."
        }
      },
      {
            "id": "screwdriver-bin-5x1",
            "title": "5×1 Gridfinity Electric Screwdriver & 24-Bit Bin (v2)",
            "blurb": "v2 of the custom 5×1 Gridfinity bin (209.5 × 41.5 × 35.0 mm, flat top, standard 42 mm pitch feet) for the Precise Electric Screwdriver, sized from Mattheus's caliper measurements (16.0 mm diameter, 196.0 mm tip-to-end). Stepped cradle: Ø17.2 mm × 170 mm handle cradle (about 64% of the driver recessed) plus Ø10.4 mm × 30 mm chuck/bit channel, 200.0 mm internal length with 4.75 mm end walls, so the driver lies flat with a bit installed. 24 hex bit holes at 4.4 mm across flats (the size Mattheus picked from the 5-hole fit test), 0.8 mm top chamfer, 19 mm deep, in 4 groups of 6 at 11.5 mm pitch on both sides, flanking the middle finger-pinch scoops. Grabbing cutouts: 30 mm wide rounded finger-pinch scoops through both side walls at the middle of the handle (down to 12 mm below the top), and a rounded thumb divot in the butt-end wall. Sliced for the Bambu Lab P1P in single-color PLA (0.20 mm, 3 walls, 12% gyroid, no brim, no supports). Earlier versions: v1 with 36 holes at 4.6 mm AF, and the 5-hole fit-test strip.",
            "added": "2026-12-17T21:58:00-05:00",
            "updated": "2026-12-18T00:20:00-05:00",
            "thumb": "box",
            "image": "prints/screwdriver-bin-5x1/v2-preview-3d.jpg",
            "links": {},
            "files": [
              {
                "label": "v2 5×1 Screwdriver & 24-Bit Bin (STL)",
                "kind": "stl",
                "href": "prints/screwdriver-bin-5x1/screwdriver_bin_5x1_v2.stl"
              },
              {
                "label": "v2 source (OpenSCAD)",
                "kind": "scad",
                "href": "prints/screwdriver-bin-5x1/screwdriver_bin_5x1_v2.scad"
              },
              {
                "label": "5×1 Screwdriver & 36-Bit Bin (STL)",
                "kind": "stl",
                "href": "prints/screwdriver-bin-5x1/screwdriver_bin_5x1.stl"
              },
              {
                "label": "Parametric Source (OpenSCAD)",
                "kind": "scad",
                "href": "prints/screwdriver-bin-5x1/screwdriver_bin_5x1.scad"
              },
              {
                "label": "Hex bit fit test, 5 holes (STL)",
                "kind": "stl",
                "href": "prints/screwdriver-bin-5x1/hex_fit_test_5holes.stl"
              },
              {
                "label": "Hex bit fit test source (OpenSCAD)",
                "kind": "scad",
                "href": "prints/screwdriver-bin-5x1/hex_fit_test_5holes.scad"
              }
            ],
            "gallery": [
              {
                "src": "prints/screwdriver-bin-5x1/v2-preview-3d.jpg",
                "alt": "3D G-code preview contact sheet of the v2 5x1 screwdriver and 24-bit bin with middle pinch scoops and butt divot",
                "caption": "v2 3D slice preview — 3h 2m 46s, 93.95 g PLA, 175 layers, 3 walls, 12% gyroid, no brim, no supports",
                "w": 1600,
                "h": 1826
              },
              {
                "src": "prints/screwdriver-bin-5x1/v2-preview-infill.jpg",
                "alt": "Feature-colored cutaway G-code preview of the v2 bin showing the pinch scoops, hex holes and gyroid infill",
                "caption": "v2 feature-colored cutaway — 3 walls, 12% gyroid",
                "w": 1600,
                "h": 1245
              },
              {
                "src": "prints/screwdriver-bin-5x1/preview-3d.jpg",
                "alt": "3D G-code preview contact sheet of the 5x1 Gridfinity electric screwdriver and 36-bit bin on the Bambu Lab P1P plate",
                "caption": "3D slice preview — 3h 25m 38s, 103.19 g PLA, 175 layers, 3 walls, 12% gyroid, no brim, no supports",
                "w": 1600,
                "h": 1826
              },
              {
                "src": "prints/screwdriver-bin-5x1/preview-infill.jpg",
                "alt": "Feature-colored cutaway G-code preview showing 3 wall loops around all 36 hex holes and 12% gyroid infill",
                "caption": "Feature-colored cutaway — 3 wall loops around every hex bit hole and cradle, 12% gyroid infill",
                "w": 1600,
                "h": 1245
              },
              {
                "src": "prints/screwdriver-bin-5x1/cad-overview.jpg",
                "alt": "4-panel CAD overview showing isometric view, 5x1 Gridfinity feet, top dimensioned layout, and cross-section with driver and 28 mm bit depths",
                "caption": "CAD overview — 209.5 × 41.5 × 35.0 mm, 36× 4.60 mm AF hex holes (19 mm deep), driver ~64% recessed",
                "w": 1600,
                "h": 1000
              },
              {
                "src": "prints/screwdriver-bin-5x1/hex-test-preview-3d.jpg",
                "alt": "3D G-code preview contact sheet of the 5-hole hex bit fit test strip with debossed labels 4.2 to 5.0",
                "caption": "Hex fit test, 5 holes (4.2 / 4.4 / 4.6 / 4.8 / 5.0 mm AF) — 23m 3s, 7.64 g PLA, 60 layers, 3 walls, 12% gyroid, no brim, no supports",
                "w": 1600,
                "h": 1826
              },
              {
                "src": "prints/screwdriver-bin-5x1/hex-test-preview-infill.jpg",
                "alt": "Feature-colored cutaway G-code preview of the hex bit fit test strip",
                "caption": "Hex fit test — feature-colored cutaway (3 walls, 12% gyroid, 2 mm floor under the 10 mm holes)",
                "w": 1600,
                "h": 1245
              }
            ],
            "print": {
              "printer": "Bambu Lab P1P",
              "profile": "0.20 mm Standard @BBL P1P",
              "material": "Single-color PLA",
              "walls": "3 walls",
              "infill": "12% gyroid",
              "supports": "None (no brim)",
              "plates": [
                {
                  "name": "v2",
                  "parts": "1× v2 5×1 Gridfinity screwdriver & 24-bit bin (209.5 × 41.5 × 35.0 mm)",
                  "time": "3h 2m 46s",
                  "total": "93.95 g"
                },
                {
                  "name": "Plate 1",
                  "parts": "1× 5×1 Gridfinity screwdriver & 36-bit bin (209.5 × 41.5 × 35.0 mm)",
                  "time": "3h 25m 38s",
                  "total": "103.19 g"
                },
                {
                  "name": "Fit test",
                  "parts": "1× hex bit fit test strip, 5 holes (62 × 17 × 12 mm)",
                  "time": "23m 3s",
                  "total": "7.64 g"
                }
              ],
              "totalTime": "3h 25m 38s",
              "totalWeight": "103.19 g",
              "note": "v2 sliced as Gridfinity_5x1_Screwdriver_24Bit_Bin_v2_P1P.gcode.3mf (no brim, no supports) and printing on the Bambu Lab P1P. Sliced as Gridfinity_5x1_Screwdriver_36Bit_Bin_P1P.gcode.3mf (brim_type=no_brim, 0 brim moves, 0 support moves). Ready to print; waiting for approval before printing. Fit-test strip sliced as Hex_Bit_Fit_Test_5holes_P1P.gcode.3mf (23m 3s, 7.64 g, no brim, no supports); ready to print, not started."
            }
          },
      {
        "id": "small-but-sturdy-shelf",
        "title": "Small but sturdy shelf",
        "blurb": "Small wall shelf by finlepi (MakerWorld 1784832), 116 x 44 x 114 mm with two screw holes in the mounting flange, sliced for the Bambu Lab P1P in single-color PLA with 8% gyroid infill and the author's 3 walls. Prints standing on its mounting flange with no supports (Supports: NO; the only steep faces are the rounded lip under the top edge, which is anchored and prints as a short overhang). Uploaded to the P1P SD card, not started. The model files stay on MakerWorld.",
        "added": "2026-12-17T21:40:00-05:00",
        "updated": "2026-12-17T21:40:00-05:00",
        "thumb": "box",
        "image": "prints/small-but-sturdy-shelf/thumb.jpg",
        "links": {
          "makerworld": "https://makerworld.com/models/1784832"
        },
        "files": [],
        "gallery": [
          {
            "src": "prints/small-but-sturdy-shelf/grid-a-exterior.jpg",
            "alt": "GRID_A exterior slicer previews of the shelf on the P1P plate, 2h 9m 3s, 78.98 g",
            "caption": "GRID_A — Exterior slicer previews (2h 9m 3s, 78.98 g PLA, 8% gyroid)",
            "w": 1600,
            "h": 1662
          },
          {
            "src": "prints/small-but-sturdy-shelf/grid-b-cross-sections.jpg",
            "alt": "GRID_B feature-colored slicer cross-sections showing 3 walls and gyroid infill",
            "caption": "GRID_B — Slicer cross-sections by line type (3 walls, 8% gyroid)",
            "w": 1600,
            "h": 1261
          },
          {
            "src": "prints/small-but-sturdy-shelf/grid-c-overhangs.jpg",
            "alt": "GRID_C overhang angle map with supports hidden showing Supports: NO",
            "caption": "GRID_C — Overhang angle map (Supports: NO)",
            "w": 1600,
            "h": 2635
          },
          {
            "src": "prints/small-but-sturdy-shelf/build-plate.jpg",
            "alt": "Build plate layout of the shelf on the 256 x 256 mm P1P bed",
            "caption": "Build plate — 116 x 44 mm footprint on the P1P bed, standing on its mounting flange",
            "w": 1200,
            "h": 1242
          }
        ],
        "print": {
          "printer": "Bambu Lab P1P",
          "profile": "0.20 mm Standard",
          "material": "PLA",
          "walls": "3 walls",
          "infill": "8% gyroid",
          "supports": "None",
          "plates": [
            {
              "name": "Plate 1",
              "parts": "1x small wall shelf (116 x 44 x 114 mm)",
              "time": "2h 9m 3s",
              "total": "78.98 g"
            }
          ],
          "totalTime": "2h 9m 3s",
          "totalWeight": "78.98 g",
          "note": "Uploaded to the P1P SD card as Small_but_sturdy_shelf_P1P_8pct_gyroid.gcode.3mf and waiting for confirmation; not started.",
          "license": "MakerWorld Standard Digital File License. The mesh and G-code stay on MakerWorld."
        }
      },
      {
        "id": "tectonic-dogs-u1",
        "title": "Tectonic-Drift dogs: Westie + Staffordshire Bull Terrier (black & white, U1, 128%)",
        "blurb": "Staffie source: https://makerworld.com/en/models/3797678-tectonic-drift-staffordshire-bull-terrier-staffbul#profileId-4377842 . Two dogs from Blooder3DPrint's Tectonic-Drift Collection on MakerWorld, sliced together on one Snapmaker U1 plate at 128% of default size in black and white, scaled up so the print takes about 6.5 hours: the West Highland White Terrier (white body, black nose and eyes) and the Staffordshire Bull Terrier (black body, white blaze, muzzle, chest and paws). T0 white, T1 black only. Sliced, not printed yet. Personal use only: both models are under the MakerWorld Standard Digital File License, so only previews, stats and the source links are shared here.",
        "added": "2026-12-17T21:35:00-05:00",
        "updated": "2026-12-17T22:40:00-05:00",
        "thumb": "box",
        "image": "prints/tectonic-dogs-u1/thumb.jpg",
        "imageFit": "contain",
        "links": {
          "makerworld": "https://makerworld.com/en/models/3782789-tectonic-drift-west-highland-white-terrier-westie#profileId-4358057",
                  },
        "files": [],
        "gallery": [
          {
            "src": "prints/tectonic-dogs-u1/preview.jpg",
            "alt": "Preview of the Westie and the Staffordshire Bull Terrier in black and white on one Snapmaker U1 plate, at 128% with plate layout, print time 6 h 30 min and filament use",
            "caption": "One U1 plate at 128%: Westie (left) and Staffie (right), T0 white + T1 black, 6 h 30 min, 86.07 g",
            "w": 1600,
            "h": 942
          }
        ],
        "print": {
          "printer": "Snapmaker U1",
          "profile": "0.20 mm Standard @Snapmaker U1 (0.4 nozzle), Snapmaker Orca 2.4.1",
          "material": "Generic PLA, T0 white (#FFFFFF) and T1 black (#000000)",
          "walls": "2 walls",
          "infill": "15% gyroid",
          "supports": "Tree (auto); outer brim only, 5 mm; no prime tower",
          "plates": [
            {
              "name": "Plate 1 (both dogs)",
              "parts": "1 Westie (63.4 x 88.5 x 77.0 mm) + 1 Staffordshire Bull Terrier (99.3 x 109.8 x 77.9 mm), 128% size",
              "time": "6h 30m",
              "total": "86.07 g",
              "filaments": [
                {
                  "name": "T0 white PLA",
                  "grams": "41.36 g"
                },
                {
                  "name": "T1 black PLA",
                  "grams": "44.71 g"
                }
              ]
            }
          ],
          "colors": [
            {
              "name": "T0 white PLA",
              "grams": "41.36 g"
            },
            {
              "name": "T1 black PLA",
              "grams": "44.71 g"
            }
          ],
          "totalTime": "6h 30m",
          "totalWeight": "86.07 g",
          "note": "Scaled to 128% of default size so the print takes about 6.5 h (6 h 30 min 27 s). 389 layers at 0.20 mm, 385 tool changes, only T0 and T1 used. Total filament 28.86 m; supports (incl. interface) 19.80 g. Original X2D colours remapped: Westie filament 2 white -> T0 and filament 1 black -> T1; Staffie filament 5 black -> T1 and filament 6 white -> T0. Sliced only, not printed. Personal use only; do not share or sell."
        }
      },
      {
        "id": "gridfinity-2x4-angled-3plier-bin",
        "title": "Gridfinity 2x4 Angled 3-Plier Drawer Bin",
        "blurb": "Custom 2x4 Gridfinity drawer bin (83.5 x 167.5 x 56.7 mm) built on the Dec 17 custom_bin.scad foot template (42 mm pitch, 0.5 mm clearance, 4.75 mm feet). Holds three closed pliers headfirst at a 10\u00b0 upward tilt toward the user with tips stacked vertically at the back: bottom needle-nose (6 in / 152.4 mm), middle big thick pliers (HOUSERAN diagonal cutters), and top small 3D-printing flush cutters. Self-supporting 30\u00b0-pitched arched roofs keep all overhangs above the feet at <= 58.5\u00b0 (Supports: NO). Total loaded height is 68.7 mm (2.70 in < 2.75 in drawer target) and needle-nose handles stay 11.9 mm inside the front edge.",
        "added": "2026-12-17T18:58:00-05:00",
        "updated": "2026-12-17T18:58:00-05:00",
        "thumb": "box",
        "image": "prints/gridfinity-2x4-angled-3plier-bin/thumb.jpg",
        "links": {
          "drive": "https://drive.google.com/drive/folders/1Qg-PSgTQcgtI-H_r1ngRD6DdTtZ9QZn2"
        },
        "files": [
          {
            "label": "Gridfinity 2x4 Angled 3-Plier Bin (STL)",
            "kind": "stl",
            "href": "https://drive.google.com/file/d/17bUiEyxsc_pQhqD5n24eBXn69bNa0a95/view?usp=drivesdk"
          },
          {
            "label": "Print & Fit Instructions (PDF)",
            "kind": "pdf",
            "href": "https://drive.google.com/file/d/1H_ha9VgxeAxZlBwXVZ5-K8zAjdhZn4Q8/view?usp=drivesdk"
          },
          {
            "label": "Drive Folder (Absolutely Print Next)",
            "kind": "folder",
            "href": "https://drive.google.com/drive/folders/1Qg-PSgTQcgtI-H_r1ngRD6DdTtZ9QZn2"
          }
        ],
        "gallery": [
          {
            "src": "prints/gridfinity-2x4-angled-3plier-bin/multi-angle-renders.jpg",
            "alt": "Empty and loaded 3D renders of the 2x4 Gridfinity 3-plier bin showing the 10-degree upward tilt",
            "caption": "Empty and loaded 3D renders (red: needle-nose, blue: big thick, green: small 3D-printing)",
            "w": 1600,
            "h": 1262
          },
          {
            "src": "prints/gridfinity-2x4-angled-3plier-bin/cross-section-dimensions.jpg",
            "alt": "Dimensioned side cross-section and zoomed arched slot profiles showing 68.7 mm max height and 58.5 deg max overhang",
            "caption": "Side cross-section, drawer clearance math (2.70 in < 2.75 in), and 58.5\u00b0 self-supporting arches",
            "w": 1600,
            "h": 960
          },
          {
            "src": "prints/gridfinity-2x4-angled-3plier-bin/build-plate.jpg",
            "alt": "Build plate orientation on a 256 x 256 mm bed printing flat on the 2x4 Gridfinity feet",
            "caption": "Build-plate orientation (prints flat on Gridfinity feet, no supports, no brim)",
            "w": 1200,
            "h": 960
          },
          {
            "src": "prints/gridfinity-2x4-angled-3plier-bin/grid-a-exterior.jpg",
            "alt": "GRID_A exterior slicer previews stamped with print time and grams",
            "caption": "GRID_A \u2014 Exterior slicer previews (2h 21m 48s, 72.66 g PLA, 15% gyroid)",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/gridfinity-2x4-angled-3plier-bin/grid-b-cross-sections.jpg",
            "alt": "GRID_B feature-colored slicer cross-sections",
            "caption": "GRID_B \u2014 Slicer cross-sections by line type",
            "w": 1600,
            "h": 1191
          },
          {
            "src": "prints/gridfinity-2x4-angled-3plier-bin/grid-c-overhangs.jpg",
            "alt": "GRID_C overhang angle map with supports hidden showing Supports: NO",
            "caption": "GRID_C \u2014 Overhang angle map (Supports: NO; max 58.5\u00b0 above standard Gridfinity feet)",
            "w": 1600,
            "h": 2635
          }
        ],
        "print": {
          "printer": "Bambu Lab P1P",
          "profile": "0.20 mm Standard",
          "material": "PLA",
          "walls": "2 walls",
          "infill": "15% gyroid",
          "supports": "None",
          "plates": [
            {
              "name": "Gridfinity 2x4 Angled 3-Plier Bin",
              "parts": "1x 2x4 angled 3-plier bin (83.5 x 167.5 x 56.7 mm)",
              "time": "2h 21m 48s",
              "total": "72.66 g"
            }
          ],
          "totalTime": "2h 21m 48s",
          "totalWeight": "72.66 g",
          "note": "Sliced for verification only; not sent to or started on any printer."
        }
      },
      {
        "id": "gridfinity-p1p-4bins",
        "title": "Gridfinity bins for the P1P: two 3x3 and two 2x3, 30 mm",
        "blurb": "Four standard Gridfinity bins, all 30 mm tall: two 3x3 (125.5 x 125.5 mm) and two 2x3 (83.5 x 125.5 mm). One 3x3 and one 2x3 have a single full-height divider across the middle of the 3-unit side, making two compartments. No brim. P1P layout: the two 3x3 bins on the left, the two 2x3 bins on the right, divided bins on the bottom row. Sliced for the P1P only, 0.20 mm PLA, lightning 8%: 4h 17m, 196.6 g. Not sent to the printer and not started; waiting for approval. Nothing on Drive.",
        "added": "2026-12-16T07:50:00-05:00",
        "updated": "2026-12-16T07:50:00-05:00",
        "thumb": "box",
        "image": "prints/gridfinity-p1p-4bins/thumb.jpg",
        "links": {},
        "files": [],
        "gallery": [
          {
            "src": "prints/gridfinity-p1p-4bins/p1p-layout.jpg",
            "alt": "P1P plate layout with two 3x3 bins on the left and two 2x3 bins on the right, dividers in the bottom row, plus angled views",
            "caption": "P1P plate layout, top view and angled views",
            "w": 1600,
            "h": 968
          },
          {
            "src": "prints/gridfinity-p1p-4bins/four-bins-top.jpg",
            "alt": "Top view of the four 30 mm Gridfinity bins; one 3x3 and one 2x3 have a divider across the middle",
            "caption": "The four bins, top view",
            "w": 1600,
            "h": 1857
          },
          {
            "src": "prints/gridfinity-p1p-4bins/four-bins-angled.jpg",
            "alt": "Angled view of the four 30 mm Gridfinity bins showing the dividers",
            "caption": "The four bins, angled view showing the dividers",
            "w": 1600,
            "h": 1857
          },
          {
            "src": "prints/gridfinity-p1p-4bins/p1p-sliced-top-dividers.jpg",
            "alt": "Sliced P1P preview: first layer with no brim, and a layer at 15 mm showing the dividers in the bottom bins",
            "caption": "Sliced P1P preview: first layer (no brim) and 15 mm layer with dividers, 4h 17m, 196.6 g",
            "w": 1600,
            "h": 840
          },
          {
            "src": "prints/gridfinity-p1p-4bins/p1p-sliced-layers.jpg",
            "alt": "Six sliced layers of the P1P four-bin plate colored by line type",
            "caption": "Sliced layers by line type",
            "w": 1280,
            "h": 880
          }
        ],
        "print": {
          "printer": "Bambu Lab P1P",
          "profile": "0.20 mm",
          "material": "PLA",
          "walls": "2 walls",
          "infill": "8% lightning",
          "supports": "None",
          "plates": [
            {
              "name": "Four bins on one plate",
              "parts": "2 x 3x3 and 2 x 2x3, 30 mm tall, one divider on one 3x3 and one 2x3, no brim",
              "time": "4h 17m",
              "total": "196.6 g"
            }
          ],
          "totalTime": "4h 17m",
          "totalWeight": "196.6 g",
          "note": "Total estimated time. Sliced only, not sent to the printer."
        }
      },
      {
        id: "gridfinity-plate-arranger",
        title: "Gridfinity bin build plate",
        blurb: "On the drawer builder Build tab, the printer bed is shown (P1P 256 mm, Snapmaker U1 270 mm). Add a whole-cell L by W Gridfinity bin, put several on the plate, and drag them. They stay on the bed and do not overlap. Press and hold a bin to change its length, width, dividers, and height. On the U1, Two tones splits the body (T0) from the lip and dividers (T1) in an Orca project 3MF with no brim. That file is not sliced gcode: open it in Snapmaker Orca on the U1 and check the toolheads before sending. Bins are whole grid cells (42 mm). Half cells stay the base-plate filler, not a bin size. Nothing was sliced, so this is not on the printer hub Ready tab.",
        added: "2026-12-16T07:40:00-05:00",
        updated: "2026-12-16T07:40:00-05:00",
        thumb: "box",
        image: "prints/gridfinity-plate-arranger/thumb.jpg",
        href: "../mathoose-modeler/drawer.html#build",
        links: {},
        files: [],
        gallery: [
          {
            src: "prints/gridfinity-plate-arranger/plate.jpg",
            alt: "Build plate with four Gridfinity bins, one marked two tones",
            caption: "U1 plate with a 2×2 two-tone bin, a 1×2, a 3×1, and a 1×1 moved to the side",
            w: 1600,
            h: 3463
          },
          {
            src: "prints/gridfinity-plate-arranger/editor.jpg",
            alt: "Press-and-hold editor for a 2 by 2 bin with dividers and two tones on",
            caption: "Press and hold: length, width, height, dividers, and two tones on the U1",
            w: 1600,
            h: 3463
          }
        ]
      },
 {
  "id": "drawer1-tall-bins",
  "title": "Dresser drawer 1: standard Gridfinity bins 4 x 2, 130 / 80 / 50 mm",
  "blurb": "Three plain standard Gridfinity bins, all 4 x 2 cells (167.5 x 83.5 mm), with the stacking lip, for dresser drawer 1 where TV-stand plates 1, 2, 4 and 5 sit. Total heights 130, 80 and 50 mm including the base and lip, all under the 135 mm drawer height. Standard size so they can be moved anywhere on the grid. Sliced for the P1P, 0.20 mm PLA, lightning infill 8%: 130 mm 2h 34m, 106 g; 80 mm 1h 55m, 80 g; 50 mm 1h 28m, 64 g. Suggested placement in the plan: 130 mm and 80 mm side by side at the back, 50 mm in front of the 130 mm bin. Nothing on Drive, nothing printed.",
  "added": "2026-12-15T22:40:00-05:00",
  "updated": "2026-12-15T22:50:00-05:00",
  "thumb": "box",
  "image": "prints/drawer1-tall-bins/thumb.jpg",
  "links": {},
  "files": [],
  "gallery": [
   {
    "src": "prints/drawer1-tall-bins/plan-standard.jpg",
    "alt": "Top-down plan of dresser drawer 1 with three standard 4 x 2 Gridfinity bins",
    "caption": "Top-down plan (estimated layout)",
    "w": 1100,
    "h": 1210
   },
   {
    "src": "prints/drawer1-tall-bins/bin130-preview-grid.jpg",
    "alt": "Twelve numbered preview panels of the sliced 130 mm standard bin",
    "caption": "130 mm bin: 12-panel preview",
    "w": 2000,
    "h": 1983
   },
   {
    "src": "prints/drawer1-tall-bins/bin130-cross-sections.jpg",
    "alt": "Nine cross-section panels of the 130 mm standard bin colored by line type with legend",
    "caption": "130 mm bin: cross-sections by line type",
    "w": 2000,
    "h": 1489
   },
   {
    "src": "prints/drawer1-tall-bins/bin80-preview-grid.jpg",
    "alt": "Twelve numbered preview panels of the sliced 80 mm standard bin",
    "caption": "80 mm bin: 12-panel preview",
    "w": 2000,
    "h": 1983
   },
   {
    "src": "prints/drawer1-tall-bins/bin80-cross-sections.jpg",
    "alt": "Nine cross-section panels of the 80 mm standard bin colored by line type with legend",
    "caption": "80 mm bin: cross-sections by line type",
    "w": 2000,
    "h": 1489
   },
   {
    "src": "prints/drawer1-tall-bins/bin50-preview-grid.jpg",
    "alt": "Twelve numbered preview panels of the sliced 50 mm standard bin",
    "caption": "50 mm bin: 12-panel preview",
    "w": 2000,
    "h": 1983
   },
   {
    "src": "prints/drawer1-tall-bins/bin50-cross-sections.jpg",
    "alt": "Nine cross-section panels of the 50 mm standard bin colored by line type with legend",
    "caption": "50 mm bin: cross-sections by line type",
    "w": 2000,
    "h": 1489
   }
  ],
  "print": {
   "printer": "Bambu Lab P1P",
   "profile": "0.20 mm",
   "material": "PLA",
   "walls": "2 walls",
   "infill": "8% lightning",
   "supports": "None",
   "plates": [
    {
     "name": "130 mm bin",
     "parts": "1 standard bin, 4 x 2 (167.5 x 83.5 mm)",
     "time": "2h 34m",
     "total": "105.9 g"
    },
    {
     "name": "80 mm bin",
     "parts": "1 standard bin, 4 x 2 (167.5 x 83.5 mm)",
     "time": "1h 55m",
     "total": "79.7 g"
    },
    {
     "name": "50 mm bin",
     "parts": "1 standard bin, 4 x 2 (167.5 x 83.5 mm)",
     "time": "1h 28m",
     "total": "64.0 g"
    }
   ],
   "totalTime": "5h 56m",
   "totalWeight": "249.7 g",
   "note": "Times are model printing time."
  }
 },
      {
        "id": "pliers-trays-v2",
        "title": "Pliers trays v2: upright and lay-flat (DRAFT)",
        "blurb": "HOLDER B 5 x 1.5 END BASKETS (latest, Dec 16 12:45 AM): the empty areas at the right end of tray B 5 x 1.5 are now closed baskets. The divider between #3 and #1 and the fin above #1 are continued to the right end wall, making two closed compartments: one past #3's slot (about 60 x 21 mm) and one past #1's slot (about 32 x 23 mm), with 1.6 mm walls 20 mm tall (between the 14 mm outer wall and the 20-24 mm slot end caps). Slots unchanged. The long empty strip along the top edge (about 14 mm wide, the half-unit side) is left open; it could become a long basket with one wall across the end. Grid labels fixed: the 5 x 1.5 is 1 full grid unit plus a 0.5 unit, and the half unit is on the top-strip side. Ticks now read 0, 1, 1.5 and the spans say 1 grid unit (42 mm) and 0.5 grid unit (21 mm). 5 x 1.5 plus a half-grid (0.5 unit) bin fills 2 grid units. 1h 33m, 74 g, P1P 0.20 mm, lightning 8%. DRAFT, not printed. HOLDER B FRONT VIEW + 1-WIDE TEST (latest, Dec 16 12:30 AM): front view = looking straight at the SHORT end of tray B, both slots side by side in cross-section, with the 60 mm drawer line and 42 mm grid dashes. 1 grid square wide (5 x 1, 41.5 mm) does NOT fit: two slots side by side need 46.8 mm (two 21 mm slots = 17 mm plier + 2 mm clearance each side, plus three 1.6 mm walls), 5.3 mm too wide. Stacked one above the other reaches about 112 mm because each plier stands about 50 mm tall on edge, far over 60 mm. End to end in one slot would need about 319 mm, 8 units long. Next smallest: 5 x 1.5 (209.5 x 62.5 mm) DOES fit, with the same slots: 1h 31m, 72 g, P1P 0.20 mm, lightning 8%, tallest point 58.9 mm with pliers in. Its base is built from full feet plus a row of half feet (the generator's own 1.5 base was malformed); the half-foot row should be checked on a real grid plate. Top views of A and B now carry 42 mm grid dashes. DRAFT, not printed. HOLDER B SHRUNK TO 5 x 2 (latest, Dec 16): #3 and #1 pushed into the bottom-left corner, same thin-fin slots, 2 mm clearance per side, tilted 6.25 deg jaws down. B is now 5 x 2 (209.5 x 83.5 mm): 1h 49m, 86 g, P1P 0.20 mm, lightning 8%. Tallest point with pliers in 58.9 mm including the Gridfinity base; tallest plastic 39.6 mm. Limits: length needs about 178 mm for #1 (168.5 mm long) plus clearance, end caps and walls, so 4 units (167.5 mm) is too short and 5 units (209.5 mm) is the smallest. Depth needs about 48 mm for two 21 mm slots plus fins, so 1 unit (41.5 mm) is too narrow and 2 units stays; a 1.5-unit base came out malformed from the generator. DRAFT, not printed. PRINT STATUS (Dec 16 12:12 AM): Mattheus approved fin-style tray A 6x3 (3h 35m, 164.5 g, P1P 0.20 mm PLA, lightning 8%) and asked to print it on the Bambu. It is queued for the P1P, waiting for the Mac printer agent (offline since 11:39 PM) to upload it; a fresh bed photo is still needed before it starts. PLIER HOLDERS v3 (latest, Dec 16 12 AM; replaces the angled-slot block trays): built like the MakerWorld Gridfinity Pliers Holder, a thin shell on a standard Gridfinity base with 1.6 mm divider fins. Each plier has its own pocket: on-edge pliers sit between two fins whose top edge follows that plier's side silhouette, closed by end caps, jaws down; #4 lies on its side in a pocket wall that follows its outline. 2 mm clearance per side, no solid blocks. A 6 x 3 (251.5 x 125.5 mm): #2 on edge, flat 0 deg (top 59.6 mm); #5 on edge, tilted 1.75 deg (top 58.8 mm); #4 lying on its side, tilted 6 deg jaws down, on thin cross ribs (top 50.4 mm). 3h 30m, 164 g. B 6 x 2 (251.5 x 83.5 mm): #3 and #1 on edge, tilted 6.25 deg jaws down, on thin cradle ribs (top 58.9 mm). 2h 6m, 99 g. Heights include the Gridfinity base; drawer clearance assumed about 65-70 mm (ruler photo), limit 60 mm. Only #4's thickness is measured; the other sizes are photo estimates. P1P 0.20 mm PLA, lightning 8%. DRAFT: nothing printed, nothing on Drive. ANGLED SLOTS (latest, Dec 15 11 PM): both trays redone like the MakerWorld Gridfinity Pliers Holder. Pliers stand on edge in slots, jaws down, handles leaning up. Drawer clearance assumed about 65-70 mm from the ruler photo; limit used 60 mm for the tallest installed point including the Gridfinity base and the tilted pliers. Tray A 6 x 4 (251.5 x 167.5 mm), 4u, 31.55 mm tall: #2 on edge tilted 1 deg (top 56.5 mm), #5 on edge tilted 1.5 deg (top 55.2 mm), #4 (10in, measured 25 mm thick, 60 mm wide) cannot stand on edge under 60 mm, so it lies rolled 58 deg off vertical in a slanted cradle slot, tilted 1.5 deg (top 57.8 mm). 3h 43m, 169 g. Tray B 6 x 2 (251.5 x 83.5 mm), 4u: #3 on edge tilted 7.5 deg (top 58.3 mm), #1 on edge tilted 8 deg (top 58.9 mm). 2h 5m, 95 g. Slots 2 mm clearance per side, walls 2 mm or more. Sizes other than #4 thickness are photo estimates. P1P 0.20 mm PLA, lightning 8%. DRAFT: tray A print and filler bin are on hold, nothing printed, nothing on Drive. TRAY B REPACKED (latest): #3 and #1 are now nested head-to-tail like tray A, with 2.5 mm clearance, smooth rounded ends and the slanted press-down floors. Tray B stays 6 x 3 (251.5 x 125.5 mm): 3h 0m, 128 g, P1P 0.20 mm, lightning 8%. It cannot go to 6 x 2: the nested pair is 75.3 mm deep, and with 2.5 mm clearance on both sides it needs 80.3 mm, while the 6 x 2 inside is 78.3 mm, so it is 2.0 mm short (1.0 mm short even at 2.0 mm clearance). The first B packing was loose because the two pliers were only slid past each other sideways, not turned head-to-tail, and spreading them for 2.5 mm clearance left big empty corners. FIT-TEST PLATES: same footprint and pocket outlines, 1 mm floor plus 2 mm walls, no Gridfinity base, so the real pliers can be laid in to check the outlines. A: 1h 6m, 62 g. B: 1h 5m, 59 g. DRAFT, nothing on Drive. SLOT-IN LAY-FLAT v2 (latest): clearance around every plier raised from 1.5 to 2.5 mm, and the plier ends of the cavity are squared off into smooth slots with rounded corners (6 mm radius), removing the small nooks and notches. Tray A stays 6 x 4 (252 x 168 mm, 38.5 mm tall) for #2, #4, #5: 4h 6m, 175 g. Tray B grew from 6 x 2 to 6 x 3 (252 x 126 mm, 31.5 mm tall) for #3, #1, because 2.5 mm on both sides plus room between the two pliers does not fit in 6 x 2: 3h 7m, 128 g. P1P, 0.20 mm, lightning 8%. The slanted press-down floors are kept (3 mm dip at the jaw end). Walls stay at least 2 mm. DRAFT, nothing on Drive. SLOT-IN LAY-FLAT (latest): the nested lay-flat trays were simplified so the pliers just slot in. Tray A stays 6 x 4 (252 x 168 mm, 38.5 mm tall) for #2, #4, #5: 4h 21m, 180 g. Tray B stays 6 x 2 (252 x 84 mm, 31.5 mm tall) for #3, #1: 2h 17m, 93 g. P1P, 0.20 mm, lightning 8%. Neighbouring pockets are merged into one smooth open cavity, thin slivers, wedges and knife-edge walls are gone (every remaining wall is at least 2 mm, outer walls 2.0 to 2.6 mm), and the finger scoops are removed. The slanted press-down floor is kept: under each plier's jaw end the floor slopes down 3 mm, so pressing that end tips the handle up for pickup. Clearance is 1.5 mm. DRAFT, nothing on Drive. Second try at the WORKPRO locking pliers trays, after the traced-pocket bins did not fit (their outlines and sizes were estimates and the 1.2 mm clearance was too tight). Two choices, both standard Gridfinity. UPRIGHT: one 6 x 4 bin (252 x 168 mm, 31.6 mm tall) where all five stand on edge, jaws left, in straight slots 20.5 / 20.5 / 23.5 / 24.5 / 28.5 mm wide, with a grab notch and a spare slot. LAY-FLAT: two bins with plain rounded pockets (plier + 3 mm each side) and a finger scoop per plier: A 6 x 5 (252 x 210 mm, 38.6 mm tall) for #2, #4, #5 and B 6 x 3 (252 x 126 mm, 31.6 mm tall) for #3, #1. #4 is measured: 25 mm thick, with a handle spread of 40 mm at 62% and 60 mm at 92% of its length. It fits both versions unchanged; the other thicknesses and all lengths are estimates from the mat photos. DRAFT: waiting on the drawer's inside height. Standing up, #4 reaches about 68 mm, against an assumed 70 mm clearance. Renders with stand-in pliers and a numbered dimension sheet per plier are in the gallery (pliers_review.pdf on the box) so he can confirm sizes. Nothing is on Drive yet.",
        "added": "2026-12-15T17:55:00-05:00",
        "updated": "2026-12-16T00:45:00-05:00",
        "thumb": "bin",
        "image": "prints/pliers-trays-v2/thumb.jpg",
        "links": {},
        "files": [],
        "gallery": [
        {"src": "prints/pliers-trays-v2/fins-B-5x1.5-baskets-front-short-end.jpg", "alt": "Front view of plier holder tray B 5x1.5 with end baskets, looking straight at the short end, both pliers in their slots, corrected grid labels 1 unit plus 0.5 unit", "caption": "Holder B 5x1.5 with end baskets: front view from the short end, corrected grid labels", "w": 1100, "h": 800},
        {"src": "prints/pliers-trays-v2/fins-B-5x1.5-baskets-top-view-grid.jpg", "alt": "Top view of plier holder tray B 5x1.5 with the right-end empty areas closed into two baskets, plier outlines and corrected grid dashes", "caption": "Holder B 5x1.5 with end baskets: top view with grid dashes", "w": 1360, "h": 1139},
        {"src": "prints/pliers-trays-v2/fins-B-5x1.5-baskets-12panel.jpg", "alt": "Twelve numbered preview panels of sliced plier holder tray B 5x1.5 with end baskets", "caption": "Holder B 5x1.5 with end baskets: 12-panel preview, 1h 33m, 74 g", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/fins-B-5x2-front-short-end.jpg", "alt": "Front view of plier holder tray B 5x2, looking straight at the short end: #3 and #1 on edge side by side in their fin slots, 60 mm drawer limit line, 42 mm grid dashes", "caption": "Holder B 5x2: front view from the short end, both pliers in their slots", "w": 1100, "h": 800},
        {"src": "prints/pliers-trays-v2/fins-B-front-and-1wide-check.jpg", "alt": "Tray B front views and the 1-wide test: current 5x2 front view, side-by-side slots over a 1-unit-wide outline needing 46.8 mm against 41.5 mm, and stacked pliers reaching about 112 mm", "caption": "Holder B: why 1 grid square wide does not fit (dimensioned)", "w": 1800, "h": 671},
        {"src": "prints/pliers-trays-v2/fins-B-5x1.5-front-short-end.jpg", "alt": "Front view of plier holder tray B 5x1.5 from the short end, both pliers in their slots, 60 mm limit and grid dashes", "caption": "Holder B 5x1.5 option: front view from the short end", "w": 1100, "h": 800},
        {"src": "prints/pliers-trays-v2/fins-B-5x1.5-top-view-grid.jpg", "alt": "Top view of plier holder tray B 5x1.5 with plier outlines and 42 mm grid dashes, plus side sections", "caption": "Holder B 5x1.5 option: top view with grid dashes, 1h 31m, 72 g", "w": 1360, "h": 1139},
        {"src": "prints/pliers-trays-v2/fins-B-5x1.5-12panel.jpg", "alt": "Twelve numbered preview panels of sliced plier holder tray B 5x1.5", "caption": "Holder B 5x1.5 option: 12-panel preview, 1h 37m total, 72 g", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/fins-B-5x1.5-9panel-sections.jpg", "alt": "Nine cross-section panels of holder tray B 5x1.5 colored by line type, showing full and half feet", "caption": "Holder B 5x1.5 option: cross-sections by line type", "w": 1800, "h": 1340},
        {"src": "prints/pliers-trays-v2/fins-B-5x2-top-view-grid.jpg", "alt": "Top view of plier holder tray B 5x2 with plier outlines and 42 mm Gridfinity grid dashes, plus side sections", "caption": "Holder B 5x2: top view with 42 mm grid dashes", "w": 1360, "h": 1139},
        {"src": "prints/pliers-trays-v2/fins-A-top-view-grid.jpg", "alt": "Top view of plier holder tray A 6x3 with plier outlines and 42 mm Gridfinity grid dashes, plus side sections", "caption": "Holder A 6x3: top view with 42 mm grid dashes", "w": 1360, "h": 1411},
        {"src": "prints/pliers-trays-v2/fins-B-5x2-top-view-heights.jpg", "alt": "Plier holder tray B shrunk to 5x2: top view with #3 and #1 outlines pushed into the bottom-left corner, plus side sections against the 60 mm limit", "caption": "Holder B 5x2: top view with plier outlines in the corner, and side heights", "w": 1360, "h": 1139},
        {"src": "prints/pliers-trays-v2/fins-B-5x2-12panel.jpg", "alt": "Twelve numbered preview panels of sliced plier holder tray B 5x2", "caption": "Holder B 5x2: 12-panel preview, 1h 49m, 86 g", "w": 1800, "h": 1784},

        {"src": "prints/pliers-trays-v2/fins-A-top-view-heights.jpg", "alt": "Plier holder tray A 6x3 top view with #2, #5 and #4 outlines, plus side sections of each slot against the 60 mm limit", "caption": "Holder A 6x3: top view with plier outlines and side heights", "w": 1360, "h": 1411},
        {"src": "prints/pliers-trays-v2/fins-A-12panel.jpg", "alt": "Twelve numbered preview panels of sliced plier holder tray A: thin fins and a plier-outline pocket for #4", "caption": "Holder A 6x3: 12-panel preview, 3h 30m, 164 g", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/fins-A-9panel-sections.jpg", "alt": "Nine cross-section panels of holder tray A colored by line type", "caption": "Holder A 6x3: cross-sections by line type", "w": 1800, "h": 1340},
        {"src": "prints/pliers-trays-v2/fins-B-top-view-heights.jpg", "alt": "Plier holder tray B 6x2 top view with #1 and #3 outlines, plus side sections of each slot against the 60 mm limit", "caption": "Holder B 6x2: top view with plier outlines and side heights", "w": 1360, "h": 1139},
        {"src": "prints/pliers-trays-v2/fins-B-12panel.jpg", "alt": "Twelve numbered preview panels of sliced plier holder tray B: two fin slots with cradle ribs", "caption": "Holder B 6x2: 12-panel preview, 2h 6m, 99 g", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/fins-B-9panel-sections.jpg", "alt": "Nine cross-section panels of holder tray B colored by line type", "caption": "Holder B 6x2: cross-sections by line type", "w": 1800, "h": 1340},

        {"src": "prints/pliers-trays-v2/angled-side-view-tilt-vs-drawer.jpg", "alt": "Side sections of each angled slot: pliers on edge, jaws down, handles up, tilt against the 60 mm limit and the 65-70 mm drawer clearance", "caption": "Angled slots: side view of each plier tilt vs drawer height", "w": 1200, "h": 1600},
        {"src": "prints/pliers-trays-v2/angled-A-plan-top.jpg", "alt": "Plan sections and top view of angled tray A 6x4 with #2, #4 and #5", "caption": "Angled tray A 6x4: plan and top view", "w": 1260, "h": 490},
        {"src": "prints/pliers-trays-v2/angled-A-12panel.jpg", "alt": "Twelve numbered preview panels of sliced angled tray A", "caption": "Angled tray A 6x4: 12-panel preview, 3h 43m, 169 g", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/angled-A-9panel-sections.jpg", "alt": "Nine cross-section panels of angled tray A colored by line type", "caption": "Angled tray A 6x4: cross-sections by line type", "w": 1800, "h": 1340},
        {"src": "prints/pliers-trays-v2/angled-B-12panel.jpg", "alt": "Twelve numbered preview panels of sliced angled tray B", "caption": "Angled tray B 6x2: 12-panel preview, 2h 5m, 95 g", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/angled-B-9panel-sections.jpg", "alt": "Nine cross-section panels of angled tray B colored by line type", "caption": "Angled tray B 6x2: cross-sections by line type", "w": 1800, "h": 1340},

        {"src": "prints/pliers-trays-v2/slot3-plan-with-pliers.jpg", "alt": "Slot-in lay-flat trays A (6x4) and B (6x3, #3 and #1 nested head-to-tail), 2.5 mm clearance, plan with numbered pliers", "caption": "Plan with pliers: tray B repacked head-to-tail", "w": 1400, "h": 1100},
        {"src": "prints/pliers-trays-v2/slot3-B-layer-through-pockets.jpg", "alt": "Sliced layer through the pockets of nested slot-in tray B 6x3", "caption": "Nested B 6x3: sliced layer through the pockets", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot3-B-layer-press-down-ramps.jpg", "alt": "Sliced layer through the slanted press-down floors of nested tray B", "caption": "Nested B: layer through the slanted press-down floors", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot3-B-12panel.jpg", "alt": "Twelve numbered preview panels of sliced nested tray B 6x3", "caption": "Nested B 6x3: 12-panel preview", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/slot3-B-9panel-sections.jpg", "alt": "Nine cross-section panels of nested tray B colored by line type", "caption": "Nested B 6x3: cross-sections by line type", "w": 1800, "h": 1340},
        {"src": "prints/pliers-trays-v2/fit-test-A-sliced.jpg", "alt": "Sliced fit-test plate A: same footprint and pocket outlines as tray A, 1 mm floor and 2 mm walls, no Gridfinity base", "caption": "Fit-test plate A (6x4): 1h 6m, 62 g", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/fit-test-B-sliced.jpg", "alt": "Sliced fit-test plate B: same footprint and pocket outlines as nested tray B, 1 mm floor and 2 mm walls, no Gridfinity base", "caption": "Fit-test plate B (6x3): 1h 5m, 59 g", "w": 1600, "h": 1056},

        {"src": "prints/pliers-trays-v2/slot2-plan-with-pliers.jpg", "alt": "Slot-in lay-flat trays A (6x4) and B (6x3), 2.5 mm clearance, plan with numbered pliers", "caption": "Slot-in lay-flat, 2.5 mm clearance: plan with pliers", "w": 1400, "h": 1100},
        {"src": "prints/pliers-trays-v2/slot2-A-layer-through-pockets.jpg", "alt": "Sliced layer through the pockets of slot-in tray A 6x4", "caption": "Slot-in A 6x4: sliced layer through the pockets", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot2-A-layer-press-down-ramps.jpg", "alt": "Sliced layer through the slanted press-down floors of slot-in tray A", "caption": "Slot-in A: layer through the slanted press-down floors", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot2-A-12panel.jpg", "alt": "Twelve numbered preview panels of sliced slot-in tray A 6x4", "caption": "Slot-in A 6x4: 12-panel preview", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/slot2-A-9panel-sections.jpg", "alt": "Nine cross-section panels of slot-in tray A colored by line type", "caption": "Slot-in A 6x4: cross-sections by line type", "w": 1800, "h": 1340},
        {"src": "prints/pliers-trays-v2/slot2-B-layer-through-pockets.jpg", "alt": "Sliced layer through the pockets of slot-in tray B 6x3", "caption": "Slot-in B 6x3: sliced layer through the pockets", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot2-B-layer-press-down-ramps.jpg", "alt": "Sliced layer through the slanted press-down floors of slot-in tray B", "caption": "Slot-in B: layer through the slanted press-down floors", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot2-B-12panel.jpg", "alt": "Twelve numbered preview panels of sliced slot-in tray B 6x3", "caption": "Slot-in B 6x3: 12-panel preview", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/slot2-B-9panel-sections.jpg", "alt": "Nine cross-section panels of slot-in tray B colored by line type", "caption": "Slot-in B 6x3: cross-sections by line type", "w": 1800, "h": 1340},

        {"src": "prints/pliers-trays-v2/slot-plan-with-pliers.jpg", "alt": "Slot-in lay-flat trays A (6x4) and B (6x2), plan with numbered pliers; orange = slanted press-down floor", "caption": "Slot-in lay-flat: plan with pliers + press-down slopes", "w": 1400, "h": 1000},
        {"src": "prints/pliers-trays-v2/slot-A-layer-through-pockets.jpg", "alt": "Sliced layer through the pockets of slot-in tray A 6x4, colored by line type", "caption": "Slot-in A 6x4: sliced layer through the pockets", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot-A-layer-press-down-ramps.jpg", "alt": "Sliced layer through the slanted press-down floors of slot-in tray A", "caption": "Slot-in A: layer through the slanted press-down floors", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot-A-12panel.jpg", "alt": "Twelve numbered preview panels of sliced slot-in tray A 6x4", "caption": "Slot-in A 6x4: 12-panel preview", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/slot-A-9panel-sections.jpg", "alt": "Nine cross-section panels of slot-in tray A colored by line type", "caption": "Slot-in A 6x4: cross-sections by line type", "w": 1800, "h": 1340},
        {"src": "prints/pliers-trays-v2/slot-B-layer-through-pockets.jpg", "alt": "Sliced layer through the pockets of slot-in tray B 6x2, colored by line type", "caption": "Slot-in B 6x2: sliced layer through the pockets", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot-B-layer-press-down-ramps.jpg", "alt": "Sliced layer through the slanted press-down floors of slot-in tray B", "caption": "Slot-in B: layer through the slanted press-down floors", "w": 1600, "h": 1056},
        {"src": "prints/pliers-trays-v2/slot-B-12panel.jpg", "alt": "Twelve numbered preview panels of sliced slot-in tray B 6x2", "caption": "Slot-in B 6x2: 12-panel preview", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/slot-B-9panel-sections.jpg", "alt": "Nine cross-section panels of slot-in tray B colored by line type", "caption": "Slot-in B 6x2: cross-sections by line type", "w": 1800, "h": 1340},

        {"src": "prints/pliers-trays-v2/slice-flatA-toolpaths.jpg", "alt": "Lay-flat tray A sliced toolpaths, lightning 8%", "caption": "Lay-flat A sliced (#2, #4, #5)", "w": 1600, "h": 992},
        {"src": "prints/pliers-trays-v2/slice-flatA-12panel.jpg", "alt": "Twelve numbered preview panels of sliced lay-flat tray A", "caption": "Lay-flat A: 12-panel preview", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/slice-flatA-9panel-sections.jpg", "alt": "Nine cross-section panels of lay-flat tray A colored by line type with legend", "caption": "Lay-flat A: cross-sections by line type", "w": 1800, "h": 1340},
        {"src": "prints/pliers-trays-v2/slice-flatB-toolpaths.jpg", "alt": "Lay-flat tray B sliced toolpaths, lightning 8%", "caption": "Lay-flat B sliced (#3, #1)", "w": 1600, "h": 992},
        {"src": "prints/pliers-trays-v2/slice-flatB-12panel.jpg", "alt": "Twelve numbered preview panels of sliced lay-flat tray B", "caption": "Lay-flat B: 12-panel preview", "w": 1800, "h": 1784},
        {"src": "prints/pliers-trays-v2/slice-flatB-9panel-sections.jpg", "alt": "Nine cross-section panels of lay-flat tray B colored by line type with legend", "caption": "Lay-flat B: cross-sections by line type", "w": 1800, "h": 1340},
        {"src": "prints/pliers-trays-v2/render-upright-with-pliers.jpg", "alt": "Upright tray with all five pliers standing in their slots", "caption": "Upright: with pliers", "w": 1600, "h": 1050},
        {"src": "prints/pliers-trays-v2/render-upright-top.jpg", "alt": "Top view of the upright tray with pliers, showing 1.75 mm per side in each slot", "caption": "Upright: top view", "w": 1600, "h": 1050},
        {"src": "prints/pliers-trays-v2/render-flatA-with-pliers.jpg", "alt": "Lay-flat tray A with pliers 2, 4 and 5 in their pockets", "caption": "Lay-flat A: with pliers", "w": 1600, "h": 1050},
        {"src": "prints/pliers-trays-v2/render-flatA-top.jpg", "alt": "Top view of lay-flat tray A with pliers", "caption": "Lay-flat A: top view", "w": 1600, "h": 1050},
        {"src": "prints/pliers-trays-v2/render-flatB-with-pliers.jpg", "alt": "Lay-flat tray B with pliers 3 and 1 in their pockets", "caption": "Lay-flat B: with pliers", "w": 1600, "h": 1050},
        {"src": "prints/pliers-trays-v2/render-flatB-top.jpg", "alt": "Top view of lay-flat tray B with pliers", "caption": "Lay-flat B: top view", "w": 1600, "h": 1050},
        {"src": "prints/pliers-trays-v2/dims-plier-4.jpg", "alt": "Dimension sheet for plier 4 with numbered measurements 4-A to 4-J", "caption": "Plier #4 dimensions to confirm", "w": 1430, "h": 1105},
          {
            "src": "prints/pliers-trays-v2/upright-overhang-map.jpg",
            "alt": "Upright tray overhang map, top and underside",
            "caption": "Upright: overhang map",
            "w": 1540,
            "h": 825
          },
          {
            "src": "prints/pliers-trays-v2/upright-plan-slots.jpg",
            "alt": "Upright tray plan with slots labeled by plier number",
            "caption": "Upright: slots by plier",
            "w": 1430,
            "h": 880
          },
          {
            "src": "prints/pliers-trays-v2/upright-section-height.jpg",
            "alt": "Upright cross-section and side view of each plier height against the 55 and 70 mm lines",
            "caption": "Upright: height check",
            "w": 1600,
            "h": 693
          },
          {
            "src": "prints/pliers-trays-v2/flatA-overhang-map.jpg",
            "alt": "Lay-flat tray A overhang map",
            "caption": "Lay-flat A: overhang map",
            "w": 1540,
            "h": 825
          },
          {
            "src": "prints/pliers-trays-v2/flatA-plan.jpg",
            "alt": "Lay-flat tray A plan: pockets for #5, #4, #2 with finger scoops",
            "caption": "Lay-flat A: pockets",
            "w": 1430,
            "h": 1045
          },
          {
            "src": "prints/pliers-trays-v2/flatA-section.jpg",
            "alt": "Lay-flat tray A cross-section",
            "caption": "Lay-flat A: section",
            "w": 1100,
            "h": 550
          },
          {
            "src": "prints/pliers-trays-v2/flatB-overhang-map.jpg",
            "alt": "Lay-flat tray B overhang map",
            "caption": "Lay-flat B: overhang map",
            "w": 1540,
            "h": 825
          },
          {
            "src": "prints/pliers-trays-v2/flatB-plan.jpg",
            "alt": "Lay-flat tray B plan: pockets for #3 and #1",
            "caption": "Lay-flat B: pockets",
            "w": 1430,
            "h": 759
          },
          {
            "src": "prints/pliers-trays-v2/flatB-section.jpg",
            "alt": "Lay-flat tray B cross-section",
            "caption": "Lay-flat B: section",
            "w": 1100,
            "h": 550
          }
        ],
        "print": {
          "printer": "Bambu Lab P1P (either printer works)",
          "profile": "0.20 mm",
          "material": "PLA",
          "walls": "2 walls",
          "infill": "8% lightning (lay-flat); upright check slice was 5%",
          "supports": "None",
          "plates": [
          {"name": "Plier holder B 5x2 (fins, corner)", "parts": "#3, #1 on edge, tilted 6.25 deg; lightning 8%", "time": "1h 49m", "total": "85.5 g"},

          {"name": "Plier holder A 6x3 (fins)", "parts": "#2, #5 on edge; #4 on its side in an outline pocket; lightning 8%", "time": "3h 30m", "total": "164.5 g"},
          {"name": "Plier holder B 6x2 (fins)", "parts": "#3, #1 on edge, tilted 6 deg; lightning 8%", "time": "2h 6m", "total": "98.5 g"},

          {"name": "Angled slots A 6x4", "parts": "#2, #4, #5 (#4 rolled in a cradle slot), lightning 8%", "time": "3h 43m", "total": "168.7 g"},
          {"name": "Angled slots B 6x2", "parts": "#3, #1 on edge, lightning 8%", "time": "2h 5m", "total": "94.7 g"},

            {
              "name": "Upright 6x4",
              "parts": "All 5 pliers on edge",
              "time": "3h 44m",
              "total": "177 g"
            },
            {
              "name": "Lay-flat A 6x5",
              "parts": "#2, #4, #5, lightning 8%",
              "time": "4h 54m",
              "total": "223.1 g"
            },
            {
              "name": "Lay-flat B 6x3",
              "parts": "#3, #1, lightning 8%",
              "time": "2h 56m",
              "total": "128.0 g"
            }
          ],
          "totalTime": "Upright 3h 44m · Lay-flat 7h 50m",
          "totalWeight": "Upright 177 g · Lay-flat 351 g",
          "note": "Lay-flat trays re-sliced at 8% lightning (new bin default), P1P profile: A 4h 54m / 223 g (was 4h 24m / 209 g at 5%), B 2h 56m / 128 g (was 2h 38m / 120 g). Upright figures are the earlier 5% check slice. Pick one version. Not queued and not on Drive."
        }
      },
      {
        id: "wisp-ghost-switch",
        title: "Wisp the Switch Ghost (light switch cover)",
        blurb: "Original pale lilac ghost that slips over a standard US single toggle plate: dome head with a little curl on top, wavy hem, stubby arms, big eyes and an open toothy grin. The pink tongue is a fork cap that pushes onto the toggle through the mouth, so flicking the tongue up or down flips the light. No screws and no pin: crush ribs in the back pocket grip the existing plate, and removable adhesive strips are optional. Body prints face down on the Snapmaker U1 in 4 colours with no supports; the tongue and a 5-step fork fit ladder print in pink on either printer. Print the fit ladder first.",
        added: "2026-12-14T23:55:00-05:00",
        updated: "2026-12-14T23:55:00-05:00",
        thumb: "box",
        image: "prints/wisp-ghost-switch/thumb.jpg",
        links: {},
        testPrint: { requested: "2026-12-14T23:55:00-05:00", by: "agent" },
        files: [
          { label: "Body, U1 4-colour 3MF", kind: "3mf", href: "https://drive.google.com/file/d/13qcpaCJWVvCnMUZx4apTcItvs-ZkmUNY/view" },
          { label: "Tongue (fit 3, default)", kind: "stl", href: "https://drive.google.com/file/d/1dPcbpbUO54nBPhcMRs4zNh_5qwBDvWQS/view" },
          { label: "Fork fit ladder (print first)", kind: "stl", href: "https://drive.google.com/file/d/1iwiWK15Y-7fbETfOBv1gIDvqEfXn6pgh/view" },
          { label: "Instructions", kind: "pdf", href: "https://drive.google.com/file/d/1amXjKRiyhAuNyDNEA9GeAHVy4KjolvEm/view" },
          { label: "All files (tongue fits 1 to 5)", kind: "folder", href: "https://drive.google.com/drive/folders/1kh1uQVHTiTqmR_B5STws7exhoDrh1RqW" }
        ],
        gallery: [
          { src: "prints/wisp-ghost-switch/hero.jpg", alt: "Wisp the lilac ghost switch cover from the front and at an angle on a wall", caption: "Wisp on the wall", w: 1600, h: 1067 },
          { src: "prints/wisp-ghost-switch/exploded.jpg", alt: "Exploded view: wall plate and toggle, the ghost body, then the pink tongue", caption: "Exploded: plate, body, tongue", w: 1200, h: 1590 },
          { src: "prints/wisp-ghost-switch/side-section.jpg", alt: "Side section of the tongue fork on the toggle in the centre and both switch positions", caption: "Tongue fork on the toggle, both positions", w: 1600, h: 1090 },
          { src: "prints/wisp-ghost-switch/color-map.jpg", alt: "Front colour map with toolhead assignments: lilac, white, black, pink", caption: "Colour map, T1 to T4", w: 1171, h: 1639 },
          { src: "prints/wisp-ghost-switch/overhang-map.jpg", alt: "Overhang map of the body face down and the tongue on its side, with underside views", caption: "Overhang map: no supports", w: 1580, h: 1860 },
          { src: "prints/wisp-ghost-switch/wall-sections.jpg", alt: "Zoomed wall cross-sections: colour inlay, face chamfer, plate pocket and crush rib", caption: "Wall cross-sections", w: 1600, h: 857 },
          { src: "prints/wisp-ghost-switch/body-preview-grid.jpg", alt: "Twelve numbered preview panels of the sliced body on the U1", caption: "Body: 12-panel preview", w: 2000, h: 1982 },
          { src: "prints/wisp-ghost-switch/body-cross-sections.jpg", alt: "Nine cross-section panels of the body colored by line type with a legend", caption: "Body: cross-sections by line type", w: 2000, h: 1489 },
          { src: "prints/wisp-ghost-switch/tongue-preview-grid.jpg", alt: "Twelve numbered preview panels of the pink tongue and fit ladder plate", caption: "Tongue + fit ladder: 12-panel preview", w: 2000, h: 1982 },
          { src: "prints/wisp-ghost-switch/tongue-cross-sections.jpg", alt: "Nine cross-section panels of the tongue plate colored by line type", caption: "Tongue + fit ladder: cross-sections", w: 2000, h: 1489 }
        ],
        print: {
          printer: "Snapmaker U1 (body), any printer (tongue)",
          profile: "0.20 mm",
          material: "PLA: lilac, white, black, pink",
          walls: "3 walls",
          infill: "10% gyroid (body), 20% (tongue)",
          supports: "None",
          plates: [
            { name: "Body", parts: "Ghost body, face down, 4 colours", time: "3h 32m", total: "106.0 g", filaments: [ { name: "T1 lilac", grams: "103.2 g" }, { name: "T2 white", grams: "0.84 g" }, { name: "T3 black", grams: "1.29 g" }, { name: "T4 pink", grams: "0.69 g" } ] },
            { name: "Pink plate", parts: "Tongue (fit 3) + fork fit ladder", time: "41m", total: "16.2 g", filaments: [ { name: "Pink PLA", grams: "16.2 g" } ] }
          ],
          colors: [ { name: "Lilac", grams: "103.2 g" }, { name: "White", grams: "0.84 g" }, { name: "Black", grams: "1.29 g" }, { name: "Pink", grams: "16.9 g" } ],
          totalTime: "4h 13m",
          totalWeight: "122.3 g",
          note: "Body: 136 x 170 mm, 28 mm deep. All colour is in the first 0.6 mm, so only 10 tool changes. Map the 4 colours to the loaded toolheads in Snapmaker Orca. Fits a standard 2.75 x 4.5 in plate up to 7 mm deep and a toggle sticking out 14.5 to 17.5 mm."
        }
      },
      {
        id: "led-bulb-toppers",
        title: "LED bulb toppers and clips (8 mm, 140%)",
        blurb: "Bigger Christmas light toppers for the 8 mm LED strings: the teardrop is 140% of the original (about 68.6 mm tall, 28 mm wide) on the original snap-on neck, plus the retaining clips that hold each one on. Sliced as a half plate for the Bambu Lab P1P: 8 toppers and 8 clips, standing upright, no supports, 2 walls, 4 mm brim. Personal use only: this is a modified copy of FrankDesigns' Cosy Glow Christmas LED Toppers, so only previews, stats and the source link are shared here.",
        added: "2026-12-14T16:55:00-05:00",
        updated: "2026-12-14T16:55:00-05:00",
        thumb: "ornament",
        image: "prints/led-bulb-toppers/thumb.jpg",
        links: {
          makerworld: "https://makerworld.com/models/798413"
        },
        files: [],
        gallery: [
          {
            src: "prints/led-bulb-toppers/exterior.jpg",
            alt: "Exterior previews of the 8 LED toppers and 8 clips on the P1P plate: whole plate, close-ups, layer cuts",
            caption: "Exterior previews and layer cuts",
            w: 1600,
            h: 1826
          },
          {
            src: "prints/led-bulb-toppers/section.jpg",
            alt: "Feature-colored cut views of the toppers and clips: walls and layer cuts",
            caption: "Cut views: walls, neck, widest bulb",
            w: 1600,
            h: 1282
          }
        ],
        print: {
          printer: "Bambu Lab P1P",
          profile: "0.20 mm Standard",
          material: "PLA (white or translucent diffuses the light best)",
          walls: "2 walls",
          infill: "None (thin hollow shell)",
          supports: "None",
          plates: [
            { name: "Plate 1", parts: "8 toppers + 8 retaining clips", time: "1h 4m", total: "15.13 g", filaments: [ { name: "PLA", grams: "15.13 g" } ] }
          ],
          colors: [ { name: "PLA", grams: "15.13 g" } ],
          totalTime: "1h 4m",
          totalWeight: "15.13 g",
          note: "Half of the earlier 16-bulb plate (342 layers, 0.20 mm, Textured PEI, nozzle 220 C, bed 65 C). Toppers stand on the flange, clips lie flat. Original snap-on lip. Personal use only; do not share or sell."
        }
      },
      {
        id: "democracy-now-earrings",
        title: "Democracy Now! earrings (v4, x8 plate + thin-line test)",
        blurb: "Smaller multi-color earrings from the Democracy Now! logo for the Snapmaker U1. The outline style is now about 22 mm tall, and the rounded-square style is scaled to match. Red is now the tallest layer: black 1.0 mm, white 1.8 mm, red 2.4 mm. The small letters were reworked so every letter fills, with open counters. White prints with its own thin-line settings, and red keeps its speeds. There is a separate 4-variant thin-line test for the white toolhead. The v4 plate is on the U1 but not started.",
        added: "2026-12-14T16:45:00-05:00",
        updated: "2026-12-14T22:55:00-05:00",
        thumb: "ornament",
        image: "prints/democracy-now-earrings/thumb.jpg",
        links: {},
        files: [
          { label: "U1 gcode, 8 earrings (v4)", kind: "zip", href: "https://drive.google.com/file/d/1K7_LzKGQ6PqinhX4s-H9jfcFyOAXNgPn/view" },
          { label: "Sliced U1 project v4 (.gcode.3mf)", kind: "3mf", href: "https://drive.google.com/file/d/1yegLmcHMRMsmtXIXtkU4XthtoCtJ2Cf3/view" },
          { label: "Plate project 3MF v4 (black/white/red parts)", kind: "3mf", href: "https://drive.google.com/file/d/1h8aIgH-45MoJl9JSbUVMbg_WS401S_M2/view" },
          { label: "Thin-line test gcode (U1, not uploaded)", kind: "zip", href: "https://drive.google.com/file/d/1JC2lZsLH3JU52EqWGDFOKXtKiuZPrUEN/view" },
          { label: "Thin-line test project 3MF", kind: "3mf", href: "https://drive.google.com/file/d/18gb-rVtOjNjLYPdhvu1aEAEw4-pZ6T59/view" },
          { label: "Drive folder", kind: "folder", href: "https://drive.google.com/drive/folders/1_iH7fIZSMLNUx4XRGE42LSsJxQyDfcol" }
        ],
        gallery: [
          {src: "prints/democracy-now-earrings/plate-x8-v4.jpg", alt: "Build plate: 8 smaller v4 earrings on the U1 bed, outline pairs on top, rounded-square pairs below", caption: "Build plate: 4 pairs (v4)", w: 1600, h: 862},
          {src: "prints/democracy-now-earrings/grid-a-v4.jpg", alt: "GRID_A: 12 preview panels of the sliced v4 plate with print time and grams per toolhead", caption: "GRID_A: sliced previews, time and grams", w: 1600, h: 1586},
          {src: "prints/democracy-now-earrings/grid-b-v4.jpg", alt: "GRID_B: cross-sections colored by line type", caption: "GRID_B: cross-sections by feature", w: 1600, h: 1191},
          {src: "prints/democracy-now-earrings/grid-c-v4.jpg", alt: "GRID_C: overhang map with supports hidden, verdict Supports NO", caption: "GRID_C: overhangs, Supports NO", w: 1600, h: 2635},
          {src: "prints/democracy-now-earrings/letter-fill-v4.jpg", alt: "Before and after: white toolpath on the letters, unfilled areas in pink. Before, M, A, N and the ! dot had gaps; after, all letters fill", caption: "Letter fill: before vs v4", w: 1066, h: 1508},
          {src: "prints/democracy-now-earrings/thin-line-test.jpg", alt: "Thin-line test tile: raised lines and grooves 0.3 to 1.2 mm, real DEMOCRACY sample, sharp corners, labels on the bed face, variants A to D", caption: "Thin-line test: design and variants", w: 1600, h: 1867},
          {src: "prints/democracy-now-earrings/four-styles-v4.jpg", alt: "All four v4 earrings: outline A, outline B, square A, square B", caption: "All four styles (v4)", w: 1600, h: 566},
          {src: "prints/democracy-now-earrings/square-a-vs-b-v4.jpg", alt: "Rounded-square style A and B, 3/4 and top views, red tallest", caption: "Rounded-square A and B (v4)", w: 1600, h: 763},
          {src: "prints/democracy-now-earrings/thin-test-grid-a.jpg", alt: "Thin-line test GRID_A: sliced previews with time and grams per toolhead", caption: "Thin-line test GRID_A", w: 1600, h: 1586},
          {src: "prints/democracy-now-earrings/smoothing-v1-v2.jpg", alt: "Statue outline before and after smoothing", caption: "v1 vs v2: smoother statue and border", w: 1600, h: 1097}
        ],
        print: {
          printer: "Snapmaker U1",
          profile: "0.20 mm Standard, Arachne walls tuned for thin strokes; white walls 60/90 mm/s, accel capped",
          material: "PLA: T0 white, T1 black, T2 red",
          walls: "2 walls (Arachne)",
          infill: "15% grid",
          supports: "None",
          plates: [
            { name: "Earrings v4", parts: "8 earrings: 2x outline A, 2x outline B, 2x square A, 2x square B", time: "23m 59s", total: "5.15 g",
              filaments: [ { name: "T0 white", grams: "0.59 g" }, { name: "T1 black", grams: "3.54 g" }, { name: "T2 red", grams: "1.01 g" } ] },
            { name: "Thin-line test", parts: "4 tiles A-D (40 x 31 mm), white on black", time: "24m 50s", total: "7.09 g",
              filaments: [ { name: "T0 white", grams: "1.16 g" }, { name: "T1 black", grams: "5.93 g" } ] }
          ],
          colors: [ { name: "White", grams: "0.59 g" }, { name: "Black", grams: "3.54 g" }, { name: "Red", grams: "1.01 g" } ],
          totalTime: "23m 59s",
          totalWeight: "5.15 g",
          note: "Outline earring 17.9 x 22.0 mm and rounded-square earring 21.0 x 24.2 mm, both including the loop (1.6 mm hole, 1.25 mm ring wall). Black is 1.0 mm, white 1.8 mm and red 2.4 mm. Slowing white's acceleration adds a little time beyond the slicer estimate."
        }
      },
      {
        id: "under-cabinet-hook",
        title: "Longer under-cabinet hook (v2)",
        blurb: "Our under-cabinet bottle brush hook, made longer: the drop is 25% deeper, the hook reaches 25% further, and the wedge is now a full-height triangle from the cabinet down to the bottom of the hook. Sticks on with an adhesive strip. Sliced for the Bambu Lab P1P in white PLA, on its side with no supports. Original design: bottle brush hook v2 (Dec 11).",
        added: "2026-12-14T15:10:00-05:00",
        updated: "2026-12-14T15:10:00-05:00",
        thumb: "clip",
        image: "prints/under-cabinet-hook/thumb.jpg",
        links: {},
        files: [
          { label: "Hook v2 STL", kind: "stl", href: "https://drive.google.com/file/d/1AaiAVpltRfeLpCgaGUs4qsdtBo23P5tQ/view?usp=drivesdk" }
        ],
        gallery: [
          {
            src: "prints/under-cabinet-hook/exterior.jpg",
            alt: "Exterior previews of the longer under-cabinet hook on the P1P plate: whole plate, close-ups, layer cuts",
            caption: "Exterior previews and layer cuts",
            w: 1600,
            h: 1827
          },
          {
            src: "prints/under-cabinet-hook/section.jpg",
            alt: "Feature-colored cross-sections of the hook: walls, infill, top and bottom surfaces",
            caption: "Cross-sections: walls, infill, surfaces",
            w: 1600,
            h: 1450
          }
        ],
        print: {
          printer: "Bambu Lab P1P",
          profile: "0.20 mm Standard",
          material: "PLA (white)",
          walls: "4 walls",
          infill: "30% gyroid",
          supports: "None",
          plates: [
            { name: "Plate 1", parts: "Hook, on its side", time: "32m 39s", total: "12.63 g", filaments: [ { name: "White", grams: "12.63 g" } ] }
          ],
          colors: [ { name: "White", grams: "12.63 g" } ],
          totalTime: "32m 39s",
          totalWeight: "12.63 g",
          note: "Original hook: drop 25 mm, reach 19.5 mm, 10 mm tall wedge. v2: drop 31.25 mm, reach 24.4 mm, wedge 39.25 mm tall and running out to the plate's left edge. Plate 54.6 x 25.85 x 4 mm, stem and hook unchanged. Printed on its side so the layers run along the stem and hook."
        }
      },
      {
        "id": "desk-drawer-organizer",
        "title": "Desk drawer organizer (Gridfinity)",
        "blurb": "Gridfinity baseplates for two drawers, using the interlocking ATS plates (MakerWorld 2243371, personal use, files stay private). Thin tool drawer (600 x 425 mm inside): plates 1 to 6 printed or finishing Dec 15. This first set leaves 5 mm at the front (optional 4.25 mm shim strips are uploaded, not started). Next sets use v4: the original ATS seams (they snap together; the 0.3 mm v2 widening is dropped) plus a 4.25 mm solid front pad built into plates 4, 5b and 6, for a 0.75 mm gap with no spacer. Large TV stand drawer (571.5 x 336.55 mm inside, 22.5 in wide): 6 plates with the original seams and built-in edge pads, 0.50 mm clearance across and 0.55 mm front to back. All 6 are sliced (P1P plates 1, 4, 5; U1 white plates 2, 3, 6): 5h 49m and 201.1 g total, not queued yet. Track plates on the printer hub Ready tab (projects drawer and tv-drawer).",
        "added": "2026-12-14T11:25:00-05:00",
        "updated": "2026-12-15T15:30:00-05:00",
        "thumb": "bin",
        "image": "prints/desk-drawer-organizer/thumb.jpg",
        "links": {},
        "files": [
          {
            "label": "Plate A (corner)",
            "kind": "stl",
            "href": "https://drive.google.com/file/d/1fUE-xNequACjxL7eM8LujUYQ7Qh9wv4w/view"
          },
          {
            "label": "Plate B (corner)",
            "kind": "stl",
            "href": "https://drive.google.com/file/d/11gpJUV6XsXquqJ_YS4Z4a87GpGSm1ZW2/view"
          },
          {
            "label": "Plate C (edge)",
            "kind": "stl",
            "href": "https://drive.google.com/file/d/1Njv31g5elhOm6yyxXAqomKvq1XZIwle7/view"
          },
          {
            "label": "Plan",
            "kind": "pdf",
            "href": "https://drive.google.com/file/d/1x1DekhOHzPZMGWWuWiFsQTkBJMcldXYZ/view"
          },
          {
            "label": "All bins and plates",
            "kind": "folder",
            "href": "https://drive.google.com/drive/folders/1svda7Z-JJeQe8tJ5x14W5apvd1305DZ4"
          }
        ],
        "gallery": [
          {
            "src": "prints/desk-drawer-organizer/thin-drawer-map.jpg",
            "alt": "Top-down map of the thin tool drawer: plates 1 and 2 printed, 4 and 5 queued, 3 and 6 to print, with seams, times and grams",
            "caption": "Thin tool drawer map: printed / printing / left",
            "w": 1600,
            "h": 1251
          },
          {
            "src": "prints/desk-drawer-organizer/tv-stand-drawer-map.jpg",
            "alt": "Top-down map of the large TV stand drawer with 6 pieces, none printed yet",
            "caption": "Large TV stand drawer map: 6 plates, P1P / U1 split, 5h 49m, 201.1 g",
            "w": 1600,
            "h": 1251
          },
          {
            "src": "prints/desk-drawer-organizer/tv-plate1-grid.jpg",
            "alt": "Twelve numbered preview panels of TV stand drawer plate 1",
            "caption": "TV drawer plate 1 front-left 4x4 (P1P, 1h 2m, 35.8 g)",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/tv-plate2-grid.jpg",
            "alt": "Twelve numbered preview panels of TV stand drawer plate 2",
            "caption": "TV drawer plate 2 front-middle 5x3 (U1 white, 55m, 31.58 g)",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/tv-plate3-grid.jpg",
            "alt": "Twelve numbered preview panels of TV stand drawer plate 3",
            "caption": "TV drawer plate 3 front-right 4x4 (U1 white, 1h 4m, 37.07 g)",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/tv-plate4-grid.jpg",
            "alt": "Twelve numbered preview panels of TV stand drawer plate 4",
            "caption": "TV drawer plate 4 back-left 4x3 (P1P, 51m, 29.59 g)",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/tv-plate5-grid.jpg",
            "alt": "Twelve numbered preview panels of TV stand drawer plate 5",
            "caption": "TV drawer plate 5 back-middle 5x4 (P1P, 1h 6m, 36.47 g)",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/tv-plate6-grid.jpg",
            "alt": "Twelve numbered preview panels of TV stand drawer plate 6",
            "caption": "TV drawer plate 6 back-right 4x3 (U1 white, 51m, 30.57 g)",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/ats-plate3-v2-p1p-grid.jpg",
            "alt": "Twelve numbered preview panels of plate 3 v2 sliced for the P1P",
            "caption": "Plate 3 v2 (P1P): 57m, 28.43 g",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/ats-plate6-v2-u1-grid.jpg",
            "alt": "Twelve numbered preview panels of plate 6 v2 sliced for the U1",
            "caption": "Plate 6 v2 (U1 white): 57m, 29.45 g",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/front-shims-p1p-grid.jpg",
            "alt": "Twelve numbered preview panels of the three front shim strips sliced for the P1P",
            "caption": "Front shims, 3 strips 4.25 mm (P1P): 20m, 9.39 g",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/ats-plate4-v2-p1p-grid.jpg",
            "alt": "Twelve numbered preview panels of ATS plate 4 v2 (front-left 5x5) sliced for the P1P",
            "caption": "Plate 4 v2 (P1P): 12-panel preview, 1h 8m, 34.55 g",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/ats-plate4-v2-p1p-sections.jpg",
            "alt": "Nine cross-section panels of plate 4 v2 colored by line type",
            "caption": "Plate 4 v2: cross-sections by line type",
            "w": 1600,
            "h": 1191
          },
          {
            "src": "prints/desk-drawer-organizer/ats-plate5-v2-u1-grid.jpg",
            "alt": "Twelve numbered preview panels of ATS plate 5 v2 (middle strips) sliced for the U1",
            "caption": "Plate 5 v2 (U1 white): 12-panel preview, 1h 4m, 32.31 g",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/ats-plate5-v2-u1-sections.jpg",
            "alt": "Nine cross-section panels of plate 5 v2 colored by line type",
            "caption": "Plate 5 v2: cross-sections by line type",
            "w": 1600,
            "h": 1191
          },
          {
            "src": "prints/desk-drawer-organizer/small-drawer-3d.jpg",
            "alt": "3D view of a small drawer with baseplates and the starter bin layout in 6u bins",
            "caption": "Small drawer: baseplates and starter bins",
            "w": 1600,
            "h": 1067
          },
          {
            "src": "prints/desk-drawer-organizer/deep-drawer-3d.jpg",
            "alt": "3D view of the deep drawer with tall 12u bins in the back row",
            "caption": "Deep drawer: tall bins at the back",
            "w": 1600,
            "h": 1067
          },
          {
            "src": "prints/desk-drawer-organizer/plate-split.jpg",
            "alt": "Diagram of the 3 by 2 baseplate split: plates A, B and C, with the rotated copies",
            "caption": "Baseplate split: 6 plates per drawer",
            "w": 1600,
            "h": 764
          },
          {
            "src": "prints/desk-drawer-organizer/plateA-preview-grid.jpg",
            "alt": "Twelve numbered preview panels of plate A: whole plate, close-ups, layer cuts, straight down, cross-section",
            "caption": "Plate A: 12-panel preview",
            "w": 2000,
            "h": 1983
          },
          {
            "src": "prints/desk-drawer-organizer/plateA-cross-sections.jpg",
            "alt": "Nine cross-section panels of plate A colored by line type with a legend",
            "caption": "Plate A: cross-sections by line type",
            "w": 2000,
            "h": 1489
          },
          {
            "src": "prints/desk-drawer-organizer/ats-plate1-p1p-grid.jpg",
            "alt": "Twelve numbered preview panels of ATS plate 1 (back-left 5x5) sliced for the P1P",
            "caption": "ATS plate 1 (P1P): 12-panel preview, 1h 8m, 34.65 g",
            "w": 1600,
            "h": 1586
          },
          {
            "src": "prints/desk-drawer-organizer/ats-plate2-u1-grid.jpg",
            "alt": "Twelve numbered preview panels of ATS plate 2 (center 5x5) sliced for the U1",
            "caption": "ATS plate 2 (U1): 12-panel preview, 1h 6m, 30.87 g",
            "w": 1600,
            "h": 1586
          }
        ],
        "print": {
          "printer": "Bambu Lab P1P + Snapmaker U1",
          "profile": "0.20 mm Standard",
          "material": "PLA",
          "walls": "2",
          "infill": "15%",
          "supports": "None",
          "plates": [
            {
              "name": "Plate 1 back-left 5x5 (printed)",
              "parts": "P1P",
              "time": "1h 8m",
              "total": "34.65 g",
              "filaments": [
                {
                  "name": "PLA",
                  "grams": "34.65 g"
                }
              ]
            },
            {
              "name": "Plate 2 center 5x5 (printed)",
              "parts": "U1 T0 white",
              "time": "1h 6m",
              "total": "30.87 g",
              "filaments": [
                {
                  "name": "PLA",
                  "grams": "30.87 g"
                }
              ]
            },
            {
              "name": "Plate 4 front-left 5x5 v2 (printed)",
              "parts": "P1P",
              "time": "1h 8m",
              "total": "34.55 g",
              "filaments": [
                {
                  "name": "PLA",
                  "grams": "34.55 g"
                }
              ]
            },
            {
              "name": "Plate 5 middle strips v2 (printed)",
              "parts": "U1 T0 white",
              "time": "1h 4m",
              "total": "32.31 g",
              "filaments": [
                {
                  "name": "PLA",
                  "grams": "32.31 g"
                }
              ]
            },
            {
              "name": "Plate 3 back-right 4x5 v2 (printing)",
              "parts": "P1P",
              "time": "57m",
              "total": "28.43 g",
              "filaments": [
                {
                  "name": "PLA",
                  "grams": "28.43 g"
                }
              ]
            },
            {
              "name": "Plate 6 front-right 4x5 v2 (printing)",
              "parts": "U1 T0 white",
              "time": "57m",
              "total": "29.45 g",
              "filaments": [
                {
                  "name": "PLA",
                  "grams": "29.45 g"
                }
              ]
            },
            {
              "name": "Front shims, 3 strips 4.25 mm (queued)",
              "parts": "P1P",
              "time": "20m",
              "total": "9.39 g",
              "filaments": [
                {
                  "name": "PLA",
                  "grams": "9.39 g"
                }
              ]
            }
          ],
          "colors": [
            {
              "name": "PLA",
              "grams": "199.7 g thin drawer incl. shims"
            }
          ],
          "totalTime": "6h 40m thin drawer incl. shims",
          "totalWeight": "199.7 g thin drawer incl. shims",
          "note": "One set per drawer for now. Drawer inside depth 425 mm vs 420 mm grid: shims now, built-in 4.25 mm front pad in v3 files. Large TV stand drawer: 6 plates (original seams) sliced (P1P 1, 4, 5; U1 white 2, 3, 6), 5h 49m, 201.1 g, none printed. Thin drawer next sets: v4 (original seams + 4.25 mm front pad)."
        }
      },
      {
        "id": "pliers-bins",
        "title": "Pliers bins (Gridfinity)",
        "blurb": "Did not fit (Dec 15): replaced by Pliers trays v2. Two stackable 6 x 3 Gridfinity bins shaped to the WORKPRO 5-piece locking pliers, with a finger hole beside every plier end and a press-to-lift dip under each jaw tip (press the tip and the handle end rises about 6 mm). Plier outlines are estimates, so the five thin fit-test rings are worth printing first (about 1 g each). Sliced for the Bambu Lab P1P: one plate per bin, 0.20 mm PLA, lightning infill at 5%, no brim, no supports. Both plates are on the printer hub Ready tab. Part of the desk drawer organizer.",
        "added": "2026-12-14T12:40:00-05:00",
        "updated": "2026-12-15T17:55:00-05:00",
        "thumb": "bin",
        "image": "prints/pliers-bins/thumb.jpg",
        "links": {},
        "files": [
          {
            "label": "Bin A (10 in + 6.5 in)",
            "kind": "stl",
            "href": "https://drive.google.com/file/d/1VxeQYO_5W9UBcVO82qtIPU7gfabAaj9t/view"
          },
          {
            "label": "Bin B (9, 7, 5 in)",
            "kind": "stl",
            "href": "https://drive.google.com/file/d/11AtEEFQGQIOVNRCXLOr-aeMHHOqkk0Sq/view"
          },
          {
            "label": "Plan",
            "kind": "pdf",
            "href": "https://drive.google.com/file/d/1Zv-H2S-8aXQ68iEIR4FSbryomtPxMtMJ/view"
          },
          {
            "label": "Fit-test rings",
            "kind": "folder",
            "href": "https://drive.google.com/drive/folders/16g5rHwxLvm4-Cd3JbzMeoDA127s76XfH"
          }
        ],
        "gallery": [
          {
            "src": "prints/pliers-bins/stacked.jpg",
            "alt": "Bin B stacked on bin A, 66.6 mm total",
            "caption": "Stacked: B on A",
            "w": 1600,
            "h": 889
          },
          {
            "src": "prints/pliers-bins/bin-a.jpg",
            "alt": "Bin A with the 10 inch curved jaw and 6.5 inch long nose pockets",
            "caption": "Bin A (5u)",
            "w": 1600,
            "h": 889
          },
          {
            "src": "prints/pliers-bins/bin-b.jpg",
            "alt": "Bin B with the 9, 7 and 5 inch plier pockets",
            "caption": "Bin B (4u)",
            "w": 1600,
            "h": 889
          },
          {
            "src": "prints/pliers-bins/layout.jpg",
            "alt": "Top-down layout of the plier pockets with the green finger holes at the plier ends",
            "caption": "Pocket layout",
            "w": 1400,
            "h": 1238
          },
          {
            "src": "prints/pliers-bins/pocket-section.jpg",
            "alt": "Cross-section of the 10 inch pocket at rest and with the jaw tip pressed down, handle end up 6 mm",
            "caption": "Press-to-lift: tip down, handle up 6 mm",
            "w": 1600,
            "h": 789
          },
          {
            "src": "prints/pliers-bins/plateA-exterior.jpg",
            "alt": "Bin A on the P1P plate: whole plate, close-ups, layer cuts, straight down, cross-section",
            "caption": "Bin A plate: exterior previews and layer cuts",
            "w": 1600,
            "h": 1827
          },
          {
            "src": "prints/pliers-bins/plateA-section.jpg",
            "alt": "Bin A feature-colored cut views: walls, infill and top surfaces",
            "caption": "Bin A plate: cut views by line type",
            "w": 1600,
            "h": 1246
          },
          {
            "src": "prints/pliers-bins/plateB-exterior.jpg",
            "alt": "Bin B on the P1P plate: whole plate, close-ups, layer cuts, straight down, cross-section",
            "caption": "Bin B plate: exterior previews and layer cuts",
            "w": 1600,
            "h": 1827
          },
          {
            "src": "prints/pliers-bins/plateB-section.jpg",
            "alt": "Bin B feature-colored cut views: walls, infill and top surfaces",
            "caption": "Bin B plate: cut views by line type",
            "w": 1600,
            "h": 1246
          }
        ],
        "print": {
          "printer": "Bambu Lab P1P",
          "profile": "0.20 mm Standard",
          "material": "PLA",
          "plates": [
            {
              "name": "Bin A",
              "parts": "10 in curved + 6.5 in long nose, 5u",
              "time": "3h 15m",
              "total": "145.4 g",
              "filaments": [
                {
                  "name": "PLA",
                  "grams": "145.4 g"
                }
              ]
            },
            {
              "name": "Bin B",
              "parts": "9 in nose + 7 in + 5 in, 4u",
              "time": "3h 10m",
              "total": "136.0 g",
              "filaments": [
                {
                  "name": "PLA",
                  "grams": "136.0 g"
                }
              ]
            }
          ],
          "colors": [
            {
              "name": "PLA",
              "grams": "281.3 g"
            }
          ],
          "totalTime": "6h 24m",
          "totalWeight": "281.3 g",
          "note": "Sliced with OrcaSlicer for the P1P, lightning infill 5%, no brim, no supports, textured PEI: A 3h 15m / 145.4 g (193 layers), B 3h 10m / 136.0 g (158 layers). Each bin is its own plate (251.5 x 125.5 mm; two do not fit on one 256 mm bed). Both plates are on the printer hub Ready tab."
        }
      },
      {
        id: "milwaukee-toilet-paper-holder",
        title: "Milwaukee Toilet Paper Holder",
        blurb: "Mechanical style toilet paper (roll paper) holder by CHEMARK (MakerWorld 3533829), sliced for the Snapmaker U1 in PLA. The model files stay on MakerWorld. Listed on MakerWorld as \"Mechanical Style Paper Towel Holder\".",
        added: "2026-12-12T00:41:00Z",
        updated: "2026-12-15T23:05:00-05:00",
        thumb: "box",
        image: "prints/milwaukee-toilet-paper-holder/summary.png",
        imageFit: "contain",
        links: {
          makerworld: "https://makerworld.com/models/3533829"
        },
        files: [],
        gallery: [
          {
            src: "prints/milwaukee-toilet-paper-holder/summary.png",
            alt: "Totals for the Milwaukee Toilet Paper Holder: 6 hours 34 minutes, 188.87 grams, two plates",
            caption: "All plates — time and filament",
            w: 1900,
            h: 820
          },
          {
            src: "prints/milwaukee-toilet-paper-holder/plate1-exterior.jpg",
            alt: "Plate 1 exterior preview of the red base and two arms with the two red logo discs beside them, 3 hours 38 minutes, 117.19 grams",
            caption: "Plate 1 exterior — base, two arms, and two logo discs",
            w: 2000,
            h: 1983
          },
          {
            src: "prints/milwaukee-toilet-paper-holder/plate1-section.jpg",
            alt: "Plate 1 feature-colored cross-sections of the base, arms, and logo discs",
            caption: "Plate 1 cross-section — walls, infill, discs, and supports",
            w: 2000,
            h: 1489
          },
          {
            src: "prints/milwaukee-toilet-paper-holder/plate2-exterior.jpg",
            alt: "Plate 2 exterior preview of the black tube, caps, and small parts, 2 hours 55 minutes, 71.68 grams",
            caption: "Plate 2 exterior — tube, caps, and small parts",
            w: 2000,
            h: 1983
          },
          {
            src: "prints/milwaukee-toilet-paper-holder/plate2-section.jpg",
            alt: "Plate 2 feature-colored cross-sections of the tube and caps",
            caption: "Plate 2 cross-section — walls, infill, and supports",
            w: 2000,
            h: 1489
          },
          {
            src: "prints/milwaukee-toilet-paper-holder/bolts-x5-exterior.jpg",
            alt: "Preview of five white Milwaukee lightning bolts on the Snapmaker U1 plate, 3 minutes 36 seconds, 0.72 grams",
            caption: "Lightning bolts x5 exterior — white, toolhead T0",
            w: 1600,
            h: 1827
          },
          {
            src: "prints/milwaukee-toilet-paper-holder/bolts-x5-section.jpg",
            alt: "Feature-colored cross-sections of the lightning bolts: walls and top and bottom surfaces",
            caption: "Lightning bolts x5 cross-section — walls and solid layers",
            w: 1600,
            h: 1246
          },
          {
            src: "prints/milwaukee-toilet-paper-holder/black-x2-exterior.jpg",
            alt: "Snapmaker U1 plate with two sets of the black Milwaukee toilet paper holder pieces (two tubes, four caps and small parts), all black on toolhead T1, 4 hours 44 minutes, 143.62 grams",
            caption: "Black pieces x2 exterior — two sets of the tube, caps and small parts, all black (T1)",
            w: 1600,
            h: 1586
          },
          {
            src: "prints/milwaukee-toilet-paper-holder/black-x2-section.jpg",
            alt: "Feature-colored cross-sections of the two sets of black Milwaukee pieces",
            caption: "Black pieces x2 cross-section — walls, infill and solid layers",
            w: 1600,
            h: 1191
          }
        ],
        print: {
          printer: "Snapmaker U1",
          profile: "0.20 mm Standard",
          material: "PLA",
          walls: "2 walls",
          infill: "15% grid",
          supports: "Tree supports on plate 1",
          toolheads: [
            { id: "T0", name: "Red", hex: "#C12E1F" },
            { id: "T1", name: "White", hex: "#FFFFFF" },
            { id: "T2", name: "Black", hex: "#161616" },
            { id: "T3", name: "Empty", hex: "" }
          ],
          plates: [
            {
              name: "Plate 1",
              parts: "Base + two arms + two logo discs",
              time: "3h 38m 59s",
              total: "117.19 g",
              filaments: [
                { name: "Red", grams: "116.72 g" },
                { name: "White", grams: "0.48 g" }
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
              name: "Black pieces x2 (Dec 15)",
              parts: "Two sets of the plate 2 black pieces (2 tubes, 4 caps, small parts), all on toolhead T1 black",
              time: "4h 44m 56s",
              total: "143.62 g",
              filaments: [
                { name: "Black (T1)", grams: "143.62 g" }
              ]
            },
            {
              name: "Lightning bolts x5 (extra)",
              parts: "5 white Milwaukee logo bolts, 0.45 mm tall, no brim, no supports",
              time: "3m 36s",
              total: "0.72 g",
              filaments: [
                { name: "White (T0)", grams: "0.72 g" }
              ]
            }
          ],
          colors: [
            { name: "Red", grams: "116.72 g" },
            { name: "White", grams: "0.48 g" },
            { name: "Black", grams: "71.68 g" }
          ],
          totalTime: "6h 34m 17s",
          totalWeight: "188.87 g",
          note: "Two separate plates. No prime tower. Tree supports on plate 1 only, on the build plate only. Plate 2 needs none.",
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
