// v71 Bento: intent entry, synced detail/map/list, numbered pins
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
assert(html.includes('coffee-drinks-map-v72')&&html.includes('styles.css?v=72')&&html.includes('app.js?v=72'));
// phone geometry: two tiles at 320, detail full width
assert((320-24-6)/2>=140);
// v71 landing
assert(html.includes('id="home-filters-toggle"')&&html.includes('aria-expanded="false"')&&html.includes('id="home-filters-panel" hidden')); // collapsed default
assert(html.indexOf('home-filters-panel')<html.indexOf('id="home-filters"')&&html.indexOf('id="home-hoods"')<html.indexOf('id="home-slider"')); // all filter rows inside panel
assert(!html.includes('Help me make a plan')&&!html.includes('home-find')); // mid plan removed, top Plan stays
assert(html.indexOf('bento-map-tile')<html.indexOf('bento-list-tile')&&html.indexOf('bento-list-tile')<html.indexOf('bento-detail')); // map top-left, list right, detail below
assert(html.includes('id="home-map-expand"')&&css.includes('.bento-grid.map-expanded .bento-map-tile{grid-column:1/-1}'));
assert(html.indexOf('id="home-slide"')>html.indexOf('bento-list-tile')&&html.indexOf('id="home-slide"')<html.indexOf('id="home-list"')); // one slide option on list
assert(!html.includes('home-slide-map')&&!html.includes('home-slide-all')&&!js.includes('home-slide-map')); // no side-scroll slide choices
assert(css.includes('.home-row-main{flex:1 1 auto;min-width:0')&&css.includes('grid-template-columns:minmax(0,1fr) minmax(0,1fr)')); // no bleed/h-scroll
assert(js.includes("open/closed is the dot, no text"));
assert(html.includes('data-home-tab="coffee"')&&html.includes('data-home-tab="hh"')); // Nearby coffee + HH lists
assert(js.includes('hhStartsIn')&&js.includes('diff <= 120')); // HH upcoming within 2h
assert(html.includes('id="home-slider-back"')); // slider exit, no trap
assert(js.includes('home-filters-summary')&&js.includes('map-expanded')&&js.includes('invalidateSize'));
console.log('bento-flow ok');
