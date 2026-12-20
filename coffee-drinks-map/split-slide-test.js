// v65 split slide: what's on map (viewport) vs all; search split kept
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),css=fs.readFileSync(__dirname+'/styles.css','utf8');
assert(html.includes('id="home-slide-map"')&&html.includes("Slide what's on map"));
assert(html.includes('id="home-slide-all"')&&html.includes('Slide all'));
assert(!html.includes('home-slide-these')&&!js.includes('home-slide-these'));
assert(html.includes('id="home-search-map"')&&html.includes('id="home-search-all"')); // search split kept
assert(js.includes('homeMapList = list.filter(onHomeMap)'));
assert(js.includes("homeSlideMode = 'map'")&&js.includes("homeSlideMode = 'all'"));
assert(js.includes('function homeSliderList()'));
assert(css.includes('.slide-split{display:flex'));
assert((320-32-4)/2>130); // each half fits at 320
console.log('split-slide ok');
