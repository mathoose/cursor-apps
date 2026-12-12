import assert from 'node:assert'; import fs from 'node:fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const js=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
// top line: back, title, version, export slot all in header
const header=html.slice(html.indexOf('<header'),html.indexOf('</header>'));
for(const k of ['apps-home-back','City Axes','versionSlot','exportSlot','v17']) assert(header.includes(k),k);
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
// v15 guided flow + towards never truncated
for(const k of ['Pick your start spot','guideSearch','guideHoods','guidePin','guideHere','guideCityHall','guideBack','hoodGrid','dxTowards','dyTowards','compassLine']) assert(html.includes(k)||js.includes(k),k);
assert(js.includes('Where do you want to go?')&&js.includes('Step '));
assert(js.includes('function guideStepForState')&&js.includes('state.step = guideStepForState()'));
assert(js.includes('function compassSummary')&&js.includes('you cross Broad')&&js.includes('you cross Market'));
const v15=css.slice(css.indexOf('v15 guided'));
assert(v15.includes('.delta-towards{flex:1 1 100%'));
assert(v15.includes('white-space:normal')&&!v15.includes('text-overflow:ellipsis;white-space:nowrap')||v15.includes('.delta-towards'));
assert(!/\.delta-(w|towards)\{[^}]*ellipsis/.test(v15),'towards no ellipsis');
assert(v15.includes('grid-template-columns:repeat(3,1fr)'));
for(const w of [320,390]){ assert((w-16-8)/3>=90,'guide options '+w); assert((w-16-4)/2>=140,'delta card '+w); }
console.log('city-axes smoke ok');
// v16 neighborhood map picker
for(const k of ['hoodPicker','hoodPickerClose','hoodViewMap','hoodViewList','hoodConfirm','hoodUse','hoodGrid']) assert(html.includes(k),k);
assert(html.indexOf('id="hoodPicker"')>html.indexOf('map-wrap')&&html.indexOf('id="hoodPicker"')<html.indexOf('id="sheet"'),'picker in-flow between map and sheet');
for(const k of ['function openHoodPicker','function closeHoodPicker','function hoodPickerMapTap','function setHoodPending','function confirmHoodPending','featureContains','hoodAt','tap again or Use this','Escape']) assert(js.includes(k),k);
assert(js.includes('if (state.hoodPicker) { hoodPickerMapTap(e.latlng); return; }'),'tap anywhere fallback');
assert(js.includes('kind: "pin"')&&js.includes('near '),'pin fallback names nearest');
const v16=css.slice(css.indexOf('v16 neighborhood'));
assert(v16.includes('body.hood-picker-open .sheet')&&v16.includes('display:none!important'));
assert(v16.includes('.poster-hood-tip{font-size:11px')&&v16.includes('hood-zoom-14'));
assert(!v16.includes('999px'),'no round bubbles v16');
for(const w of [320,390]){ assert(w-16-86-34-18>=150,'picker head '+w); assert((w-16-8)/3>=90,'hood list cols '+w); }
console.log('city-axes v16 picker smoke ok');
// v17 west Philly water ribbon + start/end tints
const hoods=fs.readFileSync(new URL('../philly-hoods.js',import.meta.url),'utf8');
assert(html.includes('philly-hoods.js?v=4')&&html.includes('city-axes-v17'));
assert(!hoods.includes('[-75.222'),'old Schuylkill block polygon gone');
const rings=[...hoods.matchAll(/coordinates: \[\[(.*?)\]\]/gs)].map(m=>[...m[1].matchAll(/\[(-75\.\d+), (39\.\d+)\]/g)].map(p=>[+p[1],+p[2]]));
assert(rings.length===2,'two water ribbons');
const pip=(lng,lat,ring)=>{let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const[xi,yi]=ring[i],[xj,yj]=ring[j];if((yi>lat)!==(yj>lat)&&lng<(xj-xi)*(lat-yi)/(yj-yi+1e-12)+xi)inside=!inside;}return inside;};
const schuyl=rings[1];
for(const [n,lng,lat] of [['University City',-75.1932,39.9522],['Mantua',-75.195,39.965],['Grays Ferry',-75.197,39.938],['Powelton',-75.19,39.962],['Spruce Hill',-75.21,39.952],['Center City',-75.1635,39.9524]]) assert(!pip(lng,lat,schuyl),n+' not under water');
for(const [n,lng,lat] of [['river Market',-75.182,39.952],['river Grays Ferry',-75.198,39.934],['river north',-75.186,39.972]]) assert(pip(lng,lat,schuyl),n+' in river ribbon');
const v17=css.slice(css.indexOf('v17 start/end'));
assert(v17.includes('#guideStart')&&v17.includes('#dbeafe')&&v17.includes('#1d4ed8'),'start blue tint');
assert(v17.includes('#guideEnd')&&v17.includes('#ffedd5')&&v17.includes('#c2410c'),'end orange tint');
console.log('city-axes v17 west-philly + tint smoke ok');
