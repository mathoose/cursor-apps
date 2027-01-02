// v77 functional test: hood independence + review link bubbles/pencil.
// Extracts the real functions from app.js and runs them on the live catalogs.
const fs=require("fs"),path=require("path"),dir=__dirname;
const app=fs.readFileSync(path.join(dir,"app.js"),"utf8");
const html=fs.readFileSync(path.join(dir,"index.html"),"utf8");
let fails=0;function check(n,ok){console.log((ok?"PASS ":"FAIL ")+n);if(!ok)fails++;}
function seg(start,end){const a=app.indexOf(start),b=app.indexOf(end,a);if(a<0||b<0)throw new Error("segment "+start);return app.slice(a,b);}

// --- hood membership on real data ---
const hoodPolys=JSON.parse(fs.readFileSync(path.join(dir,"neighborhoods.json"),"utf8")).neighborhoods;
const hasCoords=p=>typeof p.lat==="number"&&typeof p.lng==="number";
const code=seg("var NEIGHBORHOOD_ALIASES","var HERE_ICON")
  +seg("function canonicalNeighborhood","function escapeHtml")
  +seg("function pointInRing","function hoodAt");
eval(code);
check("aliases: no Society Hill/Penn's Landing/Passyunk Square/WSW folding",
  !NEIGHBORHOOD_ALIASES["Society Hill"]&&!NEIGHBORHOOD_ALIASES["Penn's Landing"]&&
  !NEIGHBORHOOD_ALIASES["Passyunk Square"]&&!NEIGHBORHOOD_ALIASES["Washington Square West"]);
const places={};
for(const fn of["drinks.json","coffee.json","food.json"])
  for(const r of JSON.parse(fs.readFileSync(path.join(dir,fn),"utf8"))){
    const k=r.name.toLowerCase().replace(/[^a-z0-9]/g,"");
    if(!places[k])places[k]={...r};
    if(r.review!=="pending")places[k]._listed=true;
  }
const listed=Object.values(places).filter(p=>p._listed);
const counts=hoodMembershipCounts(listed);
console.log("counts Old City/Society Hill/Penn's Landing/East Passyunk/Passyunk Square/WSW:",
  counts["Old City"],counts["Society Hill"],counts["Penn's Landing"],counts["East Passyunk"],counts["Passyunk Square"],counts["Washington Square West"]);
check("three hoods independent counts, none zero, not all equal",
  counts["Old City"]>0&&counts["Society Hill"]>0&&counts["Penn's Landing"]>0&&
  !(counts["Old City"]===counts["Society Hill"]&&counts["Society Hill"]===counts["Penn's Landing"]));
check("East Passyunk != Passyunk Square counts",counts["East Passyunk"]!==counts["Passyunk Square"]);
for(const hood of["Old City","Society Hill","Penn's Landing"]){
  const sel=listed.filter(p=>placeInHood(p,hood));
  check("filter "+hood+" alone = its count ("+sel.length+")",sel.length===counts[hood]);
}
const soc=listed.find(p=>placeInHood(p,"Society Hill")&&p.neighborhood==="Old City");
check("Society Hill ring place labeled Old City filters as Society Hill only",
  !!soc&&!placeInHood(soc,"Old City")&&!placeInHood(soc,"Penn's Landing"));
check("toggle key is own name (no canonical folding)",
  app.includes("var key = String(name || '').trim();")&&!app.includes("homeHoods[canonicalNeighborhood(h.name)]"));
check("picker counts by membership",app.includes("var counts = hoodMembershipCounts(allPlaces);"));

// --- review link bubbles + pencil edit saves/un-grays ---
let personal={};
const personalOf=()=>personal;
eval(seg("var REVIEW_LINKS","function proposedHappyHour"));
const p={name:"Bar Bombon",website:"https://barbombon.com/",instagram:"https://www.instagram.com/barbombon/",facebook:"",tiktok:""};
check("missing TikTok link is empty (grayed bubble)",linkValue(p,"tiktok")==="");
personal={links:{tiktok:"https://www.tiktok.com/@barbombon"}}; // what pencil Save writes via savePersonal
applyPersonalPlace(p);
check("pencil edit saves + un-grays (linkValue + place field)",
  linkValue(p,"tiktok").includes("tiktok.com")&&p.tiktok.includes("tiktok.com"));
check("bubbles labeled, grayed when none, no full-URL fields upfront",
  app.includes('class="link-bubble is-none"')&&app.includes('class="link-bubble"')&&
  !app.includes("review-link-fields")&&app.includes("data-link-edit"));
check("pencil editor only on demand + Save",app.includes("reviewLinkEdit ?")&&app.includes("data-link-save"));
check("link edit persists personal.links (export/import via localStorage backup)",
  app.includes("savePersonal(current, { links: links })")&&app.includes("PERSONAL_KEY = 'coffee-drinks-personal-v1'"));
check("description line from catalog fields only",app.includes("var descLine = [cuisineLabel(p), descText]"));
check("map pin is a real pin marker",app.includes("review-pin")&&app.includes("L.marker([p.lat, p.lng], { icon: icon"));
check("sticky bar has Add favorite + Prev/count/Next in HTML",
  html.includes('class="review-sticky"')&&html.includes('id="review-fav"')&&
  html.includes("☆ Add favorite")&&html.includes('id="review-next"')&&html.includes('id="review-count"'));
check("favorite syncs in sticky bar",app.includes("function syncReviewFav")&&app.includes("syncReviewFav(p);"));
if(fails){console.error(fails+" failed");process.exit(1)}console.log("All hood/review tests passed");
