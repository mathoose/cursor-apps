import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const feed=JSON.parse(fs.readFileSync(new URL('../feed.json',import.meta.url),'utf8'));
assert(!html.includes('text-overflow:ellipsis'),'no ellipsis truncation');
assert(html.includes('flex-wrap:nowrap;overflow-x:auto'),'filters one scroll row');
assert(html.includes('v15 · Dec 27, 2026'));
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const els={}; const mk=()=>({innerHTML:'',textContent:'',value:'',querySelectorAll:()=>[],focus(){},setSelectionRange(){}});
const sandbox={console,location:{hash:''},localStorage:{getItem:k=>k==='cursor-apps-launcher-meta-v1'?JSON.stringify({lastExportedAt:new Date().toISOString()}):null},
 document:{getElementById:id=>els[id]??=mk(),querySelectorAll:()=>[],createElement:()=>({}),head:{appendChild(){}}},
 fetch:u=>Promise.resolve({ok:true,json:()=>Promise.resolve(u.includes('feed')?feed:u.includes('apps.json')?{apps:[{id:'habit-journal',name:'Habit Journal'}]}:{})})};
vm.createContext(sandbox); vm.runInContext(script,sandbox);
await new Promise(r=>setTimeout(r,30));
const list=els.list.innerHTML, filt=els.filters.innerHTML;
assert(list.includes(feed.entries[1].summary),'full summary, not truncated');
assert(list.includes('<details class="fold"><summary>'),'each row is a closed title');
assert(!list.includes('class="fold" open'),'the feed opens collapsed');
assert((list.match(/<details class="fold">/g)||[]).length===feed.entries.length,'every entry is one row');
const newest=feed.entries.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dp=newest.date.split('-');
assert(list.includes(newest.title)&&list.includes(months[+dp[1]-1]+' '+ +dp[2]),'title and date of change');
assert(list.includes('href="../project-hub/"')&&list.includes('href="../project-hub/#export"'),'open+export links');
assert(list.includes('href="../habit-journal/#export"'),'habit export link');
assert(list.includes('Last export'),'per-card export status');
assert(filt.includes('<select id="projSel"')&&filt.includes('type="search"'),'select+search');
assert(!filt.includes('data-tag='),'no chip wall');
assert((filt.match(/<button/g)||[]).length===3,'only All/Apps/3D buttons');
assert(els.expStatus.textContent.includes('today'),'top last-export status');
// shell #export
const shell=fs.readFileSync(new URL('../../apps-shell.js',import.meta.url),'utf8');
let downloaded=0,domReady=null;
const sb2={console,URL,fetch:()=>Promise.resolve({ok:false}),getComputedStyle:()=>({display:'none'}),history:{replaceState(){}},location:{hash:'#export',pathname:'/cursor-apps/jot/',search:''},
 AppsBackup:{exportAll:()=>({}),defaultFilename:()=>'b.json',downloadBundle:()=>downloaded++},
 document:{documentElement:{style:{setProperty(){}}},addEventListener:(e,f)=>{if(e==='DOMContentLoaded')domReady=f},querySelectorAll:()=>[],querySelector:()=>null,createElement:()=>({style:{},appendChild(){},setAttribute(){},addEventListener(){},classList:{add(){}}}),body:{appendChild(){},classList:{add(){}},style:{}},head:{appendChild(){}}}};
sb2.window=sb2; sb2.window.addEventListener=()=>{}; sb2.window.location=sb2.location;
vm.createContext(sb2); vm.runInContext(shell,sb2); domReady();
assert(downloaded===1,'#export downloads backup once');
console.log('project-hub v7 smoke OK');
