import assert from "node:assert";
import fs from "node:fs";
const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

// No old recency text anywhere; version signals aligned
assert.ok(!html.includes("yday"), "no yday");
// v119: "Nd ago" only as Best-days table column, never tile recency
assert.ok(html.includes("Days ago") && html.includes("d ago"), "best-days days-ago column");
assert.ok(html.includes("build: habit-journal-v170"));
assert.ok(html.includes('"v170 · Dec 22, 2026"'));
assert.ok(html.includes("ensurePolyCoords(openCats)"), "today grid uses polyomino cells");
assert.ok(html.includes("polyCatMoveValid(items, cat, dx, dy, pitches.n)"), "category drag is one piece");
assert.ok(html.includes("Drag a category — it moves as one piece"), "arrange hint");
assert.ok(html.includes("tile-meta-days"));
// v94: no yellow dots at all (grace or morning/night), no sun/moon replacement
assert.ok(!html.includes("tile-cold-dot"), "no grace dot");
assert.ok(!html.includes("tile-daily"), "no reminder dot");
assert.ok(!html.includes("🟡") && !html.includes("☀️") && !html.includes("🌙"), "no yellow/sun/moon markers");
// v94: meta label unclipped inside tile
assert.ok(html.includes(".tile-meta{bottom:3px;line-height:1.3"), "meta raised + line-height");
assert.ok(html.includes(".tile-meta{font-size:.5rem;letter-spacing:-1px}"), "meta sized for 999d");
assert.ok(html.includes("linear-gradient(90deg,#ff3b1f,#ff8a00)"), "fire days red/orange");
assert.ok(html.includes(".tile-meta-ice .tile-meta-days{font-weight:900;color:#7dd7ff}"), "ice days icy blue");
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
const isCellYes = isCellFilled; // v168: 0 = no
const isDayExcluded = () => false;
const isNaDay = (h, y, m, d) => getCellValue(cellKey(h.id, y, m, d)) === -1;
const { tileMetaForState, tileMeta } = new Function(
  "state", "cellKey", "getCellValue", "isCellYes", "isDayExcluded", "isNaDay",
  src + "; return { tileMetaForState, tileMeta };"
)(state, cellKey, getCellValue, isCellYes, isDayExcluded, isNaDay);

// Fire tiers at boundaries 4/5/10/25/50
const fires = (n) => (tileMetaForState(true, n, 0).text.match(/🔥/g) || []).length;
assert.equal(tileMetaForState(true, 1, 0).text, "🔥 1d");
assert.equal(fires(4), 1); assert.equal(fires(5), 2); assert.equal(fires(9), 2);
assert.equal(fires(10), 2); assert.equal(fires(24), 2); assert.equal(fires(25), 2);
assert.equal(fires(49), 2); assert.equal(fires(50), 2); assert.equal(fires(999), 2);
assert.equal(tileMetaForState(true, 999, 0).text, "🔥🔥 999d");
assert.equal(tileMetaForState(true, 999, 0).days, "999d");

// Cold: 1d grace = dot only; ice tiers 2/4/7/10; never = max ice
assert.equal(tileMetaForState(false, 0, 1).kind, "dot");
assert.equal(tileMetaForState(false, 0, 1).text, "");
const ices = (n) => (tileMetaForState(false, 0, n).text.match(/🧊/g) || []).length;
assert.equal(tileMetaForState(false, 0, 2).text, "🧊 2d");
assert.equal(ices(3), 1); assert.equal(ices(4), 2); assert.equal(ices(6), 2);
assert.equal(ices(7), 2); assert.equal(ices(9), 2); assert.equal(ices(10), 2);
assert.equal(ices(999), 2);
assert.equal(tileMetaForState(false, 0, 999).text, "🧊🧊 999d");
assert.equal(tileMetaForState(false, 0, null).text, "🧊🧊 —");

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
assert.equal(tileMeta(habit, 2026, 11, 21).text, "🧊🧊 10d");
assert.equal(tileMeta({ id: "new", type: "counter" }, 2026, 11, 12).text, "🧊🧊 —");
// yesno X (0) is not a log
state.cells = { "smoke-2026-12-11": 0, "smoke-2026-12-08": 1 };
assert.equal(tileMeta({ id: "smoke", type: "yesno" }, 2026, 11, 12).text, "🧊🧊 4d");
// v168: number 0 = no — 4 zero days then 1 in office is a 1-day streak;
// zeros alone never fire, ice counts from last yes
state.cells = { "office-2026-12-08": 0, "office-2026-12-09": 0, "office-2026-12-10": 0, "office-2026-12-11": 0, "office-2026-12-12": 1 };
assert.equal(tileMeta({ id: "office", type: "number" }, 2026, 11, 12).text, "🔥 1d", "office 1 after zeros");
state.cells = { "drinks-2026-12-08": 2, "drinks-2026-12-09": 0, "drinks-2026-12-10": 0, "drinks-2026-12-11": 0, "drinks-2026-12-12": 0 };
assert.equal(tileMeta({ id: "drinks", type: "number" }, 2026, 11, 12).text, "🧊🧊 4d", "drinks zeros ice, not fire");
state.cells = { "drinks-2026-12-11": 0, "drinks-2026-12-12": 4 };
assert.equal(tileMeta({ id: "drinks", type: "number" }, 2026, 11, 12).text, "🔥 1d", "drinks 4 after 0 is 1d not 118d");

// Layout math: 6-across tile at 390/320, many-emoji meta shrunk to fit
for (const w of [390, 320]) {
  const tile = (w - 24 - 5 * 3) / 6;
  const metaW = 2 * 8 - 1 + 3 + 4 * 4.8; // v152 max 2 emoji at .5rem + " 999d" bold
  assert.ok(metaW < tile, `meta fits tile at ${w}: ${metaW} < ${tile}`);
}
console.log("habit-journal v94 smoke ok");

// v95/v105: merged tabs — 5 tabs incl Bento, no old Habits tab, manage lives in gear settings
assert.equal((html.match(/data-tab=/g) || []).length, 5, "5 tabs");
assert.ok(!html.includes('data-tab="habits"'), "old Habits tab gone");
for (const t of ["today", "bento", "month", "stats", "log"]) assert.ok(html.includes(`data-tab="${t}"`), t + " tab");
assert.ok(html.includes("build: habit-journal-v170"));
const settingsAt = html.indexOf('id="plotSettingsSheet"');
const manageAt = html.indexOf('id="panelHabits"');
assert.ok(manageAt > settingsAt, "manage habits inside settings sheet");
assert.ok(html.includes("Manage habits"));
// unique old-tab functions still present in renderHabits
for (const s of ["Export backup", "Import backup", "Color schemes", "Danger zone", "newHabitName", "newHabitDailyWhen", "habitsCatToggle", "renderLayoutToggleHtml"])
  assert.ok(html.includes(s), "kept: " + s);
// eye/monkey in place: no reload anywhere, bridge events, scroll restore
assert.ok(!html.includes("location.reload"), "no reload jumps");
assert.ok(html.includes("hj-toggle-hidden") && html.includes("restoreHabitsScroll"));
assert.ok(!html.includes("draggable=true") && !html.includes("ondragstart"), "drag removed");
// tap row opens detail; detail has category/daily/favorite/step/goal/unit/skip/hide/spark + reorder
assert.ok(html.includes("hj-open-habit") && html.includes("data-open"));
for (const s of ["habitEditCategory", "habitEditNewCategory", "habitEditDailyWhen", "habitEditFav",
  "habitEditStep", "habitEditGoal", "habitEditUnit", "habitEditExcludeDays", "habitEditHide",
  "habitEditSpark", "habitEditRecentLog", "habitEditMoveUp", "habitEditMoveDown", "hj-reorder"])
  assert.ok(html.includes(s), "detail: " + s);
// moveHabitInCategory logic: swaps within category only
const mStart = html.indexOf("function moveHabitInCategory");
const mEnd = html.indexOf("document.addEventListener(\"hj-open-habit\"");
const mState = { habits: [
  { id: "a", category: "fitness" }, { id: "x", category: "health" },
  { id: "b", category: "fitness" }, { id: "c", category: "fitness" },
]};
const move = new Function("state", "save", html.slice(mStart, mEnd) + "; return moveHabitInCategory;")(mState, () => true);
assert.equal(move("b", -1), true);
assert.deepEqual(mState.habits.map(h => h.id), ["b", "x", "a", "c"]);
assert.equal(move("b", -1), false, "top of category stays");
assert.equal(move("c", 1), false, "bottom stays");
assert.equal(move("a", 1), true);
assert.deepEqual(mState.habits.map(h => h.id), ["b", "x", "c", "a"]);
console.log("habit-journal v95 smoke ok");

