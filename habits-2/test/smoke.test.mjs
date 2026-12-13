import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert';
const src=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
// seed: Steps only last 12 of 30 days (screenshot case)
const cells={}; const today=new Date();
for(let i=11;i>=0;i--){const d=new Date(today);d.setDate(d.getDate()-i);
 const iso=d.toISOString().slice(0,10); cells[`steps-${iso}`]=20000+i*1000; cells[`vit-${iso}`]=1; cells[`sq-${iso}`]=50; cells[`pu-${iso}`]=25;}
const store={settings:{view:'plots'},plots:[{id:'mini1',name:'Squats + Push-ups %',habitIds:['sq','pu'],categoryId:'',chart:'stacked-bar',range:'30',bucket:'day',agg:'avg',scale:'pct',stacked:true,pinned:true}],openGroups:{},expanded:[],
 journal:{habits:[{id:'steps',name:'Steps',type:'number',category:'fitness'},{id:'vit',name:'Vitamins',type:'yesno',category:'health'},{id:'sq',name:'Squats',type:'number',category:'fitness'},{id:'pu',name:'Push-ups',type:'number',category:'fitness'}],cells,cellNotes:{},categories:[]}};
function el(){return {style:{setProperty(){}},classList:{toggle(){},add(){},remove(){}},setAttribute(){},getAttribute(){return null},
 querySelectorAll:()=>[],querySelector:()=>null,appendChild(){},addEventListener(){},hidden:false,innerHTML:'',textContent:''};}
const els={}; const handlers={};
const document={getElementById:id=>id==='h2font'||id==='plotForm'?null:(els[id]||(els[id]=el())),querySelector:()=>null,querySelectorAll:()=>[],
 createElement:()=>el(),addEventListener:(e,f)=>{(handlers[e]=handlers[e]||[]).push(f)},
 body:el(),head:el(),documentElement:el()};
const sandbox={console,document,localStorage:{getItem:k=>k==='habits-2-v1'?JSON.stringify(store):null,setItem(){}},
 window:{addEventListener(){},scrollTo(){},scrollY:0},setTimeout,clearTimeout,Blob:class{},URL:{createObjectURL:()=>'',revokeObjectURL(){}}};
sandbox.window.document=document; vm.createContext(sandbox); vm.runInContext(src,sandbox);
const H=sandbox.window.Habits2; assert(H,'Habits2 exposed');
// MA math trailing
assert.deepEqual(H.trailingMoving([10,20,30,40],2),[10,15,25,35]);
assert.deepEqual(H.trailingMoving([null,10,null,40],5),[null,10,10,25]);
// chart geometry: trimmed, spans padL..W-padR
const plot={id:'t1',habitIds:['steps'],categoryId:'',chart:'line',range:'30',bucket:'day',agg:'avg',ma5:true,ma15:true,scale:'raw'};
const out=H.chartHtml(plot,false);
assert(out.includes('data-scrub='),'scrub data');
assert(out.includes('MA5')&&out.includes('MA15')&&out.includes('chart-toggle'),'toggles');
assert(out.includes('chart-isolate'),'legend isolate');
assert(out.includes('chart-expand'),'expand btn');
const pts=[...out.matchAll(/<circle cx="([\d.]+)"/g)].map(m=>+m[1]);
assert(pts.length>=10,'points '+pts.length);
assert(Math.min(...pts)<=35,'starts at left edge '+Math.min(...pts));
assert(Math.max(...pts)>=350,'ends at right edge '+Math.max(...pts));
const ylabels=[...out.matchAll(/text-anchor="end"[^>]*>([^<]+)</g)].map(m=>m[1]);
assert(ylabels.length>=4,'y ticks '+ylabels);
// multi-habit auto % of high
const out2=H.chartHtml({...plot,id:'t2',habitIds:['steps','vit'],scale:'auto'},false);
assert(out2.includes('% high'),'pct scale label'); assert(out2.includes('100%'),'pct axis');
// scrub + pointer handlers registered
assert(handlers.pointerdown&&handlers.pointermove&&handlers.pointerup,'scrub handlers');
assert(handlers.keydown,'esc handler');
// navigation traps: expand close fixed + backdrop + esc in source/css
assert(src.includes('data-act="chart-close"')&&src.includes('closeExpand'),'close expand');
assert(css.includes('.chart-close{position:sticky'),'fixed close');
assert(html.includes('habits-2-v10')&&html.includes('styles.css?v=10')&&html.includes('app.js?v=10'),'version bump v10'); assert(html.includes('data-view="daily"'),'daily tab');
console.log('smoke ok: points',pts.length,'span',Math.min(...pts),'-',Math.max(...pts),'ylabels',ylabels.join(','));

