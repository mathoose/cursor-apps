import assert from "node:assert";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

// No old recency text anywhere; version signals aligned
assert.ok(!html.includes("yday"), "no yday");
assert.ok(!html.includes("d ago"), "no Nd ago");
assert.ok(html.includes("build: habit-journal-v94"));
assert.ok(html.includes('"v94 · Dec 13, 2026"'));
assert.ok(html.includes("tile-ice-4"));
// v94: no yellow dots at all (grace or morning/night), no sun/moon replacement
assert.ok(!html.includes("tile-cold-dot"), "no grace dot");
assert.ok(!html.includes("tile-daily"), "no reminder dot");
assert.ok(!html.includes("🟡") && !html.includes("☀️") && !html.includes("🌙"), "no yellow/sun/moon markers");
// v94: meta label unclipped inside tile
assert.ok(html.includes(".tile-meta{bottom:3px;line-height:1.3"), "meta raised + line-height");
assert.ok(html.includes(".tile-meta-many{font-size:.38rem"), "many-emoji shrunk");
// v94: dock clearance exceeds Mark/Eraser + tabbar height (~120px modern)
assert.ok(html.includes("body.tab-today.has-mode-bar{padding-bottom:calc(132px"), "today dock clearance");
assert.ok(html.includes("body.has-mode-bar{padding-bottom:calc(140px"), "dock clearance");

// Extract pure helpers + tileMeta and run with stubs
const start = html.indexOf("function fireTier");
const end = html.indexOf("function todayTileInnerHtml");
assert.ok(start > 0 && end > start);
const src = html.slice(start, end);
const state = { cells: {} };
const cellKey = (id, y, m, d) =>
  id + "-" + y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
const getCellValue = (k) => (typeof state.cells[k] === "number" ? state.cells[k] : null);
const isCellFilled = (h, v) => (h.type === "yesno" ? v >= 1 : v > 0);
const isDayExcluded = () => false;
const { tileMetaForState, tileMeta } = new Function(
  "state", "cellKey", "getCellValue", "isCellFilled", "isDayExcluded",
  src + "; return { tileMetaForState, tileMeta };"
)(state, cellKey, getCellValue, isCellFilled, isDayExcluded);

// Fire tiers at boundaries 4/5/10/25/50
const fires = (n) => (tileMetaForState(true, n, 0).text.match(/🔥/g) || []).length;
assert.equal(tileMetaForState(true, 1, 0).text, "🔥 1d");
assert.equal(fires(4), 1); assert.equal(fires(5), 2); assert.equal(fires(9), 2);
assert.equal(fires(10), 3); assert.equal(fires(24), 3); assert.equal(fires(25), 4);
assert.equal(fires(49), 4); assert.equal(fires(50), 5);
assert.ok(tileMetaForState(true, 50, 0).text.endsWith(" 50d"));

// Cold: 1d grace = dot only; ice tiers 2/4/7/10; never = max ice
assert.equal(tileMetaForState(false, 0, 1).kind, "dot");
assert.equal(tileMetaForState(false, 0, 1).text, "");
const ices = (n) => (tileMetaForState(false, 0, n).text.match(/🧊/g) || []).length;
assert.equal(tileMetaForState(false, 0, 2).text, "🧊 2d");
assert.equal(ices(3), 1); assert.equal(ices(4), 2); assert.equal(ices(6), 2);
assert.equal(ices(7), 3); assert.equal(ices(9), 3); assert.equal(ices(10), 4);
assert.equal(ices(30), 4);
assert.equal(tileMetaForState(false, 0, null).text, "🧊🧊🧊🧊 —");

// tileMeta as of viewed date (screenshot shape: viewed Sat Dec 12)
const habit = { id: "push", type: "counter" };
state.cells = {
  "push-2026-12-10": 5, "push-2026-12-11": 5, "push-2026-12-12": 15,
  "push-2026-12-13": 99, // future log must not count for Dec 12 view
};
assert.equal(tileMeta(habit, 2026, 11, 12).text, "🔥 3d");
assert.equal(tileMeta(habit, 2026, 11, 13).text, "🔥 4d");
delete state.cells["push-2026-12-12"]; delete state.cells["push-2026-12-13"];
assert.equal(tileMeta(habit, 2026, 11, 12).kind, "dot"); // last log yesterday
assert.equal(tileMeta(habit, 2026, 11, 13).text, "🧊 2d");
assert.equal(tileMeta(habit, 2026, 11, 21).text, "🧊🧊🧊🧊 10d");
assert.equal(tileMeta({ id: "new", type: "counter" }, 2026, 11, 12).text, "🧊🧊🧊🧊 —");
// yesno X (0) is not a log
state.cells = { "smoke-2026-12-11": 0, "smoke-2026-12-08": 1 };
assert.equal(tileMeta({ id: "smoke", type: "yesno" }, 2026, 11, 12).text, "🧊🧊 4d");

// Layout math: 6-across tile at 390/320, many-emoji meta shrunk to fit
for (const w of [390, 320]) {
  const tile = (w - 24 - 5 * 3) / 6;
  const metaW = 5 * 6.4 - 4 * 2.5 + 18; // 5 emoji at .4rem, -2.5px spacing + " 50d"
  assert.ok(metaW < tile, `meta fits tile at ${w}: ${metaW} < ${tile}`);
}
console.log("habit-journal v94 smoke ok");
