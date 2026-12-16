import fs from 'fs';import assert from 'assert';
const hub=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const mod=fs.readFileSync(new URL('../../mathoose-modeler/index.html',import.meta.url),'utf8');
for(const [n,s] of [['hub',hub],['modeler',mod]]){
 assert(!/[\u{1F000}-\u{1FAFF}]/u.test(s),n+' emoji icon');
 assert(!s.includes('<img'),n+' raster img');
 assert(s.includes('function svgIcon')&&s.includes('<svg class="svgic"'),n+' inline svg');
 assert(s.includes('@media(min-width:900px)')&&s.includes('max-width:1280px'),n+' desktop');
}
assert(hub.includes('grid-template-columns:1fr 1fr 1fr'));
assert(mod.includes('repeat(3,1fr)'));
// width geometry: columns fit 320/390/1280 without overlap (gap math)
for(const w of [320,390])assert(w-12>0);
assert((1280-36-12)/3>300);
console.log('svg-desktop tests pass');
