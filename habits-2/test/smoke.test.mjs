import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert';
const src=fs.readFileSync(new URL('../app.js',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
// seed: Steps only last 12 of 30 days (screenshot case)
const cells={}; const today=new Date();
for(let i=11;i>=0;i--){const d=new Date(today);d.setDate(d.getDate()-i);
 const iso=d.toISOString().slice(0,10); cells[`steps-${iso}`]=20000+i*1000; cells[`vit-${iso}`]=1;}
const store={settings:{view:'plots'},plots:[],openGroups:{},expanded:[],
 journal:{habits:[{id:'steps',name:'Steps',type:'number',category:'fitness'},{id:'vit',name:'Vitamins',type:'yesno',category:'health'}],cells,cellNotes:{},categories:[]}};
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
assert(html.includes('habits-2-v2'),'version bump');
console.log('smoke ok: points',pts.length,'span',Math.min(...pts),'-',Math.max(...pts),'ylabels',ylabels.join(','));