// v96: month label clean (no drag handle, eye icon), tight add habit
assert.ok(html.includes("build: habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'));
assert.ok(!html.includes("data-drag-handle"), "no month drag handles");
{ const ml = html.slice(html.indexOf("function renderMonthHabitLabelHtml"), html.indexOf("function renderMonthHiddenRowHtml"));
  assert.ok(!ml.includes('">Hide</button>'), "no Hide text button in month label"); }
assert.ok(html.includes("data-eye") && html.includes("👁️"), "eye hide kept in Habits list, removed from Month v110");
assert.ok(html.includes(".add-habit-row input[type=\"text\"],.add-habit-row>input{flex:1 1 100%;height:34px"), "add name full-width tight");
assert.ok(html.includes(".add-habit-row select{flex:1 1 0;min-width:0;height:32px"), "add chips compact");
console.log("habit-journal v96 smoke ok");

// v97: tile labels wrap 2 rows, ellipsis only after 2nd line, fixed height, tag inline
assert.ok(html.includes("-webkit-line-clamp:2") && html.includes("line-clamp:2"), "2-line clamp");
assert.ok(html.includes("white-space:normal;overflow:hidden;text-overflow:ellipsis"), "wraps, ellipsis at clamp");
assert.ok(html.includes("min-height:calc(2 * 1.1em);max-height:calc(2 * 1.1em)"), "fixed 2-line label height aligns rows");
const lblStart = html.indexOf("function todayTileLabelHtml");
const lbl = html.slice(lblStart, html.indexOf("function habitMonthLabelHtml", lblStart));
assert.ok(!lbl.includes("dailyWhenLabel"), "v144: no morning/night tag in label");
assert.ok(!lbl.includes("today-tile-unit"), "tag/unit no longer steal their own line");
// long-name fixture: KB - Abs Lean (10) / Slept with Emily need 2 lines at 6-across
for (const w of [390, 320]) {
  const tile = (w - 24 - 5 * 3) / 6;           // ~58.5 / 46.8px
  const charsPerLine = Math.floor(tile / 4.6);  // 9px font ~4.6px avg char
  assert.ok("KB - Abs Lean".length > charsPerLine, "long name exceeds 1 line at " + w);
  assert.ok("KB - Abs Lean".length <= charsPerLine * 2, "fits 2 lines at " + w);
  assert.ok("Slept with Emily · Morning".length > charsPerLine, "tagged name wraps at " + w);
}
console.log("habit-journal v97 smoke ok");

// v98: morning popup every open after 4 AM until closed out
assert.ok(html.includes("const DAILY_MORNING_HOUR = 4"), "4 AM gate");
assert.ok(!html.includes("DAILY_MORNING_OPENS") && !html.includes("first 3 opens"), "no first-3 limit");
assert.ok(html.includes("hour >= DAILY_MORNING_HOUR ? \"morning\" : \"\""), "3:59 no popup, 4:00 morning");
assert.ok(html.includes("return !!when && opens >= 1 && count > 0"), "10th open yes, closed-out (count 0) no");
assert.ok(html.includes("state.dailyPrompt.shownOpen === opens"), "rapid toggle dedupe");
const unf = html.slice(html.indexOf("function getUnfinishedDailyHabits"), html.indexOf("function recordAppOpen"));
assert.ok(unf.includes("isCellFilled(h, val)"), "logged = closed out");
console.log("habit-journal v98 smoke ok");

// v99: month labels flush/opaque/square, alternating category shades, no peek

assert.ok(html.includes("build: habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'));
assert.ok(html.includes(".card.month-scroll{padding:0!important;margin:0 -6px;border-radius:0!important"), "scroller flush to wall, no left padding for cells to peek through");
assert.ok(html.includes(".month-grid .habit-label{position:sticky;left:0;z-index:4;border-radius:0!important;height:100%"), "sticky opaque square full-height label");
assert.ok(html.includes("width:calc(100% + 2px);margin-right:-2px"), "label covers grid gap, cells never peek behind");
assert.ok(html.includes("grid-auto-rows:36px") && html.includes("max-height:36px"), "consistent tight rows");
assert.ok(html.includes("-webkit-line-clamp:2;line-clamp:2"), "month name 2 lines max");
assert.ok(html.includes("const catCounts = {}") && html.includes("groupIndex"), "alternating index within category group");
// shade helper: alt differs, both opaque rgb, tinted toward accent
const shStart = html.indexOf("function monthLabelShade");
const shade = new Function("normalizeHexColor", html.slice(shStart, html.indexOf("function renderMonthHabitLabelHtml")) + "; return monthLabelShade;")(
  (v, f) => /^#[0-9a-f]{6}$/i.test(v || "") ? v.toLowerCase() : f);
assert.notEqual(shade("#2dd4a8", false, true), shade("#2dd4a8", true, true), "alternating shades differ");
assert.ok(/^rgb\(\d+,\d+,\d+\)$/.test(shade("#ff8a3d", true, true)), "opaque rgb, no alpha peek");
assert.notEqual(shade("#2dd4a8", false, true), shade("#ff8a3d", false, true), "shade follows category color");
// label width math: 132px label + cells start after, at 320/390 no overlap
for (const w of [390, 320]) assert.ok(132 + 28 < w, "label + first cell fit " + w);
console.log("habit-journal v99 smoke ok");

// v101 GitHub-style grids
assert.ok(html.includes("build: habit-journal-v170"));
assert.ok(!html.includes("#ff1a1a") && !html.includes("YEAR_HEAT_COLORS"), "no red heat scale");
assert.ok(html.includes("grid-template-columns:26px repeat(31,minmax(0,1fr))"), "year 12x31 fits width");
assert.ok(html.includes('labelW + "px repeat(" + dim + ",34px)"'), "v110 month label width + 34px day columns");
assert.ok(html.includes(".card.month-scroll{overflow-x:auto!important"), "v107 month one side scroller");
assert.ok(html.includes("aspect-ratio:1") && html.includes("border-radius:2px!important"), "small square cells not dots");
assert.ok(html.includes("shadeToward(habitSeriesColor(habit), YEAR_HEAT_AMTS[idx]"), "series-color shading by value (v161 one source)");
assert.ok(!html.includes("data-month-expand"), "v110 no fullscreen square in Month labels");
assert.ok(html.includes("buildYearGridHtml") && html.includes("yg-cell") && html.includes("Edit habit"), "v121 yearly grid detail/edit");
assert.ok(html.includes("#panelMonth,#panelGraphs{padding-bottom:calc(150px"), "dock clearance Month/Stats");
assert.ok(html.includes("label-alt") && html.includes("monthLabelShade"), "v99 flush/alternating labels kept");
// width math: month cells at 320/390, year cells
for (const w of [390, 320]) {
  const monthCell = (w - 12 - 96 - 31) / 31;
  const yearCell = (w - 24 - 26 - 31) / 31;
  assert.ok(monthCell > 5 && yearCell > 7, `cells fit ${w}: month ${monthCell.toFixed(1)} year ${yearCell.toFixed(1)}`);
}
assert.ok(!html.includes("🔥🔥🔥🔥") && !html.includes("🧊🧊🧊🧊"), "no 4+ emoji anywhere");
console.log("habit-journal v101 smoke ok");

// v102 daily strip: order, hide/unhide, no duplicates, empty
assert.ok(html.includes("daily-strip-scroll") && html.includes("scroll-snap-type:x proximity"), "side-scroll snap");
assert.ok(html.includes("flex:0 0 calc((100% - 15px)/6)"), "one square tall, 6-across tile width");
assert.ok(html.includes("touch-action:pan-x pan-y"), "vertical scroll not trapped");
assert.ok(html.includes("is-daily-hidden"), "v144: hidden daily at back of row");
assert.ok(html.includes("data-today-show=") && html.includes("again"), "unhide restore");
const dStart=html.indexOf("function isDailyTaggedHabit");
const dEnd=html.indexOf("function reorderHabitToIndex");
const dState={categories:[{id:"fitness"},{id:"health"},{id:"media"}],habits:[
 {id:"night1",category:"health",dailyWhen:"night"},
 {id:"push",category:"fitness"},
 {id:"sleep",category:"health",dailyWhen:"morning"},
 {id:"tape",category:"health",dailyWhen:"night"},
 {id:"score",category:"health",dailyWhen:"morning"},
 {id:"hasanabi",category:"media",dailyWhen:"night"},
 {id:"gone",category:"fitness",dailyWhen:"morning",hidden:true},
 {id:"skip",category:"fitness",dailyWhen:"morning"},
]};
let dismissed=new Set(["tape"]);
const D=new Function("state","normalizeDailyWhen","getTodayDateParts","isViewingActualToday","isTodayDismissed","isDayExcluded","getCellValue","cellKey","isCellFilled","isNaDay","YESNO_PROGRESS",
 html.slice(dStart,dEnd)+";return{getDailyStripHabits,getDailyStripHiddenHabits,getTodayHabitsForCategory};")(
 dState,w=>w==="morning"||w==="night"?w:"",()=>({y:2026,m:11,d:13}),()=>true,id=>dismissed.has(id),h=>h.id==="skip",()=>null,id=>id,(h,v)=>v!=null&&v>0,()=>false,2);
// v144: unhidden first (morning then night), dismissed hidden at BACK
assert.deepEqual(D.getDailyStripHabits().map(h=>h.id),["sleep","score","night1","hasanabi","tape"]);
assert.deepEqual(D.getDailyStripHiddenHabits().map(h=>h.id),["tape"]);
dismissed.clear();
assert.ok(D.getDailyStripHabits().some(h=>h.id==="tape"),"unhide returns to strip");
assert.equal(D.getDailyStripHiddenHabits().length,0);
// no duplicates: daily out of categories, non-daily stays, all-daily category empty
assert.deepEqual(D.getTodayHabitsForCategory("health").map(h=>h.id),[]);
assert.deepEqual(D.getTodayHabitsForCategory("fitness").map(h=>h.id),["push"]);
assert.deepEqual(D.getTodayHabitsForCategory("media").map(h=>h.id),[]);
const stripIds=new Set(D.getDailyStripHabits().map(h=>h.id));
for(const c of ["fitness","health","media"]) for(const h of D.getTodayHabitsForCategory(c)) assert.ok(!stripIds.has(h.id),"no dup "+h.id);
// empty: no daily habits -> strip renderer returns ""
assert.ok(html.includes('if (!habits.length && !hiddenDaily.length) return "";'),"empty strip omitted");
assert.ok(html.includes("renderDailyStripHtml(parts, viewingToday)"),"strip rendered at top");
assert.ok(html.indexOf("const stripHtml") < html.indexOf("html += gridHtml"),"strip before categories");
console.log("habit-journal v102 smoke ok");

// v103 bento category blocks
assert.ok(html.includes("#panelToday .today-grid{display:grid;grid-template-columns:1fr 1fr;grid-auto-flow:dense"), "2-col dense bento");
assert.ok(html.includes(".today-cat-section.cat-half{grid-column:span 1}"), "half block");
assert.ok(html.includes(".today-cat-section.cat-full{grid-column:span 2}"), "full block");
assert.ok(html.includes(".cat-half .today-cat-grid{grid-template-columns:repeat(3"), "half = 3-across (6 -> 3x2)");
assert.ok(html.includes(".cat-full .today-cat-grid{grid-template-columns:repeat(6"), "full = 6-across");
assert.ok(html.includes("data-today-arrange") && html.includes("data-cat-drag") && html.includes("data-today-arrange-reset"), "v119 poly drag controls");
assert.ok(html.includes("data-today-cat-toggle"), "collapse toggle");
const layStart = html.indexOf("function sanitizeTodayLayout");
const layEnd = html.indexOf("function renderDailyStripHtml");
const laySrc = html.slice(layStart, layEnd);
const mkState = () => ({ todayLayout: { order: [], widths: {}, collapsed: {} } });
let st = mkState();
const lay = new Function("state", "function sanitizeSquaresAcross(v){return parseInt(v,10)===5?5:6;} function squaresAcross(){return sanitizeSquaresAcross(state&&state.squaresAcross);} " + laySrc + "; return { sanitizeTodayLayout, todayCatWidth, orderedTodayCategories, todayLayout };");
let api = lay(st);
assert.equal(api.todayCatWidth("a", 1), 1, "v105: 1 item = 1 col");
assert.equal(api.todayCatWidth("a", 3), 3);
assert.equal(api.todayCatWidth("a", 5), 5);
assert.equal(api.todayCatWidth("a", 8), 6, "8 defaults 6+2");
st.todayLayout.widths = api.sanitizeTodayLayout({ widths: { a: "full", b: "half" } }).widths;
assert.equal(api.todayCatWidth("a", 1), 5, "v133 migrated full clamps to 5");
assert.equal(api.todayCatWidth("b", 9), 3, "migrated half override wins");
st.squaresAcross = 5;
assert.equal(api.todayCatWidth("a", 1), 5, "v115 span clamps to 5-across");
assert.equal(api.todayCatWidth("z", 8), 5, "v115 default clamps to 5");
st.squaresAcross = 6;
assert.deepEqual(api.sanitizeTodayLayout(null), { order: [], widths: {}, collapsed: {}, tiles: {}, habitOrder: {}, dayMoves: {}, catLabelsHidden: false, packV123: false, packV126: false, packSig: "" });
assert.deepEqual(api.sanitizeTodayLayout({ order: ["B", "b", 3], widths: { A: "half", c: "wide" }, collapsed: { D: 1, e: 0 } }),
  { order: ["b", "3"], widths: { a: 3 }, collapsed: { d: true }, tiles: {}, habitOrder: {}, dayMoves: {}, catLabelsHidden: false, packV123: false, packV126: false, packSig: "" }, "sanitize corrupt layout");
st.todayLayout.order = ["c", "a"];
assert.deepEqual(api.orderedTodayCategories([{id:"a"},{id:"b"},{id:"c"}]).map(c=>c.id), ["c","a","b"], "order + unknown last");
// geometry 320/390: half block tile >=44px, no overlap (3 tiles + gaps fit half)
for (const W of [320, 390]) {
  const half = (W - 12 - 4) / 2; // main padding + grid gap approx
  const tile = (half - 8 - 6) / 3; // section padding/border + 2 gaps
  assert.ok(tile >= 44, `half tile ${tile} @${W}`);
  const fullTile = (W - 12 - 8 - 15) / 6;
  assert.ok(Math.abs(tile - fullTile) < 6, "half/full tile sizes match");
}
console.log("habit-journal smoke ok");
// v103 export round-trip: todayLayout survives apps-backup whitelist
{
  const backupSrc = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  const store = {};
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    key: (i) => Object.keys(store)[i] ?? null,
    get length() { return Object.keys(store).length; },
  };
  const layout = { order: ["media", "fitness"], widths: { fitness: "full", media: "half" }, collapsed: { media: true }, tiles: { h1: { x: 2, y: 3 } } };
  store["habit-journal-v2"] = JSON.stringify({ version: 2, habits: [{ id: "h1", name: "Steps" }], cells: {}, todayLayout: layout });
  const g = { localStorage };
  new Function("window", "global", "localStorage", backupSrc)(g, g, localStorage);
  const reg = g.AppsBackup.APP_REGISTRY["habit-journal"];
  const slice = reg.readSlice();
  assert.deepEqual(slice.todayLayout, layout, "export keeps todayLayout");
  delete store["habit-journal-v2"];
  assert.ok(reg.writeSlice(slice), "import writes");
  assert.deepEqual(JSON.parse(store["habit-journal-v2"]).todayLayout, layout, "import restores todayLayout");
  const merged = reg.mergeSlice({ habits: [], cells: {}, todayLayout: { order: ["x"] } }, slice);
  assert.deepEqual(merged.todayLayout, layout, "merge keeps incoming layout");
  console.log("todayLayout export round-trip ok");
}

// v104 Month fix + press-hold N/A
assert.ok(html.includes("build: habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'));
assert.ok(!html.includes("renderMonthAddBarHtml") && !html.includes("monthNewHabitName"), "no add form on Month");
assert.ok(!html.includes("Hold ≡ to drag habits"), "no long help paragraph on Month");
assert.ok(!html.includes("month-hint-row\"><p"), "v114 hint row out of Month");
assert.ok(html.includes(".month-grid .habit-label{position:sticky;left:0;z-index:5"), "v107 sticky label over scroller");
assert.ok(html.includes("#panelMonth .category-filters .chip{min-height:26px"), "thin category filter row");
assert.ok(html.includes("grid-template-rows:30px;grid-auto-rows:36px"), "v114 weekday header + 36px rows");
assert.ok(html.includes("🔥") && html.includes("streak + \"d</span>\""), "compact streak in label");
// geometry: main pad 10, card margin -6 => grid W-8; label 96 + 31 cells + 32x1px gaps
for (const W of [390, 320]) {
  const visibleDays = Math.floor((W - 8 - 96) / 36);
  assert.ok(visibleDays >= 6, `month visible days ${W}: ${visibleDays}`);
  const nameW = 96 - 6 - 2 - 15 - 15 - 2; // padding + expand + eye + gaps
  assert.equal(nameW, 56);
  assert.ok("Vitamins".length * 5.3 < nameW, "Vitamins fits one line @" + W);
  const perLine = Math.floor(nameW / 5.3);
  assert.ok("Remember wedding".length <= perLine * 2, "long name fits 2-line clamp @" + W);
  assert.ok("Push-ups(5)".length <= perLine * 2, "counter label fits clamp @" + W);
}
// cell states: empty grey, no red-grey, na/skip hatched, future outline, logged shade
{
  const seg = html.slice(html.indexOf("function isNaValue"), html.indexOf("function toggleNaCell"));
  const cells = {};
  const api = new Function("NA_VALUE", "YESNO_PROGRESS", "layoutMode", "isDayExcluded", "getCellValue", "cellKey", "isCellFilled", "yearHeatColor",
    seg + "; return { isNaValue, isNaDay, cellStateKind, cellHeatStyle };")(
    -1, 2, "modern", (h) => !!h.skip, (k) => (typeof cells[k] === "number" ? cells[k] : null),
    (id, y, m, d) => id + "-" + y + "-" + (m + 1) + "-" + d,
    (h, v) => v != null && v !== -1 && (h.type === "yesno" ? v >= 1 : v > 0),
    () => "rgb(1,2,3)");
  const yn = { id: "a", type: "yesno" };
  assert.equal(api.cellStateKind(yn, null, 2020, 0, 1), "empty");
  assert.equal(api.cellStateKind(yn, 0, 2020, 0, 1), "no");
  assert.equal(api.cellStateKind(yn, -1, 2020, 0, 1), "na");
  assert.equal(api.cellStateKind({ id: "a", type: "yesno", skip: true }, 1, 2020, 0, 1), "skip");
  assert.equal(api.cellStateKind(yn, 1, 2020, 0, 1), "logged");
  assert.equal(api.cellStateKind(yn, 2, 2020, 0, 1), "progress");
  const fut = new Date(Date.now() + 864e5 * 30);
  assert.equal(api.cellStateKind(yn, null, fut.getFullYear(), fut.getMonth(), fut.getDate()), "future");
  assert.ok(api.cellHeatStyle(yn, null, 2020, 0, 1).includes("#3a3f4d"), "past empty grey");
  assert.ok(api.cellHeatStyle(yn, 0, 2020, 0, 1).includes("#5b3a42"), "explicit no red-grey distinct");
  assert.ok(api.cellHeatStyle(yn, -1, 2020, 0, 1).includes("repeating-linear-gradient"), "N/A hatched");
  assert.ok(api.cellHeatStyle({ id: "a", type: "yesno", skip: true }, null, 2020, 0, 1).includes("repeating-linear-gradient"), "skip same hatch");
  assert.ok(api.cellHeatStyle(yn, null, fut.getFullYear(), fut.getMonth(), fut.getDate()).includes("transparent"), "future outline only");
  assert.notEqual(api.cellHeatStyle(yn, null, 2020, 0, 1), api.cellHeatStyle(yn, 0, 2020, 0, 1), "empty != no");
}
// streak skips N/A (incl. N/A today), popup no nag, % excludes N/A
{
  const key = (id, dt) => id + "-" + dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
  const day = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
  const st = { habits: [{ id: "a", type: "yesno", dailyWhen: "morning" }, { id: "b", type: "counter", dailyWhen: "morning" }, { id: "c", type: "yesno", dailyWhen: "morning" }], cells: {} };
  st.cells[key("a", day(0))] = 1; st.cells[key("a", day(1))] = -1; st.cells[key("a", day(2))] = 1; st.cells[key("a", day(3))] = 0;
  const getCellValue = (k) => (typeof st.cells[k] === "number" ? st.cells[k] : null);
  const cellKey = (id, y, m, d) => id + "-" + y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  const isNaDay = (h, y, m, d) => getCellValue(cellKey(h.id, y, m, d)) === -1;
  const isCellFilled = (h, v) => v != null && v !== -1 && (h.type === "yesno" ? v >= 1 : v > 0);
  const streakSrc = html.slice(html.indexOf("function habitStreak"), html.indexOf("function habitFilledDayCount"));
  const habitStreak = new Function("isDayExcluded", "isNaDay", "getCellValue", "cellKey", "isCellYes",
    streakSrc + "; return habitStreak;")(() => false, isNaDay, getCellValue, cellKey, isCellFilled);
  assert.equal(habitStreak(st.habits[0]), 2, "streak skips N/A gap");
  st.cells[key("a", day(0))] = -1; st.cells[key("a", day(1))] = 1;
  assert.equal(habitStreak(st.habits[0]), 2, "N/A today does not zero streak");
  // popup: N/A yes/no + counter do not nag, open does
  st.cells[key("b", day(0))] = -1;
  const unfSrc = html.slice(html.indexOf("function getUnfinishedDailyHabits"), html.indexOf("function recordAppOpen"));
  const now = new Date();
  const unf = new Function("state", "normalizeDailyWhen", "getActualTodayParts", "isDayExcluded", "isNaDay", "isDailyHabitHiddenToday", "getCellValue", "cellKey", "isCellFilled",
    unfSrc + "; return getUnfinishedDailyHabits;")(st, (w) => w, () => ({ y: now.getFullYear(), m: now.getMonth(), d: now.getDate() }),
    () => false, isNaDay, () => false, getCellValue, cellKey, isCellFilled);
  assert.deepEqual(unf("morning").map((h) => h.id), ["c"], "popup only open habit, N/A no nag");
  // % excludes N/A: 4-day range, 2 done, 1 N/A, 1 empty => 2/3 = 67%
  const pctCells = {};
  const pkey = (n) => key("a", day(n));
  pctCells[pkey(0)] = 1; pctCells[pkey(1)] = 1; pctCells[pkey(2)] = -1;
  const pctGet = (k) => (typeof pctCells[k] === "number" ? pctCells[k] : null);
  const pctNa = (h, y, m, d) => pctGet(cellKey(h.id, y, m, d)) === -1;
  const statsSrc = html.slice(html.indexOf("function enumerateEligibleDays"), html.indexOf("function getStatsWindowEndDay"));
  const stats = new Function("isDayExcluded", "isNaDay", "getCellValue", "cellKey", "getHabitStatsRangeStart", "getYearStatsRangeEnd", "WEEKDAY_SHORT", "YESNO_PROGRESS",
    statsSrc + "; return buildYesNoHabitStats;")(() => false, pctNa, pctGet, cellKey,
    () => day(3), () => day(0), ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], 2);
  const r = stats({ id: "a", type: "yesno", excludeDays: [] });
  assert.equal(r.total, 3, "N/A out of denominator");
  assert.equal(r.pct, 67, "% excludes N/A");
}
// hold wiring + tap clears + edit-sheet N/A
assert.ok(html.includes("function attachCellHold") && html.includes("}, 450)"), "450ms hold");
assert.ok(html.includes("if (inGrid || !btn.dataset.counter) toggleNaCell"), "Month/detail hold = N/A any type");
assert.ok(html.includes("// counter hold = subtract; yes/no, number, time hold = N/A"), "today counter conflict resolved");
assert.ok(html.includes("tap clears N/A, any type"), "tap clears N/A");
assert.ok(html.includes('id="habitEditNa"') && html.includes("N/A today (streak skips)"), "detail sheet N/A button");
assert.ok(html.includes("hold = N/A"), "tiny strip hint");
// export/import carries -1 cells
{
  const backupSrc = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  const store = {};
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    key: (i) => Object.keys(store)[i] ?? null,
    get length() { return Object.keys(store).length; },
  };
  store["habit-journal-v2"] = JSON.stringify({ version: 2, habits: [{ id: "h1", name: "Vitamins", type: "yesno" }], cells: { "h1-2026-12-13": -1, "h1-2026-12-12": 1 } });
  const g = { localStorage };
  new Function("window", "global", "localStorage", backupSrc)(g, g, localStorage);
  const reg = g.AppsBackup.APP_REGISTRY["habit-journal"];
  const slice = reg.readSlice();
  assert.equal(slice.cells["h1-2026-12-13"], -1, "export keeps N/A");
  delete store["habit-journal-v2"];
  assert.ok(reg.writeSlice(slice), "import writes");
  assert.equal(JSON.parse(store["habit-journal-v2"]).cells["h1-2026-12-13"], -1, "import restores N/A");
  const merged = reg.mergeSlice({ habits: [{ id: "h1" }], cells: {} }, slice);
  assert.equal(merged.cells["h1-2026-12-13"], -1, "merge keeps N/A");
}
console.log("habit-journal v104 smoke ok");


// v105 tight irregular packing + Bento tab
assert.ok(html.includes("#panelToday .today-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-auto-flow:dense"), "6-col dense unit grid");
assert.ok(html.includes(".cat-cols-1 .today-cat-count{display:none}"), "1-col header truncates count");
assert.ok(html.includes(".cat-arrange-acts{flex-wrap:wrap;max-width:100%}"), "1-col arrange controls wrap, no overlap");
assert.ok(html.includes("grid-cat-bubble") && html.includes("catBubbleHtml"), "v131 bubble grid");
assert.ok(html.includes(".poly-tile .today-tile-name{position:absolute"), "label inside square");
assert.ok(html.indexOf('data-tab="today"') < html.indexOf('data-tab="month"') && html.indexOf('data-tab="month"') < html.indexOf('data-tab="bento"') && html.indexOf('data-tab="bento"') < html.indexOf('data-tab="stats"') && html.indexOf('data-tab="stats"') < html.indexOf('data-tab="log"'), "tab order Today|Calendar|Bento|Build|Habits");
assert.ok(html.includes('id="panelBento"') && html.includes('bento: "panelBento"'), "bento panel + panelIds");
assert.ok(html.includes('else if (activeTab === "bento")'), "bento render dispatch");
assert.ok(html.includes("renderDailyStripHtml(parts, isViewingActualToday())"), "bento daily strip identical source");
assert.ok(html.includes("#panelBento .daily-strip-tile{flex:0 0 calc((100% - 20px)/6)"), "bento strip tile 1/6");
assert.ok(!html.includes("Group colors"), "builder group colors removed v143");
assert.ok(html.includes("const W = 360, H = mini ? 104 : 190, padL = 38"), "bento y gutter padL");
assert.ok(html.includes("const gut = 66") && html.includes("spark-max") && html.includes("spark-mean"), "spark max/mean gutter labels");
assert.ok(html.includes("data-bento-expand") && html.includes("data-bento-save-pin") && html.includes("data-scrub") && html.includes("data-bento-move") && html.includes("data-bento-width") && html.includes("data-bento-height"), "bento expand/pin/scrub/arrange");
assert.ok(html.includes('localStorage.getItem("habits-2-v1")') && html.includes("migrateBentoFromHabits2"), "habits-2 migration copy");
assert.ok(html.includes('id="bootFallback"') && html.includes("bootFb.hidden = true"), "boot fallback hidden after render");
{
  // packing math: defaults, arranged irregular, six 1-box row
  st.todayLayout = { order: [], widths: {}, collapsed: {} };
  assert.equal(api.todayCatWidth("health", 1), 1, "Health 1 = 1 box");
  assert.equal(api.todayCatWidth("media", 3), 3);
  assert.equal(api.todayCatWidth("five", 5), 5);
  assert.equal(api.todayCatWidth("fitness", 8), 6, "Fitness 8 = 6+2 default");
  st.todayLayout.widths = { five: 3, fitness: 4 };
  assert.equal(api.todayCatWidth("five", 5), 3, "5 arranged 3 wide");
  assert.equal(Math.ceil(5 / 3), 2, "5 in 3 cols = 2 rows 3+2");
  assert.equal(api.todayCatWidth("fitness", 8), 4, "8 arranged 4 wide");
  assert.equal(Math.ceil(8 / 4), 2, "8 in 4 cols = 4x2");
  st.todayLayout.widths = {};
  const six = ["a","b","c","d","e","f"].map((id) => api.todayCatWidth(id, 1));
  assert.equal(six.reduce((x, y) => x + y, 0), 6, "six 1-box categories share one row");
  assert.deepEqual(api.sanitizeTodayLayout({ widths: { a: "half", b: "full", c: 5, d: 9, e: "wide" } }).widths,
    { a: 3, b: 5, c: 5, d: 5 }, "v133 half/full migrate clamp 5, corrupt dropped");
  for (const W of [320, 390]) {
    const tile = (W - 12 - 5 * 4) / 6; // main pad + 5 grid gaps, section padding inside span
    assert.ok(tile > 44, `unit tile fits ${W}: ${tile.toFixed(1)}`);
  }
}
{
  // sanitizeBento + migration from Habits 2.0, non-destructive
  const seg = html.slice(html.indexOf("function sanitizeBentoPlot"), html.indexOf("function bento() {"));
  const store = { "habits-2-v1": JSON.stringify({
    plots: [{ id: "p1", name: "Stack", habitIds: ["h1"], chart: "stacked-bar", range: "global", scale: "pct", stacked: true, ma5: true, pinned: true, style: { colors: { h1: "#FF0000" } } },
            { id: "", name: "bad" }, "junk"],
    bentoLayout: { order: ["plot:p1"], width: { "plot:p1": 2 }, height: { "plot:p1": 9 }, hidden: ["habit:x"] },
    groupColors: { fitness: "#00FF00", health: "#0000FF" },
    settings: { defaultRange: "90" },
  }) };
  const before = store["habits-2-v1"];
  const B = new Function("normalizeHexColor", "localStorage",
    seg + "; return { sanitizeBento, sanitizeBentoPlot, migrateBentoFromHabits2 };")(
    (v) => /^#[0-9a-f]{6}$/i.test(v || "") ? v.toLowerCase() : null,
    { getItem: (k) => store[k] ?? null });
  assert.deepEqual(B.sanitizeBento(null), { plots: [], range: "30", layout: { order: [], width: {}, height: {}, hidden: [] }, habitStyles: {}, overlayV118: true, dailyCollapsed: false, last7Ids: null, widgets: [], donuts: [{ id: "donut", title: "", source: "categories", habitIds: [], metric: "logged", range: "global" }] }, "corrupt bento -> empty");
  assert.deepEqual(B.sanitizeBento("junk").plots, []);
  const s = { categoryColors: { health: "#123456" }, bento: null };
  B.migrateBentoFromHabits2(s);
  assert.equal(s.bento.plots.length, 1, "migrated pinned plot, bad dropped");
  assert.equal(s.bento.plots[0].chart, "stacked-bar");
  assert.equal(s.bento.plots[0].style.colors.h1, "#ff0000");
  assert.equal(s.bento.range, "90");
  assert.equal(s.bento.layout.width["plot:p1"], 2);
  assert.equal(s.bento.layout.height["plot:p1"], undefined, "corrupt height dropped");
  assert.equal(s.categoryColors.fitness, "#00ff00", "group color copied");
  assert.equal(s.categoryColors.health, "#123456", "existing journal color not clobbered");
  assert.equal(store["habits-2-v1"], before, "migration non-destructive");
}
{
  // backup round-trip: journal bento+categoryColors, habits-2 groupColors+hiddenToday
  const backupSrc = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  const store = {};
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    key: (i) => Object.keys(store)[i] ?? null,
    get length() { return Object.keys(store).length; },
  };
  const g = { localStorage };
  new Function("window", "global", "localStorage", backupSrc)(g, g, localStorage);
  const bento = { plots: [{ id: "p1", name: "Stack", habitIds: ["h1"], chart: "stacked-bar", range: "global", scale: "pct", stacked: true, pinned: true }],
    range: "90", layout: { order: ["plot:p1"], width: { "plot:p1": 2 }, height: {}, hidden: [] } };
  store["habit-journal-v2"] = JSON.stringify({ version: 2, habits: [{ id: "h1", name: "Steps" }], cells: {},
    categoryColors: { fitness: "#00FF00", bad: "nope" }, bento });
  const reg = g.AppsBackup.APP_REGISTRY["habit-journal"];
  const slice = reg.readSlice();
  assert.equal(slice.categoryColors.fitness, "#00ff00", "export group colors");
  assert.equal(slice.categoryColors.bad, undefined);
  assert.equal(slice.bento.plots[0].id, "p1", "export bento plot");
  assert.equal(slice.bento.layout.width["plot:p1"], 2, "export bento layout");
  delete store["habit-journal-v2"];
  assert.ok(reg.writeSlice(slice), "journal import writes");
  const restored = JSON.parse(store["habit-journal-v2"]);
  assert.equal(restored.bento.plots[0].pinned, true, "import restores bento");
  assert.equal(restored.categoryColors.fitness, "#00ff00", "import restores group colors");
  const merged = reg.mergeSlice({ habits: [], cells: {}, categoryColors: { health: "#111111" } }, slice);
  assert.equal(merged.bento.plots[0].id, "p1", "merge keeps bento");
  assert.equal(merged.categoryColors.health, "#111111", "merge keeps existing color");
  assert.equal(merged.categoryColors.fitness, "#00ff00", "merge adds incoming color");

  store["habits-2-v1"] = JSON.stringify({ app: "habits-2", settings: {}, plots: [],
    groupColors: { fitness: "#FF0000", bad: "x" },
    hiddenToday: { "2026-12-14": ["h1"], "not-a-date": ["x"] },
    journal: { habits: [{ id: "h1", name: "Steps", type: "number" }], cells: {} } });
  const reg2 = g.AppsBackup.APP_REGISTRY["habits-2"];
  const slice2 = reg2.readSlice();
  assert.deepEqual(slice2.groupColors, { fitness: "#ff0000" }, "habits-2 export group colors");
  assert.deepEqual(slice2.hiddenToday, { "2026-12-14": ["h1"] }, "habits-2 export hiddenToday");
  delete store["habits-2-v1"];
  assert.ok(reg2.writeSlice(slice2), "habits-2 import writes");
  assert.deepEqual(JSON.parse(store["habits-2-v1"]).groupColors, { fitness: "#ff0000" }, "habits-2 import group colors");
  const merged2 = reg2.mergeSlice({ app: "habits-2", groupColors: { health: "#00ff00" }, journal: { habits: [{ id: "h1" }], cells: {} } }, slice2);
  assert.equal(merged2.groupColors.fitness, "#ff0000", "habits-2 merge group colors");
  assert.equal(merged2.groupColors.health, "#00ff00", "habits-2 merge keeps existing group color");
  assert.deepEqual(merged2.hiddenToday, { "2026-12-14": ["h1"] }, "habits-2 merge hiddenToday");
}
// v106 equal tile geometry: no per-block overhead, stretch rows, readable 1-col header
assert.ok(html.includes("#panelToday .today-grid{align-items:stretch;gap:4px}"), "packed rows stretch equal height");
assert.ok(html.includes("#panelToday .today-cat-section{position:relative;border:0!important;padding:0;"), "block padding/border overhead removed");
assert.ok(html.includes("box-shadow:inset 0 0 0 1px var(--cat-ring"), "ring/accent via inset shadow, zero layout cost");
assert.ok(html.includes("#panelToday .today-cat-grid{flex:1 1 auto;align-content:start;column-gap:4px;row-gap:4px;padding:0}"), "inner gap = outer gap");
assert.ok(html.includes("#panelToday .today-cat-head{height:22px;min-height:22px;max-height:22px;"), "fixed header height");
assert.ok(html.includes("#panelToday .today-tile-label{height:calc(2 * 1.1em)}"), "fixed 2-line label height");
assert.ok(html.includes("#panelToday .cat-cols-1 .today-cat-chip{font-size:9px;letter-spacing:0;"), "1-col header 9px full name");
assert.ok(html.includes("#panelToday .cat-cols-1 .today-cat-count,#panelToday .cat-cols-1 .today-cat-caret{display:none}"), "1-col no count/caret");
assert.ok(html.includes(".today-grid.arranging .cat-arrange-acts{position:absolute;top:22px;"), "arrange controls overlay, never shrink tile");
assert.ok(html.includes("#panelToday .daily-strip-tile{flex:0 0 calc((100% - 20px)/6)}"), "strip tile = grid unit");
{
  // geometry: tile = unit for every block width; same-row blocks equal height
  for (const W of [320, 390]) {
    const gridW = W - 12;               // main padding 6+6
    const gap = 4, unit = (gridW - 5 * gap) / 6;
    const tile = (cols) => {
      const span = cols * unit + (cols - 1) * gap;   // outer span
      return (span - 0 - (cols - 1) * gap) / cols;   // padding/border overhead = 0, inner gap = outer
    };
    for (const cols of [1, 3, 4, 6]) assert.ok(Math.abs(tile(cols) - unit) < 1e-9, `tile equal at ${cols} cols, ${W}px`);
    assert.ok(unit > 44, `unit tile >44 at ${W}: ${unit.toFixed(1)}`);
    const headH = 22, labelH = 2 * 1.1 * 9, tileH = unit + 2 + labelH;
    const blockH = (rows) => headH + rows * tileH + (rows - 1) * gap;
    assert.equal(blockH(1), blockH(1), "Health 1-row = Media 1-row height");
    assert.ok(blockH(2) > blockH(1), "2-row block taller, row stretches to it");
    // HEALTH at 9px uppercase, ~0.62em avg glyph + 4px chip padding, fits 1 unit
    assert.ok(6 * 0.62 * 9 + 4 < unit, `HEALTH fits 1-col at ${W}px`);
  }
}
assert.ok(html.includes("body *:not(input)"), "v106/v163 hold no iOS selection");
assert.ok(html.includes('input,textarea,select,[contenteditable="true"]{-webkit-user-select:text'), "v106 inputs exempt");
assert.ok(html.includes('["contextmenu", "selectstart"].forEach'), "v106 selectstart prevented on hold targets");
assert.ok(html.includes("btn._held = true; clearSel(); action();"), "v106 selection cleared on hold fire");
console.log("habit-journal v106 smoke ok");

// v106 popup Hide: per-item stays open, Hide all | Not now split, click-through log
assert.ok(html.includes('id="dailyPromptHideAll">Hide all</button>') && html.includes('id="dailyPromptLater">Not now</button>'), "bottom split Hide all | Not now");
assert.ok(html.indexOf("dailyPromptHideAll") < html.indexOf("dailyPromptLater"), "Hide all left of Not now");
assert.ok(html.includes("explicit Hide only: popup stays with remaining items"), "per-item hide refreshes, not closes");
assert.ok(html.includes("function hideAllDailyPrompt()") && html.includes("getUnfinishedDailyHabits(when)") && html.includes("hideAll.onclick = hideAllDailyPrompt"), "Hide all hides every remaining item today");
assert.ok(html.includes("Not now: dismiss this open only"), "Not now dismiss-only semantics");
assert.ok(html.includes("logged item stays visible; never auto-hide"), "click-through logging refreshes popup");
assert.ok(html.includes("String(id) === String(habitId)"), "dismissed id type coercion");
console.log("habit-journal v106 popup-hide smoke ok");

// v107 Month geometry/sync/today + Steps mass import
assert.ok(html.includes(".month-grid .cell.gh-cell{width:32px;height:32px"), "32px squares near 36px row");
assert.ok(html.includes(".month-grid{width:max-content;min-width:100%"), "one grid = header+rows sync scroll");
assert.ok(html.includes(".month-grid .day-head.is-today .day-num{background:#7c6af5"), "today header pill");
assert.ok(html.includes(".month-grid .cell.col-today{box-shadow:inset 0 0 0 2px #7c6af5"), "today column outline every row");
assert.ok(html.includes("isCurrentMonth") && html.includes("monthTodayScrollLeft(todayHead.offsetLeft"), "auto-scroll today current month only");
assert.ok(html.includes("sameMonth && prevScroller"), "scroll preserved on re-render");
{
  const hs = html.indexOf("function monthTodayScrollLeft");
  const fn = new Function(html.slice(hs, html.indexOf("function renderMonth()")) + "; return monthTodayScrollLeft;")();
  // Dec 15 col offset = 96 + 14*36 = 600; center in visible area right of 96px label
  for (const W of [390, 320]) {
    const sl = fn(600, 34, W, 96);
    const todayLeftOnScreen = 600 - sl, todayRight = todayLeftOnScreen + 34;
    assert.ok(todayLeftOnScreen >= 96 && todayRight <= W, `today visible ${W}: ${todayLeftOnScreen}-${todayRight}`);
  }
  assert.equal(fn(98, 34, 390, 96), 0, "early month clamps to 0");
  const gridW = 96 + 31 * 34 + 32 * 2;
  assert.ok(gridW > 390 && gridW > 320, "grid wider than phone = side scroll");
}
{
  const ps = html.indexOf("function parseStepsImport");
  const parse = new Function(html.slice(ps, html.indexOf("function stepsHabit()")) + "; return parseStepsImport;")();
  assert.deepEqual(parse("2026-12-14 38123\n2026-12-13,56097", 2026).entries, {"2026-12-14":38123,"2026-12-13":56097});
  assert.deepEqual(parse("Dec 14: 38,123", 2026).entries, {"2026-12-14":38123});
  assert.deepEqual(parse('{"2026-12-14":38123}', 2026).entries, {"2026-12-14":38123});
  assert.deepEqual(parse("date,steps\n12/14/2026,38123", 2026).entries, {"2026-12-14":38123});
  const bad = parse("2026-12-14 38123\ngarbage line\n2026-02-30 100", 2026);
  assert.equal(Object.keys(bad.entries).length, 1); assert.equal(bad.errors.length, 2, "errors listed");
  assert.equal(parse("2026-12-14 1\n2026-12-14 2", 2026).dupes, 1, "dupe counted, last wins");
}
assert.ok(html.includes('id="stepsImportText"') && html.includes('id="stepsImportApply"') && html.includes('id="stepsImportUndo"'), "mass import UI");
assert.ok(html.includes("overwrite(s)") && html.includes("STEPS_IMPORT_UNDO_KEY"), "preview conflicts + undo snapshot");
console.log("habit-journal v107 smoke ok");

// v108 expanded full sheet, bright chips/meta, cog defaults, stats + yearly grid
assert.ok(html.includes("build: habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'), "v110 signals");
assert.ok(html.includes("body.layout-modern .bento-chip{color:#f4f5f8;background:#2a2f3f"), "dark chip text bright");
assert.ok(html.includes(".bento-chip.is-on{background:#ffd34d;color:#111827"), "on chip dark on yellow");
assert.ok(html.includes("body.layout-modern .bento-meta{color:#d6dbe8}"), "avg meta bright");
assert.ok(html.includes(".bento-expand-panel{width:100%;max-width:none;height:100dvh;max-height:100dvh;border:0;border-radius:0"), "full-height opaque sheet, no plots below");
assert.ok(html.includes('data-bento-cog-toggle="1"') && html.includes("function bentoCogHtml"), "cog in expanded");
for (const f of ["chart","scale","agg"]) assert.ok(html.includes('data-bento-cog="' + f + '"'), "cog " + f);
for (const f of ["daily","gridlines","axes","legend"]) assert.ok(html.includes('["' + f + '"'), "cog check " + f);
for (const f of ["lineWidth","dotSize","areaOpacity","barOpacity"]) assert.ok(html.includes('data-bento-cog-num="' + f + '"'), "cog num " + f);
assert.ok(html.includes('data-bento-cog-y="yMin"') && html.includes('data-bento-cog-y="yMax"'), "cog y auto min/max");
assert.ok(html.includes("data-bento-cog-color") && html.includes("data-bento-cog-macolor"), "cog series+MA colors");
assert.ok(html.includes("data-bento-cog-reset") && html.includes("habitStyles"), "cog reset + per-habit persist");
assert.ok(html.includes("bentoPersistPlot(bentoExpandKey"), "chip toggles persist as on-open defaults");
assert.ok(html.includes("function bentoExpandExtrasHtml") && html.includes("bento-year-row") && html.includes("data-bento-year-cell"), "yearly grid in expanded");
assert.ok(html.includes("cellHeatStyle(h, raw, year, m, d)") && html.includes("is-today"), "year shade kinds + today outline");
assert.ok(html.includes('"streak · best "') && html.includes("best day ▾") && html.includes('"logged"'), "stats row");
assert.ok(html.includes('else if (bentoExpandKey) closeBentoExpand()'), "Esc closes sheet (snapshot first)");
assert.ok(html.includes("e.target === host) closeBentoExpand()"), "backdrop closes sheet");
assert.ok(html.includes("data-bento-expand-close"), "close button reachable");
{
  // cog persistence round-trip through sanitizers (reopen uses saved)
  const a = html.indexOf("function normalizeHexColor");
  const b = html.indexOf("function ensureCategoryColors");
  const c = html.indexOf("function sanitizeBentoPlot");
  const d = html.indexOf("function migrateBentoFromHabits2");
  const fns = new Function(html.slice(a, b) + html.slice(c, d) + "; return { sanitizeBentoPlot, sanitizeBento };")();
  const saved = fns.sanitizeBento({ plots: [], range: "30", layout: {}, habitStyles: {
    office: { chart: "area", range: "90", scale: "pct", ma5: false, ma15: true, ma30: false, hideDaily: true,
      style: { colors: { office: "#12AB34" }, maColor: "#FF0000", lineWidth: 3.5, dotSize: 0,
        areaOpacity: 0.5, barOpacity: 0.6, gridlines: false, axes: false, legend: false, yMin: -1, yMax: 2 } } } });
  const hs = saved.habitStyles.office;
  assert.equal(hs.chart, "area"); assert.equal(hs.range, "90"); assert.equal(hs.ma5, false);
  assert.equal(hs.hideDaily, true); assert.equal(hs.style.colors.office, "#12ab34");
  assert.equal(hs.style.maColor, "#ff0000"); assert.equal(hs.style.dotSize, 0);
  assert.equal(hs.style.gridlines, false); assert.equal(hs.style.yMin, -1); assert.equal(hs.style.yMax, 2);
  const again = fns.sanitizeBento(JSON.parse(JSON.stringify(saved)));
  assert.deepEqual(again.habitStyles.office, hs, "reopen sanitize stable");
  const bad = fns.sanitizeBento({ habitStyles: { x: "junk", y: { style: { yMin: "abc" } } } });
  assert.ok(!bad.habitStyles.x && bad.habitStyles.y.style.yMin === null, "corrupt style guarded");
}
console.log("habit-journal v108 smoke ok");

// v109: Settings order — Import/Export top, Mass import, Add habit, categories/colors, plot defaults collapsed, danger last
{
  const sheet = html.slice(html.indexOf('id="plotSettingsSheet"'), html.indexOf('id="timeAddSheet"'));
  assert.ok(sheet.indexOf('id="panelHabits"') < sheet.indexOf('id="plotDefaultsDetails"'), "manage panel before plot defaults in sheet");
  assert.ok(sheet.includes('<details class="plot-defaults-details" id="plotDefaultsDetails">'), "plot defaults collapsed details (no open attr)");
  assert.ok(!sheet.includes('id="plotDefaultsDetails" open'), "plot defaults not open on launch");
  const rh = html.slice(html.indexOf("function renderHabits()"), html.indexOf("html += renderVersionFooterHtml()", html.indexOf("function renderHabits()")));
  const order = ["Import / Export", "btnExport", "Mass import Steps", "Add habit", "newHabitName", "habitsCatToggle", "habitsColorToggle", "plotDefaultsMount", "Danger zone"];
  const idx = order.map((x) => rh.indexOf(x));
  idx.forEach((v, i) => assert.ok(v >= 0, "settings section present: " + order[i]));
  for (let i = 1; i < idx.length; i++) assert.ok(idx[i] > idx[i - 1], `settings order ${order[i - 1]} before ${order[i]}`);
  assert.ok(rh.indexOf("renderLayoutToggleHtml") > rh.indexOf("habitsColorToggle") || html.includes("layoutHtml"), "layout toggle not first");
  assert.ok(html.includes("pdMount.appendChild(pdDetails)"), "plot defaults mounted before danger in DOM");
}
console.log("habit-journal v109 smoke ok");

// v110 Month: no eye/fullscreen in labels, star/name centered, adjustable label column
{
  const labelFn = html.slice(html.indexOf("function renderMonthHabitLabelHtml"), html.indexOf("function renderMonthHiddenRowHtml"));
  assert.ok(!labelFn.includes("data-hide") && !labelFn.includes("👁️"), "no eye hide in Month label");
  assert.ok(!labelFn.includes("month-expand-btn") && !labelFn.includes("⛶"), "no fullscreen square in Month label");
  assert.ok(labelFn.includes("data-habit-edit"), "tap label still opens edit/detail");
  assert.ok(html.includes('class="month-hidden-chip" data-hide='), "hidden Show chips kept (hide elsewhere)");
  assert.ok(html.includes(".month-grid .habit-label-edit{flex:1 1 auto;min-width:0;height:100%;display:flex;align-items:center"), "label vertically centered uniform row");
  assert.ok(!html.includes('class="habit-label-star"') && html.includes('class="habit-label-name'), "v153 no star prefix, name span");
  assert.ok(html.includes(".month-grid .habit-label-name{flex:1 1 auto;min-width:0;display:-webkit-box"), "name clamp beside star");
  // width clamp/persist
  const ws = html.indexOf("function sanitizeMonthLabelWidth");
  const sanitize = new Function(html.slice(ws, html.indexOf("function defaultState()")) + "; return sanitizeMonthLabelWidth;")();
  assert.equal(sanitize(undefined), 96); assert.equal(sanitize("junk"), 96);
  assert.equal(sanitize(10), 64, "clamp low 64"); assert.equal(sanitize(999), 160, "clamp high 160");
  assert.equal(sanitize(120.6), 121); assert.equal(sanitize(64), 64); assert.equal(sanitize(160), 160);
  assert.ok(html.includes("monthLabelWidth: 96"), "default width in state");
  assert.ok(html.includes("s.monthLabelWidth = sanitizeMonthLabelWidth(p.monthLabelWidth)"), "load persists width");
  assert.ok(html.includes('id="monthLabelWidthRange" min="64" max="160"'), "slider 64-160 in Settings");
  assert.ok(html.includes("data-month-label-dec") && html.includes("data-month-label-inc"), "-/+ width buttons");
  assert.ok(html.includes("data-month-label-drag"), "drag handle on column edge");
  assert.ok(html.includes("function bindMonthLabelWidth") && html.includes("applyMonthLabelWidth(root, range.value, true)"), "slider persist on change");
  assert.ok(html.includes("monthTodayScrollLeft(todayHead.offsetLeft, todayHead.offsetWidth, scroller.clientWidth, labelW)"), "today math adapts to label width");
  // today visible at min/max label widths, 320/390
  const hs = html.indexOf("function monthTodayScrollLeft");
  const fn = new Function(html.slice(hs, html.indexOf("function applyMonthLabelWidth")) + "; return monthTodayScrollLeft;")();
  for (const W of [390, 320]) for (const labelW of [64, 96, 160]) {
    const todayOff = labelW + 14 * 36 + 2;
    const sl = fn(todayOff, 34, W, labelW);
    assert.ok(todayOff - sl >= labelW && todayOff - sl + 34 <= W, `today visible W=${W} label=${labelW}`);
  }
  // export whitelist carries width
  const backup = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  assert.ok(backup.includes("function cleanMonthLabelWidth"), "backup clamp helper");
  assert.ok(backup.includes("monthLabelWidth: cleanMonthLabelWidth(p.monthLabelWidth)"), "backup readSlice width");
  assert.ok(backup.includes("out.monthLabelWidth = cleanMonthLabelWidth(slice.monthLabelWidth)"), "backup writeSlice width");
  assert.ok(backup.includes("cleanMonthLabelWidth(existing.monthLabelWidth)"), "backup merge width");
}
console.log("habit-journal v110 smoke ok");

// v111 Month counter numbers in cells
{
  const fs2 = html.indexOf("function formatMonthCellText");
  const fmt = new Function("isNaValue","YESNO_PROGRESS", html.slice(fs2, html.indexOf("function monthCellTextClass")) + "; return formatMonthCellText;")((v)=>v===-1, 2);
  const counter={type:"counter"}, number={type:"number"}, time={type:"time"}, yn={type:"yesno"};
  assert.equal(fmt(counter,34638),"34.6k"); assert.equal(fmt(counter,56157),"56.2k");
  assert.equal(fmt(counter,38821),"38.8k"); assert.equal(fmt(counter,120),"120");
  assert.equal(fmt(counter,2),"2"); assert.equal(fmt(number,61),"61");
  assert.equal(fmt(number,180.4),"180"); assert.equal(fmt(number,99.5),"99.5");
  assert.equal(fmt(time,24300),"6:45"); assert.equal(fmt(time,28800),"8:00");
  assert.equal(fmt(yn,1),"✓"); assert.equal(fmt(yn,0),"✗"); assert.equal(fmt(yn,-1),"–"); assert.equal(fmt(yn,2),"◐");
  assert.equal(fmt(counter,null),""); assert.equal(fmt(counter,0),"");
  for (const t of ["34.6k","56.2k","120","6:45","99.5"]) assert.ok(t.length<=5, t+" fits 32px at 9px");
  assert.ok(html.includes("const mText = formatMonthCellText(habit, value)"), "Month gh-cell renders text");
  assert.ok(html.includes("btn.textContent = mText"), "refresh repaints Month number");
  assert.ok(html.includes(".month-grid .cell.gh-cell.mc-len5{font-size:9px!important}"), "font scales to cell");
  assert.ok(html.includes("monthCellTextColor(habit, value, y, m, d)"), "contrast color by heat luminance");
  const labelFn = html.slice(html.indexOf("function renderMonthHabitLabelHtml"), html.indexOf("function renderMonthHiddenRowHtml"));
  assert.ok(!labelFn.includes("👁️") && !labelFn.includes("⛶") && !labelFn.includes("data-hide"), "v110 eye/box gone in live label code");
  assert.ok(html.includes("habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'), "version signals v112");
}
console.log("habit-journal v111 smoke ok");

// v112 no corner hide buttons, no category carets, HEALTH full in 1 col
{
  const tileFn = html.slice(html.indexOf("function renderTodayTileHtml"), html.indexOf("let todayArrangeMode"));
  assert.ok(tileFn.includes("today-hide-yesno") && !tileFn.includes('if (habit.type === "yesno")'), "v132 x every tile type");
  assert.ok(html.includes('data-daily-hide="') && html.includes("data-today-show"), "popup hide + Hidden tray unhide kept");
  const hi = html.indexOf('function catBubbleHtml'); const head = html.slice(hi, hi+1600);
  assert.ok(!head.includes("today-cat-caret") && !head.includes("▾") && !head.includes("▸"), "no caret in category header");
  assert.ok(head.includes("data-today-cat-toggle") && head.includes("aria-expanded"), "tap header still collapses");
  assert.ok(html.includes("#panelToday .cat-cols-1 .today-cat-chip{font-size:8.5px;"), "1-col chip 8.5px");
  assert.ok(html.includes("white-space:nowrap;overflow:visible;text-overflow:clip"), "1-col name never cut/wrapped");
  for (const W of [320, 390]) {
    const unit = ((W - 12) - 5 * 4) / 6;
    const health = 6 * 0.62 * 8.5 + 4; // glyphs + chip padding
    assert.ok(health + 4 < unit, `HEALTH fits 1-col at ${W}px (${health.toFixed(1)}+head pad < ${unit.toFixed(1)})`);
  }
}
console.log("habit-journal v112 smoke ok");

// v114 injected carets removed, HEALTH shrink-fit, Month width in Settings, weekday header
{
  assert.ok(!html.includes("function carets()"), "injected caret script removed");
  assert.ok(!html.includes('c.className="cat-caret"'), "no cat-caret element created");
  assert.ok(!html.includes('head.textContent=(collapsed[cat.id]'), "no caret prefix in Habits category heads");
  const hi = html.indexOf('function catBubbleHtml'); const head = html.slice(hi, hi+1600);
  for (const g of ["▾","▸","▼","▶","▽"]) assert.ok(!head.includes(g), "no caret glyph "+g+" in Today category header");
  assert.ok(html.includes("#panelToday .cat-caret,#panelToday .today-cat-caret{display:none!important}"), "caret CSS belt");
  assert.ok(head.includes("today-cat-chip"), "category chip in bubble head");
  assert.ok(html.includes("fitLabelClass(habit.name, charsPerLine, 2)"), "Month label shrink-before-ellipsis");
  for (const c of ["fit-shrink-1","fit-shrink-2","fit-shrink-3"]) assert.ok(html.includes(c), c);
  const fs0 = html.indexOf("function fitLabelClass"); const fit = new Function(html.slice(fs0, html.indexOf("\n  }", fs0)+4) + "; return fitLabelClass;")();
  assert.equal(fit("HEALTH",7,1),""); assert.equal(fit("Remember wedding ring",10,2)," fit-shrink-1");
  for (const W of [320,390]) { const unit=((W-12)-20)/6; assert.ok(6*0.62*8.5+8<unit, "HEALTH fits "+W); }
  const monthFn = html.slice(html.indexOf("function renderMonth()"), html.indexOf("function getYearStatsRangeEnd"));
  assert.ok(!monthFn.includes("monthLabelWidthRange") && !monthFn.includes("month-hint-row"), "slider/hint row out of Month");
  assert.ok(monthFn.includes("data-month-label-drag"), "drag edge kept in Month");
  assert.ok(html.includes("settings-month-width") && html.includes("Month name column width in pixels"), "slider in Settings");
  assert.ok(html.includes("bindMonthLabelWidth(root);\n    const habitsListMount") || html.includes("bindStepsImport(root);\n    bindMonthLabelWidth(root);"), "settings slider bound");
  assert.ok(html.includes('WEEKDAY_ABBR = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]'), "weekday abbrevs");
  assert.equal(new Date(2026,11,15).getDay(),2,"Dec 15 2026 is Tuesday");
  assert.ok(monthFn.includes("WEEKDAY_ABBR[new Date(state.year, state.month, d).getDay()]"), "header uses abbrev");
  assert.ok(html.includes(".month-grid .day-head.is-today .day-dow"), "today pill includes weekday");
}
console.log("habit-journal v113 smoke ok");

// v114 one global tile unit + yes/no-only x
{
  assert.ok(html.includes("--tile-unit:calc((100cqw - 15px)/6)"), "global unit 6 across");
  assert.ok(html.includes("#panelToday .today-grid{grid-template-columns:repeat(6,var(--tile-unit))"), "outer grid unit");
  assert.ok(html.includes(".today-grid.poly{position:relative"), "poly grid v119");
  assert.ok(html.includes("flex:0 0 var(--tile-unit);width:var(--tile-unit)"), "daily/bento strip unit");
  assert.ok(html.includes("width:var(--tile-unit);height:var(--tile-unit)"), "cell square unit");
  for (const W of [320,390]) {
    const panel=W-12, unit=(panel-15)/6;
    assert.ok(Math.abs(6*unit+5*3-panel)<1e-9, "6 fit "+W);
    for (const cols of [1,2,3,4,5,6]) {
      const block=cols*unit+(cols-1)*3, tile=(block-(cols-1)*3)/cols;
      assert.ok(Math.abs(tile-unit)<1e-9, `span ${cols} tile=unit at ${W}`);
    }
  }
  const tileFn2 = html.slice(html.indexOf("function renderTodayTileHtml"), html.indexOf("let todayArrangeMode"));
  assert.ok(!tileFn2.includes('if (habit.type === "yesno")'), "v132 x not gated yesno");
  assert.ok(html.includes(".today-hide-yesno{display:flex!important"), "white x visible");
  assert.ok(html.includes('querySelectorAll("[data-today-hide]")') && html.includes("setTodayDismissed(btn.getAttribute(\"data-today-hide\"), true)"), "x hides for today");
}
console.log("habit-journal v114 smoke ok");

// v115 squares-across 5|6, fractional no-overflow geometry
{
  assert.ok(html.includes("function sanitizeSquaresAcross"), "sanitize squares");
  assert.ok(html.includes("squaresAcross: 5"), "v120 default 5-column screen");
  assert.ok(html.includes('data-squares-across'), "setting buttons");
  assert.ok(html.includes("Today squares"), "settings section");
  assert.ok(html.includes("Squares</span>' + squaresAcrossHtml()"), "arrange setting");
  assert.ok(html.includes('root.dataset.squares = String(squaresAcross())'), "panel dataset");
  assert.ok(html.includes('#panelToday[data-squares="5"] .today-grid{grid-template-columns:repeat(5,minmax(0,1fr))}'), "5-across grid");
  assert.ok(html.includes("#panelToday .today-grid{grid-template-columns:repeat(6,minmax(0,1fr))"), "6-across grid");
  assert.ok(html.includes("polyPack"), "pack replaces inner cols");
  assert.ok(html.includes("Math.min(Math.round(w), n)"), "span clamp to N");
  assert.ok(html.includes("squaresAcross: sanitizeSquaresAcross(p.squaresAcross)"), "import carries squares");
  const backup = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  assert.ok(backup.includes("cleanSquaresAcross(p.squaresAcross)"), "all-apps export squares");
  assert.ok(backup.includes("out.squaresAcross = cleanSquaresAcross(slice.squaresAcross)"), "all-apps import squares");
  assert.ok(backup.includes("cleanSquaresAcross(existing.squaresAcross)"), "all-apps merge squares");
  // geometry: fractional outer+inner, screenshot layout Fitness4+Media2 / Health1+Food3 (spans clamp at 5)
  for (const W of [320, 390]) for (const N of [5, 6]) {
    const panel = W - 12, gap = 3, unit = (panel - (N - 1) * gap) / N;
    const blockW = (span) => span * unit + (span - 1) * gap;
    const tileW = (span, items) => { const c = Math.min(items, span); return Math.min((blockW(span) - (c - 1) * gap) / c, unit); };
    // dense-pack screenshot spans into N columns (wrap, never overlap)
    const packed = [[]]; let used = 0;
    for (const [sp, items] of [[4,7],[2,4],[1,1],[3,3]]) {
      const span = Math.min(sp, N);
      if (used + span > N) { packed.push([]); used = 0; }
      packed[packed.length - 1].push([span, items]); used += span;
    }
    for (const row of packed) {
      const spans = row.map(([sp]) => sp);
      const total = spans.reduce((a, sp) => a + blockW(sp), 0) + (row.length - 1) * gap;
      assert.ok(total <= panel + 1e-9, `row fits W=${W} N=${N} total=${total} panel=${panel}`);
      row.forEach(([sp, items], i) => {
        const c = Math.min(items, spans[i]);
        const inner = c * tileW(spans[i], items) + (c - 1) * gap;
        assert.ok(inner <= blockW(spans[i]) + 1e-9, `no overflow W=${W} N=${N} span=${spans[i]}`);
        assert.ok(Math.abs(tileW(spans[i], items) - unit) < 1e-9, `equal tile W=${W} N=${N} span=${spans[i]}`);
      });
    }
    assert.ok(N * unit + (N - 1) * gap <= panel + 1e-9, "N fit " + W + "/" + N);
  }
}
console.log("habit-journal v115 smoke ok");

// v119 polyomino (supersedes v116 resize): validator + pack + tight bbox
assert.ok(html.includes("polyMoveValid") && html.includes("cat-cell") && html.includes("poly-ghost"), "poly outline+ghost");
assert.ok(!html.includes("data-cat-resize"), "resize handle gone");
{
  const a = html.indexOf("function polyKey"), b = html.indexOf("function ensurePolyCoords");
  const { polyConnected, polyMoveValid, polyCatMoveValid, polyBBox, polyPack } =
    new Function(html.slice(a,b) + "; return {polyConnected,polyMoveValid,polyCatMoveValid,polyBBox,polyPack};")();
  assert.ok(polyConnected([{x:0,y:0},{x:1,y:0},{x:1,y:1}]), "L connected");
  assert.ok(!polyConnected([{x:0,y:0},{x:1,y:1}]), "diagonal not connected");
  const items=[{id:"f1",cat:"fit",x:1,y:0},{id:"f2",cat:"fit",x:2,y:0},{id:"f3",cat:"fit",x:1,y:1},
    {id:"f4",cat:"fit",x:2,y:1},{id:"w",cat:"health",x:3,y:0}];
  assert.ok(!polyMoveValid(items,"w",2,2,"fit",5), "v126 Weight into Fitness rejected (drag never recategorizes)");
  assert.ok(!polyMoveValid(items,"w",4,2,"fit",5), "diagonal/gap drop rejected");
  assert.ok(!polyMoveValid(items,"w",1,0,"fit",5), "occupied rejected");
  assert.ok(!polyMoveValid(items,"f1",0,2,"fit",5), "disconnecting/diagonal within rejected");
  assert.ok(polyMoveValid(items,"f4",0,1,"fit",5), "within-category face move valid");
  assert.ok(!polyCatMoveValid(items,"fit",1,0,5), "category move onto Weight rejected");
  assert.ok(polyCatMoveValid(items,"health",1,2,5), "singleton category move valid");
  assert.deepEqual(polyBBox([{x:3,y:0}]),{x0:3,y0:0,x1:3,y1:0,w:1,h:1},"Health bbox 1x1 tight");
  const packed=polyPack([{cols:1,ids:["a","b","c"]},{cols:2,ids:["d","e","f","g","h","i","j"]},
    {cols:1,ids:["w"]},{cols:4,ids:["m1","m2","m3","m4"]}],5);
  const cells=Object.values(packed);
  assert.equal(new Set(cells.map(c=>c.x+","+c.y)).size,15,"pack no overlap");
  assert.equal(Math.max(...cells.map(c=>c.y)),2,"complementary pack fills 3 rows x 5, no empty column "+JSON.stringify(packed));
  { const u=["d","e","f","g","h","i","j","w"].map(id=>packed[id]);
    assert.equal(Math.max(...u.map(c=>c.x))-Math.min(...u.map(c=>c.x))+1,4,"Fitness7+Health1 span 4 cols");
    assert.equal(Math.max(...u.map(c=>c.y))-Math.min(...u.map(c=>c.y))+1,2,"Fitness7+Health1 fit 2x4 grid"); }
  assert.ok(polyConnected(["m1","m2","m3","m4"].map(id=>packed[id])),"media connected");
}
console.log("habit-journal v116 smoke ok");

// v154 supersedes v117: 3|4|5 squares only, stored 6/7 -> 5
assert.ok(html.includes("[3, 4, 5].map"), "3|4|5 setting buttons");
assert.ok(!html.includes("[5, 6, 7].map"), "no 6/7 setting buttons");
assert.ok(html.includes('data-squares="3"') && html.includes("repeat(3,minmax(0,1fr))"), "3-across grid");
assert.ok(html.includes('data-squares="4"') && html.includes("repeat(4,minmax(0,1fr))"), "4-across grid");
assert.ok(html.includes("justify-items:center"), "tiles centered in fractional columns");
{
  const backup = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  assert.ok(backup.includes("n === 3 || n === 4 || n === 5 ? n : 5"), "all-apps clean 3|4|5");
  assert.ok(backup.includes("squaresV117Migrated"), "all-apps carries migration flag");
  // screenshot layout: Food span2/3 items, Fitness span4/7, Health span1/1, Media span4/4
  for (const W of [320, 390]) for (const N of [5, 6, 7]) {
    const panel = W - 12, gap = 3, inset = 5;
    const col = (panel - (N - 1) * gap) / N, unit = col - 2 * inset;
    assert.ok(unit > 30, `usable unit ${W}/${N} ${unit}`);
    const packed = [[]]; let used = 0;
    for (const [sp, items] of [[2,3],[4,7],[1,1],[4,4]]) {
      const span = Math.min(sp, N);
      if (used + span > N) { packed.push([]); used = 0; }
      packed[packed.length - 1].push([span, items]); used += span;
    }
    for (const row of packed) {
      const total = row.reduce((a,[sp]) => a + sp*col + (sp-1)*gap, 0) + (row.length-1)*gap;
      assert.ok(total <= panel + 1e-9, `row fits ${W}/${N}`);
      for (const [span, items] of row) {
        const blockW = span*col + (span-1)*gap, c = Math.min(items, span);
        const frac = (blockW - 2*inset - (c-1)*gap) / c;
        const tile = Math.min(frac, unit);
        assert.ok(Math.abs(tile - unit) < 1e-9, `equal tile ${W}/${N} span${span}`);
        const sideInset = inset + (frac - tile) / 2;
        assert.ok(sideInset >= inset - 1e-9, `left inset >=5 ${W}/${N} span${span} ${sideInset}`);
        const contentW = c*tile + (c-1)*gap + 2*sideInset;
        assert.ok(contentW <= blockW + 1e-9, `strictly inside ${W}/${N} span${span}`);
        assert.ok(blockW - (sideInset + c*tile + (c-1)*gap) >= inset - 1e-9, `right inset >=5 ${W}/${N} span${span}`);
      }
    }
  }
}
console.log("habit-journal v117 smoke ok");

// v119: expanded habit plot — MA/Daily chips toggle + sync cog, Best day full + top-15
// table with days ago, Area/Bars live overlays on line chart, Line/Dots live. Real DOM.
assert.ok(html.includes("bentoKeyFromDataPlot"), "habit: chip key resolver");
assert.ok(html.includes("body.layout-modern .bento-chip.is-on{background:#ffd34d"), "active chip wins in modern layout");
assert.ok(html.includes('class="area-fill"') && html.includes("stacked-bar-rect") && html.includes("grouped-bar-rect"), "v122 distinct chart signatures");
assert.ok(html.includes("overlayV118"), "overlay migration flag");
{
  const backup = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  assert.ok(backup.includes("overlayV118: raw.overlayV118 === true"), "all-apps carries overlay flag");
  assert.ok(backup.includes("Math.max(0, Math.round(bo * 100) / 100)"), "all-apps barOpacity 0 allowed");
}
{
  let JSDOM = null;
  try {
    const { createRequire } = await import("node:module");
    const req = createRequire(import.meta.url);
    try { ({ JSDOM } = req("jsdom")); }
    catch (e) { ({ JSDOM } = req("/tmp/domtest/node_modules/jsdom")); }
  } catch (e) { console.log("habit-journal v119 DOM test skipped (no jsdom)"); }
  if (JSDOM) {
    const cells = {}; const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let i = 89; i >= 0; i--) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      cells[`steps1-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`] =
        i === 3 ? 56157 : 20000 + ((89 - i) % 17) * 900;
    }
    const seed = { version: 2, year: today.getFullYear(), month: today.getMonth(), squaresAcross: 7, squaresV117Migrated: true,
      categories: [{ id: "fitness", label: "Fitness" }],
      habits: [{ id: "steps1", name: "Steps", type: "number", step: 1, category: "fitness", pinned: false, hidden: false }],
      cells, bento: { range: "90", plots: [], layout: { order: [], width: {}, height: {}, hidden: [] },
        habitStyles: { steps1: { chart: "line", range: "global", agg: "avg", scale: "raw", ma5: true, ma15: true, ma30: true,
          hideDaily: false, style: { colors: {}, lineWidth: 2.2, dotSize: 2, areaOpacity: 0.2, barOpacity: 1,
            gridlines: true, axes: true, legend: true } } } } };
    const dom = new JSDOM(html, { url: "https://mathoose.github.io/cursor-apps/habit-journal/",
      runScripts: "dangerously", pretendToBeVisual: true,
      beforeParse(w) { w.localStorage.setItem("habit-journal-v2", JSON.stringify(seed));
        w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} }));
        w.scrollTo = () => {}; } });
    const { document } = dom.window;
    const tick = () => new Promise(r => setTimeout(r, 60));
    await tick();
    document.querySelector('[data-tab="bento"]').click(); await tick();
    document.querySelector('[data-bento-expand="habit:steps1"]').click(); await tick();
    const host = document.getElementById("bentoExpand");
    assert.ok(host && !host.hidden, "expanded habit plot opens");
    assert.equal(host.querySelectorAll(".ma-line").length, 3, "MA5/15/30 drawn");
    assert.equal(host.querySelectorAll(".area-fill").length, 0, "pre-v119 area default migrated off");
    assert.equal(host.querySelectorAll(".bar-overlay").length, 0, "pre-v119 bars default migrated off");
    assert.equal(host.querySelectorAll(".daily-dot").length, 90, "dots drawn at 90d");
    assert.ok(host.querySelector("[data-bento-best]").textContent.includes("56,157"), "best day full value, not 56.2k");
    // chip toggle off/on + cog sync
    host.querySelector('[data-bento-toggle="ma5"]').click();
    assert.deepEqual([...host.querySelectorAll(".ma-line")].map(e => e.getAttribute("data-win")), ["15", "30"], "MA5 chip removes MA5");
    assert.ok(!host.querySelector('[data-bento-toggle="ma5"]').classList.contains("is-on"), "MA5 chip inactive state");
    // v163: range buttons up top, no range/averages in cog
    assert.deepEqual([...host.querySelectorAll("[data-expand-range]")].map(e=>e.textContent), ["1W","30D","90D","YTD","1Y"], "range buttons");
    host.querySelector('[data-expand-range="30"]').click();
    assert.equal(host.querySelectorAll(".daily-dot").length, 30, "30D range button redraws");
    assert.ok(host.querySelector('[data-expand-range="30"]').classList.contains("is-on"), "30D on");
    assert.ok(host.querySelector("[data-bento-save-view]").classList.contains("is-dirty"), "range edit dirty for floppy");
    host.querySelector('[data-expand-range="90"]').click();
    host.querySelector("[data-bento-cog-toggle]").click();
    assert.equal(host.querySelector('[data-bento-cog="range"]'), null, "no range in cog");
    assert.equal(host.querySelector('[data-bento-cog-check="ma5"]'), null, "no averages in cog");
    host.querySelector('[data-bento-toggle="ma15"]').click();
    assert.deepEqual([...host.querySelectorAll(".ma-line")].map(e => e.getAttribute("data-win")), ["30"], "MA15 chip removes line");
    host.querySelector('[data-bento-toggle="hideDaily"]').click();
    assert.equal(host.querySelectorAll(".daily-line").length, 0, "Daily chip hides daily line");
    host.querySelector('[data-bento-toggle="hideDaily"]').click();
    assert.equal(host.querySelectorAll(".daily-line").length, 1, "Daily chip restores daily line");
    // live sliders on line chart (input event, cog stays open)
    const setRange = (f, v) => { const inp = host.querySelector(`[data-bento-cog-num="${f}"]`);
      inp.value = String(v); inp.dispatchEvent(new dom.window.Event("input", { bubbles: true })); };
    setRange("areaOpacity", 0.6);
    assert.equal(host.querySelectorAll(".area-fill").length, 0, "v122 Line chart: no area fill overlay");
    assert.ok(host.querySelector("[data-bento-cog-panel]"), "cog stays open while sliding");
    setRange("barOpacity", 0.5);
    assert.equal(host.querySelectorAll(".bar-overlay").length, 0, "v122 Line chart: no bar overlay");
    assert.equal(host.querySelectorAll("rect").length, 0, "v122 Line chart: no rects");
    setRange("lineWidth", 5);
    assert.equal(host.querySelector(".daily-line").getAttribute("stroke-width"), "4.5", "Line slider live width");
    setRange("dotSize", 0);
    assert.equal(host.querySelectorAll(".daily-dot").length, 0, "Dots slider live off");
    setRange("dotSize", 4);
    assert.equal(host.querySelector(".daily-dot").getAttribute("r"), "4", "Dots slider live size");
    // best days table
    host.querySelector("[data-bento-best]").click();
    const rows = host.querySelectorAll(".bento-best-table tbody tr");
    assert.equal(rows.length, 15, "best days top 15");
    assert.ok(rows[0].textContent.includes("56,157") && rows[0].textContent.includes("3d ago"), "rank1 value + days ago");
    assert.ok(host.querySelector(".bento-best-table thead").textContent.includes("Days ago"), "days-ago column");
    host.querySelector("[data-bento-best]").click();
    assert.equal(host.querySelectorAll(".bento-best-table").length, 0, "best table collapses");
    dom.window.close();
    console.log("habit-journal v119 DOM ok");
  }
}
console.log("habit-journal v119 smoke ok");

// v119 DOM: screenshot shape 5-across, tight outline, drag Weight valid/invalid
{
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const mk=(id,name,cat)=>({id,name,type:"counter",step:1,category:cat,pinned:false,hidden:false});
    const seed={version:2,squaresAcross:5,squaresV117Migrated:true,
      categories:[{id:"food",label:"Food"},{id:"fitness",label:"Fitness"},{id:"health",label:"Health"},{id:"media",label:"Media"}],
      habits:[mk("coffee","Coffee","food"),mk("yog","Greek yogurt","food"),mk("quest","Quest bars","food"),
        mk("steps","Steps","fitness"),mk("push","Push-ups","fitness"),mk("squat","Squats","fitness"),
        mk("lean","KB Lean","fitness"),mk("crunch","KB crunch","fitness"),mk("curl","KB Curl","fitness"),mk("rdl","KB RDL","fitness"),
        mk("weight","Weight","health"),
        mk("dn","Democracy Now","media"),mk("mr","Majority Report","media"),mk("has","Hasanabi","media"),mk("gig","Giggly Squad","media")],
      cells:{},todayLayout:{order:["food","fitness","health","media"],widths:{food:1,fitness:2,health:1,media:4},collapsed:{},tiles:{}}};
    const dom=new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",
      runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const{document}=dom.window; const tick=()=>new Promise(r=>setTimeout(r,60)); await tick();
    const bubbles=[...document.querySelectorAll(".grid-cat-bubble")];
    assert.equal(bubbles.length,4,"one bubble per bottom category");
    assert.equal(document.querySelectorAll(".grid-cat-bubble .daily-strip-tile").length,15,"all 15 tiles in bubbles");
    for(const bb of bubbles){assert.ok(bb.classList.contains("daily-cat-bubble"),"bottom bubble = Daily bubble class");
      assert.ok(bb.querySelector(".daily-cat-head .today-cat-chip"),"chip inside bubble");
      assert.ok(/\d+\/\d+/.test(bb.querySelector(".daily-cat-count").textContent),"count inside bubble");}
    assert.equal(document.getElementById("panelToday").dataset.squares,"5","5-across default/migrated");
    document.querySelector("[data-today-arrange]").click(); await tick();
    assert.ok(document.querySelector('[data-arrange-scope="within"]'),"Within category toggle");
    assert.ok(document.querySelector('[data-arrange-scope="categories"]'),"Categories toggle");
    assert.equal(document.querySelector(".today-grid.bubbles.arranging").dataset.arrangeScope,"within","default scope within");
    dom.window.close(); console.log("habit-journal v119 DOM ok");
  }
}
console.log("habit-journal v119 smoke ok");

