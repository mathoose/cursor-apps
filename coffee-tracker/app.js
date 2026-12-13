/* Grocery Prices (cold brew + Chobani 20g cups) — reads data/prices.csv + data/snapshot.json at load. */
(function () {
  'use strict';
  var STORE_KEY = 'coffee-tracker-v1';

  /* ---------- pure helpers (also used by tests) ---------- */
  function parseCSV(text) {
    var rows = [], row = [], cur = '', q = false, i, c;
    text = String(text).replace(/^\uFEFF/, '');
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cur); cur = '';
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      } else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    if (!rows.length) return [];
    var head = rows[0].map(function (h) { return h.trim(); });
    return rows.slice(1).map(function (r) {
      var o = {};
      head.forEach(function (h, j) { o[h] = r[j] == null ? '' : r[j].trim(); });
      return o;
    });
  }
  function num(v) { if (v === '' || v == null) return null; var n = Number(v); return isFinite(n) ? n : null; }
  function r4(v) { return v == null ? null : Math.round(v * 10000) / 10000; }
  function normRows(raw) {
    return raw.map(function (r) {
      var size = num(r.size_oz), reg = num(r.reg_price), sale = num(r.sale_price);
      var price = sale != null ? sale : reg;
      var per = num(r.per_oz);
      if (per == null && price != null && size) per = price / size;
      return { date: r.date, id: r.product_id, brand: r.brand, name: r.name, size: size, reg: reg, sale: sale, price: price, per_oz: per };
    }).filter(function (r) { return r.date && r.id && r.price != null; });
  }
  function buildItems(rows, snapshot) {
    var meta = {};
    var tracked = (snapshot && snapshot.products) || [];
    tracked.forEach(function (p) { meta[String(p.product_id)] = p; });
    if (tracked.length) rows = rows.filter(function (r) { return meta[r.id]; });
    var dates = Array.from(new Set(rows.map(function (r) { return r.date; }))).sort();
    var latest = dates[dates.length - 1] || null;
    var by = {};
    rows.forEach(function (r) { (by[r.id] = by[r.id] || []).push(r); });
    var items = Object.keys(by).map(function (id) {
      var h = by[id].slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      var last = h[h.length - 1], m = meta[id] || {};
      var low = Math.min.apply(null, h.map(function (x) { return x.per_oz; }));
      var prevLow = h.length > 1 ? Math.min.apply(null, h.slice(0, -1).map(function (x) { return x.per_oz; })) : null;
      var prepOz = m.prepared_oz && m.prepared_oz !== last.size ? m.prepared_oz : null;
      return {
        id: id, brand: last.brand, name: last.name, size: last.size, reg: last.reg, sale: last.sale, price: last.price,
        per_oz: last.per_oz, prep_per_oz: prepOz ? last.price / prepOz : null, onSale: last.sale != null && last.sale < (last.reg || Infinity),
        promoEnd: last.sale != null ? (m.promo_end || null) : null, url: m.url || null, type: m.typ || null, shelf: m.shelf || null,
        image: m.image || null, imageLocal: 'data/img/' + id + '.jpg',
        category: m.category || 'Cold Brew', packCount: m.pack_count > 1 ? m.pack_count : null,
        per_cup: m.pack_count > 1 ? last.price / m.pack_count : null,
        date: last.date, current: last.date === latest, low: low, prevLow: prevLow, days: h.length, history: h
      };
    });
    return { items: items, dates: dates, latestDate: latest };
  }
  /* Banner: favorite on sale, or at/below its lowest seen per-oz (only once 2+ days of data). */
  function favoriteAlerts(items, favs, dates) {
    var out = [];
    items.forEach(function (it) {
      if (!favs[it.id] || !it.current) return;
      var why = [];
      if (it.onSale) why.push('on sale' + (it.promoEnd ? ' thru ' + shortDate(it.promoEnd) : ''));
      if (dates.length >= 2 && it.days >= 2 && r4(it.per_oz) <= r4(it.prevLow)) why.push('lowest seen per oz');
      if (why.length) out.push({ item: it, why: why });
    });
    return out;
  }
  function shortDate(d) { var p = String(d).split('-'); return p.length === 3 ? (+p[1]) + '/' + (+p[2]) : d; }
  function sortItems(items, key, asc) {
    var dir = asc ? 1 : -1;
    return items.slice().sort(function (a, b) {
      var x = key === 'name' ? a.brand + ' ' + a.name : a[key], y = key === 'name' ? b.brand + ' ' + b.name : b[key];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      if (typeof x === 'string') return x.localeCompare(y) * dir;
      return (x - y) * dir || (a.brand + a.name).localeCompare(b.brand + b.name);
    });
  }

  function displayCategory(c){return c==='Cold Brew'?'Coffee':c;}
  function groupCategories(items){
    var out=[],seen={};
    items.filter(function(i){return i.current;}).forEach(function(i){
      if(!seen[i.category]){seen[i.category]={category:i.category,label:displayCategory(i.category),items:[]};out.push(seen[i.category]);}
      seen[i.category].items.push(i);
    });
    out.forEach(function(g){
      g.items=sortItems(g.items,'per_oz',true);
      g.best=g.items[0]||null;
      g.saleCount=g.items.filter(function(i){return i.onSale;}).length;
    });
    return out;
  }
  /* Cheapest non-favorites at least as big as the smallest favorite (all sizes if no favorites). */
  function cheapestNonFav(items,favs,limit){
    var favItems=items.filter(function(i){return favs[i.id];});
    var minSize=favItems.length?Math.min.apply(null,favItems.map(function(i){return i.size||0;})):0;
    return sortItems(items.filter(function(i){return !favs[i.id]&&(i.size||0)>=minSize;}),'per_oz',true).slice(0,limit||4);
  }
  /* Relative cost: item per-oz vs median per-oz of current items in its category.
     ratio<=0.85 deep green, <=1 green, <=1.15 light red, >1.15 deep red. */
  function median(vals){var s=vals.filter(function(v){return v!=null&&isFinite(v);}).slice().sort(function(a,b){return a-b;});
    if(!s.length)return null;var m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2;}
  function priceTone(item,catItems){
    var med=median((catItems||[]).filter(function(i){return i.current!==false;}).map(function(i){return i.per_oz;}));
    if(med==null||!med||item.per_oz==null)return {ratio:null,median:med,cls:'tone-mid'};
    var r=item.per_oz/med;
    return {ratio:r,median:med,cls:r<=0.85?'tone-low2':r<=1?'tone-low':r<=1.15?'tone-high':'tone-high2'};
  }
  var api = { priceTone: priceTone, median: median, groupCategories: groupCategories, cheapestNonFav: cheapestNonFav, displayCategory: displayCategory, parseCSV: parseCSV, normRows: normRows, buildItems: buildItems, favoriteAlerts: favoriteAlerts, sortItems: sortItems };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------- UI ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var state = { items: [], dates: [], favs: {}, expanded: {}, seeMore: {}, chart: null, snapshot: null, q: '' };
  var PLACEHOLDERS = [{ category: 'Quest Bars', label: 'Quest bars', items: [], best: null, saleCount: 0, placeholder: true }];
  function money(v) { return v == null ? '—' : '$' + v.toFixed(2); }
  function oz(v) { return v == null ? '—' : (v < 1 ? (v * 100).toFixed(1) + '¢' : '$' + v.toFixed(2)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function loadState() { try { var d = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); state.favs = d.favorites || {}; state.expanded = d.expanded || {}; } catch (e) { state.favs = {}; state.expanded = {}; } }
  function saveState() { try { var d = {}; try { d = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (e) {} d.favorites = state.favs; d.expanded = state.expanded; localStorage.setItem(STORE_KEY, JSON.stringify(d)); } catch (e) {} }
  function fmtDate(d) { if (!d) return ''; var p = d.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); }
  function title(i) { return i.brand + ' ' + i.name; }
  function thumbHtml(it, cls) {
    var local = it.imageLocal || (it.id ? 'data/img/' + it.id + '.jpg' : '');
    var remote = it.image || '';
    var src = local || remote;
    if (!src) return '<span class="thumb thumb-fallback ' + (cls || '') + '" aria-hidden="true"></span>';
    var fb = (local && remote && local !== remote) ? ' data-fallback="' + esc(remote) + '"' : '';
    return '<img class="thumb ' + (cls || '') + '" src="' + esc(src) + '" alt="" loading="lazy" decoding="async"' + fb + ' onerror="window.__thumbErr&&__thumbErr(this)">';
  }
  window.__thumbErr = function (img) {
    var next = img.getAttribute('data-fallback');
    if (next) { img.removeAttribute('data-fallback'); img.src = next; return; }
    img.onerror = null; img.removeAttribute('src'); img.classList.add('thumb-fallback');
  };
  function starBtn(i) {
    return '<button class="star' + (state.favs[i.id] ? ' on' : '') + '" data-star="' + esc(i.id) + '" aria-label="Favorite ' + esc(title(i)) + '">' + (state.favs[i.id] ? '♥' : '♡') + '</button>';
  }
  /* Favorite: full-width row so the current price gets the space (big, right-aligned). */
  function favRowHtml(i) {
    return '<div class="fav-row" data-open="' + esc(i.id) + '" role="button" tabindex="0">' + thumbHtml(i, 'fav-img') +
      '<span class="fav-main"><b>' + esc(i.brand) + '</b>' + (i.onSale ? '<span class="badge">SALE</span>' : '') +
      '<small>' + esc(i.name) + ' · ' + esc(i.size) + 'oz' + (i.promoEnd ? ' · thru ' + esc(shortDate(i.promoEnd)) : '') + '</small></span>' +
      '<span class="fav-price"><b>' + money(i.price) + '</b>' +
      (i.onSale ? '<s>' + money(i.reg) + '</s>' : '') +
      '<small>' + oz(i.per_oz) + '/oz · low ' + oz(i.low) + '</small></span>' + starBtn(i) + '</div>';
  }
  /* Deal mini-card: photo fills the tile, corner box = current price, colored by
     per-oz vs the category median (green low / red high, see priceTone). Tap = detail. */
  function dealHtml(i, catItems) {
    var t = priceTone(i, catItems);
    var tip = oz(i.per_oz) + '/oz vs ' + oz(t.median) + '/oz category median' + (t.ratio ? ' (' + Math.round(t.ratio * 100) + '%)' : '');
    return '<div class="deal" data-open="' + esc(i.id) + '" role="button" tabindex="0" title="' + esc(title(i) + ' — ' + tip) + '">' +
      thumbHtml(i, 'deal-img') + starBtn(i) +
      '<span class="deal-price ' + t.cls + '">' + money(i.price) + '</span>' +
      '<span class="deal-brand">' + esc(i.brand) + '</span>' +
      '<span class="deal-oz">' + oz(i.per_oz) + '/oz</span></div>';
  }
  function rowHtml(i) {
    return '<div class="prow" data-open="' + esc(i.id) + '" role="button" tabindex="0">' + thumbHtml(i, 'prow-img') +
      '<span class="prow-main"><b>' + esc(i.brand) + '</b>' + (i.onSale ? '<span class="badge">SALE</span>' : '') +
      '<small>' + esc(i.name) + ' · ' + esc(i.size) + 'oz</small></span>' +
      '<span class="prow-price"><b>' + money(i.price) + '</b><small>' + oz(i.per_oz) + '/oz · low ' + oz(i.low) + '</small></span>' + starBtn(i) + '</div>';
  }
  function renderBanner() {
    var alerts = favoriteAlerts(state.items, state.favs, state.dates), b = $('favBanner');
    if (!alerts.length) { b.hidden = true; return; }
    b.innerHTML = '<button class="x" aria-label="Dismiss">×</button><strong>★ ' + alerts.length + ' favorite deal' + (alerts.length > 1 ? 's' : '') + '</strong> ' +
      alerts.map(function (a) { return esc(a.item.brand) + ' ' + money(a.item.price) + ' (' + esc(a.why.join(', ')) + ')'; }).join(' · ');
    b.hidden = false;
    b.querySelector('.x').onclick = function () { b.hidden = true; };
  }
  function renderSummary() {
    var cur = state.items.filter(function (i) { return i.current; });
    var sale = cur.filter(function (i) { return i.onSale; });
    var best = sortItems(cur, 'per_oz', true)[0];
    $('summary').innerHTML =
      '<div class="stat"><b>' + sale.length + ' / ' + cur.length + '</b><span>on sale now</span></div>' +
      '<div class="stat"><b>' + (best ? oz(best.per_oz) : '—') + '</b><span>cheapest /oz' + (best ? ' · ' + esc(best.brand) : '') + '</span></div>';
  }
  function matches(i) { return !state.q || (title(i) + ' ' + i.category).toLowerCase().indexOf(state.q) >= 0; }
  function renderBento() {
    var groups = groupCategories(state.items);
    PLACEHOLDERS.forEach(function (p) { if (!groups.some(function (g) { return g.category === p.category; })) groups.push(p); });
    $('bento').innerHTML = groups.map(function (g) {
      var open = !!state.expanded[g.category] || (state.q && g.items.some(matches));
      var head = '<button class="bento-head" data-cat="' + esc(g.category) + '" aria-expanded="' + open + '">' +
        (g.best ? thumbHtml(g.best, 'bento-img') : '<span class="thumb thumb-fallback bento-img"></span>') +
        '<span class="bento-title">' + esc(g.label) + '<small>' + (g.placeholder ? 'not tracked yet' : g.items.length + ' tracked') + '</small></span>' +
        (g.best ? '<span class="bento-best"><b>' + oz(g.best.per_oz) + '/oz</b><small>best · ' + esc(g.best.brand) + '</small></span>' : '') +
        (g.saleCount ? '<span class="badge">' + g.saleCount + ' sale</span>' : '') +
        '<span class="chev">' + (open ? '▾' : '▸') + '</span></button>';
      if (!open) return '<section class="bento">' + head + '</section>';
      if (g.placeholder) return '<section class="bento open">' + head + '<p class="note pad">Tell me which flavors and I’ll track them here.</p></section>';
      var favs = g.items.filter(function (i) { return state.favs[i.id] && matches(i); });
      var cheap = cheapestNonFav(g.items.filter(matches), state.favs, 12);
      var all = g.items.filter(matches);
      var body = '<div class="bento-body">' +
        '<div class="sec-line"><span>♥ Favorites</span><span class="sec-note">current price →</span></div>' +
        (favs.length ? '<div class="fav-list">' + favs.map(favRowHtml).join('') + '</div>' : '<p class="note">No favorites yet — ♡ any below.</p>') +
        '<div class="sec-line"><span>Deals · cheapest same size+</span><span class="deal-legend"><i class="tone-low"></i>≤ median ¢/oz <i class="tone-high2"></i>&gt; median</span><button class="see-more" data-more="' + esc(g.category) + '">' + (state.seeMore[g.category] ? 'see less' : 'see more') + '</button></div>' +
        (cheap.length ? '<div class="deal-grid">' + cheap.map(function (i) { return dealHtml(i, g.items); }).join('') + '</div>' : '<p class="note">Nothing bigger to compare.</p>') +
        (state.seeMore[g.category] ? '<div class="sec-line"><span>All ' + esc(g.label) + ' · ' + all.length + '</span></div><div class="plist">' + all.map(rowHtml).join('') + '</div>' : '') +
        '</div>';
      return '<section class="bento open">' + head + body + '</section>';
    }).join('');
  }
  function renderAll() { renderBanner(); renderSummary(); renderBento(); }
  function openDetail(id) {
    var it = state.items.filter(function (i) { return i.id === id; })[0];
    if (!it) return;
    var sheet = $('sheet');
    sheet.innerHTML = '<div class="sheet-card" role="dialog" aria-label="' + esc(title(it)) + '">' +
      '<button class="sheet-x" aria-label="Close">✕</button>' +
      '<div class="sheet-top">' + thumbHtml(it, 'sheet-img') + '<div><b>' + esc(it.brand) + '</b><span class="pname">' + esc(it.name) + '</span>' +
      '<span class="pprice">' + money(it.price) + (it.onSale ? ' <s>' + money(it.reg) + '</s>' : '') + ' · ' + oz(it.per_oz) + '/oz</span>' +
      '<span class="poz">' + esc(it.size) + 'oz · low ' + oz(it.low) + '/oz · ' + it.days + 'd history' + (it.promoEnd ? ' · sale thru ' + esc(shortDate(it.promoEnd)) : '') + '</span>' +
      '<span class="sheet-actions">' + starBtn(it) + (it.url ? '<a class="acme" href="' + esc(it.url) + '" target="_blank" rel="noopener">Acme ↗</a>' : '') + '</span></div></div>' +
      '<div class="chart-box"><canvas id="histChart"></canvas></div>' +
      '<div class="hist-list">' + it.history.slice().reverse().slice(0, 8).map(function (h) {
        return '<span>' + esc(shortDate(h.date)) + ' <b>' + money(h.price) + '</b> ' + oz(h.per_oz) + '/oz</span>';
      }).join('') + '</div></div>';
    sheet.hidden = false;
    sheet.querySelector('.sheet-x').onclick = closeDetail;
    sheet.onclick = function (e) { if (e.target === sheet) closeDetail(); };
    var star = sheet.querySelector('[data-star]');
    if (star) star.onclick = function () { toggleFav(id); openDetail(id); };
    drawHistory(it);
  }
  function closeDetail() { $('sheet').hidden = true; if (state.chart) { state.chart.destroy(); state.chart = null; } }
  /* Habits-style scrub: drag/tap across the plot -> popup bubble + crosshair + big dot. */
  var crosshairPlugin = {
    id: 'scrubCrosshair',
    afterDatasetsDraw: function (chart) {
      var act = chart.getActiveElements && chart.getActiveElements();
      if (!act || !act.length) return;
      var el = act[0].element, area = chart.chartArea, ctx = chart.ctx;
      ctx.save();
      ctx.strokeStyle = 'rgba(180,83,9,.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(el.x, area.top); ctx.lineTo(el.x, area.bottom); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(el.x, el.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#b45309'; ctx.stroke();
      ctx.beginPath(); ctx.arc(el.x, el.y, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#b45309'; ctx.fill();
      ctx.restore();
    }
  };
  function drawHistory(it) {
    var el = $('histChart'); if (!el || typeof Chart === 'undefined') return;
    var byDate = {}; it.history.forEach(function (h) { byDate[h.date] = h; });
    if (state.chart) state.chart.destroy();
    var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var tick = dark ? '#cbd5e1' : '#334155', grid = dark ? 'rgba(148,163,184,.18)' : 'rgba(100,116,139,.16)';
    state.chart = new Chart(el, { type: 'line', plugins: [crosshairPlugin],
      data: { labels: state.dates.map(function (d) { return d.slice(5).replace('-', '/'); }),
      datasets: [{ label: '¢/oz', data: state.dates.map(function (d) { return byDate[d] ? Math.round(byDate[d].per_oz * 1000) / 10 : null; }),
        borderColor: '#b45309', backgroundColor: 'rgba(180,83,9,.14)', fill: true, borderWidth: 2.5,
        pointRadius: 3, pointHoverRadius: 7, pointHitRadius: 14, pointBackgroundColor: '#b45309', spanGaps: true, tension: 0.2 }] },
      options: { responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'index', intersect: false, axis: 'x' },
        hover: { mode: 'index', intersect: false },
        events: ['mousemove', 'mouseout', 'click', 'touchstart', 'touchmove', 'touchend'],
        plugins: { legend: { display: false },
          tooltip: { enabled: true, displayColors: false, backgroundColor: 'rgba(15,23,42,.94)', titleColor: '#fff',
            bodyColor: '#fff', titleFont: { size: 13, weight: 'bold' }, bodyFont: { size: 13 },
            padding: 8, cornerRadius: 4, caretSize: 6,
            callbacks: {
              title: function (items) { var d = state.dates[items[0].dataIndex]; return d ? fmtDate(d) : ''; },
              label: function (item) { var h = byDate[state.dates[item.dataIndex]];
                return h ? money(h.price) + '  ·  ' + oz(h.per_oz) + '/oz' + (h.sale != null && h.reg != null && h.sale < h.reg ? '  ·  sale (was ' + money(h.reg) + ')' : '') : 'no price'; }
            } } },
        scales: {
          x: { ticks: { color: tick, font: { size: 11 }, maxTicksLimit: 6, maxRotation: 0, autoSkip: true },
               grid: { color: grid }, title: { display: true, text: 'date', color: tick, font: { size: 11, weight: 'bold' } } },
          y: { ticks: { color: tick, font: { size: 11 }, maxTicksLimit: 6, callback: function (v) { return v + '¢'; } },
               grid: { color: grid }, title: { display: true, text: '¢ / oz', color: tick, font: { size: 11, weight: 'bold' } } }
        } } });
  }
  function toggleFav(id) { if (state.favs[id]) delete state.favs[id]; else state.favs[id] = true; saveState(); renderAll(); }
  function wire() {
    $('q').addEventListener('input', function () { state.q = $('q').value.trim().toLowerCase(); renderBento(); });
    $('bento').addEventListener('click', function (e) {
      var star = e.target.closest('[data-star]');
      if (star) { e.stopPropagation(); toggleFav(star.dataset.star); return; }
      var more = e.target.closest('[data-more]');
      if (more) { state.seeMore[more.dataset.more] = !state.seeMore[more.dataset.more]; renderBento(); return; }
      var head = e.target.closest('[data-cat]');
      if (head) { var c = head.dataset.cat; state.expanded[c] = !state.expanded[c]; saveState(); renderBento(); return; }
      var open = e.target.closest('[data-open]');
      if (open) openDetail(open.dataset.open);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDetail(); });
  }
  function fetchText(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); }); }
  function init() {
    loadState(); wire();
    Promise.all([fetchText('data/prices.csv'), fetchText('data/snapshot.json').then(JSON.parse).catch(function () { return null; })])
      .then(function (res) {
        state.snapshot = res[1];
        var built = buildItems(normRows(parseCSV(res[0])), res[1]);
        state.items = built.items; state.dates = built.dates;
        $('asOf').textContent = 'prices as of ' + fmtDate(built.latestDate);
        renderAll();
      })
      .catch(function (err) { $('error').hidden = false; $('error').textContent = 'Could not load prices: ' + err.message; $('asOf').textContent = ''; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
