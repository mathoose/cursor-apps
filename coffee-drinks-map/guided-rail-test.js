// v76 guided rail + saved searches
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),css=fs.readFileSync(__dirname+'/styles.css','utf8');
for(const step of ['now','name','area','map','saved']){
  assert(html.includes('data-guide-step="'+step+'"'),step+' rail');
  assert(html.includes('data-guide-panel="'+step+'"'),step+' panel');
}
// one panel visible at a time; others hidden in markup
assert((html.match(/data-guide-panel="\w+" hidden/g)||[]).length===4);
// guided prompts in order: now -> name -> neighborhood -> map/pin/location
assert(html.indexOf('Finding a place now')<html.indexOf('Know the name?'));
assert(html.indexOf('Know the name?')<html.indexOf('Pick a neighborhood'));
assert(html.indexOf('Pick a neighborhood')<html.indexOf('Search around a point'));
assert(html.includes('Near my location')&&html.includes('Drop a pin')&&html.includes('Refresh to map'));
// less crowded: old filters toggle gone, controls live inside panels
assert(!html.includes('home-filters-toggle'));
assert(html.indexOf('id="home-guide"')<html.indexOf('id="home-bento"'));
// saved searches persist + capture full state + apply + delete undo
assert(js.includes("SAVED_SEARCH_KEY = 'coffee-drinks-saved-searches-v1'"));
assert(js.includes('function currentSavedSearch')&&js.includes('hoods:')&&js.includes('tab: homeListTab')&&js.includes('pin: homeFix'));
assert(js.includes('function applySavedSearch')&&js.includes('placeHomePin(item.pin.lat'));
assert(js.includes('savedSearchUndo')&&js.includes('data-saved-undo'));
assert(js.includes("parts.push('Happy hours now')")&&js.includes("hoods.join(' and ')")); // auto-name e.g. HH now in Center City and Rittenhouse
// pin drop: arm -> map click -> pin; location button
assert(js.includes('guidePinArmed')&&js.includes("homeScrollMap.on('click'")&&js.includes('placeHomePin(e.latlng.lat'));
assert(js.includes('guide-locate')&&js.includes('dropMePin(homeScrollMap, homeMe'));
// rail layout phone + desktop, no fixed bars added
assert(css.includes('.guide{display:grid;grid-template-columns:64px'));
assert(css.includes('@media(min-width:900px){.guide{grid-template-columns:120px'));
assert(html.includes('coffee-drinks-map-v76')&&html.includes('app.js?v=76')&&html.includes('styles.css?v=76'));
console.log('guided-rail ok');
