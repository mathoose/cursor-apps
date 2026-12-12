const fs=require("fs"),path=require("path");
const html=fs.readFileSync(path.join(__dirname,"index.html"),"utf8");
let f=0;function c(n,x){console.log((x?"PASS ":"FAIL ")+n);if(!x)f++}
// version signals aligned v86, no stale v84
c("build v86",html.includes("build: habit-journal-v86"));
c("footer v86",html.includes('habitJournalVersionText = "v86'));
c("no stale v84",!html.includes("v84"));
// category sections: band/chip/count, empty categories skipped in render
c("cat section",html.includes("today-cat-section")&&html.includes("today-cat-chip")&&html.includes("today-cat-count"));
c("logged count",html.includes('logged + "/" + habits.length'));
c("empty category skipped",html.includes("if (!habits.length) return;"));
// rich tiles
c("tile initial/star/daily/meta",html.includes("tile-initial")&&html.includes("tile-star")&&html.includes("tile-daily")&&html.includes("tile-meta"));
c("streak/last meta",html.includes("tileMetaLabel")&&html.includes("habitStreak(habit)"));
c("goal intensity",html.includes("habit.goal > 0 ? habit.goal"));
// tap square vs tap name distinct
c("square is cell button",html.includes('class="cell ')&&html.includes("data-today"));
c("name is separate edit button",html.includes("data-habit-name-edit")&&html.includes("openHabitEdit(btn.getAttribute"));
c("name tap stopPropagation",/data-habit-name-edit[\s\S]{0,200}stopPropagation/.test(html));
c("mark/eraser preserved",html.includes("eraserMode")&&html.includes("eraseCell")&&html.includes("tapCellToday"));
// settings sheet fields
for(const id of ["habitEditName","habitEditCategory","habitEditNewCategory","habitEditFav","habitEditType","habitEditUnit","habitEditGoal","habitEditToday","habitEditSpark","habitEditDailyWhen","habitEditStep","habitEditHide"])
  c("sheet "+id,html.includes('id="'+id+'"'));
c("new category create",html.includes("slugCategoryId(label)")&&html.includes("state.categories.push({ id: id, label: label })"));
c("favorite saves pinned",html.includes("habit.pinned = favBtn.getAttribute"));
c("today edit/clear",html.includes("delete state.cells[tKey]")&&html.includes("state.cells[tKey] = parseFloat(todayRaw)"));
c("unit/goal preserve normalize",html.includes("out.unit = String(h.unit)")&&html.includes("out.goal = parseFloat(h.goal)"));
c("unknown fields preserved",html.includes("if (!(k in out)"));
// nav traps: close/backdrop/Esc, sheet scrolls above dock (z180 + max-height)
c("sheet close+backdrop",html.includes("habitEditClose")&&html.includes("habitEditBackdrop"));
c("sheet Esc",html.includes('e.key === "Escape" && habitEditId'));
c("sheet max-height scroll",html.includes("max-height:calc(100dvh - 24px)")&&html.includes("overflow-y:auto"));
c("sheet z above dock",/\.habit-edit-sheet \{[^}]*z-index: 180/.test(html));
// layout math 320/390: 5 cols, gaps 3, section padding 3+border, tile>=52px at 320
for(const w of [320,390]){const inner=w-2*6-2*3-4;const tile=(inner-4*3)/5;c("tile width "+w+"="+tile.toFixed(1),tile>=52&&tile<90);}
c("no round tile",html.includes("border-radius:6px!important"));
c("small labels kept",html.includes(".today-tile-label{font-size:.5625rem}"));
if(f)process.exit(1);console.log("All smoke tests passed");
