import fs from 'node:fs'; import assert from 'node:assert';
const ui=fs.readFileSync(new URL('../../printer-live/drawer-ui.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../drawer.html',import.meta.url),'utf8');
// no-fill: popular tap opens detail, no layout loader
assert(!ui.includes('loadOtherModel') && ui.includes('openPopDetail'));
assert(ui.includes('never fills drawer') && ui.includes('Place '));
// styles: two-tone + two opt-outs only
assert(!/One-tone|Material saver|STYLE_META/.test(ui));
assert(ui.includes('No inner dividers') && ui.includes('No two-tone'));
// gridfinity list variants verified links
for(const u of ['2261525-gridfinity-scissor-bin','3782631-gridfinity-bins-snap-on-caps','3336780-gridfinity-x-opengrid']) assert(ui.includes(u),u);
assert(!ui.includes('Rugged Drawer')); // internal drawers gone
assert(!html.includes('view-joints')); // grid variants gone
// queue + copy
for(const t of ['queue-p1p','queue-u1','queue-any','copy-spec','queue_add','printer-live-queue-v1']) assert(ui.includes(t),t);
console.log('drawer-map tests pass');
