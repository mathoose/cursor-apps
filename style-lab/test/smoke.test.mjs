import fs from 'node:fs'; import assert from 'node:assert';
const root=new URL('../../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const html=read('style-lab/index.html'),css=read('style-lab/styles.css'),app=read('style-lab/app.js');
const versions=JSON.parse(read('versions.json'));
const ver=versions.apps['style-lab'].split(' ')[0];
assert.equal(ver,'29');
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
assert.ok(html.includes('id="mockPlot"')&&html.includes('mockGroceryChart')&&html.includes('mockStepsChart'),'charts in mocks (JS-regenerated v23)');
for(const r of ['mock-heart','mock-comment-btn','toggleCommentEditor','commentsText','state.comments','My comments']) assert.ok(app.includes(r),'comment '+r);
assert.ok(app.includes('data.themes')&&app.includes('data.savedLooks')&&app.includes('byName'),'migration merge+dedupe');
assert.ok(app.includes('Arcade')===false,'no hardcoded seed names needed');
for(const r of ['GRAPHS','data-graph="bars"','data-graph="dots"','data-graph="area"','density: "max"','Locked principles (always)']) assert.ok((app+css).includes(r),'graph/principle '+r);
assert.ok(css.includes('grid-template-columns:repeat(7,minmax(0,1fr))'),'7 app tabs one row');
console.log('style-lab smoke ok',tabs.join(','),mocks.length+' mock sections');


// v19: habits2 default, apps first, unified 12 starters, color edit, bubbles/tightness, no paragraphs
assert.ok(app.includes('HABITS2_COLORS')&&app.includes('#f4ebe3')&&app.includes('#c2410c')&&app.includes('#ff8a3d'),'habits2 palette');
assert.ok(app.includes('starter: "habits2"')&&app.includes('cloneBase')&&html.includes('Habits 2.0')===false||app.includes('Habits 2.0'),'habits2 starter/reset');
assert.ok(!html.includes('class="layouts"')&&!html.includes('my-page-link')&&!html.includes('favTitle'),'layouts/favorites clutter removed');
assert.ok(html.includes("['.mystyles','.starters','.edit','.spacing','.plots','.read']"),'changes order v23');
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
assert.ok(app.includes('[buildStarters, buildEdit, buildSliders, buildChartControls, initMockPlots].forEach'),'changes sections build independently');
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
assert.equal(ver,'29');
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
assert.equal(ver,'29');
for(const r of ['mockPlotHtml','mockBentoHtml','mockExpandedHtml','initMockPlots','data-plot-act','data-scrub','plot-cross','plot-read','legend-btn','hold + drag']) assert.ok(app.includes(r),'v22 plot '+r);
for(const r of ['"1W"','"30D"','"90D"','"YTD"','"1Y"','"MA5"','"MA15"','"MA30"','"Daily"','% high','Raw']) assert.ok(app.includes(r),'v22 control '+r);
assert.ok(app.includes('expanded ? "" :')&&app.includes('aria-label="Expand '),'expand btn only when not expanded');
assert.ok(app.includes('data-plot-act="close"')&&app.includes('mockPlot.expanded = ""'),'expanded close paths');
assert.ok(css.includes('.mock-expand{position:fixed')&&css.includes('.mock-expand[hidden]{display:none}'),'expanded overlay');
assert.ok(css.includes('.plot-chip.is-on{background:var(--accent)'),'plot chips styled by vars');
assert.ok(app.includes('avg ')&&app.includes('· 30d'),'bento avg/latest footer');
console.log('style-lab v22 smoke ok');

// v23: export favorites/comments + regenerated plots + chart tweaks
const backup=read('apps-backup.js');
for(const r of ['cleanStyleComments','comments: cleanStyleComments(data.comments)','comments: comments','cleanStyleExtras','♥','comment']) assert.ok(backup.includes(r),'backup '+r);
for(const k of ['habits:stacked','habits:grid','habits:donut','mockGroceryChart','mockStepsChart']) assert.ok(html.includes(k),'regen '+k);
for(const r of ['variantHtml','stack-a','contrib-grid','donut-seg','var:']) assert.ok((app+css).includes(r),'variant '+r);
for(const s of ['chartHeight','lineWidth','dotSize','barGap','smoothing','plotRadius']) assert.ok(html.includes('data-slider="'+s+'"')&&app.includes(s),'tweak slider '+s);
for(const r of ['gridlines','axisLabels','legendPos','buildChartControls','chart-height ','layout-favorites ']) assert.ok(app.includes(r),'tweak '+r);
// round-trip fixture: export -> wipe -> import restores hearts/comments/favs/styles
{
  const store=new Map();
  globalThis.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k),key:i=>[...store.keys()][i]||null,get length(){return store.size}};
  eval(backup);
  const fixture={version:1,app:'style-lab',updatedAt:'2026-12-13T14:00:00.000Z',question:'paper',
    current:{paper:'warm',accent:'terracotta',density:'max',graph:'bars',picture:'icon',corners:'small',type:'system',motion:'press',show:'status',spring:'still',lift:'soft',start:'phone',idea:'',hallmark:'',
      cornerPx:8,chipShape:'square',chipSize:'s',starter:'habits2',edgePad:4,rowGap:3,fontSize:14,headingScale:100,numberScale:110,
      chartHeight:130,lineWidth:4,dotSize:3,barGap:10,smoothing:50,plotRadius:4,gridlines:'off',axisLabels:'on',legendPos:'top',
      colors:{paper:'#f4ebe3',surface:'#fffaf6',ink:'#2c1c12',muted:'#7a6456',accent:'#c2410c',chart:'#ff8a3d'}},
    looks:[{id:'look1',name:'My style',savedAt:'2026-12-13T13:00:00.000Z',paper:'warm',accent:'terracotta',density:'max',graph:'area',chartHeight:80,colors:{paper:'#f4ebe3',accent:'#c2410c',chart:'#ff8a3d'}}],
    comments:{'habits:plot':{fav:true,text:'love the MA lines',style:'Habits 2.0',updatedAt:'2026-12-13T13:30:00.000Z'},
              'habits:grid':{fav:false,text:'grid too faint',style:'',updatedAt:'2026-12-13T13:31:00.000Z'}},
    layoutFavs:['bento:heat','tabs:list'],layoutViewFavs:['bento','stack'],layoutView:'bento',layoutData:'habits',themesSeeded:true};
  store.set('style-lab-v1',JSON.stringify(fixture));
  const bundle=globalThis.AppsBackup.exportAll();
  const slice=bundle.apps['style-lab'];
  assert.equal(slice.comments['habits:plot'].text,'love the MA lines','export comment text');
  assert.equal(slice.comments['habits:plot'].fav,true,'export heart');
  assert.deepEqual(slice.layoutFavs,['bento:heat','tabs:list'],'export layout favs');
  assert.equal(slice.current.chartHeight,130,'export chart tweak');
  assert.equal(slice.current.colors.chart,'#ff8a3d','export colors');
  assert.equal(slice.looks[0].graph,'area','export My styles graph');
  store.clear();
  const res=globalThis.AppsBackup.importAll(bundle,{mode:'merge'});
  assert.ok(res.imported.includes('style-lab'),'import style-lab');
  const back=JSON.parse(store.get('style-lab-v1'));
  assert.equal(back.comments['habits:grid'].text,'grid too faint','import restores comments');
  assert.equal(back.comments['habits:plot'].fav,true,'import restores hearts');
  assert.deepEqual(back.layoutViewFavs,['bento','stack'],'import restores liked layouts');
  assert.ok(globalThis.AppsBackup.summarizeBundle(bundle).includes('♥'),'summary counts hearts');
}
console.log('style-lab v23 smoke ok');