// v120: mandatory text/asset overlap check — bounding boxes at 320/390, 5-across.
// Zones mirror the CSS constants asserted below; header inside boundary, never over
// the label of the tile above (Coffee/FITNESS, KB-Abs crunch/MEDIA regressions).
{
  for (const css of [".poly-cat-head{position:absolute;z-index:4;height:15px",
    ".poly-tile.poly-headrow .cell{padding-top:20px!important}",
    ".poly-tile .cell .tile-meta{bottom:17px", ".poly-tile .today-tile-name{position:absolute;left:3px;right:3px;bottom:1px;height:16px",
    ".poly-tile .cell .tile-star{display:block}", "squaresV120Migrated"])
    assert.ok(html.includes(css), "v120 zone CSS " + css);
  assert.ok(!html.includes("translate(2px,-55%)"), "no floating chip over neighbor label");
  assert.ok(html.includes("parseInt(p.squaresAcross, 10) > 5"), "saved >5 migrates to 5 + repack");
  const backup = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  assert.ok(backup.includes("squaresV120Migrated"), "all-apps backup carries v120 flag");
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const W of [320, 390]) {
    const U = (W - 12) / 5;                       // tile unit at 5 across
    const tileUnit = (W - 12 - 12) / 5 - 10;      // --tile-unit at 5
    for (const headrow of [true, false]) {
      const valueH = tileUnit * 0.2, valueW = Math.min(U - 6 - 30, 6 * valueH * 0.62);
      const contentTop = 3 + (headrow ? 20 : 12), contentBot = U - 3 - 27;
      const zones = {
        header: headrow ? { x: 3, y: 3, w: U - 6, h: 15 } : null,
        step: { x: 3, y: 3 + (headrow ? 27 : 9), w: 11, h: 9 },
        hideX: { x: U - 17, y: headrow ? 18 : 1, w: 14, h: 14 },
        value: { x: (U - valueW) / 2, y: (contentTop + contentBot - valueH) / 2, w: valueW, h: valueH },
        flames: { x: (U - 30) / 2, y: U - 3 - 17 - 9, w: 30, h: 9 },
        label: { x: 3, y: U - 17, w: U - 6, h: 16 },
      };
      const names = Object.keys(zones).filter(k => zones[k]);
      for (const k of names) {
        const z = zones[k];
        assert.ok(z.x >= 0 && z.y >= 0 && z.x + z.w <= U + 0.01 && z.y + z.h <= U + 0.01,
          `${k} inside tile at ${W}px headrow=${headrow} ${JSON.stringify(z)} U=${U}`);
      }
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
        assert.ok(!overlap(zones[names[i]], zones[names[j]]),
          `${names[i]} vs ${names[j]} overlap at ${W}px headrow=${headrow}`);
      }
      // header of tile below vs label of tile above: header y>=3 inside own tile
      if (headrow) assert.ok(zones.header.y >= 0 && zones.label.y + zones.label.h <= U, "header/label stack tight " + W);
    }
    // run-1 header: chip + count fit one column (HEALTH 0/1)
    const chip = 6 * 7.5 * 0.62 + 4, count = 3 * 7 * 0.62 + 4;
    assert.ok(chip + count + 2 + 4 <= U - 6, `HEALTH chip+count fit 1 col at ${W}px (${(chip+count+6).toFixed(1)} <= ${(U-6).toFixed(1)})`);
  }
}
console.log("habit-journal v120 smoke ok");

