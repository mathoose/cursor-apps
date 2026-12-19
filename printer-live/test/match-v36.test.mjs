import assert from "node:assert/strict";
import fs from "node:fs";

const app = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
const seg = app.slice(app.indexOf("function normTokens"), app.indexOf("function paintCards"));

/* Real print_catalog rows (Dec 18, 2026), in id order like ready.js loads them. */
const plierRows = [
  { id: 72, file_name: "Gridfinity_plier_bin_A_10in_6p5in_P1P_lightning5.gcode.3mf", title: "Gridfinity plier bin A (10 in + 6.5 in), lightning 5%", project: "pliers-bins", filament_g: 145.37, preview_iso_url: "https://x/plierA.png" },
  { id: 74, file_name: "Gridfinity_plier_bin_B_9in_7in_5in_P1P_lightning5.gcode.3mf", title: "Gridfinity plier bin B (9 in + 7 in + 5 in), lightning 5%", project: "pliers-bins", filament_g: 135.95, preview_iso_url: "https://x/plierB.png" },
  { id: 168, file_name: "Gridfinity_2x4_Vertical_3Plier_Bin_P1P_8pct_gyroid.gcode.3mf", title: "Gridfinity 2x4 Vertical 3-Plier Bin (v2)", project: "gridfinity-plier-bin", filament_g: 123.69, preview_iso_url: "https://x/v3p.png" },
];
const bin4x3 = { id: 177, file_name: "Gridfinity_4x3_120mm_Bin_P1P_8pct_lightning.gcode.3mf", title: "Gridfinity 4×3 120 mm Bin", project: "gridfinity-bins", filament_g: 141.5, preview_iso_url: "https://x/4x3-top.png" };
const u1plate = { id: 178, file_name: "U1_VerticalPliers_Plus_5x1_30mm_8pct_lightning.gcode", title: "Vertical pliers holder + Gridfinity 5×1 bin (30 mm)", project: "gridfinity-plier-bin", filament_g: 140.37, preview_iso_url: "https://x/u1-plate.png" };

let rows = plierRows;
const catalogRows = () => rows;
const window = { PrinterReady: { plates: () => [] } };
const catalogMatch = eval(seg + "; catalogMatch");

/* The live P1P name has no extension. Unlisted, it must not borrow a plier bin. */
assert.equal(catalogMatch({ file: "Gridfinity_4x3_120mm_Bin_P1P_8pct_lightning" }), null, "unlisted Gridfinity bin must not match plier bin A");
assert.equal(catalogMatch({ file: "Gridfinity_5x2_100mm_Bin_P1P_lightning8" }), null);
assert.equal(catalogMatch({ file: "U1_VerticalPliers_Plus_5x1_30mm_8pct_lightning.gcode" }), null);

/* With its own catalog row, the exact file wins (extension ignored). */
rows = plierRows.concat([bin4x3, u1plate]);
const p1p = catalogMatch({ file: "Gridfinity_4x3_120mm_Bin_P1P_8pct_lightning" });
assert.equal(p1p.id, 177);
assert.equal(p1p.preview_iso_url, "https://x/4x3-top.png");
assert.equal(catalogMatch({ file: "Gridfinity_4x3_120mm_Bin_P1P_8pct_lightning.gcode.3mf" }).id, 177);
const u1 = catalogMatch({ file: "U1_VerticalPliers_Plus_5x1_30mm_8pct_lightning.gcode" });
assert.equal(u1.id, 178);
assert.equal(u1.preview_iso_url, "https://x/u1-plate.png");

/* A different unlisted Gridfinity bin must not borrow the 4x3 bin either. */
assert.equal(catalogMatch({ file: "Gridfinity_3x2_80mm_Bin_P1P_8pct_lightning" }), null);

/* Real plier bins still match themselves. */
assert.equal(catalogMatch({ file: "Gridfinity_plier_bin_A_10in_6p5in_P1P_lightning5" }).id, 72);
assert.equal(catalogMatch({ file: "Gridfinity_2x4_Vertical_3Plier_Bin_P1P_8pct_gyroid.gcode.3mf" }).id, 168);

console.log("match-v36 ok");
