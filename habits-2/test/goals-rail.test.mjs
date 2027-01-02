// Habits 2.0 v21: rail + goals + year-nav tests (node, no DOM).
// Run: node habits-2/test/goals-rail.test.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const html = fs.readFileSync(path.join(here, "..", "index.html"), "utf8");
const hj = fs.readFileSync(path.join(root, "habit-journal", "index.html"), "utf8");
let fails = 0;
function c(name, ok, extra) {
  console.log((ok ? "PASS " : "FAIL ") + name + (ok ? "" : " " + (extra || "")));
  if (!ok) fails++;
}
function near(a, b, eps = 1e-6) { return Math.abs(a - b) <= eps; }

// ---- goals math (extracted pure block) ----
const mathSrc = html.split("/* GOALS-MATH-START */")[1].split("/* GOALS-MATH-END */")[0];
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(mathSrc + "\nthis.api={goalStatsPure,sanitizeGoals,goalDaysInYear};", sandbox);
const { goalStatsPure, sanitizeGoals, goalDaysInYear } = sandbox.api;

function cellsFor(id, entries) {
  const cells = {};
  for (const [iso, v] of Object.entries(entries)) cells[id + "-" + iso] = v;
  return cells;
}
function fillRange(id, fromIso, days, v) {
  const cells = {};
  const d = new Date(fromIso + "T12:00:00");
  for (let i = 0; i < days; i++) {
    const iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
      "-" + String(d.getDate()).padStart(2, "0");
    cells[id + "-" + iso] = typeof v === "function" ? v(i, iso) : v;
    d.setDate(d.getDate() + 1);
  }
  return cells;
}
const steps = { id: "steps", name: "Steps", type: "number" };
const squats = { id: "sq", name: "Squats", type: "counter" };
const yesno = { id: "yn", name: "Sleep next to Emily", type: "yesno" };

// Average: Jan 1 2027, nothing logged, target 30,000 -> need 30,000/day,
// remaining includes today = 365.
let st = goalStatsPure({ type: "average", target: 30000, year: 2027 }, steps, {}, new Date(2027, 0, 1));
c("avg jan1 remaining incl today", st.remaining === 365 && st.elapsed === 1);
c("avg jan1 needed/day", near(st.neededPerDay, 30000), st.neededPerDay);
c("avg jan1 behind by one day pace", near(st.paceDelta, -30000));

// Average: 100 days elapsed (Apr 10), 3,100,000 banked -> ahead, needed less.
let cells = fillRange("steps", "2027-01-01", 100, 31000);
st = goalStatsPure({ type: "average", target: 30000, year: 2027 }, steps, cells, new Date(2027, 3, 10));
c("avg elapsed 100", st.elapsed === 100, st.elapsed);
c("avg current", near(st.currentAvg, 31000));
c("avg ahead", near(st.paceDelta, 100000) && st.status === "onpace");
c("avg needed/day rest", near(st.neededPerDay, (30000 * 365 - 3100000) / 266), st.neededPerDay);
c("avg remaining incl today", st.remaining === 266);

// Average locked in: whole year total banked by June.
cells = fillRange("steps", "2027-01-01", 10, 1100000);
st = goalStatsPure({ type: "average", target: 30000, year: 2027 }, steps, cells, new Date(2027, 0, 10));
c("avg locked in", st.status === "locked" && st.neededTotal === 0 && st.neededPerDay === 0);

// Average impossible: year over, short.
cells = fillRange("sq", "2027-01-01", 365, 10);
st = goalStatsPure({ type: "average", target: 50, year: 2027 }, squats, cells, new Date(2028, 0, 2));
c("avg impossible after year", st.status === "impossible" && st.remaining === 0);
c("avg counter missing=0 in sum", near(st.sum, 3650));

// Measurement stored 0 contributes nothing.
cells = cellsFor("steps", { "2027-01-01": 0, "2027-01-02": 60000 });
st = goalStatsPure({ type: "average", target: 30000, year: 2027 }, steps, cells, new Date(2027, 0, 2));
c("measurement 0 = nothing", near(st.sum, 60000) && near(st.currentAvg, 30000));

