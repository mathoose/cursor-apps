// v71 one slide option (supersedes split map/all); search split kept
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8');
assert(html.includes('id="home-slide"')&&!html.includes('home-slide-map')&&!html.includes('home-slide-all'));
assert(html.includes('id="home-search-map"')&&html.includes('id="home-search-all"')); // search split kept
assert(js.includes("homeSlideMode = 'all'")&&js.includes('function homeSliderList()'));
console.log('one-slide ok');