// v3: stacked % bars (each series % of own high, then stacked -> axis >100, scrub % + raw)
const stacked=H.chartHtml({id:'st1',name:'Sq+Pu',habitIds:['sq','pu'],categoryId:'',chart:'stacked-bar',range:'30',bucket:'day',agg:'avg',scale:'pct',stacked:true},false);
assert(stacked.includes('200%'),'stacked pct axis to 200: '+[...stacked.matchAll(/text-anchor="end"[^>]*>([^<]+)</g)].map(m=>m[1]));
assert((stacked.match(/<rect/g)||[]).length>=20,'stacked rects');
const scrub=JSON.parse(stacked.match(/data-scrub="([^"]+)"/)[1].replace(/&quot;/g,'"'));
assert(scrub.pct&&scrub.series.length===2,'scrub pct series');
assert(scrub.series[0].vals.at(-1)===100&&scrub.series[0].raw.at(-1)===50,'pct 100 raw 50');
assert(scrub.series[1].vals.at(-1)===100&&scrub.series[1].raw.at(-1)===25,'pu pct100 raw25');
// grouped bars raw
const grouped=H.chartHtml({id:'g1',habitIds:['sq','pu'],categoryId:'',chart:'grouped-bar',range:'30',bucket:'day',agg:'avg',scale:'raw'},false);
assert((grouped.match(/<rect/g)||[]).length>=20,'grouped rects');
// sanitize stacked-bar implies stacked+pinned preserved
const san=H.sanitizePlot({name:'x',habitIds:['sq'],chart:'stacked-bar',scale:'pct',pinned:true});
assert(san.stacked===true&&san.pinned===true&&san.chart==='stacked-bar','sanitize');
// bento: every card expandable + design tile + pinned mini controls
const bento=H.bentoHtml();
for(const k of ['tile:dow','tile:recent','tile:habits','habit:steps','habit:sq']) assert(bento.includes('data-key="'+k+'"'),'bento expand '+k);
assert(!bento.includes('tile:calendar')&&!bento.includes('tile:categories')&&!bento.includes('Avg done'),'useless aggregates removed');
assert(!src.includes('donutHtml')&&!src.includes('heatGrid'),'dead aggregate code removed');
assert(bento.includes('global-range')&&bento.includes('>1W<')&&bento.includes('>YTD<')&&bento.includes('>1Y<'),'global range bar');
assert(bento.includes('goto-daily'),'today tile to daily');
assert(bento.includes('Design a mini plot')&&bento.includes('preset-plot'),'design tile presets');
assert(bento.includes('Squats + Push-ups')&&bento.includes('Steps + Push-ups'),'preset names');
assert(bento.includes('mini-tile')&&bento.includes('Unpin')&&bento.includes('data-act="edit"'),'pinned mini controls');
// nav traps: close paths for tile/habit expand reuse chart-close/backdrop/esc
assert(src.includes('tileExpandHtml')&&src.includes('chart-close')&&handlers.keydown,'expand close paths');
console.log('v3 ok: stacked% axis, bento expand keys, pinned mini');

