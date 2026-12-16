import fs from 'node:fs'; import vm from 'node:vm'; import assert from 'node:assert';
const base=new URL('../',import.meta.url).pathname;
function el(id){ return {id, innerHTML:'', textContent:'', hidden:false, disabled:false, checked:false, value:'',
 classList:{add(){},remove(){},toggle(){},contains(){return false}},
 style:{}, dataset:{}, parentElement:{clientWidth:358}, clientWidth:358, width:320, height:260,
 setAttribute(){}, getAttribute(){return null}, addEventListener(){}, querySelectorAll(){return []},
 getContext(){ return new Proxy({},{get:(t,k)=> (k in t? t[k] : ()=>{}), set:()=>true}); },
 getBoundingClientRect(){return {left:0,top:0,width:358,height:260}} }; }
const els={}; let domReady=null;
const purchases=[
 {id:'a1',symbol:'SQQQ',date:'2026-04-15',side:'buy',shares:10,price:47.5,amount:475,seq:1},
 {id:'m1',symbol:'SQQQ',date:'2026-05-12',side:'buy',shares:20,price:50,amount:1000,seq:1},
 {id:'n1',symbol:'SQQQ',date:'2026-11-30',side:'buy',shares:18.0046,price:43.69,amount:786.62,seq:1}];
const store={
 'stock-purchases-v1': JSON.stringify({version:1,hideDividends:false,purchases}),
 'stock-purchases-quotes-v1': JSON.stringify({SQQQ:{currency:'USD',regularMarketPrice:50.64,liveDate:'2026-12-15',fetchedAt:Date.now(),bars:[{date:'2026-12-15',close:50.64}],splits:[],dividends:[]}}),
 'stock-purchases-ui-v1': JSON.stringify({buyMode:'dollars',returnMode:'dollars'})};
const sandbox={console, setTimeout, clearTimeout, fetch:()=>Promise.reject(new Error('offline')),
 localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v},
 document:{getElementById:id=>els[id]??(els[id]=el(id)), addEventListener:(t,f)=>{if(t==='DOMContentLoaded')domReady=f;}},
 window:{addEventListener(){},devicePixelRatio:2,getSelection:()=>null}};
sandbox.window.document=sandbox.document; sandbox.globalThis=sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(base+'calc.js','utf8'),sandbox);
vm.runInContext(fs.readFileSync(base+'app.js','utf8'),sandbox);
domReady();
const chart=els.pairChart.innerHTML, summary=els.summary.innerHTML;
console.log(summary.replace(/<[^>]+>/g,' | '));
console.log(chart.replace(/<[^>]+>/g,' | ').slice(0,600));
assert.ok(!chart.includes('Apr'), 'April buy hidden by default');
assert.ok(chart.includes('May 12, 2026') && chart.includes('Nov 30, 2026'));
assert.ok((chart.match(/buy-card/g)||[]).length===2);
assert.ok(chart.includes('seg-grey') && chart.includes('seg up'));
assert.ok(!chart.includes('Before next'));
assert.ok(summary.includes('Since May 2026') && summary.includes('2 buys'));
assert.ok(els.pairLegend.innerHTML.includes('full width ='));
assert.ok(els.pairDetail.innerHTML.includes('Whole position'));
console.log('boot ok');
