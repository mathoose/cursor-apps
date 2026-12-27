import fs from 'node:fs'; import assert from 'node:assert';
const ui=fs.readFileSync(new URL('../drawer-ui.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../drawer.html',import.meta.url),'utf8');
// no-fill: popular tap opens detail, no layout loader
assert(!ui.includes('loadOtherModel') && ui.includes('openPopDetail'));
assert(ui.includes('this does not fill it') && ui.includes('Place '));
// styles: two-tone + two opt-outs only
assert(!/One-tone|Material saver|STYLE_META/.test(ui));
assert(ui.includes('No inner dividers') && ui.includes('No two-tone'));
// gridfinity list variants verified links
for(const u of ['2261525-gridfinity-scissor-bin','3782631-gridfinity-bins-snap-on-caps','3336780-gridfinity-x-opengrid']) assert(ui.includes(u),u);
assert(!ui.includes('Rugged Drawer')); // internal drawers gone
assert(!html.includes('view-joints')); // grid variants gone
assert(ui.includes('copy-spec'));
assert(!ui.includes('queue_add') && !ui.includes('printer-live-queue-v1') && !ui.includes('queue-p1p'));
assert(!html.includes('printer-live/'));
assert(html.includes('drawer-ui.js?v=20') && html.includes('drawer.css?v=20'));
console.log('drawer-map tests pass');
