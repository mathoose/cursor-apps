const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const data=JSON.parse(fs.readFileSync(__dirname+'/projects.json','utf8'));
const ps=data.projects;
assert(ps.length>=12,'seeded projects');
for(const c of ['builder','test','stl'])assert(ps.some(p=>p.cat===c),c+' present');
for(const n of ['Gridfinity Drawer Designer','GridShelf','Ridge','Calibration','Spool Core','Milwaukee','Christmas','Closet','Clips'])
 assert(ps.some(p=>p.name.includes(n)),n);
for(const t of ['All','Builders','Test prints','STL / Models','+ Project','data-close','Escape','mathoose-modeler-v1','apps-shell.js','v20 · Dec 27, 2026','projects.json?v=20','Most recent update','Favorites','no live page','builder-links','drawer.html#build','Plate builder'])
 assert(html.includes(t),t);
// filter logic mirror
const vis=(tab,q)=>ps.filter(p=>(tab==='all'||p.cat===tab)&&(!q||(p.name+p.summary).toLowerCase().includes(q)));
assert(vis('builder','').length===3);assert(vis('test','').length>=4);assert(vis('all','clips').length===2);
assert(!JSON.stringify(data).includes('printer-live')&&!html.includes('printer-live'),'no printer-live links');
assert(vis('stl','milwaukee')[0].specs.includes('188.87g'));
// phone width: 2-col grid at 390, 1-col <=340, no fixed wide elements
assert(html.includes('grid-template-columns:1fr 1fr')&&html.includes('max-width:340px'));
const phone=html.replace(/@media\(min-width:900px\)\{[\s\S]*?\}\}/,'');
assert(!/(?<!min-)width:\s*[4-9]\d\dpx/.test(phone),'no wide fixed widths');
console.log('smoke ok',ps.length,'projects');

assert(ps.filter(p=>p.cat==='builder'&&p.link).length>=3,'builder links');
assert(!html.includes('../printer-live/'),'builder links stay in modeler');
