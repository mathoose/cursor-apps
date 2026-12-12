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
assert(html.includes('habits-2-v4'),'version bump'); assert(html.includes('data-view="daily"'),'daily tab');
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
assert(bento.includes('mini-tile')&&bento.includes('move-pinned')&&bento.includes('Unpin'),'pinned mini controls');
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
