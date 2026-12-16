import fs from 'fs'; import assert from 'assert';
const root=new URL('..',import.meta.url).pathname;
const ui=fs.readFileSync(root+'printer-live/drawer-ui.js','utf8');
const css=fs.readFileSync(root+'printer-live/styles.css','utf8');
const html=fs.readFileSync(root+'mathoose-modeler/drawer.html','utf8');
// labeled drawer size
for(const t of ['Drawer length mm','Drawer width mm','Drawer height mm','mathoose-modeler-v5','drawer-ui.js?v=5'])assert(html.includes(t),t);
// height-first + default
for(const t of ['height-first','Make default height','defaultBinU','pendingAdd','confirm-height-first','data-def-height'])assert(ui.includes(t),t);
assert(ui.includes('!(drawer.bins || []).length'),'first bin prompts');
// popular: verified specific links + photos from catalog, no search urls
const urls=[...ui.matchAll(/url: "(https:\/\/(?:makerworld\.com|www\.printables\.com)[^"]+)"/g)].map(m=>m[1]);
assert(urls.length>=5&&urls.every(u=>/models\/\d|model\/\d/.test(u)),'specific item links '+urls);
assert((ui.match(/photo: "https:/g)||[]).length>=5,'popular photos');
assert(ui.includes('pop-row')&&ui.includes('data-pop'),'popular row tap adds');
// compact: exactly 2 crow rows, no old sections
assert((ui.match(/bin-crow/g)||[]).length===2,'2 compact rows');
assert(!ui.includes('<h4>Movement</h4>')&&!ui.includes('<h4>Adjust bin</h4>'),'old sections gone');
for(const t of ['data-bar="left"','data-bar="rotate"','data-bar="shorter"','data-bar="taller"','data-bar="l-minus"','data-bar="w-plus"'])assert(ui.includes(t),t);
assert(css.includes('.bin-crow button{min-height:30px'),'compact height');
assert(css.includes('.pop-card{position:relative;flex:0 0 92px}'),'thin popular cards');
// overlap zones: link badge reserved top-right, name clamps, rows nowrap scroll
assert(css.includes('.pop-link{position:absolute;top:5px;right:5px'),'link zone');
assert(css.includes('flex-wrap:nowrap;overflow-x:auto'),'rows no wrap overlap');
console.log('drawer simplify ok');