// v24: calendar grid (month/day labels, per-cell detail, Less->More) + clean Y axis
for(const r of ['contrib-cell','contrib-month','contrib-dow','contrib-detail','contrib-legend','data-grid-detail','showGridDetail','mockNiceTicks','mockAxisFmt','plot-ytick','plot-baseline']) assert.ok((app+css).includes(r),'v24 '+r);
assert.ok(css.includes('.plot-axis text,.plot-grid text{font-size:9px'),'y tick text styled 9px muted (was unstyled)');
assert.ok(css.includes('grid-template-columns:14px repeat(12,minmax(0,1fr))'),'calendar 12 week cols + day gutter');
for(const w of [320,390]){ const col=(w-32-14-11*2)/12; assert.ok(col>=14,`contrib cell ${col.toFixed(1)}px tappable-ish at ${w}`); }
assert.ok(html.includes('style-lab-v29')&&![...html.matchAll(/\?v=(\d+)/g)].some(m=>m[1]!=='29'),'all cache-busts v29');

// v25 revision slider
for(const r of ['REVISION_SEED','renderRevisions','revisionSlider','data-ap-tab="revisions"','rev-then','rev-now','Update comment','✓ Reviewed','migrateRevisionComments','cleanStyleRevisions','revisions: cleanStyleRevisions(data.revisions)','revisionId']) assert.ok((app+html+css+backup).includes(r),'v25 '+r);
assert.equal((app.match(/rev-2026-12-13-/g)||[]).length>=13,true,'13 seeded revisions');
console.log('style-lab v25 smoke ok');

// v26
for(const r of ['var revIndex = 0, revShowReviewed = false','My comments · ','changed — awaiting your update','never lose a heart']) assert.ok(app.includes(r),'v26 '+r);
assert.ok(app.indexOf('var revIndex = 0') < app.indexOf('\n  render();'),'revIndex init before first render');
console.log('style-lab v26 smoke ok');

