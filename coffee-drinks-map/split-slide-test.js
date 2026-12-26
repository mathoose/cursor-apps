// v73 slide map + slide all (supersedes v71 one-slide); search split kept
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8');
assert(html.includes('id="home-slide-map"')&&html.includes('id="home-slide-all"')&&html.includes('id="home-update-map"'));
assert(html.includes('id="home-search-map"')&&html.includes('id="home-search-all"'));
assert(js.includes("homeSlideMode = 'map'")&&js.includes("homeSlideMode = 'all'")&&js.includes('function homeSliderList()'));
console.log('split-slide ok');
