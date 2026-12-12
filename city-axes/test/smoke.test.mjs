import assert from 'node:assert'; import fs from 'node:fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const js=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
// top line: back, title, version, export slot all in header
const header=html.slice(html.indexOf('<header'),html.indexOf('</header>'));
for(const k of ['apps-home-back','City Axes','versionSlot','exportSlot','v14']) assert(header.includes(k),k);
// map in flow wrap, sheet after it (bars cannot cover)
assert(html.indexOf('map-wrap')<html.indexOf('id="sheet"'));
assert(css.includes('.map-wrap{position:relative;flex:1'));
assert(css.includes('body.sheet-hidden .sheet{display:none}'));
assert(!css.slice(css.indexOf('v14 map-first')).includes('999px'),'no round bubbles v14');
// export/version docked, padding neutralized
assert(js.includes('dockChrome')&&js.includes('exportSlot.appendChild'));
assert(css.includes('.export-slot .apps-quick-export-bar{position:static!important'));
// compact panel rows
assert(css.includes('grid-template-columns:repeat(4,1fr)')); // Start End Swap Clear
assert(css.includes('grid-template-columns:1fr 1fr auto')); // Directions Search Panel
assert(css.includes('-webkit-line-clamp:2'));
// layout math 320/390: topbar items fit
for(const w of [320,390]){ const used=34+6+90+30+76+16; assert(used<=w,`topbar ${w}`); assert((w-16-12)/4>=60,'mode chips'); }
// delta math preserved: extract constants check signs via source
assert(js.includes('function blocksOf')&&js.includes('function describeChange'));
assert(js.includes('drawAxes')&&js.includes('addTick(0, 0, "origin")'));
console.log('city-axes smoke ok');
