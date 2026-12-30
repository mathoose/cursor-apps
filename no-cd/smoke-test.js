// Smoke test — node no-cd/smoke-test.js
const fs = require("fs"), path = require("path"), dir = __dirname;
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
const css = fs.readFileSync(path.join(dir, "styles.css"), "utf8");
const app = require(path.join(dir, "app.js"));
let fails = 0;
function check(n, ok) { console.log((ok ? "PASS " : "FAIL ") + n); if (!ok) fails++; }

// boot / chrome
check("boot fallback + reload", html.includes("bootFallback") && html.includes("Reload"));
check("back-to-main + shell + backup", html.includes("data-apps-home") && html.includes("../apps-shell.js") && html.includes("../apps-backup.js"));
check("version footer same row host for Export bubble", html.includes("app-version-footer") && html.includes("NO-CD v2"));
check("cache-bust v2", html.includes("app.js?v=2") && html.includes("styles.css?v=2"));
check("tabs Log/Journal/Frequency", ["log", "journal", "frequency"].every(v => html.includes('data-view="' + v + '"')));
check("big Wanted/Did buttons", html.includes('id="logWanted"') && html.includes('id="logDid"') && html.includes("Wanted to") && html.includes("Did it"));
check("no emoji icons in html", !/[\u{1F300}-\u{1FAFF}]/u.test(html));
check("desktop multi-column + phone padding clearance", css.includes("@media (min-width:900px)") && css.includes("padding:8px 8px 84px"));
check("no round-bubble chips (radius <=8)", !/border-radius:(1[0-9]|[2-9][0-9])px|border-radius:50%/.test(css.replace(/\.swatch[^}]*}/, "")));

// state defaults / sanitize
const s0 = app.defaultState();
check("default behavior Head picking", s0.behaviors.length === 1 && s0.behaviors[0].name === "Head picking" && s0.selectedBehaviorId === s0.behaviors[0].id);
check("corrupt state sanitizes", app.sanitize(null).behaviors.length === 1 && app.sanitize("junk").entries.length === 0);
check("feeling clamps + kind coerces", (() => { const s = app.sanitize({ behaviors: s0.behaviors, entries: [{ id: "a", behaviorId: s0.behaviors[0].id, kind: "x", ts: 1, feeling: 250, note: "n" }] }); return s.entries[0].feeling === 100 && s.entries[0].kind === "wanted"; })());

// log urge + did, slider/notes persist via export/import round-trip
const now = new Date(); now.setHours(12,0,0,0); const nowMs = now.getTime(), bid = s0.behaviors[0].id;
const state = app.sanitize({ behaviors: [...s0.behaviors, { id: "b2", name: "Nails", color: "#b34a2e", archived: true }],
  selectedBehaviorId: bid, undo: [{ entry: { id: "u1", behaviorId: bid, kind: "did", ts: nowMs, feeling: 10, note: "undone" }, index: 0 }],
  entries: [
    { id: "e1", behaviorId: bid, kind: "wanted", ts: nowMs - 3600000, feeling: 72, note: "in car, waited it out" },
    { id: "e2", behaviorId: bid, kind: "did", ts: nowMs - 7200000, feeling: 25, note: "desk" },
    { id: "e3", behaviorId: bid, kind: "wanted", ts: nowMs - 3 * 86400000, feeling: null, note: "" },
  ] });
const round = app.sanitize(JSON.parse(JSON.stringify({ app: "no-cd", data: state })).data);
check("export/import round-trip entries+notes+feelings", round.entries.length === 3 && round.entries[0].note === "in car, waited it out" && round.entries[0].feeling === 72 && round.entries[2].feeling === null);
check("round-trip behaviors incl archived + undo", round.behaviors.length === 2 && round.behaviors[1].archived === true && round.undo.length === 1);

