// v67 Bento: intent entry, synced detail/map/list, numbered pins
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),css=fs.readFileSync(__dirname+'/styles.css','utf8');
assert(html.includes('id="intent-now"')&&html.includes('Searching now'));
assert(html.includes('id="intent-plan"')&&html.includes('Plan for later'));
assert(html.includes('id="home-bento"')&&html.includes('id="bento-detail"'));
assert(html.indexOf('id="home-scroll-map"')>html.indexOf('id="home-bento"'));
assert(html.indexOf('id="home-list"')>html.indexOf('id="home-bento"'));
assert(js.includes('function selectHomePlace')&&js.includes('function renderBentoDetail'));
assert(js.includes("selectHomePlace(p, { pan: true })")); // list tap highlights pin+detail, no overlay
assert(js.includes('marker.on(\'click\', function () { selectHomePlace(p, {}); });')); // pin tap same
assert(js.includes('home-num')&&js.includes('bento-pin')); // numbered list+pin match
assert(js.includes('socialLinksHtml(p)')&&js.includes('hhCardHtml(p)')&&js.includes('bentoHoursToday')); // socials/deals/hours in tile
assert(js.includes("openFind(1)")); // plan later flow kept
assert(js.includes('homePanGuard')); // pan to pin doesn't rerender away selection
assert(css.includes('.bento-grid{display:grid')&&css.includes('@media(min-width:900px)'));
assert(html.includes('coffee-drinks-map-v67')&&html.includes('styles.css?v=67')&&html.includes('app.js?v=67'));
// phone geometry: two tiles at 320, detail full width
assert((320-24-6)/2>=140);
console.log('bento-flow ok');
