const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync(__dirname+'/drawer.html','utf8');
const ui=fs.readFileSync(__dirname+'/drawer-ui.js','utf8');
const shop=fs.readFileSync(__dirname+'/gf-shop.js','utf8');
const css=fs.readFileSync(__dirname+'/drawer.css','utf8');
// Build is the landing view: default step + first/pressed tab, Capture still reachable
assert(ui.includes('var step = hashStep() || "build"'),'default step build');
assert(html.indexOf('data-step="build"')<html.indexOf('data-step="capture"'),'build tab first');
assert(html.includes('data-step="build" aria-pressed="true"'),'build pressed');
for(const t of ['data-step="capture"','data-step="queue"','data-step="shop"'])assert(html.includes(t),'reachable '+t);
// Name across the top: exactly once, before the builder grid/preview
assert.strictEqual((shop.match(/id="gf-bin-name"/g)||[]).length,1,'one name field');
assert(shop.indexOf('id="gf-bin-name"')<shop.indexOf('gf-builder-grid'),'name above grid');
assert(shop.indexOf('id="gf-bin-name"')<shop.indexOf('id="gf-bin-outline"'),'name above preview');
// L/W +/- right below the preview image: once each, after image, before view row/dividers
for(const id of ['gf-plate-l','gf-plate-w'])assert.strictEqual((shop.match(new RegExp('id="'+id+'"','g'))||[]).length,1,'one '+id);
const img=shop.indexOf('id="gf-bin-outline"'), lw=shop.indexOf('gf-preview-lw'), view=shop.indexOf('gf-view-row'), div=shop.indexOf('data-zone="2-dividers"');
assert(img<lw&&lw<view&&view<div,'L/W directly below image, before view row and dividers');
assert(shop.indexOf('id="gf-plate-l"')<shop.indexOf('id="gf-plate-w"'),'length then width');
assert(css.includes('.gf-preview-lw'),'preview L/W styled');
// Third pocket cannot vanish: dividers layer over cavity walls, rim over them,
// gridlines/divider tops last; every divider index incl. 3rd is emitted.
assert(shop.includes('(layer||0)*1000'),'layered painter');
assert(shop.includes('data-divider="x-\'+i+\'"')&&shop.includes('data-divider="y-\'+i+\'"'),'divider markers');
assert(shop.includes('data-divider-top="x-\'+i+\'"')&&shop.includes('data-divider-top="y-\'+i+\'"'),'divider top edges');
assert(shop.includes('for (i=1;i<=plateAdd.divX;i++)')&&shop.includes('for (i=1;i<=plateAdd.divY;i++)'),'all dividers incl third');
assert(shop.includes('data-pockets-x=')&&shop.includes('data-pockets-y='),'pocket counts on svg');
assert(shop.includes('d+3000.01'),'gridlines/tops drawn last');
// version signals aligned
assert(html.includes('mathoose-modeler-v22')&&html.includes('gf-shop.js?v=22')&&html.includes('drawer.css?v=22'),'v22 cache busts');
console.log('build-landing ok');