// v27: Export STYLE-SPEC.md beside Copy style spec
assert.ok(html.includes('id="exportSpecBtn"')&&html.includes('Export STYLE-SPEC.md'),'export STYLE-SPEC.md button');
assert.ok(html.includes('Copy style spec'),'copy spec remains beside export');
assert.ok(html.indexOf('id="copyBtn"')<html.indexOf('id="exportSpecBtn"'),'export sits beside copy');
assert.ok(css.includes('.read-actions{')||css.includes('.read-actions {'),'compact two-button export row');
assert.ok(app.includes('function styleSpecMarkdown')&&app.includes('function exportStyleSpec')&&app.includes('STYLE-SPEC.md'),'markdown export helpers');
assert.ok(app.includes('Locked principles')&&app.includes('Minimal empty space')&&app.includes('No round bubbles'),'markdown locked principles');
const spec=read('style-lab/STYLE-SPEC.md');
for(const r of ['# Style Lab spec','## Locked principles','Minimal empty space','Tight rows','Max info in one place','No round bubbles','Top/bottom bars never cover content','## Theme tokens','### Colors','### Plot settings','## Favorites and comments','Habits 2.0','#f4ebe3','#c2410c']) assert.ok(spec.includes(r),'seed spec '+r);
const agents=read('AGENTS.md');
assert.ok(agents.includes('style-lab/STYLE-SPEC.md')&&agents.includes('Before creating or editing any web app'),'AGENTS.md reads STYLE-SPEC.md');
console.log('style-lab v27 smoke ok');

// v28: reference + lab preview layouts on the live app mocks
const preview=read('style-lab/preview-layouts.js');
assert.ok(html.includes('id="previewLayoutPicker"')&&html.includes('id="labLayoutPicker"')&&html.includes('id="previewLayoutAbout"'),'layout switcher on main preview');
assert.ok(html.includes('preview-layouts.js'),'preview-layouts.js loaded');
for(const id of ['current','eloyb','refero','mobbin','awwwards','cosmos','fps']) assert.ok(preview.includes('id: "'+id+'"'),'ref layout '+id);
for(const id of ['scroll','tabs','thin','expand','bento','table','timeline','dashboard','stack','magazine','calendar']) assert.ok(preview.includes('id: "'+id+'"'),'lab layout kept '+id);
assert.ok(css.includes('.layout-chip{')&&css.includes('border-radius:3px'),'square layout chips');
assert.ok(css.includes('data-preview-layout="refero"')&&css.includes('refero-tokens')&&css.includes('refero-spec'),'refero dense tokens+spec');
assert.ok(css.includes('mobbin-split')&&css.includes('mobbin-delta.up')&&css.includes('mobbin-delta.down'),'mobbin compare + deltas');
assert.ok(css.includes('data-preview-layout="awwwards"')&&css.includes('1.4fr .8fr'),'awwwards asymmetric editorial');
assert.ok(css.includes('data-preview-layout="cosmos"')&&css.includes('cosmos-drawer')&&css.includes('columns:2'),'cosmos masonry + drawer');
assert.ok(css.includes('data-preview-layout="fps"')&&css.includes('fps-callout'),'60fps callouts');
assert.ok(css.includes('data-preview-layout="eloyb"'),'eloyb layered layout');
assert.ok(app.includes('previewLayout')&&app.includes('StylePreviewLayouts'),'preview layout persisted');
assert.ok(app.includes('ref:refero')&&app.includes('ref:mobbin')&&app.includes('ref:awwwards'),'reference starters');
assert.ok(!css.includes('.layout-chip{')||!/\.layout-chip\{[^}]*border-radius:\s*999/.test(css),'layout chips are not pills');
console.log('style-lab v28 smoke ok');

// v29: dense explorations, Board≠Bento, Changes in header flow
assert.ok(html.includes('id="denseLayoutPicker"')&&html.includes('Dense explorations'),'dense explorations picker');
for(const id of ['splitdeck','ticker','mixbento','minirail','groupfold']) assert.ok(preview.includes('id: "'+id+'"'),'dense layout '+id);
assert.ok(css.includes('.sidebar-toggle{position:static')&&!css.includes('.sidebar-toggle{position:fixed'),'Changes button in header flow');
assert.ok(css.includes('position: sticky')&&css.includes('position:static'),'sticky top bar + in-flow Changes');
assert.ok(css.includes('data-preview-layout="dashboard"] .ap-panel{display:flex'),'Board is KPI strip + rows, not 2-col');
assert.ok(css.includes('data-bento="third"')&&css.includes('data-preview-layout="bento"] .ap-panel{display:grid;grid-template-columns:repeat(6'),'Bento mixed 6-col spans');
assert.ok(css.includes('ticker-band')&&css.includes('mini-rail')&&css.includes('split-deck')&&css.includes('fold-pack')&&css.includes('mix-bar'),'dense layout css');
assert.ok(preview.includes('style-lab-mixbento')&&preview.includes('All +')&&preview.includes('Collapse all'),'mix persist + ticker/fold toggles');
assert.ok(css.includes('.layout-chip{')&&!/\.layout-chip\{[^}]*999px/.test(css),'dense chips stay square');
console.log('style-lab v29 smoke ok');