// Leap year.
c("leap 2028", goalDaysInYear(2028) === 366 && goalDaysInYear(2027) === 365);

// Percent: 90% of 2027, Jan 1 unlogged -> targetYes=329 (ceil .9*365),
// still needed 329 of 365 remaining, misses allowed 36.
st = goalStatsPure({ type: "percent", target: 90, year: 2027 }, yesno, {}, new Date(2027, 0, 1));
c("pct target yes", st.targetYes === 329, st.targetYes);
c("pct still needed / remaining", st.stillNeeded === 329 && st.eligibleRemaining === 365);
c("pct misses allowed", st.missesAllowed === 36);
c("pct required", near(st.requiredPct, 329 / 365 * 100));

// Percent: today logged yes counts elapsed, not remaining.
cells = cellsFor("yn", { "2027-01-01": 1 });
st = goalStatsPure({ type: "percent", target: 90, year: 2027 }, yesno, cells, new Date(2027, 0, 1));
c("pct today yes elapsed", st.eligibleElapsed === 1 && st.eligibleRemaining === 364 && st.yesDays === 1);
c("pct current 100", near(st.currentPct, 100));

// Percent impossible: Dec 1, only 100 yes -> max achievable shown.
cells = fillRange("yn", "2027-01-01", 100, 1);
st = goalStatsPure({ type: "percent", target: 90, year: 2027 }, yesno, cells, new Date(2027, 11, 1));
c("pct impossible", st.status === "impossible" && st.stillNeeded > st.eligibleRemaining);
c("pct max achievable", near(st.maxAchievablePct, (100 + 31) / 365 * 100), st.maxAchievablePct);

// Percent N/A past day not eligible; excluded weekday not eligible.
cells = cellsFor("yn", { "2027-01-01": -1, "2027-01-02": 1 });
st = goalStatsPure({ type: "percent", target: 90, year: 2027 }, yesno, cells, new Date(2027, 0, 2));
c("pct N/A excluded from eligible", st.eligibleTotal === 364, st.eligibleTotal);
const sundaysOff = { id: "yn", name: "Weekday thing", type: "yesno", excludeDays: [0] };
st = goalStatsPure({ type: "percent", target: 100, year: 2027 }, sundaysOff, {}, new Date(2027, 0, 1));
c("pct excluded weekdays", st.eligibleTotal === 365 - 52, st.eligibleTotal); // 52 Sundays in 2027

// Percent locked in early.
cells = fillRange("yn", "2027-01-01", 329, 1);
st = goalStatsPure({ type: "percent", target: 90, year: 2027 }, yesno, cells, new Date(2027, 10, 25));
c("pct locked", st.status === "locked" && st.stillNeeded === 0);

// Streak: 6 in a row ending yesterday, today unlogged -> alive at 6, 1 to go.
cells = fillRange("yn", "2027-01-01", 6, 1);
st = goalStatsPure({ type: "streak", target: 7, year: 2027 }, yesno, cells, new Date(2027, 0, 7));
c("streak alive from yesterday", st.currentStreak === 6 && st.toGo === 1 && st.bestStreak === 6);
// Today logged 0 breaks it.
cells["yn-2027-01-07"] = 0;
st = goalStatsPure({ type: "streak", target: 7, year: 2027 }, yesno, cells, new Date(2027, 0, 7));
c("streak logged 0 breaks", st.currentStreak === 0 && st.bestStreak === 6);
// N/A skipped inside streak.
cells = cellsFor("yn", { "2027-01-01": 1, "2027-01-02": -1, "2027-01-03": 1, "2027-01-04": 1 });
st = goalStatsPure({ type: "streak", target: 3, year: 2027 }, yesno, cells, new Date(2027, 0, 4));
c("streak N/A skipped + met", st.currentStreak === 3 && st.status === "met");
// Best streak earlier in year counts as met even if current broken.
cells = Object.assign(fillRange("yn", "2027-01-01", 7, 1), { "yn-2027-01-08": 0 });
st = goalStatsPure({ type: "streak", target: 7, year: 2027 }, yesno, cells, new Date(2027, 0, 20));
c("streak best met", st.bestStreak === 7 && st.status === "met" && st.currentStreak === 0);

