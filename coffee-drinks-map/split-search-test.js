// v64 split search: what's on map (filtered + viewport) vs all places (filters ignored)
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),css=fs.readFileSync(__dirname+'/styles.css','utf8');
assert(html.includes('id="home-search-map"')&&html.includes("placeholder=\"Search what's on map\""));
assert(html.includes('id="home-search-all"')&&html.includes('placeholder="Search all places"'));
assert(!html.includes('id="home-search"'),'old single search gone');
assert(css.includes('.home-search-split{display:flex;gap:4px'));
// modes + mutual exclusion
assert(js.includes("var searchMode = allSearch ? 'all' : (mapSearch ? 'map' : '');"));
assert(js.includes("$('home-search-all').value = ''")&&js.includes("$('home-search-map').value = ''"));
// all: searchPlaces pool, filters+quick ignored
assert(js.includes("searchMode === 'all' ? searchPlaces() : allPlaces"));
assert(js.includes("if (searchMode === 'all') return matchesPlaceSearch(p, search);"));
assert(js.includes("if (searchMode === 'all') return true;")); // quick skip
// map: viewport bounds + filters still apply (filter code after map checks), map stays visible
assert(js.includes('b.contains([p.lat, p.lng])'));
assert(js.includes("searchMode === 'map' && homeMapBounds() && !onHomeMap(p)"));
assert(js.includes("classList.toggle('is-map-searching', searchMode === 'map')"));
assert(!css.includes('#screen-home.is-map-searching .home-scroll-map{display:none}'),'map stays visible');
assert(css.includes('#screen-home.is-searching .home-scroll-map{display:none}')); // all-search hides map, list visible
// pan/zoom re-searches
assert(js.includes("homeScrollMap.on('moveend'"));
// logic mirror: viewport+filter vs all
const places=[{name:'A bar',lat:39.95,lng:-75.16,open:true},{name:'A cafe',lat:39.99,lng:-75.20,open:true},{name:'A closed',lat:39.95,lng:-75.16,open:false}];
const inView=p=>p.lat<39.97&&p.lng>-75.18;
assert.deepStrictEqual(places.filter(p=>p.name.includes('A')&&p.open&&inView(p)).map(p=>p.name),['A bar']);
assert.deepStrictEqual(places.filter(p=>p.name.includes('A')).map(p=>p.name),['A bar','A cafe','A closed']);
// width math 320: two fields share row
assert((320-28-4)/2>130,'each field >130px at 320');
console.log('split-search-test ok');