// v4 range math
const ytd=H.boundsFor('ytd'); const now=new Date();
assert(ytd.from.getMonth()===0&&ytd.from.getDate()===1&&ytd.from.getFullYear()===now.getFullYear(),'YTD from Jan1');
assert(Math.round((H.boundsFor('365').to-H.boundsFor('365').from)/86400000)===364,'1Y span');
assert(Math.round((H.boundsFor('7').to-H.boundsFor('7').from)/86400000)===6,'1W span');
assert(H.rangeLabel('ytd')==='YTD'&&H.rangeLabel('7')==='1W','range labels');
// per-plot override vs global vs own
const st=H.getStore(); st.settings.defaultRange='30'; st.plotRanges={};
assert(H.effectiveRange({id:'x1',range:'global'})==='30','follow global');
st.plotRanges['x1']='90'; assert(H.effectiveRange({id:'x1',range:'global'})==='90','override wins');
assert(H.effectiveRange({id:'x2',range:'7',rangeOwn:true})==='7','own range');
assert(H.effectiveRange({id:'mini1',range:'30'})==='30','pinned follows global default');
st.settings.defaultRange='90'; assert(H.effectiveRange({id:'mini1',range:'30'})==='90','pinned follows global change');
st.settings.defaultRange='30'; st.plotRanges={};
// expanded header chips in source
assert(src.includes('plot-range')&&src.includes('rangeChipsHtml(ui.expandKey'),'expanded range chips');
// daily logging by step, merge not clobber
H.updateHabitConfig('pu',{step:5,category:'fitness',daily:true,unit:'reps'});
const iso=now.toISOString().slice(0,10); const before=st.journal.cells[`steps-${iso}`];
const puBefore=st.journal.cells[`pu-${iso}`]||0;
assert(H.logDelta('pu',iso,1)===puBefore+5,'log +step');
assert(H.logDelta('pu',iso,-1)===puBefore,'log -step');
assert(st.journal.cells[`steps-${iso}`]===before,'other cells untouched');
assert(H.setCellValue('pu',iso,42)===42&&H.setCellValue('pu',iso,null)===null,'direct edit + clear');
assert(H.logDelta('vit',iso,1)===0||H.logDelta('vit',iso,1)===1,'yesno toggle');
// config persistence shape + category change reflected
H.updateHabitConfig('sq',{category:'morning',daily:false,step:10,name:'Squats AM'});
assert(st.habitConfig.sq.category==='morning'&&st.journal.habits.find(h=>h.id==='sq').name==='Squats AM','config applied');
const rows=H.rowsHtml();
assert(rows.includes('Morning')&&rows.includes('habit-edit'),'rows category + edit btn');
assert(!rows.includes('gbar'),'group pct bar removed');
const daily=H.dailyHtml();
assert(daily.includes('daily-day')&&daily.includes('daily-today')&&daily.includes('log-delta')&&daily.includes('log-toggle')&&daily.includes('daily-filter'),'daily controls');
assert(daily.includes('+5'),'step label from config');
// nav traps: edit sheet close paths
assert(src.includes('edit-close')&&src.includes('closeEditSheet')&&css.includes('#editSheet'),'edit sheet close');
console.log('v4 ok: ranges, daily logging, editable rows, aggregates removed');

