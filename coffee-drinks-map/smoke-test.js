// Smoke test — run before shipping: node coffee-drinks-map/smoke-test.js
const fs=require("fs"),path=require("path"),dir=__dirname;
const app=fs.readFileSync(path.join(dir,"app.js"),"utf8");
const html=fs.readFileSync(path.join(dir,"index.html"),"utf8");
let fails=0;function check(n,ok){console.log((ok?"PASS ":"FAIL ")+n);if(!ok)fails++;}
check("app.js parses",(()=>{try{new Function(app);return true}catch(e){console.log(e.message);return false}})());
check("happy hour now chip",html.includes('data-home-filter="hhnow"')&&html.includes("Happy hour now"));
check("hhnow filter wired",app.includes("homeFilter === 'hhnow') return hhNow(p)"));
check("hhNow uses schedule+clock",app.includes("function hhNow"));
check("detail close exists",/detail-close|closeDetail|sheet-close/.test(app+html));
check("index references app.js",/app\.js\?v=\d+/.test(html));
if(fails){console.error(fails+" failed");process.exit(1)}console.log("All smoke tests passed");

/* ---- v59 slider: happy-hour-now row, near-visited, expanded card ---- */
const css=fs.readFileSync(path.join(dir,"styles.css"),"utf8");
check("v60 build + cache busts",html.includes("coffee-drinks-map-v60")&&html.includes("app.js?v=50")&&html.includes("styles.css?v=44")&&app.includes("coffee-drinks-map v60"));
check("search includes unconfirmed pending, not skips",app.includes("function searchPlaces()")&&app.includes("search ? searchPlaces() : allPlaces")&&app.includes("if (!search && !hasCoords(p)) return false")&&app.includes("decision === 'skip'")&&app.includes("Not confirmed")&&html.includes('id="detail-review"')&&html.includes('data-detail-decision="add"'));
const drinks=JSON.parse(fs.readFileSync(path.join(dir,"drinks.json"),"utf8"));
const sacred=drinks.find(d=>d.id==="sacred-vice-brewing");
check("Sacred Vice pending with TikTok source",!!sacred&&sacred.review==="pending"&&sacred.tiktok==="https://www.tiktok.com/@jazzmmena/photo/7704716834494319903"&&sacred.neighborhood==="Kensington"&&sacred.reviewId==="sacred-vice-brewing@39.9788,-75.1357");
check("localStorage keys preserved",["coffee-drinks-review-v1","coffee-drinks-personal-v1","coffee-drinks-marks-v1","coffee-drinks-slider-v1"].every(k=>app.includes(k)));
check("expanded sheet: near + comments + x close",html.includes('id="detail-near"')&&html.includes('id="detail-comments"')&&html.includes("✕ Close"));
check("sheet Esc + backdrop close",app.includes("e.key !== 'Escape'")&&app.includes("e.target.id === 'detail-overlay') closeDetail()"));
check("card press opens expanded (home/find/review/ranked)",
  (app.match(/nearPressKey = '';\s*\n?\s*openDetail\(p\)/g)||[]).length>=2 &&
  app.includes("openDetail(currentCard)") && app.includes("openDetail(place); return;"));
