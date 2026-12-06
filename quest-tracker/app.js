/* Quest Bar Prices — reads data/prices.csv + data/catalog.json at load. */
(function (root) {
  'use strict';
  var TARGET = 2.0;
  var STORE_KEY = 'quest-tracker-v1';
  var LINE_ORDER = ['Protein Bar', 'Hero', 'Overload', 'Stacks'];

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
  function cents(v) { return v == null ? null : Math.round(v * 100) / 100; }
  function tier(perBar) {
    var p = cents(perBar);
    if (p == null) return '';
    if (p <= TARGET) return 'good';
    if (p <= 2.25) return 'mid';
    return 'bad';
  }
  function normRows(raw) {
    return raw.map(function (r) {
      var pack = num(r.pack_count) || 12;
      var price = num(r.price);
      var per = num(r.per_bar);
      if (per == null && price != null) per = price / pack;
      return {
        date: r.date, asin: r.asin, flavor: r.flavor, line: r.line || 'Other', pack: pack,
        price: price, per_bar: per, seller: r.seller, url: r.url || ('https://www.amazon.com/dp/' + r.asin),
        sns5: num(r.sns5), sns15: num(r.sns15)
      };
    }).filter(function (r) { return r.date && r.asin && r.price != null; });
  }
  /* Build one item per ASIN: latest row + history + lowest seen. */
  function buildItems(rows, catalog) {
    var cat = {};
    (catalog || []).forEach(function (c) { if (c.asin) cat[c.asin] = c; });
    var dates = Array.from(new Set(rows.map(function (r) { return r.date; }))).sort();
    var latestDate = dates[dates.length - 1] || null;
    var by = {};
    rows.forEach(function (r) { (by[r.asin] = by[r.asin] || []).push(r); });
    var items = Object.keys(by).map(function (asin) {
      var hist = by[asin].slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
      var last = hist[hist.length - 1];
      var c = cat[asin] || {};
      var low = Math.min.apply(null, hist.map(function (h) { return h.per_bar; }));
      var prevLow = hist.length > 1 ? Math.min.apply(null, hist.slice(0, -1).map(function (h) { return h.per_bar; })) : null;
      var pack = last.pack || 12;
      return {
        asin: asin, flavor: last.flavor, line: last.line, pack: pack, url: last.url, seller: last.seller,
        date: last.date, current: last.date === latestDate,
        price: last.price, per_bar: last.per_bar, sns5: last.sns5, sns15: last.sns15,
        sns15_bar: last.sns15 != null ? last.sns15 / pack : null,
        low: low, prevLow: prevLow, days: hist.length, history: hist,
        camelLow: c.low != null && !c.low_note ? c.low / pack : null, camelLowDate: c.low_date || null,
        camelAvg: c.avg != null ? c.avg / pack : null,
        camelHigh: c.high != null && !c.high_note ? c.high / pack : null,
        image: c.image || null, imageLocal: 'data/img/' + asin + '.jpg'
      };
    });
    return { items: items, dates: dates, latestDate: latestDate };
  }
  /* Favorites worth a banner: <= $2/bar, or at its lowest seen (needs 2+ days of history). */
  function favoriteAlerts(items, favs) {
    var out = [];
    items.forEach(function (it) {
      if (!favs[it.asin] || !it.current) return;
      var why = [];
      if (cents(it.per_bar) <= TARGET) why.push('$' + it.per_bar.toFixed(2) + '/bar');
      if (it.days >= 2 && cents(it.per_bar) <= cents(it.prevLow)) why.push('lowest seen');
      if (why.length) out.push({ item: it, why: why });
    });
    return out;
  }
  function sortItems(items, key, asc) {
    var dir = asc ? 1 : -1;
    return items.slice().sort(function (a, b) {
      var x = key === 'sns15' ? a.sns15_bar : a[key], y = key === 'sns15' ? b.sns15_bar : b[key];
      if (x == null && y == null) return 0;
      if (x == null) return 1;
      if (y == null) return -1;
      if (typeof x === 'string') return x.localeCompare(y) * dir;
      return (x - y) * dir || a.flavor.localeCompare(b.flavor);
    });
  }
  var api = { parseCSV: parseCSV, normRows: normRows, buildItems: buildItems, favoriteAlerts: favoriteAlerts, tier: tier, sortItems: sortItems };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------- UI ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var state = { items: [], dates: [], sort: 'per_bar', asc: true, favs: {}, chart: null, favChart: null, view: 'list', sliderIdx: 0, sliderList: [] };
  function money(v) { return v == null ? '—' : '$' + v.toFixed(2); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function loadFavs() {
    try { var s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); return s.favorites || {}; } catch (e) { return {}; }
  }
  function saveFavs() { try { localStorage.setItem(STORE_KEY, JSON.stringify({ favorites: state.favs })); } catch (e) {} }
  function fmtDate(d) {
    if (!d) return '';
    var p = d.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  }
  function label(it) { return it.line === 'Protein Bar' ? it.flavor : it.line + ' · ' + it.flavor; }
  function thumbHtml(it) {
    var local = it.imageLocal || (it.asin ? 'data/img/' + it.asin + '.jpg' : '');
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
    var alerts = favoriteAlerts(state.items, state.favs), b = $('favBanner');
    if (!alerts.length) { b.hidden = true; return; }
    b.innerHTML = '<button class="x" aria-label="Dismiss">×</button><strong>★ ' + alerts.length + ' favorite' + (alerts.length > 1 ? 's are' : ' is') + ' a good deal</strong><ul>' +
      alerts.map(function (a) { return '<li><a href="' + esc(a.item.url) + '" target="_blank" rel="noopener">' + esc(label(a.item)) + '</a> — ' + money(a.item.price) + ' (' + esc(a.why.join(', ')) + ')</li>'; }).join('') + '</ul>';
    b.hidden = false;
    b.querySelector('.x').onclick = function () { b.hidden = true; };
  }
  function renderSummary() {
    var cur = state.items.filter(function (i) { return i.current; });
    var good = cur.filter(function (i) { return tier(i.per_bar) === 'good'; });
    var best = sortItems(cur, 'per_bar', true);
    $('summary').innerHTML =
      '<div class="stat big"><b>' + (best[0] ? money(best[0].per_bar) : '—') + '</b><span>cheapest /bar today</span></div>' +
      '<div class="stat"><b>' + good.length + ' / ' + cur.length + '</b><span>≤ $2.00/bar</span></div>' +
      '<div class="stat"><b>' + Object.keys(state.favs).length + ' ★</b><span>favorites tracked</span></div>';
    $('bestList').innerHTML = best.slice(0, 6).map(function (i) {
      return '<a class="deal-card" href="' + esc(i.url) + '" target="_blank" rel="noopener">' + thumbHtml(i) +
        '<span class="deal-name">' + esc(label(i)) + '</span>' +
        '<span class="pill ' + tier(i.per_bar) + '">' + money(i.per_bar) + '/bar</span>' +
        '<span class="deal-price">' + money(i.price) + ' · 12-pack</span></a>';
    }).join('');
  }
  function lowWithin(it, days) {
    if (!state.dates.length) return null;
    var latest = new Date(state.dates[state.dates.length - 1] + 'T00:00:00');
    var vals = it.history.filter(function (h) {
      return (latest - new Date(h.date + 'T00:00:00')) / 86400000 < days;
    }).map(function (h) { return h.per_bar; });
    return vals.length ? Math.min.apply(null, vals) : null;
  }
  function renderFavChart() {
    var favs = state.items.filter(function (i) { return state.favs[i.asin] && i.current; });
    var fallback = !favs.length;
    var list = fallback ? sortItems(state.items.filter(function (i) { return i.current; }), 'per_bar', true).slice(0, 5) : favs;
    $('favChartNote').textContent = fallback
      ? 'Star flavors below to track them here — showing the 5 cheapest meanwhile.'
      : 'Per bar: today vs lowest in the last 7 and 14 days.';
    if (typeof Chart === 'undefined' || !list.length) return;
    var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    var grid = dark ? '#2b303b' : '#e2e8f0', ink = dark ? '#cbd5e1' : '#475569';
    var ds = [
      { label: 'Today', data: list.map(function (i) { return cents(i.per_bar); }), backgroundColor: '#2563eb', borderRadius: 4 },
      { label: 'Low · 7 days', data: list.map(function (i) { return cents(lowWithin(i, 7)); }), backgroundColor: '#16a34a', borderRadius: 4 },
      { label: 'Low · 14 days', data: list.map(function (i) { return cents(lowWithin(i, 14)); }), backgroundColor: '#f59e0b', borderRadius: 4 }
    ];
    if (state.favChart) state.favChart.destroy();
    state.favChart = new Chart($('favChart'), {
      type: 'bar',
      data: { labels: list.map(function (i) { return i.flavor; }), datasets: ds },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false, animation: false,
        scales: {
          x: { ticks: { color: ink, callback: function (v) { return '$' + Number(v).toFixed(2); } }, grid: { color: grid } },
          y: { ticks: { color: ink, font: { size: 11 } }, grid: { display: false } }
        },
        plugins: {
          legend: { labels: { color: ink, boxWidth: 14, font: { size: 11 } } },
          tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': $' + Number(c.parsed.x).toFixed(2) + '/bar'; } } }
        }
      }
    });
  }
  function filteredItems() {
    var q = $('q').value.trim().toLowerCase(), line = $('lineFilter').value;
    var favOnly = $('favOnly').checked, dealOnly = $('dealOnly').checked;
    return state.items.filter(function (i) {
      if (!i.current) return false;
      if (line && i.line !== line) return false;
      if (q && i.flavor.toLowerCase().indexOf(q) < 0 && i.line.toLowerCase().indexOf(q) < 0) return false;
      if (favOnly && !state.favs[i.asin]) return false;
      if (dealOnly && tier(i.per_bar) !== 'good') return false;
      return true;
    });
  }
  function renderSlider() {
    var list = state.sliderList, card = $('sliderCard');
    if (!list.length) { card.innerHTML = '<p class="note">No packs match.</p>'; $('sliderCount').textContent = '0 of 0'; return; }
    state.sliderIdx = Math.max(0, Math.min(state.sliderIdx, list.length - 1));
    var i = list[state.sliderIdx];
    card.innerHTML = thumbHtml(i) +
      '<div class="slider-flavor">' + esc(i.flavor) + '</div>' +
      '<div class="slider-line">' + esc(i.line) + ' · 12-pack</div>' +
      '<div><span class="pill ' + tier(i.per_bar) + '">' + money(i.per_bar) + '/bar today</span></div>' +
      '<div class="slider-stats">' +
      '<div><b>' + money(i.price) + '</b><span>pack</span></div>' +
      '<div><b>' + (i.sns15_bar != null ? money(i.sns15_bar) : '—') + '</b><span>S&amp;S 15% /bar</span></div>' +
      '<div><b>' + money(lowWithin(i, 7)) + '</b><span>low · 7 days</span></div>' +
      '<div><b>' + money(lowWithin(i, 14)) + '</b><span>low · 14 days</span></div>' +
      '</div>' +
      '<div class="slider-actions">' +
      '<button class="star' + (state.favs[i.asin] ? ' on' : '') + '" data-asin="' + esc(i.asin) + '" aria-label="Favorite ' + esc(i.flavor) + '">' + (state.favs[i.asin] ? '★' : '☆') + '</button>' +
      '<a class="buy-btn" href="' + esc(i.url) + '" target="_blank" rel="noopener">Amazon ↗</a></div>';
    $('sliderCount').textContent = (state.sliderIdx + 1) + ' of ' + list.length;
    $('sliderPrev').disabled = state.sliderIdx === 0;
    $('sliderNext').disabled = state.sliderIdx === list.length - 1;
  }
  function setView(v) {
    state.view = v;
    try { localStorage.setItem('quest-tracker-view', v); } catch (e) {}
    $('viewList').classList.toggle('on', v === 'list');
    $('viewSlider').classList.toggle('on', v === 'slider');
    $('listView').hidden = v !== 'list';
    $('sliderView').hidden = v !== 'slider';
    if (v === 'slider') renderSlider();
  }
  function renderTable() {
    var list = sortItems(filteredItems(), state.sort, state.asc);
    state.sliderList = list;
    if (state.view === 'slider') renderSlider();
    var lines = LINE_ORDER.concat(Array.from(new Set(list.map(function (i) { return i.line; }))).filter(function (l) { return LINE_ORDER.indexOf(l) < 0; }));
    var html = '';
    lines.forEach(function (l) {
      var g = list.filter(function (i) { return i.line === l; });
      if (!g.length) return;
      html += '<tr class="group"><td colspan="6">' + esc(l) + ' · ' + g.length + '</td></tr>';
      g.forEach(function (i) {
        var camel = [];
        if (i.camelLow != null) camel.push('camel low ' + money(i.camelLow));
        if (i.camelAvg != null) camel.push('avg ' + money(i.camelAvg));
        html += '<tr>' +
          '<td><button class="star' + (state.favs[i.asin] ? ' on' : '') + '" data-asin="' + esc(i.asin) + '" aria-label="Favorite ' + esc(i.flavor) + '">' + (state.favs[i.asin] ? '★' : '☆') + '</button></td>' +
          '<td class="flavor">' + thumbHtml(i) + '<div class="flavor-text"><a href="' + esc(i.url) + '" target="_blank" rel="noopener">' + esc(i.flavor) + '</a><small>' + esc(camel.join(' · ')) + (i.seller && i.seller !== 'Amazon.com' ? ' · sold by ' + esc(i.seller) : '') + '</small></div></td>' +
          '<td class="num">' + money(i.price) + '</td>' +
          '<td class="num ' + tier(i.per_bar) + '">' + money(i.per_bar) + '</td>' +
          '<td class="num">' + (i.sns15_bar != null ? money(i.sns15_bar) : '—') + '</td>' +
          '<td class="num">' + money(i.low) + '</td></tr>';
      });
    });
    $('tbody').innerHTML = html || '<tr><td colspan="6" class="note">No packs match.</td></tr>';
    document.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.classList.toggle('sorted', th.dataset.sort === state.sort);
      th.classList.toggle('asc', th.dataset.sort === state.sort && state.asc);
    });
  }
  function fillChartPick(preferAsin) {
    var sel = $('chartPick');
    var items = state.items.slice().sort(function (a, b) {
      var la = LINE_ORDER.indexOf(a.line), lb = LINE_ORDER.indexOf(b.line);
      return (la - lb) || a.flavor.localeCompare(b.flavor);
    });
    sel.innerHTML = items.map(function (i) { return '<option value="' + esc(i.asin) + '">' + (state.favs[i.asin] ? '★ ' : '') + esc(label(i)) + '</option>'; }).join('');
    if (preferAsin) sel.value = preferAsin;
  }
  function renderChart() {
    var asin = $('chartPick').value;
    var it = state.items.filter(function (i) { return i.asin === asin; })[0];
    if (!it) return;
    var labels = state.dates;
    var byDate = {};
    it.history.forEach(function (h) { byDate[h.date] = h; });
    var flat = function (v) { return labels.map(function () { return v; }); };
    var one = labels.length < 2; /* single day: draw reference lines as short dashes */
    var ref = function (o) { if (one) { o.pointRadius = 14; o.pointStyle = 'line'; o.pointBorderWidth = 2; } return o; };
    var ds = [
      { label: 'Price / bar', data: labels.map(function (d) { return byDate[d] ? cents(byDate[d].per_bar) : null; }), borderColor: '#2563eb', backgroundColor: '#2563eb', borderWidth: 2.5, pointRadius: 4, spanGaps: true, tension: 0.2 },
      { label: 'S&S 15% / bar', data: labels.map(function (d) { var h = byDate[d]; return h && h.sns15 != null ? cents(h.sns15 / it.pack) : null; }), borderColor: '#7c3aed', backgroundColor: '#7c3aed', borderWidth: 1.5, pointRadius: 3, spanGaps: true, borderDash: [2, 3] },
      ref({ label: '$2 target', data: flat(TARGET), borderColor: '#16a34a', borderWidth: 1.5, pointRadius: 0, borderDash: [6, 4] })
    ];
    if (it.camelAvg != null) ds.push(ref({ label: 'Camel avg', data: flat(cents(it.camelAvg)), borderColor: '#94a3b8', borderWidth: 1.5, pointRadius: 0, borderDash: [4, 4] }));
    if (it.camelLow != null) ds.push(ref({ label: 'Camel low', data: flat(cents(it.camelLow)), borderColor: '#f59e0b', borderWidth: 1.5, pointRadius: 0, borderDash: [1, 3] }));
    var note = it.days + ' day' + (it.days > 1 ? 's' : '') + ' of history in this app.';
    if (it.camelLow != null) note += ' Camelcamelcamel all-time low ' + money(it.camelLow) + '/bar' + (it.camelLowDate ? ' (' + it.camelLowDate + ')' : '') + '.';
    else note += ' Camelcamelcamel low hidden (missing or a data error).';
    if (state.dates.length < 2) note += ' The line fills in as daily prices are added.';
    $('chartNote').textContent = note;
    if (typeof Chart === 'undefined') { $('chartNote').textContent = 'Chart library did not load. ' + note; return; }
    var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
    var grid = dark ? '#2b303b' : '#e2e8f0', ink = dark ? '#cbd5e1' : '#475569';
    var cfg = {
      type: 'line', data: { labels: labels.map(function (d) { return d.slice(5).replace('-', '/'); }), datasets: ds },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'index', intersect: false },
        scales: { y: { ticks: { color: ink, callback: function (v) { return '$' + Number(v).toFixed(2); } }, grid: { color: grid } }, x: { ticks: { color: ink }, grid: { color: grid } } },
        plugins: { legend: { labels: { color: ink, boxWidth: 14, font: { size: 11 } } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': $' + Number(c.parsed.y).toFixed(2); } } } }
      }
    };
    if (state.chart) state.chart.destroy();
    state.chart = new Chart($('chart'), cfg);
  }
  function wire() {
    ['q', 'lineFilter', 'favOnly', 'dealOnly'].forEach(function (id) {
      var h = function () { state.sliderIdx = 0; renderTable(); };
      $(id).addEventListener('input', h); $(id).addEventListener('change', h);
    });
    $('viewList').addEventListener('click', function () { setView('list'); });
    $('viewSlider').addEventListener('click', function () { setView('slider'); });
    $('sliderPrev').addEventListener('click', function () { state.sliderIdx--; renderSlider(); });
    $('sliderNext').addEventListener('click', function () { state.sliderIdx++; renderSlider(); });
    var touchX = null;
    $('sliderCard').addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    $('sliderCard').addEventListener('touchend', function (e) {
      if (touchX == null) return;
      var dx = e.changedTouches[0].clientX - touchX; touchX = null;
      if (dx < -40 && state.sliderIdx < state.sliderList.length - 1) { state.sliderIdx++; renderSlider(); }
      if (dx > 40 && state.sliderIdx > 0) { state.sliderIdx--; renderSlider(); }
    }, { passive: true });
    $('sliderCard').addEventListener('click', function (e) {
      var b = e.target.closest('.star'); if (!b) return;
      var a = b.dataset.asin;
      if (state.favs[a]) delete state.favs[a]; else state.favs[a] = true;
      saveFavs(); renderTable(); renderBanner(); renderSummary(); renderFavChart();
    });
    document.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        var k = th.dataset.sort;
        if (state.sort === k) state.asc = !state.asc; else { state.sort = k; state.asc = k !== 'low' ? true : true; }
        renderTable();
      });
    });
    $('tbody').addEventListener('click', function (e) {
      var b = e.target.closest('.star');
      if (!b) return;
      var a = b.dataset.asin;
      if (state.favs[a]) delete state.favs[a]; else state.favs[a] = true;
      saveFavs();
      var keep = $('chartPick').value;
      renderTable(); renderBanner(); renderSummary(); renderFavChart(); fillChartPick(keep);
    });
    $('chartPick').addEventListener('change', renderChart);
  }
  function fetchText(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); }); }
  function init() {
    state.favs = loadFavs();
    wire();
    try { if (localStorage.getItem('quest-tracker-view') === 'slider') setView('slider'); } catch (e) {}
    Promise.all([fetchText('data/prices.csv'), fetchText('data/catalog.json').then(JSON.parse).catch(function () { return []; })])
      .then(function (res) {
        var built = buildItems(normRows(parseCSV(res[0])), res[1]);
        state.items = built.items; state.dates = built.dates;
        $('asOf').textContent = 'prices as of ' + fmtDate(built.latestDate);
        var lines = Array.from(new Set(state.items.map(function (i) { return i.line; })));
        lines.sort(function (a, b) { return LINE_ORDER.indexOf(a) - LINE_ORDER.indexOf(b); });
        $('lineFilter').innerHTML = '<option value="">All lines</option>' + lines.map(function (l) { return '<option>' + esc(l) + '</option>'; }).join('');
        renderBanner(); renderSummary(); renderFavChart(); renderTable();
        var favFirst = state.items.filter(function (i) { return state.favs[i.asin]; })[0];
        var cheapest = sortItems(state.items.filter(function (i) { return i.current; }), 'per_bar', true)[0];
        fillChartPick((favFirst || cheapest || {}).asin);
        renderChart();
      })
      .catch(function (err) { $('error').hidden = false; $('error').textContent = 'Could not load prices: ' + err.message; $('asOf').textContent = ''; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(this);