// v5/v9: opens counting (morning every open after 4 AM, night every open, 60s gap dedupe, day reset)
let pr={date:'',opens:0,lastOpenMs:0};
pr=H.recordOpen(pr,'2026-12-12',1000000); assert(pr.opens===1,'open1');
pr=H.recordOpen(pr,'2026-12-12',1030000); assert(pr.opens===1,'gap dedupe');
pr=H.recordOpen(pr,'2026-12-12',1200000); assert(pr.opens===2,'open2');
pr=H.recordOpen(pr,'2026-12-13',1300000); assert(pr.opens===1&&pr.date==='2026-12-13','day reset');
assert(H.promptWhenForHour(3)===''&&H.promptWhenForHour(4)==='morning'&&H.promptWhenForHour(19)==='morning'&&H.promptWhenForHour(20)==='night','3:59 no popup, 4:00 morning, night hour 20');
assert(H.shouldShowPrompt('morning',1,2)&&H.shouldShowPrompt('morning',10,2)&&!H.shouldShowPrompt('morning',10,0)&&!H.shouldShowPrompt('',10,2),'morning every open incl 10th, closed-out/before-4am no');
assert(H.shouldShowPrompt('night',1,1)&&H.shouldShowPrompt('night',9,1)&&!H.shouldShowPrompt('night',9,0),'night every open');
assert(H.normalizeReminder('morning')==='morning'&&H.normalizeReminder('night')==='night'&&H.normalizeReminder('x')==='','reminder normalize');
// reminder config + prompt items (logged/hidden close out)
H.updateHabitConfig('vit',{reminder:'morning'});
H.updateHabitConfig('steps',{reminder:'night'});
const todayIso=now.toISOString().slice(0,10);
H.setCellValue('vit',todayIso,null);
assert(H.promptItems('morning').some(h=>h.id==='vit'),'morning item pending');
H.setCellValue('vit',todayIso,1);
assert(!H.promptItems('morning').some(h=>h.id==='vit'),'logged closes out');
H.setCellValue('steps',todayIso,null);
assert(H.promptItems('night').some(h=>h.id==='steps'),'night item pending');
H.setHiddenToday('steps',true);
assert(H.isHiddenToday('steps')&&!H.promptItems('night').some(h=>h.id==='steps'),'hide closes out');
assert(H.dailyHtml().includes('Hidden for today'),'hidden section');
H.setHiddenToday('steps',false);
// pads: number parsing + digits
assert(H.parsePadNumber('37,719')===37719&&H.parsePadNumber('179.1')===179.1&&H.parsePadNumber('')===null&&H.parsePadNumber('.')===null,'number parse');
assert(H.padDigitsNext('37','7')==='377'&&H.padDigitsNext('37.','.')==='37.'&&H.padDigitsNext('377','back')==='37'&&H.padDigitsNext('377','clear')===''&&H.padDigitsNext('','.')==='0.','pad digits');
// time pad: seconds storage, all entry forms
assert(H.parseDurationSeconds('6:45')===24300&&H.parseDurationSeconds('6h45')===24300&&H.parseDurationSeconds('6h 45m')===24300,'duration h:m');
assert(H.parseDurationSeconds('6.75')===24300&&H.parseDurationSeconds('405')===24300&&H.parseDurationSeconds('7')===25200&&H.parseDurationSeconds('45m')===2700,'duration alt forms');
assert(H.parseDurationSeconds('')===null&&H.parseDurationSeconds('6:75')===null,'duration invalid');
// wiring: popup/pad close traps, reminder edit, iOS inputmodes, no-overlap css
for(const a of ['prompt-close','prompt-hide','prompt-toggle','prompt-edit','pad-key','pad-save','pad-clear-value','unhide-today']) assert(src.includes('data-act="'+a+'"')||src.includes('act === "'+a+'"'),'act '+a);
assert(src.includes('Not now')&&src.includes('closePrompt')&&src.includes('closePad')&&src.includes('visibilitychange'),'prompt close paths');
assert(src.includes('ehReminder')&&src.includes('Morning — every open after 4 AM')&&src.includes('every open after 8 PM'),'reminder edit sheet');
assert(src.includes('inputmode="decimal"')&&src.includes('inputmode="numeric"'),'ios pads');
assert(css.includes('.prompt-row{')&&css.includes('minmax(0,1fr)')&&css.includes('.pad-grid{'),'tight css');
console.log('v5 ok: prompt opens/night, hide/logged close-out, number+time pads');

// v6: tap name in Daily opens settings, favorite via config overlay
H.updateHabitConfig('pu',{pinned:true,category:'fitness'});
assert(st.habitConfig.pu.pinned===true&&st.journal.habits.find(h=>h.id==='pu').pinned===true,'favorite config round-trip');
const daily6=H.dailyHtml();
assert(daily6.includes('nm-edit')&&daily6.includes('data-act="habit-edit"'),'daily name tap edit');
assert(daily6.includes('★'),'favorite star in daily');
assert(H.rowsHtml().includes('★'),'favorite star in rows');
assert(src.includes('ehFav')&&src.includes('c.pinned'),'edit sheet favorite + overlay');
assert(css.includes('.nm-edit'),'nm-edit css');
H.updateHabitConfig('pu',{pinned:false});
assert(st.journal.habits.find(h=>h.id==='pu').pinned===false,'unfavorite');
console.log('v6 ok: daily tap-name settings, favorite overlay + stars');

