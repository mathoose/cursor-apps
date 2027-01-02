// v78: area picker in rail + name directory + arrange by neighborhood.
const fs=require("fs"),path=require("path"),dir=__dirname;
const app=fs.readFileSync(path.join(dir,"app.js"),"utf8");
const html=fs.readFileSync(path.join(dir,"index.html"),"utf8");
const css=fs.readFileSync(path.join(dir,"styles.css"),"utf8");
let fails=0;function check(n,ok){console.log((ok?"PASS ":"FAIL ")+n);if(!ok)fails++;}
function seg(a,b){const i=app.indexOf(a),j=app.indexOf(b,i);if(i<0||j<0)throw new Error(a);return app.slice(i,j);}
// real catalog, merged like hood-review-test
const hoodPolys=JSON.parse(fs.readFileSync(path.join(dir,"neighborhoods.json"),"utf8")).neighborhoods;
const hasCoords=p=>typeof p.lat==="number"&&typeof p.lng==="number";
eval(seg("var NEIGHBORHOOD_ALIASES","var HERE_ICON")+seg("function canonicalNeighborhood","function escapeHtml")+seg("function pointInRing","function hoodAt"));
eval(seg("function directoryMatches","function dirRowHtml"));
const places={};
for(const fn of["drinks.json","coffee.json","food.json"])
  for(const r of JSON.parse(fs.readFileSync(path.join(dir,fn),"utf8"))){
    const k=r.name.toLowerCase().replace(/[^a-z0-9]/g,"");
    if(!places[k])places[k]={...r};
    if(r.review!=="pending")places[k]._listed=true;
  }
const listed=Object.values(places).filter(p=>p._listed);
// directory: substring anywhere, alphabetical, narrows
const la=directoryMatches(listed,"La");
const laNames=la.map(p=>p.name);
check('"La" shows La Chinesca',laNames.includes("La Chinesca"));
check('"La" shows Black Turtle Coffee (substring, not prefix)',laNames.includes("Black Turtle Coffee"));
check('"La" still alphabetical',JSON.stringify(laNames)===JSON.stringify([...laNames].sort((a,b)=>a.localeCompare(b))));
check("Black Turtle before La Chinesca",laNames.indexOf("Black Turtle Coffee")<laNames.indexOf("La Chinesca"));
check("empty query = whole directory A-Z",directoryMatches(listed,"").length===listed.length);
check("longer query narrows",directoryMatches(listed,"black turtle").length<la.length);
check("no match = empty",directoryMatches(listed,"zzzzqq").length===0);
// arrange: physical membership, ignores open-now (closed places included), grouped A-Z
const groups=arrangePlacesByHood(listed,["Society Hill","Old City"]);
check("arrange groups sorted by hood",groups[0].hood==="Old City"&&groups[1].hood==="Society Hill");
const counts=hoodMembershipCounts(listed);
check("arrange Old City = membership count",groups[0].places.length===counts["Old City"]);
check("arrange Society Hill = membership count (independent)",groups[1].places.length===counts["Society Hill"]);
check("arrange places A-Z within hood",JSON.stringify(groups[0].places.map(p=>p.name))===JSON.stringify(groups[0].places.map(p=>p.name).sort((a,b)=>a.localeCompare(b))));
// structural: area = picker map + even columns in panel, no chip cloud / open button
const areaPanel=html.slice(html.indexOf('data-guide-panel="area"'),html.indexOf('data-guide-panel="map"'));
check("area panel has picker map inline",areaPanel.includes('id="area-hood-map"'));
check("area panel has even columns container",areaPanel.includes('class="hood-cols" id="home-hoods"'));
check("area panel: no chip cloud, no fullscreen-open button",!areaPanel.includes("chip-row")&&!areaPanel.includes("guide-hood-open"));
check("columns equal width grid",css.includes(".hood-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))"));
check("desktop 3 columns",css.includes("@media(min-width:900px){.hood-cols{grid-template-columns:repeat(3,minmax(0,1fr))"));
check("320/360 no bleed (minmax 0, meta hides)",css.includes("@media(max-width:360px)")&&css.includes(".dir-meta{display:none}"));
check("solo-first via toggleHomeHood from columns",app.includes("toggleHomeHood(btn.getAttribute('data-home-hood'), false)"));
check("map+columns sync on toggle",app.includes("drawAreaHoodOutlines(); renderArrangeLists();")&&app.includes("buildHomeHoods(); syncHomeHoodSel();"));
check("area map init on rail step",app.includes("if (step === 'area') initAreaHoodPicker();"));
check("hood fav star in columns",app.includes('class="hood-row-fav')&&app.includes("data-hood-fav"));
// name directory view
const namePanel=html.slice(html.indexOf('data-guide-panel="name"'),html.indexOf('data-guide-panel="area"'));
check("name panel is directory view",namePanel.includes('id="name-directory"')&&namePanel.includes("data-dir-scope"));
check("directory default scope all",namePanel.includes('data-dir-scope="all" class="active"'));
check("favorites highlighted in rows",app.includes("dir-row' + (fav ? ' is-fav'")&&css.includes(".dir-row.is-fav{background:#fffbeb}"));
check("tap row opens place",app.includes("openDirectoryPlace(placeByPersonalKey"));
check("directory empty state + count",app.includes("No place matches")&&app.includes("$('dir-count')"));
// arrange toggle/list: only after selection
check("arrange toggle in picker views",(html.match(/data-arrange-toggle/g)||[]).length===2);
check("arrange list hidden until hood selected",app.includes("if (!arrangeByHood || !hoods.length) { box.hidden = true;"));
check("arrange ignores open/date filters (allPlaces, membership only)",app.includes("arrangePlacesByHood(allPlaces, hoods)"));
if(fails){console.error(fails+" failed");process.exit(1)}console.log("All dir/area tests passed");
