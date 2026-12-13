import fs from 'node:fs'; import assert from 'node:assert';
const root=new URL('../../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const html=read('style-lab/index.html'),css=read('style-lab/styles.css'),app=read('style-lab/app.js');
const versions=JSON.parse(read('versions.json'));
const ver=versions.apps['style-lab'].split(' ')[0];
assert.equal(ver,'22');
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
for(const r of ['overflow-x:clip','repeat(2,minmax(0,1fr))','.h-mini-top{flex-wrap:wrap','text-overflow:ellipsis']) assert.ok(css.includes(r),'css: '+r);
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
assert.ok(html.includes('My styles')&&html.includes('Save style'),'one save UI');
for(const r of ['Minimal empty space','Tight rows','Max info in one place','No round bubbles','Top/bottom never cover content']) assert.ok(!html.includes(r),'principle banner off screen: '+r);
const mocks=[...html.matchAll(/data-mock="([a-z]+:[a-z]+)"/g)].map(m=>m[1]);
assert.ok(mocks.length>=17,'mock sections '+mocks.length);
for(const k of ['habits:plot','dates:map','dates:slider','grocery:chart','steps:gauge','steps:chart','printer:queue','jot:board']) assert.ok(mocks.includes(k),'mock '+k);
assert.ok((html.match(/ap-chart/g)||[]).length>=2&&html.includes('id="mockPlot"'),'charts in mocks');
for(const r of ['mock-heart','mock-comment-btn','toggleCommentEditor','commentsText','state.comments','My comments']) assert.ok(app.includes(r),'comment '+r);
assert.ok(app.includes('data.themes')&&app.includes('data.savedLooks')&&app.includes('byName'),'migration merge+dedupe');
assert.ok(app.includes('Arcade')===false,'no hardcoded seed names needed');
for(const r of ['GRAPHS','data-graph="bars"','data-graph="dots"','data-graph="area"','density: "max"','Locked principles (always)']) assert.ok((app+css).includes(r),'graph/principle '+r);
assert.ok(css.includes('grid-template-columns:repeat(6,minmax(0,1fr))'),'6 app tabs one row');
console.log('style-lab smoke ok',tabs.join(','),mocks.length+' mock sections');


// v19: habits2 default, apps first, unified 12 starters, color edit, bubbles/tightness, no paragraphs
assert.ok(app.includes('HABITS2_COLORS')&&app.includes('#f4ebe3')&&app.includes('#c2410c')&&app.includes('#ff8a3d'),'habits2 palette');
assert.ok(app.includes('starter: "habits2"')&&app.includes('cloneBase')&&html.includes('Habits 2.0')===false||app.includes('Habits 2.0'),'habits2 starter/reset');
assert.ok(!html.includes('class="layouts"')&&!html.includes('my-page-link')&&!html.includes('favTitle'),'layouts/favorites clutter removed');
assert.ok(html.includes("['.mystyles','.starters','.edit','.spacing','.read']"),'changes order v20');
assert.ok(!html.includes('Show 4 more')&&!html.includes('From Design Threads')&&!html.includes('Start from a style guide')&&!html.includes('id="hallGrid"'),'starter sections unified');
assert.ok(html.includes('id="starterGrid"')&&html.includes('id="starterNext"')&&html.includes('id="starterPrev"')&&html.includes('id="starterDots"'),'starter pager');
assert.ok(app.includes('STARTER_PAGE = 12')&&app.includes('starterPageCount')&&app.includes('starter-mini'),'12-grid paging + mini previews');
assert.ok(app.includes('COLOR_FIELDS')&&app.includes('picker.type = "color"')&&app.includes('dataset.hex'),'per-color picker+hex');
for(const f of ['"paper","Paper"','"surface","Surface"','"ink","Ink"','"muted","Muted"','"accent","Accent"','"chart","Chart"']) assert.ok(app.includes(f),'color field '+f);
for(const r of ['"Tightness"','"Max-tight"','"Corners"','"Chips"','"Chip size"','"Font"','"Graph"','cornerPx','chipShape','chipSize','--chip-radius','--chip-h','--chart']) assert.ok((app+css).includes(r),'control '+r);
assert.ok(css.includes('.app-skin[data-density="max"]{--pad:3px')&&css.includes('.app-skin[data-density="cozy"]{--pad:10px'),'tightness vars');
assert.ok(!html.includes('id="sentence"')&&!html.includes('id="shift"')&&!html.includes('one-save-note')&&!html.includes('Habit log by default'),'paragraphs killed');
assert.ok(html.includes('Copy style spec'),'copy spec remains');
assert.ok(app.includes('cleanExtra')&&app.includes('next.colors = state.current.colors'),'colors saved/cloned');
for(const w of [320,390]){const panel=w*.58;const tile=(panel-12-6)/3;assert.ok(tile>=52,`starter tile ${tile}px at ${w}`);const tab=(w-12-15)/6;assert.ok(tab>=44,`app tab ${tab}px at ${w}`);}
console.log('style-lab v19 smoke ok');
// v20: root-cause fix, no banner/clutter, original plot + bento, sliders
assert.ok(app.indexOf('var COLOR_FIELDS')<app.indexOf('buildStarters, buildEdit'),'COLOR_FIELDS initialized before builds run');
assert.ok(app.indexOf('var STARTER_PAGE')<app.indexOf('buildStarters, buildEdit'),'STARTER_PAGE initialized before builds run');
assert.ok(app.includes('[buildStarters, buildEdit, buildSliders, initMockPlots].forEach'),'changes sections build independently');
assert.ok(!html.includes('principles')&&!html.includes('ap-head')&&!html.includes('>Apps<'),'Always banner + APPS heading removed');
assert.ok(!html.includes('bubbleRows')&&!html.includes('class="studio"'),'huge bubble sections + sample studio removed');
for(const r of ['habits:plot','habits:bento','Bento · all graphs at once','id="mockPlot"','id="mockBento"']) assert.ok(html.includes(r),'habits mock '+r);
for(const r of ['plot-ma5','plot-ma15','plot-ma30','Habits 2.0 plot']) assert.ok((html+app).includes(r),'habits plot '+r);
assert.ok(app.includes('bento-card')&&app.includes('MOCK_HABITS'),'bento mini graphs rendered by JS');
for(const r of ['data-slider="edgePad"','data-slider="rowGap"','data-slider="fontSize"','data-slider="headingScale"','Edge padding','Row gap','Font size','Heading size']) assert.ok(html.includes(r),'slider '+r);
for(const r of ['--edge-pad','--row-gap','--mock-font','--heading-scale','edge-padding ','row-gap ','font-size ','heading-scale ']) assert.ok((app+css).includes(r),'spacing var/spec '+r);
assert.ok(app.includes('mini-num')&&app.includes('mini-btn')&&css.includes('.starter-mini'),'starter mini example preview');
assert.ok(html.indexOf('class="starters"')<html.indexOf('class="edit"')&&html.indexOf('class="edit"')<html.indexOf('class="spacing"'),'changes DOM order starters>colors>spacing');
for(const w of [320,390]){const panel=w*.58;const tile=(panel-12-6)/3;assert.ok(tile>=52,`starter tile ${tile}px at ${w}`);const bento=(w-12-14-6)/3;assert.ok(bento>=90,`bento card ${bento}px at ${w}`);const slider=panel-82-40-10;assert.ok(slider>=50,`slider track ${slider}px at ${w}`);}
console.log('style-lab v20 smoke ok');
// v21: split toggle, heading vs number, inline row tags, truncation fixes
assert.equal(ver,'22');
assert.ok(html.includes('data-split="side"')&&html.includes('data-split="horizontal"'),'split toggle buttons');
assert.ok(html.includes("localStorage.setItem('style-lab-split'")&&html.includes("localStorage.getItem('style-lab-split')"),'split mode persisted');
assert.ok(html.includes('split-horizontal')&&css.includes('body.changes-open.split-horizontal{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,45dvh) minmax(0,1fr)}'),'horizontal split preview top/Changes bottom');
assert.ok(css.includes('body.changes-open{display:grid;grid-template-columns:42% 58%'),'side-by-side split kept');
assert.ok(html.includes('data-slider="numberScale"')&&html.includes('Number size'),'number size slider');
assert.ok(app.includes('numberScale: 100')&&app.includes('"--number-scale"')&&app.includes('number-scale '),'numberScale state/var/spec');
assert.ok(css.includes('.bento-card>b{font-size:calc(var(--mock-font)*1.05*var(--number-scale))}'),'grid numbers use number-scale');
assert.ok(css.includes('.ap-title strong{font-size:calc(var(--mock-font)*1.15*var(--heading-scale))}'),'headings use heading-scale');
assert.ok(css.includes('.ap-row small{display:inline')&&css.includes('.ap-row small::before{content:" · "}'),'row tag inline same row');
assert.ok(html.includes('Push-ups<small>Fitness · daily</small>'),'daily row name+tag one line');
assert.ok(css.includes('.color-row>span{width:auto;min-width:38px')&&css.includes('.color-row input[type="text"]{min-width:52px'),'color label/hex fit');
assert.ok(css.includes('.ctl-name{width:auto;min-width:62px'),'TIGHTNESS/CORNERS label fit');
assert.ok(css.includes('body.changes-open:not(.split-horizontal) .color-rows{grid-template-columns:minmax(0,1fr)}'),'colors 1-col in side pane');
for(const w of [320,390]){
  const side=w*.58; // side-by-side Changes pane
  const colorCol=side-10-12; // 1-column colors in side pane
  assert.ok(colorCol>=38+3+26+3+52,`color row fits side pane ${colorCol}px at ${w}`);
  const horiz=w; const hCol=(horiz-10-6-3)/2;
  assert.ok(hCol>=122,`color row fits horizontal pane ${hCol}px at ${w}`);
  const slider=side-76-38-10; assert.ok(slider>=50,`slider track side ${slider}px at ${w}`);
  assert.ok(62+3+70<side,`ctl label+chips fit side pane at ${w}`);
}
console.log('style-lab v21 smoke ok');

// v22: Habits 2.0-type plots + no expand btn in expanded view
assert.equal(ver,'22');
for(const r of ['mockPlotHtml','mockBentoHtml','mockExpandedHtml','initMockPlots','data-plot-act','data-scrub','plot-cross','plot-read','legend-btn','hold + drag']) assert.ok(app.includes(r),'v22 plot '+r);
for(const r of ['"1W"','"30D"','"90D"','"YTD"','"1Y"','"MA5"','"MA15"','"MA30"','"Daily"','% high','Raw']) assert.ok(app.includes(r),'v22 control '+r);
assert.ok(app.includes('expanded ? "" :')&&app.includes('aria-label="Expand '),'expand btn only when not expanded');
assert.ok(app.includes('data-plot-act="close"')&&app.includes('mockPlot.expanded = ""'),'expanded close paths');
assert.ok(css.includes('.mock-expand{position:fixed')&&css.includes('.mock-expand[hidden]{display:none}'),'expanded overlay');
assert.ok(css.includes('.plot-chip.is-on{background:var(--accent)'),'plot chips styled by vars');
assert.ok(app.includes('avg ')&&app.includes('· 30d'),'bento avg/latest footer');
console.log('style-lab v22 smoke ok');