// counts + frequency
const c = app.countsFor(state.entries, bid, nowMs);
check("counts today/week", c.todayWanted === 1 && c.todayDid === 1 && c.weekWanted === 2 && c.weekDid === 1);
const f14 = app.frequencyData(state.entries, 14, nowMs), f30 = app.frequencyData(state.entries, 30, nowMs);
check("frequency 14/30 buckets", f14.length === 14 && f30.length === 30);
check("frequency stacks wanted+did today", f14[13].wanted === 1 && f14[13].did === 1 && f14[10].wanted === 1);
check("frequency empty = zeros", app.frequencyData([], 14, nowMs).every(d => d.wanted + d.did === 0));

// wiring present in source (rendered-DOM unavailable in node; logic above is real)
const src = fs.readFileSync(path.join(dir, "app.js"), "utf8");
check("log persists before detail (autosave)", src.indexOf("state.entries.push(entry); save();") > -1);
check("slider+note autosave on input", src.includes('addEventListener("input"') && src.includes("entry.feeling = Number(feel.value); save();") && src.includes("entry.note = note.value; save();"));
check("journal edit/delete+undo wired", src.includes("deleteEntry") && src.includes("undoDelete") && src.includes("editWhen") && src.includes("data-kind"));
check("frequency tap day -> journal", src.includes('class="day-bar"') && src.includes("filterDay = t.dataset.day"));
check("behaviors add/rename/archive/color", src.includes("addBehaviorForm") && src.includes("data-rename") && src.includes("data-archive") && src.includes("data-color"));
check("export/import wired", src.includes("no-cd-export.json") && src.includes("importFile"));
check("storage key versioned", app.STORAGE_KEY === "no-cd-v1");
// v2 faces + feeling tags
check("faces grow toward their side", app.faceScales(0).sad > app.faceScales(0).happy && app.faceScales(100).happy > app.faceScales(100).sad && Math.abs(app.faceScales(50).sad - app.faceScales(50).happy) < 0.001);
check("face svg + scale wiring, no emoji", src.includes("faceSVG") && src.includes("SadFace") && src.includes("HappyFace") && src.includes("paintFaces") && css.includes(".feel-row .face"));
check("tag row above slider with + add", src.indexOf("feel-tags") > -1 && src.indexOf("feel-tags") < src.indexOf("feel-row") && src.includes("AddFeelBtn") && src.includes("New feeling"));
check("tags clean/dedupe/cap", JSON.stringify(app.cleanTags([" Anxious ", "anxious", "hungry", "", "  "])) === JSON.stringify(["Anxious", "hungry"]));
check("today feelings become quick tags, old days do not", (() => { const t = app.todayTags([
  { ts: nowMs - 1000, tags: ["Tired"] }, { ts: nowMs - 2000, tags: ["Anxious", "tired"] },
  { ts: nowMs - 86400000, tags: ["YesterdayOnly"] }], nowMs);
  return JSON.stringify(t) === JSON.stringify(["Tired", "Anxious"]); })());
check("tags round-trip export/import + legacy entries get []", (() => { const s = app.sanitize({ behaviors: s0.behaviors, entries: [
  { id: "t1", behaviorId: bid, kind: "wanted", ts: nowMs, feeling: 40, note: "", tags: ["Anxious", "Hungry"] },
  { id: "t2", behaviorId: bid, kind: "did", ts: nowMs, feeling: 40, note: "" }] });
  const r = app.sanitize(JSON.parse(JSON.stringify(s)));
  return JSON.stringify(r.entries[0].tags) === JSON.stringify(["Anxious", "Hungry"]) && JSON.stringify(r.entries[1].tags) === "[]"; })());
check("default quick feelings anxious/hungry", JSON.stringify(app.DEFAULT_FEELINGS) === JSON.stringify(["Anxious", "Hungry"]));
check("entry rows show tags", src.includes("entry-tags") && css.includes(".entry-tags"));

if (fails) { console.error(fails + " failed"); process.exit(1); }
console.log("All smoke tests passed");
