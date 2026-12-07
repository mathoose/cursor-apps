/* Philly Buffets — Indian buffets & AYCE sushi in Philadelphia.
   Structure mirrors philly-dates: JSON catalog + filters + schedule grid + list + map + favorites in localStorage. */
(function () {
  'use strict';
  var STORAGE_KEY = 'philly-buffets-v1';
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var DAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON_FIRST = [1, 2, 3, 4, 5, 6, 0];
  var CAT_LABEL = { indian: 'Indian buffet', sushi: 'AYCE sushi' };

  var data = { places: [], leads: [], checked: '' };
  var state = { view: 'week', day: 0, time: 'now', cat: '', hood: '', maxPrice: '', q: '', now: false, fav: false, verified: false };
  var store = { version: 1, favs: [] };
  var mapObj = null, mapMarkers = [], openId = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------- storage ---------- */
  function loadStore() {
    try {
      var p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (p && Array.isArray(p.favs)) store = { version: 1, favs: p.favs.filter(function (x) { return typeof x === 'string'; }) };
    } catch (e) { /* ignore */ }
  }
  function saveStore() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } }
  function isFav(id) { return store.favs.indexOf(id) !== -1; }
  function toggleFav(id) {
    var i = store.favs.indexOf(id);
    if (i === -1) store.favs.push(id); else store.favs.splice(i, 1);
    saveStore();
  }

  /* ---------- time (always Philadelphia time) ---------- */
  function nyNow() {
    var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    var o = {};
    parts.forEach(function (p) { o[p.type] = p.value; });
    var h = parseInt(o.hour, 10); if (h === 24) h = 0;
    return { day: DAY_ABBR.indexOf(o.weekday), min: h * 60 + parseInt(o.minute, 10) };
  }
  function toMin(t) { if (t == null) return null; var a = t.split(':'); return parseInt(a[0], 10) * 60 + parseInt(a[1], 10); }
  function fmtMin(m) {
    if (m == null) return '?';
    if (m >= 1440) return 'midnight';
    var h = Math.floor(m / 60), mm = m % 60, ap = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + (mm ? ':' + (mm < 10 ? '0' : '') + mm : ':00') + ' ' + ap;
  }
  function fmtRange(s) { return s.start == null ? 'time not published' : fmtMin(toMin(s.start)) + '–' + fmtMin(toMin(s.end)); }
  function fmtDays(days) {
    var pos = days.map(function (d) { return MON_FIRST.indexOf(d); }).sort(function (a, b) { return a - b; });
    var runs = [], cur = [pos[0]];
    for (var i = 1; i < pos.length; i++) { if (pos[i] === pos[i - 1] + 1) cur.push(pos[i]); else { runs.push(cur); cur = [pos[i]]; } }
    runs.push(cur);
    return runs.map(function (r) {
      var a = DAY_ABBR[MON_FIRST[r[0]]], b = DAY_ABBR[MON_FIRST[r[r.length - 1]]];
      return r.length === 1 ? a : a + '–' + b;
    }).join(', ');
  }
  function money(n) { return n == null ? '?' : '$' + (n % 1 === 0 ? n.toFixed(0) : n.toFixed(2)); }
  function slotPrice(s) { return s.priceNote ? s.priceNote : money(s.price); }

  /* ---------- schedule logic ---------- */
  function slotsOnDay(p, day) { return p.slots.filter(function (s) { return s.days.indexOf(day) !== -1; }); }
  function slotRunning(s, day, min) {
    if (s.days.indexOf(day) === -1 || s.start == null) return false;
    return min >= toMin(s.start) && min < toMin(s.end);
  }
  function currentSel() {
    var n = nyNow();
    return { day: state.day, min: state.time === 'now' ? n.min : parseInt(state.time, 10), isNow: state.time === 'now' && state.day === n.day, today: n.day };
  }
  function cheapest(p) { return Math.min.apply(null, p.slots.map(function (s) { return s.price == null ? 999 : s.price; })); }
  function priceRange(p) {
    var ps = p.slots.map(function (s) { return s.price; }).filter(function (x) { return x != null; });
    var lo = Math.min.apply(null, ps), hi = Math.max.apply(null, ps);
    return lo === hi ? money(lo) : money(lo) + '–' + money(hi);
  }
  /* status of place at day/min: running | later | maybe | none */
  function statusAt(p, day, min) {
    var run = null, later = null, maybe = null;
    slotsOnDay(p, day).forEach(function (s) {
      if (s.start == null) { maybe = maybe || s; return; }
      if (slotRunning(s, day, min)) run = run || s;
      else if (toMin(s.start) > min && (!later || toMin(s.start) < toMin(later.start))) later = s;
    });
    if (run) return { k: 'running', slot: run };
    if (later) return { k: 'later', slot: later };
    if (maybe) return { k: 'maybe', slot: maybe };
    return { k: 'none' };
  }
  function nextRun(p, day, min) {
    for (var i = 0; i < 8; i++) {
      var d = (day + i) % 7, best = null;
      slotsOnDay(p, d).forEach(function (s) {
        if (s.start == null) return;
        if (i === 0 && toMin(s.end) <= min) return;
        var st = i === 0 ? Math.max(toMin(s.start), min) : toMin(s.start);
        if (!best || st < best.st) best = { st: st, slot: s };
      });
      if (best) return { dayOff: i, day: d, slot: best.slot };
    }
    return null;
  }

  /* ---------- filtering ---------- */
  function passes(p, sel) {
    if (state.cat && p.category !== state.cat) return false;
    if (state.hood && p.neighborhood !== state.hood) return false;
    if (state.q) {
      var hay = (p.name + ' ' + p.neighborhood + ' ' + p.address).toLowerCase();
      if (hay.indexOf(state.q) === -1) return false;
    }
    if (state.maxPrice && cheapest(p) > parseFloat(state.maxPrice)) return false;
    if (state.fav && !isFav(p.id)) return false;
    if (state.verified) {
      var anyOk = p.slots.some(function (s) { return s.start != null && s.hoursVerified && s.verified; });
      if (!anyOk) return false;
    }
    if (state.now) {
      var n = nyNow();
      var ok = slotsOnDay(p, n.day).some(function (s) { return slotRunning(s, n.day, n.min); });
      if (!ok) return false;
    }
    return true;
  }
  function filtered() { var sel = currentSel(); return data.places.filter(function (p) { return passes(p, sel); }); }

  /* ---------- rendering helpers ---------- */
  function slotLine(s, opts) {
    opts = opts || {};
    var unv = !(s.verified && s.hoursVerified) || s.start == null;
    return '<div class="slot-line">' +
      (opts.days === false ? '' : '<span class="when">' + esc(fmtDays(s.days)) + '</span>') +
      '<span>' + esc(fmtRange(s)) + '</span>' +
      '<span class="price">' + esc(slotPrice(s)) + '</span>' +
      '<span>' + esc(s.label) + '</span>' +
      (unv ? '<span class="unv">⚠ unverified</span>' : '') + '</div>';
  }
  function statusBadges(p, sel) {
    var st = statusAt(p, sel.day, sel.min), out = '';
    if (st.k === 'running') out += '<span class="badge now">' + (sel.isNow ? '● Available now' : '● Running') + ' · until ' + esc(fmtMin(toMin(st.slot.end))) + '</span>';
    else if (st.k === 'later') out += '<span class="badge soon">Starts ' + esc(fmtMin(toMin(st.slot.start))) + '</span>';
    else if (st.k === 'maybe') out += '<span class="badge warn">Runs ' + esc(DAY_ABBR[sel.day]) + ' · time not published</span>';
    else {
      var nx = nextRun(p, sel.day, sel.min);
      out += '<span class="badge">Not running then' + (nx ? ' · next ' + (nx.dayOff === 0 ? 'later today' : DAY_ABBR[nx.day]) + ' ' + esc(fmtMin(toMin(nx.slot.start))) : '') + '</span>';
    }
    return out;
  }
  function card(p, sel, daySlotsOnly) {
    var st = statusAt(p, sel.day, sel.min);
    var slots = daySlotsOnly ? slotsOnDay(p, sel.day) : p.slots;
    var flagged = p.flags && p.flags.length;
    return '<article class="card' + (st.k === 'running' ? ' running' : '') + '" data-id="' + esc(p.id) + '">' +
      '<div class="card-top"><div style="flex:1"><button type="button" class="card-name" data-open="' + esc(p.id) + '">' + esc(p.name) + '</button>' +
      '<div class="card-sub">' + esc(p.neighborhood) + ' · ' + esc(p.address.replace(/, Philadelphia.*$/, '')) + '</div></div>' +
      '<button type="button" class="fav" data-fav="' + esc(p.id) + '" aria-label="Favorite">' + (isFav(p.id) ? '★' : '☆') + '</button></div>' +
      '<div class="badges"><span class="badge cat-' + p.category + '">' + CAT_LABEL[p.category] + '</span>' +
      '<span class="badge price">' + esc(priceRange(p)) + '</span>' + statusBadges(p, sel) +
      (flagged ? '<span class="badge warn">⚠ check details</span>' : '') + '</div>' +
      slots.map(function (s) { return slotLine(s, { days: !daySlotsOnly }); }).join('') +
      '<div class="card-actions"><button type="button" data-open="' + esc(p.id) + '">Full schedule &amp; sources</button>' +
      '<a href="' + esc(p.website) + '" target="_blank" rel="noopener">Website</a>' +
      (p.phone ? '<a href="tel:' + esc(p.phone.replace(/[^0-9+]/g, '')) + '">Call</a>' : '') + '</div></article>';
  }

  /* ---------- views ---------- */
  function renderDayChips() {
    var n = nyNow();
    $('day-chips').innerHTML = MON_FIRST.map(function (d) {
      return '<button type="button" class="day-chip' + (state.day === d ? ' on' : '') + (n.day === d ? ' today' : '') + '" data-day="' + d + '">' + DAY_ABBR[d] + '</button>';
    }).join('');
  }
  function buildTimeOptions() {
    var html = '<option value="now">Right now (Philly time)</option>';
    for (var m = 10 * 60; m <= 23 * 60 + 30; m += 30) html += '<option value="' + m + '">' + fmtMin(m) + '</option>';
    $('time').innerHTML = html;
    $('time').value = String(state.time);
  }
  function renderDay() {
    var sel = currentSel(), list = filtered();
    var buckets = { running: [], later: [], maybe: [], none: [] };
    list.forEach(function (p) { buckets[statusAt(p, sel.day, sel.min).k].push(p); });
    var timeLabel = state.time === 'now' ? 'now (' + fmtMin(sel.min) + ')' : 'at ' + fmtMin(sel.min);
    $('summary').textContent = DAY_NAMES[sel.day] + ' ' + timeLabel + ': ' + buckets.running.length + ' running · ' + buckets.later.length + ' starting later that day · ' + buckets.maybe.length + ' with unpublished times';
    function byPrice(a, b) { return cheapest(a) - cheapest(b); }
    var html = '';
    if (buckets.running.length) html += '<div class="section-title">Running ' + (sel.isNow ? 'right now' : 'then') + ' — cheapest first</div>' + buckets.running.sort(byPrice).map(function (p) { return card(p, sel, true); }).join('');
    else html += '<p class="summary">Nothing is confirmed running at that time. Try another time or day below.</p>';
    if (buckets.later.length) html += '<div class="section-title">Starts later ' + esc(DAY_NAMES[sel.day]) + '</div>' + buckets.later.sort(function (a, b) { return toMin(statusAt(a, sel.day, sel.min).slot.start) - toMin(statusAt(b, sel.day, sel.min).slot.start); }).map(function (p) { return card(p, sel, true); }).join('');
    if (buckets.maybe.length) html += '<div class="section-title">Runs this day, hours not published — call first</div>' + buckets.maybe.map(function (p) { return card(p, sel, true); }).join('');
    if (buckets.none.length) html += '<details class="more"><summary>Not running then (' + buckets.none.length + ')</summary>' + buckets.none.sort(byPrice).map(function (p) { return card(p, sel, false); }).join('') + '</details>';
    $('view-day').innerHTML = html;
  }
  function renderWeek() {
    var sel = currentSel(), list = filtered().sort(function (a, b) { return cheapest(a) - cheapest(b); });
    $('summary').textContent = list.length + ' place' + (list.length === 1 ? '' : 's') + ' · tap a name for sources · green = buffet/AYCE runs · red = running right now';
    var head = '<tr><th>Place</th>' + MON_FIRST.map(function (d) { return '<th class="' + (d === sel.today ? 'today' : '') + '">' + DAY_ABBR[d] + '</th>'; }).join('') + '</tr>';
    var rows = list.map(function (p) {
      var tds = MON_FIRST.map(function (d) {
        var ss = slotsOnDay(p, d);
        if (!ss.length) return '<td class="cell-off' + (d === sel.today ? ' today-col' : '') + '">—</td>';
        var runNow = d === sel.today && ss.some(function (s) { return slotRunning(s, d, nyNow().min); });
        return '<td class="' + (runNow ? 'cell-now' : 'cell-on') + (d === sel.today ? ' today-col' : '') + '">' + ss.map(function (s) {
          var short = s.start == null ? 'time ?' : fmtMin(toMin(s.start)).replace(':00', '').replace(' AM', 'a').replace(' PM', 'p') + '–' + fmtMin(toMin(s.end)).replace(':00', '').replace(' AM', 'a').replace(' PM', 'p');
          return '<span class="cell-time">' + esc(short) + '</span><span class="cell-price">' + esc(s.priceNote ? money(s.price) + '+' : money(s.price)) + '</span>' + (!(s.verified && s.hoursVerified) || s.start == null ? '<span class="cell-unv">⚠</span>' : '');
        }).join('<hr style="border:0;border-top:1px solid var(--border);margin:3px 0">') + '</td>';
      }).join('');
      return '<tr><td><button type="button" class="wk-name" data-open="' + esc(p.id) + '">' + (isFav(p.id) ? '★ ' : '') + esc(p.name) + '</button><div class="card-sub">' + CAT_LABEL[p.category] + '</div></td>' + tds + '</tr>';
    }).join('');
    $('view-week').innerHTML = '<div class="week-wrap"><table class="week"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="legend">Prices are per person before tax/tip. “$32+” means there is a higher tier (see details). ⚠ = price, days or hours not confirmed on the restaurant’s own site.</p>';
  }
  function renderList() {
    var sel = currentSel();
    var list = filtered().sort(function (a, b) { return (isFav(b.id) ? 1 : 0) - (isFav(a.id) ? 1 : 0) || cheapest(a) - cheapest(b); });
    $('summary').textContent = list.length + ' place' + (list.length === 1 ? '' : 's') + ' · favorites first, then cheapest';
    $('view-list').innerHTML = list.map(function (p) { return card(p, nyNowSel(), false); }).join('') || '<p class="summary">No places match these filters.</p>';
  }
  function nyNowSel() { var n = nyNow(); return { day: n.day, min: n.min, isNow: true, today: n.day }; }
  function renderLeads() {
    var cat = state.cat;
    var leads = data.leads.filter(function (l) { return !cat || l.category === cat; });
    $('leads').innerHTML = '<h2>Couldn’t verify / just outside Philly</h2>' + leads.map(function (l) {
      return '<div class="lead"><b><a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.name) + '</a></b>' + esc(l.address) + '<br>' + esc(l.text) + '</div>';
    }).join('');
    $('foot-note').textContent = 'Prices and hours checked ' + data.checked + ' from each restaurant’s own site where possible. Buffets change often — confirm by phone before a trip. Times are Philadelphia time.';
  }
  function renderHero() {
    var n = nyNow(), list = filtered();
    var running = list.filter(function (p) { return statusAt(p, n.day, n.min).k === 'running'; });
    var cheap = list.length ? Math.min.apply(null, list.map(cheapest)) : null;
    var next = null;
    list.forEach(function (p) { var nx = nextRun(p, n.day, n.min); if (nx && (!next || nx.dayOff < next.dayOff || (nx.dayOff === next.dayOff && toMin(nx.slot.start) < toMin(next.slot.start)))) next = { p: p, dayOff: nx.dayOff, day: nx.day, slot: nx.slot }; });
    $('hero').innerHTML =
      '<div class="hero-stat"><b>' + running.length + '</b><span>running now</span></div>' +
      '<div class="hero-stat"><b>' + (cheap == null ? '—' : money(cheap)) + '</b><span>cheapest buffet</span></div>' +
      '<div class="hero-stat wide"><b>' + (next ? esc(next.p.name.split('–')[0].split(' - ')[0]) : '—') + '</b><span>' + (next ? 'next · ' + (next.dayOff === 0 ? 'today' : DAY_ABBR[next.day]) + ' ' + esc(fmtMin(toMin(next.slot.start))) + ' · ' + esc(slotPrice(next.slot)) : 'no upcoming') + '</span></div>';
  }
  function render() {
    $('day-controls').hidden = state.view !== 'day';
    $('view-day').hidden = state.view !== 'day';
    $('view-week').hidden = state.view !== 'week';
    $('view-list').hidden = state.view !== 'list';
    $('view-map').hidden = state.view !== 'map';
    renderHero();
    renderDayChips();
    if (state.view === 'day') renderDay(); else if (state.view === 'week') renderWeek(); else if (state.view === 'map') renderMap(); else renderList();
    renderLeads();
    Array.prototype.forEach.call(document.querySelectorAll('.view-btn'), function (b) { b.classList.toggle('on', b.getAttribute('data-view') === state.view); });
  }

  /* ---------- detail modal ---------- */
  function openModal(id) {
    var p = data.places.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    openId = id;
    $('modal-title').textContent = p.name;
    $('modal-meta').innerHTML = esc(CAT_LABEL[p.category]) + ' · ' + esc(p.neighborhood);
    $('modal-fav').textContent = isFav(id) ? '★' : '☆';
    var h = '<h3>Buffet / AYCE schedule</h3>' + p.slots.map(function (s) {
      var unv = !(s.verified && s.hoursVerified) || s.start == null;
      return '<div class="slot-card"><b>' + esc(s.label) + '</b><br>' + esc(fmtDays(s.days)) + ' · ' + esc(fmtRange(s)) + ' · <b style="color:var(--ok)">' + esc(slotPrice(s)) + '</b>' +
        (s.note ? '<div class="note">⚠ ' + esc(s.note) + '</div>' : (unv ? '<div class="note">⚠ Not confirmed on the restaurant’s own site.</div>' : '')) +
        (s.source ? '<div><a href="' + esc(s.source) + '" target="_blank" rel="noopener">Source</a></div>' : '') + '</div>';
    }).join('');
    h += '<h3>Restaurant hours</h3><p>' + esc(p.hours) + '</p>';
    if (p.fees) h += '<h3>Rules, limits &amp; fees</h3><p>' + esc(p.fees) + '</p>';
    if (p.deals && p.deals.length) h += '<h3>Deals</h3><ul>' + p.deals.map(function (d) { return '<li><a href="' + esc(d.url) + '" target="_blank" rel="noopener">' + esc(d.text) + '</a></li>'; }).join('') + '</ul>';
    else h += '<h3>Deals</h3><p>No coupon or Groupon-style deal found for the buffet/AYCE (checked ' + esc(data.checked) + ').</p>';
    if (p.notes) h += '<h3>Notes</h3><p>' + esc(p.notes) + '</p>';
    if (p.flags && p.flags.length) h += '<h3>Couldn’t fully verify</h3><ul>' + p.flags.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>';
    h += '<h3>Where</h3><p>' + esc(p.address) + (p.phone ? ' · <a href="tel:' + esc(p.phone.replace(/[^0-9+]/g, '')) + '">' + esc(p.phone) + '</a>' : '') + '</p>' +
      '<p><a href="https://maps.apple.com/?q=' + encodeURIComponent(p.name + ' ' + p.address) + '" target="_blank" rel="noopener">Open in Maps</a> · <a href="' + esc(p.website) + '" target="_blank" rel="noopener">Restaurant website</a>' + (p.reserve ? ' · <a href="' + esc(p.reserve) + '" target="_blank" rel="noopener">Reserve</a>' : '') + '</p>';
    h += '<h3>Sources (checked ' + esc(data.checked) + ')</h3><ul>' + p.sources.map(function (s) { return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label) + '</a></li>'; }).join('') + '</ul>';
    $('modal-body').innerHTML = h;
    $('modal').classList.add('open');
  }
  function closeModal() { $('modal').classList.remove('open'); openId = null; }

  /* ---------- map ---------- */
  function renderMap() {
    if (typeof L === 'undefined') { $('map').innerHTML = '<p style="padding:14px">Map library didn’t load. The list views still work.</p>'; return; }
    if (!mapObj) {
      mapObj = L.map('map').setView([39.9505, -75.175], 13);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapObj);
    }
    mapMarkers.forEach(function (m) { mapObj.removeLayer(m); }); mapMarkers = [];
    var sel = currentSel(), pts = [];
    filtered().forEach(function (p) {
      var st = statusAt(p, sel.day, sel.min).k;
      var color = st === 'running' ? '#2e7d32' : st === 'later' || st === 'maybe' ? '#b45309' : '#888';
      var m = L.circleMarker([p.lat, p.lng], { radius: 11, color: '#fff', weight: 2, fillColor: color, fillOpacity: 0.95 }).addTo(mapObj);
      m.bindTooltip(p.name + ' · ' + priceRange(p), { direction: 'top' });
      m.on('click', function () { openModal(p.id); });
      mapMarkers.push(m); pts.push([p.lat, p.lng]);
    });
    $('summary').textContent = '🟢 running at the selected time · 🟠 starts later · grey = not running · tap a pin or row';
    $('map-list').innerHTML = filtered().sort(function (a, b) { return cheapest(a) - cheapest(b); }).map(function (p) { return card(p, sel, true); }).join('');
    setTimeout(function () { mapObj.invalidateSize(); if (pts.length) mapObj.fitBounds(pts, { padding: [30, 30], maxZoom: 15 }); }, 60);
  }

  /* ---------- events ---------- */
  function wire() {
    document.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-open],[data-fav],[data-day],[data-cat],[data-view]') : null;
      if (!t) return;
      if (t.hasAttribute('data-open')) openModal(t.getAttribute('data-open'));
      else if (t.hasAttribute('data-fav')) { toggleFav(t.getAttribute('data-fav')); render(); }
      else if (t.hasAttribute('data-day')) { state.day = parseInt(t.getAttribute('data-day'), 10); render(); }
      else if (t.hasAttribute('data-cat') && t.classList.contains('chip')) {
        state.cat = t.getAttribute('data-cat');
        Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (c) { c.classList.toggle('on', c === t); });
        render();
      } else if (t.hasAttribute('data-view')) { state.view = t.getAttribute('data-view'); render(); }
    });
    $('modal-fav').addEventListener('click', function () { if (openId) { toggleFav(openId); $('modal-fav').textContent = isFav(openId) ? '★' : '☆'; render(); } });
    $('modal-close').addEventListener('click', closeModal);
    $('modal').addEventListener('click', function (e) { if (e.target === $('modal')) closeModal(); });
    $('search').addEventListener('input', function () { state.q = this.value.trim().toLowerCase(); render(); });
    $('neighborhood').addEventListener('change', function () { state.hood = this.value; render(); });
    $('max-price').addEventListener('change', function () { state.maxPrice = this.value; render(); });
    $('time').addEventListener('change', function () { state.time = this.value; render(); });
    $('filter-now').addEventListener('change', function () { state.now = this.checked; if (this.checked) { state.day = nyNow().day; state.time = 'now'; $('time').value = 'now'; } render(); });
    $('filter-fav').addEventListener('change', function () { state.fav = this.checked; render(); });
    $('filter-verified').addEventListener('change', function () { state.verified = this.checked; render(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeModal(); } });
    setInterval(function () { if (state.time === 'now') render(); }, 60000);
  }

  function init() {
    loadStore();
    state.day = nyNow().day;
    var qp = new URLSearchParams(location.search);
    if (['day', 'week', 'list', 'map'].indexOf(qp.get('view')) !== -1) state.view = qp.get('view');
    if (qp.get('day') !== null && +qp.get('day') >= 0 && +qp.get('day') <= 6) state.day = +qp.get('day');
    if (qp.get('time') && /^[0-9]+$/.test(qp.get('time'))) state.time = qp.get('time');
    fetch('buffets.json?v=1').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (j) {
      data = j;
      var hoods = {}; data.places.forEach(function (p) { hoods[p.neighborhood] = 1; });
      $('neighborhood').innerHTML = '<option value="">All neighborhoods</option>' + Object.keys(hoods).sort().map(function (h) { return '<option>' + esc(h) + '</option>'; }).join('');
      buildTimeOptions(); wire(); render();
      if (qp.get('map') === '1') { state.view = 'map'; render(); }
    }).catch(function (err) {
      $('load-error').hidden = false;
      $('load-error').textContent = 'Could not load buffets.json (' + err.message + '). Open this page over https.';
    });
  }
  init();
})();
