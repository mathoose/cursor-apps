const fs=require('fs'),assert=require('assert');
const shop=fs.readFileSync(__dirname+'/gf-shop.js','utf8');
const css=fs.readFileSync(__dirname+'/drawer.css','utf8');
const html=fs.readFileSync(__dirname+'/drawer.html','utf8');
// Preview auto-fits current bin bounds, fills frame, no fixed 6x6 reference
assert(!shop.includes('fit a 6x6x56 reference'),'no fixed reference dead space');
assert(shop.includes('132 / bw')&&shop.includes('132 / bh'),'fit to projected bounds');
assert(shop.includes('data-preview-fill'),'fill ratio exposed');
// simulate fit math: 1x4 top view bounds 41.5 x 167.5 -> long side 132/140 = 94% fill
const scale=Math.min(132/41.5,132/167.5); assert(Math.abs(167.5*scale/140-0.943)<0.01,'top 1x4 fills width');
// Height: mm only in builder, quick buttons, +/-5 snapping
assert(shop.includes('[20,30,40,50,60,75]'),'quick mm heights');
assert(!shop.includes("(mm/7)+'u'"),'no unit sublabels');
assert(!shop.includes('42mm · 6u'),'no unit header');
assert(shop.includes('data-act="plate-h" data-dir="-5"')&&shop.includes('data-act="plate-h" data-dir="5"'),'5mm steppers');
assert(shop.includes('step="5"'),'input step 5');
const step=(cur,dir)=>Math.max(15,Math.min(140,dir>0?Math.floor(cur/5)*5+5:Math.ceil(cur/5)*5-5));
assert.strictEqual(step(42,1),45); assert.strictEqual(step(42,-1),40);
assert.strictEqual(step(60,1),65); assert.strictEqual(step(60,-1),55);
assert.strictEqual(step(15,-1),15); assert.strictEqual(step(140,1),140);
// Drawer dimensions dropdown: in height cell, saved in settings, use/save/delete/undo
const hcell=shop.indexOf('data-zone="4-height"'), dd=shop.indexOf('id="gf-drawer-dims"'), add=shop.indexOf('gf-name-acts');
assert(hcell<dd&&dd<add,'dropdown inside height section');
assert(shop.includes('<summary id="gf-drawer-dims-sum">Drawer dimensions</summary>'),'dropdown label');
for(const t of ['drawer-use','drawer-save','drawer-del','drawer-undo','gf-drawer-name','gf-drawer-h','drawerDims: settings.drawerDims','raw.drawerDims'])
  assert(shop.includes(t),t);
assert(css.includes('.gf-drawer-dims')&&css.includes('.gf-drawer-add'),'dropdown styled, tight grid');
assert(html.includes('mathoose-modeler-v23')&&html.includes('gf-shop.js?v=23')&&html.includes('drawer.css?v=23'),'v23 cache busts');
console.log('height-drawer ok');