// sanitizeGoals: drops junk, clamps, preserves unknown fields.
const sg = sanitizeGoals([
  { id: "a", habitId: "steps", type: "average", target: 30000, year: 2027, note: "keep" },
  { id: "b", habitId: "yn", type: "percent", target: 140, year: 2027 },
  { id: "c", habitId: "", type: "streak", target: 7, year: 2027 },
  { id: "d", habitId: "yn", type: "bogus", target: 7, year: 2027 },
  null, "x",
]);
c("sanitize goals", sg.length === 2 && sg[0].note === "keep" && sg[1].target === 100);

// ---- source asserts: rail, panels, editor, empty state ----
for (const [n, label] of [[1, "Today"], [2, "Goals"], [3, "Calendar"], [4, "Bento"], [5, "Compare"], [6, "Habits"]]) {
  c("rail stop " + n + " " + label,
    html.includes('class="rail-num">' + n + "</span>" + label));
}
c("rail in header, no bottom tabbar",
  html.includes('class="rail"') && !html.includes('class="tabbar"'));
c("prompt panel + goals panel",
  html.includes('id="railPrompt"') && html.includes('id="panelGoals"'));
c("panelIds goals", html.includes('goals: "panelGoals"'));
c("goal editor sheet + exits",
  html.includes('id="goalEditSheet"') && html.includes('id="goalCancelBtn"') &&
  html.includes('id="goalEditClose"') && html.includes("closeGoalEditor();\n    if (name"));
c("empty state examples, no seeded goals",
  html.includes("+ 7 day streak") && html.includes("+ 90% in 2027") &&
  html.includes("+ Steps 30,000/day in 2027") && html.includes("goals: []"));
c("delete undo", html.includes("data-goal-undo") && html.includes("goalsUndo"));
c("today strip", html.includes("injectTodayGoals") && html.includes("today-goal-row"));
c("version v21", html.includes("v21 · Jan 1, 2027") && html.includes("habits-2-v21"));
c("export wrapper + filename",
  html.includes("storedJsonFor(state)") && html.includes('"habits-2-backup-"'));
c("first-use copy read-only",
  html.includes("habits2CopiedFromJournal") &&
  html.includes('localStorage.getItem("habit-journal-v2")'));
