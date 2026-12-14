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
// --- strip render with 13 open (screenshot fixture) ---
const habits=Array.from({length:13},(_,i)=>({id:"h"+i,name:"Daily habit number "+i}));
let openList=habits;
const ui={ynExpanded:false,arranging:false};
const TODAY=new Date(2026,11,14);
const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");
const isoOf=()=>"2026-12-14", habitColor=()=>"#0aa", currentStreak=()=>7;
const flameLabel=s=>'<span class="yn-streak">🔥🔥 '+s+'d</span>';
const openYesNo=()=>openList;
const yesNoTileHtml=()=>'<article class="tile yesno-tile">FULL7</article>';
const yesNoTopHtml=eval(extract("yesNoTopHtml")+";yesNoTopHtml");
let html=yesNoTopHtml(habits);
assert.equal((html.match(/yn-strip-tile/g)||[]).length,13,"13 strip tiles");
assert(!html.includes("yn-open-row"),"no vertical list rows");
assert(html.includes("yn-strip-chip")&&html.includes(">Daily<")&&html.includes("13 open"),"minimal Daily header inline");
assert(!html.includes("<h3>Open daily</h3>"),"no big header block");
assert(html.includes("7d"),"7d expand inline right");
assert.equal((html.match(/data-act="yn-toggle"/g)||[]).length,13,"tap box per tile");
assert(html.includes("hold for N/A"),"hold hint");
assert(html.includes("🔥🔥 7d"),"streak fire small");
assert(!html.includes("disabled"),"boxes enabled normally");
// arrange mode must not inflate / log
ui.arranging=true; html=yesNoTopHtml(habits);
assert.equal((html.match(/disabled/g)||[]).length,13,"arrange disables boxes, no extra controls");
ui.arranging=false;
// resolved leave strip: fewer open -> fewer tiles; all cleared -> thin green bar
openList=habits.slice(0,2); html=yesNoTopHtml(habits);
assert.equal((html.match(/yn-strip-tile/g)||[]).length,2,"resolved leave strip");
openList=[]; html=yesNoTopHtml(habits);
assert(html.includes("yn-cleared")&&html.includes("All daily cleared"),"cleared thin bar");
assert(!html.includes("yn-strip"),"no strip when cleared");
// 7-days expand full card
ui.ynExpanded=true; html=yesNoTopHtml(habits);
assert(html.includes("FULL7")&&html.includes("collapse"),"expanded full 7-day card");
ui.ynExpanded=false;
// tap cycle + hold=N/A wiring preserved
assert(app.includes('act === "yn-toggle"'),"tap handler");
assert(app.includes("'[data-act=\"yn-toggle\"],[data-act=\"log-toggle\"]'"),"hold handler selector");
assert(app.includes("cur === NA_VALUE ? null : NA_VALUE"),"hold sets N/A");
// --- strip geometry: one square-tall row ---
assert(/\.yn-strip\{[^}]*display:flex[^}]*overflow-x:auto[^}]*overflow-y:hidden[^}]*scroll-snap-type:x/.test(css),"side-scroll snap row");
assert(/\.yn-strip-tile\{[^}]*flex:0 0 84px[^}]*width:84px[^}]*height:84px/.test(css),"84px square tiles");
assert(/\.yn-strip-name span\{font-size:11px/.test(css),"name 2-line readable");
assert(/\.yn-strip-box\{width:36px;height:36px/.test(css),"36px tap box");
assert(/\.yn-strip-head\{min-height:16px/.test(css),"minimal header");
// --- square-ish bento corners ---
assert(/\.bento \.tile\{border-radius:7px\}/.test(css),"bento cards 7px corners");
// --- mini y labels: spark max/mid ---
const formatNum=n=>String(Math.round(n*10)/10);
const sparkSvg=eval(extract("sparkSvg")+";sparkSvg");
let spark=sparkSvg([0,10,20,5],"#f00");
assert(spark.includes('y-lab y-max">20<'),"spark max label");
assert(spark.includes('y-lab y-mid">10<'),"spark mid label");
// pinned/custom mini: max%/mid% overlay, no gutter width loss
assert(app.includes('class="mini-chart-wrap"'),"mini chart wrap");
assert(app.includes('formatNum(yMax) + yUnit')&&app.includes('formatNum(yMax / 2) + yUnit'),"mini max/mid labels");
assert(app.includes('agg === "pct" ? "%" : ""'),"pct unit on labels");
assert(app.includes("var padL = mini ? 2 : 34;"),"no width loss gutter");
assert(/\.y-lab\{[^}]*position:absolute[^}]*font-size:8px[^}]*pointer-events:none/.test(css),"tiny overlay labels");
assert(idx.includes("habits-2-v17")&&idx.includes("styles.css?v=17")&&idx.includes("app.js?v=17"),"v17 aligned");
console.log("open-daily-strip ok");