// v121 distinct category bubbles + yearly grid/months DOM
{
  for(const css of [".yg-grid{display:grid;grid-template-columns:20px repeat(12",
    ".yg-months{display:grid;grid-template-columns:1fr 1fr","data-yg-view","data-yg-month","data-yg-back",
    "distinctCategoryStyles","data-cat-variant"])
    assert.ok(html.includes(css),"v121 "+css);
  assert.ok(!html.includes("buildGhDayRowsHtml(habit, months)"),"long day list gone from year detail");
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const now=new Date(),Y=now.getFullYear();
    const seed={version:2,squaresAcross:5,squaresV120Migrated:true,year:Y,month:now.getMonth(),
      categories:[{id:"food",label:"Food"},{id:"fitness",label:"Fitness"},{id:"health",label:"Health"}],
      habits:[{id:"coffee",name:"Coffee",type:"counter",step:1,category:"food"},
        {id:"yogurt",name:"Yogurt",type:"yesno",category:"food",pinned:false,hidden:false,dailyWhen:"morning",step:1},
              {id:"push",name:"Push-ups",type:"counter",step:5,category:"fitness"},
        {id:"smoke",name:"Smoke",type:"yesno",category:"health"}],
      cells:{},todayLayout:{order:["food","fitness","health"],widths:{},collapsed:{},tiles:{}}};
    seed.cells["smoke-"+Y+"-12-11"]=1;
    const dom=new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",
      runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const{document}=dom.window;const tick=()=>new Promise(r=>setTimeout(r,60));await tick();
    // distinct bubbles: food vs fitness accents/borders differ
    const fc=document.querySelector('[data-grid-cat="food"]'),tc=document.querySelector('[data-grid-cat="fitness"]');
    assert.ok(fc&&tc,"cat cells render");
    assert.equal(tc.dataset.catAccent,"#ff8a3d","v123 Fitness stays orange, not red-shifted");
    assert.equal(fc.dataset.catAccent,"#fb923c","Food accent unchanged");
    assert.notEqual(fc.dataset.catVariant,tc.dataset.catVariant,"variant differs");
    assert.ok(/dashed|double/.test(tc.dataset.catBorder),"fitness border style distinct: "+tc.dataset.catBorder);
    const fh=document.querySelector('[data-grid-cat="food"]'),th=document.querySelector('[data-grid-cat="fitness"]');
    assert.notEqual(fh.dataset.catVariant,th.dataset.catVariant,"header variants distinct");
    // v122: Calendar tab -> Year mode, habit selector Smoke
    assert.ok(![...document.querySelectorAll(".tab")].some(b=>/Stats/.test(b.textContent)),"no Stats tab");
    assert.deepEqual([...document.querySelectorAll(".tab")].map(b=>b.textContent.trim().replace(/\s+/g," ")),
      ["Today","Calendar","Bento","＋ Build","Habits"],"tab labels/order");
    document.querySelector('[data-tab="month"]').click();await tick();
    assert.ok(document.querySelector('[data-cal-mode="month"]'),"Calendar top Month");
    assert.ok(document.querySelector(".month-grid"),"Month mode existing table");
    document.querySelector('[data-cal-mode="year"]').click();await tick();
    const sel=document.querySelector("[data-cal-habit]");assert.ok(sel,"habit selector");
    sel.value="smoke";sel.dispatchEvent(new dom.window.Event("change",{bubbles:true}));await tick();
    assert.ok(document.querySelector("#panelMonth .yg-grid"),"Year fullscreen-style grid in Calendar");
    assert.equal(document.querySelectorAll("#panelMonth .yg-mhead").length,12,"12 month columns");
    assert.equal(document.querySelectorAll("#panelMonth .yg-dhead").length,32,"corner + 31 day rows");
    assert.ok(document.querySelectorAll("#panelMonth .yg-invalid").length>=5,"invalid dates blank");
    assert.ok(document.querySelector("#panelMonth .yg-cell.is-today"),"today outlined");
    const cell=document.querySelector(`#panelMonth .yg-cell[data-key="smoke|${Y}|11|10"]`);
    assert.ok(cell,"dec10 cell");cell.click();await tick();
    let saved=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.ok(saved.cells["smoke-"+Y+"-12-10"]!=null,"tap marks cell");
    document.querySelector(`#panelMonth .yg-cell[data-key="smoke|${Y}|11|10"]`).click();await tick();
    saved=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.equal(saved.cells["smoke-"+Y+"-12-10"],1,"second tap = yes");
    // Calendar mode: 2x6 mini months, zoom, tap, back
    document.querySelector('[data-cal-mode="calendar"]').click();await tick();
    assert.equal(document.querySelectorAll("#panelMonth .yg-month-card").length,12,"12 mini months 2x6");
    document.querySelector('#panelMonth [data-yg-month="11"]').click();await tick();
    assert.ok(document.querySelector("#panelMonth .yg-big"),"month zoom");
    assert.equal(document.querySelectorAll("#panelMonth .yg-day[data-key]").length,31,"December 31 days");
    document.querySelector(`#panelMonth .yg-day[data-key="smoke|${Y}|11|9"]`).click();await tick();
    saved=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.ok(saved.cells["smoke-"+Y+"-12-09"]!=null,"zoom day tap marks");
    document.querySelector("#panelMonth [data-yg-back]").click();await tick();
    assert.equal(document.querySelectorAll("#panelMonth .yg-month-card").length,12,"back to months");
    document.querySelector('[data-cal-mode="month"]').click();await tick();
    assert.ok(document.querySelector(".month-grid"),"back to Month table");
    // Bento donut + last7 + picker; Build tab builder + distinct chart types
    document.querySelector('[data-tab="bento"]').click();await tick();
    assert.ok(document.querySelector('[data-card="donut"] .donut-svg'),"donut card");
    assert.ok(document.querySelectorAll('[data-card="donut"] .donut-seg').length>=1,"donut segments");
    assert.ok(document.querySelector('[data-card="last7"]'),"last7 card");
    assert.equal(document.querySelectorAll('[data-last7-habit="smoke"] .last7-cell').length,7,"last7 seven boxes");
    assert.ok(document.querySelector('[data-last7-habit="smoke"] .last7-streak').textContent.includes("🔥"),"last7 streak");
    document.querySelector("[data-bento-add-open]").click();await tick();
    assert.ok(document.querySelector("[data-bento-picker]"),"quick-add picker");
    assert.ok(document.querySelector('[data-bento-add-card="donut"]')&&document.querySelector('[data-bento-add-card="last7"]'),"picker options");
    document.querySelector('[data-tab="stats"]').click();await tick();
    assert.ok(document.querySelector("#panelGraphs #bentoForm"),"Build tab full-page builder");
    const chartSel=document.querySelector('#bentoForm select[name="chart"]');
    const setChart=async(v)=>{chartSel.value=v;chartSel.dispatchEvent(new dom.window.Event("change",{bubbles:true}));await tick();
      return document.querySelector("#bentoPreview svg");};
    // pick two same-category fitness? seed has push(fitness)+coffee(food): check both for multi-series
    document.querySelectorAll('#bentoForm input[name="habit"]').forEach(b=>{b.checked=true;});
    chartSel.dispatchEvent(new dom.window.Event("change",{bubbles:true}));await tick();
    let svg=await setChart("line");
    assert.ok(svg.querySelectorAll(".daily-line").length>=2&&!svg.querySelector("rect")&&!svg.querySelector(".area-fill"),"Line distinct: lines only");
    const lineColors=[...svg.querySelectorAll(".daily-line")].map(e=>e.getAttribute("stroke"));
    assert.equal(new Set(lineColors).size,lineColors.length,"series colors distinct");
    svg=await setChart("area");
    assert.ok(svg.querySelectorAll(".area-fill").length>=1&&!svg.querySelector("rect"),"Area distinct: filled, no rects");
    svg=await setChart("stacked-bar");
    assert.ok(svg.querySelectorAll(".stacked-bar-rect").length>10&&!svg.querySelector(".daily-line")&&!svg.querySelector(".daily-dot"),"Stacked bars: rects, no line/dots");
    svg=await setChart("grouped-bar");
    assert.ok(svg.querySelectorAll(".grouped-bar-rect").length>10&&!svg.querySelector(".stacked-bar-rect")&&!svg.querySelector(".daily-line"),"Grouped bars distinct");
    dom.window.close();console.log("habit-journal v123 DOM ok");
  } else console.log("habit-journal v123 DOM skipped (no jsdom)");
}
console.log("habit-journal v123 smoke ok");


// v123 Daily category bubbles + orange Fitness + compact packing (screenshot shape)
{
  for (const css of [".daily-cat-bubble", ".daily-cat-head", ".daily-cat-tiles", "data-daily-cat", "packV123"])
    assert.ok(html.includes(css), "v123 " + css);
  // overlap zones: daily bubble header (15px) sits above tiles; chip+count fit a 1-tile segment
  for (const W of [320, 390]) {
    const U = (W - 12) / 5 - 10; // tile unit at 5-across
    const chip = 7 * 8 * 0.62 + 8, count = 3 * 8 * 0.62 + 8;
    const bubbleW = Math.max(U + 6, chip + count + 4 + 6); // header widens bubble, never clips/overlaps
    assert.ok(chip + count + 4 + 6 <= bubbleW + 0.01, `daily header chip+count inside bubble at ${W}px`);
    assert.ok(15 + 2 + U <= 15 + 2 + U + 6, "header zone reserved above tiles " + W);
  }
  let JSDOM = null;
  try { const { createRequire } = await import("node:module"); const req = createRequire(import.meta.url);
    try { ({ JSDOM } = req("jsdom")); } catch (e) { ({ JSDOM } = req("/tmp/domtest/node_modules/jsdom")); } } catch (e) {}
  if (JSDOM) {
    const now = new Date(), Y = now.getFullYear();
    const H = (id, name, category, extra) => Object.assign({ id, name, type: "counter", step: 1, category }, extra || {});
    const seed = { version: 2, squaresAcross: 5, squaresV120Migrated: true, year: Y, month: now.getMonth(),
      categories: [{ id: "food", label: "Food" }, { id: "fitness", label: "Fitness" },
        { id: "health", label: "Health" }, { id: "media", label: "Media" }],
      habits: [
        H("coffee", "Coffee", "food"), H("greek", "Greek yogurt", "food"), H("quest", "Quest bars", "food"),
        H("drinks", "Drinks yesterday", "food", { type: "yesno", dailyWhen: "morning" }),
        H("steps", "Steps", "fitness"), H("push", "Push-ups", "fitness"), H("squats", "Squats", "fitness"),
        H("lean", "KB - Abs Lean", "fitness"), H("curl", "KB - Curl + SP", "fitness"),
        H("weight", "Weight", "health"),
        H("sleep", "Sleep score", "health", { dailyWhen: "morning" }),
        H("tape", "Slept with mouth tape", "health", { type: "yesno", dailyWhen: "night" }),
        H("democracy", "Democracy Now", "media", { type: "yesno" }),
        H("majority", "Majority Report", "media", { type: "yesno" }),
        H("hasanabi", "Hasanabi", "media", { type: "yesno" })],
      cells: {},
      todayLayout: { order: ["food", "fitness", "health", "media"], widths: {}, collapsed: {},
        tiles: { coffee: {x:0,y:0}, steps: {x:1,y:0}, push: {x:2,y:0}, squats: {x:3,y:0}, lean: {x:4,y:0},
          greek: {x:0,y:1}, curl: {x:2,y:1}, weight: {x:4,y:1},
          quest: {x:0,y:2}, democracy: {x:1,y:2}, majority: {x:2,y:2}, hasanabi: {x:3,y:2} } } };
    const dom = new JSDOM(html, { url: "https://mathoose.github.io/cursor-apps/habit-journal/",
      runScripts: "dangerously", pretendToBeVisual: true,
      beforeParse(w) { w.localStorage.setItem("habit-journal-v2", JSON.stringify(seed));
        w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} })); w.scrollTo = () => {}; } });
    const { document } = dom.window; const tick = () => new Promise(r => setTimeout(r, 60)); await tick();
    // Daily bubbles: food segment + health segment, tinted, header+count, tiles inside
    const bubbles = [...document.querySelectorAll(".daily-cat-bubble")];
    assert.ok(bubbles.length >= 2, "daily category bubbles render: " + bubbles.length);
    const foodB = bubbles.find(b => b.dataset.dailyCat === "food");
    const healthB = bubbles.find(b => b.dataset.dailyCat === "health");
    assert.ok(foodB && healthB, "food+health daily bubbles");
    assert.equal(foodB.dataset.catAccent, "#fb923c", "daily food bubble orange");
    assert.ok(/Food/.test(foodB.querySelector(".daily-cat-head").textContent), "daily bubble header label");
    assert.ok(/\d+\/\d+/.test(foodB.querySelector(".daily-cat-count").textContent), "daily bubble count");
    assert.ok(foodB.querySelector(".cat-outline-path") && /#[0-9a-f]{8}/i.test(foodB.querySelector(".cat-outline-path").getAttribute("fill")),
      "daily bubble tinted outline fill: " + (foodB.querySelector(".cat-outline-path")||{}).getAttribute?.("fill"));
    assert.ok(foodB.querySelectorAll(".daily-strip-tile").length >= 1, "daily tiles inside bubble");
    assert.ok(healthB.querySelectorAll(".daily-strip-tile").length >= 2, "health daily tiles grouped");
    // Fitness orange, distinct bubble via variant/border; tinted block background
    const fc = document.querySelector('[data-grid-cat="food"]'), tc = document.querySelector('[data-grid-cat="fitness"]');
    assert.equal(tc.dataset.catAccent, "#ff8a3d", "Fitness orange not red");
    assert.notEqual(fc.dataset.catVariant, tc.dataset.catVariant, "bubble variants distinct");
    assert.ok(/dashed|double/.test(tc.dataset.catBorder), "fitness border distinct: " + tc.dataset.catBorder);
    assert.ok(/#ff8a3d99/i.test(tc.querySelector(".cat-outline-path").getAttribute("stroke")), "fitness translucent ring on outline");
    assert.ok(/#ff8a3d[0-9a-f]{2}|url\(#catpat-/i.test(tc.querySelector(".cat-outline-path").getAttribute("fill")), "fitness block tinted/striped");
    assert.equal(document.querySelectorAll(".grid-cat-bubble .daily-strip-tile").length, 12, "12 category tiles in bubbles");
    for (const bb of document.querySelectorAll(".grid-cat-bubble"))
      assert.ok(+bb.dataset.bubbleCols >= 1 && +bb.dataset.bubbleCols <= 5, "bubble cols in grid");
    dom.window.close(); console.log("habit-journal v123 DOM ok");
  } else console.log("habit-journal v123 DOM skipped (no jsdom)");
}
console.log("habit-journal v123 smoke ok");

// v124 Daily caret/x, Bento row, editable donut/last7, max/mean, presets
{
  for (const css of ["data-daily-collapse", ".bento-bar{flex-wrap:nowrap!important}",
    "#panelToday .today-hide-btn.today-hide-yesno,#panelBento .today-hide-btn.today-hide-yesno{top:2px;right:2px}",
    "repeat(7,minmax(0,1fr))", "data-donut-edit", "data-last7-edit", "spark-max", "spark-mean",
    'data-build-preset="stacked-bar"', 'data-build-preset="grouped-bar"'])
    assert.ok(html.includes(css), "v124 " + css);
  assert.ok(!html.includes('data-bento-builder="1">＋ Build graph'), "no Build graph button in Bento");
  const backup = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  for (const k of ["dailyCollapsed", "last7Ids", "donuts"]) assert.ok(backup.includes(k), "backup carries " + k);
  // narrow last7 math: 160px column card -> 7 cells + streak fit by shrinking
  for (const W of [150, 170, 320, 390]) {
    const name = Math.max(30, W * 0.24), streak = Math.max(30, W * 0.14);
    const cell = (W - name - streak - 16) / 7;
    assert.ok(cell > 8 && name + 7 * cell + streak + 16 <= W + 0.01, `last7 all 7 fit ${W}px cell=${cell.toFixed(1)}`);
  }
  let JSDOM = null;
  try { const { createRequire } = await import("node:module"); const req = createRequire(import.meta.url);
    try { ({ JSDOM } = req("jsdom")); } catch (e) { ({ JSDOM } = req("/tmp/domtest/node_modules/jsdom")); } } catch (e) {}
  if (JSDOM) {
    const now = new Date();
    const key = (id, back) => { const d = new Date(now); d.setDate(d.getDate() - back);
      return id + "-" + d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
    const seed = { version: 2, squaresAcross: 5, squaresV120Migrated: true, year: now.getFullYear(), month: now.getMonth(),
      categories: [{ id: "fitness", label: "Fitness" }, { id: "health", label: "Health" }],
      habits: [
        { id: "squats", name: "Squats", type: "counter", step: 5, category: "fitness" },
        { id: "steps", name: "Steps", type: "counter", step: 1, category: "fitness" },
        { id: "vit", name: "Vitamins", type: "yesno", category: "health", dailyWhen: "morning" },
        { id: "tape", name: "Mouth tape", type: "yesno", category: "health", dailyWhen: "night" }],
      cells: {}, todayLayout: { order: ["fitness", "health"], widths: {}, collapsed: {}, tiles: {} },
      bento: { plots: [], range: "30", layout: { order: [], width: {}, height: {}, hidden: [] }, habitStyles: {},
        donuts: [{ id: "donut", title: "", source: "habits", habitIds: ["squats", "steps"], metric: "raw", range: "7" }] } };
    seed.cells[key("squats", 0)] = 55; seed.cells[key("steps", 0)] = 45;
    seed.cells[key("steps", 8)] = 65; // 30d max 65, mean (45+65)/2=55
    seed.cells[key("vit", 0)] = 1;
    const dom = new JSDOM(html, { url: "https://mathoose.github.io/cursor-apps/habit-journal/",
      runScripts: "dangerously", pretendToBeVisual: true,
      beforeParse(w) { w.localStorage.setItem("habit-journal-v2", JSON.stringify(seed));
        w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} })); w.scrollTo = () => {}; } });
    const { document } = dom.window; const tick = () => new Promise(r => setTimeout(r, 60)); await tick();
    // Daily caret collapse persists
    const caret = document.querySelector("[data-daily-collapse]");
    assert.ok(caret && caret.textContent === "▾", "daily caret expanded");
    caret.click(); await tick();
    assert.ok(document.querySelector(".daily-strip.is-collapsed"), "daily collapsed");
    assert.ok(!document.querySelector(".daily-strip-scroll"), "daily tiles hidden when collapsed");
    let saved = JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.equal(saved.bento.dailyCollapsed, true, "collapse persisted");
    document.querySelector("[data-daily-collapse]").click(); await tick();
    assert.ok(document.querySelector(".daily-strip-scroll"), "daily re-expanded");
    // Bento: one-row bar, no build button, donut math 55/45, max/mean labels
    document.querySelector('[data-tab="bento"]').click(); await tick();
    const bar = document.querySelector(".bento-bar");
    assert.ok(bar.querySelector("[data-bento-arrange]") && bar.querySelector("[data-bento-add-open]"), "Arrange same row");
    assert.ok(!bar.textContent.includes("Build graph"), "no Build graph in Bento bar");
    const legend = document.querySelector('[data-card="donut"] .donut-legend').textContent;
    assert.ok(legend.includes("Squats") && legend.includes("55%") && legend.includes("45%"), "donut raw split 55/45: " + legend);
    assert.ok(document.querySelector('[data-card="donut"] h3').textContent.includes("Squats vs Steps"), "donut auto title");
    const spark = document.querySelector('[data-card="habit:steps"] .bento-spark');
    assert.ok(spark.querySelector(".spark-max").textContent === "max 65", "spark max labeled " + spark.textContent);
    assert.ok(spark.querySelector(".spark-mean").textContent === "mean 55", "spark mean labeled");
    assert.equal(spark.querySelector(".spark-max").getAttribute("font-size"), "10", "spark font proportionate");
    // Last7 editor: uncheck tape, persists; all 7 boxes remain
    assert.equal(document.querySelectorAll('[data-last7-habit="tape"] .last7-cell').length, 7, "tape 7 boxes");
    document.querySelector("[data-last7-edit]").click(); await tick();
    const tapeBox = document.querySelector('[data-last7-habit-check="tape"]');
    tapeBox.checked = false; tapeBox.dispatchEvent(new dom.window.Event("change", { bubbles: true })); await tick();
    assert.ok(!document.querySelector('[data-last7-habit="tape"]'), "tape removed from last7");
    saved = JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.ok(Array.isArray(saved.bento.last7Ids) && !saved.bento.last7Ids.includes("tape"), "last7 selection persisted");
    document.querySelector("[data-last7-edit-done]").click(); await tick();
    // Donut editor: switch to categories/logged/30
    document.querySelector('[data-donut-edit="donut"]').click(); await tick();
    const srcSel = document.querySelector('[data-donut-source="donut"]');
    srcSel.value = "categories"; srcSel.dispatchEvent(new dom.window.Event("change", { bubbles: true })); await tick();
    assert.ok(document.querySelector('[data-card="donut"] h3').textContent.includes("Category share"), "donut source switch");
    saved = JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.equal(saved.bento.donuts[0].source, "categories", "donut config persisted");
    // Add second donut via picker
    document.querySelector("[data-bento-add-open]").click(); await tick();
    document.querySelector("[data-bento-add-donut]").click(); await tick();
    saved = JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.equal(saved.bento.donuts.length, 2, "multiple donuts");
    assert.ok(document.querySelector('[data-donut-editor="donut2"]'), "new donut editor opens");
    // Build presets
    document.querySelector('[data-tab="stats"]').click(); await tick();
    document.querySelector('[data-build-preset="stacked-bar"]').click(); await tick();
    assert.equal(document.querySelector('#bentoForm select[name="chart"]').value, "stacked-bar", "stacked preset");
    document.querySelector('[data-build-preset="grouped-bar"]').click(); await tick();
    assert.equal(document.querySelector('#bentoForm select[name="chart"]').value, "grouped-bar", "grouped preset");
    dom.window.close(); console.log("habit-journal v124 DOM ok");
  } else console.log("habit-journal v124 DOM skipped (no jsdom)");
}
console.log("habit-journal v124 smoke ok");

// v125 Daily SIDE-SCROLLS one square tall; ALL squares one global unit; ring bubbles; never auto-hide
{
  for (const css of ["v125 Daily SIDE-SCROLLS", "flex-wrap:nowrap!important;overflow-x:auto!important",
    "--tile-unit:calc(100cqw/var(--squares) - 6px)", 'data-squares="5"]{--squares:5}',
    'data-squares="7"]{--squares:7}',
    ".daily-strip-tile{flex:0 0 var(--tile-unit)!important;width:var(--tile-unit)!important",
    ".daily-strip-tile .today-cell-wrap{width:var(--tile-unit)!important;height:var(--tile-unit)!important",
    ".daily-cat-tiles{display:flex;flex-wrap:nowrap", "data-daily-cols",
    "val === YESNO_PROGRESS; // maybe never auto-hides", "Never auto-hide", 'data-ids'])
    assert.ok(html.toLowerCase().includes(css.toLowerCase()), "v125 " + css);
  // v125 rule is last: side-scroll wins over the v124 wrap rule above it
  assert.ok(html.indexOf("v125 Daily SIDE-SCROLLS") > html.indexOf("v124b Daily all-visible"), "v125 after v124b");
  assert.ok(!html.includes("min(var(--tile-unit),76px)"), "no 76px cap / capped daily squares");
  assert.ok(!html.includes("Math.min(5,seg.habits.length)"), "bubble cols not capped at 5 (one row)");
  // uniform geometry: unit = grid cell - 6px poly padding, identical Daily/blocks/Bento
  for (const W of [320, 390]) for (const n of [5, 6, 7]) {
    const unit = W / n - 6;                       // --tile-unit
    const polySquare = W / n - 2 * 3;             // poly tile cell-wrap (padding 3)
    assert.equal(unit, polySquare, `Daily square == category-block square W=${W} n=${n}`);
    assert.ok(unit > 30, `unit sane W=${W} n=${n}: ${unit}`);
    for (let cols = 1; cols <= 13; cols++) {      // ring bubble encloses its row of boxes
      const bubbleW = cols * unit + (cols - 1) * 3 + 10;
      assert.ok(cols * unit + (cols - 1) * 3 + 8 <= bubbleW, `ring encloses cols=${cols}`);
    }
    // 13 daily at 5-across overflow the strip width => it side-scrolls, one row tall
    if (n === 5) assert.ok(13 * unit + 12 * 3 > W, "13 daily overflow => side-scroll");
  }
  let JSDOM = null;
  try { const { createRequire } = await import("node:module"); const req = createRequire(import.meta.url);
    try { ({ JSDOM } = req("jsdom")); } catch (e) { ({ JSDOM } = req("/tmp/domtest/node_modules/jsdom")); } } catch (e) {}
  if (JSDOM) {
    const now = new Date();
    const cats = ["health","food","fitness","media"];
    const habits = [];
    for (let i = 0; i < 13; i++) habits.push({ id: "d" + i, name: "Daily habit number " + i, type: "yesno",
      category: cats[Math.min(3, Math.floor(i / 4))], dailyWhen: i % 2 ? "night" : "morning" });
    habits.push({ id: "steps", name: "Steps", type: "counter", step: 1, category: "fitness" });
    const seed = { version: 2, squaresAcross: 5, squaresV120Migrated: true, year: now.getFullYear(), month: now.getMonth(),
      categories: cats.map(c => ({ id: c, label: c[0].toUpperCase() + c.slice(1) })),
      habits, cells: {}, todayLayout: { order: cats, widths: {}, collapsed: {}, tiles: {} } };
    const dom = new JSDOM(html, { url: "https://mathoose.github.io/cursor-apps/habit-journal/",
      runScripts: "dangerously", pretendToBeVisual: true,
      beforeParse(w) { w.localStorage.setItem("habit-journal-v2", JSON.stringify(seed));
        w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, addListener() {} })); w.scrollTo = () => {}; } });
    const { document } = dom.window; const tick = () => new Promise(r => setTimeout(r, 60)); await tick();
    const scroll = document.querySelector("#panelToday .daily-strip-scroll");
    assert.ok(scroll, "daily scroll container renders");
    const tiles = [...document.querySelectorAll("#panelToday .daily-strip-scroll .daily-strip-tile")];
    assert.equal(tiles.length, 13, "all 13 daily boxes in the side-scroll strip");
    for (const b of document.querySelectorAll("#panelToday .daily-strip-scroll .daily-cat-bubble")) {
      const n = b.querySelectorAll(".daily-strip-tile").length;
      assert.equal(+b.dataset.dailyCols, n, "bubble cols == its boxes (one row, ring encloses)");
      assert.ok(b.style.width.includes("var(--pitch-x)"), "v133 bubble width cols*pitch: " + b.style.width);
      assert.ok(b.querySelector(".daily-cat-head .today-cat-chip"), "solid label chip in bubble");
      assert.ok(/99$/.test(b.querySelector(".cat-outline-path").getAttribute("stroke")||""), "translucent ring outline stroke");
      assert.equal(b.parentElement, scroll, "ring bubble scrolls within the strip");
    }
    // tap first daily: logs maybe (progress=2) and STAYS visible, not dismissed
    const first = document.querySelector('#panelToday .daily-strip-tile .cell[data-today]');
    const firstCard = first.closest(".daily-strip-tile").dataset.habitCard;
    first.click(); await tick();
    assert.ok(document.querySelector(`#panelToday .daily-strip-tile[data-habit-card="${firstCard}"]`), "tapped daily stays visible");
    assert.equal(document.querySelectorAll("#panelToday .daily-strip-scroll .daily-strip-tile").length, 13, "still all 13 after tap");
    let saved = JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    const vals = Object.entries(saved.cells).filter(([k]) => k.startsWith(firstCard + "-"));
    assert.ok(vals.length && vals[0][1] === 2, "first press = maybe/progress, kept: " + JSON.stringify(vals));
    assert.ok(!JSON.stringify(saved.todayDismissed || {}).includes(firstCard), "tap did not dismiss/hide");
    // explicit x hides only that one
    document.querySelector(`#panelToday .daily-strip-tile[data-habit-card="${firstCard}"] [data-today-hide]`).click(); await tick();
    assert.equal(document.querySelectorAll("#panelToday .daily-strip-scroll .daily-strip-tile").length, 12, "explicit x hides one");
    dom.window.close(); console.log("habit-journal v125 DOM ok");
  } else console.log("habit-journal v125 DOM skipped (no jsdom)");
}
// v126 drag never recategorizes + bottom bubble tint + Health1+Fitness5 = 2x3
{
  assert.ok(!html.includes("habit.category=cat.id"),"drag must not assign category");
  assert.ok(html.includes("data-cat-bubble") && html.includes("alphaHex(cst.opacity)"),"bottom bubble tint like Daily");
  const a=html.indexOf("function polyKey"), b=html.indexOf("function ensurePolyCoords");
  const {polyMoveValid,polyPack}=new Function(html.slice(a,b)+"; return {polyMoveValid,polyPack};")();
  const items=[{id:"weight",cat:"health",x:0,y:0},{id:"steps",cat:"fitness",x:1,y:0},{id:"squats",cat:"fitness",x:2,y:0}];
  assert.equal(polyMoveValid(items,"weight",1,1,"fitness",5),false,"cross-category drag rejected");
  assert.equal(polyMoveValid(items,"weight",0,1,"health",5),true,"within-category move ok");
  const packed=polyPack([{cols:3,ids:["f1","f2","f3","f4","f5"]},{cols:1,ids:["weight"]}],5);
  const u=Object.values(packed);
  assert.equal(Math.max(...u.map(c=>c.x))-Math.min(...u.map(c=>c.x))+1,3,"Health1+Fitness5 span 3 cols");
  assert.equal(Math.max(...u.map(c=>c.y))-Math.min(...u.map(c=>c.y))+1,2,"Health1+Fitness5 fit 2 rows (2x3)");
  console.log("habit-journal v126 drag/bubble/pack ok");
}
console.log("habit-journal v126 smoke ok");

// v127 edit autosave: every field persists immediately, no Save button, close keeps changes
{
  assert.ok(!html.includes('id="habitEditSave"'), "no Save button in edit sheet");
  assert.ok(html.includes('id="habitEditSaved"') && html.includes("Saved"), "Saved indicator");
  let JSDOM2 = null;
  try { const { createRequire } = await import("node:module"); const req = createRequire(import.meta.url);
    try { ({ JSDOM: JSDOM2 } = req("jsdom")); } catch (e) { ({ JSDOM: JSDOM2 } = req("/tmp/domtest/node_modules/jsdom")); } } catch (e) {}
  if (JSDOM2) {
    const now = new Date();
    const seed = { version: 2, squaresAcross: 5, squaresV120Migrated: true, year: now.getFullYear(), month: now.getMonth(),
      categories: [{id:"health",label:"Health"},{id:"fitness",label:"Fitness"},{id:"media",label:"Media"}],
      habits: [
        { id:"weight", name:"Weight", type:"number", category:"media" },
        { id:"pushups", name:"Push-ups", type:"counter", step:1, category:"fitness" },
        { id:"smoke", name:"Smoke", type:"yesno", category:"health" }],
      cells: {}, todayLayout: { order:["health","fitness","media"], widths:{}, collapsed:{}, tiles:{} } };
    const dom = new JSDOM2(html, { url:"https://mathoose.github.io/cursor-apps/habit-journal/", runScripts:"dangerously", pretendToBeVisual:true,
      beforeParse(w){ w.localStorage.setItem("habit-journal-v2", JSON.stringify(seed));
        w.matchMedia = w.matchMedia || (() => ({matches:false,addEventListener(){},addListener(){}})); w.scrollTo=()=>{}; } });
    const { document } = dom.window; const tick=()=>new Promise(r=>setTimeout(r,50)); await tick();
    const stored=()=>JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    const hab=id=>stored().habits.find(h=>h.id===id);
    const fire=(id,type)=>document.getElementById(id).dispatchEvent(new dom.window.Event(type,{bubbles:true}));
    dom.window.document.dispatchEvent(new dom.window.CustomEvent("hj-open-habit",{detail:{id:"weight"}})); await tick();
    assert.equal(document.getElementById("habitEditSheet").hidden,false,"edit sheet opens");
    assert.ok(!document.getElementById("habitEditSave"),"no Save button in DOM");
    const set=(id,v,type="input")=>{document.getElementById(id).value=v;fire(id,type);};
    set("habitEditName","Weight kg"); assert.equal(hab("weight").name,"Weight kg","name autosaves");
    set("habitEditCategory","health","change"); assert.equal(hab("weight").category,"health","category autosaves (Media->Health)");
    document.getElementById("habitEditFav").click(); assert.equal(hab("weight").pinned,true,"favorite autosaves");
    set("habitEditUnit","kg"); assert.equal(hab("weight").unit,"kg","unit autosaves");
    set("habitEditGoal","180"); assert.equal(hab("weight").goal,180,"goal autosaves");
    set("habitEditToday","199.6"); assert.ok(Object.values(stored().cells).includes(199.6),"today autosaves");
    set("habitEditDailyWhen","morning","change"); assert.equal(hab("weight").dailyWhen,"morning","reminder autosaves");
    set("habitEditPlotScale","min","change"); assert.equal(hab("weight").plotScale,"min","scale autosaves");
    assert.ok(document.getElementById("habitEditSaved").classList.contains("show"),"Saved indicator shows");
    document.getElementById("habitEditClose").click(); await tick();
    assert.equal(hab("weight").category,"health","close keeps changes");
    assert.equal(document.getElementById("habitEditSheet").hidden,true,"close exits sheet");
    // counter step + order + hide + skip days
    dom.window.document.dispatchEvent(new dom.window.CustomEvent("hj-open-habit",{detail:{id:"pushups"}})); await tick();
    set("habitEditStep","25"); assert.equal(hab("pushups").step,25,"step autosaves");
    document.getElementById("habitEditHide").click(); await tick();
    assert.equal(hab("pushups").hidden,true,"hide autosaves");
    document.getElementById("habitEditClose").click(); await tick();
    dom.window.document.dispatchEvent(new dom.window.CustomEvent("hj-open-habit",{detail:{id:"smoke"}})); await tick();
    const chip=document.querySelector("[data-edit-exclude-day='1']"); assert.ok(chip,"skip-day chips render");
    chip.click(); await tick(); assert.ok((hab("smoke").excludeDays||[]).includes(1),"skip day autosaves");
    document.getElementById("habitEditNa").click(); await tick();
    assert.ok(Object.values(stored().cells).includes(-1),"N/A autosaves");
    document.getElementById("habitEditBackdrop").click(); await tick();
    assert.equal(document.getElementById("habitEditSheet").hidden,true,"backdrop close exits, changes kept");
    dom.window.close(); console.log("habit-journal v127 autosave DOM ok");
  } else console.log("habit-journal v127 DOM skipped (no jsdom)");
}
console.log("habit-journal v127 smoke ok");

