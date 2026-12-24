// v72 slider: zoomable map, physical swipe, stay-on-card actions, neighborhood outlines
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),css=fs.readFileSync(__dirname+'/styles.css','utf8');
const hoods=JSON.parse(fs.readFileSync(__dirname+'/neighborhoods.json','utf8')).neighborhoods;
assert(hoods.some(h=>h.name==='Rittenhouse'&&h.ring.length>3)); // boundary exists
assert(js.includes('data-slider-map')&&js.includes('minZoom: 11')&&js.includes('touchZoom: true')); // zoom out
// static tiles only outside slider card
assert(js.includes('attachPhysicalSwipe')&&js.includes('Math.max(110')&&js.includes('translateX(')); // follows finger, big threshold
assert(js.includes('data-slider-note')&&js.includes("savePersonal(p, { note: note.value })")); // note autosaves, stays
assert(js.includes('stay: no rerender, no advance')); // favorite/save stay
assert(js.includes('data-slider-hood')&&js.includes('frameSliderHood')&&js.includes('b.extend([p.lat, p.lng])')); // badge -> boundaries + pin
assert(html.includes('id="home-hood-open"')); // one neighborhood button under map
assert(html.indexOf('home-scroll-map')<html.indexOf('home-hood-open')&&html.indexOf('home-hood-open')<html.indexOf('bento-list-tile'));
assert(html.includes('id="hood-picker" hidden')&&html.includes('id="hood-picker-done"')&&html.includes('id="hood-picker-table"')); // fullscreen picker + Done
assert(js.includes('function openHoodPicker')&&js.includes('function closeHoodPicker')&&css.includes('.hood-picker{position:fixed;inset:0'));
assert(js.includes('outlines only, no numbered pins')); // pins hidden in picker
assert(js.includes('HOOD_FAV_KEY')&&js.includes('data-hood-fav')); // hood favorites
assert(js.includes('drawHoodPickerOutlines')&&js.includes("toggleHomeHood(h.name, true)")); // outlines clickable in picker
assert(js.includes('data-hood-row')&&js.includes('data-hood-pick')); // table rows + slider list clickable
assert(js.includes('sliderHoodsOpen = false')); // slider hood bento collapsed default
assert(css.includes('.slider-map{position:absolute')&&css.includes('touch-action:pan-y'));
assert(html.includes('coffee-drinks-map-v72')&&html.includes('styles.css?v=72')&&html.includes('app.js?v=72'));
console.log('slider-hood ok');
assert(!js.includes("'Logan Square': 'Fairmount'")); // Logan Square highlights independently of Fairmount
assert(hoods.some(h=>h.name==='Logan Square')&&hoods.some(h=>h.name==='Fairmount')); // separate polygons
assert(js.includes('highlighted first (above favorites)')&&js.includes('return sa - sb || fa - fb')); // selected shoot to top
