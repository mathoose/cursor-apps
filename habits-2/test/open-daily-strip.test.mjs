import {readFileSync} from "fs"; import assert from "assert";
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
const idx=readFileSync(new URL("../index.html",import.meta.url),"utf8");
function extract(name){
  const i=app.indexOf("function "+name+"("); assert(i>=0,name);
  let d=0,j=app.indexOf("{",i);
  for(let k=j;k<app.length;k++){ if(app[k]==="{")d++; if(app[k]==="}"&&--d===0) return app.slice(i,k+1); }
  throw new Error(name);
}
// --- v18 strip: Journal-identical square tiles, all daily incl logged/counters ---
const habits=Array.from({length:13},(_,i)=>({id:"h"+i,name:"Daily habit number "+i,type:i===12?"counter":"yesno",category:"fitness",reminder:i<2?"morning":"night"}));
const ui={ynExpanded:false,arranging:false,stripHiddenOpen:false};
const TODAY=new Date(2026,11,14);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const isoOf=()=>"2026-12-14", habitColor=()=>"#0aa", currentStreak=()=>7;
const flameLabel=s=>'<span class="yn-streak">🔥🔥 '+s+'d</span>';
const yesNoTileHtml=()=>'<article class="tile yesno-tile">FULL7</article>';
const orderedCategories=()=>[{id:"fitness"}];
let hiddenIds=new Set(), values={};
const isHiddenToday=id=>hiddenIds.has(id), isExcluded=()=>false;
const lookup=id=>values[id] ?? null;
const isNA=(h,v)=>v===-1, isHit=(h,v)=>h.type==="yesno"?v>=1:v>0;
const formatValue=(h,v)=>String(v);
const yesNoTopHtml=eval(extract("yesNoTopHtml")+";yesNoTopHtml");
values={h0:1,h1:0,h2:-1,h12:25};
let html=yesNoTopHtml(habits);
assert.equal((html.match(/yn-strip-tile/g)||[]).length,13,"13 strip tiles incl logged + counter");
assert(!html.includes("yn-open-row")&&!html.includes("yn-strip-box"),"no list rows / no small box-in-tile");
assert(html.includes("yn-strip-chip")&&html.includes(">Daily<")&&html.includes("logged · hold = N/A"),"Daily header logged + hold hint");
assert(!html.includes("<h3>Open daily</h3>"),"no big header block");
assert(html.includes("7d"),"7d expand inline right");
assert.equal((html.match(/data-act="yn-toggle"/g)||[]).length,12,"yes/no tap cells");
assert.equal((html.match(/data-act="qa-add"/g)||[]).length,1,"counter tap adds step");
assert.equal((html.match(/data-act="strip-hide"/g)||[]).length,13,"corner x hide per tile");
assert(html.includes("yn-tile-cell is-hit")&&html.includes("background:#0aa"),"hit tile category-color fill");
assert(html.includes("yn-tile-cell is-no")&&html.includes("✗"),"explicit no tile");
assert(html.includes("yn-tile-cell is-na")&&html.includes("–"),"N/A tile");
assert(html.includes(">25<"),"counter count in square");
assert(html.includes("🔥🔥 7d"),"streak inside tile");
assert(html.includes('class="yn-strip-name"'),"name below tile");
assert(!html.includes("disabled"),"cells enabled normally");
// hidden tray
hiddenIds=new Set(["h3","h4"]); html=yesNoTopHtml(habits);
assert.equal((html.match(/yn-strip-tile/g)||[]).length,11,"hidden leave strip");
assert(html.includes("Hidden 2"),"hidden chip");
ui.stripHiddenOpen=true; html=yesNoTopHtml(habits);
assert.equal((html.match(/data-act="strip-show"/g)||[]).length,2,"hidden tray restore chips");
ui.stripHiddenOpen=false; hiddenIds=new Set();
// arrange disables cells
ui.arranging=true; html=yesNoTopHtml(habits);
assert.equal((html.match(/disabled/g)||[]).length,13,"arrange disables cells");
ui.arranging=false;
// 7-days expand full card (yes/no subset)
ui.ynExpanded=true; html=yesNoTopHtml(habits);
assert(html.includes("FULL7")&&html.includes("collapse"),"expanded full 7-day card");
ui.ynExpanded=false;
// hold=N/A wiring preserved for strip cells
assert(app.includes('act === "yn-toggle"'),"tap handler");
assert(app.includes('.yn-tile-cell')&&app.includes('[data-act="yn-toggle"],[data-act="log-toggle"],.yn-tile-cell'),"hold selector includes strip cell");
assert(app.includes("cur === NA_VALUE ? null : NA_VALUE"),"hold sets N/A");
assert(app.includes('act === "strip-hide"')&&app.includes('act === "strip-show"'),"hide/show handlers");
// --- strip geometry: 1/6 width square cell, name below ---
assert(/\.yn-strip\{[^}]*display:flex[^}]*overflow-x:auto[^}]*overflow-y:hidden[^}]*scroll-snap-type:x/.test(css),"side-scroll snap row");
assert(css.includes(".yn-strip-tile{flex:0 0 calc((100% - 15px)/6)"),"tile 1/6 width like Journal");
assert(/\.yn-tile-cell\{[^}]*aspect-ratio:1/.test(css),"square cell");
assert(/\.yn-strip-name span\{[^}]*font-size:9px/.test(css),"name 2-line below");
assert(/\.yn-tile-hide\{[^}]*position:absolute;top:-4px;right:-4px/.test(css),"corner hide");
assert(/\.bento \.tile\{border-radius:7px\}/.test(css),"bento cards 7px corners");
// --- y gutter: spark max/mid in gutter, points offset ---
const formatNum=n=>String(Math.round(n*10)/10);
const sparkSvg=eval(extract("sparkSvg")+";sparkSvg");
let spark=sparkSvg([0,10,20,5],"#f00");
assert(spark.includes('viewBox="0 0 130 28"'),"spark widened for gutter");
assert(spark.includes('class="y-gut" x="27"')&&spark.includes(">20<"),"spark max label in gutter");
assert(spark.includes(">10<"),"spark mid label in gutter");
assert(!spark.includes("y-lab"),"no overlay y labels on spark");
assert(app.includes("var padL = mini ? 30 : 38;"),"mini/expanded y gutter padL");
assert(app.includes("var padL = mini ? 30 : 34;"),"scatter y gutter padL");
assert(app.includes('class="y-gut" x="\' + (padL - 3)'),"tick labels left of plot");
assert(!app.includes('class="y-lab'),"no overlay y labels anywhere");
assert(app.includes("Group colors")&&app.includes("data-group-color")&&app.includes("data-group-hex"),"builder group color pickers");
assert(app.includes("function sanitizeGroupColors")&&app.includes("groupColors: sanitizeGroupColors(store.groupColors)"),"group colors persist");
assert(app.includes("sanitizeGroupColors(store.groupColors)[h.category]"),"group color is series default");
assert(idx.includes("habits-2-v20")&&idx.includes("styles.css?v=20")&&idx.includes("app.js?v=20"),"v20 aligned");
assert(css.includes("button,.yn-tile,.yn-tile-cell,.daily-strip,.check-btn{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}"),"v20 hold no iOS selection");
assert(css.includes('input,textarea,select,[contenteditable="true"]{-webkit-user-select:text'),"v20 inputs exempt");
assert(app.includes('["contextmenu", "selectstart"]'),"v20 selectstart prevented");
assert((app.match(/removeAllRanges/g)||[]).length>=2,"v20 selection cleared on hold down+fire");
console.log("open-daily-strip v20 ok");

assert(idx.includes('id="bootFallback"')&&idx.includes('app.js?v=20" defer'),"boot fallback + deferred app");
assert(app.includes("tap clears N/A, any type"),"counter tap clears N/A");
assert(app.includes('data-act="prompt-hide-all">Hide all</button>')&&app.includes('data-act="prompt-close">Not now</button>'),"popup bottom split Hide all | Not now");
assert(app.includes('act === "prompt-hide-all"')&&app.includes("promptItems(ui.promptWhen).forEach"),"Hide all hides all remaining today");
assert(app.includes("per-item: popup stays with rest"),"per-item Hide stays open");
assert(css.includes(".prompt-actions{display:grid;grid-template-columns:1fr 1fr"),"prompt actions split row");
console.log("habits-2 v20 popup-hide ok");
