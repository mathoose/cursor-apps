// Smoke test — run before shipping: node coffee-drinks-map/smoke-test.js
const fs=require("fs"),path=require("path"),dir=__dirname;
const app=fs.readFileSync(path.join(dir,"app.js"),"utf8");
const html=fs.readFileSync(path.join(dir,"index.html"),"utf8");
let fails=0;function check(n,ok){console.log((ok?"PASS ":"FAIL ")+n);if(!ok)fails++;}
check("app.js parses",(()=>{try{new Function(app);return true}catch(e){console.log(e.message);return false}})());
check("happy hour now chip",html.includes('data-home-filter="hhnow"')&&html.includes("Happy hour now"));
check("hhnow filter wired",app.includes("homeSel.hhnow"));
check("hhNow uses schedule+clock",app.includes("function hhNow"));
check("detail close exists",/detail-close|closeDetail|sheet-close/.test(app+html));
check("index references app.js",/app\.js\?v=\d+/.test(html));
check("v75 pin press keeps number (stable homeNumByKey)",app.includes("homeNumByKey")&&app.includes("homeNum(p,i)")&&app.includes("homeNum(p, i)"));
check("v75 Refresh to map label + stale dot",html.includes("Refresh to map")&&app.includes("Refresh to map •")&&!app.includes("Update to map"));
check("v75 refresh renumbers map set, pin press does not",app.includes("mapBase")&&app.includes("homeTopKey = ''; homeMapStale = false"));
check("v77 version",html.includes("v77")&&html.includes("app.js?v=77")&&html.includes("styles.css?v=77"));
check("v77 hoods independent (no picker aliases)",!app.includes("'Society Hill': 'Old City'")&&!app.includes("\"Penn's Landing\": 'Old City'")&&app.includes("function placeInHood")&&app.includes("hoodMembershipCounts"));
check("v77 review bubbles+pencil, no URL fields",app.includes("link-bubble is-none")&&app.includes("data-link-edit")&&!app.includes("review-link-fields"));
check("v77 sticky favorite+next visible",html.includes("review-sticky")&&html.includes('id="review-fav"')&&app.includes("syncReviewFav"));
check("v77 review pin + desc line",app.includes("review-pin")&&app.includes("review-desc"));
if(fails){console.error(fails+" failed");process.exit(1)}console.log("All smoke tests passed");
