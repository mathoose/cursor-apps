/* coffee-drinks-map v77 · Jan 2, 2027 */
(function () {
  'use strict';

  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  /* v77: only catalog labels with NO picker outline of their own fold into a
     bucket. Distinct outlined hoods (Old City / Society Hill / Penn's Landing,
     East Passyunk / Passyunk Square, Washington Square West) never share a
     selection key — that aliasing checked all three at once. */
  var NEIGHBORHOOD_ALIASES = {
    'Midtown Village': 'Midtown',
    'South Street': 'Queen Village',
    'South Philadelphia': 'South Philly',
    'Center City West': 'Center City'
  };
  var HERE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>';
  var COLOR_COFFEE = '#c2410c';
  var COLOR_PIN_OPEN = '#43a047';
  var COLOR_PIN_CLOSED = '#c62828';
  var COLOR_PIN_UNKNOWN = '#9ca3af';
  var COLOR_HH_NOW = '#d97706';
  var COLOR_BAR = '#78716c';
  var COLOR_FOOD = '#0f766e';
  var DAY_SHORT = { Sunday: 'Sun', Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat' };
  var KIND_ORDER = ['coffee', 'food', 'drinks'];
  var KIND_EMOJI = { coffee: '☕', food: '🍽️', drinks: '🍺' };
  var KIND_TAG = { coffee: 'Coffee', food: 'Food', drinks: 'Drinks' };
  /* A place that sits in two catalogs under one name is one place when the pins are this close. */
  var SAME_PLACE_METERS = 200;

  var allPlaces = [];
  var catalogPlaces = [];
  var placeByKey = {};
  var hhRestaurants = [];
  var modes = {};
  var currentScreen = 'screen-home';

  var daySel = document.getElementById('day');
  var timeSel = document.getElementById('time');
  var nSel = document.getElementById('neighborhood');

  function $(id) { return document.getElementById(id); }

  function canonicalNeighborhood(n) {
    n = String(n || '').trim();
    return NEIGHBORHOOD_ALIASES[n] || n;
  }

  /* v77 hood membership: an outlined hood contains a place when its pin is
     inside the outline (catalog labels call most of Society Hill/Penn's
     Landing "Old City", so label-only counts were 45/1/0). A place inside no
     outline falls back to its catalog label. Non-outlined buckets (Midtown,
     University City…) match by label, so saved searches keep working. */
  function hoodPolyByName(name) {
    if (typeof hoodPolys === 'undefined' || !hoodPolys.length) return null;
    for (var i = 0; i < hoodPolys.length; i++) if (hoodPolys[i].name === name) return hoodPolys[i];
    return null;
  }
  function placeInHood(p, hood) {
    if (!hood) return false;
    var poly = hoodPolyByName(hood);
    if (poly && hasCoords(p)) {
      if (pointInRing(p.lat, p.lng, poly.ring)) return true;
      if (canonicalNeighborhood(p.neighborhood) !== hood) return false;
      return !hoodPolys.some(function (h) { return pointInRing(p.lat, p.lng, h.ring); });
    }
    return canonicalNeighborhood(p.neighborhood) === hood;
  }
  function placeInAnyHood(p, hoods) {
    return hoods.some(function (h) { return placeInHood(p, h); });
  }
  function hoodMembershipCounts(places) {
    var counts = {};
    places.forEach(function (p) {
      var hits = [];
      if (typeof hoodPolys !== 'undefined' && hoodPolys.length && hasCoords(p)) {
        hoodPolys.forEach(function (h) { if (pointInRing(p.lat, p.lng, h.ring)) hits.push(h.name); });
      }
      if (!hits.length) {
        var label = canonicalNeighborhood(p.neighborhood);
        if (label) hits = [label];
      }
      hits.forEach(function (h) { counts[h] = (counts[h] || 0) + 1; });
    });
    return counts;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function nameKey(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(function (s) {
      s.hidden = s.id !== id;
    });
    var screen = $(id);
    currentScreen = id;
    document.body.classList.toggle('on-map', !!(screen && screen.classList.contains('screen-map')));
    document.body.classList.toggle('decide-open', id === 'screen-decide');
    window.scrollTo(0, 0);
  }

  /* Map screens need their map resized on the way back in; plain screens just show. */
  function goScreen(id) {
    if (id === 'screen-coffee' && modes.coffee) modes.coffee.show();
    else if (id === 'screen-eat' && modes.eat) modes.eat.show();
    else if (id === 'screen-saved') openSaved();
    else if (id === 'screen-home') openHome();
    else showScreen(id);
  }

  /* apps-shell inserts the version footer after the first <main>, which lives inside a hidden screen. */
  function hoistVersionFooter() {
    var footer = document.querySelector('.app-version-footer');
    if (footer && footer.parentNode !== document.body) document.body.appendChild(footer);
    return !!footer;
  }
  if (!hoistVersionFooter() && typeof MutationObserver !== 'undefined') {
    var footerObserver = new MutationObserver(function () {
      if (hoistVersionFooter()) footerObserver.disconnect();
    });
    footerObserver.observe(document.documentElement, { childList: true, subtree: true });
  }

  /* ---------- Time, hours and happy hours ---------- */

  function parseTime(t) {
    if (!t) return NaN;
    var m = String(t).match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
    if (!m) return NaN;
    var h = +m[1];
    var min = m[2] ? +m[2] : 0;
    if (m[3].toUpperCase() === 'PM' && h !== 12) h += 12;
    if (m[3].toUpperCase() === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }

  function fmtMinutes(m) {
    var h = Math.floor(m / 60);
    var min = m % 60;
    var ap = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12 || 12;
    return h12 + ':' + String(min).padStart(2, '0') + ' ' + ap;
  }

  function fmtMinutesShort(m) {
    var h = Math.floor(m / 60);
    var min = m % 60;
    var ap = h >= 12 ? 'p' : 'a';
    var h12 = h % 12 || 12;
    return min ? h12 + ':' + String(min).padStart(2, '0') + ap : h12 + ap;
  }

  /* "4 PM" / "6:30 PM" for one-line blurbs. */
  function fmtClock(m) {
    if (!isFinite(m)) return '';
    m = ((m % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60);
    var min = m % 60;
    var h12 = h % 12 || 12;
    return h12 + (min ? ':' + String(min).padStart(2, '0') : '') + ' ' + (h >= 12 ? 'PM' : 'AM');
  }

  function getTodayDayName() {
    return DAY_NAMES[new Date().getDay()];
  }

  function nowMinutes() {
    var d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }

  function roundToSlot(m) {
    return Math.floor(m / 30) * 30;
  }

  function getNowSlot() {
    return roundToSlot(nowMinutes());
  }

  function isActive(r, day, slot) {
    var s = r.schedule && r.schedule[day];
    if (!s) return false;
    return parseTime(s.start) <= slot && slot < parseTime(s.end);
  }

  function hasSchedule(p) {
    return !!(p.schedule && Object.keys(p.schedule).length);
  }

  function hhNow(p) {
    return isActive(p, getTodayDayName(), nowMinutes());
  }

  function hhStartsIn(p) {
    var s = hhToday(p); if (!s) return null;
    var diff = parseTime(s.start) - nowMinutes();
    return diff > 0 && diff <= 120 ? diff : null; /* upcoming within 2h */
  }
  function hhToday(p) {
    return hasSchedule(p) ? (p.schedule[getTodayDayName()] || null) : null;
  }

  function hasCoords(p) {
    return typeof p.lat === 'number' && typeof p.lng === 'number' && isFinite(p.lat) && isFinite(p.lng);
  }

  function parseTime12(s) {
    if (!s) return null;
    var m = String(s).trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!m) return null;
    var h = parseInt(m[1], 10);
    var min = parseInt(m[2], 10);
    var ap = m[3].toUpperCase();
    if (ap === 'PM' && h !== 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    return h * 60 + min;
  }

  function hasAnyHours(hours) {
    if (!hours || typeof hours !== 'object') return false;
    return DAY_NAMES.some(function (d) {
      var h = hours[d];
      return h && h.open && h.close;
    });
  }

  function hoursOpenStatus(p) {
    if (!hasAnyHours(p.hours)) return 'unknown';
    var today = p.hours[getTodayDayName()];
    if (!today || !today.open || !today.close) return 'closed';
    return isOpenNowHours(p.hours) ? 'open' : 'closed';
  }

  function pinColorByHours(p) {
    var st = hoursOpenStatus(p);
    if (st === 'open') return COLOR_PIN_OPEN;
    if (st === 'closed') return COLOR_PIN_CLOSED;
    return COLOR_PIN_UNKNOWN;
  }

  function matchesPlaceSearch(p, search) {
    if (!search) return true;
    return (p.name + ' ' + (p.neighborhood || '') + ' ' + (p.address || '') + ' ' + (p.cuisine || ''))
      .toLowerCase().indexOf(search) >= 0;
  }

  function isOpenNowHours(hours) {
    if (!hours || typeof hours !== 'object') return false;
    var today = hours[getTodayDayName()];
    if (!today || !today.open || !today.close) return false;
    var start = parseTime12(today.open);
    var end = parseTime12(today.close);
    if (start == null || end == null) return false;
    var now = nowMinutes();
    if (end <= start) return now >= start || now < end;
    return now >= start && now < end;
  }

  function openBlurb(p) {
    var st = hoursOpenStatus(p);
    if (st === 'open') {
      var close = parseTime12(p.hours[getTodayDayName()].close);
      return close == null ? 'Open now' : 'Open · closes ' + fmtClock(close);
    }
    if (st === 'closed') return 'Closed now';
    return '';
  }

  /* Open / happy hour at a chosen day and clock time, not only right now. */
  function hoursStatusAt(p, day, minutes) {
    if (!hasAnyHours(p.hours)) return 'unknown';
    var today = p.hours && p.hours[day];
    if (!today || !today.open || !today.close) return 'closed';
    var start = parseTime12(today.open);
    var end = parseTime12(today.close);
    if (start == null || end == null) return 'closed';
    var open = end <= start ? (minutes >= start || minutes < end) : (minutes >= start && minutes < end);
    return open ? 'open' : 'closed';
  }

  function hhAt(p, day, minutes) {
    return isActive(p, day, minutes);
  }

  function planStatus(p, day, minutes) {
    if (hhAt(p, day, minutes)) return 'Happy hour';
    var st = hoursStatusAt(p, day, minutes);
    if (st === 'open') return 'Open';
    if (st === 'closed') return 'Closed';
    return 'Hours unknown';
  }

  function planPinColor(p, day, minutes) {
    if (hhAt(p, day, minutes)) return COLOR_HH_NOW;
    var st = hoursStatusAt(p, day, minutes);
    if (st === 'open') return COLOR_PIN_OPEN;
    if (st === 'closed') return COLOR_PIN_CLOSED;
    return COLOR_PIN_UNKNOWN;
  }

  function hhBlurb(p) {
    var today = hhToday(p);
    if (!today) return '';
    if (hhNow(p)) return 'Happy hour right now · until ' + fmtClock(parseTime(today.end));
    return 'Happy hour today ' + fmtClock(parseTime(today.start)) + ' – ' + fmtClock(parseTime(today.end));
  }

  function hhScheduleSummary(p) {
    if (!hasSchedule(p)) return '';
    var groups = [];
    DAY_NAMES.forEach(function (day) {
      var s = p.schedule[day];
      if (!s) return;
      var label = fmtClock(parseTime(s.start)) + ' – ' + fmtClock(parseTime(s.end));
      var last = groups[groups.length - 1];
      if (last && last.label === label && DAY_NAMES.indexOf(day) === DAY_NAMES.indexOf(last.days[last.days.length - 1]) + 1) last.days.push(day);
      else groups.push({ label: label, days: [day] });
    });
    return groups.map(function (g) {
      var days = g.days.length === 7 ? 'Daily' :
        g.days.length > 1 ? g.days[0].slice(0, 3) + '–' + g.days[g.days.length - 1].slice(0, 3) :
        g.days[0].slice(0, 3);
      return days + ' ' + g.label;
    }).join(' · ');
  }

  function hhDeals(p) {
    var text = [p.description || '', happyHourDraft(p) || ''].join('\n');
    var m = text.match(/Deals \([^)]*\):\s*([^\n]+)/) || text.match(/Happy hour:\s*([^\n]+)/);
    if (!m) return { drinks: [], food: [], other: [] };
    var drinkRe = /beer|wine|cocktail|draft|draught|marg|spritz|sangria|lager|ale|cider|well|rail|shot|prosecco|cava|champagne|mocktail|drink|pint|can|bottle|highball|martini|cosmo|aperol|negroni|old fashioned|mule|paloma|daiquiri|mojito|whiskey|bourbon|vodka|gin|rum|tequila|mezcal|sake|soju/i;
    var foodRe = /taco|nacho|quesadilla|wing|burger|fries|bite|snack|app|mezze|oyster|roll|robata|pizza|flatbread|sandwich|salad|soup|guac|chips|dip|hummus|pretzel|popcorn|meatball|slider|dumpling|empanada|croquette|feta|cheese|charcuterie|board|plate|kitchen|food|eat|shrimp|ceviche|totopos|queso|wings|tots|calamari|galette|spanakopita|tyri|sausage|curly/i;
    var out = { drinks: [], food: [], other: [] };
    m[1].split(/;|,(?![^()]*\))/).forEach(function (part) {
      var item = part.trim().replace(/\.$/, '');
      if (!item || item.length > 90) return;
      if (drinkRe.test(item) && !foodRe.test(item)) out.drinks.push(item);
      else if (foodRe.test(item) && !drinkRe.test(item)) out.food.push(item);
      else if (drinkRe.test(item)) out.drinks.push(item);
      else out.other.push(item);
    });
    return out;
  }

  function hhCardHtml(p) {
    if (!hasSchedule(p)) return '';
    var now = hhNow(p);
    var status = now ? 'On now · until ' + fmtClock(parseTime(hhToday(p).end)) :
      hhToday(p) ? 'Today ' + fmtClock(parseTime(hhToday(p).start)) + ' – ' + fmtClock(parseTime(hhToday(p).end)) :
      'No happy hour today';
    var deals = hhDeals(p);
    function col(title, icon, items) {
      if (!items.length) return '';
      return '<div class="hh-col"><h4>' + icon + ' ' + title + '</h4><ul>' +
        items.slice(0, 6).map(function (i) { return '<li>' + escapeHtml(i) + '</li>'; }).join('') + '</ul></div>';
    }
    var cols = col('Drink deals', '🍺', deals.drinks) + col('Food deals', '🍽️', deals.food) +
      (!deals.drinks.length && !deals.food.length ? col('Deals', '🏷️', deals.other) : '');
    var hhLink = p.happyHourUrl || p.menu_pdf || p.hh_menu || '';
    var src = !hhLink && Array.isArray(p.sourceInstagrams) && p.sourceInstagrams[0] ? p.sourceInstagrams[0].url : '';
    var linkHtml = hhLink ? '<a class="hh-menu-link" href="' + escapeHtml(hhLink) + '" target="_blank" rel="noopener">📖 Happy hour menu</a>' :
      src ? '<a class="hh-menu-link" href="' + escapeHtml(src) + '" target="_blank" rel="noopener">📸 Happy hour post</a>' : '';
    return '<div class="hh-head"><span class="hh-title">🍻 Happy hour</span>' +
      '<span class="hh-status' + (now ? ' on' : '') + '">' + escapeHtml(status) + '</span></div>' +
      '<p class="hh-when">' + escapeHtml(hhScheduleSummary(p)) + '</p>' +
      (cols ? '<div class="hh-cols">' + cols + '</div>' : '') + linkHtml;
  }

  /* Slider cards: one tight happy-hour-now row, and "near <place you know>".
     Menu link is only an existing catalog/personal link, never invented. */
  function hhMenuUrl(p) {
    return linkValue(p, 'happyHour') || p.menu_pdf || linkValue(p, 'menu') || '';
  }

  function hhNowRowHtml(p) {
    if (!hhNow(p)) return '';
    var today = hhToday(p);
    var when = today ? fmtClock(parseTime(today.start)) + '–' + fmtClock(parseTime(today.end)) : '';
    var url = hhMenuUrl(p);
    return '<p class="hh-now-row"><span class="hh-now-text">🍻 Happy hour now' +
      (when ? ' · ' + escapeHtml(when) : '') + '</span>' +
      (url ? '<a class="hh-now-menu" href="' + escapeHtml(url) + '" target="_blank" rel="noopener">menu ↗</a>' : '') +
      '</p>';
  }

  var NEAR_VISITED_METERS = 805; /* about half a mile */

  function fmtNearDistance(m) {
    return m < 160 ? Math.round(m * 3.28084 / 10) * 10 + ' ft' : (m / 1609.34).toFixed(1) + ' mi';
  }

  /* Nearest place within ~0.5 mi that you have been to, noted, favorited,
     rated, logged an order at, or reviewed. Self excluded. Stores are read
     once here so a slider repaint does not re-parse localStorage per place. */
  function nearVisited(p) {
    if (!p || !hasCoords(p)) return null;
    var personal = loadPersonal();
    var review = loadReview();
    var visitKeys = {};
    (store.visits || []).forEach(function (v) { if (v && v.key) visitKeys[v.key] = true; });
    var selfKey = personalKey(p);
    var best = null;
    catalogPlaces.forEach(function (q) {
      if (q === p || !hasCoords(q) || personalKey(q) === selfKey) return;
      var mine = personal[personalKey(q)] || {};
      var known = !!(mine.been || mine.note || isMarked(q, 'fav') ||
        (review[reviewIdOf(q)] && review[reviewIdOf(q)].decision) ||
        q.keys.some(function (k) { return store.ratings[k] || visitKeys[k]; }));
      if (!known) return;
      var m = metersBetween(p, q);
      if (m <= NEAR_VISITED_METERS && (!best || m < best.meters)) best = { place: q, meters: m };
    });
    return best;
  }

  function nearWhy(q) {
    var mine = personalOf(q);
    if (mine.been) return 'been there';
    if (isMarked(q, 'fav')) return 'favorite' + (rankOf(q) ? ' #' + rankOf(q) : '');
    if (visitsFor(q).length) return 'logged visit';
    if (mine.note) return 'your note';
    if (getRating(q)) return 'rated ' + getRating(q) + '★';
    if (reviewDecision(q)) return 'reviewed';
    return 'known place';
  }

  function nearRowHtml(p) {
    var near = nearVisited(p);
    if (!near) return '';
    var q = near.place;
    return '<button type="button" class="near-row" data-near-key="' + escapeHtml(personalKey(q)) +
      '" aria-label="Near ' + escapeHtml(q.name) + '. Press once for details, press again to open ' +
      escapeHtml(q.name) + '">' +
      '<span class="near-text">📍 Near <b>' + escapeHtml(q.name) + '</b></span>' +
      '<span class="near-meta">' + fmtNearDistance(near.meters) + ' · ' + escapeHtml(nearWhy(q)) + ' ›</span></button>';
  }

  /* Two-press near row: 1st press opens this card expanded with the near
     banner (and its "open" button); pressing the same near row again after
     closing opens the nearby place's expanded card. State is session-only. */
  var nearPressKey = '';
  function handleNearPress(p, nearPlace) {
    if (!p || !nearPlace) return;
    var key = personalKey(p) + '>' + personalKey(nearPlace);
    if (nearPressKey === key) {
      nearPressKey = '';
      openDetail(nearPlace);
    } else {
      nearPressKey = key;
      openDetail(p);
    }
  }

  /* Previous comments/notes for the expanded card, from existing stores. */
  function detailCommentsHtml(place) {
    var mine = personalOf(place);
    var bits = [];
    if (mine.note) bits.push('<p class="detail-comment"><span>Your note</span>' + escapeHtml(mine.note) + '</p>');
    if (Object.prototype.hasOwnProperty.call(mine, 'hhNote') && mine.hhNote) {
      bits.push('<p class="detail-comment"><span>Happy hour note</span>' + escapeHtml(mine.hhNote) + '</p>');
    }
    visitsFor(place).filter(function (v) { return v.note; }).slice(0, 3).forEach(function (v) {
      bits.push('<p class="detail-comment"><span>' + escapeHtml(fmtWhen(v.at)) + '</span>' + escapeHtml(v.note) + '</p>');
    });
    var tags = [];
    if (mine.been) tags.push('Been' + (mine.beenAt ? ' · ' + formatBeenDate(mine.beenAt) : ''));
    if (isMarked(place, 'fav')) tags.push('⭐ Favorite' + (rankOf(place) ? ' #' + rankOf(place) : ''));
    if (getRating(place)) tags.push(starsText(getRating(place)));
    if (reviewDecision(place)) tags.push('Reviewed: ' + reviewDecision(place));
    if (tags.length) bits.push('<p class="detail-comment-tags">' + escapeHtml(tags.join(' · ')) + '</p>');
    if (!bits.length) return '<p class="detail-comment-none">💬 No previous notes yet</p>';
    return bits.join('');
  }

  function renderDetailNearAndComments(place) {
    var nearBox = $('detail-near');
    if (nearBox) {
      var near = nearVisited(place);
      nearBox.hidden = !near;
      nearBox.innerHTML = near ?
        '<span class="near-text">📍 Near <b>' + escapeHtml(near.place.name) + '</b> · ' +
        fmtNearDistance(near.meters) + ' · ' + escapeHtml(nearWhy(near.place)) + '</span>' +
        '<button type="button" class="near-open" data-near-open="' + escapeHtml(personalKey(near.place)) +
        '">Open ' + escapeHtml(near.place.name) + ' ›</button>' : '';
    }
    var box = $('detail-comments');
    if (box) box.innerHTML = detailCommentsHtml(place);
  }

  function renderHoursBlock(hours) {
    var el = $('detail-hours');
    el.innerHTML = '';
    if (!hasAnyHours(hours)) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    var todayName = getTodayDayName();
    var todayH = hours[todayName];
    var todayRow = document.createElement('div');
    todayRow.className = 'hours-today' + (isOpenNowHours(hours) ? ' on' : '');
    if (todayH && todayH.open && todayH.close) {
      todayRow.innerHTML =
        '<span class="hours-today-label">Today</span>' +
        '<span class="hours-today-time">' + todayH.open + ' – ' + todayH.close + '</span>' +
        (isOpenNowHours(hours) ? '<span class="hours-today-badge">Open now</span>' : '');
    } else {
      todayRow.innerHTML =
        '<span class="hours-today-label">Today</span>' +
        '<span class="hours-today-closed">Closed</span>';
    }
    el.appendChild(todayRow);
    var list = document.createElement('ul');
    list.className = 'hours-list';
    DAY_NAMES.forEach(function (d) {
      var h = hours[d];
      var li = document.createElement('li');
      li.className = 'hours-row' + (d === todayName ? ' is-today' : '');
      var day = document.createElement('span');
      day.className = 'hours-day';
      day.textContent = DAY_SHORT[d] || d;
      var time = document.createElement('span');
      time.className = 'hours-time';
      if (h && h.open && h.close) {
        time.textContent = h.open + ' – ' + h.close;
      } else {
        time.textContent = 'Closed';
        time.classList.add('closed');
      }
      li.appendChild(day);
      li.appendChild(time);
      list.appendChild(li);
    });
    el.appendChild(list);
  }

  function matchesMeal(p, mealFilter) {
    var m = p.meal || 'both';
    return m === 'both' || m === mealFilter;
  }

  function appleMapsUrl(p, name) {
    var pin = name || p.name || 'Place';
    if (hasCoords(p)) {
      return 'https://maps.apple.com/?ll=' + p.lat + ',' + p.lng + '&q=' + encodeURIComponent(pin);
    }
    if (p.address) return 'https://maps.apple.com/?q=' + encodeURIComponent(pin + ' ' + p.address);
    return '';
  }

  function metersBetween(a, b) {
    return PhillyWalkMap.haversineMeters(a.lat, a.lng, b.lat, b.lng);
  }

  function fmtDistance(m) {
    return m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km';
  }

  /* ---------- One catalog: a place can be coffee, food and drinks at once ---------- */

  var BOILERPLATE_RE = /^(popular pick in|listed in .*openstreetmap|.*chain location from openstreetmap)/i;

  function isBoilerplate(text) {
    return BOILERPLATE_RE.test(String(text || '').trim());
  }

  function isEmptyValue(v) {
    if (v == null || v === '') return true;
    return typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length;
  }

  var REVIEW_KEY = 'coffee-drinks-review-v1';

  function loadReview() {
    try { return JSON.parse(localStorage.getItem(REVIEW_KEY) || '{}'); }
    catch (e) { return {}; }
  }

  function reviewIdOf(p) {
    if (p.reviewId) return p.reviewId;
    return nameKey(p.name) + '@' + (hasCoords(p) ? p.lat.toFixed(4) + ',' + p.lng.toFixed(4) : '');
  }

  function reviewDecision(p) {
    var row = loadReview()[reviewIdOf(p)];
    return row && row.decision || '';
  }

  /* Notes and "been there" stay on this phone. They are never written into the catalogs. */
  var PERSONAL_KEY = 'coffee-drinks-personal-v1';

  function personalKey(p) {
    if (!p) return '';
    if (p.reviewId) return p.reviewId;
    if (p.keys && p.keys[0]) return p.keys[0];
    return nameKey(p.name) + '@' + (hasCoords(p) ? p.lat.toFixed(4) + ',' + p.lng.toFixed(4) : '');
  }

  function loadPersonal() {
    try { return JSON.parse(localStorage.getItem(PERSONAL_KEY) || '{}'); }
    catch (e) { return {}; }
  }

  function personalOf(p) {
    var row = loadPersonal()[personalKey(p)];
    return row && typeof row === 'object' ? row : {};
  }

  function hasBeen(p) {
    return !!personalOf(p).been;
  }

  function beenBadgeHtml(p) {
    return hasBeen(p) ? '<span class="been-badge">Been</span>' : '';
  }

  function formatBeenDate(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return MONTH_SHORT[parseInt(m[2], 10) - 1] + ' ' + parseInt(m[3], 10) + ', ' + m[1];
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function personalKeep(row) {
    if (!row || typeof row !== 'object') return false;
    if (row.note || row.been || row.kinds) return true;
    if (Object.prototype.hasOwnProperty.call(row, 'hhNote')) return true;
    return !!(row.links && Object.keys(row.links).length);
  }

  var REVIEW_LINKS = [
    ['menu', 'Menu'],
    ['website', 'Website'],
    ['instagram', 'Instagram'],
    ['facebook', 'Facebook'],
    ['tiktok', 'TikTok'],
    ['happyHour', 'Happy hour'],
    ['phone', 'Call']
  ];

  function catalogLink(p, key) {
    if (key === 'menu') return p.hh_menu || p.menu || '';
    if (key === 'website') return p.website || '';
    if (key === 'instagram') return p.instagram || p.instagramUrl || '';
    if (key === 'facebook') return p.facebook || '';
    if (key === 'tiktok') return p.tiktok || '';
    if (key === 'happyHour') return p.happyHourUrl || '';
    if (key === 'phone') return p.phone || '';
    return '';
  }

  function linkValue(p, key) {
    var links = personalOf(p).links;
    if (links && Object.prototype.hasOwnProperty.call(links, key)) return links[key] || '';
    return catalogLink(p, key);
  }

  function applyLinkField(p, key, value) {
    if (key === 'menu') {
      if (p.menu && !p.hh_menu) p.menu = value;
      else p.hh_menu = value;
    } else if (key === 'website') p.website = value;
    else if (key === 'instagram') {
      p.instagram = value;
      if ('instagramUrl' in p) p.instagramUrl = value;
    } else if (key === 'facebook') p.facebook = value;
    else if (key === 'tiktok') p.tiktok = value;
    else if (key === 'happyHour') p.happyHourUrl = value;
    else if (key === 'phone') p.phone = value;
  }

  function applyPersonalPlace(p) {
    var mine = personalOf(p);
    if (mine.kinds) {
      p.kinds = { coffee: !!mine.kinds.coffee, food: !!mine.kinds.food, drinks: !!mine.kinds.drinks };
    }
    if (mine.links) {
      Object.keys(mine.links).forEach(function (key) { applyLinkField(p, key, mine.links[key] || ''); });
    }
  }

  function proposedHappyHour(p) {
    var parts = [];
    if (hasSchedule(p)) {
      var groups = [];
      DAY_NAMES.forEach(function (day) {
        var slot = p.schedule[day];
        if (!slot || !slot.start || !slot.end) return;
        var label = fmtClock(parseTime(slot.start)) + '–' + fmtClock(parseTime(slot.end));
        var last = groups[groups.length - 1];
        if (last && last.label === label) last.days.push(day);
        else groups.push({ label: label, days: [day] });
      });
      if (groups.length) {
        parts.push(groups.map(function (group) {
          return group.days.map(function (day) { return day.slice(0, 3); }).join(', ') + ' ' + group.label;
        }).join('\n'));
      }
    }
    var desc = String(p.description || '').trim();
    var dealAt = desc.search(/Deals\s*\(/i);
    if (dealAt >= 0) parts.push(desc.slice(dealAt).trim());
    else if (/happy hour|\$\d/i.test(desc)) parts.push(desc);
    if (p.hoursNote && /happy hour|\$\d|special/i.test(p.hoursNote)) parts.push(String(p.hoursNote).trim());
    return parts.join('\n\n');
  }

  function happyHourDraft(p) {
    var mine = personalOf(p);
    if (Object.prototype.hasOwnProperty.call(mine, 'hhNote')) return mine.hhNote || '';
    return proposedHappyHour(p);
  }

  function savePersonal(p, patch) {
    var data = loadPersonal();
    var key = personalKey(p);
    var row = data[key] && typeof data[key] === 'object' ? data[key] : {};
    Object.keys(patch).forEach(function (field) { row[field] = patch[field]; });
    if (!row.note) delete row.note;
    if (!row.been) {
      delete row.been;
      delete row.beenAt;
    }
    if (!personalKeep(row)) delete data[key];
    else data[key] = row;
    try { localStorage.setItem(PERSONAL_KEY, JSON.stringify(data)); }
    catch (e) { toast('Could not save on this phone'); }
  }

  function isLivePlace(p) {
    if (p.closed === 'permanently') return false;
    return p.review !== 'pending' || reviewDecision(p) === 'add';
  }

  /* Pending until Add. Skip and permanently closed stay out of search too. */
  function isUnconfirmedPlace(p) {
    return !!(p && p.review === 'pending' && reviewDecision(p) !== 'add');
  }

  function searchPlaces() {
    var decisions = loadReview();
    var seen = {};
    var pool = allPlaces.slice();
    pool.forEach(function (p) { seen[reviewIdOf(p)] = true; });
    catalogPlaces.forEach(function (p) {
      var id = reviewIdOf(p);
      if (seen[id] || p.closed === 'permanently' || p.review !== 'pending') return;
      var row = decisions[id];
      var decision = row && row.decision || '';
      if (decision === 'skip' || decision === 'add') return;
      seen[id] = true;
      pool.push(p);
    });
    return pool;
  }

  function notConfirmedHtml() {
    return '<span class="not-confirmed">Not confirmed</span>';
  }

  function applyReviewFilter() {
    allPlaces = catalogPlaces.filter(isLivePlace);
    hhRestaurants = allPlaces.filter(hasSchedule);
  }

  function buildPlaces(sources) {
    var byName = {};
    catalogPlaces = [];
    allPlaces = [];
    placeByKey = {};
    sources.forEach(function (src) {
      var kind = src.kind;
      var nameCount = {};
      src.list.forEach(function (raw) {
        var k = nameKey(raw.name);
        nameCount[k] = (nameCount[k] || 0) + 1;
      });
      src.list.forEach(function (raw) {
        var nk = nameKey(raw.name);
        if (!nk) return;
        /* Same shape the app has always used for marks, so saved favorites keep working. */
        var key = kind + ':' + String(raw.id || raw.name).toLowerCase();
        var unique = nameCount[nk] === 1;
        var target = null;
        (byName[nk] || []).forEach(function (cand) {
          if (target || cand.kinds[kind]) return;
          var near = hasCoords(cand) && hasCoords(raw) && metersBetween(cand, raw) <= SAME_PLACE_METERS;
          if (near || (unique && cand._uniqueName)) target = cand;
        });
        if (!target) {
          target = Object.assign({}, raw);
          target.kinds = {};
          target.keys = [];
          target._uniqueName = unique;
          target.review = raw.review === 'pending' ? 'pending' : '';
          target._listed = raw.review !== 'pending';
          target.neighborhood = canonicalNeighborhood(raw.neighborhood);
          if (isBoilerplate(target.description)) target.description = '';
          (byName[nk] = byName[nk] || []).push(target);
          catalogPlaces.push(target);
        } else {
          if (raw.review !== 'pending') {
            target._listed = true;
            target.review = '';
          }
          Object.keys(raw).forEach(function (field) {
            if (field === 'description' || field === 'neighborhood') return;
            if (isEmptyValue(target[field]) && !isEmptyValue(raw[field])) target[field] = raw[field];
          });
          if (!hasAnyHours(target.hours) && hasAnyHours(raw.hours)) {
            target.hours = raw.hours;
            target.hoursNote = raw.hoursNote || target.hoursNote;
          }
          if (Array.isArray(raw.sourceInstagrams)) {
            var seenSrc = {};
            target.sourceInstagrams = (target.sourceInstagrams || []).concat(raw.sourceInstagrams).filter(function (s) {
              if (!s || !s.url || seenSrc[s.url]) return false;
              seenSrc[s.url] = true;
              return true;
            });
          }
          if (raw.closed && !target.closed) {
            target.closed = raw.closed;
            target.closedNote = raw.closedNote || target.closedNote;
          }
          var extra = String(raw.description || '').trim();
          if (extra && !isBoilerplate(extra) && String(target.description || '').indexOf(extra) < 0) {
            target.description = target.description ? target.description + '\n\n' + extra : extra;
          }
          if (!target.neighborhood) target.neighborhood = canonicalNeighborhood(raw.neighborhood);
        }
        target.kinds[kind] = true;
        target.keys.push(key);
        placeByKey[key] = target;
      });
    });
    catalogPlaces.forEach(function (p) {
      if (p._listed) p.review = '';
      applyPersonalPlace(p);
    });
    catalogPlaces.sort(function (a, b) { return a.name.localeCompare(b.name); });
    applyReviewFilter();
  }

  function placesOf(kind) {
    return allPlaces.filter(function (p) { return p.kinds[kind]; });
  }

  function primaryKind(p) {
    if (p.kinds.food) return 'food';
    if (p.kinds.drinks) return 'drinks';
    if (p.kinds.coffee) return 'coffee';
    return 'place';
  }

  function kindTagsHtml(p) {
    return KIND_ORDER.filter(function (k) { return p.kinds && p.kinds[k]; }).map(function (k) {
      return '<span class="tag tag-' + k + '">' + KIND_EMOJI[k] + ' ' + KIND_TAG[k] + '</span>';
    }).join('');
  }

  function kindEmojiHtml(p) {
    var kinds = KIND_ORDER.filter(function (k) { return p.kinds && p.kinds[k]; });
    if (!kinds.length) return '';
    return '<span class="kind-emojis" aria-label="' + kinds.map(function (k) { return KIND_TAG[k]; }).join(', ') + '">' +
      kinds.map(function (k) { return KIND_EMOJI[k]; }).join('') + '</span>';
  }

  /* First match wins, so the specific words sit above the general ones. */
  var LABEL_RULES = [
    [/sushi|omakase/, 'Sushi'],
    [/ramen/, 'Ramen'],
    [/izakaya|japanese/, 'Japanese'],
    [/\bpho\b|vietnamese|banh mi|\bviet\b/, 'Vietnamese'],
    [/\bthai\b/, 'Thai'],
    [/dim sum|dumpling/, 'Dumplings'],
    [/sichuan|szechuan|chinese/, 'Chinese'],
    [/korean/, 'Korean'],
    [/cambodian/, 'Cambodian'],
    [/indian|tandoor/, 'Indian'],
    [/jamaican|jerk/, 'Jamaican'],
    [/colombian/, 'Colombian'],
    [/taco|taqueria|cantina|mexican|tamale|barbacoa|mezcal/, 'Mexican'],
    [/pizza|pizzeria|tomato pie/, 'Pizza'],
    [/steakhouse/, 'Steakhouse'],
    [/cheesesteak|\bsteaks\b/, 'Cheesesteaks'],
    [/burger/, 'Burgers'],
    [/fried chicken/, 'Fried chicken'],
    [/oyster|seafood|fish & chips/, 'Seafood'],
    [/\bbbq\b|barbecue|smokehouse/, 'BBQ'],
    [/italian|trattoria|osteria|ristorante|pasta/, 'Italian'],
    [/greek|gyro|souvlaki|taverna/, 'Greek'],
    [/mediterranean|falafel|hummus|lebanese|halal|egyptian/, 'Mediterranean'],
    [/french|bistro|brasserie|creperie/, 'French'],
    [/ice cream|water ice|gelato/, 'Ice cream'],
    [/donut|bakery|pastr|bagel/, 'Bakery'],
    [/brewery|brewing|brewpub|\bbrew\b/, 'Brewery'],
    [/wine bar|\bvino\b/, 'Wine bar'],
    [/beer garden/, 'Beer garden'],
    [/rooftop/, 'Rooftop bar'],
    [/irish/, 'Irish pub'],
    [/tavern|\bpub\b|saloon|taproom|tap room|sports bar/, 'Pub'],
    [/diner|brunch/, 'Brunch'],
    [/delicatessen|\bdeli\b/, 'Deli'],
    [/chipotle/, 'Mexican'],
    [/domino/, 'Pizza'],
    [/coffee|roasters?\b|starbucks|dunkin/, 'Coffee']
  ];

  function matchLabel(text) {
    for (var i = 0; i < LABEL_RULES.length; i++) {
      if (LABEL_RULES[i][0].test(text)) return LABEL_RULES[i][1];
    }
    return '';
  }

  /* Short "what kind of place" word: the catalog's own cuisine first, then the name, then the write-up. */
  function cuisineLabel(p) {
    if (p.cuisine) return p.cuisine;
    if (p._label != null) return p._label;
    var label = matchLabel(String(p.name || '').toLowerCase());
    if (!label && p.kinds.food && !p.kinds.drinks) {
      label = matchLabel(String(p.description || '').toLowerCase());
    }
    if (label === 'Coffee' && p.kinds.coffee) label = '';
    p._label = label;
    return label;
  }


  var MENU_EMOJI = [
    [/pizza|pizzeria/, '🍕'], [/sushi|omakase/, '🍣'], [/ramen/, '🍜'], [/pho|vietnamese|banh mi/, '🍜'],
    [/taco|taqueria|mexican|burrito/, '🌮'], [/burger/, '🍔'], [/sandwich|hoagie|deli/, '🥪'],
    [/cheesesteak|steaks/, '🥩'], [/steakhouse/, '🥩'], [/fried chicken|chicken/, '🍗'],
    [/oyster|seafood/, '🦪'], [/bbq|barbecue|smokehouse/, '🍖'], [/pasta|italian|trattoria|osteria/, '🍝'],
    [/salad/, '🥗'], [/breakfast|brunch|diner|pancake/, '🍳'], [/bagel/, '🥯'], [/pretzel/, '🥨'],
    [/donut/, '🍩'], [/ice cream|gelato|water ice/, '🍦'], [/bakery|pastr|cake|dessert/, '🥐'],
    [/bubble tea|boba/, '🧋'], [/thai/, '🍛'], [/indian|tandoor|curry/, '🍛'], [/chinese|dim sum|dumpling/, '🥟'],
    [/korean/, '🍚'], [/japanese|izakaya/, '🍱'], [/greek|gyro|mediterranean|falafel/, '🥙'],
    [/french|bistro|creperie/, '🥐'], [/wine/, '🍷'], [/brewery|beer garden|brewpub/, '🍺'],
    [/cocktail|rooftop|speakeasy/, '🍸'], [/coffee|roaster|cafe|café/, '☕']
  ];
  function menuEmoji(p) {
    var text = ((p.cuisine || '') + ' ' + (cuisineLabel(p) || '') + ' ' + (p.name || '')).toLowerCase();
    for (var i = 0; i < MENU_EMOJI.length; i++) if (MENU_EMOJI[i][0].test(text)) return MENU_EMOJI[i][1];
    return p.kinds && p.kinds.coffee ? '☕' : (p.kinds && p.kinds.drinks ? '🍺' : '🍽️');
  }
  var SWEET_RE = /donut|bakery|pastr|ice cream|gelato|water ice|dessert|cake|chocolate|bubble tea|boba|cookie|candy|froyo|sweet/;
  var TAKEOUT_RE = /pizza|sandwich|hoagie|deli|burger|cheesesteak|taco|taqueria|bakery|donut|bagel|coffee|bubble tea|boba|fried chicken|pretzel|ice cream|water ice|pho|takeout|take-out|take out|pickup|counter/;
  var BRUNCH_RE = /brunch|breakfast|\bdiner\b|pancake/;
  var SITDOWN_RE = /italian|trattoria|osteria|french|bistro|steakhouse|sushi|omakase|japanese|izakaya|thai|indian|mexican|cantina|american|seafood|mediterranean|greek|korean|vietnamese|chinese|brewery|wine|brunch|diner|tavern|pub|restaurant|seating|reservations|dining room/;
  function quickTags(p) {
    var text = ((p.name || '') + ' ' + (p.cuisine || '') + ' ' + (cuisineLabel(p) || '') + ' ' + (p.description || '')).toLowerCase();
    var sweet = SWEET_RE.test(text);
    var tags = {};
    if (sweet) tags.sweet = true;
    if (BRUNCH_RE.test(text)) tags.brunch = true;
    if ((p.kinds.food || p.kinds.drinks) && !(sweet && !p.kinds.drinks && /donut|ice cream|gelato|water ice|bubble tea|boba|candy/.test(text))) tags.savory = true;
    if (TAKEOUT_RE.test(text) || p.kinds.coffee) tags.takeout = true;
    if ((p.kinds.food || p.kinds.drinks) && (SITDOWN_RE.test(text) || p.kinds.drinks)) tags.sitdown = true;
    return tags;
  }
  var IG_LOGO = '<svg class="social-logo" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.4" cy="6.6" r="1.4" fill="currentColor"/></svg>';
  var TT_LOGO = '<svg class="social-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 3c.4 2.2 1.8 3.6 4.1 3.9v3c-1.6 0-3-.5-4.1-1.3v6.6c0 3.4-2.4 5.8-5.7 5.8A5.6 5.6 0 1 1 10.9 9.4c.3 0 .7 0 1 .1v3.2a2.5 2.5 0 1 0 1.7 2.4V3h3z"/></svg>';
  function socialLinksHtml(p) {
    var out = '';
    var ig = p.instagram || p.instagramUrl;
    if (ig) out += '<a class="social-btn ig" href="' + escapeHtml(ig) + '" target="_blank" rel="noopener" aria-label="Instagram" title="Instagram">' + IG_LOGO + '</a>';
    if (p.tiktok) out += '<a class="social-btn tt" href="' + escapeHtml(p.tiktok) + '" target="_blank" rel="noopener" aria-label="TikTok" title="TikTok">' + TT_LOGO + '</a>';
    (Array.isArray(p.sourceInstagrams) ? p.sourceInstagrams : []).forEach(function (s) {
      if (s && s.url) out += '<a class="social-btn ig source" href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener" aria-label="Source Instagram' + (s.author ? ' @' + escapeHtml(s.author) : '') + '" title="' + (s.author ? '@' + escapeHtml(s.author) : 'Source Instagram') + '">' + IG_LOGO + '</a>';
    });
    return out;
  }
  function placeLinksHtml(p) {
    var out = '';
    var menu = p.hh_menu || p.menu;
    if (menu) out += '<a href="' + escapeHtml(menu) + '" target="_blank" rel="noopener">📖 Menu</a>';
    if (p.website && p.website !== p.hh_menu) out += '<a href="' + escapeHtml(p.website) + '" target="_blank" rel="noopener">🌐 Website</a>';
    if (p.phone) out += '<a href="tel:' + escapeHtml(String(p.phone).replace(/[^\d+]/g, '')) + '">📞 Call</a>';
    var mu = appleMapsUrl(p, p.name || 'Place');
    if (mu) out += '<a href="' + escapeHtml(mu) + '" target="_blank" rel="noopener">📍 Maps</a>';
    return out;
  }

  function snippet(p, max) {
    var lines = String(p.description || '').split('\n').map(function (l) {
      return l.replace(/^\*\s*/, '').trim();
    }).filter(function (l) {
      return l && !isBoilerplate(l) && !/^https?:/i.test(l) && !/^\d+(\.\d+)?\s*\/\s*10\b/.test(l);
    });
    var t = lines[0] || (p.kinds.coffee ? String(p.hoursNote || '') : '');
    max = max || 140;
    if (t.length > max) t = t.slice(0, max - 3).replace(/\s+\S*$/, '') + '\u2026';
    return t;
  }

  /* ---------- What stays on the phone: marks, ratings, logged orders ---------- */

  var STORE_KEY = 'coffee-drinks-marks-v1';
  var store = loadStore();

  function plainObject(v) {
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  }

  function loadStore() {
    var parsed = {};
    try { parsed = plainObject(JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); } catch (e) { parsed = {}; }
    return {
      fav: plainObject(parsed.fav),
      want: plainObject(parsed.want),
      nope: plainObject(parsed.nope),
      ratings: plainObject(parsed.ratings),
      visits: Array.isArray(parsed.visits) ? parsed.visits : [],
      extraCosts: plainObject(parsed.extraCosts)
    };
  }

  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { toast('Could not save on this phone'); }
  }

  function isMarked(p, bucket) {
    return p.keys.some(function (k) { return !!store[bucket][k]; });
  }

  /* One emoji on the map. Nope wins, then a favorite, then someplace you want to try. */
  var MAP_TAGS = {
    nope: { emoji: '💩', label: 'Nope' },
    fav: { emoji: '⭐', label: 'Favorite' },
    want: { emoji: '👀', label: 'Want to try' }
  };

  function mapTag(p) {
    if (!p) return '';
    if (isMarked(p, 'nope')) return 'nope';
    if (isMarked(p, 'fav')) return 'fav';
    if (isMarked(p, 'want')) return 'want';
    return '';
  }

  function setMark(p, bucket, on) {
    p.keys.forEach(function (k) { delete store[bucket][k]; });
    if (on) store[bucket][p.keys[0]] = { name: p.name || '', kind: primaryKind(p) };
  }

  function toggleMark(p, bucket) {
    var turningOn = !isMarked(p, bucket);
    if (turningOn && bucket === 'nope') {
      setMark(p, 'fav', false);
      setMark(p, 'want', false);
    }
    if (turningOn && (bucket === 'fav' || bucket === 'want')) setMark(p, 'nope', false);
    setMark(p, bucket, turningOn);
    saveStore();
  }

  function addPlacePin(latlng, opts) {
    opts = opts || {};
    var tag = opts.place ? mapTag(opts.place) : '';
    if (!tag || typeof L === 'undefined') {
      if (opts.been && !opts.selected) {
        opts = Object.assign({}, opts, { color: '#15803d', weight: 3 });
      }
      if (opts.selected) {
        opts = Object.assign({}, opts, { radius: 16, weight: 4, color: '#1c1917' });
      }
      return PhillyWalkMap.addCirclePin(latlng, opts);
    }
    var emoji = MAP_TAGS[tag].emoji;
    var face = tag;
    var size = opts.selected || opts.big ? 42 : 34;
    var been = opts.been ? '<i class="been-dot" aria-hidden="true"></i>' : '';
    var marker = L.marker(latlng, {
      icon: L.divIcon({
        className: 'philly-pin-icon tag-pin' + (opts.selected ? ' is-selected' : ''),
        html: '<div class="tag-pin-face tag-' + face + '" style="width:' + size + 'px;height:' + size + 'px;font-size:' +
          (opts.big ? 26 : 22) + 'px" aria-hidden="true">' + emoji + been + '</div>',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2]
      }),
      pane: 'pins',
      bubblingMouseEvents: false,
      interactive: opts.interactive !== false,
      opacity: opts.dim ? 0.35 : 1,
      zIndexOffset: opts.big ? 800 : 500
    });
    if (opts.label) {
      marker.bindTooltip(opts.label, {
        permanent: true,
        direction: 'right',
        offset: [size / 2 - 2, 0],
        className: 'philly-pin-label' + (opts.dim ? ' dim' : ''),
        opacity: opts.dim ? 0.35 : 1,
        interactive: !!opts.labelInteractive
      });
    }
    if (opts.onClick) {
      marker.on('click', opts.onClick);
      if (opts.labelInteractive) {
        marker.on('add', function () {
          var tip = marker.getTooltip();
          var tipEl = tip && tip.getElement();
          if (!tipEl) return;
          tipEl.style.pointerEvents = 'auto';
          tipEl.addEventListener('click', function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            opts.onClick(ev);
          });
        });
      }
    }
    return marker;
  }

  function getRating(p) {
    for (var i = 0; i < p.keys.length; i++) {
      var n = +store.ratings[p.keys[i]];
      if (n >= 1 && n <= 5) return n;
    }
    return 0;
  }

  function setRating(p, n) {
    p.keys.forEach(function (k) { delete store.ratings[k]; });
    if (n >= 1 && n <= 5) store.ratings[p.keys[0]] = n;
    saveStore();
  }

  function visitsFor(p) {
    return store.visits.filter(function (v) { return p.keys.indexOf(v.key) >= 0; })
      .sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  }

  function itemTotal(item) {
    var extras = (item.extras || []).reduce(function (sum, e) { return sum + (typeof e.cost === 'number' ? e.cost : 0); }, 0);
    return Math.round(((typeof item.price === 'number' ? item.price : 0) + extras) * 100) / 100;
  }

  /* Exact cost unknown: no item price, or an extra marked Unknown (cost null). */
  function itemCostUnknown(item) {
    return typeof item.price !== 'number' ||
      (item.extras || []).some(function (e) { return typeof e.cost !== 'number'; });
  }

  function itemPriceText(item) {
    return itemCostUnknown(item) ? '\u2014' : fmtMoney(itemTotal(item));
  }

  function visitTotal(v) {
    if (typeof v.total === 'number') return Math.round(v.total * 100) / 100;
    return Math.round((v.items || []).reduce(function (sum, it) { return sum + itemTotal(it); }, 0) * 100) / 100;
  }

  function parseMoney(s) {
    var n = parseFloat(String(s == null ? '' : s).replace(/[^0-9.]/g, ''));
    return isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
  }

  function fmtMoney(n) {
    return '$' + (+n || 0).toFixed(2);
  }

  function fmtWhen(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var h = d.getHours();
    return DAY_SHORT[DAY_NAMES[d.getDay()]] + ', ' + MONTH_SHORT[d.getMonth()] + ' ' + d.getDate() +
      ' · ' + (h % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + (h >= 12 ? 'PM' : 'AM');
  }

  function starsText(n) {
    n = Math.max(0, Math.min(5, Math.round(+n || 0)));
    return n ? '\u2605'.repeat(n) + '\u2606'.repeat(5 - n) : '';
  }

  /* Places the phone remembers that the catalog no longer (or never) had. */
  function looseKeyName(key) {
    var rec = store.fav[key] || store.want[key] || store.nope[key];
    if (rec && rec.name) return rec.name;
    for (var i = store.visits.length - 1; i >= 0; i--) {
      if (store.visits[i].key === key) return store.visits[i].name || '';
    }
    return '';
  }

  function loosePlace(key, name) {
    return { name: name || looseKeyName(key) || 'Place', keys: [key], kinds: {}, loose: true };
  }

  function resolvePlace(key) {
    return placeByKey[key] || loosePlace(key);
  }

  function savedCount() {
    var seen = {};
    ['fav', 'want'].forEach(function (bucket) {
      Object.keys(store[bucket]).forEach(function (k) { seen[resolvePlace(k).keys[0]] = true; });
    });
    return Object.keys(seen).length;
  }

  function renderStars(el, value, onChange) {
    el.innerHTML = [1, 2, 3, 4, 5].map(function (n) {
      return '<button type="button" class="star' + (n <= value ? ' on' : '') + '" data-star="' + n +
        '" aria-label="' + n + ' star' + (n === 1 ? '' : 's') + '" aria-pressed="' + (n === value ? 'true' : 'false') + '">\u2605</button>';
    }).join('');
    el.onclick = function (e) {
      var btn = e.target.closest('[data-star]');
      if (!btn) return;
      var n = +btn.getAttribute('data-star');
      onChange(n === value ? 0 : n);
    };
  }

  /* ---------- Place detail ---------- */

  var detailPlace = null;

  function paintMarkRow(root, place) {
    if (!root) return;
    ['fav', 'want', 'nope'].forEach(function (bucket) {
      var btn = root.querySelector('[data-bucket="' + bucket + '"]');
      if (!btn) return;
      var on = !!(place && isMarked(place, bucket));
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function refreshMarkButtons() {
    paintMarkRow($('detail-marks'), detailPlace);
    paintMarkRow($('log-marks'), logState && logState.place);
  }

  function refreshDetailStars() {
    if (!detailPlace) return;
    renderStars($('detail-stars'), getRating(detailPlace), function (n) {
      setRating(detailPlace, n);
      refreshDetailStars();
    });
  }

  function itemLine(it) {
    var extras = (it.extras || []).map(function (e) {
      return escapeHtml(e.label) + (typeof e.cost !== 'number' ? ' +?' : (e.cost ? ' +' + fmtMoney(e.cost) : ''));
    }).join(', ');
    return '<span class="visit-item-name">' + escapeHtml(it.name || 'Order') + '</span>' +
      (extras ? ' <span class="visit-item-extras">' + extras + '</span>' : '') +
      (it.stars ? ' <span class="visit-item-stars">' + starsText(it.stars) + '</span>' : '');
  }

  function renderVisits() {
    var el = $('detail-visits');
    var visits = detailPlace ? visitsFor(detailPlace) : [];
    if (!visits.length) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    var spent = visits.reduce(function (sum, v) { return sum + visitTotal(v); }, 0);
    el.hidden = false;
    el.innerHTML = '<div class="visits-head"><h3>Your orders</h3><span>' + visits.length + ' visit' +
      (visits.length === 1 ? '' : 's') + ' · ' + fmtMoney(spent) + '</span></div>' +
      visits.slice(0, 20).map(function (v) {
        return '<div class="visit"><div class="visit-top"><span class="visit-when">' + escapeHtml(fmtWhen(v.at)) +
          '</span><span class="visit-total">' + fmtMoney(visitTotal(v)) + '</span>' +
          '<button type="button" class="visit-del" data-del-visit="' + escapeHtml(v.id) + '" aria-label="Remove this order">\u00d7</button></div>' +
          (v.items || []).map(function (it) {
            return '<p class="visit-item">' + itemLine(it) + '<span class="visit-item-price">' + itemPriceText(it) + '</span></p>';
          }).join('') +
          (v.note ? '<p class="visit-note">' + escapeHtml(v.note) + '</p>' : '') + '</div>';
      }).join('');
  }

  function openDetail(place) {
    var name = place.name || 'Place';
    detailPlace = place;
    $('detail-name').textContent = name;
    var unconfirmed = isUnconfirmedPlace(place);
    $('detail-kinds').innerHTML = (unconfirmed ? notConfirmedHtml() : '') +
      kindTagsHtml(place) +
      (cuisineLabel(place) ? '<span class="tag tag-plain">' + escapeHtml(cuisineLabel(place)) + '</span>' : '') +
      (place.loose ? '<span class="tag tag-plain">Not on the map</span>' : '') +
      (place.closed ? '<span class="tag tag-plain">' + (place.closed === 'permanently' ? 'Permanently closed' : 'Temporarily closed') + '</span>' : '');
    var reviewRow = $('detail-review');
    if (reviewRow) {
      reviewRow.hidden = !unconfirmed;
      reviewRow.querySelectorAll('[data-detail-decision]').forEach(function (btn) {
        btn.classList.toggle('on', btn.getAttribute('data-detail-decision') === reviewDecision(place));
      });
    }
    var metaText = [canonicalNeighborhood(place.neighborhood), place.address, place.priceLevel].filter(Boolean).join(' · ');
    var addrUrl = appleMapsUrl(place, name);
    $('detail-meta').innerHTML = escapeHtml(metaText) + (addrUrl ? ' <a class="addr-pin" href="' + addrUrl + '" target="_blank" rel="noopener" title="Open in Apple Maps" aria-label="Open in Apple Maps">📍</a>' : '');
    var hhRow = $('detail-hh-row');
    if (hasSchedule(place)) {
      $('detail-hh').innerHTML = hhCardHtml(place);
      hhRow.hidden = false;
    } else {
      hhRow.hidden = true;
    }
    renderHoursBlock(place.hours);
    var descParts = [];
    if (place.description) descParts.push(place.description);
    var hhDraft = happyHourDraft(place);
    if (hhDraft && descParts.join('\n').indexOf(hhDraft) < 0) descParts.push(hhDraft);
    if (place.hoursNote && place.hoursNote !== place.description && descParts.join('\n').indexOf(place.hoursNote) < 0) descParts.push(place.hoursNote);
    if (place.closedNote) descParts.push(place.closedNote);
    $('detail-desc').textContent = descParts.join('\n\n');
    var srcBox = $('detail-sources');
    if (srcBox) {
      srcBox.innerHTML = '';
      var srcs = Array.isArray(place.sourceInstagrams) ? place.sourceInstagrams : [];
      srcBox.hidden = !srcs.length;
      if (srcs.length) {
        var srcHead = document.createElement('p');
        srcHead.className = 'detail-sources-head';
        srcHead.textContent = srcs.length === 1 ? 'Source Instagram' : 'Source Instagrams (' + srcs.length + ')';
        srcBox.appendChild(srcHead);
        var srcLinks = document.createElement('div');
        srcLinks.className = 'detail-links';
        srcs.forEach(function (s, i) {
          if (!s || !s.url) return;
          var a = document.createElement('a');
          a.href = s.url;
          a.target = '_blank';
          a.rel = 'noopener';
          a.className = 'social-btn ig source';
          a.title = s.author ? '@' + s.author : 'Instagram post ' + (i + 1);
          a.setAttribute('aria-label', a.title);
          a.innerHTML = IG_LOGO;
          srcLinks.appendChild(a);
        });
        srcBox.appendChild(srcLinks);
      }
    }
    var links = $('detail-links');
    links.innerHTML = '';
    var ig = place.instagram || place.instagramUrl;
    var site = place.website && place.website !== place.hh_menu ? place.website : '';
    var feature = place.featureUrl && place.featureUrl !== ig ? [place.featureUrl, place.featureLabel || 'Link'] : null;
    var menu = place.hh_menu || place.menu;
    [[menu, '📖 Menu'], [site, '🌐 Website'], [place.phone, '📞 Call'], [place.facebook, 'Facebook'], feature].forEach(function (pair) {
      if (!pair || !pair[0]) return;
      var a = document.createElement('a');
      a.href = pair[1] === '📞 Call' ? ('tel:' + String(pair[0]).replace(/[^\d+]/g, '')) : pair[0];
      if (pair[1] !== '📞 Call') {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      a.textContent = pair[1];
      links.appendChild(a);
    });
    if (ig) {
      var iga = document.createElement('a');
      iga.href = ig; iga.target = '_blank'; iga.rel = 'noopener';
      iga.className = 'social-btn ig'; iga.title = 'Instagram'; iga.setAttribute('aria-label', 'Instagram');
      iga.innerHTML = IG_LOGO; links.appendChild(iga);
    }
    if (place.tiktok) {
      var tta = document.createElement('a');
      tta.href = place.tiktok; tta.target = '_blank'; tta.rel = 'noopener';
      tta.className = 'social-btn tt'; tta.title = 'TikTok'; tta.setAttribute('aria-label', 'TikTok');
      tta.innerHTML = TT_LOGO; links.appendChild(tta);
    }
    var maps = $('detail-maps');
    var mu = appleMapsUrl(place, name);
    maps.hidden = !mu;
    if (mu) maps.href = mu;
    paintPersonal(place);
    renderDetailNearAndComments(place);
    showDetailMap(place);
    refreshMarkButtons();
    refreshDetailStars();
    renderVisits();
    $('detail-overlay').hidden = false;
    $('detail-overlay').querySelector('.sheet').scrollTop = 0;
    document.body.classList.add('sheet-open');
  }

  var detailMap = null;
  var detailMarker = null;

  function paintPersonal(place) {
    var row = personalOf(place);
    var note = $('detail-note');
    if (note && document.activeElement !== note) note.value = row.note || '';
    var btn = $('detail-been');
    if (btn) {
      btn.classList.toggle('on', !!row.been);
      btn.setAttribute('aria-pressed', row.been ? 'true' : 'false');
      btn.textContent = row.been ? 'Been there' : 'I’ve been there';
    }
    var date = $('detail-been-date');
    if (date) {
      date.hidden = !row.been;
      date.textContent = row.been ? 'Marked ' + formatBeenDate(row.beenAt) : '';
    }
  }

  function showDetailMap(p) {
    var el = $('detail-map');
    if (!el) return;
    if (!hasCoords(p) || typeof L === 'undefined') {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    if (!detailMap) {
      detailMap = L.map(el, {
        zoomControl: true,
        attributionControl: false,
        dragging: true,
        touchZoom: true,
        scrollWheelZoom: true,
        doubleClickZoom: true
      });
      PhillyWalkMap.addTiles(detailMap);
    }
    var color = pinColorByHours(p);
    if (!detailMarker) {
      detailMarker = L.circleMarker([p.lat, p.lng], {
        radius: 8, color: '#fff', weight: 3, fillColor: color, fillOpacity: 1
      }).addTo(detailMap);
    } else {
      detailMarker.setLatLng([p.lat, p.lng]);
      detailMarker.setStyle({ fillColor: color });
    }
    detailMap.setView([p.lat, p.lng], PLACE_ZOOM);
    setTimeout(function () { if (detailMap) detailMap.invalidateSize(); }, 40);
  }

  function closeDetail() {
    $('detail-overlay').hidden = true;
    document.body.classList.remove('sheet-open');
    refreshOpenViews();
  }

  /* Whatever is on screen behind a sheet may show marks, stars or orders that just changed. */
  var refreshDecidePins = function () {};

  function refreshOpenViews() {
    Object.keys(modes).forEach(function (k) {
      var mode = modes[k];
      if (currentScreen !== mode.cfg.screenId) return;
      if (mode.renderPins) mode.renderPins();
      if (mode.view === 'list' && mode.renderList) mode.renderList();
    });
    if (currentScreen === 'screen-decide') refreshDecidePins();
    if (currentScreen === 'screen-saved') renderSaved();
    if (currentScreen === 'screen-home') renderHome();
  }

  function walkMinutesTo(here, p) {
    if (!here || !here.active || !hasCoords(p)) return null;
    var m = PhillyWalkMap.haversineMeters(here.lat, here.lng, p.lat, p.lng);
    return Math.max(1, Math.round(m / PhillyWalkMap.WALK_M_PER_MIN));
  }

  function cardMarks(p) {
    var bits = '';
    var rating = getRating(p);
    if (rating) bits += '<span class="card-stars" aria-label="Rated ' + rating + ' of 5">' + starsText(rating) + '</span>';
    if (isMarked(p, 'nope')) bits += '<span class="card-mark nope">💩 Nope</span>';
    if (isMarked(p, 'fav')) bits += '<span class="card-mark fav">⭐ Favorite</span>';
    if (isMarked(p, 'want')) bits += '<span class="card-mark want">👀 Want to try</span>';
    if (hasBeen(p)) bits += '<span class="been-badge">Been</span>';
    return bits ? '<span class="card-marks">' + bits + '</span>' : '';
  }

  /* ---------- Map + list screens (coffee, and the joint food & drinks one) ---------- */

  function createMode(cfg) {
    var root = $(cfg.screenId);
    var q = function (sel) { return root.querySelector(sel); };
    var mode = {
      cfg: cfg,
      root: root,
      map: null,
      layer: null,
      here: null,
      view: 'map',
      filter: 'all'
    };

    var plan = {
      armed: false,
      active: false,
      lat: null,
      lng: null,
      minutes: 15,
      day: getTodayDayName(),
      at: getNowSlot()
    };
    var planMarker = null;
    var planCircle = null;

    function places() {
      var list = cfg.getPlaces();
      if (!cfg.filter || mode.filter === 'all') return list;
      if (plan.active && mode.filter === 'hh') {
        return list.filter(function (p) { return hhAt(p, plan.day, plan.at); });
      }
      return list.filter(function (p) { return cfg.filter(p, mode.filter); });
    }

    function hereActive() {
      return !!(mode.here && mode.here.isActive());
    }

    function planWithin(lat, lng) {
      if (!plan.active) return true;
      return PhillyWalkMap.haversineMeters(plan.lat, plan.lng, lat, lng) <=
        PhillyWalkMap.metersForWalkMinutes(plan.minutes);
    }

    function fillPlanSelects() {
      var dayEl = q('[data-plan-day]');
      var timeEl = q('[data-plan-time]');
      if (!dayEl || dayEl.options.length) return;
      DAY_NAMES.forEach(function (name) {
        var opt = document.createElement('option');
        opt.value = name;
        opt.textContent = DAY_SHORT[name] + (name === getTodayDayName() ? ' · today' : '');
        dayEl.appendChild(opt);
      });
      dayEl.value = plan.day;
      for (var t = 0; t < 24 * 60; t += 30) {
        var opt = document.createElement('option');
        opt.value = String(t);
        opt.textContent = fmtMinutes(t);
        if (t === plan.at) opt.selected = true;
        timeEl.appendChild(opt);
      }
      timeEl.value = String(plan.at);
    }

    function planIcon() {
      return L.divIcon({
        className: 'plan-pin-icon',
        html: '<div class="plan-pin" aria-hidden="true"></div>',
        iconSize: [28, 28],
        iconAnchor: [14, 26]
      });
    }

    function clearPlanGraphics() {
      if (planMarker && mode.map) mode.map.removeLayer(planMarker);
      if (planCircle && mode.map) mode.map.removeLayer(planCircle);
      planMarker = null;
      planCircle = null;
    }

    function drawPlan() {
      if (!plan.active || !mode.map || typeof L === 'undefined') return;
      if (!mode.map.getPane('plan')) {
        mode.map.createPane('plan');
        mode.map.getPane('plan').style.zIndex = 680;
      }
      var latlng = [plan.lat, plan.lng];
      var radius = PhillyWalkMap.metersForWalkMinutes(plan.minutes);
      if (!planMarker) {
        planMarker = L.marker(latlng, {
          icon: planIcon(),
          draggable: true,
          pane: 'plan',
          zIndexOffset: 1000,
          autoPan: true
        }).addTo(mode.map);
        planMarker.on('dragend', function () {
          var ll = planMarker.getLatLng();
          plan.lat = ll.lat;
          plan.lng = ll.lng;
          if (planCircle) planCircle.setLatLng(ll);
          updatePlanUi();
        });
      } else {
        planMarker.setLatLng(latlng);
      }
      if (!planCircle) {
        planCircle = L.circle(latlng, {
          radius: radius,
          color: '#0f766e',
          weight: 2,
          opacity: 0.9,
          fillColor: '#14b8a6',
          fillOpacity: 0.12,
          interactive: false
        }).addTo(mode.map);
      } else {
        planCircle.setLatLng(latlng);
        planCircle.setRadius(radius);
      }
    }

    function planSummary(list) {
      var hh = 0;
      var cafes = 0;
      var bars = 0;
      var openN = 0;
      list.forEach(function (p) {
        var on = hhAt(p, plan.day, plan.at);
        var open = hoursStatusAt(p, plan.day, plan.at) === 'open' || on;
        if (on) hh += 1;
        if (open) openN += 1;
        if (open && p.kinds && p.kinds.coffee) cafes += 1;
        if (open && p.kinds && p.kinds.drinks) bars += 1;
      });
      if (mode.filter === 'hh') return hh + ' happy hour' + (hh === 1 ? '' : 's');
      if (mode.filter === 'coffee') return cafes + ' cafe' + (cafes === 1 ? '' : 's') + ' open';
      if (mode.filter === 'drinks') return bars + ' bar' + (bars === 1 ? '' : 's') + ' open';
      var bits = [];
      if (hh) bits.push(hh + ' happy hour' + (hh === 1 ? '' : 's'));
      if (cafes) bits.push(cafes + ' cafe' + (cafes === 1 ? '' : 's') + ' open');
      if (bars) bits.push(bars + ' bar' + (bars === 1 ? '' : 's') + ' open');
      if (!bits.length) return openN ? (openN + ' open') : 'Nothing open in this walk';
      return bits.join(' · ');
    }

    function updatePlanUi() {
      var btn = q('[data-drop-btn]');
      var bar = q('[data-plan-bar]');
      if (!btn || !bar) return;
      var label = btn.querySelector('span');
      btn.classList.toggle('on', plan.armed);
      btn.setAttribute('aria-pressed', plan.armed ? 'true' : 'false');
      if (label) label.textContent = plan.armed ? 'Tap the map' : (plan.active ? 'Move pin' : 'Drop a pin');
      root.classList.toggle('drop-armed', plan.armed);
      if (!plan.active) {
        bar.hidden = true;
        root.classList.remove('plan-open');
        clearPlanGraphics();
      } else {
        bar.hidden = false;
        root.classList.add('plan-open');
        drawPlan();
        var slider = q('[data-plan-slider]');
        if (slider && Number(slider.value) !== plan.minutes) slider.value = String(plan.minutes);
        q('[data-plan-minutes]').textContent = plan.minutes + ' min';
        q('[data-plan-title]').textContent = 'Around your pin · ' + DAY_SHORT[plan.day] + ' ' + fmtMinutes(plan.at);
        var near = places().filter(function (p) { return hasCoords(p) && planWithin(p.lat, p.lng); });
        q('[data-plan-list]').textContent = planSummary(near);
      }
      if (mode.layer) renderPins();
      if (mode.view === 'list') renderList();
    }

    function clearPlan() {
      plan.armed = false;
      plan.active = false;
      plan.lat = null;
      plan.lng = null;
      updatePlanUi();
    }

    function ensureMap() {
      if (mode.map || typeof L === 'undefined' || typeof PhillyWalkMap === 'undefined') return;
      mode.map = L.map(cfg.mapId, {
        zoomControl: false,
        attributionControl: true,
        preferCanvas: true,
        minZoom: PhillyWalkMap.minZoom,
        maxZoom: 19,
        maxBounds: PhillyWalkMap.panLatLngBounds(),
        maxBoundsViscosity: PhillyWalkMap.maxBoundsViscosity
      }).setView([PhillyWalkMap.center.lat, PhillyWalkMap.center.lng], PhillyWalkMap.defaultZoom);
      PhillyWalkMap.addTiles(mode.map);
      PhillyWalkMap.applyLimits(mode.map);
      PhillyWalkMap.ensurePinPane(mode.map);
      PhillyWalkMap.bindZoomLabels(mode.map);
      L.control.zoom({ position: 'bottomleft' }).addTo(mode.map);
      mode.layer = L.layerGroup().addTo(mode.map);
      mode.here = PhillyWalkMap.attachHereControl(mode.map, {
        maxMinutes: 30,
        onChange: updateHereUi,
        onError: function (msg) { toast(msg); }
      });
      mode.map.on('click', function (e) { mode.mapClick(e); });
    }

    function searchQuery() {
      return (q('[data-search]').value || '').trim().toLowerCase();
    }

    function filteredPlaces() {
      var search = searchQuery();
      return places().filter(function (p) {
        if (!hasCoords(p)) return false;
        return matchesPlaceSearch(p, search);
      });
    }

    function renderPins() {
      if (!mode.layer) return;
      mode.layer.clearLayers();
      var active = hereActive();
      var list = filteredPlaces().filter(function (p) {
        if (plan.active) return planWithin(p.lat, p.lng);
        if (active) return mode.here.isWithin(p.lat, p.lng);
        return true;
      });
      list.forEach(function (p) {
        var pin = addPlacePin([p.lat, p.lng], {
          place: p,
          been: hasBeen(p),
          fillColor: plan.active ? planPinColor(p, plan.day, plan.at) : cfg.pinColor(p),
          label: list.length > 40 ? '' : p.name,
          labelInteractive: list.length <= 40,
          onClick: function () { openDetail(p); }
        });
        if (pin) mode.layer.addLayer(pin);
      });
    }

    function updateSub() {
      q('[data-sub]').textContent = cfg.subtitle(places());
    }

    function updateHereUi(state) {
      var btn = q('[data-here-btn]');
      var bar = q('[data-here-bar]');
      btn.disabled = !!(state && state.locating);
      btn.innerHTML = HERE_ICON + '<span>' + (state && state.locating ? 'Locating…' : 'My location') + '</span>';
      if (!state || !state.active) {
        bar.hidden = true;
        root.classList.remove('here-open');
        mode._hereZoomed = false;
      } else {
        bar.hidden = false;
        root.classList.add('here-open');
        var slider = q('[data-here-slider]');
        if (Number(slider.value) !== state.minutes) slider.value = String(state.minutes);
        q('[data-here-label]').textContent = PhillyWalkMap.formatWalkLabel(state.minutes);
        q('[data-here-minutes]').textContent = state.minutes + ' min';
        var n = mode.here.countWithin(places());
        q('[data-here-count]').textContent = n + ' place' + (n === 1 ? '' : 's') + ' inside this walk';
        if (mode.map && !mode._hereZoomed) {
          mode._hereZoomed = true;
          mode.map.setView([state.lat, state.lng], 16);
        }
      }
      renderPins();
      if (mode.view === 'list') renderList();
    }

    function renderList() {
      var search = searchQuery();
      var here = mode.here ? mode.here.getState() : null;
      var active = hereActive();
      var list = places().filter(function (p) {
        if (plan.active && (!hasCoords(p) || !planWithin(p.lat, p.lng))) return false;
        else if (!plan.active && active && (!hasCoords(p) || !mode.here.isWithin(p.lat, p.lng))) return false;
        return matchesPlaceSearch(p, search);
      });
      if (plan.active) {
        list.forEach(function (p) {
          p._walk = walkMinutesTo({ active: true, lat: plan.lat, lng: plan.lng }, p);
        });
        list.sort(function (a, b) {
          function group(p) {
            if (hhAt(p, plan.day, plan.at) || hoursStatusAt(p, plan.day, plan.at) === 'open') return 0;
            if (hoursStatusAt(p, plan.day, plan.at) === 'unknown') return 1;
            return 2;
          }
          return (mode.filter === 'hh' ? 0 : group(a) - group(b)) || a._walk - b._walk || a.name.localeCompare(b.name);
        });
      } else if (active) {
        list.forEach(function (p) { p._walk = walkMinutesTo(here, p); });
        list.sort(function (a, b) { return a._walk - b._walk || a.name.localeCompare(b.name); });
      } else {
        list.sort(function (a, b) { return a.name.localeCompare(b.name); });
      }
      var note = q('[data-list-note]');
      if (plan.active) {
        note.hidden = false;
        note.innerHTML = 'Closest to your pin · <strong>' + escapeHtml(DAY_SHORT[plan.day] + ' ' + fmtMinutes(plan.at)) +
          '</strong> · ' + list.length + ' in a ' + plan.minutes + ' min walk';
      } else if (active) {
        note.hidden = false;
        note.innerHTML = 'Showing <strong>' + list.length + '</strong> inside your ' + here.minutes +
          ' min walk · <button type="button" class="text-btn" data-list-clear>Show all</button>';
      } else {
        note.hidden = true;
        note.innerHTML = '';
      }
      var listEl = q('[data-list]');
      mode.lastList = list;
      if (!list.length) {
        listEl.innerHTML = '<p class="empty-state">' +
          ((plan.active || active) ? 'Nothing inside this walk. Try a longer walk on the map.' : 'No matches.') + '</p>';
        return;
      }
      listEl.innerHTML = list.map(function (p, i) {
        var metaParts = [];
        if ((plan.active || active) && p._walk != null) metaParts.push(p._walk + ' min walk');
        if (cfg.metaLead && cfg.metaLead(p)) metaParts.push(cfg.metaLead(p));
        var hood = canonicalNeighborhood(p.neighborhood);
        if (hood) metaParts.push(hood);
        else if (p.address) metaParts.push(p.address);
        var badge = plan.active ? '' : (cfg.badge ? cfg.badge(p) : '');
        var dot = plan.active ? planPinColor(p, plan.day, plan.at) : cfg.pinColor(p);
        if (plan.active) metaParts.unshift(planStatus(p, plan.day, plan.at));
        return '<button type="button" class="place-card" data-idx="' + i + '">' +
          '<span class="name"><span class="dot" style="background:' + dot + '"></span>' +
          '<span class="name-text">' + escapeHtml(p.name) + '</span>' + badge + kindEmojiHtml(p) + '</span>' +
          (metaParts.length ? '<span class="meta">' + escapeHtml(metaParts.join(' · ')) + '</span>' : '') +
          cardMarks(p) + '</button>';
      }).join('');
    }

    function setView(view) {
      mode.view = view;
      root.classList.toggle('view-list', view === 'list');
      q('[data-list-view]').hidden = view !== 'list';
      root.querySelectorAll('.nav-btn').forEach(function (b) {
        var on = b.getAttribute('data-view') === view;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (view === 'list') {
        renderList();
        q('[data-list-view]').scrollTop = 0;
      } else if (mode.map) {
        setTimeout(function () { mode.map.invalidateSize(); }, 30);
      }
    }

    function setFilter(name) {
      mode.filter = name || 'all';
      var chips = q('[data-filter-chips]');
      if (chips) {
        chips.querySelectorAll('[data-filter]').forEach(function (b) {
          var on = b.getAttribute('data-filter') === mode.filter;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
      }
      updateSub();
      if (plan.active) updatePlanUi();
      else {
        renderPins();
        if (mode.view === 'list') renderList();
      }
    }

    function show() {
      showScreen(cfg.screenId);
      var first = !mode.map;
      ensureMap();
      if (!mode.map) return;
      mode.map.invalidateSize();
      if (first) PhillyWalkMap.fit(mode.map, [28, 28]);
      fillPlanSelects();
      if (plan.active) drawPlan();
      renderPins();
      updateSub();
      if (mode.view === 'list') renderList();
      setTimeout(function () {
        if (!mode.map) return;
        mode.map.invalidateSize();
        renderPins();
      }, 40);
    }

    mode.mapClick = function (e) {
      if (!plan.armed) return;
      plan.lat = e.latlng.lat;
      plan.lng = e.latlng.lng;
      plan.active = true;
      plan.armed = false;
      if (mode.map) mode.map.panTo(e.latlng);
      updatePlanUi();
    };

    root.querySelector('[data-back]').addEventListener('click', function () { openHome(); });
    root.querySelectorAll('.nav-btn').forEach(function (b) {
      b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
    });
    q('[data-here-btn]').addEventListener('click', function () {
      if (!mode.here) {
        toast('Location helper failed to load');
        return;
      }
      clearPlan();
      mode.here.locate();
    });
    q('[data-drop-btn]').addEventListener('click', function () {
      if (!mode.map) {
        toast('Map failed to load');
        return;
      }
      if (plan.armed) {
        plan.armed = false;
        updatePlanUi();
        return;
      }
      if (mode.here && mode.here.isActive()) mode.here.clear();
      fillPlanSelects();
      plan.armed = true;
      updatePlanUi();
    });
    q('[data-plan-clear]').addEventListener('click', clearPlan);
    q('[data-plan-day]').addEventListener('change', function (e) {
      plan.day = e.target.value;
      if (plan.active) updatePlanUi();
    });
    q('[data-plan-time]').addEventListener('change', function (e) {
      plan.at = +e.target.value;
      if (plan.active) updatePlanUi();
    });
    q('[data-plan-slider]').addEventListener('input', function (e) {
      var min = Math.round(Number(e.target.value));
      if (min < 5) min = 5;
      if (min > 30) min = 30;
      plan.minutes = min;
      if (plan.active) updatePlanUi();
    });
    q('[data-plan-list]').addEventListener('click', function () {
      if (plan.active) setView('list');
    });
    q('[data-here-clear]').addEventListener('click', function () { if (mode.here) mode.here.clear(); });
    q('[data-here-slider]').addEventListener('input', function (e) {
      if (mode.here) mode.here.setMinutes(e.target.value);
    });
    q('[data-search]').addEventListener('input', function () {
      renderPins();
      if (mode.view === 'list') renderList();
    });
    var chipsEl = q('[data-filter-chips]');
    if (chipsEl) {
      chipsEl.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-filter]');
        if (btn) setFilter(btn.getAttribute('data-filter'));
      });
    }
    q('[data-list]').addEventListener('click', function (e) {
      var card = e.target.closest('.place-card');
      if (!card || !mode.lastList) return;
      var p = mode.lastList[+card.getAttribute('data-idx')];
      if (p) openDetail(p);
    });
    q('[data-list-note]').addEventListener('click', function (e) {
      if (e.target.closest('[data-list-clear]') && mode.here) mode.here.clear();
    });

    mode.show = show;
    mode.renderList = renderList;
    mode.renderPins = renderPins;
    mode.setFilter = setFilter;
    return mode;
  }

  /* ---------- Happy hour page ---------- */

  var scheduleReturn = 'screen-home';
  var scheduleFocus = '';

  function openSchedule(returnTo, focusName) {
    scheduleReturn = returnTo || 'screen-home';
    scheduleFocus = focusName || '';
    $('schedule-search').value = '';
    nSel.value = '';
    $('filter-hh-now').checked = true;
    showScreen('screen-schedule');
    renderGrid();
    /* Land on the current time column (and the place you came from), not on 10 AM. */
    var wrap = document.querySelector('.grid-wrap');
    var col = document.querySelector('#grid th.time-header.selected-col');
    var lead = document.querySelector('#grid th.rest');
    var row = document.querySelector('#grid tr.focus-row');
    wrap.scrollLeft = col ? Math.max(0, col.offsetLeft - (lead ? lead.offsetWidth : 0) - 64) : 0;
    wrap.scrollTop = row ? Math.max(0, row.offsetTop - wrap.clientHeight / 2) : 0;
  }

  function buildTimeOptions(day, selected) {
    timeSel.innerHTML = '';
    var list = hhRestaurants.filter(function (r) { return r.schedule && r.schedule[day]; });
    var minT = Infinity;
    var maxT = -Infinity;
    list.forEach(function (r) {
      var s = r.schedule[day];
      minT = Math.min(minT, parseTime(s.start));
      maxT = Math.max(maxT, parseTime(s.end));
    });
    if (!isFinite(minT)) {
      minT = 16 * 60;
      maxT = 20 * 60;
    }
    minT = Math.floor(minT / 30) * 30;
    maxT = Math.ceil(maxT / 30) * 30;
    var matched = false;
    for (var t = minT; t <= maxT; t += 30) {
      var opt = document.createElement('option');
      opt.value = String(t);
      opt.textContent = fmtMinutes(t);
      if (t === selected) {
        opt.selected = true;
        matched = true;
      }
      timeSel.appendChild(opt);
    }
    if (!matched && selected != null && isFinite(selected)) {
      var extra = document.createElement('option');
      extra.value = String(selected);
      extra.textContent = fmtMinutes(selected);
      extra.selected = true;
      timeSel.insertBefore(extra, selected < minT ? timeSel.firstChild : null);
    }
  }

  function filteredForGrid(day) {
    var list = hhRestaurants.filter(function (r) { return r.schedule && r.schedule[day]; });
    if (nSel.value) list = list.filter(function (r) { return canonicalNeighborhood(r.neighborhood) === nSel.value; });
    var q = ($('schedule-search').value || '').trim().toLowerCase();
    if (q) {
      list = list.filter(function (r) {
        return (r.name + ' ' + (r.neighborhood || '') + ' ' + (r.address || '')).toLowerCase().indexOf(q) >= 0;
      });
    }
    return list;
  }

  function renderGrid() {
    var nowMode = $('filter-hh-now').checked;
    var selectedTime = nowMode ? getNowSlot() : +timeSel.value;
    if (nowMode) {
      daySel.value = getTodayDayName();
      buildTimeOptions(daySel.value, selectedTime);
    }
    var day = daySel.value;
    var filtered = filteredForGrid(day);
    filtered.sort(function (a, b) { return a.name.localeCompare(b.name); });
    var thead = document.querySelector('#grid thead');
    var tbody = document.querySelector('#grid tbody');
    if (!filtered.length) {
      thead.innerHTML = '';
      tbody.innerHTML = '';
      $('summary').textContent = 'No happy hours for these filters.';
      return;
    }
    var minT = Infinity;
    var maxT = -Infinity;
    filtered.forEach(function (r) {
      var s = r.schedule[day];
      minT = Math.min(minT, parseTime(s.start));
      maxT = Math.max(maxT, parseTime(s.end));
    });
    minT = Math.floor(minT / 30) * 30;
    maxT = Math.ceil(maxT / 30) * 30;
    var slots = [];
    for (var t = minT; t < maxT; t += 30) slots.push(t);
    var activeNow = filtered.filter(function (r) { return isActive(r, day, selectedTime); });
    var head = nowMode
      ? '<strong>' + activeNow.length + '</strong> with happy hour <strong>right now</strong>'
      : '<strong>' + activeNow.length + '</strong> active at <strong>' + fmtMinutes(selectedTime) + '</strong> on <strong>' + day + '</strong>';
    if (nSel.value) head += ' in <strong>' + escapeHtml(nSel.value) + '</strong>';
    $('summary').innerHTML = head +
      (activeNow.length ? ': ' + activeNow.map(function (r) {
        return '<button type="button" class="rest-link" data-key="' + escapeHtml(r.keys[0]) + '">' + escapeHtml(r.name) + '</button>';
      }).join(', ') : '');
    thead.innerHTML = '<tr><th class="rest">Place</th><th class="neigh">Neighborhood</th>' +
      slots.map(function (s) {
        var sel = s === selectedTime ? ' selected-col' : '';
        return '<th class="time-header' + sel + '" title="' + fmtMinutes(s) + '">' + fmtMinutesShort(s) + '</th>';
      }).join('') + '</tr>';
    tbody.innerHTML = filtered.map(function (r) {
      var cells = slots.map(function (s) {
        var active = isActive(r, day, s);
        var sel = s === selectedTime ? ' selected-col' : '';
        var cls = active ? (s === selectedTime ? 'active-now' : 'active') : 'inactive';
        return '<td class="slot ' + cls + sel + '"></td>';
      }).join('');
      return '<tr' + (scheduleFocus && r.name === scheduleFocus ? ' class="focus-row"' : '') +
        '><td class="rest"><button type="button" class="rest-link" data-key="' + escapeHtml(r.keys[0]) + '">' +
        escapeHtml(r.name) + '</button></td><td class="neigh">' + escapeHtml(canonicalNeighborhood(r.neighborhood)) +
        '</td>' + cells + '</tr>';
    }).join('');
  }

  function rebuildNeighborhoods() {
    var seen = {};
    hhRestaurants.forEach(function (p) {
      var n = canonicalNeighborhood(p.neighborhood);
      if (n) seen[n] = true;
    });
    nSel.innerHTML = '<option value="">All neighborhoods</option>';
    Object.keys(seen).sort().forEach(function (n) {
      var opt = document.createElement('option');
      opt.value = n;
      opt.textContent = n;
      nSel.appendChild(opt);
    });
  }

  function bootstrapCatalog() {
    hhRestaurants = allPlaces.filter(hasSchedule);
    rebuildNeighborhoods();
    DAY_NAMES.forEach(function (d) {
      var opt = document.createElement('option');
      opt.value = d;
      opt.textContent = d;
      daySel.appendChild(opt);
    });
    daySel.value = getTodayDayName();
    buildTimeOptions(daySel.value, getNowSlot());
  }

  /* ---------- Home: "I'm here", the pick-a-place carousel, shortcuts ---------- */

  /* Home is the map: drag a pin, set the time, then say what you want. */
  var homePlan = null;

  function homeLooks(p) {
    if (!homePlan || !homePlan.look) return false;
    if (homePlan.look === 'hh') return hhAt(p, homePlan.day, homePlan.at);
    if (homePlan.look === 'coffee') return !!(p.kinds && p.kinds.coffee);
    if (homePlan.look === 'drinks') return !!(p.kinds && p.kinds.drinks);
    if (homePlan.look === 'food') return !!(p.kinds && p.kinds.food);
    return false;
  }

  function homeWorth(p) {
    if (!homePlan) return false;
    if (homePlan.look === 'hh') return hhAt(p, homePlan.day, homePlan.at);
    return hhAt(p, homePlan.day, homePlan.at) || hoursStatusAt(p, homePlan.day, homePlan.at) === 'open';
  }

  function fillHomeSelects() {
    var dayEl = $('home-day');
    var timeEl = $('home-time');
    if (!dayEl || dayEl.options.length) return;
    DAY_NAMES.forEach(function (name) {
      var opt = document.createElement('option');
      opt.value = name;
      opt.textContent = DAY_SHORT[name] + (name === getTodayDayName() ? ' · today' : '');
      dayEl.appendChild(opt);
    });
    dayEl.value = homePlan.day;
    for (var t = 0; t < 24 * 60; t += 30) {
      var opt = document.createElement('option');
      opt.value = String(t);
      opt.textContent = fmtMinutes(t);
      timeEl.appendChild(opt);
    }
    timeEl.value = String(homePlan.at);
  }

  function homeIcon() {
    return L.divIcon({
      className: 'plan-pin-icon',
      html: '<div class="plan-pin" aria-hidden="true"></div>',
      iconSize: [28, 28],
      iconAnchor: [14, 26]
    });
  }

  function drawHomePin() {
    if (!homePlan || !homePlan.map) return;
    var latlng = [homePlan.lat, homePlan.lng];
    if (!homePlan.marker) {
      if (!homePlan.map.getPane('plan')) {
        homePlan.map.createPane('plan');
        homePlan.map.getPane('plan').style.zIndex = 680;
      }
      homePlan.marker = L.marker(latlng, {
        icon: homeIcon(),
        draggable: true,
        pane: 'plan',
        zIndexOffset: 1000,
        autoPan: true
      }).addTo(homePlan.map);
      homePlan.marker.on('dragend', function () {
        var ll = homePlan.marker.getLatLng();
        commitHomePin(ll.lat, ll.lng);
      });
    } else {
      homePlan.marker.setLatLng(latlng);
    }
    var radius = PhillyWalkMap.metersForWalkMinutes(homePlan.minutes);
    if (!homePlan.placed) {
      if (homePlan.circle) {
        homePlan.map.removeLayer(homePlan.circle);
        homePlan.circle = null;
      }
      return;
    }
    if (!homePlan.circle) {
      homePlan.circle = L.circle(latlng, {
        radius: radius,
        color: '#0f766e',
        weight: 2,
        opacity: 0.9,
        fillColor: '#14b8a6',
        fillOpacity: 0.12,
        interactive: false
      }).addTo(homePlan.map);
    } else {
      homePlan.circle.setLatLng(latlng);
      homePlan.circle.setRadius(radius);
    }
  }

  var HOME_RADIUS_STEPS = [5, 10, 15, 20, 25];

  function updateHomeRadiusUi() {
    if (!homePlan) return;
    var label = $('home-radius-label');
    if (label) label.textContent = homePlan.minutes + ' min walk';
    var down = $('home-radius-down');
    var up = $('home-radius-up');
    if (down) down.disabled = homePlan.minutes <= HOME_RADIUS_STEPS[0];
    if (up) up.disabled = homePlan.minutes >= HOME_RADIUS_STEPS[HOME_RADIUS_STEPS.length - 1];
  }

  function stepHomeRadius(dir) {
    if (!homePlan || !homePlan.placed) return;
    var i = 0;
    HOME_RADIUS_STEPS.forEach(function (n, idx) { if (n <= homePlan.minutes) i = idx; });
    var next = HOME_RADIUS_STEPS[Math.max(0, Math.min(HOME_RADIUS_STEPS.length - 1, i + dir))];
    if (next === homePlan.minutes) return;
    homePlan.minutes = next;
    homePlan.radiusSet = true;
    updateHomeRadiusUi();
    drawHomePin();
    if (homePlan.look) renderHomeOptions();
  }

  function renderHomeOptions() {
    var box = $('home-options');
    if (!box || !homePlan || !homePlan.placed || !homePlan.look) {
      if (box) { box.hidden = true; box.innerHTML = ''; }
      if (homePlan && homePlan.layer) homePlan.layer.clearLayers();
      return;
    }
    var pool = eatPlaces().filter(function (p) { return hasCoords(p) && homeLooks(p); });
    var minutes = homePlan.radiusSet ? homePlan.minutes : 15;
    var rows = [];
    var tries = homePlan.radiusSet ? [homePlan.minutes] : [15, 25];
    tries.forEach(function (mins) {
      if (!homePlan.radiusSet && rows.length >= 4) return;
      minutes = mins;
      rows = pool.filter(function (p) {
        if (!homeWorth(p)) return false;
        var meters = PhillyWalkMap.haversineMeters(homePlan.lat, homePlan.lng, p.lat, p.lng);
        return meters <= PhillyWalkMap.metersForWalkMinutes(mins);
      });
    });
    homePlan.minutes = minutes;
    updateHomeRadiusUi();
    rows.forEach(function (p) {
      p._walk = walkMinutesTo({ active: true, lat: homePlan.lat, lng: homePlan.lng }, p);
    });
    rows.sort(function (a, b) { return a._walk - b._walk || a.name.localeCompare(b.name); });
    rows = rows.slice(0, 8);
    homePlan.rows = rows;
    drawHomePin();
    if (!homePlan.layer) homePlan.layer = L.layerGroup().addTo(homePlan.map);
    homePlan.layer.clearLayers();
    rows.forEach(function (p) {
      var pin = addPlacePin([p.lat, p.lng], {
        place: p,
        fillColor: planPinColor(p, homePlan.day, homePlan.at),
        onClick: function () { openDetail(p); }
      });
      if (pin) homePlan.layer.addLayer(pin);
    });
    box.hidden = false;
    if (!rows.length) {
      box.innerHTML = '<p class="home-empty">Nothing open in a ' + minutes + ' min walk. Try another time.</p>';
      return;
    }
    box.innerHTML = rows.map(function (p, i) {
      var status = planStatus(p, homePlan.day, homePlan.at);
      return '<button type="button" class="home-option" data-home-idx="' + i + '">' +
        '<span class="name">' + escapeHtml(p.name) + '</span>' +
        '<span class="meta">' + escapeHtml(status) + ' · ' + p._walk + ' min</span></button>';
    }).join('');
  }

  function commitHomePin(lat, lng) {
    homePlan.lat = lat;
    homePlan.lng = lng;
    homePlan.placed = true;
    drawHomePin();
    $('home-lead').hidden = true;
    $('home-ask').hidden = false;
    $('home-radius').hidden = false;
    $('home-reset').hidden = false;
    updateHomeRadiusUi();
    if (homePlan.map) homePlan.map.panTo([lat, lng]);
    if (homePlan.look) renderHomeOptions();
  }

  function resetHomePin() {
    if (!homePlan) return;
    homePlan.lat = PhillyWalkMap.center.lat;
    homePlan.lng = PhillyWalkMap.center.lng;
    homePlan.placed = false;
    homePlan.look = '';
    homePlan.radiusSet = false;
    homePlan.minutes = 15;
    homePlan.rows = [];
    document.querySelectorAll('#home-asks [data-look]').forEach(function (b) {
      b.classList.remove('on');
      b.setAttribute('aria-pressed', 'false');
    });
    $('home-lead').hidden = false;
    $('home-ask').hidden = true;
    $('home-radius').hidden = true;
    $('home-reset').hidden = true;
    var box = $('home-options');
    if (box) { box.hidden = true; box.innerHTML = ''; }
    if (homePlan.layer) homePlan.layer.clearLayers();
    drawHomePin();
    updateHomeRadiusUi();
    if (homePlan.map) homePlan.map.setView([homePlan.lat, homePlan.lng], 14);
  }

  function setHomeLook(name) {
    homePlan.look = name;
    document.querySelectorAll('#home-asks [data-look]').forEach(function (b) {
      var on = b.getAttribute('data-look') === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderHomeOptions();
    if (homePlan.map && homePlan.placed) {
      homePlan.map.setView([homePlan.lat, homePlan.lng], 15);
    }
  }

  function ensureHomeMap() {
    if (homePlan && homePlan.map) return;
    if (typeof L === 'undefined' || typeof PhillyWalkMap === 'undefined') return;
    homePlan = {
      map: null,
      layer: null,
      marker: null,
      circle: null,
      placed: false,
      look: '',
      lat: PhillyWalkMap.center.lat,
      lng: PhillyWalkMap.center.lng,
      day: getTodayDayName(),
      at: getNowSlot(),
      minutes: 15,
      radiusSet: false,
      rows: []
    };
    fillHomeSelects();
    homePlan.map = L.map('map-home', {
      zoomControl: false,
      attributionControl: true,
      minZoom: PhillyWalkMap.minZoom,
      maxZoom: 19,
      maxBounds: PhillyWalkMap.panLatLngBounds(),
      maxBoundsViscosity: PhillyWalkMap.maxBoundsViscosity
    }).setView([homePlan.lat, homePlan.lng], 14);
    PhillyWalkMap.addTiles(homePlan.map);
    PhillyWalkMap.applyLimits(homePlan.map);
    PhillyWalkMap.ensurePinPane(homePlan.map);
    PhillyWalkMap.bindZoomLabels(homePlan.map);
    L.control.zoom({ position: 'topright' }).addTo(homePlan.map);
    drawHomePin();
  }

  var homeSel = { open: true }; /* composable: open/hhnow + types + near/been/unseen */
  var homeHoods = {};
  var homeFix = null;
  var homeRows = [];
  var homeQuick = {};
  var homeView = 'maplist';
  var homeSliderIdx = 0;
  var homeListAll = [];
  var homeMapList = [];
  var homeSlideMode = 'all';
  var homeMapMode = false; /* v73: list = places visible on map, nearest anchor first */
  var homeMapStale = false;
  var homeTopKey = ''; /* v75: pin-clicked place sits at top, KEEPS its number */
  var homeNumByKey = {}; /* stable numbers from base order, never renumbered by pin press */
  function homeNum(p,i){ var n=homeNumByKey[personalKey(p)]; return n==null?(i+1):n; }
  var homeSelectedKey = '';
  var homeIntent = 'now';
  var homeListTab = 'all'; /* all | coffee | hh (open now + starting within 2h) */
  var homePanGuard = false;
  /* v76 guided rail + saved searches */
  var guideStep = 'now';
  var dirScope = 'all'; /* v78 name directory scope: all | map */
  var arrangeByHood = false; /* v78 arrange-by-neighborhood list in picker */
  var areaHoodMap = null, areaHoodLayer = null;
  var guidePinArmed = false;
  var SAVED_SEARCH_KEY = 'coffee-drinks-saved-searches-v1';
  var savedSearchUndo = null;
  function loadSavedSearches() {
    try { var v = JSON.parse(localStorage.getItem(SAVED_SEARCH_KEY) || '[]'); return Array.isArray(v) ? v.filter(function (x) { return x && typeof x.name === 'string'; }) : []; }
    catch (e) { return []; }
  }
  function storeSavedSearches(list) {
    try { localStorage.setItem(SAVED_SEARCH_KEY, JSON.stringify(list)); } catch (e) { toast('Could not save on this phone'); }
  }
  function savedSearchAutoName() {
    var parts = [];
    if (homeListTab === 'hh' || homeSel.hhnow) parts.push('Happy hours now');
    else if (homeListTab === 'coffee' || homeSel.coffee) parts.push('Coffee open now');
    else if (homeSel.open) parts.push('Open now');
    else if (homeSel.drinks) parts.push('Drinks');
    else if (homeSel.food) parts.push('Food');
    else parts.push('Places');
    if (homeSel.near) parts.push('near me');
    var hoods = Object.keys(homeHoods).filter(function (k) { return homeHoods[k]; });
    if (hoods.length) parts.push('in ' + hoods.join(' and '));
    var q = (($('home-search-all') && $('home-search-all').value) || '').trim();
    if (q) parts.push('matching “' + q + '”');
    return parts.join(' ');
  }
  function currentSavedSearch(name) {
    return {
      id: 's' + Date.now().toString(36),
      name: name || savedSearchAutoName(),
      sel: Object.assign({}, homeSel),
      hoods: Object.keys(homeHoods).filter(function (k) { return homeHoods[k]; }),
      quick: Object.assign({}, homeQuick),
      tab: homeListTab,
      searchAll: ($('home-search-all') && $('home-search-all').value) || '',
      searchMap: ($('home-search-map') && $('home-search-map').value) || '',
      pin: homeFix ? { lat: homeFix.lat, lng: homeFix.lng } : null,
      mapMode: !!homeMapMode
    };
  }
  function syncHomeQuick() {
    document.querySelectorAll('#home-quick [data-quick]').forEach(function (b) {
      var on = !!homeQuick[b.getAttribute('data-quick')];
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function syncHomeTabs() {
    document.querySelectorAll('[data-home-tab]').forEach(function (x) {
      var on = x.getAttribute('data-home-tab') === homeListTab;
      x.classList.toggle('active', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function placeHomePin(lat, lng, label) {
    homeFix = { lat: lat, lng: lng };
    if (homeScrollMap && typeof L !== 'undefined') {
      if (!homeMe.marker) {
        homeMe.marker = L.circleMarker([lat, lng], { radius: 9, color: '#1d4ed8', weight: 3, fillColor: '#60a5fa', fillOpacity: 1 }).addTo(homeScrollMap);
      } else homeMe.marker.setLatLng([lat, lng]);
      if (homeMe.marker.bringToFront) homeMe.marker.bringToFront();
    }
    var st = $('guide-pin-status');
    if (st) st.textContent = (label || 'Pin dropped') + ' — list sorts by walk from here. Refresh to map orders by distance to the pin.';
    renderHomeList();
  }
  function applySavedSearch(item) {
    if (!item) return;
    homeSel = Object.assign({}, item.sel || {});
    homeHoods = {}; (item.hoods || []).forEach(function (h) { homeHoods[h] = true; });
    homeQuick = Object.assign({}, item.quick || {});
    homeListTab = item.tab || 'all';
    homeMapMode = !!item.mapMode; homeMapStale = false; homeTopKey = ''; homeSliderIdx = 0;
    if ($('home-search-all')) $('home-search-all').value = item.searchAll || '';
    if ($('home-search-map')) $('home-search-map').value = item.searchMap || '';
    homeHoodsBuiltFor = ''; buildHomeHoods(); syncHomeChips(); syncHomeQuick(); syncHomeTabs();
    if (item.pin && isFinite(item.pin.lat) && isFinite(item.pin.lng)) placeHomePin(item.pin.lat, item.pin.lng, 'Saved pin');
    else renderHomeList();
    toast('Applied: ' + item.name);
    if ($('home-bento')) $('home-bento').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function renderSavedSearches() {
    var box = $('saved-searches'); if (!box) return;
    var list = loadSavedSearches();
    var html = list.length ? list.map(function (item, i) {
      return '<div class="saved-search"><button type="button" class="saved-apply" data-saved-apply="' + i + '">★ ' + escapeHtml(item.name) + '</button>' +
        '<button type="button" class="saved-del" data-saved-del="' + i + '" aria-label="Delete saved search ' + escapeHtml(item.name) + '">×</button></div>';
    }).join('') : '<p class="saved-empty">None yet — set up a search, name it below, save it.</p>';
    if (savedSearchUndo) html += '<div class="saved-search"><button type="button" class="saved-apply" data-saved-undo="1">↩ Undo delete: ' + escapeHtml(savedSearchUndo.item.name) + '</button></div>';
    box.innerHTML = html;
    var nameInput = $('saved-search-name');
    if (nameInput && !nameInput.value) nameInput.placeholder = savedSearchAutoName();
  }
  function setGuideStep(step) {
    guideStep = step;
    document.querySelectorAll('[data-guide-step]').forEach(function (b) {
      var on = b.getAttribute('data-guide-step') === step;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-guide-panel]').forEach(function (panel) {
      panel.hidden = panel.getAttribute('data-guide-panel') !== step;
    });
    if (step === 'saved') renderSavedSearches();
    if (step === 'name') renderNameDirectory();
    if (step === 'area') initAreaHoodPicker();
    if (step === 'name') { var inp = $('home-search-all'); if (inp) setTimeout(function () { inp.focus(); }, 60); }
  }
  function homeSliderList(){ return homeSlideMode === 'map' ? homeMapList : homeListAll; }

  function syncHomeChips() {
    document.querySelectorAll('#home-filters [data-home-filter]').forEach(function (b) {
      var on = !!homeSel[b.getAttribute('data-home-filter')];
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  var homeHoodsBuiltFor = '';
  function buildHomeHoods() {
    var box = $('home-hoods');
    if (!box) return;
    var favs = (typeof hoodFavs === 'function') ? hoodFavs() : [];
    var sig = allPlaces.length + ':' + ((typeof hoodPolys !== 'undefined' && hoodPolys.length) || 0) + ':' +
      Object.keys(homeHoods).filter(function (k) { return homeHoods[k]; }).sort().join(',') + ':' + favs.join(',');
    if (homeHoodsBuiltFor === sig && box.innerHTML) return;
    homeHoodsBuiltFor = sig;
    var counts = hoodMembershipCounts(allPlaces);
    /* v78: evenly spaced columns (equal-width grid), stable A-Z so names
       don't jump; selection + favorite star show in place. */
    box.innerHTML = Object.keys(counts).sort(function (a, b) { return a.localeCompare(b); }).map(function (h) {
      var on = !!homeHoods[h], fav = favs.indexOf(h) >= 0;
      return '<div class="hood-col-row' + (on ? ' is-on' : '') + '">' +
        '<button type="button" class="hood-col-main" data-home-hood="' + escapeHtml(h) + '" aria-pressed="' + on + '">' +
        '<span class="hood-row-check" aria-hidden="true">' + (on ? '✓' : '') + '</span>' +
        '<span class="hood-row-name">' + escapeHtml(h) + '</span>' +
        '<span class="hood-row-count">' + counts[h] + '</span></button>' +
        '<button type="button" class="hood-row-fav' + (fav ? ' on' : '') + '" data-hood-fav="' + escapeHtml(h) + '" aria-pressed="' + fav + '" aria-label="Favorite ' + escapeHtml(h) + '">' + (fav ? '★' : '☆') + '</button></div>';
    }).join('') || '<p class="empty-state">Loading neighborhoods…</p>';
    var sel = $('area-sel');
    if (sel) { var a = Object.keys(homeHoods).filter(function (k) { return homeHoods[k]; }); sel.textContent = a.length ? a.join(' · ') : ''; }
  }
  /* v78 pure helpers (tested on real catalog) */
  function directoryMatches(places, query) {
    var q = String(query || '').trim().toLowerCase();
    return places.filter(function (p) { return !q || p.name.toLowerCase().indexOf(q) >= 0; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
  }
  function arrangePlacesByHood(places, hoods) {
    /* every place physically in each picked hood, A-Z; no open/date filter */
    return hoods.slice().sort().map(function (hood) {
      return { hood: hood, places: places.filter(function (p) { return placeInHood(p, hood); })
        .sort(function (a, b) { return a.name.localeCompare(b.name); }) };
    });
  }
  function dirRowHtml(p) {
    var fav = isMarked(p, 'fav');
    var meta = [canonicalNeighborhood(p.neighborhood), cuisineLabel(p)].filter(Boolean).join(' · ');
    return '<button type="button" class="dir-row' + (fav ? ' is-fav' : '') + '" data-dir-key="' + escapeHtml(personalKey(p)) + '">' +
      '<span class="dir-star" aria-hidden="true">' + (fav ? '★' : '') + '</span>' +
      '<span class="dir-name">' + escapeHtml(p.name) + '</span>' +
      '<span class="dir-meta">' + escapeHtml(meta) + '</span></button>';
  }
  function renderNameDirectory() {
    var box = $('name-directory'); if (!box) return;
    var q = dirScope === 'map'
      ? (($('home-search-map') && $('home-search-map').value) || '')
      : (($('home-search-all') && $('home-search-all').value) || '');
    var pool = searchPlaces();
    if (dirScope === 'map') pool = pool.filter(onHomeMap);
    var rows = directoryMatches(pool, q);
    if ($('dir-count')) $('dir-count').textContent = rows.length + (dirScope === 'map' ? ' on map' : ' places');
    box.innerHTML = rows.length ? rows.slice(0, 300).map(dirRowHtml).join('') +
      (rows.length > 300 ? '<p class="empty-state">Showing 300 of ' + rows.length + ' — keep typing.</p>' : '')
      : '<p class="empty-state">No place matches “' + escapeHtml(q.trim()) + '”.</p>';
  }
  function renderArrangeLists() {
    var hoods = Object.keys(homeHoods).filter(function (k) { return homeHoods[k]; });
    document.querySelectorAll('[data-arrange-toggle]').forEach(function (b) {
      b.classList.toggle('on', arrangeByHood);
      b.setAttribute('aria-pressed', arrangeByHood ? 'true' : 'false');
      b.textContent = 'Arrange by neighborhood' + (arrangeByHood && hoods.length ? ' · ' + hoods.join(' · ') : '');
    });
    document.querySelectorAll('[data-arrange-list]').forEach(function (box) {
      /* only once a neighborhood is selected */
      if (!arrangeByHood || !hoods.length) { box.hidden = true; box.innerHTML = ''; return; }
      box.hidden = false;
      box.innerHTML = arrangePlacesByHood(allPlaces, hoods).map(function (g) {
        return '<p class="arrange-hood-head">' + escapeHtml(g.hood) + ' · ' + g.places.length + ' places</p>' +
          (g.places.length ? g.places.map(dirRowHtml).join('') : '<p class="empty-state">No places in ' + escapeHtml(g.hood) + '.</p>');
      }).join('');
    });
  }
  function openDirectoryPlace(p) {
    if (!p) return;
    if ($('hood-picker') && !$('hood-picker').hidden) closeHoodPicker();
    if (homeRows.indexOf(p) >= 0) {
      selectHomePlace(p, { pan: true });
      if ($('home-bento')) $('home-bento').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else openDetail(p);
  }
  function drawAreaHoodOutlines() {
    if (!areaHoodMap || typeof L === 'undefined') return;
    if (areaHoodLayer) { areaHoodMap.removeLayer(areaHoodLayer); areaHoodLayer = null; }
    areaHoodLayer = L.layerGroup().addTo(areaHoodMap);
    hoodPolys.forEach(function (h) {
      var layer = L.polygon(h.ring, hoodOutlineStyle(!!homeHoods[h.name]));
      layer.bindTooltip(h.name, { sticky: true });
      layer.on('click', function () { toggleHomeHood(h.name, false); });
      layer.addTo(areaHoodLayer);
    });
  }
  function initAreaHoodPicker() {
    buildHomeHoods(); renderArrangeLists();
    loadHoodPolys().then(function () {
      buildHomeHoods(); renderArrangeLists();
      if (typeof L === 'undefined' || !$('area-hood-map')) return;
      if (!areaHoodMap) {
        areaHoodMap = L.map($('area-hood-map'), { zoomControl: true, attributionControl: true, minZoom: 11, maxZoom: 17, touchZoom: true, scrollWheelZoom: true });
        if (typeof PhillyWalkMap !== 'undefined' && PhillyWalkMap.addTiles) PhillyWalkMap.addTiles(areaHoodMap);
        else L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(areaHoodMap);
        areaHoodMap.setView([39.95, -75.16], 12);
      }
      drawAreaHoodOutlines();
      setTimeout(function () { if (areaHoodMap) areaHoodMap.invalidateSize(); }, 60);
    });
  }
  function homeMapBounds() {
    try { return homeScrollMap ? homeScrollMap.getBounds() : null; } catch (e) { return null; }
  }
  function onHomeMap(p) {
    var b = homeMapBounds();
    if (!b || !hasCoords(p)) return false;
    return b.contains([p.lat, p.lng]);
  }
  function homeMapAnchor() {
    /* the pin = dropped location pin; no pin -> center of the map view */
    if (homeMe && homeMe.marker && homeFix) return { lat: homeFix.lat, lng: homeFix.lng, pin: true };
    try { var c = homeScrollMap && homeScrollMap.getCenter(); if (c) return { lat: c.lat, lng: c.lng, pin: false }; } catch (e) {}
    return null;
  }
  function sortByMapDistance(rows) {
    var a = homeMapAnchor(); if (!a) return rows.slice();
    return rows.slice().sort(function (x, y) {
      var dx = hasCoords(x) ? PhillyWalkMap.haversineMeters(a.lat, a.lng, x.lat, x.lng) : 1e12;
      var dy = hasCoords(y) ? PhillyWalkMap.haversineMeters(a.lat, a.lng, y.lat, y.lng) : 1e12;
      return dx - dy || x.name.localeCompare(y.name);
    });
  }
  function syncHomeSlideBtns() {
    if ($('home-slide-map')) { $('home-slide-map').textContent = 'Slide map ' + homeMapList.length; $('home-slide-map').disabled = !homeMapList.length; }
    if ($('home-slide-all')) { $('home-slide-all').textContent = 'Slide all ' + homeListAll.length; $('home-slide-all').disabled = !homeListAll.length; }
    var u = $('home-update-map');
    if (u) { u.textContent = homeMapStale ? 'Refresh to map •' : 'Refresh to map'; u.classList.toggle('on', homeMapMode); u.setAttribute('aria-pressed', homeMapMode ? 'true' : 'false'); }
  }

  function bentoHoursToday(p){
    var h=p.hours&&p.hours[getTodayDayName()];
    if(h&&h.open&&h.close) return 'Today '+h.open+' – '+h.close;
    return hasAnyHours(p.hours)?'Closed today':'Hours not listed';
  }
  function renderBentoDetail(p){
    var box=$('bento-detail'); if(!box) return;
    if(!p){ box.innerHTML='<p class="empty-state">Nothing matches — loosen a filter.</p>'; if($('bento-count'))$('bento-count').textContent=''; return; }
    var idx=homeRows.indexOf(p);
    if($('bento-count')) $('bento-count').textContent=idx>=0?('#'+homeNum(p,idx)+' of '+homeRows.length):'';
    var status=hhNow(p)?'<span class="bento-status hh">Happy hour now</span>':(hoursOpenStatus(p)==='open'?'<span class="bento-status">Open now</span>':(hoursOpenStatus(p)==='closed'?'<span class="bento-status closed">Closed</span>':''));
    var meta=[cuisineLabel(p),canonicalNeighborhood(p.neighborhood),p._walk?p._walk+' min walk':'',bentoHoursToday(p)].filter(Boolean).join(' · ');
    box.innerHTML=status+'<h2>'+escapeHtml(p.name)+'</h2><p class="bento-meta">'+escapeHtml(meta)+'</p>'+
      (p.address?'<p class="bento-meta">'+escapeHtml(p.address)+'</p>':'')+
      (snippet(p,220)?'<p class="bento-desc">'+escapeHtml(snippet(p,220))+'</p>':'')+
      (hasSchedule(p)?'<div class="hh-card">'+hhCardHtml(p)+'</div>':'')+
      '<div class="detail-links">'+placeLinksHtml(p)+socialLinksHtml(p)+'</div>'+
      '<div class="bento-actions"><button type="button" data-bento-mark="fav" class="'+(isMarked(p,'fav')?'on':'')+'" aria-pressed="'+isMarked(p,'fav')+'">Favorite</button>'+
      '<button type="button" data-bento-mark="want" class="'+(isMarked(p,'want')?'on':'')+'" aria-pressed="'+isMarked(p,'want')+'">Want to try</button>'+
      '<button type="button" data-bento-full="1">All details</button></div>';
  }
  function moveHomeTop(rows){
    if(!homeTopKey) return rows;
    var i=rows.findIndex(function(p){return personalKey(p)===homeTopKey;});
    if(i<=0) return rows;
    var out=rows.slice(); out.unshift(out.splice(i,1)[0]); return out;
  }
  function selectHomePlace(place,opts){
    if(!place) return;
    homeSelectedKey=personalKey(place);
    if(opts&&opts.top){ homeTopKey=homeSelectedKey; renderHomeList(); return; }
    document.querySelectorAll('#home-list [data-home-idx]').forEach(function(el){
      var on=homeRows[+el.getAttribute('data-home-idx')]===place;
      el.classList.toggle('is-selected',on); el.setAttribute('aria-current',on?'true':'false');
    });
    renderBentoDetail(place);
    drawHomeScrollMap(homeRows);
    if(opts&&opts.pan&&homeScrollMap&&hasCoords(place)){
      homePanGuard=true;
      homeScrollMap.panTo([place.lat,place.lng]);
      setTimeout(function(){homePanGuard=false; if(homeScrollMap)homeScrollMap._lastSearchBounds=homeMapBounds()?homeMapBounds().toBBoxString():'';},350);
    }
  }
  var hoodPolysRequested = false;
  function ensureHoodPolysForHome() {
    if (hoodPolysRequested) return;
    hoodPolysRequested = true;
    loadHoodPolys().then(function () {
      if (!hoodPolys.length) return;
      homeHoodsBuiltFor = ''; buildHomeHoods();
      if (Object.keys(homeHoods).some(function (k) { return homeHoods[k]; })) renderHomeList();
    });
  }
  function renderHomeList() {
    ensureHoodPolysForHome();
    var mapSearch = (($('home-search-map') && $('home-search-map').value) || '').trim().toLowerCase();
    var allSearch = (($('home-search-all') && $('home-search-all').value) || '').trim().toLowerCase();
    var searchMode = allSearch ? 'all' : (mapSearch ? 'map' : '');
    var search = allSearch || mapSearch;
    var homeScreen = $('screen-home');
    if (homeScreen) {
      homeScreen.classList.toggle('is-searching', searchMode === 'all');
      homeScreen.classList.toggle('is-map-searching', searchMode === 'map');
    }
    var list = (searchMode === 'all' ? searchPlaces() : allPlaces).filter(function (p) {
      if (searchMode === 'all') return matchesPlaceSearch(p, search);
      if (!hasCoords(p)) return false;
      if (searchMode === 'map' && !matchesPlaceSearch(p, search)) return false;
      if (searchMode === 'map' && homeMapBounds() && !onHomeMap(p)) return false;
      var types = ['coffee','food','drinks'].filter(function(k){return homeSel[k];});
      if (types.length && !types.some(function(k){return p.kinds && p.kinds[k];})) return false;
      var hoods = Object.keys(homeHoods).filter(function(k){return homeHoods[k];});
      if (hoods.length && !placeInAnyHood(p, hoods)) return false;
      if (homeSel.near) {
        if (!homeFix || !hasCoords(p)) return false;
        if (PhillyWalkMap.haversineMeters(homeFix.lat, homeFix.lng, p.lat, p.lng) > 20 * PhillyWalkMap.WALK_M_PER_MIN) return false;
      }
      if (homeSel.been && !hasBeen(p)) return false;
      if (homeSel.unseen && hasBeen(p)) return false;
      if (homeSel.hhnow && !hhNow(p)) return false;
      if (homeSel.open && !(hoursOpenStatus(p) === 'open' || hhNow(p))) return false;
      return true;
    }).filter(function (p) {
      if (searchMode === 'all') return true;
      var on = Object.keys(homeQuick).filter(function (k) { return homeQuick[k]; });
      if (!on.length) return true;
      var tags = quickTags(p);
      return on.every(function (k) { return tags[k]; });
    });
    list.forEach(function (p) {
      if (homeFix && hasCoords(p)) {
        p._walk = Math.max(1, Math.round(PhillyWalkMap.haversineMeters(homeFix.lat, homeFix.lng, p.lat, p.lng) / PhillyWalkMap.WALK_M_PER_MIN));
      } else {
        delete p._walk;
      }
    });
    list.sort(function (a, b) {
      if (search) {
        var pendingRank = (isUnconfirmedPlace(a) ? 1 : 0) - (isUnconfirmedPlace(b) ? 1 : 0);
        if (pendingRank) return pendingRank;
      }
      if (homeFix) {
        var aw = a._walk == null ? 1e9 : a._walk;
        var bw = b._walk == null ? 1e9 : b._walk;
        return aw - bw || a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
    if (homeListTab !== 'all' && searchMode !== 'all') {
      var hoodSel = Object.keys(homeHoods).filter(function (k) { return homeHoods[k]; });
      list = allPlaces.filter(function (p) {
        if (!hasCoords(p)) return false;
        if (hoodSel.length && !placeInAnyHood(p, hoodSel)) return false;
        if (homeListTab === 'coffee') return !!(p.kinds && p.kinds.coffee) && (hoursOpenStatus(p) === 'open' || hhNow(p));
        return hhNow(p) || hhStartsIn(p) != null;
      });
      list.forEach(function (p) {
        if (homeFix) p._walk = Math.max(1, Math.round(PhillyWalkMap.haversineMeters(homeFix.lat, homeFix.lng, p.lat, p.lng) / PhillyWalkMap.WALK_M_PER_MIN));
        else delete p._walk;
      });
      list.sort(function (a, b) {
        if (homeListTab === 'hh') {
          var an = hhNow(a) ? 0 : 1, bn = hhNow(b) ? 0 : 1;
          if (an !== bn) return an - bn;
          var as = hhStartsIn(a) || 0, bs = hhStartsIn(b) || 0;
          if (as !== bs) return as - bs;
        }
        var aw = a._walk == null ? 1e9 : a._walk, bw = b._walk == null ? 1e9 : b._walk;
        return aw - bw || a.name.localeCompare(b.name);
      });
    }
    var labels = {
      open: 'Open now',
      hhnow: 'Happy hour now',
      near: 'Within a 20 min walk',
      coffee: 'Coffee',
      food: 'Food',
      drinks: 'Drinks',
      all: 'All places',
      been: 'Been there',
      unseen: 'Not yet'
    };
    var selNames = Object.keys(labels).filter(function(k){return homeSel[k];}).map(function(k){return labels[k];});
    var hoodNames = Object.keys(homeHoods).filter(function(k){return homeHoods[k];});
    var quickLabels = { brunch: 'Brunch', savory: 'Savory', sweet: 'Sweet', sitdown: 'Sit down', takeout: 'Take out' };
    selNames = selNames.concat(Object.keys(quickLabels).filter(function(k){return homeQuick[k];}).map(function(k){return quickLabels[k];}));
    if ($('home-sub')) $('home-sub').textContent = (searchMode === 'all' ? 'Search all places' : (searchMode === 'map' ? "On map" + (selNames.concat(hoodNames).length ? ' · ' + selNames.concat(hoodNames).join(' · ') : '') : (selNames.concat(hoodNames).join(' · ') || 'All places'))) + ' · ' + list.length;
    if ($('home-filters-summary')) $('home-filters-summary').textContent = (selNames.concat(hoodNames).join(' · ') || 'All places') + ' · ' + list.length;
    var mapBase = sortByMapDistance(list.filter(onHomeMap));
    /* v75: numbers from base order (refreshed map set renumbers 1..N; pin press does not) */
    homeNumByKey = {};
    ((homeMapMode && searchMode !== 'all') ? mapBase : list).forEach(function(p,i){ homeNumByKey[personalKey(p)] = i + 1; });
    homeListAll = moveHomeTop(list);
    homeMapList = moveHomeTop(mapBase);
    list = (homeMapMode && searchMode !== 'all') ? homeMapList : homeListAll;
    syncHomeSlideBtns();
    buildHomeHoods();
    if (guideStep === 'name') renderNameDirectory();
    if (guideStep === 'area') renderArrangeLists();
    var shown = list.slice(0, 60);
    var lead = $('home-lead');
    if (lead) {
      if (searchMode === 'map') lead.textContent = "On this part of the map, matching your filters. Pan or zoom to change it.";
      else if (searchMode === 'all') lead.textContent = 'Every place, filters ignored.';
      else if (homeSel.near && !homeFix) lead.textContent = 'Finding you…';
      else if (list.length > shown.length) lead.textContent = 'Showing ' + shown.length + ' of ' + list.length + '. Search to narrow.';
      else if (homeSel.hhnow) lead.textContent = 'Happy hour running right now.' + (homeFix ? ' Sorted by walk.' : '');
      else if (homeSel.open) lead.textContent = 'Open right now.' + (homeFix ? ' Sorted by walk.' : ' Near me sorts by walk.');
      else if (homeSel.near) lead.textContent = 'Places inside a 20 minute walk.';
      else if (homeSel.been) lead.textContent = 'Places you marked as been there.';
      else if (homeSel.unseen) lead.textContent = 'Places you have not marked yet.';
      else lead.textContent = '';
    }
    if (lead && homeListTab === 'coffee') lead.textContent = 'Coffee open now' + (homeFix ? ', sorted by walk.' : '.');
    if (lead && homeListTab === 'hh') lead.textContent = 'Happy hour open now, plus starting within 2 hours.';
    if (lead && homeMapMode && searchMode !== 'all') { var anch = homeMapAnchor(); lead.textContent = 'In view on the map · nearest ' + (anch && anch.pin ? 'your pin' : 'map center') + ' first.'; }
    homeRows = shown;
    var selPlace=shown.filter(function(p){return personalKey(p)===homeSelectedKey;})[0]||shown[0]||null;
    if(selPlace) homeSelectedKey=personalKey(selPlace);
    if (homeView === 'slider') renderHomeSlider();
    var box = $('home-list');
    if (!box) return;
    drawHomeScrollMap(shown);
    homeMapList = moveHomeTop(sortByMapDistance(homeListAll.filter(onHomeMap)));
    if (homeMapMode && searchMode !== 'all') { /* pins drawn from shown; keep list in sync */ }
    syncHomeSlideBtns();
    if (!shown.length) {
      renderBentoDetail(null);
      box.innerHTML = '<p class="empty-state">' +
        (searchMode === 'map' ? 'Nothing on this part of the map matches — pan/zoom, or search all places.' : (searchMode === 'all' ? 'No places match that search.' : (homeSel.near && !homeFix ? 'Allow location to see a 20 minute walk.' : 'Nothing in this list.'))) +
        '</p>';
      return;
    }
    box.innerHTML = shown.map(function (p, i) {
      var meta = [];
      if (homeFix && p._walk) meta.push(p._walk + ' min walk');
      if (hhNow(p)) meta.push('HH now' + (hhToday(p) ? ' til ' + fmtClock(parseTime(hhToday(p).end)) : ''));
      else if (hhStartsIn(p) != null) meta.push('HH ' + fmtClock(parseTime(hhToday(p).start)) + ' · in ' + hhStartsIn(p) + 'm');
      /* open/closed is the dot, no text */
      if (cuisineLabel(p)) meta.push(menuEmoji(p) + ' ' + cuisineLabel(p));
      var hood = canonicalNeighborhood(p.neighborhood);
      if (hood) meta.push(hood);
      var color = hhNow(p) ? COLOR_HH_NOW : pinColorByHours(p);
      var unconfirmed = isUnconfirmedPlace(p);
      return '<button type="button" class="place-card home-row' + (unconfirmed ? ' is-unconfirmed' : '') + (personalKey(p)===homeSelectedKey?' is-selected':'') + '" data-home-idx="' + i + '" aria-current="'+(personalKey(p)===homeSelectedKey)+'">' +
        '<span class="home-num">'+(i+1)+'</span><span class="home-row-main">' +
        (unconfirmed ? notConfirmedHtml() : '') +
        '<span class="name"><span class="dot" style="background:' + color + '"></span>' +
        '<span class="name-text">' + escapeHtml(p.name) + '</span>' + beenBadgeHtml(p) +
        kindEmojiHtml(p) + '</span>' +
        (meta.length ? '<span class="meta">' + escapeHtml(meta.join(' · ')) + '</span>' : '') + '</span></button>';
    }).join('');
    renderBentoDetail(selPlace);
  }

  var homeScrollMap = null;
  var homeScrollLayer = null;
  var homeScrollFramed = false;
  var homeMe = { marker: null };

  function attachMeButton(map) {
    if (!map || map._meBtn) return map && map._meBtn;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-me';
    btn.setAttribute('aria-label', 'Show where I\'m at');
    btn.textContent = '📍';
    if (L.DomEvent) {
      L.DomEvent.disableClickPropagation(btn);
      L.DomEvent.disableScrollPropagation(btn);
    }
    map.getContainer().appendChild(btn);
    map._meBtn = btn;
    return btn;
  }

  function dropMePin(map, store, onFix) {
    if (!map) return;
    if (!navigator.geolocation) { toast('Location is not available'); return; }
    var btn = map._meBtn;
    if (btn) btn.disabled = true;
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (btn) {
        btn.disabled = false;
        btn.setAttribute('aria-pressed', 'true');
      }
      var lat = pos.coords.latitude;
      var lng = pos.coords.longitude;
      if (!store.marker) {
        store.marker = L.circleMarker([lat, lng], {
          radius: 9,
          color: '#1d4ed8',
          weight: 3,
          fillColor: '#60a5fa',
          fillOpacity: 1
        }).addTo(map);
      } else {
        store.marker.setLatLng([lat, lng]);
      }
      if (store.marker.bringToFront) store.marker.bringToFront();
      map.setView([lat, lng], 15);
      if (onFix) onFix(lat, lng);
    }, function () {
      if (btn) btn.disabled = false;
      toast('Location permission denied');
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  }


  function hoodTileStyle(p) {
    var z = 16, n = Math.pow(2, z);
    var x = (p.lng + 180) / 360 * n;
    var latRad = p.lat * Math.PI / 180;
    var y = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n;
    var tx = Math.floor(x), ty = Math.floor(y);
    var px = Math.round((x - tx) * 256), py = Math.round((y - ty) * 256);
    var out = '';
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      out += '<img class="hood-tile" alt="" src="https://tile.openstreetmap.org/' + z + '/' + (tx + dx) + '/' + (ty + dy) + '.png" ' +
        'style="left:calc(50% - ' + (px - dx * 256) + 'px);top:calc(50% - ' + (py - dy * 256) + 'px)">';
    }
    return out;
  }
  /* v70: slider map is a real Leaflet map (zoom out/pinch/+/-), neighborhood
     outlines clickable on map or list, physical drag swipe. */
  var hoodPolys = [], hoodPolysPromise = null;
  var sliderMap = null, sliderHoodSel = '', sliderHoodsOpen = false, sliderHoodLayers = {};
  var homeHoodsOpen = false, homeHoodLayer = null;
  var hoodPickerMap = null, hoodPickerLayer = null;
  var HOOD_FAV_KEY = 'coffee-drinks-hood-favs-v1';
  function loadHoodPolys() {
    if (hoodPolys.length) return Promise.resolve(hoodPolys);
    if (!hoodPolysPromise) hoodPolysPromise = fetch('neighborhoods.json?v=1').then(function (r) { return r.json(); }).then(function (doc) {
      hoodPolys = (doc && doc.neighborhoods) || [];
      if (typeof findHoods !== 'undefined' && !findHoods.length) findHoods = hoodPolys;
      return hoodPolys;
    }).catch(function () { hoodPolysPromise = null; return []; });
    return hoodPolysPromise;
  }
  function hoodPolyFor(name) {
    name = canonicalNeighborhood(name); if (!name) return null;
    var i, h;
    for (i = 0; i < hoodPolys.length; i++) if (hoodPolys[i].name === name || hoodPolys[i].also === name) return hoodPolys[i];
    for (i = 0; i < hoodPolys.length; i++) { h = hoodPolys[i]; if (canonicalNeighborhood(h.name) === name) return h; }
    return null;
  }
  function hoodOutlineStyle(on) {
    return on ? { color: '#c2410c', weight: 3, fillColor: '#fdba74', fillOpacity: 0.45 }
              : { color: '#57534e', weight: 1.2, fillColor: '#e7e5e4', fillOpacity: 0.18 };
  }
  function drawSliderHoods(p) {
    if (!sliderMap || typeof L === 'undefined') return;
    Object.keys(sliderHoodLayers).forEach(function (k) { sliderMap.removeLayer(sliderHoodLayers[k]); });
    sliderHoodLayers = {};
    if (!sliderHoodsOpen && !sliderHoodSel) return;
    hoodPolys.forEach(function (h) {
      var layer = L.polygon(h.ring, hoodOutlineStyle(h.name === sliderHoodSel));
      layer.on('click', function () { selectSliderHood(h.name === sliderHoodSel ? '' : h.name, p); });
      layer.addTo(sliderMap); sliderHoodLayers[h.name] = layer;
    });
  }
  function frameSliderHood(p) {
    if (!sliderMap) return;
    var h = hoodPolyFor(sliderHoodSel);
    if (h && typeof L !== 'undefined') {
      var b = L.latLngBounds(h.ring);
      if (hasCoords(p)) b.extend([p.lat, p.lng]); /* pin relative to boundaries */
      sliderMap.fitBounds(b, { padding: [18, 18] });
    } else if (hasCoords(p)) sliderMap.setView([p.lat, p.lng], 15);
  }
  function selectSliderHood(name, p) {
    var poly = name ? hoodPolyFor(name) : null;
    sliderHoodSel = poly ? poly.name : (name || '');
    if (sliderHoodSel) sliderHoodsOpen = true;
    document.querySelectorAll('[data-hood-pick]').forEach(function (b) {
      var on = b.getAttribute('data-hood-pick') === sliderHoodSel;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var panel = document.querySelector('.hood-bento-panel');
    if (panel) panel.hidden = !sliderHoodsOpen;
    var tog = document.querySelector('[data-hoods-toggle]');
    if (tog) tog.setAttribute('aria-expanded', sliderHoodsOpen ? 'true' : 'false');
    loadHoodPolys().then(function () { drawSliderHoods(p); frameSliderHood(p); });
  }
  function initSliderMap(root, p) {
    var el = root && root.querySelector('[data-slider-map]');
    if (!el || typeof L === 'undefined' || !hasCoords(p)) return;
    if (sliderMap) { try { sliderMap.remove(); } catch (e) {} sliderMap = null; }
    sliderMap = L.map(el, { zoomControl: true, attributionControl: true, minZoom: 11, maxZoom: 19, touchZoom: true, scrollWheelZoom: true, doubleClickZoom: true, dragging: true });
    if (typeof PhillyWalkMap !== 'undefined' && PhillyWalkMap.addTiles) PhillyWalkMap.addTiles(sliderMap);
    else L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(sliderMap);
    sliderMap.setView([p.lat, p.lng], 15);
    L.marker([p.lat, p.lng]).addTo(sliderMap).bindTooltip(p.name);
    loadHoodPolys().then(function () {
      var panel = root.querySelector('.hood-bento-panel');
      if (panel && !panel.querySelector('[data-hood-pick]')) panel.innerHTML = hoodBentoHtml(p).match(/<div class="hood-bento-panel[^>]*>([\s\S]*)<\/div><\/div>$/)[1];
      if (!sliderMap) return;
      drawSliderHoods(p);
      if (sliderHoodSel) frameSliderHood(p);
      setTimeout(function () { if (sliderMap) sliderMap.invalidateSize(); }, 60);
    });
    setTimeout(function () { if (sliderMap) sliderMap.invalidateSize(); }, 60);
  }
  function hoodBentoHtml(p) {
    var chips = hoodPolys.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (h) {
      return '<button type="button" class="chip' + (h.name === sliderHoodSel ? ' active' : '') + '" data-hood-pick="' + escapeHtml(h.name) + '" aria-pressed="' + (h.name === sliderHoodSel) + '">' + escapeHtml(h.name) + '</button>';
    }).join('');
    return '<div class="hood-bento"><button type="button" class="hood-bento-toggle" data-hoods-toggle aria-expanded="' + sliderHoodsOpen + '"><span>Neighborhoods</span><span class="hood-bento-sel">' + escapeHtml(sliderHoodSel || 'outlines on map') + '</span><span aria-hidden="true">' + (sliderHoodsOpen ? '▾' : '▸') + '</span></button>' +
      '<div class="hood-bento-panel chip-row wrap" ' + (sliderHoodsOpen ? '' : 'hidden') + '>' + (chips || '<span class="hood-bento-loading">Loading outlines…</span>') + '</div></div>';
  }
  function sliderCardHtml(p) {
    var hood = canonicalNeighborhood(p.neighborhood);
    var unconfirmed = isUnconfirmedPlace(p);
    var status = hhNow(p) ? '' : (hoursOpenStatus(p) === 'open' ? '🟢 Open' : (hoursOpenStatus(p) === 'closed' ? '🔴 Closed' : ''));
    var tags = quickTags(p);
    var tagHtml = [['brunch', '🍳 Brunch'], ['savory', '🧂 Savory'], ['sweet', '🍰 Sweet'], ['sitdown', '🪑 Sit down'], ['takeout', '🥡 Take out']]
      .filter(function (t) { return tags[t[0]]; })
      .map(function (t) { return '<span class="tag tag-plain">' + t[1] + '</span>'; }).join('');
    return '<article class="home-slider-card">' +
      '<div class="hood-photo slider-map-wrap"><div class="slider-map" data-slider-map role="application" aria-label="Map — pinch or use + and − to zoom"></div>' +
      (hood ? '<button type="button" class="hood-badge" data-slider-hood="' + escapeHtml(hood) + '" aria-label="Highlight ' + escapeHtml(hood) + ' boundaries">' + escapeHtml(hood) + '</button>' : '') +
      '<span class="hood-emoji">' + menuEmoji(p) + '</span></div>' +
      hoodBentoHtml(p) +
      (unconfirmed ? '<div class="not-confirmed-row">' + notConfirmedHtml() + '</div>' : '') +
      '<h2>' + escapeHtml(p.name) + '</h2>' +
      '<p class="review-meta">' + escapeHtml([status, cuisineLabel(p) ? menuEmoji(p) + ' ' + cuisineLabel(p) : '', hood, p.address].filter(Boolean).join(' · ')) + '</p>' +
      hhNowRowHtml(p) + nearRowHtml(p) +
      (tagHtml ? '<div class="tag-row">' + tagHtml + '</div>' : '') +
      (snippet(p, 220) ? '<p class="home-slider-desc">' + escapeHtml(snippet(p, 220)) + '</p>' : '') +
      (hasSchedule(p) && !hhNow(p) ? '<div class="hh-card">' + hhCardHtml(p) + '</div>' : '') +
      '<div class="detail-links home-slider-links">' + placeLinksHtml(p) + socialLinksHtml(p) + '</div>' +
      '<div class="mark-row">' +
      '<button type="button" class="mark-btn' + (isMarked(p, 'fav') ? ' on' : '') + '" data-home-mark="fav" aria-pressed="' + isMarked(p, 'fav') + '"><span class="mark-emoji">⭐</span><span class="mark-label">Favorite</span></button>' +
      '<button type="button" class="mark-btn' + (isMarked(p, 'want') ? ' on' : '') + '" data-home-mark="want" aria-pressed="' + isMarked(p, 'want') + '"><span class="mark-emoji">👀</span><span class="mark-label">Want to try</span></button>' +
      '<button type="button" class="mark-btn" data-home-detail="1"><span class="mark-emoji">ℹ️</span><span class="mark-label">Details</span></button>' +
      '</div>' +
      '<label class="slider-note">Note<input type="text" data-slider-note maxlength="160" placeholder="Short note — stays here, swipe when ready" value="' + escapeHtml(personalOf(p).note || '') + '"></label>' +
      '</article>';
  }
  /* Shared slider-card taps: favorite/save/note/hood stay on this card, never advance. */
  function handleSliderCardClick(e, p, rerender) {
    var hoodBtn = e.target.closest('[data-slider-hood]');
    if (hoodBtn) { selectSliderHood(hoodBtn.getAttribute('data-slider-hood'), p); return true; }
    var tog = e.target.closest('[data-hoods-toggle]');
    if (tog) {
      sliderHoodsOpen = !sliderHoodsOpen;
      tog.setAttribute('aria-expanded', sliderHoodsOpen ? 'true' : 'false');
      var panel = tog.parentNode.querySelector('.hood-bento-panel');
      if (panel) panel.hidden = !sliderHoodsOpen;
      loadHoodPolys().then(function () { if (sliderHoodsOpen && !hoodPolys.length) return; if (!document.querySelector('[data-hood-pick]')) rerender(); else drawSliderHoods(p); });
      return true;
    }
    var pick = e.target.closest('[data-hood-pick]');
    if (pick) { var n = pick.getAttribute('data-hood-pick'); selectSliderHood(n === sliderHoodSel ? '' : n, p); return true; }
    var mark = e.target.closest('[data-home-mark]');
    if (mark) {
      toggleMark(p, mark.getAttribute('data-home-mark'));
      var on = isMarked(p, mark.getAttribute('data-home-mark'));
      mark.classList.toggle('on', on); mark.setAttribute('aria-pressed', on ? 'true' : 'false');
      return true; /* stay: no rerender, no advance, map zoom + note kept */
    }
    return false;
  }
  /* Physical drag: card follows finger, big threshold, snap back otherwise. */
  function attachPhysicalSwipe(el, getCard, canPrev, canNext, go) {
    if (!el || el._physicalSwipe) return; el._physicalSwipe = true;
    var startX = null, startY = null, dx = 0, dragging = false, card = null;
    el.addEventListener('touchstart', function (e) {
      if (e.target.closest('button, a, input, textarea, select, .leaflet-container, .hood-bento')) { startX = null; return; }
      var t = e.changedTouches[0]; startX = t.clientX; startY = t.clientY; dx = 0; dragging = false; card = getCard();
    }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (startX == null || !card) return;
      var t = e.changedTouches[0]; dx = t.clientX - startX; var dy = t.clientY - startY;
      if (!dragging && Math.abs(dx) < 14) return;
      if (!dragging && Math.abs(dy) > Math.abs(dx)) { startX = null; return; } /* vertical scroll wins */
      dragging = true;
      var resisted = dx * 0.72;
      if ((dx > 0 && !canPrev()) || (dx < 0 && !canNext())) resisted = dx * 0.28;
      card.style.transition = 'none';
      card.style.transform = 'translateX(' + resisted + 'px) rotate(' + (resisted / 90) + 'deg)';
    }, { passive: true });
    function end() {
      if (startX == null) return;
      var threshold = Math.max(110, (card ? card.offsetWidth : 320) * 0.35);
      var dir = dragging && dx <= -threshold ? 1 : (dragging && dx >= threshold ? -1 : 0);
      startX = null; dragging = false;
      if (card) {
        card.style.transition = 'transform .22s ease';
        card.style.transform = dir ? 'translateX(' + (dir > 0 ? -105 : 105) + '%)' : '';
      }
      if (dir) setTimeout(function () { go(dir); }, 160);
      dx = 0;
    }
    el.addEventListener('touchend', end, { passive: true });
    el.addEventListener('touchcancel', end, { passive: true });
  }
  function renderHomeSlider() {
    var card = $('home-slider-card');
    if (!card) return;
    var list = homeSliderList();
    if (!list.length) {
      card.innerHTML = '<p class="empty-state">' + (homeSlideMode === 'map' ? 'Nothing in view of the map — pan/zoom or Slide all.' : 'Nothing matches those filters.') + '</p>';
      $('home-slider-count').textContent = '0 of 0';
      return;
    }
    homeSliderIdx = Math.max(0, Math.min(homeSliderIdx, list.length - 1));
    card.innerHTML = sliderCardHtml(list[homeSliderIdx]);
    initSliderMap(card, list[homeSliderIdx]);
    $('home-slider-count').textContent = (homeSliderIdx + 1) + ' of ' + list.length;
    $('home-slider-prev').disabled = homeSliderIdx <= 0;
    $('home-slider-next').disabled = homeSliderIdx >= list.length - 1;
  }
  var findSliderIdx = 0, findSliderOn = false;
  function renderFindSlider() {
    var rows = $('find-results-list')._rows || [];
    var card = $('find-slider-card');
    if (!rows.length) { card.innerHTML = '<p class="empty-state">No places.</p>'; $('find-slider-count').textContent = '0 of 0'; return; }
    findSliderIdx = Math.max(0, Math.min(findSliderIdx, rows.length - 1));
    card.innerHTML = sliderCardHtml(rows[findSliderIdx]);
    initSliderMap(card, rows[findSliderIdx]);
    $('find-slider-count').textContent = (findSliderIdx + 1) + ' of ' + rows.length;
    $('find-slider-prev').disabled = findSliderIdx <= 0;
    $('find-slider-next').disabled = findSliderIdx >= rows.length - 1;
  }
  function setFindSlider(on) {
    findSliderOn = !!on;
    $('find-slider').hidden = !findSliderOn;
    $('find-results-map').hidden = findSliderOn;
    $('find-results-list').hidden = findSliderOn;
    var btn = $('find-slider-toggle');
    btn.textContent = findSliderOn ? '📋 List view' : '🃏 Slider view';
    btn.setAttribute('aria-pressed', findSliderOn ? 'true' : 'false');
    if (findSliderOn) renderFindSlider();
    else if (findResultsMap) setTimeout(function () { findResultsMap.invalidateSize(); }, 60);
  }
  function setHomeView(v) {
    homeView = v;
    var slider = v === 'slider';
    $('home-slider').hidden = !slider;
    if ($('home-bento')) $('home-bento').hidden = slider;
    var links = document.querySelector('.home-links');
    if (links) links.hidden = slider;
    if (slider) renderHomeSlider();
    else renderHomeList();
  }

  function drawHomeScrollMap(rows) {
    var el = $('home-scroll-map');
    if (!el || typeof L === 'undefined' || typeof PhillyWalkMap === 'undefined') return;
    if (!homeScrollMap) {
      homeScrollMap = L.map(el, {
        zoomControl: true,
        attributionControl: true,
        dragging: true,
        touchZoom: true,
        scrollWheelZoom: true,
        doubleClickZoom: true
      });
      PhillyWalkMap.addTiles(homeScrollMap);
      PhillyWalkMap.ensurePinPane(homeScrollMap);
      homeScrollLayer = L.layerGroup().addTo(homeScrollMap);
      homeScrollMap.on('moveend', function () {
        if (homePanGuard) return;
        var b = homeMapBounds(); if (!b) return;
        var key = b.toBBoxString();
        if (key === homeScrollMap._lastSearchBounds) return;
        homeScrollMap._lastSearchBounds = key;
        var ms = $('home-search-map');
        if (ms && ms.value.trim()) { homeSliderIdx = 0; renderHomeList(); return; }
        /* panning does not relist — Refresh to map does; stale dot shows */
        homeMapStale = true; syncHomeSlideBtns();
      });
      homeScrollMap.on('click', function (e) {
        if (!guidePinArmed || !e.latlng) return;
        guidePinArmed = false;
        var b = $('guide-drop-pin'); if (b) { b.setAttribute('aria-pressed', 'false'); b.textContent = '📌 Drop a pin'; }
        placeHomePin(e.latlng.lat, e.latlng.lng, 'Pin dropped');
      });
      attachMeButton(homeScrollMap).addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropMePin(homeScrollMap, homeMe, function (lat, lng) {
          homeFix = { lat: lat, lng: lng };
          homeScrollFramed = true;
          renderHomeList();
        });
      });
    }
    homeScrollLayer.clearLayers();
    (rows || []).forEach(function (p, i) {
      if (!hasCoords(p)) return;
      var sel = personalKey(p) === homeSelectedKey;
      var cls = 'bento-pin' + (sel ? ' is-selected' : '') + (hhNow(p) ? ' hh' : (hoursOpenStatus(p) === 'closed' ? ' closed' : ''));
      var marker = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: '', html: '<div class="' + cls + '" style="width:22px;height:22px">' + homeNum(p, i) + '</div>', iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: sel ? 1000 : 0 });
      marker.on('click', function () { selectHomePlace(p, { top: true }); }); /* pin click: top row, highlighted, number unchanged */
      homeScrollLayer.addLayer(marker);
    });
    if (!homeScrollFramed) {
      homeScrollMap.setView([PhillyWalkMap.center.lat, PhillyWalkMap.center.lng], 12);
      homeScrollFramed = true;
    }
    setTimeout(function () { if (homeScrollMap) homeScrollMap.invalidateSize(); }, 60);
  }

  function hoodFavs() {
    try { var v = JSON.parse(localStorage.getItem(HOOD_FAV_KEY) || '[]'); return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string'; }) : []; }
    catch (e) { return []; }
  }
  function toggleHoodFav(name) {
    var favs = hoodFavs(), i = favs.indexOf(name);
    if (i >= 0) favs.splice(i, 1); else favs.push(name);
    try { localStorage.setItem(HOOD_FAV_KEY, JSON.stringify(favs)); } catch (e) { toast('Could not save on this phone'); }
    renderHoodPickerTable(); buildHomeHoods();
  }
  function drawHomeHoodOutlines() {
    /* v71: outlines live in the fullscreen picker only; split map keeps pins. */
    if (homeHoodLayer && homeScrollMap) { homeScrollMap.removeLayer(homeHoodLayer); homeHoodLayer = null; }
  }
  function toggleHomeHood(name, fromPicker) {
    /* solo-first: first tap selects just this hood, later taps add/remove.
       v77: key is the hood's own name — neighbours never toggle together. */
    var key = String(name || '').trim();
    var active = Object.keys(homeHoods).filter(function (k) { return homeHoods[k]; });
    if (!active.length) homeHoods[key] = true;
    else if (homeHoods[key]) delete homeHoods[key];
    else homeHoods[key] = true;
    homeHoodsBuiltFor = ''; buildHomeHoods(); syncHomeHoodSel();
    homeSliderIdx = 0;
    drawHoodPickerOutlines(); renderHoodPickerTable();
    drawAreaHoodOutlines(); renderArrangeLists();
    if (!fromPicker) renderHomeList();
  }
  function syncHomeHoodSel() {
    var a = Object.keys(homeHoods).filter(function (k) { return homeHoods[k]; });
    var sel = $('home-hood-sel'); if (sel) sel.textContent = a.length ? a.join(' · ') : 'pick on map';
    var ps = $('hood-picker-sel'); if (ps) ps.textContent = a.length ? a.join(' · ') : 'tap outlines or names';
  }
  function drawHoodPickerOutlines() {
    if (!hoodPickerMap || typeof L === 'undefined') return;
    if (hoodPickerLayer) { hoodPickerMap.removeLayer(hoodPickerLayer); hoodPickerLayer = null; }
    hoodPickerLayer = L.layerGroup().addTo(hoodPickerMap); /* outlines only, no numbered pins to misclick */
    hoodPolys.forEach(function (h) {
      var on = !!homeHoods[h.name];
      var layer = L.polygon(h.ring, hoodOutlineStyle(on));
      layer.bindTooltip(h.name, { sticky: true });
      layer.on('click', function () { toggleHomeHood(h.name, true); });
      layer.addTo(hoodPickerLayer);
    });
  }
  function renderHoodPickerTable() {
    var box = $('hood-picker-table'); if (!box) return;
    var counts = hoodMembershipCounts(allPlaces);
    var favs = hoodFavs();
    var rows = hoodPolys.slice().sort(function (a, b) {
      /* highlighted first (above favorites), then favorites, then A-Z */
      var sa = homeHoods[a.name] ? 0 : 1, sb = homeHoods[b.name] ? 0 : 1;
      var fa = favs.indexOf(a.name) >= 0 ? 0 : 1, fb = favs.indexOf(b.name) >= 0 ? 0 : 1;
      return sa - sb || fa - fb || a.name.localeCompare(b.name);
    });
    box.innerHTML = rows.map(function (h) {
      var on = !!homeHoods[h.name], fav = favs.indexOf(h.name) >= 0;
      return '<div class="hood-row' + (on ? ' is-on' : '') + '">' +
        '<button type="button" class="hood-row-main" data-hood-row="' + escapeHtml(h.name) + '" aria-pressed="' + on + '">' +
        '<span class="hood-row-check" aria-hidden="true">' + (on ? '✓' : '') + '</span><span class="hood-row-name">' + escapeHtml(h.name) + '</span>' +
        '<span class="hood-row-count">' + (counts[h.name] || 0) + '</span></button>' +
        '<button type="button" class="hood-row-fav' + (fav ? ' on' : '') + '" data-hood-fav="' + escapeHtml(h.name) + '" aria-pressed="' + fav + '" aria-label="Favorite ' + escapeHtml(h.name) + '">' + (fav ? '★' : '☆') + '</button></div>';
    }).join('') || '<p class="empty-state">Loading outlines…</p>';
    syncHomeHoodSel();
  }
  function openHoodPicker() {
    var ov = $('hood-picker'); if (!ov) return;
    ov.hidden = false; homeHoodsOpen = true;
    document.body.classList.add('hood-picker-open');
    renderArrangeLists();
    loadHoodPolys().then(function () {
      renderHoodPickerTable(); renderArrangeLists();
      if (typeof L === 'undefined') return;
      if (!hoodPickerMap) {
        hoodPickerMap = L.map($('hood-picker-map'), { zoomControl: true, attributionControl: true, minZoom: 11, maxZoom: 17, touchZoom: true, scrollWheelZoom: true });
        if (typeof PhillyWalkMap !== 'undefined' && PhillyWalkMap.addTiles) PhillyWalkMap.addTiles(hoodPickerMap);
        else L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(hoodPickerMap);
        hoodPickerMap.setView([39.95, -75.16], 12);
      }
      drawHoodPickerOutlines();
      setTimeout(function () { if (hoodPickerMap) hoodPickerMap.invalidateSize(); }, 60);
    });
    var done = $('hood-picker-done'); if (done) done.focus();
  }
  function closeHoodPicker() {
    var ov = $('hood-picker'); if (ov) ov.hidden = true;
    homeHoodsOpen = false;
    document.body.classList.remove('hood-picker-open');
    renderHomeList(); /* back to split map + list with the picked hoods */
    if (homeScrollMap) setTimeout(function () { homeScrollMap.invalidateSize(); }, 60);
    var btn = $('home-hood-open'); if (btn) btn.focus();
  }
  function locateHome() {
    if (!navigator.geolocation) {
      toast('Location is not available');
      return;
    }
    navigator.geolocation.getCurrentPosition(function (pos) {
      homeFix = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      homeSel.near = true;
      syncHomeChips();
      renderHomeList();
    }, function () {
      toast('Location permission denied');
      if (!homeFix) {
        delete homeSel.near; homeSel.open = true;
        syncHomeChips();
      }
      renderHomeList();
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
  }

  function openMapFromHome() {
    modes.eat.show();
    if (homeFix && modes.eat.here && modes.eat.here.placeAt) {
      modes.eat.here.setMinutes(20);
      modes.eat.here.placeAt(homeFix.lat, homeFix.lng);
    }
  }

  function renderHome() {
    renderHomeList();
  }

  function openHome() {
    showScreen('screen-home');
    renderHomeList();
  }

  var reviewFilter = 'all';
  var reviewHood = '';
  var reviewIndex = 0;
  var reviewFix = null;
  var reviewMap = null;
  var reviewMarker = null;
  var reviewTouchX = 0;
  var reviewSwipeAt = 0;
  var sliderMode = 'review';
  var reviewContextLayer = null;
  var reviewLinkEdit = '';
  var reviewLinkEditFor = '';

  /* Favorite order for the card slider, on this phone. Favorites themselves
     stay in the existing marks store, so map stars keep working. */
  var SLIDER_KEY = 'coffee-drinks-slider-v1';

  function loadSlider() {
    try {
      var parsed = JSON.parse(localStorage.getItem(SLIDER_KEY) || '{}');
      return { rank: Array.isArray(parsed.rank) ? parsed.rank : [] };
    } catch (e) { return { rank: [] }; }
  }

  function saveSlider(data) {
    try { localStorage.setItem(SLIDER_KEY, JSON.stringify(data)); }
    catch (e) { toast('Could not save on this phone'); }
  }

  function placeByPersonalKey(key) {
    var found = null;
    catalogPlaces.forEach(function (p) { if (!found && personalKey(p) === key) found = p; });
    return found;
  }

  /* Ranked favorites: saved order first, then any other favorites by name. */
  function rankedFavorites() {
    var seen = {};
    var out = [];
    loadSlider().rank.forEach(function (key) {
      var p = placeByPersonalKey(key);
      if (p && isMarked(p, 'fav') && !seen[key]) { seen[key] = true; out.push(p); }
    });
    catalogPlaces.filter(function (p) { return isMarked(p, 'fav'); })
      .sort(function (x, y) { return x.name.localeCompare(y.name); })
      .forEach(function (p) {
        var key = personalKey(p);
        if (!seen[key]) { seen[key] = true; out.push(p); }
      });
    return out;
  }

  function rankOf(p) {
    if (!isMarked(p, 'fav')) return 0;
    var key = personalKey(p);
    var list = rankedFavorites();
    for (var i = 0; i < list.length; i++) {
      if (personalKey(list[i]) === key) return i + 1;
    }
    return 0;
  }

  function toggleSliderFav(p) {
    toggleMark(p, 'fav');
    var data = loadSlider();
    var key = personalKey(p);
    data.rank = data.rank.filter(function (k) { return k !== key; });
    if (isMarked(p, 'fav')) data.rank.push(key);
    saveSlider(data);
  }

  function moveRank(p, dir) {
    var list = rankedFavorites().map(personalKey);
    var at = list.indexOf(personalKey(p));
    var to = at + dir;
    if (at < 0 || to < 0 || to >= list.length) return;
    list.splice(at, 1);
    list.splice(to, 0, personalKey(p));
    saveSlider({ rank: list });
  }

  function sliderFavRowHtml(p) {
    /* v77: Add favorite lives in the sticky bar (visible on open); the card
       keeps only the rank controls once favorited. */
    if (!isMarked(p, 'fav')) return '';
    var rank = rankOf(p);
    var total = rankedFavorites().length;
    return '<div class="slider-fav-row"><span class="slider-rank-label">Ranked</span>' +
      '<span class="slider-rank-badge">#' + rank + '</span>' +
      '<button type="button" class="slider-rank-btn" data-rank-move="-1" aria-label="Rank higher"' + (rank <= 1 ? ' disabled' : '') + '>↑</button>' +
      '<button type="button" class="slider-rank-btn" data-rank-move="1" aria-label="Rank lower"' + (rank >= total ? ' disabled' : '') + '>↓</button></div>';
  }

  function eatPool() {
    return allPlaces.filter(function (p) {
      if (!p.kinds.food) return false;
      if (isMarked(p, 'nope')) return false;
      if (reviewHood && !placeInHood(p, reviewHood)) return false;
      return true;
    }).sort(function (x, y) {
      var openX = (hhNow(x) || hoursOpenStatus(x) === 'open') ? 0 : 1;
      var openY = (hhNow(y) || hoursOpenStatus(y) === 'open') ? 0 : 1;
      return openX - openY || (rankOf(x) || 999) - (rankOf(y) || 999) ||
        reviewScore(y) - reviewScore(x) || x.name.localeCompare(y.name);
    });
  }

  function currentPool() {
    return sliderMode === 'eat' ? eatPool() : reviewPool();
  }

  function renderRanked() {
    var list = rankedFavorites();
    var box = $('ranked-list');
    if (!box) return;
    if (!list.length) {
      box.innerHTML = '<p class="empty-state">No favorites yet. Star places in To review or Find food and they will line up here.</p>';
      return;
    }
    box.innerHTML = list.map(function (p, i) {
      var note = personalOf(p).note || '';
      var hood = canonicalNeighborhood(p.neighborhood);
      return '<div class="ranked-row" data-ranked-key="' + escapeHtml(personalKey(p)) + '">' +
        '<span class="slider-rank-badge">#' + (i + 1) + '</span>' +
        '<div class="ranked-main"><div class="ranked-name">' + escapeHtml(p.name) + '</div>' +
        ((hood || note) ? '<div class="ranked-note">' + escapeHtml([hood, note].filter(Boolean).join(' · ')) + '</div>' : '') +
        '</div>' +
        '<button type="button" class="slider-rank-btn" data-ranked-move="-1" aria-label="Rank higher"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="slider-rank-btn" data-ranked-move="1" aria-label="Rank lower"' + (i === list.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" class="slider-rank-btn" data-ranked-remove="1" aria-label="Remove favorite">✕</button>' +
        '</div>';
    }).join('');
  }

  function setSliderMode(mode) {
    sliderMode = mode;
    reviewIndex = 0;
    document.querySelectorAll('#slider-modes [data-slider-mode]').forEach(function (b) {
      var on = b.getAttribute('data-slider-mode') === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var ranked = mode === 'ranked';
    if ($('review-filters')) $('review-filters').hidden = ranked || mode === 'eat';
    if ($('ranked-list')) $('ranked-list').hidden = !ranked;
    if ($('review-actions')) $('review-actions').hidden = mode !== 'review';
    if ($('eat-actions')) $('eat-actions').hidden = mode !== 'eat';
    if ($('review-title')) $('review-title').textContent =
      mode === 'eat' ? 'Find food' : (ranked ? 'Ranked favorites' : 'Review');
    if (ranked) {
      if ($('review-deck')) $('review-deck').hidden = true;
      if ($('review-empty')) $('review-empty').hidden = true;
      if ($('review-sub')) $('review-sub').textContent = rankedFavorites().length + ' favorites';
      renderRanked();
    } else {
      renderReview();
    }
  }

  function reviewScore(p) {
    var n = 0;
    if (p.instagram || p.instagramUrl) n += 3;
    if (p.facebook) n += 2;
    if (p.tiktok) n += 2;
    if (p.hh_menu || p.menu) n += 3;
    if (p.happyHourUrl || hasSchedule(p) || /happy hour/i.test(String(p.hoursNote || ''))) n += 3;
    if (hasAnyHours(p.hours)) n += 2;
    if (p.phone) n += 1;
    if (p.website) n += 1;
    if (hasCoords(p)) n += 1;
    return n;
  }

  function reviewPool() {
    return catalogPlaces.filter(function (p) {
      if (p.review !== 'pending' || p.closed) return false;
      var decision = reviewDecision(p);
      if (reviewFilter === 'skipped') return decision === 'skip';
      if (decision === 'add' || decision === 'skip') return false;
      if (reviewFilter === 'food' && !(p.kinds && p.kinds.food)) return false;
      if (reviewFilter === 'coffee' && !(p.kinds && p.kinds.coffee)) return false;
      if (reviewFilter === 'drinks' && !(p.kinds && p.kinds.drinks)) return false;
      if (reviewHood && !placeInHood(p, reviewHood)) return false;
      return true;
    }).sort(function (a, b) {
      return reviewScore(b) - reviewScore(a) || a.name.localeCompare(b.name);
    });
  }

  function fillReviewHoods() {
    var sel = $('review-hood');
    if (!sel) return;
    var current = reviewHood;
    var hoods = {};
    catalogPlaces.forEach(function (p) {
      if (p.review !== 'pending') return;
      var hood = canonicalNeighborhood(p.neighborhood);
      if (hood) hoods[hood] = true;
      if (typeof hoodPolys !== 'undefined') hoodPolys.forEach(function (h) {
        if (placeInHood(p, h.name)) hoods[h.name] = true;
      });
    });
    sel.innerHTML = '<option value="">All neighborhoods</option>' + Object.keys(hoods).sort().map(function (name) {
      return '<option>' + escapeHtml(name) + '</option>';
    }).join('');
    sel.value = current;
    if (sel.value !== current) {
      reviewHood = '';
      sel.value = '';
    }
  }

  var PLACE_ZOOM = 15;

  function ensureReviewMap() {
    if (reviewMap || typeof L === 'undefined' || !$('review-map')) return;
    reviewMap = L.map('review-map', {
      zoomControl: true,
      attributionControl: false,
      dragging: true,
      touchZoom: true,
      scrollWheelZoom: true,
      doubleClickZoom: true,
      boxZoom: false,
      keyboard: false
    });
    PhillyWalkMap.addTiles(reviewMap);
    /* Faint dots for the other live places, so zooming out shows where
       this card sits relative to everything else. */
    reviewContextLayer = L.layerGroup().addTo(reviewMap);
    allPlaces.forEach(function (p) {
      if (!hasCoords(p)) return;
      L.circleMarker([p.lat, p.lng], {
        radius: 3, color: '#78716c', weight: 1, fillColor: '#a8a29e', fillOpacity: 0.55
      }).addTo(reviewContextLayer);
    });
  }

  function showReviewPin(p) {
    ensureReviewMap();
    if (!reviewMap || !hasCoords(p)) return;
    var color = pinColorByHours(p);
    var icon = L.divIcon({
      className: 'review-pin-wrap',
      html: '<svg class="review-pin" viewBox="0 0 24 32" aria-hidden="true"><path d="M12 31S3 20.5 3 12a9 9 0 1 1 18 0c0 8.5-9 19-9 19z" fill="' + color + '" stroke="#fff" stroke-width="2"/><circle cx="12" cy="12" r="3.6" fill="#fff"/></svg>',
      iconSize: [26, 34], iconAnchor: [13, 32]
    });
    if (!reviewMarker) {
      reviewMarker = L.marker([p.lat, p.lng], { icon: icon, keyboard: false, title: p.name }).addTo(reviewMap);
    } else {
      reviewMarker.setLatLng([p.lat, p.lng]);
      reviewMarker.setIcon(icon);
    }
    reviewMap.setView([p.lat, p.lng], PLACE_ZOOM);
    setTimeout(function () { if (reviewMap) reviewMap.invalidateSize(); }, 30);
  }

  function sliderSourceHtml(p) {
    var srcs = Array.isArray(p.sourceInstagrams) ? p.sourceInstagrams : [];
    if (!srcs.length) return '';
    return '<div class="review-links slider-sources">' + srcs.map(function (s, i) {
      if (!s || !s.url) return '';
      var t = s.author ? '@' + s.author : 'Instagram post ' + (i + 1);
      return '<a class="social-btn ig source" href="' + escapeHtml(s.url) + '" target="_blank" rel="noopener" title="' + escapeHtml(t) + '" aria-label="' + escapeHtml(t) + '">' + IG_LOGO + '</a>';
    }).join('') + '</div>';
  }

  function renderReview() {
    if (sliderMode === 'ranked') { setSliderMode('ranked'); return; }
    var list = currentPool();
    var empty = $('review-empty');
    var deck = $('review-deck');
    if (!list.length) {
      if (deck) deck.hidden = true;
      if (empty) {
        empty.hidden = false;
        empty.textContent = sliderMode === 'eat' ? 'No food places here.' :
          (reviewFilter === 'skipped' ? 'No skipped places in this neighborhood.' : 'Nothing left in this pile.');
      }
      if ($('review-sub')) $('review-sub').textContent = '0 left';
      return;
    }
    if (deck) deck.hidden = false;
    if (empty) empty.hidden = true;
    if (reviewIndex >= list.length) reviewIndex = list.length - 1;
    if (reviewIndex < 0) reviewIndex = 0;
    var p = list[reviewIndex];
    if (reviewLinkEditFor !== reviewIdOf(p)) { reviewLinkEdit = ''; reviewLinkEditFor = reviewIdOf(p); }
    if ($('review-count')) $('review-count').textContent = (reviewIndex + 1) + ' of ' + list.length;
    if ($('review-prev')) $('review-prev').disabled = reviewIndex <= 0;
    if ($('review-next')) $('review-next').disabled = reviewIndex >= list.length - 1;
    var decision = reviewDecision(p);
    var bits = [];
    var hood = canonicalNeighborhood(p.neighborhood);
    if (hood) bits.push(hood);
    if (reviewFix && hasCoords(p)) {
      bits.push(Math.max(1, Math.round(PhillyWalkMap.haversineMeters(reviewFix.lat, reviewFix.lng, p.lat, p.lng) / PhillyWalkMap.WALK_M_PER_MIN)) + ' min walk');
    }
    var status = hhNow(p) ? '' : openBlurb(p);
    if (status) bits.push(status);
    var mine = personalOf(p);
    var kindLabels = { coffee: '☕ Cafe', food: '🍽️ Food', drinks: '🍺 Drinks' };
    var kindButtons = KIND_ORDER.map(function (kind) {
      var on = !!(p.kinds && p.kinds[kind]);
      return '<button type="button" class="review-kind' + (on ? ' on' : '') + '" data-kind="' + kind + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + kindLabels[kind] + '</button>';
    }).join('');
    /* v77: links are small labeled bubbles, never full URLs upfront.
       Grayed = none on file (tap does nothing); pencil edits/adds the link. */
    var linkRows = '<div class="review-link-bubbles">' + REVIEW_LINKS.map(function (pair) {
      var value = linkValue(p, pair[0]);
      var bubble;
      if (value) {
        var href = pair[0] === 'phone' ? ('tel:' + String(value).replace(/[^\d+]/g, '')) : value;
        var external = pair[0] !== 'phone';
        bubble = '<a class="link-bubble" href="' + escapeHtml(href) + '"' + (external ? ' target="_blank" rel="noopener"' : '') + '>' + escapeHtml(pair[1]) + '</a>';
      } else {
        bubble = '<span class="link-bubble is-none" aria-disabled="true" title="No ' + escapeHtml(pair[1].toLowerCase()) + ' link yet">' + escapeHtml(pair[1]) + '</span>';
      }
      return '<span class="link-bubble-wrap">' + bubble +
        '<button type="button" class="link-pencil" data-link-edit="' + pair[0] + '" aria-label="Edit ' + escapeHtml(pair[1]) + ' link" aria-expanded="' + (reviewLinkEdit === pair[0]) + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="M13.5 6.5l3 3"/></svg></button></span>';
    }).join('') + '</div>' +
      (reviewLinkEdit ? (function () {
        var pair = REVIEW_LINKS.filter(function (x) { return x[0] === reviewLinkEdit; })[0] || REVIEW_LINKS[0];
        return '<label class="review-link-editor">' + escapeHtml(pair[1]) + ' link' +
          '<span class="review-link-edit"><input type="' + (pair[0] === 'phone' ? 'tel' : 'url') + '" data-link="' + pair[0] + '" value="' + escapeHtml(linkValue(p, pair[0])) + '" placeholder="Paste a link that works" autocomplete="off">' +
          '<button type="button" class="link-save" data-link-save="1">Save</button></span></label>';
      })() : '');
    var hhText = happyHourDraft(p);
    /* v77: what kind of place it is — catalog description/cuisine only, never invented. */
    var descText = snippet(p, 180);
    var descLine = [cuisineLabel(p), descText].filter(Boolean).join(' · ');
    var descHtml = descLine ? '<p class="review-desc">' + escapeHtml(descLine) + '</p>' : '';
    if (sliderMode === 'eat') {
      $('review-card').innerHTML =
        '<article class="review-card">' +
        '<p class="review-score">' + kindTagsHtml(p) + ' · ' + (reviewIndex + 1) + ' of ' + list.length + '</p>' +
        '<h2>' + escapeHtml(p.name) + '</h2>' +
        (bits.length ? '<p class="review-meta">' + escapeHtml(bits.join(' · ')) + '</p>' : '') +
        (p.address ? '<p class="review-meta">' + escapeHtml(p.address) + '</p>' : '') +
        descHtml + linkRows +
        hhNowRowHtml(p) + nearRowHtml(p) +
        sliderSourceHtml(p) +
        (hasSchedule(p) && !hhNow(p) ? '<div class="hh-card">' + hhCardHtml(p) + '</div>' : '') +
        sliderFavRowHtml(p) +
        '<label class="review-personal personal-note">Note' +
        '<input type="text" id="review-note" maxlength="160" placeholder="Short note, stays on this phone" value="' + escapeHtml(mine.note || '') + '">' +
        '</label>' +
        '<button type="button" class="been-toggle' + (mine.been ? ' on' : '') + '" data-been="1" aria-pressed="' + (mine.been ? 'true' : 'false') + '">' +
        (mine.been ? 'Been there · ' + escapeHtml(formatBeenDate(mine.beenAt)) : 'I’ve been there') +
        '</button>' +
        '</article>';
      if ($('review-sub')) $('review-sub').textContent = list.length + ' food places';
      syncReviewFav(p);
      showReviewPin(p);
      return;
    }
    $('review-card').innerHTML =
      '<article class="review-card">' +
      '<p class="review-score"><span class="review-kinds">' + kindButtons + '</span> · ' + reviewScore(p) + ' info · ' + (reviewIndex + 1) + ' of ' + list.length + '</p>' +
      '<h2>' + escapeHtml(p.name) + '</h2>' +
      (bits.length ? '<p class="review-meta">' + escapeHtml(bits.join(' · ')) + '</p>' : '') +
      (p.address ? '<p class="review-meta">' + escapeHtml(p.address) + '</p>' : '') +
      descHtml + linkRows +
      '<details class="review-hh-details"' + (hhText ? ' open' : '') + '><summary>Happy hour deals</summary>' +
      '<textarea id="review-hh" rows="2" maxlength="800" placeholder="Days, times, and the deals">' + escapeHtml(hhText) + '</textarea></details>' +
      (decision === 'maybe' ? '<p class="review-score">Marked maybe</p>' : '') +
      hhNowRowHtml(p) + nearRowHtml(p) +
      sliderSourceHtml(p) +
      (hasSchedule(p) && !hhNow(p) ? '<div class="hh-card">' + hhCardHtml(p) + '</div>' : '') +
      sliderFavRowHtml(p) +
      '<label class="review-personal personal-note">Note' +
      '<input type="text" id="review-note" maxlength="160" placeholder="Short note, stays on this phone" value="' + escapeHtml(mine.note || '') + '">' +
      '</label>' +
      '<button type="button" class="been-toggle' + (mine.been ? ' on' : '') + '" data-been="1" aria-pressed="' + (mine.been ? 'true' : 'false') + '">' +
      (mine.been ? 'Been there · ' + escapeHtml(formatBeenDate(mine.beenAt)) : 'I’ve been there') +
      '</button>' +
      '</article>';
    document.querySelectorAll('.review-actions [data-decision]').forEach(function (btn) {
      btn.classList.toggle('on', btn.getAttribute('data-decision') === decision);
    });
    syncReviewFav(p);
    if ($('review-sub')) $('review-sub').textContent = list.length + ' to review';
    showReviewPin(p);
  }

  function syncReviewFav(p) {
    var btn = $('review-fav');
    if (!btn || !p) return;
    var fav = isMarked(p, 'fav');
    btn.textContent = fav ? '★ Favorite' : '☆ Add favorite';
    btn.classList.toggle('on', fav);
    btn.setAttribute('aria-pressed', fav ? 'true' : 'false');
  }

  function setReviewKind(p, kind) {
    var kinds = {
      coffee: !!(p.kinds && p.kinds.coffee),
      food: !!(p.kinds && p.kinds.food),
      drinks: !!(p.kinds && p.kinds.drinks)
    };
    kinds[kind] = !kinds[kind];
    p.kinds = kinds;
    savePersonal(p, { kinds: kinds });
    var id = reviewIdOf(p);
    var list = reviewPool();
    var at = -1;
    list.forEach(function (item, i) { if (reviewIdOf(item) === id) at = i; });
    if (at >= 0) reviewIndex = at;
    renderReview();
    renderHomeList();
    refreshOpenViews();
  }

  function setReviewDecision(p, decision) {
    var data = loadReview();
    data[reviewIdOf(p)] = { decision: decision, name: p.name, at: new Date().toISOString() };
    try { localStorage.setItem(REVIEW_KEY, JSON.stringify(data)); }
    catch (e) { toast('Could not save on this phone'); }
    applyReviewFilter();
    renderHomeList();
    refreshOpenViews();
  }

  function decideReview(decision) {
    var list = reviewPool();
    var p = list[reviewIndex];
    if (!p) return;
    setReviewDecision(p, decision);
    if (decision === 'maybe') reviewIndex += 1;
    var next = reviewPool();
    if (!next.length) reviewIndex = 0;
    else if (reviewIndex >= next.length) reviewIndex = decision === 'maybe' ? 0 : next.length - 1;
    renderReview();
  }

  function placeExportRecord(p, status) {
    var links = {};
    if (p.website) links.website = p.website;
    if (p.hh_menu || p.menu) links.menu = p.hh_menu || p.menu;
    if (p.phone) links.phone = p.phone;
    if (p.instagram || p.instagramUrl) links.instagram = p.instagram || p.instagramUrl;
    if (p.facebook) links.facebook = p.facebook;
    if (p.tiktok) links.tiktok = p.tiktok;
    if (p.happyHourUrl) links.happyHour = p.happyHourUrl;
    var record = {
      id: (p.keys && p.keys[0]) || p.reviewId || p.id || nameKey(p.name),
      name: p.name || '',
      categories: KIND_ORDER.filter(function (k) { return p.kinds && p.kinds[k]; }),
      neighborhood: canonicalNeighborhood(p.neighborhood) || '',
      address: p.address || '',
      lat: hasCoords(p) ? p.lat : null,
      lng: hasCoords(p) ? p.lng : null,
      links: links,
      status: status
    };
    var hh = happyHourDraft(p);
    if (hh) record.happyHourNote = hh;
    return record;
  }

  function exportReview() {
    var decisions = loadReview();
    var places = [];
    catalogPlaces.forEach(function (p) {
      var row = decisions[reviewIdOf(p)];
      var status = row && row.decision;
      if (status !== 'add' && status !== 'skip' && status !== 'maybe') return;
      places.push(placeExportRecord(p, status));
    });
    places.sort(function (a, b) { return a.name.localeCompare(b.name); });
    var blob = new Blob([JSON.stringify({ places: places }, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'places.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function openReview(mode) {
    showScreen('screen-review');
    fillReviewHoods();
    setSliderMode(mode === 'eat' || mode === 'ranked' ? mode : 'review');
    if (!reviewFix && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(function (pos) {
        reviewFix = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        renderReview();
      }, function () {}, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    }
  }

  function eatPlaces() {
    return allPlaces.filter(function (p) { return p.kinds.food || p.kinds.drinks || p.kinds.coffee; });
  }

  /* ---------- "I'm here": find the place, then log the order ---------- */

  var hereFix = null;
  var hereRows = [];

  function recentVisitPlaces() {
    var seen = {};
    var out = [];
    store.visits.slice().sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); }).forEach(function (v) {
      var p = resolvePlace(v.key);
      if (seen[p.keys[0]]) return;
      seen[p.keys[0]] = true;
      out.push(p);
    });
    return out.slice(0, 6);
  }

  function renderHereList() {
    var q = ($('here-search').value || '').trim();
    var ql = q.toLowerCase();
    var rows;
    if (ql) {
      rows = allPlaces.filter(function (p) { return matchesPlaceSearch(p, ql); });
    } else if (hereFix) {
      rows = allPlaces.filter(hasCoords);
    } else {
      rows = recentVisitPlaces();
    }
    if (hereFix) {
      rows = rows.map(function (p) {
        p._meters = hasCoords(p) ? PhillyWalkMap.haversineMeters(hereFix.lat, hereFix.lng, p.lat, p.lng) : Infinity;
        return p;
      }).sort(function (a, b) { return a._meters - b._meters || a.name.localeCompare(b.name); });
    }
    hereRows = rows.slice(0, ql ? 30 : 8);
    var html = hereRows.map(function (p, i) {
      var meta = [];
      if (hereFix && isFinite(p._meters)) meta.push(fmtDistance(p._meters));
      if (p.neighborhood) meta.push(p.neighborhood);
      var n = visitsFor(p).length;
      if (n) meta.push(n + ' order' + (n === 1 ? '' : 's') + ' logged');
      return '<button type="button" class="place-card" data-here-idx="' + i + '">' +
        '<span class="name"><span class="name-text">' + escapeHtml(p.name) + '</span>' +
        (hereFix && !ql && i === 0 && p._meters < 120 ? '<span class="near-pill">Closest</span>' : '') + '</span>' +
        '<span class="tag-row">' + kindTagsHtml(p) + '</span>' +
        (meta.length ? '<span class="meta">' + escapeHtml(meta.join(' · ')) + '</span>' : '') + '</button>';
    }).join('');
    var exact = ql && hereRows.some(function (p) { return p.name.toLowerCase() === ql; });
    if (q && !exact) {
      html += '<button type="button" class="place-card place-card-new" data-here-new>' +
        '<span class="name"><span class="name-text">Log at “' + escapeHtml(q) + '”</span></span>' +
        '<span class="meta">Not on the map — keep it as your own place</span></button>';
    }
    if (!html) {
      html = '<p class="empty-state">' + (hereFix ? 'Nothing nearby. Type the name instead.' : 'Type the name of the place you’re at.') + '</p>';
    }
    $('here-list').innerHTML = html;
  }

  function openHere() {
    hereFix = null;
    $('here-search').value = '';
    $('here-status').textContent = 'Finding the places closest to you…';
    $('here-overlay').hidden = false;
    document.body.classList.add('sheet-open');
    renderHereList();
    if (!navigator.geolocation) {
      $('here-status').textContent = 'No location on this device — type the name.';
      return;
    }
    navigator.geolocation.getCurrentPosition(function (pos) {
      if ($('here-overlay').hidden) return;
      hereFix = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      $('here-status').textContent = 'Closest to you first. Tap where you are.';
      renderHereList();
    }, function () {
      if ($('here-overlay').hidden) return;
      $('here-status').textContent = 'Couldn’t get your location — type the name.';
      renderHereList();
    }, { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 });
  }

  function closeHere() {
    $('here-overlay').hidden = true;
    document.body.classList.remove('sheet-open');
  }

  var EXTRA_GROUPS = [
    { id: 'milk', label: 'Milk', single: true, options: [
      { id: 'whole', label: 'Whole milk', chip: 'Whole' },
      { id: 'skim', label: 'Skim milk', chip: 'Skim' },
      { id: 'almond', label: 'Almond milk', chip: 'Almond' },
      { id: 'oat', label: 'Oat milk', chip: 'Oat' }
    ] },
    { id: 'flavor', label: 'Flavor', other: 'Other flavor', options: [
      { id: 'vanilla', label: 'Vanilla', chip: 'Vanilla' },
      { id: 'caramel', label: 'Caramel', chip: 'Caramel' },
      { id: 'hazelnut', label: 'Hazelnut', chip: 'Hazelnut' },
      { id: 'mocha', label: 'Mocha', chip: 'Mocha' },
      { id: 'lavender', label: 'Lavender', chip: 'Lavender' },
      { id: 'honey', label: 'Honey', chip: 'Honey' }
    ] },
    { id: 'more', label: 'More', other: 'Something else', options: [
      { id: 'shot', label: 'Extra shot', chip: 'Extra shot' }
    ] }
  ];
  var QUICK_COSTS = [0.5, 0.75, 1, 1.5];
  var SUGGEST = {
    coffee: ['Latte', 'Cappuccino', 'Drip coffee', 'Cold brew', 'Americano', 'Cortado', 'Espresso', 'Mocha', 'Matcha latte', 'Chai latte', 'Tea', 'Pastry'],
    drinks: ['Beer', 'Cocktail', 'Wine', 'Margarita', 'Happy hour special', 'Appetizer'],
    food: ['Entrée', 'Sandwich', 'Appetizer', 'Dessert', 'Drink']
  };

  var logState = null;

  function emptyDraft() {
    return { name: '', price: '', extras: [], stars: 0 };
  }

  function draftHasContent(d) {
    return !!(String(d.name).trim() || parseMoney(d.price) != null || d.extras.length || d.stars);
  }

  function draftToItem(d) {
    return {
      name: String(d.name).trim() || 'Order',
      price: parseMoney(d.price),
      extras: d.extras.map(function (e) {
        var extra = { id: e.id, group: e.group, label: e.label, cost: typeof e.cost === 'number' ? e.cost : null };
        if (e.custom) extra.custom = true;
        return extra;
      }),
      stars: d.stars || 0
    };
  }

  function findOption(groupId, id) {
    var group = EXTRA_GROUPS.filter(function (g) { return g.id === groupId; })[0];
    if (!group) return null;
    return group.options.filter(function (o) { return o.id === id; })[0] || null;
  }

  function rememberedCost(extraId) {
    if (!logState) return null;
    var here = store.extraCosts[logState.place.keys[0] + '|' + extraId];
    if (typeof here === 'number') return here;
    var any = store.extraCosts[extraId];
    return typeof any === 'number' ? any : null;
  }

  function historySuggestions(place) {
    var seen = {};
    var out = [];
    visitsFor(place).forEach(function (v) {
      (v.items || []).forEach(function (it) {
        var k = nameKey(it.name);
        if (!k || seen[k] || it.name === 'Order') return;
        seen[k] = true;
        out.push(it);
      });
    });
    return out.slice(0, 4);
  }

  function renderLogSuggest() {
    var place = logState.place;
    var again = historySuggestions(place);
    var seen = {};
    again.forEach(function (it) { seen[nameKey(it.name)] = true; });
    var names = [];
    KIND_ORDER.forEach(function (k) {
      if (!place.kinds[k]) return;
      SUGGEST[k].forEach(function (n) {
        if (seen[nameKey(n)]) return;
        seen[nameKey(n)] = true;
        names.push(n);
      });
    });
    if (!names.length && !again.length) names = SUGGEST.coffee.slice(0, 6).concat(SUGGEST.food.slice(0, 3));
    logState.again = again;
    $('log-suggest').innerHTML = again.map(function (it, i) {
      return '<button type="button" class="chip chip-again" data-again="' + i + '">' + escapeHtml(it.name) +
        (!itemCostUnknown(it) ? ' · ' + fmtMoney(itemTotal(it)) : '') + '</button>';
    }).join('') + names.slice(0, 12).map(function (n) {
      return '<button type="button" class="chip" data-suggest="' + escapeHtml(n) + '">' + escapeHtml(n) + '</button>';
    }).join('');
  }

  function renderLogExtras() {
    var d = logState.draft;
    var prompt = logState.prompt;
    var wrap = $('log-extras');
    var toggle = $('log-extras-toggle');
    toggle.hidden = logState.showExtras;
    wrap.hidden = !logState.showExtras;
    if (!logState.showExtras) return;
    wrap.innerHTML = EXTRA_GROUPS.map(function (group) {
      var chips = group.options.map(function (o) {
        var picked = d.extras.filter(function (e) { return e.id === o.id; })[0];
        return '<button type="button" class="chip chip-extra' + (picked ? ' active' : '') + '" data-extra="' + o.id +
          '" data-group="' + group.id + '" aria-pressed="' + (picked ? 'true' : 'false') + '">' + escapeHtml(o.chip) +
          (picked && typeof picked.cost !== 'number' ? ' <b>+?</b>' : (picked && picked.cost ? ' <b>+' + fmtMoney(picked.cost) + '</b>' : '')) + '</button>';
      }).join('');
      chips += d.extras.filter(function (e) { return e.group === group.id && e.custom; }).map(function (e) {
        return '<button type="button" class="chip chip-extra active" data-extra="' + escapeHtml(e.id) + '" data-group="' + group.id +
          '" aria-pressed="true">' + escapeHtml(e.label) + (typeof e.cost !== 'number' ? ' <b>+?</b>' : (e.cost ? ' <b>+' + fmtMoney(e.cost) + '</b>' : '')) + '</button>';
      }).join('');
      if (group.other) {
        chips += '<button type="button" class="chip chip-other" data-extra-other="' + group.id + '">+ Other</button>';
      }
      var html = '<p class="field-label">' + group.label + '</p><div class="chip-row wrap">' + chips + '</div>';
      if (prompt && prompt.group === group.id) html += costPromptHtml(group, prompt);
      return html;
    }).join('');
  }

  function costPromptHtml(group, prompt) {
    var title;
    var known = null;
    if (prompt.custom) {
      title = '<strong>' + escapeHtml(group.other) + '</strong> — what did it cost?';
    } else {
      var opt = findOption(group.id, prompt.id);
      title = '<strong>' + escapeHtml(opt ? opt.label : 'Extra') + '</strong> — did it cost extra?';
      known = rememberedCost(prompt.id);
    }
    var costs = QUICK_COSTS.slice();
    if (known && costs.indexOf(known) < 0) costs.push(known);
    return '<div class="cost-prompt" id="log-cost">' +
      '<p class="cost-title">' + title + '</p>' +
      (prompt.custom ? '<input type="text" class="field" id="log-cost-name" placeholder="What was it? (pistachio, whipped cream…)" autocomplete="off" />' : '') +
      '<div class="cost-options">' +
      '<button type="button" class="cost-btn' + (known === 0 ? ' last' : '') + '" data-cost="0">No charge</button>' +
      '<button type="button" class="cost-btn" data-cost="unknown">Unknown</button>' +
      costs.map(function (c) {
        return '<button type="button" class="cost-btn' + (known === c ? ' last' : '') + '" data-cost="' + c + '">+' + fmtMoney(c) +
          (known === c ? '<small>last time</small>' : '') + '</button>';
      }).join('') +
      '<span class="money-field mini"><span aria-hidden="true">$</span><input type="text" inputmode="decimal" id="log-cost-other" placeholder="Other" autocomplete="off" enterkeyhint="done" /></span>' +
      '<button type="button" class="cost-btn set" data-cost-set>Add</button>' +
      '</div></div>';
  }

  function renderLogItems() {
    var el = $('log-items');
    var items = logState.items;
    el.hidden = !items.length;
    el.innerHTML = items.map(function (it, i) {
      return '<div class="log-item"><p class="visit-item">' + itemLine(it) + '<span class="visit-item-price">' + itemPriceText(it) + '</span></p>' +
        '<button type="button" class="visit-del" data-del-item="' + i + '" aria-label="Remove ' + escapeHtml(it.name) + '">\u00d7</button></div>';
    }).join('');
    $('log-name-label').textContent = items.length ? 'Next item' : 'What did you get?';
  }

  function renderLogTotals() {
    var d = logState.draft;
    var draftItem = draftToItem(d);
    var hasDraft = draftHasContent(d);
    var extrasSum = d.extras.reduce(function (sum, e) { return sum + (typeof e.cost === 'number' ? e.cost : 0); }, 0);
    var charged = parseMoney(logState.total);
    var known = logState.items.reduce(function (sum, it) { return sum + itemTotal(it); }, 0) + (hasDraft ? itemTotal(draftItem) : 0);
    var unknown = logState.items.some(itemCostUnknown) || (hasDraft && itemCostUnknown(draftItem));
    if (charged != null) {
      $('log-item-total').textContent = 'Total charged ' + fmtMoney(charged) +
        (unknown ? ' · exact item costs unknown' : (Math.abs(known - charged) > 0.004 ? ' · items add to ' + fmtMoney(known) : ''));
    } else {
      $('log-item-total').textContent = hasDraft && draftItem.price != null
        ? 'This item ' + fmtMoney(itemTotal(draftItem)) + (extrasSum ? ' (incl. ' + fmtMoney(extrasSum) + ' extras)' : '')
        : '';
    }
    var count = logState.items.length + (hasDraft ? 1 : 0);
    $('log-save').textContent = count
      ? 'Save ' + (count === 1 ? 'order' : count + ' items') +
        (charged != null ? ' · ' + fmtMoney(charged) : (unknown ? '' : ' · ' + fmtMoney(known)))
      : 'Save order';
  }

  function renderLogStars() {
    renderStars($('log-item-stars'), logState.draft.stars, function (n) {
      logState.draft.stars = n;
      renderLogStars();
      renderLogTotals();
    });
    renderStars($('log-place-stars'), logState.placeStars, function (n) {
      logState.placeStars = n;
      renderLogStars();
    });
  }

  function renderLogForm() {
    $('log-name').value = logState.draft.name;
    $('log-price').value = logState.draft.price;
    $('log-total').value = logState.total;
    renderLogItems();
    renderLogSuggest();
    renderLogExtras();
    renderLogStars();
    renderLogTotals();
  }

  function openLog(place) {
    logState = {
      place: place,
      items: [],
      draft: emptyDraft(),
      prompt: null,
      total: '',
      placeStars: getRating(place),
      showExtras: !!place.kinds.coffee || !KIND_ORDER.some(function (k) { return place.kinds[k]; }),
      again: []
    };
    $('log-where').textContent = 'At ' + place.name + ' · ' + fmtWhen(new Date().toISOString());
    $('log-note').value = '';
    renderLogForm();
    refreshMarkButtons();
    $('detail-overlay').hidden = true;
    $('here-overlay').hidden = true;
    $('log-overlay').hidden = false;
    $('log-overlay').querySelector('.sheet').scrollTop = 0;
    document.body.classList.add('sheet-open');
  }

  function closeLog() {
    $('log-overlay').hidden = true;
    document.body.classList.remove('sheet-open');
    logState = null;
  }

  function tapExtra(groupId, id) {
    var d = logState.draft;
    var group = EXTRA_GROUPS.filter(function (g) { return g.id === groupId; })[0];
    var at = -1;
    d.extras.forEach(function (e, i) { if (e.id === id) at = i; });
    if (at >= 0) {
      d.extras.splice(at, 1);
      if (logState.prompt && logState.prompt.id === id) logState.prompt = null;
    } else {
      var opt = findOption(groupId, id);
      if (!opt) return;
      if (group.single) d.extras = d.extras.filter(function (e) { return e.group !== groupId; });
      d.extras.push({ id: id, group: groupId, label: opt.label, cost: 0 });
      logState.prompt = { group: groupId, id: id };
    }
    renderLogExtras();
    renderLogTotals();
    var prompt = $('log-cost');
    if (prompt) prompt.scrollIntoView({ block: 'nearest' });
  }

  function applyCost(cost) {
    var prompt = logState.prompt;
    if (!prompt) return;
    cost = cost === 'unknown' || cost == null ? null : Math.round((+cost || 0) * 100) / 100;
    var d = logState.draft;
    if (prompt.custom) {
      var group = EXTRA_GROUPS.filter(function (g) { return g.id === prompt.group; })[0];
      var nameEl = $('log-cost-name');
      var label = (nameEl && nameEl.value.trim()) || group.other;
      d.extras.push({ id: 'custom-' + Date.now().toString(36), group: prompt.group, label: label, cost: cost, custom: true });
    } else {
      d.extras.forEach(function (e) { if (e.id === prompt.id) e.cost = cost; });
    }
    logState.prompt = null;
    renderLogExtras();
    renderLogTotals();
  }

  function addLogItem() {
    if (!draftHasContent(logState.draft)) {
      toast('Add what you ordered first');
      $('log-name').focus();
      return false;
    }
    logState.items.push(draftToItem(logState.draft));
    logState.draft = emptyDraft();
    logState.prompt = null;
    renderLogForm();
    return true;
  }

  function saveLog() {
    if (draftHasContent(logState.draft)) logState.items.push(draftToItem(logState.draft));
    if (!logState.items.length) {
      toast('Add what you ordered first');
      $('log-name').focus();
      return;
    }
    var place = logState.place;
    var visit = {
      id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      key: place.keys[0],
      name: place.name,
      at: new Date().toISOString(),
      items: logState.items,
      total: parseMoney(logState.total),
      note: $('log-note').value.trim()
    };
    store.visits.push(visit);
    visit.items.forEach(function (it) {
      it.extras.forEach(function (e) {
        if (e.custom || typeof e.cost !== 'number') return;
        store.extraCosts[e.id] = e.cost;
        store.extraCosts[place.keys[0] + '|' + e.id] = e.cost;
      });
    });
    if (logState.placeStars !== getRating(place)) setRating(place, logState.placeStars);
    else saveStore();
    var total = visitTotal(visit);
    closeLog();
    toast('Saved · ' + fmtMoney(total));
    openDetail(place);
  }

  function initLog() {
    $('home-here').addEventListener('click', openHere);
    $('here-close').addEventListener('click', closeHere);
    $('here-overlay').addEventListener('click', function (e) {
      if (e.target.id === 'here-overlay') closeHere();
    });
    $('here-search').addEventListener('input', renderHereList);
    $('here-list').addEventListener('click', function (e) {
      var fresh = e.target.closest('[data-here-new]');
      if (fresh) {
        var name = $('here-search').value.trim();
        if (name) openLog(loosePlace('custom:' + nameKey(name), name));
        return;
      }
      var card = e.target.closest('[data-here-idx]');
      if (card && hereRows[+card.getAttribute('data-here-idx')]) openLog(hereRows[+card.getAttribute('data-here-idx')]);
    });
    $('detail-here').addEventListener('click', function () {
      if (detailPlace) openLog(detailPlace);
    });

    $('log-cancel').addEventListener('click', function () {
      var place = logState && logState.place;
      var dirty = logState && (logState.items.length || draftHasContent(logState.draft) || parseMoney(logState.total) != null);
      if (dirty && !window.confirm('Discard this order?')) return;
      closeLog();
      if (place && !place.loose) openDetail(place);
      else refreshOpenViews();
    });
    $('log-name').addEventListener('input', function (e) {
      logState.draft.name = e.target.value;
      renderLogTotals();
    });
    $('log-name').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); $('log-price').focus(); }
    });
    $('log-price').addEventListener('input', function (e) {
      logState.draft.price = e.target.value;
      renderLogTotals();
    });
    $('log-price').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
    });
    $('log-total').addEventListener('input', function (e) {
      logState.total = e.target.value;
      renderLogTotals();
    });
    $('log-total').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); }
    });
    $('log-suggest').addEventListener('click', function (e) {
      var again = e.target.closest('[data-again]');
      if (again) {
        var it = logState.again[+again.getAttribute('data-again')];
        if (!it) return;
        logState.draft.name = it.name;
        logState.draft.price = it.price != null ? it.price.toFixed(2) : '';
        logState.draft.extras = (it.extras || []).map(function (x) { return Object.assign({}, x); });
        if (logState.draft.extras.length) logState.showExtras = true;
        logState.prompt = null;
        renderLogForm();
        return;
      }
      var chip = e.target.closest('[data-suggest]');
      if (!chip) return;
      logState.draft.name = chip.getAttribute('data-suggest');
      $('log-name').value = logState.draft.name;
      renderLogTotals();
    });
    $('log-extras-toggle').addEventListener('click', function () {
      logState.showExtras = true;
      renderLogExtras();
    });
    $('log-extras').addEventListener('click', function (e) {
      var cost = e.target.closest('[data-cost]');
      if (cost) { var cv = cost.getAttribute('data-cost'); applyCost(cv === 'unknown' ? 'unknown' : +cv); return; }
      if (e.target.closest('[data-cost-set]')) {
        var amount = parseMoney($('log-cost-other').value);
        if (amount == null) { toast('Type the extra amount'); $('log-cost-other').focus(); return; }
        applyCost(amount);
        return;
      }
      var other = e.target.closest('[data-extra-other]');
      if (other) {
        logState.prompt = { group: other.getAttribute('data-extra-other'), custom: true };
        renderLogExtras();
        var nameEl = $('log-cost-name');
        if (nameEl) nameEl.focus();
        return;
      }
      var chip = e.target.closest('[data-extra]');
      if (chip) tapExtra(chip.getAttribute('data-group'), chip.getAttribute('data-extra'));
    });
    $('log-extras').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.id !== 'log-cost-other') return;
      e.preventDefault();
      var amount = parseMoney(e.target.value);
      if (amount != null) applyCost(amount);
    });
    $('log-items').addEventListener('click', function (e) {
      var del = e.target.closest('[data-del-item]');
      if (!del) return;
      logState.items.splice(+del.getAttribute('data-del-item'), 1);
      renderLogItems();
      renderLogTotals();
    });
    $('log-add').addEventListener('click', function () {
      if (addLogItem()) $('log-name').focus();
    });
    $('log-save').addEventListener('click', saveLog);
    $('log-marks').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-bucket]');
      if (!btn || !logState) return;
      toggleMark(logState.place, btn.getAttribute('data-bucket'));
      refreshMarkButtons();
      refreshOpenViews();
    });
  }

  /* ---------- Places to try ---------- */

  var savedFilter = 'all';
  var savedRows = [];

  function savedEntries() {
    var byPrimary = {};
    function entry(p) {
      var k = p.keys[0];
      if (!byPrimary[k]) byPrimary[k] = { place: p, fav: false, want: false, nope: false, visits: [] };
      return byPrimary[k];
    }
    Object.keys(store.fav).forEach(function (k) { entry(resolvePlace(k)).fav = true; });
    Object.keys(store.want).forEach(function (k) { entry(resolvePlace(k)).want = true; });
    Object.keys(store.nope).forEach(function (k) { entry(resolvePlace(k)).nope = true; });
    store.visits.forEach(function (v) { entry(resolvePlace(v.key)).visits.push(v); });
    return Object.keys(byPrimary).map(function (k) {
      var row = byPrimary[k];
      row.visits.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
      return row;
    });
  }

  function renderSaved() {
    var all = savedEntries();
    var counts = {
      all: all.filter(function (r) { return r.fav || r.want; }).length,
      want: all.filter(function (r) { return r.want; }).length,
      fav: all.filter(function (r) { return r.fav; }).length,
      visited: all.filter(function (r) { return r.visits.length; }).length,
      nope: all.filter(function (r) { return r.nope; }).length
    };
    var labels = [['all', 'All'], ['want', 'Want to try'], ['fav', 'Favorites'], ['nope', 'Nope'], ['visited', 'Visited']];
    $('saved-filters').innerHTML = labels.map(function (pair) {
      var on = pair[0] === savedFilter;
      return '<button type="button" class="chip' + (on ? ' active' : '') + '" data-saved-filter="' + pair[0] +
        '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '">' + pair[1] + ' <b>' + counts[pair[0]] + '</b></button>';
    }).join('');
    savedRows = all.filter(function (r) {
      if (savedFilter === 'want') return r.want;
      if (savedFilter === 'fav') return r.fav;
      if (savedFilter === 'visited') return r.visits.length > 0;
      if (savedFilter === 'nope') return r.nope;
      return r.fav || r.want;
    });
    if (savedFilter === 'visited') {
      savedRows.sort(function (a, b) { return String(b.visits[0].at).localeCompare(String(a.visits[0].at)); });
    } else {
      /* Still-to-try first: that is what this page is for. */
      savedRows.sort(function (a, b) {
        return (b.want - a.want) || a.place.name.localeCompare(b.place.name);
      });
    }
    $('saved-sub').textContent = counts.want + ' to try · ' + counts.fav + ' favorite' + (counts.fav === 1 ? '' : 's') +
      ' · ' + counts.visited + ' visited';
    if (!savedRows.length) {
      var empty = {
        all: 'Nothing here yet. Open a place and tap ⭐ or 👀.',
        want: 'Nothing you want to try yet. Open a place and tap 👀.',
        fav: 'No favorites yet. Open a place and tap ⭐.',
        nope: 'No nopes yet. Open a place and tap 💩 for somewhere you would not recommend.',
        visited: 'No orders logged yet. Tap “I’m here right now” when you’re at a place.'
      };
      $('saved-list').innerHTML = '<p class="empty-state">' + empty[savedFilter] + '</p>';
      return;
    }
    $('saved-list').innerHTML = savedRows.map(function (row, i) {
      var p = row.place;
      var pills = '';
      if (row.nope) pills += '<span class="pill pill-nope">💩 Nope</span>';
      if (row.want) pills += '<span class="pill pill-want">👀 Want to try</span>';
      if (row.fav) pills += '<span class="pill pill-saved">⭐ Favorite</span>';
      if (hhNow(p)) pills += '<span class="pill pill-hh on">Happy hour now</span>';
      var open = openBlurb(p);
      if (open) pills += '<span class="pill ' + (open === 'Closed now' ? 'pill-closed' : 'pill-open') + '">' + escapeHtml(open) + '</span>';
      var rating = getRating(p);
      if (rating) pills += '<span class="pill pill-stars">' + starsText(rating) + '</span>';
      var meta = [cuisineLabel(p), p.neighborhood].filter(Boolean);
      var last = row.visits[0];
      var lastLine = last
        ? row.visits.length + ' order' + (row.visits.length === 1 ? '' : 's') + ' · last ' + fmtMoney(visitTotal(last)) +
          ' on ' + fmtWhen(last.at).split(' · ')[0]
        : '';
      return '<button type="button" class="place-card saved-card" data-saved-idx="' + i + '">' +
        '<span class="name"><span class="name-text">' + escapeHtml(p.name) + '</span>' + beenBadgeHtml(p) + '</span>' +
        '<span class="tag-row">' + kindTagsHtml(p) +
        (meta.length ? '<span class="pick-hood">' + escapeHtml(meta.join(' · ')) + '</span>' : '') + '</span>' +
        '<span class="pill-row">' + pills + '</span>' +
        (lastLine ? '<span class="meta">' + escapeHtml(lastLine) + '</span>' : '') + '</button>';
    }).join('');
  }

  function openSaved() {
    showScreen('screen-saved');
    renderSaved();
  }

  function initSaved() {
    $('saved-back').addEventListener('click', openHome);
    $('saved-filters').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-saved-filter]');
      if (!btn) return;
      savedFilter = btn.getAttribute('data-saved-filter');
      renderSaved();
    });
    $('saved-list').addEventListener('click', function (e) {
      var card = e.target.closest('[data-saved-idx]');
      var row = card && savedRows[+card.getAttribute('data-saved-idx')];
      if (row) openDetail(row.place);
    });
  }

  /* ---------- Help me decide ---------- */

  var DECIDE_SETTINGS_KEY = 'coffee-drinks-decide-v1';
  var CUISINES = [
    { id: 'mexican', label: 'Mexican' },
    { id: 'thai', label: 'Thai' },
    { id: 'pizza', label: 'Pizza' },
    { id: 'bar', label: 'Bar food' },
    { id: 'cafe', label: 'Cafe' },
    { id: 'indian', label: 'Indian' },
    { id: 'chinese', label: 'Chinese' },
    { id: 'japanese', label: 'Japanese / sushi' },
    { id: 'italian', label: 'Italian' },
    { id: 'vietnamese', label: 'Vietnamese' },
    { id: 'greek', label: 'Greek' },
    { id: 'korean', label: 'Korean' },
    { id: 'seafood', label: 'Seafood' },
    { id: 'burgers', label: 'Burgers' },
    { id: 'mediterranean', label: 'Mediterranean' }
  ];
  var CUISINE_RE = {
    mexican: /mexican|taco|taqueria|cantina|burrito|quesadilla|tex-mex/,
    thai: /\bthai\b|pad thai/,
    pizza: /pizza|pizzeria/,
    bar: /\bbar\b|pub\b|tavern|wings|happy hour/,
    cafe: /\bcafe\b|caf\u00e9|coffee|bakery|brunch/,
    indian: /indian|tandoor|naan|tikka|curry/,
    chinese: /chinese|szechuan|sichuan|dim sum|dumpling/,
    japanese: /japanese|sushi|ramen|izakaya/,
    italian: /italian|pasta|trattoria|osteria/,
    vietnamese: /vietnamese|\bpho\b|banh mi/,
    greek: /greek|gyro|souvlaki/,
    korean: /korean|bibimbap|korean bbq/,
    seafood: /seafood|oyster|crab/,
    burgers: /burger/,
    mediterranean: /mediterranean|falafel|hummus|lebanese/
  };

  function loadDecideSettings() {
    try {
      var raw = localStorage.getItem(DECIDE_SETTINGS_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return {
        uberOne: !!parsed.uberOne,
        dashPass: !!parsed.dashPass,
        grubhubPlus: !!parsed.grubhubPlus
      };
    } catch (e) {
      return { uberOne: false, dashPass: false, grubhubPlus: false };
    }
  }

  function saveDecideSettings(s) {
    try { localStorage.setItem(DECIDE_SETTINGS_KEY, JSON.stringify(s)); } catch (e) { /* private mode */ }
  }

  function placeTags(p, kind) {
    var text = ((p.name || '') + ' ' + (p.cuisine || '') + ' ' + (p.description || '') + ' ' + (p.hoursNote || '')).toLowerCase();
    var tags = [];
    CUISINES.forEach(function (c) {
      if (CUISINE_RE[c.id] && CUISINE_RE[c.id].test(text)) tags.push(c.id);
    });
    if (kind === 'coffee' && tags.indexOf('cafe') < 0) tags.push('cafe');
    if (kind === 'drinks' && tags.indexOf('bar') < 0) tags.push('bar');
    return tags;
  }

  function isBreakfastPlace(p) {
    var text = ((p.name || '') + ' ' + (p.cuisine || '') + ' ' + (p.description || '') + ' ' +
      (p.featureLabel || '') + ' ' + (p.hoursNote || '')).toLowerCase();
    return /breakfast|bagel|brunch|biscuit|pancake|\bdiner\b/.test(text);
  }

  var DECIDE_INTENTS = {
    coffee: 'Going for coffee',
    breakfast: 'Going for breakfast',
    drinks: 'Drinks + happy hours',
    near: 'Places near'
  };

  function initDecide() {
    var settings = loadDecideSettings();
    var session = { service: 'dine', handoff: 'dine', nogo: {}, intent: '' };
    var results = [];
    var selected = 0;
    var map = null;
    var pinLayer = null;
    var lineLayer = null;
    var here = null;
    var awaitingFix = false;
    var box = $('decide-cuisines');
    box.innerHTML = CUISINES.map(function (c) {
      return '<label><input type="checkbox" data-nogo="' + c.id + '" /> ' + escapeHtml(c.label) + '</label>';
    }).join('');

    function setStep(name) {
      document.querySelectorAll('[data-decide-step]').forEach(function (el) {
        el.hidden = el.getAttribute('data-decide-step') !== name;
      });
      $('decide-wizard').hidden = false;
      $('decide-results').hidden = true;
      var sub = $('decide-sub');
      if (name === 'service') sub.textContent = 'Pick a trip';
      else if (name === 'handoff') sub.textContent = 'Pickup or delivery';
      else sub.textContent = 'Skip anything you don\u2019t want';
    }

    function ensureMap() {
      if (map || typeof L === 'undefined' || typeof PhillyWalkMap === 'undefined') return;
      map = L.map('map-decide', {
        zoomControl: false,
        attributionControl: true,
        minZoom: PhillyWalkMap.minZoom,
        maxZoom: 19,
        maxBounds: PhillyWalkMap.panLatLngBounds(),
        maxBoundsViscosity: PhillyWalkMap.maxBoundsViscosity
      }).setView([PhillyWalkMap.center.lat, PhillyWalkMap.center.lng], PhillyWalkMap.defaultZoom);
      PhillyWalkMap.addTiles(map);
      PhillyWalkMap.applyLimits(map);
      PhillyWalkMap.ensurePinPane(map);
      PhillyWalkMap.bindZoomLabels(map);
      L.control.zoom({ position: 'bottomleft' }).addTo(map);
      pinLayer = L.layerGroup().addTo(map);
      lineLayer = L.layerGroup().addTo(map);
      here = PhillyWalkMap.attachHereControl(map, {
        onChange: function (state) {
          if (awaitingFix && state && state.active && !state.locating) {
            awaitingFix = false;
            if (!PhillyWalkMap.contains(state.lat, state.lng)) {
              here.clear();
              toast('Outside Philly — showing places by hours');
              buildResults(null);
            } else {
              buildResults(state);
            }
          }
        },
        onError: function () {
          awaitingFix = false;
          toast('No location — showing places that are open in Philly');
          buildResults(null);
        }
      });
    }

    function kindColor(kind) {
      if (kind === 'coffee') return COLOR_COFFEE;
      if (kind === 'drinks') return COLOR_BAR;
      return COLOR_FOOD;
    }

    function kindLabel(kind) {
      if (kind === 'coffee') return 'Cafe';
      if (kind === 'drinks') return 'Bar';
      return 'Restaurant';
    }

    function orderButtons(p) {
      if (session.handoff !== 'pickup' && session.handoff !== 'delivery') return '';
      var q = encodeURIComponent((p.name || 'restaurant') + ' Philadelphia');
      var rows = [
        { href: 'https://www.ubereats.com/search?q=' + q, label: 'Search Uber Eats', on: settings.uberOne, note: 'Uber One' },
        { href: 'https://www.doordash.com/search/store/' + encodeURIComponent(p.name || '') + '/', label: 'Search DoorDash', on: settings.dashPass, note: 'DashPass' },
        { href: 'https://www.grubhub.com/search?queryText=' + q, label: 'Search Grubhub', on: settings.grubhubPlus, note: 'Grubhub+' }
      ];
      return rows.map(function (r) {
        return '<a href="' + r.href + '" target="_blank" rel="noopener">' + r.label +
          (r.on ? '<span class="member-note">You have ' + r.note + '</span>' : '') + '</a>';
      }).join('');
    }

    function siteButtons(p) {
      var html = '';
      var web = p.website || p.hh_menu;
      var ig = p.instagramUrl || p.instagram;
      if (web) html += '<a href="' + escapeHtml(web) + '" target="_blank" rel="noopener">Website</a>';
      if (ig) html += '<a href="' + escapeHtml(ig) + '" target="_blank" rel="noopener">Instagram</a>';
      if (p.featureUrl && p.featureUrl !== ig) {
        html += '<a href="' + escapeHtml(p.featureUrl) + '" target="_blank" rel="noopener">' + escapeHtml(p.featureLabel || 'Link') + '</a>';
      }
      return html;
    }

    function walkMinutes(meters) {
      if (meters == null) return null;
      return Math.max(1, Math.round(meters / PhillyWalkMap.WALK_M_PER_MIN));
    }

    function renderBubbles() {
      var el = $('decide-bubbles');
      if (!results.length) {
        el.innerHTML = '<p class="decide-empty">Nothing matched nearby. Restart and try another trip, or a wider area.</p>';
        return;
      }
      el.innerHTML = results.map(function (p, i) {
        var walk = walkMinutes(p._meters);
        var walkLabel = walk != null ? (walk + ' min') : (p._open ? 'Open' : 'Walk n/a');
        return '<button type="button" class="decide-row' + (i === selected ? ' is-on' : '') + '" data-pick="' + i + '">' +
          '<span class="decide-num' + (i === selected ? ' is-on' : '') + '" aria-hidden="true">' + (i + 1) + '</span>' +
          '<span class="decide-row-name">' + escapeHtml(p.name) + '</span>' +
          '<span class="decide-row-walk">' + escapeHtml(walkLabel) + '</span></button>';
      }).join('');
    }

    function renderPins() {
      if (!pinLayer || typeof L === 'undefined') return;
      pinLayer.clearLayers();
      lineLayer.clearLayers();
      var user = here && here.getState();
      results.forEach(function (p, i) {
        var on = i === selected;
        var size = on ? 34 : 28;
        var marker = L.marker([p.lat, p.lng], {
          icon: L.divIcon({
            className: 'philly-pin-icon decide-num-pin',
            html: '<div class="decide-num' + (on ? ' is-on' : '') + '">' + (i + 1) + '</div>',
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2]
          }),
          pane: 'pins',
          bubblingMouseEvents: false,
          zIndexOffset: on ? 900 : 500
        });
        marker.on('click', function () { selectResult(i, true); });
        pinLayer.addLayer(marker);
      });
      var pick = results[selected];
      if (pick && user && user.active) {
        lineLayer.addLayer(L.polyline([[user.lat, user.lng], [pick.lat, pick.lng]], {
          color: '#0f766e',
          weight: 3,
          opacity: 0.85,
          dashArray: '6 6'
        }));
      }
    }

    refreshDecidePins = function () { renderPins(); };

    function fitAll(user) {
      if (!map || !results.length) return;
      var pts = results.map(function (p) { return [p.lat, p.lng]; });
      if (user && user.active) pts.push([user.lat, user.lng]);
      map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 15 });
    }

    function fitPair(user, p) {
      if (!map || !user || !p) return;
      map.fitBounds(L.latLngBounds([[user.lat, user.lng], [p.lat, p.lng]]), { padding: [48, 48], maxZoom: 16 });
    }

    function selectResult(i, openSheet) {
      if (!results[i]) return;
      selected = i;
      renderBubbles();
      renderPins();
      var card = document.querySelector('.decide-row[data-pick="' + i + '"]');
      if (card) card.scrollIntoView({ block: 'nearest' });
      if (openSheet) {
        openDetail(results[i]._place);
        var extra = $('detail-links');
        if (extra && (session.handoff === 'pickup' || session.handoff === 'delivery')) {
          extra.insertAdjacentHTML('beforeend', orderButtons(results[i]));
        }
      }
    }

    function hoursRank(p) {
      if (p._open) return 0;
      if (!p._hasHours) return 1;
      return 2;
    }

    function matchesIntent(p) {
      if (session.intent === 'coffee') return !!p.kinds.coffee;
      if (session.intent === 'breakfast') return isBreakfastPlace(p);
      if (session.intent === 'drinks') return !!(p.kinds.drinks || hasSchedule(p));
      return true;
    }

    function gather(user) {
      var minutes = session.intent ? (session._radiusMin || 15) : (session.handoff === 'delivery' ? 100 : 10);
      var limit = user ? (session.handoff === 'delivery' && !session.intent ? 8000 : minutes * PhillyWalkMap.WALK_M_PER_MIN) : Infinity;
      var seen = {};
      var list = [];
      allPlaces.forEach(function (p) {
        if (!hasCoords(p)) return;
        if (!matchesIntent(p)) return;
        var key = nameKey(p.name);
        if (!key || seen[key]) return;
        var kind = primaryKind(p);
        var tags = placeTags(p, kind);
        if (!session.intent && tags.some(function (t) { return session.nogo[t]; })) return;
        var meters = user ? PhillyWalkMap.haversineMeters(user.lat, user.lng, p.lat, p.lng) : null;
        if (user && meters > limit) return;
        seen[key] = true;
        var copy = Object.assign({}, p);
        copy._place = p;
        copy._kind = kind;
        copy._meters = meters;
        copy._tags = tags;
        copy._open = isOpenNowHours(p.hours);
        copy._hasHours = hasAnyHours(p.hours);
        list.push(copy);
      });
      list.sort(function (a, b) {
        if (session.intent === 'drinks') {
          var ah = hhNow(a) ? 0 : (hasSchedule(a) ? 1 : 2);
          var bh = hhNow(b) ? 0 : (hasSchedule(b) ? 1 : 2);
          if (ah !== bh) return ah - bh;
        }
        if (session.intent && user && a._meters != null && b._meters != null && a._meters !== b._meters) {
          return a._meters - b._meters;
        }
        var rank = hoursRank(a) - hoursRank(b);
        if (rank) return rank;
        if (user && a._meters != null && b._meters != null && a._meters !== b._meters) return a._meters - b._meters;
        return a.name.localeCompare(b.name);
      });
      return list.slice(0, 8);
    }

    function centerSnapshot(user) {
      if (!map) return;
      if (user && user.active) {
        var far = 0;
        results.forEach(function (p) { if (p._meters > far) far = p._meters; });
        var zoom = far > 1400 ? 14 : 15;
        map.setView([user.lat, user.lng], zoom);
        return;
      }
      if (results.length) fitAll(null);
      else map.setView([PhillyWalkMap.center.lat, PhillyWalkMap.center.lng], PhillyWalkMap.defaultZoom);
    }

    function buildResults(user) {
      session.remote = !user;
      if (session.intent) session._radiusMin = 15;
      results = gather(user);
      if (user && session.intent && results.length < 4) {
        session._radiusMin = 25;
        results = gather(user);
      }
      if (user && !results.length && !session.intent) {
        session.remote = true;
        user = null;
        results = gather(null);
      }
      selected = 0;
      ensureMap();
      $('decide-wizard').hidden = true;
      $('decide-results').hidden = false;
      var label = DECIDE_INTENTS[session.intent] ||
        (session.service === 'dine' ? 'Eat in' : (session.handoff === 'delivery' ? 'Delivery' : 'Pickup'));
      $('decide-sub').textContent = session.remote
        ? (label + ' \u00b7 open in Philly')
        : (label + ' \u00b7 ' + results.length + ' around you');
      var located = user;
      if (here && located && located.active && session.handoff !== 'delivery') {
        here.setMinutes(session._radiusMin || 10);
      }
      setTimeout(function () {
        if (!map) return;
        map.invalidateSize();
        renderBubbles();
        renderPins();
        centerSnapshot(located && located.active ? located : null);
      }, 40);
    }

    function readNogo() {
      session.nogo = {};
      box.querySelectorAll('[data-nogo]').forEach(function (input) {
        if (input.checked) session.nogo[input.getAttribute('data-nogo')] = true;
      });
    }

    function askLocation() {
      readNogo();
      ensureMap();
      if (!here) {
        toast('Map failed to load');
        return;
      }
      $('decide-wizard').hidden = true;
      $('decide-results').hidden = false;
      $('decide-sub').textContent = 'Finding you\u2026';
      $('decide-bubbles').innerHTML = '<p class="decide-empty">Checking location. If you are outside Philly, options use who’s open.</p>';
      awaitingFix = true;
      setTimeout(function () {
        map.invalidateSize();
        here.locate();
      }, 40);
    }

    function openDecide() {
      showScreen('screen-decide');
      session = { service: 'dine', handoff: 'dine', nogo: {}, intent: '' };
      results = [];
      box.querySelectorAll('input').forEach(function (input) { input.checked = false; });
      setStep('service');
    }

    function syncMemberInputs() {
      document.querySelectorAll('#decide-settings-overlay [data-member]').forEach(function (input) {
        input.checked = !!settings[input.getAttribute('data-member')];
      });
    }

    $('pick-decide').addEventListener('click', openDecide);
    $('eat-decide').addEventListener('click', openDecide);
    $('decide-back').addEventListener('click', openHome);
    $('decide-restart').addEventListener('click', openDecide);
    document.querySelector('[data-decide-step="service"]').addEventListener('click', function (e) {
      var intentBtn = e.target.closest('[data-intent]');
      if (intentBtn) {
        session.intent = intentBtn.getAttribute('data-intent');
        session.service = 'dine';
        session.handoff = 'dine';
        session.nogo = {};
        askLocation();
        return;
      }
      var btn = e.target.closest('[data-service]');
      if (!btn) return;
      session.intent = '';
      session.service = btn.getAttribute('data-service');
      if (session.service === 'takeout') setStep('handoff');
      else {
        session.handoff = 'dine';
        setStep('nogo');
      }
    });
    document.querySelector('[data-decide-step="handoff"]').addEventListener('click', function (e) {
      var prev = e.target.closest('[data-decide-prev]');
      if (prev) { setStep('service'); return; }
      var btn = e.target.closest('[data-handoff]');
      if (!btn) return;
      session.handoff = btn.getAttribute('data-handoff');
      setStep('nogo');
    });
    $('decide-nogo-back').addEventListener('click', function () {
      setStep(session.service === 'takeout' ? 'handoff' : 'service');
    });
    $('decide-nogo-next').addEventListener('click', askLocation);
    $('decide-bubbles').addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      var card = e.target.closest('[data-pick]');
      if (!card) return;
      var i = +card.getAttribute('data-pick');
      selectResult(i, selected === i);
    });
    $('decide-settings').addEventListener('click', function () {
      syncMemberInputs();
      $('decide-settings-overlay').hidden = false;
    });
    $('decide-settings-close').addEventListener('click', function () {
      $('decide-settings-overlay').hidden = true;
    });
    $('decide-settings-overlay').addEventListener('click', function (e) {
      if (e.target.id === 'decide-settings-overlay') e.currentTarget.hidden = true;
    });
    $('decide-settings-overlay').addEventListener('change', function (e) {
      var input = e.target.closest('[data-member]');
      if (!input) return;
      settings[input.getAttribute('data-member')] = input.checked;
      saveDecideSettings(settings);
      if (!$('decide-results').hidden) renderBubbles();
    });
  }

  /* ---------- Wiring ---------- */

  function wireUi() {
    modes.coffee = createMode({
      screenId: 'screen-coffee',
      mapId: 'map-coffee',
      getPlaces: function () { return placesOf('coffee'); },
      pinColor: pinColorByHours,
      subtitle: function (list) {
        return list.length + ' cafes · green open · red closed · grey no hours';
      }
    });
    modes.eat = createMode({
      screenId: 'screen-eat',
      mapId: 'map-eat',
      getPlaces: eatPlaces,
      filter: function (p, f) {
        if (f === 'food') return !!p.kinds.food;
        if (f === 'drinks') return !!p.kinds.drinks;
        if (f === 'coffee') return !!p.kinds.coffee;
        if (f === 'hh') return hasSchedule(p);
        if (f === 'lunch' || f === 'dinner') return !!p.kinds.food && matchesMeal(p, f);
        if (f === 'been') return hasBeen(p);
        if (f === 'unseen') return !hasBeen(p);
        return true;
      },
      pinColor: function (p) { return hhNow(p) ? COLOR_HH_NOW : pinColorByHours(p); },
      metaLead: cuisineLabel,
      badge: function (p) {
        if (hasSchedule(p)) {
          return hhNow(p) ? '<span class="hh-pill on">HH now</span>' : '<span class="hh-pill">HH</span>';
        }
        if (p.meal === 'lunch') return '<span class="meal-pill lunch">Lunch</span>';
        if (p.meal === 'dinner') return '<span class="meal-pill dinner">Dinner</span>';
        return '';
      },
      subtitle: function (list) {
        var now = list.filter(hhNow).length;
        return list.length + ' places' + (now ? ' · ' + now + ' HH now' : '');
      }
    });

    $('pick-review').addEventListener('click', function () { openReview('review'); });
    if ($('pick-eat-slider')) $('pick-eat-slider').addEventListener('click', function () { openReview('eat'); });
    $('slider-modes').addEventListener('click', function (e) {
      var modeBtn = e.target.closest('[data-slider-mode]');
      if (modeBtn) setSliderMode(modeBtn.getAttribute('data-slider-mode'));
    });
    $('ranked-list').addEventListener('click', function (e) {
      var row = e.target.closest('[data-ranked-key]');
      if (!row) return;
      var place = placeByPersonalKey(row.getAttribute('data-ranked-key'));
      if (!place) return;
      var moveBtn = e.target.closest('[data-ranked-move]');
      if (moveBtn) moveRank(place, parseInt(moveBtn.getAttribute('data-ranked-move'), 10));
      else if (e.target.closest('[data-ranked-remove]')) toggleSliderFav(place);
      else { nearPressKey = ''; openDetail(place); return; }
      if ($('review-sub')) $('review-sub').textContent = rankedFavorites().length + ' favorites';
      renderRanked();
      renderHomeList();
      refreshOpenViews();
    });
    $('review-back').addEventListener('click', openHome);
    $('review-export').addEventListener('click', exportReview);
    $('review-filters').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-review-filter]');
      if (!btn) return;
      reviewFilter = btn.getAttribute('data-review-filter');
      reviewIndex = 0;
      document.querySelectorAll('#review-filters [data-review-filter]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      renderReview();
    });
    $('review-hood').addEventListener('change', function (e) {
      reviewHood = e.target.value;
      reviewIndex = 0;
      renderReview();
    });
    $('review-deck').addEventListener('click', function (e) {
      if (e.target.closest('#review-map')) return; /* dragging the map pans only */
      var nearBtn = e.target.closest('[data-near-key]');
      if (nearBtn) {
        handleNearPress(currentPool()[reviewIndex], placeByPersonalKey(nearBtn.getAttribute('data-near-key')));
        return;
      }
      var kindBtn = e.target.closest('[data-kind]');
      if (kindBtn) {
        var currentKind = currentPool()[reviewIndex];
        if (currentKind) setReviewKind(currentKind, kindBtn.getAttribute('data-kind'));
        return;
      }
      if (e.target.closest('[data-been]')) {
        var current = currentPool()[reviewIndex];
        if (!current) return;
        var row = personalOf(current);
        if (row.been) savePersonal(current, { been: false, beenAt: '' });
        else savePersonal(current, { been: true, beenAt: todayISO() });
        renderReview();
        renderHomeList();
        refreshOpenViews();
        return;
      }
      var currentCard = currentPool()[reviewIndex];
      if (e.target.closest('[data-slider-fav]') && currentCard) {
        toggleSliderFav(currentCard);
        renderReview();
        renderHomeList();
        refreshOpenViews();
        return;
      }
      var rankBtn = e.target.closest('[data-rank-move]');
      if (rankBtn && currentCard) {
        moveRank(currentCard, parseInt(rankBtn.getAttribute('data-rank-move'), 10));
        renderReview();
        return;
      }
      var eatBtn = e.target.closest('[data-eat-action]');
      if (eatBtn && currentCard) {
        var eatAction = eatBtn.getAttribute('data-eat-action');
        if (eatAction === 'fav') toggleSliderFav(currentCard);
        if (eatAction === 'want') toggleMark(currentCard, 'want');
        if (eatAction === 'pass') {
          reviewIndex = Math.min(currentPool().length - 1, reviewIndex + 1);
        }
        renderReview();
        renderHomeList();
        refreshOpenViews();
        return;
      }
      var pencil = e.target.closest('[data-link-edit]');
      if (pencil) {
        var lk = pencil.getAttribute('data-link-edit');
        reviewLinkEdit = reviewLinkEdit === lk ? '' : lk;
        renderReview();
        var inp = document.querySelector('#review-card [data-link]');
        if (inp) { inp.focus(); inp.select(); }
        return;
      }
      if (e.target.closest('[data-link-save]')) {
        var saveInput = document.querySelector('#review-card [data-link]');
        if (saveInput) saveInput.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }
      var favBtn = e.target.closest('#review-fav');
      if (favBtn && currentCard) { toggleSliderFav(currentCard); renderReview(); renderHomeList(); refreshOpenViews(); return; }
      var btn = e.target.closest('[data-decision]');
      if (btn) { decideReview(btn.getAttribute('data-decision')); return; }
      /* Pressing the card itself (not a control/link/input) opens it expanded. */
      if (currentCard && e.target.closest('#review-card') &&
          !e.target.closest('button, a, input, textarea, select, label') &&
          Date.now() - reviewSwipeAt > 400) {
        nearPressKey = '';
        openDetail(currentCard);
      }
    });
    $('review-deck').addEventListener('input', function (e) {
      var current = currentPool()[reviewIndex];
      if (!current) return;
      if (e.target.id === 'review-note') savePersonal(current, { note: e.target.value });
      if (e.target.id === 'review-hh') savePersonal(current, { hhNote: e.target.value });
    });
    $('review-deck').addEventListener('change', function (e) {
      var input = e.target.closest('[data-link]');
      if (!input) return;
      var current = currentPool()[reviewIndex];
      if (!current) return;
      var key = input.getAttribute('data-link');
      var value = input.value.trim();
      var links = Object.assign({}, personalOf(current).links || {});
      links[key] = value;
      savePersonal(current, { links: links });
      applyLinkField(current, key, value);
      reviewLinkEdit = '';
      renderReview();
      toast(value ? 'Link saved on this phone' : 'Link cleared');
    });
    $('review-prev').addEventListener('click', function () {
      reviewIndex = Math.max(0, reviewIndex - 1);
      renderReview();
    });
    $('review-next').addEventListener('click', function () {
      var list = currentPool();
      reviewIndex = Math.min(Math.max(0, list.length - 1), reviewIndex + 1);
      renderReview();
    });
    $('review-deck').addEventListener('touchstart', function (e) {
      if (e.target.closest('#review-map, input, textarea, button, a, select')) {
        reviewTouchX = null;
        return;
      }
      reviewTouchX = e.changedTouches[0].clientX;
    }, { passive: true });
    $('review-deck').addEventListener('touchend', function (e) {
      if (reviewTouchX == null) return;
      var dx = e.changedTouches[0].clientX - reviewTouchX;
      var list = currentPool();
      if (dx < -50) reviewIndex = Math.min(list.length - 1, reviewIndex + 1);
      else if (dx > 50) reviewIndex = Math.max(0, reviewIndex - 1);
      else return;
      reviewSwipeAt = Date.now(); /* the click after a swipe must not open the next card */
      renderReview();
    }, { passive: true });
    $('pick-coffee').addEventListener('click', function () { modes.coffee.show(); });
    $('pick-eat').addEventListener('click', openMapFromHome);
    $('home-map').addEventListener('click', openMapFromHome);
    $('pick-saved').addEventListener('click', openSaved);
    initDecide();
    initLog();
    initSaved();

    if ($('intent-now')) $('intent-now').addEventListener('click', function () {
      homeIntent='now'; $('intent-now').setAttribute('aria-pressed','true'); $('intent-plan').setAttribute('aria-pressed','false');
      homeSel.open=true; syncHomeChips(); setHomeView('maplist');
      if (!homeFix) locateHome(); else renderHomeList();
      if ($('home-bento')) $('home-bento').scrollIntoView({behavior:'smooth',block:'start'});
    });
    if ($('intent-plan')) $('intent-plan').addEventListener('click', function () {
      homeIntent='plan'; $('intent-plan').setAttribute('aria-pressed','true'); $('intent-now').setAttribute('aria-pressed','false');
      openFind(1);
    });
    /* v76 guided rail wiring */
    document.querySelectorAll('[data-guide-step]').forEach(function (b) {
      b.addEventListener('click', function () { setGuideStep(b.getAttribute('data-guide-step')); });
    });
    if ($('guide-save-jump')) $('guide-save-jump').addEventListener('click', function () {
      setGuideStep('saved');
      var n = $('saved-search-name'); if (n) { n.value = ''; n.placeholder = savedSearchAutoName(); }
    });
    if ($('guide-refresh-map')) $('guide-refresh-map').addEventListener('click', function () {
      homeMapMode = true; homeTopKey = ''; homeMapStale = false; homeSliderIdx = 0; renderHomeList();
      if ($('home-bento')) $('home-bento').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    if ($('guide-drop-pin')) $('guide-drop-pin').addEventListener('click', function () {
      guidePinArmed = !guidePinArmed;
      this.setAttribute('aria-pressed', guidePinArmed ? 'true' : 'false');
      this.textContent = guidePinArmed ? 'Tap the map…' : '📌 Drop a pin';
      var st = $('guide-pin-status');
      if (st) st.textContent = guidePinArmed ? 'Tap anywhere on the map below to drop your pin there.' : 'Pin drop cancelled.';
      if (guidePinArmed && $('home-bento')) $('home-bento').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    if ($('guide-locate')) $('guide-locate').addEventListener('click', function () {
      homeSel.near = true; syncHomeChips();
      if (homeScrollMap) {
        dropMePin(homeScrollMap, homeMe, function (lat, lng) {
          homeScrollFramed = true;
          placeHomePin(lat, lng, 'Your location');
        });
      } else locateHome();
    });
    if ($('saved-search-save')) $('saved-search-save').addEventListener('click', function () {
      var n = $('saved-search-name');
      var item = currentSavedSearch(n && n.value.trim());
      var list = loadSavedSearches();
      list = list.filter(function (x) { return x.name.toLowerCase() !== item.name.toLowerCase(); });
      list.unshift(item); storeSavedSearches(list.slice(0, 24));
      if (n) n.value = '';
      savedSearchUndo = null; renderSavedSearches();
      toast('Saved: ' + item.name);
    });
    if ($('saved-searches')) $('saved-searches').addEventListener('click', function (e) {
      var list = loadSavedSearches();
      if (e.target.closest('[data-saved-undo]') && savedSearchUndo) {
        list.splice(Math.min(savedSearchUndo.index, list.length), 0, savedSearchUndo.item);
        storeSavedSearches(list); savedSearchUndo = null; renderSavedSearches(); return;
      }
      var del = e.target.closest('[data-saved-del]');
      if (del) {
        var di = +del.getAttribute('data-saved-del');
        savedSearchUndo = { item: list[di], index: di };
        list.splice(di, 1); storeSavedSearches(list); renderSavedSearches();
        toast('Deleted — Undo is in the list');
        return;
      }
      var apply = e.target.closest('[data-saved-apply]');
      if (apply) applySavedSearch(list[+apply.getAttribute('data-saved-apply')]);
    });
    renderSavedSearches();
    if ($('bento-detail')) $('bento-detail').addEventListener('click', function (e) {
      var p=homeRows.filter(function(x){return personalKey(x)===homeSelectedKey;})[0]; if(!p) return;
      var mark=e.target.closest('[data-bento-mark]');
      if(mark){ toggleMark(p,mark.getAttribute('data-bento-mark')); renderBentoDetail(p); refreshOpenViews(); return; }
      if(e.target.closest('[data-bento-full]')) openDetail(p);
    });
    $('home-filters').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-home-filter]');
      if (!btn) return;
      var name = btn.getAttribute('data-home-filter');
      if (name === 'all') { if ($('home-search-map')) $('home-search-map').value = ''; if ($('home-search-all')) $('home-search-all').value = ''; homeSel = {}; homeHoods = {}; homeQuick = {}; homeHoodsBuiltFor = ''; document.querySelectorAll('#home-quick [data-quick]').forEach(function(b){ b.classList.remove('active'); b.setAttribute('aria-pressed','false'); }); }
      else if (name === 'near' && !homeSel.near && !homeFix) { homeSel.near = true; syncHomeChips(); locateHome(); return; }
      else if (homeSel[name]) delete homeSel[name]; else homeSel[name] = true;
      homeSliderIdx = 0;
      syncHomeChips();
      renderHomeList();
    });
    $('home-hoods').addEventListener('click', function (e) {
      var fav = e.target.closest('[data-hood-fav]');
      if (fav) { toggleHoodFav(fav.getAttribute('data-hood-fav')); return; }
      var btn = e.target.closest('[data-home-hood]'); if (!btn) return;
      toggleHomeHood(btn.getAttribute('data-home-hood'), false); /* solo-first, map+columns sync */
    });
    if ($('area-clear')) $('area-clear').addEventListener('click', function () {
      homeHoods = {}; homeHoodsBuiltFor = ''; buildHomeHoods(); syncHomeHoodSel();
      drawAreaHoodOutlines(); drawHoodPickerOutlines(); renderHoodPickerTable(); renderArrangeLists(); renderHomeList();
    });
    document.querySelectorAll('[data-arrange-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        arrangeByHood = !arrangeByHood;
        if (arrangeByHood && !Object.keys(homeHoods).some(function (k) { return homeHoods[k]; })) toast('Pick a neighborhood first');
        renderArrangeLists();
      });
    });
    document.querySelectorAll('[data-dir-scope]').forEach(function (b) {
      b.addEventListener('click', function () {
        dirScope = b.getAttribute('data-dir-scope');
        document.querySelectorAll('[data-dir-scope]').forEach(function (x) {
          var on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var allInp = $('home-search-all'), mapInp = $('home-search-map');
        if (allInp) allInp.closest('.dir-search').hidden = dirScope !== 'all';
        if (mapInp) mapInp.closest('.dir-search').hidden = dirScope !== 'map';
        renderNameDirectory();
        var inp = dirScope === 'map' ? mapInp : allInp; if (inp) inp.focus();
      });
    });
    document.addEventListener('click', function (e) {
      var row = e.target.closest('[data-dir-key]'); if (!row) return;
      openDirectoryPlace(placeByPersonalKey(row.getAttribute('data-dir-key')));
    });
    $('home-update-map').addEventListener('click', function () { homeMapMode = true; homeTopKey = ''; homeMapStale = false; homeSliderIdx = 0; renderHomeList(); });
    $('home-slide-map').addEventListener('click', function () { homeSlideMode = 'map'; homeSliderIdx = 0; setHomeView('slider'); });
    $('home-slide-all').addEventListener('click', function () { homeSlideMode = 'all'; homeSliderIdx = 0; setHomeView('slider'); });
    $('home-search-map').addEventListener('input', function () { if (this.value) $('home-search-all').value = ''; homeSliderIdx = 0; renderHomeList(); renderNameDirectory(); });
    $('home-search-all').addEventListener('input', function () { if (this.value) { $('home-search-map').value = ''; homeMapMode = false; } homeSliderIdx = 0; renderHomeList(); renderNameDirectory(); });
    $('home-quick').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-quick]');
      if (!btn) return;
      var k = btn.getAttribute('data-quick');
      homeQuick[k] = !homeQuick[k];
      btn.classList.toggle('active', !!homeQuick[k]);
      btn.setAttribute('aria-pressed', homeQuick[k] ? 'true' : 'false');
      homeSliderIdx = 0;
      renderHomeList();
    });
    if ($('home-slider-back')) $('home-slider-back').addEventListener('click', function () { setHomeView('maplist'); });
    if ($('home-filters-toggle')) $('home-filters-toggle').addEventListener('click', function () {
      var panel = $('home-filters-panel'); var open = panel.hidden;
      panel.hidden = !open; this.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    if ($('home-hood-open')) $('home-hood-open').addEventListener('click', openHoodPicker);
    if ($('hood-picker-done')) $('hood-picker-done').addEventListener('click', closeHoodPicker);
    if ($('hood-picker-clear')) $('hood-picker-clear').addEventListener('click', function () {
      homeHoods = {}; homeHoodsBuiltFor = ''; buildHomeHoods(); syncHomeHoodSel();
      drawHoodPickerOutlines(); renderHoodPickerTable(); drawAreaHoodOutlines(); renderArrangeLists();
    });
    if ($('hood-picker-table')) $('hood-picker-table').addEventListener('click', function (e) {
      var fav = e.target.closest('[data-hood-fav]');
      if (fav) { toggleHoodFav(fav.getAttribute('data-hood-fav')); return; }
      var row = e.target.closest('[data-hood-row]');
      if (row) toggleHomeHood(row.getAttribute('data-hood-row'), true);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && $('hood-picker') && !$('hood-picker').hidden) closeHoodPicker();
    });
    if ($('home-map-expand')) $('home-map-expand').addEventListener('click', function () {
      var grid = $('home-bento'); var expanded = grid.classList.toggle('map-expanded');
      this.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      this.textContent = expanded ? '⤡' : '⤢';
      this.setAttribute('aria-label', expanded ? 'Shrink map to half width' : 'Expand map across both columns');
      if (homeScrollMap) setTimeout(function () { homeScrollMap.invalidateSize(); }, 60);
    });
    $('home-slider-prev').addEventListener('click', function () { homeSliderIdx--; renderHomeSlider(); });
    $('home-slider-next').addEventListener('click', function () { homeSliderIdx++; renderHomeSlider(); });
    attachPhysicalSwipe($('home-slider'),
      function () { return document.querySelector('#home-slider-card .home-slider-card'); },
      function () { return homeSliderIdx > 0; },
      function () { return homeSliderIdx < homeSliderList().length - 1; },
      function (dir) { homeSliderIdx = Math.max(0, Math.min(homeSliderList().length - 1, homeSliderIdx + dir)); sliderHoodSel = ''; renderHomeSlider(); });
    $('home-slider-card').addEventListener('input', function (e) {
      var note = e.target.closest('[data-slider-note]'); if (!note) return;
      var p = homeSliderList()[homeSliderIdx]; if (p) savePersonal(p, { note: note.value });
    });
    $('home-slider-card').addEventListener('click', function (e) {
      var p = homeSliderList()[homeSliderIdx];
      if (!p) return;
      var nearBtn = e.target.closest('[data-near-key]');
      if (nearBtn) { handleNearPress(p, placeByPersonalKey(nearBtn.getAttribute('data-near-key'))); return; }
      if (handleSliderCardClick(e, p, renderHomeSlider)) return;
      if (e.target.closest('[data-home-detail]')) { nearPressKey = ''; openDetail(p); return; }
      if (!e.target.closest('button, a, input, .leaflet-container, .hood-bento')) {
        nearPressKey = '';
        openDetail(p);
      }
    });
    document.querySelectorAll('[data-home-tab]').forEach(function (b) {
      b.addEventListener('click', function () {
        homeListTab = b.getAttribute('data-home-tab'); homeSliderIdx = 0;
        if (homeListTab !== 'all' && $('home-search-all')) $('home-search-all').value = '';
        document.querySelectorAll('[data-home-tab]').forEach(function (x) {
          var on = x === b; x.classList.toggle('active', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        renderHomeList();
      });
    });
    $('home-list').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-home-idx]');
      if (!btn) return;
      var p = homeRows[+btn.getAttribute('data-home-idx')];
      if (p) selectHomePlace(p, { pan: true }); /* pin highlighted, detail tile below on scroll */
    });

    $('schedule-back').addEventListener('click', function () { goScreen(scheduleReturn); });
    function openCog() { $('cog-overlay').hidden = false; }
    function closeCog() { $('cog-overlay').hidden = true; }
    $('home-cog').addEventListener('click', openCog);
    $('eat-cog').addEventListener('click', openCog);
    $('cog-close').addEventListener('click', closeCog);
    $('cog-overlay').addEventListener('click', function (e) {
      if (e.target.id === 'cog-overlay') closeCog();
    });
    $('cog-schedule').addEventListener('click', function () {
      closeCog();
      openSchedule(currentScreen === 'screen-eat' ? 'screen-eat' : 'screen-home');
    });
    $('detail-close').addEventListener('click', closeDetail);
    var detailReview = $('detail-review');
    if (detailReview) {
      detailReview.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-detail-decision]');
        if (!btn || !detailPlace) return;
        setReviewDecision(detailPlace, btn.getAttribute('data-detail-decision'));
        openDetail(detailPlace);
      });
    }
    $('detail-note').addEventListener('input', function (e) {
      if (!detailPlace) return;
      savePersonal(detailPlace, { note: e.target.value });
      renderDetailNearAndComments(detailPlace);
    });
    $('detail-been').addEventListener('click', function () {
      if (!detailPlace) return;
      var row = personalOf(detailPlace);
      if (row.been) savePersonal(detailPlace, { been: false, beenAt: '' });
      else savePersonal(detailPlace, { been: true, beenAt: todayISO() });
      paintPersonal(detailPlace);
      renderDetailNearAndComments(detailPlace);
      renderHomeList();
      refreshOpenViews();
    });
    wireFind();
    $('detail-marks').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-bucket]');
      if (!btn || !detailPlace) return;
      toggleMark(detailPlace, btn.getAttribute('data-bucket'));
      refreshMarkButtons();
      renderDetailNearAndComments(detailPlace);
      refreshOpenViews();
    });
    $('detail-visits').addEventListener('click', function (e) {
      var del = e.target.closest('[data-del-visit]');
      if (!del || !window.confirm('Remove this order?')) return;
      var id = del.getAttribute('data-del-visit');
      store.visits = store.visits.filter(function (v) { return v.id !== id; });
      saveStore();
      renderVisits();
    });
    $('detail-overlay').addEventListener('click', function (e) {
      var nearOpen = e.target.closest('[data-near-open]');
      if (nearOpen) {
        var nearPlace = placeByPersonalKey(nearOpen.getAttribute('data-near-open'));
        nearPressKey = '';
        if (nearPlace) openDetail(nearPlace);
        return;
      }
      if (e.target.id === 'detail-overlay') closeDetail();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('detail-overlay').hidden) closeDetail();
      else if (!$('cog-overlay').hidden) closeCog();
    });

    var hhNowEl = $('filter-hh-now');
    daySel.addEventListener('change', function () {
      hhNowEl.checked = false;
      buildTimeOptions(daySel.value, +timeSel.value);
      renderGrid();
    });
    timeSel.addEventListener('change', function () {
      hhNowEl.checked = false;
      renderGrid();
    });
    nSel.addEventListener('change', renderGrid);
    $('schedule-search').addEventListener('input', renderGrid);
    hhNowEl.addEventListener('change', renderGrid);
    ['grid', 'summary'].forEach(function (id) {
      $(id).addEventListener('click', function (e) {
        var btn = e.target.closest('.rest-link');
        var p = btn && placeByKey[btn.getAttribute('data-key')];
        if (p) openDetail(p);
      });
    });
  }

  var FIND_KEY = 'coffee-drinks-find-v1';
  var findHoods = [];
  var findLayers = {};
  var findHoodMap = null;
  var findResultsMap = null;
  var findMe = { marker: null };
  var resultsMe = { marker: null };
  var findResultsLayer = null;
  var findMapExpanded = false;
  var findFocusKey = '';
  var findWhenLock = false;
  var findFix = null;
  var findStep = 1;
  var sharedKeys = [];
  var shareSel = {};

  function loadFind() {
    var row = {};
    try { row = JSON.parse(localStorage.getItem(FIND_KEY) || '{}'); } catch (e) { row = {}; }
    if (!row || typeof row !== 'object') row = {};
    if (!Array.isArray(row.kinds)) row.kinds = [];
    if (!Array.isArray(row.hoods)) row.hoods = [];
    if (!Array.isArray(row.shareSel)) row.shareSel = [];
    return row;
  }

  function saveFind(patch) {
    var row = loadFind();
    Object.keys(patch).forEach(function (k) { row[k] = patch[k]; });
    try { localStorage.setItem(FIND_KEY, JSON.stringify(row)); } catch (e) { toast('Could not save on this phone'); }
    return row;
  }

  function pointInRing(lat, lng, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var yi = ring[i][0], xi = ring[i][1];
      var yj = ring[j][0], xj = ring[j][1];
      var cross = ((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi);
      if (cross) inside = !inside;
    }
    return inside;
  }

  function hoodAt(lat, lng) {
    for (var i = 0; i < findHoods.length; i++) {
      if (pointInRing(lat, lng, findHoods[i].ring)) return findHoods[i];
    }
    return null;
  }

  function placeInHoods(p, ids) {
    if (!hasCoords(p) || !ids.length) return false;
    var idMap = {};
    ids.forEach(function (id) { idMap[id] = true; });
    for (var i = 0; i < findHoods.length; i++) {
      if (!idMap[findHoods[i].id]) continue;
      if (pointInRing(p.lat, p.lng, findHoods[i].ring)) return true;
    }
    return false;
  }

  function showFindStep(n) {
    findStep = n;
    $('find-step-kinds').hidden = n !== 1;
    $('find-step-where').hidden = n !== 2;
    $('find-step-when').hidden = n !== 3;
    $('find-step-results').hidden = n !== 4;
    var screen = $('screen-find');
    if (screen) screen.classList.toggle('is-results', n === 4);
    var titles = { 1: 'What are you looking for?', 2: 'Where will you be?', 3: 'What time?', 4: 'Places for you' };
    $('find-sub').textContent = titles[n] || '';
    if (n === 4) setFindMapExpanded(false);
    if (n === 2) {
      ensureFindHoodMap();
      setTimeout(function () {
        if (!findHoodMap) return;
        findHoodMap.invalidateSize();
        frameFindHoods();
      }, 60);
    }
    if (n === 4) renderFindResults();
  }

  function paintFindKinds() {
    var kinds = loadFind().kinds;
    document.querySelectorAll('#find-kinds [data-find-kind]').forEach(function (btn) {
      var on = kinds.indexOf(btn.getAttribute('data-find-kind')) >= 0;
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function paintFindHoods() {
    var ids = loadFind().hoods;
    document.querySelectorAll('#find-hood-list [data-hood]').forEach(function (btn) {
      btn.classList.toggle('on', ids.indexOf(btn.getAttribute('data-hood')) >= 0);
    });
    Object.keys(findLayers).forEach(function (id) {
      findLayers[id].setStyle(ids.indexOf(id) >= 0 ? hoodStyle(true) : hoodStyle(false));
    });
    var status = $('find-locate-status');
    if (status) {
      status.textContent = findFix ? 'Using your location for walk times.' : '';
    }
    var clear = $('find-hood-clear');
    if (clear) clear.disabled = !ids.length;
  }

  function frameFindHoods() {
    if (!findHoodMap || !findHoods.length) return;
    findHoodMap.setView([39.946, -75.158], 12);
  }

  function hoodStyle(on) {
    return {
      color: on ? '#c2410c' : '#57534e',
      weight: on ? 2.5 : 1,
      fillColor: on ? '#fdba74' : '#e7e5e4',
      fillOpacity: on ? 0.62 : 0.28
    };
  }

  function toggleFindHood(id) {
    var row = loadFind();
    var ids = row.hoods.slice();
    var at = ids.indexOf(id);
    if (at >= 0) ids.splice(at, 1);
    else ids.push(id);
    saveFind({ hoods: ids });
    paintFindHoods();
  }

  function ensureFindHoodMap() {
    if (findHoodMap || typeof L === 'undefined' || !$('find-hood-map') || !findHoods.length) return;
    findHoodMap = L.map('find-hood-map', { zoomControl: true, attributionControl: false });
    PhillyWalkMap.addTiles(findHoodMap);
    var selected = loadFind().hoods;
    findHoods.forEach(function (hood) {
      var layer = L.polygon(hood.ring, hoodStyle(selected.indexOf(hood.id) >= 0));
      layer.on('click', function () { toggleFindHood(hood.id); });
      layer.addTo(findHoodMap);
      findLayers[hood.id] = layer;
    });
    frameFindHoods();
    attachMeButton(findHoodMap).addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      dropMePin(findHoodMap, findMe, function (lat, lng) { applyFindFix(lat, lng, false); });
    });
  }

  function applyFindFix(lat, lng, zoomIn) {
    findFix = { lat: lat, lng: lng };
    var hit = hoodAt(lat, lng);
    var ids = loadFind().hoods.slice();
    if (hit && ids.indexOf(hit.id) < 0) ids.push(hit.id);
    saveFind({ hoods: ids, locate: true, lat: lat, lng: lng });
    paintFindHoods();
    if (zoomIn && findHoodMap) findHoodMap.setView([lat, lng], 15);
    if (!hit) toast('You are outside these neighborhoods. Walk times will still use this spot.');
  }

  function fillTimeSelect(sel) {
    if (!sel || sel.options.length) return;
    for (var t = 7 * 60; t <= 23 * 60 + 30; t += 30) {
      var opt = document.createElement('option');
      opt.value = String(t);
      opt.textContent = fmtMinutes(t);
      sel.appendChild(opt);
    }
  }

  function fillDaySelect(sel, shortNames) {
    if (!sel || sel.options.length) return;
    DAY_NAMES.forEach(function (name) {
      var opt = document.createElement('option');
      opt.value = name;
      opt.textContent = shortNames ? name.slice(0, 3) : name;
      sel.appendChild(opt);
    });
  }

  function defaultPlanRange() {
    var from = Math.floor(nowMinutes() / 30) * 30;
    from = Math.max(7 * 60, Math.min(from, 23 * 60));
    var to = Math.min(from + 120, 23 * 60 + 30);
    if (to <= from) to = Math.min(from + 30, 23 * 60 + 30);
    return { day: getTodayDayName(), from: from, to: to };
  }

  function findRangeQuery() {
    var row = loadFind();
    var base = defaultPlanRange();
    var from = row.from != null ? +row.from : base.from;
    var to = row.to != null ? +row.to : base.to;
    from = Math.max(7 * 60, Math.min(from, 23 * 60 + 30));
    to = Math.max(7 * 60, Math.min(to, 23 * 60 + 30));
    if (to <= from) to = Math.min(from + 30, 23 * 60 + 30);
    return { day: row.day || base.day, from: from, to: to };
  }

  function minutesOverlap(start, end, from, to) {
    if (start == null || end == null || isNaN(start) || isNaN(end)) return false;
    if (end <= start) return minutesOverlap(start, 24 * 60, from, to) || minutesOverlap(0, end, from, to);
    if (to <= from) return minutesOverlap(start, end, from, 24 * 60) || minutesOverlap(start, end, 0, to);
    return start < to && end > from;
  }

  function hoursOverlapRange(p, range) {
    var today = p.hours && p.hours[range.day];
    if (!today || !today.open || !today.close) return false;
    return minutesOverlap(parseTime(today.open), parseTime(today.close), range.from, range.to);
  }

  function hhOverlapRange(p, range) {
    var slot = p.schedule && p.schedule[range.day];
    if (!slot || !slot.start || !slot.end) return false;
    return minutesOverlap(parseTime(slot.start), parseTime(slot.end), range.from, range.to);
  }

  function rangePlaceState(p, range) {
    if (hhOverlapRange(p, range)) return 'happy';
    if (!hasAnyHours(p.hours)) return 'unknown';
    if (hoursOverlapRange(p, range)) return 'open';
    return 'closed';
  }

  function rangeStatusLabel(state) {
    if (state === 'happy') return 'Happy hour';
    if (state === 'open') return 'Open';
    if (state === 'closed') return 'Closed';
    return 'Hours unknown';
  }

  function rangePinColor(state) {
    if (state === 'happy') return COLOR_HH_NOW;
    if (state === 'open') return COLOR_PIN_OPEN;
    if (state === 'closed') return COLOR_PIN_CLOSED;
    return COLOR_PIN_UNKNOWN;
  }

  function fillFindWhen() {
    fillDaySelect($('find-day'), false);
    fillDaySelect($('find-results-day'), true);
    ['find-from', 'find-to', 'find-results-from', 'find-results-to'].forEach(function (id) {
      fillTimeSelect($(id));
    });
  }

  function setFindMapExpanded(on) {
    findMapExpanded = !!on;
    var box = $('find-step-results');
    if (box) box.classList.toggle('map-expanded', findMapExpanded);
    var btn = $('find-map-toggle');
    if (btn) {
      btn.textContent = findMapExpanded ? 'List' : 'Map';
      btn.setAttribute('aria-pressed', findMapExpanded ? 'true' : 'false');
    }
    if (findResultsMap) {
      setTimeout(function () { findResultsMap.invalidateSize(); }, 60);
    }
  }

  function setSelectValue(sel, value) {
    if (!sel) return;
    var next = String(value);
    if (sel.querySelector('option[value="' + next + '"]')) sel.value = next;
  }

  function syncFindResultsClock() {
    var range = findRangeQuery();
    findWhenLock = true;
    setSelectValue($('find-results-day'), range.day);
    setSelectValue($('find-results-from'), range.from);
    setSelectValue($('find-results-to'), range.to);
    var closedBtn = $('find-show-closed');
    if (closedBtn) {
      var on = !!loadFind().showClosed;
      closedBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      closedBtn.textContent = on ? 'Hide closed' : 'Show closed';
    }
    findWhenLock = false;
  }

  function paintFindWhen() {
    var range = findRangeQuery();
    setSelectValue($('find-day'), range.day);
    setSelectValue($('find-from'), range.from);
    setSelectValue($('find-to'), range.to);
  }


  function shareBaseUrl() {
    if (/^https?:$/.test(location.protocol)) return location.origin + location.pathname;
    return 'https://mathoose.github.io/cursor-apps/coffee-drinks-map/';
  }
  function shareUrl(keys) {
    var range = findRangeQuery(); var s = loadFind();
    var q = '?share=' + keys.map(encodeURIComponent).join(',') +
      '&day=' + encodeURIComponent(range.day) + '&from=' + range.from + '&to=' + range.to;
    if (s.kinds && s.kinds.length) q += '&kinds=' + s.kinds.map(encodeURIComponent).join(',');
    if (s.hoods && s.hoods.length) q += '&hoods=' + s.hoods.map(encodeURIComponent).join(',');
    return shareBaseUrl() + q;
  }
  function selectedSharePlaces() {
    return Object.keys(shareSel).map(placeByPersonalKey).filter(Boolean);
  }
  function shareBlurb(places) {
    var range = findRangeQuery();
    var when = range.day.slice(0, 3) + ' ' + fmtMinutes(range.from) + '–' + fmtMinutes(range.to);
    var lines = [when + ' options:'];
    places.forEach(function (p) {
      var bits = [rangeStatusLabel(rangePlaceState(p, range))];
      var hood = canonicalNeighborhood(p.neighborhood); if (hood) bits.push(hood);
      lines.push('• ' + p.name + ' — ' + bits.join(' · '));
      lines.push('  ' + shareUrl([personalKey(p)]));
    });
    lines.push('All together: ' + shareUrl(places.map(personalKey)));
    return lines.join('\n');
  }
  function paintShareBtn() {
    var n = selectedSharePlaces().length;
    var btn = $('find-share');
    if (btn) { btn.disabled = !n; btn.textContent = 'Share · ' + n; }
    var hint = $('find-share-hint');
    if (hint) hint.textContent = sharedKeys.length
      ? 'Shared with you first, then all options. Tick any to re-share.'
      : (n ? n + ' selected — Share sends one link or a text blurb.' : 'Tick places to share them as one link or a text blurb.');
  }
  function copyText(text, msg) {
    function done() { toast(msg); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallback(); });
    else fallback();
    function fallback() {
      var ta = $('find-share-text'); ta.value = text; ta.focus(); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { toast('Copy the text above'); }
    }
  }
  function openShareSheet() {
    var places = selectedSharePlaces();
    if (!places.length) { toast('Tick at least one place'); return; }
    $('find-share-title').textContent = 'Share ' + places.length + (places.length === 1 ? ' option' : ' options');
    $('find-share-text').value = shareBlurb(places);
    $('find-share-sheet').hidden = false;
  }
  function parseSharedLink() {
    try {
      var q = new URLSearchParams(location.search);
      var raw = q.get('share'); if (!raw) return false;
      sharedKeys = raw.split(',').map(function (s) { try { return decodeURIComponent(s); } catch (e) { return s; } }).filter(Boolean);
      if (!sharedKeys.length) return false;
      var patch = { seen: true };
      if (q.get('day')) patch.day = q.get('day');
      if (q.get('from')) patch.from = +q.get('from');
      if (q.get('to')) patch.to = +q.get('to');
      if (q.get('kinds')) patch.kinds = q.get('kinds').split(',').filter(Boolean);
      if (q.get('hoods')) patch.hoods = q.get('hoods').split(',').filter(Boolean);
      saveFind(patch);
      return true;
    } catch (e) { return false; }
  }

  function renderFindResults(drawMode) {
    var settings = loadFind();
    var range = findRangeQuery();
    var showClosed = !!settings.showClosed;
    var kinds = settings.kinds || [];
    var hoods = settings.hoods || [];
    var list = allPlaces.filter(function (p) {
      if (!hasCoords(p)) return false;
      if (kinds.length && !kinds.some(function (k) { return p.kinds && p.kinds[k]; })) return false;
      if (hoods.length) return placeInHoods(p, hoods);
      if (findFix) return PhillyWalkMap.haversineMeters(findFix.lat, findFix.lng, p.lat, p.lng) <= 25 * PhillyWalkMap.WALK_M_PER_MIN;
      return false;
    });
    var rank = { happy: 0, open: 1, unknown: 2, closed: 3 };
    var closedCount = 0;
    list.forEach(function (p) {
      p._rangeState = rangePlaceState(p, range);
      if (p._rangeState === 'closed') closedCount += 1;
      p._openRank = rank[p._rangeState];
      p._walk = findFix ? Math.max(1, Math.round(PhillyWalkMap.haversineMeters(findFix.lat, findFix.lng, p.lat, p.lng) / PhillyWalkMap.WALK_M_PER_MIN)) : 999;
    });
    if (!showClosed) list = list.filter(function (p) { return p._rangeState !== 'closed'; });
    list.sort(function (a, b) {
      return a._openRank - b._openRank || (isMarked(b, 'fav') - isMarked(a, 'fav')) || (reviewScore(b) - reviewScore(a)) || a._walk - b._walk || a.name.localeCompare(b.name);
    });
    var shown = list.slice(0, 40);
    var sharedPlaces = sharedKeys.map(placeByPersonalKey).filter(Boolean);
    sharedPlaces.forEach(function (p) {
      if (!p._rangeState) { p._rangeState = rangePlaceState(p, range); p._walk = 999; }
    });
    var sharedSet = {}; sharedPlaces.forEach(function (p) { sharedSet[personalKey(p)] = true; });
    var rest = shown.filter(function (p) { return !sharedSet[personalKey(p)]; });
    var ordered = sharedPlaces.concat(rest);
    var lead = $('find-results-lead');
    var whenLabel = range.day.slice(0, 3) + ' ' + fmtMinutes(range.from) + '–' + fmtMinutes(range.to);
    var countLabel = list.length ? ('Showing ' + shown.length + ' of ' + list.length) : 'No matches';
    lead.textContent = (sharedPlaces.length ? 'Shared · ' + sharedPlaces.length + ' first · ' : '') + countLabel + ' · ' + whenLabel + (!showClosed && closedCount ? ' · closed off' : '');
    syncFindResultsClock();
    function rowHtml(p, i) {
      var meta = [];
      if (findFix && p._walk < 999) meta.push(p._walk + ' min walk');
      var status = rangeStatusLabel(p._rangeState);
      if (status) meta.push(status);
      var hood = canonicalNeighborhood(p.neighborhood);
      if (hood) meta.push(hood);
      var key = personalKey(p);
      var selected = findFocusKey && findFocusKey === key;
      var ticked = !!shareSel[key];
      return '<div class="find-row-wrap' + (ticked ? ' ticked' : '') + '">' +
        '<button type="button" class="find-tick" data-share-key="' + escapeHtml(key) + '" aria-pressed="' + ticked + '" aria-label="Select ' + escapeHtml(p.name) + ' to share">' + (ticked ? '✓' : '') + '</button>' +
        '<button type="button" class="place-card find-row' + (selected ? ' on' : '') + '" data-find-idx="' + i + '">' +
        '<span class="find-row-main"><span class="name-text">' + escapeHtml(p.name) + '</span>' + beenBadgeHtml(p) +
        '<span class="tag-row">' + kindTagsHtml(p) + '</span></span>' +
        (meta.length ? '<span class="meta">' + escapeHtml(meta.join(' · ')) + '</span>' : '') + '</button></div>';
    }
    var html = '';
    if (sharedPlaces.length) {
      html += '<p class="find-section">Shared with you · ' + sharedPlaces.length + '</p>' +
        sharedPlaces.map(function (p, i) { return rowHtml(p, i); }).join('') +
        '<p class="find-section">All options</p>';
    }
    html += rest.length ? rest.map(function (p, i) { return rowHtml(p, sharedPlaces.length + i); }).join('')
      : (sharedPlaces.length ? '<p class="empty-state">No other options for this plan.</p>' : '<p class="empty-state">Nothing in those neighborhoods for that choice. Edit and try a wider area.</p>');
    $('find-results-list').innerHTML = html;
    paintShareBtn();
    $('find-results-list')._rows = ordered;
    $('find-results-list')._draw = drawMode || 'fit';
    drawFindResults(ordered, $('find-results-list')._draw);
    if (findSliderOn) renderFindSlider();
  }

  function drawFindResults(list, mode) {
    if (typeof L === 'undefined' || !$('find-results-map')) return;
    if (!findResultsMap) {
      findResultsMap = L.map('find-results-map', { zoomControl: true, attributionControl: false });
      PhillyWalkMap.addTiles(findResultsMap);
      PhillyWalkMap.ensurePinPane(findResultsMap);
      findResultsLayer = L.layerGroup().addTo(findResultsMap);
      attachMeButton(findResultsMap).addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        dropMePin(findResultsMap, resultsMe, function (lat, lng) {
          findFix = { lat: lat, lng: lng };
          saveFind({ locate: true, lat: lat, lng: lng });
          renderFindResults('colors');
        });
      });
    }
    findResultsLayer.clearLayers();
    var bounds = [];
    var focusLatLng = null;
    list.forEach(function (p) {
      if (!hasCoords(p)) return;
      var selected = (findFocusKey && findFocusKey === personalKey(p)) || sharedKeys.indexOf(personalKey(p)) >= 0;
      var pin = addPlacePin([p.lat, p.lng], {
        place: p,
        been: hasBeen(p),
        selected: selected,
        fillColor: rangePinColor(p._rangeState),
        label: selected ? p.name : '',
        onClick: function () { focusFindPlace(p, true); }
      });
      if (pin) {
        findResultsLayer.addLayer(pin);
        if (selected) {
          focusLatLng = [p.lat, p.lng];
          if (pin.bringToFront) pin.bringToFront();
          if (pin.setZIndexOffset) pin.setZIndexOffset(1000);
        }
      }
      bounds.push([p.lat, p.lng]);
    });
    if (findFix) bounds.push([findFix.lat, findFix.lng]);
    setTimeout(function () {
      if (!findResultsMap) return;
      findResultsMap.invalidateSize();
      if (mode === 'pan' && focusLatLng) {
        findResultsMap.setView(focusLatLng, Math.max(findResultsMap.getZoom(), 15));
        return;
      }
      if (mode === 'colors') return;
      if (bounds.length > 1) findResultsMap.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
      else if (bounds.length === 1) findResultsMap.setView(bounds[0], PLACE_ZOOM);
    }, 140);
  }

  function focusFindPlace(p, openSheet) {
    if (!p) return;
    findFocusKey = personalKey(p);
    renderFindResults('pan');
    var row = document.querySelector('#find-results-list .find-row.on');
    if (row && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
    if (openSheet) openDetail(p);
  }

  function openFind(step) {
    var remembered = loadFind();
    shareSel = {}; (remembered.shareSel || []).forEach(function (k) { shareSel[k] = true; });
    if (typeof remembered.lat === 'number' && typeof remembered.lng === 'number') {
      findFix = { lat: remembered.lat, lng: remembered.lng };
    }
    showScreen('screen-find');
    paintFindKinds();
    fillFindWhen();
    paintFindWhen();
    var start = step || 1;
    if (start === 4 && !loadFind().kinds.length && !sharedKeys.length) start = 1;
    function go() {
      renderFindHoodList();
      if (findStep > 1) {
        if (findStep === 2) ensureFindHoodMap();
        return;
      }
      showFindStep(start);
    }
    if (findHoods.length) go();
    else {
      fetch('neighborhoods.json?v=1').then(function (r) { return r.json(); }).then(function (doc) {
        findHoods = (doc && doc.neighborhoods) || [];
        go();
      }).catch(function () { toast('Neighborhood map did not load'); go(); });
    }
  }

  function renderFindHoodList() {
    var box = $('find-hood-list');
    if (!box) return;
    if (!box.childElementCount) {
      box.innerHTML = findHoods.map(function (hood) {
        return '<button type="button" data-hood="' + escapeHtml(hood.id) + '">' + escapeHtml(hood.name) +
          (hood.also ? '<span class="find-alias">' + escapeHtml(hood.also) + '</span>' : '') + '</button>';
      }).join('');
    }
    paintFindHoods();
  }

  function wireFind() {
    $('find-back').addEventListener('click', function () {
      if (findStep > 1) showFindStep(findStep - 1);
      else openHome();
    });
    $('find-results-back').addEventListener('click', function () { showFindStep(3); });
    $('find-skip').addEventListener('click', function () {
      saveFind({ seen: true });
      openHome();
    });
    $('find-kinds').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-find-kind]');
      if (!btn) return;
      var kind = btn.getAttribute('data-find-kind');
      var kinds = loadFind().kinds.slice();
      var at = kinds.indexOf(kind);
      if (at >= 0) kinds.splice(at, 1);
      else kinds.push(kind);
      saveFind({ kinds: kinds });
      paintFindKinds();
    });
    $('find-kinds-next').addEventListener('click', function () {
      if (!loadFind().kinds.length) { toast('Pick at least one'); return; }
      showFindStep(2);
    });
    $('find-hood-list').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-hood]');
      if (btn) toggleFindHood(btn.getAttribute('data-hood'));
    });
    $('find-locate').addEventListener('click', function () {
      ensureFindHoodMap();
      if (!findHoodMap) { toast('Location is not available'); return; }
      dropMePin(findHoodMap, findMe, function (lat, lng) { applyFindFix(lat, lng, false); });
    });
    $('find-hood-clear').addEventListener('click', function () {
      saveFind({ hoods: [] });
      paintFindHoods();
    });
    $('find-where-next').addEventListener('click', function () {
      var row = loadFind();
      if (!row.hoods.length && !findFix) { toast('Pick a neighborhood or use your location'); return; }
      showFindStep(3);
    });
    $('find-range-now').addEventListener('click', function () {
      var range = defaultPlanRange();
      saveFind({ day: range.day, from: range.from, to: range.to });
      paintFindWhen();
    });
    $('find-when-next').addEventListener('click', function () {
      var from = +$('find-from').value;
      var to = +$('find-to').value;
      if (to <= from) to = Math.min(from + 30, 23 * 60 + 30);
      saveFind({ seen: true, day: $('find-day').value, from: from, to: to });
      showFindStep(4);
    });
    $('find-edit').addEventListener('click', function () { showFindStep(1); });
    $('find-map-toggle').addEventListener('click', function () {
      setFindMapExpanded(!findMapExpanded);
    });
    $('find-slider-toggle').addEventListener('click', function () { setFindSlider(!findSliderOn); });
    $('find-slider-prev').addEventListener('click', function () { findSliderIdx--; renderFindSlider(); });
    $('find-slider-next').addEventListener('click', function () { findSliderIdx++; renderFindSlider(); });
    $('find-share').addEventListener('click', openShareSheet);
    $('find-share-close').addEventListener('click', function () { $('find-share-sheet').hidden = true; });
    $('find-share-copy-link').addEventListener('click', function () {
      copyText(shareUrl(selectedSharePlaces().map(personalKey)), 'One link copied');
    });
    $('find-share-copy-text').addEventListener('click', function () {
      copyText(shareBlurb(selectedSharePlaces()), 'Text blurb copied');
    });
    $('find-share-send').addEventListener('click', function () {
      var places = selectedSharePlaces();
      var url = shareUrl(places.map(personalKey));
      var text = shareBlurb(places);
      if (navigator.share) navigator.share({ title: 'Places for you', text: text, url: url }).catch(function () {});
      else copyText(text, 'Text blurb copied');
    });
    attachPhysicalSwipe($('find-slider'),
      function () { return document.querySelector('#find-slider-card .home-slider-card'); },
      function () { return findSliderIdx > 0; },
      function () { return findSliderIdx < (($('find-results-list')._rows || []).length - 1); },
      function (dir) { findSliderIdx = Math.max(0, Math.min((($('find-results-list')._rows || []).length - 1), findSliderIdx + dir)); sliderHoodSel = ''; renderFindSlider(); });
    $('find-slider-card').addEventListener('input', function (e) {
      var note = e.target.closest('[data-slider-note]'); if (!note) return;
      var rows2 = $('find-results-list')._rows || []; var p2 = rows2[findSliderIdx];
      if (p2) savePersonal(p2, { note: note.value });
    });
    $('find-slider-card').addEventListener('click', function (e) {
      var rows = $('find-results-list')._rows || [];
      var p = rows[findSliderIdx];
      if (!p) return;
      var nearBtn = e.target.closest('[data-near-key]');
      if (nearBtn) { handleNearPress(p, placeByPersonalKey(nearBtn.getAttribute('data-near-key'))); return; }
      if (handleSliderCardClick(e, p, renderFindSlider)) return;
      if (e.target.closest('[data-home-detail]')) { nearPressKey = ''; openDetail(p); return; }
      if (!e.target.closest('button, a, input, .leaflet-container, .hood-bento')) { nearPressKey = ''; openDetail(p); }
    });
    function applyResultsClock() {
      if (findWhenLock) return;
      var from = +$('find-results-from').value;
      var to = +$('find-results-to').value;
      if (to <= from) to = Math.min(from + 30, 23 * 60 + 30);
      saveFind({ seen: true, day: $('find-results-day').value, from: from, to: to });
      renderFindResults('fit');
    }
    $('find-results-day').addEventListener('change', applyResultsClock);
    $('find-results-from').addEventListener('change', applyResultsClock);
    $('find-results-to').addEventListener('change', applyResultsClock);
    $('find-results-now').addEventListener('click', function () {
      var range = defaultPlanRange();
      saveFind({ seen: true, day: range.day, from: range.from, to: range.to });
      renderFindResults('fit');
    });
    $('find-show-closed').addEventListener('click', function () {
      saveFind({ showClosed: !loadFind().showClosed });
      renderFindResults('fit');
    });
    $('find-results-list').addEventListener('click', function (e) {
      var tick = e.target.closest('[data-share-key]');
      if (tick) {
        var k = tick.getAttribute('data-share-key');
        if (shareSel[k]) delete shareSel[k]; else shareSel[k] = true;
        saveFind({ shareSel: Object.keys(shareSel) });
        renderFindResults('colors');
        return;
      }
      var btn = e.target.closest('[data-find-idx]');
      if (!btn) return;
      var rows = $('find-results-list')._rows || [];
      var p = rows[+btn.getAttribute('data-find-idx')];
      if (p) focusFindPlace(p, true);
    });
  }

  function loadCatalog() {
    return Promise.all([
      fetch('coffee.json?v=10').then(function (r) { return r.ok ? r.json() : []; }),
      fetch('drinks.json?v=21').then(function (r) { return r.ok ? r.json() : []; }),
      fetch('food.json?v=22').then(function (r) { return r.ok ? r.json() : []; })
    ]).then(function (triple) {
      /* Drinks first, then coffee, then food: when one place is in two files, the hand-placed pin wins. */
      buildPlaces([
        { kind: 'drinks', list: Array.isArray(triple[1]) ? triple[1] : [] },
        { kind: 'coffee', list: Array.isArray(triple[0]) ? triple[0] : [] },
        { kind: 'food', list: Array.isArray(triple[2]) ? triple[2] : [] }
      ]);
      bootstrapCatalog();
      wireUi();
      if (parseSharedLink()) openFind(4);
      else if (!loadFind().seen) openFind(1);
      else openHome();
    }).catch(function (err) {
      if (window.console) console.error(err);
      toast('Could not load catalog.');
    });
  }

  document.addEventListener('DOMContentLoaded', loadCatalog);
})();
