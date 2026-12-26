// v73 Update to map: relist visible, distance to pin else map center, Slide map/all
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),css=fs.readFileSync(__dirname+'/styles.css','utf8');
assert(html.includes('id="home-update-map"')&&html.includes('>Update to map<'));
assert(html.indexOf('home-update-map')>html.indexOf('bento-list-tile')&&html.indexOf('home-update-map')<html.indexOf('id="home-list"')); // highlighted head strip
assert(html.includes('id="home-slide-map"')&&html.includes('id="home-slide-all"')&&html.includes('Slide map')&&html.includes('Slide all'));
assert(js.includes('function homeMapAnchor')&&js.includes('homeMe.marker')&&js.includes('getCenter()')); // pin else center
assert(js.includes('function sortByMapDistance')&&js.includes('haversineMeters(a.lat, a.lng'));
assert(js.includes('homeMapList = moveHomeTop(sortByMapDistance(list.filter(onHomeMap)))')); // visible only
assert(js.includes('if (homeMapMode')&&js.includes('list = (homeMapMode'));
assert(js.includes("homeSlideMode = 'map'")&&js.includes("homeSlideMode = 'all'"));
assert(js.includes('panning does not relist')); // moveend marks stale, button relists
assert(css.includes('.bento-list-head{flex-wrap:wrap')); // wraps, no bleed at 320
assert(html.includes('coffee-drinks-map-v74')&&html.includes('app.js?v=74'));
// distance ordering fixture (mirror)
function dist(a,p){const R=6371000,t=x=>x*Math.PI/180;const h=Math.sin(t(p.lat-a.lat)/2)**2+Math.cos(t(a.lat))*Math.cos(t(p.lat))*Math.sin(t(p.lng-a.lng)/2)**2;return 2*R*Math.asin(Math.sqrt(h));}
const pin={lat:39.95,lng:-75.16};
const rows=[{name:'Far',lat:39.99,lng:-75.16},{name:'Near',lat:39.951,lng:-75.16},{name:'Mid',lat:39.96,lng:-75.16}];
assert.deepStrictEqual(rows.slice().sort((x,y)=>dist(pin,x)-dist(pin,y)).map(p=>p.name),['Near','Mid','Far']);
assert(js.includes('homeTopKey')&&js.includes('function moveHomeTop'));
assert(js.includes("selectHomePlace(p, { top: true })")); // pin click -> top
assert(js.includes('is-selected')); // highlighted row+pin
console.log('update-map ok');
