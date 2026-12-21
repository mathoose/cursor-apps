import fs from 'fs'; import assert from 'assert';
const root=new URL('..',import.meta.url).pathname;
const ui=fs.readFileSync(root+'printer-live/drawer-ui.js','utf8');
const css=fs.readFileSync(root+'printer-live/styles.css','utf8');
const html=fs.readFileSync(root+'mathoose-modeler/drawer.html','utf8');
// labeled drawer size
for(const t of ['Drawer length mm','Drawer width mm','Drawer height mm','mathoose-modeler-v9','drawer-ui.js?v=9'])assert(html.includes(t),t);
// height-first + default
for(const t of ['height-first','Make default height','defaultBinU','pendingAdd','confirm-height-first','data-def-height'])assert(ui.includes(t),t);
assert(ui.includes('!(drawer.bins || []).length'),'first bin prompts');
// Gridfinity links list deleted (v9)
assert(!ui.includes('Gridfinity list')&&!ui.includes('pop-row'),'links list gone');
const shop=fs.readFileSync(root+'printer-live/gf-shop.js','utf8');
for(const t of ['plate-size','2×3','plate-hchip','gf-plate-desc','plateDesc','plate-arrange','plate-copy','+ Add '])assert(shop.includes(t),t);
assert(css.includes('#panel-drawer .drawer-stage{flex:none'),'dead space squeezed');
// compact: exactly 2 crow rows, no old sections
assert((ui.match(/bin-crow/g)||[]).length===3,'3 compact rows');
assert(!ui.includes('<h4>Movement</h4>')&&!ui.includes('<h4>Adjust bin</h4>'),'old sections gone');
for(const t of ['data-bar="left"','data-bar="rotate"','data-bar="shorter"','data-bar="taller"','data-bar="l-minus"','data-bar="w-plus"'])assert(ui.includes(t),t);
assert(css.includes('.bin-crow button{min-height:30px'),'compact height');
// overlap zones: link badge reserved top-right, name clamps, rows nowrap scroll
assert(css.includes('flex-wrap:nowrap;overflow-x:auto'),'rows no wrap overlap');
console.log('drawer simplify ok');
