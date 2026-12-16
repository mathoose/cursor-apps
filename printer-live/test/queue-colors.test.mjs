import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const C = require("../queue-colors.js");

assert.deepEqual(C.neededColors("PLA red #C12E1F 10 g, white #FFFFFF 1 g").map((c) => c.hex), ["#c12e1f", "#ffffff"]);
const loaded = C.loadedFromText("TVdrawer_plate_3_U1_PLA_0.2mm_T0white.gcode");
assert.equal(loaded[0].slot, "T0");
assert.equal(loaded[0].hex, "#ffffff");
assert.equal(C.mismatch([{ hex: "#ffffff" }], loaded).length, 0);
assert.equal(C.mismatch([{ hex: "#c12e1f" }], loaded).length, 1);
assert.equal(C.normHex("#abc"), "#aabbcc");
console.log("queue colors ok");
