// Runtime regression: execute app.js against a minimal DOM with Mattheus's
// legacy saved state (Bumble bee current, Arcade-sage + Bumble bee saved).
// v19 shipped with Edit + Starters empty because COLOR_FIELDS/STARTER_PAGE
// were assigned after buildEdit()/buildStarters() ran. This catches that.
import fs from 'node:fs'; import assert from 'node:assert'; import vm from 'node:vm';
const appPath = process.env.APP_JS || new URL('../app.js', import.meta.url);
const code = fs.readFileSync(appPath, 'utf8');

class El {
  constructor(tag) {
    this.tagName = (tag || 'div').toUpperCase(); this.children = []; this.dataset = {};
    this.style = { props: {}, setProperty(k, v) { this.props[k] = v; }, getPropertyValue(k) { return this.props[k] || ''; } };
    this._cls = new Set(); this.attrs = {}; this.listeners = {}; this.value = ''; this._text = '';
    const self = this;
    this.classList = {
      add: c => self._cls.add(c), remove: c => self._cls.delete(c),
      contains: c => self._cls.has(c),
      toggle: (c, on) => { if (on === undefined) on = !self._cls.has(c); on ? self._cls.add(c) : self._cls.delete(c); return on; }
    };
  }
  set className(v) { this._cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this._cls].join(' '); }
  set textContent(v) { this._text = String(v); if (!v) this.children = []; }
  get textContent() { return this._text; }
  set innerHTML(v) { this._html = v; if (!v) this.children = []; }
  get innerHTML() { return this._html || ''; }
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = v; }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  click() { (this.listeners.click || []).forEach(fn => fn({ target: this, preventDefault() {} })); }
  select() {}
  removeChild(c) { this.children = this.children.filter(x => x !== c); if (c) c.parent = null; }
  querySelector(sel) { return queryAll(this, sel)[0] || null; }
  querySelectorAll(sel) { return queryAll(this, sel); }
}
function matches(el, sel) {
  sel = sel.trim();
  const m = sel.match(/^(?:#([\w-]+))?(?:\.([\w-]+))?(?:\[([\w-]+)(?:="([^"]*)")?\])?$/);
  if (!m) return false;
  const [, id, cls, attr, val] = m;
  if (id && el.id !== id) return false;
  if (cls && !el._cls.has(cls)) return false;
  if (attr) {
    const key = attr.startsWith('data-') ? el.dataset[attr.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] : el.attrs[attr];
    if (key === undefined) return false;
    if (val !== undefined && String(key) !== val) return false;
  }
  return true;
}
function queryAll(root, sel) {
  const parts = sel.split(/\s+/); let current = [root];
  for (const part of parts) {
    const next = [];
    const walk = el => { for (const c of el.children) { if (matches(c, part)) next.push(c); walk(c); } };
    current.forEach(walk); current = next;
  }
  return current;
}

const body = new El('body');
const byId = {};
function mk(tag, id, cls, parent) {
  const el = new El(tag); if (id) { el.id = id; byId[id] = el; }
  if (cls) el.className = cls; (parent || body).appendChild(el); return el;
}
// mirror index.html structure that app.js touches
const skin = mk('div', 'appPreviewSkin', 'app-skin');
for (const key of ['habits:plot', 'habits:bento', 'habits:rows', 'dates:map', 'jot:board']) {
  const sec = mk('div', null, 'mock-sec', skin); sec.dataset.mock = key; sec.dataset.mockLabel = key;
  mk('div', null, 'mock-sec-head', sec);
}
mk('div', 'commentList'); mk('div', 'revisionSlider'); mk('div', 'themeRow');
mk('input', 'themeName'); mk('form', 'themeForm'); mk('button', 'themeRename'); mk('button', 'themeDelete');
mk('button', 'starterPrev'); mk('button', 'starterNext'); mk('span', 'starterCount');
const grid = mk('div', 'starterGrid', 'starter-grid'); mk('div', 'starterDots');
const colorRows = mk('div', 'colorRows', 'color-rows');
mk('div', 'editControls');
for (const [key, val] of [['edgePad', 4], ['rowGap', 3], ['fontSize', 14], ['headingScale', 100], ['numberScale', 100]]) {
  const input = mk('input'); input.dataset.slider = key; input.value = val;
  const out = mk('output'); out.dataset.sliderOut = key;
}
mk('button', 'copyBtn'); mk('button', 'exportSpecBtn'); mk('p', 'copyStatus');
// v19-era elements (removed in v20) so the same harness can run the old build
mk('div', 'bubbleRows'); mk('ul', 'sampleList');
const sampleEl = mk('div', 'sample'); mk('button', null, 'sample-btn', sampleEl);

const documentShim = {
  body, activeElement: null,
  getElementById: id => byId[id] || null,
  createElement: tag => new El(tag),
  createTextNode: text => { const el = new El('#text'); el.textContent = text; return el; },
  querySelector: sel => queryAll(body, sel)[0] || null,
  querySelectorAll: sel => queryAll(body, sel),
  addEventListener() {}
};

// legacy saved state shape: Bumble bee current (yellow), two saved styles, a comment
const bumble = { paper: 'warm', accent: 'yellow', density: 'tight', graph: 'line', picture: 'icon', corners: 'soft', type: 'rounded', motion: 'drag', show: 'week', spring: 'still', lift: 'raised', start: 'phone', idea: '', hallmark: 'hum' };
const legacy = {
  version: 1, app: 'style-lab', themesSeeded: true,
  current: { ...bumble },
  looks: [
    { id: 'a1', name: 'Arcade - sage', savedAt: '2026-12-11T00:00:00Z', ...bumble, accent: 'green', hallmark: 'arcade', type: 'condensed' },
    { id: 'b1', name: 'Bumble bee', savedAt: '2026-12-11T01:00:00Z', ...bumble }
  ],
  comments: { /* exact v25 screenshot state: 5 live comments left after migration */
    'dates:rows': { fav: true, text: '', style: 'Hum', updatedAt: '2026-12-13T12:24:50.630Z' },
    'habits:grid': { fav: false, text: 'This calendar sucks. No details give, no month labels or days.', style: 'Hum', updatedAt: '2026-12-13T16:00:00.000Z' },
    'jot:board': { fav: true, text: '', style: 'Hum', updatedAt: '2026-12-13T14:11:52.520Z' },
    'jot:categories': { fav: true, text: 'Very nice, tight, collapsed and expanding. Love dragging the post it’s in.', style: 'Hum', updatedAt: '2026-12-13T14:14:28.986Z' },
    'printer:drawer': { fav: false, text: 'I like the current view of the drawer designer best.', style: 'Hum', updatedAt: '2026-12-13T12:48:08.180Z' } },
  layoutFavs: [], layoutViewFavs: [], layoutView: 'scroll', layoutData: 'habits'
};
const store = { 'style-lab-v1': JSON.stringify(legacy) };
const localStorageShim = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };

// Hallmark catalog stub: 50 themes across genres, like the real file
const themes = {}, genres = [];
for (let g = 0; g < 5; g++) {
  const slugs = [];
  for (let i = 0; i < 10; i++) {
    const slug = `t${g}-${i}`; slugs.push(slug);
    themes[slug] = { label: 'Theme ' + slug, url: 'https://example.com/' + slug, face: 'System', radius: '8px', font: 'system-ui',
      paper: { label: slug, phrase: slug + ' paper', bg: '#f4ebe3', bgHex: '#f4ebe3', surface: '#fffaf6', surfaceHex: '#fffaf6', ink: '#2c1c12', inkHex: '#2c1c12', muted: '#7a6456', mutedHex: '#7a6456', border: '#ead9cc', borderHex: '#ead9cc' },
      accent: { hex: '#c2410c', value: '#c2410c', soft: '#ffedd5', on: '#ffffff', text: '#c2410c' },
      look: { density: 'tight', corners: 'small', type: 'system', lift: 'soft', spring: 'still' } };
  }
  genres.push({ id: 'g' + g, label: 'Genre ' + g, themes: slugs });
}
themes.hum = { ...themes['t0-0'], label: 'Hum' };
themes.arcade = { ...themes['t0-1'], label: 'Arcade' };

const sandbox = {
  document: documentShim, localStorage: localStorageShim, navigator: {},
  console, setTimeout, clearTimeout, HALLMARK_CATALOG: { genres, themes }
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

// --- assertions: the v19 failure mode ---
const tiles = grid.children;
assert.equal(tiles.length, 12, 'starter grid shows exactly 12 tiles, got ' + tiles.length);
assert.ok(byId.starterCount.textContent.includes('/'), 'starter page count: ' + byId.starterCount.textContent);
for (const tile of tiles) {
  const mini = tile.children.find(c => c._cls.has('starter-mini'));
  assert.ok(mini, 'tile ' + tile.dataset.starter + ' has mini example preview');
  assert.ok(mini.children.some(c => c._cls.has('mini-num')), 'mini has KPI number');
  assert.ok(mini.children.some(c => c._cls.has('mini-btn')), 'mini has button');
}
const pickers = queryAll(body, '[data-color]');
assert.equal(pickers.length, 6, '6 color pickers render, got ' + pickers.length);
assert.equal(queryAll(body, '[data-hex]').length, 6, '6 hex fields render');
for (const p of pickers) assert.match(p.value, /^#[0-9a-f]{6}$/i, 'picker ' + p.dataset.color + ' has hex value ' + p.value);
// saved styles + comment survived
const themeNames = byId.themeRow.children.map(c => c.textContent || c.children.map(x => x.textContent).join(''));
assert.ok(JSON.stringify(themeNames).includes('Arcade - sage') && JSON.stringify(themeNames).includes('Bumble bee'), 'saved styles render: ' + themeNames);
assert.ok(skin.style.props['--edge-pad'], 'edge-pad var applied: ' + skin.style.props['--edge-pad']);
assert.ok(skin.style.props['--mock-font'], 'font var applied');
// slider change updates var + persists
const edge = queryAll(body, '[data-slider="edgePad"]')[0];
edge.value = 11; (edge.listeners.input || []).forEach(fn => fn({ target: edge }));
assert.equal(skin.style.props['--edge-pad'], '11px', 'slider drives --edge-pad');
const saved = JSON.parse(store['style-lab-v1']);
assert.equal(saved.current.edgePad, 11, 'edgePad persisted in current');
assert.equal(saved.looks.length, 2, 'saved styles preserved in storage');
assert.equal(saved.comments['jot:categories'].fav, true, 'screenshot comment preserved');
// starter paging: next page still 12, different first tile
const firstBefore = grid.children[0].dataset.starter;
byId.starterNext.click();
assert.equal(grid.children.length, 12, 'page 2 still 12 tiles');
assert.notEqual(grid.children[0].dataset.starter, firstBefore, 'paging changes tiles');
// color change applies live
const accentPicker = pickers.find(p => p.dataset.color === 'accent');
accentPicker.value = '#123456'; (accentPicker.listeners.input || []).forEach(fn => fn({ target: accentPicker }));
assert.equal(skin.style.props['--accent'], '#123456', 'accent picker drives --accent');
console.log('style-lab dom regression ok: 12 starters w/ mini previews, 6 colors, sliders, legacy state preserved');

// v21: number slider drives --number-scale only; heading drives --heading-scale only
const num = queryAll(body, '[data-slider="numberScale"]')[0];
assert.ok(num, 'numberScale slider present');
num.value = 130; (num.listeners.input || []).forEach(fn => fn({ target: num }));
assert.equal(skin.style.props['--number-scale'], '1.3', 'number slider drives --number-scale');
assert.equal(JSON.parse(store['style-lab-v1']).current.numberScale, 130, 'numberScale persisted');
const head = queryAll(body, '[data-slider="headingScale"]')[0];
head.value = 140; (head.listeners.input || []).forEach(fn => fn({ target: head }));
assert.equal(skin.style.props['--heading-scale'], '1.4', 'heading slider drives --heading-scale');
assert.equal(skin.style.props['--number-scale'], '1.3', 'heading slider leaves number-scale alone');
console.log('style-lab v21 dom ok: heading/number decoupled');

// v22: Habits 2.0-type plot builders + expanded has no expand button
const P = sandbox.__stylePlots;
assert.ok(P, '__stylePlots exposed');
const main = P.plotHtml('pushups', false);
for (const r of ['>1W<','>30D<','>90D<','>YTD<','>1Y<','>MA5<','>MA15<','>MA30<','>Daily<','Raw','hold + drag','data-scrub=','legend-btn','plot-ma5','plot-ma15','plot-ma30']) assert.ok(main.includes(r), 'main plot ' + r);
assert.ok(main.includes('⛶') && main.includes('data-plot-act="expand"'), 'main plot has expand btn');
const exp = P.expandedHtml('steps');
assert.ok(!exp.includes('⛶') && !exp.includes('data-plot-act="expand"'), 'expanded: NO expand btn');
assert.ok(exp.includes('data-plot-act="close"') && exp.includes('✕'), 'expanded close btn');
for (const r of ['>MA5<','>Daily<','>1W<','>1Y<','data-scrub=','legend-btn']) assert.ok(exp.includes(r), 'expanded keeps ' + r);
// toggles/range/pct/isolate change output
P.state.range = '7'; const wk = P.plotHtml('pushups', false);
assert.ok(wk.includes('data-plot-val="7"') && wk !== main, 'range 1W re-renders');
P.state.range = '90'; P.state.pct = true;
assert.ok(P.plotHtml('pushups', false).includes('% high'), 'pct scale label');
P.state.pct = false; P.state.ma5 = false;
assert.ok(!P.plotHtml('pushups', false).includes('class="plot-ma5"'), 'MA5 toggle off hides line');
P.state.ma5 = true; P.state.isolate = 'ma30';
const iso = P.plotHtml('pushups', false);
assert.ok(iso.includes('class="plot-ma30"') && !iso.includes('class="plot-ma5"'), 'legend isolate MA30 only');
P.state.isolate = '';
const bento = P.bentoHtml();
assert.equal((bento.match(/data-plot-act="expand"/g) || []).length, 6, '6 bento habit cards expand');
assert.ok(bento.includes('avg ') && bento.includes('37') === false || bento.includes('avg '), 'bento footer');
for (const n of ['Steps','Push-ups','Squats','Sleep','Weight','Coffee','Logged','Streak','Week']) assert.ok(bento.includes(n), 'bento card ' + n);
console.log('style-lab v22 dom ok: habits2 plots, expanded no expand btn');

// v24 (1) habits:grid calendar: month + day labels, per-cell detail, legend
const cal = P.variantHtml('grid', false);
assert.equal((cal.match(/class="contrib-cell/g) || []).length, 84, '84 day cells');
for (const m of ['>Oct<', '>Nov<', '>Dec<']) assert.ok(cal.includes('contrib-month">' + m.slice(1)), 'month label ' + m);
assert.equal((cal.match(/class="contrib-dow"/g) || []).length, 7, '7 day-of-week labels');
for (const d of ['>S<', '>M<', '>T<', '>W<', '>F<']) assert.ok(cal.includes('contrib-dow" aria-hidden="true">' + d.slice(1)), 'dow ' + d);
assert.ok(cal.includes('title="Sat, Dec 12 · ') && cal.includes('push-ups"'), 'cell title date+value');
assert.ok(cal.includes('aria-label="Sun, Sep 20 · '), 'first cell Sun Sep 20 (week-aligned)');
assert.ok(cal.includes('contrib-detail" aria-live="polite">Sat, Dec 12 · ') && cal.includes('(today)'), 'detail line defaults to today');
assert.equal((cal.match(/contrib-swatch/g) || []).length, 5, 'Less->More 5 swatches');
assert.ok(cal.includes('>Less<') && cal.includes('>More<'), 'legend Less/More');
const calExp = P.expandedHtml('var:grid');
assert.ok(calExp.includes('contrib-cell') && calExp.includes('data-plot-act="close"') && !calExp.includes('data-plot-act="expand"'), 'expanded grid: cells + close, no expand');
// v24 (2) habits:plot Y axis: nice ticks, k-format, toggles independent
function yticks(htmlStr) { return [...htmlStr.matchAll(/class="plot-ytick"[^>]*>([^<]+)</g)].map(m => m[1]); }
const stepsTicks = yticks(P.plotHtml('steps', false));
assert.ok(stepsTicks.length >= 4 && stepsTicks.length <= 6, 'steps tick count ' + stepsTicks);
assert.ok(stepsTicks.every(t => t === '0' || /^\d+(\.\d)?k$/.test(t)), 'steps k-format ticks ' + stepsTicks);
const stepVals = stepsTicks.map(t => t === '0' ? 0 : parseFloat(t) * 1000);
assert.ok(stepVals.every((v, i) => i === 0 || Math.abs((v - stepVals[i-1]) - (stepVals[1] - stepVals[0])) < 1), 'even nice steps ' + stepVals);
const puTicks = yticks(P.plotHtml('pushups', false));
assert.ok(puTicks.every(t => /^\d+$/.test(t)), 'pushups integer ticks ' + puTicks);
const mainAxis = P.plotHtml('pushups', false);
assert.ok(mainAxis.includes('class="plot-xtick"') && mainAxis.includes('text-anchor="start"') && mainAxis.includes('text-anchor="end"'), 'x edge labels anchor inward');
P.appState.current.gridlines = 'off';
const noGrid = P.plotHtml('pushups', false);
assert.ok(!noGrid.includes('plot-gridline') && yticks(noGrid).length >= 4, 'gridlines off keeps y labels');
P.appState.current.gridlines = 'on'; P.appState.current.axisLabels = 'off';
const noAxis = P.plotHtml('pushups', false);
assert.ok(yticks(noAxis).length === 0 && !noAxis.includes('plot-xtick') && noAxis.includes('plot-gridline'), 'axis off hides labels, keeps gridlines');
P.appState.current.axisLabels = 'on';
assert.ok(yticks(P.plotHtml('pushups', false)).length >= 4, 'axis back on restores labels');
console.log('style-lab v25 dom ok: calendar grid + nice Y axis, toggles independent');

// v25 revisions: seed, stale migration, update history, reviewed queue
const R = sandbox.__styleRevisions;
assert.ok(R && R.seed.length === 13, '13 seeded revisions');
assert.equal(R.seed.filter(r => r.changed).length, 8, '8 changed sections');
const migComments = { 'habits:bento': { fav: true, text: R.seed[1].text, style: 'Hum', updatedAt: R.seed[1].commentUpdatedAt },
  'jot:categories': { fav: true, text: R.seed[10].text, style: 'Hum', updatedAt: R.seed[10].commentUpdatedAt },
  'grocery:deals': { fav: false, text: 'fresh new take', style: 'Hum', updatedAt: '2026-12-14T00:00:00Z' } };
R.migrate(migComments, R.clean([]));
assert.ok(!migComments['habits:bento'], 'stale changed comment cleared from live section');
assert.ok(migComments['jot:categories'], 'unchanged liked comment kept');
assert.equal(migComments['grocery:deals'].text, 'fresh new take', 'newer comment kept');
assert.ok(migComments['grocery:deals'].revisionId, 'fresh comment records revision id');
const rev = R.state.revisions.find(r => r.section === 'steps:gauge');
R.update(rev, 'much tighter now');
assert.equal(rev.text, 'much tighter now', 'update supersedes');
assert.ok(rev.history.length >= 1 && rev.history[rev.history.length-1].text.includes('trophy'), 'old comment in history');
assert.equal(R.state.comments['steps:gauge'].revisionId, rev.id, 'live comment revision id');
rev.reviewed = true;
assert.ok(!R.queue().some(r => r.id === rev.id), 'reviewed leaves slider');
console.log('style-lab v25 revisions dom ok');

// v26 regression: screenshot state — slider must render on FIRST render, all 13 listed
const sliderHtml = byId.revisionSlider.innerHTML;
assert.ok(sliderHtml.includes('rev-card') && sliderHtml.includes('THEN') && sliderHtml.includes('NOW'), 'revision slider card renders on load');
assert.ok(sliderHtml.includes('1 / 13'), 'slider counter 1/13: ' + sliderHtml.slice(-200));
assert.ok(sliderHtml.includes('Update comment') && sliderHtml.includes('Show reviewed') && sliderHtml.includes('Reset reviewed'), 'update + show/reset visible');
const listHtml = byId.commentList.innerHTML;
assert.ok(listHtml.includes('My comments · 13 · 6 ♥'), 'all 13 comments, 6 hearts: ' + listHtml.slice(0, 80));
assert.ok((listHtml.match(/changed — awaiting/g) || []).length >= 7, 'changed awaiting status rows');
assert.ok(listHtml.includes('habits:bento') && listHtml.includes('dates:slider') && listHtml.includes('grocery:chart'), 'cleared comments still listed');
console.log('style-lab v26 revisions screenshot-state ok');

// v27: STYLE-SPEC.md markdown from live state (legacy comments + tokens)
const specApi = sandbox.__styleSpec;
assert.ok(specApi && typeof specApi.markdown === 'function', '__styleSpec exposed');
const md = specApi.markdown();
for (const r of ['# Style Lab spec', '## Active style', '## Locked principles', 'Minimal empty space', 'No round bubbles', '## Theme tokens', '### Colors', '| paper |', '### Radii', '### Typography', '### Spacing / density', '### Plot settings', '## Favorites and comments', '♥']) assert.ok(md.includes(r), 'markdown ' + r);
assert.ok(md.includes('jot:categories') && md.includes('Very nice, tight'), 'markdown includes live comment');
assert.ok(md.includes('dates:rows') && md.includes('♥'), 'markdown includes hearts');
assert.ok(byId.exportSpecBtn, 'export button in DOM harness');
byId.exportSpecBtn.click();
assert.ok(String(byId.copyStatus.textContent || '').length > 0, 'export sets status: ' + byId.copyStatus.textContent);
console.log('style-lab v27 STYLE-SPEC.md export ok');