check("near row wired on all slider cards",(app.match(/data-near-key/g)||[]).length>=4 && (app.match(/handleNearPress\(/g)||[]).length>=4);
check("hh-now row on home/find + eat + review cards",(app.match(/hhNowRowHtml\(p\) \+ nearRowHtml\(p\)/g)||[]).length===3);
check("big hh card suppressed while hh on",(app.match(/hasSchedule\(p\) && !hhNow\(p\)/g)||[]).length===3);
check("map drag pans only, never flips/opens",
  app.includes("e.target.closest('#review-map, input, textarea, button, a, select')") &&
  app.includes("if (e.target.closest('#review-map')) return;") &&
  /detailMap = L\.map\(el, \{[^}]*dragging: true/.test(app));
check("swipe click does not open next card",app.includes("Date.now() - homeSwipeAt > 400")&&app.includes("Date.now() - reviewSwipeAt > 400"));
check("reviewed (add/skip) stay out of review pool",app.includes("if (decision === 'add' || decision === 'skip') return false;"));
check("Prev/Next bars present",html.includes('id="home-slider-prev"')&&html.includes('id="review-next"')&&html.includes('id="find-slider-next"'));
check("empty states present",app.includes("Nothing matches those filters.")&&app.includes("Nothing left in this pile.")&&app.includes("No favorites yet."));
const v59css=css.slice(css.indexOf("v59 slider"));
check("v59 rows tight/square, no round bubbles",v59css.includes("white-space: nowrap")&&v59css.includes("border-radius: 4px")&&!v59css.includes("999px"));
check("320/390: ellipsis + narrow media query",v59css.includes("text-overflow: ellipsis")&&v59css.includes("@media (max-width: 390px)"));
check("sticky sheet head keeps Close reachable",v59css.includes("#detail-overlay .sheet-head")&&v59css.includes("position: sticky"));

/* Logic: extract the real helper block and run it with stubs. */
(function(){
  const start=app.indexOf("function hhMenuUrl"), end=app.indexOf("function renderHoursBlock");
  check("helper block extractable",start>0&&end>start);
  const opened=[];
  const A={name:"Alpha",lat:0,lng:0,keys:["a"]};
  const B={name:"Been Place",lat:0.001,lng:0,keys:["b"]};       /* ~111 m, been */
  const C={name:"Unknown Near",lat:0.0005,lng:0,keys:["c"]};    /* nearer, unknown */
  const D={name:"Far Fav",lat:0.02,lng:0,keys:["d"]};           /* ~2.2 km, fav */
  const stubs=`
    var catalogPlaces=${JSON.stringify([A,B,C,D])};
    var store={visits:[],ratings:{},fav:{d:{}}};
    function escapeHtml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");}
    function hhNow(p){return !!p._hh;}
    function hhToday(p){return p._hh?{start:"4:00 PM",end:"6:00 PM"}:null;}
    function parseTime(t){var m=String(t).match(/(\\d+):(\\d+)\\s*(AM|PM)/);var h=+m[1];if(m[3]==="PM"&&h!==12)h+=12;return h*60+ +m[2];}
    function fmtClock(m){var h=Math.floor(m/60);return (h%12||12)+(m%60?":"+String(m%60).padStart(2,"0"):"")+" "+(h>=12?"PM":"AM");}
    function linkValue(p,k){return k==="menu"?(p.hh_menu||p.menu||""):k==="happyHour"?(p.happyHourUrl||""):"";}
    function hasCoords(p){return typeof p.lat==="number"&&typeof p.lng==="number";}
    function personalKey(p){return p.keys[0];}
    function reviewIdOf(p){return p.keys[0];}
    function loadPersonal(){return {a:{been:true,note:"self note"},b:{been:true,beenAt:"2026-12-01",note:"great patio"}};}
    function loadReview(){return {};}
    function personalOf(p){return loadPersonal()[p.keys[0]]||{};}
    function isMarked(p,b){return !!(store[b]&&p.keys.some(k=>store[b][k]));}
    function metersBetween(x,y){return Math.hypot(x.lat-y.lat,x.lng-y.lng)*111320;}
    function rankOf(p){return isMarked(p,"fav")?2:0;}
    function visitsFor(p){return p.keys[0]==="b"?[{at:"2026-12-01T18:00:00",note:"loved the spritz"}]:[];}
    function getRating(p){return 0;}
    function reviewDecision(p){return "";}
    function starsText(n){return "★".repeat(n);}
    function fmtWhen(iso){return String(iso).slice(0,10);}
    function formatBeenDate(iso){return String(iso);}
    function $(id){return null;}
    var opened=${"[]"};
    function openDetail(p){opened.push(p.name);}
  `;
  const api=new Function(stubs+app.slice(start,end)+
    ";return {hhNowRowHtml,nearVisited,nearRowHtml,handleNearPress,detailCommentsHtml,opened,catalogPlaces};")();
  const [a,b]=api.catalogPlaces;
  const onRow=api.hhNowRowHtml(Object.assign({},a,{_hh:true,hh_menu:"https://example.com/menu"}));
  check("hh-now row: one row, time + existing menu link",onRow.includes("Happy hour now · 4 PM–6 PM")&&onRow.includes('href="https://example.com/menu"')&&onRow.includes("menu ↗"));
  check("hh-now row hidden when not on",api.hhNowRowHtml(Object.assign({},a,{hh_menu:"https://example.com/menu"}))==="");
  check("hh-now row invents no menu link",!api.hhNowRowHtml(Object.assign({},a,{_hh:true})).includes("<a "));
  const near=api.nearVisited(a);
  check("near = nearest known within 0.5mi, self+unknown+far excluded",!!near&&near.place.name==="Been Place"&&near.meters<805);
  check("near row says Near <name> with distance/why",api.nearRowHtml(a).includes("Near <b>Been Place</b>")&&api.nearRowHtml(a).includes("been there"));
  check("no near row when nothing known nearby",api.nearRowHtml({name:"Solo",lat:1,lng:1,keys:["z"]})==="");
  api.handleNearPress(a,b); api.handleNearPress(a,b); api.handleNearPress(a,b);
  check("near two-press: 1st this card, 2nd nearby card, then resets",api.opened.join(",")==="Alpha,Been Place,Alpha");
  const comments=api.detailCommentsHtml(b);
  check("expanded shows previous note + visit note + been",comments.includes("great patio")&&comments.includes("loved the spritz")&&comments.includes("Been"));
  check("expanded empty-notes state",api.detailCommentsHtml({name:"New",keys:["n"]}).includes("No previous notes yet"));
})();
if(fails){console.error(fails+" failed (v59)");process.exit(1)}console.log("All v59 slider tests passed");
