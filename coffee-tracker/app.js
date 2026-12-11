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
  var api = { parseCSV: parseCSV, normRows: normRows, buildItems: buildItems, favoriteAlerts: favoriteAlerts, sortItems: sortItems };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------- UI ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var state = { items: [], dates: [], sort: 'per_oz', asc: true, favs: {}, chart: null, snapshot: null };
  function money(v) { return v == null ? '—' : '$' + v.toFixed(2); }
  function oz(v) { return v == null ? '—' : (v < 1 ? (v * 100).toFixed(1) + '¢' : '$' + v.toFixed(2)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function loadFavs() { try { return (JSON.parse(localStorage.getItem(STORE_KEY) || '{}').favorites) || {}; } catch (e) { return {}; } }
  function saveFavs() { try { localStorage.setItem(STORE_KEY, JSON.stringify({ favorites: state.favs })); } catch (e) {} }
  function fmtDate(d) { if (!d) return ''; var p = d.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); }
  function title(i) { return i.brand + ' ' + i.name; }
  function link(i, text) { return i.url ? '<a href="' + esc(i.url) + '" target="_blank" rel="noopener">' + esc(text) + '</a>' : esc(text); }
  function thumbHtml(it) {
    var local = it.imageLocal || (it.id ? 'data/img/' + it.id + '.jpg' : '');
    var remote = it.image || '';
    var src = local || remote;
    if (!src) return '<span class="thumb thumb-fallback" aria-hidden="true"></span>';
    var fb = (local && remote && local !== remote) ? ' data-fallback="' + esc(remote) + '"' : '';
    return '<img class="thumb" src="' + esc(src) + '" alt="" width="44" height="44" loading="lazy" decoding="async"' + fb + ' onerror="window.__thumbErr&&__thumbErr(this)">';
  }
  window.__thumbErr = function (img) {
    var next = img.getAttribute('data-fallback');
    if (next) { img.removeAttribute('data-fallback'); img.src = next; return; }
    img.onerror = null;
    img.removeAttribute('src');
    img.classList.add('thumb-fallback');
  };

  function renderBanner() {
    var alerts = favoriteAlerts(state.items, state.favs, state.dates), b = $('favBanner');
    if (!alerts.length) { b.hidden = true; return; }
    b.innerHTML = '<button class="x" aria-label="Dismiss">×</button><strong>★ ' + alerts.length + ' favorite' + (alerts.length > 1 ? 's have' : ' has') + ' a deal</strong><ul>' +
      alerts.map(function (a) { return '<li>' + link(a.item, title(a.item)) + ' — ' + money(a.item.price) + ' (' + esc(a.why.join(', ')) + ')</li>'; }).join('') + '</ul>';
    b.hidden = false;
    b.querySelector('.x').onclick = function () { b.hidden = true; };
  }
  function renderSummary() {
    var cur = state.items.filter(function (i) { return i.current; });
    var sale = sortItems(cur.filter(function (i) { return i.onSale; }), 'per_oz', true);
    var best = sortItems(cur, 'per_oz', true)[0];
    $('summary').innerHTML =
      '<div class="stat"><b>' + sale.length + ' / ' + cur.length + '</b><span>on sale now</span></div>' +
      '<div class="stat"><b>' + (best ? oz(best.per_oz) : '—') + '</b><span>cheapest per oz' + (best ? ' (' + esc(best.brand) + ')' : '') + '</span></div>';
    $('saleList').innerHTML = sale.map(function (i) {
      return '<div class="deal-card">' + thumbHtml(i) + '<b>' + esc(i.brand) + '</b><span class="deal-name">' + esc(i.name) + '</span>' +
        '<span class="deal-price">' + money(i.sale) + ' <s>' + money(i.reg) + '</s></span>' +
        '<span class="deal-oz">' + oz(i.per_oz) + '/oz' + (i.promoEnd ? ' · thru ' + esc(shortDate(i.promoEnd)) : '') + '</span></div>';
    }).join('') || '<p class="note">Nothing on sale today.</p>';
    renderFavChart();
  }
  function renderFavChart() {
    var el = $('favChart'); if (!el || typeof Chart === 'undefined') return;
    var favs = state.items.filter(function (i) { return i.current && state.favs[i.id]; });
    if (!favs.length) favs = sortItems(state.items.filter(function (i) { return i.current; }), 'per_oz', true).slice(0, 5);
    function lowDays(it, days) {
      var cutoff = state.dates[Math.max(0, state.dates.length - days)];
      var vals = it.history.filter(function (h) { return h.date >= cutoff; }).map(function (h) { return h.per_oz * 100; });
      return vals.length ? Math.min.apply(null, vals) : null;
    }
    if (state.favChart) state.favChart.destroy();
    state.favChart = new Chart(el, { type: 'bar', data: {
      labels: favs.map(function (i) { return i.brand; }),
      datasets: [
        { label: 'Today', data: favs.map(function (i) { return i.per_oz * 100; }), backgroundColor: '#b45309' },
        { label: 'Low 7d', data: favs.map(function (i) { return lowDays(i, 7); }), backgroundColor: '#f59e0b' },
        { label: 'Low 14d', data: favs.map(function (i) { return lowDays(i, 14); }), backgroundColor: '#fcd34d' }
      ] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { boxWidth: 12 } } }, scales: { y: { title: { display: true, text: '¢/oz' } } } } });
  }
  function renderTable() {
    var q = $('q').value.trim().toLowerCase(), favOnly = $('favOnly').checked, saleOnly = $('saleOnly').checked;
    var cat = $('cat') ? $('cat').value : '';
    var list = sortItems(state.items.filter(function (i) {
      if (!i.current) return false;
      if (q && (title(i) + ' ' + i.category).toLowerCase().indexOf(q) < 0) return false;
      if (favOnly && !state.favs[i.id]) return false;
      if (saleOnly && !i.onSale) return false;
      if (cat && i.category !== cat) return false;
      return true;
    }), state.sort, state.asc);
    var cats = categoryOrder(state.items);
    var grouped = cats.length > 1 && !cat;
    if (grouped) list = cats.reduce(function (acc, c) { return acc.concat(list.filter(function (i) { return i.category === c; })); }, []);
    var lastCat = null, html = '';
    list.forEach(function (i) {
      if (grouped && i.category !== lastCat) {
        lastCat = i.category;
        var n = list.filter(function (x) { return x.category === i.category; }).length;
        html += '<tr class="group"><td colspan="5">' + esc(i.category) + ' <span class="group-count">(' + n + ')</span></td></tr>';
      }
      html += rowHtml(i);
    });
    $('tbody').innerHTML = html || '<tr><td colspan="5" class="note">Nothing matches.</td></tr>';
    markSortHeaders();
  }
  /* Categories in snapshot order (Cold Brew first, then Yogurt, ...). */
  function categoryOrder(items) {
    var out = [];
    items.forEach(function (i) { if (i.current && out.indexOf(i.category) < 0) out.push(i.category); });
    return out;
  }
  function fillCategories() {
    var sel = $('cat');
    if (!sel) return;
    var cats = categoryOrder(state.items), keep = sel.value;
    sel.innerHTML = '<option value="">All categories</option>' + cats.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
    sel.hidden = cats.length < 2;
    if (keep && cats.indexOf(keep) >= 0) sel.value = keep;
  }
  function rowHtml(i) {
      var sub = [];
      if (!/oz/i.test(i.name)) sub.push(i.size + ' fl oz');
      if (i.type === 'concentrate') sub.push('concentrate' + (i.prep_per_oz != null ? ' · ' + oz(i.prep_per_oz) + '/prepared oz' : ''));
      if (i.per_cup != null) sub.push(money(i.per_cup) + '/cup');
      return '<tr>' +
        '<td><button class="star' + (state.favs[i.id] ? ' on' : '') + '" data-id="' + esc(i.id) + '" aria-label="Favorite ' + esc(title(i)) + '">' + (state.favs[i.id] ? '★' : '☆') + '</button></td>' +
        '<td class="flavor">' + thumbHtml(i) + '<div class="flavor-text">' + (i.url ? '<a href="' + esc(i.url) + '" target="_blank" rel="noopener">' + esc(i.brand) + '</a>' : '<b>' + esc(i.brand) + '</b>') +
          (i.onSale ? '<span class="badge">SALE</span>' + (i.promoEnd ? '<span class="badge end">thru ' + esc(shortDate(i.promoEnd)) + '</span>' : '') : '') +
          '<small>' + esc([i.name].concat(sub).join(' · ')) + '</small></div></td>' +
        '<td class="num' + (i.onSale ? ' sale' : '') + '">' + money(i.price) + (i.onSale ? '<span class="was">' + money(i.reg) + '</span>' : '') + '</td>' +
        '<td class="num">' + oz(i.per_oz) + '</td>' +
        '<td class="num">' + oz(i.low) + '</td></tr>';
  }
  function markSortHeaders() {
    document.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.classList.toggle('sorted', th.dataset.sort === state.sort);
      th.classList.toggle('asc', th.dataset.sort === state.sort && state.asc);
    });
  }
  function fillChartPick(prefer) {
    var items = sortItems(state.items, 'name', true);
    $('chartPick').innerHTML = items.map(function (i) { return '<option value="' + esc(i.id) + '">' + (state.favs[i.id] ? '★ ' : '') + esc(title(i)) + '</option>'; }).join('');
    if (prefer) $('chartPick').value = prefer;
  }
  function renderChart() {
    var it = state.items.filter(function (i) { return i.id === $('chartPick').value; })[0];
    if (!it) return;
    var labels = state.dates, byDate = {};
    it.history.forEach(function (h) { byDate[h.date] = h; });
    var note = it.days + ' day' + (it.days > 1 ? 's' : '') + ' of history. Lowest seen ' + oz(it.low) + '/oz.';
    if (state.dates.length < 2) note += ' The line fills in as daily prices are added.';
    $('chartNote').textContent = note;
    if (typeof Chart === 'undefined') { $('chartNote').textContent = 'Chart library did not load. ' + note; return; }
    var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    var grid = dark ? '#2b303b' : '#e2e8f0', ink = dark ? '#cbd5e1' : '#475569';
    var cfg = {
      type: 'line',
      data: { labels: labels.map(function (d) { return d.slice(5).replace('-', '/'); }), datasets: [
        { label: 'Price / oz', data: labels.map(function (d) { return byDate[d] ? r4(byDate[d].per_oz) : null; }), borderColor: '#b45309', backgroundColor: '#b45309', borderWidth: 2.5, pointRadius: 4, spanGaps: true, tension: 0.2 },
        { label: 'Regular / oz', data: labels.map(function (d) { var h = byDate[d]; return h && h.reg != null && h.size ? r4(h.reg / h.size) : null; }), borderColor: '#94a3b8', backgroundColor: '#94a3b8', borderWidth: 1.5, pointRadius: 3, spanGaps: true, borderDash: [4, 4] }
      ] },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
        scales: { y: { ticks: { color: ink, callback: function (v) { return oz(Number(v)); } }, grid: { color: grid } }, x: { ticks: { color: ink }, grid: { color: grid } } },
        plugins: { legend: { labels: { color: ink, boxWidth: 14, font: { size: 11 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + oz(Number(c.parsed.y)); } } } }
      }
    };
    if (state.chart) state.chart.destroy();
    state.chart = new Chart($('chart'), cfg);
  }
  function wire() {
    ['q', 'favOnly', 'saleOnly', 'cat'].filter(function (id) { return $(id); }).forEach(function (id) { $(id).addEventListener('input', renderTable); $(id).addEventListener('change', renderTable); });
    document.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        var k = th.dataset.sort;
        if (state.sort === k) state.asc = !state.asc; else { state.sort = k; state.asc = true; }
        renderTable();
      });
    });
    $('tbody').addEventListener('click', function (e) {
      var b = e.target.closest('.star');
      if (!b) return;
      var id = b.dataset.id;
      if (state.favs[id]) delete state.favs[id]; else state.favs[id] = true;
      saveFavs();
      var keep = $('chartPick').value;
      renderTable(); renderBanner(); fillChartPick(keep);
    });
    $('chartPick').addEventListener('change', renderChart);
  }
  function fetchText(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); }); }
  function init() {
    state.favs = loadFavs();
    wire();
    Promise.all([fetchText('data/prices.csv'), fetchText('data/snapshot.json').then(JSON.parse).catch(function () { return null; })])
      .then(function (res) {
        state.snapshot = res[1];
        var built = buildItems(normRows(parseCSV(res[0])), res[1]);
        state.items = built.items; state.dates = built.dates;
        $('asOf').textContent = 'prices as of ' + fmtDate(built.latestDate);
        fillCategories();
        renderBanner(); renderSummary(); renderTable();
        var fav = state.items.filter(function (i) { return state.favs[i.id]; })[0];
        fillChartPick((fav || sortItems(state.items, 'per_oz', true)[0] || {}).id);
        renderChart();
      })
      .catch(function (err) { $('error').hidden = false; $('error').textContent = 'Could not load prices: ' + err.message; $('asOf').textContent = ''; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
