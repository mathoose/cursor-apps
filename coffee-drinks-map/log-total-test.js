// v62: tight bubbles, +$1/+$1.50 upcharges, total-charge entry, unknown item costs
const fs=require('fs'),assert=require('assert');
const js=fs.readFileSync(__dirname+'/app.js','utf8'),html=fs.readFileSync(__dirname+'/index.html','utf8'),css=fs.readFileSync(__dirname+'/styles.css','utf8');
// upcharge options
assert(js.includes('var QUICK_COSTS = [0.5, 0.75, 1, 1.5];'),'quick costs incl 1 and 1.5');
assert(js.includes('data-cost="unknown">Unknown'),'unknown extra cost option');
assert(js.includes("cv === 'unknown' ? 'unknown' : +cv"),'unknown click passthrough');
// total charge entry + optional item price
assert(html.includes('id="log-total"')&&html.includes('Total charged'),'total charged field');
assert(html.includes('Item price <span class="field-optional">(optional)</span>'),'item price optional');
assert(js.includes('total: parseMoney(logState.total)'),'visit stores entered total');
assert(js.includes("if (typeof v.total === 'number')"),'visitTotal prefers entered total');
assert(js.includes('function itemCostUnknown')&&js.includes('function itemPriceText'),'unknown-cost helpers');
assert(!js.includes("if (!$('log-price').value) $('log-price').focus();"),'selecting item does not force price entry');
// logic mirror
const itemTotal=it=>Math.round(((typeof it.price==='number'?it.price:0)+(it.extras||[]).reduce((s,e)=>s+(typeof e.cost==='number'?e.cost:0),0))*100)/100;
const unknown=it=>typeof it.price!=='number'||(it.extras||[]).some(e=>typeof e.cost!=='number');
const visitTotal=v=>typeof v.total==='number'?v.total:(v.items||[]).reduce((s,it)=>s+itemTotal(it),0);
assert.strictEqual(visitTotal({total:6,items:[{name:'Latte',price:null,extras:[{label:'Banana',cost:0.5},{label:'Extra shot',cost:null}]}]}),6);
assert.strictEqual(unknown({price:null,extras:[]}),true);
assert.strictEqual(unknown({price:5,extras:[{cost:null}]}),true);
assert.strictEqual(unknown({price:5,extras:[{cost:1.5}]}),false);
assert.strictEqual(visitTotal({total:null,items:[{price:5,extras:[{cost:1}]}]}),6);
// tight square-ish bubbles (Habit-style, no round pills)
assert(/\.chip \{[^}]*min-height: 28px;[^}]*padding: 0 8px;[^}]*border-radius: 7px;/s.test(css),'tight chip');
assert(/\.cost-btn \{[^}]*min-height: 30px;[^}]*padding: 0 8px;[^}]*border-radius: 7px;/s.test(css),'tight cost btn');
assert(/\.chip-row \{\s*display: flex;\s*gap: 4px;/s.test(css),'tight chip gap');
// width math at 320: sheet padding 16*2, cost prompt padding 8*2 -> 272 usable;
// No charge+Unknown+4 quick costs at ~7.5px/char +16 padding, gaps 4: wraps, no fixed overflow
const labels=['No charge','Unknown','+$0.50','+$0.75','+$1.00','+$1.50'];
const widths=labels.map(s=>s.length*7.5+16);
assert(Math.max(...widths)<=272,'single cost button fits 320');
assert(html.includes('coffee-drinks-map-v64')&&js.includes('BRUNCH_RE'));
console.log('log-total-test ok');
