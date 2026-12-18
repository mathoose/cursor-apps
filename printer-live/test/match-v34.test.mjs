import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), "utf8");
const app = read("../app.js");
const ready = read("../ready.js");
const seg = app.slice(app.indexOf("function normTokens"), app.indexOf("function paintCards"));

/* Real shapes from print_catalog / project_plates (Dec 2026). */
const rows = [
  { id: 54, file_name: "MilwaukeeBolt_A_x5_U1_PLA_0.2mm_T2red_T0white.gcode", title: "Milwaukee bolt coin x5 (variant A)", project: "Top Layer (U1)", filament_g: 6.29, preview_iso_url: "https://x/bolt.png" },
  { id: 88, file_name: "Drawer_baseplate_1_back-left_5x5_P1P_PLA_0.2mm.gcode.3mf", title: "Drawer base plate 1 of 6 (back-left 5x5)", project: "drawer", filament_g: 34.65, preview_iso_url: "https://x/d1-cat.png" },
  { id: 90, file_name: "Drawer_baseplate_2_center-middle_5x5_U1_PLA_0.2mm_T0white.gcode", title: "Drawer base plate 2 of 6 (center 5x5)", project: "drawer", filament_g: 30.87, preview_iso_url: "https://x/d2-cat.png" },
  { id: 146, file_name: "ToiletPaperHolder_Milwaukee_black-pieces_x2_U1_PLA_0.2mm_T1black.gcode", title: "Milwaukee toilet paper holder · black pieces x2", project: "milwaukee-toilet", filament_g: 143.62, preview_iso_url: "https://x/tp-black.png" },
  { id: 150, file_name: "Gridfinity_2x4_Angled_3Plier_Bin_P1P.gcode.3mf", title: "Gridfinity 2x4 Angled 3-Plier Bin", project: "drawer", filament_g: 72.66, preview_iso_url: "https://x/plier.png" },
  { id: 6, file_name: "ToiletPaperHolder_Milwaukee_U1_PLA_0.2mm_plate1_red-white.gcode", title: "Milwaukee Toilet Paper Holder, plate 1 (base + two arms + two logo discs)", project: "milwaukee-toilet", filament_g: 117.19, preview_iso_url: "https://x/tp1.png" },
  { id: 104, file_name: "TVdrawer_plate_2_front-middle_5x3_v2_P1P_PLA_0.2mm.gcode.3mf", title: "TV stand drawer plate 2 front-middle 5x3 (v2)", project: "tv-drawer", filament_g: 31.55, preview_iso_url: "https://x/tv2.png" },
  { id: 116, file_name: "TVdrawer_plate_2_front-middle_5x3_U1_PLA_0.2mm_T0white.gcode", title: "TV stand drawer plate 2 front-middle 5x3 (original ATS seams)", project: "tv-drawer", filament_g: 31.58, preview_iso_url: "https://x/tv2-orig.png" },
];
const savedPlates = [
  { id: 1, project: "drawer", label: "Plate 1 · back-left 5×5", file_name: "Drawer_baseplate_1_back-left_5x5_P1P_PLA_0.2mm.gcode.3mf", thumb_url: "https://x/d1-slice.png" },
  { id: 2, project: "drawer", label: "Plate 2 · center 5×5", file_name: "Drawer_baseplate_2_center-middle_5x5_U1_PLA_0.2mm_T0white.gcode", thumb_url: "https://x/d2-slice.png" },
  { id: 28, project: "tv-drawer", label: "Plate 2 · front-middle 5×3", file_name: "TVdrawer_plate_2_front-middle_5x3_U1_PLA_0.2mm_T0white.gcode", thumb_url: "https://x/tv2-slice.png" },
];
const plateSource = { list: savedPlates.slice() };
const catalogRows = () => rows;
const window = { PrinterReady: { plates: () => plateSource.list } };
const normTokens = eval(seg + "; normTokens");
const catalogMatch = eval(seg + "; catalogMatch");

const gf = normTokens("Gridfinity_2x4_Angled_3Plier_Bin_P1P");
assert.deepEqual(gf, ["gridfinity", "2x4", "angled", "3", "plier", "bin"]);
assert.ok(!gf.includes("dim") && !gf.includes("p"), "2x4 stays whole and p1p does not become the letter p");
const dim5 = normTokens("Drawer_baseplate_1_back-left_5x5_P1P_PLA_0.2mm.gcode.3mf");
assert.ok(dim5.includes("5x5") && !dim5.includes("dim") && !dim5.includes("p") && !dim5.includes("2x4"));
assert.ok(normTokens("Plate 1 · back-left 5×5").includes("5x5"), "unicode multiply sign is a dimension");
const tv = normTokens("TVdrawer_plate_2_front-middle_5x3_P1P_PLA_0.2mm.gcode");
assert.ok(tv.includes("plate") && tv.includes("2") && tv.includes("5x3") && tv.includes("tv") && tv.includes("drawer"));
const brandedTok = normTokens("ToiletPaperHolder_Milwaukee_branded_x2_no_bolts_U1_PLA_0.2mm_T2red_T0white.gcode");
assert.ok(!brandedTok.includes("u") && !brandedTok.includes("x") && !brandedTok.includes("red") && !brandedTok.includes("white"), "printer, quantity, and tool colors are not match tokens");
assert.ok(brandedTok.includes("milwaukee") && brandedTok.includes("toiletpaperholder"));

