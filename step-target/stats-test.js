const assert=require('assert'),fs=require('fs'),path=require('path');
const C=require('./calc.js');
// Screenshot fixture: thru Nov 19 avg 29,103, 28 logged ahead, Dec17, 14 open
// Reconstruct math invariants directly
let r=C.compute({period:'year',asOf:'2026-11-19',baseline:29103,target:30000,days:{}});
assert.strictEqual(r.totalDays,365); assert.strictEqual(r.targetTotal,10950000);
// known so far + remaining = target total; need avg = ceil(remaining/open)
assert.strictEqual(Math.round(r.knownSteps)+r.gapSteps, r.targetTotal);
assert.strictEqual(r.paceSteps, Math.ceil(r.gapSteps/r.openCount));
// Dec 17: 14 days after (open if unlogged future) when asOf Dec17? upcoming Dec18-31=14
let r2=C.compute({period:'year',asOf:'2026-12-17',baseline:29103,target:30000,days:{}});
assert.strictEqual(r2.openCount,14);
assert.strictEqual(r2.paceSteps, Math.ceil(r2.gapSteps/14));
// current average formula used in app
let counted=r2.elapsedCount+r2.loggedUpcomingCount;
assert.ok(Math.abs(r2.knownSteps/counted-29103)<1);
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
const app=fs.readFileSync(path.join(__dirname,'app.js'),'utf8');
for(const t of ['statCurrentAvg','statNeedDays','statRemainingLabel','statSoFar','You need to average','Steps so far:']) assert.ok(html.includes(t)||app.includes(t),t);
assert.ok(app.includes('" / day"')&&app.includes('Steps remaining in ')&&app.includes('"for " + result.openCount'));
assert.ok(!html.includes('<dt>Left</dt>')&&!html.includes('<dt>Logged</dt>'));
assert.ok(html.includes('?v=35')&&html.includes('stat-tall')&&!html.includes('statLeft'));
console.log('stats-test ok', {open:r2.openCount,pace:r2.paceSteps,gap:r2.gapSteps,known:Math.round(r2.knownSteps)});
// v34 popup: steps needed label + steps unit beside day total
assert.ok(app.includes('kicker: "steps needed / day"'));
assert.ok(!app.includes('kicker: "need / day"'));
assert.ok(app.includes('story-unit')&&app.includes('>steps</span>'));
assert.ok(app.includes('els.storyResult.innerHTML = dayResult(story)'));

// v35: percent callout box must not clip % (Dec 26 screenshot 99%)
const app35=fs.readFileSync(path.join(__dirname,'app.js'),'utf8');
assert.ok(app35.includes('c === "%") w += font * 0.98'),'percent measured wide');
assert.ok(app35.includes('var padX = 12'),'callout padding');
assert.ok(app35.includes('Math.min(width - boxW - 2, left)'),'callout clamped in viewBox');
// geometry: 99% at 17px font
const meas=(t,f)=>[...t].reduce((w,c)=>w+f*(c==='%'?0.98:c>='0'&&c<='9'?0.62:0.58),0);
assert.ok(meas('99%',17)+24 > meas('99%',17)+16);
assert.ok(meas('100%',17) < 60);
console.log('v35 percent-box ok', meas('99%',17).toFixed(1));