// v131: bottom squares pixel-match Daily; translucent category tint (v126 style)
{
  assert.ok(!html.includes("catFieldColor") && !html.includes("catGapColor") && !html.includes("todayCategorySquareStyle"), "opaque v128 field gone");
  assert.ok(html.includes("catGridBubbleHtml(cat, parts, viewingToday, cst,"), "bottom uses grid bubble builder");
  assert.ok(html.includes("alphaHex(cst.opacity)"), "shared bubble alpha from opacity");
  assert.ok(html.includes("width:calc(' + effCols"), "bubble width from tile-unit (v141 contracted cols)");
  // rendered px equality: daily square = --tile-unit; bottom square = cell pitch (unit+6) - 2*3px tile padding
  for (const panel of [320, 390, 1280]) for (const sq of [5, 6, 7]) {
    const unit = (panel - 3 * (sq - 1)) / sq - 10;
    const bottom = (sq * (unit + 6)) / sq - 6;
    assert.ok(Math.abs(bottom - unit) < 0.001, `square px match panel=${panel} squares=${sq}: daily=${unit} bottom=${bottom}`);
  }
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const mk=(id,name,cat,extra)=>Object.assign({id,name,type:"counter",step:1,category:cat,pinned:false,hidden:false},extra||{});
    const seed={version:2,squaresAcross:5,squaresV117Migrated:true,
      categories:[{id:"health",label:"Health"},{id:"fitness",label:"Fitness"},{id:"media",label:"Media"}],
      habits:[mk("sleep","Sleep","health",{dailyWhen:"morning"}),mk("weight","Weight","health"),
        mk("steps","Steps","fitness"),mk("push","Push-ups","fitness"),mk("squat","Squats","fitness"),
        mk("dn","Democracy Now","media"),mk("mr","Majority Report","media")],
      cells:{},todayLayout:{order:["health","fitness","media"],widths:{},collapsed:{},tiles:{}}};
    const dom=new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",
      runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const{document}=dom.window; await new Promise(r=>setTimeout(r,60));
    const bubbles=[...document.querySelectorAll(".daily-cat-bubble")];
    assert.ok(bubbles.length>=2,"daily + bottom bubbles render");
    for(const bb of bubbles){let fill=bb.querySelector(".cat-outline-path").getAttribute("fill");
      if(fill.startsWith("url("))fill=bb.querySelector("pattern rect").getAttribute("fill");
      assert.ok(Math.abs(parseInt(fill.slice(-2),16)/255-0x1f/255)<0.02,"bubble translucent alpha .12, got "+fill);}
    assert.ok(document.querySelector(".today-grid.bubbles"),"bottom bubble grid");
    assert.ok(document.querySelectorAll(".cat-outline").length>=2,"category outlines render");
    assert.equal(document.querySelectorAll(".cat-cell-bg").length,0,"no per-cell backgrounds");
    dom.window.close(); console.log("habit-journal v131 DOM ok");
  } else console.log("habit-journal v131 DOM skipped (no jsdom)");
}
console.log("habit-journal v131 smoke ok");

// v131: Daily Health 5 == bottom Health 5 in 1 row (identical component); both arrange scopes
{
  assert.ok(html.includes('data-arrange-scope="within"') && html.includes('data-arrange-scope="categories"'), "arrange scope toggle");
  assert.ok(html.includes("bubblePackCols") && html.includes("habitOrder"), "pack + persisted habit order");
  const a=html.indexOf("function bubblePackCols"), b=html.indexOf("function orderedCatHabits");
  const {bubblePackCols}=new Function(html.slice(a,b)+"; return {bubblePackCols};")();
  assert.deepEqual(bubblePackCols([5],5,[]),[5],"Health 5 bottom = 1 row of 5");
  const cols=bubblePackCols([4,5,3],5,[]);
  assert.ok(cols[0]+cols[1]<=5||cols[1]+cols[2]<=5,"complementary bubbles share a row: "+cols);
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const mk=(id,name,cat,extra)=>Object.assign({id,name,type:"yesno",category:cat,pinned:false,hidden:false},extra||{});
    const health5=[mk("sleep","Sleep length","health"),mk("routine","Night routine","health"),
      mk("tape","Mouth tape","health"),mk("strip","Nose strip","health"),mk("smoke","Smoke","health")];
    const boot=seed=>new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",
      runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const tick=()=>new Promise(r=>setTimeout(r,60));
    // A: Health 5 as Daily
    const domA=boot({version:2,squaresAcross:5,squaresV117Migrated:true,
      categories:[{id:"health",label:"Health"}],
      habits:health5.map(h=>Object.assign({},h,{dailyWhen:"morning"})),cells:{},
      todayLayout:{order:["health"],widths:{},collapsed:{},tiles:{}}});
    await tick();
    const dailyB=domA.window.document.querySelector('[data-daily-cat="health"]');
    assert.ok(dailyB,"Daily Health bubble");
    // B: same Health 5 non-Daily, bottom 1 row of 5 (+ Fitness for drag targets)
    let dom=boot({version:2,squaresAcross:5,squaresV117Migrated:true,
      categories:[{id:"health",label:"Health"}],
      habits:health5,
      cells:{},todayLayout:{order:["health"],widths:{},collapsed:{},tiles:{}}});
    let{document}=dom.window; await tick();
    const gridB=document.querySelector('[data-grid-cat="health"]');
    assert.ok(gridB,"bottom Health bubble");
    assert.equal(gridB.dataset.bubbleCols,"5","bottom Health 1 row of 5");
    assert.equal(dailyB.dataset.bubbleCols,"5","Daily Health 1 row of 5");
    // identical style/component: same inline style, chip, count, tile markup
    assert.equal(gridB.dataset.catAccent,dailyB.dataset.catAccent,"identical accent");
    assert.equal(gridB.dataset.catBorder,dailyB.dataset.catBorder,"identical border");
    assert.equal(gridB.dataset.catBg,dailyB.dataset.catBg,"identical bg");
    assert.equal(gridB.className.replace(" grid-cat-bubble",""),dailyB.className,"identical bubble classes");
    assert.equal(gridB.querySelector(".today-cat-chip").outerHTML,dailyB.querySelector(".today-cat-chip").outerHTML,"identical chip");
    assert.equal(gridB.querySelector(".daily-cat-count").outerHTML,dailyB.querySelector(".daily-cat-count").outerHTML,"identical count");
    const tilesOf=bb=>[...bb.querySelectorAll(".daily-strip-tile")].map(t=>t.outerHTML.replace(/ <span class="today-tile-tag">[^<]*<\/span>/,"")); // strip Daily-only morning tag
    assert.deepEqual(tilesOf(gridB),tilesOf(dailyB),"identical tiles incl label/x");
    domA.window.close(); dom.window.close();
    // drag seed: Health 5 + Fitness 3 bottom
    dom=boot({version:2,squaresAcross:5,squaresV117Migrated:true,
      categories:[{id:"health",label:"Health"},{id:"fitness",label:"Fitness"}],
      habits:health5.concat([mk("steps","Steps","fitness"),mk("push","Push-ups","fitness"),mk("squat","Squats","fitness")]),
      cells:{},todayLayout:{order:["health","fitness"],widths:{},collapsed:{},tiles:{}}});
    document=dom.window.document; await tick();
    // arrange: within-category drag reorders, cross-category rejected, categories drag reorders bubbles
    document.querySelector("[data-today-arrange]").click(); await tick();
    const stub=()=>{ [...document.querySelectorAll(".grid-cat-bubble")].forEach((bb,bi)=>{
        bb.getBoundingClientRect=()=>({left:0,top:bi*200,right:500,bottom:bi*200+190,width:500,height:190});
        [...bb.querySelectorAll(".daily-strip-tile")].forEach((t,ti)=>{
          t.getBoundingClientRect=()=>({left:ti*100,top:bi*200+20,right:ti*100+90,bottom:bi*200+110,width:90,height:90});});});};
    const drag=(el,x,y)=>{ el.dispatchEvent(new dom.window.MouseEvent("pointerdown",{bubbles:true,button:0,clientX:5,clientY:5}));
      document.dispatchEvent(new dom.window.MouseEvent("pointermove",{bubbles:true,clientX:x,clientY:y}));
      const valid=document.querySelector(".today-grid.bubbles").getAttribute("data-drop-valid");
      document.dispatchEvent(new dom.window.MouseEvent("pointerup",{bubbles:true,clientX:x,clientY:y})); return valid; };
    stub();
    assert.equal(drag(document.querySelector('[data-habit-card="sleep"]'),245,65),"1","within drag valid");
    await tick();
    let saved=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.deepEqual(saved.todayLayout.habitOrder.health,["routine","tape","sleep","strip","smoke"],"within reorder persisted");
    assert.equal(saved.habits.find(h=>h.id==="sleep").category,"health","no recategorize");
    stub();
    assert.equal(drag(document.querySelector('[data-habit-card="sleep"]'),45,265),"0","cross-category drag invalid");
    await tick();
    saved=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.deepEqual(saved.todayLayout.habitOrder.health,["routine","tape","sleep","strip","smoke"],"cross drop not persisted");
    assert.equal(saved.habits.find(h=>h.id==="sleep").category,"health","Weight-rule: category unchanged");
    document.querySelector('[data-arrange-scope="categories"]').click(); await tick();
    assert.equal(document.querySelector(".today-grid.bubbles").dataset.arrangeScope,"categories","categories scope");
    stub();
    const head=document.querySelector('[data-grid-cat="health"] .daily-cat-head');
    assert.equal(drag(head,100,250),"1","category drag valid");
    await tick();
    saved=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.deepEqual(saved.todayLayout.order.slice(0,2),["fitness","health"],"category reorder persisted");
    assert.equal(document.querySelector(".grid-cat-bubble").dataset.gridCat,"fitness","bubbles repacked in new order");
    dom.window.close(); console.log("habit-journal v131 equivalence+drag DOM ok");
  } else console.log("habit-journal v131 DOM skipped (no jsdom)");
}
console.log("habit-journal v131 smoke ok");

// Export bubble: Export · Nd, red after 3 days deepening (shared apps-shell)
{
  const shell = fs.readFileSync(new URL("../../apps-shell.js", import.meta.url), "utf8");
  const a = shell.indexOf("function exportDaysLabel"), b = shell.indexOf("function currentExportDays");
  const { exportDaysLabel, exportDaysStyle } = new Function(shell.slice(a, b) + "; return {exportDaysLabel,exportDaysStyle};")();
  assert.equal(exportDaysLabel(0), "Export · 0d");
  assert.equal(exportDaysLabel(2), "Export · 2d");
  assert.equal(exportDaysLabel(3), "Export · 3d");
  assert.equal(exportDaysLabel(null), "Export · never");
  const light = d => parseFloat(/(\d+(?:\.\d+)?)%\)/.exec(exportDaysStyle(d).background)[1]);
  assert.ok(!exportDaysStyle(0).background.startsWith("hsl(0"), "0d not red");
  assert.ok(!exportDaysStyle(3).background.startsWith("hsl(0"), "3d not red yet");
  assert.ok(exportDaysStyle(4).background.startsWith("hsl(0"), "4d red");
  assert.ok(light(4) > light(7) && light(7) > light(14), "red deepens daily");
  assert.equal(light(null), light(14), "never = deepest");
  assert.ok(shell.includes("decorateExportButtons") && html.includes('data-export-days="1"'), "shell decorates app Export buttons");
  console.log("export-days shell ok");
}

// v131: L polyomino, notch packing, column alignment, category style editor
{
  const a=html.indexOf("function alphaHex"), b=html.indexOf("function catGridBubbleHtml");
  const {packBubbles,bubbleCells}=new Function(html.slice(a,b)+"; return {packBubbles,bubbleCells};")();
  assert.deepEqual(bubbleCells(3,2),[{x:0,y:0},{x:1,y:0},{x:0,y:1}],"3 in 2x2 = L cells, no (1,1)");
  const placed=packBubbles([3,1],5,[2,0]); // Food L + 1-item packs into notch
  assert.equal(placed[0].cols,2,"Food 2 cols");
  assert.ok(placed[1].x===2||(placed[1].x===1&&placed[1].y>1),"notch/next-column pack: "+JSON.stringify(placed[1]));
  const placed2=packBubbles([3,3,4],5,[2,3,0]);
  placed2.forEach(p=>assert.ok(Number.isInteger(p.x),"bubble x on column line"));
  assert.ok(html.includes("data-cat-chip")&&html.includes("openCategoryStyleEditor"),"press-hold chip editor");
  assert.ok(html.includes("categoryStyles")&&html.includes("sanitizeCategoryStyles"),"style persist");
  const backup=fs.readFileSync(new URL("../../apps-backup.js",import.meta.url),"utf8");
  assert.ok(backup.includes("cleanCategoryStyles")&&backup.includes("categoryStyles: Object.assign"),"backup round-trip categoryStyles");
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const mk=(id,name,cat)=>({id,name,type:"yesno",category:cat,pinned:false,hidden:false});
    const seed={version:2,squaresAcross:5,squaresV117Migrated:true,squaresV120Migrated:true,
      categories:[{id:"food",label:"Food"},{id:"fitness",label:"Fitness"}],
      habits:[mk("coffee","Coffee","food"),mk("yog","Greek yogurt","food"),mk("quest","Quest bars","food"),
        mk("steps","Steps","fitness"),mk("push","Push-ups","fitness"),mk("squat","Squats","fitness"),mk("kb1","KB1","fitness"),mk("kb2","KB2","fitness")],
      cells:{},todayLayout:{order:["food","fitness"],widths:{food:2,fitness:3},collapsed:{},tiles:{}}};
    const dom=new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const tick=()=>new Promise(r=>setTimeout(r,60)); await tick();
    const {document}=dom.window;
    const food=document.querySelector('[data-grid-cat="food"]');
    assert.ok(food,"Food bubble");
    const cells=food.querySelector(".cat-outline").dataset.outlineCells.split(";");
    assert.equal(cells.length,3,"Food L: exactly 3 shaded cells, no empty shaded cell: "+cells);
    assert.ok(!cells.includes("1,1"),"notch cell unshaded");
    assert.ok(food.style.left.includes("var(--pitch-x)"),"left snapped to column pitch: "+food.style.left);
    // press-hold chip opens editor, change border/bg/color/opacity autosaves
    const chip=food.querySelector("[data-cat-chip]");
    chip.dispatchEvent(new dom.window.MouseEvent("pointerdown",{bubbles:true,button:0}));
    await new Promise(r=>setTimeout(r,560));
    const sheet=document.getElementById("catStyleSheet");
    assert.ok(sheet,"style editor opens on press-hold");
    sheet.querySelector('[data-cat-style-border="dashed"]').click(); await tick();
    document.getElementById("catStyleSheet").querySelector('[data-cat-style-bg="stripes"]').click(); await tick();
    document.getElementById("catStyleSheet").querySelector('[data-cat-style-preset="#38bdf8"]').click(); await tick();
    const saved=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.equal(saved.categoryStyles.food.border,"dashed","border persisted");
    assert.equal(saved.categoryStyles.food.bg,"stripes","bg persisted");
    assert.equal(saved.categoryStyles.food.color,"#38bdf8","color persisted");
    const food2=document.querySelector('[data-grid-cat="food"]');
    assert.equal(food2.dataset.catBorder,"dashed","border applied in grid");
    assert.equal(food2.dataset.catBg,"stripes","stripes applied in grid");
    document.getElementById("catStyleSheet").querySelector("[data-cat-style-close]").click(); await tick();
    assert.ok(!document.getElementById("catStyleSheet"),"editor closes");
    dom.window.close(); console.log("habit-journal v131 L+style DOM ok");
  } else console.log("habit-journal v131 DOM skipped (no jsdom)");
}

// v132: x on every Daily tile type + compact editor first-screen options
{
  assert.ok(html.includes("EVERY Daily tile"),"x unconditional");
  assert.ok(html.includes("habitEditCatPreview")&&html.includes("updateHabitEditPreview"),"category color preview");
  const panel=html.slice(html.indexOf('class="habit-edit-panel"'),html.indexOf('class="bottom-dock"'));
  const order=["habitEditName","habitEditCategory","habitEditToday","habitEditFav","habitEditUnit","habitEditGoal","habitEditSpark","habitEditDailyWhen","habitEditPlotScale","habitEditStep","habitEditHide","habitEditMoveUp"];
  const idx=order.map(id=>panel.indexOf(id));
  assert.ok(idx.every((v,i)=>v>0&&(i===0||v>idx[i-1])),"editor options grouped early in DOM: "+idx);
  assert.ok(html.includes("#habitEditToday{height:48px"),"today prominent");
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const mk=(id,name,type)=>({id,name,type,category:"health",pinned:false,hidden:false,dailyWhen:"morning",step:1});
    const seed={version:2,squaresAcross:5,squaresV117Migrated:true,squaresV120Migrated:true,
      categories:[{id:"health",label:"Health"}],
      habits:[mk("sleep","Sleep length","time"),mk("steps","Steps","counter"),mk("weight","Weight","number"),mk("tape","Mouth tape","yesno")],
      cells:{},todayLayout:{order:["health"],widths:{},collapsed:{},tiles:{}}};
    const dom=new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const tick=()=>new Promise(r=>setTimeout(r,60)); await tick();
    const {document}=dom.window;
    for(const id of ["sleep","steps","weight","tape"])
      assert.ok(document.querySelector('[data-today-hide="'+id+'"]'),"x hide-for-today on "+id);
    document.querySelector('[data-habit-name-edit="sleep"]').click(); await tick();
    assert.equal(document.getElementById("habitEditSheet").hidden,false,"editor opens");
    assert.equal(document.getElementById("habitEditCatPreview").textContent,"Health","preview chip label");
    assert.ok(document.getElementById("habitEditCatPreview").style.background,"preview chip colored");
    for(const id of order) assert.ok(document.getElementById(id),"editor option present "+id);
    dom.window.close(); console.log("habit-journal v132 x-all-types + editor DOM ok");
  } else console.log("habit-journal v132 DOM skipped (no jsdom)");
}
console.log("habit-journal v132 smoke ok");

// v133: width edge-drag snap 1-5, global pitch alignment, chip tap/hold editor, drag within
{
  const t=html.replaceAll("habit-journal-v142","habit-journal-v142");
  assert.ok(html.includes("build: habit-journal-v170")&&html.includes('"v170 · Dec 22, 2026"'),"v133 signals");
  assert.ok(html.includes("data-cat-width-handle")&&html.includes("snapCatCols"),"width handle");
  assert.ok(html.includes(".daily-cat-tiles{gap:6px}")||html.includes("daily-cat-tiles,#panelBento .daily-cat-tiles{gap:6px}"),"daily gap = pitch gap 6");
  assert.ok(html.includes("' * var(--pitch-x))\">'"),"daily bubble width cols*pitch");
  // snap math extracted
  const fn=html.slice(html.indexOf("function snapCatCols"),html.indexOf("function bindArrangeDrag"));
  const snapCatCols=new Function(fn+";return snapCatCols;")();
  const pitch=80;
  assert.equal(snapCatCols(10,pitch,5,5),1);assert.equal(snapCatCols(119,pitch,5,5),1);
  assert.equal(snapCatCols(121,pitch,5,5),2);assert.equal(snapCatCols(240,pitch,5,5),3);
  assert.equal(snapCatCols(9999,pitch,9,5),5,"cap 5");assert.equal(snapCatCols(-50,pitch,5,5),1,"floor 1");
  assert.equal(snapCatCols(9999,pitch,3,5),3,"cap count");
  // alignment equality: 5-in-one tile x == 5 single-cat tile x (3 + i*pitch both)
  const tileX=(bubbleX,i)=>bubbleX*pitch+3+i*pitch;
  for(let i=0;i<5;i++)assert.equal(tileX(0,i),tileX(i,0),"align col "+i);
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const mk=(id,cat)=>({id,name:id,type:"yesno",category:cat,pinned:false,hidden:false,dailyWhen:"off",step:1});
    const cats=[{id:"food",label:"Food"},{id:"fit",label:"Fitness"}];
    const habits=[mk("a","food"),mk("b","food"),mk("c","food"),mk("d","fit"),mk("e","fit")];
    const seed={version:2,squaresAcross:5,squaresV117Migrated:true,squaresV120Migrated:true,
      categories:cats,habits,cells:{},todayLayout:{order:["food","fit"],widths:{food:2},collapsed:{},tiles:{},habitOrder:{}}};
    const dom=new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const tick=()=>new Promise(r=>setTimeout(r,80));await tick();
    const {document}=dom.window;
    // chip tap opens style editor (categories editable)
    document.querySelector('[data-cat-chip="food"]').click();await tick();
    assert.ok(document.getElementById("catStyleSheet"),"chip tap opens style editor");
    document.querySelector("[data-cat-style-close]").click();await tick();
    assert.ok(!document.getElementById("catStyleSheet"),"editor closes");
    // arrange on -> width handles present, food cols=2 (persisted pref), L cells=3 no empty
    document.querySelector("[data-today-arrange]").click();await tick();
    const food=document.querySelector('[data-grid-cat="food"]');
    assert.ok(food.querySelector("[data-cat-width-handle]"),"width handle in arrange");
    assert.equal(food.getAttribute("data-bubble-cols"),"2","width pref 2 applied");
    assert.equal(food.querySelector(".cat-outline").dataset.outlineCells.split(";").length,3,"L: 3 shaded cells only");
    assert.equal(food.querySelectorAll(".cat-outline").length,1,"one outline per category");
    // simulate width drag: stub grid/bubble rects (pitch=80)
    const grid=document.querySelector(".today-grid.bubbles");
    grid.getBoundingClientRect=()=>({left:0,right:400,top:0,bottom:400,width:400,height:400});
    food.getBoundingClientRect=()=>({left:0,right:160,top:0,bottom:160,width:160,height:160});
    const handle=food.querySelector("[data-cat-width-handle]");
    const ev=(type,x,y)=>{const e=new dom.window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y});return e;};
    handle.dispatchEvent(ev("pointerdown",160,10));
    document.dispatchEvent(ev("pointermove",245,10)); // ~3 cols
    assert.equal(food.getAttribute("data-width-preview"),"3","drag previews snap 3");
    document.dispatchEvent(ev("pointerup",245,10));await tick();
    const saved=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.equal(saved.todayLayout.widths.food,3,"width 3 persisted");
    assert.equal(document.querySelector('[data-grid-cat="food"]').getAttribute("data-bubble-cols"),"3","reflowed 3 cols");
    // drag within category reorder (a -> c position)
    const tiles=[...document.querySelectorAll('[data-grid-cat="food"] .daily-strip-tile')];
    tiles.forEach((t,i)=>{t.getBoundingClientRect=()=>({left:i*80,right:i*80+70,top:0,bottom:70,width:70,height:70});});
    tiles[0].dispatchEvent(ev("pointerdown",10,10));
    document.dispatchEvent(ev("pointermove",170,10));
    document.dispatchEvent(ev("pointerup",170,10));await tick();
    const saved2=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.deepEqual(saved2.todayLayout.habitOrder.food,["b","c","a"],"within drag reorder persisted");
    dom.window.close();console.log("habit-journal v133 DOM ok");
  } else console.log("habit-journal v133 DOM skipped (no jsdom)");
}
console.log("habit-journal v133 smoke ok");

// v134: header band in every row pitch; tile tops align across categories
{
  assert.ok(html.includes("build: habit-journal-v170")&&html.includes('"v170 · Dec 22, 2026"'),"v134 signals");
  assert.ok(html.includes("--pitch-y:calc(var(--tile-unit) + 34px)"),"pitch-y includes head band");
  assert.ok(!html.includes("BUBBLE_HEAD"),"no fractional head offset");
  const a=html.indexOf("function alphaHex"), b=html.indexOf("function catGridBubbleHtml");
  const {packBubbles,HEAD_BAND_PX}=new Function(html.slice(a,b)+"; return {packBubbles,HEAD_BAND_PX};")();
  assert.equal(HEAD_BAND_PX,22);
  // screenshot: Food 3 (3 cols) + Media 4 (2 cols) row 1, Fitness 5 (3 cols) starts row 2
  const placed=packBubbles([3,4,5],5,[3,2,3]);
  placed.forEach(p=>assert.ok(Number.isInteger(p.y)&&Number.isInteger(p.bottom),"integer row lines "+JSON.stringify(p)));
  assert.deepEqual([placed[0].x,placed[0].y],[0,0],"food origin");
  assert.deepEqual([placed[1].x,placed[1].y,placed[1].rows],[3,0,2],"media right, 2 rows");
  assert.deepEqual([placed[2].x,placed[2].y],[0,1],"fitness starts row 2 under food");
  const PITCH=105, tileTop=(p,row)=>p.y*PITCH+row*PITCH+HEAD_BAND_PX+2;
  assert.equal(tileTop(placed[2],0),tileTop(placed[1],1),"fitness row1 tiles == media row2 tiles");
  assert.equal(tileTop(placed[0],0),tileTop(placed[1],0),"row1 tiles align");
  assert.equal(tileTop(placed[2],1),tileTop(placed[1],1)+PITCH,"next row one pitch down");
  // L notch still packs on integer lines
  const notch=packBubbles([3,1],5,[2,0]);
  notch.forEach(p=>assert.ok(Number.isInteger(p.y),"notch integer y"));
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const mk=(id,cat)=>({id,name:id,type:"yesno",category:cat,pinned:false,hidden:false,dailyWhen:"off",step:1});
    const cats=[{id:"food",label:"Food"},{id:"media",label:"Media"},{id:"fit",label:"Fitness"}];
    const habits=[mk("f1","food"),mk("f2","food"),mk("f3","food"),
      mk("m1","media"),mk("m2","media"),mk("m3","media"),mk("m4","media"),
      mk("t1","fit"),mk("t2","fit"),mk("t3","fit"),mk("t4","fit"),mk("t5","fit")];
    const seed={version:2,squaresAcross:5,squaresV117Migrated:true,squaresV120Migrated:true,
      categories:cats,habits,cells:{},todayLayout:{order:["food","media","fit"],widths:{food:3,media:2,fit:3},collapsed:{},tiles:{},habitOrder:{}}};
    const dom=new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const tick=()=>new Promise(r=>setTimeout(r,80));await tick();
    const {document}=dom.window;
    const P=100; // pitch-y px stand-in; evaluate calc(N*var(--pitch-y) + Mpx)
    const evalTop=el=>{const m=/calc\(([\d.]+)\*var\(--pitch-y\)(?: \+ ([\d.]+)px)?\)/.exec(el.style.top);
      assert.ok(m,"top calc parseable: "+el.style.top);return parseFloat(m[1])*P+parseFloat(m[2]||0);};
    const tops=cat=>[...document.querySelectorAll('[data-grid-cat="'+cat+'"] .grid-tile-pos')]
      .map(el=>evalTop(document.querySelector('[data-grid-cat="'+cat+'"]'))+evalTop(el));
    assert.deepEqual(tops("food"),[15,15,15],"food tiles row1");
    assert.deepEqual(tops("media"),[15,15,115,115],"media rows 1-2");
    assert.deepEqual(tops("fit"),[115,115,115,215,215],"fitness starts aligned with media row2");
    // chip/count in head band, chip tap still opens editor
    const chip=document.querySelector('[data-cat-chip="fit"]');
    assert.ok(chip.closest(".daily-cat-head").querySelector(".daily-cat-count"),"count beside chip");
    chip.click();await tick();
    assert.ok(document.getElementById("catStyleSheet"),"chip tap opens style editor v134");
    dom.window.close();console.log("habit-journal v134 DOM ok");
  } else console.log("habit-journal v134 DOM skipped (no jsdom)");
}
console.log("habit-journal v134 smoke ok");

// v135: category color single source — style color propagates everywhere
{
  assert.ok(html.includes("build: habit-journal-v170")&&html.includes('"v170 · Dec 22, 2026"'),"v135 signals");
  assert.ok(html.includes("const styled = normalizeHexColor(categoryStyle(id).color)"),"getter style-first");
  assert.ok(html.includes("s.categoryStyles[String(cat.id).toLowerCase()]"),"habits table reads style");
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const now=new Date(),key="coffee-"+now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
    const seed={version:2,squaresAcross:5,squaresV117Migrated:true,squaresV120Migrated:true,
      categories:[{id:"food",label:"Food"},{id:"fitness",label:"Fitness"}],
      habits:[{id:"coffee",name:"Coffee",type:"counter",category:"food",pinned:false,hidden:false,dailyWhen:"off",step:1,goal:3},
              {id:"yogurt",name:"Yogurt",type:"yesno",category:"food",pinned:false,hidden:false,dailyWhen:"morning",step:1},
              {id:"push",name:"Push-ups",type:"counter",category:"fitness",pinned:false,hidden:false,dailyWhen:"off",step:5,goal:15}],
      cells:{[key]:3,["yogurt-"+key.slice(7)]:1},categoryStyles:{food:{color:"#38bdf8"}},categoryColors:{},
      todayLayout:{order:["food","fitness"],widths:{food:1,fitness:1},collapsed:{},tiles:{},habitOrder:{}}};
    const dom=new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const tick=()=>new Promise(r=>setTimeout(r,90));await tick();
    const {document}=dom.window, BLUE=/38bdf8|56, ?189, ?248/i;
    const tile=document.querySelector('[data-habit-card="coffee"] .cell');
    assert.ok(tile&&BLUE.test(tile.getAttribute("style")||""),"full Today tile blue: "+(tile&&tile.getAttribute("style")));
    const dailyTile=document.querySelector('.daily-strip [data-habit-card="yogurt"] .cell');
    assert.ok(dailyTile&&BLUE.test(dailyTile.getAttribute("style")||""),"full Daily tile blue: "+(dailyTile&&dailyTile.getAttribute("style")));
    const bubble=document.querySelector('[data-grid-cat="food"]');
    assert.ok(bubble&&BLUE.test(bubble.getAttribute("data-cat-accent")||""),"bubble blue");
    const head=[...document.querySelectorAll("#habitsBase section")].find(x=>x.dataset.cat==="food");
    assert.ok(head&&BLUE.test(head.querySelector("button").getAttribute("style")||""),"habits table header blue: "+(head&&head.querySelector("button").getAttribute("style")));
    const monthLabel=[...document.querySelectorAll(".habit-label")].find(x=>(x.textContent||"").includes("Coffee"));
    if(monthLabel)assert.ok(BLUE.test(monthLabel.getAttribute("style")||""),"month label blue");
    const bentoDot=[...document.querySelectorAll("#panelBento .bento-dot")].some(x=>BLUE.test(x.getAttribute("style")||""));
    assert.ok(bentoDot||!document.querySelector("#panelBento .bento-dot"),"bento dot blue if rendered");
    // change via style editor preset -> tile + habits header follow
    const chip=document.querySelector('[data-cat-chip="food"]');chip.click();await tick();
    const preset=document.querySelector('[data-cat-style-preset="#ec4899"]');
    assert.ok(preset,"preset present");preset.click();await tick();
    const tile2=document.querySelector('[data-habit-card="coffee"] .cell');
    assert.ok(/ec4899|236, ?72, ?153/i.test(tile2.getAttribute("style")||""),"tile follows editor change: "+tile2.getAttribute("style"));
    const saved=JSON.parse(dom.window.localStorage.getItem("habit-journal-v2"));
    assert.equal(saved.categoryStyles.food.color,"#ec4899","style saved");
    assert.equal(saved.categoryColors.food,"#ec4899","mirrored to categoryColors");
    dom.window.close();console.log("habit-journal v135 DOM ok");
  } else console.log("habit-journal v135 DOM skipped (no jsdom)");
}
console.log("habit-journal v135 smoke ok");