// v7 custom plot pinning: preset instant-pin dedupe + Bento card; pin bar visible in builder
const plotsBefore=st.plots.length;
const p1=H.pinPreset('Steps + Push-ups %',['steps','pu']);
assert(p1.pinned===true&&st.plots.length===plotsBefore+1,'preset pins new');
const p2=H.pinPreset('Steps + Push-ups %',['steps','pu']);
assert(p2.id===p1.id&&st.plots.length===plotsBefore+1,'preset dedupe');
const bento2=H.bentoHtml();
assert(bento2.includes('id="pinned-'+p1.id+'"')&&bento2.includes('Steps + Push-ups %'),'pinned card in Bento');
assert(bento2.includes('📌')&&bento2.includes('tap = pin to Bento'),'pin affordance');
assert(src.includes('📌 Save &amp; pin to Bento')&&src.includes('data-act="save-plot"'),'prominent pin bar');
assert(src.includes('goBentoPinned')&&src.includes('Pin to Bento'),'pin navigates/labels');
assert(css.includes('.pin-bar')&&css.includes('.just-pinned'),'pin css');
console.log('v7 ok: preset instant pin, dedupe, Bento card');

// v8: expanded view has NO redundant full-expand button (already expanded)
const expOut=H.chartHtml(plot,false,true);
assert(!expOut.includes('chart-expand')&&!expOut.includes('⛶'),'expanded: no expand btn');
assert(expOut.includes('chart-toggle')&&expOut.includes('chart-isolate')&&expOut.includes('data-scrub='),'expanded keeps toggles/legend/scrub');
assert(out.includes('chart-expand')&&out.includes('⛶'),'non-expanded keeps expand btn');
assert(src.includes('chartHtml(plot, false, true)'),'paintExpand renders expanded variant');
console.log('v8 ok: no expand btn inside expanded view');

// v9: morning popup every open after 4 AM until closed out; no same-open re-spam
assert(src.includes('PROMPT_MORNING_HOUR = 4')&&!src.includes('PROMPT_MORNING_OPENS'),'no first-3 limit');
assert(src.includes('shownOpen === opens'),'rapid toggle dedupe');
console.log('v9 ok: morning every open after 4 AM');

