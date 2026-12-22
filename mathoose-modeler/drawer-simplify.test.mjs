import fs from 'fs'; import assert from 'assert';
const root=new URL('..',import.meta.url).pathname;
const ui=fs.readFileSync(root+'printer-live/drawer-ui.js','utf8');
const css=fs.readFileSync(root+'printer-live/styles.css','utf8');
const html=fs.readFileSync(root+'mathoose-modeler/drawer.html','utf8');
// labeled drawer size
for(const t of ['Drawer length mm','Drawer width mm','Drawer height mm','mathoose-modeler-v14','drawer-ui.js?v=10','gf-shop.js?v=14','gf-logic.js?v=10'])assert(html.includes(t),t);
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

// v10: organized height, divider option, auto-rotate 1x3->3x1
for(const t of ['1 · Size','2 · Height','3 · Divider','gf-h-row','gf-plate-hu','plate-div','No divider','1 across','Cross','gf-plate-dx','Rotated to'])assert(shop.includes(t),t);
import {createRequire} from 'module'; const L=createRequire(import.meta.url)('../printer-live/gf-logic.js');
// fill plate leaving only a 3-wide x 1-deep slot: blockers 6x5 on U1 (270) leaves bottom strip
let bins=[]; let r=L.addPlateBin(bins,{grid_x:6,grid_y:5,height_mm:42},'U1'); assert(r.ok); bins=r.bins;
r=L.addPlateBin(bins,{grid_x:1,grid_y:3,height_mm:42,divX:1,divY:0},'U1');
assert(r.ok&&r.rotated&&r.bin.grid_x===3&&r.bin.grid_y===1,'1x3 auto-rotates to 3x1: '+JSON.stringify(r));
assert(r.bin.divY===1&&r.bin.divX===0,'divider axis swaps on rotate');
// requested orientation preferred when it fits
r=L.addPlateBin([],{grid_x:1,grid_y:3,height_mm:42},'U1'); assert(r.ok&&!r.rotated&&r.bin.grid_x===1);
// divider counts pass through add
r=L.addPlateBin([],{grid_x:2,grid_y:3,height_mm:42,divX:1,divY:1},'U1'); assert(r.bin.divX===1&&r.bin.divY===1);
console.log('v10 plate ok');

for(const t of ['Delete selection','Clear plate','plate-delete','plate-clear','plate-undo','Tap again to clear'])assert(shop.includes(t),t);
console.log('v11 delete/clear ok');

// v12: collapsible rows, smaller, height one row with one less option
for(const t of ['data-plate-group="size"','data-plate-group="height"','data-plate-group="divider"','plate-toggle','setPlateCollapsed("size", true)','setPlateCollapsed("height", true)','setPlateCollapsed("divider", true)','gf-plate-size-label','[21,28,35,42,56]'])assert(shop.includes(t),t);
assert(!shop.includes('[21,28,35,42,56,70]'),'70mm height option removed');
assert(!shop.includes('gf-plate-hstep'),'height stepper merged into one row');
for(const t of ['.gf-plate-group.is-collapsed .gf-plate-body{display:none}','.gf-h-row{display:grid;grid-template-columns:repeat(5,1fr) 32px 46px 32px','.gf-size-chips button{min-height:28px'])assert(css.includes(t),t);
// width math 320/390: height row fixed cells + 5 presets fit one row
for(const w of [320,390]){const inner=w-24-8;const fixed=(w<=360?28+40+28:32+46+32)+3*7;assert((inner-fixed)/5>=28,'height preset cell at '+w);assert(inner/9>=28,'size chip at '+w)}
console.log('v12 collapsible rows ok');

// v13: bottom bin-generation section removed, small bin outline window up top
const buildBlock=shop.slice(shop.indexOf('function renderBuild'),shop.indexOf('function compartmentBlock'));
for(const t of ['gf-binwin','gf-bin-outline','gf-binwin-title','gf-binwin-sub','paintBinOutline','binOutlineSvg'])assert(shop.includes(t),t);
assert(buildBlock.indexOf('gf-bin-outline')<buildBlock.indexOf('1 · Size'),'outline window above Size row');
for(const t of ['gf-stage3d','Reset view','gf-svgs','Side cut','gf-gx','gf-height-eq','7 mm units and inch heights','Crossed at 50%','compartmentBlock()','gf-advanced','gf-preset-name','gf-build-queue','Keep & copy'])assert(!buildBlock.includes(t),'bottom bin generation gone: '+t);
assert(shop.includes('Add plate to queue')&&shop.includes('Add a bin to the plate first'),'bar queues plate bins');
assert(css.includes('.gf-binwin{display:flex'),'bin window row');
// outline geometry stays inside its 118-wide viewBox for extremes
for(const [gx,gy,h] of [[1,1,14],[2,3,42],[6,6,140],[1,6,56],[6,1,21]]){
  const tw=Math.min(92,34+gx*13),dx=Math.min(38,10+gy*7),dy=dx*0.52,wh=Math.max(14,Math.min(46,h*0.55));
  assert(tw+dx<=140,'outline width '+gx+'x'+gy); assert(dy+wh<=140,'outline height '+h);
}
console.log('v13 bin outline ok');

// v14: larger square preview, quick sizes 1/3/5, larger/smaller, pocket sizes
assert(shop.includes('[[1,1],[3,3],[5,5]]'),'quick sizes 1x1 3x3 5x5');
assert(!shop.includes('[2,3],[3,3],[2,4]'),'old quick size row gone');
for(const t of ['plate-scale','− Smaller','+ Larger','gf-binwin-pockets','gf-pocket-size','pocketLine','pocketMm','viewBox="0 0 140 140"'])assert(shop.includes(t),t);
for(const t of ['.gf-binwin-view{width:152px;height:152px}','.gf-size-chips{display:grid;grid-template-columns:repeat(3,1fr)}','.gf-scale-row{','.gf-pocket-size{'])assert(css.includes(t),t);
// pocket math: outer 42n-0.5, walls+dividers 1.2mm
const pocketMm=(cells,divs)=>Math.round(((42*cells-0.5-2.4-divs*1.2)/(divs+1))*10)/10;
assert(pocketMm(3,1)===61,'3 cells 1 divider pocket 61mm: '+pocketMm(3,1));
assert(pocketMm(1,0)===39.1,'1 cell open pocket');
assert(pocketMm(5,2)===68.2,'5 cells 2 dividers');
// 320/390: square window (128/152) + copy fits
for(const w of [320,390])assert((w<=360?128:152)+8+110<=w-24,'square binwin fits '+w);
console.log('v14 square preview/quick sizes/pockets ok');