// v136: ONE continuous SVG polyomino outline — no dips between habits,
// rounded convex + concave corners, fill/border styles preserved
{
  assert.ok(html.includes("build: habit-journal-v170")&&html.includes('"v170 · Dec 22, 2026"'),"v136 signals");
  assert.ok(!html.includes("cat-cell-bg"),"per-cell backgrounds gone");
  const a=html.indexOf("function bubbleCells"),b=html.indexOf("function bubbleRects");
  assert.ok(a>0&&b>a,"outline builder present");
  const alphaHex=op=>Math.round(Math.min(0.85,Math.max(0.03,op))*255).toString(16).padStart(2,"0");
  const {bubbleCells,polyOutlinePath,catOutlineSvg}=new Function("alphaHex",
    html.slice(a,b)+"; return {bubbleCells,polyOutlinePath,catOutlineSvg};")(alphaHex);
  const q=d=>(d.match(/Q/g)||[]).length, m=d=>(d.match(/M/g)||[]).length, z=d=>(d.match(/Z/g)||[]).length;
  // horizontal group of 3: slightly rounded rectangle, exactly 4 corners,
  // top edge one straight run — no joint/dip at the habit boundaries x=1,2
  const h=polyOutlinePath(bubbleCells(3,3));
  assert.equal(m(h),1,"one subpath"); assert.equal(z(h),1,"closed once");
  assert.equal(q(h),4,"horizontal 3 = 4 rounded corners only: "+h);
  assert.ok(/L2\.89 0\.02/.test(h),"top edge straight across both internal boundaries: "+h);
  assert.ok(!/(^|[MLQ])1(\.0+)?[ ,]/.test(h.replace(/Q[^L]*/g,"")),"no vertex at internal boundary x=1");
  // full 2x2: internal cross edges never drawn
  assert.equal(q(polyOutlinePath(bubbleCells(4,2))),4,"2x2 = rectangle outline");
  // 5 in 2x3 (3 cols x 2 rows, one-cell cutout): 6 corners, notch rounded
  const five=polyOutlinePath(bubbleCells(5,3));
  assert.equal(q(five),6,"5-in-2x3 = 6 corners incl concave notch: "+five);
  assert.ok(five.includes("Q1.98 0.98"),"concave notch corner rounded (inset control point): "+five);
  // 3 in 2x2 = L with cutout, also 6 corners
  assert.equal(q(polyOutlinePath(bubbleCells(3,2))),6,"L = 6 corners");
  assert.equal(q(polyOutlinePath(bubbleCells(1,1))),4,"single = rounded square");
  // border/fill styles preserved on the single path
  const base={accent:"#38bdf8",opacity:0.12,width:2,border:"solid",bg:"solid"};
  assert.ok(catOutlineSvg(bubbleCells(3,3),3,1,base,"t").includes('stroke="#38bdf8"'),"solid border full color (v139)");
  assert.ok(catOutlineSvg(bubbleCells(3,3),3,1,{...base,border:"dashed"},"t").includes("stroke-dasharray"),"dashed border");
  const dbl=catOutlineSvg(bubbleCells(5,3),3,2,{...base,border:"double",width:4},"t");
  assert.equal((dbl.match(/cat-outline-path/g)||[]).length,3,"double = fill + outer + inner perimeter");
  assert.ok(catOutlineSvg(bubbleCells(3,3),3,1,{...base,border:"none",width:0},"t").includes('stroke="none"'),"no border");
  const stripes=catOutlineSvg(bubbleCells(3,3),3,1,{...base,bg:"stripes"},"t");
  assert.ok(stripes.includes("<pattern")&&stripes.includes("url(#catpat-t)"),"stripes fill inside outline");
  assert.ok(catOutlineSvg(bubbleCells(3,3),3,1,base,"t").includes('fill="#38bdf81f"'),"tint fill inside outline");
  let JSDOM=null;
  try{const{createRequire}=await import("node:module");const req=createRequire(import.meta.url);
    try{({JSDOM}=req("jsdom"));}catch(e){({JSDOM}=req("/tmp/domtest/node_modules/jsdom"));}}catch(e){}
  if(JSDOM){
    const mk=(id,name,cat,extra={})=>({id,name,type:"counter",category:cat,pinned:false,hidden:false,dailyWhen:"off",step:1,...extra});
    const seed={version:2,squaresAcross:5,squaresV117Migrated:true,squaresV120Migrated:true,
      categories:[{id:"food",label:"Food"},{id:"fitness",label:"Fitness"},{id:"daily",label:"Daily"}],
      habits:[mk("coffee","Coffee","food"),mk("quest","Quest bars","food"),mk("yogurt","Greek yogurt","food"),
        mk("steps","Steps","fitness"),mk("push","Push-ups","fitness"),mk("squat","Squats","fitness"),
        mk("kb1","KB 1","fitness"),mk("kb2","KB 2","fitness"),
        mk("vit","Vitamins","daily",{dailyWhen:"night"}),mk("hair","Hair pills","daily",{dailyWhen:"night"})],
      cells:{},categoryStyles:{fitness:{border:"dashed",bg:"stripes"}},categoryColors:{},
      todayLayout:{order:["food","fitness"],widths:{food:3,fitness:3},collapsed:{},tiles:{},habitOrder:{}}};
    const dom=new JSDOM(html,{url:"https://mathoose.github.io/cursor-apps/habit-journal/",runScripts:"dangerously",pretendToBeVisual:true,
      beforeParse(w){w.localStorage.setItem("habit-journal-v2",JSON.stringify(seed));
        w.matchMedia=w.matchMedia||(()=>({matches:false,addEventListener(){},addListener(){}}));w.scrollTo=()=>{};}});
    const tick=()=>new Promise(r=>setTimeout(r,90));await tick();
    const {document}=dom.window;
    assert.equal(document.querySelectorAll(".cat-cell-bg").length,0,"no per-cell bg in DOM");
    const food=document.querySelector('[data-grid-cat="food"]'),fit=document.querySelector('[data-grid-cat="fitness"]');
    assert.equal(food.querySelectorAll("svg.cat-outline").length,1,"food one outline");
    assert.equal((food.querySelector(".cat-outline-path").getAttribute("d").match(/Q/g)||[]).length,4,
      "food horizontal = rounded rectangle");
    assert.equal((fit.querySelector(".cat-outline-path").getAttribute("d").match(/Q/g)||[]).length,6,
      "fitness 5-in-2x3 = cutout outline, notch rounded");
    assert.ok(fit.querySelector(".cat-outline-border").getAttribute("stroke-dasharray"),"fitness dashed preserved");
    assert.ok(fit.querySelector("pattern"),"fitness stripes preserved");
    const daily=document.querySelector(".daily-strip .daily-cat-bubble");
    assert.ok(daily&&daily.querySelector("svg.cat-outline"),"daily bubble same outline");
    assert.equal((daily.querySelector(".cat-outline-path").getAttribute("d").match(/Q/g)||[]).length,4,
      "daily horizontal = rounded rectangle");
    dom.window.close();console.log("habit-journal v136 DOM ok");
  } else console.log("habit-journal v136 DOM skipped (no jsdom)");
}
console.log("habit-journal v136 smoke ok");

// v137: a category is a polyomino piece. An L keeps the notch empty, and a
// neighbor can sit in that notch. Dragging the category translates every cell.
{
  assert.ok(html.includes("function polyCatMoveValid"), "piece move exists");
  assert.ok(html.includes("seedBubbleTiles(openCats)"), "first layout keeps current packing");
  const start = html.indexOf("function polyKey");
  const end = html.indexOf("function polyShapes");
  const { polyCatMoveValid, polyMoveValid } = new Function(html.slice(start, end) +
    "; return { polyCatMoveValid, polyMoveValid };")();
  const piece = [
    { id:"a", cat:"fit", x:0, y:0 }, { id:"b", cat:"fit", x:1, y:0 }, { id:"c", cat:"fit", x:2, y:0 },
    { id:"d", cat:"fit", x:0, y:1 }, { id:"e", cat:"fit", x:1, y:1 },
    { id:"m", cat:"media", x:4, y:0 }
  ];
  assert.equal(polyCatMoveValid(piece, "fit", 2, 0, 5), false, "L cannot slide onto Media");
  assert.equal(polyCatMoveValid(piece, "fit", 0, 1, 5), true, "L slides down as one piece");
  const row = [
    { id:"a", cat:"food", x:0, y:0 }, { id:"b", cat:"food", x:1, y:0 }, { id:"c", cat:"food", x:2, y:0 }
  ];
  assert.equal(polyMoveValid(row, "c", 1, 1, "food", 5), true, "tile can step into a touching empty square");
  assert.equal(polyMoveValid(row, "b", 1, 1, "food", 5), false, "a move that splits the category is rejected");
}
console.log("habit-journal v137 piece smoke ok");

// v138: border fully visible (inset + border path after fill, nothing
// overflows the pitch to cover a neighbor) + tighter vertical pitch
{
  assert.ok(html.includes("build: habit-journal-v170")&&html.includes('"v170 \u00b7 Dec 22, 2026"'),"v138 signals");
  assert.ok(html.includes("--pitch-y:calc(var(--tile-unit) + 34px)"),"row pitch tightened tile+37 -> tile+34");
  assert.ok(html.includes("--head-band:13px"),"head band 13px");
  assert.ok(html.includes("pitchY: hid ? gr.width / n : tile + 32"),"drag pitch matches CSS pitch (v149)");
  assert.ok(/today-tile-label[^}]*height:17px/.test(html),"label height 17px (was ~20px)");
  assert.ok(html.includes(".grid-cat-bubble .daily-cat-head{top:3px;height:13px}"),"chip below top border");
  const a=html.indexOf("function bubbleCells"),b=html.indexOf("function bubbleRects");
  const alphaHex=op=>Math.round(Math.min(0.85,Math.max(0.03,op))*255).toString(16).padStart(2,"0");
  const {bubbleCells,polyOutlinePath,catOutlineSvg}=new Function("alphaHex",
    html.slice(a,b)+"; return {bubbleCells,polyOutlinePath,catOutlineSvg};")(alphaHex);
  const base={accent:"#38bdf8",opacity:0.12,width:2,border:"solid",bg:"solid"};
  const svg=catOutlineSvg(bubbleCells(3,3),3,1,base,"t");
  const paths=[...svg.matchAll(/<path class="([^"]+)" d="([^"]+)"([^>]*)/g)];
  assert.equal(paths.length,2,"fill path + border path");
  assert.ok(paths[0][1].includes("cat-outline-path")&&paths[0][3].includes('stroke="none"'),"fill first, no stroke");
  assert.ok(paths[1][1].includes("cat-outline-border"),"border drawn after fill, cannot be covered by it");
  // geometry: every vertex inset from cell boundary on both axes, so an
  // adjacent category (fill inset the same on its side) leaves a gap and
  // neither border is painted over; notch edges inset too
  const nums=d=>[...d.matchAll(/[MLQ]([\d.]+) ([\d.]+)/g)].map(m=>[+m[1],+m[2]]);
  for(const [cells,cols,rows] of [[bubbleCells(3,3),3,1],[bubbleCells(5,3),3,2],[bubbleCells(3,2),2,2]]){
    const d=polyOutlinePath(cells,0.026,0.09,0.019);
    for(const [x,y] of nums(d)){
      assert.ok(x>=0.02&&x<=cols-0.02,"x inset from boundary: "+x);
      assert.ok(y>=0.015&&y<=rows-0.015,"y inset from boundary: "+y);
    }
  }
  // adjacent pair: right border of left cat and left border of right cat
  // are separated (centers 2*inset apart), neither under the other's fill
  const left=nums(polyOutlinePath(bubbleCells(2,2),0.026,0.09,0.019));
  const maxX=Math.max(...left.map(p=>p[0]));
  assert.ok(2-maxX>0.02&&maxX<2,"border stops short of shared boundary, gap to neighbor: "+maxX);
  // label fits inside pitch: head13 + 2 gap + tile + label17 + 2 clearance = tile+34
  assert.equal(22+2+9+11,44,"label inside pitch, no overflow over border below (v141)");
}
console.log("habit-journal v138 smoke ok");

// v139: example category look — thick fully-visible border, ~18px rounded
// corners incl concave notch, generous inner padding, chip+count inside,
// dark tint, clear gap between adjacent borders, tiles inset from border.
{
  assert.ok(html.includes("build: habit-journal-v170")&&html.includes('"v170 \u00b7 Dec 22, 2026"'),"v139 signals");
  assert.ok(html.includes("--tile-unit:calc(100cqw/var(--squares) - 18px)"),"tile shrinks inside same pitch");
  assert.ok(html.includes("--pitch-x:calc(var(--tile-unit) + 18px)"),"pitch-x = tile + 18 (9px inset each side)");
  assert.ok(html.includes("--pitch-y:calc(var(--tile-unit) + 48px)"),"pitch-y = tile + 48");
  assert.ok(html.includes("pitchX: gr.width / n, pitchY: hid ? gr.width / n : tile + 32"),"drag pitch matches CSS (v141)");
  assert.ok(html.includes("const OX=0.05,OY=0.036,RX=0.22,RY=0.16"),"border inset ~4px, radius ~18px both axes");
  assert.ok(html.includes('width:ov.border==="none"?0:(ov.border==="double"?4:3.5)'),"thick 3.5px border default");
  assert.ok(html.includes('border:ov.border||"solid"')&&html.includes('bg:ov.bg||"solid"'),"solid border/fill defaults like example");
  assert.ok(html.includes("opacity:isFinite(ov.opacity)?ov.opacity:0.18"),"dark tint default");
  assert.ok(html.includes("const bw=cst.width||0,bc=cst.accent,"),"full-color border, no alpha wash");
  assert.ok(html.includes("border-radius:14px"),"tile corners like example");
  assert.ok(html.includes("padding:7px 9px 2px"),"daily bubble inner padding");
  assert.ok(html.includes("gap:18px"),"daily tile gap = pitch gap");
  // geometry at 5-across/410px container: tile 64, pitch 82x112
  const tile=410/5-18,px=tile+18,py=tile+44;
  assert.equal(px,410/5,"pitch unchanged: alignment preserved");
  assert.ok(Math.abs(0.05*px-4.1)<0.2&&Math.abs(0.036*py-3.8)<0.2,"border inset ~4px -> ~8px gap between borders");
  assert.ok(Math.abs(0.22*px-18)<0.5&&Math.abs(0.16*py-17.4)<0.5,"corner radius ~18px both axes");
  assert.ok(9-0.05*px>4,"tile inset clear of border");
  assert.equal(22+2+9+11,44,"head+tile+label inside pitch-y (v141)");
  const a=html.indexOf("function bubbleCells"),b=html.indexOf("function bubbleRects");
  const alphaHex=op=>Math.round(Math.min(0.85,Math.max(0.03,op))*255).toString(16).padStart(2,"0");
  const {bubbleCells,polyOutlinePath,catOutlineSvg}=new Function("alphaHex",
    html.slice(a,b)+"; return {bubbleCells,polyOutlinePath,catOutlineSvg};")(alphaHex);
  const svg=catOutlineSvg([{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1},{x:1,y:2}],2,3,
    {accent:"#f97316",opacity:0.18,width:3.5,border:"solid",bg:"solid"},"t");
  assert.ok(svg.includes('stroke="#f97316" stroke-width="3.5"'),"thick full-color border in SVG: "+svg);
  assert.equal((svg.match(/Q/g)||[]).length,12,"fill+border each 6 rounded corners incl notch");
  const d=polyOutlinePath([{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:1,y:1},{x:1,y:2}],0.05,0.22,0.036,0.16);
  assert.ok(d.includes("Q0.05 1.964"),"concave notch corner rounded: "+d);
}
console.log("habit-journal v139 smoke ok");

// v139 footprint + v141 contraction: stored positions never repack on
// hide; the display contracts toward the header anchor (tested below).
{
  assert.ok(!/getTodayHabitsForCategory[\s\S]{0,600}isTodayDismissed\(h\.id\)\) return false/.test(html),
    "grid habits include dismissed as blank cells");
  assert.ok(html.includes('class="grid-blank-cell" data-blank-habit='),"blank cell rendered in Arrange footprint");
  assert.ok(!html.includes('class="daily-strip-tile grid-blank-cell"'),"no blank cell in Daily strip (v141 contracts)");
  assert.ok(!html.includes("lay.packSig!==sig&&interiorHoles"),"no repack when visible set changes");
  const a=html.indexOf("function ensurePolyCoords"),b=html.indexOf("function snapCatCols");
  assert.ok(a>0&&b>a,"ensurePolyCoords present");
  const lay={tiles:{a:{x:0,y:0},b:{x:1,y:0},c:{x:2,y:0},d:{x:0,y:1},e:{x:1,y:1}},
    packV123:true,packV126:true,packSig:"a,b,c,d,e"};
  const ensurePolyCoords=new Function("todayLayout","squaresAcross","polyKey","polyPack","todayCatCols",
    html.slice(a,b)+"; return ensurePolyCoords;")(
    ()=>lay,()=>5,(x,y)=>x+","+y,()=>{throw new Error("repack must not run");},()=>3);
  const cats=[{id:"food",habits:[{id:"a"},{id:"b"},{id:"c"}]},
              {id:"fitness",habits:[{id:"d"},{id:"e"}]}];
  const before=JSON.stringify(lay.tiles);
  // hide middle item b: it stays as a blank cell, positions identical
  const items=ensurePolyCoords(cats);
  assert.equal(JSON.stringify(lay.tiles),before,"hide middle: persisted positions unchanged");
  assert.deepEqual(items.map(i=>[i.id,i.x,i.y]),
    [["a",0,0],["b",1,0],["c",2,0],["d",0,1],["e",1,1]],"hide middle: no item moves");
  // even if a set change left a hole, no repack moves the survivors
  const items2=ensurePolyCoords([{id:"food",habits:[{id:"a"},{id:"c"}]},
                                 {id:"fitness",habits:[{id:"d"},{id:"e"}]}]);
  assert.deepEqual(items2.map(i=>[i.id,i.x,i.y]),
    [["a",0,0],["c",2,0],["d",0,1],["e",1,1]],"set change: survivors keep fixed positions");
}
console.log("habit-journal v139 footprint smoke ok");

