/* 3d print hub catalog.
   Future agents: when you add a model, copy an entry below.
   Set testPrint when someone should print it and report back.
   Set archivedAt (or archived: true) to hide a project for everyone.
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
        id: "gridshelf-dovetail",
        title: "GridShelf dovetail shelf",
        blurb: "150 × 200 mm shelf: two 150 × 100 mm plates butt flush and lock with three 2.5° dovetail keys. Four 100 mm Warren truss feet. No middle leg.",
        added: "2026-12-03T14:24:00-05:00",
        updated: "2026-12-03T15:00:00-05:00",
        thumb: "shelf",
        image: "",
        links: {},
        files: [
          { label: "Plate 1, panels and keys", kind: "3mf", href: "https://drive.google.com/file/d/19lLYKjcsnkmP_rzImU38I4DOfVfS6Y4z/view?usp=drive_link" },
          { label: "Plate 2, Warren truss feet", kind: "3mf", href: "https://drive.google.com/file/d/140pVz_muiFS79RzG4jcQGF9hkTIcs_HL/view?usp=drive_link" },
          { label: "STLs", kind: "zip", href: "https://drive.google.com/file/d/1IDvSFcTtfuCjr3GgTgiptTGF4ZVhqboI/view" }
        ]
      },
      {
        id: "gridshelf",
        title: "GridShelf",
        blurb: "Modular cabinet shelf on a 20 mm grid: 12.7 mm panel, press-fit legs (standard, corner, base foot), and a fit-test strip. Print the fit test first.",
        added: "2026-11-28T18:57:31-05:00",
        updated: "2026-11-29T01:01:06-05:00",
        thumb: "shelf",
        image: CDN + "gridshelf/iso.png",
        designer: designer("main", "gridshelf"),
        links: {},
        files: [
          { label: "Fit-test plate (print first)", kind: "stl", href: CDN + "gridshelf/STL/plate_fit_test.stl" },
          { label: "Shelf 10×6", kind: "stl", href: CDN + "gridshelf/STL/shelf_10x6.stl" },
          { label: "Leg 100 mm", kind: "stl", href: CDN + "gridshelf/STL/leg_100.stl" },
          { label: "Base leg 100 mm", kind: "stl", href: CDN + "gridshelf/STL/leg_base_100.stl" },
          { label: "Base legs plate ×4", kind: "stl", href: CDN + "gridshelf/STL/plate_base100_x4.stl" },
          { label: "Fit test, P1P", kind: "3mf", href: CDN + "gridshelf/PrintReady/1_fit_test_5pegs_5holes_P1P_PLA_0.2mm.gcode.3mf" },
          { label: "Base legs 100 mm, P1P", kind: "3mf", href: CDN + "gridshelf/PrintReady/base_100mm_lying_x4_P1P_PLA_0.2mm.gcode.3mf" },
          { label: "Download everything (ZIP)", kind: "zip", href: CDN + "gridshelf/gridshelf-v4.1-everything.zip" }
        ],
        testPrint: { requested: "2026-11-29T01:01:06-05:00", by: "agent" }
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