c("no Habit Journal key writes",
  !/(localStorage|sessionStorage)\.(setItem|removeItem)\(\s*"habit-/.test(html) &&
  !/(localStorage|sessionStorage)\.(setItem|removeItem)\(\s*STORAGE_KEY_LEGACY/.test(html));
c("primary key habits-2-v1", html.includes('const STORAGE_KEY = "habits-2-v1";'));
c("boot fallback", html.includes('id="bootFallback"') && html.includes("Loading Habits 2.0"));
c("bars clear content (rail padding)",
  html.includes("padding-top:calc(104px + var(--safe-top))") &&
  html.includes("body.has-mode-bar{padding-bottom:calc(80px"));
c("desktop multi-column", html.includes("@media(min-width:900px)") &&
  html.includes(".goals-grid{grid-template-columns:1fr 1fr}"));
c("identical squares base kept", html.includes("squaresAcross") && html.includes("todayLayout"));

// ---- year navigation (both apps) ----
for (const [name, doc] of [["habits-2", html], ["habit-journal", hj]]) {
  c(name + " year arrows", doc.includes('data-yg-year-nav="-1"') &&
    doc.includes('data-yg-year-nav="1"') && doc.includes("Previous year"));
  c(name + " forward disabled at current year",
    doc.includes("year >= curYear ? ' disabled' : ''") &&
    doc.includes("Math.min(curYear, Math.max(1970, bentoExpandYear || curYear))"));
  c(name + " year nav repaints expand, no trap",
    doc.includes("paintBentoExpand();\n      };\n    });\n    root.querySelectorAll(\"[data-bento-year-cell]\")"));
  c(name + " all 3 modes use selected year",
    doc.includes("buildYearCalendarHtml(h, year,") &&
    doc.includes("buildYearWeekdaysHtml(h, year,") &&
    doc.includes("daysInMonth(year, m)"));
  c(name + " today ring only current year",
    doc.includes("year === today.getFullYear() && m === today.getMonth()"));
  c(name + " tap-day snapshot carries year",
    doc.includes('"|" + year + "|" + m + "|" + d'));
}
c("hj version v190", hj.includes("v190 · Jan 1, 2027") &&
  hj.includes("habit-journal-v190") && hj.includes("apps-backup.js?v=190"));
c("hj storage untouched", hj.includes('const STORAGE_KEY = "habit-journal-v2";'));

// ---- apps-backup round-trip incl. goals ----
const store = new Map();
const ls = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
const bs = { console, localStorage: ls, sessionStorage: ls };
bs.window = bs; bs.global = bs;
vm.createContext(bs);
vm.runInContext(fs.readFileSync(path.join(root, "apps-backup.js"), "utf8"), bs);
const AB = bs.AppsBackup;
const journal = {
  version: 2, year: 2027, month: 0,
  habits: [{ id: "steps", name: "Steps", type: "number", step: 1, category: "fitness",
             pinned: false, hidden: false, unit: "steps", customField: "keepme" }],
  cells: { "steps-2027-01-01": 30123 }, cellNotes: {}, categories: [{ id: "fitness", label: "Fitness" }],
  categoryColors: { fitness: "#ff8a3d" }, todayLayout: { order: [], widths: {}, collapsed: {} },
  bento: { plots: [], layout: { order: [], hidden: [] } },
  goals: [{ id: "g1", habitId: "steps", type: "average", target: 30000, year: 2027 }],
  goalsUndo: null, todayDismissed: {}, dailyPrompt: { date: "", opens: 0 },
};
const wrapper = { version: 1, app: "habits-2", updatedAt: 123, settings: {}, plots: [], journal };
store.set("habits-2-v1", JSON.stringify(wrapper));
const slice = AB.APP_REGISTRY["habits-2"].readSlice();
c("backup read keeps goals", slice && slice.journal.goals.length === 1 &&
  slice.journal.goals[0].target === 30000);
c("backup read keeps journal fields", slice.journal.bento != null &&
  slice.journal.categoryColors.fitness === "#ff8a3d" &&
  slice.journal.habits[0].customField === "keepme");
AB.APP_REGISTRY["habits-2"].writeSlice(slice);
const written = JSON.parse(store.get("habits-2-v1"));
c("backup write round-trips goals", written.journal.goals[0].id === "g1");
const merged = AB.APP_REGISTRY["habits-2"].mergeSlice(
  { version: 1, app: "habits-2", plots: [], journal: { ...journal, goals: [{ id: "g0", habitId: "steps", type: "streak", target: 7, year: 2027 }] } },
  wrapper);
c("backup merge unions goals", merged.journal.goals.map((g) => g.id).sort().join() === "g0,g1");
store.set("habit-journal-v2", JSON.stringify(journal));
const hjSlice = AB.APP_REGISTRY["habit-journal"].readSlice();
c("hj backup slice keeps goals", hjSlice.goals.length === 1);
AB.APP_REGISTRY["habit-journal"].writeSlice(hjSlice);
c("hj backup write keeps goals", JSON.parse(store.get("habit-journal-v2")).goals[0].id === "g1");

// versions/feed alignment
const versions = JSON.parse(fs.readFileSync(path.join(root, "versions.json"), "utf8"));
c("versions.json", versions.apps["habits-2"].startsWith("21") &&
  versions.apps["habit-journal"].startsWith("190"));
const feed = JSON.parse(fs.readFileSync(path.join(root, "project-hub", "feed.json"), "utf8"));
c("feed entries", feed.entries[0].project === "habits-2" &&
  feed.entries[1].project === "habit-journal" &&
  feed.entries[0].tags.includes("app") && feed.entries[1].tags.includes("app"));

console.log(fails ? fails + " FAILURES" : "ALL PASS");
process.exit(fails ? 1 : 0);
