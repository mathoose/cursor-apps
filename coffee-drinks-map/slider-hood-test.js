// v70 slider: zoomable map, physical swipe, stay-on-card actions, neighborhood outlines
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
assert(html.includes('id="home-hood-bento-toggle"')&&html.includes('aria-expanded="false"')&&html.includes('id="home-hood-bento-panel" hidden')); // collapsed bento near map
assert(html.indexOf('home-scroll-map')<html.indexOf('home-hood-bento-toggle')&&html.indexOf('home-hood-bento-toggle')<html.indexOf('bento-list-tile'));
assert(js.includes('drawHomeHoodOutlines')&&js.includes("layer.on('click', function () { toggleHomeHood(h.name); })")); // outlines clickable on map
assert(js.includes('data-home-hood-bento')&&js.includes('data-hood-pick')); // clickable in list too
assert(js.includes('sliderHoodsOpen = false')); // slider hood bento collapsed default
assert(css.includes('.slider-map{position:absolute')&&css.includes('touch-action:pan-y'));
assert(html.includes('coffee-drinks-map-v70')&&html.includes('styles.css?v=70')&&html.includes('app.js?v=70'));
console.log('slider-hood ok');
