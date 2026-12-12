import fs from 'node:fs'; import assert from 'node:assert';
const root=new URL('../../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const html=read('style-lab/index.html'),css=read('style-lab/styles.css'),app=read('style-lab/app.js');
const versions=JSON.parse(read('versions.json'));
const ver=versions.apps['style-lab'].split(' ')[0];
assert.equal(ver,'18');
assert.ok(html.includes('style-lab-v'+ver),'build comment matches versions.json');
for(const m of html.matchAll(/\?v=(\d+)/g)) assert.equal(m[1],ver,'asset cache-bust matches version');
assert.ok(html.includes('id="labVersion"')&&html.includes("versions.json"),'header version fetched from versions.json');
// multi-app previews
const tabs=[...html.matchAll(/data-ap-tab="([a-z]+)"/g)].map(m=>m[1]);
const panels=[...html.matchAll(/data-ap-panel="([a-z]+)"/g)].map(m=>m[1]);
assert.ok(tabs.length>=4&&panels.length>=4,'at least 4 app previews');
assert.deepEqual([...tabs].sort(),[...panels].sort(),'every tab has a panel');
for(const a of ['habits','dates','grocery','steps','printer','jot']) assert.ok(tabs.includes(a),a+' preview');
assert.ok(app.includes('appPreviewSkin'),'style render syncs preview skin');
// sidebar trap + favorites
assert.ok(html.includes('id="sidebarClose"')&&html.includes("e.key==='Escape'"),'sidebar closes via Hide and Esc');
assert.ok(css.includes('.fav-tray{display:flex;flex-wrap:wrap'),'favorites wrap');
// no-overlap rules + layout math at 320/390
for(const r of ['overflow-x:clip','.layouts{margin:4px 0 10px','repeat(2,minmax(0,1fr))','.h-mini-top{flex-wrap:wrap','text-overflow:ellipsis']) assert.ok(css.includes(r),'css: '+r);
assert.ok(!/\.layouts\{[^}]*margin:[^;}]*-16px/.test(css.split('v16:')[1]),'no negative layout margin in v16');
// v17 split changes view + tight panel
for(const r of ['body.changes-open{display:grid;grid-template-columns:42% 58%','body.changes-open main{','zoom:.52','body.changes-open .sidebar{','grid-column:2','@media (max-width:340px)','.sidebar .theme-chip{min-height:28px','.sidebar .guide-grid{grid-template-columns:repeat(3,minmax(0,1fr))','.sidebar .save-form button{min-height:30px','-webkit-line-clamp:2']) assert.ok(css.includes(r),'v17 css: '+r);
assert.ok(html.includes("classList.toggle('changes-open'"),'toggle sets split class');
assert.ok(html.includes('setOpen(false)'),'Hide/Esc close split');
for(const w of [360,390,430]){const prev=w*.42,panel=w*.58;assert.ok(prev>=150,`mini preview ${prev}px at ${w}`);const tile=(panel-10-6)/3;assert.ok(tile>=64,`idea tile ${tile}px at ${w}`);const eff=prev/.52;assert.ok(eff>=280,`preview effective layout ${eff}px at ${w}`);}
for(const w of [320,390]){
  const main=w-12, skin=main-14; // main padding 6+6, skin padding/border
  const kpi=(skin-9)/4; assert.ok(kpi>=62,`kpi cell ${kpi}px at ${w}`);
  const bento=(skin-4)/2; assert.ok(bento>=140,`bento tile ${bento}px at ${w}`);
  const deal=(skin-6)/3; assert.ok(deal>=88,`deal card ${deal}px at ${w}`);
  const tab=(main-15)/6; assert.ok(tab>=44,`app tab ${tab}px at ${w}`); const post=(skin-14)/3; assert.ok(post>=88,`post-it ${post}px at ${w}`);
}

// v18: no example links, rich mocks, comments, one save, principles, graph variants
assert.ok(!html.includes('Examples:'),'example links removed');
assert.ok(!html.includes('Saved looks')&&!html.includes('Save theme'),'theme/look split removed');
assert.ok(html.includes('My styles')&&html.includes('Save style')&&html.includes('One save for everything'),'one save UI');
for(const r of ['Minimal empty space','Tight rows','Max info in one place','No round bubbles','Top/bottom never cover content']) assert.ok(html.includes(r),'principle '+r);
const mocks=[...html.matchAll(/data-mock="([a-z]+:[a-z]+)"/g)].map(m=>m[1]);
assert.ok(mocks.length>=17,'mock sections '+mocks.length);
for(const k of ['habits:plot','dates:map','dates:slider','grocery:chart','steps:gauge','steps:chart','printer:queue','jot:board']) assert.ok(mocks.includes(k),'mock '+k);
assert.ok((html.match(/ap-chart/g)||[]).length>=3,'charts in mocks');
for(const r of ['mock-heart','mock-comment-btn','toggleCommentEditor','commentsText','state.comments','My comments']) assert.ok(app.includes(r),'comment '+r);
assert.ok(app.includes('data.themes')&&app.includes('data.savedLooks')&&app.includes('byName'),'migration merge+dedupe');
assert.ok(app.includes('Arcade')===false,'no hardcoded seed names needed');
for(const r of ['GRAPHS','data-graph="bars"','data-graph="dots"','data-graph="area"','density: "max"','Locked principles (always)']) assert.ok((app+css).includes(r),'graph/principle '+r);
assert.ok(css.includes('grid-template-columns:repeat(6,minmax(0,1fr))'),'6 app tabs one row');
console.log('style-lab smoke ok',tabs.join(','),mocks.length+' mock sections');