function match(file) {
  return catalogMatch({ file: file });
}

const plier = match("Gridfinity_2x4_Angled_3Plier_Bin_P1P");
assert.equal(plier.title, "Gridfinity 2x4 Angled 3-Plier Bin");
assert.equal(plier.filament_g, 72.66);
assert.equal(plier.preview_iso_url, "https://x/plier.png", "drawer plate thumb must not replace the catalog slice");

const black = match("ToiletPaperHolder_Milwaukee_black-pieces_x2_U1_PLA_0.2mm_T1black.gcode");
assert.equal(black.title, "Milwaukee toilet paper holder · black pieces x2");
assert.equal(black.filament_g, 143.62);
assert.equal(black.preview_iso_url, "https://x/tp-black.png");

assert.equal(match("ToiletPaperHolder_Milwaukee_branded_x2_no_bolts_U1_PLA_0.2mm_T2red_T0white.gcode"), null, "shared Milwaukee / U1 / tool colors are not a bolt-coin or drawer-plate match");

const drawer1 = match("Drawer_baseplate_1_back-left_5x5_P1P_PLA_0.2mm.gcode.3mf");
assert.equal(drawer1.title, "Drawer base plate 1 of 6 (back-left 5x5)");
assert.equal(drawer1.filament_g, 34.65);
assert.equal(drawer1.preview_iso_url, "https://x/d1-slice.png", "a real drawer plate still uses the tracker slice");

const drawer2 = match("Drawer_baseplate_2_center-middle_5x5_U1_PLA_0.2mm_T0white.gcode");
assert.equal(drawer2.title, "Drawer base plate 2 of 6 (center 5x5)");
assert.equal(drawer2.preview_iso_url, "https://x/d2-slice.png");

const bolt = match("MilwaukeeBolt_A_x5_U1_PLA_0.2mm_T2red_T0white.gcode");
assert.equal(bolt.title, "Milwaukee bolt coin x5 (variant A)");
assert.equal(bolt.filament_g, 6.29);

const tvLive = match("TVdrawer_plate_2_front-middle_5x3_U1_PLA_0.2mm_T0white.gcode");
assert.equal(tvLive.filament_g, 31.58);
assert.equal(tvLive.preview_iso_url, "https://x/tv2-slice.png", "exact plate file wins the slice, grams stay on that plate");

/* A plate that shares 2x4 + gridfinity + bin still loses to the direct catalog file. */
plateSource.list = savedPlates.concat([
  { id: 99, project: "drawer", label: "Gridfinity bin leftover 2x4", file_name: "Gridfinity_Bin_only_2x4_dummy.gcode", thumb_url: "https://x/weak.png" }
]);
const plierStill = match("Gridfinity_2x4_Angled_3Plier_Bin_P1P");
assert.equal(plierStill.preview_iso_url, "https://x/plier.png");
assert.equal(plierStill.title, "Gridfinity 2x4 Angled 3-Plier Bin");
plateSource.list = savedPlates.slice();

/* Catalog is visible first; plates landing later must not flip the card. */
plateSource.list = [];
const before = match("Gridfinity_2x4_Angled_3Plier_Bin_P1P");
plateSource.list = savedPlates.slice();
const after = match("Gridfinity_2x4_Angled_3Plier_Bin_P1P");
assert.equal(before.title, "Gridfinity 2x4 Angled 3-Plier Bin");
assert.equal(after.title, before.title);
assert.equal(after.preview_iso_url, before.preview_iso_url);
assert.equal(after.filament_g, before.filament_g);
const blackLate = match("ToiletPaperHolder_Milwaukee_black-pieces_x2_U1_PLA_0.2mm_T1black.gcode");
assert.equal(blackLate.title, "Milwaukee toilet paper holder · black pieces x2");
assert.equal(blackLate.preview_iso_url, "https://x/tp-black.png");

/* Now cards repaint when catalog/plates finish, not on the next status poll. */
const listener = app.slice(app.indexOf('addEventListener("printer-catalog"'), app.indexOf('addEventListener("printer-feed-dirty"'));
assert.match(listener, /cardsSig = ""/, "catalog event invalidates Now cards");
assert.match(listener, /feedSig = ""/);
assert.match(app, /var matchSig = rows\.map/, "card signature includes catalog rows");
assert.match(app, /p\.thumb_url/, "card signature includes plate thumbs");
const loadPlates = ready.slice(ready.indexOf("function loadPlates"), ready.indexOf("function loadPlatesSoon"));
assert.match(loadPlates, /printer-catalog/, "plates load dispatches a Now repaint");

console.log("match-v34 ok");