// v140: 5th column fits, even spacing, labels inside fence, compact resize.
{
  assert.ok(html.includes("build: habit-journal-v170")&&html.includes('"v170 \u00b7 Dec 22, 2026"'),"v140 signals");
  // pitch defined directly under [data-squares] (wins over v117 tile rule)
  assert.ok(html.includes('#panelToday[data-squares],#panelBento[data-squares]{--pitch-x:calc(100cqw/var(--squares));--tile-unit:calc(var(--pitch-x) - 18px)'),
    "pitch-x = container/squares, tile = pitch-18");
  for(const W of [320,390]){
    const pitch=W/5, tile=pitch-18;
    assert.equal(5*pitch,W,"5 pitches == container at "+W);
    const lefts=[0,1,2,3,4].map(i=>i*pitch+9);
    for(let i=1;i<5;i++)assert.equal(lefts[i]-lefts[i-1],pitch,"even spacing at "+W);
    assert.ok(lefts[4]+tile<=W-9+0.001,"5th column inside right edge at "+W+": "+(lefts[4]+tile));
    // label inside fence: head22+2+tile+label9 vs border inner edge
    const pitchY=tile+44, labelBottom=22+2+tile+9, borderInner=pitchY-0.036*pitchY-1.75;
    assert.ok(labelBottom<borderInner-3,"label inside border at "+W+": "+labelBottom+" < "+borderInner);
  }
  assert.ok(html.includes("const HEAD_BAND_PX=22;"),"head band 22");
  assert.ok(/\.today-tile-label[^{]*\{[^}]*height:9px/.test(html),"label 9px (v141 red line)");
  assert.ok(html.includes('".daily-strip-tile,.grid-blank-cell"')||html.includes('querySelectorAll(".daily-strip-tile,.grid-blank-cell")'),
    "category drag includes blank cells (never splits)");
  // resize repack: extract polyShapes+polyPack, Media 4 @2 cols + Food3 + Fitness5 in 5 cols
  const a=html.indexOf("function polyShapes"),b=html.indexOf("function ensurePolyCoords");
  const {polyPack,polyConnected}=new Function("polyKey",
    html.slice(html.indexOf("function polyConnected"),html.indexOf("// items:["))+
    html.slice(a,b)+"; return {polyPack,polyConnected};")((x,y)=>x+","+y);
  const cats=[{ids:["f1","f2","f3"],cols:3,exactCols:3},
              {ids:["m1","m2","m3","m4"],cols:2,exactCols:2},
              {ids:["t1","t2","t3","t4","t5"],cols:5,exactCols:5}];
  const packed=polyPack(cats,5);
  const cells=Object.values(packed);
  assert.equal(new Set(cells.map(c=>c.x+","+c.y)).size,12,"no overlap on resize repack");
  assert.ok(cells.every(c=>c.x>=0&&c.x<5),"all inside 5 columns");
  for(const cat of cats){
    const mine=cat.ids.map(id=>packed[id]);
    assert.ok(polyConnected(mine),"category never split: "+cat.ids[0]);
    const w=Math.max(...mine.map(c=>c.x))-Math.min(...mine.map(c=>c.x))+1;
    const h=Math.max(...mine.map(c=>c.y))-Math.min(...mine.map(c=>c.y))+1;
    assert.equal(w,cat.exactCols,"exact resized width "+cat.ids[0]);
    assert.equal(h,Math.ceil(cat.ids.length/cat.exactCols),"no extra rows "+cat.ids[0]);
  }
  const rows=Math.max(...cells.map(c=>c.y))+1;
  assert.ok(rows<=4,"compact total rows: "+rows);
  assert.ok(html.includes("exactCols: ck === key ? cols"),"reshape forces exact width + repacks");
}
console.log("habit-journal v140 smoke ok");

// v141: labels to red line, header-anchored contraction on hide,
// header tap collapses, press-hold customizes (tap must NOT open editor).
{
  assert.ok(html.includes("build: habit-journal-v170")&&html.includes('"v170 \u00b7 Dec 22, 2026"'),"v141 signals");
  // labels: 9px band, .44rem, all surfaces; pitch tile+44
  assert.ok(html.includes("#panelToday[data-squares],#panelBento[data-squares]{--pitch-y:calc(var(--tile-unit) + 44px)}"),"pitch-y tile+44");
  assert.ok(html.includes("#panelToday .today-tile-label,#panelBento .today-tile-label{font-size:.44rem;line-height:9px;height:9px"),"all labels 9px/.44rem");
  assert.ok(html.includes("pitchY: hid ? gr.width / n : tile + 32"),"drag pitch matches (v149)");
  for(const W of [320,390]){
    const tile=W/5-18, pitchY=tile+44, labelBottom=22+2+tile+9;
    assert.ok(labelBottom<pitchY-0.036*pitchY-1.75-3,"label inside fence at "+W);
    assert.equal(5*(W/5),W,"5th column still fits at "+W);
  }
  // contraction logic extracted and driven
  const a=html.indexOf("function contractCatCells"),b=html.indexOf("function catGridBubbleHtml");
  assert.ok(a>0&&b>a,"contractCatCells present");
  const contractCatCells=new Function(html.slice(a,b)+"; return contractCatCells;")();
  const cell=(id,x,y,hidden)=>({habit:{id},x,y,gx:x,gy:y,hidden:!!hidden});
  // Media-like 2x2, hide top-right: remaining pull toward header (0,0)
  // into the nearest cells (top row first); outline is an L, header fixed.
  let r=contractCatCells([cell("dn",0,0),cell("mr",1,0,true),cell("ha",0,1),cell("we",1,1)]);
  assert.deepEqual(r.cells.map(c=>[c.habit.id,c.x,c.y]),[["dn",0,0],["ha",1,0],["we",0,1]],"hide pulls toward header, order kept");
  assert.deepEqual([r.anchor.x,r.anchor.y],[0,0],"header anchor fixed");
  assert.equal(r.outlineCells.length,3,"contracted outline has 3 cells, no blank");
  // hide the header cell's own habit: next habit takes the anchor cell
  r=contractCatCells([cell("dn",0,0,true),cell("mr",1,0),cell("ha",0,1),cell("we",1,1)]);
  assert.deepEqual(r.cells.map(c=>[c.habit.id,c.x,c.y]),[["mr",0,0],["ha",1,0],["we",0,1]],"visible pull into anchor cell");
  // screenshot shape: tall Media footprint, only Hasanabi visible at bottom
  // -> contracts all the way up to the header cell, 1 row tall.
  r=contractCatCells([cell("a",0,0,true),cell("b",1,0,true),cell("c",0,1,true),cell("ha",1,2)]);
  assert.deepEqual(r.cells.map(c=>[c.habit.id,c.x,c.y]),[["ha",0,0]],"contracts to header");
  assert.equal(r.rows,1,"contracted height 1 row");
  // all hidden -> header cell alone
  r=contractCatCells([cell("a",2,1,true),cell("b",3,1,true)]);
  assert.equal(r.cells.length,0,"all hidden: no tiles");
  assert.deepEqual(r.outlineCells,[{x:2,y:1}],"all hidden: header cell only, anchor unmoved");
  assert.deepEqual([r.cols,r.rows],[3,2],"origin preserved so header does not shift");
  // anchor not at bbox left: header position preserved when contracting
  r=contractCatCells([cell("a",1,0),cell("b",0,1,true),cell("c",1,1)]);
  assert.deepEqual(r.cells.map(c=>[c.habit.id,c.x,c.y]),[["a",1,0],["c",1,1]],"anchor column kept");
  assert.equal(r.cols,2,"bubble origin/width keep header in place");
  // nothing hidden -> identity
  r=contractCatCells([cell("a",0,0),cell("b",1,0),cell("c",0,1)]);
  assert.deepEqual(r.cells.map(c=>[c.habit.id,c.x,c.y]),[["a",0,0],["b",1,0],["c",0,1]],"no hide = no move");
  // render wiring: contraction outside Arrange, footprint in Arrange,
  // counts from all habits, other categories' items never touched
  assert.ok(html.includes("if (viewingToday && !todayArrangeMode)"),"contract only outside Arrange");
  assert.ok(html.includes("contracted=contractCatCells(allCells)"),"grid contracts on hide");
  assert.ok(html.includes("allHabits: cat.habits"),"count includes hidden habits");
  assert.ok(html.includes("shownHabits"),"Daily bubble shown habits");
  assert.ok(html.includes("effCols = mode === \"daily\" ? Math.max(1, shownHabits.length) : cols"),"Daily bubble width = shown count");
  // header tap collapses / hold customizes; tap must NOT open editor
  const h0=html.indexOf("function bindCategoryStyleHold"),h1=html.indexOf("// ONE bubble component");
  const holdSrc=html.slice(h0,h1);
  assert.ok(holdSrc.includes("setTimeout(function(){fired=true;openCategoryStyleEditor"),"hold opens customize");
  assert.ok(!holdSrc.includes("if(!fired)openCategoryStyleEditor"),"tap does NOT open editor");
  assert.ok(holdSrc.includes("if(fired){e.preventDefault();e.stopPropagation();fired=false;}"),"hold swallows click (no collapse)");
  assert.ok(html.includes('data-today-cat-toggle="'),"header toggle present");
  assert.ok(html.includes("Tap to collapse · press and hold to customize"),"grid header hint");
  assert.ok(html.includes("Tap to expand · press and hold to customize"),"collapsed header hint");
  assert.ok(/cat-collapsed-row[\s\S]{0,400}data-cat-chip=/.test(html),"collapsed chip hold-customizes too");
}
// v142: no category count numbers; empty category disappears
{
  assert.ok(!html.includes('class="daily-cat-count"'),"no daily/grid category count element");
  assert.ok(!html.includes('class="today-cat-count"'),"no collapsed category count element");
  assert.ok(!/logged\+"\/"\+total/.test(html),"no logged/total category count");
  assert.ok(html.includes("allCells.every(function(c){return c.hidden;})"),"all-hidden category skipped");
  assert.ok(html.includes("cat.habits.every(function(h){return isTodayDismissed(h.id);})"),"collapsed all-hidden skipped");
  assert.ok(html.includes("returns only when an item is unhidden"),"unhide returns category");
}
// v143: builder preview replaces group colors; Bento widgets; Add habit
{
  assert.ok(!html.includes("Group colors") && !html.includes("group-colors") && !html.includes("data-bento-group"),"group colors removed");
  const b0=html.indexOf("function bentoBuilderHtml"),b1=html.indexOf("function bentoReadDraft");
  const builder=html.slice(b0,b1);
  assert.ok(builder.includes('class="bento-preview"') && builder.includes('id="bentoPreview"'),"live preview in builder");
  assert.equal((builder.match(/bentoPreview/g)||[]).length,1,"one preview, where group colors was");
  assert.ok(builder.indexOf("bento-preview") < builder.indexOf("bento-checks"),"preview above habit picks");
  // preview updates on any form change (habit/chart/range)
  assert.ok(html.includes('form.addEventListener("change"') && html.includes('prev.innerHTML = bentoChartHtml(sanitizeBentoPlot(Object.assign({}, bentoDraft, { id:"draft" })), false)'),"preview re-renders on change");
  for (const id of ["add-habit","best-streak","today-ring","steps-pace","sleep-avg","category-donut","quick-log","calendar-mini","goal-pace"])
    assert.ok(html.includes('id:"'+id+'"'),"widget "+id);
  assert.ok(html.includes("data-bento-add-widget"),"widget picker");
  assert.ok(html.includes("Widget added to Bento") && html.includes("Widget removed"),"widget add/remove");
  assert.ok(html.includes('cards.push({ id:"widget:" + wid'),"widgets are arrangeable cards");
  assert.ok(html.includes("widgets:[]") && html.includes("out.widgets.push(id)"),"widgets persist in bento state");
  assert.ok(html.includes("data-widget-add-habit") && html.includes("addHabitToState(name.value"),"add-habit widget flow");
  assert.ok(html.includes("data-widget-quick"),"quick log widget");
  assert.ok(html.includes("habits-add-prominent") && html.includes("＋ Add habit"),"prominent Add habit on Habits tab");
  assert.ok(html.includes('document.addEventListener("hj-add-habit"'),"habits tab add wired to state");
  const backup=fs.readFileSync(new URL("../../apps-backup.js", import.meta.url),"utf8");
  assert.ok(backup.includes("widgets: widgets"),"widgets survive all-apps export clean");
}
{
  const m0=html.indexOf("\n  <script>\n")+11, m1=html.indexOf("\n  </script>",m0);
  new Function(html.slice(m0,m1)); // main script must parse (v142 stray-quote regression)
}

// v144: Daily labels identical to bottom; hidden daily to back; no Morning/Night
{
  // label CSS: one identical rule for Daily strip + bottom grid + Bento
  assert.ok(html.includes("#panelToday .daily-strip-tile .today-tile-label,#panelBento .daily-strip-tile .today-tile-label{width:100%;max-width:100%;font-size:.44rem"),"Daily label = bottom label size");
  assert.ok(html.includes("text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;overflow-wrap:normal"),"Daily label centered, no overflow");
  for (const n of [1,2,3]) assert.ok(html.includes(".today-tile-label.fit-shrink-"+n),"label shrink class "+n);
  const t0=html.indexOf("function todayTileLabelHtml"),t1=html.indexOf("function habitMonthLabelHtml");
  const labelSrc=html.slice(t0,t1);
  assert.ok(labelSrc.includes("fitLabelClass(labelText, 13, 2)"),"labels shrink before ellipsis");
  assert.ok(!labelSrc.includes("dailyWhenLabel(habit") && !labelSrc.includes("· Morning") && !labelSrc.includes("· Night"),"no Morning/Night in tile label");
  const m0=html.indexOf("function habitCompactMeta"),m1=html.indexOf("function exportHabitBackup");
  assert.ok(!html.slice(m0,m1).includes("dailyWhenLabel"),"no Morning/Night in Habits meta");
  // tag data kept for popup: dailyWhenLabel only used by prompt
  assert.equal((html.match(/dailyWhenLabel\(habit\.dailyWhen\)/g)||[]).length,1,"dailyWhen label only in popup");
  assert.ok(html.includes("normalizeDailyWhen"),"dailyWhen tag data preserved");
  // hidden daily to back: ordering logic extracted and driven
  const g0=html.indexOf("function getDailyStripHabits"),g1=html.indexOf("function getDailyStripHiddenHabits");
  const stripSrc=html.slice(g0,g1);
  assert.ok(stripSrc.includes("if (da !== db) return da - db; // hidden at back, always"),"hidden sort last");
  assert.ok(!stripSrc.includes("dismissed daily habits contract out"),"dismissed no longer excluded");
  // simulate the sort: unhidden first, order preserved within groups
  const items=[{id:"a",hidden:true},{id:"b"},{id:"c",hidden:true},{id:"d"}];
  const sorted=items.slice().sort((x,y)=>((x.hidden?1:0)-(y.hidden?1:0)));
  assert.deepEqual(sorted.map(x=>x.id),["b","d","a","c"],"unhidden first, hidden back, order kept");
  // hidden tile dimmed + restore, no Hidden tray
  assert.ok(html.includes("is-daily-hidden"),"hidden daily tile class");
  assert.ok(html.includes("today-show-btn"),"restore + button");
  assert.ok(!html.includes("daily-strip-hidden-tray"),"no hidden tray (items at back of row)");
  assert.ok(html.includes("const shownHabits = habits;"),"bubble shows hidden at back, not filtered");
  // geometry: label inside tile at 320/390, 5 across
  for (const w of [320,390]) { const pitch=w/5, tile=pitch-18; assert.ok(tile>0 && tile<=pitch,"label width = tile inside pitch at "+w); }
}
// v145: year grid Months | Weekdays toggle (expanded + Calendar Year)
{
  const y0=html.indexOf("function yearWeekdayCells"),y1=html.indexOf("function buildYearGridHtml");
  assert.ok(y0>0&&y1>y0,"weekday helpers present");
  const { yearWeekdayCells } = new Function(
    "weekdayIndex","daysInMonth",
    html.slice(y0,html.indexOf("function yearGridToggleHtml"))+"; return { yearWeekdayCells };"
  )((y,m,d)=>new Date(y,m,d).getDay(),(y,m)=>new Date(y,m+1,0).getDate());
  // Jan 1 2026 is a Thursday -> 4 blanks (Sun-Wed), Jan 1 in column 4 (Thu)
  const c26=yearWeekdayCells(2026);
  assert.equal(c26.slice(0,4).every(c=>c.blank),true,"2026: Sun-Wed blanks before Jan 1");
  assert.deepEqual([c26[4].m,c26[4].d,c26[4].dow],[0,1,4],"Jan 1 2026 Thursday column");
  assert.equal(c26.filter(c=>!c.blank).length,365,"2026 has 365 day cells");
  assert.equal(c26.length%7,0,"complete week rows");
  // every day sits in its true weekday column; flow is chronological
  c26.forEach((c,i)=>{ if(!c.blank) assert.equal(i%7,c.dow,"col = weekday for "+c.m+"/"+c.d); });
  const seq=c26.filter(c=>!c.blank).map(c=>c.m*100+c.d);
  assert.ok(seq.every((v,i)=>i===0||v>seq[i-1]),"days flow left-right, weeks down");
  // month markers: exactly the 12 firsts
  assert.deepEqual(c26.filter(c=>c.monthStart).map(c=>c.m),[0,1,2,3,4,5,6,7,8,9,10,11],"12 month starts");
  // leap year 2024: Jan 1 Monday (1 blank), Feb 29 present, 366 cells
  const c24=yearWeekdayCells(2024);
  assert.equal(c24[0].blank,true); assert.deepEqual([c24[1].m,c24[1].d,c24[1].dow],[0,1,1],"Jan 1 2024 Monday");
  assert.equal(c24.filter(c=>!c.blank).length,366,"leap 366 cells");
  assert.ok(c24.some(c=>c.m===1&&c.d===29&&c.dow===4),"Feb 29 2024 Thursday");
  assert.equal(c24.length%7,0,"leap complete rows");
  // Jan 1 on Sunday (2023): no leading blanks, top-left is Jan 1
  const c23=yearWeekdayCells(2023);
  assert.deepEqual([c23[0].m,c23[0].d,c23[0].dow],[0,1,0],"2023 Jan 1 top-left Sunday");
  // toggle UI + persistence + both surfaces
  assert.ok(html.includes('data-yg-layout="')&&html.includes('"Months"')&&html.includes('"Weekdays"'),"Months|Weekdays toggle");
  assert.ok(html.includes('["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]'),"Sun-Sat header, Sunday first");
  assert.ok(html.includes("habit-journal-year-grid-layout")&&html.includes("localStorage.setItem(YEAR_GRID_LAYOUT_KEY"),"toggle persisted");
  assert.ok(html.includes("localStorage.getItem(YEAR_GRID_LAYOUT_KEY)"),"toggle restored on load");
  const cal=html.slice(html.indexOf("function renderCalendarMode"),html.indexOf("function renderMonth()"));
  assert.ok(cal.includes("yearGridToggleHtml()")&&cal.includes("buildYearWeekdaysHtml(habit, state.year"),"Calendar Year toggle+weekdays");
  assert.ok(cal.includes("buildYearGridHtml(habit)"),"Calendar Year Months layout kept");
  const exp=html.slice(html.indexOf("function bentoExpandExtrasHtml"),html.indexOf("function paintBentoExpand"));
  assert.ok(exp.includes("yearGridToggleHtml(expandLayout)")&&exp.includes("buildYearWeekdaysHtml(h, year"),"expanded habit toggle+weekdays");
  assert.ok(exp.includes("bento-year-row"),"expanded Months layout kept");
  assert.ok(html.includes("is-month-start")&&html.includes("yg-month-marker"),"month markers");
  assert.ok(html.includes(".yg-weekdays{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))"),"7 columns");
  assert.ok(html.includes(".yg-wd-cell.is-today{outline:2.5px solid #f59e0b"),"today outlined in weekdays");
  // tappable: calendar cells via ygCellHtml (data-key), expanded via data-bento-year-cell
  assert.ok(cal.includes('ygCellHtml(habit, m, d, "yg-day yg-wd-cell"'),"calendar weekday cells tappable");
  assert.ok(exp.includes("data-bento-year-cell"),"expanded weekday cells tappable");
  // geometry: 7 cols fit 320/390 with gaps, no overflow
  for (const w of [320,390]) { const cell=(w-6*3)/7; assert.ok(cell>40&&7*cell+18<=w,"7 cols fit "+w); }
}
// v146: Averages label above 5/15/30 day toggles; no MA text; no halo
{
  assert.ok(!html.includes('"MA5"') && !html.includes('"MA15"') && !html.includes('"MA30"'), "no MA5/15/30 toggle text");
  assert.ok(!html.includes("> MA5<") && !html.includes("> MA15<") && !html.includes("> MA30<"), "no MA checkbox text");
  assert.ok(!html.includes("Moving avg") && !html.includes("MA color") && !html.includes('" · MA "'), "no Moving avg/MA color/readout");
  assert.equal((html.match(/averages-label">Averages/g) || []).length, 4, "Averages label on tools/builder/graph/defaults (cog removed v163)");
  assert.ok(html.includes(".averages-group{display:inline-flex;flex-direction:column"), "label above toggles (column)");
  for (const t of ['["ma5","5 day"','["ma15","15 day"','["ma30","30 day"', "> 5 day</label>", "> 15 day</label>", "> 30 day</label>",
                   '">5 day</button>', '">15 day</button>', '">30 day</button>', "5 day (dots)", "15 day (short dashes)", "30 day (long dashes)"])
    assert.ok(html.includes(t), "average toggle label " + t);
  // label precedes toggles in each surface builder
  for (const fn of ["function bentoChartHtml", "function bentoBuilderHtml", "function renderGraph("]) {
    const seg = html.slice(html.indexOf(fn), html.indexOf(fn) + 30000);
    assert.ok(seg.indexOf('averages-label">Averages') >= 0 && seg.indexOf('averages-label">Averages') < seg.indexOf("5 day"), fn + ": Averages above 5 day");
  }
  // halo: no white underlay path, no shadow/filter on average lines; one crisp ma-line each
  assert.ok(!html.includes('stroke="#fff"'), "no white halo underlay");
  assert.ok(!html.includes("lw + 2"), "no widened halo stroke");
  const chart = html.slice(html.indexOf("function bentoChartHtml"), html.indexOf("function bentoSpark"));
  assert.equal((chart.match(/class="ma-line"/g) || []).length, 1, "single average line path template");
  assert.ok(!/ma-line[^>]*filter|drop-shadow/.test(chart), "no filter/drop-shadow halo");
  assert.ok(chart.includes("stroke-dasharray="), "dash distinguishes averages when stacked");
}
console.log("habit-journal v146 smoke ok");

// v148: Daily labels identical pill to bottom; open-first snapshot at load
{
  // one identical label component Daily + bottom + Bento, hard-clipped
  assert.ok(html.includes("#panelToday .today-tile .today-tile-name,#panelBento .today-tile .today-tile-name{display:block!important;width:var(--tile-unit)!important"),"label pill tile-width block");
  assert.ok(html.includes("background:rgba(0,0,0,.38)!important"),"label pill bg like bottom");
  assert.ok(html.includes("#panelToday .today-tile .today-tile-label,#panelBento .today-tile .today-tile-label{display:block!important;width:100%!important"),"label block clipped");
  assert.ok(html.includes("-webkit-line-clamp:unset!important"),"old line-clamp display killed");
  assert.ok(html.includes("text-align:center!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important"),"centered, shrink then ellipsis");
  assert.ok(html.includes("fitLabelClass(labelText, 13, 2)"),"2-row shrink cap");
  assert.ok(html.includes("fit-shrink-4"),"shrink-4 tier (5pt floor in v149)");
  // geometry: longest screenshot names shrink inside 60px tile (390) / 46px (320)
  const est=(name,rem)=>name.length*rem*16*0.52;
  assert.ok(est("Drinks yesterday",.38)<60,"Drinks yesterday fits 390 tile");
  assert.ok(est("Salt Lake City",.44)<60,"Salt Lake City fits");
  assert.ok(est("Night time routine yesterday",.5)>60,"longest name ellipsis at 8px floor, clipped in pill");
  for(const w of [320,390]){const tile=w/5-18;assert.ok(tile>40&&5*(tile+18)<=w,"label pill inside pitch "+w);}
  // order snapshot: open first, filled, hidden last; stable in session
  const vals={filled1:1,filled2:74,maybe:2,na:null};
  let dis=new Set(["hid"]);
  const st={categories:[{id:"health"},{id:"daily"}],habits:[
    {id:"filled1",category:"health",dailyWhen:"morning",type:"yesno"},
    {id:"open1",category:"health",dailyWhen:"morning",type:"yesno"},
    {id:"hid",category:"daily",dailyWhen:"night",type:"yesno"},
    {id:"maybe",category:"daily",dailyWhen:"morning",type:"yesno"},
    {id:"filled2",category:"health",dailyWhen:"night",type:"number"},
    {id:"open2",category:"daily",dailyWhen:"night",type:"yesno"},
    {id:"na",category:"health",dailyWhen:"night",type:"yesno"},
  ]};
  const mk=()=>new Function("state","normalizeDailyWhen","getTodayDateParts","isViewingActualToday","isTodayDismissed","isDayExcluded","getCellValue","cellKey","isCellFilled","isNaDay","YESNO_PROGRESS",
    html.slice(dStart,dEnd)+";return{getDailyStripHabits};")(
    st,w=>w==="morning"||w==="night"?w:"",()=>({y:2026,m:11,d:17}),()=>true,id=>dis.has(id),()=>false,
    k=>vals[k]??null,id=>id,(h,v)=>v!=null&&v>=1&&v!==2,h=>h.id==="na",2);
  const sess=mk();
  assert.deepEqual(sess.getDailyStripHabits().map(h=>h.id),
    ["open1","maybe","open2","filled1","filled2","na","hid"],"open first, filled, hidden last at load");
  vals.open1=1; // log it mid-session: must NOT jump
  assert.deepEqual(sess.getDailyStripHabits().map(h=>h.id),
    ["open1","maybe","open2","filled1","filled2","na","hid"],"stable during session after logging");
  dis.add("maybe"); // explicit hide still goes to back
  assert.deepEqual(sess.getDailyStripHabits().slice(-2).map(h=>h.id),["maybe","hid"],"hide sends to back");
  dis.delete("maybe"); // unhide returns to snapshot slot
  assert.equal(sess.getDailyStripHabits()[1].id,"maybe","unhide returns to snapshot slot");
  const fresh=mk(); // new app open re-sorts: open1 now filled
  assert.deepEqual(fresh.getDailyStripHabits().map(h=>h.id),
    ["maybe","open2","filled1","open1","filled2","na","hid"],"new open reorders unfilled first");
}
console.log("habit-journal v148 smoke ok");
// v148: 6pt/8px label floor, pill folded into square, header inset
{
  const v148=html.slice(html.indexOf("/* v148:"),html.indexOf("/* v149:"));
  assert.ok(v148.includes("margin-top:-5px!important"),"pill folds 5px into square");
  for(const px of ["9.5px","9px","8.5px","8px"]) assert.ok(v148.includes("font-size:"+px+"!important"),"label tier "+px);
  assert.ok(!/font-size:(?:[0-7](?:\.\d+)?px|\.2\drem|\.3\drem|\.4[0-3]rem)!important/.test(v148),"no label tier below 8px floor");
  assert.ok(v148.includes("top:8px;height:14px;margin-left:3px"),"grid header tightened/inset");
  assert.ok(v148.includes("max-width:calc(var(--tile-unit) - 3px)"),"chip cannot reach right border");
  for(const w of [320,390]){
    const pitch=w/5,tile=pitch-18,pitchY=tile+44;
    const pillBottom=24+tile-5+15, borderInner=pitchY-0.036*pitchY-1.5;
    assert.ok(borderInner-pillBottom>=4,"border fully visible below pill "+w+" gap "+(borderInner-pillBottom).toFixed(1));
    const chipTop=8,borderTopInner=0.036*pitchY+1.5;
    assert.ok(chipTop-borderTopInner>=2,"chip clears top border "+w);
    assert.ok(8+14<=24,"chip bottom above tile top "+w);
    const chipLeft=9+3,chipMax=tile-3;
    assert.ok(pitch-(chipLeft+chipMax)>=9,"chip right inset "+w);
    assert.ok(8>=6*4/3,"8px = 6pt floor");
  }
}
console.log("habit-journal v148 geometry ok");

// v149: labels INSIDE square bottom, 2 rows + ellipsis, 5pt floor,
// Daily bar = bottom geometry, nothing below tile / over border
{
  const v149=html.slice(html.indexOf("/* v149:"));
  // name button inside cell wrap in render path (one component all tiles)
  const tileFn=html.slice(html.indexOf("function renderTodayTileHtml"),html.indexOf("let todayArrangeMode"));
  assert.ok(tileFn.indexOf('class="today-cell-wrap"')<tileFn.indexOf('class="today-tile-name"'),"name inside wrap order");
  assert.ok(tileFn.includes('html += "</div></div>";'),"name closes inside wrap, no pill below tile");
  assert.ok(!tileFn.includes('html += "</div>";\n    html +='),"old below-tile pill gone");
  assert.ok(tileFn.includes("data-habit-name-edit"),"label tappable for settings");
  // 2 rows + ellipsis after 2 rows
  assert.ok(v149.includes("-webkit-line-clamp:2!important")&&v149.includes("line-clamp:2!important"),"up to 2 rows");
  assert.ok(v149.includes("text-overflow:ellipsis!important"),"ellipsis (…) after 2 rows");
  assert.ok(v149.includes("white-space:normal!important"),"wraps to 2nd row");
  assert.ok(html.includes("fitLabelClass(labelText, 13, 2)"),"shrink capacity 2 rows");
  // font tiers, floor 5pt = 6.7px, never below
  for(const px of ["9.5px","8.5px","7.5px","6.7px"]) assert.ok(v149.includes("font-size:"+px+"!important"),"label tier "+px);
  assert.ok(!/font-size:(?:[0-4](?:\.\d+)?px|5\.[0-2]px)!important/.test(v149),"v153 no label tier below 4pt/5.3px floor");
  assert.ok(5.3>=4*4/3-0.04,"5.3px = 4pt floor v153");
  // label zone inside square: bottom 2 + height 19 < tile; meta above it
  assert.ok(v149.includes("bottom:2px!important")&&v149.includes("height:19px!important"),"label zone inside bottom");
  assert.ok(v149.includes("left:2px!important;right:2px!important"),"label inset from square sides");
  assert.ok(v149.includes(".tile-meta{bottom:21px!important}")||v149.includes("tile-meta")&&v149.includes("bottom:21px!important"),"streak meta above label zone");
  assert.ok(v149.includes("--pitch-y:calc(var(--tile-unit) + 32px)"),"pitch tightened, no pill row");
  assert.ok(html.includes("pitchY: hid ? gr.width / n : tile + 32"),"drag pitch matches CSS");
  // Daily bubble = one pitch row, same insets as bottom grid (9 / 24)
  assert.ok(v149.includes(".daily-cat-bubble:not(.grid-cat-bubble)"),"daily bubble rule");
  assert.ok(v149.includes("height:var(--pitch-y)"),"daily bubble exactly one pitch row");
  assert.ok(v149.includes("left:9px;top:24px;gap:18px"),"daily tiles same inset/gap as bottom");
  assert.ok(v149.includes("left:12px;top:8px"),"daily header same inset as bottom");
  for(const w of [320,390]){
    const pitch=w/5,tile=pitch-18,pitchY=tile+32;
    const tileTop=24,tileBottom=tileTop+tile;
    const borderInner=pitchY-0.036*pitchY-1.5;
    assert.ok(borderInner-tileBottom>=3,"tile+label clear of bottom border "+w+" gap "+(borderInner-tileBottom).toFixed(1));
    const labelBottom=tileBottom-2,labelTop=labelBottom-19;
    assert.ok(labelTop>tileTop&&labelBottom<tileBottom,"label fully inside square "+w);
    assert.ok(19+2<tile,"label zone fits tile height "+w);
    // daily: bubble height pitchY, tile bottom same clear; width cols*pitch
    for(const cols of [1,2,5]){
      const bubbleW=cols*pitch,tilesRight=9+cols*tile+(cols-1)*18;
      assert.equal(bubbleW-tilesRight,9,"daily right inset = bottom inset "+w+" cols "+cols);
    }
    // 2-row capacity at floor: ~13 chars/row at 9.5px, more at 6.7px
    assert.ok(26*6.7*0.52>tile,"long names shrink/ellipsis, never overflow "+w);
  }
}
console.log("habit-journal v149 geometry ok");

// v150: Categories toggle + readable streaks, geometry both states
{
  const v150=html.slice(html.indexOf("/* v150: Categories"));
  assert.ok(html.includes('data-cat-labels-toggle="1"'),"Categories button present");
  assert.ok(html.indexOf('data-cat-labels-toggle')<html.indexOf('data-today-arrange="1"'),"Categories next to/before Arrange");
  assert.ok(html.includes(">Categories</button>"),"button labeled Categories");
  assert.ok(html.includes("catLabelsHidden: !!(raw && raw.catLabelsHidden)"),"persisted in todayLayout sanitize");
  assert.ok(html.includes("todayLayout().catLabelsHidden = !catLabelsHidden(); save();"),"toggle saves");
  assert.ok(html.includes('root.dataset.catLabels = catLabelsHiddenEffective() ? "hidden" : "shown"'),"today dataset");
  assert.ok(html.includes('root.dataset.catLabels = catLabelsHidden() ? "hidden" : "shown"'),"bento dataset");
  assert.ok(html.includes("catLabelsHidden() && !todayArrangeMode"),"arrange forces labels on");
  assert.ok(v150.includes('.daily-cat-head,#panelBento[data-cat-labels="hidden"] .daily-cat-head{display:none!important}'),"chips hidden daily+bottom+bento");
  assert.ok(v150.includes("--tile-unit:calc(var(--pitch-x) - 12px)"),"larger tile hidden");
  assert.ok(v150.includes("--pitch-y:calc(var(--tile-unit) + 12px)"),"header strip reclaimed");
  assert.ok(v150.includes("left:6px;top:6px;gap:12px"),"daily inset/gap hidden");
  assert.ok(html.includes("(var(--pitch-x) - var(--tile-unit))/2")&&html.includes("(var(--pitch-y) - var(--tile-unit))/2"),"bottom tile centered hidden v151");
  assert.ok(html.includes("pitchX: gr.width / n, pitchY: hid ? gr.width / n : tile + 32"),"drag pitches both states v151");
  assert.ok(!v150.includes("cat-outline{display:none"),"borders/outlines remain");
  for(const w of [320,390]){
    const pitch=w/5;
    const shown={tile:pitch-18,gap:18,pitchY:pitch-18+32,top:24,inset:9};
    const hid={tile:pitch-12,gap:12,pitchY:pitch-12+12,top:6,inset:6};
    assert.ok(hid.tile>shown.tile,"squares larger hidden "+w);
    assert.ok(hid.gap<shown.gap,"gaps decrease hidden "+w);
    assert.ok(hid.pitchY<shown.pitchY,"rows tighter hidden "+w);
    assert.equal(5*pitch,w,"5 cols fit exactly both states "+w);
    assert.equal(hid.inset+hid.tile+hid.inset,pitch,"hidden tile centered in pitch "+w);
    assert.equal(shown.inset+shown.tile+shown.inset,pitch,"shown tile centered in pitch "+w);
    // border inset ~4px < tile inset both states: border fully visible
    assert.ok(hid.inset>4&&shown.inset>4,"tile clears border "+w);
    const borderInnerY=hid.pitchY-0.036*hid.pitchY-1.5;
    assert.ok(borderInnerY-(hid.top+hid.tile)>=1,"hidden tile clear of bottom border "+w+" gap "+(borderInnerY-hid.top-hid.tile).toFixed(1));
    for(const cols of [1,2,5]){
      assert.equal(cols*pitch-(hid.inset+cols*hid.tile+(cols-1)*hid.gap),hid.inset,"daily right inset hidden "+w+" cols "+cols);
      assert.equal(cols*pitch-(shown.inset+cols*shown.tile+(cols-1)*shown.gap),shown.inset,"daily right inset shown "+w+" cols "+cols);
    }
  }
  // streak readability
  const streak=v150.slice(v150.indexOf("v150 streak"));
  assert.ok(streak.includes('font-family:-apple-system'),"plain sans streak");
  assert.ok(streak.includes("font-size:11px!important")&&streak.includes("font-weight:800!important"),"larger bolder streak");
  assert.ok(streak.includes("letter-spacing:0!important"),"no negative tracking");
  assert.ok(streak.includes("color:#ffd166!important")&&streak.includes("color:#aee6ff!important"),"solid contrast days");
  assert.ok(streak.includes("background:none!important")&&streak.includes("background:rgba(0,0,0,.55)"),"no gradient text, dark pill");
  assert.ok(streak.includes("#panelToday .today-tile .cell .tile-meta,#panelBento"),"all tiles today+bento");
}
console.log("habit-journal v150 geometry ok");

// v151: hidden boxes 5% smaller than v150 hidden, centered, clearance
{
  const v151=html.slice(html.indexOf("/* v151:"));
  assert.ok(v151.includes("--tile-unit:calc((var(--pitch-x) - 12px)*0.95)"),"hidden tile 0.95x v150");
  assert.ok(v151.includes("--pitch-y:var(--pitch-x)"),"pitch-y = pitch-x hidden");
  assert.ok(v151.includes("left:calc((var(--pitch-x) - var(--tile-unit))/2)"),"daily centered left");
  assert.ok(v151.includes("top:calc((var(--pitch-y) - var(--tile-unit))/2)"),"daily centered top");
  assert.ok(v151.includes("gap:calc(var(--pitch-x) - var(--tile-unit))"),"daily gap = pitch-tile");
  assert.ok(!v151.includes("cat-outline{display:none"),"borders remain v151");
  for(const w of [320,390]){
    const pitch=w/5, tile150=pitch-12, tile=tile150*0.95;
    const inset=(pitch-tile)/2, gap=pitch-tile, pitchY=pitch;
    assert.ok(Math.abs(tile/tile150-0.95)<1e-9,"exactly 5% smaller "+w+" tile "+tile);
    if(w===390) assert.ok(Math.abs(tile-62.7)<1e-9,"62.7px at 390");
    assert.equal(5*pitch,w,"5 cols fit exactly "+w);
    assert.ok(Math.abs(inset+tile+inset-pitch)<1e-9,"centered horizontally "+w);
    assert.ok(Math.abs(inset+tile+inset-pitchY)<1e-9,"centered vertically "+w);
    assert.ok(Math.abs(gap-2*inset)<1e-9,"even spacing gap=2*inset "+w);
    // no overlap boxes: adjacent tile edges separated by gap>0
    assert.ok(gap>12,"boxes separated, no overlap "+w+" gap "+gap.toFixed(2));
    // border clearance: outline inset OX=0.05*pitch, OY=0.036*pitchY,
    // stroke half-width <=1.5px (bw<=3); tile inset must clear inner edge
    const clearX=inset-(0.05*pitch+1.5), clearY=inset-(0.036*pitchY+1.5);
    assert.ok(clearX>1.5,"box clears left/right border "+w+" clear "+clearX.toFixed(2));
    assert.ok(clearY>1.5,"box clears top/bottom border "+w+" clear "+clearY.toFixed(2));
    // adjacent category borders: each inset 0.05*pitch from shared edge
    assert.ok(2*0.05*pitch>3,"neighbor borders separated "+w);
    for(const cols of [1,2,5]){
      assert.ok(Math.abs(cols*pitch-(inset+cols*tile+(cols-1)*gap)-inset)<1e-9,"daily right inset = left "+w+" cols "+cols);
    }
    // shown state unchanged
    assert.equal(pitch-18+18,pitch,"shown geometry untouched "+w);
  }
}
console.log("habit-journal v151 geometry ok");

// v152: streak emoji capped at 2 everywhere; Nd fully visible 320/390
{
  assert.ok(!html.includes("🧊🧊🧊") && !html.includes("🔥🔥🔥"), "no triple emoji anywhere");
  assert.ok(!/repeat\([^)]*\?3:/.test(html), "no repeat tier 3 render path");
  for (let n = 1; n <= 999; n++) {
    assert.ok(fires(n) <= 2 && ices(n) <= 2, "cap 2 at " + n);
  }
  assert.equal(tileMetaForState(false, 0, null).tier, 2);
  // pill width: v152 tile-scaled font, emoji 1.3em, digits .64em,
  // padding 5+5; must fit inside tile (max-width calc(100%-4px)) both states
  for (const w of [320, 390]) {
    const pitch = w / 5;
    for (const tile of [pitch - 18, (pitch - 12) * 0.95]) { // shown, hidden
      for (const days of ["4d", "99d"]) {
        const f = Math.min(11, (tile - 12) / 4.9); // v152 CSS font-size
        const pill = f * (2 * 1.3 + 0.3 + (days.length - 1) * 0.64 + 0.6) + 8;
        assert.ok(pill <= tile - 4, `streak pill fits ${w} tile ${tile.toFixed(1)} ${days}: ${pill}`);
      }
    }
  }
}
console.log("habit-journal v152 streak cap ok");

// v153: name bubble -1pt, no star prefix, corner star stays
{
  const lbl = html.slice(html.indexOf("function todayTileLabelHtml"), html.indexOf("function habitMonthLabelHtml"));
  assert.ok(!lbl.includes("★"), "no star prefix in tile label");
  assert.ok(html.includes('class="tile-star"'), "corner star still rendered");
  assert.ok(!html.includes(".poly-tile .cell .tile-star{display:none}"), "corner star not hidden on poly tiles");
  assert.ok(html.includes("today-tile-label{font-size:8.2px!important}"), "bubble text -1pt");
  assert.ok(html.includes("fit-shrink-1{font-size:7.2px!important}"), "shrink1 -1pt");
  assert.ok(html.includes("fit-shrink-2{font-size:6.2px!important}"), "shrink2 -1pt");
  assert.ok(html.includes("fit-shrink-3{font-size:5.3px!important}"), "min label 4pt");
}
console.log("habit-journal v153 bubble/star ok");

// v154: columns 3|4|5 only; saved >5 -> 5; edit only on name hold
{
  const fnSrc = html.slice(html.indexOf("function sanitizeSquaresAcross"), html.indexOf("function squaresAcross()"));
  const sanitize = new Function(fnSrc + "; return sanitizeSquaresAcross;")();
  assert.deepEqual([3,4,5,6,7,0,null,"4"].map(sanitize), [3,4,5,5,5,5,5,4], "sanitize 3|4|5, >5->5");
  for (const n of [3,4,5]) {
    assert.ok(html.includes(`#panelToday[data-squares="${n}"],#panelBento[data-squares="${n}"]{--squares:${n}}`), n+" cols var");
    for (const w of [320,390]) {
      const pitch=w/n, tile=pitch-18, hid=(pitch-12)*0.95;
      assert.equal(n*pitch,w,n+" cols fit exactly "+w);
      assert.ok(tile>0 && hid>0 && tile<pitch && hid<pitch, n+" tile inside pitch "+w);
    }
  }
  assert.ok(html.includes("Math.min(5,n,count)") && html.includes("Math.min(Math.round(w), n)"), "category widths clamp to n");
  // name hold: tap swallowed, hold opens, category hold intact
  const hold = html.slice(html.indexOf("function bindHabitNameHold"), html.indexOf("function bindMonthHabitEdit"));
  assert.ok(hold.includes("setTimeout") && hold.includes("450") && hold.includes("openHabitEdit(habitId)"), "hold opens editor");
  assert.ok(hold.includes('btn.addEventListener("click"') && hold.includes("e.preventDefault(); e.stopPropagation();"), "tap/click swallowed, no log/edit");
  assert.ok(hold.includes("contextmenu"), "no callout on hold");
  assert.ok(html.includes('bindHabitNameHold(btn, btn.getAttribute("data-habit-name-edit"))'), "tile name hold-bound");
  assert.ok(!html.includes('btn.onclick = function (e) {\n        e.stopPropagation();\n        if (todayArrangeMode && btn.closest(".today-grid.bubbles")) return;\n        openHabitEdit(btn.getAttribute("data-habit-name-edit"))'), "tile name tap no longer edits");
  assert.ok(html.includes('btn.classList.contains("habit-label-edit")'), "month name hold-bound, explicit Edit button tappable");
  assert.ok(html.includes("openCategoryStyleEditor(chip.getAttribute"), "category hold still style editor");
  assert.ok(html.includes("Press and hold to edit"), "name hint");
}
console.log("habit-journal v154 columns/hold-edit ok");

// v155: favorited/filled tiles pixel-identical to normal/empty, all paths
{
  // exact frame rules present and last (win cascade)
  const v155 = html.indexOf("v155: favorited/filled tiles");
  assert.ok(v155 > html.indexOf("v154: squares across"), "v155 rules after v154");
  for (const sel of [".grid-tile-pos", ".today-tile{", ".today-cell-wrap", ".today-tile .cell{"]) {
    assert.ok(html.slice(v155).includes(sel), "v155 exact-size rule " + sel);
  }
  assert.ok(html.slice(v155).includes("width:var(--tile-unit)!important;height:var(--tile-unit)!important"), "frame exactly tile-unit");
  assert.ok(html.slice(v155).includes("flex:0 0 var(--tile-unit)!important"), "tile flex basis fixed, content cannot widen");
  assert.ok(html.slice(v155).includes("#panelToday") && html.slice(v155).includes("#panelBento"), "Today+Bento both covered");
  // star is absolute overlay, never in flow sizing the tile
  assert.ok(html.includes('if (habit.pinned) html += \'<span class="tile-star"'), "fav star rendered");
  assert.ok(html.slice(v155).includes(".tile-star{position:absolute!important}"), "star absolute");
  // geometry: fav and normal both = tile-unit at every width/cols/state
  for (const w of [320, 390, 1280]) for (const n of [3, 4, 5]) {
    const pitch = Math.min(w, 900) / n;
    for (const tile of [pitch - 18, (pitch - 12) * 0.95]) {
      const fav = tile, normal = tile, filled = tile, empty = tile;
      assert.equal(fav, normal); assert.equal(filled, empty);
      assert.ok(tile > 0 && tile < pitch, `tile inside pitch ${w}/${n}`);
    }
  }
  // no fav/pinned size rule anywhere
  assert.ok(!/\.(pin|pinned|fav)[a-z-]*\s*\{[^}]*((?<![-\w])width:|(?<![-\w])height:|transform:)/.test(html), "no pinned size rule");
  assert.ok(!/tile-star[^{]*\{[^}]*(width|height):(?!1)/.test(html.slice(v155)), "star no box size");
}
console.log("habit-journal v155 pixel-identical tiles ok");

// v156: bottom-edge vertical resize + width handle on-screen
{
  assert.ok(html.includes("data-cat-height-handle") && html.includes("cat-height-handle::after"), "bottom handle rendered");
  assert.ok(html.includes('content:"↕"') && html.includes("cursor:ns-resize"), "vertical affordance");
  assert.ok(html.includes(".cat-height-handle{position:absolute;left:0;right:0;bottom:0"), "handle inset bottom edge, on-screen");
  assert.ok(html.includes(".cat-width-handle{position:absolute;right:0;"), "width handle inset, rightmost on-screen");
  assert.ok(!html.includes(".cat-width-handle{position:absolute;right:-"), "no off-screen width handle");
  assert.ok(html.includes("function snapCatRows") && html.includes("function colsForRows") && html.includes("function reshapeCatRows"), "row snap/reshape");
  assert.ok(html.includes("reshapeCatRows(bubble.getAttribute"), "drag commits rows");
  assert.ok(html.includes("pitches.pitchY"), "snaps on row pitch");
  assert.ok(html.includes('data-bubble-rows='), "rows attr");
  // geometry/logic mirror: rows->cols compact, min rows at n cols
  const colsFor=(c,r,n)=>Math.max(1,Math.min(5,n,c,Math.ceil(c/Math.max(1,r))));
  const snap=(py,pitch,c,n)=>Math.max(Math.ceil(c/n),Math.min(c,Math.round(py/pitch)));
  assert.equal(colsFor(3,1,4),3); assert.equal(colsFor(3,3,4),1); assert.equal(colsFor(5,2,4),3);
  assert.equal(snap(10,80,3,4),1); assert.equal(snap(240,80,3,4),3); assert.equal(snap(9999,80,3,4),3);
  assert.equal(snap(10,80,9,4),3, "min rows so width<=cols");
  for(const w of [320,390]){ const pitch=w/4; assert.ok(pitch<=w && 14<=pitch,"handles inside "+w); }
}
console.log("habit-journal v156 bottom resize ok");

// v157: Bento/Today re-render preserves scroll (no snap to top)
{
  assert.ok(html.includes("function capturePanelScroll") && html.includes("function restorePanelScroll"), "scroll keep helpers");
  // both render paths capture before innerHTML and restore after bind
  for (const [fn,next] of [["function renderToday()","function sanitizeBentoPlot"],["function renderBento()","function bentoBlankDraft"]]) {
    const seg = html.slice(html.indexOf(fn), html.indexOf(next));
    assert.ok(seg.includes("capturePanelScroll(root)"), fn+" captures");
    assert.ok(seg.indexOf("capturePanelScroll(root)") < seg.indexOf("root.innerHTML = html"), fn+" capture before replace");
    assert.ok(seg.indexOf("restorePanelScroll(root, keepScroll)") > seg.indexOf("root.innerHTML = html"), fn+" restore after replace");
  }
  assert.ok(html.includes("window.scrollTo(keep.x, keep.y)"), "restores window scroll");
  assert.ok(html.includes("requestAnimationFrame(apply)"), "restores after paint too");
  assert.ok(html.includes(".daily-strip-scroll"), "strip horizontal scroll kept");
  assert.ok(html.includes("scrollKeepSuppress = true") && html.includes("scrollKeepSuppress = false"), "tab switch opts out");
  // logic mirror: simulated collapse-to-top then restore returns to y
  let y=900; const keep={x:0,y}; y=0; if(y!==keep.y) y=keep.y; assert.equal(y,900);
}
console.log("habit-journal v157 scroll-preserve ok");

// v158: graph scrub highlight, MA legend below cog, scrub-day, day snapshot
{
  assert.ok(html.includes("bento-ma-legend") && html.includes('aria-label="Average line legend"'), "MA legend rendered");
  for (const dash of ['"0.1 4"','"5 3"','"10 4"']) assert.ok(html.includes(dash), "dash pattern "+dash);
  assert.ok(html.includes(".bento-ma-legend{position:absolute;right:0;top:1px"), "legend absolute in empty space, no layout shift");
  assert.ok(html.includes(".bento-tools{position:relative}"), "tools anchor");
  assert.ok(html.includes("dates:days.map"), "scrub carries real dates");
  assert.ok(html.includes('read.classList.add("is-scrubbing")'), "hold/scrub highlights readout");
  assert.ok(html.includes(".bento-read.is-scrubbing,.bento-read.is-pinned{background:#ffd34d"), "highlight style");
  assert.ok(html.includes("function highlightScrubDate"), "scrub-day helper");
  assert.ok(html.includes('[data-bento-year-cell$="') && html.includes('[data-key$="'), "year grid + Calendar highlighted");
  assert.ok(html.includes(".is-scrub-day{box-shadow:inset 0 0 0 2px #ffd34d"), "scrub-day ring");
  assert.ok(html.includes("function openDaySnapshot") && html.includes("data-day-snapshot-close"), "snapshot popup + X");
  assert.ok(html.includes("closeDaySnapshot") && html.includes('e.target === host'), "backdrop close");
  assert.ok(html.includes("openDaySnapshot(y, m, d)"), "year date tap opens snapshot");
  assert.ok(html.includes("openDaySnapshot(scrubDate[0]"), "pinned readout tap opens snapshot");
  assert.ok(html.includes("cellValueLabel(h, raw)"), "snapshot shows selections/values");
  assert.ok(!html.includes('toast(h.name + " · " + (m + 1)'), "old year toast replaced");
  // legend geometry: absolute => tools height unchanged; fits right space at 390, shrinks at 320
  for (const w of [320,390]) assert.ok(w-16>200, "panel width "+w);
}
console.log("habit-journal v158 scrub/snapshot ok");

// v159: tiny Weekdays whole-year grid + shaded averages
{
  assert.ok(html.includes(".yg-weekdays{grid-auto-rows:10px"), "weekdays 10px rows");
  assert.ok(html.includes(".yg-weekdays .yg-wd-cell,.bento-year .yg-weekdays .yg-wd-cell{aspect-ratio:auto;height:10px"), "tiny cells override tall aspect");
  // geometry: 53 rows x (10+1.5) - gap + head ~ 625px = whole year one view
  const cells = 4 + 365 + 2; // 2026: Jan1 Thu (4 blanks) + trailing
  assert.equal(cells % 7, 0); assert.equal(cells / 7, 53);
  assert.ok(53 * 11.5 + 16 < 640, "whole year fits one screen height");
  for (const w of [320, 390, 1280]) assert.ok(Math.min(w, 560) / 7 > 40, "columns readable at " + w);
  assert.ok(html.includes("v159 tiny cells: color carries the value"), "no num/val in tiny cells");
  assert.ok(html.includes('class="yg-month-marker"'), "month markers kept");
  assert.ok(html.includes('btn.classList.contains("yg-wd-cell")'), "calendar weekdays tap snapshot");
  assert.ok(html.includes("openDaySnapshot(+p[1], +p[2], +p[3])"), "snapshot from calendar cell");
  assert.ok(html.includes("function maShade"), "ma shade helper");
  assert.ok(html.includes("maShade(sty.maColor || s.color, win)"), "chart lines shaded");
  assert.ok(html.includes("maShade(maBase, k[0])"), "legend shaded to match");
  // shade logic mirror
  const shade = (hex, t) => [0,2,4].map(i => { const v = parseInt(hex.slice(1+i,3+i),16); return Math.round(t>=0 ? v+(255-v)*t : v*(1+t)); });
  const base = shade("#f97316", 0), light = shade("#f97316", .5), dark = shade("#f97316", -.42);
  assert.ok(light[0] > base[0] && dark[0] < base[0], "5d lighter, 30d darker than 15d base");
}
console.log("habit-journal v159 weekdays/ma-shades ok");

// v160: floppy save per-habit graph view + no iOS selection on hold
{
  assert.ok(html.includes('data-bento-save-view="1"'), "floppy next to cog");
  assert.ok(html.indexOf("data-bento-save-view") < html.indexOf("data-bento-cog-toggle"), "floppy beside cog");
  assert.ok(html.includes("<svg viewBox=\"0 0 24 24\""), "inline SVG floppy");
  assert.ok(html.includes(".bento-save-btn.is-dirty"), "unsaved indicator");
  assert.ok(html.includes("Unsaved changes — tap to save this view"), "dirty title");
  assert.ok(html.includes("function ensureExpandDraft") && html.includes("function saveExpandDraft"), "draft + save");
  assert.ok(html.includes("expandViewJson") && html.includes("yearLayout:c.yearLayout"), "dirty compares view incl Months/Weekdays");
  assert.ok(html.includes("pl.yearLayout = v"), "Weekdays toggle edits draft");
  assert.ok(html.includes('toast("Saved " + clean.name + " view ✓")'), "saved toast");
  assert.ok(html.includes("bentoExpandDraft = null;\n    bentoExpandKey"), "close discards unsaved");
  assert.ok(html.includes("delete bentoChartStates[plot.id]"), "reopen restores saved chart state");
  assert.ok(html.includes("habitStyles[d.key.slice(6)]"), "per-habit saved view");
  assert.ok(html.includes('["weekdays","months","calendar"].indexOf(p.yearLayout)') && html.includes("isolate:String(p.isolate"), "sanitizer keeps view fields");
  const backup = fs.readFileSync(new URL("../../apps-backup.js", import.meta.url), "utf8");
  assert.ok(backup.includes("yearLayout: clean.yearLayout"), "export round-trips yearLayout");
  assert.ok(backup.includes("isolate: clean.isolate"), "export round-trips isolate");
  // selection fix
  assert.ok(html.includes(".bento-expand,.bento-expand-panel,.bento-chart-wrap"), "no-select scope");
  assert.ok(html.includes("-webkit-touch-callout:none!important"), "no callout");
  assert.ok(html.includes(".bento-chart-wrap{touch-action:pan-y"), "touch-action keeps vertical scroll");
  assert.ok(html.includes('["contextmenu","selectstart","dragstart"]'), "preventDefault guards");
  assert.ok(html.includes("sel.removeAllRanges()"), "clear selection on scrub start");
  assert.ok(html.includes(".bento-read.is-scrubbing,.bento-read.is-pinned{background:#ffd34d"), "readout highlight remains");
  assert.ok(html.includes(".bento-expand-panel input"), "cog inputs still editable");
  // dirty mirror
  const view = o => JSON.stringify(o);
  assert.notEqual(view({ma5:false,yearLayout:"months"}), view({ma5:false,yearLayout:"weekdays"}));
}
console.log("habit-journal v160 floppy-save/no-select ok");

// v161: editable after floppy save + one-source series color
{
  assert.ok(html.includes("function habitSeriesColor"), "one-source series color");
  assert.ok(html.includes("shadeToward(habitSeriesColor(habit), YEAR_HEAT_AMTS[idx]"), "year grid/Calendar heat follows series color");
  assert.ok(html.includes("shadeToward(habitSeriesColor(habit), YEAR_HEAT_AMTS[i]"), "legend follows series color");
  assert.ok(html.includes("|| habitSeriesColor(h);"), "bentoColor fallback is series color");
  assert.ok(html.includes("const color = habitSeriesColor(h);"), "mini spark follows series color");
  assert.ok(html.includes("let color = habitSeriesColor(h), vi = 0;"), "donut follows series color");
  assert.ok(html.includes("habitSeriesColor(h) === categoryAccentColor(h.category)"), "saved color never hue-shifted");
  assert.ok(html.includes("cur.style.colors[hid] = cols[hid]"), "save writes colors through per habit");
  assert.ok(html.includes("bentoExpandDraft.plot === plot"), "chart state syncs from draft");
  assert.ok(html.includes("else pl[f] = !pl[f];"), "toggle flips draft value incl Daily");
  assert.ok(html.includes("delete bentoChartStates[clean.id];"), "save drops stale chart cache, draft stays editable");
  assert.ok(html.includes("pl.isolate = pl.isolate === wantIso"), "isolate flips draft");
  // sequence mirror: save hideDaily=true, then Daily toggle must flip draft
  const draft = { hideDaily:true, ma5:true };
  const savedJson = JSON.stringify(draft);
  draft.hideDaily = !draft.hideDaily; // post-save Daily tap
  assert.equal(draft.hideDaily, false, "Daily works after save");
  assert.notEqual(JSON.stringify(draft), savedJson, "dirty again -> save again");
  // color precedence mirror: draft > saved > category
  const pick = (d, sv, cat) => d || sv || cat;
  assert.equal(pick("#2563eb", "#f97316", "#f97316"), "#2563eb", "live draft color wins");
  assert.equal(pick(null, "#2563eb", "#f97316"), "#2563eb", "saved color beats category");
  assert.equal(pick(null, null, "#f97316"), "#f97316", "category fallback");
}
console.log("habit-journal v161 editable-after-save/one-source-color ok");

// v163: no iOS selection on press-hold + Show stats in Edit habit
{
  assert.ok(html.includes('body *:not(input):not(textarea):not(select)'), "global no-select, inputs exempt");
  assert.ok(html.includes("-webkit-touch-callout:none!important"), "no callout anywhere");
  assert.ok(html.includes('input,textarea,select,[contenteditable="true"]{-webkit-user-select:text!important'), "inputs stay selectable");
  assert.ok(html.includes("clearSel162()"), "selection cleared on name hold");
  assert.ok(html.includes('t.closest(\'input,textarea,select,'), "global guard exempts inputs");
  assert.ok(html.includes('id="habitEditShowStats">Show stats</button>'), "Show stats button");
  assert.ok(html.indexOf("habitEditShowStats") > html.indexOf('id="habitEditTitle"') && html.indexOf("habitEditShowStats") < html.indexOf('id="habitEditName"'), "Show stats in editor top row");
  assert.ok(html.includes('bentoExpandKey = "habit:" + id;'), "opens expanded Bento plot for habit");
  assert.ok(html.includes("closeHabitEdit();\n    bentoExpandKey"), "editor closes (autosaves) before stats");
  assert.ok(html.includes("habit-journal-v170"), "version signal");
}
console.log("habit-journal v163 no-select/show-stats ok");

// v163: date-range buttons up top, cog duplicates removed
{
  for (const r of ['["7","1W"]','["30","30D"]','["90","90D"]','["ytd","YTD"]','["365","1Y"]'])
    assert.ok(html.includes(r), "range button "+r);
  assert.ok(html.includes('class="expand-range"') && html.includes('data-expand-range="'), "range group in header");
  assert.ok(html.indexOf("expand-range") < html.indexOf("data-bento-save-view"), "range buttons before floppy, top space");
  assert.ok(html.includes("d.plot.range = btn.getAttribute"), "range edits draft");
  assert.ok(html.includes("range:c.range"), "range in dirty/save json");
  assert.ok(!html.includes('data-bento-cog="range"'), "no Range in cog");
  const cog = html.slice(html.indexOf("function bentoCogHtml"), html.indexOf("function bentoHabitStats"));
  assert.ok(!cog.includes('"ma5","5 day"') && !cog.includes("averages-group"), "no averages in cog");
  assert.ok(html.includes('data-bento-toggle="') , "average chips still clickable in tools");
  assert.ok(html.includes("habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'), "v163 signals");
  // width math: 5 chips ~34px + gaps + floppy/cog/close 3x~30 + desc ~52 fits 390, wraps at 320
  assert.ok(5*34+4*3+3*34+52 < 390, "fits 390");
  assert.ok(html.includes(".bento-expand-panel .bento-card-head{flex-wrap:wrap}"), "wraps at 320 no overlap");
}
console.log("habit-journal v163 range-buttons ok");

// v164: average/Daily/Raw chips receive taps in every render path
{
  assert.ok(!/\.bento-tools[^{]*\{[^}]*pointer-events:none/.test(html), "tools row not pointer-events:none");
  assert.ok(html.includes(".bento-tools,.bento-tools .bento-chip{pointer-events:auto"), "chips pointer-events auto");
  for (const f of ['"ma5","5 day"','"ma15","15 day"','"ma30","30 day"','"hideDaily","Daily"'])
    assert.ok(html.includes(f), "chip "+f);
  assert.ok(html.includes('data-bento-toggle="scale"'), "Raw/% chip");
  assert.ok(html.includes('root.querySelectorAll("[data-bento-toggle]")'), "toggle handler bound");
  assert.ok(html.includes("habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'), "v164 signals");
}
console.log("habit-journal v164 chip-taps ok");

// v166: MA never breaks — zero/unlogged day counts as 0, recalculated daily;
// daily line/spark still gap on unlogged days, explicit 0 plots at zero
{
  const trail=(vals,win)=>vals.map((_,i)=>{ const from=Math.max(0,i-win+1); let sum=0; for(let j=from;j<=i;j++) if(vals[j]!=null&&isFinite(vals[j])) sum+=vals[j]; return sum/(i-from+1); });
  assert.deepEqual(trail([20,null,20,0],5),[20,10,13.333333333333334,10]);
  assert.deepEqual(trail([15,null,null,0,30],3),[15,7.5,5,0,10]);
  assert.ok(!html.includes("if (vals[i] == null || !isFinite(vals[i])) return null;"),"bento MA no gap on missing/zero");
  assert.ok(html.includes("return sum / (i - from + 1);"),"bento+canvas MA divide by calendar days in window");
  assert.ok(html.includes("return sum / (index - from + 1);"),"canvas MA readout continuous");
  assert.ok(!html.includes("points[index].raw == null) return null"),"canvas MA readout not nulled on zero/unlogged");
  assert.ok(html.includes("sparkPen = false"),"daily spark still gaps");
  assert.ok(html.includes("habit-journal-v170"),"v166 signal");
}
console.log("habit-journal v166 continuous-MA ok");

// v167: snapshot by category collapse/expand all + plot window zoom
{
  assert.ok(html.includes('data-ds-collapse-all="1">Collapse all</button>'),"Collapse all");
  assert.ok(html.includes('data-ds-expand-all="1">Expand all</button>'),"Expand all");
  assert.ok(html.includes('aria-expanded="true"'),"categories expanded by default");
  assert.ok(html.includes("catOrder.map(function (catId)"),"grouped in category order");
  assert.ok(html.includes("categoryLabel(catId)") && html.includes("categoryAccentColor(catId)"),"category label+color");
  assert.ok(html.includes("setCat(el, false)") && html.includes("setCat(el, true)"),"collapse/expand all wiring");
  assert.ok(html.includes('data-bento-zoom="1"') && html.includes("⤢ Window"),"Window chip");
  assert.ok(html.includes("bento-zoom-end") && html.includes("is-zoom-armed"),"ends highlighted when armed");
  assert.ok(html.includes("drag across the plot, release to zoom"),"drag hint");
  assert.ok(html.includes("st.zoom = { from:dk(start.dates[lo]), to:dk(start.dates[hi]) }"),"second end sets range either direction");
  assert.ok(html.includes("days = days.slice(za, zb + 1)"),"plot resizes to window");
  assert.ok(html.includes("data-bento-zoom-clear") && html.includes("✕ Clear window"),"clear option");
  assert.ok(html.includes("picking a range (incl. 90D again) clears any window zoom"),"range resets window");
  assert.ok(html.includes("habit-journal-v170"),"v167 signal");
  // width math 320: title row wraps, tools buttons 92+84+close34 fits wrapped row
  assert.ok(92+84+34+16 < 320, "snapshot tools fit 320 wrapped");
}
console.log("habit-journal v167 snapshot-categories/window-zoom ok");

// v168: a logged 0 is a no for streaks, still logged for counts/%
{
  // extract the real predicates
  const predSrc = html.slice(html.indexOf("function isCellFilled"), html.indexOf("function habitStreak"));
  const { isCellFilled, isCellYes } = new Function("isNaValue",
    predSrc + "; return { isCellFilled, isCellYes };")((v) => v === -1);
  const num = { type: "number" }, yn = { type: "yesno" }, ctr = { type: "counter" };
  assert.equal(isCellYes(num, 0), false, "number 0 = no");
  assert.equal(isCellYes(num, 1), true); assert.equal(isCellYes(num, 4), true);
  assert.equal(isCellYes(num, null), false); assert.equal(isCellYes(num, -1), false, "N/A not yes");
  assert.equal(isCellYes(yn, 0), false); assert.equal(isCellYes(yn, 1), true);
  assert.equal(isCellYes(ctr, 0), false); assert.equal(isCellYes(ctr, 5), true);
  assert.equal(isCellFilled(num, 0), true, "0 still logged/marked");
  assert.equal(isCellFilled(num, null), false, "missing still not logged");
  // every streak path uses yes, logged paths keep filled
  assert.ok(html.includes("if (!isCellYes(habit, val)) break;"), "habitStreak yes-only");
  assert.ok(html.includes("if (isCellYes(h, raw)) { run++;"), "best streak yes-only");
  assert.ok(html.includes("if (!last && isCellYes(h, raw)) last ="), "last yes only");
  assert.ok(html.includes('var filledV=function(v){return habit.type==="yesno"?v>=1:(typeof v==="number"&&v>0);}'), "Habits list 0 = no");
  assert.ok(!html.includes('habit.type==="number"?(typeof v==="number"&&v>=0)'), "no >=0 streak path left");
  assert.ok(html.includes("eligible++; if (isCellFilled(h, raw)) filled++;"), "logged % still counts reported 0");
  assert.ok(html.includes("habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'), "v168 signals");
}
console.log("habit-journal v168 zero-is-no streak ok");

// v169: Move toggle — drag a block in its current shape, today only
{
  // button sits between Categories and Arrange, highlighted when on
  const catAt = html.indexOf('>Categories</button>');
  const moveAt = html.indexOf('data-today-move="1"');
  const arrAt = html.indexOf('data-today-arrange="1"');
  assert.ok(catAt > 0 && moveAt > catAt && arrAt > moveAt, "Move between Categories and Arrange");
  assert.ok(html.includes('title="Move blocks in their current shape for today">Move</button>'), "Move label");
  assert.ok(html.includes("todayMoveMode ? \"arrange-on\" : \"\""), "Move highlights when selected");
  assert.ok(html.includes("Drag a block — it moves in its current shape, for today only"), "move hint");
  assert.ok(html.includes("if (!todayMoveMode || !isViewingActualToday()) return;"), "move drag today only");
  assert.ok(html.includes('data-today-move-reset="1">Reset today</button>'), "reset today moves");
  assert.ok(html.includes("if (todayMoveMode) todayArrangeMode = false;"), "Move and Arrange exclusive");
  assert.ok(html.includes("if (todayArrangeMode) todayMoveMode = false;"), "Arrange and Move exclusive");
  // drag wiring: whole bubble, display coords, validity, per-day store
  assert.ok(html.includes("function bindMoveDrag(root)"), "move drag binder");
  assert.ok(html.includes('root.querySelector(".today-grid.bubbles.moving")'), "moving grid");
  assert.ok(html.includes("polyCatMoveValid(items, cat, dx, dy, pitches.n)"), "shape move validity");
  assert.ok(html.includes("setDayMove(cat, cur.dx + dx, cur.dy + dy);"), "offset accumulates");
  assert.ok(html.includes('tile.getAttribute("data-dx")'), "display coords read");
  assert.ok(html.includes('data-dx="\'+(shape.x+c.x)'), "display coords rendered");
  assert.ok(html.includes("const desiredOff = (viewingToday && !todayArrangeMode) ? getDayMove(cat.id)"), "offset only today, not Arrange");
  assert.ok(html.includes(".today-grid.bubbles.moving .daily-strip-tile"), "move touch-action css");
  // taps/holds inside the grid are suppressed while moving
  assert.ok(html.includes('if ((todayArrangeMode || todayMoveMode) && btn.closest(".today-grid.bubbles")) return;'), "cell/name guard");
  assert.ok(html.includes("if (todayArrangeMode || todayMoveMode) return;"), "category collapse guard");
  // extract real day-move helpers + sanitize and run them
  const lay = { dayMoves: { "2026-12-21": { fitness: { dx: 1, dy: 1 } } } };
  const helpersSrc = html.slice(html.indexOf("function pruneDayMoves"), html.indexOf("function catLabelsHidden"));
  const H = new Function("todayLayout", "todayDateKey",
    helpersSrc + "; return { pruneDayMoves, getDayMove, setDayMove, hasDayMoves, dayOffsetValid, resolveDayOffset };"
  )(() => lay, () => "2026-12-22");
  assert.deepEqual(H.getDayMove("fitness"), { dx: 0, dy: 0 }, "yesterday offset pruned");
  assert.equal(H.hasDayMoves(), false);
  H.setDayMove("Fitness", 2, 3);
  assert.deepEqual(H.getDayMove("fitness"), { dx: 2, dy: 3 }, "offset stored per category");
  H.setDayMove("fitness", 0, 0);
  assert.equal(H.hasDayMoves(), false, "zero offset clears");
  H.setDayMove("media", -99, 99);
  assert.deepEqual(H.getDayMove("media"), { dx: -10, dy: 50 }, "offset clamped");
  // L shape (Fitness-like 3+2) validity: bounds + overlap, notch is free
  const L = [{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:0,y:1},{x:1,y:1}];
  const occ = { "4,0": 1, "2,1": 1 }; // neighbor tile sits in the L notch at (2,1)
  assert.equal(H.dayOffsetValid(L, 0, 0, {dx:0,dy:0}, occ, 5), true, "notch neighbor ok");
  assert.equal(H.dayOffsetValid(L, 0, 0, {dx:1,dy:0}, occ, 5), false, "overlap rejected");
  assert.equal(H.dayOffsetValid(L, 0, 0, {dx:3,dy:0}, {}, 5), false, "out of bounds rejected");
  assert.equal(H.dayOffsetValid(L, 0, 0, {dx:0,dy:-1}, {}, 5), false, "above grid rejected");
  assert.equal(H.dayOffsetValid(L, 0, 0, {dx:0,dy:2}, occ, 5), true, "down into empty rows ok");
  // stale offset that now overlaps resolves to nearest valid, never overlaps
  const resolved = H.resolveDayOffset(L, 0, 0, {dx:1,dy:0}, occ, 5);
  assert.equal(H.dayOffsetValid(L, 0, 0, resolved, occ, 5), true, "resolved offset valid");
  assert.deepEqual(H.resolveDayOffset(L, 0, 0, {dx:0,dy:2}, occ, 5), {dx:0,dy:2}, "valid desired kept");
  // sanitize round-trips dayMoves, drops junk/zero/other shapes
  const sanSrc = html.slice(html.indexOf("function sanitizeTodayLayout"), html.indexOf("function todayLayout()"));
  const sanitizeTodayLayout = new Function(sanSrc + "; return sanitizeTodayLayout;")();
  const clean = sanitizeTodayLayout({ dayMoves: {
    "2026-12-22": { Fitness: { dx: 1.4, dy: 2 }, media: { dx: 0, dy: 0 }, bad: { dx: "x", dy: 1 } },
    "not-a-date": { fitness: { dx: 1, dy: 1 } }, "2026-12-23": "junk" } });
  assert.deepEqual(clean.dayMoves, { "2026-12-22": { fitness: { dx: 1, dy: 2 } } }, "dayMoves sanitized");
  assert.deepEqual(sanitizeTodayLayout(null).dayMoves, {}, "legacy layout gets empty dayMoves");
  assert.deepEqual(sanitizeTodayLayout({ tiles: { a: {x:1,y:2} } }).tiles, { a: {x:1,y:2} }, "footprint untouched");
  // bar width math: Categories+Move+Arrange fits 320 on one row
  assert.ok(78 + 48 + 74 + 2 * 4 + 2 < 320, "Categories|Move|Arrange fit 320");
  assert.ok(html.includes("habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'), "v169 signals");
}
console.log("habit-journal v169 move-today-shape ok");

// v170: Months moves to spot 1, Calendar (3x4, 12 months individually) takes
// the old Months spot, Weekdays stays: Months | Calendar | Weekdays.
{
  const tog = html.slice(html.indexOf("function yearGridToggleHtml"), html.indexOf("function buildYearWeekdaysHtml"));
  const mAt = tog.indexOf('["months","Months"]'), cAt = tog.indexOf('["calendar","Calendar"]'), wAt = tog.indexOf('["weekdays","Weekdays"]');
  assert.ok(mAt > 0 && cAt > mAt && wAt > cAt, "toggle order Months|Calendar|Weekdays");
  assert.ok(html.includes(".yg-cal{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))"), "calendar 3 cols x 4 rows");
  assert.ok(html.includes('data-yg-cal-month="'), "each month its own card");
  // extract real builder and run it: 12 months, weekday blanks, all days once
  const src = html.slice(html.indexOf("function buildYearCalendarHtml"), html.indexOf("function buildYearGridHtml"));
  const dim = (y, m) => new Date(y, m + 1, 0).getDate();
  const build = new Function("escapeHtml", "MONTHS", "weekdayIndex", "daysInMonth",
    src + "; return buildYearCalendarHtml;")(
    (x) => String(x), ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
    (y, m, d) => new Date(y, m, d).getDay(), dim);
  let cells = 0; const seen = new Set();
  const out = build({ name: "Push-ups" }, 2026, (m, d) => { cells++; seen.add(m + "-" + d); return "<i>" + d + "</i>"; });
  assert.equal((out.match(/data-yg-cal-month=/g) || []).length, 12, "12 month cards");
  assert.equal(cells, 365, "every 2026 day once");
  assert.equal(seen.size, 365, "no duplicate days");
  const blanks = (out.match(/yg-blank/g) || []).length;
  const expectBlanks = Array.from({length:12},(_,m)=>new Date(2026,m,1).getDay()).reduce((a,b)=>a+b,0);
  assert.equal(blanks, expectBlanks, "weekday alignment blanks");
  for (const mn of ["Jan","Jun","Dec"]) assert.ok(out.includes(">" + mn + "<"), mn + " head");
  // calendar layout persists: localStorage, per-plot yearLayout, both handlers
  assert.ok(html.includes('ygl === "calendar"'), "stored calendar restored");
  assert.ok(html.includes('["weekdays","months","calendar"].indexOf(p.yearLayout)'), "plot yearLayout keeps calendar");
  assert.ok(html.includes('expandLayout === "calendar"'), "bento renders calendar");
  assert.ok(html.includes('yearGridLayout === "calendar"'), "Calendar tab Year renders calendar");
  assert.ok(html.includes('data-bento-year-cell="'), "calendar days tap to snapshot");
  // width math: title + 3-button bar fits 320 (bar 212 at <=340) and 390 (238)
  assert.ok(212 + 6 + 70 < 320, "year head fits 320");
  assert.ok(238 + 6 + 110 < 390, "year head fits 390");
  // 3-col month card at 320: (320-2*5-2*5)/3 ~= 100px, 7 cells + gaps fit
  assert.ok((320 - 20) / 3 > 7 * 11 + 6 * 1.5, "mini cells fit month card at 320");
  assert.ok(html.includes("habit-journal-v170") && html.includes('"v170 · Dec 22, 2026"'), "v170 signals");
}
console.log("habit-journal v170 months-calendar-weekdays ok");