// v10: prominent Graph builder on Bento first screen + arrange whole grid
const cardIds=h=>[...h.matchAll(/data-card="([^"]+)"/g)].map(m=>m[1]);
let b10=H.bentoHtml();
assert(b10.indexOf('builder-bar')>-1&&b10.indexOf('builder-bar')<b10.indexOf('global-range')&&b10.indexOf('builder-bar')<b10.indexOf('class="bento"'),'builder bar first on Bento');
assert(b10.includes('+ Graph builder')&&b10.includes('data-act="design-plot"')&&b10.includes('⇅ Arrange')&&b10.includes('data-act="arrange-toggle"'),'builder + arrange entry');
assert(!b10.includes('bento-move'),'no arrange controls until Arrange tapped');
let ids10=cardIds(b10);
assert.deepEqual(ids10.slice(0,7),['tile:habits','tile:today','tile:streak','tile:logged','tile:dow','tile:recent','tile:design'],'builtin default order '+ids10);
assert(ids10.includes('plot:mini1')&&ids10.some(i=>i.startsWith('habit:')),'pinned + habit cards arrangeable');
assert(new Set(ids10).size===ids10.length,'card ids unique');
// arrange mode: every card (builtin/pinned/habit) gets ◀ ▶ ↔, ends disabled, taps suppressed
H.setArrangeMode(true); const ba=H.bentoHtml(); const aids=cardIds(ba);
assert(ba.includes('bento arranging')&&ba.includes('✓ Done')&&ba.includes('data-act="bento-reset"'),'arrange mode bar');
assert((ba.match(/data-act="bento-move"/g)||[]).length===aids.length*2,'move controls on every card');
assert((ba.match(/data-act="bento-width"/g)||[]).length===aids.length,'width toggle on every card');
assert(ba.includes('data-id="'+aids[0]+'" data-dir="-1" disabled'),'first card ◀ disabled');
assert(ba.includes('data-id="'+aids.at(-1)+'" data-dir="1" disabled'),'last card ▶ disabled');
assert(!ba.includes('data-act="goto-daily"'),'arranging suppresses card tap actions');
assert(src.includes('ui.arranging = false; renderMain'),'Esc exits arrange');
// move persists + repaints in new order; boundaries no-op
assert(H.moveBentoCard(aids[0],-1,aids)===false,'move past start no-op');
assert(H.moveBentoCard('tile:recent',-1,aids)===true,'move recent earlier');
assert(st.bentoLayout.order.indexOf('tile:recent')===aids.indexOf('tile:recent')-1,'order persisted in store');
assert(cardIds(H.bentoHtml()).indexOf('tile:recent')===aids.indexOf('tile:recent')-1,'repaint shows new order');
// width half/full persists (habit 1->2, recent default 2->1)
assert(H.bentoWidth('habit:steps',1)===1&&H.toggleBentoWidth('habit:steps',1)===2,'habit to full');
assert(new RegExp('class="tile[^"]* w2"[^>]*data-card="habit:steps"').test(H.bentoHtml()),'full habit card w2');
assert(H.toggleBentoWidth('tile:recent',2)===1,'recent to half');
assert(!new RegExp('class="tile[^"]* w2"[^>]*data-card="tile:recent"').test(H.bentoHtml()),'half recent drops w2');
// new card slots at default spot, not below arranged grid; junk layout sanitized
const withNew=H.bentoOrderedIds([...st.bentoLayout.order.slice(0,3),'plot:new1',...st.bentoLayout.order.slice(3)]);
assert(withNew.indexOf('plot:new1')===3,'new pinned slots in at default position');
assert.deepEqual(H.sanitizeBentoLayout({order:['a','a','',7],width:{a:2,b:3,c:'1'}}),{order:['a','7'],width:{a:2,c:1}},'layout sanitize');
assert.deepEqual(H.sanitizeBentoLayout(null),{order:[],width:{}},'layout sanitize empty');
// reset + exit arrange restores defaults/taps
H.resetBentoLayout(); H.setArrangeMode(false);
assert.deepEqual(cardIds(H.bentoHtml()).slice(0,7),ids10.slice(0,7),'reset restores default order');
assert(H.bentoHtml().includes('data-act="goto-daily"'),'taps back after Done');
assert(H.key==='habits-2-v1'&&src.includes('bentoLayout: sanitizeBentoLayout(store.bentoLayout)'),'storage key preserved, layout in payload');
// empty + one-habit states still render builder/builtins, no crash
const savedHabits=st.journal.habits;
st.journal.habits=[]; const bEmpty=H.bentoHtml();
assert(bEmpty.includes('+ Graph builder')&&cardIds(bEmpty).includes('tile:design')&&!cardIds(bEmpty).some(i=>i.startsWith('habit:')),'zero habits bento');
st.journal.habits=savedHabits.slice(0,1); const bOne=H.bentoHtml();
assert(cardIds(bOne).filter(i=>i.startsWith('habit:')).length===1,'one habit bento');
st.journal.habits=savedHabits;
// phone width math 320/390: 2 cols, main pad 4+4, gap 4; arrange row fits a half card
for(const W of [320,390]){const col=(W-8-4)/2; assert(col>140&&2*col+4===W-8,'grid math '+W); assert(34+34+34+2*3<=col-14,'arrange acts fit half card '+W);}
assert(css.includes('.builder-bar{display:flex')&&css.includes('min-width:0')&&!css.includes('.builder-bar{position:fixed'),'builder bar in-flow, shrinkable caption');
assert(css.includes('.arrange-acts button')&&css.includes('@media (max-width:380px){.builder-btn'),'tight arrange css');
console.log('v10 ok: builder bar first, arrange move/width/reset all cards, empty/one states');
