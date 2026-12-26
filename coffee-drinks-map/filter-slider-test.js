// v61 composable filter logic mirror + wiring checks
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8');
function filt(places,sel,hoods,open,hh){return places.filter(p=>{
 const types=['coffee','food','drinks'].filter(k=>sel[k]);
 if(types.length&&!types.some(k=>p.kinds[k]))return false;
 if(hoods.length&&!hoods.includes(p.hood))return false;
 if(sel.hhnow&&!hh(p))return false;
 if(sel.open&&!(open(p)||hh(p)))return false;
 return true;});}
const P=[{name:'A',kinds:{coffee:1},hood:'Rittenhouse'},{name:'B',kinds:{coffee:1},hood:'Old City'},{name:'C',kinds:{drinks:1},hood:'Old City'},{name:'D',kinds:{drinks:1},hood:'Center City'},{name:'E',kinds:{drinks:1},hood:'Rittenhouse'}];
assert.deepStrictEqual(filt(P,{coffee:1,open:1},['Rittenhouse'],p=>p.name==='A',()=>false).map(p=>p.name),['A']);
assert.deepStrictEqual(filt(P,{hhnow:1},['Old City','Center City','Rittenhouse'],()=>true,p=>['C','D'].includes(p.name)).map(p=>p.name),['C','D']);
assert(html.includes('id="home-hoods"')&&html.includes('id="home-slide-map"'));
assert(js.includes("'Slide map ' + homeMapList.length")&&js.includes("setHomeView('slider')"));
assert(js.includes('data-home-hood')&&js.includes('homeHoods'));
console.log('filter-slider-test ok');
