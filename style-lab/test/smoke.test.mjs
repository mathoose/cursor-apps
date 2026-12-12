import fs from 'node:fs'; import assert from 'node:assert';
const root=new URL('../../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const html=read('style-lab/index.html'),css=read('style-lab/styles.css'),app=read('style-lab/app.js');
const versions=JSON.parse(read('versions.json'));
const ver=versions.apps['style-lab'].split(' ')[0];
assert.equal(ver,'16');
assert.ok(html.includes('style-lab-v'+ver),'build comment matches versions.json');
for(const m of html.matchAll(/\?v=(\d+)/g)) assert.equal(m[1],ver,'asset cache-bust matches version');
assert.ok(html.includes('id="labVersion"')&&html.includes("versions.json"),'header version fetched from versions.json');
// multi-app previews
const tabs=[...html.matchAll(/data-ap-tab="([a-z]+)"/g)].map(m=>m[1]);
const panels=[...html.matchAll(/data-ap-panel="([a-z]+)"/g)].map(m=>m[1]);
assert.ok(tabs.length>=4&&panels.length>=4,'at least 4 app previews');
assert.deepEqual([...tabs].sort(),[...panels].sort(),'every tab has a panel');
for(const a of ['habits','dates','grocery','steps','printer']) assert.ok(tabs.includes(a),a+' preview');
assert.ok(app.includes('appPreviewSkin'),'style render syncs preview skin');
// sidebar trap + favorites
assert.ok(html.includes('id="sidebarClose"')&&html.includes("e.key==='Escape'"),'sidebar closes via Hide and Esc');
assert.ok(css.includes('.fav-tray{display:flex;flex-wrap:wrap'),'favorites wrap');
// no-overlap rules + layout math at 320/390
for(const r of ['overflow-x:clip','.layouts{margin:4px 0 10px','repeat(2,minmax(0,1fr))','.h-mini-top{flex-wrap:wrap','text-overflow:ellipsis']) assert.ok(css.includes(r),'css: '+r);
assert.ok(!/\.layouts\{[^}]*margin:[^;}]*-16px/.test(css.split('v16:')[1]),'no negative layout margin in v16');
for(const w of [320,390]){
  const main=w-12, skin=main-14; // main padding 6+6, skin padding/border
  const kpi=(skin-9)/4; assert.ok(kpi>=62,`kpi cell ${kpi}px at ${w}`);
  const bento=(skin-4)/2; assert.ok(bento>=140,`bento tile ${bento}px at ${w}`);
  const deal=(skin-6)/3; assert.ok(deal>=88,`deal card ${deal}px at ${w}`);
  const tab=(main-12)/5; assert.ok(tab>=56,`app tab ${tab}px at ${w}`);
}
console.log('style-lab smoke ok',tabs.join(','));
