const fs=require('fs'),assert=require('assert');
const L=require(__dirname+'/gf-logic.js');
// quick capture
let p=L.parseQuickCapture('3x1 for pliers');
assert.deepStrictEqual([p.ok,p.grid_x,p.grid_y,p.height_mm,p.name,p.qty],[true,3,1,42,'Pliers',1]);
p=L.parseQuickCapture('2 x 1x3x4u batteries');
assert.deepStrictEqual([p.qty,p.grid_x,p.grid_y,p.height_mm,p.name],[2,1,3,28,'Batteries']);
assert.strictEqual(L.parseQuickCapture('pliers 3 by 1').name,'Pliers');
assert.strictEqual(L.parseQuickCapture('1x2 28mm screws').height_mm,28);
assert.strictEqual(L.parseQuickCapture('hello').ok,false);
assert.strictEqual(L.parseQuickCapture('9x1 big').ok,false);
// fill bed oldest-first, skip what doesn't fit, keep filling, names ride along
const q=[
 {id:'a',name:'Pliers',grid_x:3,grid_y:1,height_mm:42},
 {id:'b',name:'Big',grid_x:5,grid_y:5,height_mm:42},
 {id:'c',name:'Screws',grid_x:1,grid_y:2,height_mm:28},
 {id:'d',name:'Tape',grid_x:2,grid_y:2,height_mm:42}];
let f=L.fillBed(q,'P1P');
assert.deepStrictEqual(f.usedIds,['a','b','c']);assert.deepStrictEqual(f.leftIds,['d']);
assert.strictEqual(f.bins[0].name,'Pliers');assert.strictEqual(f.cellsUsed,30);
for(const b of f.bins){assert(b.x>=1&&b.y>=1&&b.x+L.outerMm(b.grid_x)<=255.1&&b.y+L.outerMm(b.grid_y)<=255.1,'on bed '+b.name);}
for(let i=0;i<f.bins.length;i++)for(let j=i+1;j<f.bins.length;j++){
 const A=f.bins[i],B=f.bins[j];
 assert(A.x+L.outerMm(A.grid_x)<=B.x+0.01||B.x+L.outerMm(B.grid_x)<=A.x+0.01||A.y+L.outerMm(A.grid_y)<=B.y+0.01||B.y+L.outerMm(B.grid_y)<=A.y+0.01,'no overlap');}
assert.deepStrictEqual(L.fillBed([],'U1').bins,[]);
// rotation: 6-long bin only fits turned beside a 5x5? P1P max bin 5, U1 6
f=L.fillBed([{id:'x',name:'Ruler',grid_x:1,grid_y:6,height_mm:21}],'U1');
assert.strictEqual(f.usedIds.length,1);
// name survives sanitize (plate persistence)
const s=L.sanitizePlate([{id:'q1',name:'Pliers',grid_x:3,grid_y:1,height_mm:42,x:1,y:1}],'P1P');
assert.strictEqual(s.bins[0].name,'Pliers');
// UI: drawer arranging gone, capture/build/queue present
const html=fs.readFileSync(__dirname+'/drawer.html','utf8');
for(const t of ['data-step="capture"','data-step="build"','data-step="queue"','gf-capture','Gridfinity bins'])assert(html.includes(t),t);
for(const t of ['data-step="view"','data-step="measure"','data-step="files"','data-step="list"','>Drawer builder<'])assert(!html.includes(t),'scrapped '+t);
const shop=fs.readFileSync(__dirname+'/gf-shop.js','utf8');
for(const t of ['Fill my bed from queue','Queue this bin','Mark plate printed','gfshop.binQueue','parseQuickCapture','fillBedFromQueue'])assert(shop.includes(t),t);
console.log('bin-queue ok');
